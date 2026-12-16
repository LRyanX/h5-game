// 日常物件（全部几何体自建）：书、铅笔、筷子、蜡笔、棉签、积木、杯子、橡皮、笔帽、纸、台灯、荧光笔、水壶、砧板、水果、麦片盒、
// 枕头、小熊、闹钟、浴缸、小黄鸭、香皂、洗发水、龙头、拖鞋、盆栽、鞋盒、方糖。单位 cm。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { contactShadow } from '../../kit/kit.js';
import * as T from './tex.js';

export const M = o => new THREE.MeshPhysicalMaterial(o);
export const S = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
const V2 = a => a.map(([r, y]) => new THREE.Vector2(r, y));
const memo = new Map(); const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
export function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = S(new THREE.Mesh(geo, mat), cast); m.position.set(x, y, z); return m; }

// ---------- 书 ----------
const BOOK_PAL = [[[38, 66, 110], 'ATLAS'], [[132, 36, 34], 'POETRY'], [[40, 86, 62], 'BOTANY'], [[120, 30, 44], 'HISTORY'], [[82, 56, 100], 'PHYSICS'], [[150, 112, 52], 'NOTES'], [[60, 110, 130], 'OCEANS'], [[176, 82, 40], 'COOKING']];
export function book(L, W, H, pal = 0, opt = {}) {
  const g = new THREE.Group(); const [rgb, title] = BOOK_PAL[pal % BOOK_PAL.length];
  const cover = once('cover' + pal, () => { const cl = T.clothMaps(rgb); return M({ map: cl.map, bumpMap: cl.bump, bumpScale: 0.5, roughness: 0.82, sheen: 0.5, sheenColor: new THREE.Color(`rgb(${rgb})`).multiplyScalar(1.3), sheenRoughness: 0.6 }); });
  const page = once('page', () => { const p = T.pageEdgeMaps(); return M({ map: p.map, bumpMap: p.bump, bumpScale: 0.6, roughness: 0.92 }); });
  const spine = once('spine' + pal, () => M({ map: T.spineTex(rgb.join(','), title), roughness: 0.75, sheen: 0.4, sheenRoughness: 0.6 }));
  const ct = Math.min(0.28, H * 0.15);
  g.add(mesh(new RoundedBoxGeometry(W + 0.5, ct, L + 0.6, 2, ct * 0.4), cover, 0, H - ct / 2, 0));
  g.add(mesh(new RoundedBoxGeometry(W + 0.5, ct, L + 0.6, 2, ct * 0.4), cover, 0, ct / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(W - 0.2, H - ct * 2 + 0.02, L), page, 0.2, H / 2, 0));
  const sp = mesh(new THREE.CylinderGeometry(H / 2, H / 2, L + 0.6, 20, 1, false, Math.PI, Math.PI), spine, -W / 2 - 0.05, H / 2, 0); sp.rotation.x = Math.PI / 2; sp.scale.set(0.35, 1, 1); g.add(sp);
  if (opt.foil) g.add(foilTitle(W - 1, L, opt.foil, H));
  return g;
}
function foilTitle(W, L, lines, H) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * L / W); const g = c.getContext('2d');
  g.strokeStyle = '#e6c26a'; g.lineWidth = 8; g.strokeRect(24, 24, 464, c.height - 48); g.lineWidth = 3; g.strokeRect(42, 42, 428, c.height - 84);
  g.fillStyle = '#e6c26a'; g.textAlign = 'center'; g.font = '700 64px Georgia, serif'; lines.forEach((t, i) => g.fillText(t, 256, c.height * 0.38 + i * 76));
  g.beginPath(); g.arc(256, c.height * 0.72, 52, 0, 7); g.lineWidth = 4; g.stroke(); g.beginPath(); g.ellipse(256, c.height * 0.72, 22, 52, 0, 0, 7); g.stroke();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, L), M({ map: T.toTex(c, { wrap: false }), transparent: true, metalness: 1, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = H + 0.005; return m;
}

// ---------- 护栏物件（沿 z 轴放置，长 len）----------
const RAIL_KITS = {};
function pencilKit() {
  return once('pencilKit', () => {
    const cols = ['#f2c230', '#e0483a', '#2f6fc0', '#3d9a5b', '#f2c230', '#1d1f24'];
    const R = 0.42, L = 14.5;
    const shaft = new THREE.CylinderGeometry(R, R, L, 6); shaft.rotateY(Math.PI / 6);
    return {
      lac: cols.map(c => M({ color: c, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 })),
      wood: new THREE.MeshStandardMaterial({ color: '#e2b98a', roughness: 0.85 }), lead: new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.4, metalness: 0.5 }),
      fer: M({ color: '#d7c48a', metalness: 1, roughness: 0.25 }), rub: new THREE.MeshStandardMaterial({ color: '#e98a96', roughness: 0.9 }),
      shaft, L, R,
      cone: new THREE.LatheGeometry(V2([[0.001, 2.3], [0.08, 2.1], [0.2, 1.4], [R * 0.98, 0]]), 18), tip: new THREE.ConeGeometry(0.1, 0.55, 10),
      ferr: new THREE.LatheGeometry(V2([[R * 0.98, 0], [R + 0.04, 0.05], [R + 0.04, 0.25], [R + 0.01, 0.3], [R + 0.04, 0.35], [R + 0.04, 0.6], [R + 0.01, 0.65], [R + 0.04, 0.7], [R + 0.04, 1.05], [R * 0.95, 1.1]]), 18),
      er: new THREE.CapsuleGeometry(R * 0.92, 0.6, 4, 12)
    };
  });
}
export function pencil(i) {
  const K = pencilKit(), g = new THREE.Group();
  g.add(mesh(K.shaft, K.lac[i % K.lac.length]));
  const c = mesh(K.cone, K.wood, 0, K.L / 2, 0); g.add(c);
  g.add(mesh(K.tip, K.lead, 0, K.L / 2 + 2.05, 0, false));
  const f = mesh(K.ferr, K.fer, 0, -K.L / 2, 0); f.rotation.x = Math.PI; g.add(f);
  g.add(mesh(K.er, K.rub, 0, -K.L / 2 - 1.3, 0));
  g.rotation.x = Math.PI / 2; if (i % 2) g.rotation.z = Math.PI;
  const w = new THREE.Group(); w.add(g); w.userData.len = 17.5; w.userData.h = K.R; return w;
}
export function chopstick(i) {
  const K = once('chop', () => ({ geo: new THREE.CylinderGeometry(0.22, 0.42, 22, 8), tip: new THREE.CylinderGeometry(0.43, 0.43, 3, 8), m: [M({ color: '#b57a45', roughness: 0.45, clearcoat: 0.7 }), M({ color: '#6b3a22', roughness: 0.4, clearcoat: 0.8 })], band: M({ color: '#c8262c', roughness: 0.3, clearcoat: 1 }) }));
  const g = new THREE.Group(); g.add(mesh(K.geo, K.m[i % 2])); g.add(mesh(K.tip, K.band, 0, -9.6, 0)); g.rotation.x = Math.PI / 2; if (i % 2) g.rotation.z = Math.PI;
  const w = new THREE.Group(); w.add(g); w.userData.len = 22.5; w.userData.h = 0.42; return w;
}
export function crayon(i) {
  const K = once('crayon', () => ({ body: new THREE.CylinderGeometry(0.55, 0.55, 8, 14), tip: new THREE.ConeGeometry(0.55, 1.3, 14), paper: new THREE.CylinderGeometry(0.58, 0.58, 6, 14, 1, true),
    cols: ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#9b5de5', '#f2c230'].map(c => M({ color: c, roughness: 0.55, sheen: 0.3 })), pap: ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#9b5de5', '#f2c230'].map(c => M({ color: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.25), roughness: 0.85 })) }));
  const g = new THREE.Group(), k = i % K.cols.length; g.add(mesh(K.body, K.cols[k])); g.add(mesh(K.paper, K.pap[k])); g.add(mesh(K.tip, K.cols[k], 0, 4.65, 0)); g.rotation.x = Math.PI / 2; if (i % 2) g.rotation.z = Math.PI;
  const w = new THREE.Group(); w.add(g); w.userData.len = 9.8; w.userData.h = 0.55; return w;
}
export function qtip(i) {
  const K = once('qtip', () => ({ stick: new THREE.CylinderGeometry(0.13, 0.13, 6.4, 8), bud: new THREE.SphereGeometry(0.38, 12, 10), st: M({ color: '#f4f6fa', roughness: 0.4, clearcoat: 0.5 }), cot: new THREE.MeshStandardMaterial({ color: '#fbfbf7', roughness: 1 }) }));
  const g = new THREE.Group(); g.add(mesh(K.stick, K.st)); for (const y of [-3.3, 3.3]) { const b = mesh(K.bud, K.cot, 0, y, 0); b.scale.set(1, 1.7, 1); g.add(b); } g.rotation.x = Math.PI / 2;
  const w = new THREE.Group(); w.add(g); w.userData.len = 7.8; w.userData.h = 0.38; return w;
}
export function toyBlock(i) {
  const K = once('blocks', () => ({ geo: new RoundedBoxGeometry(3.2, 3.2, 3.2, 2, 0.35), cols: ['#e63946', '#f2c230', '#2a9d8f', '#457b9d', '#f4a261'].map(c => M({ color: c, roughness: 0.4, clearcoat: 0.6 })), letters: [] }));
  const g = new THREE.Group(); const b = mesh(K.geo, K.cols[i % K.cols.length], 0, 0, 0); b.rotation.y = (i % 3) * 0.1; g.add(b);
  const w = new THREE.Group(); w.add(g); w.userData.len = 3.8; w.userData.h = 1.6; return w;
}
export const RAILS = { pencil, chopstick, crayon, qtip, toyBlock };

// ---------- 杯子 ----------
export function mug(col = '#2f5f8f', text = 'Good Morning') {
  const g = new THREE.Group();
  const prof = V2([[0, 0.05], [3.6, 0], [4.3, 0.4], [4.4, 1], [4.5, 9.4], [4.6, 9.9], [4.35, 10.05], [4.05, 9.7], [3.95, 1.4], [0, 1.2]]);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f1ece2'; x.fillRect(0, 0, 1024, 256); x.fillStyle = col; x.fillRect(0, 40, 1024, 16); x.fillRect(0, 200, 1024, 8); x.font = 'italic 700 60px Georgia, serif'; x.textAlign = 'center'; x.fillText(text, 256, 150); x.fillText(text, 768, 150);
  const glaze = M({ map: T.toTex(c), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide });
  g.add(mesh(new THREE.LatheGeometry(prof, 56), glaze));
  const cof = mesh(new THREE.CircleGeometry(3.98, 40), M({ color: '#3a1f10', roughness: 0.05, clearcoat: 1 }), 0, 8.2, 0, false); cof.rotation.x = -Math.PI / 2; g.add(cof);
  const h = mesh(new THREE.TorusGeometry(2.6, 0.62, 14, 32, Math.PI * 1.15), glaze, 4.6, 5.2, 0); h.rotation.z = -Math.PI * 0.575; h.scale.set(1, 1.15, 1); g.add(h);
  const sh = contactShadow(13, 13, 0.55); sh.position.y = 0.02; g.add(sh);
  return g;
}
// ---------- 可撞飞的小物件 ----------
export function eraser() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(6.4, 1.3, 2.4, 3, 0.25), M({ color: '#f3f0ea', roughness: 0.75, sheen: 0.3 }), 0, 0.65, 0));
  const sl = once('eraserSleeve', () => M({ map: T.eraserTex(), roughness: 0.7 }));
  g.add(mesh(new THREE.BoxGeometry(4.0, 1.42, 2.52), sl, 0.9, 0.66, 0));
  g.userData.r = 3.4; return g;
}
export function penCap(col) {
  const g = new THREE.Group(); const m = M({ color: col, roughness: 0.25, clearcoat: 0.8 });
  const c = mesh(new THREE.CylinderGeometry(0.55, 0.62, 3.4, 16), m, 0, 0.62, 0); c.rotation.z = Math.PI / 2; g.add(c);
  const clip = mesh(new RoundedBoxGeometry(2.6, 0.18, 0.4, 2, 0.06), M({ color: '#d8dce2', metalness: 1, roughness: 0.2 }), -0.2, 1.25, 0); g.add(clip);
  g.userData.r = 2; return g;
}
export function sugarCube() { const g = new THREE.Group(); g.add(mesh(new RoundedBoxGeometry(1.6, 1.6, 1.6, 2, 0.15), once('sugar', () => M({ color: '#fbfaf6', roughness: 0.95, sheen: 0.4 })), 0, 0.8, 0)); g.userData.r = 1.6; return g; }
export function soap() { const g = new THREE.Group(); const s = mesh(new RoundedBoxGeometry(6, 2, 3.8, 4, 0.9), M({ color: '#ffd6e0', roughness: 0.25, clearcoat: 0.6, transmission: 0, sheen: 0.3 }), 0, 1, 0); g.add(s); g.userData.r = 3.6; return g; }
export function bottleCap(col) { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(1.4, 1.4, 1, 24), M({ color: col, metalness: 0.8, roughness: 0.3 }), 0, 0.5, 0)); g.userData.r = 1.8; return g; }
export function lego(col) { const g = new THREE.Group(); const m = M({ color: col, roughness: 0.2, clearcoat: 0.8 }); g.add(mesh(new RoundedBoxGeometry(3.2, 1.9, 1.6, 2, 0.1), m, 0, 0.95, 0)); for (const x of [-0.8, 0.8]) g.add(mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.35, 16), m, x, 2.07, 0)); g.userData.r = 2.2; return g; }

