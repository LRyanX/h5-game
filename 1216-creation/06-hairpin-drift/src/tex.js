// Procedural canvas textures for Hairpin Drift. Generated once, shared.
import * as THREE from 'three';

export const rnd = (() => { let s = 98765; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { srgb = false, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso; return t;
}

// tileable value noise
function vnoise(period, seed) {
  const g = new Float32Array(period * period);
  let s = seed; for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const P = period, a = ((xi % P) + P) % P, b = ((yi % P) + P) % P, a1 = (a + 1) % P, b1 = (b + 1) % P;
    const n00 = g[b * P + a], n10 = g[b * P + a1], n01 = g[b1 * P + a], n11 = g[b1 * P + a1];
    return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
  };
}
function fbm(N, oct, base, seed) {
  const ns = []; for (let o = 0; o < oct; o++) ns.push(vnoise(base << o, seed + o * 31));
  return (x, y) => { let v = 0, a = 0.5, t = 0; for (let o = 0; o < oct; o++) { const f = (base << o) / N; v += ns[o](x * f, y * f) * a; t += a; a *= 0.5; } return v / t; };
}

// ---- Asphalt: road 9m wide, one tile = 9m long. u across, v along. ----
export function asphaltTextures() {
  const N = 1024, [c, g] = cv(N), [cr, r] = cv(N), [cb, b] = cv(N);
  const big = fbm(N, 4, 4, 11), mid = fbm(N, 3, 32, 77);
  const img = g.createImageData(N, N), d = img.data;
  const rimg = r.createImageData(N, N), rd = rimg.data, bimg = b.createImageData(N, N), bd = bimg.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4, u = x / N;
    const B = big(x, y), M = mid(x, y), grain = Math.random();
    // wheel tracks: darker, smoother (polished by tyres)
    let wear = 0; for (const t of [0.17, 0.36, 0.64, 0.83]) wear = Math.max(wear, Math.exp(-Math.pow((u - t) / 0.045, 2)));
    let v = 49 + (B - 0.5) * 26 + (M - 0.5) * 14 + (grain - 0.5) * 34 - wear * 8;
    if (grain > 0.975) v += 46; else if (grain < 0.03) v -= 22; // aggregate speckles
    d[k] = v * 1.02; d[k + 1] = v; d[k + 2] = v * 0.96; d[k + 3] = 255;
    const ro = 205 - wear * 60 + (grain - 0.5) * 50; rd[k] = rd[k + 1] = rd[k + 2] = ro; rd[k + 3] = 255;
    const bu = 128 + (grain - 0.5) * 110 + (M - 0.5) * 40; bd[k] = bd[k + 1] = bd[k + 2] = bu; bd[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); r.putImageData(rimg, 0, 0); b.putImageData(bimg, 0, 0);
  // painted lines with worn edges
  const line = (x0, w, y0, h, col) => {
    for (let i = 0; i < h * 3; i++) {
      const yy = y0 + Math.random() * h, xx = x0 + Math.random() * w;
      g.fillStyle = col; g.globalAlpha = 0.5 + Math.random() * 0.5; g.fillRect(xx - 3, yy - 3, 6, 6);
    }
    g.globalAlpha = 0.82; g.fillStyle = col; g.fillRect(x0 + 2, y0, w - 4, h); g.globalAlpha = 1;
    r.fillStyle = '#8a8a8a'; r.fillRect(x0, y0, w, h);
    b.fillStyle = 'rgba(200,200,200,0.6)'; b.fillRect(x0, y0, w, h);
  };
  const lw = N * 0.15 / 9; // 15cm lines
  line(N * 0.035, lw, 0, N, '#ece8de');
  line(N * 0.965 - lw, lw, 0, N, '#ece8de');
  line(N * 0.5 - lw * 0.75, lw * 1.5, 0, N * 0.42, '#f2b632');
  // tar crack seams
  g.strokeStyle = 'rgba(20,20,20,0.55)'; g.lineWidth = 2;
  for (let i = 0; i < 6; i++) { g.beginPath(); let x = Math.random() * N, y = Math.random() * N; g.moveTo(x, y); for (let j = 0; j < 14; j++) { x += (Math.random() - 0.5) * 50; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
  return { map: tex(c, { srgb: true }), rough: tex(cr), bump: tex(cb) };
}

// ---- Autumn ground: grass + leaf litter + soil. ~8m tile ----
export function groundTextures() {
  const N = 512, [c, g] = cv(N), [cb, b] = cv(N);
  const big = fbm(N, 4, 4, 5), mid = fbm(N, 3, 16, 9);
  const img = g.createImageData(N, N), d = img.data, bimg = b.createImageData(N, N), bd = bimg.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4, B = big(x, y), M = mid(x, y), n = Math.random();
    const t = Math.min(1, Math.max(0, (B - 0.42) * 3.5));
    // grass olive -> leaf litter rust
    let R = 92 + (150 - 92) * t, G = 96 + (82 - 96) * t, Bl = 46 + (34 - 46) * t;
    const s = 0.75 + M * 0.4 + (n - 0.5) * 0.35;
    d[k] = R * s; d[k + 1] = G * s; d[k + 2] = Bl * s; d[k + 3] = 255;
    bd[k] = bd[k + 1] = bd[k + 2] = 128 + (n - 0.5) * 120; bd[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); b.putImageData(bimg, 0, 0);
  const cols = ['#c8561b', '#e0902a', '#9c3a17', '#d9b24a', '#7a3a1c'];
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * N, y = Math.random() * N, s = 2 + Math.random() * 4;
    g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.55 + Math.random() * 0.4;
    g.beginPath(); g.ellipse(x, y, s, s * 0.6, Math.random() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  return { map: tex(c, { srgb: true }), bump: tex(cb) };
}

// ---- Gravel shoulder ----
export function gravelTexture() {
  const N = 256, [c, g] = cv(N);
  const img = g.createImageData(N, N), d = img.data, mid = fbm(N, 3, 8, 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4, v = 96 + (mid(x, y) - 0.5) * 40 + (Math.random() - 0.5) * 60;
    d[k] = v * 1.05; d[k + 1] = v * 0.97; d[k + 2] = v * 0.86; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { srgb: true });
}

// ---- Tyre tread / sidewall bump (lathe UV: u around, v across profile) ----
export function tyreBump() {
  const W = 512, H = 64, [c, g] = cv(W, H);
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2a2a2a';
  // circumferential grooves across the tread band (v ~0.35..0.65)
  for (const v of [0.4, 0.5, 0.6]) g.fillRect(0, H * v - 1.5, W, 3);
  // sipes
  for (let i = 0; i < 64; i++) { const x = i * W / 64; g.save(); g.translate(x, H * 0.5); g.rotate(0.5); g.fillRect(-1, -H * 0.16, 2, H * 0.32); g.restore(); }
  // sidewall ribs
  g.fillStyle = 'rgba(200,200,200,0.5)';
  for (let i = 0; i < 128; i++) { g.fillRect(i * W / 128, H * 0.08, 1, H * 0.14); g.fillRect(i * W / 128, H * 0.78, 1, H * 0.14); }
  return tex(c, { repeat: [3, 1] });
}

// ---- Carbon weave ----
export function carbonTexture() {
  const N = 128, [c, g] = cv(N), s = 16;
  for (let y = 0; y < N / s; y++) for (let x = 0; x < N / s; x++) {
    const hor = (x + y) % 2 === 0, gr = hor ? g.createLinearGradient(x * s, y * s, x * s, y * s + s) : g.createLinearGradient(x * s, y * s, x * s + s, y * s);
    gr.addColorStop(0, '#16171a'); gr.addColorStop(0.5, '#34363b'); gr.addColorStop(1, '#16171a');
    g.fillStyle = gr; g.fillRect(x * s, y * s, s, s);
  }
  return tex(c, { srgb: true, repeat: [6, 2] });
}

// ---- Bark ----
export function barkTexture() {
  const W = 64, H = 256, [c, g] = cv(W, H);
  g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${20 + Math.random() * 60 | 0},${15 + Math.random() * 40 | 0},10,0.5)`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 10 + Math.random() * 40); }
  return tex(c, { srgb: true });
}

// ---- Honeycomb grille (alpha-less, dark) ----
export function grilleTexture() {
  const N = 128, [c, g] = cv(N);
  g.fillStyle = '#050506'; g.fillRect(0, 0, N, N);
  g.strokeStyle = '#3a3c40'; g.lineWidth = 3;
  const r = 10;
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    const cx = x * r * 1.73 + (y % 2 ? r * 0.866 : 0), cy = y * r * 1.5;
    g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9); } g.closePath(); g.stroke();
  }
  return tex(c, { srgb: true, repeat: [8, 2] });
}

// ---- stone block wall (village houses / parapets / bridge) ----
export function stoneTexture(tint = [150, 138, 122]) {
  const N = 256, [c, g] = cv(N);
  g.fillStyle = '#4a4038'; g.fillRect(0, 0, N, N);
  let y = 0;
  while (y < N) {
    const h = 22 + Math.random() * 14; let x = -Math.random() * 30;
    while (x < N) {
      const w = 30 + Math.random() * 34, k = 0.75 + Math.random() * 0.4;
      g.fillStyle = `rgb(${tint[0] * k | 0},${tint[1] * k | 0},${tint[2] * k | 0})`;
      g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, h - 4, 5); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 4, y + 3, w - 10, 3);
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`; g.fillRect(Math.random() * N, Math.random() * N, 2, 2); }
  return tex(c, { srgb: true, repeat: [1, 1] });
}
export function rockTexture() {
  const N = 256, [c, g] = cv(N), img = g.createImageData(N, N), d = img.data, a = fbm(N, 4, 6, 11), b = fbm(N, 3, 24, 13);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4, strata = 0.5 + 0.5 * Math.sin(y * 0.09 + a(x, y) * 6), v = 70 + a(x, y) * 70 + b(x, y) * 40 + strata * 22 + (Math.random() - 0.5) * 20;
    d[k] = v * 1.08; d[k + 1] = v * 0.96; d[k + 2] = v * 0.84; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); return tex(c, { srgb: true });
}
export function roofTexture() {
  const N = 128, [c, g] = cv(N);
  g.fillStyle = '#2c2a2e'; g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 12) for (let x = (y / 12 % 2) * 8; x < N; x += 16) { const k = 50 + Math.random() * 30; g.fillStyle = `rgb(${k},${k * 0.95 | 0},${k * 1.05 | 0})`; g.beginPath(); g.roundRect(x, y, 15, 11, 4); g.fill(); }
  return tex(c, { srgb: true });
}
export function plankTexture() {
  const N = 128, [c, g] = cv(N);
  for (let y = 0; y < N; y += 16) { const k = 0.8 + Math.random() * 0.35; g.fillStyle = `rgb(${120 * k | 0},${82 * k | 0},${52 * k | 0})`; g.fillRect(0, y, N, 15); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y + 15, N, 1); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(40,20,10,0.25)'; g.fillRect(Math.random() * N, y + Math.random() * 14, 20 + Math.random() * 40, 1); } }
  return tex(c, { srgb: true });
}
export function waterTexture() {
  const W = 128, H = 256, [c, g] = cv(W, H);
  g.fillStyle = '#9ec8d8'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { const x = Math.random() * W, l = 20 + Math.random() * 90, y = Math.random() * H; g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`; g.fillRect(x, y, 1 + Math.random() * 2.5, l); g.fillRect(x, y - H, 1 + Math.random() * 2.5, l); }
  const t = tex(c, { srgb: true }); return t;
}
export function signTexture(draw, w = 256, h = 256) { const [c, g] = cv(w, h); draw(g, w, h); return tex(c, { srgb: true, repeat: null }); }
