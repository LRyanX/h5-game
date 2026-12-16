// Stage landmarks + hazards: lantern village and goat, cliff ledge and falling rocks,
// tunnel / stone arch bridge / waterfall with wet stone, forest shortcut and tractor,
// red-maple temple gates and the summit observatory.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ROAD_W, W2 } from './track.js';
import { wallStrip, ribbon, rangesExcept } from './world.js';
import { signTexture, rnd } from './tex.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
const tP = V(), tT = V(), tL = V();
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(0.3, 'rgba(255,140,60,0.55)'); gr.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const headingOf = t => Math.atan2(t.x, t.z);
function place(obj, P, s, x, yOff = 0, yaw = 0) { P.pose(s, tP, tT, tL); obj.position.copy(tP).addScaledVector(tL, x); obj.position.y += yOff; obj.rotation.y = headingOf(tT) + yaw; return obj; }
function shadowOn(g) { g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; }
function warnSign(text, sub) {
  return signTexture((g, w, h) => {
    g.fillStyle = '#fcbf49'; g.beginPath(); g.moveTo(w / 2, 10); g.lineTo(w - 10, h - 30); g.lineTo(10, h - 30); g.closePath(); g.fill();
    g.lineWidth = 12; g.strokeStyle = '#b3261e'; g.stroke();
    g.fillStyle = '#1b1b1b'; g.font = '900 34px Arial Black, Arial'; g.textAlign = 'center'; g.fillText(text, w / 2, h * 0.62);
    if (sub) { g.font = '800 22px Arial'; g.fillText(sub, w / 2, h * 0.75); }
  });
}
function roadSign(scene, S, s, x, tex, yaw = 0, w = 1.6, h = 1.6) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5 }));
  face.position.y = 2.3; g.add(face);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), new THREE.MeshStandardMaterial({ color: '#8d9298', metalness: 0.7, roughness: 0.4 })); pole.position.y = 1.1; g.add(pole);
  place(g, S, s, x, 0, Math.PI + yaw); scene.add(shadowOn(g)); return g;
}

export function buildLandmarks(scene, S, H, X, out) {
  const f = { village, cliff, falls, forest, summit }[S.def.key];
  return f ? f(scene, S, H, X, out) : {};
}

