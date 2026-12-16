// 五个房间（关卡）的几何 + 碰撞数据。单位：缩小的蚁人身高 ≈ 1；变大后 ×BIG。
// 北 = -z（屏幕上方）。碰撞盒 {x0,x1,z0,z1,y0,y1}：y0>0 的盒子底下有缝（门缝/床底），只有小号能钻。
import * as THREE from 'three';
import { MAT, M, RB, V3, crumbGeo, makeChip, makeSpoon, makeBook, makeToyCar, blockMat, puddleGeo } from './props.js';

export const BIG = 20;

class Level {
  constructor(o) {
    Object.assign(this, { group: new THREE.Group(), boxes: [], ramps: [], water: [], books: [], blocks: [], cars: [], drips: [], checkpoints: [], steps: [], occluders: [], anim: [] }, o);
  }
  add(o) { this.group.add(o); return o; }
  col(x0, x1, z0, z1, y0, y1, extra = {}) { const b = { x0, x1, z0, z1, y0, y1, ...extra }; this.boxes.push(b); return b; }
  // 带碰撞的圆角盒
  solid(x0, x1, z0, z1, y0, y1, mat, r = 0.3, collide = true) {
    const m = M(RB(x1 - x0, y1 - y0, z1 - z0, r), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); this.add(m);
    if (collide) this.col(x0, x1, z0, z1, y0, y1);
    return m;
  }
  // 挡住镜头时会变半透明
  occ(mesh) { mesh.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.transparent = true; c.userData.baseOpacity = c.material.opacity; } }); this.occluders.push({ mesh, box: new THREE.Box3().setFromObject(mesh), k: 1 }); return mesh; }
  puddle(x0, x1, z0, z1, mat = MAT.puddle, seed = 1) {
    const g = puddleGeo(x1 - x0 + 1.5, z1 - z0 + 1.5, seed), m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, 0.06, (z0 + z1) / 2); m.receiveShadow = true; m.renderOrder = 2; this.add(m);
    const rimG = new THREE.EdgesGeometry(g, 1); const rim = new THREE.LineSegments(rimG, new THREE.LineBasicMaterial({ color: '#eaf8ff', transparent: true, opacity: 0.85 })); rim.userData.ownMat = true; rim.position.copy(m.position); rim.position.y += 0.02; this.add(rim);
    this.water.push({ x0: x0 + 0.4, x1: x1 - 0.4, z0: z0 + 0.4, z1: z1 - 0.4, mesh: m });
    return m;
  }
  book({ x0, x1, zp, thick = 1.8, h = 13, hex, leanH = null, D = 10 }) {
    const pivot = new THREE.Group(); pivot.position.set((x0 + x1) / 2, 0, zp); this.add(pivot);
    const mesh = makeBook(x1 - x0, h, thick, hex); pivot.add(mesh);
    const stand = this.col(x0, x1, zp, zp + thick, 0, h, { book: true });
    const b = { x0, x1, zp, thick, h, leanH, D, pivot, stand, state: 'stand', t: 0, angle: 0,
      final: leanH ? Math.PI / 2 - Math.atan2(leanH, D) : Math.PI / 2 };
    this.books.push(b); return b;
  }
  block({ x0, x1, z0, size, letter, hex, zMin, zMax }) {
    const g = new THREE.Group(); const mats = ['A', 'B', 'C', 'D', 'E', 'F'].map((l, i) => blockMat(i === 4 ? letter : l, [hex, '#2f6db5', '#3a9d5d', '#e0a526', hex, '#8a4fb5'][i]));
    const m = new THREE.Mesh(RB(size, size, size, 0.35), mats); m.castShadow = m.receiveShadow = true; m.position.y = size / 2; g.add(m);
    this.add(g);
    const box = this.col(x0, x1, z0, z0 + size, 0, size, { block: true });
    const b = { box, g, size, zMin, zMax, pushing: 0 }; g.position.set((x0 + x1) / 2, 0, z0 + size / 2);
    this.blocks.push(b); return b;
  }
  car({ zc, xa, xb, x, speed, hex, len = 6, w = 3.6, h = 3.4 }) {
    const c = makeToyCar(len, w, h, hex); this.add(c.group);
    const car = { zc, xa, xb, x, dir: -1, speed, len, w, h, ...c, stopT: 0 };
    this.cars.push(car); return car;
  }
  drip(x, z, period, phase, top = 16) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 12), MAT.dripDrop); drop.scale.set(1, 1.5, 1); drop.visible = false; this.add(drop);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 32), MAT.warn.clone()); ring.userData.ownMat = true; ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); ring.renderOrder = 3; this.add(ring);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), MAT.ring); spot.rotation.x = -Math.PI / 2; spot.position.set(x, 0.07, z); this.add(spot);
    this.drips.push({ x, z, period, phase, top, drop, ring, prev: 0 });
  }
  chipAt(x, y, z) { const c = makeChip(1); c.group.position.set(x, y, z); this.add(c.group); this.chip = { x, y, z, ...c }; }
}

