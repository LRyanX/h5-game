// Smash Path - Hulk smashes leaning towers so they fall into bridges. 5 missions.
import * as THREE from 'three';
import { makeRenderer, startLoop, studioEnv, skyGradient, contactShadow, audio, damp } from '../../kit/kit.js';
import { makeHulk } from './hulk.js';
import { worldMats, buildScenery, parseLevel, buildLevel, dressStart, cellPos, S, GROUND_Y } from './world.js';
import { LEVELS } from './levels.js';
import { makeFX } from './fx.js';
import { sfx, setRumble, startMusic } from './sound.js';

let TS = +(new URLSearchParams(location.search).get('ts')) || 1; // test-only speed-up
const $ = id => document.getElementById(id);

// ---------------- renderer / scene / light ----------------
const canvas = $('cv');
const renderer = makeRenderer(canvas);
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
scene.background = skyGradient(['#46659a', '#9aaabb', '#efc48e', '#e2a46c']);
scene.fog = new THREE.Fog('#d9b38c', 32, 120);
studioEnv(renderer, scene, { intensity: 0.4 });
scene.add(new THREE.HemisphereLight('#a9bfdc', '#5a4232', 0.32));
const sun = new THREE.DirectionalLight('#ffbf78', 3.6);
const SUN_DIR = new THREE.Vector3(14, 5.5, -10).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 80 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight('#b9d6ff', 2.0); scene.add(rim, rim.target);

const M = worldMats();
buildScenery(scene, M);
const fx = makeFX(scene, M);
startMusic();

const hulk = makeHulk();
scene.add(hulk);
const hcs = contactShadow(2.4, 1.8, 0.55); scene.add(hcs);
const rig = hulk.userData.rig;
const BASE = new Map();
for (const o of [rig.torso, rig.head, ...rig.arms.flatMap(a => [a.up, a.fore]), ...rig.legs.flatMap(l => [l.thigh, l.shin])]) BASE.set(o, o.rotation.clone());

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
let aspect = 1;
renderer.onFit((w, h) => { aspect = w / h; camera.aspect = aspect; camera.fov = aspect < 0.62 ? 56 : aspect < 1 ? 50 : 40; camera.updateProjectionMatrix(); });

// ---------------- game clock, waits, tweens ----------------
let clock = 0, freeze = 0, shakeAmp = 0;
let waits = [], tweens = [];
const wait = s => new Promise(r => waits.push({ t: clock + s, r }));
const tween = (dur, fn) => new Promise(r => { const tw = { t0: clock, dur, fn, r }; fn(0); tweens.push(tw); });
const shake = a => (shakeAmp = Math.max(shakeAmp, a));
const ease = k => 1 - Math.pow(1 - k, 3);

// ---------------- grid logic (pure) ----------------
const key = (x, z) => x + ',' + z;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WALK = new Set(['plat', 'goal', 'crack', 'bridge', 'stub']);
const wdir = (dx, dz) => new THREE.Vector3(dx, 0, -dz);

function absState() { const k = new Map(); for (const [kk, c] of L.data.cells) k.set(kk, c.kind); return { k, alive: L.data.towers.map(t => t.alive) }; }
const cloneState = s => ({ k: new Map(s.k), alive: s.alive.slice() });
function bfs(st, from) {
  const prev = new Map([[key(from.x, from.z), null]]), q = [from];
  while (q.length) {
    const c = q.shift();
    for (const [dx, dz] of DIRS) {
      const n = { x: c.x + dx, z: c.z + dz }, kk = key(n.x, n.z);
      if (prev.has(kk) || !WALK.has(st.k.get(kk))) continue;
      prev.set(kk, c); q.push(n);
    }
  }
  return prev;
}
function pathTo(prev, to) { const p = []; let c = to; while (c) { p.unshift(c); c = prev.get(key(c.x, c.z)); } return p; }
function optionsOf(st, reach) {
  const out = [];
  for (const t of L.data.towers) {
    if (!st.alive[t.id]) continue;
    for (const [dx, dz] of DIRS) { const mx = t.x - dx, mz = t.z - dz; if (reach.has(key(mx, mz))) out.push({ t, dx, dz, mx, mz }); }
  }
  return out;
}
// mutates st. Rules: void cells become bridge, roofs support it, a tower in the way is knocked out (fall stops there),
// steel shatters the whole falling tower (no bridge at all).
function fallResult(st, t, dx, dz) {
  st.k.set(key(t.x, t.z), 'stub'); st.alive[t.id] = false;
  const bridges = []; let stopAt = t.L + 1, knocked = null, steel = false;
  for (let k = 1; k <= t.L; k++) {
    const kk = key(t.x + dx * k, t.z + dz * k), kind = st.k.get(kk);
    if (kind === 'steel') { steel = true; stopAt = k; break; }
    if (kind === 'tower') { const o = L.data.towers.find(o => o.x === t.x + dx * k && o.z === t.z + dz * k); st.alive[o.id] = false; st.k.delete(kk); knocked = o; stopAt = k; break; }
    if (!kind) bridges.push(k);
  }
  if (steel) { bridges.length = 0; stopAt = 1; }
  for (const k of bridges) st.k.set(key(t.x + dx * k, t.z + dz * k), 'bridge');
  return { bridges, stopAt, knocked, steel };
}
function solvable(st, from, depth = 0) {
  const reach = bfs(st, from);
  if (reach.has(key(L.data.goal.x, L.data.goal.z))) return true;
  if (depth > 5) return false;
  for (const o of optionsOf(st, reach)) { const s2 = cloneState(st); fallResult(s2, o.t, o.dx, o.dz); if (solvable(s2, { x: o.mx, z: o.mz }, depth + 1)) return true; }
  return false;
}

