// quick build check of all 5 stages: jump + warp to the landmark, one chase shot each
export default async (page, { w, h }, shot) => {
  page.setDefaultTimeout(180000);
  await page.goto(page.url().split('?')[0] + '?ts=4'); await page.waitForTimeout(3000);
  console.log('s1', JSON.stringify(await page.evaluate(() => { const s = window.__game.snap(); delete s.plan; return s; })));
  await shot('s0');
  const spots = [[0, 300, 0], [1, 420, 2], [2, 520, 1], [3, 480, 0], [4, 1280, 1]];
  for (const [i, s, lane] of spots) {
    await page.evaluate(([i, s, lane]) => { window.__game.jump(i); window.__game.warp(s, lane); }, [i, s, lane]);
    await page.waitForTimeout(1500);
    console.log('stage', i + 1, JSON.stringify(await page.evaluate(() => { const s = window.__game.snap(); delete s.plan; return s; })));
    await shot('s' + (i + 1));
  }
};
