// Track definitions + pure ground queries (no three.js meshes here).
// World: the truck drives toward -Z. Gorges cut across the canyon; ramps/decks/bridges are boxes with height profiles.

export const G_FLOOR = -52;
const RISE = 1.6; // every gorge steps the canyon floor up: more far rim shows across the void
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export const fbm2 = (x, y, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += vn(x, y) * a; t += a; x *= 2.03; y *= 2.03; a *= 0.5; } return s / t; };

// ---- track data ----
// gorge: { z: near edge, w: width, bridges: [{x, w, z0, z1, kind:'wood'|'stone'}], wind: {dir, a, g} }
// jump: { gi: gorge index, ramps: [{x, w, h, L}], land: {x, w, h, L}, omega }  (omega = natural nose-down pitch rate)
// paths: keyframe lists [[z, x], ...] (main is paths[0]); slow: path indices that are rough detour roads
export const TRACKS = [
  {
    name: 'First Leap', goal: 'Clear 2 jumps, land level', len: 430, par: 20.5,
    paths: [[[60, 0], [-430 - 80, 0]]],
    gorges: [{ z: -150, w: 20 }, { z: -310, w: 24 }],
    jumps: [{ gi: 0, ramps: [{ x: 0, w: 5.2, h: 3.2, L: 11 }], land: { x: 0, w: 9, h: 1.6, L: 9 } },
      { gi: 1, ramps: [{ x: 0, w: 5.2, h: 3.4, L: 11.5 }], land: { x: 0, w: 9, h: 1.6, L: 9 } }]
  },
  {
    name: 'Back to Back', goal: 'Perfect landing = boost for the big gap', len: 480, par: 23,
    paths: [[[60, 0], [-560, 0]], [[-158, 0], [-182, -9], [-196, -20], [-252, -20], [-268, -9], [-292, 0]]],
    slow: [1],
    gorges: [{ z: -130, w: 20 }, { z: -205, w: 38, bridges: [{ x: -20, w: 5.5, z0: -201, z1: -247, kind: 'wood' }] }],
    jumps: [{ gi: 0, ramps: [{ x: 0, w: 5.2, h: 3.2, L: 11 }], land: { x: 0, w: 9, h: 1.6, L: 9 } },
      { gi: 1, ramps: [{ x: 0, w: 5.2, h: 3.6, L: 12 }], land: { x: 0, w: 10, h: 1.6, L: 10 }, needBoost: true }]
  },
  {
    name: 'Needle Bridge', goal: 'Land on the narrow stone bridge', len: 470, par: 23.5,
    paths: [[[60, 0], [-150, 0], [-168, 2.6], [-215, 2.6], [-240, 0], [-560, 0]]],
    gorges: [{ z: -150, w: 65, bridges: [{ x: 2.6, w: 5, z0: -168, z1: -217, kind: 'stone' }] }, { z: -330, w: 22 }],
    jumps: [{ gi: 0, ramps: [{ x: 0, w: 5.2, h: 3.2, L: 11 }], land: { x: 2.6, w: 5, h: 1.2, L: 8, z: -168.1 } },
      { gi: 1, ramps: [{ x: 0, w: 5.2, h: 3.4, L: 11.5 }], land: { x: 0, w: 9, h: 1.6, L: 9 } }]
  },
  {
    name: 'Crosswind', goal: 'Pick the ramp the wind carries home', len: 480, par: 24.5,
    paths: [[[60, 0], [-95, 0], [-118, -6], [-140, -6], [-162, -6], [-176, 0], [-560, 0]],
      [[-95, 0], [-118, 6], [-140, 6], [-162, 6], [-176, 0]],
      [[-275, 0], [-298, -6], [-320, -6], [-344, 0]],
      [[-275, 0], [-298, 6], [-320, 6], [-344, 0]]],
    gorges: [{ z: -140, w: 22, wind: { dir: 1, a: 6.8, g: 1.2 } }, { z: -320, w: 22, wind: { dir: -1, a: 5.9, g: 1.0 } }],
    jumps: [{ gi: 0, ramps: [{ x: -6, w: 4.6, h: 3.2, L: 11 }, { x: 6, w: 4.6, h: 3.2, L: 11 }], land: { x: 0, w: 7.5, h: 1.6, L: 9 } },
      { gi: 1, ramps: [{ x: -6, w: 4.6, h: 3.2, L: 11 }, { x: 6, w: 4.6, h: 3.2, L: 11 }], land: { x: 0, w: 7.5, h: 1.6, L: 9 } }]
  },
  {
    name: 'Grand Canyon', goal: 'Big gap or the long way round?', len: 640, par: 31,
    paths: [[[60, 0], [-300, 0], [-318, -2.6], [-366, -2.6], [-390, 0], [-455, 0], [-478, 6], [-500, 6], [-522, 6], [-536, 0], [-760, 0]],
      [[-80, 0], [-104, 10], [-118, 22], [-172, 22], [-188, 10], [-212, 0]],
      [[-455, 0], [-478, -6], [-500, -6], [-522, -6], [-536, 0]]],
    slow: [1],
    gorges: [{ z: -130, w: 32, bridges: [{ x: 22, w: 5.5, z0: -126, z1: -166, kind: 'wood' }] },
      { z: -300, w: 68, bridges: [{ x: -2.6, w: 5, z0: -318, z1: -370, kind: 'stone' }] },
      { z: -500, w: 22, wind: { dir: -1, a: 5.9, g: 1.0 } }],
    jumps: [{ gi: 0, ramps: [{ x: 0, w: 5.2, h: 4.4, L: 13 }], land: { x: 0, w: 10, h: 1.6, L: 10 } },
      { gi: 1, ramps: [{ x: 0, w: 5.2, h: 3.2, L: 11 }], land: { x: -2.6, w: 5, h: 1.2, L: 8, z: -318.1 } },
      { gi: 2, ramps: [{ x: -6, w: 4.6, h: 3.2, L: 11 }, { x: 6, w: 4.6, h: 3.2, L: 11 }], land: { x: 0, w: 7.5, h: 1.6, L: 9 } }]
  }
];

