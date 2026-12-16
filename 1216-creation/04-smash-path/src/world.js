// Construction-site rooftops on a cell grid: platforms, smashable towers (segmented, real geometry),
// unbreakable steel lattices, crumbling slabs, goal flag; plus layered distant scenery.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { concreteSet, hazardSet, steelSet, bodySet, crackTex, puffTex, rnd, rr } from './tex.js';
import { contactShadow } from '../../kit/kit.js';

export const S = 3.6;          // cell size
export const BODY_H = 24;      // building body below the roof
export const GROUND_Y = -24.6;
export const cellPos = (x, z, y = 0) => new THREE.Vector3(x * S, y, -z * S);

export function worldMats() {
  const cSlab = concreteSet(false, [126, 122, 114]), cCol = concreteSet(true, [138, 133, 124]), cOld = concreteSet(false, [104, 101, 96]);
  const hz = hazardSet(), red = steelSet([178, 62, 34]), grey = steelSet([120, 124, 128]), blue = steelSet([70, 92, 112]), body = bodySet();
  return {
    slab: new THREE.MeshStandardMaterial({ map: cSlab.map, bumpMap: cSlab.bump, bumpScale: 2.5, roughness: 0.95 }),
    slabCrack: new THREE.MeshStandardMaterial({ map: cOld.map, bumpMap: cOld.bump, bumpScale: 3, roughness: 0.98, color: '#c9b8a6' }),
    col: new THREE.MeshStandardMaterial({ map: cCol.map, bumpMap: cCol.bump, bumpScale: 2.5, roughness: 0.92 }),
    old: new THREE.MeshStandardMaterial({ map: cOld.map, bumpMap: cOld.bump, bumpScale: 2, roughness: 0.97 }),
    body: new THREE.MeshStandardMaterial({ map: body.map, bumpMap: body.bump, bumpScale: 2, roughness: 0.95 }),
    inside: new THREE.MeshStandardMaterial({ color: '#2b2a29', map: cOld.map, roughness: 1 }),
    hazard: new THREE.MeshPhysicalMaterial({ map: hz.map, bumpMap: hz.bump, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.5 }),
    beam: new THREE.MeshPhysicalMaterial({ map: red.map, roughnessMap: red.rough, roughness: 0.6, metalness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    steel: new THREE.MeshPhysicalMaterial({ map: grey.map, roughnessMap: grey.rough, color: '#c8ccd2', roughness: 0.38, metalness: 1.0, clearcoat: 0.2 }),
    steelBlue: new THREE.MeshPhysicalMaterial({ map: blue.map, roughnessMap: blue.rough, roughness: 0.42, metalness: 0.85, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    rebar: new THREE.MeshStandardMaterial({ color: '#7a4a2c', roughness: 0.7, metalness: 0.75 }),
    wood: new THREE.MeshStandardMaterial({ color: '#9a7448', roughness: 0.85 }),
    bag: new THREE.MeshPhysicalMaterial({ color: '#b08a5c', roughness: 0.93, sheen: 0.35, sheenColor: new THREE.Color('#ead2a6'), sheenRoughness: 0.8 }),
    ground: new THREE.MeshStandardMaterial({ color: '#7a6a55', map: cOld.map, roughness: 1 }),
    flag: new THREE.MeshPhysicalMaterial({ color: '#7bc043', roughness: 0.6, sheen: 0.6, side: THREE.DoubleSide }),
    crack: new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    glow: new THREE.MeshBasicMaterial({ color: '#9be05a', transparent: true, opacity: 0.85, depthWrite: false }),
    ghost: new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
    mark: new THREE.MeshBasicMaterial({ color: '#8dff3a', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }),
    hit: new THREE.MeshBasicMaterial({ visible: false })
  };
}

const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
const geoCache = new Map();
function boxGeo(w, h, d, round = 0) {
  const k = `${w}|${h}|${d}|${round}`;
  if (geoCache.has(k)) return geoCache.get(k);
  const g = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    uv.setXY(i, uv.getX(i) * (nx > 0.5 ? d : w) / 3, uv.getY(i) * (ny > 0.5 ? d : h) / 3);
  }
  geoCache.set(k, g); return g;
}
export function box(p, mat, w, h, d, x, y, z, round = 0) {
  const m = sh(new THREE.Mesh(boxGeo(w, h, d, round), mat)); m.position.set(x, y, z); p.add(m); return m;
}
// building body: one facade tile per cell-width x floor
const BODY_GEO = (() => {
  const g = new THREE.BoxGeometry(S, BODY_H, S);
  const uv = g.attributes.uv, nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) if (Math.abs(nrm.getY(i)) < 0.5) uv.setXY(i, uv.getX(i), uv.getY(i) * BODY_H / S);
  return g;
})();
function body(p, M) { const m = new THREE.Mesh(BODY_GEO, M.body); m.position.y = -0.34 - BODY_H / 2; m.receiveShadow = true; m.castShadow = true; p.add(m); return m; }

const ibeamCache = new Map();
function ibeamGeo(len, hgt = 0.36, wid = 0.22) {
  const k = len + ':' + hgt; if (ibeamCache.has(k)) return ibeamCache.get(k);
  const t = 0.04, w = 0.03, s = new THREE.Shape();
  s.moveTo(-wid / 2, -hgt / 2); s.lineTo(wid / 2, -hgt / 2); s.lineTo(wid / 2, -hgt / 2 + t); s.lineTo(w / 2, -hgt / 2 + t);
  s.lineTo(w / 2, hgt / 2 - t); s.lineTo(wid / 2, hgt / 2 - t); s.lineTo(wid / 2, hgt / 2); s.lineTo(-wid / 2, hgt / 2);
  s.lineTo(-wid / 2, hgt / 2 - t); s.lineTo(-w / 2, hgt / 2 - t); s.lineTo(-w / 2, -hgt / 2 + t); s.lineTo(-wid / 2, -hgt / 2 + t);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
  g.translate(0, 0, -len / 2); ibeamCache.set(k, g); return g;
}
export function ibeam(p, mat, len, x, y, z, ry = 0, rx = 0, hgt) {
  const m = sh(new THREE.Mesh(ibeamGeo(len, hgt), mat)); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); p.add(m); return m;
}

// a few pre-built rebar bundles (shared geometry, cloned per use)
let rebarVariants = null;
function rebar(p, M, x, y, z) {
  if (!rebarVariants) {
    rebarVariants = [];
    for (let v = 0; v < 3; v++) {
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.6, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12;
        const hh = rr(0.75, 1.15), bend = rr(0.15, 0.55), ba = rr(0, 6.28);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(ox, 0, oz), new THREE.Vector3(ox, hh * 0.6, oz),
          new THREE.Vector3(ox + Math.cos(ba) * bend * 0.4, hh * 0.9, oz + Math.sin(ba) * bend * 0.4),
          new THREE.Vector3(ox + Math.cos(ba) * bend, hh * 0.95 - bend * 0.3, oz + Math.sin(ba) * bend)]);
        g.add(sh(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.022, 5), M.rebar)));
      }
      rebarVariants.push(g);
    }
  }
  const g = rebarVariants[Math.floor(rnd() * 3)].clone(); g.position.set(x, y, z); g.rotation.y = rnd() * 6; p.add(g); return g;
}

