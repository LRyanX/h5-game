// Hairpin Drift — five golden-hour mountain stages against three rivals.
// Swipe = lane / fork, hold = drift (drag tightens or widens), release banks charge, BOOST spends it.
import * as THREE from 'three';
import { makeRenderer, startLoop, studioEnv, skyGradient, contactShadow, audio, clamp, damp } from '../../kit/kit.js';
import { buildCar, WHEEL } from './car.js';
import { TRACKS, buildTrack, START_S, W2 } from './track.js';
import { buildWorld } from './world.js';
import { makeSim, LEVELS, TANK_MAX } from './sim.js';
import { makeRivals, RIVALS } from './rivals.js';
import { makeFx } from './fx.js';
import { sound } from './sound.js';

const canvas = document.getElementById('cv');
const renderer = makeRenderer(canvas);
const scene = new THREE.Scene();
studioEnv(renderer, scene, { intensity: 0.6 });

// ---- sky, sun, lights ----
const HAZE = new THREE.Color('#eeb07c');
const sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 32, 16), new THREE.MeshBasicMaterial({
  map: skyGradient(['#1f437e', '#2f5a98', '#5277ad', '#a99aa6', '#ffbf72', '#f6a45e', '#d98a54', '#a8704a', '#7a5238']),
  side: THREE.BackSide, fog: false, depthWrite: false }));
scene.add(sky);
scene.fog = new THREE.Fog(HAZE, 70, 640);
const sunDir = new THREE.Vector3(0.5, 0.16, -0.85).normalize();
const sunSprites = [];
{
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,210,1)'); gr.addColorStop(0.12, 'rgba(255,220,160,0.9)'); gr.addColorStop(0.4, 'rgba(255,190,120,0.25)'); gr.addColorStop(1, 'rgba(255,170,100,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  for (const [sc, col] of [[900, '#ffffff'], [160, '#fff2d0']]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, color: col }));
    sp.scale.setScalar(sc); scene.add(sp); sunSprites.push(sp);
  }
}
const hemi = new THREE.HemisphereLight('#b9c6e0', '#7a4a28', 0.6); scene.add(hemi);
const fill = new THREE.DirectionalLight('#ffe0c0', 0.9); scene.add(fill, fill.target);
const sunL = new THREE.DirectionalLight('#ffb764', 3.6);
sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048);
{ const sc = sunL.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 180; }
sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.03;
scene.add(sunL, sunL.target);

// ---- cars (player + three rivals, built once and reused across stages) ----
const { car, body, wheels, M: carM } = buildCar();
{
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.geometry, sky.material));
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(1500, 32), new THREE.MeshBasicMaterial({ color: '#5a3a24' })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -30; envScene.add(gnd);
  const pm = new THREE.PMREMGenerator(renderer); carM.glass.envMap = pm.fromScene(envScene, 0.02, 0.1, 4000).texture; pm.dispose();
  carM.glass.envMapIntensity = 1.4;
}
car.rotation.order = 'YXZ';
scene.add(car);
{ const cs = contactShadow(2.3, 5.0, 0.7); cs.position.y = 0.012; car.add(cs); }
const rivalCars = RIVALS.map(r => {
  const b = buildCar({ paintColor: r.paint, caliperColor: '#d0d0d0' });
  b.M.glass.envMap = carM.glass.envMap; b.M.glass.envMapIntensity = 1.4;
  b.car.rotation.order = 'YXZ';
  const cs = contactShadow(2.3, 5.0, 0.6); cs.position.y = 0.012; b.car.add(cs);
  scene.add(b.car); return b;
});

const worldRoot = new THREE.Group(); scene.add(worldRoot);
const fx = makeFx(scene);

// ---- camera ----
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3000);
let aspect = 1, VW = 1, VH = 1;
const lines = document.getElementById('lines'), lctx = lines.getContext('2d');
renderer.onFit((w, h) => { aspect = w / h; VW = w; VH = h; camera.aspect = aspect; camera.updateProjectionMatrix(); lines.width = w; lines.height = h; });

// ---- UI refs ----
const $ = id => document.getElementById(id);
const ui = { trk: $('trk'), time: $('time'), pos: $('pos'), prog: $('prog').firstElementChild, marks: [...$('prog').querySelectorAll('u')], spd: $('spd'), segs: [...$('segs').children], banner: $('banner'), go: $('go'), pop: $('pop'), hint: $('hint'), card: $('card'), box: $('box'), mute: $('mute'), boost: $('boost') };
ui.marks.slice(0, 3).forEach((m, k) => m.style.background = RIVALS[k].paint);
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
const ORD = ['', '1st', '2nd', '3rd', '4th'];
const STAR = '<svg viewBox="0 0 40 40"><path d="M20 3l5 11 12 1.3-9 8.2 2.6 11.8L20 29.4 9.4 35.3 12 23.5 3 15.3 15 14z"/></svg>';
let popT = -9;
function pop(text, color, prio = false) { const n = performance.now(); if (!prio && n - popT < 450) return; popT = n; ui.pop.textContent = text; ui.pop.style.color = color; ui.pop.classList.remove('go'); void ui.pop.offsetWidth; ui.pop.classList.add('go'); }

