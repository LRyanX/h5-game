// Track = roads (a main centre line + fork branches) sampled every metre, with elevation and jump gaps,
// plus streamed scenery chunks merged per material. Local frame at distance s: x = right (d), y = up, z = -forward.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { asphalt, paving, windows, facade, neonSign, streak, pool, shopfront, packAtlas, tiles, cityGrid, checker, arrowBoard, chevron, puddleTex, brick, rnd, setSeed } from './tex.js';
import { makeSedan, bakeModel } from './cars.js';

export const LANE = 3.2, ROAD_HW = 5.6, WALK = 4.2, LANES_D = [-LANE, 0, LANE];
export const NEON = { pink: '#ff2a8a', blue: '#2f8cff', cyan: '#35d6ff', purple: '#b44bff', amber: '#ffb347', red: '#ff3b3b', gold: '#ffc64a' };
export const flat = o => { o.layers.set(1); return o; };
const CHUNK = 60;
const sstep = t => t * t * (3 - 2 * t);

// ---------------- paths ----------------
function makeP(n, X, Z, TH, K, Y, ENV, GAP, total) {
  const cl = s => Math.max(0, Math.min(n - 1.001, s));
  const P = {
    total, n, X, Z, TH, K, Y, ENV, GAP,
    at(s, o = {}) {
      s = cl(s); const a = Math.floor(s), f = s - a;
      const th = TH[a] + (TH[a + 1] - TH[a]) * f;
      o.x = X[a] + (X[a + 1] - X[a]) * f; o.z = Z[a] + (Z[a + 1] - Z[a]) * f; o.y = Y[a] + (Y[a + 1] - Y[a]) * f; o.slope = Y[a + 1] - Y[a]; o.th = th;
      o.dx = Math.sin(th); o.dz = -Math.cos(th); o.rx = Math.cos(th); o.rz = Math.sin(th); o.k = K[a];
      return o;
    },
    k(s) { return K[Math.floor(cl(s))]; },
    y(s) { s = cl(s); const a = Math.floor(s); return Y[a] + (Y[a + 1] - Y[a]) * (s - a); },
    env(s) { return ENV[Math.floor(cl(s))]; },
    gap(s) { return s >= 0 && s < n - 1 && GAP[Math.floor(s)] === 1; },
    world(s, d, y, v = new THREE.Vector3()) { const o = P.at(s, _o); return v.set(o.x + o.rx * d, o.y + y, o.z + o.rz * d); },
    frame(s, m = new THREE.Matrix4()) { const o = P.at(s, _o); m.makeRotationY(-o.th); m.setPosition(o.x, o.y, o.z); return m; }
  };
  return P;
}
const _o = {};
export function buildPath(segs) {
  let total = 0; for (const g of segs) total += g.len;
  const n = Math.ceil(total) + 2;
  const X = new Float32Array(n), Z = new Float32Array(n), TH = new Float32Array(n), K = new Float32Array(n), Y = new Float32Array(n), ENV = new Array(n), GAP = new Uint8Array(n);
  let x = 0, z = 0, th = 0, y = 0, i = 0;
  for (const g of segs) {
    const y0 = y;
    for (let j = 0; j < g.len && i < n; j++, i++) {
      const t = j / g.len; X[i] = x; Z[i] = z; TH[i] = th; K[i] = g.k || 0; ENV[i] = g.env || 'city'; GAP[i] = g.gap ? 1 : 0;
      Y[i] = y0 + (g.rise || 0) * (g.lin ? t : sstep(t));
      th += K[i]; x += Math.sin(th); z -= Math.cos(th);
    }
    y = y0 + (g.rise || 0);
  }
  for (; i < n; i++) { X[i] = x; Z[i] = z; TH[i] = th; K[i] = 0; Y[i] = y; ENV[i] = ENV[i - 1]; x += Math.sin(th); z -= Math.cos(th); }
  return makeP(n, X, Z, TH, K, Y, ENV, GAP, total);
}
// fork branch: Hermite curve from the side lane at s=a to the side lane at s=b, resampled by arc length
function buildBranch(Pm, f) {
  const A = Pm.world(f.a, f.side * LANE, 0), B = Pm.world(f.b, f.side * LANE, 0);
  const ta = Pm.at(f.a).th, tb = Pm.at(f.b).th, ch = Math.hypot(B.x - A.x, B.z - A.z), T = ch * (f.tan || 0.5);
  const t0 = [Math.sin(ta) * T, -Math.cos(ta) * T], t1 = [Math.sin(tb) * T, -Math.cos(tb) * T];
  const M = 3000, px = [], pz = [], cum = [0];
  for (let i = 0; i <= M; i++) {
    const t = i / M, t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    px.push(h00 * A.x + h10 * t0[0] + h01 * B.x + h11 * t1[0]); pz.push(h00 * A.z + h10 * t0[1] + h01 * B.z + h11 * t1[1]);
    if (i) cum.push(cum[i - 1] + Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]));
  }
  const L = cum[M], n = Math.ceil(L) + 2;
  const X = new Float32Array(n), Z = new Float32Array(n), TH = new Float32Array(n), K = new Float32Array(n), Y = new Float32Array(n), ENV = new Array(n).fill(f.env), GAP = new Uint8Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.min(i, L); while (j < M - 1 && cum[j + 1] < s) j++;
    const u = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    X[i] = px[j] + (px[j + 1] - px[j]) * u; Z[i] = pz[j] + (pz[j + 1] - pz[j]) * u;
    if (i > L) { X[i] = B.x + Math.sin(tb) * (i - L); Z[i] = B.z - Math.cos(tb) * (i - L); }
    Y[i] = A.y + (B.y - A.y) * sstep(Math.min(1, i / L));
  }
  for (let i = 0; i < n; i++) { const a = Math.min(i, n - 2); TH[i] = Math.atan2(X[a + 1] - X[a], -(Z[a + 1] - Z[a])); }
  for (let i = 1; i < n; i++) { while (TH[i] - TH[i - 1] > Math.PI) TH[i] -= 2 * Math.PI; while (TH[i] - TH[i - 1] < -Math.PI) TH[i] += 2 * Math.PI; }
  for (let i = 0; i < n - 1; i++) K[i] = TH[i + 1] - TH[i];
  if (f.gapAt) { const g0 = Math.round(f.gapAt * L); for (let i = g0; i < g0 + f.gapLen; i++) GAP[i] = 1; f.gapS = g0; }
  const P = makeP(n, X, Z, TH, K, Y, ENV, GAP, L); P.L = L;
  return P;
}

// ---------------- shared materials (created once) ----------------
let MAT = null, ATLAS = null, G = null, POLICE = null;
const SIGN_WORDS = ['HOTEL', 'RAMEN', 'BAR', '24H', 'CLUB', 'SUSHI', 'OPEN', 'NOODLE', 'ARCADE', 'CAFE', 'JAZZ', 'MOTEL', 'DINER', 'VIDEO'];
const CHINA_WORDS = ['DIM SUM', 'TEA', 'LUCKY', 'DUMPLING', 'JADE', 'BBQ', 'NOODLE', 'HERBS'];
const SIGN_COLS = [NEON.pink, NEON.cyan, NEON.purple, NEON.blue];
const VWORDS = ['KARAOKE', 'NEON', 'TOKYO', 'LIVE', 'PACHI', 'RAIN'];
const VCHINA = ['LUCKY', 'DRAGON', 'GOLD', 'JADE'];
const BIG = { finish: ['FINISH', '#ffffff'], tunnel: ['TUNNEL', NEON.cyan], skyway: ['SKYWAY', NEON.pink], parking: ['PARKING', NEON.cyan], jump: ['JUMP 150+', NEON.amber],
  raincity: ['RAIN CITY', NEON.pink], express: ['EXPRESS', NEON.amber], police: ['POLICE', NEON.blue], lantern: ['LANTERN ST', NEON.gold], market: ['MARKET', NEON.red],
  harbor: ['HARBOR BRIDGE', NEON.cyan], service: ['SERVICE', NEON.red], roof: ['ROOF', NEON.amber], p1: ['P1', NEON.cyan], p2: ['P2', NEON.cyan], p3: ['P3', NEON.cyan], spire: ['NEON SPIRE', NEON.purple] };