const csCache = new Map();
export function cshadow(p, x, z, w, d, op = 0.5, ry = 0, y = 0.015) {
  const k = `${w}|${d}|${op}`;
  if (!csCache.has(k)) csCache.set(k, contactShadow(w, d, op));
  const m = csCache.get(k).clone(); m.position.set(x, y, z); m.rotation.z = ry; p.add(m); return m;
}

// ---------------- cell builders ----------------
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CRACK_GEO = new THREE.PlaneGeometry(S * 0.95, S * 0.95), POLE_GEO = new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8),
  FLAG_GEO = new THREE.PlaneGeometry(1.4, 0.85, 10, 2), RING_GEO = new THREE.RingGeometry(1.1, 1.35, 40);
function platformCell(M, kind, nb) {
  const g = new THREE.Group();
  body(g, M);
  box(g, kind === 'crack' ? M.slabCrack : M.slab, S, 0.34, S, 0, -0.17, 0);
  if (kind === 'crack') {
    const c = new THREE.Mesh(CRACK_GEO, M.crack);
    c.rotation.x = -Math.PI / 2; c.rotation.z = rnd() * 6; c.position.y = 0.012; g.add(c);
  }
  // hazard paint on edges facing the void, rebar stubs on outer corners
  for (const [dx, dz] of DIRS) {
    if (nb(dx, dz)) continue;
    const s = box(g, M.hazard, dx ? 0.42 : S, 0.03, dx ? S : 0.42, dx * (S / 2 - 0.21), 0.015, -dz * (S / 2 - 0.21));
    s.castShadow = false;
  }
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (nb(dx, 0) || nb(0, dz) || rnd() < 0.45) continue;
    const x = dx * (S / 2 - 0.35), z = -dz * (S / 2 - 0.35);
    box(g, M.col, 0.42, 0.5, 0.42, x, 0.25, z); rebar(g, M, x, 0.5, z); cshadow(g, x, z, 0.9, 0.9, 0.5);
  }
  return g;
}