// ---------------- markers (pooled) ----------------
const arrowShape = new THREE.Shape();
arrowShape.moveTo(0, 0.95); arrowShape.lineTo(0.75, 0.1); arrowShape.lineTo(0.32, 0.1); arrowShape.lineTo(0.32, -0.7); arrowShape.lineTo(-0.32, -0.7); arrowShape.lineTo(-0.32, 0.1); arrowShape.lineTo(-0.75, 0.1); arrowShape.closePath();
const ARROW = new THREE.ShapeGeometry(arrowShape), MRING = new THREE.RingGeometry(1.2, 1.42, 40), HITG = new THREE.CylinderGeometry(1.6, 1.6, 1.2, 12), GHOST = (() => { const a = S * 0.42, b = S * 0.34, sh = new THREE.Shape(); sh.moveTo(-a, -a); sh.lineTo(a, -a); sh.lineTo(a, a); sh.lineTo(-a, a); sh.closePath(); const h = new THREE.Path(); h.moveTo(-b, -b); h.lineTo(-b, b); h.lineTo(b, b); h.lineTo(b, -b); h.closePath(); sh.holes.push(h); return new THREE.ShapeGeometry(sh); })();
const markerPool = [];
for (let i = 0; i < 8; i++) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const a = new THREE.Mesh(ARROW, M.mark); a.rotation.x = -Math.PI / 2; a.position.set(0, 0.06, -0.6); a.renderOrder = 2; g.add(a);
  const r = new THREE.Mesh(MRING, M.mark); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; g.add(r);
  const hit = new THREE.Mesh(HITG, M.hit); hit.position.y = 0.5; g.add(hit);
  const ghosts = [];
  for (let k = 0; k < 3; k++) { const gm = new THREE.Mesh(GHOST, M.ghost); gm.rotation.x = -Math.PI / 2; gm.visible = false; scene.add(gm); ghosts.push(gm); }
  markerPool.push({ g, a, hit, ghosts, opt: null });
}
function hideMarkers() { for (const m of markerPool) { m.g.visible = false; m.opt = null; m.ghosts.forEach(x => (x.visible = false)); } }
function showMarkers() {
  hideMarkers();
  const st = absState(), reach = bfs(st, L.hulk);
  const opts = optionsOf(st, reach);
  opts.forEach((o, i) => {
    const m = markerPool[i]; if (!m) return;
    m.opt = o; m.g.visible = true; m.g.position.copy(cellPos(o.mx, o.mz));
    const w = wdir(o.dx, o.dz); m.g.rotation.y = Math.atan2(-w.x, -w.z);
    // ghost footprint of where the tower will land
    for (let k = 0; k < 3; k++) {
      const gm = m.ghosts[k];
      if (k >= o.t.L) { gm.visible = false; continue; }
      gm.visible = true; gm.position.copy(cellPos(o.t.x + o.dx * (k + 1), o.t.z + o.dz * (k + 1), 0.07));
    }
  });
  L.opts = opts;
}

// ---------------- HUD ----------------
let hintTimer = 0;
function hint(text, sec = 2.6) { const h = $('hint'); h.textContent = text; h.classList.add('show'); hintTimer = sec; }
function hideHint() { $('hint').classList.remove('show'); hintTimer = 0; }
let handTarget = null;
function setHand(v3) { handTarget = v3; $('hand').classList.toggle('show', !!v3); }
function banner(n, name) {
  $('bNum').textContent = 'MISSION ' + n; $('bName').textContent = name;
  const b = $('banner'); b.classList.add('show'); setTimeout(() => b.classList.remove('show'), 1500);
}
function hud() {
  $('mNum').textContent = `MISSION ${G.li + 1}/${LEVELS.length}`;
  $('mName').textContent = L.def.name; $('mGoal').textContent = L.def.goal;
  $('mGoal').classList.toggle('warn', !!L.def.crumble && L.def.crumble.mode === 'start');
  [...$('prog').children].forEach((el, i) => { el.className = i < G.li ? 'on' : i === G.li ? 'cur' : ''; });
}
$('mute').addEventListener('pointerdown', e => {
  e.stopPropagation(); audio.setMuted(!audio.muted);
  $('mWave').style.display = audio.muted ? 'none' : ''; $('mX').style.display = audio.muted ? '' : 'none';
});

// ---------------- game state ----------------
const G = { li: 0, results: [], token: 0, cardAction: null };
let L = null;
const hulkS = { mode: 'idle', t: 0, yaw: Math.PI, vals: {} };

