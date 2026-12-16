// Desk GP —— 玩具车在书桌、厨房、床、浴缸边和整个家里比赛。拖动转向，自动油门；撞飞橡皮笔帽；书坡飞跃落地加速；
// 每条赛道一个决策（捷径/打滑内线/软被子硬路/无护栏内线/全组合）。前三名晋级，第 4 名失败重试。
import * as THREE from 'three';
import { makeRenderer, startLoop, audio, studioEnv, contactShadow, clamp, lerp, damp } from '../../kit/kit.js';
import { buildCar } from './car.js';
import { Track } from './track.js';
import { LEVELS } from './levels.js';
import { makeMacroPost } from './post.js';
import { sfx, motorUpdate, startBgm } from './sound.js';
import { deskLamp } from './props.js';

const Q = new URLSearchParams(location.search);
const TS = +Q.get('ts') || 1, FORCE_LQ = Q.has('lq'), FORCE_HQ = Q.has('hq');
const $ = id => document.getElementById(id);

// ---------------- 渲染 ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
const post = makeMacroPost(renderer);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#3a2e24');
scene.fog = new THREE.Fog('#5a4a3a', 200, 520);
const envTex = studioEnv(renderer, scene, { intensity: 0.28 });
const camera = new THREE.PerspectiveCamera(56, 1, 0.3, 1400);
let aspect = 1, portrait = true, shortScreen = false;
renderer.onFit((w, h) => { aspect = w / h; portrait = aspect < 0.8; shortScreen = portrait && aspect > 0.62; camera.aspect = aspect; camera.updateProjectionMatrix(); });
const hemi = new THREE.HemisphereLight('#e6eefc', '#7a5a3c', 0.18); scene.add(hemi);
const win = new THREE.DirectionalLight('#eaf1ff', 3.6); win.castShadow = true;
win.shadow.mapSize.set(2048, 2048); win.shadow.bias = -0.0003; win.shadow.normalBias = 0.05;
Object.assign(win.shadow.camera, { left: -150, right: 150, top: 130, bottom: -130, near: 10, far: 600 }); win.shadow.camera.updateProjectionMatrix();
scene.add(win, win.target);
const lamp = new THREE.SpotLight('#ffbb70', 70000, 0, 0.75, 0.55, 2); lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0002; lamp.shadow.normalBias = 0.04; lamp.shadow.camera.near = 5; lamp.shadow.camera.far = 450;
scene.add(lamp, lamp.target);
const rim = new THREE.DirectionalLight('#ffe2c0', 0.9); rim.position.set(60, 40, -80); scene.add(rim, rim.target);

let lowQ = false;
function setLow() {
  if (lowQ) return; lowQ = true;
  renderer.setPixelRatio(FORCE_LQ ? 1 : 1.25); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  for (const L of [win, lamp]) { L.shadow.mapSize.set(1024, 1024); if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; } }
}
if (FORCE_LQ) setLow();

// ---------------- 车 ----------------
const CAR_DEFS = [
  { name: 'You', col: '#c91f18', opt: { style: 'gt', paint: '#c91f18', roof: '#f3efe6', stripe: '#f3efe6', stripe2: '#1d3a6b', num: '7', die: true, hub: 'chrome', sponsor: 'DESK GP' } },
  { name: 'Blue', col: '#2a6fd6', opt: { style: 'muscle', paint: '#2a6fd6', roof: '#16294f', stripe: '#f2c230', num: '23', die: false, hub: 'gold', spokes: 6, roundel: '#f2c230', sponsor: 'ERASE-O' } },
  { name: 'Bee', col: '#f2c230', opt: { style: 'gt', paint: '#f2b81c', roof: '#1d1f24', stripe: '#1d1f24', stripe2: '#f3efe6', num: '11', die: false, hub: 'chrome', sponsor: 'BUZZ' } },
  { name: 'Moss', col: '#2f8a57', opt: { style: 'muscle', paint: '#2f8a57', roof: '#f3efe6', stripe: '#f3efe6', num: '5', die: true, hub: 'chrome', spokes: 5, sponsor: 'LEAF' } }
];
const cars = CAR_DEFS.map((d, i) => {
  const mesh = buildCar(d.opt); scene.add(mesh);
  mesh.traverse(o => { if (o.isMesh) for (const mm of [].concat(o.material)) if (mm.isMeshStandardMaterial && !mm.envMap) { mm.envMap = envTex; mm.envMapIntensity = mm.metalness > 0.9 ? 1.3 : 0.6; } });
  const sh = contactShadow(6.4, 10.5, 0.8); sh.position.y = 0.09; mesh.add(sh);
  return { i, def: d, mesh, player: i === 0, seg: null, s: 0, d: 0, phi: 0, phiT: 0, v: 0, y: 0, vy: 0, grounded: true, airT: 0, boostT: 0, lap: -1, prevRel: 0, prog: 0, finished: false, finishT: 0, slip: 0, fallT: 0, ghostT: 0, wheelA: 0, squash: 0, skill: 1, ai: { shortcut: i === 1 || i === 3, careful: i !== 2, hard: i !== 3 }, wallT: 0, steerVis: 0, scrapeT: 0 };
});
const player = cars[0];

