// Pocket Mouse —— 仓鼠在普通人家里闯 5 个房间。一个按钮切换大小：小号钻缝爬书坡，大号趟水推书。
import * as THREE from 'three';
import { makeRenderer, startLoop, audio, studioEnv, contactShadow, skyGradient, clamp, lerp, damp } from '../../kit/kit.js';
import { buildHero } from './hero.js';
import { LEVELS, LEVEL_NAMES, BIG, disposeLevel } from './world.js';
import { makeLensPost } from './post.js';
import { sfx, motor, scrape, silenceLoops, startBgm } from './sound.js';

const Q = new URLSearchParams(location.search);
const TS = +Q.get('ts') || 1, FORCE_LQ = Q.has('lq'), FORCE_HQ = Q.has('hq');
const $ = id => document.getElementById(id);

// ---------------- 渲染 ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
const post = makeLensPost(renderer);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#d8bf98', 40, 140);
studioEnv(renderer, scene, { intensity: 0.42 });
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 600);
let aspect = 1;
renderer.onFit((w, h) => { aspect = w / h; camera.aspect = aspect; camera.fov = aspect < 0.8 ? 52 : 40; camera.updateProjectionMatrix(); });
const hemi = new THREE.HemisphereLight('#fff1dc', '#8a6a4a', 0.42); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffdcae', 4.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#bcd4ff', 1.2); scene.add(rim, rim.target);
let lowQ = false;
function setLow() {
  if (lowQ) return; lowQ = true;
  renderer.setPixelRatio(FORCE_LQ ? 1 : 1.25);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
if (FORCE_LQ) setLow();

// ---------------- 主角 ----------------
const { hero, parts } = buildHero();
scene.add(hero);
const cshadow = contactShadow(0.8, 0.65, 0.65); hero.add(cshadow); cshadow.position.y = 0.01;

// ---------------- 特效：粒子池 + 冲击环 + 路线脚印 ----------------
const fxGeo = new THREE.SphereGeometry(1, 8, 6);
const fxMats = { water: new THREE.MeshPhysicalMaterial({ color: '#dff3ff', roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1 }), dust: new THREE.MeshStandardMaterial({ color: '#cdb796', roughness: 1, transparent: true, opacity: 0.7 }),
  spark: new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff5a1a', emissiveIntensity: 2.5 }), red: new THREE.MeshStandardMaterial({ color: '#ff3a2a', emissive: '#c4161c', emissiveIntensity: 2 }) };
const pool = [];
for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(fxGeo, fxMats.dust); m.visible = false; scene.add(m); pool.push({ m, v: new THREE.Vector3(), life: 0, max: 1, s: 1, g: 1 }); }
function burst(x, y, z, n, kind, speed, size, up = 1, grav = 1) {
  for (let i = 0; i < n; i++) {
    const p = pool.find(q => q.life <= 0); if (!p) return;
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
    p.m.material = fxMats[kind]; p.m.visible = true; p.m.position.set(x, y, z);
    p.v.set(Math.cos(a) * s, up * speed * (0.5 + Math.random()), Math.sin(a) * s);
    p.life = p.max = 0.5 + Math.random() * 0.5; p.s = size * (0.5 + Math.random() * 0.7); p.g = grav;
  }
}
function updateFx(dt) {
  for (const p of pool) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) { p.m.visible = false; continue; }
    p.v.y -= 22 * p.g * dt; p.m.position.addScaledVector(p.v, dt); if (p.m.position.y < 0.02) { p.m.position.y = 0.02; p.v.multiplyScalar(0.5); }
    p.m.scale.setScalar(p.s * Math.min(1, p.life / p.max * 1.6)); }
}
const ringMat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
const shock = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 48), ringMat); shock.rotation.x = Math.PI / 2; scene.add(shock); let shockT = 9, shockScale = 1;
const FP_MAX = 900;
const fpMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }), FP_MAX);
fpMesh.count = 0; fpMesh.frustumCulled = false; fpMesh.renderOrder = 4; scene.add(fpMesh);

// ---------------- 游戏状态 ----------------
const G = {
  mode: 'play', li: 0, L: null, lives: 3, time: 0, clock: 0, totalTime: 0, switches: 0, deaths: 0,
  stars: [], routes: [], route: [], cp: 0, deadT: 0, clearT: 0, moved: false, invuln: 0, fpsAcc: 0, fpsN: 0, fpsT: 0
};
const P = { x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, big: false, s: 1, sv: 0, face: 0, phase: 0, vis: 0, grounded: true, stepAcc: 0 };
const cam = { pos: new THREE.Vector3(0, 4, 10), look: new THREE.Vector3(), shake: 0 };

const radius = s => 0.3 * s, height = s => 1.05 * s, stepH = s => Math.min(0.45 * s, 5.5); // 大号也跨不上 6 高的积木/7.5 的桌面
const rampH = (r, z) => { const t = clamp((r.z1 - z) / (r.z1 - r.z0), 0, 1); return lerp(r.hLow, r.hHigh, t); };

function groundAt(x, z, y, s, big) {
  let g = 0; const lim = y + stepH(s) + 1e-3, L = G.L;
  for (const b of L.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= lim && b.y1 > g && !b.off) g = b.y1;
  if (!big) for (const r of L.ramps) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) { const h = rampH(r, z); if (h <= lim && h > g) g = h; }
  return g;
}
function blockersFor(y, s, big) {
  const out = [], top = y + stepH(s), head = y + height(s);
  for (const b of G.L.boxes) if (!b.off && b.y1 > top && b.y0 < head) out.push(b);
  if (big) for (const r of G.L.ramps) out.push(r.asBox);
  return out;
}
function pushOut(px, pz, r, b) {
  const cx = clamp(px, b.x0, b.x1), cz = clamp(pz, b.z0, b.z1); const dx = px - cx, dz = pz - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 < 1e-9) { const l = px - b.x0, rr = b.x1 - px, n = pz - b.z0, f = b.z1 - pz, m = Math.min(l, rr, n, f);
    return m === l ? [-(l + r), 0] : m === rr ? [rr + r, 0] : m === n ? [0, -(n + r)] : [0, f + r]; }
  const d = Math.sqrt(d2); return [dx / d * (r - d), dz / d * (r - d)];
}
const circleHits = (x, z, r, b, pad = 0) => { const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1); return (x - cx) ** 2 + (z - cz) ** 2 < (r + pad) ** 2; };
const carBox = (c, x = c.x) => ({ x0: x - c.len / 2, x1: x + c.len / 2, z0: c.zc - c.w / 2, z1: c.zc + c.w / 2, y0: 0, y1: c.h });

