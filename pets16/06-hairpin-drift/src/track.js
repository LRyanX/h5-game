// Stages: path geometry (exact arcs), real elevation (terrain-following + designed crests /
// jumps), forks (alternate branches that rejoin), items, hazards and landmark anchors.
// Track space: s along a path, x lateral (+ = left). Heading a: t = (-sin a, 0, -cos a).
import * as THREE from 'three';

export const ROAD_W = 8.6;
export const W2 = ROAD_W / 2;
export const RAIL_X = -(W2 + 0.75);
export const BANK_X = W2 + 0.85;
export const START_S = 25;

const S_ = l => ['S', l], A_ = (r, d) => ['A', r, d];
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const nz = (x, z) => Math.sin(x * 0.031 + Math.sin(z * 0.023) * 1.7) * Math.cos(z * 0.027 - x * 0.011) + 0.5 * Math.sin(x * 0.083 + z * 0.061);

// field(x,z): the landform the road is laid on (road height follows it, smoothed).
// bump: designed offsets along s [[s0, s1, height, 'hump'|'ramp']].
export const TRACKS = [
  { key: 'village', name: 'Lantern Village', tip: 'Stacked hairpins: chain drifts, mind the goat', vmax: 40,
    segs: [S_(75), A_(14, 180), S_(80), A_(14, -180), S_(80), A_(14, 180), S_(55), A_(32, -70), S_(75)],
    field: (x, z) => -x * 0.24 + nz(x, z) * 1.5, bump: [[330, 380, 1.2, 'hump']],
    hazards: [{ type: 'goat', at: 0.47 }], gold: [0, 1, 2], nitro: [{ bend: 2 }], grip: [{ bend: 1 }],
    sky: 0 },
  { key: 'cliff', name: 'Cliff Road', tip: 'Swipe right for the cliff ledge: shorter, no rail', vmax: 43,
    segs: [S_(80), A_(70, -30), S_(35), A_(45, 45), S_(30), A_(28, -95), S_(60), A_(40, 60), S_(40), A_(55, -40), S_(75)],
    side: { drop: 95 }, elev: [[0, 0], [150, 6], [260, 10], [420, 4], [560, 0]], bump: [[300, 350, 3.2, 'hump']],
    fork: { bend: 2, side: -1, kind: 'ledge' },
    hazards: [{ type: 'rocks', from: 0.6, to: 0.8 }], gold: [2], nitro: [{ branch: true }], grip: [{ bend: 4 }],
    sky: 1 },
  { key: 'falls', name: 'Falls Bridge', tip: 'Tunnel, then the bridge: wet stone is slippery', vmax: 43,
    segs: [S_(70), A_(55, 30), S_(25), A_(60, -45), S_(70), S_(95), A_(30, 75), S_(35), A_(20, -125), S_(75)],
    tunnel: [128, 236], bridge: [248, 333], elev: [[0, 0], [120, 3], [236, -3], [335, -3], [529, 2]],
    hazards: [{ type: 'wet', at: [[262, 276], [296, 310], [340, 352]] }], gold: [1, 3], nitro: [{ s: 242, x: 1.6 }], grip: [{ bend: 3 }],
    sky: 2 },
  { key: 'forest', name: 'Forest Run', tip: 'Swipe left for the gravel shortcut. Watch the tractor', vmax: 44,
    segs: [S_(70), A_(45, 45), S_(40), A_(36, -60), S_(30), A_(26, 120), S_(55), A_(32, -80), S_(40), A_(45, 55), S_(75)],
    field: (x, z) => nz(x * 1.3, z * 1.3) * 5, bump: [[115, 160, 3.2, 'hump'], [338, 354, 1.9, 'ramp']],
    fork: { bend: 2, side: 1, kind: 'gravel' },
    hazards: [{ type: 'tractor', at: 0.36, speed: 9 }], gold: [3], nitro: [{ branch: true }], grip: [{ bend: 3 }],
    sky: 3 },
  { key: 'summit', name: 'Summit Gate', tip: 'Through the maple gates to the observatory', vmax: 44,
    segs: [S_(70), A_(18, 165), S_(55), A_(18, -165), S_(40), S_(55), A_(40, 55), S_(35), A_(16, -150), S_(80)],
    cone: true, bump: [[262, 300, 2.4, 'hump']],
    gates: [0.47, 0.52, 0.57], gold: [0, 1, 3], nitro: [{ bend: 3 }], grip: [{ bend: 1 }],
    sky: 4 }
];