// ------------------------------------------------------------------ village
function village(scene, S, H, X) {
  const houses = [], lanterns = [], poles = [];
  const straight = i => Math.abs(S.K[i]) < 0.004;
  // houses along both sides of the legs, facing the road
  for (let i = 60; i < S.N - 90; i += 22) {
    if (!straight(i) || !straight(Math.min(S.N, i + 12))) continue;
    for (const sd of [1, -1]) {
      if (rnd() < 0.2) continue;
      const p = S.P[i], l = S.L[i], o = sd * (W2 + 7.2 + rnd() * 1.5), x = p.x + l.x * o, z = p.z + l.z * o;
      const n = S.nearest(x, z); if (n.d < W2 + 5.5) continue;
      const w = 5 + rnd() * 2.4, d = 4.6 + rnd() * 1.6, h = 3.6 + rnd() * 1.8;
      houses.push({ x, z, y: Math.min(H(x, z), p.y + 2.5) - 0.4, yaw: Math.atan2(-l.x * sd, -l.z * sd), w, d, h });
    }
  }
  const nH = houses.length;
  const wallG = new THREE.BoxGeometry(1, 1, 1); wallG.translate(0, 0.5, 0);
  const roofG = new THREE.BufferGeometry();
  { // gable prism, ridge along x
    const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0, -0.5, 0, 0.5, 0.5, 0, 0.5];
    roofG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    roofG.setIndex([0, 3, 1, 1, 3, 2, 4, 5, 2, 4, 2, 3, 0, 4, 3, 1, 2, 5, 0, 1, 5, 0, 5, 4]);
    roofG.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 2, 1.2, 0, 1.2, 0, 0, 2, 0], 2));
    roofG.computeVertexNormals();
  }
  const winG = new THREE.PlaneGeometry(0.9, 1.1);
  const walls = new THREE.InstancedMesh(wallG, new THREE.MeshStandardMaterial({ map: X.stone, color: '#f0e4d0', roughness: 0.9 }), nH);
  const roofs = new THREE.InstancedMesh(roofG, new THREE.MeshStandardMaterial({ map: X.roof, color: '#8a8a96', roughness: 0.7, side: THREE.DoubleSide }), nH);
  const wins = new THREE.InstancedMesh(winG, new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffb050', emissiveIntensity: 1.1, roughness: 0.4 }), nH * 2);
  const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 0.8 }), nH * 2);
  houses.forEach((hs, k) => {
    ee.set(0, hs.yaw, 0); qq.setFromEuler(ee);
    m4.compose(V(hs.x, hs.y, hs.z), qq, V(hs.w, hs.h, hs.d)); walls.setMatrixAt(k, m4);
    m4.compose(V(hs.x, hs.y + hs.h, hs.z), qq, V(hs.w + 0.9, 1.6 + hs.w * 0.12, hs.d + 0.9)); roofs.setMatrixAt(k, m4);
    const fwd = V(Math.sin(hs.yaw), 0, Math.cos(hs.yaw)), rt = V(Math.cos(hs.yaw), 0, -Math.sin(hs.yaw));
    for (let j = 0; j < 2; j++) {
      const p = V(hs.x, hs.y + hs.h * 0.55, hs.z).addScaledVector(fwd, hs.d / 2 + 0.02).addScaledVector(rt, (j ? 1 : -1) * hs.w * 0.25);
      m4.compose(p, qq, V(1, 1, 1)); wins.setMatrixAt(k * 2 + j, m4);
      const b = V(hs.x, hs.y + hs.h * (j ? 0.98 : 0.35), hs.z).addScaledVector(fwd, hs.d / 2 + 0.08);
      m4.compose(b, qq, V(hs.w + 0.1, 1, 1)); beams.setMatrixAt(k * 2 + j, m4);
    }
  });
  for (const m of [walls, roofs, beams]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
  scene.add(wins);

  // lantern strings across the road
  for (let i = 90; i < S.N - 60; i += 46) {
    if (!straight(i)) continue;
    const p = S.P[i], l = S.L[i], a = p.clone().addScaledVector(l, W2 + 1.3), b = p.clone().addScaledVector(l, -(W2 + 1.3));
    poles.push(a, b);
    const top = 4.8;
    for (let k = 1; k <= 5; k++) { const t = k / 6, q = a.clone().lerp(b, t); q.y += top - 0.9 * Math.sin(t * Math.PI) - 0.45; lanterns.push(q); }
  }
  const poleM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.12, 5, 8).translate(0, 2.5, 0), new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 0.8 }), poles.length);
  poles.forEach((p, k) => { m4.makeTranslation(p.x, p.y, p.z); poleM.setMatrixAt(k, m4); }); poleM.castShadow = true; scene.add(poleM);
  const lanG = new THREE.SphereGeometry(0.3, 14, 10); lanG.scale(1, 1.3, 1);
  const lanM = new THREE.MeshStandardMaterial({ color: '#ff6a2a', emissive: '#ff4a12', emissiveIntensity: 1.5, roughness: 0.6 });
  const lan = new THREE.InstancedMesh(lanG, lanM, lanterns.length);
  const capM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10), new THREE.MeshStandardMaterial({ color: '#1a1410' }), lanterns.length * 2);
  lanterns.forEach((p, k) => { m4.makeTranslation(p.x, p.y, p.z); lan.setMatrixAt(k, m4); m4.makeTranslation(p.x, p.y + 0.42, p.z); capM.setMatrixAt(k * 2, m4); m4.makeTranslation(p.x, p.y - 0.42, p.z); capM.setMatrixAt(k * 2 + 1, m4); });
  scene.add(lan, capM);
  const lp = []; for (let i = 0; i < poles.length; i += 2) { const a = poles[i], b = poles[i + 1]; for (let k = 0; k < 12; k++) { const t0 = k / 12, t1 = (k + 1) / 12; for (const t of [t0, t1]) { const q = a.clone().lerp(b, t); q.y += 4.8 - 0.9 * Math.sin(t * Math.PI); lp.push(q.x, q.y, q.z); } } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#2a1a10' })));
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(lanterns.flatMap(p => [p.x, p.y, p.z]), 3));
  scene.add(new THREE.Points(gp, new THREE.PointsMaterial({ map: glowTex(), size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb070' })));

  // goat
  const hz = S.hazards.find(h => h.type === 'goat');
  const goat = makeGoat(); scene.add(goat);
  const gs = { type: 'goat', s: hz.s, x: 0, r: 1.1, len: 1.6, mesh: goat, hit: false, t: 0, fly: V() };
  const reset = () => { gs.hit = false; gs.x = 3.2; gs.t = 0; goat.rotation.set(0, 0, 0); goat.visible = true; };
  reset();
  const update = (dt) => {
    if (gs.hit) { goat.position.addScaledVector(gs.fly, dt); gs.fly.y -= 12 * dt; goat.rotation.x += dt * 8; if (goat.position.y < S.yAt(gs.s) - 6) goat.visible = false; return; }
    gs.t += dt; gs.x = Math.sin(gs.t * 0.45) * 3.2;
    place(goat, S, gs.s, gs.x, 0, Math.cos(gs.t * 0.45) > 0 ? Math.PI / 2 : -Math.PI / 2);
    goat.children[0].position.y = 0.72 + Math.abs(Math.sin(gs.t * 6)) * 0.04;
  };
  const keepOut = (x, z) => houses.some(h => (h.x - x) ** 2 + (h.z - z) ** 2 < 64);
  return { hazards: [gs], update, reset, keepOut };
}
function makeGoat() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 0.72;
  const fur = new THREE.MeshStandardMaterial({ color: '#efe8dc', roughness: 0.95 }), dark = new THREE.MeshStandardMaterial({ color: '#3a2e26', roughness: 0.8 }), horn = new THREE.MeshStandardMaterial({ color: '#8a7a64', roughness: 0.5 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.75, 6, 12), fur); torso.rotation.z = Math.PI / 2; body.add(torso);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 4, 8), fur); neck.position.set(0.52, 0.28, 0); neck.rotation.z = -0.7; body.add(neck);
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.24, 0.24, 2, 0.08), fur); head.position.set(0.72, 0.48, 0); head.rotation.z = -0.35; body.add(head);
  for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.3, 6), horn); h.position.set(0.62, 0.68, s * 0.07); h.rotation.z = 0.7; body.add(h); const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), dark); e.position.set(0.8, 0.53, s * 0.11); body.add(e); }
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), fur); beard.position.set(0.86, 0.3, 0); beard.rotation.z = Math.PI; body.add(beard);
  for (const [x, z] of [[0.35, 0.16], [0.35, -0.16], [-0.35, 0.16], [-0.35, -0.16]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.6, 6), fur); leg.position.set(x, -0.42, z); body.add(leg); const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 6), dark); hoof.position.set(x, -0.72, z); body.add(hoof); }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), fur); tail.position.set(-0.68, 0.2, 0); tail.rotation.z = 2.2; body.add(tail);
  g.scale.setScalar(1.25);
  return shadowOn(g);
}

