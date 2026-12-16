// 质感图：起点追尾镜头（游戏视角）
export default async (page, { w, h }, shot) => {
  await page.waitForFunction(() => window.__game && window.__game.phase === 'ready', null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__hold(true));
  await page.waitForTimeout(400);
  await shot('A-chase');
};
