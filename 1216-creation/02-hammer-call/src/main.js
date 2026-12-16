// Hammer Call —— 雷神在彩虹桥头：点地面扔锤，按住滑动选站位、松手召回，去程和回程两段都能砸碎冰霜巨人。
import * as THREE from 'three';
import { makeRenderer, startLoop, studioEnv, contactShadow, skyGradient, clamp, damp, audio } from '../../kit/kit.js';
import { makeMaterials, buildThor } from './thor.js';
import { buildWorld, buildMinion, BRIDGE_W } from './world.js';
import { Ribbon, zigzag, pts, Shards, Routes, Rings } from './fx.js';
import { sfx, humStart, humSet, humStop, startBgm } from './sound.js';
import { LEVELS } from './levels.js';

const Q = new URLSearchParams(location.search);
const TS = Number(Q.get('ts')) || 1;           // 仅测试用：模拟加速
const $ = id => document.getElementById(id);
const canvas = $('cv');
const renderer = makeRenderer(canvas);
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
studioEnv(renderer, scene, { intensity: 0.85 });
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
let aspect = 1, viewW = 1, viewH = 1;

// ---------- 光 ----------
scene.add(new THREE.HemisphereLight(0xc4dcff, 0x2a2440, 0.7));
const key = new THREE.DirectionalLight(0xfff1de, 2.8); key.position.set(-7, 10, 1); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.target.position.set(0, 0, -5); key.position.set(-7, 10, -4); scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0x8fc0ff, 2.2); rim.position.set(5, 4, -8); scene.add(rim);
const boltLight = new THREE.PointLight(0xbfe0ff, 0, 14, 1.5); scene.add(boltLight);

// ---------- 世界 ----------
const world = buildWorld(scene);
{ // 桥面单独用"夜空"环境
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ map: skyGradient(['#1a2c5c', '#0c1430', '#0c1430', '#2c4a86', '#6f94cc', '#2a3c66', '#0a1022']), side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer); world.deckM.envMap = pm.fromScene(sky, 0.02).texture; pm.dispose();
}
const GM = world.giantMats;

// ---------- 雷神 ----------
const M = makeMaterials();
const thor = buildThor(M);
scene.add(thor.root);
const cs = contactShadow(1.3, 1.1, 0.6); cs.position.y = 0.02; scene.add(cs);
const R_ARM = thor.arms[0], L_ARM = thor.arms[1];
const ARM_REST = { r: [-0.12, 0, -0.22], l: [0.08, 0, 0.26] };
const hammer = thor.hammer;
const HAND = new THREE.Vector3();

// ---------- 敌人池 ----------
const minions = Array.from({ length: 7 }, () => { const m = buildMinion(GM); m.visible = false; scene.add(m); return m; });
const bossMesh = buildMinion(GM, true); bossMesh.visible = false; bossMesh.scale.setScalar(2.0); scene.add(bossMesh);
// 冰柱池：高大多面冰晶，深色内核
const pillarGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.3, 6, 3); { const p = pillarGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 1.1) p.setXYZ(i, p.getX(i) * 0.2, y + 0.3, p.getZ(i) * 0.2); } pillarGeo.translate(0, 1.15, 0); pillarGeo.computeVertexNormals(); }
const pillarCore = pillarGeo.clone().scale(0.7, 0.92, 0.7);
const pillars = Array.from({ length: 3 }, () => {
  const g = new THREE.Group();
  const s = new THREE.Mesh(pillarGeo, world.iceM); s.castShadow = s.receiveShadow = true;
  const c = new THREE.Mesh(pillarCore, GM.core); c.castShadow = true;
  for (let k = 0; k < 4; k++) { const sh = new THREE.Mesh(pillarGeo, world.iceM); sh.scale.set(0.45, 0.35 + k * 0.08, 0.45); sh.position.set(Math.cos(k * 1.7) * 0.35, 0, Math.sin(k * 1.7) * 0.35); sh.rotation.set(Math.sin(k) * 0.3, k, Math.cos(k) * 0.3); sh.castShadow = true; g.add(sh); }
  g.add(c, s); g.visible = false; scene.add(g); return g;
});

// ---------- 特效 ----------
const shards = new Shards(scene, GM.shell, GM.core, 170);
const sparkM = new THREE.MeshBasicMaterial({ color: 0xbfefff });
const sparks = new Shards(scene, sparkM, sparkM, 40);
const routes = new Routes(scene);
const rings = new Rings(scene, 8);
const trail = new Ribbon(20, 0xc09048, 0.075, scene);
const trailPts = pts(20); let trailN = 0;
const arcs = [new Ribbon(10, 0x9fdcff, 0.03, scene), new Ribbon(10, 0xd8f0ff, 0.022, scene), new Ribbon(10, 0x7fc6ff, 0.026, scene)];
const arcPts = arcs.map(() => pts(10));
const bolts = [new Ribbon(14, 0xe6f4ff, 0.16, scene), new Ribbon(14, 0x9fd0ff, 0.09, scene)];
const boltPts = bolts.map(() => pts(14));
const hopPts = pts(2);