// ---- compiled track: fast lookups ----
export function compile(def) {
  const T = { def, len: def.len, gorges: [], boxes: [], paths: [], z0: 80, z1: -def.len - 140 };
  // paths -> sampled x per 0.5 m (NaN where undefined)
  const N = Math.ceil((T.z0 - T.z1) / 0.5) + 1;
  T.N = N;
  T.paths = def.paths.map((kf, pi) => {
    const xs = new Float32Array(N).fill(NaN);
    for (let i = 0; i < N; i++) {
      const z = T.z0 - i * 0.5;
      if (z > kf[0][0] || z < kf[kf.length - 1][0]) continue;
      for (let k = 0; k < kf.length - 1; k++) {
        const [za, xa] = kf[k], [zb, xb] = kf[k + 1];
        if (z <= za && z >= zb) { const t = (za - z) / (za - zb), e = t * t * (3 - 2 * t); xs[i] = xa + (xb - xa) * e; break; }
      }
    }
    return { xs, slow: (def.slow || []).includes(pi) };
  });
  // corridor half-widths for the canyon walls
  T.wl = new Float32Array(N); T.wr = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let mn = 0, mx = 0;
    for (const p of T.paths) { const x = p.xs[i]; if (!isNaN(x)) { mn = Math.min(mn, x); mx = Math.max(mx, x); } }
    T.wl[i] = mn; T.wr[i] = mx;
  }
  // smooth the corridor so the walls ease around detours
  for (const arr of [T.wl, T.wr]) {
    const src = arr.slice(), R = 60;
    for (let i = 0; i < N; i++) { let m = src[i]; for (let k = -R; k <= R; k += 4) { const j = i + k; if (j >= 0 && j < N) m = arr === T.wl ? Math.min(m, src[j]) : Math.max(m, src[j]); } arr[i] = m; }
  }
  def.gorges.forEach((g, gi) => {
    const G = { gi, z: g.z, zf: g.z - g.w, w: g.w, wind: g.wind || null, bridges: [], cross: [], rise: g.rise ?? RISE };
    T.gorges.push(G);
  });
  T.base = (z, x = 0) => { let b = 0; for (const G of T.gorges) if (z <= farEdge(G, x) + 0.01) b += G.rise; return b; };
  T.gorges.forEach((G, gi) => {
    for (const b of def.gorges[gi].bridges || []) { G.bridges.push(b); G.cross.push(b.x); T.boxes.push({ kind: 'flat', x: b.x, w: b.w, z0: b.z0, z1: b.z1, h0: 0, h1: G.rise, mat: b.kind, base: T.base(G.z + 1) }); }
  });
  T.jumps = def.jumps.map((j, ji) => {
    const G = T.gorges[j.gi];
    const J = { ji, G, ramps: [], land: null, needBoost: !!j.needBoost, omega: j.omega ?? -0.62 };
    for (const r of j.ramps) {
      const z1 = G.z + 0.4, z0 = z1 + r.L;
      const b = { kind: 'ramp', x: r.x, w: r.w, z0, z1, h0: 0.05, h1: r.h, L: r.L, base: T.base(z1) };
      T.boxes.push(b); J.ramps.push(b); G.cross.push(r.x);
    }
    const l = j.land, lz0 = l.z ?? (G.zf - 0.1);
    J.land = { kind: 'land', x: l.x, w: l.w, z0: lz0, z1: lz0 - l.L, h0: l.h, h1: 0.04, L: l.L, base: l.z != null ? T.base(G.z + 1) : T.base(G.zf - 1) };
    T.boxes.push(J.land); G.cross.push(l.x); G.landX = l.x;
    J.respawnZ = J.ramps[0].z0 + 45;
    return J;
  });
  T.finishZ = -def.len;
  return T;
}