// ---- game state ----
const G = { ti: 0, S: null, sim: null, world: null, riv: null, phase: 'intro', t: 0, time: 0, endT: 0, results: [], trail: [], trailT: 0, shake: 0, boosts: 0, lastLv: 0, place: 4, finPlace: 0, taken: 0, gold: 0, forks: 0, hits: 0, hint: { drift: false, boost: false, lane: false } };
const inp = { ptr: false, mode: '', x0: 0, y0: 0, t0: 0, ox: 0, u: 0, kL: false, kR: false, kH: false };

function loadTrack(i) {
  if (G.world) G.world.dispose();
  G.ti = i;
  G.S = buildTrack(TRACKS[i]);
  G.world = buildWorld(worldRoot, G.S);
  G.sim = makeSim(G.S);
  G.riv = makeRivals(G.S, START_S);
  scene.fog.far = G.S.def.key === 'cliff' ? 820 : 640;
}
function startTrack(i) {
  if (!G.S || G.ti !== i) loadTrack(i);
  G.sim.reset(START_S); G.riv.reset(); G.world.resetItems();
  fx.clear(); lastSkid.forEach(l => l.ok = false);
  Object.assign(G, { phase: 'intro', t: 0, time: 0, endT: 0, trail: [], trailT: 0, shake: 0, boosts: 0, lastLv: 0, place: 4, finPlace: 0, taken: 0, gold: 0, forks: 0, hits: 0 });
  Object.assign(inp, { ptr: false, mode: '', u: 0 });
  const d = TRACKS[i];
  ui.trk.innerHTML = `Stage ${i + 1}/5 · <b>${d.name}</b>`;
  ui.banner.querySelector('small').textContent = `Stage ${i + 1} of 5 · Finish top 3`;
  ui.banner.querySelector('span').textContent = d.name;
  ui.banner.querySelector('.tip').textContent = d.tip;
  ui.banner.classList.remove('hide'); ui.go.classList.add('hide');
  ui.card.classList.remove('show');
  camInit = true; susp = suspV = 0;
  placeCar(0); placeRivals();
}

