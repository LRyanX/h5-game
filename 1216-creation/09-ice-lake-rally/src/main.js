// Ice Lake Rally —— 冰湖拉力：按住拖动转向（冰上转向有延迟、车会滑），松手收油；穿过所有旗门冲线，用时决定星级。
// 5 条赛道：开阔冰面（冰线 vs 雪道）→ 旗门 S 线（提前打、雪堆兜底）→ 薄冰（高速抄近道 vs 绕远）→ 暴风雪（信标 + 侧风）→ 总决赛。
import * as THREE from 'three';
import { makeRenderer, startLoop, studioEnv, contactShadow, clamp, damp, audio } from '../../kit/kit.js';
import { buildCar, WR } from './car.js';
import { buildEnv, updateEnv, SUN_DIR } from './world.js';
import { Track, STAGES, START_S } from './track.js';
import { Skids, Chunks, Mist, Sparks, makeSnowfall } from './fx.js';
import { sfx, sfx2, loopsSet, driftLoop, startBgm } from './sound.js';
import { ITEM_INFO } from './props.js';

const Q = new URLSearchParams(location.search);
const TS = Number(Q.get('ts')) || 1;          // 仅测试：时间加速
const LQ = Q.has('lq');                        // 仅测试：低画质
const $ = id => document.getElementById(id);
const canvas = $('cv');
const renderer = makeRenderer(canvas);
renderer.toneMappingExposure = 0.95;
// 测试用：低像素比跑流程，截图前切回正常画质（阴影一直开着）
let lowQ = LQ;
const applyQ = () => { if (lowQ) { renderer.setPixelRatio(1); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); } };
renderer.onFit(applyQ);
let cheapIce = null;
function setLowFx(low) { // 仅测试：低画质时冰面换成便宜材质、不更新阴影
  if (!cheapIce) cheapIce = new THREE.MeshBasicMaterial({ map: env.iceM.map, transparent: true, depthWrite: false, color: 0xcfe6f5 });
  env.ice.material = low ? cheapIce : env.iceM; env.mid.visible = !low; renderer.shadowMap.autoUpdate = !low; if (!low) renderer.shadowMap.needsUpdate = true;
}
window.__quality = hi => { lowQ = !hi && LQ; if (LQ) setLowFx(!hi); renderer.setPixelRatio(hi ? Math.min(3, Math.max(2, devicePixelRatio || 1)) : 1); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); const h = canvas.clientHeight * renderer.getPixelRatio(); mist.mat.uniforms.uH.value = h; snowfall.uniforms.uH.value = h; };
const scene = new THREE.Scene();
studioEnv(renderer, scene, { intensity: 0.75 });
const FOG_CLEAR = new THREE.Color(0xc3d5e8), FOG_WHITE = new THREE.Color(0xd9e2ea);
scene.fog = new THREE.Fog(FOG_CLEAR.clone(), 140, 1500);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3000);

// ---------- 光 ----------
const hemi = new THREE.HemisphereLight(0xbcd6f2, 0x4f6178, 0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b8, 3.3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xa8c8ff, 0.8); scene.add(fill, fill.target);

const env = buildEnv(scene, renderer);
const track = new Track(scene, env);
queueMicrotask(() => { if (LQ) setLowFx(true); });
const car = buildCar(env.snowM, env.skyEnv);
scene.add(car.root);
const cs = contactShadow(2.3, 4.6, 0.7); cs.position.y = 0.035; cs.renderOrder = 6; car.root.add(cs);
for (const w of car.wheels) { const s = contactShadow(0.6, 0.9, 0.55); s.position.set(w.side * 0.8, 0.036, w.front ? -1.25 : 1.25); s.renderOrder = 6; car.root.add(s); }
const skids = new Skids(scene);
const chunks = new Chunks(scene, env.snowM);
const mist = new Mist(scene);
const snowfall = makeSnowfall(scene);
const sparks = new Sparks(scene);
const SKY_WHITE = new THREE.Color(1, 1, 1), SKY_STORM = new THREE.Color(0.86, 0.9, 0.95);

// ---------- 车辆物理参数（按路面）----------
const SURF = {
  ice:   { acc: 14, vmax: 42, grip: 3.0, yaw: 2.3, lag: 0.17, drag: 0.02, coast: 1.4 },
  dust:  { acc: 13, vmax: 36, grip: 4.5, yaw: 2.3, lag: 0.14, drag: 0.04, coast: 3 },
  snow:  { acc: 13, vmax: 31, grip: 7.5, yaw: 2.4, lag: 0.11, drag: 0.06, coast: 4.5 },
  drift: { acc: 4, vmax: 11, grip: 6, yaw: 1.4, lag: 0.15, drag: 1.6, coast: 8 },
  black: { acc: 5, vmax: 42, grip: 0.35, yaw: 0.5, lag: 0.3, drag: 0.01, coast: 0.5 }
};
const STUDS = { grip: 7.5, lag: 0.11 }, VTOP = 42;

// ---------- 状态 ----------
const C = { x: 0, z: 0, psi: 0, vx: 0, vz: 0, steer: 0, yawRate: 0, speed: 0, fwd: 0, lat: 0, slip: 0, surf: 'ice', hint: 0, s: 0, d: 0, roll: 0, pitch: 0, bob: 0, bobV: 0, sinkT: 0, inDrift: null, latAcc: 0, accF: 0, drifting: false, y: 0, vy: 0, air: false, airT: 0 };
const G = { stage: 0, phase: 'ready', t: 0, penalty: 0, gateIdx: 0, results: [], maps: [], trail: [], trailT: 0, fail: '', ckpt: null, blizz: 0, gust: { next: 6, warn: 0, on: 0, dir: 1 }, tipI: 0, shake: 0, endT: 0, steered: false, poleCd: 0, crackT: 0, meter: 0, boostT: 0, chain: 0, studs: 0, plow: 0, picked: 0, drifted: 0, boosts: 0, wallCd: 0 };
const input = { hold: false, id: null, x0: 0, x: 0, keyL: false, keyR: false, drift: false, kDrift: false };
const steerRange = () => clamp(innerWidth * 0.28, 70, 160);

