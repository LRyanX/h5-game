// S.H.I.E.L.D.-style training hall. Hero end at +Z, robots toward -Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { floorTextures, panelTextures, hazardTexture } from './tex.js';
import { contactShadow } from '../../kit/kit.js';

export const ARENA = { hw: 3.6, zNear: 8.5, zFar: -7.5 };
function mesh(geo, mat, parent, pos, rot) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); parent.add(m); return m;
}

export function makeArena(scene) {
  const root = new THREE.Group(); scene.add(root);
  const { hw, zNear, zFar } = ARENA, W = hw * 2, D = zNear - zFar;
  const F = floorTextures(W / 1.2, D / 1.2);
  const floorMat = new THREE.MeshPhysicalMaterial({ map: F.map, roughnessMap: F.rough, bumpMap: F.bump, bumpScale: 1.5, metalness: 0.4, roughness: 1, specularIntensity: 0.3, envMapIntensity: 0.25 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, D + 8), floorMat);
  F.map.repeat.set((W + 4) / 1.2, (D + 8) / 1.2); F.rough.repeat.copy(F.map.repeat); F.bump.repeat.copy(F.map.repeat);
  floor.rotation.x = -Math.PI / 2; floor.position.z = (zNear + zFar) / 2 + 3; floor.receiveShadow = true; root.add(floor);

  // lane markings: thin white inset lines + throw circle
  const lineMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe6f0, roughness: 0.5, clearcoat: 0.6 });
  for (const x of [-hw + 0.25, hw - 0.25]) mesh(new THREE.BoxGeometry(0.05, 0.004, D - 0.6), lineMat, root, [x, 0.002, (zNear + zFar) / 2]);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x6e0816, roughness: 0.75, metalness: 0, envMapIntensity: 0.2 });
  const throwRing = mesh(new THREE.RingGeometry(0.62, 0.7, 64), ringMat, root, [0, 0.004, 5.4], [-Math.PI / 2, 0, 0]);
  throwRing.castShadow = false;
  mesh(new THREE.BoxGeometry(W - 0.6, 0.004, 0.06), lineMat, root, [0, 0.002, 4.3]).castShadow = false;

  // wall panels
  const P = panelTextures();
  const panelMat = new THREE.MeshPhysicalMaterial({ map: P.map, roughnessMap: P.rough, roughness: 1, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x2b3442, metalness: 0.9, roughness: 0.35 });
  const hz = hazardTexture();
  const baseMat = new THREE.MeshPhysicalMaterial({ map: hz, roughness: 0.5, clearcoat: 0.6 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x0b1020, emissive: 0x9fd0ff, emissiveIntensity: 2.2 });
  const pGeo = new RoundedBoxGeometry(1.18, 1.6, 0.12, 3, 0.04);
  const H = 2.2;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0c1730, metalness: 0.6, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const gGeo = new RoundedBoxGeometry(1.2, 1.1, 0.1, 2, 0.03);
  function wallRun(axis, fixed, from, to, faceSign) {
    const n = Math.round(Math.abs(to - from) / 1.25), step = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const t = from + step * (i + 0.5);
      const pos = axis === 'z' ? [fixed, 0, t] : [t, 0, fixed];
      const ry = axis === 'z' ? faceSign * Math.PI / 2 : (faceSign > 0 ? 0 : Math.PI);
      const g = new THREE.Group(); g.position.set(...pos); g.rotation.y = ry; root.add(g);
      mesh(pGeo, panelMat, g, [0, 0.36 + 0.8, 0]);
      mesh(new RoundedBoxGeometry(1.2, 0.3, 0.16, 2, 0.03), baseMat, g, [0, 0.17, 0.01]);
      mesh(new THREE.BoxGeometry(0.06, H, 0.2), frameMat, g, [0.62, H / 2, -0.02]);
      mesh(new THREE.BoxGeometry(0.8, 0.04, 0.02), lightMat, g, [0, 1.75, 0.07]).castShadow = false;
      mesh(gGeo, glassMat, g, [0, H + 0.7, -0.04]).castShadow = false;
      mesh(new THREE.BoxGeometry(0.06, 1.3, 0.16), frameMat, g, [0.62, H + 0.65, -0.04]).castShadow = false;
    }
    const cap = axis === 'z' ? new THREE.BoxGeometry(0.3, 0.12, Math.abs(to - from)) : new THREE.BoxGeometry(Math.abs(to - from), 0.12, 0.3);
    mesh(cap, frameMat, root, axis === 'z' ? [fixed, H, (from + to) / 2] : [(from + to) / 2, H, fixed]);
    const cap2 = mesh(cap, frameMat, root, axis === 'z' ? [fixed, H + 1.3, (from + to) / 2] : [(from + to) / 2, H + 1.3, fixed]); cap2.castShadow = false;
    const ls = axis === 'z' ? new THREE.BoxGeometry(0.03, 0.03, Math.abs(to - from)) : new THREE.BoxGeometry(Math.abs(to - from), 0.03, 0.03);
    const off = 0.1 * faceSign;
    mesh(ls, lightMat, root, axis === 'z' ? [fixed + off, H + 0.07, (from + to) / 2] : [(from + to) / 2, H + 0.07, fixed + off]).castShadow = false;
  }
  wallRun('z', -hw - 0.06, zNear, zFar, 1);
  wallRun('z', hw + 0.06, zNear, zFar, -1);
  wallRun('x', zFar - 0.06, -hw, hw, 1);
  baseMat.map.repeat.set(4, 1);

  // tall back wall: glossy navy bulkhead + concentric target emblem + ceiling light bars
  const bulk = new THREE.MeshPhysicalMaterial({ color: 0x132447, metalness: 0.7, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  for (let i = 0; i < 6; i++) mesh(new RoundedBoxGeometry(W / 6 - 0.04, 3.2, 0.14, 2, 0.03), bulk, root, [-hw + W / 12 + i * W / 6, H + 1.3 + 1.6, zFar - 0.3]).castShadow = false;
  const emb = new THREE.Group(); emb.position.set(0, H + 2.9, zFar - 0.2); root.add(emb);
  const embWhite = new THREE.MeshStandardMaterial({ color: 0x0b1020, emissive: 0xdfeaff, emissiveIntensity: 1.4 });
  const embRed = new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff2a3a, emissiveIntensity: 1.6 });
  [[1.15, 1.25, embWhite], [0.8, 0.9, embRed], [0.45, 0.55, embWhite]].forEach(([a, b, m]) => mesh(new THREE.RingGeometry(a, b, 96), m, emb).castShadow = false);
  mesh(new THREE.CircleGeometry(0.12, 32), embRed, emb).castShadow = false;
  for (const x of [-hw * 0.55, hw * 0.55]) mesh(new THREE.BoxGeometry(0.03, 2.2, 0.02), embWhite, emb, [x * 1.35, 0, 0]).castShadow = false;
  const barMat = new THREE.MeshStandardMaterial({ color: 0x111620, emissive: 0xeaf3ff, emissiveIntensity: 2.0 });
  for (const z of [-5.5, -1.5]) {
    mesh(new THREE.BoxGeometry(W + 0.4, 0.12, 0.24), frameMat, root, [0, 5.4, z]).castShadow = false;
    mesh(new THREE.BoxGeometry(W - 0.6, 0.04, 0.12), barMat, root, [0, 5.33, z]).castShadow = false;
  }
  const shared = { panelMat, steel: new THREE.MeshPhysicalMaterial({ color: 0xb9c2cc, metalness: 1, roughness: 0.28, clearcoat: 0.3 }), baseMat, lightMat };
  // robots pool (8) — each has its own shell material for hit flashes
  const robots = [];
  for (let i = 0; i < 8; i++) {
    const r = makeRobot(); r.visible = false; root.add(r);
    const cs = contactShadow(1.3, 1.3, 0.55); cs.position.y = 0.007 - 0.0; cs.visible = false; root.add(cs);
    r.userData.cs = cs; robots.push(r);
  }
  let walls = [];
  function setMission(world) {
    for (const wm of walls) {
      root.remove(wm); root.remove(wm.userData.cs);
      wm.userData.light.dispose(); wm.userData.cs.geometry.dispose(); wm.userData.cs.material.dispose();
    }
    walls = world.walls.map(wl => { const m = makeWallMesh(wl.len, shared); root.add(m); root.add(m.userData.cs); m.userData.wl = wl; return m; });
    robots.forEach((r, i) => {
      const d = world.robots[i]; resetRobot(r);
      r.visible = r.userData.cs.visible = !!d;
      if (!d) return;
      r.position.set(d.x, 0, d.z); r.rotation.y = Math.atan2(d.fx, d.fz); r.userData.cs.position.set(d.x, 0.007, d.z);
      r.userData.energy.visible = d.shielded; r.userData.gen.visible = d.shielded;
    });
    syncWalls();
  }
  function syncWalls() {
    for (const m of walls) {
      const wl = m.userData.wl; m.position.set(wl.cx, 0, wl.cz); m.rotation.y = wl.rot;
      m.userData.cs.position.set(wl.cx, 0.006, wl.cz); m.userData.cs.rotation.z = wl.rot;
    }
  }
  return { root, robots, floorMat, setMission, syncWalls, get walls() { return walls; } };
}

