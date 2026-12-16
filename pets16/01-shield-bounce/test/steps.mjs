// Real-input playthrough: drag (touch on phones via CDP, mouse on desktop) and release to throw.
// The bot only READS window.__game.bestAim()/worstAim() to choose a screen point; every throw is a real drag.
export default async (page, { w, h }, shot) => {
  const desktop = w >= 1000;
  await page.goto(page.url().split('?')[0] + '?ts=2'); await page.waitForTimeout(1500);
  const cdp = desktop ? null : await page.context().newCDPSession(page);
  const G = () => page.evaluate(() => { const g = __game; return { state: g.state, mission: g.mission, busy: g.busy, card: g.card, shields: g.shieldsLeft, robots: g.robotsLeft, stars: g.stars, throws: g.throws }; });
  const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const down = async (x, y) => desktop ? (await page.mouse.move(x, y), await page.mouse.down()) : T('touchStart', x, y);
  const move = async (x, y) => desktop ? page.mouse.move(x, y) : T('touchMove', x, y);
  const up = async (x, y) => desktop ? page.mouse.up() : T('touchEnd', x, y);
  const idle = () => page.waitForFunction(() => !__game.busy, null, { timeout: 180000, polling: 150 });
  const click = async sel => { const b = await page.$(sel); const r = await b.boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (desktop) await page.mouse.click(x, y); else await page.touchscreen.tap(x, y); await page.waitForTimeout(400); };
  async function throwAt(pick, midShot, flightShot) {
    const hp = await page.evaluate(() => __game.heroOnScreen);
    const sx = hp.x, sy = hp.y - h * 0.1;
    await down(sx, sy);
    const a = await page.evaluate(p => p === 'best' ? __game.bestAim() : __game.worstAim(), pick);
    for (let i = 1; i <= 3; i++) await move(sx + (a.x - sx) * i / 3, sy + (a.y - sy) * i / 3);
    if (midShot) { await page.waitForTimeout(250); await shot(midShot); }
    await up(a.x, a.y);
    if (flightShot) { await page.waitForTimeout(700); await shot(flightShot); }
    await idle();
    console.log(`  M${(await G()).mission + 1} ${pick} angle=${a.angle.toFixed(3)} predicted kills=${a.kills} latency=${(await page.evaluate(() => __game.latency)).toFixed(2)}`);
  }

  console.log('  scene nodes at start', await page.evaluate(() => __game.nodes));
  // ---- full win run ----
  let first = true;
  for (let guard = 0; guard < 60; guard++) {
    const s = await G();
    if (s.state === 'final') break;
    if (s.card) {
      await page.waitForTimeout(1100);
      await shot(s.state === 'fail' ? `m${s.mission + 1}-fail` : `m${s.mission + 1}-clear`);
      await click('#cBtn'); continue;
    }
    if (s.state === 'aim' && !s.busy) { await throwAt('best', first ? '01-aim' : null, first ? '02-flight' : null); first = false; }
    else await page.waitForTimeout(250);
  }
  await page.waitForTimeout(1200); await shot('90-final');
  console.log('  stars', JSON.stringify((await G()).stars));
  await click('#cBtn'); await page.waitForTimeout(1500); await shot('91-again-clean');
  console.log('  after Play Again', JSON.stringify(await G()));
  // ---- deliberate fail in mission 1 ----
  for (let i = 0; i < 3; i++) await throwAt('worst');
  await page.waitForFunction(() => __game.card, null, { timeout: 30000 });
  await page.waitForTimeout(900); await shot('92-fail-card');
  await click('#cBtn'); await page.waitForTimeout(1500); await shot('93-retry-clean');
  console.log('  after Retry', JSON.stringify(await G()));
  console.log('  scene nodes at end', await page.evaluate(() => __game.nodes));
};
