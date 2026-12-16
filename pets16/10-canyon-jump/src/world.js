// Builds the visuals of a compiled track (terrain pieces, gorges, ramps, bridges, props) + static backdrop.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rockMat, setRoad } from './mats.js';
import { woodSet, rnd, rr, grainBump } from './tex.js';
import { terrainH, nearEdge, farEdge, boxY, rampCurve, inGorge, pathX, fbm2, G_FLOOR } from './track.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

function grid(nx, ny, fn) {
  const pos = new Float32Array((nx + 1) * (ny + 1) * 3), idx = new Uint32Array(nx * ny * 6);
  let k = 0, q = 0;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const p = fn(i / nx, j / ny); pos[k++] = p[0]; pos[k++] = p[1]; pos[k++] = p[2]; }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  return g;
}
function faceTo(g, ref) {
  const n = g.attributes.normal; let s = 0;
  for (let i = 0; i < n.count; i += 37) s += n.getX(i) * ref.x + n.getY(i) * ref.y + n.getZ(i) * ref.z;
  if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
// non-uniform x: fine near the road, coarse toward the canyon rims
const XW = 125, xmap = u => { const t = u * 2 - 1; return XW * (0.42 * t + 0.58 * Math.sign(t) * Math.pow(Math.abs(t), 2.3)); };

// ---------- shared materials (built once) ----------
let M = null;
function mats() {
  if (M) return M;
  const wood = woodSet();
  M = {
    ground: rockMat({ road: 1, dust: 1.3, bump: 1.0 }),
    cliff: rockMat({ road: 0, dust: 0.5, bump: 1.2, deep: 1 }),
    wall: Object.assign(rockMat({ road: 0, dust: 0.5, bump: 1.2, deep: 0 }), { vertexColors: true }),
    floor: rockMat({ dust: 1, deep: 1 }),
    berm: rockMat({ dust: 2.2, road: 0, deep: 0 }),
    stone: rockMat({ dust: 0.9, bump: 1.3, scale: 0.08, deep: 1 }),
    mesa: rockMat({ dust: 0.7, scale: 0.012, bump: 0.5, deep: 0, sk: 0.007 }),
    skirt: rockMat({ dust: 1, bump: 0.4, deep: 0 }),
    boulder: rockMat({ dust: 0.45, scale: 0.12, bump: 1.4, deep: 0 }),
    wood: new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bump, bumpScale: 2.0, roughness: 0.86, color: '#d8c4a8', envMapIntensity: 0.5 }),
    steel: new THREE.MeshStandardMaterial({ color: '#6d6f72', metalness: 0.9, roughness: 0.42, envMapIntensity: 1 }),
    paintO: new THREE.MeshPhysicalMaterial({ color: '#f08a3c', roughness: 0.5, clearcoat: 0.4 }),
    paintW: new THREE.MeshStandardMaterial({ color: '#eee6d8', roughness: 0.6 }),
    pole: new THREE.MeshStandardMaterial({ color: '#e9e2d4', roughness: 0.5 }),
    flag: new THREE.MeshStandardMaterial({ color: '#f08a3c', side: THREE.DoubleSide, roughness: 0.75 }),
    flagT: new THREE.MeshStandardMaterial({ color: '#2a9d8f', side: THREE.DoubleSide, roughness: 0.75 }),
    river: new THREE.MeshPhysicalMaterial({ color: '#1f7f75', roughness: 0.12, clearcoat: 1, envMapIntensity: 0.6 }),
    refl: new THREE.MeshStandardMaterial({ color: '#f08a3c', emissive: '#a34a10', emissiveIntensity: 0.25, metalness: 0.6, roughness: 0.25 }),
    cact: new THREE.MeshStandardMaterial({ color: '#5f7a45', roughness: 0.62, bumpMap: grainBump(), bumpScale: 0.4, envMapIntensity: 0.7 }),
    shrub: new THREE.MeshStandardMaterial({ color: '#8f8a5c', roughness: 0.95, flatShading: true, envMapIntensity: 0.5 }),
    pebble: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, bumpMap: grainBump(), bumpScale: 0.8, envMapIntensity: 0.5 }),
    haze: null
  };
  // soft dust haze sprite
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const ht = new THREE.CanvasTexture(c);
  M.hazeTex = ht;
  M.haze = new THREE.SpriteMaterial({ map: ht, color: '#9a6444', transparent: true, opacity: 0.14, depthWrite: false });
  M.hazeRim = new THREE.SpriteMaterial({ map: ht, color: '#e8b088', transparent: true, opacity: 0.10, depthWrite: false });
  M.hazeDeep = new THREE.SpriteMaterial({ map: ht, color: '#6b3a26', transparent: true, opacity: 0.45, depthWrite: false });
  return M;
}

