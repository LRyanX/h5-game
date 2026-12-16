// Phase A look shots: 00-open = mission-1 overview (auto), then hero close-ups.
export default async (page, size, shot) => {
  for (const v of ['hero', 'back']) {
    await page.evaluate(n => window.__look(n), v);
    await page.waitForTimeout(900);
    await shot('look-' + v);
  }
};
