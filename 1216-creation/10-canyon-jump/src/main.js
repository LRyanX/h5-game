// Canyon Jump - off-road truck, 5 canyon tracks. Drag to steer; in the air drag up/down to level the truck
// (and sideways to aim). Land level for a boost, crooked and you slow down or roll; fall into the canyon 3 times and you're out.
import * as THREE from 'three';
import { makeRenderer, startLoop, studioEnv, contactShadow, audio, clamp, damp } from '../../kit/kit.js';
import { makeTruck, DIM } from './truck.js';
import { canyonEnv } from './mats.js';
import { buildBackdrop, buildTrack, animateTrack, mergeStatic } from './world.js';
import { TRACKS, compile, ground, pathX, wallOff, windAt, inGorge, G_FLOOR } from './track.js';
import { makeFX } from './fx.js';
import { sfx, setEngine, startMusic } from './sound.js';

const Q = new URLSearchParams(location.search);
let TS = +(Q.get('ts')) || 1;            // test-only time scale
const LQ = Q.get('lq') === '1';          // test-only low quality
const RS = Math.max(1, +(Q.get('rs')) || 1); // test-only: draw every RS-th frame (simulation still runs every frame)
const $ = id => document.getElementById(id);

// ---------------- renderer / scene / light ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
// dynamic resolution: only if frames are pathologically slow (software GL), drop to 1x so the game stays playable
let lowRes = LQ;
renderer.onFit(() => { if (lowRes) renderer.setPixelRatio(1); });
if (LQ) renderer.setPixelRatio(1);
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const SUN_DIR = new THREE.Vector3(-0.40, 0.42, 0.81).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSun: { value: SUN_DIR } },
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 vD; uniform vec3 uSun;
    void main(){ float h = clamp(vD.y, -0.2, 1.0);
      vec3 zen = vec3(0.20,0.36,0.62), mid = vec3(0.50,0.64,0.80), hor = vec3(0.95,0.78,0.60);
      vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, zen, smoothstep(0.2, 0.8, h));
      float s = max(dot(normalize(vD), uSun), 0.0); c += vec3(1.0,0.72,0.42) * (pow(s, 6.0) * 0.25 + pow(s, 200.0) * 1.5);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`
}));
sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
scene.fog = new THREE.Fog('#efc79c', 110, 1100);
studioEnv(renderer, scene, { intensity: 0.45 });
scene.add(new THREE.HemisphereLight('#a8c2e6', '#7a3e22', 0.32));
const sun = new THREE.DirectionalLight('#ffc184', 3.4);
sun.castShadow = true; const SM = LQ ? 1024 : 2048; sun.shadow.mapSize.set(SM, SM);
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 400 });
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#9ec0ff', 0.4); scene.add(fill, fill.target);
buildBackdrop(scene);

const truck = makeTruck(canyonEnv(renderer));
scene.add(truck);
const TU = truck.userData;
mergeStatic(TU.body); mergeStatic(truck); truck.children.forEach(c => { if (c.isGroup && c !== TU.body && !c.children.some(k => k.isGroup && k.children.length > 3 && TU.wheels.some(w => w.w === k))) mergeStatic(c); });
const csh = contactShadow(3.0, 5.4, 0.6); truck.add(csh); csh.position.y = 0.02;
for (const wd of TU.wheels) { const c = contactShadow(0.9, 1.1, 0.55); c.position.set(wd.sx * DIM.track, 0.025, wd.sz); truck.add(c); }
const fx = makeFX(scene);
startMusic();

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 3000);
let aspect = 1, VW = innerWidth, VH = innerHeight;
renderer.onFit((w, h) => { aspect = w / h; VW = w; VH = h; camera.aspect = aspect; camera.updateProjectionMatrix(); });

// ---------------- speed lines overlay (pre-rendered, only opacity/scale animate) ----------------
{
  const c = $('lines'); c.width = c.height = 512; const g = c.getContext('2d');
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r0 = 150 + Math.random() * 60, r1 = r0 + 60 + Math.random() * 120;
    g.strokeStyle = `rgba(255,240,220,${0.25 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 2.5;
    g.beginPath(); g.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0); g.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1); g.stroke();
  }
  c.style.objectFit = 'cover';
}

// ---------------- game state ----------------
const G = { ti: 0, results: [] };
let T = null, W = null;            // compiled track, built world
const S = {                       // truck sim
  x: 0, y: 0, z: 0, yaw: 0, v: 0, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, w: 0,
  air: false, state: 'drive', timer: 0, boost: 0, lives: 3, time: 0, landings: [], falls: 0,
  susp: 0, suspV: 0, jump: null, tumble: 0, started: false, hinted: {}, offroad: 0, spin: 0, steerVis: 0, airT: 0
};
const input = { down: false, x0: 0, y0: 0, x: 0, y: 0, steer: 0, pitch: 0, keys: {} };
let clock = 0, shakeAmp = 0, lookMode = null;

