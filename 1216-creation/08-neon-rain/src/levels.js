// Five stages, each with its own landmark and its own decision:
// 1 Downtown Fork   – wide boulevard (traffic, red light) or the back-alley shortcut (narrow, puddle jumps, dumpsters).
// 2 Spiral Garage   – inner line of the helix is shorter but nitro throws you into the outer wall; save nitro for the rooftop jump.
// 3 Skyway Sweep    – big bends around the Neon Spire, or the unfinished express deck that needs nitro to clear its gap.
// 4 Tunnel Chase    – police on your tail and roadblocks in the main tube; the dark service tube is shorter but tight.
// 5 Lantern Bridge  – lantern street with a night-market cut, then a sprint over the harbor bridge.
import { rnd, setSeed } from './tex.js';

export const VP = 36, VN = 57, VT = 20;          // cruise / nitro / traffic speed (m/s)
const S = (env, len, k = 0, rise = 0, o = {}) => ({ env, len, k, rise, ...o });

export const LEVELS = [
  {
    name: 'Downtown Fork', short: 'FORK', tip: 'Boulevard or the alley shortcut?', seed: 11, mode: 'race', rivals: [1.0, 1.02, 1.04], ground: 0,
    segs: [S('city', 320), S('city', 63, 1 / 80), S('city', 100), S('city', 126, -1 / 80), S('city', 100), S('city', 63, 1 / 80), S('city', 240), S('city', 120, -1 / 200), S('city', 520)],
    finish: 1560, inter: [1130],
    forks: [{ a: 320, b: 772, side: -1, env: 'alley', hw: 3.4, lanes: [-1.5, 1.5], tan: 0.5, sign: ['BOULEVARD', 'ALLEY'],
      kickers: [{ s: 80, len: 6, h: 0.9 }, { s: 250, len: 6, h: 0.9 }],
      splash: [[140, 18, 0], [300, 16, 1]],
      items: [[60, 1, 'nitro'], [190, 0, 'nitro'], [215, 1, 'shield'], [335, 0, 'nitro']],
      obstacles: [[120, 1, 'dumpster'], [175, 1, 'crates'], [278, 0, 'dumpster']] }],
    items: [[560, 2, 'shield'], [1000, 0, 'nitro']], splash: [[930, 22, 2]],
    landmark: 'raincity', rows: { gap: [60, 84], two: 0.4 }, cycle: ['nitro', 'nitro', 'emp']
  },
  {
    name: 'Spiral Garage', short: 'GARAGE', tip: 'Inner line is shorter. Save nitro for the jump', seed: 23, mode: 'race', rivals: [1.01, 1.03, 1.05], ground: 0,
    segs: [S('city', 230), S('garage', 352, 1 / 28, 22, { lin: true }), S('roof', 130), S('roof', 46, 0, -5, { gap: true, lin: true }), S('roof', 110), S('sky', 240, -1 / 130, -17), S('city', 380)],
    finish: 1400, kick: [{ s: 703, len: 9, h: 1.6, gap: true }],
    items: [[330, 2, 'nitro'], [430, 2, 'nitro'], [520, 2, 'shield'], [630, 0, 'nitro'], [650, 2, 'nitro'], [1150, 1, 'ghost']],
    splash: [[1240, 20, 0]],
    landmark: 'garage', rows: { gap: [62, 86], two: 0.35 }, cycle: ['nitro', 'ghost', 'nitro']
  },
  {
    name: 'Skyway Sweep', short: 'SKYWAY', tip: 'Express deck: hit the gap with nitro', seed: 37, mode: 'race', rivals: [0.99, 1.01, 1.03], ground: -26,
    segs: [S('city', 150), S('sky', 160, 0, 12), S('sky', 260, 1 / 110), S('sky', 80), S('sky', 320, -1 / 125, -4), S('sky', 90), S('sky', 230, 1 / 100, 6), S('sky', 200, 0, -8), S('sky', 260)],
    finish: 1660,
    forks: [{ a: 640, b: 980, side: -1, env: 'build', hw: 3.4, lanes: [-1.5, 1.5], tan: 0.32, sign: ['SKYWAY', 'EXPRESS'],
      gapAt: 0.5, gapLen: 30, items: [[60, 0, 'nitro'], [110, 1, 'nitro']], splash: [], obstacles: [[150, 0, 'cones']] }],
    items: [[470, 2, 'nitro'], [1240, 2, 'shield'], [1300, 0, 'emp']], splash: [[1120, 20, 2]],
    landmark: 'spire', rows: { gap: [62, 86], two: 0.35 }, cycle: ['nitro', 'emp', 'shield']
  },
  {
    name: 'Tunnel Chase', short: 'CHASE', tip: 'Police! Escape. Ghost smashes roadblocks', seed: 41, mode: 'chase', ground: 0,
    segs: [S('city', 200), S('tunnel', 300), S('tunnel', 157, 1 / 150), S('tunnel', 314, -1 / 150), S('tunnel', 157, 1 / 150), S('tunnel', 280), S('city', 300)],
    finish: 1620, cop: { lead: 105, k: 1.12 },
    roadblocks: [[420, 2], [860, 0], [1330, 1]],     // [s, open lane]
    forks: [{ a: 500, b: 1128, side: -1, env: 'service', hw: 3.4, lanes: [-1.5, 1.5], tan: 0.5, sign: ['TUBE A', 'TUBE B'],
      splash: [[200, 18, 0], [380, 16, 1]], items: [[120, 1, 'nitro'], [290, 0, 'shield'], [440, 1, 'nitro']],
      obstacles: [[260, 1, 'crates'], [330, 0, 'crates']] }],
    items: [[390, 0, 'ghost'], [700, 1, 'emp'], [1260, 2, 'nitro']], splash: [],
    landmark: 'split', rows: { gap: [64, 88], two: 0.3 }, cycle: ['nitro', 'emp', 'nitro']
  },
  {
    name: 'Lantern Bridge', short: 'BRIDGE', tip: 'Night-market cut, then sprint the bridge', seed: 53, mode: 'race', rivals: [1.02, 1.04, 1.06], ground: 0, water: -7,
    segs: [S('city', 170), S('lantern', 200), S('lantern', 63, 1 / 80), S('lantern', 100), S('lantern', 126, -1 / 80), S('lantern', 100), S('lantern', 63, 1 / 80), S('city', 140),
      S('bridge', 220, 0, 22), S('bridge', 560), S('bridge', 200, -1 / 300), S('bridge', 220, 0, -8), S('bridge', 120)],
    finish: 2200, towers: [1260, 1640],
    forks: [{ a: 370, b: 822, side: -1, env: 'market', hw: 3.4, lanes: [-1.5, 1.5], tan: 0.5, sign: ['LANTERN ST', 'MARKET'],
      kickers: [{ s: 200, len: 6, h: 0.9 }], splash: [[120, 16, 1], [280, 16, 0]],
      items: [[70, 0, 'nitro'], [160, 1, 'ghost'], [240, 0, 'nitro'], [330, 1, 'nitro']],
      obstacles: [[100, 0, 'crates'], [300, 1, 'dumpster']] }],
    items: [[1400, 2, 'emp'], [1800, 0, 'nitro'], [1950, 2, 'shield']], splash: [[1050, 20, 0]],
    landmark: 'bridge', rows: { gap: [58, 80], two: 0.42 }, cycle: ['nitro', 'shield', 'emp']
  }
];

