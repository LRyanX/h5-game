// 程序生成纹理：拉丝金属、皮革缠绕、布纹、冰裂、彩虹桥水晶砖。全部 canvas 生成、全局复用。
import * as THREE from 'three';

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { srgb = false, rep = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 拉丝金属：横向细丝 + 少量划痕（灰度，用作 roughnessMap / bumpMap）
export function brushed() {
  const [c, g] = canvas(512);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * 512, l = 40 + rnd() * 300, x = rnd() * 512, v = 100 + rnd() * 70 | 0;
    g.strokeStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.35})`; g.lineWidth = 0.6 + rnd() * 1.2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - 0.5) * 2); g.stroke();
    g.beginPath(); g.moveTo(x - 512, y); g.lineTo(x - 512 + l, y); g.stroke();
  }
  for (let i = 0; i < 40; i++) { // 战斗划痕
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * Math.PI, l = 10 + rnd() * 40;
    g.strokeStyle = `rgba(200,200,200,${0.3 + rnd() * 0.3})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return tex(c);
}

// 锤头侧面的刻纹（凯尔特结风格的环带 + 中心圆），灰度 bump；颜色贴图另做一份带暗缝的
export function hammerFace() {
  const [c, g] = canvas(512);
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 512, 512);
  // 拉丝底
  for (let i = 0; i < 1400; i++) { const y = rnd() * 512, v = 130 + rnd() * 50 | 0; g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = '#2a2a2a'; g.lineCap = 'round';
  // 外框
  g.lineWidth = 10; g.strokeRect(34, 34, 444, 444);
  g.lineWidth = 5; g.strokeRect(60, 60, 392, 392);
  // 中心圆 + 交织结
  g.lineWidth = 9; g.beginPath(); g.arc(256, 256, 120, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 7;
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    for (let t = 0; t <= Math.PI * 2 + 0.01; t += 0.02) {
      const r = 92 * Math.cos(3 * (t + k * Math.PI / 4.5) / 1) * 0.5 + 46;
      const x = 256 + Math.cos(t) * r * 1.6, y = 256 + Math.sin(t) * r * 1.6;
      t === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  // 四角小结
  for (const [x, y] of [[100, 100], [412, 100], [100, 412], [412, 412]]) { g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.stroke(); }
  return tex(c);
}

// 皮革缠柄：斜向缠绕带 + 皮纹
export function leather() {
  const [c, g] = canvas(256);
  g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) { const v = 90 + rnd() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  // 4 道缠绕带（贴图在 u 方向绕一圈，v 方向沿柄，斜纹形成螺旋）
  const band = 64;
  for (let k = -4; k < 8; k++) {
    const y0 = k * band;
    const gr = g.createLinearGradient(0, y0, 0, y0 + band);
    gr.addColorStop(0, 'rgba(20,20,20,.95)'); gr.addColorStop(0.12, 'rgba(200,200,200,.6)'); gr.addColorStop(0.5, 'rgba(160,160,160,.3)'); gr.addColorStop(0.92, 'rgba(70,70,70,.6)'); gr.addColorStop(1, 'rgba(20,20,20,.95)');
    g.save(); g.transform(1, 0.25, 0, 1, 0, 0); g.fillStyle = gr; g.fillRect(0, y0, 256, band); g.restore();
  }
  return tex(c);
}

// 布纹：细密经纬 + 低频褶皱明暗（披风 bump/roughness）
export function weave() {
  const [c, g] = canvas(256);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) { g.fillStyle = `rgba(255,255,255,${0.08 + rnd() * 0.08})`; g.fillRect(0, y, 256, 1); }
  for (let x = 0; x < 256; x += 2) { g.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.08})`; g.fillRect(x, 0, 1, 256); }
  for (let i = 0; i < 500; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},.05)`; g.fillRect(rnd() * 256, rnd() * 256, 3 + rnd() * 6, 1); }
  return tex(c);
}

// 冰：云絮 + 裂纹（颜色 + 粗糙度）
export function ice() {
  const [c, g] = canvas(512);
  const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, '#d8ecff'); gr.addColorStop(1, '#a9cdf0');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) { const x = rnd() * 512, y = rnd() * 512, r = 10 + rnd() * 60; const rg = g.createRadialGradient(x, y, 0, x, y, r); const w = rnd() < 0.5; rg.addColorStop(0, w ? 'rgba(255,255,255,.35)' : 'rgba(90,150,210,.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
  // 裂纹
  for (let i = 0; i < 26; i++) {
    let x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.28;
    g.strokeStyle = `rgba(255,255,255,${0.45 + rnd() * 0.4})`; g.lineWidth = 0.8 + rnd() * 1.4;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 8; s++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); }
    g.stroke();
  }
  return tex(c, { srgb: true });
}

