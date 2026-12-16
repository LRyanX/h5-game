// 拉力掀背车：侧面轮廓挤出 + 收腰/收头，涂装画在自定义 UV 上（两侧各一块、顶面一条），
// 车漆 MeshPhysical + 清漆；泥/雪区域在属性贴图里关掉清漆、提高粗糙度。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, tex, rng, flagTex, honeyTex, mudTex } from './tex.js';

export const WR = 0.38;                    // 轮胎半径
const WB_F = 1.25, WB_R = -1.25, ARCH = 0.48, BOT = 0.3;
const D = 1.62, BT = 0.1, BS = 0.08;       // 挤出宽度、倒角
export const TRACK = 0.8;                  // 轮距一半
const a0 = Math.asin((BOT - WR) / ARCH);

function profile() {
  const s = new THREE.Shape();
  s.moveTo(-1.9, BOT);
  s.lineTo(WB_R - ARCH * Math.cos(a0), BOT);
  s.absarc(WB_R, WR, ARCH, Math.PI - a0, a0, true);
  s.lineTo(WB_F - ARCH * Math.cos(a0), BOT);
  s.absarc(WB_F, WR, ARCH, Math.PI - a0, a0, true);
  s.lineTo(1.9, BOT);
  s.quadraticCurveTo(2.04, BOT, 2.05, 0.42);
  s.lineTo(2.06, 0.62);
  s.quadraticCurveTo(2.05, 0.79, 1.85, 0.82);
  s.quadraticCurveTo(1.35, 0.88, 0.98, 0.96);
  s.quadraticCurveTo(0.9, 0.98, 0.84, 1.02);
  s.lineTo(0.22, 1.39);
  s.quadraticCurveTo(0.1, 1.47, -0.15, 1.47);
  s.lineTo(-1.35, 1.46);
  s.quadraticCurveTo(-1.66, 1.44, -1.76, 1.3);
  s.lineTo(-1.99, 0.97);
  s.quadraticCurveTo(-2.04, 0.9, -2.04, 0.78);
  s.lineTo(-2.04, 0.45);
  s.quadraticCurveTo(-2.04, BOT, -1.9, BOT);
  return s;
}

// 轮廓弧长查找（侧壁 UV 的 u）
function arcTable(shape) {
  const pts = shape.extractPoints(20).shape; const S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = S[S.length - 1];
  const at = (x, y) => { let b = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = (pts[i].x - x) ** 2 + (pts[i].y - y) ** 2; if (d < bd) { bd = d; b = i; } } return S[b]; };
  return { at, total };
}