// ---------- shared prop geometries ----------
let P = null;
function props() {
  if (P) return P;
  const tv = new THREE.Vector3();
  const rg = new THREE.IcosahedronGeometry(1, 1), rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    tv.fromBufferAttribute(rp, i);
    const n = fbm2(tv.x * 1.3 + 4, tv.y * 1.3 + tv.z * 0.9, 4), facet = Math.round(fbm2(tv.x * 2.2, tv.z * 2.2 + tv.y) * 4) / 4;
    tv.multiplyScalar(0.72 + 0.45 * n + 0.12 * facet); tv.y *= 0.72; rp.setXYZ(i, tv.x, tv.y, tv.z);
  }
  rg.computeVertexNormals();
  const pg = new THREE.IcosahedronGeometry(1, 1), pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { tv.fromBufferAttribute(pp, i); tv.multiplyScalar(0.7 + 0.55 * hash(tv.x * 3.1, tv.y * 5.7 + tv.z)); tv.y *= 0.6; pp.setXYZ(i, tv.x, tv.y, tv.z); }
  pg.computeVertexNormals();
  const ribbed = (g, ribs = 12, k = 0.09) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 1e-4) continue; const th = Math.atan2(z, x), f = 1 + k * (Math.abs(Math.cos(th * ribs / 2)) - 0.5); p.setX(i, x * f); p.setZ(i, z * f); } g.computeVertexNormals(); return g; };
  const trunkPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; const r = 0.34 * (t < 0.88 ? 1 - t * 0.08 : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.88) / 0.12, 2))) * 0.93); trunkPts.push(new THREE.Vector2(Math.max(r, 0.001), t * 4.4)); }
  const trunk = ribbed(new THREE.LatheGeometry(trunkPts, 24), 12, 0.14);
  const arm = (side, y0, h) => {
    const pts = []; for (let i = 0; i <= 7; i++) { const t = i / 7; pts.push(new THREE.Vector2(Math.max(0.001, 0.22 * (t < 0.85 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.85) / 0.15, 2))))), t * h)); }
    const up = ribbed(new THREE.LatheGeometry(pts, 16), 10, 0.14); up.translate(side * 0.95, y0 + 0.5, 0);
    const elbow = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(side * 0.15, y0, 0), V3(side * 0.95, y0 - 0.05, 0), V3(side * 0.95, y0 + 0.55, 0)), 6, 0.22, 12, false);
    return [up, elbow];
  };
  const cact = mergeGeometries([trunk, ...arm(1, 2.0, 1.7), ...arm(-1, 2.6, 1.2)].map(g => g.index ? g.toNonIndexed() : g).map(g => { g.deleteAttribute('uv'); return g; }));
  const sg = new THREE.IcosahedronGeometry(1, 1), sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { tv.fromBufferAttribute(sp, i); const n = hash(tv.x * 9.1, tv.y * 7.3 + tv.z * 3.1); tv.multiplyScalar(0.62 + 0.55 * n); if (tv.y < 0) tv.y *= 0.3; sp.setXYZ(i, tv.x, tv.y, tv.z); }
  sg.computeVertexNormals();
  const plank = new THREE.BoxGeometry(1, 0.08, 0.27);
  const post = new THREE.BoxGeometry(0.16, 1.1, 0.16), refl = new THREE.BoxGeometry(0.1, 0.18, 0.03);
  const flagG = new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(0, -0.7, 0), V3(1.1, -0.35, 0)]); flagG.computeVertexNormals();
  P = { rock: rg, peb: pg, cact, shrub: sg, plank, post, refl, flagG, poleG: new THREE.CylinderGeometry(0.045, 0.06, 5.2, 10) };
  return P;
}