// ------------------------------------------------------------------ cliff
function cliff(scene, S, H, X, out) {
  // river far below in the valley, following the road at a distance
  const riverPts = [];
  {
    const pos = [], idx = [], uv = [];
    for (let i = 0; i <= S.N; i += 8) {
      const p = S.P[i], l = S.L[i];
      for (const o of [-48, -64]) { const x = p.x + l.x * o, z = p.z + l.z * o; pos.push(x, p.y - 92.5, z); uv.push(o === -48 ? 0 : 1, S.s[i] / 20); }
    }
    for (let k = 0; k < pos.length / 6 - 1; k++) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const wt = X.water.clone(); wt.needsUpdate = true; wt.repeat.set(1, 1);
    const river = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wt, color: '#5a8aa0', roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide }));
    scene.add(river); riverPts.push(wt);
  }
  // ledge: timber struts into the cliff under the deck
  const f = S.forks[0];
  if (f) {
    const B = f.branch, n = Math.floor(B.N / 8), strut = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.25, 4.2), new THREE.MeshStandardMaterial({ map: X.bark, color: '#6a4a32' }), n * 2);
    let k = 0;
    for (let i = 4; i < B.N - 4 && k < n * 2; i += 8) {
      const p = B.P[i], l = B.L[i];
      for (const o of [-B.w2 + 0.4, B.w2 - 0.4]) { const base = p.clone().addScaledVector(l, o); base.y -= 0.2; const end = base.clone().addScaledVector(l, 1.6 * Math.sign(-o) * 0 + 1.4); end.y -= 3.6; const mid = base.clone().add(end).multiplyScalar(0.5); m4.lookAt(base, end, V(0, 1, 0)); qq.setFromRotationMatrix(m4); m4.compose(mid, qq, V(1, 1, 1)); strut.setMatrixAt(k++, m4); }
    }
    strut.count = k; strut.castShadow = true; scene.add(strut);
    const deck = new THREE.Mesh(ribbon(B, B.w2 + 0.5, -B.w2 - 0.5, -0.35, -0.35, 2, 2), new THREE.MeshStandardMaterial({ map: X.plank, color: '#6a4a30', side: THREE.DoubleSide })); scene.add(deck);
    roadSign(scene, S, f.s0 - 30, -(W2 + 1.6), signTexture((g, w, h) => { g.fillStyle = '#1b4332'; g.beginPath(); g.roundRect(6, 40, w - 12, h - 80, 18); g.fill(); g.strokeStyle = '#fcbf49'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#fcbf49'; g.font = '900 40px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('LEDGE', w / 2, 112); g.beginPath(); g.moveTo(w / 2 - 40, 150); g.lineTo(w / 2 + 30, 150); g.lineTo(w / 2 + 30, 130); g.lineTo(w / 2 + 70, 165); g.lineTo(w / 2 + 30, 200); g.lineTo(w / 2 + 30, 180); g.lineTo(w / 2 - 40, 180); g.fill(); }), 0, 1.8, 1.8);
  }
  // falling rocks: three drop points in the zone, rocks fall from the hill side and stay on the road
  const hz = S.hazards.find(h => h.type === 'rocks');
  roadSign(scene, S, hz.s0 - 40, W2 + 1.4, warnSign('ROCKS', 'FALLING'), 0, 1.7, 1.7);
  const rockG = new THREE.DodecahedronGeometry(0.95, 1); { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } rockG.computeVertexNormals(); }
  const rockM = new THREE.MeshStandardMaterial({ map: X.rock, color: '#a89888', roughness: 0.95 });
  const rocks = [0.15, 0.5, 0.85].map((t, k) => { const m = new THREE.Mesh(rockG, rockM); m.castShadow = true; scene.add(m); return { type: 'rock', s: hz.s0 + (hz.s1 - hz.s0) * t, x: [1.8, -1.2, 0.6][k], r: 1.1, len: 1.6, mesh: m, state: 'wait', y: 0, vy: 0, hit: false }; });
  const reset = () => rocks.forEach(r => { r.state = 'wait'; r.mesh.visible = false; r.hit = false; });
  reset();
  const update = (dt, t, ctx) => {
    for (const w of riverPts) w.offset.y -= dt * 0.25;
    for (const r of rocks) {
      if (r.state === 'wait') { if (ctx && ctx.playerS > r.s - 62 && ctx.playerS < r.s) { r.state = 'fall'; r.y = 16; r.vy = 0; r.mesh.visible = true; r.xs = W2 + 2; } continue; }
      if (r.state === 'fall') { r.vy -= 22 * dt; r.y += r.vy * dt; r.xs += (r.x - r.xs) * Math.min(1, dt * 3); if (r.y <= 0.75) { r.y = 0.75; r.state = 'rest'; out.onRock && out.onRock(r); } }
      place(r.mesh, S, r.s, r.xs, r.y); r.mesh.rotation.x += r.state === 'fall' ? dt * 4 : 0;
    }
  };
  return { hazards: rocks, update, reset };
}

