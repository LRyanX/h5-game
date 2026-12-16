// 程序生成纹理：冰（表层法线/粗糙、裂纹气泡中层、深水底层）、雪（颗粒法线、色斑、薄雪粉）、旗、杆、蜂窝格栅。
import * as THREE from 'three';

export function rng(seed = 1) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hash(x, y, s) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// 可平铺值噪声（period = 一个贴图周期内的格数）
export function vnoise(x, y, s = 0, P = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = a => P ? ((a % P) + P) % P : a;
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4, s = 0, P = 0) { let f = 0, amp = 0.5, tot = 0; for (let i = 0; i < oct; i++) { f += amp * vnoise(x, y, s + i * 17, P); tot += amp; x *= 2; y *= 2; P *= 2; amp *= 0.5; } return f / tot; }

export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function tex(c, { srgb = false, rep = [1, 1], wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]); t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 高度场 -> 法线贴图（平铺）
function normalCanvas(H, n, strength) {
  const [c, g] = canvas(n); const img = g.createImageData(n, n), d = img.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const l = H[y * n + (x + n - 1) % n], r = H[y * n + (x + 1) % n], u = H[((y + n - 1) % n) * n + x], b = H[((y + 1) % n) * n + x];
    let nx = (l - r) * strength, ny = (b - u) * strength, nz = 1; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    const i = (y * n + x) * 4; d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
function heightFromCanvas(c) { const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data, H = new Float32Array(n * n); for (let i = 0; i < n * n; i++) H[i] = d[i * 4] / 255; return H; }

// 平铺画线（在 9 个偏移位置各画一次）
function wrapDraw(g, n, fn) { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.save(); g.translate(ox, oy); fn(); g.restore(); } }
// 裂纹：随机游走 + 分叉
function crackPaths(r, n, count, len) {
  const paths = [];
  const walk = (x, y, a, L, w, depth) => {
    const p = [[x, y]]; let seg = 0;
    while (seg < L) { a += (r() - 0.5) * 0.7; const s = 6 + r() * 10; x += Math.cos(a) * s; y += Math.sin(a) * s; p.push([x, y]); seg += s;
      if (depth < 3 && r() < 0.08) walk(x, y, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.9), L * (0.25 + r() * 0.35), w * 0.6, depth + 1); }
    paths.push({ p, w });
  };
  for (let i = 0; i < count; i++) walk(r() * n, r() * n, r() * Math.PI * 2, len * (0.5 + r()), 1 + r() * 1.6, 0);
  return paths;
}
function strokePaths(g, paths, scaleW, style) { g.strokeStyle = style; g.lineCap = 'round'; g.lineJoin = 'round'; for (const { p, w } of paths) { g.lineWidth = w * scaleW; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); } }

