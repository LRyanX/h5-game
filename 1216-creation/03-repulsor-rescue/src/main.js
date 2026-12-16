// Repulsor Rescue — fly Iron Man between towers, blast falling debris, catch falling citizens, drop them on the green roof.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeRenderer, startLoop, studioEnv, contactShadow, damp, clamp, audio } from '../../kit/kit.js';
import { makeArmorMaterials, buildIronMan } from './ironman.js';
import { buildWorld, buildSite, SUN_DIR } from './city.js';
import { Citizen } from './citizens.js';
import { FX, Wind, Trail } from './fx.js';
import { glow } from './textures.js';
import { sfx, thruster, startBgm, setBgmNight } from './sound.js';

const Q = new URLSearchParams(location.search);
const TS = +(Q.get('ts') || 1), LQ = Q.has('lq');
const $ = id => document.getElementById(id);
const FINE = matchMedia('(pointer: fine)').matches; // mouse + keyboard device: hint wording only
const V3 = THREE.Vector3;

// ---------------- renderer / scene / lights ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
if (LQ) renderer.onFit(() => renderer.setPixelRatio(1));
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const FOG_DAY = new THREE.Color('#d2a6b4'), FOG_NIGHT = new THREE.Color('#141428');
scene.fog = new THREE.Fog(FOG_DAY.clone(), 45, 360);
studioEnv(renderer, scene, { intensity: 0.75 });
const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 1400); scene.add(camera);
let aspect = 1, viewH = 844;
renderer.onFit((w, h) => { aspect = w / h; viewH = h; camera.aspect = aspect; camera.updateProjectionMatrix(); });

const hemi = new THREE.HemisphereLight('#9fb0e8', '#5a4238', 0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffb27a', 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(LQ ? 1024 : 2048, LQ ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 300 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#8fb8ff', 1.1); scene.add(rim, rim.target);
const lampLights = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#ffb870', 30, 16, 2); scene.add(l); lampLights.push(l); }

const W = buildWorld(scene, renderer);
const M = makeArmorMaterials();
const hero = buildIronMan(M); scene.add(hero.root); hero.setPose('fly');
hero.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
const spot = new THREE.SpotLight('#dff2ff', 0, 60, 0.42, 0.5, 1.4); spot.position.set(0, 1.4, 0.3); hero.lean.add(spot); hero.lean.add(spot.target); spot.target.position.set(0, -6, 14);
const footLight = new THREE.PointLight('#6fc8ff', 6, 10, 2); footLight.position.set(0, 0.1, 0); hero.root.add(footLight);
const shadow = contactShadow(1.6, 1.6, 0.6); scene.add(shadow);
const groundGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow(), color: '#5ec4ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
groundGlow.rotation.x = -Math.PI / 2; scene.add(groundGlow);
const fx = new FX(scene), wind = new Wind(camera), trail = new Trail(scene);