function loadStage(i) {
  G.stage = i; track.load(i);
  resetStage();
}
function resetStage() {
  track.reset();
  const p = track.at(START_S);
  Object.assign(C, { x: p.x, z: p.z, psi: Math.atan2(-p.tx, -p.tz), vx: 0, vz: 0, steer: 0, yawRate: 0, speed: 0, fwd: 0, lat: 0, slip: 0, surf: 'ice', hint: Math.round(START_S / track.ds), roll: 0, pitch: 0, bob: 0, bobV: 0, sinkT: 0, inDrift: null, drifting: false, y: 0, vy: 0, air: false, airT: 0 });
  Object.assign(G, { meter: 0, boostT: 0, chain: 0, studs: 0, plow: 0, wallCd: 0 });
  Object.assign(G, { phase: 'ready', t: 0, penalty: 0, gateIdx: 0, trail: [], trailT: 0, fail: '', blizz: inBlizz(START_S) ? 1 : 0, tipI: 0, shake: 0, endT: 0, poleCd: 0 });
  G.gust = { next: 5, warn: 0, on: 0, dir: 1 };
  G.ckpt = { x: C.x, z: C.z, psi: C.psi };
  skids.clear(); chunks.clear(); mist.clear(); sparks.clear();
  input.hold = false; input.id = null;
  hud.meter(); hud.chips(); mmBase();
  camInit = true;
  hud.stage(); hud.time(); hud.gates();
  $('card').className = 'ui'; $('final').className = 'ui'; document.body.classList.remove('carded'); dUp();
  showHint(G.stage === 0 ? 'Drag to steer' : STAGES[G.stage].hint, true);
  $('mmWrap').classList.add('route');
}
const inBlizz = s => { const b = STAGES[G.stage].blizzard; return b && s >= b[0] && s <= b[1]; };

// ---------- 输入 ----------
const isUI = e => e.target.closest && e.target.closest('button');
// 转向：任意位置按下拖动（多指：只认第一根不在按钮上的手指）。油门自动（见报告：两个拇指分别管转向和 DRIFT/BOOST）
addEventListener('pointerdown', e => {
  if (isUI(e)) return;
  if (G.phase !== 'ready' && G.phase !== 'run' && G.phase !== 'sink') return;
  if (input.id !== null) return;
  input.hold = true; input.id = e.pointerId; input.x0 = input.x = e.clientX;
  if (G.phase === 'ready') startRun();
});
addEventListener('pointermove', e => { if (input.hold && e.pointerId === input.id) input.x = e.clientX; });
const up = e => { if (e.pointerId === input.id) { input.hold = false; input.id = null; } };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
const KEYS = { ArrowLeft: 'keyL', a: 'keyL', A: 'keyL', ArrowRight: 'keyR', d: 'keyR', D: 'keyR' };
addEventListener('keydown', e => {
  if (e.key === ' ') { input.kDrift = true; e.preventDefault(); if (G.phase === 'ready') startRun(); return; }
  if (e.key === 'Shift') { if (G.phase === 'ready') startRun(); boost(); return; }
  const k = KEYS[e.key]; if (!k) return; input[k] = true; if (G.phase === 'ready') startRun();
});
addEventListener('keyup', e => { if (e.key === ' ') input.kDrift = false; const k = KEYS[e.key]; if (k) input[k] = false; });
// DRIFT（按住）/ BOOST（点按）按钮
const dBtn = $('bDrift'), bBtn = $('bBoost');
dBtn.addEventListener('pointerdown', e => { e.preventDefault(); input.drift = true; dBtn.classList.add('on'); if (G.phase === 'ready') startRun(); });
const dUp = () => { input.drift = false; dBtn.classList.remove('on'); };
dBtn.addEventListener('pointerup', dUp); dBtn.addEventListener('pointercancel', dUp); dBtn.addEventListener('pointerleave', dUp);
bBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (G.phase === 'ready') startRun(); boost(); });
function boost() {
  if (G.phase !== 'run') return;
  if (G.meter < 0.2) { sfx2.deny(); toast('Drift to charge BOOST', 'bad', 900); bBtn.classList.add('deny'); setTimeout(() => bBtn.classList.remove('deny'), 300); return; }
  G.boostT = Math.max(G.boostT, 0.7 + G.meter * 2.3); G.meter = 0; G.boosts++; sfx2.boost(); G.shake = Math.max(G.shake, 0.25); hud.meter();
}
function startRun() { if (warm) return; G.phase = 'run'; startBgm(); sfx.click(); $('mmWrap').classList.remove('route'); }
function readInput() {
  let st = 0, thr = 0;
  if (input.hold) st = clamp((input.x - input.x0) / steerRange(), -1, 1);
  if (input.keyL || input.keyR) st = (input.keyR ? 1 : 0) - (input.keyL ? 1 : 0);
  thr = 1; // 自动油门
  if (Math.abs(st) > 0.25 && !G.steered) { G.steered = true; if (G.stage === 0) setTimeout(() => showHint('Hold DRIFT in turns, tap BOOST', false, 2400), 600); }
  return { st, thr };
}

