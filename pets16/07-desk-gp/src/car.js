// 玩具车：合金压铸（金属车漆 + 清漆）或注塑塑料。侧面造型挤出 + 倒角，轮拱镂空，玻璃舱、车顶、尾翼、电镀轮毂、橡胶胎、号码贴花、门缝。
// 本地坐标：+x 车头，+y 上，z 左右。返回的 group 已转成 -z 为车头。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { liveryTex, tireMaps } from './tex.js';

const WB = 2.2, WR = 0.68, AR = 0.84, WY = 0.68; // 轮距半长、轮胎半径、轮拱半径、轮心高
const bottom = 0.42, archA = Math.asin((WY - bottom) / AR), archDx = Math.cos(archA) * AR;
export const CAR = { WB, WR, WY };

// 两种车身：gt（低趴楔形跑车，压铸）/ muscle（方正肌肉车，注塑）。轮拱上方的翼子板要比轮拱高。
function bodyShape(style) {
  const s = new THREE.Shape();
  const arches = () => {
    s.lineTo(-WB - archDx, bottom);
    s.absarc(-WB, WY, AR, Math.PI + archA, -archA, true);
    s.lineTo(WB - archDx, bottom);
    s.absarc(WB, WY, AR, Math.PI + archA, -archA, true);
  };
  if (style === 'gt') {
    s.moveTo(-3.5, 0.6); arches();
    s.lineTo(3.42, 0.46);
    s.quadraticCurveTo(3.72, 0.56, 3.72, 0.86);
    s.quadraticCurveTo(3.7, 1.18, 3.4, 1.28);
    s.quadraticCurveTo(2.9, 1.62, 2.0, 1.68);
    s.quadraticCurveTo(1.6, 1.7, 1.05, 1.68);
    s.lineTo(-1.9, 1.68);
    s.quadraticCurveTo(-2.9, 1.66, -3.42, 1.5);
    s.quadraticCurveTo(-3.68, 1.42, -3.68, 1.18);
    s.lineTo(-3.66, 0.8);
    s.quadraticCurveTo(-3.64, 0.62, -3.5, 0.6);
  } else {
    s.moveTo(-3.55, 0.56); arches();
    s.lineTo(3.5, 0.46);
    s.lineTo(3.66, 0.62);
    s.lineTo(3.7, 1.3);
    s.quadraticCurveTo(3.68, 1.56, 3.45, 1.6);
    s.lineTo(1.2, 1.74);
    s.lineTo(-2.1, 1.76);
    s.lineTo(-3.45, 1.8);
    s.quadraticCurveTo(-3.68, 1.78, -3.68, 1.6);
    s.lineTo(-3.68, 0.66);
    s.quadraticCurveTo(-3.68, 0.56, -3.55, 0.56);
  }
  return s;
}
// 俯视圆角：把车头/车尾的顶点向中线收拢（平面上的圆角，而不只是边倒角）
function pinch(g, rear = 2.7, front = 2.9, kr = 0.2, kf = 0.14) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); let f = 0; if (x < -rear) f = kr * ((-rear - x) / 1.0) ** 2; else if (x > front) f = kf * ((x - front) / 0.85) ** 2; if (f) p.setZ(i, p.getZ(i) * (1 - Math.min(f, 0.3))); }
  g.computeVertexNormals(); return g;
}
function poly(pts) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }
function extrude(shape, depth, bev, seg = 4, curve = 28) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.6, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
}