// ---------------------------------------------------------------- paths
function makePath(pts, ys, closedInfo = {}) {
  // pts: [[x,z]...] at ~0.5 m spacing; ys: heights
  const N = pts.length - 1, P = [], T = [], L = [], K = [], Sd = [];
  let s = 0;
  for (let i = 0; i <= N; i++) {
    if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    P.push(new THREE.Vector3(pts[i][0], ys[i], pts[i][1])); Sd.push(s);
  }
  const head = [];
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const dy = P[Math.min(N, i + 1)].y - P[Math.max(0, i - 1)].y;
    const t = new THREE.Vector3(dx / l, dy / (Sd[Math.min(N, i + 1)] - Sd[Math.max(0, i - 1)] || 1), dz / l);
    T.push(t); L.push(new THREE.Vector3(dz / l, 0, -dx / l)); head.push(Math.atan2(-dx, -dz));
  }
  for (let i = 0; i <= N; i++) {
    const i0 = Math.max(0, i - 2), i1 = Math.min(N, i + 2);
    let dh = head[i1] - head[i0]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    K.push(dh / ((Sd[i1] - Sd[i0]) || 1));
  }
  const S = { P, T, L, K, s: Sd, N, len: s, ...closedInfo };
  S.idx = q => { let lo = 0, hi = N; if (q <= 0) return 0; if (q >= s) return N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (Sd[m] < q) lo = m; else hi = m; } return q - Sd[lo] < Sd[hi] - q ? lo : hi; };
  S.at = q => { const i = S.idx(q); return { p: P[i], t: T[i], l: L[i], k: K[i], i }; };
  S.kAt = q => K[S.idx(q)];
  // interpolated pose
  S.pose = (q, outP, outT, outL) => {
    const f = Math.min(N - 1e-6, Math.max(0, q / s * N)); // samples are ~uniform
    let i = S.idx(q); if (Sd[i] > q && i > 0) i--; i = Math.min(N - 1, i);
    const a = Math.min(1, Math.max(0, (q - Sd[i]) / ((Sd[i + 1] - Sd[i]) || 1)));
    outP.lerpVectors(P[i], P[i + 1], a); if (outT) outT.lerpVectors(T[i], T[i + 1], a); if (outL) outL.lerpVectors(L[i], L[i + 1], a).normalize();
    return f;
  };
  S.yAt = q => { const i = S.idx(q); return P[i].y; };
  return S;
}

function smooth(arr, win, passes = 3) {
  let a = arr.slice();
  for (let p = 0; p < passes; p++) {
    const b = new Array(a.length); let acc = 0; const w = win;
    const pre = [0]; for (let i = 0; i < a.length; i++) pre.push(pre[i] + a[i]);
    for (let i = 0; i < a.length; i++) { const i0 = Math.max(0, i - w), i1 = Math.min(a.length - 1, i + w); b[i] = (pre[i1 + 1] - pre[i0]) / (i1 - i0 + 1); }
    a = b; void acc;
  }
  return a;
}
const bumpAt = (bumps, s) => {
  let y = 0;
  for (const [s0, s1, h, kind] of bumps || []) {
    if (s < s0 || s > s1) continue;
    const t = (s - s0) / (s1 - s0);
    y += kind === 'ramp' ? h * Math.pow(t, 1.4) * (t < 0.97 ? 1 : (1 - t) / 0.03) : h * 0.5 * (1 - Math.cos(t * Math.PI * 2));
  }
  return y;
};