export const rampCurve = t => Math.pow(t, 1.75);
export function boxY(b, x, z) {
  if (Math.abs(x - b.x) > b.w / 2 || z > b.z0 || z < b.z1) return null;
  const t = (b.z0 - z) / (b.z0 - b.z1);
  if (b.kind === 'ramp') return b.base + b.h0 + (b.h1 - b.h0) * rampCurve(t);
  if (b.mat === 'wood' || b.mat === 'stone') { const e = Math.min(1, Math.max(0, (t - 0.1) / 0.8)); return b.base + b.h0 + (b.h1 - b.h0) * e * e * (3 - 2 * e); }
  return b.base + b.h0 + (b.h1 - b.h0) * t;
}
export const pathIdx = (T, z) => Math.max(0, Math.min(T.N - 1, Math.round((T.z0 - z) / 0.5)));
export function pathX(T, pi, z) { return T.paths[pi].xs[pathIdx(T, z)]; }

// irregular gorge rim away from the crossings
export function edgeOffset(G, x, far) {
  // wind gorges: the far side is only a narrow rock tongue around the landing; miss it and the drop goes on
  if (far && G.wind && G.landX != null) { const dl = Math.abs(x - G.landX); return 1.2 * fbm2(x * 0.2, 9.1) - sst(5.5, 9, dl) * (26 + 3 * fbm2(x * 0.08, 4.4)); }
  let d = 1e9; for (const c of G.cross) d = Math.min(d, Math.abs(x - c));
  if (!G.cross.length) d = Math.abs(x);
  return sst(6, 13, d) * (1.2 + 4.0 * fbm2(x * 0.06 + G.gi * 7.3, far ? 9.1 : 3.1));
}
export const nearEdge = (G, x) => G.z - edgeOffset(G, x, false);
export const farEdge = (G, x) => G.zf + edgeOffset(G, x, true);

// wall offset from x=0 for a side (+1 right / -1 left)
export function wallOff(T, z, side) {
  const i = pathIdx(T, z), c = side > 0 ? T.wr[i] : -T.wl[i];
  return c + (side > 0 ? 9.0 : 10.5) + 5 * fbm2(z * 0.035, side * 5) + Math.max(0, z - 40) * 0.15 + Math.max(0, T.finishZ - 30 - z) * 0.35;
}
// terrain height (plateau + canyon walls), ignoring gorges
export function terrainH(T, x, z) {
  const side = x > 0 ? 1 : -1, d = Math.abs(x) - wallOff(T, z, side);
  let h = 0.18 * (fbm2(x * 0.35, z * 0.35, 3) - 0.5) * sst(3.5, 7, Math.abs(x)) + 0.25 * fbm2(x * 0.08, z * 0.08) * sst(5, 9, Math.abs(x));
  if (d > -3) {
    const w = 3.5 * (fbm2(x * 0.07, z * 0.07) - 0.5);
    h += 1.4 * sst(-3, 3, d);
    const steps = side > 0 ? [[1.5, 6], [5, 8], [10, 10], [18, 10]] : [[2.5, 3], [7, 5], [13, 8], [22, 10]];
    for (const [t0, hh] of steps) h += hh * sst(t0, t0 + 1.3, d + w);
    h += 1.5 * fbm2(x * 0.2, z * 0.2) * sst(0, 6, d);
  }
  return h + T.base(z, x);
}
export function inGorge(T, x, z) {
  for (const G of T.gorges) if (z < nearEdge(G, x) && z > farEdge(G, x)) return G;
  return null;
}
// what the wheels stand on at (x, z); returns {y, box}
const _g = { y: 0, box: null, gorge: null };
export function ground(T, x, z) {
  let y = -1e9, box = null;
  const G = inGorge(T, x, z);
  if (!G) y = terrainH(T, x, z); else y = G_FLOOR;
  for (const b of T.boxes) { const by = boxY(b, x, z); if (by !== null && by > y) { y = by; box = b; } }
  _g.y = y; _g.box = box; _g.gorge = G; return _g;
}
export function windAt(G, t) { if (!G || !G.wind) return 0; const w = G.wind; return w.dir * (w.a + w.g * Math.sin(t * 1.6 + G.gi)); }
