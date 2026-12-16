// Captain America — built from primitives. Faces +Z. Feet at y=0, ~1.85 tall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { shieldTextures, scaleBump, torsoTextures, starShape, helmetAlpha } from './tex.js';

const V = (x, y) => new THREE.Vector2(x, y);
function mesh(geo, mat, parent, pos, rot, scl) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scl) m.scale.set(...scl);
  parent.add(m); return m;
}
// capsule between two points
function limb(a, b, r, mat, parent) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const m = mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, L), 6, 16), mat, parent);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}
// tapered limb: cylinder r1->r2 with sphere caps
function taper(a, b, r1, r2, mat, parent) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const m = mesh(new THREE.CylinderGeometry(r2, r1, L, 20, 1, true), mat, parent);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  mesh(new THREE.SphereGeometry(r1, 20, 14), mat, parent).position.copy(A);
  mesh(new THREE.SphereGeometry(r2, 20, 14), mat, parent).position.copy(B);
  return m;
}
// muscle bulge along a segment
function bulge(a, b, t, r, scl, mat, parent) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = mesh(new THREE.SphereGeometry(r, 20, 14), mat, parent, null, null, scl);
  m.position.copy(A.clone().lerp(B, t)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}
function lathe(pts, segs, mat, parent, pos, scl, phiStart = Math.PI) {
  return mesh(new THREE.LatheGeometry(pts.map(p => V(p[0], p[1])), segs, phiStart), mat, parent, pos, null, scl);
}

// ---------- Shield ----------
export function makeShield() {
  const T = shieldTextures(), R = 0.36;
  const paint = new THREE.MeshPhysicalMaterial({
    map: T.map, metalness: 0.55, roughness: 0.42, roughnessMap: T.rough, bumpMap: T.bump, bumpScale: 2.5,
    clearcoat: 1, clearcoatRoughness: 0.06, anisotropy: 0.75, anisotropyMap: T.aniso, envMapIntensity: 1.1
  });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x9aa3ad, metalness: 1, roughness: 0.3, roughnessMap: T.rough, anisotropy: 0.8, anisotropyMap: T.aniso });
  const rimMat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: 0xb5121b, metalness: 0.55, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  const g = new THREE.Group();
  // front dish: convex, planar UVs so rings/star map exactly
  const prof = []; for (let i = 24; i >= 0; i--) { const r = (i / 24) * R; prof.push(V(Math.max(r, 0.0005), 0.05 * (1 - (r / R) ** 2))); }
  const front = new THREE.LatheGeometry(prof, 96);
  const p = front.attributes.position, uv = front.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * R) + 0.5, 0.5 - p.getZ(i) / (2 * R));
  front.computeVertexNormals(); front.rotateX(Math.PI / 2);
  mesh(front, paint, g);
  // rolled rim + back
  const rim = new THREE.LatheGeometry([V(R, 0), V(R + 0.008, -0.004), V(R + 0.011, -0.014), V(R + 0.006, -0.024), V(R - 0.004, -0.026)], 96);
  rim.rotateX(Math.PI / 2); mesh(rim, rimMat, g);
  const back = new THREE.LatheGeometry([V(0.0005, 0.026), V(R * 0.35, 0.02), V(R * 0.7, 0.002), V(R - 0.004, -0.026)], 96);
  const bp = back.attributes.position, bu = back.attributes.uv;
  for (let i = 0; i < bp.count; i++) bu.setXY(i, bp.getX(i) / (2 * R) + 0.5, 0.5 - bp.getZ(i) / (2 * R));
  back.rotateX(Math.PI / 2); mesh(back, steel, g);
  // raised bevelled star
  const sg = new THREE.ExtrudeGeometry(starShape(R * 0.38 * 0.97), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3 });
  const starMat = new THREE.MeshPhysicalMaterial({ color: 0xf3f5f7, metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, anisotropy: 0.6, anisotropyMap: T.aniso });
  mesh(sg, starMat, g, [0, 0, 0.043]);
  // grip straps on back
  const strap = new THREE.MeshPhysicalMaterial({ color: 0x4a3020, roughness: 0.6, sheen: 0.5, sheenColor: 0x8a6040 });
  for (const y of [0.08, -0.08]) mesh(new RoundedBoxGeometry(0.26, 0.035, 0.012, 2, 0.005), strap, g, [0, y, -0.006]);
  g.userData.R = R;
  return g;
}

