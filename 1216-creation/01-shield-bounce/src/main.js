// Shield Bounce — Captain America shield-ricochet puzzle. 5 training missions.
import * as THREE from 'three';
import { makeRenderer, startLoop, audio, studioEnv, skyGradient, contactShadow, damp, clamp } from '../../kit/kit.js';
import { makeHero } from './hero.js';
import { makeArena } from './arena.js';
import { makeFx } from './fx.js';
import { makeAnimator, heldShieldPose } from './anim.js';
import { sfx, spinStart, spinStop, spinSet, startMusic } from './sound.js';
import { MISSIONS, makeWorld, setTime, launch, stepOut, preview, simulateThrow, heroOrigin, HW, ZFAR, HERO_Z, SPEED, BACK_SPEED, ROBOT_R } from './sim.js';

const TS = +(new URLSearchParams(location.search).get('ts')) || 1; // test-only time scale
const $ = id => document.getElementById(id);

// ---------------- renderer / scene ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = skyGradient(['#0a1730', '#16294d', '#203a66']);
scene.fog = new THREE.Fog(0x16294d, 18, 34);
studioEnv(renderer, scene, { intensity: 0.85, blur: 0.03 });
scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x1a2440, 0.55));
const key = new THREE.DirectionalLight(0xfff1de, 2.6);
key.position.set(6, 9, 3); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 11, bottom: -11, near: 1, far: 30 });
key.target.position.set(0, 0, -0.5); scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x7fb6ff, 1.6); rim.position.set(-3, 4, -10); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe2c8, 0.5); fill.position.set(-5, 3, 9); scene.add(fill);

const arena = makeArena(scene);
const fx = makeFx(scene);
const hero = makeHero(); hero.position.set(0, 0, HERO_Z); hero.rotation.y = Math.PI; scene.add(hero);
const heroCS = contactShadow(1.1, 1.1, 0.6); heroCS.position.set(0, 0.008, HERO_Z); scene.add(heroCS);
const anim = makeAnimator(hero);
const shield = hero.userData.shield; scene.add(shield);
const shieldCS = contactShadow(0.8, 0.8, 0.35); shieldCS.visible = false; scene.add(shieldCS);

// ---------------- camera ----------------
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
let view = 'game';
const camBase = new THREE.Vector3(), camLook = new THREE.Vector3();
function frame() {
  const a = camera.aspect;
  if (view === 'hero') { camera.fov = a < 1 ? 40 : 34; camBase.set(1.1 - 0.0, 1.45, a < 1 ? 2.6 : 2.3); camLook.set(0.02, 0.98, HERO_Z); }
  else if (a < 0.62) { camera.fov = 58; camBase.set(0, 5.4, 11.6); camLook.set(0, 0.2, -1.6); }      // tall portrait
  else if (a < 1) { camera.fov = 50; camBase.set(0, 8.2, 10.9); camLook.set(0, 0, -0.9); }         // short portrait
  else { camera.fov = 44; camBase.set(0, 5.6, 11.2); camLook.set(0, 0.2, -1.0); }                 // desktop
  camera.updateProjectionMatrix();
}
renderer.onFit((w, h) => { camera.aspect = w / h; frame(); });
let shake = 0;

// ---------------- game state ----------------
const G = {
  mission: 0, state: 'aim', shieldsLeft: 0, world: null, mt: 0, S: null, clock: 0,
  routes: [], results: [], bestCombo: 0, aiming: false, aimDir: null, pending: null, launchT: 0, firstThrow: false,
  backStart: 0, hitStop: 0, lat: 0.4, aimAsked: null, cardAt: 0, wins: 0
};
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), handP = new THREE.Vector3(), launchP = new THREE.Vector3();

function loadMission(i) {
  G.mission = i; const def = MISSIONS[i];
  G.world = makeWorld(def); G.mt = 0; setTime(G.world, 0);
  arena.setMission(G.world); fx.resetAll();
  G.shieldsLeft = def.shields; G.routes = []; G.S = null; G.pending = null; G.aiming = false; G.missionCombo = 0;
  G.state = 'aim'; anim.play([[0, 'ready']]); anim.aim(0);
  hero.rotation.y = Math.PI; spinStop(); shieldCS.visible = false;
  $('card').classList.remove('on');
  $('hint').classList.toggle('hide', G.firstThrow);
  hud(); toast(`MISSION ${i + 1}`, def.name, def.tip);
}

