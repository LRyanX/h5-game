// The hero car, v2: a creased coupe. Each station's cross-section is a set of panels
// (sill, side, shoulder, hood/deck) built as separate strips so the shoulder line,
// hood/fender creases, flat fascias and deck edge stay crisp. Wheel arches are cut
// exactly along the arch curve. Car space: +z forward, +y up, origin on the ground.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tyreBump, carbonTexture, grilleTexture } from './tex.js';

function curve1(keys) {
  const n = keys.length;
  const m = keys.map((k, i) => {
    if (i === 0) return (keys[1][1] - k[1]) / (keys[1][0] - k[0]);
    if (i === n - 1) return (k[1] - keys[i - 1][1]) / (k[0] - keys[i - 1][0]);
    const d0 = (k[1] - keys[i - 1][1]) / (k[0] - keys[i - 1][0]), d1 = (keys[i + 1][1] - k[1]) / (keys[i + 1][0] - k[0]);
    return d0 * d1 <= 0 ? 0 : (d0 + d1) / 2;
  });
  return z => {
    if (z <= keys[0][0]) return keys[0][1];
    if (z >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (z > keys[i + 1][0]) i++;
    const [z0, v0] = keys[i], [z1, v1] = keys[i + 1], h = z1 - z0, t = (z - z0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * h * m[i + 1];
  };
}

export const WHEEL = { zf: 1.33, zr: -1.30, x: 0.775, r: 0.345, w: 0.255 };
const ARCH_R = 0.425, ARCH_CY = WHEEL.r;
const Z0 = -2.2, Z1 = 2.24;
const botF = curve1([[-2.2, 0.31], [-1.95, 0.21], [-1.7, 0.19], [1.7, 0.19], [2.0, 0.21], [2.24, 0.25]]);
const hwF = curve1([[-2.2, 0.875], [-2.0, 0.935], [-1.3, 0.965], [-0.7, 0.925], [0.2, 0.9], [0.8, 0.915], [1.33, 0.95], [1.85, 0.905], [2.08, 0.83], [2.24, 0.70]]);
const waistF = curve1([[-2.2, 0.6], [-1.3, 0.56], [0, 0.52], [1.6, 0.52], [2.24, 0.42]]);
const shoulderF = curve1([[-2.2, 0.865], [-1.3, 0.9], [-0.5, 0.845], [0.5, 0.80], [1.3, 0.83], [1.95, 0.70], [2.24, 0.55]]);
const fenderF = curve1([[-2.2, 0.885], [-1.3, 0.935], [-0.5, 0.875], [0.5, 0.83], [1.3, 0.865], [1.95, 0.715], [2.24, 0.565]]);
const fxF = curve1([[-2.2, 0.5], [-1.3, 0.6], [0, 0.58], [1.3, 0.6], [2.24, 0.42]]); // x of the hood/deck crease
const hoodF = curve1([[-2.2, 0.895], [-2.0, 0.885], [-1.3, 0.88], [-0.5, 0.86], [0.5, 0.80], [1.3, 0.78], [1.95, 0.66], [2.24, 0.53]]);

function archY(z) {
  let y = 0;
  for (const wz of [WHEEL.zf, WHEEL.zr]) { const d = z - wz; if (Math.abs(d) < ARCH_R) y = Math.max(y, ARCH_CY + Math.sqrt(ARCH_R * ARCH_R - d * d)); }
  return y;
}
const chaikin = (pts, it) => {
  for (let k = 0; k < it; k++) {
    const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
    o.push(pts[pts.length - 1]); pts = o;
  }
  return pts;
};
// right-half cross-section as panels [bottom, sill, side, shoulder, hood]
export function section(z) {
  const hw = hwF(z), bot = botF(z), ay = archY(z), inArch = ay > 0;
  const Ly = Math.max(bot + 0.15, ay), Wy = Math.max(waistF(z), Ly + 0.012);
  const Sy = Math.max(shoulderF(z), Wy + 0.03), Fy = Math.max(fenderF(z), Sy + 0.005), Hy = hoodF(z), fx = fxF(z) * hw / 0.92;
  const R0 = inArch ? [hw - 0.012, Ly] : [hw - 0.06, bot];
  const L = [hw - 0.012, Ly], W = [hw, Wy], S = [hw - 0.035, Sy], F = [fx, Fy], H = [0, Hy];
  const bottom = [[0, bot], [inArch ? 0.4 : R0[0], bot]];
  const sill = [R0, L];
  const side = chaikin([L, [hw - 0.002, (Ly + Wy) / 2], W, [hw - 0.006, Wy + (Sy - Wy) * 0.6], S], 2);
  const shoulder = chaikin([S, [(S[0] + F[0]) / 2, (Sy + Fy) / 2 + 0.006], F], 2);
  const hood = chaikin([F, [fx * 0.5, Hy + (Fy - Hy) * 0.3 + 0.006], H], 2);
  return { bottom, sill, side, shoulder, hood, hw, bot, Hy };
}
// height of the upper surface (shoulder + hood panels) at |x|
export function topY(z, x) {
  const s = section(z), pts = [...s.shoulder, ...s.hood.slice(1)];
  x = Math.abs(x);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if ((x <= a[0] && x >= b[0])) { const t = (a[0] - x) / ((a[0] - b[0]) || 1); return a[1] + (b[1] - a[1]) * t; } }
  return x > pts[0][0] ? pts[0][1] : pts[pts.length - 1][1];
}

// strip builder: stations along z, a 2D polyline per station, mirrored to the left side
function strips(zs, polyAt, groupAt, mats) {
  const pos = [], idx = [], groups = mats.map(() => []);
  for (const side of [1, -1]) {
    const first = polyAt(zs[0]).length, base = pos.length / 3;
    zs.forEach(z => polyAt(z).forEach(p => pos.push(side * p[0], p[1], z)));
    for (let i = 0; i < zs.length - 1; i++) {
      const g = groupAt((zs[i] + zs[i + 1]) / 2);
      if (g < 0) continue;
      for (let j = 0; j < first - 1; j++) {
        const a = base + i * first + j, b = a + 1, c = a + first, d = c + 1;
        if (side > 0) groups[g].push(a, b, c, b, d, c); else groups[g].push(a, c, b, b, c, d);
      }
    }
  }
  return { pos, groups };
}
function assemble(parts, nMat) {
  const pos = [], groups = Array.from({ length: nMat }, () => []);
  for (const p of parts) { const off = pos.length / 3; pos.push(...p.pos); p.groups.forEach((g, gi) => g.forEach(k => groups[gi].push(k + off))); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 2, pos[i + 2] * 2); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const idx = []; let start = 0;
  groups.forEach((g, gi) => { if (g.length) { geo.addGroup(start, g.length, gi); start += g.length; idx.push(...g); } });
  geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
// flat fascia cap from the full section outline at z (dir = outward z sign)
function capPart(z, dir, inset, group) {
  const s = section(z), right = [...s.bottom, ...s.sill.slice(1), ...s.side.slice(1), ...s.shoulder.slice(1), ...s.hood.slice(1)];
  const ring = [...right.map(p => [p[0] * inset, p[1]]), ...right.slice(0, -1).reverse().map(p => [-p[0] * inset, p[1]])];
  const cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const pos = [0, cy, z], idx = [];
  ring.forEach(p => pos.push(p[0], p[1], z));
  for (let i = 0; i < ring.length; i++) { const a = 1 + i, b = 1 + (i + 1) % ring.length; if (dir > 0) idx.push(0, a, b); else idx.push(0, b, a); }
  const groups = []; groups[group] = idx; for (let i = 0; i < group; i++) groups[i] = groups[i] || [];
  return { pos, groups, ring };
}

function patch(na, nb, fn, normalOff = 0.004) {
  const g = new THREE.PlaneGeometry(1, 1, na, nb), p = g.attributes.position, uv = g.attributes.uv, V = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { fn(uv.getX(i), uv.getY(i), V); p.setXYZ(i, V.x, V.y, V.z); }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * normalOff, p.getY(i) + n.getY(i) * normalOff, p.getZ(i) + n.getZ(i) * normalOff);
  return g;
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

export function buildCar({ paintColor = '#e2470c', caliperColor = '#fcbf49' } = {}) {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: paintColor, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 }),
    trim: new THREE.MeshPhysicalMaterial({ color: '#141518', metalness: 0, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    gloss: new THREE.MeshPhysicalMaterial({ color: '#0a0b0d', metalness: 0.2, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#121a22', metalness: 0.1, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.0 }),
    carbon: new THREE.MeshPhysicalMaterial({ map: carbonTexture(), color: '#ffffff', metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }),
    grille: new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.6, metalness: 0.2 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: '#e6e8ea', metalness: 1, roughness: 0.12 }),
    gap: new THREE.MeshBasicMaterial({ color: '#1a0802' }),
    rubber: new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.86, metalness: 0, bumpMap: tyreBump(), bumpScale: 2.2 }),
    rim: new THREE.MeshPhysicalMaterial({ color: '#2b2e33', metalness: 0.9, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    rimLip: new THREE.MeshPhysicalMaterial({ color: '#d9dde2', metalness: 1, roughness: 0.18 }),
    disc: new THREE.MeshStandardMaterial({ color: '#8d8f92', metalness: 0.85, roughness: 0.42 }),
    caliper: new THREE.MeshPhysicalMaterial({ color: caliperColor, metalness: 0.1, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }),
    dark: new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.95, side: THREE.DoubleSide })
  };
  const tag = m => { m.castShadow = true; m.receiveShadow = true; return m; };

  // ---- body panels ----
  const NZ = 160, zs = []; for (let i = 0; i <= NZ; i++) { const t = i / NZ; zs.push(Z0 + (Z1 - Z0) * (0.5 - 0.5 * Math.cos(Math.PI * t))); }
  // include exact arch ends so the cut edge is clean
  for (const wz of [WHEEL.zf, WHEEL.zr]) for (const d of [-ARCH_R, ARCH_R]) { zs.push(wz + d - 0.0005, wz + d + 0.0005); }
  zs.sort((a, b) => a - b);
  const all = () => 0;
  const parts = [
    strips(zs, z => section(z).bottom, z => archY(z) > 0 ? -1 : 1, [0, 0]),
    strips(zs, z => section(z).sill, z => archY(z) > 0 ? -1 : 1, [0, 0]),
    strips(zs, z => section(z).side, all, [0, 0]),
    strips(zs, z => section(z).shoulder, all, [0, 0]),
    strips(zs, z => section(z).hood, all, [0, 0]),
  ];
  const tailCap = capPart(Z0, -1, 1, 0), noseCap = capPart(Z1, 1, 1, 0);
  parts.push(tailCap, noseCap);
  body.add(tag(new THREE.Mesh(assemble(parts, 2), [M.paint, M.trim])));

  // wheel wells: half tunnels recessed just inside the cut edge + inner wall
  const wellWall = new THREE.CircleGeometry(ARCH_R, 24, 0, Math.PI);
  for (const wz of [WHEEL.zf, WHEEL.zr]) for (const sd of [1, -1]) {
    const x1 = hwF(wz) - 0.02, x0 = 0.4, len = x1 - x0;
    const tg = new THREE.CylinderGeometry(ARCH_R - 0.004, ARCH_R - 0.004, len, 36, 1, true, 0, Math.PI); tg.rotateZ(Math.PI / 2);
    const t = new THREE.Mesh(tg, M.dark); t.position.set(sd * (x0 + len / 2), ARCH_CY, wz); body.add(t);
    const w = new THREE.Mesh(wellWall, M.dark); w.rotation.y = Math.PI / 2; w.position.set(sd * x0, ARCH_CY, wz); body.add(w);
  }

  // ---- glasshouse: side glass + roof panels with a crisp roof-edge crease ----
  const cabH = curve1([[-1.9, 0], [-1.45, 0.15], [-1.0, 0.31], [-0.6, 0.39], [-0.3, 0.395], [0.0, 0.33], [0.3, 0.18], [0.66, 0]]);
  const CZ0 = -1.9, CZ1 = 0.66;
  const cab = z => {
    const hw = hwF(z), xb = hw * 0.79, yb = topY(z, xb) - 0.015, h = cabH(z), Hy = hoodF(z);
    const xt = Math.min(xb - 0.04, 0.6), yt = Math.max(yb + 0.002, Hy + h - 0.045), yc = Math.max(yt + 0.001, Hy + h);
    return { B: [xb, yb], T: [xt, yt], C: [0, yc] };
  };
  const czs = []; for (let i = 0; i <= 90; i++) czs.push(CZ0 + (CZ1 - CZ0) * i / 90);
  const GLASS_F = 0.02, GLASS_R = -0.98;
  const cabParts = [
    strips(czs, z => { const c = cab(z); return [c.B, [c.B[0] * 0.5 + c.T[0] * 0.5 + 0.006, (c.B[1] + c.T[1]) / 2], c.T]; }, z => (z < 0.45 && z > -1.08) ? 2 : 0, [0, 0, 0]),
    strips(czs, z => { const c = cab(z); return chaikin([c.T, [c.T[0] * 0.5, c.C[1] - 0.006], c.C], 2); }, z => (z > GLASS_F || z < GLASS_R) ? 2 : 0, [0, 0, 0]),
  ];
  body.add(tag(new THREE.Mesh(assemble(cabParts, 3), [M.paint, M.trim, M.glass])));
  // window surround: chrome belt line + black frame on the roof edge over the side glass
  const lineTube = (pts, r, mat) => body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, r, 5, false), mat));
  for (const sd of [1, -1]) {
    const belt = [], top = [], aP = [];
    for (let i = 0; i <= 20; i++) { const z = 0.45 - i * (0.45 + 1.08) / 20, c = cab(z); belt.push(new THREE.Vector3(sd * (c.B[0] + 0.004), c.B[1] + 0.006, z)); top.push(new THREE.Vector3(sd * (c.T[0] + 0.006), c.T[1] - 0.004, z)); }
    lineTube(belt, 0.008, M.chrome); lineTube(top, 0.012, M.gloss);
    // A-pillar and C-pillar edges
    lineTube([0, 1, 2, 3, 4].map(k => { const z = 0.45 - k * 0.0; const c = cab(0.45); const t = k / 4; return new THREE.Vector3(sd * (c.B[0] + (c.T[0] - c.B[0]) * t + 0.006), c.B[1] + (c.T[1] - c.B[1]) * t, 0.45); }), 0.012, M.gloss);
    lineTube([0, 1, 2, 3, 4].map(k => { const c = cab(-1.08); const t = k / 4; return new THREE.Vector3(sd * (c.B[0] + (c.T[0] - c.B[0]) * t + 0.006), c.B[1] + (c.T[1] - c.B[1]) * t, -1.08); }), 0.012, M.gloss);
  }
  // windscreen / rear window black surround
  for (const zz of [GLASS_F, GLASS_R]) { const pts = []; for (let i = 0; i <= 16; i++) { const c = cab(zz), t = i / 16, x = c.T[0] * (2 * t - 1); pts.push(new THREE.Vector3(x, (Math.abs(x) > c.T[0] * 0.5 ? c.T[1] + (c.C[1] - c.T[1]) * (1 - Math.abs(x) / c.T[0]) * 1.6 : c.C[1]) + 0.004, zz)); } lineTube(pts, 0.012, M.gloss); }

  // rear window: sky-gradient reflection streak + faint interior silhouette (decal just above the glass)
  {
    const rw = canvasTex(256, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      // faint cabin: two headrests + rear deck shelf
      g.fillStyle = 'rgba(70,64,60,0.55)';
      for (const cx of [0.3, 0.7]) { rr(g, w * cx - 22, h * 0.2, 44, 40, 14); g.fill(); }
      g.fillStyle = 'rgba(40,36,34,0.5)'; g.fillRect(0, 0, w, h * 0.14);
      // diagonal sky reflection streaks (warm horizon to blue)
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(120,150,200,0)'); gr.addColorStop(0.3, 'rgba(150,175,215,0.55)'); gr.addColorStop(0.42, 'rgba(255,200,140,0.6)'); gr.addColorStop(0.5, 'rgba(255,220,170,0)'); gr.addColorStop(1, 'rgba(255,220,170,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(w * 0.05, 0); g.lineTo(w * 0.55, 0); g.lineTo(w * 0.3, h); g.lineTo(w * -0.2, h); g.fill();
      g.fillStyle = 'rgba(200,215,235,0.28)'; g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w * 0.7, 0); g.lineTo(w * 0.5, h); g.lineTo(w * 0.42, h); g.fill();
    });
    const rwMat = new THREE.MeshBasicMaterial({ map: rw, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const g = patch(16, 10, (u, v, V) => { const z = -1.06 - 0.66 * v, c = cab(z), x = c.T[0] * 0.92 * (2 * u - 1), t = Math.abs(x) / c.T[0]; V.set(x, c.C[1] - (c.C[1] - c.T[1]) * t * t, z); }, 0.008);
    body.add(new THREE.Mesh(g, rwMat));
  }

  // ---- crisp panel gaps ----
  const gap = pts => lineTube(pts.map(p => new THREE.Vector3(...p)), 0.0045, M.gap);
  for (const sd of [1, -1]) {
    // hood shut line follows the fender crease, then across the nose
    const hl = []; for (let i = 0; i <= 14; i++) { const z = 0.72 + i * (2.06 - 0.72) / 14, s = section(z); hl.push([sd * (s.hood[0][0] - 0.012), s.hood[0][1] - 0.004 + 0.0045, z]); }
    gap(hl);
    // door: front, bottom, rear
    const zf = 0.82, zr = -0.62, yl = 0.36, d = [];
    const sideAt = (z, y) => { const s = section(z); let best = s.side[0]; for (const p of s.side) if (Math.abs(p[1] - y) < Math.abs(best[1] - y)) best = p; return best[0]; };
    for (let i = 0; i <= 6; i++) { const y = section(zf).side.at(-1)[1] - 0.02 - i * (section(zf).side.at(-1)[1] - 0.02 - yl) / 6; d.push([sd * (sideAt(zf, y) + 0.003), y, zf]); }
    for (let i = 1; i <= 8; i++) { const z = zf - i * (zf - zr) / 8; d.push([sd * (sideAt(z, yl) + 0.003), yl, z]); }
    for (let i = 1; i <= 6; i++) { const y = yl + i * (section(zr).side.at(-1)[1] - 0.02 - yl) / 6; d.push([sd * (sideAt(zr, y) + 0.003), y, zr]); }
    gap(d);
  }
  { const pts = []; for (let i = 0; i <= 16; i++) { const x = -0.62 + 1.24 * i / 16; pts.push([x, topY(2.06, x) + 0.0045, 2.06]); } gap(pts); }
  { const pts = []; for (let i = 0; i <= 16; i++) { const x = -0.7 + 1.4 * i / 16; pts.push([x, topY(-1.98, x) + 0.0045, -1.98]); } gap(pts); }

  // ---- headlights on the hood corners ----
  const hlDraw = emissive => (g, w, h) => {
    g.fillStyle = emissive ? '#000' : 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.moveTo(w * 0.02, h * 0.15); g.lineTo(w * 0.96, h * 0.04); g.quadraticCurveTo(w * 0.99, h * 0.5, w * 0.9, h * 0.9); g.lineTo(w * 0.25, h * 0.96); g.quadraticCurveTo(w * 0.04, h * 0.7, w * 0.02, h * 0.15); g.closePath();
    if (!emissive) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2d33'); gr.addColorStop(1, '#0c0d10'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#c9cdd3'; g.lineWidth = 3; g.stroke(); }
    g.clip();
    // projector lenses
    for (const cx of [0.42, 0.66]) {
      const r = h * 0.28, x = w * cx, y = h * 0.56;
      if (emissive) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fill(); g.fillStyle = '#555'; g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = 2; g.strokeStyle = '#666'; g.stroke(); }
      else { const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); gr.addColorStop(0, '#f4f6f8'); gr.addColorStop(0.5, '#8a9099'); gr.addColorStop(1, '#22252a'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    }
    // DRL blade along the top
    g.strokeStyle = emissive ? '#ffffff' : '#fdf6e8'; g.lineWidth = h * 0.11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(w * 0.1, h * 0.24); g.lineTo(w * 0.9, h * 0.14); g.lineTo(w * 0.86, h * 0.62); g.stroke();
    g.restore();
  };
  const hlMat = new THREE.MeshPhysicalMaterial({ map: canvasTex(256, 96, hlDraw(false)), emissiveMap: canvasTex(256, 96, hlDraw(true)), emissive: '#fff4e0', emissiveIntensity: 0.75, transparent: true, alphaTest: 0.5, roughness: 0.08, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0 });
  for (const sd of [1, -1]) {
    const g = patch(16, 8, (u, v, V) => { const x = sd * (0.40 + 0.40 * u), z = 1.86 + 0.32 * v; V.set(x, topY(z, x), z); }, 0.006);
    // orient graphic: u across (outboard), v forward
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, sd > 0 ? u : 1 - u, v); }
    body.add(new THREE.Mesh(g, hlMat));
  }
  // front-facing light units: projector pair + DRL blade on the fascia corners
  const drlMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff3dc', emissiveIntensity: 2.4 });
  for (const sd of [1, -1]) {
    const yTop = section(Z1).side.at(-1)[1];
    const hous = tag(new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.075, 0.03, 2, 0.012), M.gloss)); hous.position.set(sd * 0.47, yTop - 0.05, Z1 + 0.006); hous.rotation.z = sd * 0.06; body.add(hous);
    const drl = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.014, 0.012, 1, 0.005), drlMat); drl.position.set(sd * 0.47, yTop - 0.022, Z1 + 0.02); drl.rotation.z = sd * 0.06; body.add(drl);
    for (const k of [0.38, 0.54]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), drlMat); l.position.set(sd * k, yTop - 0.058, Z1 + 0.022); body.add(l); const r = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 20), M.chrome); r.position.copy(l.position); body.add(r); }
  }
  // ---- front fascia: intake, corner vents, sharp carbon splitter ----
  const zN = Z1 + 0.003;
  const intake = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.16), M.grille); intake.position.set(0, 0.36, zN); body.add(intake);
  for (const sd of [1, -1]) { const v = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), M.grille); v.position.set(sd * 0.58, 0.33, zN - 0.0); body.add(v); }
  { const lip = tag(new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.035, 0.03, 2, 0.008), M.gloss)); lip.position.set(0, 0.455, zN + 0.01); body.add(lip); }
  {
    const sh = new THREE.Shape(); const hw = 0.74;
    sh.moveTo(-hw, -0.25); sh.lineTo(hw, -0.25); sh.lineTo(hw + 0.02, 0.0); sh.lineTo(hw - 0.06, 0.06); sh.lineTo(-hw + 0.06, 0.06); sh.lineTo(-hw - 0.02, 0.0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: false }); g.rotateX(Math.PI / 2);
    const sp = tag(new THREE.Mesh(g, M.carbon)); sp.position.set(0, 0.215, Z1 - 0.02); body.add(sp);
  }
  // ---- rear fascia: recessed light bar, plate recess, diffuser, exhausts ----
  const zT = Z0 - 0.003;
  const tlDraw = em => (g, w, h) => {
    g.fillStyle = em ? '#000' : '#1b0303'; g.fillRect(0, 0, w, h);
    g.fillStyle = em ? '#fff' : '#ff3a22';
    g.fillRect(w * 0.03, h * 0.40, w * 0.94, h * 0.2);
    g.lineWidth = h * 0.16; g.strokeStyle = g.fillStyle;
    for (const cx of [0.03, 0.97]) { const dx = cx < 0.5 ? 1 : -1; g.beginPath(); g.moveTo(w * cx + dx * w * 0.09, h * 0.12); g.lineTo(w * cx, h * 0.12); g.lineTo(w * cx, h * 0.88); g.lineTo(w * cx + dx * w * 0.09, h * 0.88); g.stroke(); }
    if (!em) { g.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 60; i++) g.fillRect(w * (0.05 + i * 0.015), h * 0.4, 2, h * 0.2); }
  };
  const tlMat = new THREE.MeshPhysicalMaterial({ map: canvasTex(512, 64, tlDraw(false)), emissiveMap: canvasTex(512, 64, tlDraw(true)), emissive: '#ff1608', emissiveIntensity: 1.3, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  { // recess = black gloss frame proud of the fascia, light panel set back inside it
    const fr = tag(new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.15, 0.05, 2, 0.012), M.gloss)); fr.position.set(0, 0.74, zT - 0.012); body.add(fr);
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.11), tlMat); lp.rotation.y = Math.PI; lp.position.set(0, 0.74, zT - 0.039); body.add(lp);
    const plate = tag(new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.13, 0.02, 2, 0.01), M.gloss)); plate.position.set(0, 0.52, zT - 0.006); body.add(plate);
  }
  {
    const dif = tag(new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.15, 0.36, 2, 0.02), M.carbon)); dif.position.set(0, 0.25, Z0 + 0.12); body.add(dif);
    for (let i = -3; i <= 3; i++) { const f = tag(new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.08, 0.26, 2, 0.005), M.carbon)); f.position.set(i * 0.15, 0.19, Z0 + 0.06); body.add(f); }
    const rl = tag(new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.03, 0.03, 2, 0.01), M.trim)); rl.position.set(0, 0.34, zT - 0.012); body.add(rl);
  }
  for (const sd of [1, -1]) {
    const ex = new THREE.Group();
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 24, 1, true), M.chrome); pipe.rotation.x = Math.PI / 2; ex.add(pipe);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.007, 8, 24), M.chrome); lip.position.z = -0.07; ex.add(lip);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.046, 20), M.dark); inner.position.z = -0.03; inner.rotation.y = Math.PI; ex.add(inner);
    ex.position.set(sd * 0.56, 0.27, Z0 - 0.02); body.add(ex);
  }
  // ---- side: intake behind the door, door handle ----
  for (const sd of [1, -1]) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.34, 0.0); sh.lineTo(0.34, 0.16); sh.quadraticCurveTo(0.12, 0.13, 0, 0);
    const g = new THREE.ShapeGeometry(sh); g.rotateY(sd > 0 ? -Math.PI / 2 : Math.PI / 2);
    const m = new THREE.Mesh(g, M.grille); const z0 = -0.68;
    const xs = Math.max(...section(-0.85).side.map(p => p[0]));
    m.position.set(sd * (xs + 0.004), 0.45, z0 + (sd > 0 ? 0 : -0.34)); if (sd < 0) m.position.z = z0; m.scale.x = 1; body.add(m);
    const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.1, 4, 8), M.chrome); h.rotation.x = Math.PI / 2;
    h.position.set(sd * (Math.max(...section(-0.36).side.map(p => p[0])) - 0.004), 0.7, -0.36); body.add(h);
  }
  // ---- aero mirrors on stalks ----
  for (const sd of [1, -1]) {
    const m = new THREE.Group();
    const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(0.001 + 0.06 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.6) * (1 - 0.15 * t), -0.12 * (1 - t) - 0.0)); }
    prof.push(new THREE.Vector2(0.001, 0));
    const hg = new THREE.LatheGeometry(prof, 24); hg.rotateX(-Math.PI / 2); hg.scale(1.55, 0.75, 1); // teardrop: nose at +z, flat back at z=0
    hg.translate(0, 0, 0.0);
    const housing = tag(new THREE.Mesh(hg, M.paint)); m.add(housing);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.052, 24), M.glass); face.scale.set(1.55, 0.75, 1); face.position.set(0, 0, -0.002); face.rotation.y = Math.PI; m.add(face);
    const stalk = tag(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.022, 0.06, 2, 0.008), M.gloss)); stalk.position.set(-sd * 0.09, -0.05, 0.0); stalk.rotation.z = sd * 0.35; m.add(stalk);
    const c = cab(0.42); m.position.set(sd * (c.B[0] + 0.2), c.B[1] + 0.09, 0.42); m.rotation.y = sd * -0.08; body.add(m);
  }
  // rear wing on swan-neck stands
  {
    const af = new THREE.Shape(); // airfoil in (z, y)
    af.moveTo(0.15, 0); af.bezierCurveTo(0.1, 0.035, -0.05, 0.04, -0.15, 0.012); af.lineTo(-0.15, -0.002); af.bezierCurveTo(-0.05, 0.004, 0.1, -0.012, 0.15, 0);
    const wg = new THREE.ExtrudeGeometry(af, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2, curveSegments: 16 });
    wg.translate(0, 0, -0.75); wg.rotateY(Math.PI / 2);
    const wing = tag(new THREE.Mesh(wg, M.carbon)); wing.position.set(0, 1.13, -1.98); wing.rotation.x = 0.1; body.add(wing);
    for (const sd of [1, -1]) {
      const ep = new THREE.Shape(); ep.moveTo(-0.17, -0.045); ep.lineTo(0.14, -0.02); ep.quadraticCurveTo(0.18, 0.02, 0.13, 0.045); ep.lineTo(-0.15, 0.04); ep.closePath();
      const eg = new THREE.ExtrudeGeometry(ep, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
      eg.rotateY(Math.PI / 2); const e = tag(new THREE.Mesh(eg, M.carbon)); e.position.set(sd * 0.756 - (sd > 0 ? 0 : 0.012), 1.13, -1.98); body.add(e);
      const st = new THREE.Shape(); st.moveTo(0, 0); st.lineTo(0.06, 0); st.quadraticCurveTo(0.06, 0.12, -0.02, 0.24); st.lineTo(-0.06, 0.24); st.quadraticCurveTo(0.02, 0.12, 0, 0);
      const sg = new THREE.ExtrudeGeometry(st, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
      sg.rotateY(Math.PI / 2); const s = tag(new THREE.Mesh(sg, M.trim)); s.position.set(sd * 0.48, topY(-1.92, 0.48) - 0.02, -1.92); body.add(s);
    }
  }
  // ---- wheels ----
  const wheels = [];
  const tyreProfile = [];
  { const R = WHEEL.r, ri = 0.235, hw = WHEEL.w / 2;
    tyreProfile.push(new THREE.Vector2(ri, -hw + 0.02), new THREE.Vector2(ri + 0.02, -hw), new THREE.Vector2(R - 0.035, -hw - 0.004), new THREE.Vector2(R - 0.008, -hw + 0.018), new THREE.Vector2(R, -hw + 0.05), new THREE.Vector2(R, hw - 0.05), new THREE.Vector2(R - 0.008, hw - 0.018), new THREE.Vector2(R - 0.035, hw + 0.004), new THREE.Vector2(ri + 0.02, hw), new THREE.Vector2(ri, hw - 0.02)); }
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 64); tyreGeo.rotateZ(Math.PI / 2);
  const barrelGeo = new THREE.CylinderGeometry(0.232, 0.232, 0.2, 40, 1, true); barrelGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(0.228, 0.011, 8, 48); lipGeo.rotateY(Math.PI / 2);
  const spokeGeo = new RoundedBoxGeometry(0.03, 0.19, 0.026, 2, 0.008); spokeGeo.translate(0, 0.125, 0); spokeGeo.rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.062, 0.07, 0.05, 24); hubGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.012, 20); capGeo.rotateZ(Math.PI / 2);
  const nutGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.02, 6); nutGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.026, 40); discGeo.rotateZ(Math.PI / 2);
  const hatGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.04, 24); hatGeo.rotateZ(Math.PI / 2);
  const calShape = new THREE.Shape(); { const a0 = -0.55, a1 = 0.55; calShape.absarc(0, 0, 0.2, a0, a1, false); calShape.absarc(0, 0, 0.125, a1, a0, true); }
  const calGeo = new THREE.ExtrudeGeometry(calShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 12 });
  calGeo.translate(0, 0, -0.035); calGeo.rotateY(Math.PI / 2);
  for (const [wx, wz, front] of [[1, WHEEL.zf, 1], [-1, WHEEL.zf, 1], [1, WHEEL.zr, 0], [-1, WHEEL.zr, 0]]) {
    const pivot = new THREE.Group(); pivot.position.set(wx * WHEEL.x, WHEEL.r, wz); car.add(pivot); // steer pivot
    const spin = new THREE.Group(); pivot.add(spin);
    const o = wx; // outward direction
    spin.add(tag(new THREE.Mesh(tyreGeo, M.rubber)));
    const barrel = new THREE.Mesh(barrelGeo, M.rim); barrel.position.x = -o * 0.01; spin.add(barrel);
    const lip = new THREE.Mesh(lipGeo, M.rimLip); lip.position.x = o * 0.098; spin.add(lip);
    for (let i = 0; i < 5; i++) for (const d of [-0.11, 0.11]) {
      const s = tag(new THREE.Mesh(spokeGeo, M.rim)); s.rotation.x = i * Math.PI * 2 / 5 + d; s.position.x = o * 0.085;
      s.rotation.z = 0; spin.add(s);
    }
    const hub = new THREE.Mesh(hubGeo, M.rim); hub.position.x = o * 0.08; spin.add(hub);
    const cap = new THREE.Mesh(capGeo, M.caliper); cap.position.x = o * 0.106; spin.add(cap);
    for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(nutGeo, M.rimLip); const a = i * Math.PI * 2 / 5 + Math.PI / 5; n.position.set(o * 0.104, Math.cos(a) * 0.042, Math.sin(a) * 0.042); spin.add(n); }
    const disc = new THREE.Mesh(discGeo, M.disc); disc.position.x = o * 0.03; spin.add(disc);
    const hat = new THREE.Mesh(hatGeo, M.rim); hat.position.x = o * 0.045; spin.add(hat);
    // caliper doesn't spin: on the pivot, rear-top of the disc
    const cal = tag(new THREE.Mesh(calGeo, M.caliper)); cal.position.x = o * 0.03; cal.rotation.x = front ? -2.2 : 2.2 - Math.PI * 0.0 + 0.0; pivot.add(cal);
    if (!front) cal.rotation.x = 2.3;
    wheels.push({ pivot, spin, front: !!front, side: wx });
  }
  return { car, body, wheels, M };
}