// ---------------- 特效：粒子池 ----------------
const fxGeo = new THREE.SphereGeometry(1, 8, 6);
const fxMat = {
  smoke: new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 1, transparent: true, opacity: 0.32, depthWrite: false }),
  dust: new THREE.MeshStandardMaterial({ color: '#d8c8a8', roughness: 1, transparent: true, opacity: 0.7, depthWrite: false }),
  spark: new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ff8a2a', emissiveIntensity: 3 }),
  blue: new THREE.MeshStandardMaterial({ color: '#bfe4ff', emissive: '#4aa8ff', emissiveIntensity: 2.5 }),
  water: new THREE.MeshPhysicalMaterial({ color: '#dff3ff', roughness: 0.05, transparent: true, opacity: 0.8, clearcoat: 1 })
};
const pool = [];
for (let i = 0; i < 110; i++) { const m = new THREE.Mesh(fxGeo, fxMat.smoke); m.visible = false; scene.add(m); pool.push({ m, v: new THREE.Vector3(), life: 0, max: 1, s: 1, g: 1, grow: 0 }); }
function burst(x, y, z, n, kind, speed, size, up = 1, grav = 1, grow = 0) {
  for (let k = 0; k < n; k++) {
    const p = pool.find(q => q.life <= 0); if (!p) return;
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
    p.m.material = fxMat[kind]; p.m.visible = true; p.m.position.set(x, y, z);
    p.v.set(Math.cos(a) * s, up * speed * (0.4 + Math.random()), Math.sin(a) * s);
    p.life = p.max = 0.4 + Math.random() * 0.5; p.s = size * (0.6 + Math.random() * 0.6); p.g = grav; p.grow = grow;
  }
}
function updateFx(dt) {
  for (const p of pool) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
    p.v.y -= 60 * p.g * dt; p.v.multiplyScalar(1 - 1.5 * dt); p.m.position.addScaledVector(p.v, dt);
    const t = p.life / p.max; p.m.scale.setScalar(p.s * (p.grow ? (1 + (1 - t) * p.grow) : Math.min(1, t * 1.6))); }
}

// ---------------- 关卡 ----------------
let LV = null, track = null, root = null, rails = [], props = [], anim = [], li = 0;
const results = []; // 每条赛道的结果（保留到结局）
function disposeRoot(r) {
  r.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) { for (const k of ['map', 'bumpMap', 'roughnessMap']) if (m[k] && !m[k].userData?.keep) m[k].dispose(); m.dispose(); } });
  scene.remove(r);
}
function loadLevel(i) {
  li = i; LV = LEVELS[i];
  if (root) disposeRoot(root);
  root = new THREE.Group(); scene.add(root); anim = [];
  track = new Track(LV); LV.setup(track);
  const out = LV.build({ root, track, anim });
  rails = out.rails; props = out.props;
  const L = LV.light;
  scene.background.set(L.bg); scene.fog.color.set(L.bg).lerp(new THREE.Color('#9a8a78'), 0.35);
  win.intensity = L.win; win.color.set(L.winCol || '#eaf1ff'); win.position.set(-150, 170, -150);
  lamp.intensity = L.lamp; lamp.color.set(L.lampCol || '#ffbb70');
  lamp.position.set(L.lampPos[0] - 30, 50, L.lampPos[2] + 25); lamp.target.position.set(...L.lampAim);
  // 台灯模型只在书桌和全屋出现，其他关卡用吊灯光（只要光）
  if (i === 0 || i === 4) { const lp = deskLamp(new THREE.Vector3(...L.lampAim), new THREE.Vector3(...L.lampPos)); root.add(lp); lamp.position.copy(lp.userData.lightPos); }
  resetRace();
  $('lvlNo').textContent = `${i + 1}/5`; $('lvlName').textContent = LV.name;
}

// ---------------- 比赛状态 ----------------
const G = { mode: 'count', countT: 0, raceT: 0, clock: 0, endT: 0, hintDone: false, steerUsed: 0, lastPlace: 4, trail: [], trailT: 0, shake: 0, fpsAcc: 0, fpsN: 0, goalShown: false };
function resetRace() {
  const m = track.main, s0 = track.startS, hw = m.hw;
  const grid = [[s0 - 15, hw * 0.4], [s0 - 3, hw * 0.4], [s0 - 3, -hw * 0.4], [s0 - 15, -hw * 0.4]];
  cars.forEach((c, k) => {
    Object.assign(c, { seg: m, s: m.path.wrap(grid[k][0]), d: grid[k][1], phi: 0, phiT: 0, v: 0, y: groundAt(m, m.path.wrap(grid[k][0]), grid[k][1]), vy: 0, grounded: true, airT: 0, boostT: 0, lap: -1, prog: 0, finished: false, finishT: 0, slip: 0, fallT: 0, ghostT: 0, squash: 0, wallT: 0, scrapeT: 0, scrapeSum: 0 });
    c.prevRel = relS(c); c.skill = c.player ? 1 : LV.rivals[k - 1]; c.mesh.visible = true;
    if (!c.player) { c.ai.shortcut = Math.random() < (k === 2 ? 0.25 : 0.7); c.ai.careful = Math.random() < 0.6; }
  });
  for (const p of props) { p.obj.position.copy(p.home); p.obj.rotation.copy(p.rot); p.hit = false; p.v.set(0, 0, 0); p.w.set(0, 0, 0); }
  for (const r of rails) { r.wob = 0; r.obj.position.copy(r.base); }
  Object.assign(G, { mode: 'count', countT: 0, raceT: 0, endT: 0, trail: [], trailT: 0, lastPlace: 4, goalShown: false });
  steer.u = 0; steer.on = false;
  $('res').classList.remove('on'); $('count').textContent = ''; $('time').textContent = '0:00.0';
  for (const c of cars) placeCar(c, 0);
  camSnap = true;
}
const relS = c => { const p = track.progressS(c); return ((p - track.startS) % track.L + track.L) % track.L; };
function groundAt(seg, s, d) {
  let g = seg.ground(s, d); const u = seg.surface(s, d);
  if (u === 'soft' && LV.softY != null) g += LV.softY; else if (u === 'hard' && LV.hardY != null) g += LV.hardY;
  return g;
}

