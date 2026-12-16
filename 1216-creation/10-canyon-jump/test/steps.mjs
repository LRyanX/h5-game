// Full playthrough with real pointer input: node tools/shot.mjs 10 10-canyon-jump/test/steps.mjs --size 390x844,400x580,1440x900
// Test-only URL params: lq=1 (low quality), rs=20 (draw every 20th frame), ts=2 (time scale). 1440 only gets a short check.
import { makeBot } from './bot.mjs';
export default async (page, size, shot) => {
  const url = page.url().split('?')[0] + '?lq=1&rs=20&ts=2';
  await page.goto(url);
  await page.waitForFunction(() => window.__game && window.__frames > 2, null, { timeout: 240000, polling: 500 });
  const snap = async name => { const f = await page.evaluate(() => { window.__forceDraw = true; return window.__frames; }); await page.waitForFunction(f => window.__frames > f + 1, f, { timeout: 120000, polling: 100 }); await shot(name); };
  const ok = (c, m) => { if (!c) throw new Error('CHECK FAILED: ' + m); console.log('  ok', m); };
  const bot = await makeBot(page, size);
  await snap('01-start');
  // mute really toggles
  await page.click('#mute'); ok(await page.evaluate(() => getComputedStyle(document.getElementById('mX')).display !== 'none'), 'mute on');
  await page.click('#mute'); ok(await page.evaluate(() => getComputedStyle(document.getElementById('mX')).display === 'none'), 'mute off');
  const short = size.w > 1000;
  let airShot = false;
  // tracks 1..5 (1440: track 1 only)
  for (let t = 0; t < (short ? 1 : 5); t++) {
    const s = await bot.play('win', async s => { if (!airShot && s.state === 'air' && s.airT > 0.5) { airShot = true; await snap('02-air'); } });
    console.log(`  track ${t + 1}: ${s.card} ${s.time.toFixed(1)}s ${s.landings.join(',')}`);
    ok(s.card && s.card !== 'Wrecked', 'track ' + (t + 1) + ' cleared');
    if (t === 0) await snap('03-t1-result');
    if (t === 4) { await snap('04-final'); ok(await page.evaluate(() => __game.results.filter(Boolean).length === 5), '5 results in summary'); }
    if (short) return;
    await bot.clickCard();
  }
  // Play Again -> clean track 1
  let st = await bot.state();
  ok(st.track === 0 && st.lives === 3 && st.time < 1.5 && st.landings.length === 0 && (await page.evaluate(() => __game.results.length)) === 0, 'Play Again resets to track 1');
  // deliberate fail: track 2 without the boost, straight at the big gap, 3 times
  await page.evaluate(() => __game.skip(1));
  const f = await bot.play('sloppyStraight');
  ok(f.card === 'Wrecked' && f.lives === 0, 'fell 3 times -> Wrecked');
  await snap('05-wrecked');
  await bot.clickCard();
  st = await bot.state();
  ok(st.track === 1 && st.lives === 3 && st.time < 1.5 && st.landings.length === 0 && st.z > 0 && st.state === 'drive', 'Retry -> clean track 2');
  await snap('06-retry');
};