// ---------- static backdrop: far skirt + mesas ----------
export function buildBackdrop(scene) {
  const m = mats();
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(2400, 48).rotateX(-Math.PI / 2), m.skirt); skirt.position.y = -55; skirt.receiveShadow = false; scene.add(skirt);
  const mesas = [[-160, -900, 120, 120], [190, -1050, 160, 95], [-420, -700, 90, 80], [60, -1300, 230, 120], [430, -720, 80, 85], [-80, 520, 130, 85], [300, 480, 90, 70], [-330, 380, 80, 65], [-520, -250, 90, 70], [560, -300, 100, 80]];
  for (const [x, z, R, Hh] of mesas) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 64, 14, false); g.translate(0, 0.5, 0);
    const p = g.attributes.position, sA = x * 0.013 + z * 0.007;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), r0 = Math.hypot(px, pz), th = Math.atan2(pz, px);
      const wob = 1 + 0.44 * (fbm2(Math.cos(th) * 1.4 + sA, Math.sin(th) * 1.4) - 0.5) + 0.05 * fbm2(th * 9, py * 6);
      const terr = py < 0.32 ? 1 + Math.pow((0.32 - py) / 0.32, 1.6) * 0.9 : 1 + 0.04 * Math.round(fbm2(th * 3, py * 5) * 2) * (py < 0.7 ? 1 : 0);
      const rr0 = r0 * R * wob * terr;
      p.setXYZ(i, Math.cos(th) * rr0, py * Hh + (py > 0.99 ? 3 * fbm2(px * 3, pz * 3) : 0), Math.sin(th) * rr0);
    }
    g.computeVertexNormals();
    const o = new THREE.Mesh(g, m.mesa); o.position.set(x, -5, z); scene.add(o);
  }
}