// ---------- 房间外壳：地面 + 三面墙 + 踢脚线 + 边界碰撞 ----------
function room(L, { W0, W1, N, S, wall, floor, floorOffset = [0, 0], wallH = 90, skipWalls = [] }) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), floor); f.rotation.x = -Math.PI / 2; f.position.set(floorOffset[0], 0, floorOffset[1]); f.receiveShadow = true; L.add(f);
  const pm = MAT.plaster(wall);
  if (!skipWalls.includes('N')) { L.add(M(new THREE.BoxGeometry(W1 - W0 + 40, wallH, 3), pm, (W0 + W1) / 2, wallH / 2, N - 1.5)); L.add(M(RB(W1 - W0, 5.2, 1.1, 0.35), MAT.trim, (W0 + W1) / 2, 2.6, N + 0.55)); }
  for (const [side, x] of [['W', W0], ['E', W1]]) { if (skipWalls.includes(side)) continue; const s = side === 'W' ? -1 : 1;
    L.add(M(new THREE.BoxGeometry(3, wallH, S - N + 40), pm, x + s * 1.5, wallH / 2, (N + S) / 2));
    L.add(M(RB(1.1, 5.2, S - N, 0.35), MAT.trim, x - s * 0.55, 2.6, (N + S) / 2)); }
  L.col(W0 - 40, W0, N - 40, S + 40, 0, 200); L.col(W1, W1 + 40, N - 40, S + 40, 0, 200);
  L.col(W0 - 40, W1 + 40, N - 40, N, 0, 200); L.col(W0 - 40, W1 + 40, S, S + 40, 0, 200);
  L.bounds = { W0, W1, N, S };
}

function scatterCrumbs(L, n, cx, cz, R, seed = 7, avoid = () => false) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * R, sz = 0.08 + Math.pow(rnd(), 2.2) * 0.6;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.8; if (avoid(x, z)) continue;
    const c = M(crumbGeo(1 + (i % 4), 0.55 + (i % 3) * 0.12), MAT.crumb, x, sz * 0.3, z); c.scale.setScalar(sz); c.rotation.set(rnd() * 0.6, rnd() * 6, rnd() * 0.6); L.add(c);
  }
}
function dust(L, cx, cz, w, d, hgt, n = 120, color = 'rgba(255,236,200,1)') {
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = cx + (rnd() - 0.5) * w; p[i * 3 + 1] = 0.3 + rnd() * hgt; p[i * 3 + 2] = cz + (rnd() - 0.5) * d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.12, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.userData.ownMat = true; L.add(pts); L.anim.push((dt, t) => { pts.rotation.y = Math.sin(t * 0.05) * 0.05; pts.position.y = Math.sin(t * 0.3) * 0.2; });
}

