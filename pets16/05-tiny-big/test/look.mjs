// 正常画质验收图：?hq 禁止自动降级。头盔特写、每关开场、变大镜头。
export default async (page, { w, h }, shot) => {
  await page.goto(page.url().split('?')[0] + '?hq');
  await page.waitForFunction(() => window.__game && window.__game.clock > 0.2, null, { timeout: 120000 });
  const frames = async n => { const c0 = await page.evaluate(() => window.__game.clock); await page.waitForFunction(c => window.__game.clock > c, c0 + 0.05 * n, { timeout: 120000 }); };
  await page.evaluate(() => window.__game.look({ yaw: 0.55, d: 0.95 })); await frames(3); await shot('h-helmet');
  await page.evaluate(() => window.__game.look({ yaw: 2.4, d: 1.0 })); await frames(3); await shot('h-helmet-side');
  await page.evaluate(() => window.__game.look(null));
  for (let i = 0; i < 5; i++) { await page.evaluate(i => window.__game.jump(i), i); await frames(8); await shot('l' + (i + 1)); }
  await page.evaluate(() => window.__game.jump(0)); await frames(4);
  const b = await page.locator('#size').boundingBox();
  if (w < 1000) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await frames(30); await shot('big');
};