// 纹理布局：右侧 v∈[0.565,0.995]（车头在右），左侧 v∈[0.125,0.555]（镜像，车头在左），顶条 v∈[0.005,0.115]
const TW = 2048, TH = 1024;
const capU = x => (x + 2.12) / 4.24, capV = y => (y - 0.15) / 1.42;
function bodyGeometry(arc) {
  const uvGen = {
    generateTopUV(g, v, a, b, c) {
      return [a, b, c].map(i => { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]; const u = capU(x), w = capV(y);
        return z > D / 2 ? new THREE.Vector2(u, 0.565 + 0.43 * w) : new THREE.Vector2(1 - u, 0.125 + 0.43 * w); });
    },
    generateSideWallUV(g, v, a, b, c, d) {
      const uv = [a, b, c, d].map(i => { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2];
        return new THREE.Vector2(arc.at(x, y) / arc.total, 0.005 + 0.11 * Math.min(1, Math.max(0, (z + BT) / (D + 2 * BT)))); });
      const mx = Math.max(...uv.map(p => p.x)), mn = Math.min(...uv.map(p => p.x));
      if (mx - mn > 0.5) uv.forEach(p => { if (p.x < 0.5) p.x += 1; });
      return uv;
    }
  };
  const geo = new THREE.ExtrudeGeometry(profile(), { depth: D, bevelEnabled: true, bevelThickness: BT, bevelSize: BS, bevelSegments: 5, bevelOffset: -BS, curveSegments: 20, steps: 1, UVGenerator: uvGen });
  geo.translate(0, 0, -D / 2);
  // 收腰（车窗以上内收）、收头收尾、下沿内收
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let k = 1;
    if (y > 0.98) k -= 0.27 * Math.min(1, (y - 0.98) / 0.49);
    const ax = Math.abs(x), t = Math.min(1, Math.max(0, (ax - 1.35) / 0.72)); k -= (x < 0 ? 0.12 : 0.08) * t * t;
    if (y < 0.45) k -= 0.035 * (0.45 - y) / 0.15;
    p.setZ(i, z * k);
  }
  smoothNormals(geo, 50);
  return geo;
}
// 非索引几何体按位置平滑法线（夹角阈值内）
function smoothNormals(geo, crease) {
  const p = geo.attributes.position, n = p.count, fN = [], key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const map = new Map(); const keys = new Array(n);
  for (let f = 0; f < n / 3; f++) {
    A.fromBufferAttribute(p, f * 3); B.fromBufferAttribute(p, f * 3 + 1); C.fromBufferAttribute(p, f * 3 + 2);
    const nn = B.clone().sub(A).cross(C.clone().sub(A)); fN.push(nn.clone().normalize()); fN[f].area = nn.length();
    for (let j = 0; j < 3; j++) { const i = f * 3 + j, k = key(i); keys[i] = k; if (!map.has(k)) map.set(k, []); map.get(k).push(f); }
  }
  const cs = Math.cos(crease * Math.PI / 180), out = new Float32Array(n * 3), acc = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const f0 = (i / 3) | 0, n0 = fN[f0]; acc.set(0, 0, 0);
    for (const f of map.get(keys[i])) if (fN[f].dot(n0) > cs) acc.addScaledVector(fN[f], fN[f].area + 1e-6);
    if (acc.lengthSq() < 1e-12) acc.copy(n0); acc.normalize(); out[i * 3] = acc.x; out[i * 3 + 1] = acc.y; out[i * 3 + 2] = acc.z;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

// ---------- 涂装 ----------
const PAINT = '#0b5fae';
function livery(arc) {
  const [cc, cg] = canvas(TW, TH), [pc, pg] = canvas(TW, TH);
  // 属性贴图：R = 清漆强度，G = 粗糙度，B = 金属度
  const P = { paint: 'rgb(255,92,40)', glass: 'rgb(0,60,0)', satin: 'rgb(40,150,0)', mud: 'rgb(0,235,0)', snow: 'rgb(20,215,0)', chrome: 'rgb(255,40,255)', white: 'rgb(255,85,10)' };
  cg.fillStyle = PAINT; cg.fillRect(0, 0, TW, TH); pg.fillStyle = P.paint; pg.fillRect(0, 0, TW, TH);
  const both = (fn, col, prop) => { cg.save(); pg.save(); cg.fillStyle = cg.strokeStyle = col; pg.fillStyle = pg.strokeStyle = prop; fn(cg); fn(pg); cg.restore(); pg.restore(); };

  // —— 两个侧面 ——
  for (const right of [true, false]) {
    const v0 = right ? 0.565 : 0.125;
    const X = x => (right ? capU(x) : 1 - capU(x)) * TW, Y = y => TH - (v0 + 0.43 * capV(y)) * TH;
    const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); };
    // 白色车顶区 + 红色斜飘带 + 白细线
    both(g => { poly(g, [[2.1, 0.5], [2.1, 0.64], [0.8, 0.84], [-0.7, 1.0], [-2.1, 1.12], [-2.1, 0.84], [-0.7, 0.74], [0.8, 0.62]]); g.fill(); }, '#f3f5f8', P.white);
    both(g => { poly(g, [[2.1, 0.54], [2.1, 0.6], [0.8, 0.79], [-0.7, 0.95], [-2.1, 1.07], [-2.1, 0.9], [-0.7, 0.79], [0.8, 0.66]]); g.fill(); }, '#d7263d', P.paint);
    both(g => { poly(g, [[2.1, 0.38], [2.1, 0.43], [0.8, 0.52], [-0.7, 0.62], [-2.1, 0.7], [-2.1, 0.66], [-0.7, 0.58], [0.8, 0.48]]); g.fill(); }, '#f3f5f8', P.white);
    // 车窗（深色玻璃 + 天空反光渐变 + 黑色窗框）
    const win1 = [[0.7, 1.05], [0.22, 1.335], [-0.12, 1.37], [-0.3, 1.37], [-0.3, 1.05]];
    const win2 = [[-0.43, 1.05], [-0.43, 1.37], [-1.33, 1.37], [-1.55, 1.29], [-1.79, 1.04]];
    for (const w of [win1, win2]) {
      both(g => { g.lineWidth = 14; g.lineJoin = 'round'; poly(g, w); g.stroke(); }, '#0d0f12', P.satin);
      both(g => { poly(g, w); g.fill(); }, '#0a0f15', P.glass);
      cg.save(); poly(cg, w); cg.clip(); const gr = cg.createLinearGradient(0, Y(1.4), 0, Y(1.05)); gr.addColorStop(0, 'rgba(120,150,180,0.35)'); gr.addColorStop(0.5, 'rgba(40,55,70,0.1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, TW, TH);
      // 防滚架斜杆的影子
      cg.strokeStyle = 'rgba(0,0,0,0.5)'; cg.lineWidth = 10; cg.beginPath(); cg.moveTo(X(-0.36), Y(1.39)); cg.lineTo(X(-1.4), Y(1.06)); cg.stroke(); cg.restore();
    }
    // 门缝、把手、油箱盖
    both(g => { g.lineWidth = 3; g.beginPath(); g.moveTo(X(0.74), Y(1.02)); g.lineTo(X(0.74), Y(0.42)); g.quadraticCurveTo(X(0.74), Y(0.34), X(0.6), Y(0.34)); g.lineTo(X(-0.28), Y(0.34)); g.quadraticCurveTo(X(-0.38), Y(0.34), X(-0.38), Y(0.44)); g.lineTo(X(-0.38), Y(1.04)); g.stroke(); }, 'rgba(5,10,20,0.85)', P.satin);
    both(g => { g.fillRect(X(-0.18) - (right ? 0 : 50), Y(0.96), 50, 12); }, '#1a1d22', P.chrome);
    both(g => { g.beginPath(); g.arc(X(-1.55), Y(0.95), 18, 0, 7); g.fill(); }, '#c8ccd2', P.chrome);
    // 号码牌：白圆角 + 黑色 09
    const nx = X(0.18), ny = Y(0.7), nw = 230, nh = 150;
    both(g => { g.beginPath(); g.roundRect(nx - nw / 2, ny - nh / 2, nw, nh, 26); g.fill(); }, '#f6f7f9', P.white);
    both(g => { g.lineWidth = 6; g.beginPath(); g.roundRect(nx - nw / 2 + 9, ny - nh / 2 + 9, nw - 18, nh - 18, 20); g.stroke(); }, '#d7263d', P.paint);
    cg.fillStyle = '#0d1117'; cg.font = '900 124px "Arial Black", Impact, sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('09', nx, ny + 6);
    // 赞助字样
    cg.fillStyle = '#ffffff'; cg.font = 'italic 900 58px "Arial Black", Impact, sans-serif'; cg.fillText('FROSTLINE', X(-1.15), Y(0.5));
    cg.font = 'italic 800 30px Arial, sans-serif'; cg.fillStyle = '#cfe6ff'; cg.fillText('ICE LAKE RALLY', X(1.45), Y(0.74));
    // 车手名
    cg.font = '700 22px Arial, sans-serif'; cg.fillStyle = '#ffffff'; cg.fillText('K. NORD  /  A. VIK', X(-0.85), Y(1.08));
    // 泥 + 雪溅射：越低越密，轮后最多
    const r = rng(right ? 1201 : 1301);
    const dots = [];
    for (let i = 0; i < 2600; i++) {
      const x = -2.1 + r() * 4.2, behind = Math.max(Math.exp(-((x - (WB_F - 0.75)) ** 2) / 0.12), Math.exp(-((x - (WB_R - 0.72)) ** 2) / 0.1), Math.exp(-((x - 0.45) ** 2) / 0.4) * 0.6);
      const y = BOT + Math.pow(r(), 1.8 - behind * 0.8) * (0.45 + behind * 0.25);
      if (r() > 0.35 + behind * 0.6) continue;
      if (Math.abs(x - 0.18) < 0.3 && y > 0.52) continue;
      dots.push([x, y, 1.5 + r() * (6 + behind * 6), r(), r(), r()]);
    }
    // 底部泥浆色带
    cg.save(); const lg = cg.createLinearGradient(0, Y(0.62), 0, Y(0.3)); lg.addColorStop(0, 'rgba(110,96,80,0)'); lg.addColorStop(0.55, 'rgba(110,96,80,0.45)'); lg.addColorStop(1, 'rgba(80,70,58,0.9)'); cg.fillStyle = lg; cg.fillRect(0, Y(0.62), TW, Y(0.25) - Y(0.62)); cg.restore();
    pg.save(); const lp = pg.createLinearGradient(0, Y(0.6), 0, Y(0.3)); lp.addColorStop(0, 'rgba(0,235,0,0)'); lp.addColorStop(1, 'rgba(0,235,0,0.9)'); pg.fillStyle = lp; pg.fillRect(0, Y(0.6), TW, Y(0.25) - Y(0.6)); pg.restore();
    for (const [x, y, rad, a, b, c] of dots) {
      const snow = b < 0.32, col = snow ? `rgba(238,243,250,${0.55 + c * 0.45})` : `rgba(${84 + c * 40 | 0},${70 + c * 32 | 0},${56 + c * 22 | 0},${0.35 + a * 0.55})`;
      both(g => { g.beginPath(); g.ellipse(X(x), Y(y), rad * 1.5, rad, 0.2, 0, 7); g.fill(); if (!snow && a > 0.8) { g.lineWidth = rad * 0.6; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x) + (right ? -1 : 1) * rad * 5, Y(y) - rad * 2.5); g.stroke(); } }, col, snow ? P.snow : P.mud);
    }
  }

  // —— 顶条（沿轮廓弧长 u、横向 v）——
  const S = (x, y) => arc.at(x, y) / arc.total * TW, V = w => TH - (0.005 + 0.11 * w) * TH, bandTop = V(1), bandH = V(0) - V(1);
  const span = (s0, s1, w0, w1, col, prop) => both(g => { g.fillRect(Math.min(s0, s1), V(w1), Math.abs(s1 - s0), V(w0) - V(w1)); }, col, prop);
  const sBot1 = S(1.9, BOT), sNose0 = S(2.05, 0.42), sNose1 = S(2.06, 0.62), sHood0 = S(1.85, 0.82), sWs0 = S(0.84, 1.02), sWs1 = S(0.2, 1.4);
  const sRoof1 = S(-1.76, 1.3), sRg1 = S(-1.99, 0.97), sRear0 = S(-2.04, 0.78), sRear1 = S(-2.04, 0.45);
  // 车顶白、发动机盖双条纹
  span(sWs1, sRoof1, 0.12, 0.88, '#f3f5f8', P.white);
  for (const w of [0.38, 0.56]) span(sHood0 - 30, sWs0, w, w + 0.06, '#d7263d', P.paint);
  for (const w of [0.38, 0.56]) span(sWs1, sRoof1, w, w + 0.06, '#d7263d', P.paint);
  // 车顶号码
  cg.save(); cg.translate((sWs1 + sRoof1) / 2, bandTop + bandH / 2); cg.rotate(-Math.PI / 2); cg.scale(1, 1.1); cg.fillStyle = '#0d1117'; cg.font = '900 70px "Arial Black", Impact, sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('09', 0, 4); cg.restore();
  // 前挡、后窗
  span(sWs0 - 4, sWs1 + 4, 0.07, 0.93, '#0d0f12', P.satin);
  span(sWs0, sWs1, 0.1, 0.9, '#0c1219', P.glass);
  { const gr = cg.createLinearGradient(sWs0, 0, sWs1, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(140,170,200,0.3)'); cg.fillStyle = gr; cg.fillRect(sWs0, V(0.9), sWs1 - sWs0, V(0.1) - V(0.9)); }
  // 前挡顶部遮阳条
  span(sWs1 - 40, sWs1, 0.1, 0.9, '#0b4f8f', P.paint); cg.fillStyle = '#fff'; cg.font = '800 24px Arial'; cg.textAlign = 'center'; cg.save(); cg.translate(sWs1 - 20, bandTop + bandH / 2); cg.rotate(Math.PI / 2); cg.fillText('RALLY  TEAM  NORD', 0, 8); cg.restore();
  span(sRoof1 - 4, sRg1 + 4, 0.1, 0.9, '#0d0f12', P.satin);
  span(sRoof1, sRg1, 0.13, 0.87, '#0a0f15', P.glass); for (let k = 1; k < 7; k++) { const s0 = sRoof1 + (sRg1 - sRoof1) * k / 7; span(s0, s0 + 1.5, 0.2, 0.8, '#5a3a2a', P.glass); }
  // 车尾：红白横条（接侧面飘带）+ 尾门缝
  { const a = S(-2.0, 0.955), b = S(-2.04, 0.84), m1 = S(-2.025, 0.92), m2 = S(-2.04, 0.87);
    span(a, b, 0, 1, '#f3f5f8', P.white); span(m1, m2, 0, 1, '#d7263d', P.paint);
    const sg0 = S(-1.995, 0.955), sg1 = S(-2.04, 0.52);
    both(g => { g.fillRect(sg0, V(0.115), sg1 - sg0, 2); g.fillRect(sg0, V(0.885), sg1 - sg0, 2); g.fillRect(sg1, V(0.885), 2, V(0.115) - V(0.885)); g.fillRect(sg0, V(0.885), 2, V(0.115) - V(0.885)); }, 'rgba(5,10,20,0.9)', P.satin); }
  // 前脸下巴、后保险杠：缎面黑塑料；底部：泥
  span(sNose1, sNose0, 0.0, 1, '#1b1e22', P.satin);
  span(0, sBot1 + 10, 0, 1, '#3a342d', P.mud);
  span(sRear1, TW * 1.0, 0, 1, '#3a342d', P.mud);
  span(sBot1, sNose0, 0, 1, '#4a4239', P.mud);
  // 前/后下部溅泥
  const r = rng(77);
  for (let i = 0; i < 700; i++) {
    const front = r() < 0.5, s = front ? sNose0 + 6 - Math.pow(r(), 1.5) * (sNose0 - sBot1 + 30) : sRear1 - 6 + Math.pow(r(), 1.5) * 40, w = r(), rad = 1 + r() * 3.5;
    const snow = r() < 0.35;
    both(g => { g.beginPath(); g.ellipse(s, V(w), rad * 1.4, rad * 0.42, 0, 0, 7); g.fill(); }, snow ? 'rgba(238,243,250,0.85)' : `rgba(90,76,60,${0.4 + r() * 0.5})`, snow ? P.snow : P.mud);
  }
  const map = tex(cc, { srgb: true }), props = tex(pc);
  map.wrapT = props.wrapT = THREE.ClampToEdgeWrapping;
  return { map, props };
}

// ---------- 轮胎 / 轮毂 ----------
function wheelGeos() {
  const prof = [[0.22, -0.155], [0.3, -0.165], [0.352, -0.158], [0.372, -0.13], [0.372, 0.13], [0.352, 0.158], [0.3, 0.165], [0.22, 0.155]].map(([r, y]) => new THREE.Vector2(r, y));
  const parts = [new THREE.LatheGeometry(prof, 44)];
  const studs = [], N = 26;
  for (let i = 0; i < N; i++) for (const row of [-1, 1]) {
    const a = (i + (row > 0 ? 0.5 : 0)) / N * Math.PI * 2;
    const b = new THREE.BoxGeometry(0.03, 0.115, 0.068); // 径向、轴向、切向
    b.translate(0.384, row * 0.072, 0); b.rotateY(-a);
    // 肩部斜块
    parts.push(b);
    const sh = new THREE.BoxGeometry(0.05, 0.03, 0.06); sh.translate(0.352, row * 0.165, 0); sh.rotateY(-a); parts.push(sh);
    const st = new THREE.CylinderGeometry(0.007, 0.009, 0.014, 6); st.rotateZ(Math.PI / 2); st.translate(0.402, row * 0.072 + (i % 2 ? 0.025 : -0.025), 0.01); st.rotateY(-a); studs.push(st);
  }
  const tire = mergeGeometries(parts.map(g => g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g)); tire.rotateX(Math.PI / 2); // 轮轴沿 z，外侧 +z
  const stud = mergeGeometries(studs.map(g => g.index ? g.toNonIndexed() : g)); stud.rotateX(Math.PI / 2);
  // 轮毂：外圈 + 6 根双辐条 + 中心盖 + 螺母
  const rimProf = [[0.08, 0.06], [0.235, 0.12], [0.25, 0.125], [0.25, 0.06], [0.235, -0.12], [0.22, -0.12]].map(([r, y]) => new THREE.Vector2(r, y));
  const rp = [new THREE.LatheGeometry(rimProf, 40).toNonIndexed()];
  for (let i = 0; i < 6; i++) for (const off of [-0.11, 0.11]) {
    const s = new THREE.BoxGeometry(0.17, 0.03, 0.035); s.translate(0.14, 0.1, 0); s.rotateZ(-0.12); s.rotateY(-(i / 6 * Math.PI * 2 + off)); rp.push(s.toNonIndexed());
  }
  const hub = new THREE.CylinderGeometry(0.075, 0.085, 0.06, 20); hub.translate(0, 0.11, 0); rp.push(hub.toNonIndexed());
  const rim = mergeGeometries(rp); rim.rotateX(Math.PI / 2);
  const nuts = mergeGeometries(Array.from({ length: 5 }, (_, i) => { const n = new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6); n.translate(0.05, 0.145, 0); n.rotateY(i / 5 * Math.PI * 2); return n.toNonIndexed(); })); nuts.rotateX(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(0.2, 0.2, 0.025, 32); disc.rotateX(Math.PI / 2);
  const cal = new RoundedBoxGeometry(0.12, 0.16, 0.07, 2, 0.02);
  return { tire, stud, rim, nuts, disc, cal };
}

export function buildCar(snowM, skyEnv) {
  const arc = arcTable(profile());
  const L = livery(arc);
  const M = {
    body: new THREE.MeshPhysicalMaterial({ map: L.map, roughness: 1, roughnessMap: L.props, metalness: 1, metalnessMap: L.props, clearcoat: 1, clearcoatMap: L.props, clearcoatRoughness: 0.05, envMapIntensity: 1.0 }),
    paint: new THREE.MeshPhysicalMaterial({ color: PAINT, roughness: 0.38, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 }),
    flare: new THREE.MeshPhysicalMaterial({ map: mudTex('#202327'), roughness: 0.72, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
    satin: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.1 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.12, metalness: 1 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.88, metalness: 0 }),
    stud: new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.25, metalness: 1 }),
    rim: new THREE.MeshPhysicalMaterial({ color: 0xd9a838, roughness: 0.28, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    disc: new THREE.MeshStandardMaterial({ color: 0x6d7074, roughness: 0.35, metalness: 1 }),
    caliper: new THREE.MeshPhysicalMaterial({ color: 0xd7263d, roughness: 0.3, clearcoat: 1 }),
    lamp: new THREE.MeshPhysicalMaterial({ color: 0xfff4dc, emissive: 0xfff0d0, emissiveIntensity: 0.9, roughness: 0.05, clearcoat: 1 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0xe8f4ff, roughness: 0.02, transparent: true, opacity: 0.28, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false }),
    tail: new THREE.MeshPhysicalMaterial({ color: 0xd0142c, emissive: 0xc8102a, emissiveIntensity: 0.9, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }),
    tailBar: new THREE.MeshStandardMaterial({ color: 0xff5060, emissive: 0xff3040, emissiveIntensity: 2.2, roughness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1520, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMap: skyEnv || null, envMapIntensity: 2.4 }),
    grille: new THREE.MeshStandardMaterial({ map: honeyTex(), roughness: 0.6, metalness: 0.3 }),
    flap: new THREE.MeshStandardMaterial({ map: flapTex(), roughness: 0.8 }),
    snow: snowM
  };
  const root = new THREE.Group();                 // 车本地：-Z 朝前
  const chassis = new THREE.Group(); root.add(chassis); // 悬挂上的车身（侧倾/俯仰作用在这里）
  const B = new THREE.Group(); B.rotation.y = Math.PI / 2; chassis.add(B); // 车身坐标：+x 车头，+z 右侧
  const add = (geo, mat, x, y, z, parent = B, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  add(bodyGeometry(arc), M.body, 0, 0, 0);

  // 宽体翼子板（黑色塑料，挂泥）
  const flareShape = new THREE.Shape(); flareShape.absarc(0, 0, ARCH + 0.09, a0 - 0.05, Math.PI - a0 + 0.05, false); flareShape.absarc(0, 0, ARCH - 0.005, Math.PI - a0 + 0.05, a0 - 0.05, true);
  const flareG = new THREE.ExtrudeGeometry(flareShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 3, curveSegments: 24 });
  for (const x of [WB_F, WB_R]) for (const s of [1, -1]) add(flareG, M.flare, x, WR, s > 0 ? 0.84 : -0.92, B);
  // 侧裙
  const skirt = new RoundedBoxGeometry(1.5, 0.12, 0.1, 2, 0.04);
  for (const s of [1, -1]) add(skirt, M.flare, 0, 0.33, s * 0.86);
  // 前包围：铲 + 格栅 + 雾灯 + 拖车带
  add(new RoundedBoxGeometry(0.28, 0.08, 1.7, 3, 0.035), M.satin, 1.98, 0.3, 0);
  add(new RoundedBoxGeometry(0.06, 0.15, 0.7, 2, 0.025), M.grille, 2.05, 0.52, 0);
  const fogG = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 24); fogG.rotateZ(Math.PI / 2);
  const ringG = new THREE.TorusGeometry(0.078, 0.012, 8, 24); ringG.rotateY(Math.PI / 2);
  for (const s of [1, -1]) { add(fogG, M.lamp, 2.06, 0.42, s * 0.5); add(ringG, M.chrome, 2.09, 0.42, s * 0.5); }
  add(new THREE.TorusGeometry(0.05, 0.015, 8, 16, Math.PI), M.caliper, 2.08, 0.33, 0.2, B, [0, Math.PI / 2, Math.PI]);
  // 大灯：黑底 + 镀铬反射碗 + 双灯泡 + 透明灯罩
  const bulbG = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20); bulbG.rotateZ(Math.PI / 2);
  for (const s of [1, -1]) {
    add(new RoundedBoxGeometry(0.1, 0.15, 0.36, 3, 0.04), M.satin, 2.02, 0.68, s * 0.55);
    add(new RoundedBoxGeometry(0.03, 0.12, 0.32, 3, 0.012), M.chrome, 2.045, 0.68, s * 0.55);
    for (const dz of [-0.08, 0.08]) add(bulbG, M.lamp, 2.06, 0.68, s * 0.55 + dz);
    add(new RoundedBoxGeometry(0.05, 0.125, 0.33, 3, 0.04), M.lens, 2.07, 0.68, s * 0.55);
  }
  // 尾灯、后包围、排气
  // 尾灯：异形灯罩嵌在黑色灯框里（灯框边缘比灯罩高一点 = 内凹），里面两条发光灯带 + 白色倒车灯
  for (const s of [1, -1]) {
    const P0 = [[0.4, 0.935], [0.71, 0.955], [0.73, 0.77], [0.45, 0.735]];
    const shp = (pts, grow) => { const cx = 0.57, cy = 0.85; const q = pts.map(([u, v]) => [s * (cx + (u - cx) * grow), cy + (v - cy) * grow]); const sh = new THREE.Shape(); q.forEach(([u, v], i) => i ? sh.lineTo(u, v) : sh.moveTo(u, v)); sh.closePath(); return sh; };
    const lens = new THREE.ExtrudeGeometry(shp(P0, 1), { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 2 }); lens.rotateY(-Math.PI / 2);
    const frame = new THREE.ExtrudeGeometry(shp(P0, 1.07), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.01, bevelSegments: 2 }); frame.rotateY(-Math.PI / 2);
    add(frame, M.satin, -2.015, 0, 0); add(lens, M.tail, -2.043, 0, 0);
    for (const y of [0.9, 0.81]) add(new RoundedBoxGeometry(0.012, 0.022, 0.24, 2, 0.006), M.tailBar, -2.081, y, s * 0.575);
    add(new RoundedBoxGeometry(0.012, 0.03, 0.08, 2, 0.006), M.lamp, -2.081, 0.855, s * 0.47);
  }
  // 尾门：凸起饰板 + 字样
  add(new RoundedBoxGeometry(0.05, 0.25, 0.74, 3, 0.022), M.paint, -2.045, 0.675, 0);
  { const [c, g] = canvas(512, 64); g.clearRect(0, 0, 512, 64); g.fillStyle = '#ffffff'; g.font = 'italic 900 52px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FROSTLINE', 256, 34);
    add(new THREE.PlaneGeometry(0.6, 0.075), new THREE.MeshStandardMaterial({ map: tex(c, { srgb: true, wrap: false }), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), -2.0705, 0.755, 0, B, [0, -Math.PI / 2, 0]); }
  // 后挡风：倾斜深色玻璃（天空反射）+ 黑色陶瓷边 + 雨刮
  { const th = -0.609, nx = -0.82, ny = 0.572, cx = -1.875, cy = 1.135;
    add(new RoundedBoxGeometry(0.016, 0.37, 1.36, 2, 0.007), M.satin, cx + nx * 0.006, cy + ny * 0.006, 0, B, [0, 0, th]);
    add(new RoundedBoxGeometry(0.014, 0.31, 1.22, 2, 0.006), M.glass, cx + nx * 0.013, cy + ny * 0.013, 0, B, [0, 0, th]);
    add(new RoundedBoxGeometry(0.012, 0.018, 0.5, 2, 0.005), M.satin, cx + nx * 0.024 + 0.06, cy + ny * 0.024 - 0.09, 0.12, B, [0.35, 0, th]); }
  add(new RoundedBoxGeometry(0.2, 0.1, 1.7, 3, 0.04), M.satin, -1.98, 0.32, 0);
  const ex = new THREE.CylinderGeometry(0.055, 0.055, 0.2, 16, 1, true); ex.rotateZ(Math.PI / 2);
  add(ex, M.chrome, -2.08, 0.28, 0.5); add(new THREE.CircleGeometry(0.05, 16), M.satin, -2.17, 0.28, 0.5, B, [0, -Math.PI / 2, 0]);
  { const [c, g] = canvas(256, 64); g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 56); g.fillStyle = '#111'; g.font = '800 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RLY 09', 128, 34);
    add(new THREE.PlaneGeometry(0.42, 0.11), new THREE.MeshStandardMaterial({ map: tex(c, { srgb: true, wrap: false }), roughness: 0.4, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }), -2.0705, 0.615, 0, B, [0, -Math.PI / 2, 0]); }
  // 尾翼：两根立柱 + 翼片 + 端板
  add(new RoundedBoxGeometry(0.42, 0.045, 1.42, 3, 0.02), M.paint, -1.8, 1.5, 0, B, [0, 0, 0.12]);
  add(new RoundedBoxGeometry(0.02, 0.03, 0.36, 2, 0.008), M.tailBar, -2.0, 1.475, 0);
  for (const s of [1, -1]) { add(new RoundedBoxGeometry(0.1, 0.12, 0.03, 2, 0.01), M.satin, -1.68, 1.45, s * 0.4); add(new RoundedBoxGeometry(0.46, 0.14, 0.025, 2, 0.01), M.satin, -1.8, 1.51, s * 0.72); }
  // 车顶灯架：黑壳 + 4 盏圆灯 + 支架
  const pod = new THREE.Group(); pod.position.set(0.18, 1.5, 0); B.add(pod);
  add(new RoundedBoxGeometry(0.22, 0.2, 1.12, 3, 0.05), M.satin, 0, 0.04, 0, pod);
  const lampG = new THREE.CylinderGeometry(0.082, 0.082, 0.05, 24); lampG.rotateZ(Math.PI / 2);
  const bezel = new THREE.TorusGeometry(0.085, 0.016, 8, 24); bezel.rotateY(Math.PI / 2);
  for (const z of [-0.41, -0.14, 0.14, 0.41]) { add(lampG, M.lamp, 0.1, 0.04, z, pod); add(bezel, M.chrome, 0.125, 0.04, z, pod); }
  for (const s of [1, -1]) add(new RoundedBoxGeometry(0.08, 0.08, 0.04, 2, 0.015), M.chrome, -0.04, -0.06, s * 0.45, pod);
  // 灯架背面：每盏灯的圆形后壳（带散热环）+ 中间接线盒 + 线束
  const backG = new THREE.CylinderGeometry(0.07, 0.06, 0.09, 20); backG.rotateZ(Math.PI / 2);
  const finG = new THREE.TorusGeometry(0.066, 0.008, 6, 20); finG.rotateY(Math.PI / 2);
  for (const z of [-0.41, -0.14, 0.14, 0.41]) { add(backG, M.satin, -0.13, 0.04, z, pod); for (const dx of [-0.12, -0.15]) add(finG, M.disc, dx, 0.04, z, pod); add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8).rotateZ(Math.PI / 2), M.chrome, -0.18, 0.04, z, pod); }
  add(new RoundedBoxGeometry(0.08, 0.07, 0.16, 2, 0.015), M.caliper, -0.13, -0.02, 0, pod);
  { const cable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.15, -0.03, 0), new THREE.Vector3(-0.3, -0.08, 0.05), new THREE.Vector3(-0.5, -0.06, 0.15)]), 12, 0.012, 6); add(cable, M.satin, 0, 0, 0, pod); }
  // 发动机盖散热口、引擎盖销、车顶进气口、后视镜
  for (const s of [1, -1]) add(new RoundedBoxGeometry(0.26, 0.03, 0.34, 2, 0.012), M.grille, 1.42, 0.885, s * 0.33, B, [0, 0, -0.16]);
  for (const s of [1, -1]) add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 10), M.chrome, 1.78, 0.835, s * 0.55);
  add(new RoundedBoxGeometry(0.3, 0.07, 0.28, 3, 0.03), M.satin, -0.8, 1.48, 0);
  for (const s of [1, -1]) { add(new RoundedBoxGeometry(0.16, 0.12, 0.1, 3, 0.04), M.paint, 0.68, 1.1, s * 0.88); add(new RoundedBoxGeometry(0.08, 0.04, 0.08, 2, 0.015), M.satin, 0.74, 1.04, s * 0.82); }
  // 挡泥板（每个轮后一块，橡胶带字）
  const flapG = new RoundedBoxGeometry(0.025, 0.3, 0.32, 2, 0.01);
  for (const x of [WB_F - 0.52, WB_R - 0.52]) for (const s of [1, -1]) add(flapG, M.flap, x, 0.22, s * 0.74, B, [0, s > 0 ? 0 : Math.PI, 0]);

  // 车轮
  const WG = wheelGeos();
  const wheels = [];
  for (const [x, front] of [[WB_F, true], [WB_R, false]]) for (const s of [1, -1]) {
    const steer = new THREE.Group(); steer.position.set(x, WR, s * TRACK); B.add(steer);
    const spin = new THREE.Group(); steer.add(spin); if (s < 0) spin.rotation.y = Math.PI;
    add(WG.tire, M.rubber, 0, 0, 0, spin); add(WG.stud, M.stud, 0, 0, 0, spin);
    add(WG.rim, M.rim, 0, 0, 0, spin); add(WG.nuts, M.chrome, 0, 0, 0, spin);
    add(WG.disc, M.disc, 0, 0, -0.04 * s, steer).scale.z = 1;
    add(WG.cal, M.caliper, -0.08, 0.13, 0.0 * s, steer);
    // 胎肩上挂的雪
    wheels.push({ steer, spin, front, side: s });
  }
  // 粘在车身下沿的雪块
  let lumpG = new THREE.IcosahedronGeometry(0.1, 2); lumpG.deleteAttribute('normal'); lumpG.deleteAttribute('uv'); lumpG = mergeVertices(lumpG); { const p = lumpG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 0.8 + 0.4 * (Math.sin(x * 61 + y * 37) * Math.cos(z * 53 - x * 17) * 0.5 + 0.5); p.setXYZ(i, x * k, y * k * 0.6, z * k); } lumpG.computeVertexNormals(); }
  const r = rng(55);
  const lumps = [[WB_F - 0.62, 0.38, 0.9], [WB_F - 0.8, 0.31, 0.88], [WB_R - 0.62, 0.36, 0.9], [-1.98, 0.36, 0.3], [-1.99, 0.33, -0.62], [WB_F + 0.5, 0.31, 0.9], [-0.3, 0.29, 0.89]];
  for (const [x, y, z] of lumps) for (const s of [1, -1]) { const m = add(lumpG, snowM, x + (r() - 0.5) * 0.1, y, z * (Math.abs(z) > 0.8 ? s : (s > 0 ? 1 : -1)), B, [r(), r() * 3, r()]); m.scale.set(0.5 + r() * 0.8, 0.4 + r() * 0.5, 0.5 + r() * 0.9); }
  // 氮气火焰（加速时显示）：两层加色锥，外蓝内白
  const flame = new THREE.Group(); flame.position.set(-2.2, 0.28, 0.5); flame.visible = false; B.add(flame);
  { const fo = new THREE.ConeGeometry(0.2, 1.6, 12, 1, true); fo.translate(0, 0.8, 0); fo.rotateZ(Math.PI / 2);
    const mo = new THREE.MeshBasicMaterial({ color: 0x3a8cff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mi = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const outer = new THREE.Mesh(fo, mo), inner = new THREE.Mesh(fo, mi); inner.scale.set(0.6, 0.45, 0.45); flame.add(outer, inner); flame.userData = { outer, inner }; }
  // 推雪铲（Plow 道具生效时显示）
  const plow = new THREE.Group(); plow.position.set(2.42, 0.36, 0); plow.visible = false; B.add(plow);
  { const sh = new THREE.Shape(); sh.moveTo(0, -0.28); sh.quadraticCurveTo(0.22, 0, 0.05, 0.32); sh.lineTo(-0.05, 0.32); sh.quadraticCurveTo(0.1, 0, -0.08, -0.28); sh.closePath();
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 2.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), new THREE.MeshPhysicalMaterial({ color: 0xff8a2a, roughness: 0.35, clearcoat: 0.8 }));
    blade.position.z = -1.05; blade.castShadow = true; plow.add(blade);
    for (const z of [-0.5, 0.5]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.07), M.satin); arm.position.set(-0.2, 0, z); plow.add(arm); }
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.12), M.chrome); edge.position.set(0.02, -0.28, 0); plow.add(edge); }
  return { root, chassis, wheels, M, pod, flame, plow };
}

function flapTex() {
  const [c, g] = canvas(128);
  g.fillStyle = '#c21d31'; g.fillRect(0, 0, 128, 128);
  g.save(); g.translate(64, 64); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = 'italic 900 22px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FROSTLINE', 0, 0); g.restore();
  const r = rng(9);
  for (let i = 0; i < 160; i++) { const y = 128 - Math.pow(r(), 1.3) * 128, x = r() * 128, rad = 1 + r() * 5; g.fillStyle = r() < 0.65 ? `rgba(80,66,52,${0.5 + r() * 0.5})` : 'rgba(236,242,248,0.9)'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
  return tex(c, { srgb: true, wrap: false });
}