// ---------------- 输入：拖动转向 ----------------
const steer = { on: false, x0: 0, x: 0, u: 0, key: 0, id: null };
canvas.addEventListener('pointerdown', e => { steer.on = true; steer.id = e.pointerId; steer.x0 = steer.x = e.clientX; showRing(e.clientX, e.clientY, true); canvas.setPointerCapture?.(e.pointerId); startBgm(); });
canvas.addEventListener('pointermove', e => { if (!steer.on || e.pointerId !== steer.id) return; steer.x = e.clientX; moveRing(e.clientX); });
const up = e => { if (e.pointerId !== steer.id) return; steer.on = false; showRing(0, 0, false); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'a') steer.key = -1; if (e.key === 'ArrowRight' || e.key === 'd') steer.key = 1; startBgm(); });
addEventListener('keyup', e => { if (['ArrowLeft', 'a', 'ArrowRight', 'd'].includes(e.key)) steer.key = 0; });
function steerInput() { const span = Math.min(innerWidth, innerHeight) * 0.2; const raw = steer.on ? clamp((steer.x - steer.x0) / span, -1, 1) : steer.key; return raw; }
const ring = $('ring'), knob = $('knob');
function showRing(x, y, on) { ring.style.display = on ? 'block' : 'none'; if (on) { ring.style.left = x + 'px'; ring.style.top = y + 'px'; knob.style.transform = 'translate(0px,0)'; } }
function moveRing(x) { const span = Math.min(innerWidth, innerHeight) * 0.2; knob.style.transform = `translate(${clamp(x - steer.x0, -span, span) * 0.45}px,0)`; }

