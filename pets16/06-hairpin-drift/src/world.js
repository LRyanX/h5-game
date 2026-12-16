// Stage world: roads (main + fork branches), terrain shaped by each stage's landform, walls /
// rails, trees, fallen leaves, items, far ridges. Stage landmarks come from landmarks.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { asphaltTextures, groundTextures, gravelTexture, barkTexture, stoneTexture, rockTexture, roofTexture, plankTexture, waterTexture, rnd } from './tex.js';
import { ROAD_W, W2, START_S } from './track.js';
import { buildLandmarks } from './landmarks.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inR = (r, s) => r && s > r[0] && s < r[1];
let TX = null;
export const texCache = () => TX || (TX = { A: asphaltTextures(), G: groundTextures(), gravel: gravelTexture(), bark: barkTexture(), leaf: leafClusterTexture(), forest: forestTexture(), needle: needleTexture(), stone: stoneTexture(), rock: rockTexture(), roof: roofTexture(), plank: plankTexture(), water: waterTexture() });

// strip along a path between two lateral offsets (u across, v along)
export function ribbon(P, o0, o1, y0, y1, vScale, cols = 4, i0 = 0, i1 = P.N) {
  const pos = [], uv = [], idx = [];
  for (let i = i0; i <= i1; i++) {
    const p = P.P[i], l = P.L[i];
    for (let c = 0; c <= cols; c++) { const f = c / cols, o = o0 + (o1 - o0) * f, y = y0 + (y1 - y0) * f; pos.push(p.x + l.x * o, p.y + y, p.z + l.z * o); uv.push(f, P.s[i] / vScale); }
  }
  const W = cols + 1;
  for (let i = 0; i < i1 - i0; i++) for (let c = 0; c < cols; c++) { const a = i * W + c, b = a + 1, d = a + W, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// solid wall / parapet along a path (inner face, top, outer face) over index ranges
export function wallStrip(P, off, thick, h, ranges, vScale = 2, hFn = null) {
  const pos = [], uv = [], idx = [];
  for (const [i0, i1] of ranges) {
    if (i1 - i0 < 2) continue;
    const base = pos.length / 3;
    for (let i = i0; i <= i1; i++) {
      const p = P.P[i], l = P.L[i], hh = hFn ? hFn(i) : h, s = P.s[i] / vScale;
      const o1 = off, o2 = off + Math.sign(off || 1) * thick;
      const pts = [[o1, -0.3], [o1, hh], [o2, hh], [o2, -0.3]];
      pts.forEach(([o, y], k) => { pos.push(p.x + l.x * o, p.y + y, p.z + l.z * o); uv.push([0, hh / vScale, hh / vScale + thick / vScale, (2 * hh + thick) / vScale][k], s); });
    }
    const n = i1 - i0;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const a = base + i * 4 + k, b = a + 1, c = a + 4, d = c + 1;
      if (off > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// index ranges of a path, excluding some s ranges
export function rangesExcept(P, cuts) {
  const out = []; let start = -1;
  for (let i = 0; i <= P.N; i++) {
    const s = P.s[i], cut = cuts.some(([a, b]) => s > a && s < b);
    if (!cut && start < 0) start = i;
    if ((cut || i === P.N) && start >= 0) { out.push([start, cut ? i - 1 : i]); start = -1; }
  }
  return out;
}

const nz = (x, z) => Math.sin(x * 0.11 + Math.sin(z * 0.07) * 1.7) * Math.cos(z * 0.09 - x * 0.03) + 0.5 * Math.sin(x * 0.31 + z * 0.23) * Math.sin(z * 0.27 - x * 0.12) + 0.25 * Math.sin(x * 0.83 - z * 0.61);

const STYLE = {
  village: { rail: 'stone', trees: 0.35, conifer: 0.2, leaves: 6, cut: 'stone', pal: 0 },
  cliff: { rail: 'stone', trees: 0.6, conifer: 0.45, leaves: 5, cut: 'rock', pal: 0, hillOnly: true },
  falls: { rail: 'wbeam', trees: 0.9, conifer: 0.35, leaves: 5, cut: 'rock', pal: 0 },
  forest: { rail: 'wbeam', trees: 2.3, conifer: 0.42, leaves: 10, cut: null, pal: 0, close: true },
  summit: { rail: 'wood', trees: 1.3, conifer: 0.08, leaves: 10, cut: 'stone', pal: 1 }
};

export function buildWorld(scene, S) {
  const def = S.def, ST = STYLE[def.key];
  const out = { S, items: [], updaters: [] };
  const X = texCache();

  // ---- landform ----
  let baseAt;
  if (def.key === 'falls') {
    const M = S.at((def.tunnel[0] + def.tunnel[1]) / 2).p.clone(), b = S.at((def.bridge[0] + def.bridge[1]) / 2), Bm = b.p.clone(), Tb = b.t.clone().setY(0).normalize(), Lb = b.l.clone();
    out.gorge = { Bm, Tb, Lb };
    baseAt = (x, z) => {
      const dx = x - M.x, dz = z - M.z, ridge = 30 * Math.exp(-(dx * dx + dz * dz) / (70 * 70));
      const al = (x - Bm.x) * Tb.x + (z - Bm.z) * Tb.z, up = (x - Bm.x) * Lb.x + (z - Bm.z) * Lb.z;
      const gorge = -46 * Math.exp(-(al * al) / (30 * 30)) * (1 - 0.68 * sstep(34, 40, up));
      return Bm.y + nz(x * 0.4, z * 0.4) * 2.5 + ridge + gorge;
    };
  } else if (def.fieldY) baseAt = (x, z) => def.fieldY(x, z) + nz(x, z) * 0.6;
  const H = (x, z) => {
    const n = S.nearest(x, z), edge = n.w2 + 1.6, e = n.d - edge, ry = n.py - 0.07;
    const tun = n.path === 0 && inR(def.tunnel, n.s), bri = n.path === 0 && inR(def.bridge, n.s);
    let base;
    if (baseAt) base = baseAt(x, z);
    else { // side landform: hill on the left, sheer drop on the right
      const noise = nz(x, z);
      base = n.sd > 0 ? ry + Math.min(34, e * 1.3) * (0.8 + 0.2 * noise) + sstep(0, 6, e) * noise * 1.2
        : ry - (def.side ? def.side.drop : 60) * sstep(0.5, 3.5, e) + sstep(20, 70, e) * noise * 3;
      if (n.path > 0 && n.sd > 0 && e < 6) base = ry - 3; // ledge: hangs off the cliff
    }
    if (tun) return Math.max(base, ry + 9.5 - Math.max(0, e) * 0.1);
    if (bri && base < ry - 1) return base;
    if (e <= 0) return ry - Math.max(0, n.d - n.w2) * 0.03;
    const w = base > ry ? sstep(0, 6.5, e) : sstep(0, 12, e);
    return ry + (base - ry) * w;
  };
  out.terrainH = H;

  // ---- roads ----
  const A = X.A;
  const roadMat = new THREE.MeshStandardMaterial({ map: A.map, roughnessMap: A.rough, bumpMap: A.bump, bumpScale: 1.6, roughness: 1, metalness: 0, envMapIntensity: 0.9 });
  const road = new THREE.Mesh(ribbon(S, W2, -W2, 0, 0, 9, 6), roadMat); road.receiveShadow = true; scene.add(road);
  const gravMat = new THREE.MeshStandardMaterial({ map: X.gravel, roughness: 0.95, color: '#c9b8a2' });
  const shoulderCuts = def.bridge ? [def.bridge] : [];
  for (const sd of [1, -1]) for (const [i0, i1] of rangesExcept(S, shoulderCuts)) { const m = new THREE.Mesh(ribbon(S, sd * W2, sd * (W2 + 1.7), -0.005, -0.06, 2.5, 2, i0, i1), gravMat); m.receiveShadow = true; scene.add(m); }
  for (const f of S.forks) {
    const B = f.branch, w = B.w2;
    let mat;
    if (f.kind === 'gravel') { const t = X.gravel.clone(); t.repeat.set(2, 1); t.needsUpdate = true; mat = new THREE.MeshStandardMaterial({ map: t, color: '#b49a78', roughness: 1 }); }
    else { const t = X.plank.clone(); t.repeat.set(1, 1); t.needsUpdate = true; mat = new THREE.MeshStandardMaterial({ map: t, color: '#c8a27a', roughness: 0.8 }); }
    const m = new THREE.Mesh(ribbon(B, w, -w, 0.02, 0.02, f.kind === 'gravel' ? 5 : 1.6, 4), mat); m.receiveShadow = true; scene.add(m);
    out.branchMesh = m;
  }

  // ---- terrain ----
  const G = X.G, Bd = S.bounds, cx = Bd.cx, cz = Bd.cz, SW = Bd.x1 - Bd.x0 + 320, SH = Bd.z1 - Bd.z0 + 320;
  const tg = new THREE.PlaneGeometry(SW, SH, Math.min(240, Math.ceil(SW / 2.4)), Math.min(240, Math.ceil(SH / 2.4))); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position, tuv = tg.attributes.uv;
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i) + cx, z = tp.getZ(i) + cz; tp.setXYZ(i, x, H(x, z), z); tuv.setXY(i, x / 7, z / 7); }
  tg.computeVertexNormals();
  const col = new Float32Array(tp.count * 3), tn = tg.attributes.normal;
  const rock = new THREE.Color('#8a7c6e'), grass = new THREE.Color('#ffffff'), tmpC = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const steep = sstep(0.8, 0.5, tn.getY(i)); tmpC.copy(grass).lerp(rock, steep);
    const lum = 0.92 + 0.12 * nz(tp.getX(i) * 2.1, tp.getZ(i) * 2.1); col[i * 3] = tmpC.r * lum; col[i * 3 + 1] = tmpC.g * lum; col[i * 3 + 2] = tmpC.b * lum;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const tMat = new THREE.MeshStandardMaterial({ map: G.map, vertexColors: true, roughness: 0.96 });
  tMat.userData.rock = X.rock;
  tMat.onBeforeCompile = sh => {
    sh.uniforms.rockMap = { value: X.rock };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D rockMap;')
      .replace('#include <map_fragment>', `
        vec3 nn = normalize(vWN); vec3 bw = pow(abs(nn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec4 ty = texture2D(map, vWP.xz / 7.0);
        vec4 rx = texture2D(rockMap, vWP.zy / 9.0), rz = texture2D(rockMap, vWP.xy / 9.0), ry = texture2D(rockMap, vWP.xz / 9.0);
        vec4 rk = rx * bw.x + rz * bw.z + ry * bw.y;
        float steep = smoothstep(0.82, 0.55, nn.y);
        diffuseColor *= mix(ty, rk * 1.15, steep);`);
  };
  const terrain = new THREE.Mesh(tg, tMat); terrain.receiveShadow = true; scene.add(terrain);

  // ---- retaining / rock cut walls on the high side ----
  if (ST.cut) {
    const mat = new THREE.MeshStandardMaterial({ map: ST.cut === 'stone' ? X.stone : X.rock, roughness: 0.92, color: ST.cut === 'stone' ? '#d8cbb8' : '#b8a898' });
    for (const sd of [1, -1]) {
      const hs = new Float32Array(S.N + 1);
      for (let i = 0; i <= S.N; i++) { const p = S.P[i], l = S.L[i], o = sd * (W2 + 3.2); hs[i] = Math.min(ST.cut === 'stone' ? 4.5 : 9, H(p.x + l.x * o, p.z + l.z * o) - p.y); }
      const cuts = []; if (def.tunnel) cuts.push([def.tunnel[0] - 2, def.tunnel[1] + 2]); if (def.bridge) cuts.push(def.bridge);
      for (const f of S.forks) if (f.side === sd) cuts.push([f.s0 - 2, f.s1 + 2]);
      const rs = rangesExcept(S, cuts).flatMap(([a, b]) => { const r = []; let st = -1; for (let i = a; i <= b; i++) { const on = hs[i] > 1.1; if (on && st < 0) st = i; if ((!on || i === b) && st >= 0) { if (i - st > 8) r.push([st, i]); st = -1; } } return r; });
      if (!rs.length) continue;
      const m = new THREE.Mesh(wallStrip(S, sd * (W2 + 1.75), 0.6, 0, rs, 2.2, i => Math.max(0.4, hs[i] + 0.2)), mat);
      m.castShadow = true; m.receiveShadow = true; scene.add(m);
    }
  }

  // ---- rails on the valley side (style per stage), gaps for forks / tunnel / bridge ----
  {
    const cuts = []; if (def.tunnel) cuts.push([def.tunnel[0] - 1, def.tunnel[1] + 1]); if (def.bridge) cuts.push([def.bridge[0] - 1, def.bridge[1] + 1]);
    for (const f of S.forks) if (f.side < 0) cuts.push([f.s0 - 1, f.s0 + 16], [f.s1 - 16, f.s1 + 1]);
    const rs = rangesExcept(S, cuts);
    const off = -(W2 + 1.0);
    if (ST.rail === 'wbeam') wbeam(scene, S, rs, off);
    else if (ST.rail === 'stone') { const m = new THREE.Mesh(wallStrip(S, off, 0.5, 0.75, rs, 2), new THREE.MeshStandardMaterial({ map: X.stone, color: '#e0d4c0', roughness: 0.9 })); m.castShadow = true; m.receiveShadow = true; scene.add(m); }
    else { // red lacquered wooden fence
      const red = new THREE.MeshPhysicalMaterial({ color: '#b3261e', roughness: 0.45, clearcoat: 0.6 });
      const m = new THREE.Mesh(wallStrip(S, off, 0.12, 0.9, rs, 2, null), red); m.position.y = 0; scene.add(m);
      m.geometry.dispose(); m.geometry = wallStrip(S, off, 0.1, 0.95, rs, 2, null);
      // posts
      const step = 6, list = []; for (const [a, b] of rs) for (let i = a; i <= b; i += step * 2) list.push(i);
      const post = new THREE.InstancedMesh(new RoundedBoxGeometry(0.2, 1.25, 0.2, 2, 0.03), red, list.length);
      const m4 = new THREE.Matrix4(); list.forEach((i, k) => { const p = S.P[i], l = S.L[i]; m4.makeTranslation(p.x + l.x * (off - 0.05), p.y + 0.55, p.z + l.z * (off - 0.05)); post.setMatrixAt(k, m4); });
      post.castShadow = true; scene.add(post);
    }
    // branch edges: log curbs (gravel) / low stone kerb on the ledge's outer edge
    for (const f of S.forks) {
      const B = f.branch, w = B.w2;
      const mat = f.kind === 'gravel' ? new THREE.MeshStandardMaterial({ map: X.bark, color: '#8a6a4a', roughness: 0.95 }) : new THREE.MeshStandardMaterial({ map: X.stone, color: '#d8ccb8', roughness: 0.9 });
      for (const sd of [1, -1]) { const m = new THREE.Mesh(wallStrip(B, sd * (w + 0.35), 0.35, 0.35, [[8, B.N - 8]], 2), mat); m.castShadow = true; scene.add(m); }
    }
  }

  // ---- chevron boards on the outside of real bends ----
  {
    const mk = flip => { const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d');
      g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#fcbf49'; g.fillRect(6, 6, 116, 148);
      if (flip) { g.translate(128, 0); g.scale(-1, 1); }
      g.fillStyle = '#141414'; g.beginPath(); g.moveTo(86, 22); g.lineTo(40, 80); g.lineTo(86, 138); g.lineTo(106, 138); g.lineTo(60, 80); g.lineTo(106, 22); g.closePath(); g.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const side = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.6 }), back = new THREE.MeshStandardMaterial({ color: '#8a8d90', metalness: 0.6, roughness: 0.5 });
    const faces = [mk(false), mk(true)].map(t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, emissive: '#fcbf49', emissiveMap: t, emissiveIntensity: 0.15 }));
    const boardGeo = new RoundedBoxGeometry(0.8, 1.0, 0.04, 2, 0.015), poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.7, roughness: 0.4 });
    for (const b of S.bends) {
      if (b.ang < 50 || inR(def.tunnel, (b.s0 + b.s1) / 2)) continue;
      const n = Math.min(7, Math.max(3, Math.round((b.s1 - b.s0) / 8)));
      for (let k = 0; k < n; k++) {
        const ss = b.s0 - 4 + (b.s1 - b.s0) * 0.85 * k / (n - 1), i = S.idx(ss), p = S.P[i], l = S.L[i], t2 = S.T[i];
        if (S.forks.some(f => -b.dir === f.side && ss > f.s0 - 2 && ss < f.s1 + 2)) continue;
        const o = b.dir > 0 ? -(W2 + 1.55) : (W2 + 1.25);
        const sign = new THREE.Group();
        const bm = new THREE.Mesh(boardGeo, [side, side, side, side, faces[b.dir > 0 ? 0 : 1], back]); bm.position.y = 1.55; sign.add(bm);
        const pm = new THREE.Mesh(poleGeo, poleMat); pm.position.y = 0.75; sign.add(pm);
        sign.position.set(p.x + l.x * o, p.y, p.z + l.z * o);
        sign.rotation.y = Math.atan2(l.x * 0.55 * b.dir - t2.x * 0.83, l.z * 0.55 * b.dir - t2.z * 0.83);
        bm.castShadow = true; scene.add(sign);
      }
    }
  }

  // ---- start line + finish arch ----
  {
    const ck = (w, h, text) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      const n = 16, sq = w / n; for (let y = 0; y < Math.ceil(h / sq); y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f1ea'; g.fillRect(x * sq, y * sq, sq, sq); }
      if (text) { g.fillStyle = '#e2470c'; g.fillRect(w * 0.28, 0, w * 0.44, h); g.fillStyle = '#fff'; g.font = `900 ${h * 0.62}px Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const lineTex = ck(256, 32);
    for (const ss of [START_S, S.finish]) {
      const i = S.idx(ss), p = S.P[i], t2 = S.T[i];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 1.0), new THREE.MeshStandardMaterial({ map: lineTex, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(t2.x, t2.z); m.rotation.x = -Math.PI / 2 + Math.atan(t2.y); m.position.set(p.x, p.y + 0.015, p.z); m.receiveShadow = true; scene.add(m);
    }
    const i = S.idx(S.finish), p = S.P[i], t2 = S.T[i];
    const arch = new THREE.Group(); arch.position.copy(p); arch.rotation.y = Math.atan2(t2.x, t2.z);
    const postM = new THREE.MeshPhysicalMaterial({ color: '#1d1f22', metalness: 0.6, roughness: 0.35, clearcoat: 0.6 });
    for (const sd of [1, -1]) { const post = new THREE.Mesh(new RoundedBoxGeometry(0.35, 5.4, 0.35, 2, 0.05), postM); post.position.set(sd * (W2 + 0.55), 2.7, 0); post.castShadow = true; arch.add(post); }
    const ban = ck(1024, 96, 'FINISH'), bm = new THREE.MeshStandardMaterial({ map: ban, roughness: 0.5 });
    const banner = new THREE.Mesh(new RoundedBoxGeometry(ROAD_W + 1.6, 0.9, 0.18, 2, 0.04), [postM, postM, postM, postM, bm, bm]);
    banner.position.y = 5.0; banner.castShadow = true; arch.add(banner);
    scene.add(arch);
  }

  // ---- stage landmarks (village / cliff / tunnel + bridge + falls / forest / summit) ----
  const LM = buildLandmarks(scene, S, H, X, out);
  out.hazards = LM.hazards || [];
  if (LM.update) out.updaters.push(LM.update);

  // ---- trees ----
  {
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.22, 3.2, 7); trunkGeo.translate(0, 1.6, 0);
    const coniferGeo = tieredConifer(), decidGeo = canopyGeo();
    const spots = [];
    let guard = 0;
    const nTrees = Math.min(900, Math.round((SW * SH) / 260 * ST.trees));
    const keep = LM.keepOut || (() => false);
    while (spots.length < nTrees && guard++ < 40000) {
      const x = cx + (rnd() - 0.5) * (SW - 40), z = cz + (rnd() - 0.5) * (SH - 40);
      const n = S.nearest(x, z);
      if (n.d < n.w2 + (ST.close ? 2.4 : 2.8) + rnd() * 2.5) continue;
      if (n.path === 0 && n.sd < 0 && n.d < W2 + 4.5) continue;
      if (ST.hillOnly && n.sd < 0 && n.path === 0) continue;
      if (n.d > 70 && rnd() < 0.55) continue;
      if (keep(x, z, n)) continue;
      const y = H(x, z); if (n.path === 0 && inR(def.tunnel, n.s) && n.d < 14) continue;
      spots.push([x, y - 0.2, z, 1]);
    }
    // roadside avenue (summit maples / forest) and bushes
    for (let i = 0; i < S.N; i += ST.pal ? 14 : 8) {
      const p = S.P[i], l = S.L[i];
      if (inR(def.tunnel, S.s[i]) || inR(def.bridge, S.s[i])) continue;
      for (const sd of [-1, 1]) {
        if (rnd() < 0.35) continue;
        const o = sd * (W2 + (sd < 0 ? 2.5 : 2.1) + rnd() * 1.6), x = p.x + l.x * o, z = p.z + l.z * o;
        const n = S.nearest(x, z); if (n.d < n.w2 + 1.8) continue;
        if (keep(x, z, n)) continue;
        if (ST.hillOnly && sd < 0) continue;
        spots.push([x, H(x, z) - (ST.pal ? 0.2 : 0.6), z, ST.pal ? 1 : 0]);
      }
    }
    const NC = spots.length;
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ map: X.bark, roughness: 0.95 }), NC);
    const conif = new THREE.InstancedMesh(coniferGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', map: X.needle, roughness: 0.9, vertexColors: true }), NC);
    const decid = new THREE.InstancedMesh(decidGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', map: X.leaf, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, vertexColors: true }), NC);
    const pal = (ST.pal ? ['#c81e12', '#e0301a', '#a8140e', '#f04a1c', '#d42a10', '#e8641c'] : ['#e0601a', '#f09a28', '#c23a1a', '#f2bd3e', '#d6751e', '#9c2c16', '#e8a62c', '#b84e1a']).map(c => new THREE.Color(c));
    const green = ['#24452f', '#1b3a28', '#2f5236', '#3a5a2c'].map(c => new THREE.Color(c));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let ic = 0, id = 0;
    spots.forEach(([x, y, z, tree], k) => {
      const s = tree ? 0.75 + rnd() * 0.65 : 0.32 + rnd() * 0.22; e.set((rnd() - 0.5) * 0.08, rnd() * 6.28, (rnd() - 0.5) * 0.08); q.setFromEuler(e);
      const conifer = tree && rnd() < ST.conifer;
      m4.compose(new THREE.Vector3(x, y, z), q, tree ? new THREE.Vector3(s, s * (conifer ? 1.3 : 1), s) : new THREE.Vector3(0, 0, 0)); trunks.setMatrixAt(k, m4);
      const c = (conifer ? green[k % green.length] : pal[Math.floor(rnd() * pal.length)]).clone().multiplyScalar(0.85 + rnd() * 0.3);
      if (conifer) { m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * 1.25, s)); conif.setMatrixAt(ic, m4); conif.setColorAt(ic++, c); }
      else { m4.compose(new THREE.Vector3(x, y + (tree ? 0 : -0.8), z), q, new THREE.Vector3(s * 1.4, s * (tree ? 1 : 1.6), s * 1.4)); decid.setMatrixAt(id, m4); decid.setColorAt(id++, c); }
    });
    conif.count = ic; decid.count = id;
    for (const m of [trunks, conif, decid]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  }

  // ---- fallen leaves on the road and at the wall bases ----
  {
    const sh = new THREE.Shape(); sh.moveTo(0, -0.07); sh.quadraticCurveTo(0.06, -0.02, 0.045, 0.03); sh.lineTo(0.02, 0.025); sh.lineTo(0, 0.07); sh.lineTo(-0.02, 0.025); sh.lineTo(-0.045, 0.03); sh.quadraticCurveTo(-0.06, -0.02, 0, -0.07);
    const lg = new THREE.ShapeGeometry(sh, 3); lg.rotateX(-Math.PI / 2);
    const NL = Math.round(S.len * ST.leaves);
    const leaves = new THREE.InstancedMesh(lg, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide }), NL);
    const pal = (ST.pal ? ['#d42a14', '#b81c10', '#e8481c', '#f2a23c', '#8a1a0e'] : ['#d9541a', '#ef8f22', '#b2301a', '#f2bf3c', '#a8471d', '#e06c1c', '#7a2a14']).map(c => new THREE.Color(c));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let k = 0;
    for (let j = 0; j < NL; j++) {
      const i = Math.floor(rnd() * S.N), p = S.P[i], l = S.L[i], sd = rnd() < 0.5 ? 1 : -1;
      if (inR(def.tunnel, S.s[i])) continue;
      const r0 = rnd(); let o;
      if (r0 < 0.4) o = -(W2 + 0.6 + Math.pow(rnd(), 0.7) * 0.35);
      else if (r0 < 0.55) o = W2 + 0.2 + rnd() * 1.4;
      else o = sd * (W2 + 0.1 - Math.pow(rnd(), 2.5) * (W2 + 0.1));
      const x = p.x + l.x * o, z = p.z + l.z * o;
      const y = p.y + (Math.abs(o) > W2 ? -0.02 - (Math.abs(o) - W2) * 0.03 + 0.012 : 0.008 + rnd() * 0.004);
      e.set((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5); q.setFromEuler(e);
      const s = 0.8 + rnd() * 0.9;
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); leaves.setMatrixAt(k, m4);
      leaves.setColorAt(k++, pal[Math.floor(rnd() * pal.length)].clone().multiplyScalar(0.8 + rnd() * 0.35));
    }
    leaves.count = k; leaves.receiveShadow = true; scene.add(leaves);
  }

  // ---- items: gold leaves on risky lines, nitro canisters, grip tyres ----
  {
    const sh = new THREE.Shape(); // maple leaf
    const pts = []; for (let a = 0; a < 5; a++) { const t = -Math.PI / 2 + a * Math.PI * 2 / 5; pts.push([Math.cos(t), Math.sin(t)], [Math.cos(t + 0.63) * 0.45, Math.sin(t + 0.63) * 0.45]); }
    pts.forEach(([x, y], i) => i ? sh.lineTo(x * 0.42, -y * 0.42) : sh.moveTo(x * 0.42, -y * 0.42));
    const leafG = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }); leafG.center();
    const goldM = new THREE.MeshPhysicalMaterial({ color: '#ffc23a', metalness: 1, roughness: 0.22, emissive: '#ff9a10', emissiveIntensity: 0.45, clearcoat: 1 });
    const canG = new THREE.CylinderGeometry(0.28, 0.28, 0.95, 20), capG = new THREE.CylinderGeometry(0.2, 0.28, 0.16, 20);
    const nitroM = new THREE.MeshPhysicalMaterial({ color: '#1e63d6', metalness: 0.6, roughness: 0.25, clearcoat: 1, emissive: '#2a7bff', emissiveIntensity: 0.35 });
    const chromeM = new THREE.MeshStandardMaterial({ color: '#e8eaee', metalness: 1, roughness: 0.15 });
    const tyreG = new THREE.TorusGeometry(0.42, 0.17, 12, 28), hubG = new THREE.CylinderGeometry(0.26, 0.26, 0.16, 16);
    const rubM = new THREE.MeshStandardMaterial({ color: '#1e1e20', roughness: 0.8 }), gripM = new THREE.MeshStandardMaterial({ color: '#7cf0a0', emissive: '#3ce07a', emissiveIntensity: 0.8, roughness: 0.4 });
    const ringG = new THREE.RingGeometry(0.7, 0.9, 32); ringG.rotateX(-Math.PI / 2);
    const tmpP = new THREE.Vector3(), tmpL = new THREE.Vector3();
    for (const it of S.items) {
      const P = S.paths[it.path]; P.pose(it.s, tmpP, null, tmpL);
      const g = new THREE.Group(); g.position.copy(tmpP).addScaledVector(tmpL, it.x); g.position.y += 1.0;
      if (it.type === 'gold') { g.add(new THREE.Mesh(leafG, goldM)); g.scale.setScalar(1.25); }
      else if (it.type === 'nitro') { const c = new THREE.Mesh(canG, nitroM); g.add(c); const t = new THREE.Mesh(capG, chromeM); t.position.y = 0.55; g.add(t); const r = new THREE.Mesh(ringG, gripM.clone()); r.material.color.set('#7ab8ff'); r.material.emissive.set('#3a8aff'); r.position.y = -0.95; g.add(r); g.rotation.z = 0.25; }
      else { const t = new THREE.Mesh(tyreG, rubM); g.add(t); const h = new THREE.Mesh(hubG, gripM); h.rotation.x = Math.PI / 2; g.add(h); const r = new THREE.Mesh(ringG, gripM); r.position.y = -0.95; g.add(r); }
      g.traverse(m => { if (m.isMesh) m.castShadow = true; });
      scene.add(g);
      out.items.push({ ...it, mesh: g, taken: false, y0: g.position.y });
    }
  }

  // ---- mid-range forested hills + far ridges ----
  {
    const tex = X.forest, RR = Math.max(SW, SH) / 2 + 120;
    const segs = 220, rows = 8, pos = [], uvs = [], idx = [];
    const yb = (S.P[0].y + S.P[S.N].y) / 2;
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * Math.PI * 2, ridge = 30 + 18 * Math.sin(a * 4 + 1) + 10 * Math.sin(a * 9.3 + 2) + 5 * Math.sin(a * 23 + 0.5);
      for (let r = 0; r <= rows; r++) {
        const t = r / rows, R = RR - t * 30 + 12 * Math.sin(a * 13 + t * 3);
        const y = yb - 90 + (ridge + 90) * Math.pow(Math.sin(t * Math.PI / 2), 1.3) + 6 * Math.sin(a * 31 + t * 7) * t;
        pos.push(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R); uvs.push(i / segs * 140, t * 4);
      }
    }
    for (let i = 0; i < segs; i++) for (let r = 0; r < rows; r++) { const k = i * (rows + 1) + r; idx.push(k, k + rows + 1, k + 1, k + 1, k + rows + 1, k + rows + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, color: def.key === 'summit' ? '#d09888' : '#c8b0a0', roughness: 0.95, side: THREE.DoubleSide })));
    const RR0 = RR + 40;
    const haze = new THREE.Color('#f0b98a');
    [{ R: RR0 + 250, h: 150, top: '#a07d82', seed: 2 }, { R: RR0 + 520, h: 240, top: '#c09592', seed: 3 }].reverse().forEach(L => {
      const segs = 240, pos = [], colA = [], idx = [], ct = new THREE.Color(L.top);
      for (let i = 0; i <= segs; i++) {
        const a = i / segs * Math.PI * 2;
        const ridge = yb + L.h * (0.45 + 0.3 * Math.sin(a * 3 + L.seed) + 0.18 * Math.sin(a * 7.3 + L.seed * 2) + 0.1 * Math.sin(a * 17 + L.seed) + 0.05 * Math.sin(a * 41));
        pos.push(cx + Math.cos(a) * L.R, yb - 140, cz + Math.sin(a) * L.R, cx + Math.cos(a) * L.R * 0.995, ridge, cz + Math.sin(a) * L.R * 0.995);
        colA.push(haze.r, haze.g, haze.b, ct.r, ct.g, ct.b);
        if (i < segs) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setIndex(idx);
      scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })));
    });
  }

  out.update = (dt, t, ctx) => {
    for (const it of out.items) if (!it.taken) { it.mesh.rotation.y += dt * 2.4; it.mesh.position.y = it.y0 + Math.sin(t * 3 + it.s) * 0.15; }
    for (const f of out.updaters) f(dt, t, ctx);
  };
  out.resetItems = () => { for (const it of out.items) { it.taken = false; it.mesh.visible = true; } if (LM.reset) LM.reset(); };
  out.dispose = () => {
    const shared = new Set(Object.values(X).flatMap(t => t.isTexture ? [t] : Object.values(t)));
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { for (const k of ['map', 'emissiveMap']) if (m[k] && !shared.has(m[k])) m[k].dispose(); m.dispose(); }); });
    scene.clear();
  };
  return out;
}

function wbeam(scene, S, ranges, off) {
  const prof = [[0, 0.52], [0.05, 0.56], [0.03, 0.6], [0.06, 0.64], [0.03, 0.68], [0.05, 0.72], [0, 0.76]];
  const railMat = new THREE.MeshPhysicalMaterial({ color: '#c3c7cb', metalness: 0.85, roughness: 0.38, side: THREE.DoubleSide, clearcoat: 0.2 });
  const postGeo = new RoundedBoxGeometry(0.12, 0.9, 0.08, 2, 0.015); postGeo.translate(0, 0.38, 0);
  const postMat = new THREE.MeshStandardMaterial({ color: '#8e9296', metalness: 0.7, roughness: 0.5 });
  const pos = [], idx = [], W = prof.length, postI = [];
  const step = Math.max(1, Math.round(2.4 / (S.len / S.N)));
  for (const [i0, i1] of ranges) {
    if (i1 - i0 < 4) continue;
    const base = pos.length / 3;
    for (let i = i0; i <= i1; i++) { const p = S.P[i], l = S.L[i]; for (const [a, y] of prof) { const o = off + a + 0.08; pos.push(p.x + l.x * o, p.y + y, p.z + l.z * o); } if ((i - i0) % step === 0) postI.push(i); }
    for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < W - 1; k++) { const a = base + i * W + k, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const rail = new THREE.Mesh(g, railMat); rail.castShadow = true; rail.receiveShadow = true; scene.add(rail);
  const posts = new THREE.InstancedMesh(postGeo, postMat, Math.max(1, postI.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  postI.forEach((i, k) => { const p = S.P[i], l = S.L[i], t = S.T[i]; e.set(0, Math.atan2(t.x, t.z), 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(p.x + l.x * off, p.y - 0.05, p.z + l.z * off), q, one); posts.setMatrixAt(k, m4); });
  posts.count = postI.length; posts.castShadow = true; scene.add(posts);
}

// conifer built from drooping, jagged tiers (not plain cones)
function tieredConifer() {
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const r = 1.9 - k * 0.28, h = 1.5, c = new THREE.ConeGeometry(r, h, 12, 2, true), p = c.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -h / 2 + 0.01) { const a = Math.atan2(p.getZ(i), p.getX(i)); const j = 1 + 0.18 * Math.sin(a * 6 + k); p.setX(i, p.getX(i) * j); p.setZ(i, p.getZ(i) * j); p.setY(i, y - 0.22 * (j - 0.8)); } }
    c.translate(0, 2.2 + k * 0.95, 0); parts.push(c);
  }
  const g = mergeGeos(parts, [0.45, 1.1]);
  const uv = [], pp = g.attributes.position; for (let i = 0; i < pp.count; i++) uv.push(Math.atan2(pp.getZ(i), pp.getX(i)) / Math.PI * 2, pp.getY(i) * 0.8);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function needleTexture() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { const x = rnd() * N, y = rnd() * N, l = 4 + rnd() * 7, k = 120 + rnd() * 135 | 0; g.strokeStyle = `rgb(${k},${k},${k})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y + l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function mergeGeos(list, shade = [0.55, 1.15]) {
  const pos = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g = mergeVertices(g, 1e-3); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
  const col = [];
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - y0) / (y1 - y0), up = n.getY(i) * 0.5 + 0.5; // darker inside/below, lit crown
    const k = shade[0] + (shade[1] - shade[0]) * (0.6 * t + 0.4 * up) * (0.88 + 0.24 * Math.random());
    col.push(k, k, k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// leaf-card canopy: ~120 alpha cards on a lumpy ellipsoid shell + a dark core; normals point
// outward from the crown centre so the whole canopy shades like a soft volume.
function canopyGeo() {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const C = new THREE.Vector3(0, 4.3, 0), v = new THREE.Vector3(), n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const card = (p, size, shade) => {
    n.copy(p).sub(C).normalize();
    t1.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize(); t2.crossVectors(n, t1).normalize();
    const base = pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.copy(p).addScaledVector(t1, a * size).addScaledVector(t2, b * size);
      pos.push(v.x, v.y, v.z); const nn = v.clone().sub(C).normalize(); nor.push(nn.x, nn.y, nn.z);
      uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5); col.push(shade, shade, shade);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < 150; i++) {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    const lump = 0.75 + 0.35 * rnd();
    const d = new THREE.Vector3(r * Math.cos(th) * 2.2 * lump, u * 1.7 * lump, r * Math.sin(th) * 2.2 * lump);
    const p = C.clone().add(d), up = (u + 1) / 2;
    card(p, 0.75 + rnd() * 0.35, 0.55 + 0.6 * up);
  }
  const core = new THREE.IcosahedronGeometry(1.6, 1); core.scale(1.25, 0.95, 1.25); core.translate(C.x, C.y, C.z);
  const cp = core.attributes.position, base = pos.length / 3;
  for (let i = 0; i < cp.count; i++) { pos.push(cp.getX(i), cp.getY(i), cp.getZ(i)); v.set(cp.getX(i), cp.getY(i), cp.getZ(i)).sub(C).normalize(); nor.push(v.x, v.y, v.z); uv.push(0.5, 0.5); col.push(0.35, 0.35, 0.35); idx.push(base + i); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
function leafClusterTexture() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.clearRect(0, 0, N, N);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * N * 0.42, x = N / 2 + Math.cos(a) * r, y = N / 2 + Math.sin(a) * r, s = 6 + rnd() * 7;
    const k = 170 + rnd() * 85 | 0; g.fillStyle = `rgb(${k},${k},${k})`;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.7, 0, 0, s); g.quadraticCurveTo(-s * 0.7, 0, 0, -s); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function forestTexture() {
  const W = 256, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#6a4a32'; g.fillRect(0, 0, W, H);
  const cols = ['#b8561e', '#d07a26', '#8e3418', '#c99a36', '#3c4a2c', '#7a3c1c', '#a86a2a'];
  for (let i = 0; i < 1400; i++) { const x = rnd() * W, y = rnd() * H, r = 2 + rnd() * 5; g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.globalAlpha = 0.7; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(30,15,8,0.35)'; g.beginPath(); g.arc(x + r * 0.4, y + r * 0.5, r * 0.6, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