// ------------------------------------------------------------------ falls (tunnel + bridge + waterfall)
function falls(scene, S, H, X, out) {
  const def = S.def, [t0, t1] = def.tunnel, [b0, b1] = def.bridge;
  const i0 = S.idx(t0), i1 = S.idx(t1);
  // tunnel tube: walls + vault
  {
    const prof = []; const R = W2 + 1.3, hw = 3.4;
    prof.push([R, -0.2], [R, hw]); for (let k = 1; k < 12; k++) { const a = k / 12 * Math.PI; prof.push([Math.cos(a) * R, hw + Math.sin(a) * 3.2]); } prof.push([-R, hw], [-R, -0.2]);
    const pos = [], uv = [], idx = [], W = prof.length;
    for (let i = i0; i <= i1; i++) { const p = S.P[i], l = S.L[i]; prof.forEach(([o, y], k) => { pos.push(p.x + l.x * o, p.y + y, p.z + l.z * o); uv.push(k / (W - 1) * 6, S.s[i] / 3); }); }
    for (let i = 0; i < i1 - i0; i++) for (let k = 0; k < W - 1; k++) { const a = i * W + k, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const tube = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: X.stone, color: '#9c968e', roughness: 0.9, side: THREE.DoubleSide }));
    tube.castShadow = true; tube.receiveShadow = true; scene.add(tube);
    // lamp strips along the vault
    const n = Math.floor((i1 - i0) / 14), lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 1.6), new THREE.MeshStandardMaterial({ color: '#fff2d0', emissive: '#ffd890', emissiveIntensity: 2.2 }), n * 2);
    let k = 0; for (let i = i0 + 7; i < i1 && k < n * 2; i += 14) { const p = S.P[i], l = S.L[i], t = S.T[i]; ee.set(0, headingOf(t), 0); qq.setFromEuler(ee); for (const o of [2.4, -2.4]) { m4.compose(V(p.x + l.x * o, p.y + hw + 2.6, p.z + l.z * o), qq, V(1, 1, 1)); lamps.setMatrixAt(k++, m4); } }
    lamps.count = k; scene.add(lamps);
    // portals: stone faces with an arch opening
    for (const [ss, dir] of [[t0, 1], [t1, -1]]) {
      const sh = new THREE.Shape(); sh.moveTo(-11, -3); sh.lineTo(11, -3); sh.lineTo(11, 11); sh.lineTo(-11, 11); sh.lineTo(-11, -3);
      const hole = new THREE.Path(); hole.moveTo(R - 0.1, -3); hole.lineTo(R - 0.1, hw); hole.absarc(0, hw, R - 0.1, 0, Math.PI, false); hole.lineTo(-R + 0.1, -3); hole.lineTo(R - 0.1, -3); sh.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: false }); geo.translate(0, 0, -0.6);
      const st = X.stone.clone(); st.repeat.set(0.18, 0.18); st.needsUpdate = true;
      const face = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: st, color: '#cfc4b2', roughness: 0.9 }));
      place(face, S, ss, 0, 0); face.rotation.y += Math.PI; face.castShadow = true; face.receiveShadow = true; scene.add(face);
      // keystone ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.3, 0.35, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: '#b8ab98', roughness: 0.8 }));
      place(ring, S, ss + dir * 0.7, 0, hw); scene.add(ring);
    }
  }
  // stone arch bridge
  {
    const st = X.stone.clone(); st.repeat.set(0.25, 0.25); st.needsUpdate = true;
    const stoneM = new THREE.MeshStandardMaterial({ map: st, color: '#d4c8b4', roughness: 0.9 });
    const spans = 4, L = (b1 - b0) / spans;
    for (let k = 0; k < spans; k++) {
      const sm = b0 + L * (k + 0.5);
      S.pose(sm, tP, tT, tL);
      const floor = Math.min(H(tP.x + tL.x * 6, tP.z + tL.z * 6), H(tP.x - tL.x * 6, tP.z - tL.z * 6), tP.y - 4) - 6;
      const depth = tP.y - floor, r = L / 2 - 1.3;
      const sh = new THREE.Shape(); sh.moveTo(-L / 2, -depth); sh.lineTo(L / 2, -depth); sh.lineTo(L / 2, 0); sh.lineTo(-L / 2, 0); sh.lineTo(-L / 2, -depth);
      const top = -Math.min(depth - 1, 2.2) - r;
      const hole = new THREE.Path(); hole.moveTo(r, -depth); hole.lineTo(r, top); hole.absarc(0, top, r, 0, Math.PI, false); hole.lineTo(-r, -depth); hole.lineTo(r, -depth); sh.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: ROAD_W + 1.2, bevelEnabled: false }); geo.translate(0, 0, -(ROAD_W + 1.2) / 2); geo.rotateY(Math.PI / 2);
      const m = new THREE.Mesh(geo, stoneM); m.position.set(tP.x, tP.y - 0.15, tP.z); m.rotation.y = headingOf(tT);
      m.castShadow = true; m.receiveShadow = true; scene.add(m);
    }
    const ib0 = S.idx(b0 - 2), ib1 = S.idx(b1 + 2);
    for (const sd of [1, -1]) { const p = new THREE.Mesh(wallStrip(S, sd * (W2 + 0.15), 0.55, 0.95, [[ib0, ib1]], 2), new THREE.MeshStandardMaterial({ map: X.stone, color: '#e2d6c2', roughness: 0.9, side: THREE.DoubleSide })); p.castShadow = true; scene.add(p); }
  }
  // waterfall into the gorge beside the bridge (upstream side), river below, mist
  const G = out.gorge, upd = [];
  {
    const at = G.Bm.clone().addScaledVector(G.Lb, 38.5);
    const topY = H(at.x + G.Lb.x * 5, at.z + G.Lb.z * 5) + 0.6, botY = H(at.x - G.Lb.x * 5, at.z - G.Lb.z * 5);
    const hgt = topY - botY, wt = X.water.clone(); wt.repeat.set(2, hgt / 14); wt.needsUpdate = true;
    const fallM = new THREE.MeshStandardMaterial({ map: wt, color: '#e8f4f8', transparent: true, opacity: 0.88, roughness: 0.2, emissive: '#6a8a98', emissiveIntensity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    const fallG = new THREE.PlaneGeometry(13, hgt, 6, 12); { const p = fallG.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + hgt / 2) / hgt; p.setZ(i, (1 - t) * (1 - t) * -3 + Math.sin(p.getX(i) * 0.9) * 0.4); } fallG.computeVertexNormals(); }
    const fall = new THREE.Mesh(fallG, fallM); fall.position.set(at.x, (topY + botY) / 2, at.z); fall.rotation.y = Math.atan2(-G.Lb.x, -G.Lb.z); scene.add(fall);
    upd.push(dt => { wt.offset.y += dt * 1.6; });
    // rivers (upper and lower)
    const riv = (from, to, y) => {
      const a = G.Bm.clone().addScaledVector(G.Lb, from), b = G.Bm.clone().addScaledVector(G.Lb, to), len = Math.abs(to - from);
      const g = new THREE.PlaneGeometry(12, len); g.rotateX(-Math.PI / 2);
      const t = X.water.clone(); t.repeat.set(1, len / 12); t.needsUpdate = true;
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, color: '#6a9ab0', roughness: 0.1, metalness: 0.2 }));
      m.position.copy(a).add(b).multiplyScalar(0.5); m.position.y = y; m.rotation.y = Math.atan2(G.Lb.x, G.Lb.z); scene.add(m);
      upd.push(dt => { t.offset.y += dt * 0.5 * Math.sign(from - to); });
    };
    riv(40, 260, topY - 0.7); riv(37, -260, botY + 0.4);
    // foam + mist
    const foam = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 60 }, (_, i) => i % 3 === 1 ? botY + Math.random() * 3 : 0), 3)), new THREE.PointsMaterial({ map: glowTex(), color: '#ffffff', size: 7, transparent: true, opacity: 0.55, depthWrite: false }));
    const fp = foam.geometry.attributes.position; for (let i = 0; i < 20; i++) { const o = (Math.random() - 0.5) * 13, d = -Math.random() * 6; fp.setXYZ(i, at.x + G.Tb.x * o - G.Lb.x * (2 - d), botY + Math.random() * 4, at.z + G.Tb.z * o - G.Lb.z * (2 - d)); }
    foam.material.color.set('#e8f2f4'); scene.add(foam);
    upd.push((dt, t) => { foam.material.size = 7 + Math.sin(t * 3) * 1.2; });
  }
  // wet stone patches: glossy dark puddles
  {
    const pt = signTexture((g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 9; i++) { const x = 30 + Math.random() * (w - 60), y = Math.random() * h, r = 20 + Math.random() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); } }, 256, 256);
    const wm = new THREE.MeshStandardMaterial({ color: '#2a3a46', alphaMap: pt, transparent: true, roughness: 0.04, metalness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, envMapIntensity: 1.6 });
    for (const [a, b] of S.wet) { const m = new THREE.Mesh(ribbon(S, W2, -W2, 0.02, 0.02, b - a, 2, S.idx(a), S.idx(b)), wm); scene.add(m); }
    roadSign(scene, S, S.wet[0][0] - 30, W2 + 1.4, warnSign('WET', 'SLIPPERY'), 0, 1.6, 1.6);
  }
  const keepOut = (x, z) => { const dx = x - G.Bm.x, dz = z - G.Bm.z, al = dx * G.Tb.x + dz * G.Tb.z; return Math.abs(al) < 22; };
  return { hazards: [], update: (dt, t) => upd.forEach(f => f(dt, t)), keepOut };
}

