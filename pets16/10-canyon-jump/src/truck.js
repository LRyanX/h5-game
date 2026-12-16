// Trophy-truck style off-road pickup. Forward = -Z, origin on the ground between the axles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { truckMats } from './mats.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const DIM = { W: 2.0, axF: 1.6, axR: -1.5, axY: 0.52, R: 0.52, track: 1.10 };
const ARCH_R = 0.72, BOT = 0.82;

// profile in (s = forward, y) extruded across the width, centred on x
function sideExtrude(shape, W, bt = 0.05, bs = 0.05, seg = 4) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: W - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelSegments: Math.min(seg, 3), curveSegments: 16 });
  g.translate(0, 0, -(W - 2 * bt) / 2); g.rotateY(Math.PI / 2);
  return g;
}
function rodGeo(a, b, r, seg = 12) {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z); return g;
}
// polyline tube with rounded bends
function bentTube(pts, r, bend = 0.12, seg = 10) {
  const path = new THREE.CurvePath();
  let prev = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (i < pts.length - 1) {
      const a = p.clone().add(prev.clone().sub(p).setLength(Math.min(bend, prev.distanceTo(p) / 2)));
      const nx = pts[i + 1], b = p.clone().add(nx.clone().sub(p).setLength(Math.min(bend, nx.distanceTo(p) / 2)));
      path.add(new THREE.LineCurve3(prev, a)); path.add(new THREE.QuadraticBezierCurve3(a, p, b)); prev = b;
    } else path.add(new THREE.LineCurve3(prev, p));
  }
  return new THREE.TubeGeometry(path, Math.max(16, pts.length * 14), r, seg, false);
}
class Helix extends THREE.Curve {
  constructor(r, L, turns) { super(); this.r = r; this.L = L; this.t = turns; }
  getPoint(u, out = new THREE.Vector3()) { const a = u * this.t * Math.PI * 2; return out.set(Math.cos(a) * this.r, u * this.L, Math.sin(a) * this.r); }
}

const COILS = [];
function coilover(M, a, b, spring = true) {
  const g = new THREE.Group();
  COILS.push({ g, L: b.distanceTo(a), ay: (b.y - a.y) / b.distanceTo(a), front: a.z < 0 });
  const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o; };
  add(rodGeo(V(0, 0, 0), V(0, L * 0.55, 0), 0.022), M.chrome);
  add(rodGeo(V(0, L * 0.4, 0), V(0, L, 0), spring ? 0.046 : 0.04, 16), M.shock);
  add(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 18).translate(0, L * 0.97, 0), M.alu);
  if (spring) {
    add(new THREE.TubeGeometry(new Helix(0.088, L * 0.62, 7.5), 150, 0.017, 6).translate(0, L * 0.2, 0), M.spring);
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 20).translate(0, L * 0.2, 0), M.alu);
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 20).translate(0, L * 0.83, 0), M.alu);
    add(rodGeo(V(0.075, L * 0.7, 0), V(0.075, L * 0.98, 0), 0.03, 12), M.shock); // piggyback reservoir
  } else {
    add(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 16).translate(0, L * 0.6, 0), M.spring);
  }
  add(new THREE.TorusGeometry(0.03, 0.012, 6, 14).rotateY(Math.PI / 2), M.alu);
  mergeG(g);
  g.quaternion.copy(q); g.position.copy(a);
  return g;
}