function unloadLevel() {
  if (!L) return;
  scene.remove(L.root);
  for (const d of L.dispose) d.dispose();
  for (const d of L.debris) scene.remove(d.o);
}
function loadLevel(i) {
  unloadLevel();
  G.li = i; G.token++;
  waits = []; tweens = []; freeze = 0;
  fx.clear(); hideMarkers(); hideHint(); setHand(null); setRumble(false);
  $('card').classList.remove('show');
  const def = LEVELS[i], data = parseLevel(def);
  const root = buildLevel(M, def, data); scene.add(root);
  dressStart(M, root, cellPos(data.start.x, data.start.z));
  L = { def, data, root, hulk: { ...data.start }, time: 0, smashes: 0, busy: false, ended: false, path: [{ ...data.start }], opts: [],
    debris: [], dispose: [], crumbleOn: false, act: null, view: 'play', wobble: [], t0: clock };
  if (def.crumble && def.crumble.mode === 'start') {
    for (const [kk, c] of data.cells) if (c.kind === 'crack') c.at = def.crumble.rows[+kk.split(',')[1]];
    L.crumbleOn = true;
  }
  hulk.position.copy(cellPos(data.start.x, data.start.z)); hulk.rotation.set(0, Math.PI, 0); hulkS.yaw = Math.PI; hulk.visible = true;
  setMode('idle');
  hud(); banner(i + 1, def.name);
  showMarkers();
  snapCamera();
  if (i === 0) {
    const fwd = L.opts.find(o => o.dz === 1);
    if (fwd) setHand(cellPos(fwd.mx, fwd.mz, 0.4));
    hint('Tap an arrow: Hulk smashes from that side');
  } else if (i === 1) hint('A falling tower knocks out whatever it hits', 3.2);
  else if (i === 2) hint('Steel can\'t be smashed - it shatters towers', 3.2);
  else if (i === 3) hint('Hurry! The roof is crumbling', 3);
  else if (i === 4) hint('Cracked roof falls 6s after you step on it', 3.2);
}
function setMode(m) { hulkS.mode = m; hulkS.t = 0; }

// ---------------- actions ----------------
const ok = tok => tok === G.token && L && !L.ended;
async function walkPath(path, tok) {
  if (path.length > 1) setMode('walk');
  for (let i = 1; i < path.length; i++) {
    const a = cellPos(path[i - 1].x, path[i - 1].z), b = cellPos(path[i].x, path[i].z);
    hulkS.yaw = Math.atan2(b.x - a.x, b.z - a.z);
    await tween(0.24, k => { hulk.position.lerpVectors(a, b, k); hulk.position.y = Math.sin(k * Math.PI) * 0.14; });
    if (!ok(tok)) return false;
    L.hulk = { ...path[i] }; L.path.push({ ...path[i] }); sfx.step(); shake(0.04);
    fx.dust(cellPos(path[i].x, path[i].z, 0.05), 1, { radius: 0.4, size: 0.9, rise: 0.4, life: 0.8, out: 1 });
    stepOn(path[i]);
    if (!L.data.cells.get(key(path[i].x, path[i].z))) { hulkFall(); return false; }
  }
  setMode('idle');
  return true;
}
function stepOn(p) {
  const c = L.data.cells.get(key(p.x, p.z));
  const cr = L.def.crumble;
  if (c && c.kind === 'crack' && cr && cr.mode === 'step' && !L.crumbleOn) {
    for (const [, cc] of L.data.cells) if (cc.kind === 'crack') cc.at = clock - L.t0 + cr.delay;
    L.crumbleOn = true; hint('The roof is cracking - move fast!', 2.2); sfx.warn();
  }
}

async function doSmash(o) {
  const tok = G.token;
  L.busy = true; hideMarkers(); hideHint(); setHand(null); sfx.click();
  const st = absState(), prev = bfs(st, L.hulk);
  if (!(await walkPath(pathTo(prev, { x: o.mx, z: o.mz }), tok))) return;
  if (!ok(tok)) return;
  const t = o.t, w = wdir(o.dx, o.dz);
  const from = cellPos(o.mx, o.mz), tp = cellPos(t.x, t.z);
  hulkS.yaw = Math.atan2(w.x, w.z);
  L.smashes++;
  L.act = [cellPos(o.mx, o.mz, 1), cellPos(t.x, t.z, t.L * S * 0.8), cellPos(t.x + o.dx * t.L, t.z + o.dz * t.L)];
  setMode('crouch'); await wait(0.3); if (!ok(tok)) return;
  setMode('leap'); sfx.jump(); fx.dust(from, 3, { radius: 0.6, size: 1.4, rise: 0.6, life: 1, out: 2 });
  const hitP = tp.clone().addScaledVector(w, -(S / 2 + 0.95));
  await tween(0.34, k => { hulk.position.lerpVectors(from, hitP, ease(k)); hulk.position.y = Math.sin(k * Math.PI * 0.62) * 2.9; });
  if (!ok(tok)) return;
  // IMPACT
  setMode('punch'); sfx.punch(); sfx.crack(); shake(0.55); freeze = 0.09;
  // money shot: pull back + up to a 3/4 side view of tower, gap and far side
  L.phase = 'impact'; L.actDir = w.clone();
  L.act = [cellPos(o.mx, o.mz, 0), cellPos(o.mx, o.mz, 2.6), cellPos(t.x, t.z, 0), cellPos(t.x, t.z, t.L * S + 1.2),
    cellPos(t.x + o.dx * t.L, t.z + o.dz * t.L, 0), cellPos(t.x + o.dx * (t.L + 1), t.z + o.dz * (t.L + 1), 0)];
  const face = tp.clone().addScaledVector(w, -S / 2 + 0.1); face.y = 2.4;
  fx.chunks(face, 18, { dir: w, speed: 7, up: 2, floor: -40, size: 0.2 });
  fx.dust(face.clone().addScaledVector(tmpPerp.set(w.z, 0, -w.x), 1.6), 3, { radius: 0.4, size: 1.2, rise: 0.4, life: 1.1, out: 2 });
  L.wobble.push({ t, until: clock + 0.45, w });
  await wait(0.14); if (!ok(tok)) return;
  setMode('fall');
  const hy = hulk.position.y;
  await tween(0.32, k => { hulk.position.lerpVectors(hitP, from, ease(k)); hulk.position.y = hy * (1 - k * k) + Math.sin(k * Math.PI) * 0.4; });
  if (!ok(tok)) return;
  setMode('land'); sfx.land(); shake(0.25); fx.dust(from, 4, { radius: 0.8, size: 1.6, rise: 0.5, life: 1.1, out: 2.6 });
  // topple
  const res = fallResult(st, t, o.dx, o.dz);
  await topple(t, o, res, tok);
  if (!ok(tok)) return;
  setMode('idle');
  // commit to real grid
  const stubC = L.data.cells.get(key(t.x, t.z)); stubC.kind = 'stub';
  t.alive = false;
  res.bridges.forEach(k => L.data.cells.set(key(t.x + o.dx * k, t.z + o.dz * k), { kind: 'bridge', obj: t.segs[k - 1] }));
  if (res.knocked) { res.knocked.alive = false; L.data.cells.delete(key(res.knocked.x, res.knocked.z)); }
  L.act = null; L.actDir = null; L.phase = null;
  await afterChange(tok);
}