// 预览线（地面上流动的箭头）：去程金色、回程电蓝
function chevronTex(col) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.strokeStyle = col; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(10, 44); g.lineTo(32, 22); g.lineTo(54, 44); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePreview(col) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5);
  const tex = chevronTex(col);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.visible = false; m.renderOrder = 6; scene.add(m);
  const glow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.renderOrder = 5; m.add(glow); glow.scale.set(2.2, 1, 1);
  return { m, tex };
}
const pvThrow = makePreview('#ffd27a'), pvBack = makePreview('#7fdcff');
const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
targetRing.visible = false; targetRing.renderOrder = 6; scene.add(targetRing);
const blockMark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
blockMark.visible = false; blockMark.renderOrder = 6; scene.add(blockMark);
// 落地锤子的标记：金色脉动圈 + 竖直光柱，远处也能一眼找到
const hamMark = new THREE.Group(); hamMark.visible = false; scene.add(hamMark);
{
  const r = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.36, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  r.position.y = 0.05; hamMark.add(r);
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 16, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x8fd8ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.y = 0.9; hamMark.add(beam);
}
function setLine(pv, ax, az, bx, bz, t) {
  const dx = bx - ax, dz = bz - az, L = Math.max(0.01, Math.hypot(dx, dz));
  pv.m.visible = true; pv.m.position.set(ax, 0.06, az); pv.m.rotation.y = Math.atan2(-dx, -dz); pv.m.scale.set(0.34, 1, L);
  pv.tex.repeat.set(1, L / 0.55); pv.tex.offset.y = -t * 1.6;
}

// ---------- HUD ----------
const hud = { mission: $('mName'), mNo: $('mNo'), hammers: $('hammers'), pips: [...document.querySelectorAll('#bolt i')], bolt: $('bolt'), boss: $('boss'), bossFill: $('bossFill'), hint: $('hint'), hintTxt: $('hintTxt'), hand: $('hand'), toast: $('toast'), flash: $('flash') };
const HAMMER_SVG = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="9" rx="2" fill="currentColor"/><rect x="10.5" y="11" width="3" height="10" rx="1.2" fill="currentColor" opacity=".85"/></svg>';
function renderHud() {
  const L = LEVELS[G.mission];
  hud.mNo.textContent = `Mission ${G.mission + 1} / ${LEVELS.length}`; hud.mission.textContent = L.name;
  let h = ''; for (let i = 0; i < L.hammers; i++) h += `<span class="hm${i < G.hammers ? '' : ' used'}${i === G.hammers - 1 && G.hammer.state === 'hand' ? ' next' : ''}">${HAMMER_SVG}</span>`;
  hud.hammers.innerHTML = h;
  hud.pips.forEach((p, i) => p.classList.toggle('on', i < G.charge));
  hud.bolt.classList.toggle('ready', G.charge >= 4 || G.armed);
  const boss = G.enemies.find(e => e.boss);
  hud.boss.style.display = boss ? 'flex' : 'none';
  if (boss) hud.bossFill.style.width = (Math.max(0, boss.hp) / boss.maxHp * 100) + '%';
}
let toastT = 0;
function toast(msg, dur = 1.6) { hud.toast.textContent = msg; hud.toast.classList.add('on'); toastT = dur; }
let hintMode = null;
function hint(mode, txt) {
  hintMode = mode;
  if (!mode) { hud.hint.classList.remove('on'); return; }
  hud.hintTxt.textContent = txt; hud.hand.className = mode; hud.hint.classList.add('on');
}
let lastFlash = -9;
function flash(a = 0.35) { const t = performance.now() / 1000; if (t - lastFlash < 1.05) return; lastFlash = t; hud.flash.style.transition = 'none'; hud.flash.style.opacity = a; requestAnimationFrame(() => { hud.flash.style.transition = 'opacity .35s'; hud.flash.style.opacity = 0; }); }
// 静音
const muteBtn = $('mute');
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="#e8f2ff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#e8f2ff"/>';
function drawMute() { muteBtn.innerHTML = SPK + (audio.muted ? '<path d="M17 9l5 6M22 9l-5 6"/></svg>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'); muteBtn.classList.toggle('off', audio.muted); }
muteBtn.addEventListener('pointerdown', e => { e.stopPropagation(); audio.setMuted(!audio.muted); drawMute(); });
drawMute();

// ---------- 游戏状态 ----------
const HR = 0.3;               // 锤子命中半径
const FLY_Y = 1.0;
const LAND_Y = 0.375;
const G = {
  mission: 0, phase: 'play', hammers: 3, used: 0, charge: 0, armed: false,
  enemies: [], pillars: [], hits: 0,
  hammer: { state: 'hand', pos: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, len: 1, spin: 0, hitSet: new Set(), block: null, speed: 0, wind: 0, heading: 0, armed: false },
  aim: { active: false, kind: null, x: 0, z: 0, held: 0, pid: null },
  thor: { x: 0, tx: 0, face: Math.PI, swing: 0, reach: 0, walk: 0 },
  freeze: 0, shake: 0, clock: 0, results: [], showT: 0, firstThrow: true, firstRecall: true
};