// ---------------- HUD ----------------
function hud() {
  const def = MISSIONS[G.mission];
  $('misNo').textContent = `MISSION ${G.mission + 1}/5`; $('misName').textContent = def.name;
  $('shields').innerHTML = Array.from({ length: def.shields }, (_, k) => `<i class="sh${k >= G.shieldsLeft ? ' used' : ''}"></i>`).join('');
  $('bounce').innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#9fd3ff" stroke-width="2.4" stroke-linecap="round"><path d="M3 20 L10 6 L17 16"/><path d="M14 16h3v-3"/></svg><em>x${def.bounce}</em>`;
  $('bots').innerHTML = G.world.robots.map(r => `<i class="bot${r.shielded ? ' sh2' : ''}${r.alive ? '' : ' dead'}"></i>`).join('');
}
let tipUntil = 0;
function toast(a, b, c) { $('tip1').textContent = a; $('tip2').textContent = b; $('tip3').textContent = c || ''; $('tip').classList.add('on'); tipUntil = performance.now() + 2600; }
function pop(text, x, y, z) {
  tmpV.set(x, y, z).project(camera);
  const el = document.createElement('div'); el.className = 'pop'; el.textContent = text;
  el.style.left = ((tmpV.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - tmpV.y) / 2 * innerHeight) + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
}
$('mute').addEventListener('pointerdown', e => { e.stopPropagation(); audio.setMuted(!audio.muted); $('mute').classList.toggle('off', audio.muted); });

// ---------------- input: drag to aim, release to throw ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function aimFromPointer(e) {
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(ground, tmpV)) return null;
  let dx = tmpV.x - hero.position.x, dz = tmpV.z - hero.position.z;
  let ang = Math.atan2(dx, -dz); ang = clamp(ang, -1.4, 1.4);
  return [Math.sin(ang), -Math.cos(ang)];
}
const canAim = () => G.state === 'aim' && !G.pending;
canvas.addEventListener('pointerdown', e => {
  if (!canAim()) return;
  canvas.setPointerCapture?.(e.pointerId);
  G.aiming = true; G.aimDir = aimFromPointer(e); sfx.aim();
  $('hint').classList.add('hide');
});
canvas.addEventListener('pointermove', e => { if (G.aiming) G.aimDir = aimFromPointer(e) || G.aimDir; });
canvas.addEventListener('pointerup', e => { if (!G.aiming) return; G.aimDir = aimFromPointer(e) || G.aimDir; G.aiming = false; if (G.aimDir) throwShield(G.aimDir); });
canvas.addEventListener('pointercancel', () => { G.aiming = false; fx.clearAim(); fx.setTargets([]); });

function throwShield([dx, dz]) {
  if (!canAim() || G.shieldsLeft <= 0) return;
  G.shieldsLeft--; hud();
  G.pending = { dx, dz, t: 0.09 };
  anim.aim(0); anim.play([[0, 'windup'], [0.06, 'release'], [0.5, 'empty']]);
  fx.clearAim(); fx.setTargets([]);
  if (!G.firstThrow) { G.firstThrow = true; $('hint').classList.add('hide'); }
}
function doLaunch({ dx, dz }) {
  const [ox, oz] = heroOrigin(dx, dz);
  if (G.aimAsked != null) { G.lat = G.mt - G.aimAsked; G.aimAsked = null; }
  G.S = launch(hero.position.x + ox, oz, dx, dz, MISSIONS[G.mission].bounce); G.state = 'flight'; G.launchT = 0;
  heldShieldPose(hero, launchP, tmpQ);
  sfx.throw(); spinStart();
}

// ---------------- events from the physics ----------------
function onEvent(ev) {
  if (ev.type === 'wall') {
    fx.burst(ev.x, 1.0, ev.z, ev.nx, ev.nz, 12); sfx.clang(1); shake = Math.max(shake, 0.1);
    if (typeof ev.wall === 'object') { const m = arena.walls.find(w => w.userData.wl === ev.wall); if (m) m.userData.light.emissiveIntensity = 9; }
  } else if (ev.type === 'deflect') {
    fx.burst(ev.x, 1.0, ev.z, ev.nx, ev.nz, 14, true); sfx.deflect(); shake = Math.max(shake, 0.12);
    arena.robots[ev.r.id].userData.flash = 1;
  } else if (ev.type === 'kill') {
    const rm = arena.robots[ev.r.id]; rm.userData.dead = true;
    rm.userData.M.eye.emissiveIntensity = 0; rm.userData.M.shell.emissive.setHex(0xffffff); rm.userData.flash = 1;
    rm.userData.energy.visible = false;
    fx.shatter(rm, ev.dx, ev.dz); fx.burst(ev.r.x, 0.9, ev.r.z, ev.dx, ev.dz, 18, false, 1.6);
    sfx.smash(ev.n); shake = Math.max(shake, 0.22); G.hitStop = 0.07;
    G.bestCombo = Math.max(G.bestCombo, ev.n); G.missionCombo = Math.max(G.missionCombo, ev.n);
    if (ev.n >= 2) pop(`${ev.n}x COMBO!`, ev.r.x, 1.8, ev.r.z);
    hud();
  }
}