// ---------- Hero ----------

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// continuous muscle limb: radii listed top -> bottom, hangs along -Y from its pivot
function limbGeo(radii, len) {
  const n = radii.length, pts = [V(0.0005, -len - radii[n - 1] * 0.7)];
  for (let i = n - 1; i >= 0; i--) pts.push(V(radii[i], -len * i / (n - 1)));
  pts.push(V(0.0005, radii[0] * 0.7));
  const g = new THREE.LatheGeometry(pts, 24); g.computeVertexNormals(); return g;
}

export function makeHero() {
  const hero = new THREE.Group(), body = new THREE.Group(); hero.add(body);
  const scales = scaleBump(), TT = torsoTextures();
  const suitBase = { roughness: 0.62, sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x5a78c0), bumpMap: scales, bumpScale: 1.1 };
  const HTH = 0.58, EYE_T = 0.485 * Math.PI;
  const M = {
    torso: new THREE.MeshPhysicalMaterial({ ...suitBase, map: TT.map, bumpMap: TT.bump, bumpScale: 1.4, color: 0xffffff }),
    suit: new THREE.MeshPhysicalMaterial({ ...suitBase, color: 0x1a3472 }),
    pants: new THREE.MeshPhysicalMaterial({ ...suitBase, color: 0x172c60, roughness: 0.68 }),
    helmet: new THREE.MeshPhysicalMaterial({ color: 0x1b3676, roughness: 0.4, metalness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3,
      alphaMap: helmetAlpha(HTH * Math.PI, EYE_T, 0.058, 0.03, 0.05), alphaTest: 0.5, side: THREE.DoubleSide }),
    cowl: new THREE.MeshPhysicalMaterial({ color: 0x1b3676, roughness: 0.42, metalness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.3, side: THREE.DoubleSide }),
    red: new THREE.MeshPhysicalMaterial({ color: 0x8c1117, roughness: 0.48, sheen: 0.3, sheenColor: 0xb04040, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf0f2f4, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
    skin: new THREE.MeshPhysicalMaterial({ color: 0xdca486, roughness: 0.55, sheen: 0.3, sheenColor: 0xffc0a0 }),
    leather: new THREE.MeshPhysicalMaterial({ color: 0x5b3a22, roughness: 0.5, sheen: 0.5, sheenColor: 0xa07050, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0xc7ccd2, metalness: 1, roughness: 0.22 }),
    dark: new THREE.MeshPhysicalMaterial({ color: 0x14161a, roughness: 0.7 }),
    sclera: new THREE.MeshPhysicalMaterial({ color: 0xe8e4de, roughness: 0.25, clearcoat: 1 }),
    eye: new THREE.MeshPhysicalMaterial({ color: 0x2a5a8a, roughness: 0.1, clearcoat: 1 }),
    lip: new THREE.MeshPhysicalMaterial({ color: 0xa8645a, roughness: 0.5 })
  };

  // ---------- legs (hip -> knee -> ankle pivots) ----------
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.112 * s, 0.86, 0); body.add(hip);
    mesh(limbGeo([0.1, 0.106, 0.102, 0.092, 0.079, 0.068], 0.37), M.pants, hip);
    const knee = new THREE.Group(); knee.position.set(0, -0.37, 0.005); hip.add(knee);
    mesh(new THREE.SphereGeometry(0.066, 16, 12), M.pants, knee);
    const shin = mesh(limbGeo([0.066, 0.073, 0.071, 0.06, 0.05, 0.045], 0.33), M.pants, knee);
    shin.position.z = -0.004;
    const ank = new THREE.Group(); ank.position.set(0, -0.33, 0); knee.add(ank);
    // boot shaft hugs the calf, folded cuff on top
    const boot = new THREE.Group(); boot.position.set(0, -0.33, -0.004); knee.add(boot);
    lathe([[0.0005, -0.05], [0.056, -0.045], [0.058, 0.04], [0.064, 0.12], [0.073, 0.19], [0.079, 0.235]], 28, M.red, boot, null, null, 0);
    lathe([[0.073, 0.215], [0.088, 0.218], [0.092, 0.235], [0.091, 0.275], [0.085, 0.285], [0.076, 0.28]], 28, M.red, boot, null, null, 0);
    mesh(new THREE.TorusGeometry(0.0905, 0.006, 6, 28), M.leather, boot, [0, 0.245, 0], [Math.PI / 2, 0, 0]);
    // foot with tapered, lowered toe
    const fg = new RoundedBoxGeometry(0.106, 0.088, 0.25, 4, 0.04), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const z = fp.getZ(i), y = fp.getY(i), t = smooth(-0.02, 0.125, z);
      fp.setX(i, fp.getX(i) * (1 - 0.28 * t)); if (y > 0) fp.setY(i, y - 0.03 * t);
    }
    fg.computeVertexNormals();
    mesh(fg, M.red, ank, [0, -0.115, 0.05]);
    mesh(new RoundedBoxGeometry(0.112, 0.024, 0.255, 3, 0.011), M.dark, ank, [0, -0.152, 0.05]);
    mesh(new RoundedBoxGeometry(0.1, 0.04, 0.07, 3, 0.015), M.dark, ank, [0, -0.135, -0.04]); // heel
    legs.push({ hip, knee, ank });
  }
  // pelvis
  lathe([[0.0005, 0.76], [0.1, 0.765], [0.135, 0.8], [0.142, 0.87], [0.138, 0.95]], 32, M.pants, body, null, [1.2, 1, 0.8]);

  // ---------- upper body (pivots at the waist for twist) ----------
  const upper = new THREE.Group(); upper.position.y = 0.94; body.add(upper);
  const Y0 = 0.94;
  const tp = [[0.137, 0.92], [0.13, 1.0], [0.138, 1.08], [0.162, 1.17], [0.188, 1.26], [0.203, 1.33], [0.207, 1.39], [0.2, 1.44], [0.172, 1.48], [0.115, 1.51], [0.065, 1.528]];
  const tg = new THREE.LatheGeometry(tp.map(p => V(p[0], p[1])), 64, Math.PI), pp = tg.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    const w = 1 + 0.27 * smooth(1.02, 1.42, y) - 0.04 * smooth(1.2, 0.98, y) * 0; // V taper
    x *= 1.16 * w; z *= 0.74;
    if (z > 0) {
      const ax = Math.abs(x), f = Math.min(1, z / 0.09);
      const pec = 0.034 * Math.exp(-(((ax - 0.105) / 0.08) ** 2) - (((y - 1.35) / 0.06) ** 2));
      const groove = -0.01 * Math.exp(-((x / 0.022) ** 2) - (((y - 1.3) / 0.12) ** 2));
      const abs = 0.006 * Math.exp(-(((ax - 0.04) / 0.035) ** 2)) * smooth(1.22, 1.05, y) * (0.6 + 0.4 * Math.cos((y - 1.0) * 60));
      z += (pec + groove + abs) * f;
    }
    pp.setXYZ(i, x, y - Y0, z);
  }
  tg.computeVertexNormals();
  mesh(tg, M.torso, upper);
  // belt (follows narrow waist)
  lathe([[0.137, 0.935], [0.143, 0.945], [0.143, 0.995], [0.137, 1.005]], 40, M.leather, upper, [0, -Y0, 0], [1.17, 1, 0.76]);
  mesh(new RoundedBoxGeometry(0.068, 0.054, 0.02, 3, 0.008), M.steel, upper, [0, 0.97 - Y0, 0.11]);
  mesh(new RoundedBoxGeometry(0.038, 0.026, 0.012, 2, 0.005), M.leather, upper, [0, 0.97 - Y0, 0.119]);
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const a = s * (0.85 + k * 0.55), px = Math.sin(a) * 0.15 * 1.17, pz = Math.cos(a) * 0.15 * 0.76;
    mesh(new RoundedBoxGeometry(0.058, 0.062, 0.034, 3, 0.01), M.leather, upper, [px, 0.96 - Y0, pz], [0, a, 0]);
  }
  // back harness straps
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.15 * s, 1.5 - Y0, -0.03), new THREE.Vector3(0.18 * s, 1.43 - Y0, -0.135), new THREE.Vector3(0.16 * s, 1.3 - Y0, -0.15),
      new THREE.Vector3(0.13 * s, 1.12 - Y0, -0.118), new THREE.Vector3(0.12 * s, 0.99 - Y0, -0.112)]);
    mesh(new THREE.TubeGeometry(c, 20, 0.011, 6), M.leather, upper);
  }
  // neck
  mesh(new THREE.CylinderGeometry(0.064, 0.076, 0.1, 20), M.cowl, upper, [0, 1.545 - Y0, 0.005]);

  // ---------- head ----------
  const head = new THREE.Group(); head.position.set(0, 1.655 - Y0, 0.015); head.scale.setScalar(1.14); upper.add(head);
  mesh(new THREE.SphereGeometry(0.1, 32, 24), M.skin, head, null, null, [0.92, 1.04, 1.0]);
  // square jaw + chin
  { const jg = new RoundedBoxGeometry(0.126, 0.088, 0.112, 6, 0.042), jp = jg.attributes.position; for (let i = 0; i < jp.count; i++) { const y = jp.getY(i); jp.setX(i, jp.getX(i) * (1 - 0.12 * Math.max(0, -y / 0.044))); } jg.computeVertexNormals(); mesh(jg, M.skin, head, [0, -0.058, 0.028]); }
  mesh(new RoundedBoxGeometry(0.06, 0.04, 0.03, 3, 0.014), M.skin, head, [0, -0.083, 0.078]);
  // nose: bridge + tip
  mesh(new RoundedBoxGeometry(0.02, 0.046, 0.026, 3, 0.009), M.skin, head, [0, -0.022, 0.1], [-0.3, 0, 0]);
  mesh(new THREE.SphereGeometry(0.0125, 12, 10), M.skin, head, [0, -0.042, 0.108], null, [1.1, 0.85, 1]);
  mesh(new RoundedBoxGeometry(0.04, 0.008, 0.012, 2, 0.004), M.lip, head, [0, -0.068, 0.088]);
  // eyes sit on the skull, seen through the helmet eye holes
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.0145, 14, 10), M.sclera, head, [0.035 * s, 0.004, 0.085], null, [1.2, 0.72, 0.8]);
    mesh(new THREE.SphereGeometry(0.0065, 12, 8), M.eye, head, [0.034 * s, 0.004, 0.0955]);
  }
  // helmet shell with real eye holes (alphaMap), down to the nose bridge
  const HR = [0.95, 1.05, 1.04], hr = 0.106;
  mesh(new THREE.SphereGeometry(hr, 48, 28, 0, Math.PI * 2, 0, Math.PI * HTH), M.helmet, head, null, null, HR);
  // cowl: back and sides, wraps the jaw, open at the face
  mesh(new THREE.SphereGeometry(hr * 0.995, 40, 20, Math.PI / 2 + 0.62, Math.PI * 2 - 1.24, Math.PI * 0.45, Math.PI * 0.48), M.cowl, head, [0, -0.004, -0.002], null, [0.98, 1.08, 1.02]);
  // brow ridge over the eye holes
  const bg = new THREE.TorusGeometry(hr * 0.985, 0.0075, 8, 40, 1.5); bg.rotateZ(Math.PI / 2 - 0.75); bg.rotateX(Math.PI / 2);
  mesh(bg, M.helmet, head, [0, 0.021, 0], null, [HR[0], 1, HR[2]]);
  // chin strap
  const cs = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.088, -0.03, 0.005), new THREE.Vector3(-0.07, -0.088, 0.045), new THREE.Vector3(0, -0.107, 0.075), new THREE.Vector3(0.07, -0.088, 0.045), new THREE.Vector3(0.088, -0.03, 0.005)]);
  mesh(new THREE.TubeGeometry(cs, 24, 0.009, 6), M.cowl, head);
  // white "A" (on the forehead, following the curve)
  const A = new THREE.Shape(); A.moveTo(-0.032, 0); A.lineTo(-0.0105, 0.066); A.lineTo(0.0105, 0.066); A.lineTo(0.032, 0); A.lineTo(0.018, 0); A.lineTo(0.012, 0.019); A.lineTo(-0.012, 0.019); A.lineTo(-0.018, 0); A.closePath();
  const hole = new THREE.Path(); hole.moveTo(-0.007, 0.031); hole.lineTo(0, 0.053); hole.lineTo(0.007, 0.031); hole.closePath(); A.holes.push(hole);
  const aGeo = new THREE.ExtrudeGeometry(A, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 2 });
  mesh(aGeo, M.white, head, [0, 0.04, 0.088], [-0.62, 0, 0]);
  const Wg = new THREE.Shape(); Wg.moveTo(0, 0); Wg.lineTo(-0.05, 0.022); Wg.lineTo(-0.062, 0.016); Wg.lineTo(-0.036, 0.006); Wg.lineTo(-0.058, 0.004); Wg.lineTo(-0.034, -0.004); Wg.lineTo(-0.05, -0.012); Wg.lineTo(0, -0.018); Wg.closePath();
  const wGeo = new THREE.ExtrudeGeometry(Wg, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2 });
  for (const s of [-1, 1]) { const w = mesh(wGeo, M.white, head, [0.099 * s, 0.024, 0.028], [0, s * Math.PI / 2, 0]); if (s < 0) w.scale.x = -1; }

  // ---------- arms (shoulder -> elbow -> hand pivots) ----------
  const arm = s => {
    const sh = new THREE.Group(); sh.position.set(0.325 * s, 1.4 - Y0, -0.01); upper.add(sh);
    mesh(new THREE.SphereGeometry(0.086, 20, 16), M.suit, sh, [0.0, 0.0, 0], null, [1.0, 0.95, 1.05]); // deltoid
    mesh(limbGeo([0.072, 0.078, 0.076, 0.067, 0.057, 0.051], 0.255), M.suit, sh);
    const el = new THREE.Group(); el.position.set(0, -0.255, 0); sh.add(el);
    mesh(new THREE.SphereGeometry(0.052, 14, 10), M.suit, el);
    mesh(limbGeo([0.054, 0.064, 0.062, 0.055, 0.048, 0.044], 0.22), M.suit, el);
    lathe([[0.049, -0.22], [0.052, -0.17], [0.058, -0.125], [0.068, -0.105], [0.07, -0.095], [0.06, -0.089]], 24, M.red, el, null, null, 0);
    const hand = new THREE.Group(); hand.position.set(0, -0.225, 0); el.add(hand);
    // palm faces inward (toward body); finger block curls forward; separate thumb
    mesh(new RoundedBoxGeometry(0.038, 0.075, 0.074, 3, 0.014), M.red, hand, [0, -0.035, 0]);
    const fingers = mesh(new RoundedBoxGeometry(0.04, 0.052, 0.07, 3, 0.016), M.red, hand, [-0.012 * s, -0.085, 0.006], [0, 0, 0.45 * s]);
    const thumb = mesh(new THREE.CapsuleGeometry(0.0135, 0.035, 4, 10), M.red, hand, [-0.022 * s, -0.035, 0.04], [0.5, 0, -0.5 * s]);
    return { sh, el, hand, fingers, thumb };
  };
  const right = arm(-1), left = arm(1);

  const shield = makeShield();
  hero.userData = { M, shield, body, upper, head, legs, left, right };
  hero.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return hero;
}