// citizens pool
const pool = []; for (let i = 0; i < 6; i++) { const c = new Citizen(i); pool.push(c); scene.add(c.group, c.ring, c.guide); c.group.visible = c.ring.visible = c.guide.visible = false; }
// debris pool (concrete blocks + steel girders) with ground target markers
const blockG = new RoundedBoxGeometry(1.7, 1.15, 1.3, 2, 0.14), girderG = new THREE.BoxGeometry(4.2, 0.45, 0.45);
const markerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.4, 0.3), transparent: true, opacity: 0.85, depthWrite: false });
const markerG = new THREE.RingGeometry(0.9, 1.25, 32);
const dangerMat = new THREE.SpriteMaterial({ map: glow(), color: new THREE.Color(1.6, 0.45, 0.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 });
const dpool = []; for (let i = 0; i < 10; i++) {
  const m = new THREE.Mesh(blockG, W.concrete); m.castShadow = true; m.visible = false; scene.add(m);
  const halo = new THREE.Sprite(dangerMat); halo.scale.setScalar(3.4); m.add(halo); // danger glow: readable + tappable at range
  const mk = new THREE.Mesh(markerG, markerMat); mk.rotation.x = -Math.PI / 2; mk.visible = false; mk.renderOrder = 3; scene.add(mk);
  dpool.push({ m, mk, on: false });
}

// ---------------- missions ----------------
const LEVELS = [
  { name: 'OPEN PLAZA', site: 'plaza', alt: 7, hint: null,
    cit: [{ l: 2, d: 4, dur: 5.5 }, { l: 0, d: 14, dur: 5 }, { l: 1, d: 24, dur: 5 }],
    deb: [{ t: 9, at: 'ledge', i: 1 }, { t: 18, at: 'hero' }, { t: 21, at: 'ledge', i: 2 }] },
  { name: 'NARROW ALLEY', site: 'alley', alt: 7.4, hint: 'Weave past the signs',
    cit: [{ l: 0, d: 5, dur: 5.5 }, { l: 1, d: 13, dur: 5.5 }, { l: 2, d: 22, dur: 5.5 }, { l: 3, d: 31, dur: 5.5 }],
    deb: [{ t: 8, at: 'hero' }, { t: 12, at: 'ledge', i: 2 }, { t: 17, at: 'hero' }, { t: 24, at: 'ledge', i: 3 }, { t: 27, at: 'hero' }] },
  { name: 'CRANE COLLAPSE', site: 'crane', alt: 8, hint: 'Blast girders to stop the chain', chain: true,
    cit: [{ l: 0, d: 5, dur: 5 }, { l: 1, d: 15, dur: 5 }, { l: 2, d: 25, dur: 5 }, { l: 3, d: 35, dur: 5 }],
    deb: [{ t: 12, at: 'hero' }, { t: 30, at: 'hero' }] },
  { name: 'NIGHT WATCH', site: 'plaza', alt: 7, night: true, hint: 'Sweep your light to find them',
    cit: [{ l: 3, d: 6, dur: 6 }, { l: 4, d: 15, dur: 6 }, { l: 0, d: 24, dur: 6 }, { l: 5, d: 33, dur: 6 }],
    deb: [{ t: 13, at: 'hero' }, { t: 22, at: 'ledge', i: 2 }, { t: 30, at: 'hero' }] },
  { name: 'FINAL RUSH', site: 'crane', finale: true, alt: 8, hint: 'Beat the clock!', chain: true, time: 75,
    cit: [{ l: 0, d: 5, dur: 6 }, { l: 4, d: 14, dur: 6 }, { l: 1, d: 23, dur: 6 }, { l: 5, d: 32, dur: 6 }, { l: 2, d: 41, dur: 6 }],
    deb: [{ t: 9, at: 'hero' }, { t: 17, at: 'ledge', i: 2 }, { t: 27, at: 'hero' }, { t: 36, at: 'ledge', i: 4 }, { t: 45, at: 'hero' }] }
];

const G = {
  state: 'play', level: 0, clock: 0, rescued: 0, drops: 0, carry: [], cits: [], debris: [], debIdx: 0,
  stars: [], totalRescued: 0, shots: 0, hits: 0, hintsDone: {}, stagger: 0, hitstop: 0, shake: 0, reviewT: 0, timeLeft: 0
};
let S = null; // current site
const H = { focBack: 0, focLift: 0, focW: 0, focT: new V3(), pos: new V3(0, 7, 20), vel: new V3(), yaw: 0, camYaw: 0, speed: 0, bank: 0, aimT: 0, aimArm: 0, aimTarget: new V3(), moved: 0 };

function startMission(i, fresh = false) {
  const L = LEVELS[i];
  if (fresh) { G.stars = []; G.totalRescued = 0; G.hintsDone = {}; }
  if (S) S.dispose();
  S = buildSite(W, L.site, { finale: L.finale });
  G.level = i; G.state = 'play'; G.clock = 0; G.rescued = 0; G.drops = 0; G.carry = []; G.debIdx = 0; G.stagger = 0; G.hitstop = 0; G.shake = 0; G.timeLeft = L.time || 0;
  // night / day
  W.setNight(!!L.night); setBgmNight(!!L.night);
  scene.fog.color.copy(L.night ? FOG_NIGHT : FOG_DAY); scene.fog.near = L.night ? 30 : 45; scene.fog.far = L.night ? 220 : 360;
  hemi.intensity = L.night ? 0.22 : 0.85; sun.intensity = L.night ? 0.35 : 3.2; sun.color.set(L.night ? '#8fa8ff' : '#ffb27a'); rim.intensity = L.night ? 0.5 : 1.1;
  scene.environmentIntensity = L.night ? 0.35 : 0.75; spot.intensity = L.night ? 220 : 0; renderer.toneMappingExposure = L.night ? 1.0 : 1.05;
  lampLights.forEach((l, k) => { const p = S.lamps[k % S.lamps.length]; l.position.copy(p); l.intensity = L.night ? 60 : 30; });
  // hero
  H.pos.set(S.start.x, L.alt, S.start.z); H.vel.set(0, 0, 0); H.yaw = H.camYaw = S.start.yaw; H.speed = 0; H.bank = 0; H.aimT = 0; H.moved = 0;
  hero.setPose('fly');
  // citizens
  pool.forEach(c => { c.group.visible = c.ring.visible = c.guide.visible = false; c.group.parent !== scene && scene.add(c.group); });
  G.cits = L.cit.map((d, k) => {
    const c = pool[k], led = S.ledges[d.l];
    c.state = 'wait'; c.t = 0; c.timer = 0; c.dur = d.dur; c.vy = 0; c.delay = d.d; c.ledge = led; c.night = !!L.night; c.reveal = 0; c.cx = led.x + led.nx * 2.4; c.cz = led.z + led.nz * 2.4;
    c.group.position.set(led.x, led.y, led.z); c.group.rotation.set(0, Math.atan2(led.nx, led.nz), 0); c.group.visible = true;
    return c;
  });
  // debris
  for (const d of dpool) { d.on = false; d.m.visible = d.mk.visible = false; }
  G.debris = L.deb.map(d => ({ ...d, done: false }));
  if (S.crane) for (const s of S.crane.segs) { s.drop = 0; s.target = 0; s.g.rotation.z = 0; }
  fx.clear(); trail.reset();
  setCard(false); toast(''); updateHud();
  banner(`MISSION ${i + 1}`, L.name);
  if (i === 0 && !G.hintsDone.drag) showHint(FINE ? 'Drag or WASD to fly' : 'Drag to fly', 'drag');
  else if (L.hint) { showHint(L.hint, null); setTimeout(() => G.state === 'play' && hintKey === null && hideHint(), 3200); }
  placeCamera(true);
}

// ---------------- input ----------------
const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, vx: 0, vy: 0 };
const taps = new Map();
const keys = new Set();
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture?.(e.pointerId);
  taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false });
  if (stick.id === null) { stick.id = e.pointerId; stick.x0 = stick.x = e.clientX; stick.y0 = stick.y = e.clientY; }
});
canvas.addEventListener('pointermove', e => {
  const tp = taps.get(e.pointerId); if (tp && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 12) tp.moved = true;
  if (e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; }
});
const up = e => {
  const tp = taps.get(e.pointerId); taps.delete(e.pointerId);
  if (e.pointerId === stick.id) { stick.id = null; stick.vx = stick.vy = 0; }
  if (tp && !tp.moved && e.timeStamp - tp.t < 700 && e.type === 'pointerup') fire(tp.x, tp.y);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
addEventListener('keydown', e => keys.add(e.key.toLowerCase()));
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
function stickVec() {
  let vx = 0, vy = 0;
  if (stick.id !== null) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, r = 62; vx = dx / r; vy = dy / r; const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; } if (l < 0.12) vx = vy = 0; }
  if (keys.has('a') || keys.has('arrowleft')) vx -= 1; if (keys.has('d') || keys.has('arrowright')) vx += 1;
  if (keys.has('w') || keys.has('arrowup')) vy -= 1; if (keys.has('s') || keys.has('arrowdown')) vy += 1;
  const l = Math.hypot(vx, vy); if (l > 1) { vx /= l; vy /= l; }
  return [vx, vy];
}