// ======================= 1. 厨房 =======================
function kitchen() {
  const L = new Level({ id: 1, name: 'Kitchen', goal: 'Get the quantum chip in the pantry', par: 40,
    light: { sun: '#ffdcae', sunI: 4.2, sunDir: [26, 34, 22], sky: '#fff1dc', ground: '#8a6a4a', hemiI: 0.42, env: 0.42, fog: '#d8bf98', bg: ['#e9d2ad', '#d8bf98', '#c9ab80'] } });
  const WZ = -24;
  room(L, { W0: -20, W1: 16, N: -52, S: 12, wall: '#d9c29e', floor: MAT.floorTile('kit', {}, 8), floorOffset: [1.2, 0.9], skipWalls: ['W', 'E'] });
  // 西侧橱柜（胡桃木）+ 东侧岛台
  const cab = MAT.wood('walnut', 5, 0, { bumpScale: 2.4, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.28 });
  for (const [x, s] of [[-20, 1], [16, -1]]) {
    L.add(M(new THREE.BoxGeometry(2, 4.5, 40), MAT.kick, x - s * 3, 2.25, -6));
    L.add(M(new THREE.BoxGeometry(14, 70, 40), MAT.kick, x - s * 8, 39, -6));
    for (let k = 0; k < 2; k++) { const z = WZ + 11 + k * 20.4; L.add(M(RB(1.8, 66, 20, 0.4), cab, x, 4.6 + 33, z)); L.add(M(new THREE.CapsuleGeometry(0.45, 9, 4, 14), MAT.steel, x + s * 1.4, 64, z + 7 * s)); }
  }
  // 门墙 + 门（门缝 1.6）
  const DX0 = -8, DX1 = 12, DH = 62, gap = 1.6, pm = MAT.plaster('#d9c29e');
  L.occ(L.add(M(new THREE.BoxGeometry(DX0 + 20, 90, 3), pm, (DX0 - 20) / 2, 45, WZ - 1.5)));
  L.occ(L.add(M(new THREE.BoxGeometry(16 - DX1, 90, 3), pm, (DX1 + 16) / 2, 45, WZ - 1.5)));
  L.occ(L.add(M(new THREE.BoxGeometry(DX1 - DX0, 90 - DH, 3), pm, (DX0 + DX1) / 2, DH + (90 - DH) / 2, WZ - 1.5)));
  L.col(-20, DX0, WZ - 3, WZ, 0, 200); L.col(DX1, 16, WZ - 3, WZ, 0, 200);
  L.add(M(RB(DX0 + 20 - 3, 5.2, 1.1, 0.35), MAT.trim, (DX0 - 3 - 20) / 2, 2.6, WZ + 0.55));
  for (const x of [DX0 - 1.5, DX1 + 1.5]) L.occ(L.add(M(RB(3, DH + 3, 1.6, 0.4), MAT.trim, x, (DH + 3) / 2, WZ + 0.8)));
  const doorMat = MAT.wood('oak', 3), railMat = MAT.wood('oak', 8, Math.PI / 2);
  const door = new THREE.Group(); door.position.set((DX0 + DX1) / 2, gap, WZ - 1.5);
  const dw = DX1 - DX0 - 0.4, dh = DH - gap - 0.2;
  door.add(M(RB(dw, dh, 1.8, 0.25), doorMat, 0, dh / 2, 0));
  for (const x of [-dw / 2 + 1.6, dw / 2 - 1.6]) door.add(M(RB(3.2, dh, 0.8, 0.3), doorMat, x, dh / 2, 1.1));
  for (const y of [1.8, dh * 0.48, dh - 1.8]) door.add(M(RB(dw - 6.4, 3.6, 0.8, 0.3), railMat, 0, y, 1.1));
  L.occ(L.add(door));
  L.col(DX0, DX1, WZ - 2.4, WZ - 0.6, gap, DH);
  L.add(M(RB(dw + 3, 0.35, 3.4, 0.15, 2), MAT.steel, (DX0 + DX1) / 2, 0.17, WZ - 1.5));
  // 储物间：暖光、货架罐子、饼干铁罐（芯片在罐顶）
  L.add(M(new THREE.BoxGeometry(3, 90, 30), pm, -21.5, 45, -40)); L.add(M(new THREE.BoxGeometry(3, 90, 30), pm, 17.5, 45, -40));
  L.col(-60, -20, -60, WZ - 3, 0, 200); L.col(16, 60, -60, WZ - 3, 0, 200);
  const shelfWood = MAT.wood('beech', 14, Math.PI / 2);
  for (const y of [14, 30]) L.add(M(RB(36, 1.2, 8, 0.2), shelfWood, -2, y, -48));
  const jarCols = ['#c0392b', '#e8b04a', '#5b8c5a', '#d9d2c3'];
  for (let i = 0; i < 6; i++) { const x = -16 + i * 6, y = i % 2 ? 30.6 : 14.6;
    const jar = M(new THREE.CylinderGeometry(2.2, 2.2, 6.5, 28), MAT.ceramic, x, y + 3.25, -48); L.add(jar);
    L.add(M(new THREE.CylinderGeometry(2.35, 2.35, 1.1, 28), MAT.plastic(jarCols[i % 4]), x, y + 7, -48)); }
  const tin = new THREE.Group(); tin.position.set(2, 0, -44); L.add(tin);
  tin.add(M(new THREE.CylinderGeometry(3.2, 3.2, 4.6, 40), MAT.metal('#a8262a', 0.25), 0, 2.3, 0));
  tin.add(M(new THREE.CylinderGeometry(3.35, 3.35, 0.6, 40), MAT.gold, 0, 4.75, 0));
  for (const y of [0.6, 3.9]) tin.add(M(new THREE.TorusGeometry(3.22, 0.12, 8, 40).rotateX(Math.PI / 2), MAT.gold, 0, y, 0));
  L.col(-1.2, 5.2, -47.2, -40.8, 0, 5);
  L.chipAt(2, 5.05, -44);
  const pl = new THREE.PointLight('#ff9f45', 700, 60, 1.5); pl.position.set(2, 12, -36); L.add(pl);
  // 水洼（缩小时是湖）
  L.puddle(-20, 16, -10, -3, MAT.puddle, 3);
  // 木勺（横躺的矮墙：小号要绕，大号一步跨过）
  const spoon = makeSpoon(1); spoon.position.set(-3, 0, -17); L.add(spoon);
  L.col(-6.4, 0.8, -19.4, -14.6, 0, 1.15); L.col(0.8, 16, -17.75, -16.25, 0, 1.35);
  // 水珠、碎屑、糖粒、饼干块
  for (const [x, z, r] of [[-14, 4, 1.35], [-11.5, 2.2, 0.5], [-16.5, 1.4, 0.7], [9, 7, 0.4]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), MAT.drop); d.scale.set(r, r * 0.62, r); d.position.set(x, r * 0.45, z); d.receiveShadow = true; L.add(d); if (r > 1) L.col(x - r, x + r, z - r, z + r, 0, r * 1.1); }
  scatterCrumbs(L, 28, -2, -12, 22, 7, (x, z) => (z < -2 && z > -11) || Math.hypot(x, z - 6) < 2);
  scatterCrumbs(L, 10, 2, -36, 10, 19, (x, z) => Math.hypot(x - 2, z + 44) < 4);
  const cookie = new THREE.Group(); cookie.position.set(10, 0, 3); cookie.rotation.y = 0.9; L.add(cookie);
  { const c = M(crumbGeo(9, 0.38), MAT.crumb, 0, 0.55, 0); c.scale.set(2.6, 2.4, 2.1); cookie.add(c);
    for (const [x, y, z, r] of [[0.6, 1.25, 0.3, 0.42], [-0.9, 1.05, -0.4, 0.35], [0.2, 0.9, -1.2, 0.3]]) { const ch = M(crumbGeo(2, 0.8), MAT.choc, x, y, z); ch.scale.set(r, r * 0.9, r); cookie.add(ch); } }
  L.col(8, 12, 1, 5, 0, 1.6);
  for (let i = 0; i < 10; i++) { const sz = 0.16 + (i % 3) * 0.06, c = M(RB(1, 1, 1, 0.12, 2), MAT.sugar, 3 + (i * 1.7) % 5, sz / 2, 4 + (i * 2.3) % 4); c.scale.setScalar(sz); c.rotation.y = i; L.add(c); }
  dust(L, 0, -6, 36, 30, 12);
  L.start = { x: 0, z: 6 };
  L.checkpoints = [{ x: 0, z: 6 }, { x: -12, z: -13 }, { x: 2, z: -30 }];
  // 步骤链：引导系统取第一个未完成的步骤。need = 这一步需要的体型（不符就让按钮跳动）
  L.steps = [
    { text: 'Grow to wade the puddle', label: 'Wade', need: 'big', at: [-2, 0, -6.5], done: (L, P) => P.z < -10.5 },
    { text: 'Shrink to slip under the door', label: 'Door gap', need: 'small', at: [2, 0.8, -25.5], done: (L, P) => P.z < -27.5 },
    { text: 'Grow to reach the chip on the tin', label: 'Chip', need: 'big', at: [2, 5.6, -44] }
  ];
  return L;
}