function caught() {
  G.S.route.push([hero.position.x, HERO_Z - 0.3]);
  G.routes.push(G.S.route); G.S = null; spinStop(); sfx.catch(); shake = Math.max(shake, 0.08);
  shieldCS.visible = false;
  const alive = G.world.robots.filter(r => r.alive).length;
  if (!alive) {
    G.state = 'clear'; anim.play([[0, 'impact'], [0.2, 'cheer']]); sfx.clear();
    const def = MISSIONS[G.mission], used = def.shields - G.shieldsLeft;
    const stars = used <= def.par ? 3 : used === def.par + 1 ? 2 : 1;
    G.results[G.mission] = snapshot(stars, used);
    G.cardAt = 1.0;
  } else if (G.shieldsLeft <= 0) {
    G.state = 'fail'; anim.play([[0, 'impact'], [0.25, 'slump']]); sfx.fail();
    G.failSnap = snapshot(0, MISSIONS[G.mission].shields);
    G.cardAt = 1.0;
  } else { G.state = 'aim'; anim.play([[0, 'impact'], [0.18, 'ready']]); }
}
function snapshot(stars, used) {
  return { mission: G.mission, stars, used, combo: G.missionCombo, routes: G.routes.map(r => r.slice()),
    robots: G.world.robots.map(r => ({ x: r.x, z: r.z, alive: r.alive, shielded: r.shielded })),
    walls: G.world.walls.map(w => ({ ax: w.ax, az: w.az, bx: w.bx, bz: w.bz, move: !!w.move, x: w.x, z: w.z, len: w.len, rot: w.rot })) };
}

