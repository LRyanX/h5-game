// Desk GP 程序贴图：书桌木板、纸张、书布面、书页边、贴纸号码、轮胎胎纹、胶带。全部 canvas 生成。
import * as THREE from 'three';

// ---- 噪声（整数哈希 + 值噪声 + 分形）----
const hh = (x, y, s) => { let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(s, 0x9e3779b9); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export function noise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const a = hh(xi, yi, s), b = hh(xi + 1, yi, s), c = hh(xi, yi + 1, s), d = hh(xi + 1, yi + 1, s);
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
export const fbm = (x, y, s = 0, o = 4) => { let t = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { t += noise(x, y, s + i * 31) * a; n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return t / n; };
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function toTex(c, { srgb = true, rep = [1, 1], wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = 8; return t;
}
// 逐像素生成：fn(x,y) -> [r,g,b] 或数值（灰度）
function paint(w, h, fn) {
  const c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x, y), i = (y * w + x) * 4;
    if (typeof v === 'number') { d[i] = d[i + 1] = d[i + 2] = v; } else { d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; }
    d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}

// ---- 书桌：拼板橡木桌面。贴图沿 u 是木纹方向，v 方向 4 条拼板，带拼缝、导管、年轮山纹 ----
export function deskMaps(W = 2048, H = 1024, pal = null, PL = 4) {
  const ph = H / PL;
  const planks = Array.from({ length: PL }, (_, i) => ({ s: 11 + i * 7, tone: 0.82 + hh(i, 3, 9) * 0.3, off: hh(i, 1, 4) * 900, k: 0.9 + hh(i, 2, 5) * 0.5 }));
  const col = cv(W, H), bmp = cv(W, H), rgh = cv(W, H);
  const ci = col.getContext('2d').createImageData(W, H), bi = bmp.getContext('2d').createImageData(W, H), ri = rgh.getContext('2d').createImageData(W, H);
  const light = pal ? pal[0] : [222, 170, 112], dark = pal ? pal[1] : [128, 76, 38];
  for (let y = 0; y < H; y++) {
    const p = planks[Math.floor(y / ph)], yl = (y % ph) / ph;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, X = x + p.off;
      // 平切山纹：抛物线年轮 + 扭曲
      const cx = Math.sin(X / 520 + p.s) * 0.25 + 0.5;
      const warp = fbm(X / 300, yl * 3, p.s, 4) * 2.2;
      const ring = Math.sqrt(Math.abs((yl - cx) * 9) + 0.02 + Math.max(0, Math.sin(X / 380 + p.s * 2)) * 1.4) * 5 * p.k + warp;
      const f = ring - Math.floor(ring);
      const late = sstep(0.62, 0.9, f) * (1 - sstep(0.93, 1, f));
      const pore = sstep(0.68, 0.86, noise(X / 22, y / 1.1, p.s + 5)) ;
      const fleck = fbm(X / 6, y / 2.5, p.s + 9, 2);
      const mot = fbm(X / 140, y / 60, p.s + 2, 3);
      let t = sat(late * 0.6 + pore * 0.28 + (fleck - 0.5) * 0.22 + (mot - 0.5) * 0.3 + 0.12);
      const seam = Math.min(yl, 1 - yl) * ph; // 拼缝
      const sm = 1 - sstep(0.6, 2.2, seam);
      const tone = p.tone;
      let r = lerp(light[0], dark[0], t) * tone, g = lerp(light[1], dark[1], t) * tone, b = lerp(light[2], dark[2], t) * tone;
      r = lerp(r, 70, sm * 0.8); g = lerp(g, 42, sm * 0.8); b = lerp(b, 22, sm * 0.8);
      ci.data[i] = r; ci.data[i + 1] = g; ci.data[i + 2] = b; ci.data[i + 3] = 255;
      const hgt = 180 - pore * 70 - late * 25 - sm * 150 + (fleck - 0.5) * 20;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = hgt; bi.data[i + 3] = 255;
      const ro = 95 + pore * 90 + mot * 40 + sm * 100; // 清漆面：大部分光滑，导管处粗
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = ro; ri.data[i + 3] = 255;
    }
  }
  col.getContext('2d').putImageData(ci, 0, 0); bmp.getContext('2d').putImageData(bi, 0, 0); rgh.getContext('2d').putImageData(ri, 0, 0);
  // 桌面磨损：几道淡淡的笔划痕、一个杯底水印
  const g = col.getContext('2d');
  g.globalAlpha = 0.08; g.strokeStyle = '#3a2210'; g.lineWidth = 1.2;
  for (let k = 0; k < 14; k++) { g.beginPath(); const x0 = hh(k, 7, 1) * W, y0 = hh(k, 8, 1) * H; g.moveTo(x0, y0); g.lineTo(x0 + (hh(k, 9, 1) - 0.5) * 300, y0 + (hh(k, 10, 1) - 0.5) * 40); g.stroke(); }
  g.globalAlpha = 0.1; g.lineWidth = 7; g.beginPath(); g.arc(W * 0.7, H * 0.3, 70, 0.3, 5.6); g.stroke();
  g.globalAlpha = 1;
  return { map: toTex(col), bump: toTex(bmp, { srgb: false }), rough: toTex(rgh, { srgb: false }) };
}

// ---- 纸：横线笔记本 / 方格纸。带纤维、手写涂鸦 ----
export function paperTex(kind = 'lined', W = 512, H = 660) {
  const c = paint(W, H, (x, y) => {
    const f = fbm(x / 3, y / 3, 3, 2), m = fbm(x / 60, y / 60, 8, 3);
    const base = kind === 'kraft' ? [196, 160, 112] : kind === 'note' ? [250, 226, 110] : [246, 243, 234];
    const k = 0.96 + (f - 0.5) * 0.05 + (m - 0.5) * 0.04;
    return [base[0] * k, base[1] * k, base[2] * k];
  });
  const g = c.getContext('2d');
  if (kind === 'lined') {
    g.strokeStyle = 'rgba(80,130,200,.55)'; g.lineWidth = 1.6;
    for (let y = 70; y < H; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = 'rgba(220,70,70,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(70, 0); g.lineTo(70, H); g.stroke();
    g.fillStyle = '#ddd8cc'; for (let y = 40; y < H; y += 60) { g.beginPath(); g.arc(28, y, 9, 0, 7); g.fill(); }
    // 手写铅笔草图：赛道线稿
    g.strokeStyle = 'rgba(60,60,70,.45)'; g.lineWidth = 2.5; g.beginPath();
    g.ellipse(300, 330, 150, 220, 0.2, 0, 6.28); g.stroke();
    g.font = 'italic 28px Georgia, serif'; g.fillStyle = 'rgba(40,40,60,.55)'; g.fillText('Lap 1 - 0:42', 150, 112);
  } else if (kind === 'grid') {
    g.strokeStyle = 'rgba(60,150,140,.35)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  }
  return toTex(c, { wrap: false });
}

// ---- 书：布面（经纬编织）----
export function clothMaps(rgb, W = 256) {
  const col = paint(W, W, (x, y) => {
    const wv = (Math.sin(x * 1.6) * 0.5 + 0.5) * (Math.sin(y * 1.6 + 1.57) * 0.5 + 0.5);
    const f = fbm(x / 20, y / 20, 4, 3);
    const k = 0.78 + wv * 0.26 + (f - 0.5) * 0.2 + (hh(x >> 1, y, 5) - 0.5) * 0.08;
    return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
  });
  const bmp = paint(W, W, (x, y) => 120 + Math.sin(x * 1.6) * 50 * (y % 4 < 2 ? 1 : 0.4) + Math.sin(y * 1.6) * 40 + (hh(x, y, 2) - 0.5) * 30);
  return { map: toTex(col, { rep: [5, 5] }), bump: toTex(bmp, { srgb: false, rep: [5, 5] }) };
}
// 书页边：沿长度方向的极细纸层
export function pageEdgeMaps(W = 64, H = 512) {
  const col = paint(W, H, (x, y) => { const l = hh(0, y, 7) * 0.12 + (hh(0, y >> 1, 9) > 0.93 ? 0.15 : 0); const f = fbm(x / 8, y / 30, 3, 2) * 0.06; const k = 0.95 - l - f; return [240 * k, 232 * k, 212 * k]; });
  const bmp = paint(W, H, (x, y) => 150 + (hh(0, y, 7) - 0.5) * 160);
  return { map: toTex(col, { rep: [1, 1] }), bump: toTex(bmp, { srgb: false }) };
}
// 书脊：烫金标题带
export function spineTex(rgb, title, gold = true) {
  const c = cv(512, 64), g = c.getContext('2d');
  g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, 512, 64);
  g.fillStyle = gold ? '#e8c46a' : '#f2efe6';
  g.fillRect(40, 8, 4, 48); g.fillRect(50, 8, 2, 48); g.fillRect(468, 8, 4, 48); g.fillRect(460, 8, 2, 48);
  g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, 256, 34);
  return toTex(c, { wrap: false });
}

// ---- 车身侧面涂装（贴花）：门缝、号码圆标、条纹、赞助商字样。mirror=对侧（贴片从背面看，文字要反写） ----
// shapeBox: [x0,x1,y0,y1] 车身侧面造型的坐标范围；draw(ctx) 画造型路径（用于裁切）
export function liveryTex(opt, mirror = false) {
  const { num, stripe, stripe2, roundel = '#f4f1e8', ink = '#14161c', box, path, door, sponsor, sy = [1.06, 0.98, 0.94, 0.9] } = opt;
  const [x0, x1, y0, y1] = box, S = 160, W = Math.round((x1 - x0) * S), H = Math.round((y1 - y0) * S);
  const c = cv(W, H), g = c.getContext('2d');
  const P = (x, y) => [(x - x0) * S, (y1 - y) * S];
  g.save();
  // 裁切到车身造型
  g.beginPath(); path.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); g.clip();
  // 条纹（沿车身腰线）
  const [sx0] = P(-2.7, 0), [sx1] = P(3.3, 0);
  if (stripe) { g.fillStyle = stripe; const [, a] = P(0, sy[0]), [, b] = P(0, sy[1]); g.fillRect(sx0, a, sx1 - sx0, b - a); }
  if (stripe2) { g.fillStyle = stripe2; const [, a] = P(0, sy[2]), [, b] = P(0, sy[3]); g.fillRect(sx0, a, sx1 - sx0, b - a); }
  // 门缝（深色细槽 + 下沿高光）
  const [dx0, dx1, dy0, dy1] = door;
  const rr = (ax, ay, bx, by, r) => { g.beginPath(); g.moveTo(ax + r, ay); g.lineTo(bx - r, ay); g.quadraticCurveTo(bx, ay, bx, ay + r); g.lineTo(bx, by - r); g.quadraticCurveTo(bx, by, bx - r, by); g.lineTo(ax + r, by); g.quadraticCurveTo(ax, by, ax, by - r); g.lineTo(ax, ay + r); g.quadraticCurveTo(ax, ay, ax + r, ay); };
  const [qa, qb] = P(dx0, dy1), [qc, qd] = P(dx1, dy0);
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.55)'; rr(qa, qb, qc, qd, 16); g.stroke();
  g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.25)'; rr(qa + 2, qb + 2, qc + 2, qd + 2, 16); g.stroke();
  // 门把手
  { const [hx, hy] = mirror ? P(dx0 + 0.25, dy1 - 0.1) : P(dx1 - 0.55, dy1 - 0.1); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(hx, hy, 0.3 * S, 0.06 * S); }
  // 号码圆标
  const [nx, ny] = P((dx0 + dx1) / 2, (dy0 + dy1) / 2 - 0.02), R = 0.36 * S;
  g.fillStyle = ink; g.beginPath(); g.arc(nx, ny, R + 4, 0, 7); g.fill();
  g.fillStyle = roundel; g.beginPath(); g.arc(nx, ny, R, 0, 7); g.fill();
  g.save(); g.translate(nx, ny); if (mirror) g.scale(-1, 1);
  g.fillStyle = ink; g.font = `900 ${R * 1.25}px "Futura","Avenir Next","Arial Black",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 0, R * 0.08);
  g.restore();
  // 赞助商小字（后翼子板）
  if (sponsor) { const sx = mirror ? x0 + (x1 - x0) * 0.8 : x0 + (x1 - x0) * 0.2; const [px, py] = P(sx, 0.92); g.save(); g.translate(px, py); if (mirror) g.scale(-1, 1); g.fillStyle = ink; g.font = `800 ${0.15 * S}px "Avenir Next","Arial",sans-serif`; g.textAlign = 'center'; g.fillText(sponsor, 0, 0); g.restore(); }
  g.restore();
  const t = toTex(c, { wrap: false });
  return { tex: t, x0, y0, w: x1 - x0, h: y1 - y0 };
}
// 引擎盖号码/条纹（顶视贴花）
export function hoodTex(num, stripe, ink, mirror = false) {
  const c = cv(512, 256), g = c.getContext('2d');
  g.fillStyle = stripe; g.fillRect(0, 96, 512, 22); g.fillRect(0, 138, 512, 22);
  return toTex(c, { wrap: false });
}

// ---- 轮胎：胎面花纹（u 绕一圈，v 沿轮廓） ----
export function tireMaps() {
  const W = 512, H = 64;
  const bmp = paint(W, H, (x, y) => {
    const v = y / H; if (v < 0.3 || v > 0.7) return 150 + (hh(x, y, 3) - 0.5) * 20; // 胎侧
    const g = (x % 16 < 3) || (Math.abs(((x + (v < 0.5 ? 0 : 8)) % 16) - 8) < 1 && Math.abs(v - 0.5) < 0.18) ? 40 : 190;
    return g + (hh(x, y, 4) - 0.5) * 20;
  });
  const rgh = paint(W, H, (x, y) => 200 + (hh(x, y, 5) - 0.5) * 40);
  const col = paint(W, H, (x, y) => { const v = y / H; const k = 22 + (hh(x, y, 6) - 0.5) * 5; const lettering = (v < 0.22 && v > 0.12 && (x % 128) < 70 && (x % 8) < 5) ? 40 : 0; return [k + lettering, k + lettering, k + 2 + lettering]; });
  return { map: toTex(col), bump: toTex(bmp, { srgb: false }), rough: toTex(rgh, { srgb: false }) };
}

// ---- 尺子刻度 ----
export function rulerTex(clear = false) {
  const W = 2048, H = 160, c = cv(W, H), g = c.getContext('2d');
  if (!clear) {
    const im = paint(W, H, (x, y) => { const f = fbm(x / 90, y / 4, 6, 3), p = noise(x / 14, y / 0.9, 2); const k = 0.85 + f * 0.2 - (p > 0.72 ? 0.08 : 0); return [214 * k, 172 * k, 112 * k]; });
    g.drawImage(im, 0, 0);
  } else { g.clearRect(0, 0, W, H); }
  g.fillStyle = clear ? 'rgba(20,30,60,.85)' : '#1c1a18';
  const step = (W - 40) / 300; // 30cm = 300mm
  for (let i = 0; i <= 300; i++) { const x = 20 + i * step, l = i % 10 === 0 ? 46 : i % 5 === 0 ? 32 : 20; g.fillRect(x - 1, 0, 2, l); }
  g.font = 'bold 26px "Avenir Next",Arial,sans-serif'; g.textAlign = 'center';
  for (let i = 0; i <= 30; i++) g.fillText(String(i), 20 + i * 10 * step, 76);
  g.font = '600 22px "Avenir Next",Arial,sans-serif'; g.fillText(clear ? 'DRAFTING  30 cm' : 'SCHOOL RULER  ·  BEECH', W / 2, 130);
  return toTex(c, { wrap: false });
}

// ---- 胶带（纸胶带：半透明纤维 + 斜纹图案）----
export function tapeTex(c1, c2) {
  const W = 128, H = 128;
  const c = paint(W, H, (x, y) => { const d = ((x - 32) ** 2 + ((y % 64) - 32) ** 2) < 60 || ((x - 96) ** 2 + (((y + 32) % 64) - 32) ** 2) < 60; const f = fbm(x / 1.5, y / 5, 5, 2); const base = d ? [246, 238, 222] : c1; const k = 0.9 + f * 0.16 + (x < 3 || x > 124 ? -0.12 : 0); return [base[0] * k, base[1] * k, base[2] * k]; });
  return toTex(c, { rep: [1, 1] });
}
// 起跑线方格
export function checkerTex() {
  const c = cv(256, 64), g = c.getContext('2d');
  g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#16161a';
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 16 + (hh(i, j, 1) - 0.5) * 1.5, j * 16, 16, 16);
  return toTex(c, { wrap: false });
}
// 陶瓷杯：釉下印花（一圈蓝色手绘条纹 + 字）
export function mugTex() {
  const W = 1024, H = 256, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = '#f1ece2'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2f5f8f'; g.fillRect(0, 40, W, 16); g.fillRect(0, 200, W, 8);
  g.font = 'italic 700 64px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#2f5f8f'; g.fillText('Good Morning', W * 0.25, 150); g.fillText('Good Morning', W * 0.75, 150);
  return toTex(c, { wrap: true });
}
export function eraserTex() {
  const c = cv(512, 256), g = c.getContext('2d');
  g.fillStyle = '#2b6fb3'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#f4f1e8'; g.font = '900 64px "Futura","Avenir Next",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PLASTIC', 256, 110);
  g.font = '700 30px "Avenir Next",Arial'; g.fillText('HI-POLYMER  ERASER', 256, 170);
  g.fillStyle = '#e0a63a'; g.fillRect(0, 20, 512, 10); g.fillRect(0, 226, 512, 10);
  return toTex(c, { wrap: false });
}

// 窗外：天空 + 远处树冠和屋顶（会被景深虚化成柔和的色块）
export function windowView() {
  const W = 512, H = 384, c = cv(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#8fbbe6'); gr.addColorStop(0.55, '#cfe2f2'); gr.addColorStop(1, '#f2e7cf'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(60 + i * 90, 60 + (i % 2) * 30, 60, 16, 0, 0, 7); g.fill(); }
  // 屋顶
  g.fillStyle = '#b5684a'; g.beginPath(); g.moveTo(300, 300); g.lineTo(360, 250); g.lineTo(470, 250); g.lineTo(512, 290); g.lineTo(512, 384); g.lineTo(300, 384); g.fill();
  g.fillStyle = '#ece2cf'; g.fillRect(310, 300, 202, 84);
  // 树冠
  const tree = (x, y, r, col) => { for (let i = 0; i < 14; i++) { g.fillStyle = col[i % col.length]; g.beginPath(); g.arc(x + (hh(i, x, 1) - 0.5) * r * 1.4, y + (hh(i, y, 2) - 0.5) * r, r * (0.4 + hh(i, r, 3) * 0.4), 0, 7); g.fill(); } };
  tree(70, 270, 90, ['#5f8a45', '#4d7a3a', '#77a055']); tree(220, 300, 70, ['#6b9550', '#527f3f', '#86ad62']); tree(480, 220, 60, ['#4f7c3c', '#6c9a4e']);
  g.fillStyle = '#5e4a36'; g.fillRect(64, 300, 10, 84);
  return toTex(c, { wrap: false });
}

// ---- 大理石台面：白底 + 灰色脉络（扭曲的正弦脉）+ 抛光粗糙度 ----
export function marbleMaps(N = 1024) {
  const col = cv(N, N), rgh = cv(N, N), cg = col.getContext('2d'), ci = cg.createImageData(N, N), ri = rgh.getContext('2d').createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const w = fbm(x / 180, y / 180, 3, 5) * 7, w2 = fbm(x / 60, y / 60, 9, 4) * 3;
    const v1 = Math.abs(Math.sin((x * 0.6 + y) / 140 + w)), v2 = Math.abs(Math.sin((x - y * 0.4) / 60 + w2 + w * 0.5));
    const vein = Math.pow(1 - v1, 26) * 0.75 + Math.pow(1 - v2, 40) * 0.45;
    const cloud = fbm(x / 90, y / 90, 21, 4);
    const base = 236 + (cloud - 0.5) * 18;
    const r = base - vein * 120, g = base - vein * 116 + 2, b = base - vein * 104 + 6;
    ci.data[i] = r; ci.data[i + 1] = g; ci.data[i + 2] = b; ci.data[i + 3] = 255;
    const ro = 30 + cloud * 20 + vein * 40; ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = ro; ri.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); rgh.getContext('2d').putImageData(ri, 0, 0);
  return { map: toTex(col), rough: toTex(rgh, { srgb: false }) };
}
// ---- 瓷砖（墙面/浴室地面）：正方砖 + 勾缝 ----
export function tileMaps(rgb, N = 512, tiles = 4) {
  const S = N / tiles;
  const col = paint(N, N, (x, y) => { const tx = x % S, ty = y % S, d = Math.min(tx, ty, S - tx, S - ty); if (d < 3) return [214, 210, 200]; const k = 0.94 + fbm(x / 40, y / 40, Math.floor(x / S) + Math.floor(y / S) * 7, 3) * 0.1 - (d < 8 ? (8 - d) * 0.006 : 0); return [rgb[0] * k, rgb[1] * k, rgb[2] * k]; });
  const bmp = paint(N, N, (x, y) => { const tx = x % S, ty = y % S, d = Math.min(tx, ty, S - tx, S - ty); return d < 3 ? 40 : d < 8 ? 120 + d * 12 : 220; });
  const rgh = paint(N, N, (x, y) => { const tx = x % S, ty = y % S, d = Math.min(tx, ty, S - tx, S - ty); return d < 3 ? 230 : 25 + hh(x >> 3, y >> 3, 2) * 20; });
  return { map: toTex(col), bump: toTex(bmp, { srgb: false }), rough: toTex(rgh, { srgb: false }) };
}
// ---- 羽绒被：绗缝菱格（凹凸）+ 细布纹 ----
export function duvetMaps(rgb, N = 512, cells = 4) {
  const S = N / cells;
  const q = (x, y) => { const u = ((x + y) % S + S) % S, v = ((x - y) % S + S) % S; const a = Math.min(u, S - u), b = Math.min(v, S - v); return Math.min(a, b); };
  const col = paint(N, N, (x, y) => { const d = q(x, y), puff = sstep(0, S * 0.35, d); const wv = (Math.sin(x * 2.1) * Math.sin(y * 2.1)) * 0.03; const k = 0.8 + puff * 0.2 + wv + (fbm(x / 30, y / 30, 4, 2) - 0.5) * 0.06; const st = d < 1.6 ? -0.12 : 0; return [rgb[0] * (k + st), rgb[1] * (k + st), rgb[2] * (k + st)]; });
  const bmp = paint(N, N, (x, y) => { const d = q(x, y); return 40 + sstep(0, S * 0.4, d) * 200 + Math.sin(x * 2.1) * 6; });
  return { map: toTex(col), bump: toTex(bmp, { srgb: false }) };
}
// ---- 地毯：粗编织 + 几何花边 ----
export function rugMaps(c1, c2, c3, N = 512) {
  const col = paint(N, N, (x, y) => {
    const u = x / N, v = y / N, edge = Math.min(u, v, 1 - u, 1 - v);
    let c = c1; if (edge < 0.08) c = c2; else if (edge < 0.1) c = c3; else { const dx = Math.abs(u - 0.5), dy = Math.abs(v - 0.5); const dm = dx + dy; if (Math.abs(((dm * 8) % 1) - 0.5) < 0.08) c = c3; }
    const k = 0.84 + (hh(x >> 1, y >> 1, 3) * 0.1) + Math.sin(x * 1.3) * Math.sin(y * 1.3) * 0.06; return [c[0] * k, c[1] * k, c[2] * k];
  });
  const bmp = paint(N, N, (x, y) => 120 + Math.sin(x * 1.3) * Math.sin(y * 1.3) * 80 + (hh(x, y, 9) - 0.5) * 60);
  return { map: toTex(col, { wrap: false }), bump: toTex(bmp, { srgb: false, wrap: false }) };
}
// ---- 瓦楞纸盒：牛皮纸色 + 竖纹 + 印字 ----
export function cardboardTex(label, ink = '#5a3a20') {
  const c = paint(512, 256, (x, y) => { const k = 0.9 + Math.sin(x * 0.8) * 0.02 + (fbm(x / 6, y / 40, 2, 2) - 0.5) * 0.1; return [196 * k, 156 * k, 104 * k]; });
  const g = c.getContext('2d'); g.fillStyle = ink; g.font = '900 54px "Futura","Avenir Next",Arial,sans-serif'; g.textAlign = 'center'; g.fillText(label, 256, 120); g.font = '600 26px Arial'; g.fillText('THIS SIDE UP  ↑', 256, 180);
  return toTex(c, { wrap: false });
}
// 通用：带字标签（麦片盒、洗发水瓶）
export function labelTex(bg, fg, title, sub, W = 512, H = 512) {
  const c = cv(W, H), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = fg; g.globalAlpha = 0.18; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(hh(i, 1, 1) * W, hh(i, 2, 1) * H, 30 + hh(i, 3, 1) * 60, 0, 7); g.fill(); } g.globalAlpha = 1;
  g.textAlign = 'center'; g.font = `900 ${W * 0.16}px "Futura","Avenir Next","Arial Black",sans-serif`; g.fillText(title, W / 2, H * 0.42);
  g.font = `700 ${W * 0.07}px "Avenir Next",Arial,sans-serif`; g.fillText(sub, W / 2, H * 0.58);
  return toTex(c, { wrap: false });
}