function setupMission(i) {
  const L = LEVELS[i];
  G.mission = i; G.phase = 'play'; G.hammers = L.hammers; G.used = 0; G.charge = 0; G.armed = false; G.hits = 0;
  G.aim.active = false; G.freeze = 0; G.shake = 0; G.showT = 0;
  G.thor.x = G.thor.tx = 0; G.thor.face = Math.PI; G.thor.swing = 0; G.thor.reach = 0;
  // 锤回手
  humStop(); catchHammer(true);
  routes.clear(); shards.clear(); sparks.clear(); trail.hide(); arcs.forEach(a => a.hide()); bolts.forEach(b => b.hide());
  pvThrow.m.visible = pvBack.m.visible = targetRing.visible = blockMark.visible = false;
  // 敌人
  minions.forEach(m => { m.visible = false; }); bossMesh.visible = false;
  G.enemies = []; let mi = 0;
  for (const [x, z, f = ''] of L.enemies) {
    const boss = f.includes('b');
    const mesh = boss ? bossMesh : minions[mi++];
    mesh.visible = true; mesh.position.set(x, 0, z); mesh.rotation.set(0, Math.atan2(-x, 9) * 0.5, 0);
    if (!boss) mesh.scale.setScalar(1);
    mesh.userData.shield.visible = f.includes('s'); mesh.userData.ring.visible = false;
    G.enemies.push({ x, z, x0: x, z0: z, r: boss ? 0.95 : 0.45, alive: true, shield: f.includes('s'), dodge: f.includes('d'), boss, hp: boss ? L.bossHp : 1, maxHp: boss ? L.bossHp : 1, mesh, ph: Math.random() * 6, flinch: 0, alarm: 0 });
  }
  pillars.forEach(p => p.visible = false);
  G.pillars = L.pillars.map(([x, z], k) => { const p = pillars[k]; p.visible = true; p.position.set(x, 0, z); p.rotation.y = k * 1.3; return { x, z, r: 0.45, mesh: p, shake: 0 }; });
  renderHud();
  hideEnd();
  if (i === 0 && G.firstThrow) hint('tap', 'Tap the bridge to throw');
  else hint(null);
  toast(`Mission ${i + 1}: ${L.name}`, 1.8);
  if (L.tip) setTimeout(() => { if (G.mission === i && G.phase === 'play' && !hintMode) hint('tip', L.tip); }, 1900);
}

// ---------- 几何工具 ----------
function segPointDist(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1);
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}
// 线段与冰柱的第一处碰撞：返回 {t, p} 或 null
function firstBlock(ax, az, bx, bz) {
  let best = null;
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L;
  for (const p of G.pillars) {
    const R = p.r + HR * 0.8, fx = ax - p.x, fz = az - p.z;
    const b = fx * ux + fz * uz, c = fx * fx + fz * fz - R * R, disc = b * b - c;
    if (disc < 0) continue;
    const s = -b - Math.sqrt(disc);
    if (s > 0.05 && s < L && (!best || s < best.s)) best = { s, p, x: ax + ux * s, z: az + uz * s };
  }
  return best;
}
function handPos(out) { thor.grip.getWorldPosition(out); return out; }

// ---------- 输入 ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(ground, hit) ? hit : null;
}
function aimAt(p) {
  if (!p) return;
  if (G.aim.kind === 'throw') { G.aim.x = clamp(p.x, -BRIDGE_W / 2 + 0.35, BRIDGE_W / 2 - 0.35); G.aim.z = clamp(p.z, -14, -1.6); }
  else { G.thor.tx = clamp(p.x, -1.8, 1.8); }
}
canvas.addEventListener('pointerdown', e => {
  startBgm();
  if (G.phase !== 'play' || G.aim.active) return;
  const st = G.hammer.state;
  if (st === 'hand') G.aim.kind = 'throw';
  else if (st === 'landed') G.aim.kind = 'recall';
  else return;
  G.aim.active = true; G.aim.pid = e.pointerId; G.aim.held = 0;
  canvas.setPointerCapture(e.pointerId);
  aimAt(pick(e)); sfx.aim();
});
canvas.addEventListener('pointermove', e => { if (G.aim.active && e.pointerId === G.aim.pid) aimAt(pick(e)); });
const endAim = e => {
  if (!G.aim.active || e.pointerId !== G.aim.pid) return;
  G.aim.active = false;
  pvThrow.m.visible = pvBack.m.visible = targetRing.visible = blockMark.visible = false;
  clearMarks();
  if (G.phase !== 'play') return;
  if (G.aim.kind === 'throw' && G.hammer.state === 'hand') doThrow(G.aim.x, G.aim.z);
  else if (G.aim.kind === 'recall' && G.hammer.state === 'landed') doRecall();
};
canvas.addEventListener('pointerup', endAim);
canvas.addEventListener('pointercancel', endAim);

// ---------- 扔 / 召回 ----------
function detachHammer() { scene.attach(hammer); }
function catchHammer(silent) {
  thor.grip.attach(hammer);
  hammer.position.set(0, 0, 0); hammer.rotation.set(Math.PI, 0, 0); hammer.quaternion.setFromEuler(hammer.rotation);
  G.hammer.state = 'hand'; G.hammer.armed = false;
  if (!silent) { sfx.catch(); G.thor.reach = 0; G.shake = Math.max(G.shake, 0.08); }
}
function doThrow(tx, tz) {
  const H = G.hammer;
  handPos(H.a); H.a.y = FLY_Y;
  const blk = firstBlock(H.a.x, H.a.z, tx, tz);
  H.block = blk ? blk.p : null;
  H.b.set(blk ? blk.x : tx, FLY_Y, blk ? blk.z : tz);
  H.len = H.a.distanceTo(H.b); H.t = 0; H.hitSet.clear();
  H.heading = Math.atan2(H.b.x - H.a.x, H.b.z - H.a.z);
  H.spinTotal = Math.max(1, Math.round(H.len * 0.7)) * Math.PI * 2;
  H.armed = G.armed || G.charge >= 4; if (H.armed) { G.charge = 0; G.armed = false; }
  H.state = 'out'; H.pos.copy(H.a);
  G.hammers--; G.used++;
  detachHammer();
  G.thor.swing = 1; G.thor.face = H.heading;
  trailN = 0; humStart('out'); sfx.throw();
  if (G.firstThrow) { G.firstThrow = false; hint(null); }
  else if (hintMode === 'tip') hint(null);
  renderHud();
}
function doRecall() {
  const H = G.hammer;
  H.state = 'wind'; H.wind = 0; H.hitSet.clear(); H.speed = 0; H.block = null; H.hopT = 0;
  H.a.copy(H.pos);
  G.thor.reach = 1;
  humStart('back');
  if (G.firstRecall) { G.firstRecall = false; hint(null); }
}