// ---------- 冰 ----------
const ICE_N = 1024;
let _ice = null;
export function iceTextures() {
  if (_ice) return _ice;
  const n = ICE_N, r = rng(91);
  const surf = crackPaths(r, n, 26, 520);       // 表层细裂纹（法线凹槽）
  const deep = crackPaths(rng(17), n, 16, 700); // 中层大裂纹（白色裂面）

  // 表层高度：微起伏 + 裂纹凹槽 + 冻结的涟漪
  const [hc, hg] = canvas(n);
  { const h = 256, [sc, sg] = canvas(h), img = sg.createImageData(h, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const v = 0.5 + (fbm(x / h * 6, y / h * 6, 4, 3, 6) - 0.5) * 0.5; const i = (y * h + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = v * 255; img.data[i + 3] = 255; }
    sg.putImageData(img, 0, 0); hg.imageSmoothingEnabled = true; hg.drawImage(sc, 0, 0, n, n); }
  wrapDraw(hg, n, () => { strokePaths(hg, surf, 2.4, 'rgba(0,0,0,0.55)'); strokePaths(hg, surf, 0.8, 'rgba(0,0,0,0.9)'); });
  const normal = tex(normalCanvas(heightFromCanvas(hc), n, 2.2));

  // 表层粗糙：大部分镜面 0.04，霜斑 0.35，划痕 0.25
  const [rc, rg] = canvas(n);
  { const h = 256, [sc, sg] = canvas(h), ri = sg.createImageData(h, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const f = fbm(x / h * 5, y / h * 5, 5, 41, 5); const frost = Math.max(0, Math.min(1, (f - 0.56) * 6)); const v = 0.05 + frost * 0.45; const i = (y * h + x) * 4; ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = v * 255; ri.data[i + 3] = 255; }
    sg.putImageData(ri, 0, 0); rg.drawImage(sc, 0, 0, n, n); }
  wrapDraw(rg, n, () => {
    const rr = rng(5);
    rg.strokeStyle = 'rgba(110,110,110,0.5)'; rg.lineWidth = 1.2;
    for (let i = 0; i < 160; i++) { const x = rr() * n, y = rr() * n, a = rr() * Math.PI, l = 30 + rr() * 160; rg.beginPath(); rg.moveTo(x, y); rg.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); rg.stroke(); }
    strokePaths(rg, surf, 2.0, 'rgba(150,150,150,0.8)');
  });
  const rough = tex(rc);

  // 中层：白色裂面 + 冻住的气泡串（贝加尔式叠圆盘），透明背景
  const [mc, mg] = canvas(n);
  wrapDraw(mg, n, () => {
    strokePaths(mg, deep, 7, 'rgba(170,225,255,0.10)');
    strokePaths(mg, deep, 3, 'rgba(210,240,255,0.35)');
    strokePaths(mg, deep, 1.1, 'rgba(255,255,255,0.9)');
  });
  const br = rng(33);
  for (let k = 0; k < 34; k++) { // 气泡簇
    const cx = br() * n, cy = br() * n, cnt = 3 + (br() * 9 | 0), big = 4 + br() * 13;
    for (let j = 0; j < cnt; j++) {
      const x = cx + (br() - 0.5) * big * 3, y = cy + (br() - 0.5) * big * 3, rad = big * (0.3 + br() * 0.8);
      wrapDraw(mg, n, () => {
        const gr = mg.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(235,248,255,0.55)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        mg.fillStyle = gr; mg.beginPath(); mg.ellipse(x, y, rad, rad * (0.8 + br() * 0.2), br() * 3, 0, Math.PI * 2); mg.fill();
      });
    }
  }
  for (let k = 0; k < 900; k++) { const x = br() * n, y = br() * n, rad = 0.8 + br() * 2.2; mg.fillStyle = `rgba(255,255,255,${0.4 + br() * 0.5})`; mg.beginPath(); mg.arc(x, y, rad, 0, Math.PI * 2); mg.fill(); }
  const mid = tex(mc, { srgb: true });

  // 深层：深蓝-青绿色斑 + 暗色水纹 + 淡淡的远裂纹
  const [dc, dg] = canvas(512); const di = dg.createImageData(512, 512);
  const A = [8, 38, 72], B = [22, 96, 140], C = [4, 22, 48];
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const f = fbm(x / 512 * 4, y / 512 * 4, 5, 77, 4), g2 = fbm(x / 512 * 10, y / 512 * 10, 3, 9, 10);
    const t = Math.max(0, Math.min(1, (f - 0.35) * 2.2)), dk = Math.max(0, (g2 - 0.62) * 2.5);
    const i = (y * 512 + x) * 4;
    for (let ch = 0; ch < 3; ch++) di.data[i + ch] = (A[ch] + (B[ch] - A[ch]) * t) * (1 - dk) + C[ch] * dk;
    di.data[i + 3] = 255;
  }
  dg.putImageData(di, 0, 0);
  wrapDraw(dg, 512, () => { dg.save(); dg.scale(0.5, 0.5); strokePaths(dg, crackPaths(rng(4), 1024, 10, 900), 5, 'rgba(120,200,240,0.18)'); dg.restore(); });
  const deepMap = tex(dc, { srgb: true });

  _ice = { normal, rough, mid, deep: deepMap };
  return _ice;
}