function loadTrack(i) {
  G.ti = i;
  if (W) { scene.remove(W.grp); W.grp.userData.dispose(); }
  T = compile(TRACKS[i]); W = buildTrack(T); scene.add(W.grp);
  Object.assign(S, { x: pathX(T, 0, 6), z: 6, yaw: 0, v: 9, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, w: 0, air: false, state: 'drive', timer: 0, boost: 0,
    lives: 3, time: 0, landings: [], falls: 0, susp: 0, suspV: 0, jump: null, tumble: 0, hinted: {}, offroad: 0, airT: 0, finished: false, carded: false, fellG: null, w2: undefined });
  S.y = ground(T, S.x, S.z).y;
  input.down = false; input.steer = input.pitch = 0;
  fx.clear(); hideCard(); grade(null); hint(null);
  $('tNum').textContent = `TRACK ${i + 1}/5`; $('tName').textContent = T.def.name; $('tGoal').textContent = T.def.goal;
  const bar = $('bar'); bar.querySelectorAll('s').forEach(e => e.remove());
  for (const Gz of T.gorges) { const m = document.createElement('s'); m.style.left = (Gz.z / T.finishZ * 100) + '%'; bar.appendChild(m); }
  updateLives(); snapCamera();
  const intro = ['Drag left / right to steer', 'Land PERFECT to boost over the big gap', 'Aim for the narrow stone bridge', 'Watch the teal flags: wind!', 'Big gap shortcut, or the long way round?'][i];
  hint(intro, i === 0 ? 'h' : null, 3.2);
}