// deflector-style wall segment of any length (shared materials, own geometry)
const wallGeoCache = new Map();
function makeWallMesh(len, S) {
  const g = new THREE.Group();
  let G = wallGeoCache.get(len);
  if (!G) {
    G = { panel: new RoundedBoxGeometry(len - 0.1, 1.1, 0.16, 4, 0.05), rail: new RoundedBoxGeometry(len, 0.12, 0.22, 3, 0.04),
      base: new RoundedBoxGeometry(len, 0.22, 0.24, 3, 0.04), post: new RoundedBoxGeometry(0.12, 1.4, 0.26, 3, 0.04), strip: new THREE.BoxGeometry(len - 0.4, 0.05, 0.02) };
    wallGeoCache.set(len, G);
  }
  mesh(G.panel, S.panelMat, g, [0, 0.75, 0]);
  mesh(G.rail, S.steel, g, [0, 1.33, 0]);
  mesh(G.base, S.baseMat, g, [0, 0.11, 0]);
  for (const x of [-len / 2 + 0.05, len / 2 - 0.05]) mesh(G.post, S.steel, g, [x, 0.7, 0]);
  // light strips on both faces glow when hit
  const lm = S.lightMat.clone(); g.userData.light = lm;
  for (const z of [0.085, -0.085]) mesh(G.strip, lm, g, [0, 1.15, z]).castShadow = false;
  const cs = contactShadow(len + 0.6, 0.9, 0.5); g.userData.cs = cs;
  return g;
}
let _en = null;
function ENERGY() {
  if (_en) return _en;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 3;
  for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { const cx = q * 22 + (r % 2) * 11, cy = r * 19 + 8; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11); } x.closePath(); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
  _en = new THREE.MeshBasicMaterial({ color: 0x5fc8ff, alphaMap: t, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  return _en;
}
export function resetRobot(r) {
  for (const P of r.userData.parts) { P.o.position.copy(P.p); P.o.quaternion.copy(P.q); P.v.set(0, 0, 0); P.w.set(0, 0, 0); P.rest = false; P.o.visible = true; }
  r.userData.dead = false; r.userData.t = 0; r.userData.flash = 0; r.userData.M.shell.emissive.setHex(0); r.userData.M.eye.emissiveIntensity = 3;
}

const RB = {};
function robotMats() {
  if (RB.shell) return RB;
  RB.shell = new THREE.MeshPhysicalMaterial({ color: 0xd9dde2, metalness: 0.2, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  RB.gun = new THREE.MeshPhysicalMaterial({ color: 0x3a414c, metalness: 0.9, roughness: 0.35 });
  RB.orange = new THREE.MeshPhysicalMaterial({ color: 0xff6a1a, roughness: 0.4, clearcoat: 0.8 });
  RB.eye = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff3b2a, emissiveIntensity: 3 });
  RB.rubber = new THREE.MeshPhysicalMaterial({ color: 0x1a1c20, roughness: 0.85 });
  return RB;
}
// training drone on a pivot base — glossy shell, gunmetal joints, glowing visor
export function makeRobot() {
  const M0 = robotMats(), M = { ...M0, shell: M0.shell.clone(), eye: M0.eye.clone() }, g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.12, 40), M.gun, g, [0, 0.06, 0]);
  mesh(new THREE.TorusGeometry(0.43, 0.025, 8, 40), M.orange, g, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
  mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.4, 16), M.gun, g, [0, 0.32, 0]);
  const torso = mesh(new RoundedBoxGeometry(0.62, 0.62, 0.46, 5, 0.14), M.shell, g, [0, 0.78, 0]);
  mesh(new RoundedBoxGeometry(0.4, 0.3, 0.06, 3, 0.03), M.gun, g, [0, 0.76, 0.22]); // chest plate recess
  mesh(new THREE.CircleGeometry(0.09, 32), M.orange, g, [0, 0.76, 0.252]); // target dot
  mesh(new THREE.RingGeometry(0.11, 0.135, 32), M.shell, g, [0, 0.76, 0.252]);
  // head
  mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 12), M.gun, g, [0, 1.12, 0]);
  const head = mesh(new RoundedBoxGeometry(0.42, 0.24, 0.32, 4, 0.1), M.shell, g, [0, 1.27, 0]);
  mesh(new RoundedBoxGeometry(0.32, 0.07, 0.04, 3, 0.025), M.eye, g, [0, 1.28, 0.155]).castShadow = false;
  mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), M.gun, g, [0.12, 1.46, -0.04]);
  mesh(new THREE.SphereGeometry(0.022, 10, 8), M.orange, g, [0.12, 1.55, -0.04]);
  // arms
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.085, 16, 12), M.gun, g, [0.36 * s, 0.92, 0]);
    const a = mesh(new THREE.CapsuleGeometry(0.06, 0.26, 4, 12), M.shell, g, [0.42 * s, 0.72, 0.03], [0.2, 0, 0.15 * s]);
    mesh(new RoundedBoxGeometry(0.11, 0.1, 0.12, 3, 0.03), M.rubber, g, [0.45 * s, 0.53, 0.07]);
  }
  // everything above the pole breaks apart on hit
  const parts = g.children.slice(3).map(o => ({ o, p: o.position.clone(), q: o.quaternion.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), rest: false }));
  // front energy shield (shielded type) + generator ring
  const en = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.35, 40, 1, true, -1.2, 2.4), ENERGY());
  en.position.y = 0.85; en.renderOrder = 2; g.add(en);
  const gg = new THREE.TorusGeometry(0.5, 0.04, 8, 40, 2.4); gg.rotateZ(Math.PI / 2 - 1.2); gg.rotateX(Math.PI / 2);
  const gen = mesh(gg, M.gun, g, [0, 0.16, 0]);
  g.userData = { M, parts, energy: en, gen, flash: 0 };
  return g;
}