// ------------------------------------------------------------------ forest
function forest(scene, S, H, X) {
  const f = S.forks[0];
  roadSign(scene, S, f.s0 - 34, W2 + 1.6, signTexture((g, w, h) => { g.fillStyle = '#6a4424'; g.beginPath(); g.roundRect(8, 50, w - 16, h - 100, 14); g.fill(); g.strokeStyle = '#2a1a0c'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#fcbf49'; g.font = '900 34px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('SHORTCUT', w / 2, 112); g.beginPath(); g.moveTo(w / 2 + 40, 150); g.lineTo(w / 2 - 30, 150); g.lineTo(w / 2 - 30, 130); g.lineTo(w / 2 - 70, 165); g.lineTo(w / 2 - 30, 200); g.lineTo(w / 2 - 30, 180); g.lineTo(w / 2 + 40, 180); g.fill(); }), 0, 1.8, 1.8);
  // jump ramp boards
  const ramp = S.def.bump.find(b => b[3] === 'ramp');
  if (ramp) {
    const tex = signTexture((g, w, h) => { for (let i = -4; i < 12; i++) { g.fillStyle = i % 2 ? '#1b1b1b' : '#fcbf49'; g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 32 + 64, h); g.lineTo(i * 32 + 64, h); g.fill(); } }, 256, 64);
    for (const sd of [1, -1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.6, 3.2), new THREE.MeshStandardMaterial({ map: tex })); place(b, S, ramp[1] - 2, sd * (W2 + 0.4), 0.6); b.rotation.order = 'YXZ'; scene.add(b); }
    roadSign(scene, S, ramp[0] - 30, W2 + 1.4, warnSign('JUMP', 'AHEAD'), 0, 1.6, 1.6);
  }
  // sun shafts through the canopy
  {
    const c = document.createElement('canvas'); c.width = 16; c.height = 128; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,210,140,0)'); gr.addColorStop(0.4, 'rgba(255,210,140,0.32)'); gr.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, 16, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    for (let k = 0; k < 10; k++) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.5 + rnd() * 2, 22), m); place(sh, S, 60 + k * (S.len - 120) / 10, (rnd() - 0.5) * 8, 9); sh.rotation.z = 0.5; sh.rotation.y += rnd() * 3; scene.add(sh); }
  }
  // tractor on the main road around the shortcut
  const hz = S.hazards.find(h => h.type === 'tractor');
  const tr = makeTractor(); scene.add(tr);
  const ts = { type: 'tractor', s: hz.s, x: hz.x, r: 1.5, len: 2.6, mesh: tr, v: hz.v, s0: hz.s, hit: false, moving: false };
  const reset = () => { ts.s = ts.s0; ts.moving = false; place(tr, S, ts.s, ts.x, 0); };
  reset();
  const update = (dt, t, ctx) => {
    if (ctx && ctx.racing) ts.moving = true;
    if (ts.moving && ts.s < S.len - 30) ts.s += ts.v * dt;
    place(tr, S, ts.s, ts.x, 0); tr.children.forEach(c => { if (c.userData.wheel) c.rotation.x -= ts.v * dt / c.userData.wheel; });
    tr.userData.beacon.material.emissiveIntensity = 1 + Math.sin(t * 9) * 0.9;
  };
  return { hazards: [ts], update, reset };
}
function makeTractor() {
  const g = new THREE.Group();
  const green = new THREE.MeshPhysicalMaterial({ color: '#2f7a3e', roughness: 0.4, clearcoat: 0.5 }), yel = new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 }), blk = new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.85 }), glass = new THREE.MeshStandardMaterial({ color: '#203040', roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.6 });
  const hood = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.9, 2.0, 2, 0.12), green); hood.position.set(0, 1.25, 0.9); g.add(hood);
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.7, 1.4, 2, 0.1), green); body.position.set(0, 1.2, -0.6); g.add(body);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.3, 1.3, 2, 0.1), glass); cab.position.set(0, 2.2, -0.6); g.add(cab);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.12, 1.5, 2, 0.05), green); roof.position.set(0, 2.9, -0.6); g.add(roof);
  for (const [x, z] of [[0.7, 0.05], [-0.7, 0.05], [0.7, -1.25], [-0.7, -1.25]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), blk); p.position.set(x, 2.2, z - 0.0 + (z > 0 ? 0 : 0)); g.add(p); }
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8), blk); ex.position.set(0.4, 2.1, 1.5); g.add(ex);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff8a1a', emissive: '#ff7a00', emissiveIntensity: 1.5 })); beacon.position.set(0, 3.05, -0.6); g.add(beacon); g.userData.beacon = beacon;
  for (const [x, z, r, w] of [[0.95, -0.7, 0.85, 0.5], [-0.95, -0.7, 0.85, 0.5], [0.75, 1.45, 0.45, 0.3], [-0.75, 1.45, 0.45, 0.3]]) {
    const wh = new THREE.Group(); wh.position.set(x, r, z); wh.userData.wheel = r;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), blk); t.rotation.z = Math.PI / 2; wh.add(t);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 12), yel); h.rotation.z = Math.PI / 2; wh.add(h);
    g.add(wh);
  }
  return shadowOn(g);
}