// ---- input: swipe = lane / fork, hold = drift, drag while drifting = line, BOOST button ----
const DRAG = () => Math.max(60, Math.min(VW, VH) * 0.2);
const SWIPE = () => Math.max(22, Math.min(VW, VH) * 0.06);
addEventListener('pointerdown', e => {
  if (e.target !== canvas) return;
  Object.assign(inp, { ptr: true, mode: 'pending', x0: e.clientX, y0: e.clientY, t0: performance.now(), ox: e.clientX, u: 0 });
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
addEventListener('pointermove', e => {
  if (!inp.ptr) return;
  const dx = e.clientX - inp.x0;
  if (inp.mode === 'pending' && Math.abs(dx) > SWIPE() && performance.now() - inp.t0 < 260) {
    inp.mode = 'swiped'; if (G.phase === 'race') { G.sim.lane(dx > 0 ? -1 : 1); G.hint.lane = true; }
  } else if (inp.mode === 'hold') inp.u = clamp((e.clientX - inp.ox) / DRAG(), -1, 1);
});
const up = () => { inp.ptr = false; inp.mode = ''; inp.u = 0; };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
function doBoost() { if (G.phase === 'race' && G.sim.boost()) { G.boosts++; G.hint.boost = true; } }
ui.boost.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); doBoost(); });
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') { inp.kH = true; e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyB') doBoost();
  if (e.code === 'ArrowLeft') { inp.kL = true; if (!G.sim.st.drifting && G.phase === 'race') G.sim.lane(1); }
  if (e.code === 'ArrowRight') { inp.kR = true; if (!G.sim.st.drifting && G.phase === 'race') G.sim.lane(-1); }
  if (e.code === 'Enter' && ui.card.classList.contains('show')) ui.box.querySelector('.btn')?.click();
});
addEventListener('keyup', e => {
  if (e.code === 'Space' || e.code === 'ArrowUp') inp.kH = false;
  if (e.code === 'ArrowLeft') inp.kL = false; if (e.code === 'ArrowRight') inp.kR = false;
});
ui.mute.addEventListener('pointerdown', e => e.stopPropagation());
ui.mute.addEventListener('click', () => { audio.setMuted(!audio.muted); ui.mute.classList.toggle('on', audio.muted); ui.mute.setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute'); });

// ---- car pose ----
const P = new THREE.Vector3(), T = new THREE.Vector3(), L = new THREE.Vector3(), tmp = new THREE.Vector3(), P2 = new THREE.Vector3();
let susp = 0, suspV = 0, rollS = 0, pitchS = 0, airPitch = 0;
function placeCar(dt) {
  const st = G.sim.st;
  st.path.pose(st.s, P, T, L);
  car.position.copy(P).addScaledVector(L, st.x); car.position.y = st.y;
  const head = Math.atan2(T.x, T.z);
  car.rotation.y = head + st.phi + st.beta;
  airPitch = damp(airPitch, st.air ? clamp(-st.vy * 0.02, -0.12, 0.12) : 0, 6, dt || 1);
  car.rotation.x = -Math.atan(T.y) + airPitch;
  if (dt > 0) {
    rollS = damp(rollS, clamp(st.ay * 0.0042, -0.075, 0.075), 8, dt);
    pitchS = damp(pitchS, clamp(-st.ax * 0.005, -0.045, 0.045), 7, dt);
    suspV += (-susp * 260 - suspV * 18) * dt; susp += suspV * dt;
  } else { rollS = pitchS = susp = suspV = 0; }
  body.rotation.z = rollS; body.rotation.x = pitchS; body.position.y = susp;
  const steer = st.drifting ? clamp(-st.beta * 0.9 + st.dDir * 0.1, -0.5, 0.5) : clamp(st.c * 2.63 + st.phi * 0.1, -0.45, 0.45);
  for (const w of wheels) { w.spin.rotation.x += st.v / WHEEL.r * dt; if (w.front) w.pivot.rotation.y = damp(w.pivot.rotation.y, steer, 12, dt || 1); }
}
function placeRivals(dt = 0) {
  const S = G.S;
  G.riv.list.forEach((r, k) => {
    const b = rivalCars[k];
    S.pose(Math.min(r.s, S.len), P2, T, L);
    b.car.position.copy(P2).addScaledVector(L, r.x);
    b.car.rotation.y = Math.atan2(T.x, T.z) + r.phi; b.car.rotation.x = -Math.atan(T.y);
    for (const w of b.wheels) { w.spin.rotation.x += r.v / WHEEL.r * dt; if (w.front) w.pivot.rotation.y = clamp(S.kAt(r.s) * 2.6, -0.4, 0.4); }
  });
}
const wheelWorld = (w, out) => out.setFromMatrixPosition(w.pivot.matrixWorld);

// ---- camera rig: chase, leans into drifts, FOV kicks with speed / boost ----
let camInit = true, camYaw = 0, lean = 0, fovK = 0, camY = 0;
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function placeCamera(dt) {
  const st = G.sim.st, portrait = aspect < 1, low = portrait && aspect > 0.62;
  st.path.pose(Math.min(st.s + 8, st.path.len), P, T, L);
  const want = Math.atan2(T.x, T.z) + st.phi * 0.5 + st.beta * 0.25;
  if (camInit) camYaw = want;
  let dy = want - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  camYaw += dy * (1 - Math.exp(-(st.drifting ? 4 : 5) * dt));
  fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw)); right.crossVectors(fwd, UP).normalize();
  lean = damp(lean, st.drifting ? st.dDir * (portrait ? 1.1 : 0.95) : 0, 2.5, dt);
  const boosting = st.boostT > 0;
  const back = (portrait ? (low ? 8.2 : 8.8) : 7.8) - (boosting ? 0.8 : 0), hgt = portrait ? (low ? 4.0 : 4.7) : 3.5;
  // the camera follows the car height smoothly (crests, jumps), never dips under the road it is over
  camY = camInit ? car.position.y : damp(camY, car.position.y, st.air ? 3 : 7, dt);
  const target = tmp.copy(car.position).addScaledVector(fwd, -back); target.y = camY + hgt;
  if (camInit) camPos.copy(target); else camPos.lerp(target, 1 - Math.exp(-9 * dt));
  camInit = false;
  camera.position.copy(camPos);
  if (G.shake > 0) { const a = G.shake * 0.35; camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; G.shake = Math.max(0, G.shake - dt * 2.6); }
  look.copy(car.position).addScaledVector(fwd, 10).addScaledVector(right, -lean); look.y = camY + (portrait ? (low ? -0.4 : -0.9) : 0.1);
  const base = portrait ? (low ? 60 : 64) : 52;
  fovK = damp(fovK, clamp((st.v - 16) * 0.4, 0, 9) + (boosting ? 11 : 0), boosting ? 6 : 3, dt);
  camera.fov = base + fovK;
  camera.updateProjectionMatrix();
  camera.lookAt(look);
  camera.rotateZ(-lean * 0.035);
  sunL.target.position.copy(car.position).addScaledVector(fwd, 8);
  sunL.position.copy(sunL.target.position).addScaledVector(sunDir, 90);
  fill.target.position.copy(car.position); fill.position.copy(car.position).add(tmp.set(-15, 45, 30));
  for (const sp of sunSprites) sp.position.copy(camera.position).addScaledVector(sunDir, sp.scale.x > 500 ? 1400 : 1390);
}

