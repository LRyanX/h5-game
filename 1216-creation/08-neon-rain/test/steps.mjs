// Real-input playthrough: a mouse drag first, then keyboard lane changes and Space / the NITRO button for boost.
// The in-page planner (window.__game.snap) only *suggests* lane / boost / fork choice; the test performs the inputs.
// 390x844: all 5 stages (forks taken, items, combos), final card, Play Again, a deliberate wreck + Retry.
// 400x580: stage 1 + wreck + Retry.
const SHOTS = { 0: [290, 'landmark'], 1: [470, 'landmark'], 2: [250, 'landmark'], 3: [496, 'landmark'], 4: [1250, 'landmark'] };
const snap = (page, mode, prefer) => page.evaluate(([m, p]) => window.__game.snap(m, p), [mode, prefer]);
async function drive(page, { w, h }, { mode = 'safe', prefer = 'alt', maxMs = 1500000, onTick } = {}) {
  const tEnd = Date.now() + maxMs; let boosting = false;
  const cx = w / 2, cy = h * 0.42;
  while (Date.now() < tEnd) {
    const st = await snap(page, mode, prefer);
    if (st.card || st.st === 'card') break;
    if (st.st === 'race') {
      const p = st.plan, tD = st.lanes[p.lane];
      if (Math.abs(tD - st.dT) > 0.5) {
        if (mode === 'crash') { const dx = (tD - st.dT) / 3.2 * st.lanePx; await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy, { steps: 2 }); await page.mouse.up(); }
        else await page.keyboard.press(tD < st.dT ? 'ArrowLeft' : 'ArrowRight');
      }
      const wantBoost = mode === 'safe' && p.boost;
      if (wantBoost !== boosting) { wantBoost ? await page.keyboard.down('Space') : await page.keyboard.up('Space'); boosting = wantBoost; }
      if (onTick) await onTick(st);
    }
    await page.waitForTimeout(40);
  }
  if (boosting) await page.keyboard.up('Space');
  for (let i = 0; i < 60 && !(await page.evaluate(() => window.__game.card)); i++) await page.waitForTimeout(250);
  return page.evaluate(() => ({ kind: window.__game.endKind, lv: window.__game.lv, rank: window.__game.rank, crashes: window.__game.crashes, grazes: window.__game.grazes, items: window.__game.items, took: window.__game.took, res: window.__game.results }));
}
const clickBtn = async page => { const b = await page.$('#cBtn'); const bb = await b.boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(2200); };

export default async (page, size, shot) => {
  const { w, h } = size, full = w === 390;
  page.setDefaultTimeout(180000);
  await page.goto(page.url().split('?')[0] + '?ts=4'); await page.waitForTimeout(2500);
  // first action: drag one lane left during the countdown
  await page.mouse.move(w / 2, h * 0.42); await page.mouse.down(); await page.mouse.move(w / 2 - 100, h * 0.42, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(1500); await shot('01-drag');
  // hold the on-screen NITRO button once the race is on
  for (let i = 0; i < 40 && (await page.evaluate(() => window.__game.state)) !== 'race'; i++) await page.waitForTimeout(250);
  const nb = await (await page.$('#nitro')).boundingBox();
  await page.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2); await page.mouse.down(); await page.waitForTimeout(1400);
  await shot('02-nitro-button'); await page.mouse.up();
  console.log('after button', JSON.stringify(await page.evaluate(() => ({ v: window.__game.v, nitro: window.__game.nitro }))));
  const levels = full ? 5 : 1; let retries = 0, comboShot = false, itemShot = false, forkShot = false;
  for (let lv = 0; lv < levels; lv++) {
    let lmShot = false, airShot = false;
    const r = await drive(page, size, {
      onTick: async st => {
        if (full && !comboShot && st.combo >= 2) { comboShot = true; await shot('03-combo'); }
        if (full && !itemShot && st.items >= 1) { itemShot = true; await shot('04-item'); }
        if (full && !forkShot && st.road > 0) { forkShot = true; await page.waitForTimeout(400); await shot('05-fork'); }
        if (!lmShot && st.road === 0 && st.p > SHOTS[lv][0]) { lmShot = true; await shot(`t${lv + 1}-landmark`); }
        if (full && lv === 1 && !airShot && st.air && st.p > 650) { airShot = true; await shot('t2-jump'); }
        if (full && lv === 4 && !airShot && st.p > 180 && st.p < 260) { airShot = true; await shot('t5-gate'); }
      }
    });
    console.log('stage', lv + 1, JSON.stringify(r));
    await shot(`t${lv + 1}-card`);
    if (r.kind !== 'win' && retries++ < 4) { console.log('NOT WON, retrying'); await clickBtn(page); lv--; continue; }
    await clickBtn(page);
  }
  if (full) { await shot('90-final'); await clickBtn(page); await shot('91-again-clean'); }
  // deliberate failure: steer into traffic until 3 crashes
  for (let i = 0; i < 40 && (await page.evaluate(() => window.__game.state)) !== 'race'; i++) await page.waitForTimeout(250);
  const f = await drive(page, size, { mode: 'crash' });
  console.log('fail run', JSON.stringify(f));
  await shot('92-fail-card');
  await clickBtn(page); await shot('93-retry-clean');
  console.log('after retry', JSON.stringify(await page.evaluate(() => { const s = window.__game.snap(); delete s.plan; return s; })));
};
