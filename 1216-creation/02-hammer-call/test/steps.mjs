// 真实输入试玩：手机尺寸用 CDP 触摸，桌面用鼠标。
// 机器人只读 window.__game（敌人位置、锤子状态、坐标投影）来决定点哪里；扔锤和召回都通过真实的按下/滑动/松手完成。
// 390x844：故意失败 → Retry → 完整打通 5 关 → 结局 → Play Again。其它尺寸：首关操作 + 失败 + Retry。
export default async (page, { w, h }, shot) => {
  const full = w === 390;
  const START = Number(process.env.START_M || 0);
  await page.goto(page.url().split('?')[0] + '?ts=2' + (START ? '&m=' + START : ''), { timeout: 120000 });
  await page.waitForFunction(() => window.__game && window.__game.phase === 'play', null, { timeout: 120000 });
  await page.waitForTimeout(1200);
  const desktop = w >= 1000;
  const cdp = desktop ? null : await page.context().newCDPSession(page);
  const G = () => page.evaluate(() => { const g = window.__game; return { mission: g.mission, phase: g.phase, hammers: g.hammers, charge: g.charge, hs: g.hammerState, hp: g.hammerPos, thorX: g.thorX, enemies: g.enemies, pillars: g.pillars, hand: g.hand(), clock: g.clock, results: g.results }; });
  const scr = (x, y, z) => page.evaluate(([x, y, z]) => window.__game.toScreen(x, y, z), [x, y, z]);
  async function down(p) { if (desktop) { await page.mouse.move(p.x, p.y); await page.mouse.down(); } else await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y, id: 1 }] }); }
  async function move(p) { if (desktop) await page.mouse.move(p.x, p.y, { steps: 3 }); else await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y, id: 1 }] }); }
  async function up() { if (desktop) await page.mouse.up(); else await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  async function waitFor(fn, arg, t = 120000) { await page.waitForFunction(fn, arg, { timeout: t, polling: 100 }); }
  const waitState = s => waitFor(s => { const g = window.__game; return s.includes(g.hammerState) || g.phase !== 'play'; }, s);

  // ---- 几何（与游戏一致） ----
  const segD = (ax, az, bx, bz, px, pz) => { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return Math.hypot(ax + dx * t - px, az + dz * t - pz); };
  function block(S, ax, az, bx, bz) {
    let best = null; const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L;
    for (const p of S.pillars) { const R = p.r + 0.24, fx = ax - p.x, fz = az - p.z, b = fx * ux + fz * uz, c = fx * fx + fz * fz - R * R, d = b * b - c; if (d < 0) continue; const s = -b - Math.sqrt(d); if (s > 0.05 && s < L && (!best || s < best.s)) best = { s, x: ax + ux * s, z: az + uz * s }; }
    return best;
  }
  function lineHits(S, ax, az, bx, bz, dead) {
    const blk = block(S, ax, az, bx, bz); if (blk) { bx = blk.x; bz = blk.z; }
    let n = 0; S.enemies.forEach((e, i) => { if (!e.alive || dead.has(i) || e.shield) return; if (segD(ax, az, bx, bz, e.x, e.z) < e.r + 0.3) { if (!e.boss) dead.add(i); n += e.boss ? 1.3 : 1; } });
    return { n, ex: bx, ez: bz };
  }
  function throwCands(S, ax, az) {
    const c = [];
    for (const e of S.enemies) if (e.alive) for (const k of [1, 1.25, 1.6]) { const tx = ax + (e.x - ax) * k, tz = az + (e.z - az) * k; if (tz > -14 && Math.abs(tx) < 2.25) c.push([tx, tz]); }
    return c;
  }
  // 站到 sx 之后，下一锤（只算去程）最多能砸几个
  function nextThrow(S, sx, dead) {
    let b = 0; for (const [tx, tz] of throwCands(S, sx - 0.25, -0.2)) { const r = lineHits(S, sx - 0.25, -0.2, tx, tz, new Set(dead)); if (r.n > b) b = r.n; }
    return b;
  }
  function bestStance(S, hx, hz, dead) {
    let best = null;
    for (let sx = -1.8; sx <= 1.81; sx += 0.2) { const d2 = new Set(dead); const r = lineHits(S, hx, hz, sx - 0.25, -0.2, d2); const v = r.n + 0.6 * nextThrow(S, sx, d2) - Math.abs(sx - S.thorX) * 0.01; if (!best || v > best.v) best = { v, n: r.n, x: sx }; }
    return best;
  }
  function plan(S) {
    let best = null;
    const ax = S.hand.x, az = S.hand.z;
    const cands = [];
    for (const e of S.enemies) if (e.alive) for (const k of [1, 1.25, 1.6]) { const tx = ax + (e.x - ax) * k, tz = az + (e.z - az) * k; if (tz > -14 && Math.abs(tx) < 2.25) cands.push([tx, tz]); }
    for (let x = -2.2; x <= 2.2; x += 0.55) for (const z of [-8, -11, -13]) cands.push([x, z]);
    for (const [tx, tz] of cands) {
      const dead = new Set();
      const o = lineHits(S, ax, az, tx, tz, dead);
      let score = o.n;
      if (S.charge >= 4) S.enemies.forEach((e, i) => { if (e.alive && !dead.has(i) && Math.hypot(e.x - o.ex, e.z - o.ez) < 1.9 + e.r * 0.5) { dead.add(i); score += e.shield ? 2 : e.boss ? 3 : 1; } });
      const bestR = bestStance(S, o.ex, o.ez, dead);
      const total = score + bestR.v;
      if (!best || total > best.total) best = { total, tx, tz, sx: bestR.x };
    }
    return best;
  }
  async function throwAt(tx, tz, snap) {
    const a = await scr(tx, 0, tz);
    await down({ x: a.x + 12, y: a.y + 10 }); await page.waitForTimeout(150);
    await move(a); await page.waitForTimeout(350);
    if (snap) await shot(snap);
    await up();
  }
  async function recallAt(sx, snap, quick) {
    const S = await G();
    const p0 = await scr(S.thorX, 0, -1.2), p1 = await scr(sx, 0, -1.2);
    await down(p0); await page.waitForTimeout(80);
    await move(p1);
    if (!quick) await waitFor(x => Math.abs(window.__game.thorX - x) < 0.08, sx, 20000).catch(() => {});
    else await page.waitForTimeout(120);
    if (snap) await shot(snap);
    await up();
  }
  async function turn(S, tag, quickRecall) {
    const P = plan(S);
    await throwAt(P.tx, P.tz, tag && tag + '-aim');
    await waitState(['landed', 'hand']);
    if (tag) await shot(tag + '-landed');
    let s2 = await G();
    if (s2.phase !== 'play') return;
    if (s2.hs === 'landed') {
      // 落点确定后重新算最佳召回站位
      const bestR = bestStance(s2, s2.hp.x, s2.hp.z, new Set());
      await recallAt(bestR.x, tag && tag + '-recall', quickRecall);
      await page.waitForTimeout(200);
      if (tag) await shot(tag + '-return');
    }
    await waitFor(() => { const g = window.__game; return g.hammerState === 'hand' || g.phase !== 'play'; });
  }

  if (START) { // 调试：从指定关开始直接打
    for (let m = START; m < 5; m++) {
      await page.waitForFunction(m => window.__game.mission === m && window.__game.phase === 'play', m, { timeout: 120000 });
      while (true) { const S = await G(); if (S.phase !== 'play' || S.mission !== m) break; await turn(S, `d${m}-${S.hammers}`, m === 3); }
      const S = await G(); if (S.phase === 'fail') { await shot(`d${m}-FAILED`); throw new Error('bot failed mission ' + (m + 1)); }
      console.log('mission', m + 1, 'ok', JSON.stringify(S.results));
    }
    await page.waitForFunction(() => window.__game.phase === 'win', null, { timeout: 120000 }); await shot('d-win'); return;
  }
  // ---- 第一次操作：瞄准预览 + 扔 + 召回 ----
  let S = await G();
  await turn(S, '01-first', false);
  await shot('02-after-first');

  // ---- 故意失败：把剩下的锤扔到空处 ----
  for (let k = 0; k < 4; k++) {
    S = await G(); if (S.phase !== 'play') break;
    await throwAt(1.4, -2.6); await waitState(['landed', 'hand']);
    S = await G(); if (S.phase !== 'play') break;
    if (S.hs === 'landed') { await recallAt(1.4, null, false); }
    await waitFor(() => { const g = window.__game; return g.hammerState === 'hand' || g.phase !== 'play'; });
  }
  await waitFor(() => window.__game.phase === 'fail');
  await page.waitForTimeout(600); await shot('10-fail-card');
  const btn = await page.$('#again'); const bb = await btn.boundingBox();
  const tapBtn = async () => { if (desktop) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); else { await down({ x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 }); await up(); } };
  await tapBtn();
  await page.waitForTimeout(1200); await shot('11-retry-clean');
  if (!full) return;

  // ---- 完整打通 5 关 ----
  for (let m = 0; m < 5; m++) {
    await waitFor(m => window.__game.mission === m && window.__game.phase === 'play', m);
    await page.waitForTimeout(900);
    await shot(`2${m}-m${m + 1}-start`);
    let n = 0;
    while (true) {
      S = await G();
      if (S.phase !== 'play' || S.mission !== m) break;
      await turn(S, n === 0 && m > 0 ? `2${m}-m${m + 1}` : (m === 2 && S.charge >= 4 ? `2${m}-m${m + 1}-thunder` : null), m === 3);
      n++;
      S = await G();
      if (S.phase === 'fail') { await shot(`2${m}-m${m + 1}-FAILED`); throw new Error('bot failed mission ' + (m + 1)); }
      if (S.phase === 'show') { await page.waitForTimeout(1300); await shot(`2${m}-m${m + 1}-clear`); }
    }
  }
  await waitFor(() => window.__game.phase === 'win');
  await page.waitForTimeout(800); await shot('90-win-card');
  console.log('results', JSON.stringify((await G()).results));
  const b2 = await (await page.$('#again')).boundingBox();
  await down({ x: b2.x + b2.width / 2, y: b2.y + b2.height / 2 }); await up();
  await page.waitForTimeout(1200); await shot('91-again-clean');
};