// ---- speed lines overlay ----
const SL = Array.from({ length: 48 }, () => ({ a: Math.random() * 6.28, r: Math.random(), l: 0.2 + Math.random() * 0.4 }));
function drawLines(dt) {
  const st = G.sim.st;
  lctx.clearRect(0, 0, VW, VH);
  const k = clamp((st.v - 26) / 14, 0, 1) * 0.65 + (st.boostT > 0 ? 0.6 : 0);
  if (k <= 0.02 || G.phase !== 'race') return;
  const cx = VW / 2, cy = VH * 0.42, R = Math.hypot(VW, VH) * 0.55;
  lctx.lineCap = 'round';
  for (const o of SL) {
    o.r += dt * (1.8 + st.v * 0.06); if (o.r > 1) { o.r = 0.32 + Math.random() * 0.2; o.a = Math.random() * 6.28; }
    const r0 = R * o.r, r1 = r0 + R * o.l * 0.4 * k, c = Math.cos(o.a), s = Math.sin(o.a);
    lctx.strokeStyle = st.boostT > 0 ? `rgba(255,236,190,${0.6 * k})` : `rgba(255,246,230,${0.4 * k})`;
    lctx.lineWidth = 1.5 + 2.2 * k;
    lctx.beginPath(); lctx.moveTo(cx + c * r0, cy + s * r0); lctx.lineTo(cx + c * r1, cy + s * r1); lctx.stroke();
  }
}