// ---------------- 物理 ----------------
const VMAX = 34, GRAV = 150, KC = 0.15, F = {}, F2 = {};
function aiPhi(c, smart) {
  const seg = c.seg, path = seg.path, hw = seg.hw;
  let fk = 0; for (let k = 0; k < 4; k++) fk += path.at(c.s + 6 + k * 5 + c.v * 0.2, F).k; fk /= 4;
  let target = clamp(fk * 260, -1, 1) * (hw - (seg.isBranch ? 2.2 : 4.4));
  const ahead = c.s + 12 + c.v * 0.3, uA = seg.surface(ahead, target), uC = seg.surface(ahead, 0);
  const careful = smart || c.ai.careful;
  if (uA === 'slick' && careful) target = -Math.sign(fk || 1) * (hw - 3.5);
  if (seg.surf.some(u => u.type === 'hard' && ahead > u.s0 && ahead < u.s1) && (smart || c.ai.hard)) { const u = seg.surf.find(u => u.type === 'hard' && ahead > u.s0 && ahead < u.s1); target = (u.d0 + u.d1) / 2; }
  else if (uC === 'soft' && seg.surf.some(u => u.type === 'soft' && ahead > u.s0 && ahead < u.s1 && u.d0 > -hw + 1)) { const u = seg.surf.find(u => u.type === 'soft'); target = u.d0 - 3.5; }
  // 分叉
  const br = track.branch;
  if (br && seg === track.main) { const a = path.wrap(br.sF - c.s); if (a < 40) target = (smart || c.ai.shortcut) ? br.side * (hw - 2.5) : -br.side * (hw - 3); }
  if (seg.bridge) target = 0;
  // 开口边：留余量
  for (const side of [1, -1]) if (seg.openSide(ahead, side) || seg.openSide(c.s, side)) target = side > 0 ? Math.min(target, hw - (smart ? 3 : 4)) : Math.max(target, -hw + (smart ? 3 : 4));
  const comp = Math.asin(clamp(path.at(c.s, F2).k * c.v * KC * (seg.surface(c.s, c.d) === 'slick' ? 2.4 : 1), -0.6, 0.6));
  return comp + clamp((target - c.d) * 0.13, -0.45, 0.45);
}
function stepCar(c, dt) {
  if (c.fallT > 0) { c.fallT -= dt; c.vy -= GRAV * dt; c.y += c.vy * dt; if (c.fallT <= 0) respawn(c); return; }
  const seg = c.seg, path = seg.path; path.at(c.s, F);
  const surface = c.grounded ? seg.surface(c.s, c.d) : null;
  const slick = surface === 'slick', soft = surface === 'soft';
  // 速度
  let vmax = VMAX * c.skill * (soft ? 0.6 : 1) * (c.boostT > 0 ? 1.38 : 1) * (c.scrapeT > 0 ? (c.player ? 0.45 : 0.8) : 1);
  c.scrapeT -= dt;
  if (!c.player && !c.finished) { const gap = c.prog - player.prog; if (gap > 50) vmax *= 0.94; else if (gap < -25) vmax *= 1.12; }
  if (c.finished) vmax *= c.player ? 0.5 : 0.7;
  if (G.mode === 'count') vmax = 0;
  if (c.grounded) { c.v += (c.v < vmax ? 26 : -30) * dt; if (Math.abs(c.v - vmax) < 0.6) c.v = vmax; c.v -= 14 * seg.slope(c.s, c.d) * dt; c.v = Math.max(0, c.v); }
  c.boostT -= dt;
  // 转向
  if (G.mode !== 'count') {
    if (c.player && !c.finished) c.phiT = -steerInput() * 0.62 + (G.assist ? 0 : 0);
    else c.phiT = aiPhi(c, c.player);
  }
  const grip = slick ? 0.3 : 1;
  if (c.grounded) c.phi += (c.phiT - c.phi) * Math.min(1, 5 * grip * dt);
  const cen = c.grounded ? -F.k * c.v * c.v * KC * (slick ? 2.4 : 1) : 0;
  c.slip = c.v > 1 ? cen / c.v : 0;
  const prevS = c.s;
  c.d += (c.v * Math.sin(c.phi) + cen) * dt;
  c.s += c.v * Math.cos(c.phi) * dt / Math.max(0.5, 1 - F.k * c.d);
  if (path.closed) c.s = path.wrap(c.s);
  // 分叉 / 汇合
  const br = track.branch;
  if (br && seg === track.main) { const a = path.wrap(c.s - br.sF), b = path.wrap(prevS - br.sF); if (a < 3 && b > path.L - 3 && c.d * br.side > 0.5) { c.seg = br; c.s = a; c.d -= br.off; } }
  else if (seg === br && c.s >= path.L) { c.seg = track.main; c.s = track.main.path.wrap(br.sM + (c.s - path.L)); c.d += br.off; }
  const sg = c.seg;
  // 护栏
  const hwE = sg.hw - 1.8, side = c.d > 0 ? 1 : -1;
  if (Math.abs(c.d) > hwE && !sg.openSide(c.s, side) && c.grounded) {
    const into = c.v * Math.abs(Math.sin(c.phi)) + Math.abs(cen);
    c.d = side * hwE; c.scrapeT = 0.12; c.scrapeSum = (c.scrapeSum || 0) + dt;
    if (c.player && Math.random() < 0.3) { const p = carPos(c); burst(p.x + F2.nx * side * 1.8, c.y + 0.6, p.z + F2.nz * side * 1.8, 1, 'spark', 10, 0.14, 0.5, 0.8); }
    if (c.phi * side > 0) c.phi *= -0.3;
    c.v -= (into > 4 ? into * 0.35 : 0) + 9 * dt; c.v = Math.max(4, c.v);
    if (into > 4 && c.wallT <= 0) { c.wallT = 0.25; hitRail(c, side); }
  }
  c.wallT -= dt;
  // 高度：坡、飞跃、落地、掉落
  const g = groundAt(sg, c.s, c.d);
  if (c.grounded) {
    if (g < c.y - 0.6) { c.grounded = false; c.airT = 0; }
    else { c.vy = (g - c.y) / Math.max(dt, 1e-3); c.vy = clamp(c.vy, -40, 40); c.y = g; }
  } else {
    c.vy -= GRAV * dt; c.y += c.vy * dt; c.airT += dt;
    if (c.y <= g) {
      c.y = g; c.grounded = true;
      if (c.airT > 0.28) { c.boostT = 1.1; c.squash = 1; if (c.player) { sfx.land(); sfx.boost(); G.shake = Math.max(G.shake, 0.6); toast('Landing boost!'); } const p = carPos(c); burst(p.x, c.y + 0.3, p.z, 10, 'dust', 14, 0.9, 0.4, 0.4, 2); }
      c.vy = 0;
    }
  }
  if (!c.grounded && sg.offEdge(c.s, c.d) && c.y < sg.base - 1.5) { c.fallT = 0.75; if (c.player) { (LV.fallDepth ? sfx.splash : sfx.fall)(); toast(LV.fallDepth ? 'Splash! Back on the rim' : 'Oops! Off the bridge'); } if (LV.fallDepth) { const p = carPos(c); burst(p.x, LV.fallDepth + 0.5, p.z, 14, 'water', 18, 0.7, 1.2); } }
  // 进度与圈数
  const rel = relS(c), L = track.L;
  if (c.prevRel > L * 0.75 && rel < L * 0.25) c.lap++; else if (c.prevRel < L * 0.25 && rel > L * 0.75) c.lap--;
  c.prevRel = rel; c.prog = c.lap * L + rel;
  if (!c.finished && c.prog >= LV.laps * L && G.mode === 'race') { c.finished = true; c.finishT = G.raceT; if (c.player) onPlayerFinish(); }
  // 车轮转动 / 着地姿态
  c.wheelA += c.v * dt / 0.68; c.squash = Math.max(0, c.squash - dt * 4);
  if (c.ghostT > 0) c.ghostT -= dt;
}
function respawn(c) {
  const sg = c.seg;
  if (sg.bridge && c.s > sg.bridge.s0 - 12) c.s = Math.max(0, sg.bridge.s0 - 18); else c.s = sg.path.wrap(c.s - 6);
  c.d = clamp(c.d, -sg.hw + 3.5, sg.hw - 3.5); if (sg.offEdge(c.s, c.d) || LV.fallDepth) c.d = 0;
  c.v = 10; c.phi = 0; c.y = groundAt(sg, c.s, c.d); c.vy = 0; c.grounded = true; c.ghostT = 1.2;
  c.prevRel = relS(c);
}
const _cp = { x: 0, z: 0 };
function carPos(c) { c.seg.path.point(c.s, c.d, F2); _cp.x = F2.x; _cp.z = F2.z; return _cp; }
function hitRail(c, side) {
  let best = null, bd = 1e9; for (const r of rails) { if (r.seg !== c.seg || r.side !== side) continue; let ds = Math.abs(r.s - c.s); if (c.seg.path.closed) ds = Math.min(ds, c.seg.path.L - ds); if (ds < bd) { bd = ds; best = r; } }
  if (best && bd < 14) best.wob = 1;
  const p = carPos(c); const px = p.x + F2.nx * side * 1.8, pz = p.z + F2.nz * side * 1.8;
  burst(px, c.y + 0.8, pz, 7, 'spark', 16, 0.18, 0.6, 0.8);
  if (c.player) { sfx.wall(); G.shake = Math.max(G.shake, 0.45); }
}
function collideCars() {
  for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
    const A = cars[a], B = cars[b]; if (A.seg !== B.seg || A.fallT > 0 || B.fallT > 0 || A.ghostT > 0 || B.ghostT > 0) continue;
    let ds = B.s - A.s; const L = A.seg.path.L; if (A.seg.path.closed) { if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; }
    const dd = B.d - A.d;
    if (Math.abs(ds) < 7 && Math.abs(dd) < 3.4 && Math.abs(A.y - B.y) < 2) {
      const push = (3.4 - Math.abs(dd)) / 2 * (dd >= 0 ? 1 : -1); A.d -= push; B.d += push;
      const rear = ds > 0 ? A : B; rear.v *= 0.97;
      if (A.player || B.player) { if (Math.abs(ds) < 5) sfx.clack(); }
    }
  }
}
function updateProps(dt) {
  for (const p of props) {
    if (!p.hit) {
      for (const c of cars) { if (c.fallT > 0) continue; const cp = carPos(c); const dx = p.obj.position.x - cp.x, dz = p.obj.position.z - cp.z; if (dx * dx + dz * dz < (p.r + 2.2) ** 2 && c.y < p.obj.position.y + 3) {
        p.hit = true; const yaw = c.seg.path.yaw(c.s) + c.phi; const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        p.v.set(fx * c.v * 0.8 + dx * 2, 20 + c.v * 0.3, fz * c.v * 0.8 + dz * 2); p.w.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 16);
        c.v *= 0.9; burst(p.obj.position.x, p.obj.position.y + 1, p.obj.position.z, 6, 'dust', 10, 0.5, 0.6, 0.6);
        if (c.player) { sfx.clack(); G.shake = Math.max(G.shake, 0.3); }
        break; } }
    } else if (p.v.lengthSq() > 0.01 || p.obj.position.y > p.home.y + 0.01) {
      p.v.y -= GRAV * dt; p.obj.position.addScaledVector(p.v, dt);
      p.obj.rotation.x += p.w.x * dt; p.obj.rotation.y += p.w.y * dt; p.obj.rotation.z += p.w.z * dt;
      const fl = p.home.y; if (p.obj.position.y < fl) { p.obj.position.y = fl; p.v.y *= -0.35; p.v.x *= 0.6; p.v.z *= 0.6; p.w.multiplyScalar(0.5); if (Math.abs(p.v.y) < 2) { p.v.set(0, 0, 0); p.w.set(0, 0, 0); p.obj.rotation.x = Math.round(p.obj.rotation.x / Math.PI) * Math.PI; p.obj.rotation.z = Math.round(p.obj.rotation.z / Math.PI) * Math.PI; } }
    }
  }
  for (const r of rails) { if (r.wob <= 0) continue; r.wob = Math.max(0, r.wob - dt * 2.5); const k = Math.sin(r.wob * 30) * r.wob; r.obj.position.copy(r.base); r.obj.position.x += k * 0.35; r.obj.position.y += Math.abs(k) * 0.3; }
}
// 车的模型姿态
function placeCar(c, dt) {
  const seg = c.seg, f = seg.path.point(c.s, c.d, F);
  const yawT = Math.atan2(-f.tx, -f.tz) + c.phi + clamp(c.slip, -0.5, 0.5) * 0.9;
  const m = c.mesh; m.position.set(f.x, c.y, f.z);
  const slope = seg.slope(c.s, c.d);
  const pitch = c.grounded ? Math.atan(slope) : clamp(Math.atan2(c.vy, Math.max(c.v, 5)) * 0.7, -0.5, 0.5);
  const roll = -clamp(f.k * c.v * c.v * 0.003, -0.13, 0.13) + (c.grounded ? 0 : 0);
  m.rotation.set(dt ? damp(m.rotation.x, pitch, 12, dt) : pitch, yawT, dt ? damp(m.rotation.z, roll, 8, dt) : roll, 'YXZ');
  const body = m.userData.body; const bob = (seg.surface(c.s, c.d) === 'soft' ? Math.sin(G.clock * 18 + c.i) * 0.08 : 0) + (G.mode === 'count' && !c.player ? Math.sin(G.clock * 40 + c.i) * 0.02 : 0);
  body.position.y = bob - c.squash * 0.25; body.scale.set(1 + c.squash * 0.06, 1 - c.squash * 0.12, 1 + c.squash * 0.06);
  c.steerVis = dt ? damp(c.steerVis, clamp((c.phiT - c.phi) * 2 + (c.player ? -steerInput() * 0.35 : 0), -0.5, 0.5), 10, dt) : 0;
  for (const w of m.userData.wheels) { if (w.front) w.pivot.rotation.y = c.steerVis; w.spin.rotation.z = (w.pivot.position.z < 0 ? 1 : -1) * c.wheelA; }
  m.visible = c.ghostT > 0 ? Math.floor(G.clock * 14) % 2 === 0 : true;
}