// ---------------- 关卡加载 ----------------
let bgTex = null;
function loadLevel(i) {
  $("toast").classList.remove("on"); toastT = 0; $("hud").style.visibility = "";
  if (G.L) disposeLevel(G.L);
  silenceLoops();
  const L = LEVELS[i](); G.L = L; G.li = i; scene.add(L.group);
  const l = L.light;
  sun.color.set(l.sun); sun.intensity = l.sunI; hemi.color.set(l.sky); hemi.groundColor.set(l.ground); hemi.intensity = l.hemiI; scene.environmentIntensity = l.env;
  scene.fog.color.set(l.fog); if (bgTex) bgTex.dispose(); bgTex = skyGradient(l.bg); scene.background = bgTex;
  // 书的倒下结果（坡道或平躺的矮墙）预先算好
  for (const b of L.books) {
    if (b.leanH) b.ramp = { x0: b.x0, x1: b.x1, z0: b.zp - b.D, z1: b.zp, hLow: 0.35, hHigh: b.leanH + 0.15, asBox: { x0: b.x0, x1: b.x1, z0: b.zp - b.D, z1: b.zp, y0: 0, y1: b.leanH } };
    else b.flat = { x0: b.x0, x1: b.x1, z0: b.zp - b.h, z1: b.zp, y0: 0, y1: b.thick, off: true };
    if (b.flat) L.boxes.push(b.flat);
  }
  G.lives = 3; G.time = 0; G.clock = 0; G.cp = 0; G.route = []; G.mode = 'play'; G.invuln = 0; G.livesLost = 0;
  spawn(L.start.x, L.start.z, false);
  cam.pos.set(P.x, P.y + 4.3, P.z + 6.2); cam.look.set(P.x, 0.3, P.z - 4.2);
  $('lvlNo').textContent = `${i + 1}/5`; $('lvlName').textContent = L.name; $('goal').textContent = L.goal;
  updateLives(); setSizeBtn(); fpMesh.count = 0; $('end').classList.remove('on');
  L.chip.group.visible = true; resetGuide();
}
function spawn(x, z, big) {
  P.x = x; P.z = z; P.big = big; P.s = big ? BIG : 1; P.sv = 0; P.vx = P.vz = P.vy = 0;
  P.y = groundAt(x, z, 50, P.s, big); P.vis = P.y; P.grounded = true;
  hero.visible = true; hero.rotation.set(0, Math.PI, 0); P.face = Math.PI; setSizeBtn();
}
function updateLives() { [...$('lives').children].forEach((e, i) => e.classList.toggle('off', i >= G.lives)); }

// ---------------- 输入 ----------------
const input = { x: 0, z: 0 }, keys = new Set();
let joyId = null, joyO = { x: 0, y: 0 };
const joy = $('joy'), knob = $('knob');
canvas.addEventListener('pointerdown', e => { if (G.mode !== 'play' || joyId !== null) return; joyId = e.pointerId; joyO = { x: e.clientX, y: e.clientY }; joy.style.display = 'block'; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; knob.style.transform = ''; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} startBgm(); });
canvas.addEventListener('pointermove', e => { if (e.pointerId !== joyId) return; let dx = e.clientX - joyO.x, dy = e.clientY - joyO.y; const d = Math.hypot(dx, dy), R = 46; if (d > R) { dx *= R / d; dy *= R / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; input.x = dx / R; input.z = dy / R; });
const endJoy = e => { if (e.pointerId !== joyId) return; joyId = null; input.x = input.z = 0; joy.style.display = 'none'; };
canvas.addEventListener('pointerup', endJoy); canvas.addEventListener('pointercancel', endJoy);
addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); startBgm(); if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); toggleSize(); } });
addEventListener('keyup', e => keys.delete(e.code));
function readInput() {
  if (joyId !== null) return { x: input.x, z: input.z };
  let x = 0, z = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
  const m = Math.hypot(x, z); return m > 1 ? { x: x / m, z: z / m } : { x, z };
}
$('size').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); startBgm(); toggleSize(); });
const MUTE_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const MUTE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
$('mute').innerHTML = MUTE_ON;
$('mute').addEventListener('pointerdown', e => { e.stopPropagation(); audio.setMuted(!audio.muted); $('mute').innerHTML = audio.muted ? MUTE_OFF : MUTE_ON; });
$('again').addEventListener('pointerdown', e => { e.stopPropagation(); sfx.tap(); if (G.endKind === 'win') restartRun(); else retryLevel(); });

// ---------------- 大小切换 ----------------
function setSizeBtn() { $('size').classList.toggle('big', P.big); $('sizeTxt').textContent = P.big ? 'SHRINK' : 'GROW'; }
let toastT = 0;
function toast(t, dur = 1.6) { $('toast').textContent = t; $('toast').classList.add('on'); toastT = dur; }
function roomToGrow() {
  const r = radius(BIG) * 0.95;
  for (const b of blockersFor(P.y, BIG, true)) if (circleHits(P.x, P.z, r, b)) return false;
  for (const c of G.L.cars) if (circleHits(P.x, P.z, r, carBox(c))) return false;
  return true;
}
function toggleSize() {
  if (G.mode !== 'play') return;
  if (!P.big) {
    if (!roomToGrow()) { sfx.noRoom(); toast('No room to grow here!'); const b = $('size'); b.classList.remove('deny'); void b.offsetWidth; b.classList.add('deny'); return; }
    P.big = true; sfx.grow(); cam.shake = 0.5; shockT = 0; shockScale = 9;
    burst(P.x, P.y + 0.3, P.z, 16, 'dust', 9, 0.5, 0.5);
  } else { P.big = false; sfx.shrink(); shockT = 0; shockScale = 3; burst(P.x, P.y + 6, P.z, 14, 'red', 6, 0.35, 0.3, 0.2); }
  G.switches++; setSizeBtn();
}