// ---------- 纸 ----------
export function sheet(kind, w, h, curl = 0) {
  const g = new THREE.PlaneGeometry(w, h, 10, 10); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = p.getZ(i) / h + 0.5; p.setY(i, 0.04 + curl * Math.pow(Math.max(0, u - 0.8) / 0.2, 2) * 1.2 + curl * Math.pow(Math.max(0, 0.15 - v) / 0.15, 2) * 0.6); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M({ map: T.paperTex(kind), roughness: 0.92, sheen: 0.2, side: THREE.DoubleSide })); m.receiveShadow = true; return m;
}

// ---------- 灯具/环境 ----------
export function deskLamp(aimWorld, posWorld) {
  const lamp = new THREE.Group();
  const metal = M({ color: '#2e4a5e', metalness: 0.6, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 });
  const steel = M({ color: '#d8dce2', metalness: 1, roughness: 0.2 });
  lamp.add(mesh(new THREE.CylinderGeometry(9, 10, 2.2, 40), metal, 0, 1.1, 0));
  const rod = (A, B, r) => { const d = B.clone().sub(A), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), steel); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); lamp.add(m); };
  const P0 = new THREE.Vector3(0, 2, 0), J = new THREE.Vector3(-6, 40, 8), H = new THREE.Vector3(-26, 48, 22);
  rod(P0, J, 0.75); rod(J, H, 0.65);
  for (const p of [P0, J, H]) lamp.add(mesh(new THREE.SphereGeometry(1.6, 16, 12), metal, p.x, p.y, p.z));
  const aim = aimWorld.clone().sub(posWorld).sub(H).normalize();
  const head = mesh(new THREE.LatheGeometry(V2([[0.001, 4.2], [2.5, 4.3], [4, 3.2], [8.5, -2.6], [9, -3.2], [8.6, -3.3], [3.6, 2.6], [0.001, 3.4]]), 40), M({ color: '#2e4a5e', metalness: 0.6, roughness: 0.35, clearcoat: 1, side: THREE.DoubleSide }), 0, 0, 0, false);
  head.position.copy(H).addScaledVector(aim, 3); head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim); lamp.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false })); bulb.position.copy(head.position).addScaledVector(aim, 0.6); lamp.add(bulb);
  lamp.position.copy(posWorld);
  const sh = contactShadow(26, 26, 0.5); sh.position.y = 0.02; lamp.add(sh);
  lamp.userData.lightPos = bulb.position.clone().addScaledVector(aim, 3).add(posWorld);
  return lamp;
}
export function highlighter(col) {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(2.2, 13, 1.5, 3, 0.5), M({ color: col, roughness: 0.3, clearcoat: 0.6 }), 0, 6.5, 0));
  g.add(mesh(new RoundedBoxGeometry(2.4, 4.5, 1.7, 3, 0.55), M({ color: '#1b1c20', roughness: 0.35, clearcoat: 0.5 }), 0, 15, 0));
  return g;
}
export function banner(text, W, col = '#e4572e') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#f6f2e8'; g.fillRect(0, 0, 1024, 160);
  for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#16161a' : '#f6f2e8'; g.fillRect(i * 32, 0, 32, 22); g.fillStyle = i % 2 ? '#f6f2e8' : '#16161a'; g.fillRect(i * 32, 138, 32, 22); }
  g.fillStyle = col; g.font = '900 84px "Futura","Avenir Next","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 82);
  const t = T.toTex(c, { wrap: false }), plain = M({ color: '#f6f2e8', roughness: 0.9 }), face = M({ map: t, roughness: 0.85 });
  return mesh(new THREE.BoxGeometry(W, W * 0.155, 0.08), [plain, plain, plain, plain, face, face]);
}