// ---------------- 镜头 ----------------
let camSnap = true, endOrbit = 0, look = null;
const cam = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), yaw: 0, y: 0, fov: 56 };
const tv = new THREE.Vector3(), tl = new THREE.Vector3();
function updateCamera(dt) {
  const c = player, p = c.mesh.position;
  if (look) {
    if (look.pos) { camera.position.set(...look.pos); camera.lookAt(...look.at); post.u.focus.value = camera.position.distanceTo(tv.set(...look.at)); post.u.depthOfField.value = 40; post.u.aperture.value = 8; }
    else { const car = cars[look.car || 0]; tl.copy(car.mesh.position).add(new THREE.Vector3(0, 1.1, 0)); const yaw = car.mesh.rotation.y + look.yaw; camera.position.set(tl.x + Math.sin(yaw) * look.d, tl.y + (look.h ?? 1.5), tl.z + Math.cos(yaw) * look.d); camera.lookAt(tl); post.u.focus.value = camera.position.distanceTo(tl); post.u.depthOfField.value = 2.2; post.u.aperture.value = 22; }
    camera.fov = portrait ? 56 : 42; camera.updateProjectionMatrix(); return;
  }
  if (G.mode === 'result') { // 结局：围着玩家车慢慢转，强景深
    endOrbit += dt * 0.35; tl.copy(p).add(new THREE.Vector3(0, 1.2, 0));
    const d = portrait ? 21 : 17; camera.position.set(tl.x + Math.sin(endOrbit) * d, tl.y + (portrait ? 8 : 5), tl.z + Math.cos(endOrbit) * d); camera.lookAt(tl.x, tl.y - (portrait ? 7 : 0.5), tl.z);
    if (!portrait) { camera.position.x += Math.cos(endOrbit) * 5; camera.position.z -= Math.sin(endOrbit) * 5; }
    post.u.focus.value = camera.position.distanceTo(tl); post.u.depthOfField.value = 3.5; post.u.aperture.value = 20; camera.fov = portrait ? 52 : 40; camera.updateProjectionMatrix(); return;
  }
  const yawT = c.mesh.rotation.y - clamp(c.slip, -0.5, 0.5) * 0.6;
  if (camSnap) cam.yaw = yawT; else { let dy = yawT - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cam.yaw += dy * (1 - Math.exp(-5 * dt)); }
  cam.y = camSnap ? c.y : damp(cam.y, c.y, 6, dt);
  const back = portrait ? (shortScreen ? 15 : 16) : 17.5, upH = portrait ? (shortScreen ? 13.5 : 15) : 14, ahead = portrait ? (shortScreen ? 11 : 13.5) : 11;
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  tv.set(p.x - fx * back, cam.y + upH, p.z - fz * back); tl.set(p.x + fx * ahead, cam.y, p.z + fz * ahead);
  if (camSnap) { cam.pos.copy(tv); cam.tgt.copy(tl); camSnap = false; } else { cam.pos.lerp(tv, 1 - Math.exp(-8 * dt)); cam.tgt.lerp(tl, 1 - Math.exp(-10 * dt)); }
  camera.position.copy(cam.pos);
  if (G.shake > 0) { camera.position.x += (Math.random() - 0.5) * G.shake; camera.position.y += (Math.random() - 0.5) * G.shake * 0.6; G.shake = Math.max(0, G.shake - dt * 2.2); }
  camera.lookAt(cam.tgt);
  const sp = clamp(c.v / VMAX, 0, 1.4), fovT = (portrait ? 58 : 44) + sp * 4 + (c.boostT > 0 ? 6 : 0);
  cam.fov = damp(cam.fov, fovT, 4, dt); camera.fov = cam.fov; camera.updateProjectionMatrix();
  post.u.focus.value = Math.hypot(back, upH); post.u.depthOfField.value = 60; post.u.aperture.value = 3;
}

