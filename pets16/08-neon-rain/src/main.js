// Neon Rain — rainy-night street racer. Drag to change lanes, graze traffic to chain nitro combos, hold to boost.
// Five stages with forks, jumps, rivals or a police chase, and pickups placed on the risky lines.
import * as THREE from 'three';
import { makeRenderer, startLoop, audio, studioEnv, skyGradient, contactShadow, clamp, damp } from '../../kit/kit.js';
import { makePlayerCar, M } from './cars.js';
import { buildTrack, makeRain, neonEnv, materials, flat, LANES_D, LANE, ROAD_HW } from './track.js';
import { makeTraffic, tailSmear } from './traffic.js';
import { makeRivals, RIVALS } from './rivals.js';
import { makeFx } from './fx.js';
import { beam, glowDot, itemIcon } from './tex.js';
import { makeWet } from './wet.js';
import { LEVELS, VP, VN, VT, trafficScript } from './levels.js';
import { initSound, setEngine, setRain, setSiren, sfx } from './sound.js';

const Q = new URLSearchParams(location.search);
const TS = +Q.get('ts') || 1, LQ = Q.has('lq');
const $ = id => document.getElementById(id);

// ---------------- renderer / scene ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
if (LQ) { renderer.setPixelRatio(1); addEventListener('resize', () => renderer.setPixelRatio(1)); renderer.setSize(innerWidth, innerHeight, false); }
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = skyGradient(['#0a0518', '#160a2c', '#1c0c30', '#1c0c30']);
scene.fog = new THREE.FogExp2(0x1c0c30, 0.0115);
studioEnv(renderer, scene, { intensity: 0.45, blur: 0.04 });
const nEnv = neonEnv(renderer);
M.glass.envMap = nEnv; M.glass.envMapIntensity = 2.6; M.glass.color.set(0x141826);
const MAT = materials(nEnv);
scene.add(new THREE.HemisphereLight(0x6a5aa8, 0x1a0e22, 0.9));
const key = new THREE.DirectionalLight(0xb8c4ff, 1.4);
key.castShadow = true; key.shadow.mapSize.set(LQ ? 1024 : 2048, LQ ? 1024 : 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03;
Object.assign(key.shadow.camera, { left: -16, right: 16, top: 34, bottom: -16, near: 1, far: 90 });
scene.add(key, key.target);
const plights = Array.from({ length: 4 }, () => { const p = new THREE.PointLight(0xffffff, 0, 30, 1.6); scene.add(p); return p; });

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600); camera.layers.enable(1); scene.add(camera);
const rain = makeRain(scene);
const fx = makeFx(scene, camera);
const traffic = makeTraffic(scene);
const rivals = makeRivals(scene, nEnv);
const wet = makeWet(renderer, scene, MAT.road, { scale: LQ ? 0.35 : 0.5, strength: 1.0 });