// one wheel; outer face toward +x
function wheel(M, mirror) {
  const g = new THREE.Group(), R = DIM.R;
  const tp = [[0.30, -0.17], [0.36, -0.203], [0.43, -0.217], [0.478, -0.207], [0.503, -0.183], [0.514, -0.12], [0.517, 0], [0.514, 0.12], [0.503, 0.183], [0.478, 0.207], [0.43, 0.217], [0.36, 0.203], [0.30, 0.17]].map(p => new THREE.Vector2(p[0], p[1]));
  const tire = new THREE.Mesh(new THREE.LatheGeometry(tp, 40).rotateZ(Math.PI / 2), M.rubber); tire.castShadow = tire.receiveShadow = true; g.add(tire);
  // knobs
  const blk = new THREE.BoxGeometry(0.15, 0.075, 0.105);
  const N = 22, im = new THREE.InstancedMesh(blk, M.rubber, N * 4); im.castShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), p = V(0, 0, 0), s = V(1, 1, 1);
  let k = 0;
  for (let i = 0; i < N; i++) for (let row = 0; row < 4; row++) {
    const th = (i + (row % 2 ? 0.5 : 0)) / N * Math.PI * 2, side = row < 2 ? 1 : -1;
    const shoulder = row === 1 || row === 2;
    const a = shoulder ? side * 0.185 : side * 0.07 * (row === 0 ? 1 : 1);
    const rad = shoulder ? 0.497 : R + 0.015;
    qa.setFromAxisAngle(V(1, 0, 0), th); qb.setFromAxisAngle(V(0, 0, 1), shoulder ? -side * 0.75 : 0); q.copy(qa).multiply(qb);
    p.set(a, Math.cos(th) * rad, Math.sin(th) * rad);
    s.set(shoulder ? 0.75 : 1, 1, shoulder ? 0.9 : 1);
    im.setMatrixAt(k++, m4.compose(p, q, s));
  }
  g.add(im);
  // rim barrel + dished face (bronze beadlock)
  const barrel = new THREE.LatheGeometry([[0.312, -0.17], [0.30, -0.13], [0.275, -0.11], [0.275, 0.10], [0.30, 0.12], [0.312, 0.16]].map(p => new THREE.Vector2(p[0], p[1])), 40).rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(barrel, M.bronze));
  const face = new THREE.LatheGeometry([[0.0, 0.185], [0.06, 0.185], [0.085, 0.165], [0.15, 0.135], [0.25, 0.115], [0.285, 0.112], [0.29, 0.11]].map(p => new THREE.Vector2(p[0], p[1])), 48).rotateZ(-Math.PI / 2);
  const fm = new THREE.Mesh(face, M.bronze); fm.castShadow = true; g.add(fm);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.296, 0.024, 10, 48).rotateY(Math.PI / 2).translate(0.15, 0, 0), M.cage); g.add(ring);
  const bolt = new THREE.CylinderGeometry(0.011, 0.011, 0.03, 6).rotateZ(Math.PI / 2);
  const bim = new THREE.InstancedMesh(bolt, M.chrome, 20);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; bim.setMatrixAt(i, m4.makeTranslation(0.172, Math.cos(a) * 0.296, Math.sin(a) * 0.296)); }
  g.add(bim);
  // spokes
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.035), M.bronze);
    sp.position.set(0.15, Math.cos(a) * 0.17, Math.sin(a) * 0.17); sp.rotation.x = -a; sp.castShadow = true; g.add(sp);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 6).rotateZ(Math.PI / 2).translate(0.2, 0, 0), M.chrome); g.add(cap);
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 32).rotateZ(Math.PI / 2).translate(-0.05, 0, 0), M.alu); g.add(rotor);
  const cal = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.12, 0.2, 2, 0.02), M.accent); cal.position.set(-0.02, 0.15, 0.08); g.add(cal);
  mergeG(g);
  if (mirror) g.rotation.y = Math.PI;
  const spin = new THREE.Group(); spin.add(g);
  return spin;
}

function liveryCanvas(rightSide) {
  // canvas maps s in [-2.42, 2.5] and y in [0.8, 1.58]; 330 px per metre
  const PX = 330, S0 = -2.42, S1 = 2.5, Y1 = 1.58, Y0 = 0.80;
  const w = Math.round((S1 - S0) * PX), h = Math.round((Y1 - Y0) * PX);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const X = s => (rightSide ? (s - S0) : (S1 - s)) * PX, Y = y => (Y1 - y) * PX;
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([s, y], i) => (i ? g.lineTo(X(s), Y(y)) : g.moveTo(X(s), Y(y)))); g.closePath(); g.fill(); };
  poly([[2.5, 1.36], [0.6, 1.44], [-2.42, 1.36], [-2.42, 1.24], [0.6, 1.33], [2.5, 1.27]], '#f4a261');
  poly([[2.5, 1.24], [0.6, 1.30], [-2.42, 1.215], [-2.42, 1.18], [0.6, 1.265], [2.5, 1.21]], '#f2ede2');
  // lower rocker band (dark)
  poly([[2.5, 0.98], [-2.42, 0.98], [-2.42, 0.80], [2.5, 0.80]], 'rgba(20,24,24,0.85)');
  // door number roundel
  const cx = X(-0.12), cy = Y(1.13), r = 0.2 * PX;
  g.fillStyle = '#f2ede2'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.lineWidth = 0.035 * PX; g.strokeStyle = '#f4a261'; g.stroke();
  g.fillStyle = '#0d2b28'; g.font = `900 ${Math.round(r * 1.25)}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('10', cx, cy + r * 0.06);
  // sponsor-free brand script
  g.fillStyle = '#f2ede2'; g.font = `italic 900 ${Math.round(0.11 * PX)}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center';
  g.fillText('CANYON', X(-1.78), Y(1.05));
  // panel seams, door handle, fuel filler
  g.strokeStyle = 'rgba(6,20,20,0.75)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(X(0.66), Y(1.545)); g.lineTo(X(0.66), Y(0.99)); g.quadraticCurveTo(X(0.64), Y(0.86), X(0.5), Y(0.86));
  g.moveTo(X(-0.97), Y(1.545)); g.lineTo(X(-0.97), Y(0.86)); g.stroke();
  g.fillStyle = 'rgba(10,22,22,0.85)'; g.fillRect(Math.min(X(-0.72), X(-0.88)), Y(1.42), Math.abs(X(-0.72) - X(-0.88)), 0.035 * PX);
  g.beginPath(); g.arc(X(-1.6), Y(1.4), 0.06 * PX, 0, 7); g.strokeStyle = 'rgba(200,205,210,0.9)'; g.lineWidth = 4; g.stroke();
  // wheel arches cut out
  g.globalCompositeOperation = 'destination-out';
  for (const ax of [DIM.axF, DIM.axR]) { g.beginPath(); g.arc(X(ax), Y(DIM.axY), (ARCH_R + 0.06) * PX, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, w: S1 - S0, h: Y1 - Y0, sc: (S0 + S1) / 2, yc: (Y0 + Y1) / 2 };
}