async function topple(t, o, res, tok) {
  const w = wdir(o.dx, o.dz), axis = new THREE.Vector3(w.z, 0, -w.x);
  const pivot = new THREE.Group(); pivot.position.copy(cellPos(t.x, t.z)).addScaledVector(w, S / 2 - 0.08); L.root.add(pivot);
  pivot.attach(t.upper);
  sfx.creak(); L.phase = 'toppling'; L.tip = 0;
  fx.chunks(cellPos(t.x, t.z, 0.3), 10, { dir: w, speed: 3, up: 3, floor: -40, size: 0.16, spread: 1.4 });
  fx.dust(cellPos(t.x, t.z, 0.2).addScaledVector(w, S * 0.6), 4, { radius: 1.2, size: 1.8, rise: 0.6, life: 1.4, out: 2 });
  fx.dust(cellPos(t.x, t.z, 0.2).addScaledVector(w, -S * 0.6), 3, { radius: 1.2, size: 1.6, rise: 0.6, life: 1.4, out: 2 });
  const H = t.L * S;
  // contact angle with an obstacle (steel / tower) - the falling tower breaks there
  let endA = Math.PI / 2, contactA = null;
  if (res.steel || res.knocked) {
    const k = res.steel ? res.stopAt : res.stopAt;
    contactA = Math.asin(Math.min(1, ((k - 1) * S + 0.25) / Math.max(1, H - 1.2)));
    if (res.steel) endA = Math.max(0.12, contactA);
  }
  const q = new THREE.Quaternion();
  let knockStarted = false;
  const dur = res.steel ? 0.35 + endA * 0.6 : 1.05;
  await tween(dur, k => {
    const a = Math.min(endA, endA * (0.08 * k + 0.92 * k * k));
    q.setFromAxisAngle(axis, a); pivot.quaternion.copy(q); L.tip = a / endA;
    if (res.knocked && !knockStarted && contactA !== null && a >= contactA) { knockStarted = true; knockOut(res.knocked, w); }
  });
  if (!ok(tok)) return;
  if (res.knocked && !knockStarted) knockOut(res.knocked, w);
  if (res.steel) {
    // shattered against steel: every floor breaks off into the void
    sfx.clang(); sfx.crash(0.8); shake(0.7); freeze = 0.06;
    const hitPt = cellPos(t.x + o.dx, t.z + o.dz, 3);
    fx.chunks(hitPt, 22, { dir: w.clone().negate(), speed: 6, up: 3, floor: -40, size: 0.22, spread: 1.2 });
    fx.dust(hitPt, 8, { radius: 1.5, size: 2.6, rise: 0.3, life: 1.6, out: 3 });
    t.segs.forEach((s, i) => breakOff(s, w, i));
    hint('Steel shattered the tower!', 2);
    return;
  }
  // LANDED
  L.phase = 'landed';
  sfx.crash(1); shake(1.0); freeze = 0.07;
  for (let k = 1; k <= t.L; k++) {
    const p = cellPos(t.x + o.dx * k, t.z + o.dz * k, -0.2);
    if (k < res.stopAt) {
      fx.dust(p, 4, { radius: 1.6, size: 2.6, rise: 0.9, life: 1.8, out: 3.4 });
      fx.chunks(p, 6, { speed: 4, up: 4, floor: -40, size: 0.18, spread: 1.5 });
    }
  }
  fx.ring(cellPos(t.x + o.dx, t.z + o.dz, 0), 6);
  // small bounce
  await tween(0.22, k => { q.setFromAxisAngle(axis, Math.PI / 2 - Math.sin(k * Math.PI) * 0.035); pivot.quaternion.copy(q); });
  // floors beyond an obstacle break off
  for (let k = res.stopAt; k <= t.L; k++) breakOff(t.segs[k - 1], w, k);
}
function breakOff(seg, w, i) {
  scene.attach(seg);
  L.debris.push({ o: seg, v: new THREE.Vector3(w.x * (1 + i), 2, w.z * (1 + i)), spin: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(2.5) });
  fx.chunks(new THREE.Vector3().setFromMatrixPosition(seg.matrixWorld), 6, { speed: 4, up: 2, floor: -40, size: 0.2, spread: 1.4 });
}
function knockOut(o2, w) {
  sfx.crash(0.8); shake(0.6);
  L.debris.push({ o: o2.obj, v: new THREE.Vector3(w.x * 2, 0, w.z * 2), spin: new THREE.Vector3(w.z, 0, -w.x).multiplyScalar(0.9), attach: false });
  const p = cellPos(o2.x, o2.z, 3);
  fx.chunks(p, 16, { dir: w, speed: 6, up: 3, floor: -40, size: 0.22, spread: 1.4 });
  fx.dust(p, 6, { radius: 1.5, size: 2.6, rise: 0.4, life: 1.6, out: 3 });
}

