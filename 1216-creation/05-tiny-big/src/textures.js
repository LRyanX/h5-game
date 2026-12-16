// 程序生成贴图：瓷砖+勾缝、木纹、战衣面板（颜色/凹凸/粗糙度），全部 canvas，无外部资源。
import * as THREE from 'three';

// ---- 噪声 ----
function hash2(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s = 0, wrap = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const W = v => wrap ? ((v % wrap) + wrap) % wrap : v;
  const a = hash2(W(xi), W(yi), s), b = hash2(W(xi + 1), W(yi), s), c = hash2(W(xi), W(yi + 1), s), d = hash2(W(xi + 1), W(yi + 1), s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s = 0, oct = 4, wrap = 0) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { t += a * vnoise(x * f, y * f, s + i * 17, wrap ? wrap * f : 0); n += a; a *= 0.5; f *= 2; } return t / n; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, { srgb = false, rep = 1, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = aniso;
  return t;
}
const mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- 厨房瓷砖：一张贴图 = 2×2 块手工釉面砖（每块色调略不同）+ 勾缝 ----
export function tileMaps(N = 1024, opt = {}) {
  const TL = opt.tiles || 2, GR = opt.grout || [150, 182], GW = opt.groutW || 0.026;
  const col = canvas(N, N), bmp = canvas(N, N), rgh = canvas(N, N);
  const cg = col.getContext('2d'), bg = bmp.getContext('2d'), rg = rgh.getContext('2d');
  const ci = cg.createImageData(N, N), bi = bg.createImageData(N, N), ri = rg.createImageData(N, N);
  const S = N / TL, G = S * GW; // 单块砖像素、半条勾缝宽
  const tones = opt.tones || [[118, 134, 104], [104, 122, 94], [126, 140, 108], [110, 128, 102]]; // 默认：橄榄鼠尾草绿釉
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const tx = x % S, ty = y % S, k = (Math.floor(x / S) * 7 + Math.floor(y / S) * 3 + Math.floor(x / S) * Math.floor(y / S)) % tones.length;
    const d = Math.min(tx, ty, S - 1 - tx, S - 1 - ty);
    const grout = 1 - sm(G - 1.5, G + 1.5, d);
    const bevel = sm(G, G + S * 0.07, d);
    const m = fbm(x / 70, y / 70, 3 + k, 4, N / 70), fine = fbm(x / 5, y / 5, 9, 2, N / 5);
    const pool = 1 - bevel; // 釉在砖边积得更深
    const tc = tones[k];
    let r = tc[0] * (0.82 + m * 0.36) - pool * 22, g = tc[1] * (0.82 + m * 0.36) - pool * 26, b = tc[2] * (0.82 + m * 0.36) - pool * 20;
    if (hash2(x, y, 5) > 0.9985) { r += 18; g += 18; b += 14; }
    const gr = mix(GR[0], GR[1], fine) - (hash2(x, y, 8) > 0.88 ? 30 : 0);
    r = mix(r, gr, grout); g = mix(g, gr * 0.96, grout); b = mix(b, gr * 0.86, grout);
    ci.data[i] = r; ci.data[i + 1] = g; ci.data[i + 2] = b; ci.data[i + 3] = 255;
    const wav = fbm(x / 26, y / 26, 13 + k, 3, N / 26); // 手工釉面的轻微起伏
    const pin = hash2(x, y, 31) > 0.997 ? 60 : 0;
    const h = grout ? mix(30 + fine * 50, 170, 1 - grout) : 120 + bevel * 100 + (wav - 0.5) * 40 - pin;
    bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = h; bi.data[i + 3] = 255;
    const rr = mix(34 + m * 36 + wav * 20, 240, grout);
    ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rr; ri.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0); rg.putImageData(ri, 0, 0);
  return { map: tex(col, { srgb: true }), bump: tex(bmp), rough: tex(rgh) };
}