// ---------------- player car ----------------
const car = makePlayerCar(nEnv); car.rotation.order = 'YXZ'; scene.add(car);
const body = car.userData.body;
{ const cs = contactShadow(2.6, 5.2, 0.85); cs.position.y = 0.025; car.add(flat(cs)); car.userData.cs = cs; }
const head = new THREE.SpotLight(0xe6eeff, 60, 45, 0.42, 0.55, 1.4); head.position.set(0, 0.7, -2.0); head.target.position.set(0, 0, -16); car.add(head, head.target);
const beamM = new THREE.Mesh(new THREE.PlaneGeometry(6, 18), new THREE.MeshBasicMaterial({ map: beam(), color: new THREE.Color('#cfdcff').multiplyScalar(0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
beamM.rotation.x = -Math.PI / 2; beamM.position.set(0, 0.03, -11.2); car.add(flat(beamM));
const ugPool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6), new THREE.MeshBasicMaterial({ map: glowDot(), color: new THREE.Color('#ff2a8a').multiplyScalar(0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
ugPool.rotation.x = -Math.PI / 2; ugPool.position.y = 0.03; car.add(flat(ugPool));
for (const x of [-0.65, 0.65]) car.add(tailSmear(x, 2.35, 0.6, 4));
const shieldM = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#35e0c0').multiplyScalar(0.5), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
shieldM.scale.set(1.5, 0.95, 2.9); shieldM.position.y = 0.7; shieldM.visible = false; car.add(shieldM);
const carMats = []; car.traverse(o => { if (o.isMesh && o.material && !carMats.includes(o.material)) carMats.push(o.material); });
const carMatBase = carMats.map(m => ({ t: m.transparent, o: m.opacity }));
function setGhost(on) { carMats.forEach((m, i) => { m.transparent = on ? true : carMatBase[i].t; m.opacity = on ? 0.35 * (carMatBase[i].o ?? 1) : carMatBase[i].o; m.needsUpdate = true; }); }

// ---------------- items ----------------
const ICON = {}; for (const t of ['nitro', 'emp', 'shield', 'ghost']) ICON[t] = new THREE.SpriteMaterial({ map: itemIcon(t), transparent: true, depthWrite: false, fog: false });
const ringMat = { nitro: '#2f9bff', emp: '#b44bff', shield: '#35e0c0', ghost: '#e8e8ff' };
const RING = {}; for (const t in ringMat) RING[t] = new THREE.MeshBasicMaterial({ map: glowDot(), color: new THREE.Color(ringMat[t]).multiplyScalar(0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const ringG = new THREE.PlaneGeometry(3, 3);
let items = [];
function clearItems() { for (const it of items) { scene.remove(it.g); } items = []; }
function addItem(rd, s, lane, type) {
  const r = G.track.roads[rd]; if (!r || s < 0 || s > r.P.total) return;
  const d = r.lanes[Math.min(lane, r.lanes.length - 1)];
  const g = new THREE.Group(); const sp = new THREE.Sprite(ICON[type]); sp.scale.set(1.5, 1.5, 1); sp.position.y = 1.4; g.add(sp);
  const ring = new THREE.Mesh(ringG, RING[type]); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(flat(ring));
  r.P.world(s, d, 0, g.position); scene.add(g);
  items.push({ rd, s, d, type, taken: false, g, sp, ph: Math.random() * 6 });
}

// ---------------- state ----------------
const G = {
  lv: 0, state: 'count', track: null, road: 0, s: 10, d: 0, dT: 0, dv: 0, v: 0, y: 0, vy: 0, air: false, airT: 0, nitro: 0.5, boostHeld: false, boosting: false,
  crashes: 0, elapsed: 0, cd: 3, grazes: 0, combo: 0, comboT: -9, bestCombo: 0, inv: 0, shake: 0, cent: 0, dist: 0, results: [], log: null, p: 10,
  shield: false, ghost: 0, splashT: 0, rank: 4, sig: [], hintStage: 0, firstDrag: false, firstBoost: false, endKind: '', boostAmt: 0, totalDist: 0, tips: {}, took: [], lastTrace: 0
};
const o = {}, tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
const road = () => G.track.roads[G.road];
const nearestIn = (lanes, d) => { let b = 0; for (let i = 1; i < lanes.length; i++) if (Math.abs(lanes[i] - d) < Math.abs(lanes[b] - d)) b = i; return b; };

function loadLevel(i) {
  G.lv = i; const lv = LEVELS[i];
  if (G.track) G.track.dispose();
  clearItems();
  G.track = buildTrack(scene, nEnv, lv);
  const ts = trafficScript(lv, s => G.track.P.env(s));
  traffic.load(G.track, ts.rows, VT);
  rivals.load(G.track, lv.mode === 'race' ? lv.rivals : null, lv.cop);
  for (const [s, lane, type] of lv.items || []) addItem(0, s, lane, type);
  for (const [s, lane, type] of ts.items) addItem(0, s, lane, type);
  (lv.forks || []).forEach((f, k) => { for (const [s, lane, type] of f.items || []) addItem(k + 1, s, lane, type); });
  Object.assign(G, { state: 'count', cd: 3.2, road: 0, s: 10, p: 10, d: 0, dT: 0, dv: 0, v: 0, y: 0, vy: 0, air: false, nitro: 0.5, boosting: false, crashes: 0, elapsed: 0, grazes: 0, combo: 0, comboT: -9, bestCombo: 0,
    inv: 0, shake: 0, cent: 0, endKind: '', boostAmt: 0, shield: false, ghost: 0, splashT: 0, rank: lv.mode === 'race' ? 4 : 1, tips: {}, took: [], lastTrace: 0 });
  G.log = { grazes: [], crashes: [], trace: [], end: 0 };
  G.sig = (lv.inter || []).map(() => ({ trig: false, t0: 0, end: 0 }));
  setGhost(false); shieldM.visible = false;
  fx.clear(); $('card').classList.remove('on');
  camInit = false; lastCount = 4;
  buildDots();
  hud(); banner(`STAGE ${i + 1}/5`, lv.name, lv.tip);
  $('trkNo').textContent = `STAGE ${i + 1}/5`; $('trkName').textContent = lv.name;
  if (i === 0 && !G.firstDrag) showHint('Drag to change lanes', 'swipe'); else hideHint();
}

// ---------------- HUD ----------------
const lives = $('lives'); for (let i = 0; i < 3; i++) lives.appendChild(Object.assign(document.createElement('div'), { className: 'life' }));
const ord = n => ['ST', 'ND', 'RD', 'TH'][Math.min(3, n - 1)];
let dotEls = [];
function buildDots() {
  const box = $('dots'); box.innerHTML = ''; dotEls = [];
  for (const r of rivals.list) { const e = document.createElement('div'); e.className = 'dot'; e.style.background = r.css; box.appendChild(e); dotEls.push(e); }
  if (rivals.cop) { const e = document.createElement('div'); e.className = 'dot cop'; box.appendChild(e); dotEls.push(e); }
  const me = document.createElement('div'); me.className = 'dot me'; box.appendChild(me); dotEls.push(me);
}
function hud() {
  const lv = LEVELS[G.lv], fin = G.track.finish, pc = x => clamp((x - 10) / (fin - 10), 0, 1) * 100 + '%';
  const pos = $('pos');
  if (lv.mode === 'race') {
    pos.classList.remove('heat', 'hot'); pos.classList.toggle('p1', G.rank === 1);
    $('posN').textContent = G.rank; $('posS').textContent = ord(G.rank); $('posT').textContent = '/4';
  } else {
    const lead = rivals.cop ? Math.max(0, Math.round(G.p - rivals.cop.s)) : 0;
    pos.classList.add('heat'); pos.classList.remove('p1'); pos.classList.toggle('hot', lead < 45);
    $('posN').textContent = lead; $('posS').textContent = 'M'; $('posT').textContent = 'LEAD';
  }
  $('spdN').textContent = Math.round(G.v * 3.6);
  [...lives.children].forEach((e, i) => e.classList.toggle('lost', i < G.crashes));
  $('grzN').textContent = G.combo > 1 && G.elapsed - G.comboT < 2.5 ? G.combo : G.grazes;
  $('grz').firstChild.textContent = G.combo > 1 && G.elapsed - G.comboT < 2.5 ? 'COMBO x' : 'GRAZE ';
  $('progFill').style.width = pc(G.p);
  let k = 0; for (const r of rivals.list) dotEls[k++].style.left = pc(r.s);
  if (rivals.cop) dotEls[k++].style.left = pc(rivals.cop.s);
  dotEls[k].style.left = pc(G.p);
  $('ring').setAttribute('stroke-dashoffset', 264 * (1 - G.nitro));
  const nb = $('nitro'); nb.classList.toggle('on', G.boosting); nb.classList.toggle('ready', G.nitro > 0.2 && !G.boosting); nb.classList.toggle('empty', G.nitro <= 0.01);
  $('chSh').classList.toggle('on', G.shield); $('chGh').classList.toggle('on', G.ghost > 0); $('ghT').textContent = G.ghost.toFixed(1);
}
let tipT = 0;
function banner(a, b, c) { $('tip1').textContent = a; $('tip2').textContent = b; $('tip3').textContent = c || ''; $('tip').classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => $('tip').classList.remove('on'), 2600); }
function showHint(t, mode) { $('hintTxt').textContent = t; $('hand').className = mode === 'hold' ? 'hold' : ''; $('hint').classList.remove('hide'); }
function hideHint() { $('hint').classList.add('hide'); }
hideHint();
function pop(text, sub, cls, wx) {
  const p = screenOf(wx || car.position, 1.6); const el = document.createElement('div'); el.className = 'pop ' + (cls || '');
  el.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); el.style.left = clamp(p.x, 80, innerWidth - 80) + 'px'; el.style.top = clamp(p.y - 40, 110, innerHeight - 130) + 'px';
  document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
}
function tip(key, text, sub, wx) { if (G.tips[key]) return; G.tips[key] = true; pop(text, sub, 'cy', wx); }
function screenOf(v, up = 0) { tv2.copy(v); tv2.y += up; tv2.project(camera); return { x: (tv2.x + 1) / 2 * innerWidth, y: (1 - tv2.y) / 2 * innerHeight }; }
let lastCount = 4;
function countShow(n) { const c = $('count'); c.textContent = n; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); }

// ---------------- input ----------------
let drag = null;
const kLat = () => (LANES_D[2] - LANES_D[0]) / (Math.min(innerWidth, 700) * 0.5);
const laneLimit = () => road().hw - 1.1;
canvas.addEventListener('pointerdown', e => {
  if (G.state === 'card') return;
  drag = { id: e.pointerId, x0: e.clientX, d0: G.dT }; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const lim = laneLimit() + 0.2, nd = clamp(drag.d0 + (e.clientX - drag.x0) * kLat(), -lim, lim), ln = road().lanes;
  if (nearestIn(ln, nd) !== nearestIn(ln, G.dT)) sfx.lane();
  G.dT = nd;
  if (!G.firstDrag && Math.abs(nd - drag.d0) > 1) { G.firstDrag = true; hideHint(); }
});
const endDrag = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; const ln = road().lanes; G.dT = ln[nearestIn(ln, G.dT)]; };
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
const nb = $('nitro');
nb.addEventListener('pointerdown', e => { e.stopPropagation(); G.boostHeld = true; nb.setPointerCapture(e.pointerId); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) nb.addEventListener(ev, () => { G.boostHeld = false; });
const BOOSTK = ['Space', 'ArrowUp', 'ShiftLeft', 'KeyW'];
addEventListener('keydown', e => {
  if (BOOSTK.includes(e.code)) { G.boostHeld = true; e.preventDefault(); }
  if (e.repeat || G.state === 'card') return;
  const ln = road().lanes, cur = nearestIn(ln, G.dT);
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { G.dT = ln[Math.max(0, cur - 1)]; sfx.lane(); G.firstDrag = true; hideHint(); }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { G.dT = ln[Math.min(ln.length - 1, cur + 1)]; sfx.lane(); G.firstDrag = true; hideHint(); }
});
addEventListener('keyup', e => { if (BOOSTK.includes(e.code)) G.boostHeld = false; });
$('mute').addEventListener('pointerdown', e => { e.stopPropagation(); audio.setMuted(!audio.muted); $('mute').classList.toggle('off', audio.muted); });
$('cBtn').addEventListener('click', () => { sfx.click(); cardAction && cardAction(); });
initSound();

// ---------------- simulation ----------------
const CAR_HS = 2.25, CAR_HD = 0.97, GRAV = 22;
function kickH(rd, s) { for (const k of rd.kickers) if (s >= k.s && s <= k.s + k.len) return k.h * (s - k.s) / k.len; return 0; }
function step(dt) {
  const tr = G.track, lv = LEVELS[G.lv];
  if (G.state === 'count') {
    G.cd -= dt; const n = Math.ceil(G.cd);
    if (n < lastCount && n >= 1) { lastCount = n; countShow(n); sfx.count(false); }
    if (G.cd <= 0) { G.state = 'race'; countShow('GO!'); sfx.count(true); if (lv.mode === 'chase') banner('POLICE!', 'Escape the cops', 'Lose them in the service tube'); }
    rivals.update(dt, ctx(false));
    placeCarOnRoad();
    return;
  }
  const racing = G.state === 'race';
  let rd = road(), P = rd.P;
  const env = P.env(G.s), k = G.air ? 0 : P.k(G.s);
  // nitro
  const want = racing && G.boostHeld && G.nitro > 0.005;
  if (want && !G.boosting) sfx.boost();
  if (racing && G.boostHeld && G.nitro <= 0.005 && !G.boosting) sfx.empty();
  G.boosting = want;
  if (G.boosting) { G.nitro = Math.max(0, G.nitro - dt / 5); if (!G.firstBoost) { G.firstBoost = true; if (G.hintStage === 1) { hideHint(); G.hintStage = 2; } } }
  G.boostAmt = damp(G.boostAmt, G.boosting ? 1 : 0, 5, dt);
  // splash zones slow you down
  let inSplash = false;
  if (!G.air) for (const z of tr.splash) if (z.rd === G.road && G.s > z.s0 && G.s < z.s1 && Math.abs(G.d - z.d) < z.hd + 0.6) inSplash = true;
  if (inSplash && G.splashT <= 0) { sfx.splash(); pop('SPLASH', '-speed', 'bad'); for (let i = 0; i < 26; i++) fx.mist.emit(tv.copy(car.position).add(tv2.set((Math.random() - 0.5) * 2.5, 0.3, (Math.random() - 0.5) * 3)), tv2.set((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6), { life: 0.8, size: 0.5, grow: 1.6, g: -9, op: 0.45, color: 0xc8d4f0 }); }
  G.splashT = inSplash ? 0.6 : G.splashT - dt;
  const vt = racing ? (G.boosting ? VN : VP) * (inSplash ? 0.62 : 1) : 0;
  if (!G.air) G.v += (vt - G.v) * Math.min(1, dt * (G.boosting ? 1.8 : inSplash ? 3 : racing ? 0.9 : 1.4));
  // lateral: spring to target + centrifugal push in bends (stronger with speed^2 -> nitro runs wide)
  const grip = env === 'garage' ? 40 : 14;
  G.cent = -30 * G.v * G.v * k / grip;
  if (!G.air) G.dv += (30 * (G.dT - G.d) - 10 * G.dv + G.cent) * dt; else G.dv *= Math.exp(-1.5 * dt);
  G.d += G.dv * dt;
  const MAXD = rd.hw - 1.05;
  if (Math.abs(G.d) > MAXD) {
    G.d = Math.sign(G.d) * MAXD; G.dv = 0;
    if (racing && !G.air) {
      G.v *= 1 - 0.7 * dt; sfx.scrape(); G.shake = Math.max(G.shake, 0.25);
      if (Math.random() < 0.7) fx.burst(P.world(G.s + 1, G.d + Math.sign(G.d) * 0.95, 0.4, tv), 2, 3, 2);
    }
  }
  // progress (inner line of a bend is shorter)
  const fac = clamp(1 / (1 - k * G.d), 0.85, 1.2), prevS = G.s;
  G.s += G.v * dt * fac; G.dist += G.v * dt;
  // forks
  if (rd.main) for (const r2 of tr.roads) if (r2.fork && prevS < r2.fork.a && G.s >= r2.fork.a && r2.fork.side * G.d > 1.6 && racing) {
    const f = r2.fork; G.road = r2.id; G.s = G.s - f.a; G.d -= f.side * LANE; G.dT = r2.lanes[nearestIn(r2.lanes, G.dT - f.side * LANE)];
    G.took.push(f.sign ? f.sign[1] : 'SHORTCUT'); pop(f.sign ? f.sign[1] : 'SHORTCUT', 'shortcut!', 'cy');
    rd = r2; P = rd.P; break;
  }
  if (!rd.main && G.s >= rd.L) {
    const f = rd.fork; G.s = f.b + (G.s - rd.L); G.d += f.side * LANE; G.dT = LANES_D[nearestIn(LANES_D, G.dT + f.side * LANE)]; G.road = 0; rd = road(); P = rd.P;
  }
  G.p = rd.prog(G.s);
  // elevation, kickers, jumps, gaps
  const roadY = P.y(G.s) + kickH(rd, G.s);
  if (!G.air) {
    let launched = false;
    for (const kk of rd.kickers) if (prevS < kk.s + kk.len && G.s >= kk.s + kk.len && racing) {
      G.air = true; G.airT = 0; G.vy = G.v * (kk.gap ? 0.2 : (kk.h / kk.len) * 1.1); G.y = P.y(G.s) + kk.h; launched = true; sfx.jump();
      if (kk.gap && G.v < 41.5) pop('TOO SLOW!', 'need 150+ km/h', 'bad'); else if (kk.gap) pop('JUMP!', Math.round(G.v * 3.6) + ' km/h', 'cy');
    }
    if (!launched) { if (P.gap(G.s)) { G.air = true; G.airT = 0; G.vy = 0; } else G.y = roadY; }
  } else {
    G.airT += dt; G.vy -= GRAV * dt; G.y += G.vy * dt;
    if (!P.gap(G.s) && G.y <= roadY) {
      const imp = -G.vy; G.air = false; G.y = roadY; sfx.land(clamp(imp / 15, 0, 1)); G.shake = Math.max(G.shake, clamp(imp / 20, 0.15, 0.8));
      for (let i = 0; i < 10; i++) fx.mist.emit(tv.copy(car.position).add(tv2.set((Math.random() - 0.5) * 2, 0.2, 1.4)), tv2.set((Math.random() - 0.5) * 5, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 5), { life: 0.6, size: 0.4, grow: 1.4, g: -6, op: 0.4, color: 0xc8d4f0 });
      if (G.airT > 0.35 && racing) { const gain = Math.min(0.25, 0.08 + G.airT * 0.1); G.nitro = Math.min(1, G.nitro + gain); pop(G.airT > 1 ? 'BIG AIR!' : 'AIR!', `+${Math.round(gain * 100)} NITRO`, 'cy'); }
    } else if (P.gap(G.s) && G.y < P.y(G.s) - 3.5) {
      // fell short of a rooftop / deck gap: respawn on the far side
      let s2 = G.s; while (P.gap(s2) && s2 < P.total) s2 += 1;
      G.s = s2 + 4; G.y = P.y(G.s); G.air = false; G.vy = 0; G.v = 16; G.p = rd.prog(G.s);
      crashLike('FELL SHORT', 'boost before the jump'); camInit = false;
    }
  }
  if (!racing) return;
  G.elapsed += dt; G.inv = Math.max(0, G.inv - dt); G.ghost = Math.max(0, G.ghost - dt);
  if (G.ghost <= 0 && car.userData.ghost) { car.userData.ghost = false; setGhost(false); }
  // red-light cross traffic (main road)
  (lv.inter || []).forEach((sI, i) => {
    const sg = G.sig[i], D = sI - G.p;
    if (!sg.trig && D < 190 && D > 50) {
      sg.trig = true; sg.t0 = G.elapsed; const eta = D / Math.max(VP, G.v);
      traffic.addCross(sI, eta - 1.0, 5, 0.8, 16); sg.end = G.elapsed + eta + 4.2;
      tr.setSignal(i, 'amber'); sfx.light();
      tip('red', 'RED LIGHT', 'boost through or thread it', G.track.P.world(sI, 0, 4, tv.clone()));
    }
    if (sg.trig) tr.setSignal(i, G.elapsed - sg.t0 < 0.9 ? 'amber' : G.elapsed < sg.end ? 'red' : 'green');
  });
  // stage tips
  for (const r2 of tr.roads) if (r2.fork && G.road === 0 && r2.fork.a - G.p < 190 && r2.fork.a - G.p > 0) tip('fork' + r2.id, 'FORK AHEAD', (r2.fork.side < 0 ? 'left lane: ' : 'right lane: ') + (r2.fork.sign ? r2.fork.sign[1] : 'shortcut'), tr.P.world(r2.fork.a - 40, 0, 4, tv.clone()));
  if (env === 'garage') tip('garage', 'INNER LINE', 'shorter, but nitro runs you wide');
  for (const kk of rd.kickers) if (kk.gap && kk.s - G.s < 220 && kk.s - G.s > 0) tip('gap' + G.road, 'JUMP AHEAD', 'need 150+ km/h: save nitro');
  // collisions + grazes
  const lowAir = !G.air || G.y - roadY < 1.2;
  if (G.road === 0 && lowAir) {
    for (const c of traffic.list) {
      if (c.off) continue;
      const ds = c.s - G.s, dd = c.d - G.d;
      if (Math.abs(ds) > 30) { if (c.near && !c.static) finishNear(c, ds); continue; }
      const gS = Math.abs(ds) - (c.hs + CAR_HS), gD = Math.abs(dd) - (c.hd + CAR_HD);
      if (gS < 0 && gD < 0) { if (G.ghost > 0) { if (!c.ghosted) { c.ghosted = true; pop('PHASE', '', 'item'); } } else if (G.inv <= 0) crash(c, ds, dd); continue; }
      nearCheck(c, gS, gD, ds, dd, P);
    }
    for (const r of rivals.list) {
      const ds = r.s - G.s, dd = r.d - G.d, gS = Math.abs(ds) - 2 * CAR_HS, gD = Math.abs(dd) - 2 * CAR_HD;
      if (gS < 0 && gD < 0) {
        const sd = Math.sign(dd || 1); G.dv = -sd * 7; r.bump = sd * 5; G.v *= 0.96; r.v *= 0.96; sfx.bump(); G.shake = Math.max(G.shake, 0.3);
        fx.burst(P.world(G.s + ds * 0.5, G.d + dd * 0.5, 0.5, tv), 6, 4, 2); G.d -= sd * 0.2;
        if (!r.bumpPop || G.elapsed - r.bumpPop > 1) { r.bumpPop = G.elapsed; pop('BUMP', r.name, 'cy'); }
        continue;
      }
      nearCheck(r, gS, gD, ds, dd, P);
    }
  }
  if (lowAir && G.ghost <= 0 && G.inv <= 0) for (const ob of tr.obstacles) {
    if (ob.rd !== G.road) continue;
    const ds = ob.s - G.s, dd = ob.d - G.d;
    if (Math.abs(ds) < ob.hs + CAR_HS && Math.abs(dd) < ob.hd + CAR_HD) { crash({ static: true }, ds, dd); break; }
  }
  if (G.ghost > 0 && lowAir) for (const ob of tr.obstacles) if (ob.rd === G.road && !ob.smashed && ob.kind === 'police' && Math.abs(ob.s - G.s) < ob.hs + CAR_HS && Math.abs(ob.d - G.d) < ob.hd + CAR_HD) { ob.smashed = true; pop('GHOSTED!', 'through the roadblock', 'item'); }
  // pickups
  for (const it of items) {
    if (it.taken || it.rd !== G.road || Math.abs(it.s - G.s) > 2.4 || Math.abs(it.d - G.d) > 1.8 || G.y - roadY > 2.2) continue;
    it.taken = true; it.g.visible = false; sfx.pickup(it.type); G.log.items = (G.log.items || 0) + 1;
    if (it.type === 'nitro') { G.nitro = Math.min(1, G.nitro + 0.4); pop('NITRO', '+40', 'item'); }
    if (it.type === 'shield') { G.shield = true; shieldM.visible = true; pop('SHIELD', 'one free crash', 'item'); }
    if (it.type === 'ghost') { G.ghost = 3; car.userData.ghost = true; setGhost(true); pop('GHOST', '3s: drive through traffic', 'item'); }
    if (it.type === 'emp') {
      const n = G.road === 0 ? traffic.emp(G.s, G.d) : 0; if (rivals.cop) rivals.cop.emp = 2.5;
      pop('EMP!', rivals.cop ? 'police stalled' : `${n} cars swerve`, 'item'); fx.burst(car.position, 30, 10, 2, { color: 0xc080ff });
    }
  }
  // rivals / police
  rivals.update(dt, ctx(true));
  G.rank = rivals.rank(G.p);
  if (G.elapsed - G.lastTrace > 0.18) { G.lastTrace = G.elapsed; G.log.trace.push([car.position.x, car.position.z]); }
  // results
  if (lv.mode === 'race' && rivals.finishedCount() >= 3) return endRace('lose');
  if (rivals.cop && rivals.cop.s >= G.p - 3) return endRace('busted');
  if (G.road === 0 && G.p >= tr.finish) return endRace(lv.mode === 'race' && G.rank > 3 ? 'lose' : 'win');
}
function ctx(go) { return { go, playerP: G.p, playerD: G.d, playerOnMain: G.road === 0, traffic: traffic.list, elapsed: G.elapsed, finish: G.track.finish }; }
function placeCarOnRoad() { const P = road().P; G.y = P.y(G.s); }
function nearCheck(c, gS, gD, ds, dd, P) {
  const cand = (gS < 0 && gD < 1.1) || (gD < 0 && gS < 1.1);
  if (cand && G.inv <= 0) {
    const g = gS < 0 ? gD : gS;
    if (!c.near) c.near = { min: 9, crashed: false };
    c.near.min = Math.min(c.near.min, g);
    if (g < 0.35 && Math.random() < 0.6) { fx.burst(P.world(G.s + ds * 0.5, G.d + dd * 0.5, 0.45, tv), 2, 3, 2.5); sfx.scrape(); }
  } else if (c.near) finishNear(c, ds);
}
function finishNear(c, ds) {
  const n = c.near; c.near = null;
  if (n.crashed || n.min > 1.1) return;
  if (!c.cross && ds > 0) return;                        // fell back instead of passing
  const q = clamp(1 - n.min / 1.1, 0, 1);
  G.combo = G.elapsed - G.comboT < 2.5 ? G.combo + 1 : 1; G.comboT = G.elapsed; G.bestCombo = Math.max(G.bestCombo, G.combo);
  const mult = Math.min(3, 1 + 0.5 * (G.combo - 1)), gain = (0.08 + 0.22 * q) * mult;
  G.nitro = Math.min(1, G.nitro + gain); G.grazes++; c.flash = 1.2; c.wob = 1;
  const label = c.cross ? 'THREADED!' : q > 0.6 ? 'RAZOR!' : 'CLOSE!';
  if (G.combo >= 2) { pop(`COMBO x${G.combo}`, `${label} +${Math.round(gain * 100)} NITRO`, 'combo'); sfx.combo(G.combo); }
  else pop(label, `+${Math.round(gain * 100)} NITRO`, q > 0.6 ? '' : 'cy');
  sfx.graze(q); G.shake = Math.max(G.shake, 0.15 + q * 0.2);
  G.log.grazes.push([car.position.x, car.position.z]);
  if (G.lv === 0 && G.hintStage === 0 && !G.firstBoost) { G.hintStage = 1; showHint('Hold NITRO to boost', 'hold'); setTimeout(() => { if (G.hintStage === 1) hideHint(); }, 5000); }
}
function crashLike(label, sub) {
  G.crashes++; G.inv = 1.6; G.shake = 1.1; G.combo = 0;
  sfx.crash(); $('vign').classList.add('on'); setTimeout(() => $('vign').classList.remove('on'), 140);
  G.log.crashes.push([car.position.x, car.position.z]);
  pop(label, sub || `${G.crashes}/3`, 'bad');
  if (G.crashes >= 3) endRace('wreck');
}
function crash(c, ds, dd) {
  const P = road().P, cp = P.world(G.s + ds * 0.5, G.d + dd * 0.5, 0.7, new THREE.Vector3());
  if (c.near) c.near.crashed = true; else c.near = { min: 9, crashed: true };
  if (!c.static) {
    c.hit = 2.5; c.flash = 3;
    if (c.cross) { c.v *= 0.3; c.yaw = 0.6 * Math.sign(dd || 1); }
    else { c.v += ds > 0 ? 5 : -3; c.slide = Math.sign(dd || 1) * 3; c.yaw = -0.5 * Math.sign(dd || 1); }
  }
  if (G.shield) {
    G.shield = false; shieldM.visible = false; G.inv = 1.0; G.v *= 0.85; G.dv = -Math.sign(dd || 1) * 6; G.shake = 0.6;
    sfx.shieldPop(); fx.burst(cp, 22, 6, 3, { color: 0x60ffe0 }); pop('SHIELD SAVED YOU', '', 'item'); return;
  }
  G.v *= 0.35; G.dv = -Math.sign(dd || 1) * 7; const ln = road().lanes; G.dT = ln[nearestIn(ln, G.d - Math.sign(dd || 1) * 1.5)];
  fx.burst(cp, 18, 7, 4); fx.debris(cp, P.world(G.s + 1, G.d, 0, tv).sub(P.world(G.s, G.d, 0, tv2)).multiplyScalar(G.v * 0.5));
  crashLike('CRASH');
}

// ---------------- end cards ----------------
let cardAction = null;
const starSVG = '<svg class="star" viewBox="0 0 24 24"><path fill="#ffd34d" stroke="#7a4a00" stroke-width="1" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
function snapMap() {   // compact copy of the stage roads for the result maps
  return G.track.roads.map(r => { const pts = []; const end = r.main ? G.track.finish : r.P.total; for (let s = 0; s <= end; s += 8) { if (r.P.gap(s)) { pts.push(null); continue; } pts.push([r.P.X[Math.floor(s)], r.P.Z[Math.floor(s)]]); } return { main: !!r.main, env: r.main ? null : r.fork.env, pts }; });
}
function drawMap(cv, res) {
  const W = cv.width, H = cv.height, all = res.roads.flatMap(r => r.pts.filter(Boolean));
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = 12 * (W / parseFloat(cv.style.width) || 1), sc = Math.min((W - pad * 2) / Math.max(40, x1 - x0), (H - pad * 2) / Math.max(40, z1 - z0));
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, X = x => W / 2 + (x - mx) * sc, Z = z => H / 2 + (z - mz) * sc;
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
  const lw = Math.max(2.5, W / 70);
  const line = (pts, w, col) => { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); let pen = false; for (const p of pts) { if (!p) { pen = false; continue; } pen ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])); pen = true; } g.stroke(); };
  for (const r of res.roads) line(r.pts, lw * 2.2, r.main ? 'rgba(255,255,255,.14)' : 'rgba(255,180,32,.28)');
  g.shadowColor = '#ff2a8a'; g.shadowBlur = 8; line(res.trace, lw, '#ff4aa0'); g.shadowBlur = 0;
  const m = res.roads[0].pts.filter(Boolean), f = m[m.length - 1];
  g.fillStyle = '#fff'; g.fillRect(X(f[0]) - lw * 1.2, Z(f[1]) - lw * 1.2, lw * 2.4, lw * 2.4); g.fillStyle = '#111'; g.fillRect(X(f[0]) - lw * 1.2, Z(f[1]) - lw * 1.2, lw * 1.2, lw * 1.2); g.fillRect(X(f[0]), Z(f[1]), lw * 1.2, lw * 1.2);
  for (const [x, z] of res.grazes) { g.fillStyle = '#7fe8ff'; g.beginPath(); g.arc(X(x), Z(z), lw * 0.7, 0, 7); g.fill(); }
  g.strokeStyle = '#ff3040'; g.lineWidth = lw * 0.7;
  for (const [x, z] of res.crashes) { const a = X(x), b = Z(z), r = lw * 1.3; g.beginPath(); g.moveTo(a - r, b - r); g.lineTo(a + r, b + r); g.moveTo(a + r, b - r); g.lineTo(a - r, b + r); g.stroke(); }
  if (res.kind !== 'win' && res.trace.length) { const e = res.trace[res.trace.length - 1]; g.fillStyle = '#ff2a8a'; g.beginPath(); g.arc(X(e[0]), Z(e[1]), lw * 1.2, 0, 7); g.fill(); }
}
function mapCanvas(w, h) { const c = document.createElement('canvas'); const r = Math.min(2, devicePixelRatio || 1); c.width = w * r; c.height = h * r; c.style.width = w + 'px'; c.style.height = h + 'px'; return c; }
function endRace(kind) {
  if (G.state !== 'race') return;
  G.state = 'card'; G.boostHeld = false; G.endKind = kind; G.log.end = G.p;
  const lv = LEVELS[G.lv], win = kind === 'win', t = G.elapsed;
  const lead = rivals.cop ? Math.round(G.p - rivals.cop.s) : 0;
  const stars = !win ? 0 : lv.mode === 'race' ? 4 - G.rank : lead >= 220 ? 3 : lead >= 120 ? 2 : 1;
  const res = { kind, time: t, rank: G.rank, lead, stars, nGraze: G.grazes, bestCombo: G.bestCombo, took: G.took.slice(), dist: Math.min(G.p, lv.finish) - 10,
    roads: snapMap(), trace: G.log.trace.concat([[car.position.x, car.position.z]]), grazes: G.log.grazes.slice(), crashes: G.log.crashes.slice(), mode: lv.mode };
  G.totalDist += res.dist;
  if (win) G.results[G.lv] = res;
  win ? sfx.win() : kind === 'busted' ? sfx.busted() : sfx.fail(); hideHint(); setSiren(0);
  setTimeout(() => showCard(res), win ? 900 : 1100);
}
function showCard(res) {
  const lv = LEVELS[G.lv], win = res.kind === 'win', panel = $('panel');
  panel.classList.remove('wide');
  $('cKick').textContent = `STAGE ${G.lv + 1}/5 · ${lv.name.toUpperCase()}`;
  $('cTitle').textContent = win ? (res.mode === 'race' ? `${res.rank}${ord(res.rank)} PLACE` : 'ESCAPED') : { wreck: 'WRECKED', lose: 'OFF THE PODIUM', busted: 'BUSTED' }[res.kind];
  $('cTitle').classList.toggle('fail', !win);
  $('stars').innerHTML = win ? starSVG.repeat(3) : ''; $('stars').style.display = win ? 'flex' : 'none';
  const maps = $('maps'); maps.innerHTML = '';
  const short = innerHeight < 640, mw = short ? 150 : 200, mh = short ? 92 : 130;
  const c = mapCanvas(mw, mh); maps.appendChild(c); drawMap(c, res);
  let note = '';
  if (win) {
    const kb = 'neonrain2-best-' + G.lv; let best = 0; try { best = +localStorage.getItem(kb) || 0; } catch (e) {}
    if (!best || res.time < best) { note = best ? `NEW BEST ${res.time.toFixed(1)}s (was ${best.toFixed(1)}s)` : `STAGE RECORD ${res.time.toFixed(1)}s`; try { localStorage.setItem(kb, res.time.toFixed(2)); } catch (e) {} }
    else note = `BEST ${best.toFixed(1)}s`;
    if (res.took.length) note += ` · via ${res.took.join(', ')}`;
  } else note = { wreck: '3 crashes. Graze, don’t hit.', lose: 'Three rivals beat you. Take the shortcuts, chain combos.', busted: 'The cops caught you. Boost, EMP, or take Tube B.' }[res.kind];
  const first = res.mode === 'race' ? `<div class="st"><b>${res.rank}${ord(res.rank).toLowerCase()}</b><i>POSITION</i></div>` : `<div class="st"><b>${Math.max(0, res.lead)}m</b><i>LEAD</i></div>`;
  $('cStats').innerHTML = first + (win ? `<div class="st"><b>${res.time.toFixed(1)}s</b><i>TIME</i></div>` : `<div class="st"><b>${Math.round(res.dist / (lv.finish - 10) * 100)}%</b><i>PROGRESS</i></div>`) + `<div class="st"><b>x${res.bestCombo}</b><i>BEST COMBO</i></div>`;
  $('cNote').textContent = note;
  const last = G.lv === LEVELS.length - 1;
  $('cBtnTxt').textContent = win ? (last ? 'See Results' : 'Next Stage') : 'Retry';
  $('cIco').innerHTML = win ? '<path d="M5 12h14M13 6l6 6-6 6"/>' : '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/>';
  cardAction = win ? (last ? showFinal : () => loadLevel(G.lv + 1)) : () => loadLevel(G.lv);
  $('card').classList.add('on');
  if (win) [...$('stars').children].forEach((s, i) => setTimeout(() => s.classList.toggle('on', i < res.stars), 200 + i * 220));
}
function showFinal() {
  const panel = $('panel'); panel.classList.add('wide');
  const R = G.results, tot = R.reduce((a, r) => a + (r ? r.stars : 0), 0), tt = R.reduce((a, r) => a + (r ? r.time : 0), 0), bc = R.reduce((a, r) => Math.max(a, r ? r.bestCombo : 0), 0);
  const wins = R.filter(r => r && r.mode === 'race' && r.rank === 1).length;
  $('cKick').textContent = 'NEON RAIN · ALL 5 STAGES';
  $('cTitle').textContent = wins >= 3 ? 'KING OF THE RAIN' : 'CITY CONQUERED'; $('cTitle').classList.remove('fail');
  $('stars').style.display = 'flex'; $('stars').innerHTML = starSVG.repeat(3);
  const maps = $('maps'); maps.innerHTML = '';
  const mw = innerWidth < 500 ? Math.min(96, (innerWidth * 0.86 - 30) / 3) : 100, mh = innerHeight < 640 ? 52 : 70;
  LEVELS.forEach((lv, i) => {
    const r = R[i]; const box = document.createElement('div'); box.className = 'mapbox';
    const c = mapCanvas(mw, mh); box.appendChild(c);
    const tag = r ? (r.mode === 'race' ? `${r.rank}${ord(r.rank)}` : 'ESC') : '';
    box.appendChild(Object.assign(document.createElement('div'), { textContent: `${i + 1}. ${'★'.repeat(r ? r.stars : 0)}${'☆'.repeat(3 - (r ? r.stars : 0))} ${tag}` }));
    maps.appendChild(box); if (r) drawMap(c, r);
  });
  $('cStats').innerHTML = `<div class="st"><b>${tot}/15</b><i>STARS</i></div><div class="st"><b>${tt.toFixed(1)}s</b><i>TOTAL TIME</i></div><div class="st"><b>x${bc}</b><i>BEST COMBO</i></div>`;
  const sc = R.reduce((a, r) => a + (r ? r.took.length : 0), 0);
  $('cNote').textContent = `${wins} wins · ${sc} shortcuts · ${(G.totalDist / 1000).toFixed(2)} km through the rain`;
  $('cBtnTxt').textContent = 'Play Again'; $('cIco').innerHTML = '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/>';
  cardAction = () => { G.results = []; G.totalDist = 0; loadLevel(0); };
  const avg = tot / 5; [...$('stars').children].forEach((s, i) => setTimeout(() => s.classList.toggle('on', i < Math.round(avg)), 200 + i * 220));
}

// ---------------- camera ----------------
let view = 'game';
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let camInit = false, fovBase = 60, camDist = 8, camH = 3.4, lookH = 0.9;
function frame() {
  const a = camera.aspect;
  if (a < 0.62) { fovBase = 62; camDist = 8.0; camH = 3.3; lookH = 0.9; }
  else if (a < 1) { fovBase = 56; camDist = 7.4; camH = 3.0; lookH = 1.0; }
  else { fovBase = 50; camDist = 7.0; camH = 2.8; lookH = 1.1; }
}
renderer.onFit((w, h) => { camera.aspect = w / h; frame(); camera.updateProjectionMatrix(); });

// ---------------- loop ----------------
let spray = 0, frames = 0, ventT = 0;
const FOG = { tunnel: 0.017, service: 0.021, sky: 0.0075, bridge: 0.006, garage: 0.011, roof: 0.008, city: 0.0105, alley: 0.014, lantern: 0.011, market: 0.014, build: 0.0075 };
startLoop((rdt, t) => {
  frames++;
  const dt = rdt * TS, tr = G.track;
  let left = dt; while (left > 1e-6) { const h = Math.min(left, 1 / 60); step(h); left -= h; }
  const rd = road(), P = rd.P;
  traffic.update(dt, G.s0 = G.p, t);
  tr.update(G.p, t);
  // car pose
  P.at(G.s, o);
  const slip = clamp(G.cent / 30, -2, 2), drifting = Math.abs(slip) > 0.75 && G.v > 40;
  car.position.set(o.x + o.rx * G.d, G.y, o.z + o.rz * G.d);
  const yaw = clamp(-G.dv * 0.035, -0.3, 0.3) + slip * 0.12 * (drifting ? 2 : 1);
  car.rotation.y = -o.th + yaw;
  car.rotation.x = G.air ? clamp(Math.atan(o.slope) + G.vy * 0.01, -0.35, 0.35) : Math.atan(o.slope + (kickH(rd, G.s + 1) - kickH(rd, G.s)));
  car.userData.cs.visible = !G.air;
  body.rotation.z = clamp(G.dv * 0.012, -0.08, 0.08) - slip * 0.02;
  body.rotation.x = G.boostAmt * 0.035 + (G.inv > 1.2 ? -0.05 : 0);
  body.position.y = Math.sin(t * 13) * 0.008 * (G.v / VP) + (G.inv > 1.2 ? Math.sin(t * 40) * 0.02 : 0);
  for (const w of car.userData.wheels) { w.w.rotation.x -= G.v * dt / 0.355; if (w.front) w.piv.rotation.y = clamp(-G.dv * 0.06, -0.35, 0.35); }
  car.userData.flames.forEach(f => { f.material.opacity = G.boostAmt * (0.7 + Math.random() * 0.3); const s = 0.4 + G.boostAmt * (0.5 + Math.random() * 0.3); f.scale.set(s, s, 1); f.position.z = 2.45 + G.boostAmt * 0.15; });
  if (G.shield) shieldM.material.opacity = 0.25 + Math.sin(t * 6) * 0.08;
  // items bob
  for (const it of items) if (!it.taken) { it.sp.position.y = 1.4 + Math.sin(t * 3 + it.ph) * 0.18; it.g.rotation.y = t; }
  // wheel spray + drift smoke + alley steam
  const env = P.env(G.s), covered = ['tunnel', 'service', 'garage'].includes(env);
  spray += dt * (G.v / VP) * (covered || G.air ? 4 : 26);
  while (spray > 1) {
    spray--; if (G.air) continue; const sd = Math.random() < 0.5 ? -0.8 : 0.8;
    tv.set(sd, 0.18, 1.6).applyMatrix4(car.matrixWorld);
    tv2.set(o.dx, 0, o.dz).multiplyScalar(G.v * 0.35); tv2.y = 0.8 + Math.random(); tv2.x += (Math.random() - 0.5) * 1.5; tv2.z += (Math.random() - 0.5) * 1.5;
    fx.mist.emit(tv, tv2, { life: 0.45 + Math.random() * 0.25, size: 0.25, grow: 1.0, g: -2, op: 0.16, color: 0xb8c0d8 });
  }
  if (drifting && !G.air && Math.random() < 0.8) { tv.set(slip > 0 ? 0.8 : -0.8, 0.2, 1.4).applyMatrix4(car.matrixWorld); fx.mist.emit(tv, tv2.set(0, 1.2, 0), { life: 0.9, size: 0.5, grow: 2.6, g: 0.5, op: 0.4, color: 0xe0dcec }); }
  ventT += dt; if (ventT > 0.08) { ventT = 0; for (const v of tr.vents) if (v.rd === G.road && v.s - G.s > -5 && v.s - G.s < 60) fx.mist.emit(P.world(v.s, v.d, 0.2, tv), tv2.set((Math.random() - 0.5), 2.5 + Math.random(), (Math.random() - 0.5)), { life: 1.6, size: 0.6, grow: 3, g: 0.6, op: 0.22, color: 0xd8d0e8 }); }
  fx.lines = Math.max(G.boostAmt, clamp((G.v - VP * 0.9) / (VN - VP), 0, 1) * 0.6);
  fx.update(dt);
  // lights near the car
  key.position.set(car.position.x - 6, car.position.y + 18, car.position.z + 6); key.target.position.set(car.position.x + o.dx * 10, car.position.y, car.position.z + o.dz * 10);
  let li = 0;
  for (const l of tr.lights) { if (li >= 4) break; if (l.k <= 0 || l.p < G.p - 8 || l.p > G.p + 75) continue; if (l.rd !== G.road && Math.abs(l.p - G.p) > 30) continue; const p = plights[li++]; tr.roads[l.rd].P.world(l.s, l.d, l.y, p.position); p.color.set(l.col); p.intensity = l.k; }
  for (; li < 4; li++) plights[li].intensity = 0;
  // mirror plane follows the road under the car
  wet.setY(P.y(G.s)); wet.U.uSpd.value = clamp((G.v - 20) / (VN - 20), 0, 1);
  // env: fog / rain
  scene.fog.density = damp(scene.fog.density, FOG[env] || 0.011, 2, rdt);
  G.rainA = damp(G.rainA ?? 1, covered ? 0 : 1, 3, rdt);
  // police siren proximity
  if (rivals.cop && G.state !== 'card') { const near = clamp(1 - (G.p - rivals.cop.s) / 140, 0, 1); $('siren').style.opacity = near * (0.6 + 0.4 * Math.sin(t * 14)); setSiren(0.3 + near * 0.7); }
  else { $('siren').style.opacity = 0; setSiren(0); }
  // camera
  if (view === 'game') {
    const fwdX = Math.sin(o.th + yaw * 0.25), fwdZ = -Math.cos(o.th + yaw * 0.25), spd = clamp(G.v / VN, 0, 1.2);
    const dist = camDist + G.boostAmt * 0.9 - spd * 0.6, cd = G.d * (camera.aspect < 1 ? 0.88 : 0.7);
    tv.set(o.x + o.rx * cd - fwdX * dist, G.y + camH - spd * 0.3, o.z + o.rz * cd - fwdZ * dist);
    const a = P.at(G.s + 16, {});
    tv2.set(a.x + a.rx * G.d * 0.4, (G.air ? G.y : a.y) + lookH, a.z + a.rz * G.d * 0.4);
    if (!camInit) { camPos.copy(tv); camLook.copy(tv2); camInit = true; }
    camPos.lerp(tv, 1 - Math.exp(-10 * dt)); camLook.lerp(tv2, 1 - Math.exp(-8 * dt));
    camera.position.copy(camPos);
    G.shake = Math.max(0, G.shake - dt * 2.2);
    const sh = G.shake * G.shake * 0.35 + G.boostAmt * 0.03;
    camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh * 0.7;
    camera.lookAt(camLook);
    camera.fov = damp(camera.fov, fovBase + G.boostAmt * 16 + spd * 7, 6, rdt); camera.updateProjectionMatrix();
  }
  rain.update(t, camera, G.dist, G.rainA, 1 + G.v / 30, clamp(G.v / VN, 0, 1.2));
  setEngine(G.v, G.boosting, G.state === 'race'); setRain(G.rainA);
  if (G.state !== 'card') hud();
  renderer.render(scene, camera);
});

// ---------------- test hooks (read-only state + planner for the autopilot test) ----------------
// prefer: 'alt' (take forks) or 'main'. The planner only suggests a lane and boost; the test performs the inputs.
function plan(mode = 'safe', prefer = 'alt') {
  const rd = road(), ln = rd.lanes, opts = [], tr = G.track;
  const others = G.road === 0 ? traffic.list.filter(c => !c.off && c.s - G.s > -12 && c.s - G.s < 140).map(c => ({ s: c.s, d: c.d, v: c.cross ? c.v : c.v, cross: c.cross, hs: c.hs, hd: c.hd }))
    .concat(rivals.list.map(r => ({ s: r.s, d: r.d, v: r.v, hs: CAR_HS, hd: CAR_HD }))) : [];
  const obs = tr.obstacles.filter(ob => ob.rd === G.road && ob.s - G.s > -6 && ob.s - G.s < 140 && !(G.ghost > 0));
  const zones = tr.splash.filter(z => z.rd === G.road && z.s1 - G.s > 0 && z.s0 - G.s < 140);
  const gapK = rd.kickers.find(k => k.gap && k.s - G.s > -2 && k.s - G.s < 700);
  const fork = G.road === 0 ? tr.roads.find(r => r.fork && r.fork.a - G.s > 0 && r.fork.a - G.s < 260) : null;
  const its = items.filter(it => !it.taken && it.rd === G.road && it.s - G.s > 0 && it.s - G.s < 90);
  for (let lane = 0; lane < ln.length; lane++) for (const boost of [false, true]) {
    if (boost && G.nitro < 0.06) continue;
    let s = G.s, d = G.d, dv = G.dv, v = G.v, nit = G.nitro, hit = 99, wet = 0, got = 0; const dT = ln[lane];
    const cars = others.map(c => ({ ...c }));
    for (let tt = 0; tt < 3.0; tt += 0.05) {
      const b = boost && nit > 0; if (b) nit -= 0.05 / 5;
      v += ((b ? VN : VP) - v) * Math.min(1, 0.05 * (b ? 1.8 : 0.9));
      const k = rd.P.k(s), grip = rd.P.env(s) === 'garage' ? 40 : 14;
      dv += (30 * (dT - d) - 10 * dv - 30 * v * v * k / grip) * 0.05; d = clamp(d + dv * 0.05, -(rd.hw - 1.05), rd.hw - 1.05); s += v * 0.05;
      for (const q of cars) {
        if (q.cross) q.d += q.cross.dir * q.v * 0.05; else q.s += q.v * 0.05;
        const gS = Math.abs(q.s - s) - (q.hs + CAR_HS + 0.6), gD = Math.abs(q.d - d) - (q.hd + CAR_HD + 0.25);
        if (gS < 0 && gD < 0 && tt > 0.05 && G.ghost <= tt) hit = Math.min(hit, tt);
      }
      for (const ob of obs) if (Math.abs(ob.s - s) < ob.hs + CAR_HS + 0.5 && Math.abs(ob.d - d) < ob.hd + CAR_HD + 0.2) hit = Math.min(hit, tt);
      for (const z of zones) if (s > z.s0 && s < z.s1 && Math.abs(d - z.d) < z.hd + 0.6) wet = 1;
      for (const it of its) if (Math.abs(it.s - s) < 2.4 && Math.abs(it.d - d) < 1.8) got = 1;
      if (hit < 99) break;
    }
    const cur = nearestIn(ln, G.dT);
    let score = (hit < 99 ? -1000 + hit * 100 : 0) - Math.abs(lane - cur) * 3 + (boost ? 8 : 0) - wet * 30 + got * 12;
    if (gapK) { const far = gapK.s - G.s; if (boost && far > 110 && G.nitro < 0.55) score -= 20; if (boost && far < 110) score += 40; }
    if (fork) { const side = fork.fork.side * ln[lane] > 1.6; score += (prefer === 'alt' ? side : !side) ? 60 : 0; }
    if (mode === 'crash') score = hit < 99 ? 1000 - hit * 10 - Math.abs(lane - cur) : -Math.abs(lane - cur) * 3;
    opts.push({ lane, boost, score, hit });
  }
  opts.sort((a, b) => b.score - a.score);
  return opts[0];
}
window.__game = {
  get state() { return G.state; }, get lv() { return G.lv; }, get s() { return G.s; }, get p() { return G.p; }, get road() { return G.road; }, get d() { return G.d; }, get dT() { return G.dT; }, get v() { return G.v; },
  get nitro() { return G.nitro; }, get crashes() { return G.crashes; }, get elapsed() { return G.elapsed; }, get grazes() { return G.grazes; }, get rank() { return G.rank; },
  get boosting() { return G.boosting; }, get finish() { return G.track.finish; }, get endKind() { return G.endKind; }, get card() { return $('card').classList.contains('on'); },
  get results() { return G.results.map(r => r && { t: +r.time.toFixed(2), stars: r.stars, rank: r.rank, lead: r.lead, combo: r.bestCombo, grazes: r.nGraze, took: r.took }); },
  get frames() { return frames; }, get lanePx() { return 3.2 / kLat(); }, get items() { return G.log.items || 0; }, get took() { return G.took; },
  snap(mode, prefer) { const p = plan(mode, prefer); return { st: G.state, lv: G.lv, s: G.s, p: G.p, road: G.road, d: G.d, dT: G.dT, nitro: G.nitro, crashes: G.crashes, card: $('card').classList.contains('on'), lanePx: 3.2 / kLat(), boosting: G.boosting, grazes: G.grazes, combo: G.bestCombo, rank: G.rank, items: G.log.items || 0, air: G.air, v: G.v, finish: G.track.finish, lanes: road().lanes, plan: p }; },
  jump(i) { loadLevel(i); }, warp(s, lane = 1) { G.road = 0; G.s = G.p = s; G.d = G.dT = LANES_D[lane]; G.v = VP; G.state = 'race'; G.y = G.track.P.y(s); camInit = false; for (const r of rivals.list) r.s = s + 20 + r.i * 8; if (rivals.cop) rivals.cop.s = s - 60; }
};
window.__look = name => { view = name; document.body.classList.toggle('look', name !== 'game'); };

loadLevel(0);