// ---------------- repulsor ----------------
const _p = new V3(), _q = new V3(), ray = new THREE.Raycaster();
function project(v) { _p.copy(v).project(camera); return { x: (_p.x + 1) / 2 * innerWidth, y: (1 - _p.y) / 2 * innerHeight, front: _p.z < 1 }; }
function fire(sx, sy) {
  if (G.state !== 'play') return;
  let best = null, bd = 110;
  for (const d of dpool) if (d.on) { const s = project(d.m.position); if (!s.front) continue; const dd = Math.hypot(s.x - sx, s.y - sy); if (dd < bd) { bd = dd; best = d; } }
  const target = new V3();
  if (best) target.copy(best.m.position);
  else { ray.setFromCamera({ x: sx / innerWidth * 2 - 1, y: -(sy / innerHeight) * 2 + 1 }, camera); target.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 40); }
  // choose arm on the target's side
  const right = new V3(Math.cos(H.yaw), 0, -Math.sin(H.yaw)); const side = right.dot(_q.subVectors(target, H.pos));
  H.aimArm = side > 0 ? 0 : 1; // model faces -Z after the PI flip, so arm index 0 sits on screen-right
  H.aimT = 0.35; H.aimTarget.copy(target);
  hero.aim(H.aimArm, target); hero.root.updateMatrixWorld(true);
  const from = new V3(); hero.arms[H.aimArm].rp.getWorldPosition(from);
  fx.beam(from, target); fx.spark(from, 'cyan', 4, 2, 0.5, 0.2); G.shots++;
  if (hintKey === 'tap') { hideHint(); G.hintsDone.tap = true; }
  sfx.repulsor();
  if (best) {
    G.hits++; G.hitstop = 0.07; G.shake = Math.max(G.shake, 0.18);
    fx.spark(target, 'white', 6, 4, 1.4, 0.25); fx.spark(target, 'cyan', 10, 9, 0.7, 0.45); fx.spark(target, 'dust', 8, 3, 1.6, 0.9, 0, 1.5);
    fx.shatter(target, best.girder ? W.craneY : W.concrete, best.girder ? 6 : 9, 7); fx.pulse(target, 1.6, 0.35, camera.quaternion);
    sfx.blast(); killDebris(best);
    if (hintKey === 'tap') { hideHint(); G.hintsDone.tap = true; }
    toast(best.girder ? 'GIRDER DOWN!' : 'BLASTED!');
  } else { fx.spark(target, 'cyan', 4, 3, 0.6, 0.25); sfx.miss(); }
}

// ---------------- debris ----------------
function spawnDebris(spec) {
  const d = dpool.find(q => !q.on); if (!d) return;
  let x, z, y, tx, tz, ty;
  d.vx = d.vz = 0;
  if (spec.at === 'ledge') { const c = G.cits[spec.i]; if (!c || (c.state !== 'wait' && c.state !== 'warn')) return; x = c.ledge.x + c.ledge.nx * 0.4; z = c.ledge.z + c.ledge.nz * 0.4; y = c.ledge.y + 7; d.cit = c; }
  else if (spec.at === 'hero') {
    // tumbles in from a ledge ahead of the hero (inside the camera view) and lands where he will be
    const cf = new V3(-Math.sin(H.camYaw), 0, -Math.cos(H.camYaw)), cr = new V3(Math.cos(H.camYaw), 0, -Math.sin(H.camYaw));
    const T = 1.9; tx = H.pos.x + H.vel.x * T * 0.6; tz = H.pos.z + H.vel.z * T * 0.6; ty = H.pos.y + 1;
    x = H.pos.x + cf.x * 16 + cr.x * (Math.random() - 0.5) * 8; z = H.pos.z + cf.z * 16 + cr.z * (Math.random() - 0.5) * 8;
    y = ty + 0.5 * 2.5 * T * T; d.vx = (tx - x) / T; d.vz = (tz - z) / T; d.cit = null;
  }
  else { x = spec.x; z = spec.z; y = spec.y; d.cit = null; }
  x = clamp(x, S.bounds.minX - 6, S.bounds.maxX + 6); z = clamp(z, S.bounds.minZ - 6, S.bounds.maxZ + 6);
  // ground impact point for the marker
  const Tg = Math.sqrt(2 * Math.max(0.5, y - 0.45) / 2.5);
  d.girder = !!spec.girder; d.chain = spec.chain ?? null;
  d.m.geometry = d.girder ? girderG : blockG; d.m.material = d.girder ? W.craneY : W.concrete;
  d.m.position.set(x, y, z); d.m.rotation.set(Math.random(), Math.random() * 3, Math.random()); d.vy = 0; d.spin = (Math.random() - 0.5) * 3;
  d.on = true; d.m.visible = true; d.mk.visible = true; d.mk.position.set(x + d.vx * Tg, 0.05, z + d.vz * Tg);
  if (!G.hintsDone.tap && hintKey === null) { showHint(FINE ? 'Click debris to blast it' : 'Tap debris to blast it', 'tap'); setTimeout(() => { if (hintKey === 'tap') { hideHint(); G.hintsDone.tap = true; } }, 4500); }
}
function killDebris(d) { d.on = false; d.m.visible = d.mk.visible = false; }
function updateDebris(dt) {
  for (const d of dpool) if (d.on) {
    d.vy = Math.min(d.vy + 2.5 * dt, 12); d.m.position.y -= d.vy * dt; d.m.position.x += d.vx * dt; d.m.position.z += d.vz * dt; d.m.rotation.x += d.spin * dt; d.m.rotation.z += d.spin * 0.7 * dt;
    d.mk.scale.setScalar(0.8 + Math.min(1, d.m.position.y / 20) * 0.8);
    const p = d.m.position;
    // hits hero
    if (G.stagger <= 0 && p.distanceTo(_q.set(H.pos.x, H.pos.y + 1, H.pos.z)) < (d.girder ? 2.2 : 1.5)) {
      G.stagger = 0.9; G.shake = 0.5; H.vel.set(H.pos.x - p.x, 0, H.pos.z - p.z).normalize().multiplyScalar(9);
      fx.spark(p, 'orange', 10, 7, 0.8, 0.4); fx.shatter(p, d.m.material, 7, 6); sfx.hitHero(); toast('OUCH! ARMOR HIT', true); killDebris(d); continue;
    }
    // knocks a citizen off its ledge
    if (d.cit && (d.cit.state === 'wait' || d.cit.state === 'warn') && p.y < d.cit.ledge.y + 2.2) {
      fx.spark(p, 'dust', 10, 4, 1.6, 0.8, 0, 1.4); fx.shatter(p, d.m.material, 6, 5); sfx.crash();
      slip(d.cit, true); killDebris(d); continue;
    }
    if (p.y < 0.45) {
      fx.spark(p.setY(0.5), 'dust', 14, 5, 2, 1.0, 0, 1.6); fx.shatter(p, d.m.material, 6, 5); sfx.crash();
      if (H.pos.distanceTo(p) < 20) G.shake = Math.max(G.shake, 0.2);
      if (d.chain !== null && d.chain !== undefined) chainReact(d.chain);
      killDebris(d);
    }
  }
}
function chainReact(k) {
  // a girder hit the ground: crane shudders and the next citizen loses grip sooner
  G.shake = Math.max(G.shake, 0.35); sfx.creak(); toast('CHAIN REACTION!', true);
  const c = G.cits.find(q => q.ledge.seg === k && (q.state === 'wait' || q.state === 'warn'));
  if (c) { if (c.state === 'wait') c.delay = Math.min(c.delay, G.clock + 0.5); else c.timer = Math.min(c.dur - 0.5, c.timer + 3); }
}