export function materials(env) {
  if (MAT) return MAT;
  const at = asphalt(), pv = paving();
  const fac = facade(), winW = windows(8, 16, 'warm'), winC = windows(8, 16, 'cool');
  const m = (o) => new THREE.MeshStandardMaterial(o);
  const add = (o) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...o });
  const chev = chevron(), brk = brick();
  MAT = {
    road: new THREE.MeshPhysicalMaterial({ ...at, color: 0xffffff, metalness: 0, roughness: 1, envMap: env, envMapIntensity: 1.0, normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.6, clearcoatRoughness: 0.08 }),
    paint: m({ color: 0xe9ecf2, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.35, envMap: env }),
    yellow: m({ color: 0xf2c94c, emissive: 0xffc840, emissiveIntensity: 0.18, roughness: 0.35, envMap: env }),
    walk: m({ ...pv, color: 0xffffff, roughness: 1, envMap: env, envMapIntensity: 1.2 }),
    curb: m({ color: 0x6b6672, roughness: 0.55, envMap: env, envMapIntensity: 0.8 }),
    bld: [0x4a4352, 0x3d3a4a, 0x524857, 0x35333f].map((c, i) => m({ color: c, map: fac, emissive: 0xffffff, emissiveMap: i % 2 ? winC : winW, emissiveIntensity: 1.1, roughness: 0.82, metalness: 0.05, envMapIntensity: 0.25 })),
    bldRed: [0x6a2a26, 0x5a2030, 0x7a3a22].map(c => m({ color: c, map: fac, emissive: 0xffffff, emissiveMap: winW, emissiveIntensity: 1.2, roughness: 0.8, envMapIntensity: 0.25 })),
    wall: m({ color: 0xbfaab0, map: brk, emissive: 0xffffff, emissiveMap: winW, emissiveIntensity: 0.5, roughness: 0.85 }),
    shop: ['#ffb860', '#8fdcff', '#ff9ad8', '#ffe2a8'].map(c => m({ color: 0x050507, emissive: 0xffffff, emissiveMap: shopfront(c), emissiveIntensity: 0.42, roughness: 0.08, metalness: 0.2 })),
    awning: [0x7a1840, 0x1a2e6a, 0x3b1a5e, 0xa01818, 0x186a3a].map(c => m({ color: c, roughness: 0.85 })),
    board: m({ color: 0x0b0a10, roughness: 0.5 }),
    pole: m({ color: 0x24222b, metalness: 0.8, roughness: 0.4 }),
    head: m({ color: 0xffffff, emissive: 0xffe6c0, emissiveIntensity: 8, roughness: 0.3 }),
    pot: m({ color: 0x3a3640, roughness: 0.9 }),
    leaf: m({ color: 0x10261a, roughness: 0.7 }),
    concrete: m({ color: 0x5a5662, roughness: 0.78, envMap: env, envMapIntensity: 0.5 }),
    slab: m({ color: 0x3c3944, roughness: 0.85 }),
    rail: m({ color: 0xb8bcc6, metalness: 0.9, roughness: 0.3 }),
    tile: m({ map: tiles(), color: 0x9a94a8, roughness: 0.25, metalness: 0.05, envMap: env, envMapIntensity: 1.2 }),
    tileDark: m({ map: tiles(), color: 0x4a4450, roughness: 0.35, metalness: 0.05, envMap: env, envMapIntensity: 0.8 }),
    ceil: m({ color: 0x15131a, roughness: 0.7 }),
    fixture: m({ color: 0xffffff, emissive: 0xffd9a8, emissiveIntensity: 6, roughness: 0.3 }),
    tube: m({ color: 0xffffff, emissive: 0xdff4ff, emissiveIntensity: 5, roughness: 0.3 }),
    neonPink: new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.pink).multiplyScalar(2.2) }),
    neonCyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(2.2) }),
    neonPurple: new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.purple).multiplyScalar(2.2) }),
    neonRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.red).multiplyScalar(2.0) }),
    neonAmber: new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.amber).multiplyScalar(2.0) }),
    lantern: m({ color: 0xc01008, emissive: 0xff1a06, emissiveIntensity: 1.25, roughness: 0.5 }),
    gold: m({ color: 0xd8a030, emissive: 0xffa020, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.35 }),
    red: m({ color: 0xb01818, roughness: 0.5, emissive: 0x400000, emissiveIntensity: 0.4 }),
    jade: m({ color: 0x1a6a4a, roughness: 0.5 }),
    tower: [winC, winW].map(w => m({ color: 0x1a1824, emissive: 0xffffff, emissiveMap: w, emissiveIntensity: 0.9, roughness: 0.6, fog: true })),
    ground: new THREE.MeshBasicMaterial({ map: cityGrid(), color: 0xffffff }),
    groundDark: m({ color: 0x0c0a12, roughness: 0.9 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x0a1020, roughness: 0.12, metalness: 0.3, envMap: env, envMapIntensity: 1.4, clearcoat: 1 }),
    streak: add({ map: streak(), vertexColors: true, opacity: 1 }),
    pool: add({ map: pool(), vertexColors: true, opacity: 1 }),
    checker: m({ map: checker(16, 2), emissive: 0xffffff, emissiveMap: checker(16, 2), emissiveIntensity: 0.6, roughness: 0.4 }),
    chev: m({ map: chev, emissive: 0xffffff, emissiveMap: chev, emissiveIntensity: 0.55, roughness: 0.4 }),
    chevRed: m({ map: chevron('#ff3040', '#f4f4f4'), emissive: 0xffffff, emissiveMap: chevron('#ff3040', '#f4f4f4'), emissiveIntensity: 0.5, roughness: 0.4 }),
    cone: m({ color: 0xff6a10, roughness: 0.5, emissive: 0xff4a00, emissiveIntensity: 0.25 }),
    coneBand: m({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.5 }),
    barrier: m({ color: 0xf0f0f0, roughness: 0.5 }),
    barrierRed: m({ color: 0xd01828, roughness: 0.5 }),
    dumpster: m({ color: 0x1d5a3a, roughness: 0.6, metalness: 0.3 }),
    crate: m({ color: 0x8a6a40, roughness: 0.85 }),
    cloth: [0xe8e0d0, 0xff6a8a, 0x5ab0ff, 0xffd060].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })),
    puddle: new THREE.MeshBasicMaterial({ map: puddleTex(), transparent: true, depthWrite: false, opacity: 0.9 }),
    crane: m({ color: 0xc0302a, roughness: 0.6, metalness: 0.3 }),
    cont: [0x2a5a8a, 0x8a2a2a, 0x2a7a4a, 0xa07020].map(c => m({ color: c, roughness: 0.7, metalness: 0.2 })),
  };
  MAT.ground.map.wrapS = MAT.ground.map.wrapT = THREE.RepeatWrapping; MAT.ground.map.repeat.set(30, 30);
  for (const k of ['streak', 'pool', 'paint', 'yellow', 'checker', 'road', 'puddle']) MAT[k].userData.flat = true;
  for (const k of ['pole', 'pot', 'leaf', 'rail', 'cone', 'barrier', 'barrierRed', 'dumpster', 'crate', 'chev']) MAT[k].userData.cast = true;
  MAT.awning.forEach(a => (a.userData.cast = true));
  MAT.puddle.userData.order = 1;
  // neon atlas
  const canv = [], key = [];
  SIGN_WORDS.forEach((w, i) => { canv.push(neonSign(w, SIGN_COLS[i % 4]).tex.image); key.push('h:' + i); });
  VWORDS.forEach((w, i) => { canv.push(neonSign(w, SIGN_COLS[(i + 2) % 4], { vertical: true }).tex.image); key.push('v:' + i); });
  CHINA_WORDS.forEach((w, i) => { canv.push(neonSign(w, i % 2 ? NEON.gold : NEON.red).tex.image); key.push('c:' + i); });
  VCHINA.forEach((w, i) => { canv.push(neonSign(w, i % 2 ? NEON.red : NEON.gold, { vertical: true }).tex.image); key.push('cv:' + i); });
  for (const k in BIG) { canv.push(neonSign(BIG[k][0], BIG[k][1]).tex.image); key.push(k); }
  const A = packAtlas(canv, 2048, 2048, 0.62);
  ATLAS = {}; key.forEach((k, i) => (ATLAS[k] = A.rects[i]));
  MAT.sign = add({ map: A.tex, color: new THREE.Color(1.6, 1.6, 1.6), fog: false });
  MAT.arrow = new THREE.MeshBasicMaterial({ map: arrowBoard(), color: new THREE.Color(2, 2, 2) });
  G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    pole: new THREE.CylinderGeometry(0.07, 0.11, 8, 10), arm: new THREE.CylinderGeometry(0.05, 0.05, 2.0, 8),
    lhead: new RoundedBoxGeometry(0.75, 0.1, 0.32, 2, 0.04), lcap: new RoundedBoxGeometry(0.85, 0.16, 0.4, 2, 0.06),
    pot: new RoundedBoxGeometry(1.1, 0.6, 1.1, 2, 0.08), leaf: new THREE.IcosahedronGeometry(0.7, 2), trunk: new THREE.CylinderGeometry(0.07, 0.09, 1.4, 6),
    cone: new THREE.CylinderGeometry(0.04, 0.24, 0.75, 12), coneBand: new THREE.CylinderGeometry(0.13, 0.17, 0.12, 12), coneBase: new THREE.BoxGeometry(0.5, 0.05, 0.5),
    pier: new THREE.CylinderGeometry(1.2, 1.4, 1, 12), cyl: new THREE.CylinderGeometry(1, 1, 1, 24), lant: new THREE.SphereGeometry(0.32, 12, 8),
    dump: new RoundedBoxGeometry(1.9, 1.3, 1.2, 2, 0.08), crate: new RoundedBoxGeometry(1.0, 1.0, 1.0, 1, 0.04)
  };
  return MAT;
}
function policeModel() {
  if (POLICE) return POLICE;
  const src = makeSedan(0x15161c, false);
  POLICE = bakeModel(src); src.traverse(o => o.geometry && o.geometry.dispose());
  return POLICE;
}