export function buildTrack(def) {
  const DS = 0.5, pts = [], segS = [], bends = [];
  let x = 0, z = 0, a = 0, s = 0;
  pts.push([0, 0]);
  for (const sg of def.segs) {
    const len = sg[0] === 'S' ? sg[1] : sg[1] * Math.abs(sg[2]) * Math.PI / 180;
    const k = sg[0] === 'S' ? 0 : Math.sign(sg[2]) / sg[1];
    const n = Math.max(1, Math.round(len / DS)), ds = len / n;
    if (k) bends.push({ s0: s, s1: s + len, dir: Math.sign(k), R: sg[1], ang: Math.abs(sg[2]) });
    for (let i = 0; i < n; i++) { a += k * ds * 0.5; x += -Math.sin(a) * ds; z += -Math.cos(a) * ds; a += k * ds * 0.5; s += ds; pts.push([x, z]); }
  }
  const len = s;
  // elevation
  let ys;
  const sOf = i => i * len / (pts.length - 1);
  if (def.field) ys = smooth(pts.map(p => def.field(p[0], p[1])), 40);
  else if (def.cone) {
    // a mountain cone centred beyond the finish: the road climbs as it nears the peak
    const pe = pts[pts.length - 1]; def._peak = [pe[0] + 0, pe[1]];
    def.field = (qx, qz) => { const r = Math.hypot(qx - def._peak[0], qz - def._peak[1]); return 95 - r * 0.32 + nz(qx, qz) * 2; };
    ys = smooth(pts.map(p => def.field(p[0], p[1])), 40);
  } else {
    const E = def.elev || [[0, 0], [len, 0]];
    ys = pts.map((p, i) => { const q = sOf(i); let j = 0; while (j < E.length - 2 && E[j + 1][0] < q) j++; const [s0, y0] = E[j], [s1, y1] = E[j + 1]; const t = Math.min(1, Math.max(0, (q - s0) / (s1 - s0))); return y0 + (y1 - y0) * t * t * (3 - 2 * t); });
  }
  const y0 = ys[0];
  ys = ys.map((y, i) => y - y0 + bumpAt(def.bump, sOf(i)));
  if (def.field) { const f = def.field; def.fieldY = (qx, qz) => f(qx, qz) - y0; }
  const S = makePath(pts, ys, { def, bends, main: true });
  S.finish = len - 45;
  S.forks = [];

  // ---- fork: a branch that leaves at s0 on `side` and rejoins at s1 ----
  if (def.fork) {
    const b = bends[def.fork.bend], side = def.fork.side;
    const g = def.fork.kind === 'gravel', s0 = Math.max(5, b.s0 - (g ? 34 : 10)), s1 = b.s1 + (g ? 34 : 8);
    const off = W2 * 0.55;
    const A = S.at(s0), B = S.at(s1);
    const ax = A.p.x + A.l.x * side * off, az = A.p.z + A.l.z * side * off, bx = B.p.x + B.l.x * side * off, bz = B.p.z + B.l.z * side * off;
    const chord = Math.hypot(bx - ax, bz - az);
    const curve = tk => {
      const bp = [], by = [], n = Math.ceil(chord * 1.4 / DS);
      for (let i = 0; i <= n; i++) {
        const t = i / n, h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
        bp.push([h00 * ax + h10 * A.t.x * tk + h01 * bx + h11 * B.t.x * tk, h00 * az + h10 * A.t.z * tk + h01 * bz + h11 * B.t.z * tk]);
        by.push(A.p.y + (B.p.y - A.p.y) * (3 * t * t - 2 * t * t * t) + (def.fork.kind === 'gravel' ? Math.sin(t * 19) * 0.12 : 0));
      }
      // max curvature (heading change per metre over ~2 m)
      let km = 0;
      for (let i = 4; i < bp.length - 4; i += 2) {
        const h1 = Math.atan2(bp[i][0] - bp[i - 4][0], bp[i][1] - bp[i - 4][1]), h2 = Math.atan2(bp[i + 4][0] - bp[i][0], bp[i + 4][1] - bp[i][1]);
        let dh = h2 - h1; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        const l = Math.hypot(bp[i + 4][0] - bp[i - 4][0], bp[i + 4][1] - bp[i - 4][1]) / 2;
        km = Math.max(km, Math.abs(dh) / (l || 1));
      }
      return { bp, by, km };
    };
    let best = null;
    for (let f = 0.3; f <= 1.6; f += 0.05) { const c = curve(chord * f); if (!best || c.km < best.km) best = c; }
    const { bp, by } = best;
    // resample to ~0.5 m
    const rs = [bp[0]], ry = [by[0]]; let acc = 0;
    for (let i = 1; i < bp.length; i++) { acc += Math.hypot(bp[i][0] - bp[i - 1][0], bp[i][1] - bp[i - 1][1]); if (acc >= DS || i === bp.length - 1) { rs.push(bp[i]); ry.push(by[i]); acc = 0; } }
    const br = makePath(rs, ry, { def, bends: [], branch: true, kind: def.fork.kind, side, w2: def.fork.kind === 'gravel' ? 3.4 : 2.9 });
    br.kmax = Math.max(...br.K.map(Math.abs));
    S.forks.push({ s0, s1, side, off, branch: br, kind: def.fork.kind, save: (s1 - s0) - br.len });
  }

  // ---- surfaces ----
  S.wet = [];
  for (const h of def.hazards || []) if (h.type === 'wet') S.wet.push(...h.at);
  S.surf = (q, xx) => { for (const [a0, a1] of S.wet) if (q > a0 && q < a1 && Math.abs(xx) < W2) return 'wet'; return 'road'; };

  // ---- items (gold leaves on risky inside lines, nitro, grip tyre) ----
  const items = [];
  const gold = (path, q, xx) => items.push({ type: 'gold', path, s: q, x: xx });
  for (const bi of def.gold || []) {
    const b = bends[bi]; if (!b) continue;
    const n = 6; for (let k = 0; k < n; k++) { const q = b.s0 + (b.s1 - b.s0) * (0.15 + 0.7 * k / (n - 1)); gold(0, q, b.dir * 2.2); }
  }
  for (const f of S.forks) { const n = 7; for (let k = 0; k < n; k++) gold(1, f.branch.len * (0.2 + 0.6 * k / (n - 1)), 0); }
  for (const it of def.nitro || []) {
    if (it.branch && S.forks[0]) items.push({ type: 'nitro', path: 1, s: S.forks[0].branch.len * 0.92, x: 0 });
    else if (it.bend !== undefined) { const b = bends[it.bend]; items.push({ type: 'nitro', path: 0, s: (b.s0 + b.s1) / 2, x: b.dir * (W2 - 1.0) }); }
    else items.push({ type: 'nitro', path: 0, s: it.s, x: it.x });
  }
  for (const it of def.grip || []) { const b = bends[it.bend]; items.push({ type: 'grip', path: 0, s: b.s0 - 28, x: -b.dir * 2.2 }); }
  S.items = items;

  // ---- hazards ----
  S.hazards = [];
  for (const h of def.hazards || []) {
    if (h.type === 'goat') S.hazards.push({ type: 'goat', s: len * h.at, x: 0 });
    if (h.type === 'tractor') S.hazards.push({ type: 'tractor', s: len * h.at, x: -2.1, v: h.speed });
    if (h.type === 'rocks') S.hazards.push({ type: 'rocks', s0: len * h.from, s1: len * h.to });
  }

  // ---- spatial index over every path (terrain + scatter) ----
  const paths = [S, ...S.forks.map(f => f.branch)];
  S.paths = paths;
  const CELL = 16, grid = new Map();
  paths.forEach((pp, pi) => { for (let i = 0; i <= pp.N; i += 3) { const key = Math.floor(pp.P[i].x / CELL) + ',' + Math.floor(pp.P[i].z / CELL); (grid.get(key) || grid.set(key, []).get(key)).push(pi, i); } });
  S.nearest = (qx, qz) => {
    const cx = Math.floor(qx / CELL), cz = Math.floor(qz / CELL);
    let bp = -1, bi = -1, bd = 1e12;
    for (let r = 0; r < 12; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const arr = grid.get((cx + dx) + ',' + (cz + dz)); if (!arr) continue;
        for (let j = 0; j < arr.length; j += 2) { const p = paths[arr[j]].P[arr[j + 1]], d = (p.x - qx) ** 2 + (p.z - qz) ** 2; if (d < bd) { bd = d; bp = arr[j]; bi = arr[j + 1]; } }
      }
      if (bi >= 0 && Math.sqrt(bd) < (r - 0.5) * CELL) break;
    }
    if (bi < 0) { bp = 0; bi = 0; bd = (S.P[0].x - qx) ** 2 + (S.P[0].z - qz) ** 2; }
    const pp = paths[bp];
    for (let i = Math.max(0, bi - 3); i <= Math.min(pp.N, bi + 3); i++) { const p = pp.P[i], d = (p.x - qx) ** 2 + (p.z - qz) ** 2; if (d < bd) { bd = d; bi = i; } }
    const p = pp.P[bi], l = pp.L[bi];
    return { path: bp, i: bi, s: pp.s[bi], d: Math.sqrt(bd), sd: (qx - p.x) * l.x + (qz - p.z) * l.z, py: p.y, w2: pp.w2 || W2 };
  };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of S.P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  S.bounds = { x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
  // self-clearance check (debug metric for layout design)
  let minGap = 1e9;
  for (let i = 0; i <= S.N; i += 6) for (let j = i + 160; j <= S.N; j += 6) { const d = Math.hypot(S.P[i].x - S.P[j].x, S.P[i].z - S.P[j].z); if (d < minGap) minGap = d; }
  S.minGap = minGap;
  // progress on the main path for any (path, s)
  S.mainS = (pi, q) => { if (!pi) return q; const f = S.forks[pi - 1]; return f.s0 + (f.s1 - f.s0) * q / f.branch.len; };
  return S;
}
