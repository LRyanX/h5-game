// landmark check: warp to each stage's landmark and take a chase shot (HUD on)
export default async (page, { w, h }, shot) => {
  page.setDefaultTimeout(180000);
  await page.goto(page.url().split('?')[0] + '?ts=2'); await page.waitForTimeout(2500);
  const spots = [['a-fork', 0, 270, 0], ['b-helix', 1, 420, 1], ['c-roof', 1, 640, 1], ['d-spire', 2, 230, 1], ['e-split', 3, 470, 0], ['f-gate', 4, 120, 1], ['g-market', 4, 340, 0]];
  for (const [name, i, s, lane] of spots) {
    await page.evaluate(([i, s, lane]) => { window.__game.jump(i); window.__game.warp(s, lane); }, [i, s, lane]);
    await page.waitForTimeout(2500);
    await shot('look-' + name);
  }
};