// ---- 木纹（沿 v 方向的长纹理），tone: 'oak' | 'walnut' | 'beech' ----
export function woodMaps(W = 512, H = 1024, tone = 'oak', seed = 1) {
  const pal = { oak: [[214, 158, 98], [150, 92, 46]], walnut: [[150, 98, 60], [78, 46, 26]], beech: [[226, 182, 128], [176, 120, 70]] }[tone];
  const col = canvas(W, H), bmp = canvas(W, H);
  const cg = col.getContext('2d'), bg = bmp.getContext('2d');
  const ci = cg.createImageData(W, H), bi = bg.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const warp = fbm(x / 260, y / 520, seed, 4) * 6 + fbm(x / 60, y / 140, seed + 3, 2) * 0.5;
    const ring = (x / W) * 17 + warp;
    const f = ring - Math.floor(ring);
    const late = Math.pow(sm(0.55, 0.95, f) * (1 - sm(0.95, 1.0, f)), 0.8); // 晚材深色带
    const pore = sm(0.72, 0.9, fbm(x / 1.6, y / 70, seed + 11, 2)) * 0.6; // 导管细纹（沿纹理拉长）
    const fine = fbm(x / 2.5, y / 40, seed + 7, 2);
    const t = Math.min(1, late * 0.62 + pore * 0.3 + (fine - 0.5) * 0.25 + 0.1);
    ci.data[i] = mix(pal[0][0], pal[1][0], t); ci.data[i + 1] = mix(pal[0][1], pal[1][1], t); ci.data[i + 2] = mix(pal[0][2], pal[1][2], t); ci.data[i + 3] = 255;
    const h = 170 - late * 70 - pore * 90 + (fine - 0.5) * 30;
    bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = h; bi.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0);
  return { map: tex(col, { srgb: true }), bump: tex(bmp) };
}