export function makeTruck(env) {
  const M = truckMats();
  COILS.length = 0;
  if (env) for (const k of ['paint', 'accent', 'glass']) { M[k].envMap = env; }
  const root = new THREE.Group();     // placed on track
  const body = new THREE.Group();     // sprung mass (pitch / roll)
  root.add(body);
  const W = DIM.W;
  const add = (geo, m, parent = body, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };

  // ---- main body shell ----
  const a0 = Math.PI - Math.asin((BOT - DIM.axY) / ARCH_R), a1 = Math.asin((BOT - DIM.axY) / ARCH_R), hc = Math.cos(a1) * ARCH_R;
  const sh = new THREE.Shape();
  sh.moveTo(-2.40, 1.06); sh.lineTo(-2.30, 0.87); sh.lineTo(DIM.axR - hc, BOT);
  sh.absarc(DIM.axR, DIM.axY, ARCH_R, a0, a1, true);
  sh.lineTo(DIM.axF - hc, BOT);
  sh.absarc(DIM.axF, DIM.axY, ARCH_R, a0, a1, true);
  sh.lineTo(2.33, 0.90); sh.quadraticCurveTo(2.49, 0.96, 2.47, 1.13); sh.lineTo(2.43, 1.30);
  sh.quadraticCurveTo(2.40, 1.43, 2.18, 1.45); sh.lineTo(0.78, 1.545); sh.lineTo(0.70, 1.56);
  sh.lineTo(-1.02, 1.56); sh.lineTo(-1.02, 1.17); sh.lineTo(-2.33, 1.17); sh.quadraticCurveTo(-2.42, 1.17, -2.42, 1.10); sh.closePath();
  const shell = add(sideExtrude(sh, W, 0.06, 0.05, 5), M.paint);

  // hood scoop + bulge
  const hs = new THREE.Shape(); hs.moveTo(1.9, 1.46); hs.lineTo(0.95, 1.535); hs.quadraticCurveTo(0.85, 1.62, 1.0, 1.63); hs.lineTo(1.55, 1.6); hs.quadraticCurveTo(1.85, 1.57, 1.9, 1.46);
  add(sideExtrude(hs, 0.9, 0.05, 0.04), M.paint);
  const scoop = add(new RoundedBoxGeometry(0.55, 0.05, 0.22, 2, 0.02), M.plastic); scoop.position.set(0, 1.625, -1.15);

  // ---- cab greenhouse (tinted glass), tumblehome ----
  const cs = new THREE.Shape(); cs.moveTo(0.70, 1.555); cs.lineTo(0.12, 2.12); cs.quadraticCurveTo(0.03, 2.2, -0.12, 2.2); cs.lineTo(-0.86, 2.185);
  cs.quadraticCurveTo(-0.99, 2.18, -0.99, 2.05); cs.lineTo(-0.99, 1.555); cs.closePath();
  const cg = sideExtrude(cs, 1.84, 0.04, 0.03, 3), cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setX(i, cp.getX(i) * (1 - Math.max(0, cp.getY(i) - 1.56) * 0.16));
  cg.computeVertexNormals();
  add(cg, M.glass);
  // roof panel
  const roof = add(new RoundedBoxGeometry(1.72, 0.09, 1.1, 3, 0.04), M.paint); roof.position.set(0, 2.215, 0.44);
  // pillars: A (along windshield), B, C
  const halfAt = y => 0.92 * (1 - Math.max(0, y - 1.56) * 0.16) + 0.01;
  for (const sx of [-1, 1]) {
    add(rodGeo(V(sx * halfAt(1.56), 1.56, -0.70), V(sx * halfAt(2.14), 2.15, -0.10), 0.045, 10), M.paint);
    const b = add(new RoundedBoxGeometry(0.06, 0.66, 0.13, 2, 0.025), M.paint); b.position.set(sx * halfAt(1.88), 1.88, 0.34); b.rotation.z = sx * 0.08;
    const c = add(new RoundedBoxGeometry(0.07, 0.66, 0.3, 2, 0.03), M.paint); c.position.set(sx * halfAt(1.88), 1.88, 0.86); c.rotation.z = sx * 0.08;
    // mirror
    const mr = add(new RoundedBoxGeometry(0.08, 0.13, 0.2, 2, 0.03), M.plastic); mr.position.set(sx * 1.07, 1.7, -0.6);
    add(rodGeo(V(sx * 0.93, 1.62, -0.62), V(sx * 1.05, 1.68, -0.6), 0.015, 6), M.plastic);
  }
  // window-net / interior cage hint: dark rails seen through glass
  add(rodGeo(V(-0.8, 1.6, 0.5), V(0.8, 1.6, 0.5), 0.03), M.cage, body, false);

  // ---- bed: sides, tailgate, liner ----
  const bs = new THREE.Shape(); bs.moveTo(-2.36, 1.12); bs.lineTo(-1.02, 1.12); bs.lineTo(-1.02, 1.56); bs.lineTo(-2.30, 1.53); bs.quadraticCurveTo(-2.38, 1.52, -2.38, 1.44); bs.closePath();
  for (const sx of [-1, 1]) { const o = add(sideExtrude(bs, 0.12, 0.03, 0.03), M.paint); o.position.x = sx * (W / 2 - 0.06); }
  const tg = add(new RoundedBoxGeometry(1.78, 0.36, 0.09, 3, 0.03), M.paint); tg.position.set(0, 1.34, 2.34);
  const liner = add(new RoundedBoxGeometry(1.74, 0.04, 1.3, 2, 0.015), M.plastic); liner.position.set(0, 1.19, 1.69);
  // tail lights
  for (const sx of [-1, 1]) { const tl = add(new RoundedBoxGeometry(0.1, 0.2, 0.06, 2, 0.02), M.tail); tl.position.set(sx * 0.86, 1.34, 2.405); }

  // livery decals
  for (const right of [true, false]) {
    const L = liveryCanvas(right);
    const dm = new THREE.MeshStandardMaterial({ map: L.t, transparent: true, roughness: 0.3, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 1 });
    const pl = add(new THREE.PlaneGeometry(L.w, L.h), dusty0(dm), body, false);
    pl.rotation.y = right ? Math.PI / 2 : -Math.PI / 2;
    pl.position.set((right ? 1 : -1) * (W / 2 + 0.004), L.yc, -L.sc);
  }

  // ---- front end: grille, lamps, bull bar, skid ----
  const gr = add(new RoundedBoxGeometry(1.0, 0.17, 0.05, 2, 0.02), M.dark); gr.position.set(0, 1.21, -2.455);
  for (let i = 0; i < 5; i++) { const sl = add(new THREE.BoxGeometry(0.94, 0.012, 0.02), M.alu, body, false); sl.position.set(0, 1.15 + i * 0.03, -2.48); }
  for (const sx of [-1, 1]) {
    const hz = add(new THREE.CylinderGeometry(0.115, 0.13, 0.1, 28).rotateX(Math.PI / 2), M.chrome); hz.position.set(sx * 0.74, 1.21, -2.47);
    const ln = add(new THREE.CircleGeometry(0.098, 28), M.lamp, body, false); ln.position.set(sx * 0.74, 1.21, -2.522); ln.rotation.y = Math.PI;
    const ind = add(new RoundedBoxGeometry(0.16, 0.05, 0.04, 2, 0.015), M.lampAmber); ind.position.set(sx * 0.74, 1.05, -2.46);
  }
  add(bentTube([V(-0.82, 0.9, -2.42), V(-0.82, 0.9, -2.62), V(-0.6, 1.42, -2.66), V(0.6, 1.42, -2.66), V(0.82, 0.9, -2.62), V(0.82, 0.9, -2.42)], 0.04, 0.14), M.cage);
  add(rodGeo(V(-0.7, 1.08, -2.645), V(0.7, 1.08, -2.645), 0.032), M.cage);
  for (const sx of [-1, 1]) {
    const pod = add(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 22).rotateX(Math.PI / 2), M.dark); pod.position.set(sx * 0.32, 1.31, -2.72);
    const pl = add(new THREE.CircleGeometry(0.075, 22), M.lamp, body, false); pl.position.set(sx * 0.32, 1.31, -2.782); pl.rotation.y = Math.PI;
  }
  const skid = add(new RoundedBoxGeometry(1.3, 0.05, 0.75, 2, 0.02), M.alu); skid.position.set(0, 0.84, -2.05); skid.rotation.x = -0.18;

  // ---- roll cage / bed cage + light bar ----
  const T = 0.042;
  for (const sx of [-1, 1]) {
    add(bentTube([V(sx * 0.74, 2.24, 0.9), V(sx * 0.82, 2.0, 2.2), V(sx * 0.86, 1.54, 2.26)], T, 0.16), M.cage);
    add(rodGeo(V(sx * 0.8, 2.04, 1.72), V(sx * 0.86, 1.54, 1.05), 0.032), M.cage);
  }
  add(rodGeo(V(-0.8, 2.02, 2.15), V(0.8, 2.02, 2.15), T), M.cage);
  add(rodGeo(V(-0.79, 2.05, 1.72), V(0.79, 2.05, 1.72), 0.038), M.cage);
  add(rodGeo(V(-0.78, 2.03, 2.12), V(0.75, 2.22, 0.95), 0.03), M.cage);
  // light bar on the roof
  const lb = add(new RoundedBoxGeometry(1.56, 0.13, 0.15, 3, 0.04), M.dark); lb.position.set(0, 2.36, -0.02);
  const lens = new THREE.CircleGeometry(0.048, 18);
  for (let i = 0; i < 10; i++) { const l = add(lens, M.lamp, body, false); l.position.set(-0.68 + i * 0.151, 2.36, -0.097); l.rotation.y = Math.PI; }
  for (const sx of [-1, 1]) add(rodGeo(V(sx * 0.6, 2.26, 0.05), V(sx * 0.6, 2.33, 0.0), 0.02, 8), M.cage);
  // antenna whip with flag
  add(rodGeo(V(0.82, 1.56, 2.28), V(0.86, 3.05, 2.42), 0.008, 6), M.cage, body, false);
  const flag = add(new THREE.PlaneGeometry(0.36, 0.22).translate(0.18, 0, 0), new THREE.MeshStandardMaterial({ color: '#f4a261', side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(0.86, 2.92, 2.42); flag.rotation.y = Math.PI / 2 + 0.2;

  // ---- spare tyre standing in the bed ----
  const spare = wheel(M, false); spare.rotation.y = Math.PI / 2; spare.position.set(0, 1.21 + DIM.R, 1.33); body.add(spare);
  add(rodGeo(V(-0.12, 1.2, 1.33), V(-0.12, 2.06, 1.33), 0.025), M.alu);

  // ---- chassis (blocks see-through under the body) ----
  const ch = add(new RoundedBoxGeometry(0.8, 0.3, 4.1, 2, 0.05), M.dark); ch.position.set(0, 0.68, 0.05);
  const eng = add(new RoundedBoxGeometry(1.5, 0.5, 0.95, 2, 0.06), M.dark, body); eng.position.set(0, 0.95, -1.6);
  const eng2 = add(new RoundedBoxGeometry(1.5, 0.5, 0.95, 2, 0.06), M.dark, body); eng2.position.set(0, 0.95, 1.5);

  // ---- suspension + wheels (unsprung parts live on root, so they can move vs. body) ----
  const wheels = [];
  for (const [sz, front] of [[-DIM.axF, true], [-DIM.axR, false]]) for (const sx of [-1, 1]) {
    const w = wheel(M, sx < 0), pivot = new THREE.Group(); pivot.position.set(sx * DIM.track, DIM.axY, sz); pivot.add(w); root.add(pivot);
    w.traverse(o => { if (o.isMesh) o.castShadow = true; });
    wheels.push({ w, pivot, sx, sz, front });
    const unspr = new THREE.Group(); root.add(unspr);
    const hub = V(sx * 0.86, DIM.axY, sz);
    unspr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 16).rotateZ(Math.PI / 2).translate(hub.x, hub.y, hub.z), M.alu));
    if (front) {
      for (const dz of [-0.26, 0.26]) {
        unspr.add(new THREE.Mesh(rodGeo(V(sx * 0.84, 0.42, sz), V(sx * 0.34, 0.5, sz + dz), 0.028), M.cage));
        unspr.add(new THREE.Mesh(rodGeo(V(sx * 0.8, 0.66, sz), V(sx * 0.38, 0.82, sz + dz * 0.8), 0.024), M.cage));
      }
      unspr.add(coilover(M, V(sx * 0.7, 0.44, sz + 0.08), V(sx * 0.46, 1.34, sz + 0.1)));
      unspr.add(coilover(M, V(sx * 0.74, 0.44, sz - 0.14), V(sx * 0.52, 1.3, sz - 0.2), false));
    } else {
      unspr.add(coilover(M, V(sx * 0.66, 0.56, sz + 0.1), V(sx * 0.72, 2.03, 1.72)));
      unspr.add(coilover(M, V(sx * 0.48, 0.56, sz - 0.08), V(sx * 0.5, 1.95, 1.73), false));
      unspr.add(new THREE.Mesh(rodGeo(V(sx * 0.5, 0.5, sz), V(sx * 0.4, 0.62, -0.3), 0.035), M.cage));
    }
    unspr.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  // rear axle + diff
  root.add(new THREE.Mesh(rodGeo(V(-0.9, DIM.axY, -DIM.axR), V(0.9, DIM.axY, -DIM.axR), 0.06, 16), M.shock));
  const diff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), M.shock); diff.scale.set(1, 0.9, 0.8); diff.position.set(0.12, DIM.axY, -DIM.axR); root.add(diff);

  // ---- fender flares (on body) ----
  const fs = new THREE.Shape(), ro = 0.86, ri = 0.73, f0 = 0.32, f1 = Math.PI - 0.32;
  fs.absarc(0, 0, ro, f0, f1, false); fs.absarc(0, 0, ri, f1, f0, true); fs.closePath();
  for (const ax of [DIM.axF, DIM.axR]) for (const sx of [-1, 1]) {
    const o = add(sideExtrude(fs, 0.44, 0.03, 0.025, 3), M.plastic);
    o.position.set(sx * 1.12, DIM.axY, -ax);
  }

  // (static parts get merged per material in main after dust attributes exist)
  // ---- dust attribute: lower panels and wheel arches get dusty ----
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3(), mm = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh || o.geometry.attributes.aDust) return;
    mm.multiplyMatrices(inv, o.matrixWorld);
    const p = o.geometry.attributes.position, d = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mm);
      let k = 0.9 * THREE.MathUtils.smoothstep(1.3 - v.y, 0, 0.5);
      for (const ax of [DIM.axF, DIM.axR]) { const r = Math.hypot(v.z + ax, v.y - DIM.axY); k = Math.max(k, 0.9 * (1 - THREE.MathUtils.smoothstep(r, 0.72, 0.98))); }
      if (v.z > 2.2) k = Math.max(k, 0.35); // tailgate catches the roost
      d[i] = k;
    }
    o.geometry.setAttribute('aDust', new THREE.BufferAttribute(d, 1));
  });

  root.userData = { body, wheels, M, coils: COILS.slice() };
  return root;
}
// merge a wheel's static parts per material (wheel internals have no aDust-dependent material except rubber/bronze uniform dust)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
function mergeG(g) {
  const groups = new Map();
  for (const o of g.children) { if (!o.isMesh || o.isInstancedMesh) continue; const k = o.material.uuid + '|' + Object.keys(o.geometry.attributes).sort().join(',') + (o.geometry.index ? 1 : 0); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); });
    const mg = mergeGeometries(geos, false); if (!mg) continue;
    const m = new THREE.Mesh(mg, list[0].material); m.castShadow = true; m.receiveShadow = true;
    for (const o of list) { g.remove(o); o.geometry.dispose(); } g.add(m);
  }
}
// decals take a little dust too (uses aDust)
import { dusty } from './mats.js';
function dusty0(m) { return dusty(m, { k: 0.8 }); }