// ---------------- geometry helpers ----------------
function Bucket() {
  const map = new Map();
  return {
    add(mat, geo, mtx, color, owned = false) {
      let g = geo.index ? geo.toNonIndexed() : (owned ? geo : geo.clone());
      if (owned && geo.index) geo.dispose();
      if (mtx) g.applyMatrix4(mtx);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const n = g.attributes.position.count;
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      if (mat.vertexColors) { const c = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { c[i] = color.r; c[i + 1] = color.g; c[i + 2] = color.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      if (!map.has(mat)) map.set(mat, []); map.get(mat).push(g);
    },
    build(group) {
      for (const [mat, list] of map) {
        const g = mergeGeometries(list); list.forEach(x => x.dispose());
        const mesh = new THREE.Mesh(g, mat);
        if (mat.userData.flat) { flat(mesh); mesh.renderOrder = mat.blending === THREE.AdditiveBlending ? 2 : (mat.userData.order || 0); }
        mesh.receiveShadow = !mat.blending || mat.blending === THREE.NormalBlending;
        mesh.castShadow = !!mat.userData.cast;
        group.add(mesh);
      }
    }
  };
}
// strip between cross-section points a, b ([d,y] or s => [d,y]) swept along the path from s0..s1
function ribbon(P, s0, s1, a, b, want, { step = 2, vScale = 10, uLen = 1 } = {}) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step)), pos = [], uv = [], idx = [];
  const fa = typeof a === 'function' ? a : () => a, fb = typeof b === 'function' ? b : () => b;
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n, o = P.at(s, _o);
    for (const [j, q] of [[0, fa(s)], [1, fb(s)]]) { pos.push(o.x + o.rx * q[0], o.y + q[1], o.z + o.rz * q[0]); uv.push(j * uLen, s / vScale); }
  }
  for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const o = P.at(s0, _o), nx = g.attributes.normal.getX(0), ny = g.attributes.normal.getY(0), nz = g.attributes.normal.getZ(0);
  if (nx * o.rx * want[0] + ny * want[1] + nz * o.rz * want[0] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
const M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), E = new THREE.Euler();
function L(P, s, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  P.frame(s, M5); E.set(rx, ry, rz); Q.setFromEuler(E); V.set(x, y, z); SC.set(sx, sy, sz);
  return M4.compose(V, Q, SC).premultiply(M5).clone();
}
function atlasPlane(r, w, h) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
  return g;
}
const COL = c => new THREE.Color(c);
const _nf = new Map();
const NOFOG = m => { if (!m.fog) return m; if (!_nf.has(m)) { const c = m.clone(); c.fog = false; _nf.set(m, c); } return _nf.get(m); };
const noFog = g => g.traverse(o => { if (o.isMesh) o.material = NOFOG(o.material); });
function wedge(P, s0, s1, hw, h) {   // kicker ramp: slope from 0 to h over s0..s1, then a vertical face
  const n = 4, pos = [], uv = [];
  const pt = (s, d, y) => { const o = P.at(s, _o); return [o.x + o.rx * d, o.y + y, o.z + o.rz * d]; };
  const quad = (a, b, c, d, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
  for (let i = 0; i < n; i++) {
    const sa = s0 + (s1 - s0) * i / n, sb = s0 + (s1 - s0) * (i + 1) / n, ha = h * i / n + 0.02, hb = h * (i + 1) / n + 0.02;
    quad(pt(sa, -hw, ha), pt(sa, hw, ha), pt(sb, hw, hb), pt(sb, -hw, hb), 0, sa / 3, hw / 1.5, sb / 3);
    for (const sd of [-1, 1]) quad(pt(sa, sd * hw, 0), pt(sb, sd * hw, 0), pt(sb, sd * hw, hb), pt(sa, sd * hw, ha));
  }
  quad(pt(s1, -hw, 0), pt(s1, hw, 0), pt(s1, hw, h), pt(s1, -hw, h));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

// ---------------- track build ----------------
export function buildTrack(scene, env, def) {
  materials(env);
  setSeed(def.seed || 7);
  const main = buildPath(def.segs);
  const root = new THREE.Group(); scene.add(root);
  const roads = [{ id: 0, P: main, hw: ROAD_HW, lanes: LANES_D, prog: s => s, kickers: (def.kick || []).map(k => ({ ...k })), main: true }];
  (def.forks || []).forEach((f, i) => {
    const P = buildBranch(main, f), Lb = P.L;
    const rd = { id: i + 1, P, hw: f.hw, lanes: f.lanes, fork: f, L: Lb, prog: s => f.a + Math.min(s, Lb) * (f.b - f.a) / Lb, kickers: (f.kickers || []).map(k => ({ ...k })) };
    if (f.gapAt) rd.kickers.push({ s: f.gapS - 9, len: 9, h: 1.5, gap: true });
    roads.push(rd);
  });
  const total = main.total, nCh = Math.ceil(total / CHUNK) + 1;
  const buckets = Array.from({ length: nCh }, () => Bucket());
  const B = (rd, s) => buckets[Math.max(0, Math.min(nCh - 1, Math.floor(rd.prog(s) / CHUNK)))];
  const lights = [], blink = [], vents = [], obstacles = [], splash = [];
  const inter = def.inter || [];
  const nearInter = (rd, s) => rd.main && inter.some(i => Math.abs(s - i) < 15);
  // corridor hash: is a point on another road?
  const cell = 24, hash = new Map();
  for (const rd of roads) for (let s = 0; s <= rd.P.total; s += 3) {
    const o = rd.P.at(s, {}); const k = Math.floor(o.x / cell) + ',' + Math.floor(o.z / cell);
    if (!hash.has(k)) hash.set(k, []); hash.get(k).push({ x: o.x, z: o.z, y: o.y, hw: rd.hw, id: rd.id, s });
  }
  const onOther = (x, z, y, r, id, s = -1e9) => {
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const L2 = hash.get((cx + i) + ',' + (cz + j)); if (!L2) continue;
      for (const q of L2) if ((q.id !== id || Math.abs(q.s - s) > 40) && Math.abs(q.y - y) < 9 && (q.x - x) ** 2 + (q.z - z) ** 2 < (q.hw + r) ** 2) return true;
    }
    return false;
  };
  const voids = [];
  for (const r of runsOf0()) if (r.env === 'garage') { const o = main.at(r.a + 5, {}), R = 1 / main.k(r.a + 5); voids.push({ x: o.x + o.rx * R, z: o.z + o.rz * R, r: R + ROAD_HW + 4 }); }
  function runsOf0() { const P = main, out = []; let a = 0; for (let s = 1; s <= Math.floor(P.total); s++) if (s === Math.floor(P.total) || P.env(s) !== P.env(a)) { out.push({ a, b: s, env: P.env(a) }); a = s; } return out; }
  const inVoid = (rd, s, d) => { const w = rd.P.world(s, d, 0, V); return voids.some(v => (w.x - v.x) ** 2 + (w.z - v.z) ** 2 < v.r * v.r); };
  const freeAt = (rd, s, d, r) => { const w = rd.P.world(s, d, 0, V); return !onOther(w.x, w.z, w.y, r, rd.id, s); };
  // strip split into 6 m pieces; pieces whose test point lies on another road are dropped
  const strip = (rd, s0, s1, a, b, want, mat, opts = {}, testD = null, r = 1) => {
    const td = testD ?? (a[0] + b[0]) / 2; let run = null;
    const flush = e => { if (run !== null && e - run > 0.3) B(rd, (run + e) / 2).add(mat, ribbon(rd.P, run, e, a, b, want, opts), null, null, true); run = null; };
    for (let s = s0; s < s1; s += 6) {
      const e = Math.min(s1, s + 6), ok = freeAt(rd, (s + e) / 2, td, r) && !(opts.noGap && rd.P.gap((s + e) / 2));
      if (ok && run === null) run = s; if (!ok) flush(s);
    }
    flush(s1);
  };
  const lightAt = (rd, s, d, y, col, k) => lights.push({ rd: rd.id, s, d, y, col, k, p: rd.prog(s) });
  const sign = (rd, s, key, w, x, y, z = 0, ry = 0) => { const r = ATLAS[key]; B(rd, s).add(MAT.sign, atlasPlane(r, w, w / r.aspect), L(rd.P, s, x, y, z, ry), null, true); return w / r.aspect; };
  const runsOf = rd => { const P = rd.P, out = []; let a = 0; for (let s = 1; s <= Math.floor(P.total); s++) if (s === Math.floor(P.total) || P.env(s) !== P.env(a)) { out.push({ a, b: s, env: P.env(a) }); a = s; } return out; };

  // ---- road surfaces + markings ----
  for (const rd of roads) {
    const P = rd.P, hw = rd.hw;
    for (let c0 = 0; c0 < P.total; c0 += CHUNK) {
      const c1 = Math.min(P.total, c0 + CHUNK);
      // surface pieces: skip jump gaps; branch surfaces skip where they are still inside the main road
      let run = null;
      const flush = e => { if (run !== null && e - run > 0.3) { const step = Math.abs(P.k((run + e) / 2)) > 0 || Math.abs(P.y(e) - P.y(run)) > 0.2 ? 2 : 6; B(rd, (run + e) / 2).add(MAT.road, ribbon(P, run, e, [-hw, rd.main ? 0 : 0.012], [hw, rd.main ? 0 : 0.012], [0, 1], { step, vScale: 12 }), null, null, true); } run = null; };
      for (let s = c0; s < c1; s += 3) {
        const e = Math.min(c1, s + 3), m = (s + e) / 2;
        const ok = !P.gap(m) && (rd.main || freeAt(rd, m, 0, -ROAD_HW + hw + 0.5));
        if (ok && run === null) run = s; if (!ok) flush(s);
      }
      flush(c1);
    }
    // edge lines + dashes
    const edge = rd.main ? 1.5 * LANE + 0.15 : hw - 0.3, dashes = rd.main ? [-LANE / 2, LANE / 2] : [0];
    for (const sd of [-1, 1]) strip(rd, 0, P.total, [sd * edge - 0.09, 0.014], [sd * edge + 0.09, 0.014], [0, 1], MAT.yellow, { step: 2, noGap: true }, sd * edge, rd.main ? 0.2 : -0.5);
    for (let s = 4.5; s < P.total - 1.6; s += 9) {
      if (nearInter(rd, s) || P.gap(s)) continue;
      for (const d of dashes) if (freeAt(rd, s, d, rd.main ? 0 : -0.5)) B(rd, s).add(MAT.paint, ribbon(P, s - 1.6, s + 1.6, [d - 0.08, 0.014], [d + 0.08, 0.014], [0, 1], { step: 3.2 }), null, null, true);
    }
  }
  // start + finish checker strips
  for (const [s, w] of [[38, 1.2], [def.finish, 2.4]]) B(roads[0], s).add(MAT.checker, ribbon(main, s - w / 2, s + w / 2, [-ROAD_HW, 0.016], [ROAD_HW, 0.016], [0, 1], { step: w, vScale: 9999, uLen: 1 }), null, null, true);

  // ---- builders per env ----
  const lamp = (rd, s, x, sd, h = 8, pool = 0.28) => {
    const bk = B(rd, s), P = rd.P;
    bk.add(MAT.pole, G.pole, L(P, s, x, h / 2, 0, 0, 1, h / 8, 1)); bk.add(MAT.pole, G.arm, L(P, s, x - sd, h - 0.1, 0, 0, 1, 1, 1, 0, Math.PI / 2));
    bk.add(MAT.pole, G.lcap, L(P, s, x - sd * 1.9, h - 0.05, 0)); bk.add(MAT.head, G.lhead, L(P, s, x - sd * 1.9, h - 0.16, 0));
    bk.add(MAT.pool, new THREE.PlaneGeometry(9, 9), L(P, s, x - sd * 1.9, 0.02, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ffcf98').multiplyScalar(pool), true);
    bk.add(MAT.streak, new THREE.PlaneGeometry(0.9, 16), L(P, s - 7.5, x - sd * 1.9, 0.024, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ffd6a0').multiplyScalar(pool * 0.8), true);
    lightAt(rd, s, x - sd * 1.9, h - 0.4, '#ffcf98', 36);
  };
  function cityRun(rd, a, b, china) {
    const P = rd.P, hw = rd.hw;
    // sidewalks + curbs (cut at intersections and where other roads pass)
    const cuts = [a]; if (rd.main) inter.forEach(i => { if (i - 14 > a && i - 14 < b) cuts.push(i - 14); if (i + 14 > a && i + 14 < b) cuts.push(i + 14); }); cuts.push(b); cuts.sort((x, y) => x - y);
    for (let k = 0; k < cuts.length - 1; k++) {
      const s0 = cuts[k], s1 = cuts[k + 1]; if (s1 - s0 < 0.5 || nearInter(rd, (s0 + s1) / 2)) continue;
      for (const sd of [-1, 1]) {
        strip(rd, s0, s1, [sd * hw, 0.18], [sd * (hw + WALK), 0.18], [0, 1], MAT.walk, { vScale: 2.5, uLen: WALK / 2.5 }, sd * (hw + WALK / 2), WALK / 2);
        strip(rd, s0, s1, [sd * hw, 0], [sd * hw, 0.2], [-sd, 0], MAT.curb, {}, sd * (hw + 0.5), 0.3);
      }
    }
    // buildings with shops, awnings, neon signs
    let si = Math.floor(rnd() * 10);
    for (const sd of [-1, 1]) {
      let s = a - 4 + rnd() * 6;
      while (s < b) {
        const len = 9 + rnd() * 12;
        if (s + len > b + 4 || (rd.main && inter.some(i => s < i + 15 && s + len > i - 15))) { s += 4; continue; }
        const h = 14 + rnd() * 34, dep = 14, sc = s + len / 2, xb = hw + WALK;
        let ok = true; for (const [q, dd] of [[0, xb + 1], [0, xb + dep / 2], [0, xb + dep], [-len / 2, xb + 1], [len / 2, xb + 1], [-len / 2, xb + dep], [len / 2, xb + dep]]) if (!freeAt(rd, sc + q, sd * dd, 2.5) || inVoid(rd, sc + q, sd * dd)) { ok = false; break; }
        if (!ok) { s += 5; continue; }
        const bk = B(rd, sc), pal = china ? MAT.bldRed : MAT.bld;
        const g = new THREE.BoxGeometry(dep, h, len), uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 10, uv.getY(i) * h / 20);
        bk.add(pal[Math.floor(rnd() * pal.length)], g, L(P, sc, sd * (xb + dep / 2), h / 2 - 0.5, 0), null, true);
        const sg = new THREE.BoxGeometry(0.1, 2.6, len - 1.4), suv = sg.attributes.uv; for (let i = 0; i < suv.count; i++) suv.setX(i, suv.getX(i) * (len - 1.4) / 8);
        bk.add(MAT.shop[Math.floor(rnd() * 4)], sg, L(P, sc, sd * (xb - 0.02), 1.6, 0), null, true);
        bk.add(MAT.awning[china ? 3 + Math.floor(rnd() * 2) : Math.floor(rnd() * 3)], new RoundedBoxGeometry(1.4, 0.12, len - 1.2, 2, 0.05), L(P, sc, sd * (xb - 0.7), 3.15, 0, 0, 1, 1, 1, 0, sd * 0.18), null, true);
        const key = china ? 'c:' + (si % CHINA_WORDS.length) : 'h:' + (si % SIGN_WORDS.length), col = china ? (si % 2 ? NEON.gold : NEON.red) : SIGN_COLS[(si % SIGN_WORDS.length) % 4], r = ATLAS[key]; si++;
        const sw = Math.min(len - 2, 2.2 * r.aspect), sh = sw / r.aspect, sy = 4.6 + rnd() * 3;
        bk.add(MAT.board, new RoundedBoxGeometry(0.12, sh + 0.2, sw + 0.2, 2, 0.05), L(P, sc, sd * (xb - 0.08), sy, 0), null, true);
        bk.add(MAT.sign, atlasPlane(r, sw, sh), L(P, sc, sd * (xb - 0.16), sy, 0, -sd * Math.PI / 2), null, true);
        lightAt(rd, sc, sd * (xb - 1.5), sy, col, 22);
        bk.add(MAT.streak, new THREE.PlaneGeometry(1.6, 9 + sy), L(P, sc - (9 + sy) / 2 + 0.5, sd * (hw - 1.4), 0.022, 0, 0, 1, 1, 1, -Math.PI / 2), COL(col).multiplyScalar(0.22), true);
        if (rnd() < 0.6) {
          const vk = china ? 'cv:' + (si % VCHINA.length) : 'v:' + (si % VWORDS.length), vr = ATLAS[vk], vc = china ? NEON.red : SIGN_COLS[((si % VWORDS.length) + 2) % 4];
          const vh = 5.5, vw = vh * vr.aspect, vy = sy + 2.2 + vh / 2, px = sd * (xb - 0.25 - vw / 2), pz = len / 2 - 1.5;
          bk.add(MAT.board, new RoundedBoxGeometry(vw + 0.15, vh + 0.15, 0.14, 2, 0.05), L(P, sc, px, vy, pz), null, true);
          bk.add(MAT.sign, atlasPlane(vr, vw, vh), L(P, sc, px, vy, pz + 0.08), null, true);
          bk.add(MAT.sign, atlasPlane(vr, vw, vh), L(P, sc, px, vy, pz - 0.08, Math.PI), null, true);
          bk.add(MAT.streak, new THREE.PlaneGeometry(1.0, 12), L(P, sc - pz - 6 + 0.5, sd * (hw - 0.6), 0.022, 0, 0, 1, 1, 1, -Math.PI / 2), COL(vc).multiplyScalar(0.18), true);
        }
        s += len + 0.2 + (rnd() < 0.2 ? 3 : 0);
      }
    }
    // lamps + trees, or lantern strings
    for (let s = a + 6, k = 0; s < b - 2; s += china ? 10 : 13, k++) {
      if (nearInter(rd, s)) continue;
      const sd = k % 2 ? 1 : -1;
      if (china) {
        if (!freeAt(rd, s, 0, 1)) continue;
        const span = hw + WALK, bk = B(rd, s), sag = s2 => 7.4 - 1.2 * (1 - (s2 / span) ** 2);
        for (let i = -3; i <= 3; i++) { const x = i * span / 3.5; bk.add(MAT.lantern, G.lant, L(P, s, x, sag(x) - 0.5, 0, 0, 1, 1.25, 1)); bk.add(MAT.gold, G.box, L(P, s, x, sag(x) - 0.02, 0, 0, 0.18, 0.12, 0.18)); }
        bk.add(MAT.pole, G.box, L(P, s, 0, 6.6, 0, 0, 2 * span, 0.03, 0.03));
        bk.add(MAT.pool, new THREE.PlaneGeometry(2 * hw, 6), L(P, s, 0, 0.02, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ff4020').multiplyScalar(0.22), true);
        bk.add(MAT.streak, new THREE.PlaneGeometry(1.2, 12), L(P, s - 6, (k % 3 - 1) * 2.5, 0.024, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ff3a20').multiplyScalar(0.24), true);
        if (k % 2 === 0) lightAt(rd, s, 0, 6, '#ff4a20', 26);
      } else {
        const x = sd * (hw + 0.7); if (!freeAt(rd, s, x, 1)) continue;
        lamp(rd, s, x, sd);
        if (k % 2 === 0) {
          const tx = -sd * (hw + 1.2), ts = s + 6;
          if (ts < b && freeAt(rd, ts, tx, 1.5)) { const b2 = B(rd, ts); b2.add(MAT.pot, G.pot, L(P, ts, tx, 0.48, 0)); b2.add(MAT.pole, G.trunk, L(P, ts, tx, 1.3, 0)); for (const [dx, dy, dz, kk] of [[0, 2.6, 0, 1.1], [0.35, 2.1, 0.3, 0.85], [-0.3, 2.2, -0.35, 0.9], [0.1, 3.2, -0.1, 0.75]]) b2.add(MAT.leaf, G.leaf, L(P, ts, tx + dx, dy, dz, 0, kk, kk, kk)); }
        }
      }
    }
    // paifang gate at the start of a lantern street
    if (china && rd.main) {
      const s = a + 4, bk = B(rd, s), W = hw + 2.2;
      for (const sd of [-1, 1]) { bk.add(MAT.red, G.cyl, L(P, s, sd * W, 4.5, 0, 0, 0.45, 9, 0.45)); bk.add(MAT.gold, G.box, L(P, s, sd * W, 0.4, 0, 0, 1.3, 0.8, 1.3)); }
      bk.add(MAT.red, G.box, L(P, s, 0, 7.6, 0, 0, 2 * W + 2, 0.7, 0.8)); bk.add(MAT.gold, G.box, L(P, s, 0, 8.25, 0, 0, 2 * W + 1, 0.25, 0.9));
      bk.add(MAT.jade, G.box, L(P, s, 0, 9.6, 0, 0, 2 * W + 5, 0.5, 2.6)); bk.add(MAT.jade, G.box, L(P, s, 0, 10.1, 0, 0, 2 * W + 2, 0.5, 1.6));
      bk.add(MAT.red, G.box, L(P, s, 0, 9.0, 0, 0, 2 * W - 1, 1.0, 0.5));
      for (const sd of [-1, 1]) bk.add(MAT.jade, G.box, L(P, s, sd * (W + 2.6), 9.9, 0, 0, 1.2, 0.3, 2.4, 0, sd * 0.35));
      sign(rd, s, 'lantern', 6.4, 0, 9.0, 0.27);
      for (const sd of [-1, 1]) { bk.add(MAT.lantern, G.lant, L(P, s, sd * (W - 1.2), 6.6, 0.3, 0, 1.4, 1.8, 1.4)); }
      lightAt(rd, s, 0, 7, '#ff5030', 40);
    }
  }
  function alleyRun(rd, a, b, market) {
    const P = rd.P, hw = rd.hw;
    // walls: tall narrow buildings flush to the alley
    for (const sd of [-1, 1]) {
      let s = a - 2;
      while (s < b) {
        const len = 8 + rnd() * 10, h = 12 + rnd() * 12, dep = 10, sc = s + len / 2, xb = hw + 0.4;
        if (freeAt(rd, sc, sd * (xb + 1), 2) && freeAt(rd, sc, sd * (xb + dep), 2) && freeAt(rd, sc - len / 2, sd * (xb + 1), 1.5) && freeAt(rd, sc + len / 2, sd * (xb + 1), 1.5)) {
          const g = new THREE.BoxGeometry(dep, h, len), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 6, uv.getY(i) * h / 6);
          const bk = B(rd, sc); bk.add(market ? MAT.bldRed[Math.floor(rnd() * 3)] : MAT.wall, g, L(P, sc, sd * (xb + dep / 2), h / 2 - 0.3, 0), null, true);
          // fire escape
          if (!market && rnd() < 0.7) for (const y of [4.2, 7.4, 10.6]) if (y < h - 1) { bk.add(MAT.pole, G.box, L(P, sc, sd * (xb - 0.6), y, 0, 0, 1.2, 0.08, 3.2)); bk.add(MAT.pole, G.box, L(P, sc, sd * (xb - 1.15), y + 0.5, 0, 0, 0.05, 1.0, 3.2)); }
          // small neon / lantern
          if (rnd() < 0.7) {
            const key = market ? 'c:' + Math.floor(rnd() * CHINA_WORDS.length) : 'h:' + Math.floor(rnd() * SIGN_WORDS.length), r = ATLAS[key], sw = Math.min(len - 2, 1.5 * r.aspect);
            bk.add(MAT.sign, atlasPlane(r, sw, sw / r.aspect), L(P, sc, sd * (xb - 0.05), 3.6 + rnd() * 2, 0, -sd * Math.PI / 2), null, true);
            const col = market ? NEON.red : SIGN_COLS[Math.floor(rnd() * 4)];
            bk.add(MAT.streak, new THREE.PlaneGeometry(1.2, 10), L(P, sc - 5, sd * (hw - 1.0), 0.026, 0, 0, 1, 1, 1, -Math.PI / 2), COL(col).multiplyScalar(0.24), true);
            lightAt(rd, sc, sd * (hw - 0.5), 4, col, 16);
          }
          if (market) { bk.add(MAT.awning[3 + Math.floor(rnd() * 2)], new RoundedBoxGeometry(1.6, 0.1, len - 1, 2, 0.04), L(P, sc, sd * (xb - 0.8), 2.9, 0, 0, 1, 1, 1, 0, sd * 0.25), null, true); bk.add(MAT.shop[Math.floor(rnd() * 4)], new THREE.BoxGeometry(0.1, 2.2, len - 1.4), L(P, sc, sd * (xb - 0.02), 1.3, 0), null, true); }
        }
        s += len + 0.3;
      }
    }
    // hanging laundry / lantern strings, wall lamps, steam vents
    for (let s = a + 8, k = 0; s < b - 4; s += market ? 9 : 14, k++) {
      if (!freeAt(rd, s, 0, 0.5)) continue;
      const bk = B(rd, s), span = hw + 0.4;
      if (market) {
        for (let i = -2; i <= 2; i++) { const x = i * span / 2.5, y = 5.6 - 0.6 * (1 - (x / span) ** 2); bk.add(MAT.lantern, G.lant, L(P, s, x, y - 0.45, 0, 0, 0.9, 1.1, 0.9)); }
        bk.add(MAT.pole, G.box, L(P, s, 0, 5.2, 0, 0, 2 * span, 0.03, 0.03));
        bk.add(MAT.pool, new THREE.PlaneGeometry(2 * hw, 5), L(P, s, 0, 0.02, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ff4020').multiplyScalar(0.24), true);
        if (k % 2 === 0) lightAt(rd, s, 0, 4.6, '#ff4a20', 22);
      } else {
        const y = 5.8 + (k % 2) * 1.2; bk.add(MAT.pole, G.box, L(P, s, 0, y, 0, 0, 2 * span, 0.025, 0.025));
        for (let i = 0; i < 5; i++) { const x = -span + 0.8 + rnd() * (2 * span - 1.6), w = 0.5 + rnd() * 0.5, hh = 0.6 + rnd() * 0.5; bk.add(MAT.cloth[Math.floor(rnd() * 4)], new THREE.PlaneGeometry(w, hh), L(P, s, x, y - hh / 2, 0, 0.1 * (rnd() - 0.5)), null, true); }
        const sd = k % 2 ? 1 : -1;
        bk.add(MAT.head, G.lhead, L(P, s, sd * (hw - 0.1), 4.2, 0, Math.PI / 2, 0.6, 1, 0.6));
        bk.add(MAT.pool, new THREE.PlaneGeometry(6, 6), L(P, s, sd * (hw - 1.4), 0.02, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ffcf98').multiplyScalar(0.3), true);
        lightAt(rd, s, sd * (hw - 1), 3.8, '#ffcf98', 20);
        if (k % 2 === 1) vents.push({ rd: rd.id, s: s + 4, d: -sd * (hw - 0.6) });
      }
    }
  }
  function garageRun(rd, a, b) {
    const P = rd.P, hw = rd.hw, k = P.k(a + 5), R = 1 / k, turn = 2 * Math.PI * R;
    const ys = P.y(b) - P.y(a), pitch = ys / ((b - a) / turn);
    for (let c0 = a; c0 < b; c0 += 30) {
      const c1 = Math.min(b, c0 + 30), bk = B(rd, (c0 + c1) / 2);
      bk.add(MAT.slab, ribbon(P, c0, c1, [-hw - 0.8, -0.5], [hw + 0.8, -0.5], [0, -1]), null, null, true);
      for (const sd of [-1, 1]) {
        bk.add(MAT.slab, ribbon(P, c0, c1, [sd * (hw + 0.8), -0.5], [sd * (hw + 0.8), 0], [sd, 0]), null, null, true);
        bk.add(MAT.concrete, ribbon(P, c0, c1, [sd * (hw + 0.2), 0], [sd * (hw + 0.2), 1.0], [-sd, 0]), null, null, true);
        bk.add(MAT.concrete, ribbon(P, c0, c1, [sd * (hw + 0.2), 1.0], [sd * (hw + 0.6), 1.0], [0, 1]), null, null, true);
        bk.add(sd < 0 ? MAT.neonPink : MAT.neonCyan, ribbon(P, c0, c1, [sd * (hw + 0.19), 0.55], [sd * (hw + 0.19), 0.62], [-sd, 0]), null, null, true);
        bk.add(MAT.chev, ribbon(P, c0, c1, [sd * (hw - 0.45), 0.016], [sd * (hw - 0.05), 0.016], [0, 1], { vScale: 1.2, uLen: 0.3 }), null, null, true);
      }
    }
    for (let s = a + 4, i = 0; s < b; s += 9, i++) {
      const bk = B(rd, s), up = s + turn < b + 30;   // a turn above us → pillars + ceiling tubes
      for (const sd of [-1, 1]) {
        bk.add(MAT.concrete, G.box, L(P, s, sd * (hw + 0.5), up ? pitch / 2 - 0.5 : 1.6, 0, 0, 0.6, up ? pitch - 0.6 : 3.2, 0.6));
        bk.add(MAT.chev, G.box, L(P, s, sd * (hw + 0.5), 0.6, 0, 0, 0.64, 1.2, 0.64));
      }
      if (up && i % 2 === 0) { for (const d of [-2.4, 2.4]) bk.add(MAT.tube, G.box, L(P, s, d, pitch - 0.62, 0, 0, 0.12, 0.06, 2.6)); lightAt(rd, s, 0, pitch - 1.2, '#dff4ff', 26); }
      if (i % 6 === 0) { const lv = 1 + Math.floor((P.y(s) - P.y(a)) / pitch); sign(rd, s, lv >= 3 ? 'p3' : lv === 2 ? 'p2' : 'p1', 1.6, -(hw + 0.12), 2.6, 0, Math.PI / 2); }
    }
    // central core with neon rings + big P
    const o = P.at(a + 10, {}), cx = o.x + o.rx * R, cz = o.z + o.rz * R, y0 = P.y(a);
    const core = new THREE.Group(); core.position.set(cx, y0, cz); root.add(core);
    const cm = new THREE.Mesh(G.cyl, MAT.concrete); cm.scale.set(7, ys + 14, 7); cm.position.y = (ys + 14) / 2 - 1; core.add(cm);
    for (let y = 2; y < ys + 12; y += pitch / 2) { const r = new THREE.Mesh(new THREE.TorusGeometry(7.1, 0.12, 6, 48), (y / pitch) % 1 < 0.25 ? MAT.neonCyan : MAT.neonPink); r.rotation.x = Math.PI / 2; r.position.y = y; core.add(r); }
    const pr = ATLAS.parking; for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(atlasPlane(pr, 9, 9 / pr.aspect), MAT.sign); const ang = i * Math.PI / 2; sp.position.set(Math.sin(ang) * 7.3, ys + 6, Math.cos(ang) * 7.3); sp.rotation.y = ang; core.add(sp); }
    lights.push({ rd: rd.id, s: (a + b) / 2, d: R, y: ys / 2, col: NEON.cyan, k: 0, p: rd.prog((a + b) / 2) });
    // entrance portal
    const s = a + 1, bk = B(rd, s);
    bk.add(MAT.concrete, G.box, L(P, s, 0, 6.2, 0, 0, 2 * hw + 4, 2.2, 1.2));
    for (const sd of [-1, 1]) bk.add(MAT.concrete, G.box, L(P, s, sd * (hw + 1.2), 2.6, 0, 0, 1.6, 5.2, 1.2));
    bk.add(MAT.chev, G.box, L(P, s, 0, 5.0, 0.62, 0, 2 * hw + 1, 0.25, 0.04));
    sign(rd, s, 'parking', 5, 0, 6.3, 0.62);
  }
  function roofRun(rd, a, b) {
    const P = rd.P, hw = rd.hw, gnd = def.ground || 0, W = hw + 9;
    for (let c0 = a; c0 < b; c0 += 20) {
      const c1 = Math.min(b, c0 + 20), m = (c0 + c1) / 2; if (P.gap(m)) continue;
      const bk = B(rd, m), y = P.y(m), h = y - gnd, blocked = [-W, 0, W].some(d => [c0, c1].some(q => inVoid(rd, q, d)));
      for (const sd of [-1, 1]) {
        bk.add(MAT.concrete, ribbon(P, c0, c1, [sd * hw, 0.005], [sd * W, 0.005], [0, 1]), null, null, true);
        bk.add(MAT.concrete, ribbon(P, c0, c1, [sd * W, 0], [sd * W, 1.1], [-sd, 0]), null, null, true);
        bk.add(MAT.neonAmber, ribbon(P, c0, c1, [sd * (W - 0.01), 0.8], [sd * (W - 0.01), 0.86], [-sd, 0]), null, null, true);
      }
      if (!blocked) { const g = new THREE.BoxGeometry(2 * W, h, c1 - c0 + 0.2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * W / 10, uv.getY(i) * h / 20);
      bk.add(MAT.bld[Math.floor(rnd() * 4)], g, L(P, m, 0, -h / 2 - 0.05, 0), null, true); }
      else bk.add(MAT.slab, ribbon(P, c0, c1, [-W, -0.6], [W, -0.6], [0, -1]), null, null, true);
      if (rnd() < 0.7) { const sd = rnd() < 0.5 ? -1 : 1, x = sd * (hw + 2 + rnd() * 5); bk.add(MAT.slab, new RoundedBoxGeometry(2.4, 1.6, 3, 2, 0.1), L(P, m, x, 0.8, 0), null, true); bk.add(MAT.rail, G.box, L(P, m, x, 1.65, 0, 0, 1.8, 0.1, 1.8)); }
    }
    // water tower + JUMP billboard near the edge
    const ge = (() => { for (let s = a; s < b; s++) if (P.gap(s)) return s; return -1; })();
    if (ge > 0) {
      const s = ge - 40, bk = B(rd, s);
      for (const sd of [-1, 1]) bk.add(MAT.pole, G.box, L(P, s, sd * 4.5, 5.5, 0, 0, 0.3, 11, 0.3));
      bk.add(MAT.board, G.box, L(P, s, 0, 9.4, 0, 0, 10.5, 3.2, 0.3)); sign(rd, s, 'jump', 9.4, 0, 9.4, 0.17);
      bk.add(MAT.chev, G.box, L(P, s, 0, 7.6, 0.17, 0, 10.5, 0.35, 0.02));
      lightAt(rd, s, 0, 8, NEON.amber, 30);
      for (let q = ge - 30; q < ge - 10; q += 4) B(rd, q).add(MAT.chev, ribbon(P, q, q + 2, [-hw + 0.4, 0.015], [hw - 0.4, 0.015], [0, 1], { vScale: 2, uLen: 3 }), null, null, true);
      const wt = B(rd, ge - 70); wt.add(MAT.crate, G.cyl, L(P, ge - 70, hw + 5, 5.5, 0, 0, 2.2, 3.4, 2.2)); for (const dx of [-1.4, 1.4]) wt.add(MAT.pole, G.box, L(P, ge - 70, hw + 5 + dx, 2, 0, 0, 0.15, 4, 0.15));
      // the street far below the gap
      for (let q = ge; q < ge + 60; q += 12) { const w = P.world(q, 0, 0, new THREE.Vector3()); const pl = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), MAT.pool); pl.position.set(w.x, gnd + 0.05, w.z); pl.rotation.x = -Math.PI / 2; const c = COL('#ffcf98').multiplyScalar(0.5), n = pl.geometry.attributes.position.count, ca = new Float32Array(n * 3); for (let i = 0; i < n; i++) ca.set([c.r, c.g, c.b], i * 3); pl.geometry.setAttribute('color', new THREE.BufferAttribute(ca, 3)); root.add(flat(pl)); }
    }
  }
  function skyRun(rd, a, b, build) {
    const P = rd.P, hw = rd.hw, gnd = def.water ?? def.ground ?? -26;
    for (let c0 = a; c0 < b; c0 += 6) {
      const c1 = Math.min(b, c0 + 6), m = (c0 + c1) / 2; if (P.gap(m)) continue;
      for (const sd of [-1, 1]) {
        if (!freeAt(rd, m, sd * (hw + 0.5), 0.3)) continue;
        const bk = B(rd, m), d = sd * (hw + 0.3);
        if (build) {
          bk.add(Math.floor(m / 6) % 2 ? MAT.barrier : MAT.barrierRed, ribbon(P, c0, c1 - 0.4, [d, 0], [d, 0.8], [-sd, 0]), null, null, true);
        } else {
          bk.add(MAT.concrete, ribbon(P, c0, c1, [d, 0], [d, 0.95], [-sd, 0]), null, null, true);
          bk.add(MAT.concrete, ribbon(P, c0, c1, [d, 0.95], [d + sd * 0.5, 0.95], [0, 1]), null, null, true);
          bk.add(MAT.concrete, ribbon(P, c0, c1, [d + sd * 0.5, 0.95], [d + sd * 0.5, -1.4], [sd, 0]), null, null, true);
          bk.add(MAT.rail, ribbon(P, c0, c1, [d + sd * 0.15, 1.18], [d + sd * 0.35, 1.18], [0, 1]), null, null, true);
          bk.add(def.water !== undefined ? MAT.neonCyan : MAT.neonPink, ribbon(P, c0, c1, [d - sd * 0.01, 0.42], [d - sd * 0.01, 0.48], [-sd, 0]), null, null, true);
        }
      }
      if (freeAt(rd, m, 0, -2)) B(rd, m).add(MAT.concrete, ribbon(P, c0, c1, [-hw - 0.8, -1.4], [hw + 0.8, -1.4], [0, -1]), null, null, true);
    }
    for (let s = a + 6, k = 0; s < b; s += 13, k++) {
      if (P.gap(s)) continue;
      const bk = B(rd, s);
      if (build) {
        if (k % 2 === 0) for (const sd of [-1, 1]) { bk.add(MAT.neonAmber, G.box, L(P, s, sd * (hw + 0.3), 1.0, 0, 0, 0.25, 0.25, 0.25)); }
        if (k % 3 === 0) bk.add(MAT.pole, G.box, L(P, s, (k % 2 ? 1 : -1) * (hw + 1.2), 2.5, 0, 0, 0.12, 5, 0.12));
        if (k % 2 === 0) lightAt(rd, s, 0, 3, NEON.amber, 14);
      } else if (k % 2 === 0) for (const sd2 of [-1, 1]) if (freeAt(rd, s, sd2 * (hw + 0.55), 0.5)) {
        const x = sd2 * (hw + 0.55);
        bk.add(MAT.pole, G.pole, L(P, s, x, 4.9, 0)); bk.add(MAT.pole, G.arm, L(P, s, x - sd2, 8.8, 0, 0, 1, 1, 1, 0, Math.PI / 2));
        bk.add(MAT.pole, G.lcap, L(P, s, x - sd2 * 1.9, 8.85, 0)); bk.add(MAT.head, G.lhead, L(P, s, x - sd2 * 1.9, 8.74, 0));
        bk.add(MAT.pool, new THREE.PlaneGeometry(9, 9), L(P, s, x - sd2 * 1.9, 0.02, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ffcf98').multiplyScalar(0.25), true);
        bk.add(MAT.streak, new THREE.PlaneGeometry(0.9, 16), L(P, s - 7.5, x - sd2 * 1.9, 0.024, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ffd6a0').multiplyScalar(0.2), true);
        if (sd2 === (k % 4 ? 1 : -1)) lightAt(rd, s, x - sd2 * 1.9, 8.5, '#ffcf98', 36);
      }
      if (k % 4 === 0) { const h = P.y(s) - 1.4 - gnd; if (h > 2) bk.add(MAT.concrete, G.pier, L(P, s, 0, -1.4 - h / 2, 0, 0, 1, h, 1)); }
    }
    // gap deck ends
    if (build) for (let s = a; s < b; s++) if (P.gap(s) !== P.gap(s + 1)) { const bk = B(rd, s); bk.add(MAT.concrete, G.box, L(P, s + 0.5, 0, -0.75, 0, 0, 2 * hw + 1, 1.5, 0.4)); for (let i = -3; i <= 3; i++) bk.add(MAT.rail, G.box, L(P, s + 0.5, i * hw / 3.3, -0.2, P.gap(s) ? -0.6 : 0.6, 0, 0.06, 0.06, 1.4)); }
  }
  function tunnelRun(rd, a, b, service) {
    const P = rd.P, hw = rd.hw, W = hw + (service ? 0.6 : 0.9), H0 = service ? 3.8 : 4.6, R2 = service ? 1.6 : 2.4;
    for (const sd of [-1, 1]) {
      strip(rd, a, b, [sd * W, 0], [sd * W, H0], [-sd, 0], service ? MAT.tileDark : MAT.tile, { vScale: 4, uLen: 1.5 }, sd * (W + 0.3), 0.2);
      strip(rd, a, b, [sd * hw, 0.25], [sd * W, 0.25], [0, 1], MAT.concrete, {}, sd * W, 0.2);
      strip(rd, a, b, [sd * hw, 0], [sd * hw, 0.25], [-sd, 0], MAT.concrete, {}, sd * W, 0.2);
      strip(rd, a, b, [sd * (W - 0.01), 1.1], [sd * (W - 0.01), 1.18], [-sd, 0], service ? MAT.neonRed : sd < 0 ? MAT.neonPink : MAT.neonCyan, {}, sd * (W + 0.3), 0.2);
      if (service) strip(rd, a, b, [sd * (W - 0.15), 3.0], [sd * (W - 0.15), 3.25], [-sd, 0], MAT.pole, {}, sd * (W + 0.3), 0.2);
    }
    const N = 8; for (let i = 0; i < N; i++) {
      const a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N, p = q => [-Math.cos(q) * W, H0 + Math.sin(q) * R2];
      if (rd.main) for (let c0 = a; c0 < b; c0 += CHUNK) B(rd, c0 + 1).add(MAT.ceil, ribbon(P, c0, Math.min(b, c0 + CHUNK), p(a0), p(a1), [0, -1]), null, null, true);
      else strip(rd, a, b, p(a0), p(a1), [0, -1], MAT.ceil, {}, 0, hw + 0.6);
    }
    // flat roof over the junctions where a branch tube leaves / rejoins the main tube
    if (service && rd.fork) {
      const f = rd.fork, Pm = roads[0].P, Wm = ROAD_HW + 0.9;
      for (const [s0, s1] of [[f.a - 4, f.a + 60], [f.b - 60, f.b + 4]]) for (let c0 = s0; c0 < s1; c0 += 20)
        B(roads[0], c0 + 10).add(MAT.ceil, ribbon(Pm, c0, Math.min(s1, c0 + 20), [f.side * (Wm - 0.5), 6.6], [f.side * (Wm + 13), 6.6], [0, -1]), null, null, true);
    }
    for (let s = a + 6, k = 0; s < b; s += service ? 16 : 13, k++) {
      if (!freeAt(rd, s, 0, 0)) continue;
      const bk = B(rd, s);
      if (service) {
        bk.add(MAT.neonRed, G.box, L(P, s, (k % 2 ? 1 : -1) * (W - 0.1), 3.6, 0, 0, 0.1, 0.25, 0.6));
        bk.add(MAT.streak, new THREE.PlaneGeometry(1.0, 9), L(P, s - 4.5, (k % 2 ? 1 : -1) * (hw - 0.8), 0.024, 0, 0, 1, 1, 1, -Math.PI / 2), COL(NEON.red).multiplyScalar(0.2), true);
        if (k % 2 === 0) lightAt(rd, s, 0, 3, '#ff4030', 14);
      } else {
        for (const sd2 of [-1, 1]) {
          bk.add(MAT.fixture, G.box, L(P, s, sd2 * 3.4, 6.55, 0, 0, 0.35, 0.08, 3.2, 0, sd2 * 0.35));
          bk.add(MAT.streak, new THREE.PlaneGeometry(1.0, 10), L(P, s - 5, sd2 * 2.6, 0.024, 0, 0, 1, 1, 1, -Math.PI / 2), COL('#ffd9a8').multiplyScalar(0.16), true);
        }
        if (k % 2 === 0) lightAt(rd, s, 0, 6.2, '#ffd9a8', 30);
      }
    }
  }
  function bridgeRun(rd, a, b) {
    skyRun(rd, a, b, false);
    const P = rd.P, hw = rd.hw, wy = def.water, towers = def.towers || [];
    if (!towers.length || !rd.main) return;
    const top = 58, t0 = towers[0], t1 = towers[towers.length - 1], span = t1 - t0, side = 300;
    const cab = s => {          // cable height above the deck
      if (s >= t0 && s <= t1) { const u = (s - t0) / span; return 4 + (top - 4) * (2 * u - 1) ** 2; }
      const u = s < t0 ? (t0 - s) / side : (s - t1) / side; return Math.max(1.2, top - (top - 1.2) * Math.min(1, u) ** 0.8);
    };
    const s0 = Math.max(a, t0 - side), s1 = Math.min(b, t1 + side);
    for (const sd of [-1, 1]) {
      const d = sd * (hw + 1.6);
      for (let c0 = s0; c0 < s1; c0 += 20) { const c1 = Math.min(s1, c0 + 20); B(rd, c0 + 10).add(MAT.rail, ribbon(P, c0, c1, s => [d, cab(s) - 0.22], s => [d, cab(s) + 0.22], [-sd, 0], { step: 4 }), null, null, true); B(rd, c0 + 10).add(MAT.rail, ribbon(P, c0, c1, s => [d - 0.22, cab(s)], s => [d + 0.22, cab(s)], [0, 1], { step: 4 }), null, null, true); }
      for (let s = s0 + 4; s < s1; s += 8) { const h = cab(s); if (h > 2) B(rd, s).add(MAT.rail, G.box, L(P, s, d, 1 + (h - 1) / 2, 0, 0, 0.05, h - 1, 0.05)); }
    }
    for (const ts of towers) {
      const bk = B(rd, ts), h = P.y(ts) - wy;
      for (const sd of [-1, 1]) {
        bk.add(MAT.concrete, G.box, L(P, ts, sd * (hw + 2.6), (top + 4 - h) / 2, 0, 0, 1.8, top + 4 + h, 2.6));
        bk.add(MAT.neonCyan, G.box, L(P, ts, sd * (hw + 1.68), top / 2, 0, 0, 0.06, top, 0.08));
        bk.add(MAT.neonRed, G.box, L(P, ts, sd * (hw + 2.6), top + 4.3, 0, 0, 0.6, 0.6, 0.6));
      }
      for (const y of [14, 34, top + 2]) bk.add(MAT.concrete, G.box, L(P, ts, 0, y, 0, 0, 2 * hw + 7, 2, 2));
      sign(rd, ts, 'harbor', 9, 0, 34, 1.05);
      lightAt(rd, ts, 0, 12, NEON.cyan, 30);
    }
  }
  for (const rd of roads) for (const r of runsOf(rd)) {
    if (r.env === 'city') cityRun(rd, r.a, r.b, false);
    else if (r.env === 'lantern') cityRun(rd, r.a, r.b, true);
    else if (r.env === 'alley') alleyRun(rd, r.a, r.b, false);
    else if (r.env === 'market') alleyRun(rd, r.a, r.b, true);
    else if (r.env === 'garage') garageRun(rd, r.a, r.b);
    else if (r.env === 'roof') roofRun(rd, r.a, r.b);
    else if (r.env === 'sky') skyRun(rd, r.a, r.b, false);
    else if (r.env === 'build') skyRun(rd, r.a, r.b, true);
    else if (r.env === 'tunnel') tunnelRun(rd, r.a, r.b, false);
    else if (r.env === 'service') tunnelRun(rd, r.a, r.b, true);
    else if (r.env === 'bridge') bridgeRun(rd, r.a, r.b);
  }
  // tunnel portals + skyway / express gantries
  for (const rd of roads) for (const r of runsOf(rd)) {
    const P = rd.P;
    if ((r.env === 'tunnel' && rd.main) || r.env === 'service') for (const [s, dir] of [[r.a, 1], [r.b, -1]]) {
      if (!rd.main && (s < 5 || s > P.total - 5)) continue;
      if (rd.main && P.env(s - dir * 3) === 'tunnel') continue;
      const bk = B(rd, s), W = rd.hw + 0.9;
      bk.add(MAT.concrete, G.box, L(P, s, 0, 9.5, dir * 1.5, 0, 2 * W + 24, 6, 3));
      for (const sd of [-1, 1]) bk.add(MAT.concrete, G.box, L(P, s, sd * (W + 6), 4, dir * 1.5, 0, 12, 13, 3));
      sign(rd, s, 'tunnel', 5, 0, 8.3, dir * 3.05, dir > 0 ? 0 : Math.PI);
    }
    if (r.env === 'sky' && rd.main && P.env(r.a - 3) !== 'sky' && P.env(r.a - 3) !== 'roof') { const s = r.a + 4, bk = B(rd, s); bk.add(MAT.pole, G.box, L(P, s, 0, 7.4, 0, 0, 2 * rd.hw + 1.4, 0.3, 0.3)); sign(rd, s, 'skyway', 4.6, 0, 8.4, 0.2); }
  }
  // ---- forks: sign gantry, gore cushion ----
  for (const rd of roads) if (rd.fork) {
    const f = rd.fork, s = f.a - 45, bk = B(roads[0], s), inTun = main.env(s) === 'tunnel', y = inTun ? 4.4 : 7.0;
    bk.add(MAT.pole, G.box, L(main, s, 0, y, 0, 0, 2 * ROAD_HW + 1.4, 0.3, 0.3));
    if (!inTun) for (const sd of [-1, 1]) bk.add(MAT.pole, G.box, L(main, s, sd * (ROAD_HW + 0.6), y / 2, 0, 0, 0.3, y, 0.3));
    const left = f.side < 0, words = f.sign || ['MAIN', 'SHORTCUT'];
    // simple signs: neon words from the atlas where we have them, amber arrow boards always
    const keyFor = w => ({ ALLEY: 'h:2', BOULEVARD: 'raincity', EXPRESS: 'express', SKYWAY: 'skyway', 'TUBE B': 'service', 'TUBE A': 'tunnel', MARKET: 'market', 'LANTERN ST': 'lantern' })[w];
    const kAlt = keyFor(words[1]), kMain = keyFor(words[0]);
    if (kMain) sign(roads[0], s, kMain, 3.4, -f.side * 2.6, y + 1.0, 0.2);
    if (kAlt) sign(roads[0], s, kAlt, 3.4, f.side * 3.4, y + 1.0, 0.2);
    for (const sd of [-1, 1]) { const ag = new THREE.PlaneGeometry(1.8, 0.9); if (sd < 0) { const u = ag.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } bk.add(MAT.arrow, ag, L(main, s, sd * 3.6, y - 0.8, 0.2), null, true); }
    lightAt(roads[0], s, 0, y, NEON.amber, 24);
    // road arrows painted in the side lane
    for (let q = f.a - 90; q < f.a - 10; q += 25) B(roads[0], q).add(MAT.chev, ribbon(main, q, q + 4, [f.side * LANE - 0.9, 0.016], [f.side * LANE + 0.9, 0.016], [0, 1], { vScale: 4, uLen: 1 }), null, null, true);
    // crash cushion at the split
    const cs = f.a + 2, cb = B(roads[0], cs);
    cb.add(MAT.chev, new RoundedBoxGeometry(1.0, 1.0, 2.4, 2, 0.12), L(main, cs, f.side * 1.6, 0.5, 0), null, true);
    obstacles.push({ rd: 0, s: cs, d: f.side * 1.6, hs: 1.2, hd: 0.5, kind: 'cushion' });
    lightAt(roads[0], cs, f.side * 1.6, 1.5, NEON.amber, 10);
  }
  // ---- kickers ----
  for (const rd of roads) for (const k of rd.kickers) { B(rd, k.s).add(MAT.chev, wedge(rd.P, k.s, k.s + k.len, rd.hw - 0.2, k.h), null, null, true); lightAt(rd, k.s, 0, 2, NEON.amber, 14); }
  // ---- splash zones, obstacles ----
  const addSplash = (rd, s, len, lane) => {
    const d = rd.lanes[lane]; B(rd, s + len / 2).add(MAT.puddle, ribbon(rd.P, s, s + len, [d - 2.0, 0.02], [d + 2.0, 0.02], [0, 1], { step: 3, vScale: len, uLen: 1 }), null, null, true);
    splash.push({ rd: rd.id, s0: s, s1: s + len, d, hd: 1.7 });
  };
  const police = policeModel();
  const addObstacle = (rd, s, lane, kind) => {
    const d = rd.lanes[lane], bk = B(rd, s), P = rd.P;
    if (kind === 'dumpster') { bk.add(MAT.dumpster, G.dump, L(P, s, d, 0.68, 0, 0.1)); bk.add(MAT.pole, G.box, L(P, s, d, 1.36, 0, 0.1, 1.95, 0.06, 1.25)); obstacles.push({ rd: rd.id, s, d, hs: 0.8, hd: 1.0, kind }); }
    if (kind === 'crates') { for (const [x, y, z] of [[-0.55, 0.5, 0], [0.55, 0.5, 0.1], [0, 1.5, 0.05], [0.5, 0.5, 1.05]]) bk.add(MAT.crate, G.crate, L(P, s, d + x, y, z, rnd() * 0.3)); obstacles.push({ rd: rd.id, s: s + 0.4, d, hs: 1.1, hd: 1.1, kind }); }
    if (kind === 'cones') { for (let q = 0; q < 16; q += 4) for (const xx of [d - 1.2, d, d + 1.2]) { bk.add(MAT.cone, G.cone, L(P, s + q, xx, 0.4, 0)); bk.add(MAT.coneBand, G.coneBand, L(P, s + q, xx, 0.48, 0)); } obstacles.push({ rd: rd.id, s: s + 8, d, hs: 8.5, hd: 1.4, kind }); }
  };
  for (const rd of roads) {
    const src = rd.main ? def : rd.fork;
    for (const [s, len, lane] of src.splash || []) addSplash(rd, s, len, lane);
    for (const [s, lane, kind] of src.obstacles || []) addObstacle(rd, s, lane, kind);
  }
  // police roadblocks: two cruisers across the closed lanes + a striped barrier, flashing bars
  const flashers = [];
  for (const [s, open] of def.roadblocks || []) {
    const bk = B(roads[0], s);
    for (let lane = 0; lane < 3; lane++) {
      if (lane === open) continue;
      const d = LANES_D[lane], mtx = L(main, s, d, 0, 0, Math.PI / 2 + (lane - 1) * 0.15);
      for (const ch of police.children) if (ch.isMesh) bk.add(ch.material, ch.geometry, mtx);
      obstacles.push({ rd: 0, s, d, hs: 1.2, hd: 1.55, kind: 'police' });
      for (const [x, c] of [[-0.35, 0xff2030], [0.35, 0x2060ff]]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lightSprite(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(1.6, 1.6, 1); main.world(s + x, d, 1.6, sp.position); root.add(sp); flashers.push({ sp, ph: x > 0 ? Math.PI : 0 }); }
    }
    bk.add(MAT.chevRed, G.box, L(main, s - 4, LANES_D[open === 0 ? 1 : open === 2 ? 1 : 0], 0.6, 0, 0, 2.6, 0.9, 0.25));
    lightAt(roads[0], s, 0, 2, '#ff2040', 30);
  }
  // ---- finish gantry ----
  {
    const s = def.finish, bk = B(roads[0], s);
    for (const sd of [-1, 1]) bk.add(MAT.pole, G.box, L(main, s, sd * (ROAD_HW + 0.5), 3.5, 0, 0, 0.4, 7, 0.4));
    bk.add(MAT.board, G.box, L(main, s, 0, 7.1, 0, 0, 2 * ROAD_HW + 1.4, 1.5, 0.4));
    sign(roads[0], s, 'finish', 5.4, 0, 7.1, 0.22);
    bk.add(MAT.checker, new THREE.PlaneGeometry(2 * ROAD_HW + 1.4, 0.32), L(main, s, 0, 6.2, 0.21), null, true);
    lightAt(roads[0], s, 0, 6, '#ffffff', 30);
  }
  // ---- landmarks ----
  const lm = def.landmark;
  if (lm === 'raincity' && roads[1]) {   // holo tower inside the block between boulevard and alley
    const alt = roads[1].P, s = alt.L * 0.22, w = alt.world(s, 26, 0, new THREE.Vector3()), o = alt.at(s, {});
    const g = new THREE.Group(); g.position.copy(w); g.rotation.y = -o.th; root.add(g);
    const t = new THREE.Mesh(new THREE.BoxGeometry(16, 90, 16), MAT.tower[0]); t.position.y = 45; g.add(t);
    for (const [x, z, ry] of [[-8.1, 0, -Math.PI / 2], [0, 8.1, 0], [8.1, 0, Math.PI / 2]]) { const r = ATLAS.raincity, p = new THREE.Mesh(atlasPlane(r, 15, 15 / r.aspect), MAT.sign); p.position.set(x, 62, z); p.rotation.y = ry; g.add(p); }
    for (let y = 8; y < 90; y += 9) { const r = new THREE.Mesh(G.box, y % 18 ? MAT.neonPink : MAT.neonCyan); r.scale.set(16.4, 0.3, 16.4); r.position.y = y; g.add(r); }
    const sp = new THREE.Mesh(G.cyl, MAT.neonPurple); sp.scale.set(0.4, 30, 0.4); sp.position.y = 105; g.add(sp); noFog(g);
  }
  if (lm === 'spire') {   // Neon Spire dead ahead of the approach straight; the first bend sweeps past it
    let s = 0; for (; s < total; s++) if (main.k(s) > 0) break;
    const o = main.at(s, {}), cx = o.x + o.dx * 190 - o.rx * 20, cz = o.z + o.dz * 190 - o.rz * 20, gy = def.ground;
    const g = new THREE.Group(); g.position.set(cx, gy, cz); root.add(g);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 9, 150, 16), NOFOG(MAT.tower[1])); sh.position.y = 75; g.add(sh);
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(10 - i * 1.0, 0.35, 8, 48), i % 2 ? MAT.neonCyan : MAT.neonPurple); r.rotation.x = Math.PI / 2; r.position.y = 60 + i * 14; g.add(r); }
    const pod = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 12), MAT.tower[0]); pod.scale.y = 0.45; pod.position.y = 118; g.add(pod);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 1.2, 32, 1, true), MAT.neonPink); band.position.y = 118; g.add(band);
    const nd = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.8, 50, 8), MAT.neonPurple); nd.position.y = 165; g.add(nd);
    const r = ATLAS.spire; for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const p = new THREE.Mesh(atlasPlane(r, 14, 14 / r.aspect), MAT.sign); p.position.set(Math.sin(ry) * 9.4, 104, Math.cos(ry) * 9.4); p.rotation.y = ry; g.add(p); }
    noFog(g);
  }
  if (lm === 'split' && roads[1]) {   // tunnel split: a lit wedge wall between the two tubes, A/B signs
    const alt = roads[1].P; let s2 = 5; for (; s2 < alt.L; s2++) { const p = alt.world(s2, 0, 0, new THREE.Vector3()); const q = main.world(roads[1].fork.a + s2, 0, 0, new THREE.Vector3()); if (p.distanceTo(q) > ROAD_HW + 3.4 + 2.5) break; }
    const pa = alt.world(s2, 3.4 + 1.2, 0, new THREE.Vector3()), pm = main.world(roads[1].fork.a + s2, -ROAD_HW - 1.2, 0, new THREE.Vector3()), c = pa.clone().add(pm).multiplyScalar(0.5), o = alt.at(s2, {});
    const g = new THREE.Group(); g.position.copy(c); g.rotation.y = -o.th; root.add(g);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, pa.distanceTo(pm)), 9, 2), MAT.tile); wall.position.set(0, 4.5, 0); g.add(wall);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, pa.distanceTo(pm)), 1.2, 0.05), MAT.chev); ch.position.set(0, 1.2, 1.03); g.add(ch);
    for (const [x, key] of [[-1.6, 'service'], [1.6, 'police']]) { const r = ATLAS[key]; const p = new THREE.Mesh(atlasPlane(r, 3, 3 / r.aspect), MAT.sign); p.position.set(x, 4.2, 1.05); g.add(p); }
    lights.push({ rd: 1, s: s2, d: 4, y: 4, col: NEON.red, k: 30, p: roads[1].prog(s2) });
  }
  // ---- far skyline (sky / bridge / roof / garage) ----
  for (let s = 0; s < total; s += 24) {
    const e = main.env(s); if (!['sky', 'bridge', 'roof', 'garage'].includes(e)) continue;
    const gy = e === 'bridge' ? def.water : def.ground;
    for (const sd of [-1, 1]) for (let j = 0; j < 2; j++) {
      const d = sd * (e === 'bridge' ? 160 + rnd() * 260 : 45 + rnd() * 150), h = 30 + rnd() * 90, w = 10 + rnd() * 18;
      const wp = main.world(s, d, 0, new THREE.Vector3()); if (onOther(wp.x, wp.z, wp.y, w, -1)) continue;
      const g = new THREE.BoxGeometry(w, h, w), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 10, uv.getY(i) * h / 20);
      const bk = B(roads[0], s); bk.add(MAT.tower[j], g, L(main, s, d, gy - main.y(s) + h / 2, (rnd() - 0.5) * 30), null, true);
      if (rnd() < 0.5) bk.add(rnd() < 0.5 ? MAT.neonPink : MAT.neonCyan, G.box, L(main, s, d, gy - main.y(s) + h + 0.2, 0, 0, w * 1.02, 0.4, w * 1.02));
    }
    if (e === 'bridge' && s % 96 === 0) for (const sd of [-1, 1]) {   // harbor cranes
      const d = sd * (90 + rnd() * 60), bk = B(roads[0], s), yb = def.water - main.y(s);
      bk.add(MAT.crane, G.box, L(main, s, d, yb + 18, 0, 0, 1.4, 36, 1.4)); bk.add(MAT.crane, G.box, L(main, s, d - sd * 10, yb + 35, 0, 0, 30, 1.2, 1.2));
      bk.add(MAT.neonRed, G.box, L(main, s, d, yb + 36.6, 0, 0, 0.6, 0.6, 0.6));
      for (let i = 0; i < 3; i++) bk.add(MAT.cont[Math.floor(rnd() * 4)], G.box, L(main, s, d + sd * 8, yb + 1.3 + i * 2.6, 0, 0, 2.4, 2.6, 12));
    }
  }
  // build chunks
  const chunks = buckets.map((bk, i) => { const g = new THREE.Group(); bk.build(g); g.userData.s0 = i * CHUNK; root.add(g); return g; });
  // ground / water
  if (def.water !== undefined) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), MAT.water); w.rotation.x = -Math.PI / 2; w.position.y = def.water; root.add(w);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let s = 0; s < total; s += 5) if (['city', 'lantern', 'market', 'alley'].includes(main.env(s)) || s < 980) { x0 = Math.min(x0, main.X[s]); x1 = Math.max(x1, main.X[s]); z0 = Math.min(z0, main.Z[s]); z1 = Math.max(z1, main.Z[s]); }
    const land = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 300, z1 - z0 + 160), MAT.groundDark); land.rotation.x = -Math.PI / 2; land.position.set((x0 + x1) / 2, -0.06, (z0 + z1) / 2 + 40); root.add(land);
  } else if ((def.ground || 0) < -5) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), MAT.ground); ground.rotation.x = -Math.PI / 2; ground.position.y = def.ground; root.add(ground);
    const g2 = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), MAT.groundDark); g2.rotation.x = -Math.PI / 2; g2.position.set(0, -0.06, -60); root.add(g2);
  } else { const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), MAT.groundDark); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; root.add(ground); }
  // intersections: cross road, crosswalks, signal heads
  const signals = [];
  for (const sI of inter) {
    const g = new THREE.Group(); g.applyMatrix4(main.frame(sI)); root.add(g);
    const cr = new THREE.Mesh(new THREE.PlaneGeometry(90, 2 * ROAD_HW), MAT.road); cr.rotation.x = -Math.PI / 2; cr.position.y = 0.004; flat(cr); cr.receiveShadow = true; g.add(cr);
    for (const zz of [-13, 13]) for (let i = -6; i <= 6; i++) { const c = new THREE.Mesh(G.box, MAT.paint); c.scale.set(0.5, 0.01, 3); c.position.set(i * 0.85, 0.014, zz); flat(c); g.add(c); }
    const red = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff1a1a, emissiveIntensity: 0.2 });
    const grn = new THREE.MeshStandardMaterial({ color: 0x003010, emissive: 0x20ff70, emissiveIntensity: 4 });
    const amb = new THREE.MeshStandardMaterial({ color: 0x302000, emissive: 0xffa020, emissiveIntensity: 0.2 });
    for (const sd of [-1, 1]) {
      const px = sd * (ROAD_HW + 0.6), pz = 15;
      const pole = new THREE.Mesh(G.box, MAT.pole); pole.scale.set(0.18, 6.4, 0.18); pole.position.set(px, 3.2, pz); pole.castShadow = true; g.add(pole);
      const arm = new THREE.Mesh(G.box, MAT.pole); arm.scale.set(3.2, 0.14, 0.14); arm.position.set(px - sd * 1.6, 6.2, pz); g.add(arm);
      const hous = new THREE.Mesh(new RoundedBoxGeometry(0.42, 1.25, 0.32, 2, 0.06), MAT.board); hous.position.set(px - sd * 2.8, 5.6, pz); g.add(hous);
      [[red, 6.0], [amb, 5.6], [grn, 5.2]].forEach(([mm, y]) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), mm); l.position.set(px - sd * 2.8, y, pz + 0.17); g.add(l); });
    }
    signals.push({ s: sI, red, grn, amb, state: 'green' });
    lights.push({ rd: 0, s: sI + 15, d: 0, y: 5.5, col: '#ff3030', k: 0, signal: signals.length - 1, p: sI + 15 });
  }
  lights.sort((a, b) => a.p - b.p);
  return {
    P: main, roads, root, chunks, lights, signals, total, finish: def.finish, obstacles, splash, vents,
    setSignal(i, st) {
      const g = signals[i]; if (!g || g.state === st) return; g.state = st;
      g.red.emissiveIntensity = st === 'red' ? 5 : 0.2; g.grn.emissiveIntensity = st === 'green' ? 4 : 0.2; g.amb.emissiveIntensity = st === 'amber' ? 5 : 0.2;
    },
    update(p, t) {
      for (const c of chunks) { const a = c.userData.s0; c.visible = a + CHUNK > p - 50 && a < p + 320; }
      for (const f of flashers) f.sp.material.opacity = Math.sin(t * 12 + f.ph) > 0 ? 1 : 0.15;
    },
    dispose() {
      scene.remove(root);
      root.traverse(o => { if ((o.isMesh) && o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); if (o.isSprite) o.material.dispose(); });
      for (const sg of signals) { sg.red.dispose(); sg.grn.dispose(); sg.amb.dispose(); }
    }
  };
}
let _ls = null;
function lightSprite() { if (!_ls) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _ls = new THREE.CanvasTexture(c); } return _ls; }
export { lightSprite };