// ---------------- 每帧逻辑 ----------------
function kill(why) {
  if (G.mode !== 'play' || G.invuln > 0) return;
  G.mode = 'dead'; G.deadT = 0; G.lives--; G.livesLost++; G.deaths++; updateLives();
  if (why === 'splash' || why === 'drip') { sfx.splash(); burst(P.x, 0.2, P.z, 18, 'water', 4, 0.18, 1.2); }
  else { sfx.hit(); burst(P.x, 0.5, P.z, 12, 'spark', 5, 0.12); cam.shake = 0.3; }
  toast(why === 'splash' ? 'Splash! Too small for water' : why === 'drip' ? 'Hit by a drip!' : 'Bonk! Watch the car', 1.3);
  P.deathWhy = why;
}
function step(dt) {
  const L = G.L;
  G.clock += dt;
  if (G.invuln > 0) G.invuln -= dt;
  // 体型动画（弹簧，带一点过冲）
  const targetS = P.big ? BIG : 1;
  const kS = P.big ? 60 : 90; P.sv += (targetS - P.s) * kS * dt; P.sv *= Math.exp(-11 * dt); P.s += P.sv * dt;
  if (Math.abs(targetS - P.s) < 0.002 && Math.abs(P.sv) < 0.01) { P.s = targetS; P.sv = 0; }
  P.s = Math.max(0.6, P.s);
  const s = P.s, big = P.big;
  const inp = G.mode === 'play' ? readInput() : { x: 0, z: 0 };
  if (Math.hypot(inp.x, inp.z) > 0.15) G.moved = true;
  const speed = 3.6 * Math.pow(s, 0.62);
  P.vx = damp(P.vx, inp.x * speed, 12, dt); P.vz = damp(P.vz, inp.z * speed, 12, dt);
  const r = radius(s);
  let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  if (G.mode === 'play' && big) {
    // 推书：大号朝北撞上站着的书
    for (const b of L.books) if (b.state === 'stand' && circleHits(nx, nz, r, b.stand, 0.25) && P.vz < -0.3 * speed && P.y < 2) {
      b.state = 'falling'; b.t = 0; b.stand.off = true; sfx.thud(); toast('Timber!', 1);
    }
    // 推积木（沿 z 滑）
    let pushing = false;
    for (const k of L.blocks) if (circleHits(nx, nz, r, k.box, 0.05) && Math.abs(P.vz) > Math.abs(P.vx) && Math.abs(P.vz) > 0.2 * speed) {
      const dz = nz - P.z, nz0 = clamp(k.box.z0 + dz, k.zMin, k.zMax);
      const trial = { ...k.box, z0: nz0, z1: nz0 + k.size };
      if (!L.cars.some(c => boxOverlap(trial, carBox(c)))) { k.box.z0 = nz0; k.box.z1 = nz0 + k.size; k.g.position.z = nz0 + k.size / 2; pushing = Math.abs(dz) > 1e-4; }
    }
    pushing ? scrape.set(0.18) : scrape.stop();
  } else scrape.stop();
  // 碰撞
  const blk = blockersFor(P.y, s, big);
  for (let it = 0; it < 4; it++) { let any = false; for (const b of blk) { const o = pushOut(nx, nz, r, b); if (o) { nx += o[0]; nz += o[1]; any = true; } } if (!any) break; }
  let g = groundAt(nx, nz, P.y, s, big);
  if (g > P.y + stepH(s) + 0.01) { const gx = groundAt(nx, P.z, P.y, s, big), gz = groundAt(P.x, nz, P.y, s, big);
    if (gx <= P.y + stepH(s)) { nz = P.z; g = gx; } else if (gz <= P.y + stepH(s)) { nx = P.x; g = gz; } else { nx = P.x; nz = P.z; g = groundAt(nx, nz, P.y, s, big); } }
  const moved = Math.hypot(nx - P.x, nz - P.z);
  P.x = nx; P.z = nz;
  if (g >= P.y - 0.05) { P.y = g; P.vy = 0; P.grounded = true; }
  else { P.vy -= 40 * Math.sqrt(s) * dt; P.y = Math.max(g, P.y + P.vy * dt); P.grounded = P.y <= g + 1e-3; if (P.grounded) { P.vy = 0; if (!big) burst(P.x, P.y, P.z, 4, 'dust', 1.5, 0.06, 0.5); } }
  // 脚步 & 动画相位
  const sp = moved / dt / speed;
  P.phase += moved / (0.42 * s) * Math.PI;
  P.stepAcc += moved / s;
  if (P.stepAcc > 0.55 && P.grounded) { P.stepAcc = 0; if (big) { sfx.stepBig(); cam.shake = Math.max(cam.shake, 0.12); burst(P.x + (Math.random() - 0.5) * 3, 0.2, P.z, 3, 'dust', 4, 0.4, 0.4); } else sfx.stepSmall(); }
  // 书倒下
  for (const b of L.books) if (b.state === 'falling') {
    b.t += dt; const a = Math.min(b.final, 0.5 * 9 * b.t * b.t + 0.15 * b.t); b.pivot.rotation.x = -a;
    if (a >= b.final) { b.state = 'down'; cam.shake = 0.6; sfx.thud(); burst((b.x0 + b.x1) / 2, 0.5, b.zp - b.D * 0.8, 20, 'dust', 10, 0.6, 0.6);
      if (b.ramp) { L.ramps.push(b.ramp); } else { b.flat.off = false; }
      const nb = b.ramp ? b.ramp.asBox : b.flat; // 书落在车上：把车挤到较近的一侧
      for (const c of L.cars) if (boxOverlap(carBox(c), nb)) { const l = nb.x0 - c.len / 2 - 0.2, rr = nb.x1 + c.len / 2 + 0.2; c.x = Math.abs(c.x - l) < Math.abs(c.x - rr) ? l : rr; c.dir = c.x < nb.x0 ? -1 : 1; } }
  }
  // 玩具车
  let nearCar = 0;
  for (const c of L.cars) {
    const nxc = c.x + c.dir * c.speed * dt, bx = carBox(c, nxc);
    let blocked = nxc - c.len / 2 < c.xa || nxc + c.len / 2 > c.xb;
    if (!blocked) for (const b of L.boxes) if (!b.off && b.y0 < c.h && b.y1 > 0.3 && boxOverlap(bx, b)) { blocked = true; break; }
    if (!blocked) for (const rr of L.ramps) if (boxOverlap(bx, rr.asBox)) { blocked = true; break; }
    if (!blocked && big && circleHits(P.x, P.z, r, bx)) { blocked = true; burst(nxc + c.dir * c.len / 2, 1, c.zc, 5, 'spark', 4, 0.15); }
    if (blocked) { c.dir *= -1; if (Math.hypot(c.x - P.x, c.zc - P.z) < 30 * Math.sqrt(s)) sfx.bump(); }
    else c.x = nxc;
    c.group.position.set(c.x, 0, c.zc); c.group.rotation.y = c.dir > 0 ? 0 : Math.PI;
    for (const w of c.wheels) w.rotation.z -= c.dir * c.speed * dt / (c.h * 0.24) * (c.dir > 0 ? 1 : -1);
    c.body.position.y = Math.abs(Math.sin(G.clock * 30)) * 0.04;
    if (G.mode === 'play' && !big && P.y < c.h && circleHits(P.x, P.z, r, carBox(c))) kill('car');
    nearCar = Math.max(nearCar, clamp(1 - Math.hypot(c.x - P.x, c.zc - P.z) / (40 + s * 2), 0, 1));
  }
  if (L.cars.length && G.mode !== 'end' && G.mode !== 'fail') motor.set(0.03 + nearCar * 0.14); else motor.stop();
  // 滴水
  const WARN = 0.85, FALL = 0.32;
  for (const d of L.drips) {
    const tt = (G.clock + d.phase) % d.period;
    const active = tt < WARN + FALL;
    d.ring.visible = active; if (active) { const k = Math.min(1, tt / WARN); d.ring.scale.setScalar(0.6 + k * 0.5); d.ring.material.opacity = 0.25 + k * 0.5; }
    d.drop.visible = tt >= WARN && tt < WARN + FALL;
    if (d.drop.visible) { const f = (tt - WARN) / FALL; d.drop.position.set(d.x, d.top * (1 - f * f) + 0.3, d.z); }
    if (d.prev < WARN + FALL && tt >= WARN + FALL) {
      const dist = Math.hypot(P.x - d.x, P.z - d.z);
      if (dist < 25 * Math.sqrt(s)) sfx.drip();
      burst(d.x, 0.2, d.z, 7, 'water', 3.5, 0.12, 1.1);
      if (G.mode === 'play' && !big && dist < 1.3 && P.y < 1.2) kill('drip');
    }
    d.prev = tt;
  }
  // 水
  for (const w of L.water) if (P.x > w.x0 && P.x < w.x1 && P.z > w.z0 && P.z < w.z1 && P.y < 0.3) {
    if (!big && G.mode === 'play') kill('splash');
    else if (big && moved > 0.01 && Math.random() < 0.3) { burst(P.x + (Math.random() - 0.5) * 4, 0.2, P.z + (Math.random() - 0.5) * 3, 2, 'water', 5, 0.35, 1); sfx.splashBig(); }
  }
  // 检查点
  for (let i = G.cp + 1; i < L.checkpoints.length; i++) { const c = L.checkpoints[i]; if (Math.hypot(P.x - c.x, P.z - c.z) < 4 + (big ? 4 : 0) && G.mode === 'play') { G.cp = i; sfx.checkpoint(); } }
  // 芯片
  const ch = L.chip;
  ch.spin.rotation.y += dt * 1.6; ch.spin.position.y = 0.6 + Math.sin(G.clock * 3) * 0.12; ch.beam.material.opacity = 0.16 + Math.sin(G.clock * 4) * 0.06;
  if (G.mode === 'play') {
    const reach = big ? 0.55 * BIG : 0.95, d2 = Math.hypot(P.x - ch.x, P.z - ch.z);
    if (d2 < reach && ch.y >= P.y - 0.6 && ch.y <= P.y + height(s)) levelClear();
  }
  // 路线记录
  if (G.mode === 'play') { G.routeT = (G.routeT || 0) + dt; if (G.routeT > 0.25) { G.routeT = 0; G.route.push([P.x, P.z, P.big ? 1 : 0, P.y]); } }
  for (const f of L.anim) f(dt, G.clock);
}
function boxOverlap(a, b) { return a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0; }