// ---------------- citizens ----------------
function slip(c, knocked = false) {
  c.state = 'fall'; c.vy = knocked ? 2 : 0.5; c.t = 0; sfx.slip();
  if (knocked) toast('KNOCKED OFF!', true);
  if (S.crane && c.ledge.seg !== undefined) {
    const seg = S.crane.segs[c.ledge.seg]; seg.target = -0.55; sfx.creak();
    if (LEVELS[G.level].chain) {
      const next = c.ledge.seg - 1; // segments collapse from the tip toward the tower
      if (next >= 0) { const wp = new V3(); seg.g.getWorldPosition(wp); spawnDebris({ at: 'xyz', x: wp.x - 3, z: wp.z + 1.5, y: S.crane.H - 1, girder: true, chain: next }); }
    }
  }
  if (!G.hintsDone.catch && hintKey !== 'drag') showHint('Get under the ring to catch!', 'catch');
}
const SLOT = [new V3(0.42, -1.75, 0.18), new V3(-0.42, -1.75, 0.18)];
function updateCitizens(dt, now) {
  const L = LEVELS[G.level], alt = L.alt;
  const fwd = _fwd.set(-Math.sin(H.yaw), 0, -Math.cos(H.yaw));
  for (const c of G.cits) {
    if (c.state === 'wait') { if (G.clock >= c.delay) { c.state = 'warn'; c.timer = 0; sfx.warn(); } else if (Math.random() < dt * 0.25) sfx.help(); }
    else if (c.state === 'warn') { c.timer += dt; if (Math.random() < dt * 0.8) sfx.help(); if (c.timer >= c.dur) slip(c); }
    else if (c.state === 'fall') {
      c.vy = Math.min(c.vy + 7 * dt, 9.5); const p = c.group.position; p.y -= c.vy * dt;
      if (c.t < 0.6) { p.x += c.ledge.nx * 4 * dt; p.z += c.ledge.nz * 4 * dt; }
      const dx = p.x - H.pos.x, dz = p.z - H.pos.z;
      if (G.carry.length < 2 && dx * dx + dz * dz < 2.3 * 2.3 && p.y < H.pos.y + 1.8 && p.y > H.pos.y - 1.6) {
        c.state = 'carried'; c.slot = G.carry.length; G.carry.push(c);
        G.shake = Math.max(G.shake, 0.15); G.hitstop = 0.05;
        fx.pulse(_q.set(H.pos.x, H.pos.y + 1, H.pos.z), 1.5, 0.3, camera.quaternion); fx.spark(_q, 'gold', 14, 6, 0.6, 0.5); sfx.catch(); toast('CAUGHT!');
        if (hintKey === 'catch') { hideHint(); G.hintsDone.catch = true; }
        if (!G.hintsDone.deliver) showHint('Fly them to the green roof', 'deliver');
      } else if (p.y <= 0) {
        p.y = 0; c.state = 'down'; G.drops++; sfx.thud(); fx.spark(_q.set(p.x, 0.4, p.z), 'dust', 12, 4, 1.8, 0.9, 0, 1.5); G.shake = Math.max(G.shake, 0.15);
        toast('MISSED!', true); updateHud();
        if (G.drops >= 3) return fail('3 citizens hit the ground');
      }
    } else if (c.state === 'carried') {
      // hangs from the hero's arm, inheriting his lean and bank
      hero.lean.updateWorldMatrix(true, false);
      c.group.position.copy(SLOT[c.slot]); hero.lean.localToWorld(c.group.position);
      hero.lean.getWorldQuaternion(c.group.quaternion);
    }
    // catch ring at flight altitude + guide line
    const show = c.state === 'warn' || c.state === 'fall';
    let reveal = true;
    if (L.night && (c.state === 'wait' || c.state === 'warn')) {
      const dx = c.ledge.x - H.pos.x, dz = c.ledge.z - H.pos.z, dist = Math.hypot(dx, dz);
      const inCone = dist < 55 && (fwd.x * dx + fwd.z * dz) / (dist || 1) > 0.88;
      if (dist < 14 || inCone) c.reveal = 1.2; else c.reveal -= dt;
      reveal = c.reveal > 0 || c.state === 'warn';
    }
    c.ring.visible = show && reveal; c.guide.visible = show && reveal;
    if (show) {
      const p = c.group.position, k = 1 + Math.sin(now * 8) * 0.06;
      const rx = c.state === 'warn' ? c.cx : p.x, rz = c.state === 'warn' ? c.cz : p.z;
      c.ring.position.set(rx, alt + 0.2, rz); c.ring.scale.setScalar(k);
      const top = p.y + 0.2, len = Math.max(0.1, top - alt);
      c.guide.position.set(rx, alt + len / 2, rz); c.guide.scale.set(1, len, 1);
    }
    c.update(dt, camera, now, reveal);
    c.fig.scale.setScalar(c.state === 'carried' ? 0.95 : 1.12);
  }
  // delivery
  if (G.carry.length && S.pad) {
    const dx = H.pos.x - S.pad.x, dz = H.pos.z - S.pad.z;
    if (dx * dx + dz * dz < (S.pad.r + 0.6) ** 2 && H.pos.y > S.pad.y + 0.4) {
      for (const c of G.carry) {
        const k = G.rescued, a = k * 1.1 + 0.4;
        c.state = 'saved'; c.group.position.set(S.pad.x + Math.cos(a) * 2.4, S.pad.y + 0.13, S.pad.z + Math.sin(a) * 2.4);
        c.group.rotation.set(0, Math.atan2(camera.position.x - c.group.position.x, camera.position.z - c.group.position.z), 0);
        G.rescued++; fx.spark(c.group.position.clone().setY(S.pad.y + 1.5), 'green', 14, 5, 0.7, 0.7);
      }
      fx.pulse(new V3(S.pad.x, S.pad.y + 0.3, S.pad.z), 4.5, 0.6);
      toast(`SAVED +${G.carry.length}`); G.carry = []; sfx.deliver(); setTimeout(() => sfx.cheer(), 250);
      if (hintKey === 'deliver') { hideHint(); G.hintsDone.deliver = true; }
      updateHud();
    }
  }
  // mission resolved?
  if (G.state === 'play' && G.carry.length === 0 && G.cits.every(c => c.state === 'saved' || c.state === 'down')) complete();
}

