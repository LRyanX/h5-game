// 真实输入打通 5 关：小屏用 CDP 触摸摇杆 + 点按钮，桌面用 WASD + 鼠标点按钮。
// 机器人只读 window.__game（位置、车、滴水相位）决定往哪推摇杆；所有移动/切换/推书都来自真实输入。
// 测试用 ?lq（低画质）+ ?ts=2（游戏时间加速）；最后的结局/失败画面截图前不跳关。
export default async (page, { w, h }, shot) => {
  const desktop = w >= 1000;
  await page.goto(page.url().split('?')[0] + '?lq&ts=2');
  await page.waitForFunction(() => window.__game && window.__game.clock > 0.2, null, { timeout: 60000 });
  const cdp = desktop ? null : await page.context().newCDPSession(page);
  const ox = Math.round(w * 0.45), oy = Math.round(h * 0.62);
  let touching = false; const down = new Set();
  const S = () => page.evaluate(() => { const g = window.__game; return { mode: g.mode, level: g.level, lives: g.lives, hero: g.hero, cars: g.cars, drips: g.drips, books: g.books, blocks: g.blocks, hint: g.hint, endKind: g.endKind }; });
  const wait = ms => page.waitForTimeout(ms);

  async function push(jx, jz) {
    if (desktop) {
      const want = new Set(), m = Math.hypot(jx, jz) || 1;
      if (jx / m > 0.38) want.add('KeyD'); if (jx / m < -0.38) want.add('KeyA');
      if (jz / m > 0.38) want.add('KeyS'); if (jz / m < -0.38) want.add('KeyW');
      if (Math.hypot(jx, jz) < 0.05) want.clear();
      for (const k of [...down]) if (!want.has(k)) { await page.keyboard.up(k); down.delete(k); }
      for (const k of want) if (!down.has(k)) { await page.keyboard.down(k); down.add(k); }
      return;
    }
    if (Math.hypot(jx, jz) < 0.05) { if (touching) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); touching = false; } return; }
    if (!touching) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ox, y: oy, id: 1 }] }); touching = true; }
    const m = Math.max(1, Math.hypot(jx, jz));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ox + jx / m * 50, y: oy + jz / m * 50, id: 1 }] });
  }
  const stop = () => push(0, 0);
  async function toggle() {
    await stop();
    const b = await page.locator('#size').boundingBox();
    if (desktop) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); else await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await wait(900);
  }
  // 走到 (tx,tz)；返回 'ok' | 'dead' | 'timeout' | 'clear'
  async function goTo(tx, tz, { tol, timeout = 40000, abortIf } = {}) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const s = await S();
      if (s.mode === 'dead') { await stop(); return 'dead'; }
      if (s.mode !== 'play') { await stop(); return s.mode; }
      if (abortIf && abortIf(s)) { await stop(); return 'abort'; }
      const dx = tx - s.hero.x, dz = tz - s.hero.z, d = Math.hypot(dx, dz), t = tol ?? (s.hero.big ? 2.5 : 0.45);
      if (d < t) { await stop(); return 'ok'; }
      const k = Math.min(1, d / (s.hero.big ? 6 : 1.2)) ;
      await push(dx / d * Math.max(0.45, k), dz / d * Math.max(0.45, k));
      await wait(60);
    }
    await stop(); return 'timeout';
  }
  async function path(pts, o) { for (const [x, z] of pts) { const r = await goTo(x, z, o); if (r !== 'ok') return r; } return 'ok'; }
  async function waitMode(m, ms = 60000) { await page.waitForFunction(m => window.__game.mode === m, m, { timeout: ms, polling: 150 }); }
  async function waitLevel(i) { await page.waitForFunction(i => window.__game.level === i && window.__game.mode === 'play', i, { timeout: 90000, polling: 200 }); await wait(500); }
  async function ensure(big) { const s = await S(); if (s.hero.big !== big) await toggle(); }
  async function holdUntil(jx, jz, cond, ms = 20000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await S(); if (cond(s)) break; await push(jx, jz); await wait(60); } await stop(); }
  const log = (...a) => console.log(`[${w}x${h}]`, ...a);
  // 等滴水刚落下（安全窗口开始）
  async function afterDrip(i) { await page.waitForFunction(i => { const d = window.__game.drips[i]; return d.t > 1.2 && d.t < 1.45; }, i, { timeout: 20000, polling: 30 }); }

  // 引导检查：读当前步骤，和期望不符就打 MISMATCH；第一次出现边缘箭头时截图
  let edgeShot = false;
  async function GU(tag, want) {
    const g = await page.evaluate(() => window.__game.guide);
    log('guide', tag, 'step', g && g.step, g && g.label, g && g.edge ? 'edge' : 'onscreen', g && g.pulse ? 'pulse' : '', '"' + (await page.evaluate(() => window.__game.hint)) + '"', want !== undefined && (!g || ![].concat(want).includes(g.step)) ? 'MISMATCH' : '');
    if (g && g.edge && !edgeShot) { edgeShot = true; await shot('g-edge'); }
  }
  const only = h === 580 ? 2 : w >= 1000 ? 1 : 5;

  // ---------- 关 1：厨房（变大 → 变小 → 变大） ----------
  await shot('01-start'); await GU('L1 start', 0);
  await goTo(0, 1.5);
  await shot('02-first-move');
  if (w < 1000 && h > 600) { await wait(5200); await GU('L1 idle', 0); await shot('g-nudge'); }
  await toggle(); await shot('03-grow'); await GU('L1 big', 0);
  await path([[-10, -12], [-11, -17.5]]);
  await shot('04-big-at-door'); await GU('L1 door', 1);
  await toggle();
  let r = await path([[-11, -21], [-2, -22.5], [-2, -29], [6, -33.5]]);
  log('L1 under door', r);
  await shot('05-under-door'); await GU('L1 pantry', 2);
  await toggle(); await goTo(3, -38, { tol: 1.5 });
  await waitMode('clear'); await shot('06-L1-clear');
  if (only < 2) return;
  await waitLevel(1); await GU('L2 start', 0);

  // ---------- 关 2：书房（变大跨线 → 推红书 → 变小爬坡 → 钻笔记本） ----------
  await goTo(0, -1); await toggle();
  await path([[-12, -4], [-12, -7.5]]); await GU('L2 push', [1, 2]);
  await holdUntil(0, -1, s => s.books[0] !== 'stand', 8000);
  await page.waitForFunction(() => window.__game.books[0] === 'down', null, { timeout: 20000 });
  await shot('07-book-ramp'); await GU('L2 ramp', 2);
  await toggle();
  r = await path([[-12, -15.2], [-12, -21], [-12, -27.5]], { tol: 0.6 }); await GU('L2 desk', 3); await shot('g-L2-desk');
  r = await path([[-15, -32], [-15, -37]], { tol: 0.6 });
  log('L2', r);
  await waitMode('clear'); await shot('08-L2-clear');
  if (only < 3) return;
  await waitLevel(2); await GU('L3 start', 0);

  // ---------- 关 3：浴室（变大趟水 → 柜前变小 → 躲滴水） ----------
  await goTo(0, -2); await toggle();
  await path([[-3, -15], [-3, -24]]); await GU('L3 gap', 1); await shot('g-L3-gap');
  await toggle();
  await shot('09-bath-small');
  r = await path([[-3, -29], [-3, -32], [-3, -33.5]]);
  log('L3 inside', r); await GU('L3 inside', 2);
  for (let attempt = 0; attempt < 3; attempt++) {
    r = await path([[-3, -33.5]]);
    if (r === 'ok') { await afterDrip(3); r = await path([[6, -33.5]]); }
    if (r === 'ok') { await afterDrip(4); r = await path([[10.5, -33.5], [14, -34.5]]); }
    if (r === 'ok') { await afterDrip(5); r = await path([[14, -40]]); }
    if (r !== 'dead') break;
    log('L3 slipped, retry'); await page.waitForFunction(() => window.__game.mode === 'play', null, { timeout: 20000 }); await wait(400);
  }
  log('L3', r);
  await waitMode('clear', 30000); await shot('10-L3-clear');
  await waitLevel(3); await GU('L4 start', 0); await shot('g-L4-start');

  // ---------- 关 4：儿童房（变大推积木堵车 → 变小穿跑道 → 床底） ----------
  await path([[-8, 0]]); await toggle();
  await goTo(-8, -1.5, { tol: 1 });
  await holdUntil(0, -1, s => s.blocks[0].z0 <= -25, 20000);
  await shot('11-block-on-track'); await GU('L4 bed', 1);
  let s4 = await S(); const crossX = s4.cars[0].x > -8 ? -20 : 6;
  log('L4 car at', s4.cars[0].x.toFixed(1), 'cross at', crossX);
  await toggle();
  r = await path([[crossX, -15], [crossX, -18]]);
  r = await path([[crossX, -30], [crossX, -36]], { tol: 0.6 }); await GU('L4 chip', 2);
  r = await path([[12, -36], [12, -42]], { tol: 0.6 });
  log('L4', r);
  await waitMode('clear', 30000); await shot('12-L4-clear');
  await waitLevel(4); await GU('L5 start', 0);

  // ---------- 关 5：客厅（变大过果汁 → 推绿书 → 变小爬坡 → 纸巾盒） ----------
  await goTo(0, -1); await toggle();
  await path([[0, -10], [0, -12.5]]); await GU('L5 push', [1, 2]);
  await holdUntil(0, -1, s => s.books[0] !== 'stand', 8000);
  await page.waitForFunction(() => window.__game.books[0] === 'down', null, { timeout: 20000 });
  await GU('L5 ramp', 2); await shot('g-L5-ramp');
  await toggle();
  r = await path([[0, -19.3], [0, -25], [0, -31]], { tol: 0.6 }); await GU('L5 table', 3);
  r = await path([[12, -33], [12, -40]], { tol: 0.6 });
  log('L5', r);
  await waitMode('end', 30000);
  await wait(4500); await shot('90-win');
  // Play Again → 回到第 1 关干净状态
  const ag = await page.locator('#again').boundingBox();
  if (desktop) await page.mouse.click(ag.x + ag.width / 2, ag.y + ag.height / 2); else await page.touchscreen.tap(ag.x + ag.width / 2, ag.y + ag.height / 2);
  await waitLevel(0); await shot('91-again-clean');
  log('after again', JSON.stringify(await S()));

  // ---------- 故意失败：小号跳进水洼 3 次 ----------
  for (let i = 0; i < 3; i++) { await goTo(0, -6, { tol: 0.5 }); await wait(400); await page.waitForFunction(() => window.__game.mode !== 'dead', null, { timeout: 20000 }); log('splash', i + 1); }
  await waitMode('fail', 20000); await wait(4500); await shot('93-fail');
  const rb = await page.locator('#again').boundingBox();
  if (desktop) await page.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2); else await page.touchscreen.tap(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await waitLevel(0); await shot('94-retry-clean');
  log('after retry', JSON.stringify(await S()));
};