// ---------- 雪 ----------
let _snow = null;
export function snowTextures() {
  if (_snow) return _snow;
  const n = 512;
  // 颗粒 + 风纹高度
  const H = new Float32Array(n * n); const r = rng(12);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const ripple = Math.sin((x / n * 9 + fbm(x / n * 3, y / n * 3, 3, 5, 3) * 3) * Math.PI * 2) * 0.26;
    H[y * n + x] = fbm(x / n * 16, y / n * 16, 3, 2, 16) * 0.5 + ripple + fbm(x / n * 64, y / n * 64, 2, 8, 64) * 0.35 + (r() - 0.5) * 0.18;
  }
  const normal = tex(normalCanvas(H, n, 3.4));
  // 颜色：冷白，凹处略蓝灰，少量阳光暖斑
  const [cc, cg] = canvas(n); const ci = cg.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const f = fbm(x / n * 4, y / n * 4, 4, 21, 4), h = H[y * n + x];
    const i = (y * n + x) * 4, cool = Math.max(0, Math.min(1, (0.55 - f) * 2.5 + (0.3 - h) * 0.6));
    ci.data[i] = 236 - cool * 30; ci.data[i + 1] = 241 - cool * 20; ci.data[i + 2] = 248 - cool * 6; ci.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0);
  const color = tex(cc, { srgb: true });
  // 薄雪粉（铺在冰上，透明斑块 + 风吹条纹）
  const m = 512; const [dc, dg] = canvas(m); const di = dg.createImageData(m, m);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
    const f = fbm(x / m * 3, y / m * 3, 5, 61, 3), s = fbm(x / m * 2, y / m * 14, 3, 7, 2);
    let a = Math.max(0, Math.min(1, (f - 0.5) * 4)) * 0.9 + Math.max(0, (s - 0.6) * 1.6) * 0.5;
    a = Math.min(0.95, a * (0.7 + fbm(x / m * 40, y / m * 40, 2, 3, 40) * 0.6));
    const i = (y * m + x) * 4; di.data[i] = 240; di.data[i + 1] = 245; di.data[i + 2] = 252; di.data[i + 3] = a * 255;
  }
  dg.putImageData(di, 0, 0);
  const dust = tex(dc, { srgb: true });
  // 冰表层合成贴图：冰色（半透明）与雪粉（近不透明、无清漆）合在一张里，省掉一整层全屏透明面
  const [ic, ig] = canvas(m), [kc, kg] = canvas(m); const ii = ig.createImageData(m, m), ki = kg.createImageData(m, m);
  for (let i = 0; i < m * m; i++) { const a = di.data[i * 4 + 3] / 255; const o = i * 4;
    ii.data[o] = 143 + (240 - 143) * a; ii.data[o + 1] = 198 + (245 - 198) * a; ii.data[o + 2] = 226 + (252 - 226) * a; ii.data[o + 3] = (0.5 + 0.47 * a) * 255;
    ki.data[o] = ki.data[o + 1] = ki.data[o + 2] = (1 - a) * 255; ki.data[o + 3] = 255; }
  ig.putImageData(ii, 0, 0); kg.putImageData(ki, 0, 0);
  _snow = { normal, color, dust, iceTop: tex(ic, { srgb: true }), iceCoat: tex(kc) };
  return _snow;
}

