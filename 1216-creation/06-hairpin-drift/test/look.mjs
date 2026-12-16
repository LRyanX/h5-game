// Phase A look shots: 00-open = chase view (auto), then car close-ups.
const views = (process.env.VIEWS || 'chase,car,back').split(',');
export default async (page, size, shot) => {
  await page.waitForTimeout(1200);
  for (const v of views) {
    await page.evaluate(n => window.__look(n), v);
    await page.waitForTimeout(1200);
    await shot('look-' + v);
  }
};