async function afterChange(tok) {
  if (!ok(tok)) return;
  const st = absState(), reach = bfs(st, L.hulk), gk = key(L.data.goal.x, L.data.goal.z);
  if (reach.has(gk)) {
    await wait(0.25); if (!ok(tok)) return;
    const done = await walkPath(pathTo(reach, L.data.goal), tok);
    if (done && ok(tok)) win(tok);
    return;
  }
  if (!solvable(st, L.hulk)) { fail('broken', tok); return; }
  L.busy = false; showMarkers();
  if (G.li === 0 && L.smashes === 1) hint('Bridge! Now the next tower', 2.2);
}

function collapseCell(kk, c) {
  L.data.cells.delete(kk);
  const p = c.obj.position.clone();
  sfx.collapse(); shake(0.5);
  fx.chunks(p.clone().setY(0), 14, { speed: 4, up: 3, floor: -40, size: 0.22, spread: 1.6 });
  fx.dust(p.clone().setY(0), 6, { radius: 1.6, size: 2.6, rise: 0.5, life: 1.6, out: 2.5 });
  L.debris.push({ o: c.obj, v: new THREE.Vector3(0, -2, 0), spin: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(0.6), attach: false });
  const [x, z] = kk.split(',').map(Number);
  if (L.hulk.x === x && L.hulk.z === z) { hulkFall(); return; }
  if (!L.busy && !solvable(absState(), L.hulk)) fail('broken', G.token);
  else if (!L.busy) showMarkers();
}

async function hulkFall() {
  if (L.ended) return;
  const tok = G.token;
  L.ended = true; L.busy = true; hideMarkers(); setMode('flail'); setRumble(false);
  const p0 = hulk.position.clone();
  sfx.deny();
  await tween(1.3, k => { hulk.position.set(p0.x, p0.y - 30 * k * k, p0.z); hulk.rotation.x = k * 1.6; });
  if (tok !== G.token) return;
  hulk.visible = false;
  showCard('fail', 'Hulk Fell!', 'The roof gave way under him.');
}
async function fail(reason, tok) {
  if (L.ended) return;
  L.ended = true; L.busy = true; hideMarkers(); setRumble(false);
  setMode('stomp'); sfx.fail();
  await wait(0.9); if (tok !== G.token) return;
  L.view = 'over';
  showCard('fail', 'Path Broken!', 'No tower can reach the flag now.');
}
async function win(tok) {
  L.ended = true; L.busy = true; hideMarkers(); setRumble(false); hideHint();
  hulkS.yaw = 0; setMode('roar'); sfx.roar(); shake(0.3);
  fx.dust(hulk.position, 6, { radius: 1, size: 1.8, rise: 1, life: 1.4, out: 3 });
  await wait(1.5); if (tok !== G.token) return;
  // the road you smashed, seen from above
  const pts = L.path.map(p => cellPos(p.x, p.z, 0.16));
  if (pts.length > 1) {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), pts.length * 6, 0.24, 6);
    const trail = new THREE.Mesh(geo, M.mark); L.root.add(trail); L.dispose.push(geo);
  }
  L.view = 'over';
  const time = L.time, opt = L.def.opt, par = L.def.par;
  const stars = 1 + (L.smashes <= opt ? 1 : 0) + (time <= par ? 1 : 0);
  G.results[G.li] = { stars, time, smashes: L.smashes, map: snapshotMap() };
  sfx.win();
  const last = G.li === LEVELS.length - 1;
  await wait(0.6); if (tok !== G.token) return;
  if (last) showFinal(); else showCard('win', `Mission ${G.li + 1} Cleared`, L.def.name, stars, time);
}

// ---------------- cards ----------------
function setStars(n) {
  [...$('stars').children].forEach((s, i) => { s.className = ''; if (i < n) setTimeout(() => { s.className = 'on'; sfx.star(i); }, 250 + i * 220); });
}
function showCard(kind, title, sub, stars = 0, time = 0) {
  const c = $('card'); c.classList.toggle('fail', kind === 'fail');
  $('cTitle').textContent = title; $('cSub').textContent = sub;
  $('maps').style.display = 'none';
  $('stars').style.display = kind === 'fail' ? 'none' : '';
  $('stats').innerHTML = kind === 'fail' ? '' : `<span>Time ${time.toFixed(1)}s</span><span>Smashes ${L.smashes}/${L.def.opt}</span>`;
  if (kind !== 'fail') setStars(stars);
  $('cBtn').textContent = kind === 'fail' ? 'Retry' : 'Next Mission';
  G.cardAction = kind === 'fail' ? () => loadLevel(G.li) : () => loadLevel(G.li + 1);
  c.classList.add('show');
}
function showFinal() {
  const total = G.results.reduce((a, r) => a + r.stars, 0), tt = G.results.reduce((a, r) => a + r.time, 0);
  const c = $('card'); c.classList.remove('fail');
  $('cTitle').textContent = 'Path Complete!';
  $('cSub').textContent = 'Every road you smashed, mission by mission';
  $('stars').style.display = ''; setStars(Math.round(total / LEVELS.length));
  $('stats').innerHTML = `<span>Stars ${total}/${LEVELS.length * 3}</span><span>Total ${tt.toFixed(1)}s</span>`;
  const maps = $('maps'); maps.innerHTML = ''; maps.style.display = 'flex';
  G.results.forEach((r, i) => { const d = document.createElement('div'); d.appendChild(r.map); d.appendChild(document.createTextNode('★'.repeat(r.stars))); maps.appendChild(d); });
  $('cBtn').textContent = 'Play Again';
  G.cardAction = () => { G.results = []; loadLevel(0); };
  c.classList.add('show');
}
$('cBtn').addEventListener('pointerdown', e => { e.stopPropagation(); sfx.click(); const a = G.cardAction; G.cardAction = null; if (a) a(); });