// 旗：红/蓝布面，白边 + 白色雪花徽
export function flagTex(col) {
  const [c, g] = canvas(256, 192);
  g.fillStyle = col; g.fillRect(0, 0, 256, 192);
  const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 192);
  g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(14, 14, 228, 164);
  g.save(); g.translate(128, 96); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.moveTo(0, -30); g.lineTo(-14, -44); g.moveTo(0, -30); g.lineTo(14, -44); g.stroke(); }
  g.restore();
  // 布纹
  for (let y = 0; y < 192; y += 3) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, y, 256, 1); }
  return tex(c, { srgb: true, wrap: false });
}
// 杆：颜色/白色相间
export function poleTex(col) {
  const [c, g] = canvas(16, 128);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f6f8' : col; g.fillRect(0, i * 16, 16, 16); }
  return tex(c, { srgb: true });
}
// 蜂窝格栅
export function honeyTex() {
  const [c, g] = canvas(128);
  g.fillStyle = '#2a2d31'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#050607';
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const cx = x * 16 + (y % 2) * 8, cy = y * 14; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5); } g.fill(); }
  return tex(c, { srgb: true, rep: [3, 1] });
}
// 泥点（挡泥板、翼子板用）：透明背景上的泥 + 雪点；返回颜色贴图
export function mudTex(base) {
  const [c, g] = canvas(256);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const r = rng(808);
  for (let i = 0; i < 260; i++) { const y = 256 - Math.pow(r(), 1.6) * 256, x = r() * 256, rad = 1 + r() * 6; g.fillStyle = r() < 0.7 ? `rgba(92,76,60,${0.4 + r() * 0.5})` : `rgba(235,240,246,${0.5 + r() * 0.5})`; g.beginPath(); g.ellipse(x, y, rad * 1.4, rad, r() * 3, 0, Math.PI * 2); g.fill(); }
  return tex(c, { srgb: true });
}

// 压实雪道：两条车辙 + 颗粒，左右边缘透明渐隐（u 横向，v 沿路）
export function laneTex() {
  const [c, g] = canvas(256, 512); const img = g.createImageData(256, 512), d = img.data;
  for (let y = 0; y < 512; y++) for (let x = 0; x < 256; x++) {
    const u = x / 255, e = Math.min(1, Math.min(u, 1 - u) / 0.16), f = fbm(x / 256 * 4, y / 512 * 8, 3, 13, 4);
    const rut = Math.exp(-((u - 0.3) ** 2) / 0.003) + Math.exp(-((u - 0.7) ** 2) / 0.003);
    const ragged = e * (0.75 + f * 0.5) - (1 - e) * 0.2;
    const v = 228 - rut * 26 - (f - 0.5) * 30 + (Math.random() - 0.5) * 14;
    const i = (y * 256 + x) * 4; d[i] = v - 6; d[i + 1] = v; d[i + 2] = v + 8; d[i + 3] = Math.max(0, Math.min(1, ragged)) * 255;
  }
  g.putImageData(img, 0, 0);
  const t = tex(c, { srgb: true }); t.wrapS = THREE.ClampToEdgeWrapping; return t;
}
// 薄冰裂纹：从中心和边缘放射的裂纹 + 同心裂环（白色，透明背景）
export function crackTex() {
  const [c, g] = canvas(512); const r = rng(404);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ray = (x, y, a, L, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); let l = 0; while (l < L) { a += (r() - 0.5) * 0.5; const st = 8 + r() * 10; x += Math.cos(a) * st; y += Math.sin(a) * st; g.lineTo(x, y); l += st; if (r() < 0.1 && w > 1) { g.stroke(); ray(x, y, a + (r() - 0.5) * 1.6, L * 0.35, w * 0.6); g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
  for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(235,248,255,${0.7 + r() * 0.3})`; ray(256, 256, k / 14 * Math.PI * 2 + r() * 0.3, 180 + r() * 60, 3.2); }
  for (const R of [70, 130, 190]) { g.lineWidth = 2; g.strokeStyle = 'rgba(220,240,255,0.7)'; g.beginPath(); for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.15) { const rr = R + (r() - 0.5) * 14; const x = 256 + Math.cos(a) * rr, y = 256 + Math.sin(a) * rr; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  return tex(c, { srgb: true, wrap: false });
}
// 终点横幅：黑白格 + FINISH
export function bannerTex(word) {
  const [c, g] = canvas(1024, 128);
  for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#14171c' : '#f4f6f8'; g.fillRect(x * 32, y * 32, 32, 32); }
  g.fillStyle = '#d7263d'; g.fillRect(300, 10, 424, 108);
  g.fillStyle = '#fff'; g.font = 'italic 900 84px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 512, 68);
  return tex(c, { srgb: true, wrap: false });
}