function levelClear() {
  G.mode = 'clear'; G.clearT = 0; sfx.chip(); silenceLoops();
  const st = Math.max(1, 3 - (G.livesLost > 0 ? 1 : 0) - (G.time > G.L.par ? 1 : 0));
  G.stars[G.li] = st; G.routes[G.li] = { route: G.route.slice(), L: snapshotLevel(G.L) }; G.totalTime += G.time;
  burst(G.L.chip.x, G.L.chip.y + 1, G.L.chip.z, 20, 'spark', 6, 0.12);
  setTimeout(() => { if (G.mode === 'clear') { sfx.clear(); toast(`Chip secured! ${'★'.repeat(st)}${'☆'.repeat(3 - st)}`, 2); } }, 350);
}
function snapshotLevel(L) {
  return { bounds: L.bounds, boxes: L.boxes.filter(b => !b.off && b.y1 < 150 && b.x1 - b.x0 < 80).map(b => ({ ...b })), water: L.water.map(w => ({ ...w })), chip: { x: L.chip.x, z: L.chip.z }, ramps: L.ramps.map(r => ({ ...r })) };
}
function nextLevel() {
  if (G.li >= 4) return endGame('win');
  $('fade').classList.add('on');
  setTimeout(() => { loadLevel(G.li + 1); setTimeout(() => $('fade').classList.remove('on'), 60); }, 380);
}
function retryLevel() { $('end').classList.remove('on'); G.time = 0; loadLevel(G.li); }
function restartRun() { $('end').classList.remove('on'); G.stars = []; G.routes = []; G.totalTime = 0; G.switches = 0; G.deaths = 0; loadLevel(0); }

