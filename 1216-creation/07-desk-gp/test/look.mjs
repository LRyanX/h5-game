// 质感图：追尾镜头（新）、主角车近景、车尾、对手车。
export default async (page, { w, h }, shot) => {
  await page.waitForFunction(() => window.__game && window.__game.clock > 0.2, null, { timeout: 180000 });
  const frames = async n => { const c0 = await page.evaluate(() => window.__game.clock); await page.waitForFunction(c => window.__game.clock > c, c0 + 0.05 * n, { timeout: 180000 }); };
  await frames(3); await shot('chase');
  await page.waitForFunction(() => window.__game.raceT > 1.2, null, { timeout: 180000 }); await shot('chase-run');
  await page.evaluate(() => window.__game.look({ yaw: -2.55, d: 12.5, h: 2.6 })); await frames(3); await shot('car');
  await page.evaluate(() => window.__game.look({ yaw: -0.5, d: 11, h: 3.2 })); await frames(3); await shot('car-rear');
  await page.evaluate(() => window.__game.look({ yaw: 2.2, d: 11, h: 2.5, car: 1 })); await frames(3); await shot('rival');
};