// ---------------- 速度线（屏幕叠加层）----------------
const sl = $('speed'), slx = sl.getContext('2d'); let slAmt = 0;
function drawSpeedLines(dt) {
  const w = sl.width = sl.clientWidth, h = sl.height = sl.clientHeight; slx.clearRect(0, 0, w, h);
  const t = player.boostT > 0 ? 1 : clamp((player.v - VMAX * 0.95) / 6, 0, 0.5); slAmt = damp(slAmt, G.mode === 'race' ? t : 0, 6, dt);
  if (slAmt < 0.02) return;
  const cx = w / 2, cy = h * 0.52; slx.strokeStyle = `rgba(255,250,235,${0.35 * slAmt})`; slx.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + G.clock * 0.7 + Math.sin(i * 7.1) * 0.2, r0 = Math.max(w, h) * (0.32 + ((G.clock * 1.8 + i * 0.37) % 1) * 0.4), r1 = r0 + 40 + 60 * slAmt; slx.beginPath(); slx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.8); slx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.8); slx.stroke(); }
}

// ---------------- HUD ----------------
let toastT = 0;
function toast(t, dur = 1.6) { const el = $('toast'); el.textContent = t; el.classList.add('on'); toastT = dur; }
function standings() { return [...cars].sort((a, b) => (b.finished - a.finished) || (a.finished ? a.finishT - b.finishT : b.prog - a.prog)); }
function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; }
function updateHud(dt) {
  const st = standings(), place = st.indexOf(player) + 1;
  if (G.mode === 'race' && place !== G.lastPlace) { if (place < G.lastPlace) { sfx.pass(true); popPos(); } else sfx.pass(false); G.lastPlace = place; }
  $('pos').innerHTML = `P${place}<small>/4</small>`; $('lap').textContent = `LAP ${clamp(player.lap + 1, 1, LV.laps)}/${LV.laps}`;
  if (G.mode === 'race') $('time').textContent = fmt(G.raceT);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
}
function popPos() { const el = $('pos'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }

// ---------------- 比赛流程 ----------------
function onPlayerFinish() { G.mode = 'finish'; G.endT = 0; const place = standings().indexOf(player) + 1; sfx.finish(place <= 3); toast(place <= 3 ? `Finish! P${place}` : 'Finish… 4th', 2); }
function showResult() {
  G.mode = 'result'; endOrbit = player.mesh.rotation.y + 0.8; $('toast').classList.remove('on'); toastT = 0;
  const st = standings(), place = st.indexOf(player) + 1, win = place <= 3, time = player.finished ? player.finishT : G.raceT;
  const stars = [0, 3, 2, 1, 0][place];
  if (win) results[li] = { place, time, stars, trail: G.trail.slice(), order: st.map(c => c.i), level: li, track };
  const last = li === LEVELS.length - 1;
  const R = $('res'); R.classList.add('on'); R.className = 'ui on ' + (win ? 'win' : 'lose');
  if (win && last) return showFinal();
  $('resTitle').textContent = win ? (place === 1 ? 'Winner!' : `P${place} — Podium!`) : '4th Place';
  $('resSub').textContent = win ? `${LV.name} · ${fmt(time)}` : 'Finish in the top 3 to advance';
  $('resStars').innerHTML = [1, 2, 3].map(k => `<i class="${k <= stars ? '' : 'off'}">★</i>`).join('');
  $('resList').innerHTML = st.map((c, k) => `<li class="${c.player ? 'me' : ''}"><b>${k + 1}</b><span class="chip" style="background:${c.def.col}"></span>${c.player ? 'You #7' : c.def.name + ' #' + c.def.opt.num}<em>${c.finished ? fmt(c.finishT) : '—'}</em></li>`).join('');
  $('resMaps').innerHTML = ''; $('resMaps').appendChild(miniMap(track, G.trail, win ? `P${place}` : '4th', 1));
  $('goTxt').textContent = win ? 'Next Track' : 'Retry'; $('go').dataset.act = win ? 'next' : 'retry';
}
function showFinal() {
  // 杯赛积分：10 / 6 / 4 / 2
  const pts = [0, 0, 0, 0], PT = [10, 6, 4, 2];
  for (const r of results) r.order.forEach((ci, k) => pts[ci] += PT[k]);
  const rank = [0, 1, 2, 3].sort((a, b) => pts[b] - pts[a]); const myRank = rank.indexOf(0) + 1;
  const total = results.reduce((a, r) => a + r.time, 0), stars = results.reduce((a, r) => a + r.stars, 0);
  $('resTitle').textContent = myRank === 1 ? 'Desk GP Champion!' : `Cup Complete · ${['', '1st', '2nd', '3rd', '4th'][myRank]}`;
  $('resSub').textContent = `${stars}/15 stars · total ${fmt(total)}`;
  $('resStars').innerHTML = '';
  const pod = [rank[1], rank[0], rank[2]];
  $('resList').innerHTML = `<div class="podium">${pod.map((ci, k) => `<div class="step s${[2, 1, 3][k]}"><span class="chip big" style="background:${CAR_DEFS[ci].col}"></span><b>${ci === 0 ? 'You' : CAR_DEFS[ci].name}</b><i>${pts[ci]} pts</i><div class="blk">${[2, 1, 3][k]}</div></div>`).join('')}</div>`;
  const maps = $('resMaps'); maps.innerHTML = ''; results.forEach((r, k) => maps.appendChild(miniMap(r.track, r.trail, `P${r.place}`, 0.62, LEVELS[k].name)));
  $('goTxt').textContent = 'Play Again'; $('go').dataset.act = 'again';
  $('res').classList.add('final'); $('resMaps').classList.add('many');
}
function miniMap(tr, trail, tag, sc, name) {
  const fig = document.createElement('figure'); const c = document.createElement('canvas'); c.width = 200; c.height = 160; const g = c.getContext('2d');
  const segs = tr.segs; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const sgm of segs) for (let i = 0; i <= sgm.path.n; i++) { x0 = Math.min(x0, sgm.path.px[i]); x1 = Math.max(x1, sgm.path.px[i]); z0 = Math.min(z0, sgm.path.pz[i]); z1 = Math.max(z1, sgm.path.pz[i]); }
  const k = Math.min(180 / (x1 - x0), 140 / (z1 - z0)), ox = 100 - (x0 + x1) / 2 * k, oz = 80 - (z0 + z1) / 2 * k;
  g.fillStyle = 'rgba(30,24,20,.6)'; g.fillRect(0, 0, 200, 160); g.lineCap = g.lineJoin = 'round';
  for (const sgm of segs) { g.strokeStyle = sgm.isBranch ? 'rgba(240,200,120,.7)' : 'rgba(255,255,255,.35)'; g.lineWidth = sgm.W * k; g.beginPath(); for (let i = 0; i <= sgm.path.n; i += 2) { const x = sgm.path.px[i] * k + ox, y = sgm.path.pz[i] * k + oz; i ? g.lineTo(x, y) : g.moveTo(x, y); } if (sgm.path.closed) g.closePath(); g.stroke(); }
  g.strokeStyle = '#ff5a3c'; g.lineWidth = 2.2; g.beginPath(); trail.forEach(([x, z], i) => { const X = x * k + ox, Y = z * k + oz; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
  const s0 = tr.main.path.at(tr.startS, {}); g.fillStyle = '#fff'; g.fillRect(s0.x * k + ox - 4, s0.z * k + oz - 2, 8, 4);
  fig.appendChild(c); const cap = document.createElement('figcaption'); cap.textContent = name ? `${name} · ${tag}` : tag; fig.appendChild(cap); fig.style.setProperty('--sc', sc);
  return fig;
}
$('go').addEventListener('click', e => {
  e.stopPropagation(); sfx.tap(); startBgm();
  const act = $('go').dataset.act;
  if (act === 'next') fadeTo(() => loadLevel(li + 1));
  else if (act === 'retry') fadeTo(() => resetRace());
  else if (act === 'again') fadeTo(() => { results.length = 0; loadLevel(0); });
});
function fadeTo(fn) { const f = $('fade'); f.classList.add('on'); $('res').classList.remove('on', 'final'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 60); }, 320); }

