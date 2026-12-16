// 真实输入试玩：手机尺寸用 CDP 多点触摸（一指拖动转向，另一指按 DRIFT / 点 BOOST），桌面用鼠标拖动 + 键盘 Space/Shift。
// 机器人读 window.__game（车的状态、旗门、道具位置）算出走线，再用真实的按下 / 拖动 / 松手去开车。流程跑在低像素比下，截图前切回正常画质。
// 390x844：故意漏门失败 → Retry → 5 关全部打通（会漂移、加速、吃道具）→ 结局 → Play Again。其它尺寸：首次操作 + 第 1 关 + 失败 + Retry。
export default async (page, { w, h }, shot) => {
  const full = w === 390 && !process.env.QUICK;
  const ONLY = process.env.ONLY != null ? Number(process.env.ONLY) : null;
  await page.goto(page.url().split('?')[0] + '?lq&ts=1', { timeout: 120000 });
  await page.waitForFunction(() => window.__game && window.__game.phase === 'ready', null, { timeout: 180000 });
  await page.waitForTimeout(800);
  const desktop = w >= 1000;
  const cdp = desktop ? null : await page.context().newCDPSession(page);
  const log = (...a) => console.log(`[${w}x${h}]`, ...a);
  async function snap(name) {
    await page.evaluate(() => window.__quality(true)); await page.waitForTimeout(700);
    await page.evaluate(() => window.__hold(true)); await page.waitForTimeout(250);
    await shot(name);
    await page.evaluate(() => { window.__hold(false); window.__quality(false); });
  }
  // —— 触摸：维护当前按下的手指列表，每次把全部手指发给 CDP（多点触摸）——
  const pts = new Map();
  const tp = () => [...pts.entries()].map(([id, [x, y]]) => ({ x, y, id }));
  async function tDown(id, x, y) { pts.set(id, [x, y]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp() }); }
  async function tMove(id, x, y) { pts.set(id, [x, y]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp() }); }
  // CDP 的 touchEnd 会抬起所有手指：抬起一根时，先全部抬起，再把其余手指按回去（转向手指回到中心点再按下，保证拖动的参考点不变）
  async function tUp(id) {
    pts.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    if (pts.size) { if (pts.has(1)) pts.set(1, [w * 0.4, h * 0.6]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp() }); }
  }
  async function down(x, y) { if (desktop) { await page.mouse.move(x, y); await page.mouse.down(); } else await tDown(1, x, y); }
  async function move(x, y) { if (desktop) await page.mouse.move(x, y); else await tMove(1, x, y); }
  async function up() { if (desktop) await page.mouse.up(); else if (pts.has(1)) await tUp(1); }
  const center = async sel => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  async function tap(sel) {
    const [x, y] = await center(sel);
    if (desktop) await page.mouse.click(x, y); else { await tDown(2, x, y); await tUp(2); await page.evaluate(([x, y]) => document.elementFromPoint(x, y).click(), [x, y]); }
  }
  async function driftOn(on) { if (desktop) { if (on) await page.keyboard.down(' '); else await page.keyboard.up(' '); } else { if (on) { const [x, y] = await center('#bDrift'); await tDown(3, x, y); } else await tUp(3); } }
  async function boostTap() { if (desktop) await page.keyboard.press('Shift'); else { const [x, y] = await center('#bBoost'); await tDown(4, x, y); await tUp(4); } }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // 读状态 + 在页面里算出"沿赛道的平滑走线"（旗门 + 顺路的道具做路点，余弦过渡）上前方的目标点
  const S = (look = 26, bias = 0, items = true) => page.evaluate(([look, bias, items]) => {
    const g = window.__game, c = g.car, gs = [];
    for (let i = 0; i < g.nGates; i++) { const q = g.gate(i), p = g.point(q.s); gs.push([q.s, (q.x - p.x) * -p.tz + (q.z - p.z) * p.tx + (i === g.gateIdx ? bias : 0)]); }
    if (items) for (const it of g.items()) if (!it.taken && !gs.some(q => Math.abs(q[0] - it.s) < 18 || Math.abs(q[0] - it.s) < 75 && Math.abs(q[1] - it.off) > 13)) gs.push([it.s, it.off]);
    for (const r of g.ridges()) if (!gs.some(q => Math.abs(q[0] - r.s) < 12)) gs.push([r.s, r.off]);
    gs.sort((a, b) => a[0] - b[0]);
    const s1 = c.s + look + c.speed * 0.45; let prev = [c.s - 1, 0], off = 0, found = false;
    for (const q of gs) { if (q[0] < c.s - 0.5) { prev = q; continue; } if (s1 < q[0]) { const k = Math.max(0, Math.min(1, (s1 - prev[0]) / (q[0] - prev[0]))); off = prev[1] + (q[1] - prev[1]) * (1 - Math.cos(Math.PI * k)) / 2; found = true; break; } prev = q; }
    if (!found) off = prev[1] * Math.max(0, 1 - (s1 - prev[0]) / 40);
    const p = g.point(s1), tx = p.x - p.tz * off, tz = p.z + p.tx * off;
    return { phase: g.phase, stage: g.stage, gi: g.gateIdx, n: g.nGates, car: c, tx, tz, range: g.steerRange, time: g.time, meter: g.meter, boostT: g.boostT, drifting: g.drifting, picked: g.picked };
  }, [look, bias, items]);
  const stats = { drift: 0, boost: 0 };
  async function drive({ sabotage = false, shots = [], play = true } = {}) {
    const cx = w * 0.4, cy = h * 0.6; let held = false, dr = false, taken = new Set(), iter = 0;
    for (;;) {
      const s = await S(26, sabotage ? 11 : 0, play);
      if (s.phase !== 'run' && s.phase !== 'sink' && s.phase !== 'ready') break;
      const c = s.car;
      // 纯追踪：朝前方走线点开，按速度方向（冰上会滑）为主、车头为辅来比较
      const tgt = Math.atan2(-(s.tx - c.x), -(s.tz - c.z)), vy = c.speed > 2 ? Math.atan2(-c.vx, -c.vz) : c.psi;
      const st = Math.max(-1, Math.min(1, (wrap(vy - tgt) * 0.7 + wrap(c.psi - tgt) * 0.3) * 2));
      const x = cx + st * s.range * 0.98;
      if (!held) { await down(cx, cy); held = true; }
      await move(x, cy);
      if (play) {
        // 弯里按住 DRIFT，回正松开；条满且是直路就点 BOOST
        const want = !dr ? (Math.abs(st) > 0.6 && c.speed > 25) : Math.abs(st) > 0.3;
        if (want !== dr) { dr = want; await driftOn(dr); if (dr) stats.drift++; }
        if (s.meter >= 0.45 && Math.abs(st) < 0.25 && s.boostT <= 0 && !dr) { await boostTap(); stats.boost++; }
      }
      for (const sh of shots) if (!taken.has(sh.name) && sh.when(s)) { taken.add(sh.name); await snap(sh.name); }
      if (process.env.DBG) log('dbg t', s.time.toFixed(2), 'gi', s.gi, 'd', c.d.toFixed(2), 'st', st.toFixed(2), 'v', c.speed.toFixed(1), c.surf, 'm', s.meter.toFixed(2), s.drifting);
      if (++iter % 30 === 0) log('drive', s.stage, 'gate', s.gi, '/', s.n, 's', c.s.toFixed(0), 'v', c.speed.toFixed(1), c.surf, 't', s.time.toFixed(1), 'meter', s.meter.toFixed(2), 'picked', s.picked);
      await page.waitForTimeout(20);
    }
    if (dr) await driftOn(false);
    if (held) await up();
    await page.waitForFunction(() => ['card', 'done'].includes(window.__game.phase), null, { timeout: 60000, polling: 100 });
    return page.evaluate(() => ({ phase: window.__game.phase, fail: window.__game.fail, results: window.__game.results, card: document.getElementById('card').className, picked: window.__game.picked, boosts: window.__game.boosts, drifted: +window.__game.drifted.toFixed(1) }));
  }

  // —— 第一次操作 + 故意失败 + Retry ——
  if (ONLY == null) {
    await down(w * 0.4, h * 0.6); await move(w * 0.4 + 40, h * 0.6);
    await page.waitForTimeout(1500); await snap('01-first-drag'); await move(w * 0.4, h * 0.6); await up();
    const r = await drive({ sabotage: true, play: false });
    log('fail run', JSON.stringify(r)); await page.waitForTimeout(600); await snap('10-fail-card');
    await tap('#cBtn'); await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({ phase: window.__game.phase, t: window.__game.time, gi: window.__game.gateIdx, meter: window.__game.meter, car: window.__game.car }));
    log('after retry', JSON.stringify(st)); await snap('11-retry-clean');
  }
  const stages = full ? [0, 1, 2, 3, 4] : [0];
  if (ONLY != null) { await page.evaluate(i => window.__game.skip(i), ONLY); stages.length = 0; stages.push(ONLY); await page.waitForTimeout(500); }
  let gotDrift = false, gotBoost = false;
  for (const i of stages) {
    const shots = [{ name: `2${i}-s${i + 1}-chase`, when: s => s.gi >= Math.ceil(s.n / 2) && !s.drifting }];
    if (w === 390 && !gotDrift) shots.push({ name: '50-drift-sparks', when: s => s.drifting && s.car.speed > 18 && (gotDrift = true) });
    if (w === 390 && !gotBoost) shots.push({ name: '51-boost', when: s => s.boostT > 0.5 && (gotBoost = true) });
    let r = await drive({ shots });
    log('stage', i + 1, JSON.stringify(r));
    let tries = 0;
    while (r.phase === 'card' && r.card.includes('fail') && tries < 3) { tries++; await tap('#cBtn'); await page.waitForTimeout(600); r = await drive({}); log('stage retry', i + 1, JSON.stringify(r)); }
    await page.waitForTimeout(1200);
    if (i === 0 || r.phase === 'done') await snap(r.phase === 'done' ? '40-final' : `3${i}-s${i + 1}-clear`);
    if (r.phase === 'card' && i < stages[stages.length - 1]) { await tap('#cBtn'); await page.waitForTimeout(800); }
    if (r.phase === 'done') { await tap('#fBtn'); await page.waitForTimeout(900); await snap('41-play-again'); log('after play again', JSON.stringify(await page.evaluate(() => ({ phase: window.__game.phase, stage: window.__game.stage, t: window.__game.time, res: window.__game.results.length, meter: window.__game.meter })))); }
  }
  log('bot input stats', JSON.stringify(stats));
};
