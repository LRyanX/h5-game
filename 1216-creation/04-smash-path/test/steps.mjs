// Real-input playthrough. The bot only reads window.__game (marker screen positions, busy/card state);
// every smash is a real tap/click on an on-screen arrow. ?ts=3 speeds game time for slow headless frames.
const SOL = [
  [[0, 0, 1], [1, 0, 1]],
  [[1, -1, 0], [0, 0, 1]],
  [[0, 0, 1], [1, -1, 0]],
  [[0, 0, 1], [1, 0, 1]],
  [[1, -1, 0], [0, 0, 1], [2, 0, 1]]
];
export default async (page, { w, h }, shot) => {
  const full = w === 390;
  await page.evaluate(() => { window.__game.ts = 3; });
  const tap = (x, y) => (w < 768 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const G = f => page.evaluate(f);
  const idle = () => page.waitForFunction(() => window.__game.card || !window.__game.busy, null, { timeout: 240000, polling: 200 });
  const card = () => page.waitForFunction(() => window.__game.card, null, { timeout: 240000, polling: 250 });
  async function smash(t, dx, dz) {
    await idle();
    for (let attempt = 0; attempt < 4; attempt++) {
      await page.waitForTimeout(1500); // let the camera settle
      const ms = await G(() => window.__game.markers());
      const m = ms.find(m => m.tower === t && m.dx === dx && m.dz === dz);
      if (!m) throw new Error('marker not found ' + JSON.stringify([t, dx, dz, ms]));
      await tap(m.x, m.y);
      const ok = await page.waitForFunction(() => window.__game.busy, null, { timeout: 5000, polling: 100 }).then(() => true, () => false);
      if (ok) return;
      console.log('retap', t, dx, dz, JSON.stringify(m));
    }
    throw new Error('tap did not start smash');
  }
  async function pressCard() { const b = await G(() => window.__game.cardButton()); await page.waitForTimeout(500); await tap(b.x, b.y); await page.waitForTimeout(1800); }
  async function play(li, tag) {
    const sol = SOL[li];
    for (let i = 0; i < sol.length; i++) {
      const money = li === 0 && i === 0;
      await smash(...sol[i]);
      if (money) {
        const W = (fn) => page.waitForFunction(fn, null, { timeout: 30000, polling: 50 });
        await W(() => window.__game.phase === 'impact');
        await page.evaluate(() => { window.__game.ts = 0.25; });  // slow-mo only for the screenshots
        await page.waitForTimeout(1500); await shot(tag + '-a-smash');
        await W(() => window.__game.phase === 'toppling' && window.__game.tip > 0.4); await shot(tag + '-b-topple');
        await W(() => window.__game.phase === 'landed'); await page.waitForTimeout(300); await shot(tag + '-c-landed');
        await page.evaluate(() => { window.__game.ts = 3; });
      }
    }
    await card(); await page.waitForTimeout(1500);
    await shot(tag + '-win');
    console.log('level', li + 1, await page.evaluate(() => JSON.stringify(window.__game.results)));
  }

  await shot('01-first-screen');
  await play(0, '10-m1');
  if (full) {
    for (let li = 1; li < 5; li++) {
      await pressCard();
      await shot(`${li + 1}0-m${li + 1}-start`);
      await play(li, `${li + 1}1-m${li + 1}`);
    }
    await shot('60-final');
    await pressCard();
    await shot('61-again-clean');
  } else {
    await pressCard();
    await shot('20-m2-start');
    await G(() => window.__game.jump(0)); await page.waitForTimeout(1500);
  }
  // deliberate failure: smash the first tower sideways into the void
  if (full) { await G(() => window.__game.jump(0)); await page.waitForTimeout(1500); }
  await smash(0, 1, 0);
  await card(); await page.waitForTimeout(1200);
  await shot('70-fail');
  await pressCard();
  await shot('71-retry-clean');
  console.log('after retry', await page.evaluate(() => JSON.stringify({ l: window.__game.level, s: window.__game.smashes, h: window.__game.hulk, card: window.__game.card })));
  // crumbling: stand still on mission 4 and fall
  if (!full) return;
  await G(() => window.__game.jump(3)); await page.waitForTimeout(1500);
  await card(); await page.waitForTimeout(800);
  await shot('80-m4-fell');
};