// ---------- 厨房 ----------
export function kettle() {
  const g = new THREE.Group(); const chrome = M({ color: '#e8ebf0', metalness: 1, roughness: 0.08, clearcoat: 0.5 }); const blk = M({ color: '#1c1d21', roughness: 0.4, clearcoat: 0.4 });
  g.add(mesh(new THREE.LatheGeometry(V2([[0.001, 0], [9, 0], [10.5, 1.5], [11, 6], [10, 13], [7, 17], [4, 18.5], [0.001, 18.6]]), 56), chrome));
  g.add(mesh(new THREE.CylinderGeometry(1.6, 2, 1.8, 24), blk, 0, 19.3, 0));
  const sp = mesh(new THREE.CylinderGeometry(0.9, 2.2, 10, 16), chrome, 12, 9, 0); sp.rotation.z = -1.0; g.add(sp);
  const h = mesh(new THREE.TorusGeometry(7, 1.1, 12, 30, Math.PI), blk, 0, 15, 0); h.rotation.y = Math.PI / 2; g.add(h);
  const sh = contactShadow(28, 28, 0.6); sh.position.y = 0.02; g.add(sh);
  return g;
}
export function cuttingBoard(L, W, T0 = 1.6) {
  const g = new THREE.Group(); const wm = once('boardWood', () => { const w = T.deskMaps(512, 512, [[214, 160, 100], [150, 96, 52]], 3); return M({ map: w.map, bumpMap: w.bump, bumpScale: 0.6, roughness: 0.65, clearcoat: 0.2 }); });
  g.add(mesh(new RoundedBoxGeometry(W, T0, L, 3, 0.5), wm, 0, T0 / 2, 0)); return g;
}
export function fruit(kind) {
  const g = new THREE.Group();
  if (kind === 'apple') { g.add(mesh(new THREE.SphereGeometry(4, 32, 24), M({ color: '#c8242a', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }), 0, 3.8, 0)); g.children[0].scale.set(1, 0.9, 1); const st = mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.6, 6), M({ color: '#5a3a20', roughness: 0.8 }), 0.2, 7.6, 0); st.rotation.z = 0.3; g.add(st); const lf = mesh(new THREE.SphereGeometry(1, 12, 8), M({ color: '#4f8a2f', roughness: 0.5 }), 1, 7.7, 0); lf.scale.set(1.4, 0.15, 0.6); g.add(lf); }
  else { g.add(mesh(new THREE.SphereGeometry(4.2, 32, 24), M({ color: '#f28a1a', roughness: 0.55, clearcoat: 0.3, bumpMap: once('orangeBump', () => T.toTex((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { x.fillStyle = Math.random() < 0.5 ? '#666' : '#aaa'; x.beginPath(); x.arc(Math.random() * 128, Math.random() * 128, 1.2, 0, 7); x.fill(); } return c; })(), { srgb: false })), bumpScale: 0.4 }), 0, 4, 0)); }
  const sh = contactShadow(10, 10, 0.6); sh.position.y = 0.02; g.add(sh); return g;
}
export function cerealBox() { const g = new THREE.Group(); const t = T.labelTex('#f2c230', '#c8262c', 'CRUNCH', 'HONEY OATS'), side = M({ color: '#f2c230', roughness: 0.6 }); g.add(mesh(new THREE.BoxGeometry(19, 28, 7), [side, side, side, side, M({ map: t, roughness: 0.55 }), M({ map: t, roughness: 0.55 })], 0, 14, 0)); return g; }

