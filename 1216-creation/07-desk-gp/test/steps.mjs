// 真实输入实测：鼠标/触摸按住拖动转向，按"好司机"建议（__game.hint）实时拖动。
// 流程：第1关赢 → 第2关故意贴墙得第4 → Retry（检查状态清零）→ 第2关赢 → 3、4、5关 → 杯赛结局 → Play Again（检查重置）
export default async (page, { w, h }, shot) => {
  const big = w > 1000 || !!process.env.DGP_L1;
  await page.goto(page.url().split('?')[0] + '?lq&ts=2');
  await page.waitForFunction(() => window.__game && window.__game.clock > 0.1, null, { timeout: 180000 });
  const G = () => page.evaluate(() => { const g = window.__game; return { mode: g.mode, level: g.level, place: g.place, lap: g.lap, raceT: g.raceT, prog: g.prog, seg: g.seg, mem: g.mem, results: g.results }; });
  const log = async t => console.log(t, JSON.stringify(await G()));
  const cx = w / 2, cy = h * 0.62, span = Math.min(w, h) * 0.2;
  await shot('01-countdown');
  // 一场比赛：mode='drive' 跟建议开；mode='wall' 一直往右打死贴墙
  async function race(tag, how) {
    await page.waitForFunction(() => window.__game.mode === 'count' || window.__game.mode === 'race', null, { timeout: 60000 });
    await page.mouse.move(cx, cy); await page.mouse.down();
    let shotRace = false, t0 = Date.now();
    while (true) {
      const st = await page.evaluate(() => ({ m: window.__game.mode, hint: window.__game.hint(), p: window.__game.prog, seg: window.__game.seg }));
      if (st.m === 'result') break;
      const u = how === 'wall' ? 1 : st.hint;
      await page.mouse.move(cx + u * span, cy);
      if (!shotRace && st.p > 0.55) { shotRace = true; await shot(tag + '-race'); }
      if (Date.now() - t0 > 600000) { console.log('TIMEOUT', tag); break; }
    }
    await page.mouse.up();
    await page.waitForTimeout(700); await log(tag + ' result'); console.log('dbg', JSON.stringify(await page.evaluate(() => window.__game.dbg))); await shot(tag + '-result');
  }
  const click = async () => { const b = await page.$('#go'); const bb = await b.boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.waitForTimeout(900); };
  await log('start');
  await race('L1', 'drive');
  if (big) return;
  await click(); await log('L2 loaded');
  await race('L2fail', 'wall');
  await click(); await page.waitForTimeout(300); await log('after Retry'); await shot('L2-retry');
  await race('L2', 'drive'); await click();
  await race('L3', 'drive'); await click();
  await race('L4', 'drive'); await click();
  await race('L5', 'drive');
  await shot('final');
  await click(); await page.waitForTimeout(400); await log('after Play Again'); await shot('again');
};