// 静音
const muteBtn = $('mute');
const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
muteBtn.innerHTML = ICON_ON;
muteBtn.addEventListener('click', e => { e.stopPropagation(); audio.setMuted(!audio.muted); muteBtn.innerHTML = audio.muted ? ICON_OFF : ICON_ON; muteBtn.classList.toggle('off', audio.muted); });

// ---------------- 主循环 ----------------
loadLevel(+Q.get('lv') || 0);
startLoop((rdt) => {
  let dt = rdt * TS; G.clock += dt;
  // 画质自动降级：比赛前 3 秒平均帧时 > 45ms
  if (!FORCE_HQ && !lowQ && G.mode === 'race' && G.raceT < 3) { G.fpsAcc += rdt; G.fpsN++; if (G.raceT > 2.5 && G.fpsN > 10 && G.fpsAcc / G.fpsN > 0.045) setLow(); }
  if (G.mode === 'count') {
    const prev = G.countT; G.countT += dt;
    const n = [0.0, 0.7, 1.4, 2.1].findIndex((t, k) => prev < t + 0.0001 && G.countT >= t);
    if (n >= 0) { $('count').textContent = ['3', '2', '1', 'GO!'][n]; $('count').className = 'ui on' + (n === 3 ? ' go' : ''); sfx.beep(n === 3); if (n === 3) { G.mode = 'race'; if (!G.goalShown) { G.goalShown = true; setTimeout(() => toast(LV.goal, 2.6), 900); } } }
    if (Math.abs(steerInput()) > 0.25) G.steerUsed += dt;
  }
  if (G.mode === 'race' || G.mode === 'finish') G.raceT += dt;
  if (G.mode !== 'count' && G.countT > 2.1 && $('count').textContent && G.countT + G.raceT > 3) { $('count').className = 'ui'; }
  // 物理：子步
  const n = Math.ceil(dt / (1 / 60)), h = dt / n;
  if (G.mode !== 'result') for (let k = 0; k < n; k++) { for (const c of cars) stepCar(c, h); collideCars(); }
  updateProps(dt);
  for (const c of cars) placeCar(c, dt);
  // 尾气烟 / 打滑烟
  for (const c of cars) if (c.grounded && Math.abs(c.slip) > 0.16 && c.v > 12 && Math.random() < 0.5) { const p = c.mesh.position, yw = c.mesh.rotation.y; burst(p.x + Math.sin(yw) * 2.6, p.y + 0.3, p.z + Math.cos(yw) * 2.6, 1, 'smoke', 3, 0.4, 0.5, -0.05, 2); }
  if (player.boostT > 0 && Math.random() < 0.6) { const p = player.mesh.position, yw = player.mesh.rotation.y; burst(p.x + Math.sin(yw) * 3.9, p.y + 0.6, p.z + Math.cos(yw) * 3.9, 1, 'blue', 4, 0.18, 0.2, 0); }
  updateFx(dt);
  for (const f of anim) f(G.clock);
  // 轨迹
  if (G.mode === 'race' && !player.finished) { G.trailT += dt; if (G.trailT > 0.2) { G.trailT = 0; const p = player.mesh.position; G.trail.push([+p.x.toFixed(1), +p.z.toFixed(1)]); } }
  // 结束
  if (G.mode === 'race' && cars.filter(c => !c.player && c.finished).length === 3 && !player.finished) { G.mode = 'finish'; G.endT = 0; sfx.finish(false); toast('Too slow… 4th', 2); }
  if (G.mode === 'finish') { G.endT += dt; if (G.endT > 1.6) showResult(); }
  // 提示
  const hint = $('hint');
  if (!G.hintDone) { const used = Math.abs(steerInput()) > 0.25; if (used) G.steerUsed += dt; if (G.steerUsed > 0.5 && G.mode === 'race' || G.raceT > 9) { G.hintDone = true; hint.classList.remove('on'); } else hint.classList.add('on'); }
  updateHud(dt); drawSpeedLines(dt);
  motorUpdate(clamp(player.v / VMAX, 0, 1.4), clamp(Math.abs(player.slip) * 3, 0, 1) * (player.grounded ? 1 : 0), G.mode === 'race' || G.mode === 'count' || G.mode === 'finish');
  updateCamera(dt);
  if (lowQ) renderer.render(scene, camera); else post.render(scene, camera);
});
window.__game = {
  get clock() { return G.clock; }, get mode() { return G.mode; }, get level() { return li; }, get raceT() { return G.raceT; },
  get place() { return standings().indexOf(player) + 1; }, get lap() { return player.lap + 1; }, get prog() { return player.prog / track.L; }, get v() { return player.v; },
  get lowQ() { return lowQ; }, get results() { return results.map(r => ({ place: r.place, time: r.time })); },
  get seg() { return player.seg === track.branch ? 'branch' : 'main'; }, get d() { return player.d; }, get y() { return player.y; },
  // 测试用：给出"好司机"此刻的转向建议（-1..1），测试脚本据此真实拖动
  hint() { return clamp(-aiPhi(player, true) / 0.62, -1, 1); },
  get dbg() { return cars.map(c => ({ n: c.def.name, prog: +(c.prog / track.L).toFixed(3), scrape: +(c.scrapeSum || 0).toFixed(2), v: +c.v.toFixed(1), seg: c.seg === track.branch ? 'b' : 'm', fin: c.finished ? +c.finishT.toFixed(1) : null })); },
  get mem() { let n = 0; scene.traverse(() => n++); return { nodes: n, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures }; },
  jump(i) { loadLevel(i); }, look(o) { look = o; }
};