// ---------- 卧室 ----------
export function pillow(W, L, col) {
  const g = new RoundedBoxGeometry(W, 9, L, 6, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (W / 2), z = p.getZ(i) / (L / 2), y = p.getY(i); p.setY(i, y * (1 - 0.55 * Math.max(x * x, z * z))); }
  g.computeVertexNormals();
  return mesh(g, M({ color: col, roughness: 0.85, sheen: 1, sheenColor: '#ffffff', sheenRoughness: 0.5 }), 0, 4, 0);
}
export function teddy() {
  const g = new THREE.Group(); const fur = M({ color: '#b07a48', roughness: 1, sheen: 1, sheenColor: '#f0c890', sheenRoughness: 0.4 }); const muz = M({ color: '#e7c9a0', roughness: 1, sheen: 0.6 }); const eye = M({ color: '#111', roughness: 0.1, clearcoat: 1 });
  const b = mesh(new THREE.SphereGeometry(9, 28, 20), fur, 0, 9, 0); b.scale.set(1, 1.1, 0.9); g.add(b);
  g.add(mesh(new THREE.SphereGeometry(7, 28, 20), fur, 0, 24, 0));
  for (const s of [-1, 1]) { g.add(mesh(new THREE.SphereGeometry(2.6, 16, 12), fur, s * 5.2, 29.5, 0)); g.add(mesh(new THREE.SphereGeometry(1.4, 12, 10), muz, s * 5.2, 29.6, 1.4)); const arm = mesh(new THREE.CapsuleGeometry(2.6, 6, 4, 12), fur, s * 9, 12, 2); arm.rotation.z = s * 0.6; g.add(arm); const leg = mesh(new THREE.CapsuleGeometry(3, 4, 4, 12), fur, s * 5, 3, 6); leg.rotation.x = Math.PI / 2; g.add(leg); g.add(mesh(new THREE.SphereGeometry(0.8, 12, 10), eye, s * 2.4, 25.5, 6.2)); }
  const m = mesh(new THREE.SphereGeometry(3, 16, 12), muz, 0, 22.5, 5.4); m.scale.set(1, 0.8, 0.8); g.add(m); g.add(mesh(new THREE.SphereGeometry(0.9, 12, 10), eye, 0, 23.4, 7.6));
  const bow = mesh(new THREE.TorusGeometry(2, 0.6, 8, 20), M({ color: '#c8262c', roughness: 0.5, sheen: 0.5 }), 0, 18, 6); g.add(bow);
  return g;
}
export function alarmClock() {
  const g = new THREE.Group(); const red = M({ color: '#d03a2f', metalness: 0.4, roughness: 0.25, clearcoat: 1 }); const chrome = M({ color: '#e8ebf0', metalness: 1, roughness: 0.1 });
  const body = mesh(new THREE.CylinderGeometry(6, 6, 4, 40), red, 0, 7.5, 0); body.rotation.x = Math.PI / 2; g.add(body);
  const face = document.createElement('canvas'); face.width = face.height = 256; const x = face.getContext('2d'); x.fillStyle = '#f7f3e8'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.fillStyle = '#222'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 30px Georgia'; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; x.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); } x.lineWidth = 7; x.strokeStyle = '#222'; x.beginPath(); x.moveTo(128, 128); x.lineTo(128, 60); x.moveTo(128, 128); x.lineTo(175, 150); x.stroke();
  const f = mesh(new THREE.CircleGeometry(5.3, 40), M({ map: T.toTex(face, { wrap: false }), roughness: 0.2, clearcoat: 1 }), 0, 7.5, 2.05, false); g.add(f);
  for (const s of [-1, 1]) { const bell = mesh(new THREE.SphereGeometry(2.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome, s * 3.6, 12.6, 0); bell.rotation.z = -s * 0.5; g.add(bell); const leg = mesh(new THREE.CylinderGeometry(0.35, 0.35, 3, 8), chrome, s * 3.5, 1.4, 0); leg.rotation.z = s * 0.5; g.add(leg); }
  const sh = contactShadow(16, 10, 0.5); sh.position.y = 0.02; g.add(sh); return g;
}

// ---------- 浴室 ----------
export function rubberDuck(sc = 1) {
  const g = new THREE.Group(); const y = M({ color: '#ffd21f', roughness: 0.25, clearcoat: 0.8 }); const o = M({ color: '#ff7a1a', roughness: 0.3, clearcoat: 0.8 }); const e = M({ color: '#111', roughness: 0.1, clearcoat: 1 });
  const b = mesh(new THREE.SphereGeometry(6, 28, 20), y, 0, 5, 0); b.scale.set(1.25, 0.85, 1); g.add(b);
  g.add(mesh(new THREE.SphereGeometry(3.8, 24, 16), y, 3.6, 10.5, 0));
  const beak = mesh(new THREE.SphereGeometry(1.8, 16, 10), o, 7, 10, 0); beak.scale.set(1.3, 0.45, 1); g.add(beak);
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.6, 10, 8), e, 5.6, 11.8, s * 1.9));
  const tail = mesh(new THREE.ConeGeometry(2, 3.5, 16), y, -7, 7, 0); tail.rotation.z = 1.0; g.add(tail);
  g.scale.setScalar(sc); return g;
}
export function shampoo() { const g = new THREE.Group(); const t = T.labelTex('#3aa6b9', '#ffffff', 'AQUA', 'SHAMPOO', 512, 512); g.add(mesh(new RoundedBoxGeometry(9, 22, 5, 4, 2), M({ map: t, roughness: 0.2, clearcoat: 0.8 }), 0, 11, 0)); g.add(mesh(new THREE.CylinderGeometry(1.6, 2.2, 4, 20), M({ color: '#f4f6fa', roughness: 0.3, clearcoat: 0.6 }), 0, 24, 0)); return g; }
export function faucet() {
  const g = new THREE.Group(); const c = M({ color: '#eef1f5', metalness: 1, roughness: 0.06 });
  g.add(mesh(new THREE.CylinderGeometry(3, 3.4, 3, 32), c, 0, 1.5, 0));
  const arc = new THREE.Mesh(new THREE.TorusGeometry(7, 1.2, 16, 32, Math.PI), c); arc.position.set(7, 3, 0); arc.castShadow = true; g.add(arc);
  for (const s of [-1, 1]) { const k = mesh(new THREE.CylinderGeometry(1.8, 2, 2.5, 6), c, -2, 2, s * 7); g.add(k); }
  return g;
}