function endGame(kind) {
  G.mode = kind === 'win' ? 'end' : 'fail'; G.endKind = kind; silenceLoops(); scrape.stop();
  if (kind === 'win') sfx.win(); else sfx.fail();
  // 3D：本关俯视 + 路线脚印
  const route = kind === 'win' ? G.routes[4].route : G.route;
  const m = new THREE.Matrix4(), c = new THREE.Color(); let n = 0;
  for (let i = 0; i < route.length && n < FP_MAX; i++) { const [x, z, b, y] = route[i]; const sc = b ? 2.2 : 0.55; m.makeScale(sc, 1, sc); m.setPosition(x, (y || 0) + 0.12, z); fpMesh.setMatrixAt(n, m); fpMesh.setColorAt(n, c.set(b ? '#f2c14e' : '#ff3a2a')); n++; }
  fpMesh.count = n; fpMesh.instanceMatrix.needsUpdate = true; if (fpMesh.instanceColor) fpMesh.instanceColor.needsUpdate = true;
  // 面板
  $('endTitle').textContent = kind === 'win' ? 'Mission Complete' : 'Mission Failed';
  const total = G.stars.reduce((a, b) => a + (b || 0), 0);
  if (kind === 'win') {
    $('endSub').textContent = 'All 5 power chips recovered';
    $('stars').innerHTML = [1, 2, 3].map(i => `<span class="${total >= i * 5 - 2 ? '' : 'off'}">★</span>`).join('') + `<div style="font-size:14px;letter-spacing:0;color:#ffe7b0">${total} / 15 stars</div>`;
    $('stats').textContent = `Time ${fmt(G.totalTime)} · ${G.switches} size switches · ${G.deaths} slips`;
    $('againTxt').textContent = 'Play Again';
  } else {
    $('endSub').textContent = `${G.L.name}: out of lives`;
    $('stars').innerHTML = '<span class="off">★</span><span class="off">★</span><span class="off">★</span>';
    $('stats').textContent = `Level ${G.li + 1} / 5 · ${G.deaths} slips`;
    $('againTxt').textContent = 'Retry';
  }
  drawRoutes(kind === 'fail' ? { route: G.route, L: snapshotLevel(G.L), failed: true } : null);
  $('end').classList.add('on'); $('toast').classList.remove('on'); toastT = 0; $('hud').style.visibility = 'hidden';
  $('hint').classList.remove('on'); $('size').classList.remove('pulse');
}
function drawRoutes(failed) {
  const box = $('routes'); box.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const rec = (failed && i === G.li) ? failed : G.routes[i]; if (!rec && i > G.li) continue;
    const fig = document.createElement('figure'), cv = document.createElement('canvas'); cv.width = 120; cv.height = 152;
    const cap = document.createElement('figcaption'); cap.textContent = (rec ? (failed && i === G.li ? '✗' : '★'.repeat(G.stars[i] || 0)) : '·') + '\n' + LEVEL_NAMES[i]; cap.style.whiteSpace = 'pre-line';
    fig.append(cv, cap); box.append(fig);
    const x = cv.getContext('2d'); x.fillStyle = '#2a211c'; x.fillRect(0, 0, 120, 152);
    if (!rec) continue;
    const { bounds: B, boxes, water, chip, ramps } = rec.L, sc = Math.min(112 / (B.W1 - B.W0), 144 / (B.S - B.N));
    const X = v => 4 + (v - B.W0) * sc, Y = v => 4 + (v - B.N) * sc;
    x.fillStyle = '#5c4b3e'; x.fillRect(X(B.W0), Y(B.N), (B.W1 - B.W0) * sc, (B.S - B.N) * sc);
    x.fillStyle = '#6aa8c8'; for (const w of water) x.fillRect(X(w.x0), Y(w.z0), (w.x1 - w.x0) * sc, (w.z1 - w.z0) * sc);
    for (const b of boxes) { x.fillStyle = b.y0 > 0 ? 'rgba(20,16,14,.45)' : '#a08f7c'; x.fillRect(X(b.x0), Y(b.z0), Math.max(1, (b.x1 - b.x0) * sc), Math.max(1, (b.z1 - b.z0) * sc)); }
    x.fillStyle = '#c9a24e'; for (const r of ramps) x.fillRect(X(r.x0), Y(r.z0), (r.x1 - r.x0) * sc, (r.z1 - r.z0) * sc);
    x.lineWidth = 2.2; x.lineCap = 'round';
    for (let k = 1; k < rec.route.length; k++) { const a = rec.route[k - 1], b = rec.route[k]; x.strokeStyle = b[2] ? '#f2c14e' : '#ff3a2a'; x.beginPath(); x.moveTo(X(a[0]), Y(a[1])); x.lineTo(X(b[0]), Y(b[1])); x.stroke(); }
    x.fillStyle = '#ffd36a'; x.beginPath(); x.arc(X(chip.x), Y(chip.z), 4, 0, 7); x.fill();
  }
}
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------------- 主角动画 ----------------
function animateHero(dt, sp) {
  hero.position.set(P.x, P.vis, P.z); hero.scale.setScalar(P.s);
  if (Math.hypot(P.vx, P.vz) > 0.08 * Math.pow(P.s, 0.62)) { const want = Math.atan2(P.vx, P.vz); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, dt * 12); }
  hero.rotation.y = P.face;
  const a = clamp(sp, 0, 1), ph = P.phase;
  parts.legL.rotation.x = lerp(-0.14, Math.sin(ph) * 0.7, a); parts.legR.rotation.x = lerp(0.1, -Math.sin(ph) * 0.7, a);
  parts.kneeL.rotation.x = lerp(0.12, Math.max(0, -Math.cos(ph)) * 1.0 + 0.1, a); parts.kneeR.rotation.x = lerp(0.04, Math.max(0, Math.cos(ph)) * 1.0 + 0.1, a);
  parts.armL.rotation.x = lerp(0.12, -Math.sin(ph) * 0.6, a); parts.armR.rotation.x = lerp(-0.06, Math.sin(ph) * 0.6, a);
  parts.elbowL.rotation.x = lerp(-0.42, -0.7, a); parts.elbowR.rotation.x = lerp(-0.3, -0.7, a);
  parts.body.position.y = Math.abs(Math.sin(ph)) * 0.025 * a + Math.sin(G.clock * 2.1) * 0.003 * (1 - a);
  parts.body.rotation.x = 0.12 * a;
  parts.head.rotation.y = Math.sin(G.clock * 0.7) * 0.08 * (1 - a);
}