// ---------------- result cards ----------------
const STAR = on => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2 6.1 20.5l1.4-6.6-5-4.5 6.6-.7z" fill="#ffd34d" stroke="#7a0f12" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
const ROUTE_COLORS = ['#ffd34d', '#5fd3ff', '#ff7aa8', '#9dff7a', '#ffffff'];
function drawMap(cv, snap, scale) {
  const zMin = ZFAR, zMax = HERO_Z + 0.6, W = HW * 2, H = zMax - zMin;
  const px = scale, dpr = 2; cv.width = W * px * dpr; cv.height = H * px * dpr; cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const X = x => (x + HW) * px, Z = z => (z - zMin) * px;
  g.fillStyle = '#16294d'; g.fillRect(0, 0, W * px, H * px);
  g.strokeStyle = 'rgba(159,211,255,.12)'; g.lineWidth = 1;
  for (let x = -HW; x <= HW; x += 1.2) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), H * px); g.stroke(); }
  for (let z = zMin; z <= zMax; z += 1.2) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(W * px, Z(z)); g.stroke(); }
  g.strokeStyle = '#e8eef7'; g.lineWidth = 2; g.strokeRect(1, 1, W * px - 2, H * px + 4);
  g.lineCap = 'round';
  for (const w of snap.walls) {
    if (w.move) { g.setLineDash([3, 3]); g.strokeStyle = 'rgba(232,238,247,.35)'; g.lineWidth = px * 0.18; g.beginPath(); g.moveTo(X(w.x - 1.6 - w.len / 2), Z(w.z)); g.lineTo(X(w.x + 1.6 + w.len / 2), Z(w.z)); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = '#dfe6f0'; g.lineWidth = px * 0.2; g.beginPath(); g.moveTo(X(w.ax), Z(w.az)); g.lineTo(X(w.bx), Z(w.bz)); g.stroke();
  }
  snap.routes.forEach((r, k) => {
    g.strokeStyle = ROUTE_COLORS[k % 5]; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    r.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke();
    for (const [x, z] of r.slice(1, -1)) { g.fillStyle = ROUTE_COLORS[k % 5]; g.beginPath(); g.arc(X(x), Z(z), 2.2, 0, 7); g.fill(); }
  });
  for (const r of snap.robots) {
    const rr = ROBOT_R * px;
    if (r.alive) { g.fillStyle = '#dfe3e8'; g.beginPath(); g.arc(X(r.x), Z(r.z), rr, 0, 7); g.fill(); g.fillStyle = '#ff4a30'; g.fillRect(X(r.x) - rr * 0.6, Z(r.z) - 1, rr * 1.2, 2.5); }
    else { g.strokeStyle = '#ff4a30'; g.lineWidth = 2.5; const s = rr * 0.7; g.beginPath(); g.moveTo(X(r.x) - s, Z(r.z) - s); g.lineTo(X(r.x) + s, Z(r.z) + s); g.moveTo(X(r.x) + s, Z(r.z) - s); g.lineTo(X(r.x) - s, Z(r.z) + s); g.stroke(); }
    if (r.shielded) { g.strokeStyle = '#5fc8ff'; g.lineWidth = 2; g.beginPath(); g.arc(X(r.x), Z(r.z), rr + 3, 0.35, Math.PI - 0.35); g.stroke(); }
  }
  // hero
  g.fillStyle = '#c8102e'; g.beginPath(); g.arc(X(0), Z(HERO_Z), px * 0.32, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(0), Z(HERO_Z), px * 0.12, 0, 7); g.fill();
}
let cardAction = null;
function showCard(kind) {
  const P = $('panel'), maps = $('maps'), short = innerHeight < 640;
  maps.innerHTML = ''; P.classList.toggle('wide', kind === 'final');
  $('cTitle').classList.toggle('fail', kind === 'fail');
  let stars = 0;
  if (kind === 'clear') {
    const R = G.results[G.mission]; stars = R.stars;
    $('cKick').textContent = `MISSION ${G.mission + 1} / 5  ·  ${MISSIONS[G.mission].name.toUpperCase()}`; $('cTitle').textContent = 'MISSION CLEAR';
    const cv = document.createElement('canvas'); drawMap(cv, R, short ? 16 : 22); maps.appendChild(cv);
    $('cStats').textContent = `Shields used ${R.used}/${MISSIONS[G.mission].shields}  ·  Best combo x${Math.max(1, R.combo)}`;
    const last = G.mission === 4;
    $('cBtnTxt').textContent = last ? 'See Results' : 'Next Mission';
    cardAction = () => last ? showCard('final') : loadMission(G.mission + 1);
  } else if (kind === 'fail') {
    const S = G.failSnap, left = S.robots.filter(r => r.alive).length;
    $('cKick').textContent = `MISSION ${G.mission + 1} / 5  ·  ${MISSIONS[G.mission].name.toUpperCase()}`; $('cTitle').textContent = 'OUT OF SHIELDS';
    const cv = document.createElement('canvas'); drawMap(cv, S, short ? 16 : 22); maps.appendChild(cv);
    $('cStats').textContent = `${left} robot${left > 1 ? 's' : ''} still standing. Try a new angle.`;
    $('cBtnTxt').textContent = 'Retry';
    cardAction = () => loadMission(G.mission);
  } else {
    const total = G.results.reduce((s, r) => s + (r ? r.stars : 0), 0);
    $('cKick').textContent = 'S.T.R.I.K.E. TRAINING'; $('cTitle').textContent = 'TRAINING COMPLETE';
    stars = total >= 14 ? 3 : total >= 10 ? 2 : 1;
    const sc = short ? 7.5 : innerWidth < 500 ? 7.5 : 11;
    G.results.forEach((R, i) => {
      const box = document.createElement('div'); box.className = 'mapbox';
      const cv = document.createElement('canvas'); drawMap(cv, R, sc); box.appendChild(cv);
      const l = document.createElement('div'); l.textContent = `M${i + 1} ${'★'.repeat(R.stars)}${'☆'.repeat(3 - R.stars)}`; box.appendChild(l);
      maps.appendChild(box);
    });
    $('cStats').textContent = `Stars ${total}/15  ·  Best combo x${Math.max(1, G.bestCombo)}`;
    $('cBtnTxt').textContent = 'Play Again';
    cardAction = () => { G.results = []; G.bestCombo = 0; G.wins++; loadMission(0); };
  }
  $('stars').innerHTML = kind === 'fail' ? '' : STAR(0) + STAR(0) + STAR(0);
  $('stars').style.display = kind === 'fail' ? 'none' : 'flex';
  $('card').classList.add('on');
  if (kind !== 'fail') [...$('stars').children].forEach((s, i) => { if (i < stars) setTimeout(() => { s.classList.add('on'); sfx.star(i); }, 250 + i * 220); });
  G.state = kind === 'final' ? 'final' : G.state;
}
$('cBtn').addEventListener('click', e => { e.stopPropagation(); sfx.ui(); const f = cardAction; cardAction = null; if (f) f(); });