// ---------------- hero flight ----------------
function collide(p) {
  for (const c of S.colliders) {
    if (p.y < c.minY - 0.6 || p.y > c.maxY - 0.3) continue;
    const r = 0.8;
    if (p.x > c.minX - r && p.x < c.maxX + r && p.z > c.minZ - r && p.z < c.maxZ + r) {
      const pen = [p.x - (c.minX - r), (c.maxX + r) - p.x, p.z - (c.minZ - r), (c.maxZ + r) - p.z];
      const m = Math.min(...pen), i = pen.indexOf(m);
      if (i === 0) { p.x = c.minX - r; H.vel.x = Math.min(0, H.vel.x); } else if (i === 1) { p.x = c.maxX + r; H.vel.x = Math.max(0, H.vel.x); }
      else if (i === 2) { p.z = c.minZ - r; H.vel.z = Math.min(0, H.vel.z); } else { p.z = c.maxZ + r; H.vel.z = Math.max(0, H.vel.z); }
      if (c.obstacle && G.stagger <= 0 && H.speed > 5) { G.stagger = 0.7; G.shake = 0.4; sfx.hitHero(); toast('WATCH THE SIGNS!', true); fx.spark(_q.set(p.x, p.y + 1, p.z), 'orange', 10, 6, 0.6, 0.4); H.vel.multiplyScalar(-0.4); }
    }
  }
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
function updateHero(dt) {
  const L = LEVELS[G.level], MAX = 13.5;
  const [vx, vy] = G.state === 'play' && G.stagger <= 0 ? stickVec() : [0, 0];
  const cr = _cr.set(Math.cos(H.camYaw), 0, -Math.sin(H.camYaw)), cf = _cf2.set(-Math.sin(H.camYaw), 0, -Math.cos(H.camYaw));
  const want = cr.multiplyScalar(vx * MAX).addScaledVector(cf, -vy * MAX);
  const k = G.stagger > 0 ? 1.2 : 2.8;
  H.vel.x = damp(H.vel.x, want.x, k, dt); H.vel.z = damp(H.vel.z, want.z, k, dt);
  if (G.stagger > 0) G.stagger -= dt;
  H.pos.x += H.vel.x * dt; H.pos.z += H.vel.z * dt;
  H.pos.x = clamp(H.pos.x, S.bounds.minX, S.bounds.maxX); H.pos.z = clamp(H.pos.z, S.bounds.minZ, S.bounds.maxZ);
  // altitude: cruise; climb over the pad
  let ta = L.alt;
  if (S.pad) { const d = Math.hypot(H.pos.x - S.pad.x, H.pos.z - S.pad.z); if (d < S.pad.r + (G.carry.length ? 15 : 4)) ta = Math.max(ta, S.pad.y + 1.9); } // only climb early when bringing someone in
  H.pos.y = damp(H.pos.y, ta, ta > L.alt ? 3.6 : 2.6, dt);
  collide(H.pos);
  H.speed = Math.hypot(H.vel.x, H.vel.z);
  if (H.speed > 0.5) H.moved += H.speed * dt;
  // heading follows velocity; camera follows heading unless flying backward
  const prevYaw = H.yaw;
  if (H.speed > 1.5) { const ty = Math.atan2(-H.vel.x, -H.vel.z); H.yaw += clamp(angDiff(ty, H.yaw), -4 * dt, 4 * dt); }
  const yawRate = angDiff(H.yaw, prevYaw) / Math.max(dt, 1e-4);
  const dc = angDiff(H.yaw, H.camYaw);
  if (Math.abs(dc) < 2.0) H.camYaw += dc * (1 - Math.exp(-1.4 * dt * Math.min(1, H.speed / 6)));
  const s01 = H.speed / MAX;
  H.bank = damp(H.bank, clamp(yawRate * 0.4, -0.6, 0.6), 5, dt);
  hero.root.position.copy(H.pos); hero.root.rotation.y = H.yaw + Math.PI;
  hero.lean.rotation.x = 0.42 + s01 * 0.55 - (G.stagger > 0 ? 0.6 : 0);
  hero.lean.rotation.z = -H.bank + (G.stagger > 0 ? Math.sin(G.clock * 30) * 0.2 : 0);
  hero.setFlame(1 + s01 * 0.9);
  if (H.aimT > 0) { H.aimT -= dt; hero.aim(H.aimArm, H.aimTarget); if (H.aimT <= 0) hero.setPose('fly'); }
  hero.update(dt);
  // ground contact cues
  shadow.position.set(H.pos.x, 0.03, H.pos.z); shadow.material.opacity = 0.7 * Math.max(0.25, 1 - H.pos.y / 16); shadow.scale.setScalar(1 + H.pos.y * 0.12);
  groundGlow.position.set(H.pos.x, 0.04, H.pos.z); const gs = 2.5 + H.pos.y * 0.25; groundGlow.scale.set(gs, gs, 1); groundGlow.material.opacity = clamp(1.4 - H.pos.y / 14, 0.2, 0.9);
  footLight.intensity = 5 + s01 * 6;
  wind.update(dt, s01);
  thruster(G.state === 'play' ? 1 : 0.3, s01);
  if (G.state === 'play') trail.record(dt, H.pos);
  if (hintKey === 'drag' && H.moved > 8) { hideHint(); G.hintsDone.drag = true; }
}

// ---------------- camera ----------------
const _fwd = new V3(), _cr = new V3(), _cf2 = new V3(), _padP = new V3(), _items = [];
const camPos = new V3(), camLook = new V3(), _cf = new V3(), _foc = new V3(), _want = new V3(), _look = new V3();
function placeCamera(snap, dt = 0.016) {
  const tall = aspect < 0.8, low = aspect > 0.62 && aspect < 0.8;
  const D = tall ? (low ? 7.4 : 5.4) : 9.4, Hh = tall ? (low ? 3.7 : 3.4) : 4.1;
  const cf = _cf.set(-Math.sin(H.camYaw), 0, -Math.cos(H.camYaw));
  // focus: the most urgent citizen nearby (warn/fall). The camera drops low and pulls back,
  // looking up past the hero at them, so the player sees who is about to fall.
  let fw = 0; _foc.set(0, 0, 0);
  if (G.state === 'play') for (const c of G.cits) if (c.state === 'warn' || (c.state === 'fall' && c.group.position.y > H.pos.y + 1)) {
    const p = c.group.position, d = Math.hypot(p.x - H.pos.x, p.z - H.pos.z);
    const w = d < 24 ? clamp((24 - d) / 10, 0, 1) * clamp((p.y - H.pos.y - 1.5) / 4, 0, 1) : 0;
    if (w > fw) { fw = w; _foc.copy(p); _foc.y += 1.2; }
  }
  if (fw > 0) H.focT.copy(_foc);
  H.focW = damp(H.focW, fw, 2.4, dt);
  const fwk = H.focW;
  const want = _want.set(H.pos.x, H.pos.y + Hh - fwk * (Hh + 0.2), H.pos.z).addScaledVector(cf, -D - fwk * (3.8 + H.focBack));
  const look = _look.set(H.pos.x, H.pos.y + 0.6, H.pos.z).addScaledVector(cf, 2.6);
  if (fwk > 0.001) { look.lerp(H.focT, fwk * 0.42); look.y += H.focLift * fwk; }
  if (G.state === 'review' || G.state === 'final') {
    const a = H.camYaw + G.reviewT * 0.12, P = S.pad;
    want.set(P.x + Math.sin(a) * 13, P.y + 7, P.z + Math.cos(a) * 13); look.set(P.x, P.y + 1.2, P.z);
  }
  if (G.state === 'play' || G.state === 'fail') { want.x = clamp(want.x, S.bounds.minX - 0.4, S.bounds.maxX + 0.4); want.z = clamp(want.z, S.bounds.minZ - 4, S.bounds.maxZ + 6); }
  if (snap) { camPos.copy(want); camLook.copy(look); }
  else { const k = G.state === 'play' || G.state === 'fail' ? 6 : 1.6; camPos.lerp(want, 1 - Math.exp(-k * dt)); camLook.lerp(look, 1 - Math.exp(-(G.state === 'play' ? 14 : k * 1.3) * dt)); }
  camera.position.copy(camPos);
  // keep the view clear: if a building/scaffold box sits between hero and camera, pull the camera in front of it
  if (G.state === 'play' || G.state === 'fail') {
    const hx = H.pos.x, hy = H.pos.y + 1, hz = H.pos.z;
    for (let i = 1; i <= 12; i++) {
      const f = i / 12, x = hx + (camPos.x - hx) * f, y = hy + (camPos.y - hy) * f, z = hz + (camPos.z - hz) * f;
      let hit = false;
      for (const c of S.colliders) if (!c.seeThrough && y < c.maxY + 0.3 && y > c.minY - 0.3 && x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3) { hit = true; break; }
      if (hit) { const g = Math.max(0.35, (i - 1.5) / 12); camera.position.set(hx + (camPos.x - hx) * g, hy + (camPos.y - hy) * g, hz + (camPos.z - hz) * g); break; }
    }
  }
  if (G.shake > 0) camera.position.add(_q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(G.shake * 0.35));
  camera.lookAt(camLook);
  const base = tall ? 58 : 46;
  camera.fov = damp(camera.fov, base + (H.speed / 13.5) * 8, 4, dt); camera.updateProjectionMatrix();
  // focus framing: keep the citizen's HELP bubble below the HUD band (top ~22%) by tilting the look point up,
  // without pushing the hero off the bottom edge
  if (G.state === 'play' && H.focW > 0.05) {
    camera.updateMatrixWorld();
    const top = _p.copy(H.focT).setY(H.focT.y + 3.4).project(camera).y;
    const feet = _cf2.set(H.pos.x, H.pos.y - 0.2, H.pos.z).project(camera).y;
    const e = top - 0.5, room = feet + 0.8; // room < 0: hero is at the bottom edge
    H.focLift = clamp(H.focLift + (e > 0 ? Math.min(e, Math.max(0, room)) : e) * 16 * dt, 0, 7);
    // both can't fit: back the camera off until bubble and hero share the frame
    H.focBack = clamp(H.focBack + (e > 0 && room < 0.15 ? e * 22 : -2) * dt, 0, 9);
  } else { H.focLift = damp(H.focLift, 0, 2, dt); H.focBack = damp(H.focBack, 0, 1.5, dt); }
  sun.target.position.set(H.pos.x, 0, H.pos.z); sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 150);
  rim.target.position.copy(H.pos); rim.position.set(H.pos.x + 35, H.pos.y + 22, H.pos.z - 40);
}