function steelCell(M) {
  const g = new THREE.Group();
  const top = 5.2, bot = -BODY_H - 0.3, h = top - bot, i = S / 2 - 0.45;
  for (const [x, z] of [[-i, -i], [i, -i], [-i, i], [i, i]]) {
    const m = sh(new THREE.Mesh(ibeamGeo(h, 0.34, 0.26), M.steelBlue)); m.rotation.x = Math.PI / 2; m.position.set(x, bot + h / 2, z); g.add(m);
  }
  for (let y = -6; y <= top; y += 1.8) {
    for (const [x, z, ry] of [[0, -i, 0], [0, i, 0], [-i, 0, Math.PI / 2], [i, 0, Math.PI / 2]]) {
      const m = ibeam(g, M.steelBlue, 2 * i, x, y, z, ry + Math.PI / 2, 0, 0.22); m.rotation.order = 'YXZ';
    }
  }
  // X bracing on two faces
  for (const z of [-i, i]) for (const s of [-1, 1]) {
    const m = box(g, M.steel, 0.07, Math.hypot(2 * i, 1.8), 0.07, 0, 0, z); m.rotation.z = s * Math.atan2(2 * i, 1.8); m.position.y = 0.9;
  }
  // hazard bands so it reads as "do not smash"
  box(g, M.hazard, 2 * i + 0.4, 0.4, 0.06, 0, top - 0.6, i + 0.16); box(g, M.hazard, 2 * i + 0.4, 0.4, 0.06, 0, top - 0.6, -i - 0.16);
  return g;
}

// one floor of a smashable tower (real geometry); local y in [0,S]
function towerSegment(M, top) {
  const g = new THREE.Group(), W = S - 0.16, c = W / 2 - 0.21;
  box(g, M.inside, W - 0.6, S - 0.4, W - 0.6, 0, S / 2 - 0.2, 0);
  box(g, M.slab, W, 0.34, W, 0, S - 0.17, 0, 0.03);
  box(g, M.old, W + 0.06, 0.08, W + 0.06, 0, S - 0.4, 0);
  for (const [x, z] of [[-c, -c], [c, -c], [-c, c], [c, c], [0, -c], [0, c], [-c, 0], [c, 0]]) box(g, M.col, 0.42, S - 0.34, 0.42, x, (S - 0.34) / 2, z);
  if (top) {
    for (const [x, z] of [[-c, -c], [c, -c], [-c, c], [c, c]]) { box(g, M.col, 0.42, 0.6, 0.42, x, S + 0.3, z); rebar(g, M, x, S + 0.6, z); }
    ibeam(g, M.beam, W - 0.4, 0, S + 0.72, -c, Math.PI / 2, 0);
    for (const [x, z, w, d] of [[0, c + 0.24, W + 0.1, 0.06], [0, -c - 0.24, W + 0.1, 0.06], [c + 0.24, 0, 0.06, W + 0.1], [-c - 0.24, 0, 0.06, W + 0.1]])
      box(g, M.hazard, w, 0.5, d, x, S - 0.75, z);
  }
  return g;
}