// ---- 战衣面板：u 绕身体一圈（0=正前），v 自下而上 ----
// 画法：红底 + 黑色区域 + 深色接缝线 + 细蜂窝纹（凹凸）
function hexBump(g, W, H, cell) {
  g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 1.2;
  const hw = cell * Math.sqrt(3) / 2;
  for (let row = -1, y = 0; y < H + cell; row++, y = row * cell * 1.5) {
    for (let x = (row & 1) ? hw : 0; x < W + hw * 2; x += hw * 2) {
      g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k + Math.PI / 6; const px = x + Math.cos(a) * cell, py = y + Math.sin(a) * cell; k ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.closePath(); g.stroke();
    }
  }
}
export const SUIT_RED = '#931519', SUIT_BLACK = '#1c1c20';
export function suitMaps(kind = 'torso', W = 1024, H = 512) {
  const col = canvas(W, H), bmp = canvas(W, H);
  const c = col.getContext('2d'), b = bmp.getContext('2d');
  hexBump(b, W, H, kind === 'torso' ? 7 : 6);
  c.fillStyle = SUIT_RED; c.fillRect(0, 0, W, H);
  // 细微色差（皮革感）
  const id = c.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x++) { const n = (fbm(x / 32, y / 32, 4, 3, W / 32) - 0.5) * 26; const i = (y * W + x) * 4; id.data[i] += n; id.data[i + 1] += n * 0.3; id.data[i + 2] += n * 0.3; }
  c.putImageData(id, 0, 0);
  const U = u => u * W, V = v => (1 - v) * H; // v=0 底
  const seam = (path, w = 3) => {
    c.save(); c.strokeStyle = 'rgba(255,170,150,0.35)'; c.lineWidth = w + 3; path(c); c.stroke(); c.strokeStyle = 'rgba(12,2,3,0.95)'; c.lineWidth = w + 1; path(c); c.stroke(); c.restore();
    b.save(); b.strokeStyle = '#1a1a1a'; b.lineWidth = w + 2; path(b); b.stroke(); b.strokeStyle = 'rgba(255,255,255,0.5)'; b.lineWidth = 1.5; b.translate(0, -w); path(b); b.stroke(); b.restore();
  };
  const black = (path) => { c.save(); c.fillStyle = SUIT_BLACK; path(c); c.fill(); c.restore(); };
  const both = (fn) => { fn(0); fn(W); }; // 跨 u=0 绕回
  if (kind === 'torso') {
    // 侧面黑色大片（腋下到腰）
    for (const uc of [0.25, 0.75]) {
      const p = g => { g.beginPath(); g.moveTo(U(uc - 0.075), V(0)); g.lineTo(U(uc - 0.06), V(0.62)); g.quadraticCurveTo(U(uc), V(0.86), U(uc + 0.06), V(0.62)); g.lineTo(U(uc + 0.075), V(0)); g.closePath(); };
      black(p); seam(p, 3);
    }
    // 前中线黑带（从腰到锁骨，胸口变窄）
    both(o => { const p = g => { g.beginPath(); g.moveTo(o + U(-0.05), V(0)); g.lineTo(o + U(-0.022), V(0.55)); g.lineTo(o + U(-0.03), V(0.98)); g.lineTo(o + U(0.03), V(0.98)); g.lineTo(o + U(0.022), V(0.55)); g.lineTo(o + U(0.05), V(0)); g.closePath(); }; black(p); seam(p, 3); });
    // 后背脊线
    { const p = g => { g.beginPath(); g.moveTo(U(0.46), V(0)); g.lineTo(U(0.475), V(1)); g.lineTo(U(0.525), V(1)); g.lineTo(U(0.54), V(0)); g.closePath(); }; black(p); seam(p, 3); }
    // 胸肌面板接缝（左右）
    for (const s of [1, -1]) both(o => seam(g => { g.beginPath(); g.moveTo(o + U(0.03 * s), V(0.55)); g.bezierCurveTo(o + U(0.1 * s), V(0.5), o + U(0.17 * s), V(0.56), o + U(0.19 * s), V(0.72)); }, 3));
    // 腹部横向肋纹
    for (let k = 0; k < 4; k++) both(o => seam(g => { const v = 0.14 + k * 0.1; g.beginPath(); g.moveTo(o + U(-0.17), V(v)); g.quadraticCurveTo(o, V(v - 0.03), o + U(0.17), V(v)); }, 2));
    // 背部肩胛线
    for (const s of [1, -1]) seam(g => { g.beginPath(); g.moveTo(U(0.5 + 0.03 * s), V(0.5)); g.quadraticCurveTo(U(0.5 + 0.12 * s), V(0.62), U(0.5 + 0.17 * s), V(0.9)); }, 3);
    // 领口黑边
    c.fillStyle = SUIT_BLACK; c.fillRect(0, 0, W, H * 0.05); seam(g => { g.beginPath(); g.moveTo(0, H * 0.05); g.lineTo(W, H * 0.05); }, 2);
  } else if (kind === 'limb') {
    // 外侧黑条 + 内侧黑条 + 环形接缝
    for (const uc of [0.25, 0.75]) { const p = g => { g.beginPath(); g.rect(U(uc - 0.06), 0, U(0.12), H); }; black(p); seam(p, 3); }
    for (const v of [0.12, 0.88]) seam(g => { g.beginPath(); g.moveTo(0, V(v)); g.lineTo(W, V(v)); }, 3);
    both(o => seam(g => { g.beginPath(); g.moveTo(o + U(-0.1), V(0.12)); g.quadraticCurveTo(o, V(0.5), o + U(0.1), V(0.88)); }, 2));
  } else if (kind === 'black') {
    c.fillStyle = SUIT_BLACK; c.fillRect(0, 0, W, H);
    for (const v of [0.2, 0.5, 0.8]) seam(g => { g.beginPath(); g.moveTo(0, V(v)); g.lineTo(W, V(v)); }, 2);
    for (const uc of [0.25, 0.75]) seam(g => { g.beginPath(); g.moveTo(U(uc), 0); g.lineTo(U(uc), H); }, 2);
  }
  return { map: tex(col, { srgb: true }), bump: tex(bmp) };
}