// ======================= 2. 书房 =======================
function study() {
  const L = new Level({ id: 2, name: 'Study', goal: 'The chip is under the laptop', par: 55,
    light: { sun: '#ffe2b8', sunI: 3.8, sunDir: [30, 36, 10], sky: '#f4ead8', ground: '#6a5038', hemiI: 0.45, env: 0.4, fog: '#a99a80', bg: ['#b9ab90', '#a99a80'] } });
  room(L, { W0: -26, W1: 26, N: -46, S: 12, wall: '#5d7a70', floor: MAT.floorPlanks('studyoak', 'oak', 4.5) });
  // 电源线（横穿房间的矮墙）
  const cable = M(new THREE.CylinderGeometry(0.6, 0.6, 52, 20).rotateZ(Math.PI / 2), MAT.rubber, 0, 0.6, -4); L.add(cable);
  L.col(-26, 26, -4.7, -3.3, 0, 1.2);
  const plug = new THREE.Group(); plug.position.set(18, 0, -4); L.add(plug);
  plug.add(M(RB(3, 1.8, 2.2, 0.4), MAT.plastic('#e8e4dc'), 0, 0.9, 0)); for (const s of [-1, 1]) plug.add(M(new THREE.BoxGeometry(1.2, 0.16, 0.4), MAT.steel, 2, 0.9, s * 0.5));
  L.col(16.5, 20.5, -5.1, -2.9, 0, 1.8);
  // 书桌（实心台面 7.5 高，胡桃木 + 抽屉）
  const top = MAT.wood('walnut', 21, Math.PI / 2, { clearcoat: 0.7, clearcoatRoughness: 0.18 });
  L.add(M(RB(31, 0.8, 21, 0.25), top, -10.9, 7.1, -36));
  const drawerMat = MAT.wood('walnut', 23);
  L.add(M(new THREE.BoxGeometry(30, 6.7, 19.5), drawerMat, -11, 3.35, -36.4));
  for (let i = 0; i < 3; i++) { const x = -21 + i * 10; L.add(M(RB(9.2, 2.8, 0.6, 0.2), drawerMat, x, 4.6, -26.6)); L.add(M(RB(9.2, 2.8, 0.6, 0.2), drawerMat, x, 1.6, -26.6));
    for (const y of [4.6, 1.6]) L.add(M(new THREE.CapsuleGeometry(0.22, 2.4, 4, 10).rotateZ(Math.PI / 2), MAT.gold, x, y, -26.15)); }
  L.col(-26, 4.6, -46, -26, 0, 7.5);
  // 笔记本：架高 1.6，芯片在底下
  const alu = MAT.metal('#b9bcc2', 0.32);
  L.occ(L.add(M(RB(14, 0.6, 10, 0.25), alu, -15, 9.4, -37))); L.col(-22, -8, -42, -32, 9.1, 9.7);
  const scr = new THREE.Group(); scr.position.set(-15, 9.7, -41.8); scr.rotation.x = 0.22; L.add(scr);
  scr.add(M(RB(14, 9, 0.4, 0.2), alu, 0, 4.5, 0)); scr.add(M(new THREE.BoxGeometry(13, 8, 0.05), MAT.plastic('#0e1418'), 0, 4.6, 0.22)); L.occ(scr);
  L.col(-22, -8, -42.6, -41.2, 9.7, 19);
  for (const x of [-21.4, -8.6]) { L.add(M(RB(1, 1.6, 9, 0.2), MAT.metal('#5a5d63', 0.4), x, 8.3, -37)); L.col(x - 0.6, x + 0.6, -41.5, -32.5, 7.5, 9.1); }
  L.chipAt(-15, 7.5, -37);
  // 台灯、马克杯、铅笔
  L.add(M(new THREE.CylinderGeometry(2.2, 2.6, 0.8, 32), MAT.metal('#2f3a36', 0.35), 0, 7.9, -40)); L.col(-2.4, 2.4, -42.4, -37.6, 7.5, 30);
  L.add(M(new THREE.CylinderGeometry(0.3, 0.3, 14, 12), MAT.chrome, 0, 15, -40));
  const shade = M(new THREE.CylinderGeometry(2, 4.5, 4.5, 32, 1, true), MAT.metal('#2f3a36', 0.35), -2, 22, -38); shade.rotation.z = 0.5; L.add(shade);
  const bulb = new THREE.PointLight('#ffd08a', 220, 40, 1.6); bulb.position.set(-4, 19, -36); L.add(bulb);
  L.add(M(new THREE.CylinderGeometry(1.6, 1.5, 3.4, 28), MAT.ceramic, -2, 9.2, -30)); L.col(-3.7, -0.3, -31.7, -28.3, 7.5, 10.9);
  for (let i = 0; i < 3; i++) { const p = M(new THREE.CylinderGeometry(0.22, 0.22, 7, 6).rotateZ(Math.PI / 2), MAT.plastic(['#f2c14e', '#d24a3c', '#3b6fb6'][i]), -6 - i * 0.6, 7.75, -44 + i * 0.5); p.rotation.y = 0.2 + i * 0.3; L.add(p); }
  // 两本可推倒的大书：左边那本会靠到书桌上变成坡道
  L.book({ x0: -16, x1: -8, zp: -16, hex: '#7a2430', leanH: 7.5, D: 10 });
  L.book({ x0: 10, x1: 18, zp: -16, hex: '#2c4a6e' });
  // 东墙书架
  const shelf = MAT.wood('walnut', 31);
  L.add(M(new THREE.BoxGeometry(6, 60, 30), shelf, 23, 30, -25)); L.col(20, 26, -40, -10, 0, 200);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const hh = 6 + (i * 7 % 4); L.add(M(RB(4, hh, 2.6, 0.15), MAT.cloth(['#7a2430', '#2c4a6e', '#c9a24e', '#3f5a3e', '#5a3f6e'][(i + r) % 5]), 19.6, 12 * r + 1.5 + hh / 2, -38 + i * 3.1)); }
  scatterCrumbs(L, 8, -4, 2, 10, 23);
  dust(L, 0, -14, 40, 36, 14);
  L.start = { x: 0, z: 6 };
  L.checkpoints = [{ x: 0, z: 6 }, { x: 0, z: -9 }, { x: -12, z: -29 }];
  L.steps = [
    { text: 'Grow to step over the cable', label: 'Cable', need: 'big', at: [0, 0.6, -4], done: (L, P) => P.z < -5.5 || L.books[0].state !== 'stand' },
    { text: 'Walk into the red book to push it', label: 'Push', need: 'big', at: [-12, 6, -15], done: L => L.books[0].state !== 'stand' },
    { text: 'Shrink and climb the book ramp', label: 'Climb', need: 'small', at: [-12, 3.8, -21], done: (L, P) => P.y > 6 },
    { text: 'Slip under the laptop for the chip', label: 'Chip', need: 'small', at: [-15, 8, -37] }
  ];
  return L;
}