// 彩虹桥砖：u 横跨整座桥，v 方向 4 排砖。沉静的深色抛光水晶：
// 颜色图 = 深蓝黑底 + 极淡晶面；自发光 = 3 条沿桥的柔和彩虹光带 + 很淡的砖缝；粗糙度 = 砖面光滑、缝略糙。
export function skybridge() {
  const W = 512, H = 512, TX = 4, TY = 4, tw = W / TX, th = H / TY;
  const [c, g] = canvas(W, H), [e, ge] = canvas(W, H), [r, gr2] = canvas(W, H);
  const cols = ['#ff4060', '#ff9d3c', '#ffe25a', '#40e08c', '#3cb4ff', '#6a5cff', '#c060ff'];
  const colAt = u => { const k = Math.max(0, Math.min(0.999, u)) * (cols.length - 1), i = Math.floor(k); return new THREE.Color(cols[i]).lerp(new THREE.Color(cols[i + 1]), k - i); };
  g.fillStyle = '#0d1426'; g.fillRect(0, 0, W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  gr2.fillStyle = '#1e1e1e'; gr2.fillRect(0, 0, W, H);
  // 每块砖一个极淡的斜向晶面明暗
  for (let ty = 0; ty < TY; ty++) for (let tx = 0; tx < TX; tx++) {
    const x0 = tx * tw, y0 = ty * th, a = rnd();
    const grd = g.createLinearGradient(x0, y0, x0 + tw * (0.6 + a * 0.6), y0 + th);
    grd.addColorStop(0, 'rgba(70,100,160,.16)'); grd.addColorStop(0.55, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(40,60,110,.12)');
    g.fillStyle = grd; g.fillRect(x0, y0, tw, th);
  }
  // 3 条柔和光带：每条本身是一段彩虹（横向渐变），沿桥方向连续、略有明暗起伏
  const bands = [[0.22, 0.06], [0.5, 0.075], [0.78, 0.06]];
  for (let x = 0; x < W; x++) {
    const u = x / W;
    for (const [bc, bw] of bands) {
      const d = (u - bc) / bw; if (Math.abs(d) > 2.2) continue;
      const k = Math.exp(-d * d * 1.6);
      const col = colAt(0.5 + d * 0.23).lerp(new THREE.Color(1, 1, 1), 0.3);
      for (let y = 0; y < H; y += 4) {
        const pulse = 0.78 + 0.22 * Math.sin(y / H * Math.PI * 2 * 2 + bc * 9);
        ge.fillStyle = `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${k * pulse * 0.55})`; ge.fillRect(x, y, 1, 4);
        g.fillStyle = `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${k * 0.22})`; g.fillRect(x, y, 1, 4);
      }
    }
  }
  // 砖缝：很淡
  g.fillStyle = 'rgba(0,0,0,.55)'; ge.fillStyle = 'rgba(120,170,255,.12)'; gr2.fillStyle = '#7a7a7a';
  for (let ty = 0; ty <= TY; ty++) { g.fillRect(0, ty * th - 1, W, 2); ge.fillRect(0, ty * th - 1, W, 2); gr2.fillRect(0, ty * th - 2, W, 4); }
  for (let tx = 0; tx <= TX; tx++) { g.fillRect(tx * tw - 1, 0, 2, H); ge.fillRect(tx * tw - 1, 0, 2, H); gr2.fillRect(tx * tw - 2, 0, 4, H); }
  // 粗糙度：极细擦痕，抛光但不是镜面
  for (let i = 0; i < 900; i++) { const v = 25 + rnd() * 45 | 0; gr2.fillStyle = `rgba(${v},${v},${v},.6)`; gr2.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 10, 1); }
  return { map: tex(c, { srgb: true }), emissive: tex(e, { srgb: true }), rough: tex(r) };
}

// 云层（带 alpha）：柔软团块，用于多层云海
export function clouds(seedShift = 0, dense = 1) {
  const [c, g] = canvas(512);
  for (let i = 0; i < 90 * dense; i++) {
    const x = rnd() * 512, y = rnd() * 512, rr = 30 + rnd() * 80;
    for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr);
      gr.addColorStop(0, 'rgba(255,255,255,.32)'); gr.addColorStop(0.6, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
    }
  }
  return tex(c, { srgb: true });
}

// 斑驳石材/冰原雪面（灰度）
export function speckle(size = 256, lo = 90, hi = 170) {
  const [c, g] = canvas(size);
  g.fillStyle = `rgb(${(lo + hi) / 2 | 0},${(lo + hi) / 2 | 0},${(lo + hi) / 2 | 0})`; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 12; i++) { const v = lo + rnd() * (hi - lo) | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; const s = 1 + rnd() * 4; g.fillRect(rnd() * size, rnd() * size, s, s); }
  return tex(c);
}

// 头发丝：竖向细纹
export function hairStrands() {
  const [c, g] = canvas(256);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { const x = rnd() * 256, v = rnd() < 0.5 ? 40 : 220; g.strokeStyle = `rgba(${v},${v},${v},.35)`; g.lineWidth = 0.7 + rnd(); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (rnd() - 0.5) * 20, 90, x + (rnd() - 0.5) * 20, 170, x + (rnd() - 0.5) * 10, 256); g.stroke(); }
  return tex(c);
}

// 鳞甲：交错的半圆甲片（灰度 bump / roughness），战衣用
export function scales() {
  const [c, g] = canvas(256);
  g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, 256, 256);
  const R = 16;
  for (let row = -1; row < 256 / (R * 0.7) + 1; row++) {
    const y = row * R * 0.7, off = row % 2 ? R : 0;
    for (let x = -R; x < 256 + R; x += R * 2) {
      const gr = g.createRadialGradient(x + off, y - R * 0.3, 1, x + off, y, R);
      gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(0.75, '#8a8a8a'); gr.addColorStop(0.95, '#2a2a2a'); gr.addColorStop(1, '#202020');
      g.fillStyle = gr; g.beginPath(); g.arc(x + off, y, R, 0, Math.PI); g.fill();
    }
  }
  return tex(c);
}