// ---------------- 镜头 ----------------
const OFF_S = new THREE.Vector3(0, 4.3, 6.2), OFF_B = new THREE.Vector3(0, 58, 34).multiplyScalar(BIG / 14);
const LOOK_S = new THREE.Vector3(0, 0.3, -4.2), LOOK_B = new THREE.Vector3(0, 0, -17).multiplyScalar(BIG / 14);
const tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3(), ray = new THREE.Ray(), hitP = new THREE.Vector3();
let debugLook = null;
function updateCamera(dt) {
  if (debugLook) { const h = new THREE.Vector3(P.x, P.vis + 0.89 * P.s, P.z), f = P.face + debugLook.yaw; camera.position.set(h.x + Math.sin(f) * debugLook.d * P.s, h.y + 0.05 * P.s, h.z + Math.cos(f) * debugLook.d * P.s); camera.lookAt(h); post.uniforms.focus.value = debugLook.d * P.s; post.uniforms.range.value = 0.15 * P.s; post.uniforms.strength.value = 5; return; }
  const k = clamp((P.s - 1) / (BIG - 1), 0, 1.2);
  if (G.mode === 'end' || G.mode === 'fail') {
    const B = G.L.bounds, cx = (B.W0 + B.W1) / 2, cz = (B.N + B.S) / 2, span = Math.max(B.W1 - B.W0, (B.S - B.N) * (aspect < 0.8 ? 0.7 : 1.4));
    tmpV.set(cx, span * (aspect < 0.8 ? 1.25 : 0.75) + 20, cz + span * 0.35); tmpL.set(cx, 0, cz - 2);
    cam.pos.lerp(tmpV, 1 - Math.exp(-4 * dt)); cam.look.lerp(tmpL, 1 - Math.exp(-4 * dt));
  } else {
    const wide = aspect > 1.2 ? 0.85 : 1;
    tmpV.copy(OFF_S).lerp(OFF_B, k).multiplyScalar(wide).add(tmpL.set(P.x, P.vis, P.z));
    tmpL.copy(LOOK_S).lerp(LOOK_B, k).add(new THREE.Vector3(P.x, P.vis, P.z));
    cam.pos.lerp(tmpV, 1 - Math.exp(-6 * dt)); cam.look.lerp(tmpL, 1 - Math.exp(-8 * dt));
  }
  camera.position.copy(cam.pos);
  if (cam.shake > 0) { cam.shake = Math.max(0, cam.shake - dt * 1.8); const a = cam.shake * cam.shake * (0.15 + k * 1.2); camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a; }
  camera.lookAt(cam.look);
  // 景深：只虚化很近的前景和远处背景
  const focus = camera.position.distanceTo(hero.position.clone().setY(P.vis + height(P.s) * 0.5));
  const endMode = G.mode === 'end' || G.mode === 'fail';
  post.uniforms.focus.value = endMode ? camera.position.distanceTo(cam.look) : focus;
  post.uniforms.range.value = endMode ? focus * 0.12 : focus * 0.6;
  post.uniforms.strength.value = endMode ? 7 : lerp(3.4, 2, Math.min(1, k));
  // 阴影跟随
  const R = 12 + k * 60, sc = sun.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 300 + k * 300; sc.updateProjectionMatrix();
  const d = G.L.light.sunDir; sun.target.position.set(P.x, 0, P.z - 2 - k * 10); sun.position.copy(sun.target.position).add(tmpV.set(d[0], d[1], d[2]).multiplyScalar(1 + k * 2));
  rim.target.position.copy(hero.position); rim.position.copy(hero.position).add(tmpV.set(-14, 10, -18));
  scene.fog.near = 40 + k * 120; scene.fog.far = 140 + k * 300;
  // 挡镜头的门板/床板变半透明
  const head = tmpL.set(P.x, P.vis + height(P.s) * 0.6, P.z);
  ray.origin.copy(camera.position); ray.direction.copy(head).sub(camera.position); const len = ray.direction.length(); ray.direction.normalize();
  for (const o of G.L.occluders) {
    const hit = !endMode && ray.intersectBox(o.box, hitP) && hitP.distanceTo(camera.position) < len;
    o.k = damp(o.k, hit ? 0.16 : 1, 10, dt);
    o.mesh.traverse(c => { if (c.isMesh) { c.material.opacity = (c.userData.baseOpacity ?? 1) * o.k; c.material.depthWrite = o.k > 0.95; } });
  }
}