// ======================= 3. 浴室 =======================
function bathroom() {
  const L = new Level({ id: 3, name: 'Bathroom', goal: 'Dodge the drips under the sink', par: 50,
    light: { sun: '#eaf4ff', sunI: 3.6, sunDir: [-20, 40, 18], sky: '#eef6ff', ground: '#7d8c90', hemiI: 0.55, env: 0.5, fog: '#bcd0d4', bg: ['#d8e8ec', '#bcd0d4'] } });
  const tiles = MAT.floorTile('bath', { tiles: 4, tones: [[236, 238, 236], [226, 230, 230], [240, 242, 240], [120, 168, 186], [230, 234, 232], [222, 228, 228]], grout: [120, 150], groutW: 0.05, bump: 2.2 }, 3.2);
  room(L, { W0: -17, W1: 24, N: -44, S: 12, wall: '#cfe0e3', floor: tiles, skipWalls: ['W'] });
  // 浴缸侧板（西）
  L.add(M(RB(10, 20, 70, 1.2), MAT.ceramic, -22, 10, -16)); L.add(M(RB(11, 1.6, 71, 0.6), MAT.ceramic, -22, 20.4, -16));
  const tap = new THREE.Group(); tap.position.set(-21, 21, -30); L.add(tap); tap.add(M(new THREE.CylinderGeometry(0.6, 0.6, 6, 16), MAT.chrome, 0, 3, 0));
  // 地上的一大片水
  L.puddle(-17, 24, -20, -6, MAT.puddle, 5);
  // 洗手台柜：前板底下有 1.6 的缝；柜子里是暗处的水管
  const vanity = new THREE.MeshPhysicalMaterial({ color: '#e6ecee', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3, bumpMap: MAT.plasterBump, bumpScale: 0.3 });
  L.occ(L.add(M(RB(41, 28.4, 1, 0.3), vanity, 3.5, 1.6 + 14.2, -30.5)));
  L.col(-17, 24, -31, -30, 1.6, 30);
  L.occ(L.add(M(new THREE.BoxGeometry(41, 1, 14), vanity, 3.5, 13, -37.5)));
  L.add(M(new THREE.BoxGeometry(41, 13, 0.6), MAT.plaster('#9fb3b6'), 3.5, 6.5, -43.7));
  L.add(M(RB(46, 2.4, 18, 0.6), MAT.ceramic, 3.5, 31, -36));
  // 水管：P 形存水弯 + 滴水点
  const pipe = new THREE.TorusGeometry(2, 0.55, 12, 24, Math.PI);
  L.add(M(new THREE.CylinderGeometry(0.55, 0.55, 8, 16), MAT.chrome, -1, 9, -39)); L.add(M(pipe, MAT.chrome, 1, 5, -39)).rotation.z = Math.PI;
  L.add(M(new THREE.CylinderGeometry(0.55, 0.55, 4, 16), MAT.chrome, 3, 7, -39)); L.add(M(new THREE.CylinderGeometry(0.55, 0.55, 8, 16).rotateZ(Math.PI / 2), MAT.chrome, 7, 9, -39));
  L.col(-1.8, -0.2, -40, -38, 0, 13); L.col(2.2, 3.8, -40, -38, 2.5, 13);
  const dim = new THREE.PointLight('#bfe0ff', 140, 26, 1.6); dim.position.set(4, 9, -36); L.add(dim);
  L.chipAt(14, 0, -40);
  // 洗手台外的滴水 + 柜子里的滴水
  L.drip(-8, -25, 2.0, 0, 30); L.drip(3, -26, 2.0, 0.7, 30); L.drip(14, -24, 2.0, 1.4, 30);
  L.drip(-1, -33.5, 1.7, 0.2, 12); L.drip(8, -33.5, 1.7, 1.0, 12); L.drip(12, -37.5, 1.7, 0.6, 12);
  // 浴垫（柔软，可走）
  L.add(M(RB(14, 0.5, 9, 0.24), MAT.carpet('mat', [210, 226, 232], [120, 168, 186], 5, 2), 8, 0.25, 4));
  for (const [x, z, r] of [[-6, 3, 0.9], [-2, -2, 0.5], [16, 0, 0.6]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20), MAT.drop); d.scale.set(r, r * 0.62, r); d.position.set(x, r * 0.45, z); L.add(d); }
  dust(L, 4, -18, 40, 40, 14, 80, 'rgba(220,240,255,1)');
  L.start = { x: 0, z: 6 };
  L.checkpoints = [{ x: 0, z: 6 }, { x: -6, z: -22.5, big: true }, { x: -12, z: -33 }];
  L.steps = [
    { text: 'Grow to wade the lake', label: 'Wade', need: 'big', at: [0, 0, -13], done: (L, P) => P.z < -20.5 },
    { text: 'Shrink to slip under the cabinet', label: 'Gap', need: 'small', at: [-3, 0.8, -30.5], done: (L, P) => P.z < -31.5 },
    { text: 'Wait for each drip, then dash to the chip', label: 'Chip', need: 'small', at: [14, 0.6, -40] }
  ];
  return L;
}