function snapshotMap() {
  const rows = L.def.map.length, cw = 9, cv = document.createElement('canvas');
  cv.width = 7 * cw; cv.height = rows * cw;
  const g = cv.getContext('2d');
  g.fillStyle = '#20271a'; g.fillRect(0, 0, cv.width, cv.height);
  const col = { plat: '#9a958c', crack: '#8a7a68', goal: '#7bc043', steel: '#5c7590', bridge: '#d0703e', stub: '#6d6760', tower: '#b9b2a6' };
  for (const [kk, c] of L.data.cells) {
    const [x, z] = kk.split(',').map(Number); const cx = (x + 3) * cw, cy = (rows - 1 - z) * cw;
    if (cx < 0 || cx >= cv.width) continue;
    g.fillStyle = col[c.kind] || '#777'; g.fillRect(cx + 1, cy + 1, cw - 2, cw - 2);
  }
  g.strokeStyle = '#b6f07a'; g.lineWidth = 2; g.beginPath();
  L.path.forEach((p, i) => { const x = (p.x + 3) * cw + cw / 2, y = (rows - 1 - p.z) * cw + cw / 2; i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.stroke();
  return cv;
}

// ---------------- input ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('pointerdown', e => {
  if (!L || L.ended) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (L.busy) return;
  // markers first
  const hits = ray.intersectObjects(markerPool.filter(m => m.opt).map(m => m.hit), false);
  if (hits.length) { const m = markerPool.find(m => m.hit === hits[0].object); doSmash(m.opt); return; }
  // tower tapped directly
  for (const t of L.data.towers) {
    if (!t.alive) continue;
    if (ray.intersectObject(t.upper, true).length) {
      const opts = L.opts.filter(o => o.t === t);
      if (opts.length === 1) doSmash(opts[0]);
      else if (opts.length > 1) { hint('Pick a side: tap an arrow'); sfx.click(); }
      else { hint('Can\'t reach a side of that tower yet'); sfx.deny(); }
      return;
    }
  }
  for (const [, c] of L.data.cells) if (c.kind === 'steel' && ray.intersectObject(c.obj, true).length) { hint('Steel won\'t break!'); sfx.clang(); shake(0.1); return; }
});

// ---------------- hulk animation ----------------
function poseTargets(m, t) {
  const P = { torsoX: 0, headX: 0, hipsY: 0, armX: [0, 0], armZ: [0, 0], foreX: [0, 0], thighX: [0, 0], shinX: [0, 0], k: 12 };
  if (m === 'idle') { const b = Math.sin(t * 1.6); P.armX = [b * 0.04, -b * 0.04]; P.hipsY = b * 0.01; }
  else if (m === 'walk') {
    const ph = t / 0.48 * Math.PI * 2, s = Math.sin(ph);
    P.thighX = [-0.55 * s, 0.55 * s]; P.shinX = [Math.max(0, s) * 0.7, Math.max(0, -s) * 0.7];
    P.armX = [0.4 * s, -0.4 * s]; P.torsoX = 0.14; P.hipsY = -0.05 + Math.abs(Math.cos(ph)) * 0.06; P.k = 18;
  } else if (m === 'crouch') { P.hipsY = -0.34; P.thighX = [-0.9, -0.9]; P.shinX = [1.4, 1.4]; P.torsoX = 0.45; P.armX = [-2.7, -2.7]; P.foreX = [-0.8, -0.8]; P.armZ = [0.25, 0.25]; P.headX = -0.2; P.k = 16; }
  else if (m === 'leap') { P.thighX = [-1.1, -0.6]; P.shinX = [1.6, 1.2]; P.armX = [-2.95, -2.95]; P.foreX = [-0.5, -0.5]; P.torsoX = -0.2; P.headX = -0.15; P.k = 14; }
  else if (m === 'punch') { P.armX = [-0.55, -0.55]; P.foreX = [-0.15, -0.15]; P.torsoX = 0.75; P.thighX = [-0.5, -0.3]; P.shinX = [0.7, 0.5]; P.headX = 0.15; P.k = 45; }
  else if (m === 'fall') { P.thighX = [-0.35, -0.2]; P.shinX = [0.4, 0.3]; P.armX = [-1.1, -1.1]; P.armZ = [0.5, 0.5]; P.torsoX = 0.2; P.k = 14; }
  else if (m === 'land') { const k = Math.min(1, t / 0.3); P.hipsY = -0.3 * (1 - k); P.thighX = [-0.7 * (1 - k), -0.7 * (1 - k)]; P.shinX = [1.1 * (1 - k), 1.1 * (1 - k)]; P.torsoX = 0.4 * (1 - k); P.armZ = [0.35, 0.35]; P.k = 20; }
  else if (m === 'roar') { P.torsoX = -0.28; P.headX = -0.45; P.armX = [-0.35, -0.35]; P.armZ = [1.15, 1.15]; P.foreX = [-1.5, -1.5]; P.hipsY = -0.08; P.k = 10; }
  else if (m === 'stomp') { const s = Math.abs(Math.sin(t * 7)); P.torsoX = 0.35; P.armZ = [0.55, 0.55]; P.foreX = [-1.3, -1.3]; P.armX = [-0.6, -0.6]; P.thighX = [-0.6 * s, 0]; P.shinX = [0.8 * s, 0]; P.headX = 0.25; P.k = 16; }
  else if (m === 'flail') { const s = Math.sin(t * 14); P.armX = [-2.6 + s * 0.4, -2.6 - s * 0.4]; P.armZ = [0.6, 0.6]; P.thighX = [-0.6 * s, 0.6 * s]; P.shinX = [0.6, 0.6]; P.headX = -0.4; P.k = 18; }
  return P;
}
const V = { torsoX: 0, headX: 0, hipsY: 0, armX: [0, 0], armZ: [0, 0], foreX: [0, 0], thighX: [0, 0], shinX: [0, 0] };
function animateHulk(dt, rt) {
  hulkS.t += dt;
  const P = poseTargets(hulkS.mode, hulkS.t), k = P.k;
  for (const n of ['torsoX', 'headX', 'hipsY']) V[n] = damp(V[n], P[n], k, dt);
  for (const n of ['armX', 'armZ', 'foreX', 'thighX', 'shinX']) for (let i = 0; i < 2; i++) V[n][i] = damp(V[n][i], P[n][i], k, dt);
  const b = (o, axis, v) => (o.rotation[axis] = BASE.get(o)[axis] + v);
  b(rig.torso, 'x', V.torsoX); b(rig.head, 'x', V.headX);
  rig.hips.position.y = 1.14 + V.hipsY;
  rig.arms.forEach((a, i) => { const s = i === 0 ? -1 : 1; b(a.up, 'x', V.armX[i]); b(a.up, 'z', s * V.armZ[i]); b(a.fore, 'x', V.foreX[i]); });
  rig.legs.forEach((l, i) => { b(l.thigh, 'x', V.thighX[i]); b(l.shin, 'x', V.shinX[i]); });
  const br = Math.sin(rt * 1.6) * (hulkS.mode === 'roar' ? 0.03 : 0.012);
  rig.torso.scale.set(1 + br, 1 + br * 0.5, 1 + br * 1.2);
  // yaw
  let d = hulkS.yaw - hulk.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
  if (hulkS.mode !== 'flail') hulk.rotation.y += d * (1 - Math.exp(-14 * dt));
  hcs.position.set(hulk.position.x, 0.012, hulk.position.z);
  hcs.visible = hulk.visible && hulk.position.y > -1;
  const s = Math.max(0.3, 1 - Math.max(0, hulk.position.y) * 0.18); hcs.scale.set(s, s, s);
  hcs.material.opacity = 0.55 * s;
}