// main-road traffic, laid out in "meeting" coordinates (where a cruising player reaches them).
// Every few rows an item sits just in front of a car: grab it, then dodge.
export function trafficScript(lv, envAt) {
  setSeed(lv.seed * 7 + 3);
  const out = [], items = [], toS0 = m => 10 + (m - 10) * (VP - VT) / VP;
  const add = (m, lane, type) => out.push({ type, lane, s0: toS0(m) + (rnd() - 0.5) * 4 });
  const blocked = m => (lv.inter || []).some(i => Math.abs(m - i) < 60) || (lv.forks || []).some(f => (m > f.a - 70 && m < f.a + 15) || Math.abs(m - f.b) < 35) ||
    (lv.roadblocks || []).some(([s]) => Math.abs(m - s) < 45) || (lv.kick || []).some(k => m > k.s - 160 && m < k.s + 80) ||
    ['roof'].includes(envAt(m)) || ['roof'].includes(envAt(toS0(m)));
  add(90, 1, 'bus');
  let m = 170, prevFree = 1, row = 0, ci = 0;
  while (m < lv.finish - 40) {
    if (blocked(m)) { m += 20; continue; }
    const pick = () => { const r = rnd(); return r < 0.28 ? 'bus' : r < 0.62 ? 'taxi' : 'sedan'; };
    let taken = [];
    if (rnd() < lv.rows.two) {
      let free = Math.floor(rnd() * 3); if (Math.abs(free - prevFree) === 2 && rnd() < 0.5) free = 1;
      for (const l of [0, 1, 2]) if (l !== free) { add(m + (l === 0 ? 0 : rnd() * 6), l, pick()); taken.push(l); }
      prevFree = free;
    } else {
      const l = Math.floor(rnd() * 3); add(m, l, pick()); taken.push(l); prevFree = (l + 1 + Math.floor(rnd() * 2)) % 3;
    }
    if (row++ % 3 === 1) items.push([m - 16, taken[Math.floor(rnd() * taken.length)], lv.cycle[ci++ % lv.cycle.length]]);
    m += lv.rows.gap[0] + rnd() * (lv.rows.gap[1] - lv.rows.gap[0]);
  }
  return { rows: out, items };
}