// ---------------- HUD ----------------
let hintKey = null;
function showHint(txt, key) { hintKey = key; $('hintTxt').textContent = txt; $('hint').classList.add('on'); const h = $('hand'); h.className = key === 'drag' ? 'on' : key === 'tap' ? 'on tap' : ''; }
function hideHint() { hintKey = null; $('hint').classList.remove('on'); }
let toastT = 0;
function toast(t, bad = false) { const el = $('toast'); if (!t) { el.classList.remove('on'); return; } el.textContent = t; el.classList.toggle('bad', bad); el.classList.add('on'); toastT = 1.1; }
let bannerT = 0;
function banner(sm, big) { $('banSm').textContent = sm; $('banBig').textContent = big; $('banner').classList.add('on'); bannerT = 1.8; }
function updateHud() {
  const L = LEVELS[G.level];
  $('mis').textContent = `Mission ${G.level + 1}/5 · ${L.name.toLowerCase().replace(/\b\w/g, m => m.toUpperCase())}`;
  $('cnt').textContent = G.rescued; $('obj').lastChild.textContent = '/' + L.cit.length;
  [...$('drops').children].forEach((e, i) => e.classList.toggle('on', i < G.drops));
  [...$('carry').children].forEach((e, i) => e.classList.toggle('on', i < G.carry.length));
  const tm = $('timer'); tm.style.display = L.time ? 'inline' : 'none';
  if (L.time) { tm.textContent = Math.ceil(Math.max(0, G.timeLeft)) + 's'; tm.classList.toggle('low', G.timeLeft < 15); }
}
// off-screen pointers for citizens in danger and for the pad while carrying
const arrows = []; for (let i = 0; i < 4; i++) { const d = document.createElement('div'); d.className = 'arrow'; d.innerHTML = '<svg viewBox="0 0 34 34"><path d="M17 3l12 26-12-7-12 7z" fill="currentColor" stroke="#0a1628" stroke-width="1.5"/></svg>'; $('arrows').appendChild(d); arrows.push(d); }
function updateArrows() {
  const items = _items; items.length = 0;
  if (G.state === 'play') {
    for (const c of G.cits) if (c.state === 'warn' || c.state === 'fall') items.push(c.group.position, '#ffb030');
    if (G.carry.length && S.pad) items.push(_padP.set(S.pad.x, S.pad.y + 1, S.pad.z), '#5dff9a');
  }
  arrows.forEach((a, i) => {
    const it = items[i * 2]; if (!it) { a.style.display = 'none'; return; }
    _p.copy(it).project(camera); let x = _p.x, y = _p.y; const behind = _p.z > 1;
    if (behind) { x = -x; y = -y; }
    if (!behind && Math.abs(x) < 0.92 && Math.abs(y) < 0.9) { a.style.display = 'none'; return; }
    const m = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.82); x /= m; y /= m;
    a.style.display = 'block'; a.style.color = items[i * 2 + 1];
    a.style.left = ((x + 1) / 2 * innerWidth) + 'px'; a.style.top = ((1 - y) / 2 * innerHeight) + 'px';
    a.style.transform = `rotate(${Math.atan2(x, y)}rad)`;
  });
}
function setCard(on, opts = {}) {
  const c = $('card'); if (!on) { c.className = ''; return; }
  $('cardT').textContent = opts.title; c.className = 'on' + (opts.fail ? ' fail' : '');
  $('stars').innerHTML = opts.stars === undefined ? '' : [0, 1, 2].map(i => `<span class="${i < opts.stars ? '' : 'off'}">★</span>`).join('');
  $('stat').innerHTML = opts.stat; $('btnT').textContent = opts.btn;
  $('btnI').setAttribute('d', opts.btn === 'NEXT' ? 'M7 4l12 8-12 8z' : 'M12 5a7 7 0 1 1-6.6 4.7M5 3v6h6');
  $('btnI').setAttribute('fill', opts.btn === 'NEXT' ? '#0a1628' : 'none'); $('btnI').setAttribute('stroke', '#0a1628'); $('btnI').setAttribute('stroke-width', opts.btn === 'NEXT' ? '0' : '2.6');
  cardAction = opts.action;
}
let cardAction = null;
$('btn').addEventListener('pointerdown', e => { e.stopPropagation(); });
$('btn').addEventListener('click', e => { e.stopPropagation(); sfx.click(); const a = cardAction; cardAction = null; a && a(); });
$('mute').addEventListener('pointerdown', e => e.stopPropagation());
$('mute').addEventListener('click', e => { e.stopPropagation(); audio.setMuted(!audio.muted); $('mute').classList.toggle('off', audio.muted); });