// ---------------- level ----------------
export function parseLevel(def) {
  const cells = new Map(), towers = [];
  let start = null, goal = null;
  def.map.forEach((row, z) => [...row].forEach((ch, i) => {
    const x = i - 2, key = x + ',' + z;
    if (ch === '.') return;
    if (ch === 'S' || ch === 's') { start = { x, z }; cells.set(key, { kind: ch === 's' ? 'crack' : 'plat' }); }
    else if (ch === 'G') { goal = { x, z }; cells.set(key, { kind: 'goal' }); }
    else if (ch === '#') cells.set(key, { kind: 'plat' });
    else if (ch === 'c') cells.set(key, { kind: 'crack' });
    else if (ch === 'X') cells.set(key, { kind: 'steel' });
    else if (ch === '2' || ch === '3') { const t = { id: towers.length, x, z, L: +ch, alive: true, fallen: false }; towers.push(t); cells.set(key, { kind: 'tower', tower: t.id }); }
  }));
  return { cells, towers, start, goal };
}

export function buildLevel(M, def, data) {
  const root = new THREE.Group();
  const isPlat = k => k === 'plat' || k === 'goal' || k === 'crack';
  const nbOf = (x, z) => (dx, dz) => { const c = data.cells.get((x + dx) + ',' + (z + dz)); return c && isPlat(c.kind); };
  for (const [key, c] of data.cells) {
    const [x, z] = key.split(',').map(Number), p = cellPos(x, z);
    if (isPlat(c.kind)) {
      const g = platformCell(M, c.kind, nbOf(x, z)); g.position.copy(p); root.add(g); c.obj = g;
      if (c.kind === 'goal') {
        const pole = sh(new THREE.Mesh(POLE_GEO, M.steel)); pole.position.set(0.9, 1.7, 0.9); g.add(pole);
        const flag = sh(new THREE.Mesh(FLAG_GEO, M.flag)); flag.position.set(1.62, 2.95, 0.9); g.add(flag); c.flag = flag;
        const ring = new THREE.Mesh(RING_GEO, M.glow); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring); c.ring = ring;
        cshadow(g, 0.9, 0.9, 0.8, 0.8, 0.5);
      }
    } else if (c.kind === 'steel') {
      const g = steelCell(M); g.position.copy(p); root.add(g); c.obj = g;
    } else if (c.kind === 'tower') {
      const t = data.towers[c.tower];
      const g = new THREE.Group(); g.position.copy(p); root.add(g);
      body(g, M); box(g, M.slab, S - 0.1, 0.34, S - 0.1, 0, -0.17, 0);
      const upper = new THREE.Group(); g.add(upper);
      const segs = [];
      for (let k = 0; k < t.L; k++) { const s = towerSegment(M, k === t.L - 1); s.position.y = k * S; upper.add(s); segs.push(s); }
      t.obj = g; t.upper = upper; t.segs = segs; c.obj = g;
    }
  }
  return root;
}