// ---- effects driven by the sim ----
const LV_COL = ['#ffffff', '#4cc3ff', '#f77f00', '#fcbf49'];
const wp = new THREE.Vector3(), vtmp = new THREE.Vector3();
const lastSkid = wheels.map(() => ({ p: new THREE.Vector3(), ok: false }));
let leafAcc = 0;
function emitFx(dt, events) {
  const st = G.sim.st;
  car.updateMatrixWorld(true);
  const lv = G.sim.level(st.charge);
  const smokeCol = st.surf === 'wet' ? '#dfe9ef' : st.surf === 'gravel' ? '#cfae84' : '#f1ece6';
  if (st.drifting && st.v > 8 && !st.air) {
    G.smokeAcc = (G.smokeAcc || 0) + dt * 22; const ns = Math.floor(G.smokeAcc); G.smokeAcc -= ns;
    for (const w of wheels) {
      if (w.front) continue;
      wheelWorld(w, wp); wp.y -= WHEEL.r - 0.05;
      for (let n = 0; n < ns; n++) fx.smoke(wp, vtmp.set((Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 2), smokeCol, 1.0 + Math.abs(st.beta) * 1.4, 1.6, 0.6);
      if (lv) for (let n = 0; n < 2; n++) fx.spark(wp, vtmp.set((Math.random() - 0.5) * 3 - Math.sin(car.rotation.y) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3 - Math.cos(car.rotation.y) * 3), LV_COL[lv]);
      if (Math.random() < 0.06) fx.leaf(wp, vtmp.set((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4));
    }
    if (lv > G.lastLv) sound.charge(lv);
    wheels.forEach((w, j) => {
      if (w.front) return;
      wheelWorld(w, wp); wp.y = st.y + 0.015;
      const lw = lastSkid[j];
      if (!lw.ok) { lw.p.copy(wp); lw.ok = true; return; }
      const dist = lw.p.distanceTo(wp);
      if (dist > 6) { lw.p.copy(wp); return; }
      const n = Math.floor(dist / 0.3);
      const yaw = Math.atan2(wp.x - lw.p.x, wp.z - lw.p.z);
      for (let k = 1; k <= n; k++) { vtmp.lerpVectors(lw.p, wp, k / n); fx.skid(vtmp, yaw); }
      if (n) lw.p.copy(wp);
    });
  } else for (const lw of lastSkid) lw.ok = false;
  G.lastLv = st.drifting ? lv : 0;
  // leaves whipping past the windscreen at speed
  if (G.phase === 'race' && st.v > 28) {
    leafAcc += dt * (st.v - 26) * (st.boostT > 0 ? 1.4 : 0.6);
    while (leafAcc > 1) {
      leafAcc--;
      wp.copy(car.position).addScaledVector(fwd, 16 + Math.random() * 10).addScaledVector(right, (Math.random() - 0.5) * 12); wp.y += 1 + Math.random() * 4;
      fx.leaf(wp, vtmp.copy(fwd).multiplyScalar(-st.v * 0.45).add(tmp.set((Math.random() - 0.5) * 3, -1, (Math.random() - 0.5) * 3)));
    }
  }
  for (const e of events) {
    if (e.type === 'boost') {
      sound.boost(3); G.shake = Math.max(G.shake, 0.4); pop('Boost!', '#fcbf49', true);
      for (const w of wheels) if (!w.front) { wheelWorld(w, wp); for (let n = 0; n < 12; n++) fx.spark(wp, vtmp.set((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4), '#4cc3ff'); }
    } else if (e.type === 'driftEnd' && e.lv) {
      G.hint.drift = true; sound.charge(e.lv); pop(['', 'Charge +', 'Charge ++', 'Charge +++'][e.lv], LV_COL[e.lv]);
    } else if (e.type === 'rail' || e.type === 'bank') {
      G.shake = Math.max(G.shake, 0.4 + e.power * 0.6); G.hits++;
      const side = e.type === 'rail' ? -1 : 1;
      wp.copy(car.position).addScaledVector(L, side * 0.9).add(vtmp.set(0, 0.5, 0));
      if (e.type === 'rail') { sound.rail(e.power); for (let n = 0; n < 16; n++) fx.spark(wp, vtmp.set((Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6), n % 3 ? '#ffd27a' : '#ffffff'); }
      else { sound.bank(e.power); for (let n = 0; n < 5; n++) fx.smoke(wp, vtmp.set((Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3), '#a98a68', 1.2, 1.2, 0.5); }
    } else if (e.type === 'air') pop('Air!', '#fff6e6');
    else if (e.type === 'land') {
      sound.land(e.power); suspV -= 2 + e.power * 6; G.shake = Math.max(G.shake, 0.2 + e.power * 0.5);
      for (const w of wheels) { wheelWorld(w, wp); for (let n = 0; n < 3; n++) fx.smoke(wp, vtmp.set((Math.random() - 0.5) * 3, 0.8, (Math.random() - 0.5) * 3), '#d8c0a0', 1.1, 1, 0.5); }
    } else if (e.type === 'fork') { G.forks++; pop(e.kind === 'gravel' ? 'Shortcut!' : 'Cliff ledge!', '#fcbf49', true); }
  }
}

// ---- items, hazards, car contact ----
function interact(dt) {
  const st = G.sim.st, W = G.world, pS = G.sim.mainS;
  for (const it of W.items) {
    if (it.taken || it.path !== st.pi) continue;
    if (Math.abs(it.s - st.s) < 1.7 && Math.abs(it.x - st.x) < 1.6) {
      it.taken = true; it.mesh.visible = false; G.taken++;
      it.mesh.getWorldPosition(wp);
      if (it.type === 'gold') { G.gold++; G.sim.addTank(0.25); sound.pickup(G.gold); for (let n = 0; n < 6; n++) fx.spark(wp, vtmp.set((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3), '#fcbf49'); }
      else if (it.type === 'nitro') { G.sim.nitro(); sound.nitro(); G.shake = Math.max(G.shake, 0.4); pop('Nitro!', '#4cc3ff', true); }
      else { G.sim.gripTire(); sound.grip(); pop('Grip tyre: perfect drift', '#fff6e6', true); }
    }
  }
  if (st.pi === 0) for (const h of W.hazards) {
    if (h.hit || (h.type === 'rock' && h.state !== 'rest' && !(h.state === 'fall' && h.y < 2)) || (h.cd > 0 && (h.cd -= dt) > 0)) continue;
    const hx = h.xs ?? h.x;
    if (Math.abs(h.s - st.s) < h.len + 2.2 && Math.abs(hx - st.x) < h.r + 0.95) {
      G.hits++; G.shake = Math.max(G.shake, 0.8);
      if (h.type === 'goat') { h.hit = true; h.fly.set(0, 7, 0).addScaledVector(L, (hx >= st.x ? 1 : -1) * 6).addScaledVector(T, st.v * 0.4); G.sim.bump(0.3, 0); sound.goat(); sound.hit(0.5); pop('Goat!', '#fff6e6', true); }
      else if (h.type === 'rock') { h.hit = true; G.sim.bump(0.45, (st.x > hx ? 1 : -1) * 0.6); sound.hit(1); pop('Rock!', '#ff9a6a', true); }
      else { h.cd = 1.4; G.sim.bump(0.4, (st.x > hx ? 1 : -1) * 0.8); sound.hit(0.8); pop('Tractor!', '#ff9a6a', true); }
      car.updateMatrixWorld(true); wp.copy(car.position).addScaledVector(T, 2); wp.y += 0.6;
      for (let n = 0; n < 8; n++) fx.smoke(wp, vtmp.set((Math.random() - 0.5) * 4, 1.2, (Math.random() - 0.5) * 4), '#c8b090', 1.3, 1.2, 0.5);
    }
  }
  // rivals: side-by-side contact pushes apart, rear-ending scrubs speed
  if (st.pi === 0) for (const r of G.riv.list) {
    const ds = r.s - pS, dx = r.x - st.x;
    if (Math.abs(ds) < 4.3 && Math.abs(dx) < 1.95) {
      const push = (1.95 - Math.abs(dx)) * 0.5 * (dx >= 0 ? 1 : -1);
      if (Math.abs(ds) < 2.6) { st.x -= push; r.x += push; }
      else if (ds > 0 && st.v > r.v) { st.v = r.v - 0.5; G.sim.bump(0.05, 0); }
      else if (ds < 0 && r.v > st.v) r.v = st.v - 0.5;
      if (!r.cd || G.time - r.cd > 0.8) { r.cd = G.time; sound.hit(0.3); G.shake = Math.max(G.shake, 0.3); }
    }
  }
}

// ---- results / cards ----
function drawTrail(cv, S, trail) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.max(10, r.width * dpr); cv.height = Math.max(10, r.height * dpr);
  const g = cv.getContext('2d'), B = S.bounds, pad = 18 * dpr;
  const sc = Math.min((cv.width - pad * 2) / (B.x1 - B.x0 + 1), (cv.height - pad * 2) / (B.z1 - B.z0 + 1));
  const X = x => cv.width / 2 + (x - B.cx) * sc, Y = z => cv.height / 2 + (z - B.cz) * sc;
  g.lineCap = g.lineJoin = 'round';
  for (const [pp, w, col] of [[S, 9, '#2d5a45'], ...S.forks.map(f => [f.branch, 6, '#5a6a3a'])]) {
    g.strokeStyle = col; g.lineWidth = w * dpr; g.beginPath();
    for (let i = 0; i <= pp.N; i += 4) { const p = pp.P[i]; i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z)); } g.stroke();
  }
  g.lineWidth = 3 * dpr;
  for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; g.strokeStyle = b[2] ? (b[3] ? '#fcbf49' : '#f77f00') : '#fff6e6'; g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); }
  const st = S.P[S.idx(START_S)], fn = S.P[S.idx(S.finish)];
  g.fillStyle = '#fff6e6'; g.beginPath(); g.arc(X(st.x), Y(st.z), 4 * dpr, 0, 7); g.fill();
  g.fillStyle = '#f77f00'; g.fillRect(X(fn.x) - 5 * dpr, Y(fn.z) - 5 * dpr, 10 * dpr, 10 * dpr);
}
const ICON_RETRY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 3v5h5"/></svg>';
const ICON_NEXT = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4l9 8-9 8z"/><path d="M13 4l9 8-9 8z"/></svg>';
function showCard(html, onBtn) {
  ui.box.innerHTML = html; ui.card.classList.add('show');
  ui.box.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { sound.click(); onBtn(b.dataset.act); }));
}
function winCard() {
  const i = G.ti, t = G.time, place = G.finPlace, stars = 4 - place, drift = G.trail.filter(p => p[2]).length / Math.max(1, G.trail.length);
  G.results[i] = { t, stars, place };
  const last = i === TRACKS.length - 1;
  const starsHtml = [0, 1, 2].map(k => STAR.replace('<svg', `<svg class="${k < stars ? 'on' : ''}" style="animation-delay:${0.15 + k * 0.15}s"`)).join('');
  const stats = `<div class="legend">Your line · <b>drift ${Math.round(drift * 100)}%</b> · boosts ${G.boosts} · leaves ${G.gold}${G.forks ? ' · <b>' + (G.S.forks[0].kind === 'gravel' ? 'shortcut' : 'ledge') + '</b>' : ''}</div>`;
  if (!last) {
    showCard(`<div class="sub">Stage ${i + 1} · ${TRACKS[i].name}</div><h1>${ORD[place]} place</h1><div class="big">${fmt(t)}</div><div class="stars">${starsHtml}</div>
      <canvas id="trail"></canvas>${stats}
      <button class="btn" data-act="next">${ICON_NEXT}Next stage</button>`, () => startTrack(i + 1));
  } else {
    const tot = G.results.reduce((a, r) => a + (r ? r.t : 0), 0), st = G.results.reduce((a, r) => a + (r ? r.stars : 0), 0);
    showCard(`<div class="sub">Observatory reached</div><h1>Mountain clear</h1><div class="big">${st} / 15 ★</div>
      <canvas id="trail"></canvas>${stats}
      <div class="rows">${G.results.map((r, k) => `<div><span>${k + 1}. ${TRACKS[k].name}</span><span>${r ? ORD[r.place] + ' · ' + fmt(r.t) + ' ' + '★'.repeat(r.stars) : '—'}</span></div>`).join('')}<div><span>Total</span><span>${fmt(tot)}</span></div></div>
      <button class="btn" data-act="again">${ICON_RETRY}Play again</button>`, () => { G.results = []; Object.assign(G.hint, { drift: false, boost: false, lane: false }); startTrack(0); });
  }
  drawTrail($('trail'), G.S, G.trail);
  sound.win();
}
function failCard() {
  const i = G.ti;
  showCard(`<div class="sub">Stage ${i + 1} · ${TRACKS[i].name}</div><h1 class="bad">4th place</h1><div class="big">Top 3 needed</div>
    <canvas id="trail"></canvas><div class="legend">Drift the bends · <b>tap BOOST</b> on straights</div>
    <button class="btn" data-act="retry">${ICON_RETRY}Retry</button>`, () => startTrack(i));
  drawTrail($('trail'), G.S, G.trail);
  sound.fail();
}