// ---------------- camera ----------------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpL = new THREE.Vector3();
function camGoal(outPos, outLook) {
  if (L.view === 'over') {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const kk of L.data.cells.keys()) { const [x, z] = kk.split(',').map(Number); const p = cellPos(x, z); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ext = Math.max((z1 - z0 + S * 2), (x1 - x0 + S * 2) / aspect);
    const dist = ext / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * (aspect < 1 ? 1.25 : 1.1);
    outLook.set(cx, 0, cz + (aspect < 1 ? ext * 0.2 : ext * 0.12));
    outPos.set(cx + 2, dist, outLook.z + dist * 0.42);
    return;
  }
  // auto-framing: keep the hero, every reachable arrow and its tower (or the active smash) in view,
  // but never so far that the hero drops below ~16% of the screen height.
  const pts = [hulk.position.clone().setY(Math.max(0, hulk.position.y) + 1.3), hulk.position.clone().setY(Math.max(0, hulk.position.y) - 0.6)];
  if (L.act) pts.push(...L.act);
  else for (const o of L.opts) { pts.push(cellPos(o.mx, o.mz)); pts.push(cellPos(o.t.x, o.t.z, o.t.L * S + 0.8)); }
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const c = tmpC.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const f = L.actDir ? toppleDir(L.actDir) : CAM_F, right = tmpR.crossVectors(f, UP).normalize(), up = tmpU.crossVectors(right, f);
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), ht = vt * aspect;
  let ex = 0, ey = 0;
  for (const p of pts) { const v = tmpD.subVectors(p, c); ex = Math.max(ex, Math.abs(v.dot(right))); ey = Math.max(ey, Math.abs(v.dot(up))); }
  const dMin = 2.7 / (2 * 0.2 * vt);
  const dist = THREE.MathUtils.clamp(Math.max((ex + 1.8) / ht, (ey + 3.0) / vt) * (L.act ? 1.12 : 1), L.actDir ? 0 : dMin, 60);
  outLook.copy(c);
  outPos.copy(outLook).addScaledVector(f, -dist);
}
const tmpPerp = new THREE.Vector3(), tmpF = new THREE.Vector3();
// 3/4 view from the side of the fall: perpendicular to the fall direction (on the default camera's side), a bit
// behind the hero, pitched ~40 deg down, so the tower, the gap and the far side all stay in frame.
function toppleDir(w) {
  const p = tmpPerp.set(w.z, 0, -w.x);
  if (p.x * CAM_F.x + p.z * CAM_F.z < 0) p.negate();
  const h = tmpF.copy(p).multiplyScalar(0.8).addScaledVector(w, 0.35).normalize();
  const pitch = 0.72;
  return h.multiplyScalar(Math.cos(pitch)).setY(-Math.sin(pitch)).normalize();
}
const CAM_F = new THREE.Vector3(-0.2, -0.6, -0.78).normalize(), UP = new THREE.Vector3(0, 1, 0);
const tmpC = new THREE.Vector3(), tmpR = new THREE.Vector3(), tmpU = new THREE.Vector3(), tmpD = new THREE.Vector3();
function snapCamera() { camGoal(camPos, camLook); }
function updateCamera(dt) {
  camGoal(tmpV, tmpL);
  const k = L.view === 'over' ? 2.2 : 4;
  camPos.x = damp(camPos.x, tmpV.x, k, dt); camPos.y = damp(camPos.y, tmpV.y, k, dt); camPos.z = damp(camPos.z, tmpV.z, k, dt);
  camLook.x = damp(camLook.x, tmpL.x, k, dt); camLook.y = damp(camLook.y, tmpL.y, k, dt); camLook.z = damp(camLook.z, tmpL.z, k, dt);
  camera.position.copy(camPos);
  if (shakeAmp > 0.002) camera.position.add(tmpV.set((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp * 0.5));
  shakeAmp *= Math.exp(-7 * dt);
  camera.lookAt(camLook);
  // shadows follow the action
  sun.target.position.set(camLook.x, 0, camLook.z + 2);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 40);
  rim.target.position.copy(hulk.position); rim.position.copy(hulk.position).add(tmpV.set(-7, 6, 11));
}