// ---------------- mission end ----------------
function complete() {
  G.state = 'review'; G.reviewT = 0; hideHint();
  const stars = Math.max(1, 3 - G.drops); G.stars[G.level] = stars; G.totalRescued += G.rescued;
  for (const d of dpool) killDebris(d);
  trail.show(); sfx.win();

  const last = G.level === LEVELS.length - 1;
  setTimeout(() => {
    if (G.state !== 'review') return;
    if (!last) setCard(true, { title: 'MISSION COMPLETE', stars, stat: `Rescued ${G.rescued}/${G.cits.length} · Drops ${G.drops}`, btn: 'NEXT', action: () => startMission(G.level + 1) });
    else {
      G.state = 'final';
      const tot = G.stars.reduce((a, b) => a + (b || 0), 0), all = LEVELS.reduce((a, l) => a + l.cit.length, 0);
      setCard(true, { title: 'CITY SAVED!', stars: Math.round(tot / 5), stat: `${G.totalRescued}/${all} citizens rescued<br>Mission stars ${G.stars.map(s => '★'.repeat(s)).join(' · ')}`, btn: 'PLAY AGAIN', action: () => startMission(0, true) });
    }
  }, 1300);
}
function fail(reason) {
  if (G.state !== 'play') return;
  G.state = 'fail'; hideHint(); sfx.lose();
  for (const c of G.carry) { c.state = 'fall'; } G.carry = [];
  setTimeout(() => setCard(true, { title: 'MISSION FAILED', stat: reason, btn: 'RETRY', fail: true, action: () => startMission(G.level) }), 700);
}