// ---- main loop ----
function placeOf(pS, playerDone) { let n = 1; for (const r of G.riv.list) if (r.done ? !playerDone || r.finT < G.time : r.s > pS) n++; return n; }
function frame(dt) {
  const st = G.sim.st;
  G.t += dt;
  let events = [];
  if (inp.mode === 'pending' && performance.now() - inp.t0 > 170) { inp.mode = 'hold'; inp.ox = inp.x0; }
  const hold = inp.mode === 'hold' || inp.kH;
  const u = inp.mode === 'hold' ? inp.u : (inp.kR ? 1 : 0) - (inp.kL ? 1 : 0);
  if (G.phase === 'intro') {
    if (G.t > 0.9) { G.phase = 'race'; G.t = 0; ui.go.classList.remove('hide'); sound.beep(true); }
  } else if (G.phase === 'race') {
    G.time += dt;
    events = G.sim.update(dt, { hold, u: -u });
    G.riv.update(dt, G.time, G.world.hazards.filter(h => !h.hit && (h.type !== 'rock' || h.state === 'rest')).map(h => ({ s: h.s, x: h.xs ?? h.x })), { s: G.sim.mainS, x: st.x, v: st.v });
    interact(dt);
    G.trailT += dt;
    if (G.trailT > 0.12) { G.trailT = 0; G.trail.push([car.position.x, car.position.z, st.drifting ? 1 : 0, G.sim.level(st.charge) >= 2 ? 1 : 0]); }
    G.place = placeOf(G.sim.mainS, false);
    if (st.pi === 0 && st.s >= G.S.finish) { G.finPlace = placeOf(st.s, true); G.phase = 'won'; G.endT = 0; G.sim.update(0, { hold: false, u: 0 }); pop(ORD[G.finPlace] + '!', '#fcbf49', true); }
    else if (G.riv.list.every(r => r.done)) { G.phase = 'fail'; G.endT = 0; G.place = 4; G.sim.update(0, { hold: false, u: 0 }); }
  } else if (G.phase === 'won' || G.phase === 'fail') {
    G.endT += dt;
    G.sim.update(dt, { hold: false, u: 0 });
    G.riv.update(dt, G.time, [], null);
    st.boostT = 0;
    const room = Math.max(2, st.path.len - 4 - st.s);
    st.v = Math.max(0, st.v - Math.max(G.phase === 'won' ? 9 : 14, st.v * st.v / (2 * room)) * dt);
    if (G.endT > 1.1 && !ui.card.classList.contains('show')) (G.phase === 'won' ? winCard : failCard)();
  }
  if (G.t > 0.9 || G.phase !== 'intro') ui.banner.classList.add('hide');
  if (G.phase !== 'race' || G.t > 0.7) ui.go.classList.add('hide');

  placeCar(dt); placeRivals(dt);
  G.world.update(dt, G.t, { playerS: G.sim.mainS, racing: G.phase === 'race' });
  emitFx(dt, events);
  fx.update(dt, () => st.y);
  placeCamera(dt);
  drawLines(dt);

  const live = G.phase === 'race' || ((G.phase === 'won' || G.phase === 'fail') && st.v > 0.5);
  sound.drive({ v: st.v, drifting: st.drifting && G.phase === 'race' && !st.air, beta: st.beta, boost: st.boostT > 0, pile: st.surf === 'gravel' && G.phase === 'race', live: live && !ui.card.classList.contains('show') });

  // HUD
  ui.time.textContent = fmt(G.time);
  ui.pos.firstChild.nodeValue = G.phase === 'won' ? G.finPlace : G.place;
  const span = G.S.finish - START_S, pr = q => clamp((q - START_S) / span, 0, 1) * 100;
  ui.prog.style.width = pr(G.sim.mainS).toFixed(1) + '%';
  G.riv.list.forEach((r, k) => ui.marks[k].style.left = pr(r.s).toFixed(1) + '%');
  ui.marks[3].style.left = pr(G.sim.mainS).toFixed(1) + '%';
  ui.spd.firstChild.nodeValue = Math.round(st.v * 3.6);
  let prev = 0;
  ui.segs.forEach((el, k) => { const f = st.drifting ? clamp((st.charge - prev) / (LEVELS[k] - prev), 0, 1) : 0; prev = LEVELS[k]; el.firstElementChild.style.width = (f * 100) + '%'; el.classList.toggle('full', f >= 1); });
  ui.boost.style.setProperty('--f', (st.tank / TANK_MAX).toFixed(3));
  ui.boost.classList.toggle('ready', st.tank >= 0.3 && st.boostT <= 0);
  ui.boost.classList.toggle('full', st.tank >= TANK_MAX - 0.01);
  ui.boost.classList.toggle('dim', st.tank < 0.3 && st.boostT <= 0);
  // contextual hints
  let hint = null;
  if (G.phase === 'race') {
    const f = G.S.forks[0], ms = G.sim.mainS;
    if (f && st.pi === 0 && f.s0 - ms > 0 && f.s0 - ms < 75 && st.x * f.side <= 0.6) hint = [f.side > 0 ? 'Swipe left' : 'Swipe right', f.kind === 'gravel' ? 'Gravel shortcut · faster, less grip' : 'Cliff ledge · shorter, no rail', f.side > 0 ? 'L' : 'R'];
    else if (!G.hint.boost && st.tank >= 0.9 && !st.drifting && Math.abs(st.path.kAt(st.s + 20)) < 0.01) hint = ['Tap BOOST', 'Spend your drift charge on straights', ''];
    else if (!G.hint.drift && st.drifting && G.sim.level(st.charge) >= 1) hint = ['Release on the exit', 'Charge fills the BOOST tank', ''];
    else if (!G.hint.drift && !st.drifting) { const nb = G.S.bends.find(b => b.s1 > ms && b.ang >= 60); if (nb && nb.s0 - ms < 55) hint = ['Hold to drift', 'Drag to adjust · swipe to change lane', 'H']; }
  }
  if (hint) {
    ui.hint.querySelector('.t').textContent = hint[0]; ui.hint.querySelector('.s').textContent = hint[1];
    const hd = ui.hint.querySelector('#hand'); hd.style.display = hint[2] ? '' : 'none'; hd.dataset.k = hint[2];
  }
  ui.hint.classList.toggle('hide', !hint);

  renderer.render(scene, camera);
}