// ---------- 命中 ----------
const tmpDir = new THREE.Vector3();
function hitEnemy(e, dir, thunder = false) {
  if (!e.alive) return;
  if (e.shield && !thunder) { // 冰盾挡下
    sfx.clang(); sparks.burst(e.x, 0.9, e.z, dir, 8, 0.5); e.flinch = 0.6; G.freeze = Math.max(G.freeze, 0.04); G.shake = Math.max(G.shake, 0.08);
    if (!G.shieldTold) { G.shieldTold = true; toast('Shielded! Thunder breaks ice shields', 2); }
    return;
  }
  if (e.boss) {
    e.hp -= thunder ? 3 : 1; e.flinch = 1;
    shards.burst(e.x, 1.4, e.z, dir, 10, 1.4); G.freeze = Math.max(G.freeze, 0.07); G.shake = Math.max(G.shake, 0.22);
    addCharge();
    if (e.hp > 0) { sfx.shatter(false); renderHud(); return; }
  }
  e.alive = false; e.mesh.visible = false;
  shards.burst(e.x, e.boss ? 1.6 : 0.8, e.z, dir, e.boss ? 40 : 18, e.boss ? 2.2 : 1);
  rings.spawn(e.x, e.z, e.boss ? 2.4 : 1.1, 0x9fdcff, 0.5);
  sfx.shatter(e.boss);
  G.freeze = Math.max(G.freeze, e.boss ? 0.16 : 0.075); G.shake = Math.max(G.shake, e.boss ? 0.45 : 0.18);
  if (!e.boss) addCharge();
  G.hits++;
  renderHud();
}
function addCharge() {
  if (G.charge >= 4) return;
  G.charge++; sfx.charge();
  if (G.charge === 4) { sfx.ready(); toast('Thunder ready! Next throw strikes', 1.8); }
  renderHud();
}
function sweepHits(ax, az, bx, bz, thunder) {
  const H = G.hammer;
  tmpDir.set(bx - ax, 0, bz - az).normalize();
  for (const e of G.enemies) {
    if (!e.alive || H.hitSet.has(e)) continue;
    if (segPointDist(ax, az, bx, bz, e.x, e.z) < e.r + HR) { H.hitSet.add(e); hitEnemy(e, tmpDir, false); }
  }
}
function thunderStrike(x, z) {
  sfx.thunder(); flash(0.4); G.shake = Math.max(G.shake, 0.5); G.freeze = Math.max(G.freeze, 0.1);
  G.boltT = 0.45; G.boltAt = new THREE.Vector3(x, 0.4, z);
  rings.spawn(x, z, 2.2, 0xcfe8ff, 0.6); rings.spawn(x, z, 1.4, 0xffffff, 0.35);
  tmpDir.set(0, 0, -1);
  for (const e of G.enemies) if (e.alive && Math.hypot(e.x - x, e.z - z) < 1.9 + e.r * 0.5) { tmpDir.set(e.x - x, 0, e.z - z).normalize(); hitEnemy(e, tmpDir, true); }
  G.hammer.armed = false;
}
const aliveCount = () => G.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0);

// ---------- 预判标记 ----------
function clearMarks() { for (const e of G.enemies) { e.mesh.userData.ring.visible = false; e.mark = 0; } }
function markLine(ax, az, bx, bz) {
  for (const e of G.enemies) {
    const on = e.alive && segPointDist(ax, az, bx, bz, e.x, e.z) < e.r + HR;
    const r = e.mesh.userData.ring; r.visible = on; e.mark = on ? 1 : 0;
    if (on) r.material = e.shield ? shieldRingM : GM.ring;
  }
}
const shieldRingM = new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });

