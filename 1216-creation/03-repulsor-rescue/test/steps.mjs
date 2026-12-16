// Real-input bot: CDP touch on phones (drag stick + taps), WASD + mouse clicks on desktop.
// Covers: first action, full win (all 5 missions by input), deliberate fail, Retry -> clean state, Play Again -> clean state.
// Env: RR_MODE=full (default) | short (L1 by input, then skip to L5 and win it). Sim speed via ?ts (logic sub-stepped).
export default async (page, { w, h }, shot) => {
  const desktop = w > 900;
  const MODE = process.env.RR_MODE || (h < 700 || desktop ? 'short' : 'full');
  const SLOW = desktop ? 6 : 1; // 2880x1800 software rendering is far slower: stretch real-time limits
  const base = page.url().split('?')[0];
  await page.goto(base + '?ts=' + (process.env.RR_TS || 2) + (process.env.RR_LQ ? '&lq' : ''));
  await page.waitForFunction(() => window.__game && window.__game.state === 'play');
  const cdp = desktop ? null : await page.context().newCDPSession(page);
  const G = () => page.evaluate(() => { const g = window.__game; return { st: g.state, lv: g.level, clk: g.clock, res: g.rescued, drops: g.drops, carry: g.carry, tl: g.timeLeft, hero: g.hero, cits: g.citizens, deb: g.debris, pad: g.pad, obs: g.obstacles, bounds: g.bounds, card: g.card, hs: g.heroScreen, shots: g.shots, hits: g.hits }; });
  const log = (...a) => console.log(`[${w}x${h}]`, ...a);
  const cx = w / 2, cy = h * 0.72;
  let touchOn = false, keysDown = new Set();
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  async function stick(vx, vy) {
    if (desktop) {
      const want = new Set(); if (vx > 0.38) want.add('d'); if (vx < -0.38) want.add('a'); if (vy < -0.38) want.add('w'); if (vy > 0.38) want.add('s');
      for (const k of keysDown) if (!want.has(k)) { await page.keyboard.up(k); keysDown.delete(k); }
      for (const k of want) if (!keysDown.has(k)) { await page.keyboard.down(k); keysDown.add(k); }
      return;
    }
    if (Math.hypot(vx, vy) < 0.05) { if (touchOn) { await touch('touchEnd', []); touchOn = false; } return; }
    if (!touchOn) { await touch('touchStart', [{ x: cx, y: cy, id: 1 }]); touchOn = true; }
    await touch('touchMove', [{ x: cx + vx * 62, y: cy + vy * 62, id: 1 }]);
  }
  async function release() { await stick(0, 0); }
  async function tap(x, y) {
    if (desktop) { await page.mouse.click(x, y); return; }
    await release(); await touch('touchStart', [{ x, y, id: 2 }]); await page.waitForTimeout(40); await touch('touchEnd', []);
  }
  async function pressButton() {
    const b = await page.$eval('#btn', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await release(); await tap(b.x, b.y);
  }
  // steer toward world (x,z)
  // detour around jutting signs: if the straight line crosses an obstacle box, aim for its open side first
  function detour(s, tx, tz) {
    const hx = s.hero.x, hz = s.hero.z;
    let best = null;
    for (const o of s.obs) {
      const m = 1.1, x0 = o.minX - m, x1 = o.maxX + m, z0 = o.minZ - m, z1 = o.maxZ + m;
      // sample the segment
      for (let i = 1; i <= 20; i++) {
        const f = i / 20, x = hx + (tx - hx) * f, z = hz + (tz - hz) * f;
        if (x > x0 && x < x1 && z > z0 && z < z1) { if (!best || f < best.f) best = { f, o }; break; }
      }
    }
    if (!best) return [tx, tz];
    const o = best.o, cz = (o.minZ + o.maxZ) / 2;
    const left = o.minX - 1.6, right = o.maxX + 1.6;
    const okL = left > s.bounds.minX + 0.3, okR = right < s.bounds.maxX - 0.3;
    const wx = okL && okR ? (Math.abs(left - hx) < Math.abs(right - hx) ? left : right) : okL ? left : right;
    return [wx, cz];
  }
  async function steer(s, tx, tz, slow = 4) {
    [tx, tz] = detour(s, tx, tz);
    const dx = tx - s.hero.x, dz = tz - s.hero.z, d = Math.hypot(dx, dz);
    if (d < 0.6) return stick(0, 0);
    const cy_ = s.hero.camYaw, rX = Math.cos(cy_), rZ = -Math.sin(cy_), fX = -Math.sin(cy_), fZ = -Math.cos(cy_);
    // PD control: aim proportional to distance, damped by current velocity (the bot sees the game with latency)
    let ux = dx / 6 - s.hero.vx / 13.5 * 0.55, uz = dz / 6 - s.hero.vz / 13.5 * 0.55;
    const l = Math.hypot(ux, uz); if (l > 1) { ux /= l; uz /= l; }
    return stick(ux * rX + uz * rZ, -(ux * fX + uz * fZ));
  }
  const shotOnce = new Set();
  const snap = async n => { if (shotOnce.has(n)) return; shotOnce.add(n); await shot(n); };

  async function playLevel(n) {
    await page.waitForTimeout(800 * SLOW); let s = await G(); const t0 = Date.now(); let lastFire = 0, lastClk = -1;
    log(`L${n + 1} start, hero screen top/bottom`, s.hs.top.toFixed(0), s.hs.bottom.toFixed(0), `=${((s.hs.bottom - s.hs.top) / h * 100).toFixed(1)}%`);
    while (Date.now() - t0 < 240000 * SLOW) {
      s = await G();
      if (s.st !== 'play') break;
      // blast threatening debris (on screen, front)
      const threat = s.deb.filter(d => d.front && d.sx > 8 && d.sx < w - 8 && d.sy > 4 && d.sy < h - 40);
      if (threat.length && s.clk - lastFire > 0.4) {
        lastFire = s.clk; const d = threat[0]; await tap(Math.max(10, d.sx), Math.max(10, d.sy + 12));
        if (s.hits === 0) { await page.waitForTimeout(30); await snap(`L${n + 1}-blast`); }
        continue;
      }
      const fall = s.cits.filter(c => c.state === 'fall' && c.y > s.hero.y - 1.2);
      const warn = s.cits.filter(c => c.state === 'warn').sort((a, b) => (b.timer / b.dur) - (a.timer / a.dur));
      const waiting = s.cits.filter(c => c.state === 'wait').sort((a, b) => a.delay - b.delay);
      if (process.env.RR_DEBUG) for (const c of s.cits) if (c.state === 'fall' || c.state === 'warn') log('dbg', s.clk.toFixed(2), c.state, 'c', c.x.toFixed(1), c.y.toFixed(1), c.z.toFixed(1), 'h', s.hero.x.toFixed(1), s.hero.y.toFixed(1), s.hero.z.toFixed(1), 'stag', s.hero.stagger.toFixed(2));
      if (fall.length && s.carry < 2) { const c = fall[0]; await steer(s, c.x, c.z, 2.5); }
      else if (s.carry > 0 && (s.carry === 2 || (!warn.length || warn[0].dur - warn[0].timer > 4.5))) {
        await steer(s, s.pad.x, s.pad.z, 3);
        await snap(`L${n + 1}-carry`);
      }
      else if (warn.length) { const c = warn[0]; await steer(s, c.cx, c.cz, 2.5); if (warn[0].timer > warn[0].dur * 0.5 && !shotOnce.has(`L${n + 1}-warn`)) { const f = await page.evaluate(() => window.__game.focusScreen), hs = (await G()).hs; await snap(`L${n + 1}-warn`); log(`L${n + 1} warn: bubble top y`, f ? `${f.y.toFixed(0)} (${(f.y / h * 100).toFixed(1)}%) focW ${f.w.toFixed(2)} lift ${f.lift.toFixed(2)} back ${f.back.toFixed(2)}` : 'no focus', `hero ${((hs.bottom - hs.top) / h * 100).toFixed(1)}%`); } }
      else if (waiting.length) { const c = waiting[0]; await steer(s, c.cx, c.cz, 3); }
      else await release();
      lastClk = s.clk;
      await page.waitForTimeout(25);
    }
    await release();
    log(`L${n + 1} end: state=${s.st} rescued=${s.res}/${s.cits.length} drops=${s.drops} shots=${s.shots} hits=${s.hits} clock=${s.clk.toFixed(1)}`);
    await page.waitForFunction(() => window.__game.card, null, { timeout: 120000 * SLOW });
    await page.waitForTimeout(500);
    s = await G(); return s;
  }

  // ---- 1. first action within 5 s: drag / WASD ----
  await page.waitForTimeout(600);
  await stick(0, -1); await page.waitForFunction(() => window.__game.hero.speed > 0.5, null, { timeout: 60000, polling: 100 });
  let s = await G(); log('first action: hero speed', s.hero.speed.toFixed(2), 'clock', s.clk.toFixed(2));
  await shot('01-first-move');
  await release();

  if (process.env.RR_ONLY) { // dev: play selected missions only
    for (const n of process.env.RR_ONLY.split(',').map(Number)) { await page.evaluate(k => window.__game.skipTo(k), n); await page.waitForTimeout(300); const r = await playLevel(n); await shot(`dev-L${n + 1}-end`); }
    return;
  }
  const FROM = +(process.env.RR_FROM || 0);
  if (!FROM) {
  // ---- 2. deliberate fail on mission 1: hover away and let 3 citizens drop ----
  await page.evaluate(() => window.__game.skipTo(0));
  log('deliberate fail: idling');
  await page.waitForFunction(() => window.__game.state === 'fail' && window.__game.card, null, { timeout: 200000 * SLOW, polling: 1000 });
  s = await G(); log('fail card:', s.card, 'drops', s.drops);
  await shot('02-fail');
  await pressButton();
  await page.waitForTimeout(400);
  s = await G();
  log('after RETRY:', JSON.stringify({ st: s.st, lv: s.lv, res: s.res, drops: s.drops, carry: s.carry, clk: +s.clk.toFixed(2), cits: s.cits.map(c => c.state).join(','), deb: s.deb.length, card: s.card }));
  await shot('03-retry-clean');

  }
  // ---- 3. win ----
  const levels = (MODE === 'full' ? [0, 1, 2, 3, 4] : [0, 4]).filter(n => n >= FROM);
  for (const n of levels) {
    if (n !== s.lv) { await page.evaluate(k => window.__game.skipTo(k), n); await page.waitForTimeout(300); }
    s = await playLevel(n);
    await shot(`L${n + 1}-end`);
    if (s.st === 'fail') { log('FAILED level', n + 1, '- retrying once'); await pressButton(); await page.waitForTimeout(400); s = await playLevel(n); await shot(`L${n + 1}-end2`); }
    if (n === 4) break;
    if (MODE === 'full') { await pressButton(); await page.waitForTimeout(500); s = await G(); log('NEXT ->', s.lv + 1, s.st); }
  }
  s = await G(); log('final card:', s.card, 'state', s.st);
  await pressButton(); await page.waitForTimeout(500);
  s = await G();
  log('after PLAY AGAIN:', JSON.stringify({ st: s.st, lv: s.lv, res: s.res, drops: s.drops, carry: s.carry, clk: +s.clk.toFixed(2), cits: s.cits.map(c => c.state).join(','), card: s.card }));
  await shot('09-play-again');
};
