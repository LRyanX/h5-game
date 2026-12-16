// Real-input bot: swipes (lane / fork), presses and drags (drift), taps the BOOST button,
// reading only the read-only window.__game state. 390x844 plays all 5 stages then Play Again;
// other sizes play stage 1 (+ a deliberate fail and Retry). PLAY=n limits stages raced.
const G = page => page.evaluate(() => { const g = window.__game; return { phase: g.phase, track: g.track, key: g.key, time: g.time, s: g.s, ps: g.ps, pi: g.pi, x: g.x, v: g.v, lane: g.lane, tank: g.tank, boostT: g.boostT, drifting: g.drifting, dDir: g.dDir, charge: g.charge, finish: g.finish, place: g.place, bends: g.bends, forks: g.forks, lm: g.landmarks, stats: g.stats, card: g.card, nodes: g.nodes }; });

const SHOT_AT = { village: g => g.time > 2.2, cliff: g => g.pi === 1 && g.ps > 12, falls: g => g.s > g.lm.tunnel[1] + 1, forest: g => g.pi === 1 && g.ps > 25, summit: g => g.s > g.lm.gates[0] - 28 };

async function raceTrack(page, w, h, shot, tag) {
  const cx = w / 2, cy = h * 0.55, D = Math.max(60, Math.min(w, h) * 0.2);
  const bb = await (await page.$('#boost')).boundingBox();
  let down = false, landmark = false, boostShot = false; const t0 = Date.now(), done = new Set();
  while (Date.now() - t0 < 900000) {
    const g = await G(page);
    if (g.phase === 'won' || g.phase === 'fail') { if (down) { await page.mouse.up(); down = false; } return g; }
    if (g.phase !== 'race') { await page.waitForTimeout(60); continue; }
    if (!landmark && SHOT_AT[g.key](g)) { landmark = true; await shot(`${tag}-${g.key}`); }
    const f = g.forks[0];
    // swipe onto the fork side well before the split
    if (f && !down && g.pi === 0 && g.s > f.s0 - 60 && g.s < f.s0 - 6 && g.lane !== f.side) {
      await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - f.side * 70, cy, { steps: 2 }); await page.mouse.up();
      await page.waitForTimeout(40); continue;
    }
    const bs = g.bends, bi = bs.findIndex((b, j) => b.s1 + 3 > g.s && b.ang >= 60 && !done.has(j)), b = bs[bi];
    const onFork = f && g.s > f.s0 - 4 && g.s < f.s1;
    if (b && !down && !onFork && g.s > b.s0 - (4 + g.v * 0.45)) { await page.mouse.move(cx, cy); await page.mouse.down(); down = true; await page.waitForTimeout(200); }
    if (down && b) {
      if (g.drifting) await page.mouse.move(cx - g.dDir * D * 0.9, cy); // drag to the inside: tight line over the gold leaves
      if (g.s > b.s1 - 1) { done.add(bi); await page.mouse.up(); down = false; }
    }
    if (down && (!b || onFork)) { await page.mouse.up(); down = false; }
    // spend the tank on straights
    if (!down && g.tank >= 0.9 && g.boostT <= 0) {
      const nb = bs.find(q => q.s1 > g.s && q.ang >= 45);
      if (!nb || nb.s0 - g.s > 55 || g.pi) {
        await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
        if (!boostShot && tag === 't1') { boostShot = true; await page.waitForTimeout(400); await shot('t1-boost'); }
      }
    }
    await page.waitForTimeout(25);
  }
  throw new Error('race timeout');
}

async function failTrack(page, w, h) {
  // hold a drift the whole time and drag it wide: walls, no boosts, the rivals finish first
  const cx = w / 2, cy = h * 0.55, D = Math.max(60, Math.min(w, h) * 0.2);
  await page.mouse.move(cx, cy); await page.mouse.down();
  const t0 = Date.now();
  while (Date.now() - t0 < 2400000) {
    const g = await G(page);
    if (g.phase === 'fail' || g.phase === 'won') { await page.mouse.up(); return g; }
    if (g.drifting) await page.mouse.move(cx + g.dDir * D * 1.1, cy);
    await page.waitForTimeout(120);
  }
  await page.mouse.up();
  throw new Error('fail timeout');
}
const waitCard = async page => { for (let i = 0; i < 400; i++) { if ((await G(page)).card) return; await page.waitForTimeout(100); } throw new Error('no card'); };
const clickBtn = async page => { const b = await page.$('#box .btn'); const r = await b.boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(600); };

export default async (page, { w, h }, shot) => {
  const all = w === 390;
  const PLAY = +(process.env.PLAY || (all ? 5 : 1));
  const log = (...a) => console.log(`[${w}x${h}]`, ...a);
  await page.waitForTimeout(300);
  for (let t = 0; t < PLAY; t++) {
    const g = await raceTrack(page, w, h, shot, 't' + (t + 1));
    log(`stage ${t + 1} ${g.key}: ${g.phase} place ${g.place} time ${g.time.toFixed(2)} stats ${JSON.stringify(g.stats)} nodes ${g.nodes}`);
    await waitCard(page); await page.waitForTimeout(900);
    if (t === 0 || t === 4 || g.phase !== 'won') await shot(`t${t + 1}-${g.phase}`);
    if (g.phase !== 'won') { await clickBtn(page); t--; continue; }
    if (t < PLAY - 1 || t === 4) await clickBtn(page);
    if (t === 4) { await page.waitForTimeout(900); await shot('again-clean'); const a = await G(page); log(`after again: stage ${a.track} phase ${a.phase} s ${a.s.toFixed(1)} tank ${a.tank} nodes ${a.nodes}`); }
  }
  if (!all && !process.env.NOFAIL) {
    const f = await failTrack(page, w, h);
    log(`fail run: ${f.phase} place ${f.place} s ${f.s.toFixed(0)}/${f.finish.toFixed(0)} nodes ${f.nodes}`);
    await waitCard(page); await page.waitForTimeout(700); await shot('fail');
    await clickBtn(page); await page.waitForTimeout(500); await shot('fail-retry-clean');
    const g = await G(page); log(`after retry: phase ${g.phase} time ${g.time.toFixed(2)} s ${g.s.toFixed(1)} v ${g.v.toFixed(1)} tank ${g.tank} place ${g.place} nodes ${g.nodes}`);
  }
};