startTrack(0);
startLoop(frame);

// read-only state for the test bot
window.__game = Object.freeze({
  get phase() { return G.phase; }, get track() { return G.ti; }, get key() { return G.S.def.key; }, get time() { return G.time; },
  get s() { return G.sim.mainS; }, get ps() { return G.sim.st.s; }, get pi() { return G.sim.st.pi; }, get x() { return G.sim.st.x; }, get v() { return G.sim.st.v; },
  get lane() { return G.sim.st.lane; }, get air() { return G.sim.st.air; }, get tank() { return G.sim.st.tank; }, get boostT() { return G.sim.st.boostT; },
  get drifting() { return G.sim.st.drifting; }, get dDir() { return G.sim.st.dDir; }, get charge() { return G.sim.st.charge; },
  get finish() { return G.S.finish; }, get place() { return G.phase === 'won' ? G.finPlace : G.place; },
  get bends() { return G.S.bends.map(b => ({ s0: b.s0, s1: b.s1, dir: b.dir, R: b.R, ang: b.ang })); },
  get forks() { return G.S.forks.map(f => ({ s0: f.s0, s1: f.s1, side: f.side, kind: f.kind })); },
  get landmarks() { const d = G.S.def; return { tunnel: d.tunnel, bridge: d.bridge, gates: d.gates && d.gates.map(g => g * G.S.len), hazards: G.world.hazards.map(h => ({ type: h.type, s: h.s })) }; },
  get stats() { return { taken: G.taken, gold: G.gold, forks: G.forks, boosts: G.boosts, hits: G.hits }; },
  get rivals() { return G.riv.list.map(r => ({ name: r.name, s: r.s, x: r.x, done: r.done })); },
  get card() { return ui.card.classList.contains('show'); }, get results() { return G.results.map(r => r && { ...r }); },
  get nodes() { let n = 0; scene.traverse(() => n++); return n; }
});