// ======================= 4. 儿童房 =======================
function kidsRoom() {
  const L = new Level({ id: 4, name: 'Kids Room', goal: 'Sneak under the bed past the toy car', par: 55,
    light: { sun: '#ffe7c4', sunI: 3.9, sunDir: [24, 36, 20], sky: '#fff0e0', ground: '#6a5a78', hemiI: 0.5, env: 0.42, fog: '#e2c8b0', bg: ['#f0dcc8', '#e2c8b0'] } });
  room(L, { W0: -28, W1: 28, N: -50, S: 12, wall: '#efcfb2', floor: MAT.carpet('kids', [62, 104, 150], [222, 176, 78], 7, 7) });
  // 赛车跑道
  const trk = M(new THREE.BoxGeometry(56, 0.2, 5.4), MAT.plastic('#3a3d44'), 0, 0.1, -23); L.add(trk);
  for (let i = -6; i <= 6; i++) L.add(M(new THREE.BoxGeometry(2, 0.05, 0.3), MAT.plastic('#f5f2ea'), i * 4.2, 0.22, -23));
  for (const z of [-25.8, -20.2]) L.add(M(RB(56, 0.7, 0.5, 0.2), MAT.plastic('#e0453a'), 0, 0.35, z));
  L.car({ zc: -23, xa: -27, xb: 27, x: 12, speed: 13, hex: '#e23b2e' });
  // 可推的字母积木
  L.block({ x0: -11, x1: -5, z0: -14, size: 6, letter: 'A', hex: '#d84a3a', zMin: -25.2, zMax: -14 });
  // 床：侧板下 1.8 的缝，芯片在床底
  const bedWood = MAT.wood('beech', 51, Math.PI / 2, { color: '#ffffff' });
  L.occ(L.add(M(RB(56, 7.2, 1, 0.35), bedWood, 0, 1.8 + 3.6, -33.5)));
  L.col(-28, 28, -34, -33, 1.8, 9);
  L.add(M(RB(56, 7, 17, 2), MAT.cloth('#f2efe6'), 0, 12.5, -42));
  L.add(M(RB(57, 1.4, 18, 0.6), MAT.cloth('#5b86b8'), 0, 15.2, -41.5));
  for (const x of [-26.5, 26.5]) { L.add(M(RB(2, 9, 2, 0.4), bedWood, x, 4.5, -34)); L.col(x - 1, x + 1, -35, -33, 0, 9); }
  L.chipAt(12, 0, -42);
  // 床底：灰尘团、袜子
  for (const [x, z, r] of [[-12, -44, 1.6], [3, -46, 1.1], [20, -38, 1.3]]) { const d = M(new THREE.IcosahedronGeometry(r, 2), MAT.cloth('#a49e98'), x, r * 0.7, z); d.scale.y = 0.7; L.add(d); L.col(x - r, x + r, z - r, z + r, 0, r * 1.2); }
  const sock = M(new THREE.CapsuleGeometry(1.4, 6, 6, 16).rotateZ(Math.PI / 2), MAT.cloth('#d24a3c'), -4, 1, -40); sock.scale.y = 0.45; L.add(sock); L.col(-8.4, 0.4, -41.4, -38.6, 0, 1.3);
  const under = new THREE.PointLight('#ffd9a8', 90, 22, 1.6); under.position.set(6, 5, -40); L.add(under);
  // 散落的积木颗粒（小号要绕开）
  const legoCols = ['#e23b2e', '#f2c14e', '#2f6db5', '#3a9d5d'];
  for (const [x, z, i] of [[-16, -6, 0], [6, -4, 1], [16, -10, 2], [-20, -14, 3], [20, 2, 0]]) {
    const g = new THREE.Group(); g.position.set(x, 0, z); L.add(g); g.add(M(RB(3, 1.2, 1.6, 0.12), MAT.plastic(legoCols[i]), 0, 0.6, 0));
    for (const sx of [-1, 0, 1]) g.add(M(new THREE.CylinderGeometry(0.32, 0.32, 0.3, 14), MAT.plastic(legoCols[i]), sx * 0.95, 1.35, 0)); L.col(x - 1.5, x + 1.5, z - 0.8, z + 0.8, 0, 1.5);
  }
  // 泰迪熊
  const bear = new THREE.Group(); bear.position.set(-21, 0, -2); L.add(bear); const fur = MAT.cloth('#b07a45');
  bear.add(M(new THREE.SphereGeometry(4, 24, 16), fur, 0, 4, 0)); bear.add(M(new THREE.SphereGeometry(2.8, 24, 16), fur, 0, 9.5, 0));
  for (const s of [-1, 1]) { bear.add(M(new THREE.SphereGeometry(1.1, 16, 12), fur, s * 2.1, 11.8, 0)); bear.add(M(new THREE.SphereGeometry(1.6, 16, 12), fur, s * 3.2, 1.6, 2)); bear.add(M(new THREE.SphereGeometry(0.35, 10, 8), MAT.plastic('#111'), s * 1, 10, 2.5)); }
  L.col(-25.5, -16.5, -6.5, 2.5, 0, 12);
  dust(L, 0, -16, 50, 40, 14);
  L.start = { x: 0, z: 6 };
  L.checkpoints = [{ x: 0, z: 6 }, { x: 6, z: -13 }, { x: 0, z: -37 }];
  L.steps = [
    { text: 'Grow and push the A block onto the track', label: 'Push', need: 'big', at: [-8, 3, -17], done: (L, P) => L.blocks[0].box.z0 <= -24 || P.z < -27 },
    { text: 'Shrink, cross the track and go under the bed', label: 'Bed', need: 'small', at: [0, 0.9, -33.5], done: (L, P) => P.z < -34.5 },
    { text: 'Grab the chip under the bed', label: 'Chip', need: 'small', at: [12, 0.6, -42] }
  ];
  return L;
}

