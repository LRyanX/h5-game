// Look-dev shots (static framing): node tools/shot.mjs 10 10-canyon-jump/test/look.mjs --size 390x844,1440x900
export default async (page, { w, h }, shot) => {
  const views = (process.env.VIEWS || 'close,chase').split(',');
  await page.waitForFunction(() => window.__game, null, { timeout: 180000 });
  for (const v of views) {
    const f0 = await page.evaluate(v => { window.__game.look(v); return window.__frames || 0; }, v);
    await page.waitForFunction(f0 => (window.__frames || 0) > f0 + 1, f0, { timeout: 300000, polling: 1000 });
    await shot('look-' + v);
  }
};