// ------------------------------------------------------------------ summit
function summit(scene, S, H, X) {
  const def = S.def;
  const red = new THREE.MeshPhysicalMaterial({ color: '#c0281c', roughness: 0.4, clearcoat: 0.7 }), black = new THREE.MeshStandardMaterial({ color: '#1a1414', roughness: 0.6 });
  // temple gates spanning the road
  for (const fr of def.gates) {
    const g = new THREE.Group(), span = W2 + 0.9;
    for (const sd of [1, -1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 6.4, 16), red); p.position.set(sd * span, 3.2, 0); g.add(p);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), black); base.position.set(sd * span, 0.25, 0); g.add(base);
    }
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.2, 0.35, 0.3), red); nuki.position.y = 5.0; g.add(nuki);
    const kg = new THREE.BoxGeometry(span * 2 + 3.4, 0.45, 0.6, 16, 1, 1); { const p = kg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (span + 1.7); p.setY(i, p.getY(i) + x * x * 0.45); } kg.computeVertexNormals(); }
    const kasa = new THREE.Mesh(kg, red); kasa.position.y = 6.25; g.add(kasa);
    const cap = new THREE.Mesh(kg.clone().scale(1.02, 0.5, 1.15), black); cap.position.y = 6.55; g.add(cap);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.12), black); plaque.position.y = 5.65; g.add(plaque);
    place(g, S, S.len * fr, 0, 0); scene.add(shadowOn(g));
  }
  // stone lanterns along the road
  const spots = []; for (let i = 80; i < S.N - 40; i += 36) spots.push([i, (i / 36) % 2 ? 1 : -1]);
  const stoneM = new THREE.MeshStandardMaterial({ map: X.stone, color: '#cfc6b8', roughness: 0.9 });
  const parts = [[new THREE.CylinderGeometry(0.35, 0.45, 0.3, 8), 0.15], [new THREE.CylinderGeometry(0.14, 0.18, 0.9, 8), 0.75], [new THREE.BoxGeometry(0.55, 0.45, 0.55), 1.4], [new THREE.ConeGeometry(0.55, 0.45, 4), 1.85]];
  const ims = parts.map(([g]) => new THREE.InstancedMesh(g, stoneM, spots.length));
  const glow = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.3, 0.58), new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb060', emissiveIntensity: 1.4 }), spots.length);
  spots.forEach(([i, sd], k) => { const p = S.P[i], l = S.L[i], o = sd * (W2 + 2.2); parts.forEach(([, y], j) => { ee.set(0, j === 3 ? Math.PI / 4 : 0, 0); qq.setFromEuler(ee); m4.compose(V(p.x + l.x * o, p.y + y, p.z + l.z * o), qq, V(1, 1, 1)); ims[j].setMatrixAt(k, m4); }); m4.makeTranslation(p.x + l.x * o, p.y + 1.4, p.z + l.z * o); glow.setMatrixAt(k, m4); });
  ims.forEach(m => { m.castShadow = true; scene.add(m); }); scene.add(glow);
  // observatory on the peak beyond the finish
  S.pose(S.len, tP, tT, tL);
  const at = tP.clone().addScaledVector(tT.clone().setY(0).normalize(), 22);
  const obs = new THREE.Group(); obs.position.set(at.x, tP.y + 0.3, at.z);
  const white = new THREE.MeshPhysicalMaterial({ color: '#f2efe8', roughness: 0.35, clearcoat: 0.6 }), dome = new THREE.MeshPhysicalMaterial({ color: '#e8ecf0', metalness: 0.8, roughness: 0.22, clearcoat: 1 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(10, 11, 8, 32), stoneM); plinth.position.y = -4; obs.add(plinth);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 6, 32), white); drum.position.y = 3; obs.add(drum);
  const d = new THREE.Mesh(new THREE.SphereGeometry(6.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), dome); d.position.y = 6; obs.add(d);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.6, 6.4), black); slit.position.set(0, 8.4, 0); slit.rotation.x = 0.5; obs.add(slit);
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 4.5, 16), white); scope.position.set(0, 10.2, 1.6); scope.rotation.x = -0.9; obs.add(scope);
  const annex = new THREE.Mesh(new RoundedBoxGeometry(7, 3.5, 5, 2, 0.2), white); annex.position.set(7.5, 1.75, 0); obs.add(annex);
  for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), new THREE.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffb050', emissiveIntensity: 1 })); const a = k / 6 * Math.PI * 2; w.position.set(Math.sin(a) * 6.02, 3, Math.cos(a) * 6.02); w.rotation.y = a; obs.add(w); }
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7, 8), white); flagPole.position.set(-8, 3.5, 3); obs.add(flagPole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: '#f77f00', side: THREE.DoubleSide })); flag.position.set(-7.05, 6.3, 3); obs.add(flag);
  obs.rotation.y = headingOf(tT);
  scene.add(shadowOn(obs));
  const keepOut = (x, z) => (x - at.x) ** 2 + (z - at.z) ** 2 < 260;
  return { hazards: [], update: (dt, t) => { flag.rotation.y = Math.sin(t * 2) * 0.25; }, keepOut };
}