// ======================= 5. 客厅 =======================
function livingRoom() {
  const L = new Level({ id: 5, name: 'Living Room', goal: 'The last chip is on the coffee table', par: 65,
    light: { sun: '#ffd49c', sunI: 4.0, sunDir: [-28, 30, 16], sky: '#ffeed8', ground: '#6a4e36', hemiI: 0.44, env: 0.42, fog: '#c7a888', bg: ['#dcbf9e', '#c7a888'] } });
  room(L, { W0: -30, W1: 30, N: -56, S: 12, wall: '#b8a284', floor: MAT.floorPlanks('livwal', 'walnut', 5) });
  const rug = new THREE.Mesh(RB(54, 0.3, 38, 0.14, 2), MAT.carpet('rug', [214, 196, 164], [178, 86, 58], 9, 5)); rug.position.set(0, 0.15, -35); rug.receiveShadow = true; L.add(rug);
  // 沙发（北墙前）
  const sofa = MAT.cloth('#3e5d6e');
  L.add(M(RB(60, 14, 8, 2.5), sofa, 0, 7, -52)); L.add(M(RB(56, 5, 10, 2), sofa, 0, 6, -46.5)); L.col(-30, 30, -56, -50.5, 0, 20); L.col(-28, 28, -51.5, -41.5, 0, 8.5);
  // 果汁（翻倒的杯子）
  L.puddle(-30, 30, -10, -4, MAT.juice, 7);
  const cup = new THREE.Group(); cup.position.set(24, 0, -7); cup.rotation.set(0, 0.6, Math.PI / 2); L.add(cup);
  cup.add(M(new THREE.CylinderGeometry(2.4, 2, 6.4, 28, 1, true), MAT.plastic('#e9f4ff'), 0, 3.2, 0)); L.col(20.5, 27.5, -10, -4, 0, 4.8);
  // 茶几（实心 7.5 高）
  const top = MAT.wood('oak', 61, Math.PI / 2, { clearcoat: 0.7, clearcoatRoughness: 0.15 });
  L.add(M(RB(45, 1, 19, 0.35), top, 0, 7, -39));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.add(M(RB(1.8, 6.5, 1.8, 0.3), top, sx * 20.5, 3.25, -39 + sz * 8));
  L.add(M(RB(42, 0.6, 16, 0.2), top, 0, 2.2, -39));
  L.col(-22, 22, -48, -30, 0, 7.5);
  // 纸巾盒（拱门）：芯片在里面，只有小号进得去
  const box = new THREE.Group(); box.position.set(12, 7.5, -40); L.add(box); const card = MAT.plastic('#e7d9b8');
  box.add(M(RB(8, 3.4, 8, 0.2), card, 0, 1.6 + 1.7, 0)); for (const s of [-1, 1]) box.add(M(RB(0.6, 1.6, 8, 0.1), card, s * 3.7, 0.8, 0));
  box.add(M(new THREE.ConeGeometry(1.4, 2.6, 8), MAT.paper, 0, 6, 0)); L.occ(box);
  L.col(8, 16, -44, -36, 9.1, 12.5); L.col(8, 8.6, -44, -36, 7.5, 9.1); L.col(15.4, 16, -44, -36, 7.5, 9.1);
  L.chipAt(12, 7.5, -40);
  // 杂志、遥控器、杯垫（装饰）
  L.add(M(RB(9, 0.5, 6.5, 0.1), MAT.paper, -14, 7.75, -42)).rotation.y = 0.3;
  L.add(M(RB(2.2, 0.8, 8, 0.4), MAT.plastic('#25272c'), -6, 7.9, -44)); L.col(-7.1, -4.9, -48, -40, 7.5, 8.3);
  // 两本书：中间那本倒向茶几变坡道；右边那本倒在跑道上
  L.book({ x0: -4, x1: 4, zp: -20, hex: '#2f5a3e', leanH: 7.5, D: 10 });
  L.book({ x0: 14, x1: 22, zp: -20, hex: '#8a5a2c' });
  // 跑道 + 玩具车（在书和茶几之间）
  L.add(M(new THREE.BoxGeometry(60, 0.2, 5.4), MAT.plastic('#3a3d44'), 0, 0.4, -25));
  for (const z of [-27.8, -22.2]) L.add(M(RB(60, 0.7, 0.5, 0.2), MAT.plastic('#f2c14e'), 0, 0.55, z));
  L.car({ zc: -25, xa: -29, xb: 29, x: -10, speed: 14, hex: '#2f6db5' });
  // 落地灯
  L.add(M(new THREE.CylinderGeometry(3, 3, 0.8, 28), MAT.metal('#2b2b2b', 0.3), -25, 0.4, -20)); L.add(M(new THREE.CylinderGeometry(0.4, 0.4, 50, 10), MAT.metal('#2b2b2b', 0.3), -25, 25, -20));
  L.col(-28.2, -21.8, -23.2, -16.8, 0, 50);
  const lamp = new THREE.PointLight('#ffc77a', 260, 60, 1.5); lamp.position.set(-22, 30, -24); L.add(lamp);
  scatterCrumbs(L, 14, 8, 2, 12, 31, (x, z) => z < -3);
  dust(L, 0, -20, 50, 40, 16);
  L.start = { x: 0, z: 6 };
  L.checkpoints = [{ x: 0, z: 6 }, { x: -8, z: -15 }, { x: -2, z: -32 }];
  L.steps = [
    { text: 'Grow to cross the sticky juice', label: 'Cross', need: 'big', at: [0, 0, -7], done: (L, P) => P.z < -10.5 || L.books[0].state !== 'stand' },
    { text: 'Walk into the green book to push it', label: 'Push', need: 'big', at: [0, 6, -19], done: L => L.books[0].state !== 'stand' },
    { text: 'Shrink and climb the book ramp', label: 'Climb', need: 'small', at: [0, 3.8, -25], done: (L, P) => P.y > 6 },
    { text: 'Get the chip in the tissue box', label: 'Chip', need: 'small', at: [12, 8, -40] }
  ];
  return L;
}

export const LEVELS = [kitchen, study, bathroom, kidsRoom, livingRoom];
export const LEVEL_NAMES = ['Kitchen', 'Study', 'Bathroom', 'Kids Room', 'Living Room'];

export function disposeLevel(L) {
  L.group.traverse(o => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose(); if (o.material && (o.userData.baseOpacity !== undefined || o.userData.ownMat)) { if (o.userData.ownMat && o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  L.group.removeFromParent();
}