// ---------------- main loop ----------------
loadLevel(0);
startLoop((rdt, rt) => {
  let dt = rdt * TS;
  if (freeze > 0) { freeze -= rdt; dt *= 0.05; }
  clock += dt;
  if (!L.ended) L.time += dt;
  // tweens & waits
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], k = Math.min(1, (clock - tw.t0) / tw.dur);
    tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.r(); }
  }
  for (let i = waits.length - 1; i >= 0; i--) if (clock >= waits[i].t) { const w = waits[i]; waits.splice(i, 1); w.r(); }
  // tower wobble right after the punch
  for (let i = L.wobble.length - 1; i >= 0; i--) {
    const wb = L.wobble[i], left = wb.until - clock;
    if (left <= 0) { wb.t.upper.position.set(0, 0, 0); L.wobble.splice(i, 1); continue; }
    if (wb.t.upper.parent === wb.t.obj) wb.t.upper.position.set(wb.w.x * Math.sin(clock * 60) * 0.08 * left * 2, 0, wb.w.z * Math.sin(clock * 60) * 0.08 * left * 2);
  }
  // crumbling roofs
  if (L.crumbleOn && !L.ended) {
    const lt = clock - L.t0; let pending = false;
    for (const [kk, c] of [...L.data.cells]) {
      if (c.at == null) continue;
      const left = c.at - lt;
      if (left <= 0) { collapseCell(kk, c); if (L.ended) break; continue; }
      pending = true;
      if (left < 2.2) {
        c.obj.position.y = Math.sin(clock * 45) * 0.03 * (2.2 - left);
        if (!c.warned) { c.warned = true; sfx.warn(); }
        if (Math.random() < dt * 3) fx.dust(c.obj.position.clone().setY(0), 1, { radius: 1.5, size: 1.2, rise: 0.3, life: 1, out: 0.8 });
      }
    }
    setRumble(pending && !L.ended && [...L.data.cells.values()].some(c => c.at != null && c.at - (clock - L.t0) < 4));
  }
  // falling debris
  for (let i = L.debris.length - 1; i >= 0; i--) {
    const d = L.debris[i]; d.v.y -= 20 * dt;
    d.o.position.addScaledVector(d.v, dt); d.o.rotation.x += d.spin.x * dt; d.o.rotation.z += d.spin.z * dt;
    if (d.o.position.y < GROUND_Y - 6) { d.o.parent && d.o.parent.remove(d.o); L.debris.splice(i, 1); }
  }
  // goal flag + markers pulse
  const gc = L.data.cells.get(key(L.data.goal.x, L.data.goal.z));
  if (gc && gc.flag) { gc.flag.rotation.y = Math.sin(rt * 2.4) * 0.2; gc.ring.material.opacity = 0.5 + Math.sin(rt * 4) * 0.3; }
  const pulse = 1 + Math.sin(rt * 6) * 0.08;
  for (const m of markerPool) if (m.g.visible) { m.a.scale.set(pulse, pulse, 1); m.a.position.z = -0.6 - Math.sin(rt * 6) * 0.15; }
  fx.update(dt);
  animateHulk(dt, rt);
  updateCamera(Math.max(dt, rdt * 0.3));
  if (hintTimer > 0) { hintTimer -= rdt; if (hintTimer <= 0) hideHint(); }
  if (handTarget) { const p = handTarget.clone().project(camera); const h = $('hand'); h.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; h.style.top = ((1 - p.y) / 2 * innerHeight) + 'px'; }
  renderer.render(scene, camera);
});

// ---------------- read-only state for tests ----------------
const scr = v => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };
window.__game = {
  get level() { return G.li; }, get busy() { return L.busy; }, get ended() { return L.ended; }, get time() { return L.time; },
  get smashes() { return L.smashes; }, get hulk() { return { ...L.hulk }; }, get clock() { return clock; },
  get card() { return $('card').classList.contains('show') ? $('cTitle').textContent : null; },
  get results() { return G.results.map(r => ({ stars: r.stars, time: r.time, smashes: r.smashes })); },
  markers() { return markerPool.filter(m => m.opt).map(m => ({ tower: m.opt.t.id, dx: m.opt.dx, dz: m.opt.dz, ...scr(m.g.position) })); },
  cardButton() { const r = $('cBtn').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; },
  get phase() { return L.phase || null; }, get tip() { return L.tip || 0; },
  set ts(v) { TS = v; },
  jump(n) { G.results = G.results.slice(0, n); loadLevel(n); }
};
