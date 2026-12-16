// Desktop check (1440x900): real drag + keyboard, a mid-race shot, a deliberate wreck card, retry.
// The machine is heavily loaded, so the screenshot timeout is raised (test-only).
export default async (page, { w, h }, shot) => {
  page.setDefaultTimeout(180000);
  await page.goto(page.url().split('?')[0] + '?ts=4'); await page.waitForTimeout(2500);
  await page.mouse.move(w / 2, h * 0.42); await page.mouse.down(); await page.mouse.move(w / 2 + 160, h * 0.42, { steps: 5 }); await page.mouse.up();
  for (let i = 0; i < 40 && (await page.evaluate(() => window.__game.state)) !== 'race'; i++) await page.waitForTimeout(250);
  await page.waitForTimeout(1500); await page.keyboard.down('Space'); await page.waitForTimeout(1500);
  await shot('d1-race'); await page.keyboard.up('Space');
  const LANES = [-3.2, 0, 3.2];
  for (let i = 0; i < 4000; i++) {
    const st = await page.evaluate(() => window.__game.snap('crash'));
    if (st.card || st.st !== 'race') break;
    const tD = LANES[st.plan.lane];
    if (Math.abs(tD - st.dT) > 0.5) await page.keyboard.press(tD < st.dT ? 'ArrowLeft' : 'ArrowRight');
    await page.waitForTimeout(40);
  }
  for (let i = 0; i < 60 && !(await page.evaluate(() => window.__game.card)); i++) await page.waitForTimeout(250);
  console.log('desk fail', JSON.stringify(await page.evaluate(() => ({ kind: window.__game.endKind, crashes: window.__game.crashes }))));
  await shot('d2-fail-card');
  const bb = await (await page.$('#cBtn')).boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(2500);
  console.log('desk retry', JSON.stringify(await page.evaluate(() => ({ st: window.__game.state, crashes: window.__game.crashes, card: window.__game.card, s: Math.round(window.__game.s) }))));
  await shot('d3-retry');
};