// 共享材质（按配色缓存）
const shared = {};
function common() {
  if (shared.ok) return shared;
  const tm = tireMaps();
  shared.ok = true;
  shared.rubber = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: tm.map, bumpMap: tm.bump, bumpScale: 1.4, roughnessMap: tm.rough, roughness: 0.92, metalness: 0, sheen: 0.4, sheenRoughness: 0.8, sheenColor: '#3a3a3a' });
  shared.chrome = new THREE.MeshPhysicalMaterial({ color: '#f4f6fa', metalness: 1, roughness: 0.07, clearcoat: 0.6 });
  shared.darkMetal = new THREE.MeshPhysicalMaterial({ color: '#3a3d42', metalness: 0.9, roughness: 0.38 });
  shared.blackPlastic = new THREE.MeshPhysicalMaterial({ color: '#141518', metalness: 0, roughness: 0.48, clearcoat: 0.2 });
  shared.glass = new THREE.MeshPhysicalMaterial({ color: '#1e2833', metalness: 0, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0, transparent: true, opacity: 0.68, envMapIntensity: 2.2, specularIntensity: 1, depthWrite: false });
  shared.interior = new THREE.MeshStandardMaterial({ color: '#1c1d21', roughness: 0.7 });
  shared.lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transmission: 0.0, transparent: true, opacity: 0.45, clearcoat: 1, envMapIntensity: 2 });
  shared.lamp = new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff1c8', emissiveIntensity: 1.4, roughness: 0.2 });
  shared.tail = new THREE.MeshPhysicalMaterial({ color: '#b3121a', emissive: '#7a0008', emissiveIntensity: 0.6, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.92 });
  shared.well = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.9 });
  shared.tailHot = new THREE.MeshStandardMaterial({ color: '#ff4a3a', emissive: '#ff2a1a', emissiveIntensity: 1.2, roughness: 0.2 });
  shared.geo = {
    tire: (() => { const p = [[0.5, -0.3], [0.64, -0.31], [0.71, -0.27], [0.745, -0.19], [0.75, 0], [0.745, 0.19], [0.71, 0.27], [0.64, 0.31], [0.5, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(p, 48); g.rotateX(Math.PI / 2); g.scale(WR / 0.75, WR / 0.75, 1); return g; })(),
    dish: (() => { const p = [[0.001, 0.29], [0.12, 0.3], [0.34, 0.27], [0.5, 0.22], [0.52, 0.1], [0.5, -0.24]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(p, 40); g.rotateX(Math.PI / 2); return g; })(),
    rim: (() => { const g = new THREE.TorusGeometry(0.5, 0.035, 8, 40); g.translate(0, 0, 0.27); return g; })(),
    spoke: new RoundedBoxGeometry(0.1, 0.44, 0.08, 2, 0.03),
    cap: (() => { const g = new THREE.CylinderGeometry(0.11, 0.13, 0.1, 20); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.33); return g; })(),
    nut: (() => { const g = new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6); g.rotateX(Math.PI / 2); return g; })(),
    disc: (() => { const g = new THREE.CylinderGeometry(0.4, 0.4, 0.05, 32); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.12); return g; })()
  };
  return shared;
}

function wheel(C, hubMat, spokes) {
  const w = new THREE.Group(), g = C.geo;
  const tire = new THREE.Mesh(g.tire, C.rubber); tire.castShadow = true; w.add(tire);
  w.add(new THREE.Mesh(g.disc, C.darkMetal));
  const dish = new THREE.Mesh(g.dish, C.darkMetal); w.add(dish);
  w.add(new THREE.Mesh(g.rim, hubMat));
  for (let i = 0; i < spokes; i++) { const s = new THREE.Mesh(g.spoke, hubMat); const a = i / spokes * Math.PI * 2; s.position.set(Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.27); s.rotation.z = -a; w.add(s); }
  w.add(new THREE.Mesh(g.cap, hubMat));
  for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(g.nut, C.chrome); const a = (i + 0.5) / 5 * Math.PI * 2; n.position.set(Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.31); w.add(n); }
  return w;
}