// ---------- HUD ----------
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
const hud = {
  stage() { const st = STAGES[G.stage]; $('sNo').textContent = `Stage ${G.stage + 1} / 5`; $('sName').textContent = st.name; $('tgt').textContent = fmt(st.stars[0]).replace(/\.\d$/, ''); },
  time() { const t = G.t + G.penalty; $('tVal').textContent = fmt(t); $('time').classList.toggle('late', t > STAGES[G.stage].stars[1]); $('time').classList.toggle('over', t > STAGES[G.stage].limit - 6); },
  gates() { $('gVal').textContent = `${G.gateIdx}/${track.gates.length}`; },
  meter() { const m = G.meter; $('mRing').style.strokeDashoffset = (1 - m) * 176; bBtn.classList.toggle('ready', m >= 0.2); bBtn.classList.toggle('full', m >= 0.99); bBtn.classList.toggle('go', G.boostT > 0); dBtn.classList.toggle('chain', C.drifting && G.chain > 0.6); },
  chips() { const el = $('chips'); el.innerHTML = ''; for (const k of ['studs', 'plow']) { const d = document.createElement('div'); d.className = 'chip'; d.id = 'chip-' + k; d.style.setProperty('--c', ITEM_INFO[k].col); d.innerHTML = `<b>${ITEM_INFO[k].label}</b><i><u></u></i>`; d.style.display = 'none'; el.appendChild(d); } },
  chipsTick() { for (const k of ['studs', 'plow']) { const d = document.getElementById('chip-' + k); if (!d) continue; const v = G[k], on = v > 0; if ((d.style.display !== 'none') !== on) d.style.display = on ? '' : 'none'; if (on) d.lastChild.firstChild.style.width = (100 * v / ITEM_INFO[k].dur).toFixed(0) + '%'; } }
};
// 小地图：底图每关画一次，运行时只叠车的位置
const mmC = $('mm'), mmG = mmC.getContext('2d'), mmBg = document.createElement('canvas'); let mmT = null, mmFrame = 0;
function mmBase() { mmBg.width = mmC.width; mmBg.height = mmC.height; mmT = track.drawMap(mmBg, []); mmDraw(true); }
function mmDraw(force) {
  if (!force && (mmFrame++ % 3)) return;
  mmG.clearRect(0, 0, mmC.width, mmC.height); mmG.drawImage(mmBg, 0, 0);
  const g = track.gates[G.gateIdx]; if (g) { mmG.strokeStyle = '#ffe14a'; mmG.lineWidth = 4; mmG.beginPath(); mmG.moveTo(mmT.X(g.x - g.nx * g.half), mmT.Y(g.z - g.nz * g.half)); mmG.lineTo(mmT.X(g.x + g.nx * g.half), mmT.Y(g.z + g.nz * g.half)); mmG.stroke(); }
  for (const it of track.props.items) if (it.taken) { mmG.fillStyle = '#14527f'; mmG.beginPath(); mmG.arc(mmT.X(it.x), mmT.Y(it.z), 4, 0, 7); mmG.fill(); }
  mmG.fillStyle = '#ffd23a'; mmG.strokeStyle = '#000'; mmG.lineWidth = 1.5; mmG.beginPath(); mmG.arc(mmT.X(C.x), mmT.Y(C.z), 5, 0, 7); mmG.fill(); mmG.stroke();
}
let hintTimer = 0;
function showHint(txt, hand, ms = 2600) {
  $('hintTxt').textContent = txt; $('hand').style.display = hand ? '' : 'none'; $('hint').classList.add('on');
  clearTimeout(hintTimer); if (!hand) hintTimer = setTimeout(() => $('hint').classList.remove('on'), ms);
}
let toastTimer = 0;
function toast(txt, cls = '', ms = 1300) { const t = $('toast'); t.textContent = txt; t.className = 'ui on ' + cls; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = 'ui ' + cls, ms); }
// 静音按钮
const SPK = on => `<svg viewBox="0 0 24 24" fill="none" stroke="#eaf4ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#eaf4ff"/>${on ? '<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
$('mute').innerHTML = SPK(true);
$('mute').addEventListener('click', () => { audio.setMuted(!audio.muted); $('mute').innerHTML = SPK(!audio.muted); $('mute').classList.toggle('off', audio.muted); });

// ---------- 结算 ----------
function starsFor(t) { const st = STAGES[G.stage].stars; return t <= st[0] ? 3 : t <= st[1] ? 2 : 1; }
function snapMap(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; track.drawMap(c, G.trail); return c; }
function finishStage() {
  G.phase = 'finish'; G.endT = 0; sfx.finish();
  const t = G.t + G.penalty, stars = starsFor(t);
  G.results[G.stage] = { time: t, stars, pen: G.penalty };
  G.maps[G.stage] = snapMap(240, 360);
}
function failStage(reason) {
  if (G.phase !== 'run' && G.phase !== 'sink') return;
  G.phase = 'failing'; G.endT = 0; G.fail = reason; sfx.miss(); G.shake = 0.4;
}
function showCard() {
  const win = G.phase === 'finish';
  const card = $('card'), last = G.stage === 4;
  if (win && last) return showFinal();
  G.phase = 'card'; document.body.classList.add('carded');
  const r = G.results[G.stage];
  card.className = 'ui on ' + (win ? 'win' : 'fail');
  $('cTitle').textContent = win ? 'Stage Clear!' : G.fail;
  $('cSub').textContent = win ? `${STAGES[G.stage].name}  ·  ${fmt(r.time)}${r.pen ? `  (incl. ${r.pen > 0 ? '+' : '−'}${Math.abs(r.pen)}s)` : ''}` : (G.fail === 'Missed Gate!' ? 'Every gate counts. Steer earlier!' : `Limit ${fmt(STAGES[G.stage].limit)}. Take the faster line!`);
  const sEl = $('cStars'); sEl.innerHTML = '';
  if (win) for (let i = 0; i < 3; i++) { const s = document.createElement('i'); s.className = i < r.stars ? 'on' : ''; s.style.animationDelay = (0.15 + i * 0.18) + 's'; sEl.appendChild(s); if (i < r.stars) setTimeout(() => sfx.star(i), 150 + i * 180); }
  const m = $('cMap'); track.drawMap(m, G.trail);
  $('cNext').textContent = win ? `★★★ under ${fmt(STAGES[G.stage].stars[0]).replace(/\.\d$/, '')}` : '';
  $('cBtnTxt').textContent = win ? 'Next Stage' : 'Retry';
  $('cBtn').querySelector('svg').innerHTML = win ? '<path d="M4 12h14M12 5l7 7-7 7"/>' : '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>';
  $('cAlt').style.display = win && r.stars < 3 ? '' : 'none';
}
function showFinal() {
  G.phase = 'done'; document.body.classList.add('carded');
  const f = $('final'); f.className = 'ui on';
  const tot = G.results.reduce((a, r) => a + r.time, 0), stars = G.results.reduce((a, r) => a + r.stars, 0);
  $('fSub').textContent = `Total ${fmt(tot)}  ·  ${stars} / 15 stars`;
  const grid = $('fMaps'); grid.innerHTML = '';
  G.results.forEach((r, i) => { const d = document.createElement('div'); d.className = 'fm'; d.appendChild(G.maps[i]); const s = document.createElement('span'); s.innerHTML = `${i + 1}. ${fmt(r.time)} <b>${'★'.repeat(r.stars)}<em>${'★'.repeat(3 - r.stars)}</em></b>`; d.appendChild(s); grid.appendChild(d); });
  $('fTitle').textContent = stars >= 13 ? 'Ice Champion!' : stars >= 9 ? 'Rally Complete!' : 'Finished!';
}
$('cBtn').addEventListener('click', () => { sfx.click(); if (G.phase !== 'card') return; if ($('card').classList.contains('win')) loadStage(G.stage + 1); else resetStage(); });
$('cAlt').addEventListener('click', () => { sfx.click(); if (G.phase === 'card') resetStage(); });
$('fBtn').addEventListener('click', () => { sfx.click(); G.results = []; G.maps = []; loadStage(0); });

// ---------- 物理一步 ----------
const DT = 1 / 60;
function step(dt) {
  const run = G.phase === 'run', st = STAGES[G.stage];
  const inp = run ? readInput() : { st: 0, thr: 0 };
  if (G.phase === 'finish') inp.thr = 0;
  const prevS = C.s;
  // 路面
  const pr = track.project(C.x, C.z, C.hint); C.hint = pr.i; C.s = pr.s; C.d = pr.d;
  // 空中：保持速度，不受路面影响
  if (C.air) {
    C.vy -= 22 * dt; C.y += C.vy * dt; C.airT += dt; C.x += C.vx * dt; C.z += C.vz * dt;
    C.speed = Math.hypot(C.vx, C.vz);
    if (C.y <= 0) { C.y = 0; C.air = false; C.bobV -= 2.5; G.shake = Math.max(G.shake, 0.45); sfx2.land(); for (let k = 0; k < 14; k++) chunks.emit(C.x + (Math.random() - 0.5) * 2, 0.2, C.z + (Math.random() - 0.5) * 3, C.vx * 0.2 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3, C.vz * 0.2 + (Math.random() - 0.5) * 4, 0.8 + Math.random(), 1); }
    return;
  }
  const thin = track.thinAt(C.x, C.z);
  let surf = track.onLane(pr.s, pr.d) || 'ice';
  if (track.props.blackAt(C.x, C.z)) surf = 'black';
  // 雪堆（Plow 生效时直接铲开，不减速）
  let inD = null;
  for (const dr of track.drifts) {
    const dx = C.x - dr.x, dz = C.z - dr.z; if (dx * dx + dz * dz > 100) continue;
    const lx = dx * dr.c - dz * dr.s, lz = dx * dr.s + dz * dr.c, A = dr.sx + 0.75, B = dr.sz + 0.75, e = (lx / A) ** 2 + (lz / B) ** 2;
    if (e < 1) {
      inD = dr;
      if (G.plow > 0) break;
      let gx = lx / (A * A), gz = lz / (B * B); const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;
      const nx = gx * dr.c + gz * dr.s, nz = -gx * dr.s + gz * dr.c, push = 1 - e;
      C.x += nx * push * 0.08; C.z += nz * push * 0.08;
      const vn = C.vx * nx + C.vz * nz; if (vn < 0) { C.vx -= nx * vn * 0.5; C.vz -= nz * vn * 0.5; }
      break;
    }
  }
  if (inD && G.plow <= 0) surf = 'drift';
  if (inD && C.inDrift !== inD && C.speed > 3) { // 撞进雪堆：被压扁、雪块四溅、闷响、镜头震（有 Plow 时是铲飞）
    const k = G.plow > 0 ? 1.6 : 1;
    inD.hit = Math.min(1, C.speed / 14 * k); (G.plow > 0 ? sfx2.smash() : sfx.thud(Math.min(1, C.speed / 20))); G.shake = Math.max(G.shake, Math.min(0.5, C.speed / 40));
    for (let q = 0; q < 18 * k; q++) chunks.emit(C.x + (Math.random() - 0.5) * 1.6, 0.4, C.z + (Math.random() - 0.5) * 1.6, C.vx * 0.35 * k + (Math.random() - 0.5) * 6, 2 + Math.random() * 4 * k, C.vz * 0.35 * k + (Math.random() - 0.5) * 6, 1 + Math.random() * 1.5, 1.2);
    for (let q = 0; q < 6; q++) mist.emit(C.x, 0.6, C.z, (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 1.5, 1.2);
    C.bobV -= 1.5; if (C.drifting) G.chain = 0;
  }
  C.inDrift = inD;
  C.surf = surf;
  const P = SURF[surf];
  let grip = P.grip, lag = P.lag, yawK = P.yaw;
  if (G.studs > 0 && (surf === 'ice' || surf === 'black')) { grip = STUDS.grip; lag = STUDS.lag; yawK = SURF.ice.yaw; }
  // 漂移：后轮放松（侧向抓地降低）+ 车头多转，按方向甩尾
  C.drifting = run && (input.drift || input.kDrift) && C.speed > 10 && surf !== 'drift';
  if (C.drifting) { grip = Math.max(0.7, grip * 0.4); yawK *= 1.55; lag *= 0.7; }
  C.steer += (inp.st - C.steer) * (1 - Math.exp(-dt / lag));
  let hx = -Math.sin(C.psi), hz = -Math.cos(C.psi), rx = Math.cos(C.psi), rz = -Math.sin(C.psi);
  let fwd = C.vx * hx + C.vz * hz;
  let yaw = C.steer * yawK * clamp(fwd / 7, -1, 1) / (1 + Math.max(0, fwd) / 45);
  if (C.drifting) yaw += C.steer * 0.9;
  C.psi -= yaw * dt; C.yawRate = yaw;
  hx = -Math.sin(C.psi); hz = -Math.cos(C.psi); rx = Math.cos(C.psi); rz = -Math.sin(C.psi);
  fwd = C.vx * hx + C.vz * hz; let lat = C.vx * rx + C.vz * rz;
  const f0 = fwd, boosting = G.boostT > 0;
  const vmax = P.vmax + (boosting ? (surf === 'drift' ? 4 : 14) : 0), acc = P.acc + (boosting ? 22 : 0);
  if (inp.thr) { fwd += inp.thr * acc * Math.max(0, 1 - fwd / vmax) * dt; if (fwd > vmax) fwd -= (fwd - vmax) * 1.8 * dt; }
  else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), P.coast * dt * (G.phase === 'finish' ? 3 : 1));
  fwd -= P.drag * fwd * dt;
  if (C.drifting) fwd -= 1.2 * dt;
  lat *= Math.exp(-grip * dt);
  C.vx = hx * fwd + rx * lat; C.vz = hz * fwd + rz * lat;
  // 漂移蓄力：侧滑角在"干净"区间内、速度越快、连得越久，充得越多
  if (C.drifting) {
    const ang = Math.abs(Math.atan2(lat, Math.max(1, fwd)));
    if (ang > 0.08 && ang < 1.1) { G.chain += dt; G.meter = Math.min(1, G.meter + dt * ang * (C.speed / VTOP) * (0.55 + Math.min(1.5, G.chain) * 0.5)); G.drifted += dt; }
  } else G.chain = Math.max(0, G.chain - dt * 3);
  // 侧风（雪道上有松林挡风，只剩 30%）
  if (G.gust.on > 0) { const p = track.at(C.s), k = surf === 'snow' ? 0.3 : 1; C.vx += p.nx * G.gust.dir * 7.5 * k * dt; C.vz += p.nz * G.gust.dir * 7.5 * k * dt; }
  // 赛道外：峡谷是硬冰壁（反弹），其余是软墙往回推
  const side = Math.sign(pr.d) || 1;
  if (track.props.walls) {
    const lim = track.hw(pr.s, side) + 0.6;
    if (Math.abs(pr.d) > lim) {
      const p = track.at(pr.s), vn = (C.vx * p.nx + C.vz * p.nz) * side;
      C.x -= p.nx * side * (Math.abs(pr.d) - lim); C.z -= p.nz * side * (Math.abs(pr.d) - lim);
      if (vn > 0) { C.vx -= p.nx * side * vn * 1.5; C.vz -= p.nz * side * vn * 1.5; C.vx *= 0.9; C.vz *= 0.9; if (G.wallCd <= 0 && vn > 2) { sfx2.wall(); G.shake = Math.max(G.shake, Math.min(0.5, vn / 12)); G.wallCd = 0.3; G.chain = 0; for (let k = 0; k < 10; k++) sparks.emit(C.x + p.nx * side * 1, 0.5, C.z + p.nz * side * 1, (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.75, 0.9, 1, 0.5); } }
    }
  } else {
    const lim = track.hw(pr.s, side) + 6;
    if (Math.abs(pr.d) > lim) { const p = track.at(pr.s), k = (Math.abs(pr.d) - lim); C.vx -= p.nx * side * k * 6 * dt; C.vz -= p.nz * side * k * 6 * dt; C.vx *= 1 - dt * 1.5; C.vz *= 1 - dt * 1.5; }
  }
  G.wallCd -= dt;
  C.x += C.vx * dt; C.z += C.vz * dt;
  C.speed = Math.hypot(C.vx, C.vz); C.fwd = fwd; C.lat = lat;
  C.slip = Math.min(1, Math.abs(lat) / (Math.abs(fwd) + 2) * 2.2);
  C.latAcc = yaw * fwd; C.accF = (fwd - f0) / dt;
  // 冰脊：从跳台上过 = 起飞；其它地方硬撞 = 大减速 + 震
  if (run) {
    const rc = track.props.ridgeCross(prevS, C.s, C.d);
    if (rc) {
      if (rc.ramp && C.speed > 8) { C.air = true; C.airT = 0; C.vy = Math.min(9, 3 + C.speed * 0.16); C.y = 0.05; sfx2.jump(); toast('AIR!', 'good', 700); }
      else if (G.plow > 0) { sfx2.smash(); G.shake = Math.max(G.shake, 0.35); C.vx *= 0.85; C.vz *= 0.85; for (let k = 0; k < 20; k++) chunks.emit(C.x + (Math.random() - 0.5) * 2, 0.4, C.z, C.vx * 0.3 + (Math.random() - 0.5) * 6, 2 + Math.random() * 4, C.vz * 0.3 + (Math.random() - 0.5) * 6, 1 + Math.random(), 1); }
      else { sfx2.ridge(); G.shake = Math.max(G.shake, 0.7); C.vx *= 0.42; C.vz *= 0.42; C.bobV -= 3; G.chain = 0; toast('Ridge! Find the ramp', 'bad', 1000); for (let k = 0; k < 24; k++) chunks.emit(C.x + (Math.random() - 0.5) * 2, 0.4, C.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.9 + Math.random(), 1.1); }
    }
    // 道具
    const it = track.props.pick(C.x, C.z);
    if (it) takeItem(it);
  }
  // 薄冰
  if (thin && (run || G.phase === 'finish')) {
    if (thin.broken) { if (run) sink(); }
    else {
      thin.crack += dt * (0.55 + 2.4 * Math.max(0, 1 - C.speed / 24));
      G.crackT -= dt; if (G.crackT <= 0) { sfx.crack(); G.crackT = 0.12 + Math.random() * 0.2; for (let k = 0; k < 3; k++) chunks.emit(C.x + (Math.random() - 0.5) * 2, 0.05, C.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.6, 0.8); }
      if (thin.crack >= 1) { track.breakThin(thin); if (run) sink(); }
    }
  }
}
function takeItem(it) {
  const info = ITEM_INFO[it.k]; G.picked++; sfx2.pickup(it.k);
  if (it.k === 'nitro') { G.meter = Math.min(1, G.meter + 0.6); toast('NITRO  +60% boost', 'good', 1100); }
  else if (it.k === 'studs') { G.studs = info.dur; toast('STUDS  ice grip!', 'good', 1100); }
  else if (it.k === 'plow') { G.plow = info.dur; toast('PLOW  smash the snow!', 'good', 1100); }
  else { G.penalty -= 2; toast('TIME CRYSTAL  -2s', 'good', 1100); }
  for (let k = 0; k < 16; k++) sparks.emit(it.x, 1.2, it.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6, ...hexRGB(info.col), 0.7);
  hud.meter(); hud.chips();
}
const hexRGB = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
function sink() {
  G.phase = 'sink'; C.sinkT = 0; sfx.splash(); G.shake = 0.5;
  for (let k = 0; k < 30; k++) chunks.emit(C.x + (Math.random() - 0.5) * 2.5, 0.2, C.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6, 3 + Math.random() * 5, (Math.random() - 0.5) * 6, 0.8 + Math.random(), 1.4);
  for (let k = 0; k < 14; k++) mist.emit(C.x + (Math.random() - 0.5) * 2, 0.4, C.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, 2, 1.6);
  toast('SPLASH!  +3s', 'bad', 1500);
}
function respawn() {
  const k = G.ckpt; G.penalty += 3; sfx.penalty();
  Object.assign(C, { x: k.x, z: k.z, psi: k.psi, vx: 0, vz: 0, steer: 0, speed: 0, sinkT: 0, inDrift: null, hint: track.project(k.x, k.z, C.hint).i, air: false, y: 0, vy: 0, drifting: false });
  skids.stop(0); skids.stop(1); G.trail.push([C.x, C.z, 0, 1]); G.phase = 'run'; camInit = true;
}

// ---------- 规则：旗门、终点、超时 ----------
let px = 0, pz = 0;
function rules() {
  const st = STAGES[G.stage];
  // 杆子碰撞（摇晃 + 减速）
  G.poleCd -= DT;
  for (let i = Math.max(0, G.gateIdx - 1); i < Math.min(track.gates.length, G.gateIdx + 2); i++) {
    const g = track.gates[i];
    g.gp.parts.forEach((p, k) => { const sx = g.x + g.nx * (k ? -1 : 1) * g.half, sz = g.z + g.nz * (k ? -1 : 1) * g.half; if ((C.x - sx) ** 2 + (C.z - sz) ** 2 < 0.9 && G.poleCd <= 0) { p.wv += (k ? 1 : -1) * (2 + C.speed * 0.25); C.vx *= 0.85; C.vz *= 0.85; sfx.pole(); G.poleCd = 0.4; } });
  }
  if (G.gateIdx < track.gates.length) {
    const g = track.gates[G.gateIdx];
    const a = (px - g.x) * g.tx + (pz - g.z) * g.tz, b = (C.x - g.x) * g.tx + (C.z - g.z) * g.tz;
    if (a < 0 && b >= 0) {
      const lat = (C.x - g.x) * g.nx + (C.z - g.z) * g.nz;
      if (Math.abs(lat) <= g.half + 0.25) { g.state = 1; g.flash = 1; G.gateIdx++; sfx.gate(); hud.gates(); toast(G.gateIdx === track.gates.length ? 'Last gate!  Go for the line' : `Gate ${G.gateIdx}/${track.gates.length}`, 'good', 900); G.ckpt = { x: g.x + g.tx * 2, z: g.z + g.tz * 2, psi: Math.atan2(-g.tx, -g.tz) };
        g.gp.parts.forEach(p => p.wv += (Math.random() - 0.5) * 3); }
      else { g.state = 2; g.gp.parts.forEach(p => p.flag.material = track.grey); failStage('Missed Gate!'); return; }
    }
  } else if (C.s >= track.finishS) { finishStage(); return; }
  if (G.t + G.penalty > st.limit) { failStage("Time's Up!"); return; }
  // 赛道提示
  const tips = st.tip || [];
  if (G.tipI < tips.length && C.s > tips[G.tipI][0]) { showHint(tips[G.tipI][1], false, 2400); G.tipI++; }
  // 侧风调度
  if (st.gusts && G.blizz > 0.5) {
    const gu = G.gust; gu.next -= DT;
    if (gu.on > 0) { gu.on -= DT; if (gu.on <= 0) $('gust').className = 'ui'; }
    else if (gu.warn > 0) { gu.warn -= DT; if (gu.warn <= 0) { gu.on = 1.8; $('gust').className = 'ui on blow ' + (gu.dir > 0 ? 'r' : 'l'); } }
    else if (gu.next <= 0) { gu.dir = Math.random() < 0.5 ? -1 : 1; gu.warn = 1.0; gu.next = 4.5 + Math.random() * 2.5; $('gust').className = 'ui on ' + (gu.dir > 0 ? 'r' : 'l'); sfx.gust(); }
  } else if (G.gust.on > 0 || G.gust.warn > 0) { G.gust.on = G.gust.warn = 0; $('gust').className = 'ui'; }
}

// ---------- 镜头 ----------
let camInit = true, camYaw = 0, fov = 60;
const camPos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
function camParams() {
  const a = camera.aspect;
  if (a < 0.6) return { fov: 62, dist: 9.2, h: 3.4, ahead: 9 };
  if (a < 1) return { fov: 56, dist: 8.8, h: 3.5, ahead: 8 };
  return { fov: 46, dist: 8.2, h: 2.9, ahead: 9 };
}
function updateCamera(dt) {
  const cp = camParams();
  const hx = -Math.sin(C.psi), hz = -Math.cos(C.psi);
  let dirYaw = C.psi;
  if (C.speed > 3) { const vy = Math.atan2(-C.vx, -C.vz); let d = vy - C.psi; d = Math.atan2(Math.sin(d), Math.cos(d)); dirYaw = C.psi + d * 0.65; }
  if (camInit) { camYaw = dirYaw; }
  let dy = dirYaw - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw += dy * (1 - Math.exp(-dt * 4));
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  const sp = Math.min(1, C.speed / VTOP), bk = G.boostT > 0 ? 1 : 0;
  const dist = cp.dist + sp * 1.6 + bk * 0.8, h = cp.h + C.y * 0.5;
  const cy = G.phase === 'sink' ? -C.sinkT * 0.5 : 0;
  tmp.set(C.x - fx * dist, h + cy * 0.3, C.z - fz * dist);
  if (camInit) camPos.copy(tmp); else camPos.lerp(tmp, 1 - Math.exp(-dt * 8));
  camInit = false;
  camera.position.copy(camPos);
  if (G.shake > 0) { camera.position.x += (Math.random() - 0.5) * G.shake; camera.position.y += (Math.random() - 0.5) * G.shake * 0.6; G.shake = Math.max(0, G.shake - dt * 1.4); }
  look.set(C.x + fx * cp.ahead, 0.9 + cy, C.z + fz * cp.ahead);
  camera.lookAt(look);
  const tf = cp.fov + sp * 14 + bk * 9;
  fov = damp(fov, tf, 3, dt); camera.fov = fov; camera.updateProjectionMatrix();
  void hx; void hz;
}

// ---------- 速度线（2D 叠加层）----------
const fxc = $('fx'), fxg = fxc.getContext('2d');
function fitFx() { fxc.width = innerWidth; fxc.height = innerHeight; }
fitFx();
let fxOn = false;
function drawSpeedLines() {
  const bk = G.boostT > 0 ? 1 : 0, k = G.phase === 'run' ? clamp((C.speed - 24) / 16, 0, 1) * 0.8 + bk * 0.4 : 0;
  if (k <= 0) { if (fxOn) { fxg.clearRect(0, 0, fxc.width, fxc.height); fxOn = false; } return; }
  fxOn = true; const W = fxc.width, H = fxc.height, cx = W / 2, cy = H * 0.5, R = Math.hypot(W, H) * 0.5;
  fxg.clearRect(0, 0, W, H); fxg.lineCap = 'round';
  const n = Math.round(14 + 20 * k);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r0 = R * (0.55 + Math.random() * 0.3), l = R * (0.1 + Math.random() * 0.22) * k; fxg.strokeStyle = bk ? `rgba(150,210,255,${0.2 + 0.35 * Math.random()})` : `rgba(235,245,255,${0.15 + 0.3 * k * Math.random()})`; fxg.lineWidth = 1 + Math.random() * 2; fxg.beginPath(); fxg.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); fxg.lineTo(cx + Math.cos(a) * (r0 + l), cy + Math.sin(a) * (r0 + l)); fxg.stroke(); }
  // 地面拖影：冰面裂纹被速度拉成的长条（下半屏、从消失点放射）
  for (let i = 0; i < Math.round(10 * k); i++) { const u = (Math.random() - 0.5) * 2.2, y0 = H * (0.62 + Math.random() * 0.3), x0 = cx + u * (y0 - cy) * 1.1, len = (y0 - cy) * (0.18 + Math.random() * 0.25) * k; const dx = (x0 - cx) / (y0 - cy); fxg.strokeStyle = `rgba(220,240,255,${0.08 + 0.12 * Math.random()})`; fxg.lineWidth = 1.5 + Math.random() * 2.5; fxg.beginPath(); fxg.moveTo(x0, y0); fxg.lineTo(x0 + dx * len, y0 + len); fxg.stroke(); }
}

renderer.onFit((w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); mist.mat.uniforms.uH.value = h * renderer.getPixelRatio(); snowfall.uniforms.uH.value = h * renderer.getPixelRatio(); fitFx(); });

// ---------- 主循环 ----------
let acc = 0, T = 0, hold = false;
window.__hold = h => { hold = h; };
const WHEEL_POS = [[0.8, 1.25], [-0.8, 1.25]];
// 预热：首帧不一次编译全部着色器（慢设备上会卡死首屏），每帧放出几个物体，盖一层加载幕布
let warm = null, warmN = 0;
function warmStep() {
  if (!warm) { warm = scene.children.slice(); warm.forEach(o => o.traverse(c => c.layers.set(1))); warmN = warm.length; }
  for (let k = 0; k < 3 && warm.length; k++) warm.shift().traverse(c => c.layers.set(0));
  $('vBar').style.width = (100 * (1 - warm.length / warmN)).toFixed(0) + '%';
  if (!warm.length) { warm = false; $('veil').classList.add('off'); setTimeout(() => $('veil').style.display = 'none', 600); }
}
startLoop(dtR => {
  if (hold) return;
  if (warm !== false) { warmStep(); renderer.render(scene, camera); return; }
  const dt = dtR * TS; T += dt; acc += dt;
  let n = 0;
  while (acc >= DT && n < 10) {
    px = C.x; pz = C.z;
    if (G.phase === 'run' || G.phase === 'finish' || G.phase === 'ready' || G.phase === 'failing') step(DT);
    if (G.phase === 'run') { G.t += DT; rules(); G.boostT = Math.max(0, G.boostT - DT); G.studs = Math.max(0, G.studs - DT); G.plow = Math.max(0, G.plow - DT); }
    if (G.phase === 'sink') { C.sinkT += DT; C.vx *= 0.9; C.vz *= 0.9; C.x += C.vx * DT; C.z += C.vz * DT; G.t += DT; if (C.sinkT > 1.2) respawn(); }
    if (G.phase === 'finish' || G.phase === 'failing') { G.endT += DT; if (G.endT > (G.phase === 'finish' ? 1.6 : 1.1)) showCard(); }
    acc -= DT; n++;
  }
  if (n >= 10) acc = 0;
  const run = G.phase === 'run';
  // 轨迹记录
  if (run) { G.trailT -= dt; if (G.trailT <= 0) { G.trail.push([C.x, C.z, C.speed, 0]); G.trailT = 0.15; if (G.trail.length > 1500) G.trail.splice(0, 1); } hud.time(); }
  // 暴风雪
  const bt = inBlizz(C.s) ? 1 : 0; G.blizz = damp(G.blizz, bt, 1.2, dt);
  const b = G.blizz;
  scene.fog.color.lerpColors(FOG_CLEAR, FOG_WHITE, b); scene.fog.near = 140 + (8 - 140) * b; scene.fog.far = 1500 + (75 - 1500) * b;
  env.sky.material.color.lerpColors(SKY_WHITE, SKY_STORM, b); env.sun.material.opacity = 1 - b;
  sun.intensity = 3.3 - 2.0 * b; hemi.intensity = 0.85 + 0.35 * b;
  snowfall.uniforms.uA.value = b * 0.9; snowfall.uniforms.uTime.value = T; snowfall.uniforms.uCam.value.copy(camera.position);
  const wind = (G.gust.on > 0 ? G.gust.dir * 22 : 7);
  { const p = track.at(C.s); snowfall.uniforms.uWind.value.set(p.nx * wind, p.nz * wind); }
  // 车身姿态：侧倾、俯仰、悬挂、甩尾（车头朝向 vs 速度方向自然产生）
  const sinkY = G.phase === 'sink' ? -Math.min(0.9, C.sinkT * 0.9) : 0;
  C.roll = damp(C.roll, clamp(-C.latAcc * 0.012, -0.09, 0.09), 6, dt);
  C.pitch = damp(C.pitch, clamp(C.accF * 0.006, -0.05, 0.05) + (G.phase === 'sink' ? -0.25 : 0), 5, dt);
  const rough = C.surf === 'snow' ? 0.02 : C.surf === 'drift' ? 0.06 : 0.004;
  { const n = Math.ceil(dt / 0.012), h = dt / n; for (let i = 0; i < n; i++) { C.bobV += (-C.bob * 120 - C.bobV * 9) * h + (Math.random() - 0.5) * rough * C.speed * 3 * h * 60 * 0.05; C.bob += C.bobV * h; } C.bob = clamp(C.bob, -0.06, 0.06); if (!(C.bobV === C.bobV)) { C.bob = 0; C.bobV = 0; } }
  car.root.position.set(C.x, sinkY + C.y, C.z); car.root.rotation.y = C.psi;
  if (C.air) C.pitch = damp(C.pitch, -0.12, 3, dt);
  // 氮气火焰 / 推雪铲 / 钉胎发光
  const bst = G.boostT > 0 && (run || G.phase === 'finish');
  car.flame.visible = bst; if (bst) { const f = 0.8 + Math.random() * 0.5; car.flame.userData.outer.scale.set(1.2 + Math.random() * 0.8, f, f); car.flame.userData.inner.scale.set(0.7 + Math.random() * 0.4, 0.45 * f, 0.45 * f); }
  car.plow.visible = G.plow > 0 && (G.plow > 1.5 || Math.sin(T * 20) > 0);
  car.M.stud.emissive.setHex(0xffb020); car.M.stud.emissiveIntensity = G.studs > 0 ? (G.studs > 1.5 ? 0.8 : (Math.sin(T * 20) > 0 ? 0.8 : 0)) : 0;
  car.chassis.rotation.z = C.roll; car.chassis.rotation.x = C.pitch; car.chassis.position.y = C.bob;
  for (const w of car.wheels) { if (w.front) w.steer.rotation.y = -C.steer * 0.5; w.spin.rotation.z += (w.side > 0 ? -1 : 1) * C.fwd / WR * dt; }
  // 轮胎痕 + 冰雾 + 冰渣
  const hx = -Math.sin(C.psi), hz = -Math.cos(C.psi), rx = Math.cos(C.psi), rz = -Math.sin(C.psi);
  WHEEL_POS.forEach(([lx, lz], k) => {
    const wx = C.x + rx * lx - hx * lz, wz = C.z + rz * lx - hz * lz;
    if (G.phase === 'sink') { skids.stop(k); return; }
    if (C.surf === 'ice') skids.add(k, wx, wz, rx, rz, 0.92, 0.97, 1, C.slip > 0.12 ? Math.min(0.55, 0.12 + C.slip * 0.6) : 0);
    else skids.add(k, wx, wz, rx, rz, 0.55, 0.6, 0.68, C.speed > 1 ? 0.35 : 0);
    if (C.speed > 4 && (C.slip > 0.25 || (C.surf !== 'ice' && Math.random() < 0.3))) {
      if (Math.random() < 0.5) mist.emit(wx, 0.25, wz, -C.vx * 0.15 + (Math.random() - 0.5), 0.5, -C.vz * 0.15 + (Math.random() - 0.5), 0.6, 0.9);
      if (Math.random() < 0.35) chunks.emit(wx, 0.15, wz, -C.vx * 0.2 + rx * (k ? -1 : 1) * 2 * Math.random(), 1 + Math.random() * 2, -C.vz * 0.2 + rz * (k ? -1 : 1) * 2 * Math.random(), 0.35 + Math.random() * 0.4, 0.6);
    }
  });
  if (C.drifting && !C.air) { // 漂移火花：连得越久越偏蓝；同时扬起冰雾
    const lv = Math.min(1, G.chain / 1.5), cr = 1 - lv * 0.75, cg = 0.55 + lv * 0.3, cb = 0.15 + lv * 0.85;
    for (const [lx, lz] of WHEEL_POS) { const wx = C.x + rx * lx - hx * lz, wz = C.z + rz * lx - hz * lz; for (let q = 0; q < 2; q++) sparks.emit(wx, 0.08, wz, -C.vx * 0.25 + rx * lx * 3 * Math.random() + (Math.random() - 0.5) * 2, 1 + Math.random() * 2.5, -C.vz * 0.25 + rz * lx * 3 * Math.random() + (Math.random() - 0.5) * 2, cr, cg, cb, 0.35 + Math.random() * 0.2); if (Math.random() < 0.6) mist.emit(wx, 0.3, wz, -C.vx * 0.1, 0.6, -C.vz * 0.1, 0.9, 0.9); }
  }
  if (bst && Math.random() < 0.8) { const ex = C.x + rx * 0.5 - hx * 2.3, ez = C.z + rz * 0.5 - hz * 2.3; sparks.emit(ex, 0.3 + C.y, ez, -hx * 6 + (Math.random() - 0.5), 0.5, -hz * 6 + (Math.random() - 0.5), 0.3, 0.6, 1, 0.25); }
  if (run && C.speed > 30 && C.surf !== 'ice' && C.surf !== 'black' && !C.air) for (let q = 0; q < 2; q++) chunks.emit(C.x - hx * 2.2 + (Math.random() - 0.5) * 1.6, 0.2, C.z - hz * 2.2, -hx * 3 + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, -hz * 3 + (Math.random() - 0.5) * 3, 0.4 + Math.random() * 0.5, 0.7);
  if (run && C.surf === 'snow' && C.speed > 25 && Math.random() < 0.1) G.shake = Math.max(G.shake, 0.05);
  if (run && C.surf === 'ice' && C.slip > 0.45 && C.speed > 6) sfx.squeak();
  chunks.update(dt); mist.update(dt); sparks.update(dt);
  track.update(dt, T, camera.position, b);
  updateCamera(dt);
  // 阳光与阴影跟着车
  tmp.set(C.x, 0, C.z - 6); sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(SUN_DIR, 80);
  fill.target.position.copy(tmp); fill.position.set(C.x + 6, 8, C.z + 14);
  updateEnv(env, T, camera, renderer.getPixelRatio());
  loopsSet({ on: run || G.phase === 'finish', speed: C.speed * 0.65, thr: run ? 1 : 0, slip: C.slip, surf: C.surf === 'ice' || C.surf === 'black' ? 'ice' : 'snow', blizz: b });
  driftLoop(C.drifting, C.slip, bst);
  if (run) { hud.meter(); hud.chipsTick(); mmDraw(); }
  $('kmh').textContent = Math.round(C.speed * 3.6);
  drawSpeedLines();
  if (G.phase === 'run' && $('hint').classList.contains('on') && $('hand').style.display !== 'none' && G.steered) $('hint').classList.remove('on');
  renderer.render(scene, camera);
});

// ---------- 测试只读接口 ----------
window.__game = {
  get phase() { return warm !== false ? 'loading' : G.phase; }, get stage() { return G.stage; }, get time() { return G.t + G.penalty; }, get penalty() { return G.penalty; },
  get gateIdx() { return G.gateIdx; }, get nGates() { return track.gates.length; }, get fail() { return G.fail; },
  get car() { return { x: C.x, z: C.z, psi: C.psi, vx: C.vx, vz: C.vz, speed: C.speed, s: C.s, d: C.d, surf: C.surf }; },
  get results() { return G.results.map(r => ({ time: +r.time.toFixed(2), stars: r.stars, pen: r.pen })); },
  get steerRange() { return steerRange(); },
  gate(i) { const g = track.gates[i]; if (!g) return null; return { x: g.x, z: g.z, tx: g.tx, tz: g.tz, nx: g.nx, nz: g.nz, half: g.half, s: g.s }; },
  point(s) { const p = track.at(s); return { x: p.x, z: p.z, tx: p.tx, tz: p.tz }; },
  get finishS() { return track.finishS; }, get blizz() { return G.blizz; },
  thin() { return track.thin.map(t => ({ crack: +t.crack.toFixed(2), broken: t.broken })); },
  get meter() { return G.meter; }, get boostT() { return G.boostT; }, get drifting() { return C.drifting; }, get studs() { return G.studs; }, get plow() { return G.plow; }, get picked() { return G.picked; }, get boosts() { return G.boosts; }, get drifted() { return G.drifted; }, get air() { return C.air; },
  items() { return track.props.items.map(i => ({ k: i.k, s: i.s, off: i.off, taken: i.taken })); },
  ridges() { return track.props.ridges.map(r => ({ s: r.s, off: r.rampOff, w: r.rampW })); },
  skip(i) { loadStage(i); }
};
loadStage(0);
