// 每关俯视总览（检查布局）
export default async (page, { w, h }, shot) => {
  await page.goto(page.url().split('?')[0] + '?lq');
  await page.waitForFunction(() => window.__game && window.__game.clock > 0.2, null, { timeout: 180000 });
  const frames = async n => { const c0 = await page.evaluate(() => window.__game.clock); await page.waitForFunction(c => window.__game.clock > c, c0 + 0.05 * n, { timeout: 180000 }); };
  for (let i = 0; i < 5; i++) {
    await page.evaluate(i => { window.__game.jump(i); window.__game.look({ pos: [0, 210, 95], at: [0, 0, 2] }); }, i); await frames(3); await shot('lv' + (i + 1));
  }
};