// ---------- per-track build ----------
export function buildTrack(T) {
  const m = mats(), pr = props();
  setRoad(T);
  const grp = new THREE.Group(), anim = { flags: [], haze: [], windFlags: [] };
  const own = []; // geometries to dispose
  const add = (geo, mat, cast = true, parent = grp) => { const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; parent.add(o); if (!(P ? Object.values(P) : []).includes(geo)) own.push(geo); return o; };
  const gs = T.gorges.slice().sort((a, b) => b.z - a.z);

  // plateau pieces between gorges
  const bounds = [];
  let top = x => T.z0;
  for (const G of gs) { const t = top; bounds.push([t, x => nearEdge(G, x)]); top = x => farEdge(G, x); }
  bounds.push([top, x => T.z1]);
  for (const [fa, fb] of bounds) {
    const len = fa(0) - fb(0), nc = Math.max(1, Math.round(len / 70));
    for (let c = 0; c < nc; c++) {
      const ca = x => { const za = fa(x), zb = fb(x); return za + (zb - za) * c / nc; }, cb = x => { const za = fa(x), zb = fb(x); return za + (zb - za) * (c + 1) / nc; };
      const nz = Math.max(4, Math.round(len / nc / 1.7));
      const o = add(faceTo(grid(140, nz, (u, v) => { const x = xmap(u), za = ca(x), zb = cb(x), z = za + (zb - za) * v; return [x, terrainH(T, x, z), z]; }), V3(0, 1, 0)), m.ground);
      o.userData.anim = 1; // keep chunks separate so they cull
    }
  }
  // gorges: walls, floor, river, dust haze
  for (const G of gs) {
    const wall = (far) => faceTo(grid(110, 30, (u, v0) => { const v = 1 - Math.pow(1 - v0, 2.4);
      const x = xmap(u), ze = far ? farEdge(G, x) : nearEdge(G, x), top = terrainH(T, x, ze), y = G_FLOOR - 2 + (top - G_FLOOR + 2) * v;
      const rec = (2.2 * fbm2(x * 0.12 + (far ? 9 : 0), y * 0.09) + 1.2 * fbm2(x * 0.5, y * 0.4 + (far ? 4 : 0))) * (1 - Math.pow(v, 6)) + (v < 0.12 ? (0.12 - v) * -18 : 0);
      return [x, y, far ? ze - rec : ze + rec];
    }), V3(0, 0, far ? 1 : -1));
    // darken by depth below each wall's own lip (vertex colours): a lit rim line, then the shadowed drop
    const shade = (g, far) => { const p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), top = terrainH(T, x, far ? farEdge(G, x) - 0.5 : nearEdge(G, x) + 0.5), d = top - p.getY(i);
        const t = Math.min(1, Math.max(0, (d - 0.05) / 1.5)), k = 0.06 + 0.94 * Math.pow(1 - t * t * (3 - 2 * t), 1.4);
        c[i * 3] = k; c[i * 3 + 1] = k * (0.8 + 0.2 * k); c[i * 3 + 2] = k * (0.72 + 0.28 * k); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    add(shade(wall(false), false), m.wall); add(shade(wall(true), true), m.wall);
    const zc = (G.z + G.zf) / 2;
    add(faceTo(grid(100, 24, (u, v) => { const x = xmap(u), z = G.z + 4 - v * (G.w + 8); return [x, G_FLOOR - 0.5 + 2.4 * fbm2(x * 0.1, z * 0.2) + Math.abs(z - zc) * 0.3, z]; }), V3(0, 1, 0)), m.floor, false);
    const rv = add(new THREE.PlaneGeometry(260, 5, 1, 1).rotateX(-Math.PI / 2), m.river, false); rv.position.set(0, G_FLOOR + 0.4, zc);
    // haze: warm falling dust near the top, dark depth lower down
    for (let i = 0; i < 16; i++) {
      const deep = i < 6, s = new THREE.Sprite(deep ? m.hazeDeep : m.haze);
      const sz = deep ? rr(26, 40) : rr(10, 20);
      s.scale.set(sz, sz * 0.7, 1);
      const y = deep ? rr(-34, -20) : rr(-16, -4);
      s.position.set(rr(-45, 45), y, zc + rr(-G.w * 0.35, G.w * 0.35));
      s.renderOrder = 3; grp.add(s);
      anim.haze.push({ s, y0: y, ph: rnd() * 6.3, sp: rr(0.3, 0.8), deep });
    }
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(m.hazeRim), sz = rr(10, 18); s.scale.set(sz * 1.6, sz * 0.8, 1);
      const y = rr(-9, -3); s.position.set(rr(-24, 24), y, zc + rr(-G.w * 0.3, G.w * 0.3)); s.renderOrder = 4; grp.add(s);
      anim.haze.push({ s, y0: y, ph: rnd() * 6.3, sp: rr(0.2, 0.5), rim: true });
    }
  }
  // boxes: ramps, landing decks, bridges
  const deck = (b) => {
    const L = b.z0 - b.z1, n = Math.round(L / 0.29), W = b.w;
    const im = new THREE.InstancedMesh(pr.plank, m.wood, n * 2); im.castShadow = im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); let k = 0;
    for (let i = 0; i < n; i++) for (const half of [-1, 1]) {
      const z = b.z0 - (i + 0.5) / n * L, y = boxY(b, b.x, z), y2 = boxY(b, b.x, Math.max(b.z1, z - 0.05)) ?? y, slope = (y2 - y) / 0.05;
      q.setFromAxisAngle(V3(1, 0, 0), Math.atan(slope));
      m4.compose(V3(b.x + half * W / 4 + (rnd() - 0.5) * 0.03, y - 0.04, z), q, V3(W / 2 - 0.02, 1, 1));
      im.setMatrixAt(k, m4); c.setHSL(0.07 + rr(-0.012, 0.012), rr(0.18, 0.32), rr(0.55, 0.78)); im.setColorAt(k++, c);
    }
    grp.add(im);
    return im;
  };
  for (const b of T.boxes) {
    if (b.kind === 'flat' && b.mat === 'stone') {
      // natural sandstone bridge: slab with an arched belly and two rock legs
      const L = b.z0 - b.z1, sh = new THREE.Shape(), hw = b.w / 2;
      sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(hw + 0.6, -2.2); sh.quadraticCurveTo(hw + 1.2, -5.5, 0, -6.5); sh.quadraticCurveTo(-hw - 1.2, -5.5, -hw - 0.6, -2.2); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false, steps: Math.round(L), curveSegments: 10 });
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < -0.3) { p.setX(i, x * (1 + 0.25 * fbm2(z * 0.2, y * 0.3))); p.setY(i, y * (1 + 0.6 * Math.pow(Math.abs(z / L - 0.5) * 2, 3)) - 1.5 * fbm2(z * 0.15, x)); } }
      g.computeVertexNormals();
      const o = add(g, m.stone); o.position.set(b.x, b.base + b.h1 * 0.5, b.z1); o.rotation.x = -Math.atan(b.h1 / L) * 0.8;
      for (const t of [0.3, 0.72]) { const leg = add(new THREE.CylinderGeometry(2.2, 4.2, 46, 14, 6), m.stone); leg.position.set(b.x + rr(-0.5, 0.5), G_FLOOR + 17, b.z0 - L * t); }
    } else if (b.kind === 'flat') {
      deck(b);
      const L = b.z0 - b.z1;
      for (const sx of [-1, 1]) {
        { const r = add(new RoundedBoxGeometry(0.12, 0.12, L, 1, 0.03), m.wood); r.position.set(b.x + sx * (b.w / 2 + 0.05), b.base + b.h1 * 0.5 + 0.95, (b.z0 + b.z1) / 2); r.rotation.x = Math.atan(b.h1 / (L * 0.8)); }
        for (let z = b.z0 - 1; z > b.z1; z -= 4) { add(new THREE.BoxGeometry(0.14, 1.1, 0.14), m.wood).position.set(b.x + sx * (b.w / 2 + 0.05), boxY(b, b.x, z) + 0.45, z); }
      }
      for (let z = b.z0 - 6; z > b.z1 + 4; z -= 12) for (const sx of [-1, 1]) { const tr = add(new THREE.BoxGeometry(0.35, 50, 0.35), m.wood); tr.position.set(b.x + sx * (b.w / 2 - 0.3), boxY(b, b.x, z) - 25.1, z); }
      
    } else {
      deck(b);
      const L = b.z0 - b.z1, yAt = z => boxY(b, b.x, z), N = 24, sh = new THREE.Shape();
      const base = Math.min(yAt(b.z0), yAt(b.z1)) - 0.3;
      sh.moveTo(0, yAt(b.z0) - 0.09); for (let i = 1; i <= N; i++) sh.lineTo(i / N * L, yAt(b.z0 - i / N * L) - 0.09);
      sh.lineTo(L, base); sh.lineTo(0, base); sh.closePath();
      for (const sx of [-1, 1]) {
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
        g.rotateY(Math.PI / 2); // shape x -> -z
        add(g, m.wood).position.set(b.x + sx * (b.w / 2 + 0.05) - 0.08, 0, b.z0);
      }
      for (let i = 1; i < 8; i++) {
        const z = b.z0 - i / 8 * L, y = yAt(z), bb = base + 0.3; if (y - bb < 0.35) continue;
        for (const sx of [-1, 0, 1]) add(new THREE.BoxGeometry(0.2, y - bb, 0.2), m.wood).position.set(b.x + sx * (b.w / 2 - 0.25), bb + (y - bb) / 2 - 0.1, z);
        add(new THREE.BoxGeometry(b.w - 0.2, 0.14, 0.1), m.wood).position.set(b.x, bb + (y - bb) * 0.45, z + 0.12);
      }
      if (b.kind === 'ramp') {
        const lip = add(new RoundedBoxGeometry(b.w + 0.3, 0.12, 0.32, 2, 0.03), m.steel); lip.position.set(b.x, b.base + b.h1 - 0.02, b.z1 - 0.05); lip.rotation.x = Math.atan(b.h1 * 1.75 / b.L);
        for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(b.w / 8 - 0.03, 0.5, 0.04), i % 2 ? m.paintW : m.paintO, false).position.set(b.x - b.w / 2 + (i + 0.5) * b.w / 8, b.base + b.h1 - 0.36, b.z1 - 0.14);
        // orange edge stripes on the deck sides
        for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.14, 0.04, 2.0), m.paintO, false).position.set(b.x + sx * (b.w / 2 - 0.12), b.base + b.h1 - 0.25, b.z1 + 1.0);
      } else {
        const berm = add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.berm);
        berm.scale.set(b.w * 0.48, Math.max(0.3, b.h0 * 0.96), L * 0.5); berm.position.set(b.x, b.base, (b.z0 + b.z1) / 2 - 0.3);
      }
    }
  }
  // flags at every ramp lip and landing (teal in wind gorges so the wind reads)
  for (const J of T.jumps) {
    const wind = !!J.G.wind, spots = [];
    for (const r of J.ramps) spots.push([r.x - r.w / 2 - 0.7, r.z1 + 0.5], [r.x + r.w / 2 + 0.7, r.z1 + 0.5]);
    spots.push([J.land.x - J.land.w / 2 - 0.8, J.land.z0 - 1.2], [J.land.x + J.land.w / 2 + 0.8, J.land.z0 - 1.2]);
    for (const [x, z] of spots) {
      if (inGorge(T, x, z)) continue;
      const yb = terrainH(T, x, z) - 0.2;
      add(pr.poleG, m.pole).position.set(x, yb + 2.6, z);
      const f = add(pr.flagG, wind ? m.flagT : m.flag, false); f.position.set(x, yb + 5.1, z); f.userData.anim = 1;
      anim.flags.push({ f, G: J.G, ph: rnd() * 6 });
    }
  }
  // finish arch
  {
    const z = T.finishZ, c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
    for (let i = 0; i < 32; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f2ede2'; g.fillRect(i * 16, j * 16, 16, 16); }
    g.fillStyle = '#f08a3c'; g.fillRect(120, 14, 272, 68); g.fillStyle = '#1a1a1a'; g.font = '900 54px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINISH', 256, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const bm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide });
    const x0 = pathX(T, 0, z) || 0;
    const by = T.base(z);
    add(new THREE.PlaneGeometry(10, 1.9), bm).position.set(x0, by + 5.4, z);
    for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.16, 0.2, 6.6, 12), m.steel).position.set(x0 + sx * 5.1, by + 3.2, z);
    anim.finishMat = bm;
  }
  // marker posts along the main path (not in gorges)
  for (let z = T.z0 - 40; z > T.finishZ - 20; z -= 9) for (const sx of [-1, 1]) {
    const px = pathX(T, 0, z); if (isNaN(px)) continue;
    const x = px + sx * (5.6 + rnd() * 0.4);
    if (inGorge(T, x, z) || T.boxes.some(b => Math.abs(z - (b.z0 + b.z1) / 2) < (b.z0 - b.z1) / 2 + 3)) continue;
    if (T.gorges.some(G => z < G.z + 3 && z > G.zf - 3)) continue;
    const y = terrainH(T, x, z);
    const p = add(pr.post, m.wood); p.position.set(x, y + 0.5, z); p.rotation.set(rr(-0.05, 0.05), rnd() * 3, rr(-0.06, 0.06));
    add(pr.refl, m.refl, false).position.set(x, y + 0.88, z + 0.09);
  }
  // scatter helpers
  const onRoad = (x, z, pad) => T.paths.some(p => { const i = Math.round((T.z0 - z) / 0.5); const px = p.xs[Math.max(0, Math.min(T.N - 1, i))]; return !isNaN(px) && Math.abs(x - px) < pad; });
  const nearGorge = (z, pad) => T.gorges.some(G => z < G.z + pad && z > G.zf - pad);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  // boulders
  const rockI = new THREE.InstancedMesh(pr.rock, m.boulder, 240); rockI.castShadow = rockI.receiveShadow = true;
  let k = 0, guard = 0;
  while (k < 240 && guard++ < 6000) {
    const z = rr(T.z0 - 10, T.finishZ - 60), side = rnd() < 0.5 ? -1 : 1, x = rr(-30, 30), s = Math.pow(rnd(), 3) * 1.6 + 0.15;
    if (onRoad(x, z, 5.2 + s) || nearGorge(z, 2) || inGorge(T, x, z)) continue;
    e.set(rr(-0.3, 0.3), rnd() * 6.3, rr(-0.3, 0.3)); q.setFromEuler(e);
    m4.compose(V3(x, terrainH(T, x, z) + s * 0.1, z), q, V3(s * rr(0.8, 1.4), s * rr(0.7, 1.1), s * rr(0.8, 1.3))); rockI.setMatrixAt(k++, m4);
  }
  rockI.count = k; grp.add(rockI);
  // pebbles: sand to dusty red, half buried, a few clusters
  const peb = new THREE.InstancedMesh(pr.peb, m.pebble, 260); peb.receiveShadow = true; peb.castShadow = false;
  k = 0; guard = 0;
  while (k < 260 && guard++ < 5000) {
    const z = rr(T.z0 - 20, T.finishZ - 20), px = pathX(T, 0, z); if (isNaN(px)) continue;
    const x = px + rr(-5.8, 5.8);
    if (inGorge(T, x, z) || T.boxes.some(b => boxY(b, x, z) !== null)) continue;
    const near = Math.abs(Math.abs(x - px) - 1.08) < 0.4; if (near && rnd() < 0.9) continue;
    const n = rnd() < 0.3 ? 3 : 1;
    for (let c = 0; c < n && k < 260; c++) {
      const cx = x + rr(-0.4, 0.4) * (n > 1), cz = z + rr(-0.4, 0.4) * (n > 1), s = Math.pow(rnd(), 2.2) * 0.16 + 0.03;
      e.set(rnd() * 3, rnd() * 6.3, rnd() * 3); q.setFromEuler(e);
      m4.compose(V3(cx, terrainH(T, cx, cz) - s * 0.35, cz), q, V3(s * rr(0.8, 1.3), s * rr(0.5, 0.8), s * rr(0.8, 1.3))); peb.setMatrixAt(k, m4);
      const red = rnd(); col.setRGB(0.78 - red * 0.2, 0.6 - red * 0.25, 0.45 - red * 0.2); peb.setColorAt(k++, col);
    }
  }
  peb.count = k; grp.add(peb);
  // cacti + shrubs
  const cact = new THREE.InstancedMesh(pr.cact, m.cact, 26); cact.castShadow = cact.receiveShadow = true;
  k = 0; guard = 0;
  while (k < 26 && guard++ < 3000) {
    const z = rr(T.z0 - 10, T.finishZ - 40), x = (rnd() < 0.5 ? -1 : 1) * rr(7.5, 16) + (pathX(T, 0, z) || 0);
    if (onRoad(x, z, 6.5) || nearGorge(z, 4) || inGorge(T, x, z)) continue;
    e.set(rr(-0.05, 0.05), rnd() * 6.3, rr(-0.05, 0.05)); q.setFromEuler(e); const s = rr(0.75, 1.15);
    m4.compose(V3(x, terrainH(T, x, z) - 0.1, z), q, V3(s, s * rr(0.85, 1.15), s)); cact.setMatrixAt(k++, m4);
  }
  cact.count = k; grp.add(cact);
  const shr = new THREE.InstancedMesh(pr.shrub, m.shrub, 140); shr.castShadow = false; shr.receiveShadow = true;
  k = 0; guard = 0;
  while (k < 140 && guard++ < 4000) {
    const z = rr(T.z0 - 10, T.finishZ - 40), x = rr(-28, 28);
    if (onRoad(x, z, 5.0) || nearGorge(z, 3) || inGorge(T, x, z)) continue;
    const s = rr(0.3, 0.75); e.set(0, rnd() * 6.3, 0); q.setFromEuler(e);
    m4.compose(V3(x, terrainH(T, x, z), z), q, V3(s * rr(0.9, 1.5), s * rr(0.6, 0.9), s * rr(0.9, 1.4))); shr.setMatrixAt(k, m4);
    col.setHSL(rr(0.13, 0.2), rr(0.18, 0.32), rr(0.36, 0.5)); shr.setColorAt(k++, col);
  }
  shr.count = k; grp.add(shr);

  mergeStatic(grp);
  grp.userData.dispose = () => { own.forEach(o => o && o.isMaterial && o.dispose()); grp.traverse(o => { if (o.isMesh && !(P ? Object.values(P) : []).includes(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); };
  return { grp, anim };
}

// merge plain static meshes that share a material (keeps draw calls low); animated ones (flags) stay separate
export function mergeStatic(grp) {
  const keep = new Set(); grp.updateMatrixWorld(true);
  const groups = new Map();
  for (const o of grp.children) {
    if (!o.isMesh || o.isInstancedMesh || o.userData.anim) continue;
    const g = o.geometry, key = o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 1 : 0) + '|' + o.castShadow;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { o.updateMatrix(); const g = o.geometry.clone(); g.applyMatrix4(o.matrix); for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k]; return g; });
    const mg = mergeGeometries(geos, false); if (!mg) continue;
    geos.forEach(g => g.dispose());
    const m = new THREE.Mesh(mg, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true;
    for (const o of list) { grp.remove(o); if (!(P ? Object.values(P) : []).includes(o.geometry)) o.geometry.dispose(); }
    grp.add(m);
  }
}

// per-frame scenery animation (flags, haze)
export function animateTrack(anim, t, windFn) {
  for (const f of anim.flags) {
    const w = windFn(f.G);
    const base = w !== 0 ? (w > 0 ? 0 : Math.PI) : -Math.PI / 2 + 0.6;
    f.f.rotation.y = base + Math.sin(t * (3 + Math.abs(w)) + f.ph) * (w !== 0 ? 0.25 : 0.35);
  }
  for (const h of anim.haze) {
    h.s.position.y = h.rim ? h.y0 + Math.sin(t * h.sp + h.ph) * 1.2 : h.y0 - ((t * h.sp + h.ph * 3) % 8);
    h.s.material.rotation = 0;
  }
}