// ---------------- HUD helpers ----------------
let hintT = 0;
function hint(text, hand = null, dur = 2.6) {
  const h = $('hint'), hd = $('hand');
  if (!text) { h.classList.remove('show'); hd.classList.remove('show'); hintT = 0; return; }
  h.textContent = text; h.classList.add('show'); hintT = dur;
  hd.classList.remove('h', 'v'); if (hand) hd.classList.add('show', hand); else hd.classList.remove('show');
}
let gradeT = 0;
function grade(txt, sub = '', col = '#fff') {
  const g = $('grade'); if (!txt) { g.classList.remove('show'); return; }
  $('gTxt').textContent = txt; $('gSub').textContent = sub; g.style.color = col; g.classList.remove('show'); void g.offsetWidth; g.classList.add('show'); gradeT = 1.3;
}
function updateLives() { [...$('lives').children].forEach((e, i) => e.classList.toggle('off', i >= S.lives)); }
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// ---------------- input ----------------
const U = () => Math.min(VW, VH);
canvas.addEventListener('pointerdown', e => {
  input.down = true; input.x0 = input.x = e.clientX; input.y0 = input.y = e.clientY;
  if (canvas.setPointerCapture) try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
addEventListener('pointermove', e => {
  if (!input.down) return;
  input.x = e.clientX; input.y = e.clientY;
  // steer anchor follows the finger when pushed past the end, so reversing is instant
  const R = U() * 0.2;
  if (input.x - input.x0 > R) input.x0 = input.x - R; if (input.x0 - input.x > R) input.x0 = input.x + R;
  const RY = VH * 0.16;
  if (input.y - input.y0 > RY) input.y0 = input.y - RY; if (input.y0 - input.y > RY) input.y0 = input.y + RY;
});
const up = () => { input.down = false; };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('keydown', e => { input.keys[e.key] = true; });
addEventListener('keyup', e => { input.keys[e.key] = false; });
function readInput() {
  let st = 0, pt = 0;
  if (input.down) { st = clamp((input.x - input.x0) / (U() * 0.2), -1, 1); pt = clamp(-(input.y - input.y0) / (VH * 0.16), -1, 1); }
  if (input.keys.ArrowLeft) st = -1; if (input.keys.ArrowRight) st = 1;
  if (input.keys.ArrowUp) pt = 1; if (input.keys.ArrowDown) pt = -1;
  input.steer = st; input.pitch = pt;
}
$('mute').addEventListener('pointerdown', e => { e.stopPropagation(); audio.setMuted(!audio.muted); $('mX').style.display = audio.muted ? '' : 'none'; $('mWave').style.display = audio.muted ? 'none' : ''; sfx.click(); });

// ---------------- sim ----------------
const fwd = new THREE.Vector3();
function nearestPath(x, z) {
  let best = 0, bd = 1e9;
  T.paths.forEach((p, i) => { const px = pathX(T, i, z); if (!isNaN(px) && Math.abs(x - px) < bd) { bd = Math.abs(x - px); best = i; } });
  return { i: best, d: bd };
}
function gorgeAhead(z) { return T.gorges.find(Gz => z > Gz.zf - 2 && z < Gz.z + 70) || null; }
function jumpFor(Gz) { return T.jumps.find(J => J.G === Gz) || null; }
function surfaceSlope(x, z, yaw) {
  const fx_ = -Math.sin(yaw), fz = -Math.cos(yaw);
  const a = ground(T, x + fx_ * 0.6, z + fz * 0.6).y, b = ground(T, x - fx_ * 0.6, z - fz * 0.6).y;
  return Math.atan2(a - b, 1.2);
}

function step(h) {
  const s = S;
  if (s.state === 'drive' || s.state === 'air') s.time += h;
  if (s.boost > 0) s.boost = Math.max(0, s.boost - h / 4.5);
  if (s.state === 'drive') {
    // speed
    const np = nearestPath(s.x, s.z), slow = T.paths[np.i].slow;
    s.offroad = clamp((np.d - 4.2) / 3, 0, 1);
    let vmax = (slow ? 13 : 22) * (1 - s.offroad * 0.4) + s.boost * 6;
    if (s.z < T.finishZ) vmax = 0;
    s.v += clamp(vmax - s.v, -9 * h, 7 * h);
    // steering + gentle lane assist
    const st = input.steer;
    let yawRate = -st * 1.55 * Math.min(1, s.v / 8);
    if (Math.abs(st) < 0.08) {
      const tz = s.z - 13, tx = pathX(T, np.i, tz);
      if (!isNaN(tx)) { const want = Math.atan2(-(tx - s.x), 13); yawRate += clamp(want - s.yaw, -0.6, 0.6) * 2.2; }
    }
    s.yaw += yawRate * h; s.yaw = clamp(s.yaw, -1.2, 1.2);
    s.steerVis = damp(s.steerVis, st, 10, h);
    fwd.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
    let nx = s.x + fwd.x * s.v * h, nz = s.z + fwd.z * s.v * h;
    // canyon walls
    const wr = wallOff(T, nz, 1) - 1.2, wl = -wallOff(T, nz, -1) + 1.2;
    if (nx > wr) { nx = wr; s.v *= 0.97; s.yaw += 0.6 * h; } else if (nx < wl) { nx = wl; s.v *= 0.97; s.yaw -= 0.6 * h; }
    const gq = ground(T, nx, nz), sy = gq.y;
    if (sy < s.y - 0.25) {
      // left the ground (ramp lip, cliff edge, deck side)
      s.air = true; s.state = 'air'; s.airT = 0;
      s.vx = fwd.x * s.v; s.vz = fwd.z * s.v; s.vy = s.w;
      const Gz = gorgeAhead(nz); s.jump = Gz ? jumpFor(Gz) : null;
      s.omega = s.jump ? s.jump.omega : -0.5;
      input.y0 = input.y; // pitch input starts neutral at take-off
      if (s.vy > 3) sfx.launch();
      if (G.ti === 0 && !s.hinted.pitch) { s.hinted.pitch = 1; hint('Drag up / down to level the truck!', 'v', 2.4); }
      if ((G.ti === 2 || G.ti === 4) && s.jump && s.jump.land.w < 6 && !s.hinted.aim) { s.hinted.aim = 1; hint('Drag sideways to aim for the bridge', 'h', 2.2); }
      s.x = nx; s.z = nz;
    } else {
      s.w = (sy - s.y) / h; s.x = nx; s.z = nz; s.y = sy;
      s.pitch = damp(s.pitch, surfaceSlope(s.x, s.z, s.yaw), 18, h);
    }
    s.roll = damp(s.roll, -s.steerVis * Math.min(1, s.v / 20) * 0.07, 6, h);
    if (s.z < T.finishZ && s.state === 'drive' && !s.finished) finish();
  } else if (s.state === 'air') {
    s.airT += h;
    const Gz = inGorge(T, s.x, s.z) || gorgeAhead(s.z);
    s.vx += (windAt(Gz, clock) + input.steer * 3.4) * h;
    s.vy -= 14 * h;
    const target = s.omega + input.pitch * 1.25;
    s.w2 = damp(s.w2 ?? s.omega, target, 7, h);
    s.pitch += s.w2 * h;
    s.roll = damp(s.roll, -input.steer * 0.12, 4, h);
    s.yaw = damp(s.yaw, Math.atan2(-s.vx, -s.vz), 1.2, h);
    s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h;
    const gq = ground(T, s.x, s.z);
    if (gq.y > G_FLOOR + 1 && s.y < gq.y - 1.0) { s.vz = -s.vz * 0.3; s.vx *= 0.3; fall(); }
    else if (s.y <= gq.y && gq.y > G_FLOOR + 1) land(gq);
    else if (s.y < -5) fall();
  } else if (s.state === 'crash') {
    s.timer -= h; s.tumble += h * 7;
    s.x += s.vx * h; s.z += s.vz * h; s.vx *= Math.exp(-3 * h); s.vz *= Math.exp(-3 * h);
    const gq = ground(T, s.x, s.z); s.y = Math.max(gq.y, s.y - 6 * h);
    if (gq.y < -5) { fall(); return; }
    if (s.timer <= 0) { s.state = 'drive'; s.tumble = 0; s.v = 7; s.pitch = 0; s.roll = 0; s.yaw = 0; s.x = pathX(T, nearestPath(s.x, s.z).i, s.z) || s.x; s.y = ground(T, s.x, s.z).y; }
  } else if (s.state === 'fall') {
    s.timer -= h; s.vy -= 14 * h; s.y += s.vy * h; s.x += s.vx * h * 0.6; s.z += s.vz * h * 0.6; s.tumble += h * 3;
    if (s.timer <= 0) respawn();
  } else if (s.state === 'finish') {
    s.v = Math.max(0, s.v - 10 * h); fwd.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
    s.x += fwd.x * s.v * h; s.z += fwd.z * s.v * h; s.y = ground(T, s.x, s.z).y;
    s.timer -= h; if (s.timer <= 0 && !s.carded) { s.carded = true; showResult(); }
  }
}

function land(gq) {
  const s = S, slope = surfaceSlope(s.x, s.z, s.yaw), err = Math.abs(s.pitch - slope) * 180 / Math.PI;
  const vh = Math.hypot(s.vx, s.vz), impact = Math.abs(s.vy);
  s.y = gq.y; s.air = false; s.w2 = undefined;
  let g;
  if (err < 11) g = 'Perfect'; else if (err < 21) g = 'Good'; else if (err < 36) g = 'Rough'; else g = 'Crash';
  const big = s.airT > 0.6;
  if (!big && g !== 'Crash') g = null; // small hop off a deck edge: no grade
  s.yaw = Math.atan2(-s.vx, -s.vz);
  const p = { x: s.x, y: s.y, z: s.z };
  for (let i = 0; i < (big ? 16 : 5); i++) fx.puff(p, { spread: 2.4, size: 1.3, life: 1.3, a: 0.55, up: 1.6, grow: 3 });
  if (g === 'Crash') {
    s.state = 'crash'; s.timer = 1.6; s.vx *= 0.5; s.vz *= 0.5; s.v = 0; s.landings.push('Crash');
    sfx.crash(); shake(0.9); grade('Crash!', `${Math.round(err)}° off`, '#ffb199');
    for (let i = 0; i < 10; i++) fx.puff(p, { spread: 3.5, size: 1.8, life: 1.8, a: 0.6, up: 2.2, grow: 3 });
    return;
  }
  s.state = 'drive';
  s.suspV = -Math.min(2.4, impact * 0.16);
  if (g === 'Perfect') { s.v = Math.min(28, vh + 4); s.boost = 1; sfx.perfect(); sfx.boost(); grade('Perfect!', 'BOOST', '#7ff0dd'); shake(0.35); }
  else if (g === 'Good') { s.v = vh * 0.92; sfx.good(); grade('Good', `${Math.round(err)}° off`, '#e9ffb0'); shake(0.45); }
  else if (g === 'Rough') { s.v = vh * 0.55; s.boost = 0; sfx.rough(); grade('Rough', 'speed lost', '#ffd18a'); shake(0.7); }
  else s.v = vh;
  if (g) s.landings.push(g);
  sfx.land(big ? 1 : 0.4);
  s.pitch = slope;
}
function fall() {
  const s = S; if (s.state === 'fall') return;
  s.state = 'fall'; s.timer = 2.0; s.air = true; s.falls++; s.lives--; updateLives();
  s.fallCam = camPos.clone(); s.landings.push('Fell');
  if (s.vy > -2) s.vy = -2;
  sfx.fall(); grade('Fell!', s.lives > 0 ? `${s.lives} ${s.lives === 1 ? 'truck' : 'trucks'} left` : 'no trucks left', '#ffb199');
  s.fellG = inGorge(T, s.x, s.z) || gorgeAhead(s.z);
}
function respawn() {
  const s = S;
  if (s.lives <= 0) { s.state = 'over'; showFail(); return; }
  const J = s.fellG ? jumpFor(s.fellG) : null;
  const z = J ? J.respawnZ : (s.fellG ? s.fellG.z + 45 : s.z + 40);
  Object.assign(s, { z, x: pathX(T, 0, z), yaw: 0, v: 13, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, air: false, state: 'drive', tumble: 0, boost: 0, w: 0 });
  s.y = ground(T, s.x, s.z).y; fx.clear(); snapCamera();
  const f = $('fade'); f.style.opacity = 0.8; setTimeout(() => (f.style.opacity = 0), 60);
}
function finish() {
  const s = S; s.finished = true; s.state = 'finish'; s.timer = 1.4; s.carded = false;
  sfx.win(); grade('Finish!', fmt(s.time), '#fff');
}

// ---------------- result / ending cards ----------------
function starsFor(r) { return 1 + (r.time <= T.def.par ? 1 : 0) + (r.falls === 0 && !r.landings.some(l => l === 'Crash' || l === 'Rough') ? 1 : 0); }
function badges(list) { return list.map(l => `<span class="lb ${{ Perfect: 'p', Good: 'g', Rough: 'r', Crash: 'c', Fell: 'f' }[l]}">${l.toUpperCase()}</span>`).join(''); }
function setStars(n) { [...$('stars').children].forEach((e, i) => { e.classList.toggle('on', i < n); if (i < n) setTimeout(() => sfx.star(i), 300 + i * 180); }); }
let cardAction = null;
function showCard({ tag, title, sub, stars, stats, lands, table, btn, fail, action }) {
  const c = $('card'); c.classList.toggle('fail', !!fail);
  $('cTag').textContent = tag; $('cTitle').textContent = title; $('cSub').textContent = sub;
  $('stars').style.display = stars == null ? 'none' : ''; if (stars != null) setStars(stars);
  $('stats').innerHTML = stats || ''; $('lands').innerHTML = lands || '';
  const tb = $('tbl'); tb.style.display = table ? 'table' : 'none'; tb.innerHTML = table || '';
  $('cBtnT').textContent = btn;
  $('cBtn').querySelector('svg')?.remove();
  if (/again|retry/i.test(btn)) $('cBtn').insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>');
  cardAction = action; c.classList.add('show');
}
function hideCard() { $('card').classList.remove('show'); cardAction = null; }
$('cBtn').addEventListener('click', () => { if (!cardAction) return; sfx.click(); const a = cardAction; hideCard(); a(); });
function showResult() {
  const s = S, r = { name: T.def.name, time: s.time, landings: s.landings.slice(), falls: s.falls };
  r.stars = starsFor(r); G.results[G.ti] = r;
  const last = G.ti === TRACKS.length - 1;
  if (!last) {
    showCard({ tag: `TRACK ${G.ti + 1} CLEARED`, title: T.def.name, sub: r.time <= T.def.par ? 'Under par time!' : `Par ${fmt(T.def.par)}: land clean and go faster`,
      stars: r.stars, stats: `<span>⏱ ${fmt(r.time)}</span><span>Falls ${r.falls}</span>`, lands: badges(r.landings), btn: 'Next Track', action: () => loadTrack(G.ti + 1) });
  } else {
    const total = G.results.reduce((a, b) => a + (b ? b.time : 0), 0), st = G.results.reduce((a, b) => a + (b ? b.stars : 0), 0);
    const perf = G.results.reduce((a, b) => a + (b ? b.landings.filter(l => l === 'Perfect').length : 0), 0);
    const rows = G.results.map((x, i) => `<tr><td>${i + 1}. ${x.name}</td><td>${fmt(x.time)}</td><td>${x.landings.filter(l => l === 'Perfect').length}★P</td><td>${'★'.repeat(x.stars)}${'☆'.repeat(3 - x.stars)}</td></tr>`).join('');
    showCard({ tag: 'ALL 5 TRACKS', title: st >= 12 ? 'Canyon Legend' : 'Canyon Champion', sub: `${st}/15 stars · ${perf} perfect landings`, stars: Math.max(1, Math.round(st / 5)),
      stats: `<span>Total ⏱ ${fmt(total)}</span>`, table: rows, btn: 'Play Again', action: () => { G.results = []; loadTrack(0); } });
    sfx.win();
  }
}
function showFail() {
  const s = S; sfx.fail();
  showCard({ tag: `TRACK ${G.ti + 1} · ${T.def.name.toUpperCase()}`, title: 'Wrecked', sub: 'You fell into the canyon 3 times', stars: 0,
    stats: `<span>⏱ ${fmt(s.time)}</span><span>Progress ${Math.round(clamp(s.z / T.finishZ, 0, 1) * 100)}%</span>`, lands: badges(s.landings), btn: 'Retry', fail: true, action: () => loadTrack(G.ti) });
}

// ---------------- visuals per frame ----------------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tv = new THREE.Vector3(), tl = new THREE.Vector3();
let camYaw = 0, fovNow = 58;
function camRig() {
  const port = aspect < 1, tall = aspect < 0.62;
  return { back: tall ? 12.0 : port ? 11.0 : 12.5, up: tall ? 8.0 : port ? 6.6 : 6.2, ahead: 34, lookY: tall ? -3.6 : port ? -2.4 : -0.6, fov: tall ? 58 : port ? 54 : 50 };
}
function camGoal(out, look) {
  const r = camRig(), s = S;
  const fx_ = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  // camera rises as the truck nears a ramp lip so the drop opens up below, and stays up in the air
  let near = 0; for (const J of T.jumps) { const d = s.z - J.ramps[0].z1; if (d > -2 && d < 70) near = Math.max(near, 1 - Math.max(0, d - 18) / 45); }
  const lift = (s.state === 'air' ? Math.min(7, 5.5 + s.airT * 1.5) : 7.0 * near * near);
  const by = s.state === 'air' ? Math.max(0, s.y) * 0.6 : s.y;
  const bk = r.back + lift * 0.5;
  out.set(s.x - fx_ * bk, by + r.up + lift, s.z - fz * bk);
  look.set(s.x + fx_ * r.ahead, by + r.lookY - lift * 0.75, s.z + fz * r.ahead);
}
function snapCamera() { camYaw = S.yaw; camGoal(camPos, camLook); }
function updateCamera(dt) {
  const s = S, r = camRig();
  if (s.state === 'fall' || (s.state === 'over')) {
    camPos.lerp(s.fallCam || camPos, 0.1);
    camLook.x = damp(camLook.x, s.x, 5, dt); camLook.y = damp(camLook.y, s.y, 5, dt); camLook.z = damp(camLook.z, s.z, 5, dt);
  } else {
    camYaw = damp(camYaw, s.yaw * 0.7, 3, dt);
    camGoal(tv, tl);
    const k = 6;
    camPos.x = damp(camPos.x, tv.x, k, dt); camPos.y = damp(camPos.y, tv.y, 4, dt); camPos.z = damp(camPos.z, tv.z, 9, dt);
    camLook.x = damp(camLook.x, tl.x, k, dt); camLook.y = damp(camLook.y, tl.y, 4, dt); camLook.z = damp(camLook.z, tl.z, 9, dt);
  }
  camera.position.copy(camPos);
  if (shakeAmp > 0.003) camera.position.add(tv.set((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp * 0.4));
  shakeAmp *= Math.exp(-7 * dt);
  camera.lookAt(camLook);
  const want = r.fov + clamp((s.v - 14) * 0.45, 0, 6) + s.boost * 6 + (s.state === 'air' ? 3 : 0);
  fovNow = damp(fovNow, want, 3, dt); camera.fov = fovNow; camera.updateProjectionMatrix();
  // shadows follow the truck
  tv.set(s.x - Math.sin(camYaw) * 14, Math.max(s.y, 0), s.z - Math.cos(camYaw) * 14);
  sun.target.position.copy(tv); sun.position.copy(tv).addScaledVector(SUN_DIR, 160);
  fill.target.position.copy(tv); fill.position.copy(tv).add(tl.set(60, 40, -30));
}
const shake = a => (shakeAmp = Math.max(shakeAmp, a));

let dustT = 0;
function updateTruck(dt) {
  const s = S, B = TU.body;
  truck.position.set(s.x, s.y, s.z);
  truck.rotation.order = 'YXZ';
  truck.rotation.y = s.yaw;
  truck.rotation.x = s.pitch + (s.state === 'crash' ? Math.sin(s.tumble) * 0.5 : 0) + (s.state === 'fall' ? -s.tumble * 0.6 : 0);
  truck.rotation.z = s.roll + (s.state === 'crash' ? s.tumble * 0.9 : 0) + (s.state === 'fall' ? s.tumble * 0.3 : 0);
  // suspension spring (body vs wheels)
  const target = s.state === 'air' ? 0.13 : 0;
  s.suspV += (-(s.susp - target) * 140 - s.suspV * 13) * dt;
  s.susp = clamp(s.susp + s.suspV * dt, -0.18, 0.16);
  B.position.y = s.susp + (s.state === 'drive' ? Math.sin(clock * 31) * 0.006 * Math.min(1, s.v / 15) * (1 + s.offroad * 3) : 0);
  B.rotation.x = (s.state === 'drive' ? -s.boost * 0.03 : 0);
  for (const c of TU.coils) c.g.scale.y = 1 + (B.position.y * c.ay) / c.L;
  const spin = (s.state === 'air' ? Math.hypot(s.vx, s.vz) : s.v) * dt / DIM.R;
  for (const wd of TU.wheels) { wd.w.rotation.x -= spin; if (wd.front) wd.pivot.rotation.y = -s.steerVis * 0.42; }
  // contact shadows fade with height above ground
  const gy = ground(T, s.x, s.z).y, hgt = s.y - gy;
  truck.children.forEach(c => { if (c.isMesh && c.material.map && c.geometry.type === 'PlaneGeometry') { c.material.opacity = clamp(0.6 - Math.max(0, hgt) * 0.12, 0, 0.6); c.visible = hgt < 6; } });
  // tyre roost
  if (s.state === 'drive' && s.v > 3) {
    dustT -= dt * (s.v / 22) * (1 + s.offroad * 1.5 + s.boost);
    if (dustT <= 0) {
      dustT = 0.05;
      for (const sx of [-1, 1]) { tv.set(sx * DIM.track, 0.25, -DIM.axR + 0.3).applyEuler(truck.rotation).add(truck.position); fx.puff(tv, { spread: 0.5, size: 0.7 + s.offroad * 0.4, life: 1.1, a: 0.32 + s.offroad * 0.2, up: 0.7, grow: 3.2, vel: tl.set(Math.sin(s.yaw) * 2, 0.4, Math.cos(s.yaw) * 2) }); }
    }
  }
}
// pitch gauge
const gctx = $('gauge').getContext('2d');
function drawGauge() {
  const s = S, show = s.state === 'air' && s.airT > 0.1 && s.jump;
  $('gauge').classList.toggle('show', !!show);
  if (!show) return;
  const c = gctx, W2 = 236, R = 100, tgt = Math.atan(-(s.jump.land.h0 - s.jump.land.h1) / s.jump.land.L);
  const err = Math.abs(s.pitch - tgt) * 180 / Math.PI, col = err < 11 ? '#5ff0d6' : err < 21 ? '#d9f57a' : err < 36 ? '#ffc56a' : '#ff7b5c';
  c.clearRect(0, 0, W2, W2);
  c.fillStyle = 'rgba(32,20,12,.72)'; c.beginPath(); c.arc(118, 118, R + 12, 0, 7); c.fill();
  c.lineWidth = 6; c.strokeStyle = col; c.beginPath(); c.arc(118, 118, R + 6, 0, 7); c.stroke();
  // perfect zone wedge
  c.fillStyle = 'rgba(95,240,214,.28)'; c.beginPath(); c.moveTo(118, 118); c.arc(118, 118, R, -tgt - 0.19 + Math.PI, -tgt + 0.19 + Math.PI); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(118, 118); c.arc(118, 118, R, -tgt - 0.19, -tgt + 0.19); c.closePath(); c.fill();
  c.save(); c.translate(118, 118); c.rotate(tgt); c.strokeStyle = '#5ff0d6'; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(-R, 0); c.lineTo(R, 0); c.stroke(); c.restore();
  // truck silhouette (side view, nose to the right)
  c.save(); c.translate(118, 118); c.rotate(-s.pitch);
  c.fillStyle = '#2a9d8f'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([]);
  c.beginPath(); c.moveTo(-62, 6); c.lineTo(66, 6); c.lineTo(66, -10); c.lineTo(30, -14); c.lineTo(14, -34); c.lineTo(-18, -34); c.lineTo(-22, -14); c.lineTo(-62, -14); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#1a1a1a'; for (const x of [-40, 42]) { c.beginPath(); c.arc(x, 10, 15, 0, 7); c.fill(); c.strokeStyle = '#b48a4e'; c.lineWidth = 3; c.stroke(); }
  c.restore();
  c.fillStyle = '#fff'; c.font = '900 22px "Arial Black", Impact, sans-serif'; c.textAlign = 'center';
  c.fillText(err < 11 ? 'LEVEL!' : s.pitch > tgt ? 'NOSE DOWN' : 'NOSE UP', 118, 214);
}

// ---------------- main loop ----------------
loadTrack(0);
let acc = 0, lastNow = performance.now(), slowN = 0, lookFrames = 0, ready = false;
// compile shaders off the main thread where the driver allows it, before the first heavy frame
snapCamera(); camera.position.copy(camPos); camera.lookAt(camLook);
// first heavy frame waits a moment after load so the page is responsive right away
addEventListener('load', () => setTimeout(() => (ready = true), 2500));
startLoop((rdt, rt) => {
  const now = performance.now(), real = now - lastNow; lastNow = now;
  if (!ready) return;
  if (!lookMode && !lowRes && RS === 1) { slowN = real > 160 ? slowN + 1 : Math.max(0, slowN - 1); if (slowN >= 4) { lowRes = true; renderer.setPixelRatio(1); } }
  if (lookMode) { if (lookFrames <= 0) return; lookFrames--; }
  const dt = rdt * TS;
  if (!lookMode) {
    readInput();
    clock += dt; acc += dt;
    const H = 1 / 120; let n = 0;
    while (acc >= H && n < 60) { step(H); acc -= H; n++; }
    if (n >= 60) acc = 0;
  }
  updateTruck(Math.min(dt, 0.1));
  fx.update(dt);
  animateTrack(W.anim, clock, Gz => windAt(Gz, clock));
  if (!lookMode) updateCamera(Math.min(dt, 0.1));
  // HUD
  const s = S;
  $('time').textContent = fmt(s.time);
  $('bar').firstElementChild.style.width = (clamp(s.z / T.finishZ, 0, 1) * 100) + '%';
  $('spdN').textContent = Math.round((s.state === 'air' ? Math.hypot(s.vx, s.vz) : s.v) * 3.6);
  $('boost').classList.toggle('on', s.boost > 0.05);
  const Gw = gorgeAhead(s.z), w = Gw && Gw.wind ? windAt(Gw, clock) : 0;
  const wEl = $('wind'); wEl.classList.toggle('show', !!w && s.z < Gw.z + 60 && s.state !== 'over');
  if (w) wEl.textContent = w > 0 ? `WIND ${'›'.repeat(Math.round(Math.abs(w) / 2))}  blows right` : `blows left  ${'‹'.repeat(Math.round(Math.abs(w) / 2))} WIND`;
  // contextual tips
  if (G.ti === 1 && s.state === 'drive' && s.z < -160 && s.z > -175 && !s.hinted.det) { s.hinted.det = 1; hint(s.v >= 24 ? 'BOOSTED! Go for the big gap' : 'Too slow for the gap: side road ←', s.v >= 24 ? null : 'h', 2.4); }
  if (G.ti === 3 && s.state === 'drive' && !s.hinted.w1 && s.z < -60) { s.hinted.w1 = 1; hint('Wind pushes you sideways: take the upwind ramp', 'h', 2.8); }
  const lines = $('lines'), li = clamp((s.v - 18) / 10, 0, 1) * 0.6 + s.boost * 0.4;
  lines.style.opacity = s.state === 'drive' || s.state === 'air' ? li : 0;
  lines.style.transform = `scale(${1 + Math.sin(rt * 40) * 0.02})`;
  drawGauge();
  setEngine(['drive', 'air', 'finish'].includes(s.state) && !lookMode, s.v, s.state === 'air', s.offroad, w);
  if (hintT > 0) { hintT -= rdt; if (hintT <= 0) hint(null); }
  if (gradeT > 0) { gradeT -= rdt; if (gradeT <= 0) $('grade').classList.remove('show'); }
  if (lookMode || RS === 1 || (window.__frames || 0) % RS === 0 || window.__forceDraw) { renderer.render(scene, camera); window.__forceDraw = false; }
  window.__frames = (window.__frames || 0) + 1;
});

// ---------------- read-only state for tests ----------------
window.__game = {
  get track() { return G.ti; }, get state() { return S.state; }, get z() { return S.z; }, get x() { return S.x; }, get y() { return S.y; },
  get v() { return S.v; }, get pitch() { return S.pitch; }, get lives() { return S.lives; }, get time() { return S.time; }, get boost() { return S.boost; },
  get landings() { return S.landings.slice(); }, get airT() { return S.airT; }, get finishZ() { return T.finishZ; },
  get target() { return S.jump ? Math.atan(-(S.jump.land.h0 - S.jump.land.h1) / S.jump.land.L) : 0; },
  get landX() { return S.jump ? S.jump.land.x : 0; }, get vx() { return S.vx; }, get yaw() { return S.yaw; }, get omega() { return S.omega || 0; },
  get pathXs() { return T.paths.map((p, i) => [-40, -100, -150, -200, -260, -320, -400, -500].map(z => { const v = pathX(T, i, z); return isNaN(v) ? null : +v.toFixed(1); })); },
  get wind() { const g = gorgeAhead(S.z); return g && g.wind ? Math.sign(g.wind.dir) : 0; },
  pathX(i, z) { const v = pathX(T, i, z); return isNaN(v) ? null : v; }, get paths() { return T.paths.length; },
  get gorges() { return T.gorges.map(g => ({ z: g.z, zf: g.zf })); },
  get lowRes() { return lowRes; },
  get card() { return $('card').classList.contains('show') ? $('cTitle').textContent : null; },
  cardButton() { const r = $('cBtn').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; },
  get results() { return G.results.map(r => r && { stars: r.stars, time: r.time, landings: r.landings, falls: r.falls }); },
  set ts(v) { TS = v; },
  skip(n) { G.results = G.results.slice(0, n); loadTrack(n); },
  // static look-dev framing on track 1, gameplay chase camera before the first ramp
  look(v) {
    lookMode = v; lookFrames = 2; lowRes = false; renderer.setPixelRatio(Math.min(3, Math.max(2, devicePixelRatio || 1))); loadTrack(0); hint(null); $('hint').style.display = $('hand').style.display = 'none';
    const z = -124; Object.assign(S, { z, x: 0, y: ground(T, 0, z).y, yaw: 0, v: 20, state: 'drive' });
    if (v === 'chase') { snapCamera(); camera.position.copy(camPos); camera.lookAt(camLook); camera.fov = camRig().fov; }
    else { S.z = 5.5; S.y = ground(T, 0, 5.5).y; const port = aspect < 1; camera.fov = port ? 39 : 26; camera.position.set(port ? -6.6 : -6.2, (port ? 2.5 : 2.1) + S.y, 5.5 + (port ? -14.6 : -12.4)); camera.lookAt(port ? 0.05 : -0.2, 1.1 + S.y, 4.9); }
    camera.updateProjectionMatrix();
    tv.set(S.x, 0, S.z - 14); sun.target.position.copy(tv); sun.position.copy(tv).addScaledVector(SUN_DIR, 160);
  }
};