// ---------------- main loop ----------------
startMusic();
loadMission(0);
const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), spinQ = new THREE.Quaternion(), upAxis = new THREE.Vector3(0, 0, 1);
let spinA = 0;
startLoop((rdt) => {
  let dt = rdt * TS;
  if (G.hitStop > 0) { G.hitStop -= rdt; dt *= 0.15; }
  G.clock += dt; G.mt += dt;
  setTime(G.world, G.mt); arena.syncWalls();
  for (const r of G.world.robots) if (r.turn && r.alive) arena.robots[r.id].rotation.y = Math.atan2(r.fx, r.fz);

  // aiming: hero turns, preview line, wind-up
  if (G.aiming && G.aimDir) {
    const [dx, dz] = G.aimDir, [ox, oz] = heroOrigin(dx, dz);
    const pv = preview(G.world, hero.position.x + ox, oz, dx, dz);
    fx.setAim(pv.pts, G.clock); fx.setTargets(pv.targets.map(id => G.world.robots[id]));
    anim.aim(1);
  } else if (G.state === 'aim' && !G.pending) { anim.aim(0); }
  if (G.aimDir && (G.aiming || G.pending || G.state === 'flight')) hero.rotation.y = damp(hero.rotation.y, Math.atan2(G.aimDir[0], G.aimDir[1]), 14, dt);
  else if (G.state !== 'flight' && G.state !== 'back') hero.rotation.y = damp(hero.rotation.y, Math.PI, 4, dt);

  if (G.pending) { G.pending.t -= dt; if (G.pending.t <= 0) { const p = G.pending; G.pending = null; doLaunch(p); } }
  anim.update(dt);
  hero.updateMatrixWorld(true);

  // shield
  if (G.state === 'flight' && G.S) {
    const evs = [];
    stepOut(G.world, G.S, SPEED * dt, evs); evs.forEach(onEvent);
    if (!G.world.robots.some(r => r.alive)) G.S.mode = 'back';
    G.launchT += dt;
    const k = Math.min(1, G.launchT / 0.12);
    shield.position.set(G.S.x, 1.0, G.S.z).lerp(launchP, 1 - k); shield.position.y = launchP.y + (1.0 - launchP.y) * k;
    fx.trailAdd(G.S.x, 0.98, G.S.z, G.S.dx, G.S.dz);
    if (G.S.mode === 'back') { G.state = 'back'; G.backStart = Math.hypot(G.S.x - hero.position.x, G.S.z - HERO_Z) || 1; }
    spinSet(1);
  } else if (G.state === 'back' && G.S) {
    heldShieldPose(hero, handP, tmpQ);
    tmpV.copy(handP).sub(shield.position); tmpV.y = 0;
    const d = tmpV.length(), step = BACK_SPEED * dt;
    if (d <= step + 0.3) { shield.position.copy(handP); caught(); }
    else {
      tmpV.multiplyScalar(step / d); shield.position.x += tmpV.x; shield.position.z += tmpV.z;
      const f = Math.min(1, (d - step) / G.backStart);
      shield.position.y = handP.y + (1.0 - handP.y) * f + Math.sin(Math.PI * f) * 0.9;
      G.S.x = shield.position.x; G.S.z = shield.position.z;
      fx.trailAdd(shield.position.x, shield.position.y - 0.02, shield.position.z, tmpV.x, tmpV.z);
      spinSet(0.7);
    }
  }
  if (G.state === 'flight' || G.state === 'back') {
    spinA += dt * 22;
    spinQ.setFromAxisAngle(upAxis, spinA);
    shield.quaternion.copy(flatQ).multiply(spinQ);
    shieldCS.visible = true; shieldCS.position.set(shield.position.x, 0.009, shield.position.z);
  } else {
    heldShieldPose(hero, shield.position, shield.quaternion);
  }

  // robots: flashes, eye pulse, energy shimmer
  for (const r of arena.robots) {
    const U = r.userData; if (!r.visible) continue;
    if (U.flash > 0) {
      U.flash = Math.max(0, U.flash - dt * 4);
      if (U.dead) U.M.shell.emissive.setScalar(U.flash * 0.6);
      else if (U.energy.visible) U.energy.scale.setScalar(1 + U.flash * 0.08);
    }
    if (!U.dead) U.M.eye.emissiveIntensity = 2.6 + Math.sin(G.clock * 5 + r.position.x) * 0.6;
  }
  arena.robots[0].userData.energy.material.opacity = 0.45 + Math.sin(G.clock * 3) * 0.1;
  for (const w of arena.walls) { const L = w.userData.light; L.emissiveIntensity = damp(L.emissiveIntensity, 2.2, 6, dt); }
  fx.update(dt);

  // cards
  if (G.cardAt > 0) { G.cardAt -= dt; if (G.cardAt <= 0) { G.cardAt = 0; showCard(G.state === 'fail' ? 'fail' : 'clear'); } }
  if (tipUntil && performance.now() > tipUntil) { tipUntil = 0; $('tip').classList.remove('on'); }

  // camera
  frame();
  shake = Math.max(0, shake - rdt * 1.4);
  camera.position.copy(camBase);
  if (shake > 0) camera.position.add(tmpV.set((Math.random() - 0.5) * shake * 0.5, (Math.random() - 0.5) * shake * 0.4, 0));
  camera.lookAt(camLook);
  renderer.render(scene, camera);
});