// ---------- 结束 / 过关 ----------
function starsFor(L, used) { return used <= L.par ? 3 : used <= L.par + 1 ? 2 : 1; }
function missionClear() {
  const L = LEVELS[G.mission];
  const stars = starsFor(L, G.used);
  G.results[G.mission] = { stars, used: G.used, log: routes.log.slice(), enemies: L.enemies, pillars: L.pillars, name: L.name };
  G.phase = 'show'; G.showT = 0;
  sfx.clear(); hint(null);
  toast(`Mission clear  ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, 2.4);
}
function missionFail() {
  const L = LEVELS[G.mission];
  G.phase = 'fail'; sfx.fail(); hint(null); humStop();
  showEnd(false, { log: routes.log.slice(), enemies: L.enemies, pillars: L.pillars, alive: G.enemies.map(e => e.alive), name: L.name });
}
function afterCatch() {
  if (aliveCount() === 0) return missionClear();
  if (G.hammers <= 0) return missionFail();
  renderHud();
}

// ---------- 结局卡 ----------
function drawMap(cv, r, alive) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const X = x => W / 2 + x / 2.9 * (W / 2), Z = z => H * 0.94 + z / 14.5 * H * 0.9;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0d1630'; g.fillRect(X(-2.6), 0, X(2.6) - X(-2.6), H);
  g.strokeStyle = '#d8ab55'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(-2.6), 0); g.lineTo(X(-2.6), H); g.moveTo(X(2.6), 0); g.lineTo(X(2.6), H); g.stroke();
  for (const [x, z] of r.pillars) { g.fillStyle = '#9fd2ff'; g.beginPath(); g.arc(X(x), Z(z), 7, 0, 7); g.fill(); }
  r.enemies.forEach(([x, z, f = ''], i) => {
    const dead = !alive || !alive[i], s = f.includes('b') ? 13 : 7;
    g.strokeStyle = dead ? 'rgba(160,210,255,.55)' : '#ff5a48'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(X(x) - s, Z(z) - s); g.lineTo(X(x) + s, Z(z) + s); g.moveTo(X(x) + s, Z(z) - s); g.lineTo(X(x) - s, Z(z) + s); g.stroke();
  });
  for (const [k, ax, az, bx, bz] of r.log) {
    g.strokeStyle = k === 'out' ? '#ffd27a' : '#7fdcff'; g.lineWidth = k === 'out' ? 3 : 4; g.globalAlpha = 0.9;
    g.beginPath(); g.moveTo(X(ax), Z(az)); g.lineTo(X(bx), Z(bz)); g.stroke(); g.globalAlpha = 1;
  }
  g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(X(0), Z(0), 6, 0, 7); g.fill();
}
const endEl = $('end');
function showEnd(win, data) { hud.toast.classList.remove('on'); toastT = 0;
  endEl.className = 'ui on ' + (win ? 'win' : 'fail');
  $('endTitle').textContent = win ? 'Bifrost Saved!' : 'Out of Hammers';
  const maps = $('maps'); maps.innerHTML = '';
  const list = win ? G.results : [data];
  list.forEach((r, i) => {
    const d = document.createElement('div'); d.className = 'map';
    const cv = document.createElement('canvas'); cv.width = 120; cv.height = 200; d.appendChild(cv);
    const cap = document.createElement('span'); cap.textContent = win ? `${i + 1} ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}` : r.name; d.appendChild(cap);
    maps.appendChild(d); drawMap(cv, r, win ? null : data.alive);
  });
  if (win) {
    const total = G.results.reduce((s, r) => s + r.stars, 0), hammers = G.results.reduce((s, r) => s + r.used, 0);
    $('endSub').textContent = `${total} / 15 stars · ${hammers} hammers thrown`;
    $('againTxt').textContent = 'Play Again';
  } else {
    const left = data.alive.filter(Boolean).length;
    $('endSub').textContent = `${left} giant${left > 1 ? 's' : ''} still standing · Mission ${G.mission + 1}`;
    $('againTxt').textContent = 'Retry';
  }
}
function hideEnd() { endEl.className = 'ui'; }
$('again').addEventListener('pointerdown', e => {
  e.stopPropagation();
  if (G.phase === 'win') { G.results = []; setupMission(0); }
  else if (G.phase === 'fail') setupMission(G.mission);
});

// ---------- 镜头 ----------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), curLook = new THREE.Vector3(0, 0, -5);
function camTarget() {
  const tx = G.thor.x;
  if (G.phase === 'show' || G.phase === 'win') return { pos: [0, 15.5, -3.4], look: [0, 0, -5.8], fov: aspect < 0.8 ? 58 : 44 };
  if (aspect < 0.6) return { pos: [tx * 0.75, 7.4, 7.6], look: [tx * 0.45, -0.6, -5.4], fov: 50 };
  if (aspect < 1.2) return { pos: [tx * 0.6, 7.0, 7.4], look: [tx * 0.35, -0.4, -5.6], fov: 46 };
  return { pos: [tx * 0.3, 6.2, 7.6], look: [tx * 0.2, 0.0, -5.6], fov: 40 };
}
renderer.onFit((w, h) => { aspect = w / h; viewW = w; viewH = h; camera.aspect = aspect; camera.updateProjectionMatrix(); const c = camTarget(); camera.position.set(...c.pos); curLook.set(...c.look); camera.lookAt(curLook); });

// ---------- 主循环 ----------
let T = 0;
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
startLoop((rdt) => {
  const dt0 = rdt * TS;
  T += dt0;
  let dt = dt0;
  if (G.freeze > 0) { G.freeze -= rdt; dt = 0; }      // 命中顿帧
  G.clock += dt;
  if (toastT > 0) { toastT -= rdt; if (toastT <= 0) hud.toast.classList.remove('on'); }
  world.deckM.emissiveIntensity = 0.82 + Math.sin(T * 0.8) * 0.08;
  world.cloudLayers.forEach((t, k) => { t.offset.x += dt * 0.002 * (k + 1); });

  updateThor(dt);
  updateHammer(dt);
  updateEnemies(dt);
  updateAim(dt0);
  shards.update(dt); sparks.update(dt); rings.update(dt);
  for (const p of G.pillars) { if (p.shake > 0) { p.shake -= dt; p.mesh.position.x = p.x + Math.sin(T * 60) * p.shake * 0.08; } }
  // 雷击闪电
  if (G.boltT > 0) {
    G.boltT -= dt0; const a = G.boltAt;
    if (Math.floor(G.boltT * 30) % 2 === 0) {
      bolts.forEach((b, k) => { zigzag(boltPts[k], tmpV.set(a.x + (k - 0.5) * 2, 16, a.z - 3), a, 14, 1.6); b.set(boltPts[k], 14, camera, t => 0.6 + t * 0.4); });
    }
    boltLight.position.set(a.x, 2.5, a.z); boltLight.intensity = Math.max(0, G.boltT) * 90;
    if (G.boltT <= 0) { bolts.forEach(b => b.hide()); boltLight.intensity = 0; }
  }
  // 过关展示：俯视路线
  if (G.phase === 'show') {
    G.showT += dt0;
    if (G.showT > 2.6) {
      if (G.mission + 1 < LEVELS.length) setupMission(G.mission + 1);
      else { G.phase = 'win'; sfx.win(); showEnd(true); }
    }
  }
  // 镜头
  const c = camTarget();
  camPos.set(...c.pos); camLook.set(...c.look);
  const k = G.phase === 'show' || G.phase === 'win' ? 2.2 : 4;
  camera.position.x = damp(camera.position.x, camPos.x, k, dt0); camera.position.y = damp(camera.position.y, camPos.y, k, dt0); camera.position.z = damp(camera.position.z, camPos.z, k, dt0);
  curLook.x = damp(curLook.x, camLook.x, k, dt0); curLook.y = damp(curLook.y, camLook.y, k, dt0); curLook.z = damp(curLook.z, camLook.z, k, dt0);
  if (Math.abs(camera.fov - c.fov) > 0.05) { camera.fov = damp(camera.fov, c.fov, k, dt0); camera.updateProjectionMatrix(); }
  camera.lookAt(curLook);
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - rdt * 1.6); const s = G.shake * G.shake * 0.5; camera.position.x += (Math.random() - 0.5) * s; camera.position.y += (Math.random() - 0.5) * s; }
  renderer.render(scene, camera);
});

function updateThor(dt) {
  const th = G.thor, H = G.hammer;
  const moving = G.aim.active && G.aim.kind === 'recall';
  const prevX = th.x;
  if (!moving) th.tx = th.x;
  th.x = th.x + clamp(th.tx - th.x, -6 * dt, 6 * dt);
  const v = dt > 0 ? (th.x - prevX) / dt : 0;
  if (Math.abs(v) > 0.3) { th.walk += dt * 11; sfx.step(); } else th.walk = damp(th.walk, Math.round(th.walk / Math.PI) * Math.PI, 8, dt);
  thor.root.position.x = th.x; cs.position.x = th.x;
  // 朝向：瞄准时朝目标；锤在外时朝锤
  let face = th.face;
  if (G.aim.active && G.aim.kind === 'throw') face = Math.atan2(G.aim.x - th.x, G.aim.z);
  else if (H.state !== 'hand') face = Math.atan2(H.pos.x - th.x, H.pos.z);
  th.face = face;
  let ry = thor.root.rotation.y, d = face - ry; d = Math.atan2(Math.sin(d), Math.cos(d));
  thor.root.rotation.y = ry + d * (1 - Math.exp(-10 * dt));
  // 腿
  const sw = Math.sin(th.walk) * 0.35;
  thor.legs[0].rotation.x = sw; thor.legs[1].rotation.x = -sw;
  thor.body.position.y = Math.abs(Math.sin(th.walk)) * 0.03 + Math.sin(T * 1.6) * 0.006;
  // 右臂：扔（抡出）/ 召回（前伸）/ 静止
  th.swing = Math.max(0, th.swing - dt * 2.6);
  const aimingThrow = G.aim.active && G.aim.kind === 'throw';
  let rx = ARM_REST.r[0], rz = ARM_REST.r[2], fx = -0.3;
  if (aimingThrow) { rx = -2.5; rz = -0.35; fx = -0.9; }                       // 举锤蓄力
  else if (th.swing > 0) { const s = th.swing; rx = -2.5 * Math.max(0, s * 2 - 1) + (-0.9) * Math.min(1, (1 - s) * 2) * s * 2; fx = -0.2; }
  if (H.state === 'wind' || H.state === 'back' || H.state === 'hop' || (G.aim.active && G.aim.kind === 'recall')) { rx = -1.45; rz = -0.1; fx = -0.05; }
  R_ARM.arm.rotation.x = damp(R_ARM.arm.rotation.x, rx, 14, dt); R_ARM.arm.rotation.z = damp(R_ARM.arm.rotation.z, rz, 14, dt);
  R_ARM.fore.rotation.x = damp(R_ARM.fore.rotation.x, fx, 14, dt);
  // 左臂随步摆
  L_ARM.arm.rotation.x = damp(L_ARM.arm.rotation.x, ARM_REST.l[0] - sw * 0.6, 10, dt);
  thor.cape.rotation.x = -0.03 - Math.abs(v) * 0.05 + Math.sin(T * 1.3) * 0.02;
  thor.cape.rotation.z = clamp(-v * 0.04, -0.15, 0.15);
}

function updateHammer(dt) {
  const H = G.hammer;
  if (H.state === 'hand') {
    // 雷已满：手中锤子噼啪
    if (G.charge >= 4) { handPos(tmpV); crackle(tmpV, 0.35); } else arcs.forEach(a => a.hide());
    return;
  }
  if (H.state === 'out') {
    const step = 15 * dt / H.len, t0 = H.t; H.t = Math.min(1, H.t + step);
    const ax = H.a.x + (H.b.x - H.a.x) * t0, az = H.a.z + (H.b.z - H.a.z) * t0;
    H.pos.lerpVectors(H.a, H.b, H.t);
    sweepHits(ax, az, H.pos.x, H.pos.z);
    const e = H.t < 0.8 ? 0 : (H.t - 0.8) / 0.2;
    H.pos.y = FLY_Y + (LAND_Y - FLY_Y) * e * e;
    hammer.position.copy(H.pos);
    hammer.rotation.set(Math.PI + (1 - H.t) * H.spinTotal, H.heading, 0, 'YXZ');
    humSet(H.t);
    // 拖尾（锤头位置）
    tmpV.set(0, 0.27, 0).applyQuaternion(hammer.quaternion).add(hammer.position);
    trail.color.set(H.armed ? 0x9fd0ff : 0xc09048); pushTrail(tmpV); trail.set(trailPts, trailN, camera, t => t * t * 0.9, t => 0.3 + t);
    if (H.armed) crackle(H.pos, 0.6); else arcs.forEach(a => a.hide());
    if (H.t >= 1) land();
    return;
  }
  // 落地：微微嗡动
  hamMark.visible = H.state === 'landed';
  if (H.state === 'landed') {
    hamMark.position.set(H.pos.x, 0, H.pos.z); hamMark.children[0].scale.setScalar(1 + Math.sin(T * 6) * 0.12);
    fadeTrail(dt);
    hammer.position.y = LAND_Y + Math.sin(T * 30) * 0.002;
    arcs.forEach(a => a.hide());
    if (aliveCount() === 0 && !G.aim.active) { G.thor.tx = G.thor.x; doRecall(); }
    return;
  }
  if (H.state === 'wind') { // 起锤：抖动、升起，电弧连到手
    H.wind += dt;
    const k = Math.min(1, H.wind / 0.22);
    hammer.position.set(H.a.x + (Math.random() - 0.5) * 0.04, LAND_Y + k * (FLY_Y - LAND_Y), H.a.z + (Math.random() - 0.5) * 0.04);
    H.pos.copy(hammer.position);
    crackle(H.pos, 0.5);
    humSet(k * 0.2);
    if (k >= 1) {
      H.state = 'back'; H.speed = 4; H.a.copy(H.pos); trailN = 0;
      handPos(tmpV2); tmpV2.y = FLY_Y;
      const blk = firstBlock(H.pos.x, H.pos.z, tmpV2.x, tmpV2.z);
      H.block = blk;
      routes.add('back', H.pos.x, H.pos.z, blk ? blk.x : tmpV2.x, blk ? blk.z : tmpV2.z);
    }
    return;
  }
  if (H.state === 'back') {
    handPos(tmpV2);
    H.speed = Math.min(28, H.speed + 46 * dt);
    const goal = H.block ? tmpV.set(H.block.x, FLY_Y, H.block.z) : tmpV.copy(tmpV2);
    const dir = tmpV2.subVectors(goal, H.pos); const dist = dir.length();
    const stepL = H.speed * dt;
    const px = H.pos.x, pz = H.pos.z;
    if (dist <= stepL + 0.05) H.pos.copy(goal); else H.pos.addScaledVector(dir.normalize(), stepL);
    sweepHits(px, pz, H.pos.x, H.pos.z);
    hammer.position.copy(H.pos);
    if (dist > 0.01) { tmpV2.subVectors(goal, H.pos).normalize(); if (tmpV2.lengthSq() > 0.5) hammer.quaternion.setFromUnitVectors(UPV, tmpV2); }
    humSet(H.speed / 28);
    crackle(H.pos, 0.55);
    tmpV2.set(0, 0.27, 0).applyQuaternion(hammer.quaternion).add(hammer.position);
    trail.color.set(0x5aa8ff); pushTrail(tmpV2); trail.set(trailPts, trailN, camera, t => t * t * 0.8, t => 0.4 + t * 1.2);
    if (dist <= stepL + 0.05) {
      if (H.block) { // 撞柱：弹起越过冰柱飞回
        sfx.pillar(); H.block.p.shake = 0.5; sparks.burst(H.pos.x, 1, H.pos.z, tmpV.set(0, 0, 1), 10, 0.6); G.shake = Math.max(G.shake, 0.15);
        H.state = 'hop'; H.hopT = 0; H.a.copy(H.pos); H.block = null;
      } else { humStop(); trail.hide(); arcs.forEach(a => a.hide()); catchHammer(false); afterCatch(); }
    }
    return;
  }
  if (H.state === 'hop') {
    H.hopT += dt / 0.6;
    handPos(tmpV2);
    const t = Math.min(1, H.hopT);
    H.pos.lerpVectors(H.a, tmpV2, t); H.pos.y += Math.sin(t * Math.PI) * 2.2;
    hammer.position.copy(H.pos); hammer.rotation.x += dt * 14;
    crackle(H.pos, 0.4); fadeTrail(dt);
    if (t >= 1) { humStop(); trail.hide(); arcs.forEach(a => a.hide()); catchHammer(false); afterCatch(); }
  }
}
const UPV = new THREE.Vector3(0, 1, 0);
function land() {
  const H = G.hammer;
  H.state = 'landed'; H.pos.y = LAND_Y; hammer.position.copy(H.pos); hammer.rotation.set(Math.PI, H.heading, 0, 'YXZ');
  humStop(); sfx.land();
  routes.add('out', H.a.x, H.a.z, H.b.x, H.b.z);
  rings.spawn(H.pos.x, H.pos.z, 0.9, 0xffe0a0, 0.4); G.shake = Math.max(G.shake, 0.12);
  if (H.block) { sfx.pillar(); H.block.shake = 0.5; sparks.burst(H.pos.x, 1, H.pos.z, tmpV.set(0, 0, 1), 10, 0.6); H.block = null; }
  if (H.armed) thunderStrike(H.pos.x, H.pos.z);
  if (G.firstRecall && aliveCount() > 0) hint('drag', 'Hold, slide to aim, release to recall');
  renderHud();
}
function pushTrail(p) {
  if (trailN < trailPts.length) trailN++;
  for (let i = 0; i < trailN - 1; i++) trailPts[i].copy(trailPts[i + 1]);
  trailPts[trailN - 1].copy(p);
  // 只保留最近 2 米：帧率低时拖尾也不会拉成一整条
  let L = 0, k = trailN - 1;
  while (k > 0) { L += trailPts[k].distanceTo(trailPts[k - 1]); if (L > 2) break; k--; }
  if (k > 0) { const cut = k; for (let i = 0; i < trailN - cut; i++) trailPts[i].copy(trailPts[i + cut]); trailN -= cut; }
}
function fadeTrail() { if (trailN > 1) { trailN--; for (let i = 0; i < trailN; i++) trailPts[i].copy(trailPts[i + 1]); trail.set(trailPts, trailN, camera, t => t * t * 0.6); } else trail.hide(); }
let arcT = 0;
function crackle(p, size) {
  arcT -= 1 / 60;
  if (arcT > 0) return; arcT = 0.05;
  arcs.forEach((a, k) => {
    const ang = Math.random() * 6.28, el = (Math.random() - 0.3) * 2;
    tmpV.set(p.x + Math.cos(ang) * size, p.y + el * size * 0.6, p.z + Math.sin(ang) * size);
    zigzag(arcPts[k], p, tmpV, 10, size * 0.5); a.set(arcPts[k], 10, camera, t => 1 - t * 0.7);
  });
}

function updateEnemies(dt) {
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const u = e.mesh.userData;
    e.flinch = Math.max(0, e.flinch - dt * 2.5);
    u.up.rotation.x = 0.42 + Math.sin(G.clock * 2 + e.ph) * 0.04 - e.flinch * 0.5;
    u.arms[0].rotation.x = -0.35 + Math.sin(G.clock * 2 + e.ph) * 0.08; u.arms[1].rotation.x = -0.35 - Math.sin(G.clock * 2 + e.ph) * 0.08;
    const gs = (e.mark || e.alarm > 0 ? 0.1 : 0.055) * (1 + Math.sin(G.clock * 9) * 0.15 * (e.mark ? 1 : 0));
    u.glows.forEach(g => g.scale.setScalar(gs));
    if (u.ring.visible) u.ring.scale.setScalar((e.boss ? 0.55 : 0.5) + Math.sin(G.clock * 8) * 0.04);
    if (e.shield) u.shield.rotation.y = Math.sin(G.clock * 1.5 + e.ph) * 0.1;
    e.alarm = Math.max(0, e.alarm - dt);
    e.mesh.position.set(e.x, 0, e.z);
  }
}

function updateAim(dt) {
  const A = G.aim, H = G.hammer;
  if (!A.active) return;
  A.held += dt;
  if (A.kind === 'throw') {
    handPos(tmpV);
    const blk = firstBlock(tmpV.x, tmpV.z, A.x, A.z);
    const ex = blk ? blk.x : A.x, ez = blk ? blk.z : A.z;
    setLine(pvThrow, tmpV.x, tmpV.z, ex, ez, T);
    targetRing.visible = true; targetRing.position.set(ex, 0.07, ez); targetRing.scale.setScalar(1 + Math.sin(T * 8) * 0.08);
    targetRing.material.color.set(G.charge >= 4 ? 0xbfe6ff : 0xffd27a);
    blockMark.visible = !!blk; if (blk) blockMark.position.set(blk.p.x, 0.07, blk.p.z);
    markLine(tmpV.x, tmpV.z, ex, ez);
    // 满雷：落点范围圈
    if (G.charge >= 4) { targetRing.scale.setScalar(4.6 + Math.sin(T * 8) * 0.1); for (const e of G.enemies) if (e.alive && Math.hypot(e.x - ex, e.z - ez) < 1.9 + e.r * 0.5) { e.mesh.userData.ring.visible = true; e.mesh.userData.ring.material = GM.ring; e.mark = 1; } }
  } else {
    // 召回预览：锤 → 雷神手（雷神正在走向手指位置）
    handPos(tmpV); const hx = tmpV.x, hz = tmpV.z;
    const blk = firstBlock(H.pos.x, H.pos.z, hx, hz);
    const ex = blk ? blk.x : hx, ez = blk ? blk.z : hz;
    setLine(pvBack, H.pos.x, H.pos.z, ex, ez, -T * 1.3);
    pvBack.tex.offset.y = T * 2.2; // 箭头朝雷神流动
    blockMark.visible = !!blk; if (blk) blockMark.position.set(blk.p.x, 0.07, blk.p.z);
    markLine(H.pos.x, H.pos.z, ex, ez);
    // 第 4 关：巨人看到召回线会躲开（按住 0.35 秒后开始挪步）
    if (A.held > 0.35) for (const e of G.enemies) {
      if (!e.alive || !e.dodge) continue;
      const d = segPointDist(H.pos.x, H.pos.z, ex, ez, e.x, e.z);
      if (d < e.r + HR + 0.5) {
        const dx = ex - H.pos.x, dz = ez - H.pos.z, L = Math.hypot(dx, dz) || 1;
        let nx = -dz / L, nz = dx / L; // 法线
        const side = (e.x - H.pos.x) * nx + (e.z - H.pos.z) * nz; if (side < 0) { nx = -nx; nz = -nz; }
        e.x = clamp(e.x + nx * 1.5 * dt, -2.2, 2.2); e.z = clamp(e.z + nz * 1.5 * dt, -13, -3);
        e.alarm = 0.3;
      }
    }
  }
}

// ---------- 测试只读接口 ----------
window.__game = {
  get mission() { return G.mission; }, get phase() { return G.phase; }, get hammers() { return G.hammers; }, get charge() { return G.charge; },
  get hammerState() { return G.hammer.state; }, get hammerPos() { return { x: G.hammer.pos.x, z: G.hammer.pos.z }; },
  get thorX() { return G.thor.x; }, get clock() { return G.clock; }, get results() { return G.results.map(r => ({ stars: r.stars, used: r.used })); },
  get enemies() { return G.enemies.map(e => ({ x: e.x, z: e.z, r: e.r, alive: e.alive, shield: e.shield, boss: e.boss, hp: e.hp })); },
  get pillars() { return G.pillars.map(p => ({ x: p.x, z: p.z, r: p.r })); },
  hand() { handPos(tmpV); return { x: tmpV.x, z: tmpV.z }; },
  toScreen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return { x: (v.x + 1) / 2 * viewW, y: (1 - v.y) / 2 * viewH }; }
};

// 测试辅助：?m=N 直接从第 N+1 关开始（仅用于测试跳关）
setupMission(clamp(Number(Q.get('m')) || 0, 0, LEVELS.length - 1));