// ---------------- env map + rain ----------------
export function neonEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x0c0718, side: THREE.BackSide })));
  const add = (col, k, w, h, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; s.add(m);
  };
  for (let i = 0; i < 9; i++) {
    const z = -26 + i * 6.5, cols = [NEON.pink, NEON.purple, NEON.blue, NEON.cyan];
    add(cols[i % 4], 3.2, 3.5, 1.2, -14, 3 + (i % 3) * 3, z, Math.PI / 2);
    add(cols[(i + 2) % 4], 3.2, 3.5, 1.2, 14, 3 + ((i + 1) % 3) * 3, z, -Math.PI / 2);
    add('#ffb070', 0.9, 4, 0.6, -14, 1.2, z, Math.PI / 2); add('#9fc8ff', 0.8, 4, 0.6, 14, 1.2, z, -Math.PI / 2);
  }
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b8').multiplyScalar(6) })); m.position.set(i % 2 ? 6 : -6, 9, -25 + i * 10); s.add(m); }
  add('#3a1a5a', 0.6, 40, 5, 0, 2, -29); add('#1a2450', 0.5, 40, 5, 0, 2, 29);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.02).texture; pm.dispose();
  return t;
}
// rain streaks in a box travelling with the camera; at speed the streaks lengthen and bend outward from the
// vanishing point (radial motion blur)
export function makeRain(scene, n = 2400) {
  const base = new THREE.PlaneGeometry(0.018, 0.75);
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
  const off = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { off[i * 4] = (rnd() - 0.5) * 26; off[i * 4 + 1] = rnd() * 16; off[i * 4 + 2] = rnd() * 50; off[i * 4 + 3] = 0.6 + rnd() * 0.8; }
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = n;
  const U = { uT: { value: 0 }, uDist: { value: 0 }, uCam: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3(1, 0, 0) }, uF: { value: new THREE.Vector3(0, 0, -1) }, uA: { value: 1 }, uStretch: { value: 1 }, uSpd: { value: 0 }, uCol: { value: new THREE.Color('#b9c8ff') } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `attribute vec4 off; uniform float uT, uDist, uStretch, uSpd; uniform vec3 uCam, uR, uF; varying float vA; varying vec2 vUv;
      void main(){ vUv=uv; float y=mod(off.y - uT*14.0*off.w, 16.0);
        float f=mod(off.z - uDist, 50.0) - 4.0;
        vec3 c=uCam + uR*off.x + uF*f; c.y=uCam.y - 6.0 + y;
        vec4 mv=viewMatrix*vec4(c,1.0);
        vec2 rad = mv.xy / max(0.3, length(mv.xy));
        vec2 dir = normalize(vec2(0.10, 1.0) + rad * uSpd * 2.2);
        vec2 perp = vec2(-dir.y, dir.x);
        mv.xy += perp * position.x + dir * position.y * off.w * uStretch;
        float d=-mv.z; vA=smoothstep(0.8,3.0,d)*(1.0-smoothstep(18.0,46.0,d));
        gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; varying float vA; varying vec2 vUv;
      void main(){ float a=uA*vA*(1.0-abs(vUv.x*2.0-1.0))*smoothstep(0.0,0.5,vUv.y)*0.55; gl_FragColor=vec4(uCol*a,a); }`
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(flat(m));
  return {
    mesh: m, U,
    update(t, cam, dist, alpha, stretch, spd) {
      U.uT.value = t; U.uDist.value = dist; U.uA.value = alpha; U.uStretch.value = stretch; U.uSpd.value = spd; U.uCam.value.copy(cam.position);
      cam.getWorldDirection(U.uF.value); U.uF.value.y = 0; U.uF.value.normalize(); U.uR.value.set(-U.uF.value.z, 0, U.uF.value.x);
    }
  };
}