// ---------------- 引导：目标信标 + 屏幕边缘箭头 + 步骤提示 + 发呆路径 ----------------
// 世界里：目标处一根柔和光柱 + 地面光圈；屏幕上：图标 + 距离（穿墙可见），出屏时变成贴边箭头。
const pillarMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { t: { value: 0 }, a: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform float t; uniform float a; varying vec2 vUv; void main(){ float y = vUv.y; float edge = pow(1. - abs(vUv.x * 2. - 1.), 1.5); float band = 0.75 + 0.25 * sin(y * 18. - t * 3.); float f = (1. - y) * (1. - y) * edge * band * a; gl_FragColor = vec4(vec3(1.0, 0.78, 0.35) * f * 0.9, f); }'
});
const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), pillarMat);
pillar.renderOrder = 6; pillar.frustumCulled = false; scene.add(pillar);
const gRingMat = new THREE.MeshBasicMaterial({ color: '#ffc05a', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
const gRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), gRingMat); gRing.renderOrder = 6; scene.add(gRing);
// 发呆路径：一串发光圆点从主角流向目标
const TRAIL_N = 16;
const trailMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
const trail = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), trailMat, TRAIL_N);
trail.frustumCulled = false; trail.renderOrder = 6; trail.count = 0; scene.add(trail);
const GD = { idx: -1, stepT: 0, best: 1e9, idleT: 0, nudgeT: 0 };
const trailM = new THREE.Matrix4(), trailQ = new THREE.Quaternion(), trailS = new THREE.Vector3(), projV = new THREE.Vector3();
function currentStep() {
  const st = G.L.steps; for (let i = 0; i < st.length; i++) if (!st[i].done || !st[i].done(G.L, P)) return i; return st.length - 1;
}
function resetGuide() { GD.idx = -1; GD.stepT = 0; GD.best = 1e9; GD.idleT = 0; GD.nudgeT = 0; trail.count = 0; }
function updateGuide(dt) {
  const L = G.L, bc = $('beacon'), playing = G.mode === 'play';
  let text = '', btn = false, hand = false;
  if (!playing || !L.steps.length) {
    bc.classList.remove('on'); pillar.visible = gRing.visible = false; trail.count = 0;
    $('hint').classList.remove('on'); $('hand').classList.remove('on'); $('size').classList.remove('pulse'); return;
  }
  const i = currentStep(), stp = L.steps[i];
  if (i !== GD.idx) { if (GD.idx >= 0 && i > GD.idx) sfx.checkpoint(); GD.idx = i; GD.stepT = 0; GD.best = 1e9; GD.idleT = 0; GD.nudgeT = 0; }
  GD.stepT += dt;
  const [tx, ty, tz] = stp.at, dist = Math.hypot(tx - P.x, tz - P.z);
  const wrongSize = stp.need && (stp.need === 'big') !== P.big;
  // 进展判断：离目标更近（按体型换算）或体型换对 → 重置发呆计时
  if (dist < GD.best - 0.6 * Math.max(1, P.s * 0.3)) { GD.best = dist; GD.idleT = 0; } else GD.idleT += dt;
  if (GD.idleT > 8) { GD.idleT = 0; GD.nudgeT = 4; GD.best = dist; }
  if (GD.nudgeT > 0) GD.nudgeT -= dt;
  // 文字：开局先教拖动；否则当前步骤的提示在进入后 6 秒、需要换体型、或发呆提醒时显示
  if (G.li === 0 && !G.moved) { text = 'Drag to move'; hand = true; }
  else if (GD.stepT < 6 || wrongSize || GD.nudgeT > 0) text = stp.text;
  btn = !!wrongSize && G.moved;
  if (text) $('hintTxt').textContent = text;
  $('hint').classList.toggle('on', !!text); $('hand').classList.toggle('on', hand); $('size').classList.toggle('pulse', btn);
  // 光柱：粗细随当前体型，高度够大号时也看得见
  const k = clamp((P.s - 1) / (BIG - 1), 0, 1), pr = lerp(0.55, 4, k), ph = lerp(14, 70, k);
  const near = clamp((dist - pr * 1.5) / (pr * 4), 0.25, 1);
  pillar.visible = gRing.visible = true; pillarMat.uniforms.t.value = G.clock; pillarMat.uniforms.a.value = near;
  const baseY = stp.label === 'Chip' ? ty - 0.6 : 0.02;
  pillar.position.set(tx, baseY, tz); pillar.scale.set(pr, ph, pr);
  const pulse = 1 + 0.12 * Math.sin(G.clock * 4);
  gRing.position.set(tx, baseY + 0.03, tz); gRing.scale.setScalar(pr * 1.6 * pulse); gRingMat.opacity = 0.75 * near;
  // 发呆路径：直线上 16 个点，亮点沿路线流动，4 秒后淡出
  if (GD.nudgeT > 0) {
    const n = Math.min(TRAIL_N, Math.max(3, Math.floor(dist / Math.max(0.8, P.s * 0.25)))), r = lerp(0.12, 1.1, k);
    for (let j = 0; j < n; j++) {
      const f = (j + 1) / (n + 1), x = lerp(P.x, tx, f), z = lerp(P.z, tz, f);
      const wave = 0.55 + 0.45 * Math.sin(G.clock * 6 - j * 0.8);
      trailS.setScalar(r * wave * Math.min(1, GD.nudgeT));
      trailM.compose(projV.set(x, groundAt(x, z, 50, 0.3, false) + 0.05, z), trailQ, trailS); trail.setMatrixAt(j, trailM);
    }
    trail.count = n; trail.instanceMatrix.needsUpdate = true;
  } else trail.count = 0;
  // 屏幕图标 / 边缘箭头（避开右上 144×64、左上 HUD、底部按钮区）
  const W = innerWidth, H = innerHeight;
  projV.set(tx, ty + lerp(1.4, 9, k), tz).project(camera);
  const behind = projV.z > 1;
  let sx = (projV.x * 0.5 + 0.5) * W, sy = (-projV.y * 0.5 + 0.5) * H;
  if (behind) { sx = W - sx; sy = H - sy; }
  const mL = 62, mR = W - 62, mT = H < 640 ? 112 : 128, mB = H - (H < 640 ? 112 : 140);
  const inside = !behind && sx > mL && sx < mR && sy > mT && sy < mB;
  let ang = 0;
  if (!inside) {
    const cx = W / 2, cy = (mT + mB) / 2; let dx = sx - cx, dy = sy - cy; if (behind && Math.abs(dy) < 1) dy = 1;
    const tt = Math.min(dx ? (dx > 0 ? (mR - cx) / dx : (mL - cx) / dx) : 1e9, dy ? (dy > 0 ? (mB - cy) / dy : (mT - cy) / dy) : 1e9);
    sx = cx + dx * tt; sy = cy + dy * tt; ang = Math.atan2(dy, dx);
  }
  if (sx > W - 144 - 30 && sy < 64 + 30) sy = 64 + 30;
  bc.classList.add('on'); bc.classList.toggle('edge', !inside);
  bc.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
  $('bcArrow').style.transform = `rotate(${ang.toFixed(3)}rad)`;
  $('bcLbl').textContent = stp.label; $('bcDist').textContent = Math.max(1, Math.round(dist * 1.5)) + ' cm';
  G.guide = { step: i, text: stp.text, label: stp.label, edge: !inside, sx, sy, nudge: GD.nudgeT > 0, pulse: btn };
}