// ---------------- distant scenery (static) ----------------
export function buildScenery(scene, M) {
  const W = new THREE.Group(); scene.add(W);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(0, GROUND_Y, -20); ground.receiveShadow = true; W.add(ground);
  // 3 silhouette layers: farther = lighter and bluer. Simple roof tops (water tanks, antennas, steps).
  const layers = [
    { dist: 75, n: 16, col: '#8b8b96', hMin: 22, hMax: 50 },
    { dist: 120, n: 20, col: '#a2a3b0', hMin: 30, hMax: 66 },
    { dist: 175, n: 24, col: '#bcbac2', hMin: 36, hMax: 84 }
  ];
  const base = -62;
  for (const L of layers) {
    const geos = [];
    for (let i = 0; i < L.n; i++) {
      const a = -1.45 + (2.9 * (i + rnd() * 0.6)) / L.n, d = L.dist * rr(0.9, 1.1);
      const x = Math.sin(a) * d, z = -Math.cos(a) * d - 16;
      const h = rr(L.hMin, L.hMax), w = rr(7, 14), dd = rr(7, 12);
      const b = new THREE.BoxGeometry(w, h, dd); b.translate(x, base + h / 2, z); geos.push(b);
      const r = rnd();
      if (r < 0.3) { // water tank on legs
        const t = new THREE.CylinderGeometry(1.4, 1.4, 2.2, 10); t.translate(x + rr(-2, 2), base + h + 2.4, z); geos.push(t);
        const c = new THREE.ConeGeometry(1.5, 0.9, 10); c.translate(x, base + h + 3.95, z); geos.push(c);
        const lg = new THREE.BoxGeometry(2.4, 1.3, 0.2); lg.translate(x, base + h + 0.65, z); geos.push(lg);
      } else if (r < 0.6) { // antenna
        const t = new THREE.BoxGeometry(0.35, rr(5, 10), 0.35); t.translate(x + rr(-2, 2), base + h + 4, z + rr(-2, 2)); geos.push(t);
      } else { // stepped top
        const t = new THREE.BoxGeometry(w * 0.6, rr(3, 7), dd * 0.6); t.translate(x, base + h + 2.5, z); geos.push(t);
      }
    }
    const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ color: L.col, fog: false }));
    W.add(m);
  }
  // soft clouds
  const cm = new THREE.SpriteMaterial({ map: puffTex(true), color: '#ffe1c2', transparent: true, opacity: 0.75, fog: false, depthWrite: false });
  for (const [x, y, z, s] of [[-70, 48, -150, 70], [-30, 62, -170, 55], [-95, 36, -120, 50], [40, 58, -180, 60], [90, 44, -150, 52], [-50, 30, -100, 40]]) {
    const sp = new THREE.Sprite(cm); sp.position.set(x, y, z); sp.scale.set(s, s * 0.38, 1); W.add(sp);
  }
  // tower crane (back right)
  const crane = new THREE.Group(); crane.position.set(22, GROUND_Y, -36); W.add(crane);
  const mastH = 40;
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) box(crane, M.hazard, 0.24, mastH, 0.24, x, mastH / 2, z);
  for (let y = 0; y < mastH; y += 1.6) { box(crane, M.beam, 1.3, 0.08, 0.08, 0, y, -0.6); box(crane, M.beam, 1.3, 0.08, 0.08, 0, y, 0.6); box(crane, M.beam, 0.08, 0.08, 1.3, -0.6, y, 0); box(crane, M.beam, 0.08, 0.08, 1.3, 0.6, y, 0); }
  box(crane, M.hazard, 28, 0.55, 0.9, -8, mastH + 0.3, 0);
  box(crane, M.old, 2.4, 1.4, 1.6, 5, mastH - 0.5, 0);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 12, 4), M.steel); cable.position.set(-16, mastH - 6, 0); crane.add(cable);
  ibeam(crane, M.beam, 3, -16, mastH - 12.2, 0, 0.4, 0);
  return W;
}

// start-cell dressing: beam pile + bags on the back edge
export function dressStart(M, root, p) {
  const g = new THREE.Group(); g.position.copy(p); root.add(g);
  for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) ibeam(g, M.beam, 2.6, -1.1 + k * 0.26, 0.2 + i * 0.36, 1.35, Math.PI / 2, 0);
  for (let i = 0; i < 3; i++) box(g, M.bag, 0.5, 0.18, 0.34, 1.0 + (i % 2) * 0.52, 0.11 + Math.floor(i / 2) * 0.19, 1.3, 0.06);
  cshadow(g, -0.8, 1.35, 1.6, 3.0, 0.6, Math.PI / 2); cshadow(g, 1.2, 1.3, 1.4, 0.8, 0.5);
}