// ---------- 家里地面 ----------
export function slipper(col) {
  const g = new THREE.Group();
  const so = mesh(new THREE.CylinderGeometry(7, 7, 2.4, 32), M({ color: '#e8e0d2', roughness: 0.9 }), 0, 1.2, 0); so.scale.set(0.85, 1, 2); g.add(so);
  const top = mesh(new THREE.SphereGeometry(7, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: col, roughness: 1, sheen: 1, sheenColor: '#ffffff', sheenRoughness: 0.4 }), 0, 2.2, 5); top.scale.set(0.9, 0.7, 1.1); g.add(top);
  return g;
}
export function plant() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.LatheGeometry(V2([[0.001, 0], [12, 0], [15, 26], [16, 28], [15.5, 29], [13.5, 28.5], [0.001, 27]]), 40), M({ color: '#c96a3e', roughness: 0.75 })));
  const leaf = M({ color: '#3f7a3a', roughness: 0.5, clearcoat: 0.4, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) { const l = mesh(new THREE.SphereGeometry(6, 14, 8), leaf, 0, 0, 0); l.scale.set(0.35, 0.08, 1.4); const a = i * 2.4; l.position.set(Math.cos(a) * 6, 34 + (i % 4) * 5, Math.sin(a) * 6); l.rotation.set(0.5 + (i % 3) * 0.2, -a, 0.6); g.add(l); }
  return g;
}
export function shoeBox(W, H, L, label = 'SNEAKERS') { const g = new THREE.Group(); const t = T.cardboardTex(label), side = M({ map: t, roughness: 0.9 }); g.add(mesh(new THREE.BoxGeometry(W, H, L), [side, side, M({ color: '#c49c68', roughness: 0.9 }), side, side, side], 0, H / 2, 0)); const lid = mesh(new RoundedBoxGeometry(W + 0.8, 2, L + 0.8, 2, 0.3), M({ color: '#2b2f38', roughness: 0.7 }), 0, H + 0.6, 0); g.add(lid); return g; }
export function plank(L, W, H = 0.8) { return mesh(new RoundedBoxGeometry(W, H, L, 2, 0.15), once('plankM', () => M({ color: '#d8b07a', roughness: 0.55, clearcoat: 0.4 })), 0, H / 2, 0); }