// ---------------- 主循环 ----------------
loadLevel(0);
startLoop((rdt) => {
  // 自动降级：开局 3 秒内平均帧率太低 → 关景深/离屏 MSAA，降像素比
  if (!lowQ && !FORCE_HQ && G.fpsT < 3) { G.fpsT += rdt; G.fpsN++; if (G.fpsT >= 3 && G.fpsN / G.fpsT < 28) setLow(); }
  const dt = rdt * TS;
  let rem = dt; while (rem > 1e-6) { const h = Math.min(rem, 1 / 45); rem -= h; step(h); }
  if (G.mode === 'play') { G.time += dt; $('time').textContent = fmt(G.time); }
  if (G.mode === 'dead') {
    G.deadT += dt; hero.rotation.x = -Math.min(1.4, G.deadT * 3); P.vis = damp(P.vis, P.deathWhy === 'car' ? P.y : P.y - 0.6, 6, dt);
    if (G.deadT > 1.2) { hero.rotation.x = 0; if (G.lives <= 0) endGame('fail'); else { const c = G.L.checkpoints[G.cp]; spawn(c.x, c.z, !!c.big); G.mode = 'play'; G.invuln = 1; } }
  } else P.vis = damp(P.vis, P.y, 18, dt);
  if (G.mode === 'clear') {
    G.clearT += dt; const ch = G.L.chip;
    ch.group.position.lerp(tmpV.set(P.x, P.vis + height(P.s) * 1.1, P.z), 1 - Math.exp(-5 * dt)); ch.group.scale.setScalar(Math.max(0.05, 1 - G.clearT * 0.45) * (P.big ? 4 : 1));
    if (G.clearT > 2.3) { G.mode = 'wait'; nextLevel(); }
  }
  const sp = Math.hypot(P.vx, P.vz) / (3.6 * Math.pow(P.s, 0.62));
  if (G.mode !== 'dead') animateHero(dt, sp); else hero.position.set(P.x, P.vis, P.z);
  if (G.mode === 'clear') { parts.armL.rotation.x = -2.7; parts.elbowL.rotation.x = -0.2; }
  shockT += dt; shock.position.set(P.x, P.vis + 0.1, P.z); shock.scale.setScalar(0.4 + shockT * shockScale); ringMat.opacity = Math.max(0, 0.8 - shockT * 1.6);
  cshadow.material.opacity = 0.65 * clamp(1 - (P.vis - groundAt(P.x, P.z, P.vis, P.s, P.big)) / (P.s * 2), 0, 1);
  updateFx(dt);
  updateCamera(rdt);
  updateGuide(rdt * TS);
  if (toastT > 0) { toastT -= rdt; if (toastT <= 0) $('toast').classList.remove('on'); }
  if (lowQ) renderer.render(scene, camera); else post.render(scene, camera);
});

// ---------------- 测试只读状态 + 跳关辅助 ----------------
window.__game = {
  get mode() { return G.mode; }, get level() { return G.li; }, get lives() { return G.lives; }, get time() { return G.time; }, get clock() { return G.clock; },
  get hero() { return { x: P.x, y: P.y, z: P.z, big: P.big, s: P.s }; },
  get chip() { const c = G.L.chip; return { x: c.x, y: c.y, z: c.z }; },
  get cars() { return G.L.cars.map(c => ({ x: c.x, z: c.zc, dir: c.dir, len: c.len, speed: c.speed })); },
  get drips() { return G.L.drips.map(d => ({ x: d.x, z: d.z, t: (G.clock + d.phase) % d.period, period: d.period })); },
  get books() { return G.L.books.map(b => b.state); }, get blocks() { return G.L.blocks.map(b => ({ z0: b.box.z0 })); },
  get cp() { return G.cp; }, get stars() { return G.stars.slice(); }, get lowQ() { return lowQ; }, get endKind() { return G.endKind; },
  get guide() { return G.guide ? { ...G.guide } : null; },
  get hint() { return $('hint').classList.contains('on') ? $('hintTxt').textContent : ''; },
  look(o) { debugLook = o; },
  jump(i) { G.stars = G.stars.slice(0, i); G.routes = G.routes.slice(0, i); loadLevel(i); }
};