// ---------------- main loop ----------------
const clockStart = performance.now();
function step(dt, now) {
  if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.08; }
  if (G.state === 'play') {
    G.clock += dt;
    const L = LEVELS[G.level];
    if (L.time) { G.timeLeft = L.time - G.clock; if (G.timeLeft <= 0) { fail('Time ran out'); } }
    while (G.debIdx < G.debris.length && G.debris[G.debIdx].t <= G.clock) spawnDebris(G.debris[G.debIdx++]);
    updateDebris(dt);
  } else if (G.state === 'review' || G.state === 'final') G.reviewT += dt;
  updateHero(dt);
  if (G.state !== 'fail' || true) updateCitizens(dt, now);
  if (S.crane) for (const s of S.crane.segs) { s.drop = damp(s.drop, s.target, 2.5, dt); s.g.rotation.z = s.drop; }
  if (S.crane && G.shake > 0.3) S.crane.group.rotation.z = (Math.random() - 0.5) * 0.01; else if (S.crane) S.crane.group.rotation.z = 0;
  fx.update(dt);
  G.shake = Math.max(0, G.shake - dt * 1.6);
  placeCamera(false, dt);
  if (S.pad) { // fade the guide beam out when the camera is inside or right next to it, and in the review shot
    const near = Math.hypot(camera.position.x - S.pad.x, camera.position.z - S.pad.z) < 6 || G.state === 'review' || G.state === 'final';
    for (const o of S.pad.group.children) if (o.material === W.beam) o.visible = !near;
  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast(''); }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('on'); }
  updateArrows();
  if (G.state === 'play') updateHud();
}
startLoop((dt, t) => {
  const d = dt * TS, n = Math.ceil(d / 0.034);
  for (let i = 0; i < n; i++) step(d / n, t);
  renderer.render(scene, camera);
});
startBgm();
startMission(0, true);

// read-only state + test helpers
window.__game = {
  get state() { return G.state; }, get level() { return G.level; }, get clock() { return G.clock; },
  get rescued() { return G.rescued; }, get drops() { return G.drops; }, get carry() { return G.carry.length; }, get timeLeft() { return G.timeLeft; },
  get shots() { return G.shots; }, get hits() { return G.hits; }, get stars() { return G.stars.slice(); },
  get hero() { return { x: H.pos.x, y: H.pos.y, z: H.pos.z, vx: H.vel.x, vz: H.vel.z, yaw: H.yaw, camYaw: H.camYaw, speed: H.speed, stagger: G.stagger }; },
  get citizens() { return G.cits.map(c => ({ state: c.state, cx: c.cx, cz: c.cz, x: c.group.position.x, y: c.group.position.y, z: c.group.position.z, delay: c.delay, timer: c.timer, dur: c.dur })); },
  get debris() { return dpool.filter(d => d.on).map(d => { const s = project(d.m.position); return { x: d.m.position.x, y: d.m.position.y, z: d.m.position.z, sx: s.x, sy: s.y, front: s.front, girder: d.girder }; }); },
  get obstacles() { return S.obstacles.map(c => ({ minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ })); }, get bounds() { return S.bounds; },
  get pad() { return S.pad ? { x: S.pad.x, y: S.pad.y, z: S.pad.z, r: S.pad.r } : null; },
  get card() { return $('card').classList.contains('on') ? $('cardT').textContent : null; },
  get focusScreen() { if (H.focW < 0.05) return null; const a = project(new V3(H.focT.x, H.focT.y + 3.4, H.focT.z)); return { y: a.y, x: a.x, w: H.focW, lift: H.focLift, back: H.focBack }; },
  get heroScreen() { const a = project(new V3(H.pos.x, H.pos.y + 1.9, H.pos.z)), b = project(new V3(H.pos.x, H.pos.y, H.pos.z)); return { top: a.y, bottom: b.y, x: a.x }; },
  skipTo(n) { startMission(n, false); }
};