// opt: { style:'gt'|'muscle', paint, roof, stripe, stripe2, num, die:true(合金)/false(塑料), hub:'chrome'|'gold', sponsor }
export function buildCar(opt) {
  const C = common();
  const style = opt.style || 'gt';
  const paint = opt.die !== false
    ? new THREE.MeshPhysicalMaterial({ color: opt.paint, metalness: 0.35, roughness: 0.32, clearcoat: 0.75, clearcoatRoughness: 0.07 })
    : new THREE.MeshPhysicalMaterial({ color: opt.paint, metalness: 0.0, roughness: 0.2, clearcoat: 0.55, clearcoatRoughness: 0.12, specularIntensity: 0.8 });
  const roofMat = new THREE.MeshPhysicalMaterial({ color: opt.roof || opt.paint, metalness: opt.die !== false ? 0.3 : 0, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.08 });
  const hubMat = opt.hub === 'gold' ? new THREE.MeshPhysicalMaterial({ color: '#e5b54c', metalness: 1, roughness: 0.14, clearcoat: 0.5 }) : C.chrome;

  const car = new THREE.Group(); // 外层：世界朝向
  const body = new THREE.Group(); // 车身（侧倾、俯仰在这层做）
  const chassis = new THREE.Group(); // 本地 +x 车头
  chassis.rotation.y = Math.PI / 2; // +x -> -z
  car.add(chassis); chassis.add(body);

  const D = 2.6, BT = 0.22, HW = D / 2 + BT, gt = style === 'gt';
  const shape = bodyShape(style);
  const shell = new THREE.Mesh(pinch(extrude(shape, D, BT, 5)), paint); shell.castShadow = true; shell.receiveShadow = true; body.add(shell);
  const add = (geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; body.add(o); return o; };
  const rb = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, r);

  // 侧面贴花：形状和侧面完全一致（门缝、号码、条纹、字样）
  const pts = shape.getPoints(24).map(v => [v.x, v.y]);
  const box = [-3.8, 3.8, 0.3, 1.9];
  const lv = { num: opt.num, stripe: opt.stripe, stripe2: opt.stripe2, ink: opt.ink || '#14161c', roundel: opt.roundel || '#f4f1e8', box, path: pts,
    door: gt ? [-1.25, 1.0, 0.52, 1.6] : [-1.3, 1.05, 0.52, 1.66], sy: gt ? [1.3, 1.22, 1.17, 1.13] : [1.36, 1.28, 0, 0], sponsor: opt.sponsor };
  const sg = new THREE.ShapeGeometry(shape, 24), uv = sg.attributes.uv, pos = sg.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - box[0]) / (box[1] - box[0]), (pos.getY(i) - box[2]) / (box[3] - box[2]));
  for (const side of [1, -1]) {
    const L = liveryTex(lv, side < 0);
    const m = new THREE.MeshPhysicalMaterial({ map: L.tex, transparent: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const d = new THREE.Mesh(sg, m); d.position.z = side * (HW + 0.004); d.renderOrder = 2; body.add(d);
  }

  // 玻璃舱（半透明烟色，能看到内饰）+ 车顶 + B 柱
  const cab = gt ? [[1.15, 1.64], [0.1, 2.3], [-1.05, 2.28], [-2.35, 1.66]] : [[1.1, 1.72], [0.4, 2.36], [-1.4, 2.38], [-2.05, 1.76]];
  const glass = new THREE.Mesh(extrude(poly(cab), 1.9, 0.16, 3), C.glass); glass.renderOrder = 3; body.add(glass);
  const roofPts = gt ? [[0.28, 2.18], [0.05, 2.37], [-1.02, 2.35], [-1.3, 2.17]] : [[0.52, 2.26], [0.36, 2.45], [-1.4, 2.47], [-1.55, 2.27]];
  const roof = new THREE.Mesh(extrude(poly(roofPts), 2.02, 0.12, 3), roofMat); roof.castShadow = true; body.add(roof);
  const bp = gt ? [[-0.4, 1.64], [-0.32, 2.28], [-0.56, 2.28], [-0.72, 1.64]] : [[-0.45, 1.74], [-0.45, 2.38], [-0.66, 2.38], [-0.72, 1.74]];
  body.add(new THREE.Mesh(extrude(poly(bp), 2.08, 0.06, 2), roofMat));
  // A 柱电镀窗框：沿前挡玻璃两侧
  { const [a0, a1] = cab; const len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
    for (const z of [-1, 1]) { const f = add(rb(len, 0.07, 0.07, 0.03), roofMat, (a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2, z * 1.1, false); f.rotation.z = ang; } }
  // 内饰：黑色座舱、两张桶椅、方向盘
  add(new THREE.BoxGeometry(2.6, 0.3, 2.0), C.interior, -0.55, 1.62, 0, false);
  for (const z of [-0.5, 0.5]) { const st = add(rb(0.55, 0.75, 0.6, 0.12), C.interior, -0.95, 1.95, z, false); st.rotation.z = 0.25; add(rb(0.65, 0.18, 0.6, 0.06), C.interior, -0.6, 1.78, z, false); }
  { const sw = add(new THREE.TorusGeometry(0.2, 0.035, 8, 24), C.blackPlastic, 0.35, 1.95, 0.5, false); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.5; }
  // 车顶号码贴（顶视可读）
  { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = opt.roundel || '#f4f1e8'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = opt.ink || '#14161c'; g.stroke(); g.fillStyle = opt.ink || '#14161c'; g.font = '900 150px "Futura","Avenir Next","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(128, 136); g.rotate(Math.PI / 2); g.fillText(opt.num, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set(gt ? -0.48 : -0.5, (gt ? 2.36 : 2.46) + 0.125, 0); body.add(m); }

  // 底盘（黑色塑料底板，和车身之间一道分模缝）+ 轮拱内衬
  add(rb(7.0, 0.24, 2.8, 0.09), C.blackPlastic, 0, 0.4, 0);
  for (const x of [-WB, WB]) add(new THREE.BoxGeometry(1.8, 0.8, 2.15), C.well, x, 1.0, 0, false);
  for (const x of [-2.9, 0, 2.9]) { const sc = add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), C.chrome, x, 0.27, 0, false); }
  if (gt) {
    // 前脸：电镀格栅、黑色下唇、圆灯
    grille(3.74, 0.8, 1.36, 0.34);
    add(rb(0.5, 0.1, 2.9, 0.04), C.blackPlastic, 3.52, 0.44, 0);
    for (const z of [-1, 1]) { const g = lamp(3.5, 1.2, z * 0.95, 0.3); }
    // 车尾：贯穿尾灯、车牌、扩散器、双排气
    // 内凹尾灯条：电镀边框 + 黑色凹槽 + 红色灯罩 + 两颗圆灯
    add(rb(0.1, 0.32, 2.2, 0.05), C.chrome, -3.76, 1.2, 0, false);
    add(new THREE.BoxGeometry(0.06, 0.24, 2.08), C.well, -3.8, 1.2, 0, false);
    add(rb(0.05, 0.15, 1.96, 0.03), C.tail, -3.82, 1.2, 0, false);
    for (const z of [-0.75, 0.75]) { const tl = add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 20), shared.tailHot, -3.84, 1.2, z, false); tl.rotation.z = Math.PI / 2; }
    plate(-3.82, 0.98);
    const dif = add(rb(0.45, 0.24, 2.5, 0.05), C.blackPlastic, -3.6, 0.58, 0); for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.42, 0.2, 0.04), C.blackPlastic, -3.7, 0.5, i * 0.45, false);
    for (const z of [-1, 1]) exhaust(-3.85, 0.62, z * 0.75);
    for (const z of [-1, 1]) { const mr = add(rb(0.24, 0.17, 0.32, 0.07), roofMat, 0.95, 1.78, z * (HW + 0.12)); add(new THREE.BoxGeometry(0.06, 0.06, 0.2), C.blackPlastic, 0.95, 1.72, z * (HW - 0.02), false); }
    // 尾翼
    const wing = add(rb(0.85, 0.1, 3.1, 0.045), roofMat, -3.15, 2.42, 0); wing.rotation.z = 0.08;
    for (const z of [-1, 1]) { add(rb(0.95, 0.38, 0.06, 0.025), C.blackPlastic, -3.17, 2.38, z * 1.56); const st = add(rb(0.18, 0.72, 0.07, 0.03), C.blackPlastic, -3.1, 2.04, z * 0.75); st.rotation.z = -0.18; }
    // 引擎盖散热孔
    for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.06, 0.02, 0.9), C.blackPlastic, 2.2 + i * 0.18, 1.66 - i * 0.04, 0, false);
  } else {
    // 肌肉车：电镀保险杠、方格栅、四圆灯、进气包、鸭尾
    add(rb(0.22, 0.2, 3.0, 0.08), C.chrome, 3.82, 0.66, 0); add(rb(0.22, 0.2, 3.0, 0.08), C.chrome, -3.83, 0.7, 0);
    grille(3.78, 1.1, 1.1, 0.42);
    for (const z of [-1, 1]) { lamp(3.74, 1.1, z * 0.82, 0.2); lamp(3.74, 1.1, z * 1.18, 0.16); }
    for (const z of [-1, 1]) add(rb(0.1, 0.24, 1.0, 0.04), C.tail, -3.82, 1.4, z * 0.72, false);
    plate(-3.84, 1.02);
    for (const z of [-1, 1]) exhaust(-3.7, 0.48, z * 0.9);
    for (const z of [-1, 1]) add(rb(0.22, 0.16, 0.3, 0.06), C.chrome, 1.0, 1.86, z * (HW + 0.1));
    add(rb(1.3, 0.28, 0.95, 0.1), paint, 2.1, 1.78, 0); add(new THREE.BoxGeometry(0.06, 0.16, 0.75), C.blackPlastic, 2.76, 1.8, 0, false);
    const duck = add(rb(0.5, 0.12, 3.0, 0.05), roofMat, -3.45, 1.86, 0); duck.rotation.z = 0.22;
  }
  function grille(x, y, w, h) {
    add(rb(0.1, h + 0.08, w + 0.08, 0.04), C.chrome, x - 0.02, y, 0, false); // 电镀外框
    add(new THREE.BoxGeometry(0.05, h, w), C.well, x + 0.01, y, 0, false); // 黑色凹槽
    const n = Math.max(3, Math.round(h / 0.08)); for (let i = 0; i < n; i++) add(rb(0.06, 0.035, w - 0.04, 0.015), C.chrome, x + 0.04, y - h / 2 + (i + 0.5) * h / n, 0, false); // 横向电镀格栅条
    add(rb(0.04, h - 0.04, 0.04, 0.015), C.chrome, x + 0.06, y, 0, false);
  }
  function lamp(x, y, z, r) {
    const bez = add(new THREE.SphereGeometry(r * 1.1, 24, 16), C.chrome, x + 0.02, y, z, false); bez.scale.set(0.55, 0.75, 1);
    const bl = add(new THREE.SphereGeometry(r * 0.62, 16, 12), shared.lamp, x + 0.1, y, z, false); bl.scale.set(0.55, 0.75, 1);
    const ln = add(new THREE.SphereGeometry(r, 24, 16), C.lens, x + 0.1, y, z, false); ln.scale.set(0.55, 0.75, 1);
  }
  function plate(x, y) {
    if (!shared.plate) { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#f2efe4'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#222'; g.lineWidth = 6; g.strokeRect(4, 4, 248, 88); g.fillStyle = '#1a1c22'; g.font = '800 54px "Avenir Next",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DSK-GP', 128, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; shared.plate = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.3 }); }
    const p = add(new THREE.PlaneGeometry(0.9, 0.32), shared.plate, x - 0.01, y, 0, false); p.rotation.y = -Math.PI / 2;
  }
  function exhaust(x, y, z) { const e = add(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 18, 1, true), C.chrome, x, y, z, false); e.rotation.z = Math.PI / 2; const i = add(new THREE.CircleGeometry(0.1, 16), C.well, x - 0.2, y, z, false); i.rotation.y = -Math.PI / 2; }

  // 车轮
  const wheels = [];
  for (const x of [-WB, WB]) for (const z of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(x, WY, z * (HW - 0.14));
    const w = wheel(C, hubMat, opt.spokes || 5); if (z < 0) w.rotation.y = Math.PI; pivot.add(w);
    chassis.add(pivot); wheels.push({ pivot, spin: w, front: x > 0 });
  }
  car.userData = { body, chassis, wheels, paint };
  return car;
}