// ---- 通用细噪声凹凸（面包屑、头盔细拉丝） ----
export function noiseBump(N = 256, scale = 18, seed = 2) {
  const c = canvas(N, N), g = c.getContext('2d'), id = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = fbm(x / scale, y / scale, seed, 4, N / scale) * 255; const i = (y * N + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); return tex(c);
}
export function brushedRough(N = 256) {
  const c = canvas(N, N), g = c.getContext('2d'), id = g.createImageData(N, N);
  for (let y = 0; y < N; y++) { const row = hash2(0, y, 4); for (let x = 0; x < N; x++) { const v = 40 + row * 50 + fbm(x / 60, y / 2, 3, 2) * 30; const i = (y * N + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } }
  g.putImageData(id, 0, 0); return tex(c);
}

// ---- 木地板：沿 v 方向的长条板，板缝 + 端缝 + 每块板色调不同 ----
export function planksMaps(N = 1024, tone = 'oak', planks = 4, seed = 2) {
  const pal = { oak: [[200, 146, 92], [140, 88, 46]], walnut: [[132, 86, 54], [70, 42, 24]], honey: [[214, 164, 104], [160, 108, 58]] }[tone];
  const col = canvas(N, N), bmp = canvas(N, N), rgh = canvas(N, N);
  const cg = col.getContext('2d'), bg = bmp.getContext('2d'), rg = rgh.getContext('2d');
  const ci = cg.createImageData(N, N), bi = bg.createImageData(N, N), ri = rg.createImageData(N, N);
  const PW = N / planks;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, p = Math.floor(x / PW), lx = x - p * PW;
    const endY = (hash2(p, 0, seed) * N) | 0, ly = (y - endY + N) % N;
    const seam = Math.min(lx, PW - 1 - lx) < 2.2 || ly < 2 || Math.abs(ly - N / 2) < 1.5 ? 1 : 0;
    const tint = 0.85 + hash2(p, ly > N / 2 ? 1 : 2, seed) * 0.3;
    const warp = fbm(x / 90, y / 380, seed + p, 3) * 4;
    const f = (lx / PW * 7 + warp) % 1;
    const late = sm(0.6, 0.92, f) * (1 - sm(0.92, 1, f));
    const pore = sm(0.7, 0.9, fbm(x / 1.5, y / 60, seed + 9, 2)) * 0.5;
    const t = Math.min(1, late * 0.55 + pore * 0.3 + 0.12);
    const k = seam ? 0.35 : tint;
    ci.data[i] = mix(pal[0][0], pal[1][0], t) * k; ci.data[i + 1] = mix(pal[0][1], pal[1][1], t) * k; ci.data[i + 2] = mix(pal[0][2], pal[1][2], t) * k; ci.data[i + 3] = 255;
    const h = seam ? 30 : 170 - late * 50 - pore * 60;
    bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = h; bi.data[i + 3] = 255;
    const r = seam ? 230 : 95 + late * 40 + fbm(x / 40, y / 40, 4) * 40;
    ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = r; ri.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0); rg.putImageData(ri, 0, 0);
  return { map: tex(col, { srgb: true }), bump: tex(bmp), rough: tex(rgh) };
}

// ---- 地毯：致密纤维（颜色 + 强凹凸），可带条纹花样 ----
export function carpetMaps(N = 512, c1 = [70, 120, 160], c2 = [240, 196, 92], stripes = 0, seed = 5) {
  const col = canvas(N, N), bmp = canvas(N, N);
  const cg = col.getContext('2d'), bg = bmp.getContext('2d');
  const ci = cg.createImageData(N, N), bi = bg.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const loop = hash2(x >> 1, y >> 1, seed) * 0.6 + fbm(x / 2.2, y / 2.2, seed + 1, 2, N / 2.2) * 0.4;
    const clump = fbm(x / 18, y / 18, seed + 2, 3, N / 18);
    const band = stripes ? (Math.floor(y / (N / stripes)) % 2) : 0;
    const base = band ? c2 : c1, v = 0.72 + loop * 0.38 + (clump - 0.5) * 0.3;
    ci.data[i] = base[0] * v; ci.data[i + 1] = base[1] * v; ci.data[i + 2] = base[2] * v; ci.data[i + 3] = 255;
    const h = loop * 200 + clump * 55; bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = h; bi.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0);
  return { map: tex(col, { srgb: true }), bump: tex(bmp) };
}