// ---------------- read-only state for tests (+ look-dev camera) ----------------
function screenOf(x, z) { tmpV.set(x, 0, z).project(camera); return { x: (tmpV.x + 1) / 2 * innerWidth, y: (1 - tmpV.y) / 2 * innerHeight }; }
function aimSearch(want) {
  G.aimAsked = G.mt;
  const def = MISSIONS[G.mission], alive = G.world.robots.filter(r => r.alive).map(r => r.id), res = [];
  for (let a = -1.35; a <= 1.35001; a += 0.006) {
    const dx = Math.sin(a), dz = -Math.cos(a), [ox, oz] = heroOrigin(dx, dz);
    // robust to the test's input latency: worst case over the measured delay +-0.2s
    res.push({ a, k: Math.min(...[-0.2, 0, 0.2].map(o => simulateThrow(def, alive, G.mt + Math.max(0, G.lat + o), hero.position.x + ox, oz, dx, dz).kills)) });
  }
  // widest run of angles per kill count; prefer the most kills that has a forgiving window (>= 5 samples)
  const runs = {}; let run = [];
  for (const r of [...res, { k: -1 }]) {
    if (run.length && r.k !== run[0].k) { const k = run[0].k; if (!runs[k] || run.length > runs[k].length) runs[k] = run; run = []; }
    run.push(r);
  }
  const ks = Object.keys(runs).map(Number).sort((x, y) => want === 'worst' ? x - y : y - x);
  const target = ks.find(k => runs[k].length >= 5) ?? ks[0], best = runs[target];
  const a = best[Math.floor(best.length / 2)].a, dx = Math.sin(a), dz = -Math.cos(a);
  const dist = Math.min(4.5, 3.0 / Math.max(0.01, Math.abs(dx)));
  return { kills: target, angle: a, ...screenOf(hero.position.x + dx * dist, HERO_Z + dz * dist) };
}
window.__game = {
  get state() { return G.state; }, get mission() { return G.mission; }, get shieldsLeft() { return G.shieldsLeft; },
  get robotsLeft() { return G.world.robots.filter(r => r.alive).length; }, get clock() { return G.clock; },
  get busy() { return !!G.pending || G.state === 'flight' || G.state === 'back' || G.cardAt > 0; },
  get card() { return $('card').classList.contains('on'); }, get stars() { return G.results.map(r => r && r.stars); },
  get throws() { return G.routes.length; }, get heroOnScreen() { const p = screenOf(hero.position.x, HERO_Z); return p; },
  get nodes() { let n = 0; scene.traverse(() => n++); return n; },
  get latency() { return G.lat; }, bestAim: () => aimSearch('best'), worstAim: () => aimSearch('worst')
};
window.__look = name => { view = name; document.body.classList.toggle('look', name !== 'game'); frame(); };
