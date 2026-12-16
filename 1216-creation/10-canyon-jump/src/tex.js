// Procedural textures (all generated at load, no external assets).
import * as THREE from 'three';

let seed = 90210;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const rr = (a, b) => a + (b - a) * rnd();

// Tileable fbm value noise into a Float32Array (0..1).
function fbm(n, base, oct, ridged = false) {
  const out = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const p = base << o, g = new Float32Array(p * p);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    for (let y = 0; y < n; y++) {
      const fy = y / n * p, iy = Math.floor(fy), ty0 = fy - iy, ty = ty0 * ty0 * (3 - 2 * ty0), iy1 = (iy + 1) % p;
      for (let x = 0; x < n; x++) {
        const fx = x / n * p, ix = Math.floor(fx), tx0 = fx - ix, tx = tx0 * tx0 * (3 - 2 * tx0), ix1 = (ix + 1) % p;
        const a = g[iy * p + ix], b = g[iy * p + ix1], c = g[iy1 * p + ix], d = g[iy1 * p + ix1];
        let v = (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
        if (ridged) v = 1 - Math.abs(v * 2 - 1);
        out[y * n + x] += v * amp;
      }
    }
    tot += amp; amp *= 0.5;
  }
  let mn = 1e9, mx = -1e9;
  for (let i = 0; i < out.length; i++) { out[i] /= tot; mn = Math.min(mn, out[i]); mx = Math.max(mx, out[i]); }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn);
  return out;
}

// RGBA noise: R = broad fbm, G = fine grain, B = ridged fractures, A = medium fbm.
export function noiseTex(n = 512) {
  const r = fbm(n, 4, 6), g = fbm(n, 32, 4), b = fbm(n, 8, 5, true), a = fbm(n, 16, 4);
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255;
    d[i * 4 + 2] = Math.pow(b[i], 6) * 255; d[i * 4 + 3] = a[i] * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8;
  t.needsUpdate = true; return t;
}

// Sandstone strata: RGB colour per band, A = hardness (hard layers stand out as ledges).
export function strataTex(n = 512) {
  const pal = [
    [142, 58, 31], [168, 73, 42], [190, 98, 56], [204, 132, 88], [150, 64, 38],
    [118, 46, 28], [182, 96, 70], [158, 66, 36], [204, 120, 72], [96, 40, 26]
  ];
  const d = new Uint8Array(n * 4);
  let y = 0;
  while (y < n) {
    const pale = rnd() < 0.12, h = pale ? Math.floor(rr(2, 6)) : Math.floor(rr(3, 26)), c = pale ? [222, 176, 128] : pal[Math.floor(rnd() * pal.length)], hard = rnd() < 0.45 ? rr(0.7, 1) : rr(0, 0.35);
    for (let k = 0; k < h && y < n; k++, y++) {
      const t = k / h, shade = 0.9 + 0.14 * Math.sin(t * Math.PI) + rr(-0.03, 0.03);
      d[y * 4] = Math.min(255, c[0] * shade); d[y * 4 + 1] = Math.min(255, c[1] * shade); d[y * 4 + 2] = Math.min(255, c[2] * shade);
      d[y * 4 + 3] = 255 * hard * (0.75 + 0.25 * Math.sin(t * Math.PI));
    }
    // thin dark parting line between beds
    if (y < n && rnd() < 0.5) { d[y * 4] = 84; d[y * 4 + 1] = 36; d[y * 4 + 2] = 24; d[y * 4 + 3] = 0; y++; }
  }
  const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true; return t;
}

function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function ctex(c, srgb, rx = 1, ry = rx) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Weathered plank wood: grain runs along U.
export function woodSet() {
  const W = 512, H = 128, [c, g] = cv(W, H), [b, gb] = cv(W, H);
  g.fillStyle = '#9a7652'; g.fillRect(0, 0, W, H); gb.fillStyle = '#808080'; gb.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    const y = rnd() * H, a = rr(0.04, 0.18), dark = rnd() < 0.6;
    g.strokeStyle = dark ? `rgba(70,46,28,${a})` : `rgba(210,180,140,${a})`; g.lineWidth = rr(0.5, 2.2);
    gb.strokeStyle = dark ? `rgba(0,0,0,${a * 2})` : `rgba(255,255,255,${a})`; gb.lineWidth = g.lineWidth;
    g.beginPath(); gb.beginPath(); let yy = y; g.moveTo(0, yy); gb.moveTo(0, yy);
    for (let x = 0; x <= W; x += 16) { yy += rr(-0.8, 0.8); g.lineTo(x, yy); gb.lineTo(x, yy); }
    g.stroke(); gb.stroke();
  }
  for (let i = 0; i < 5; i++) { // knots
    const x = rnd() * W, y = rnd() * H, r = rr(3, 7);
    g.fillStyle = 'rgba(60,38,22,0.7)'; g.beginPath(); g.ellipse(x, y, r * 1.8, r, 0, 0, 7); g.fill();
    gb.fillStyle = '#202020'; gb.beginPath(); gb.ellipse(x, y, r * 1.8, r, 0, 0, 7); gb.fill();
  }
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '40,30,20' : '230,210,180'},${rnd() * 0.12})`; g.fillRect(rnd() * W, rnd() * H, 2, 1); }
  // sun-bleached grey wash + dust
  g.fillStyle = 'rgba(170,150,125,0.25)'; g.fillRect(0, 0, W, H);
  return { map: ctex(c, true), bump: ctex(b, false) };
}

// Racing number + stripe livery decal (transparent).
export function liveryTex() {
  const [c, g] = cv(1024, 256);
  g.clearRect(0, 0, 1024, 256);
  // two-tone stripe sweeping back
  g.fillStyle = '#f4a261'; g.beginPath(); g.moveTo(0, 150); g.lineTo(1024, 110); g.lineTo(1024, 140); g.lineTo(0, 186); g.fill();
  g.fillStyle = '#f2ede2'; g.beginPath(); g.moveTo(0, 196); g.lineTo(1024, 150); g.lineTo(1024, 160); g.lineTo(0, 208); g.fill();
  // number roundel
  g.fillStyle = '#f2ede2'; g.beginPath(); g.arc(560, 110, 84, 0, 7); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#f4a261'; g.stroke();
  g.fillStyle = '#16302c'; g.font = 'bold 118px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('10', 560, 116);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Black textured plastic / rubber grain (bump only).
export function grainBump() {
  const [c, g] = cv(256); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? '#606060' : '#a0a0a0'; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  return ctex(c, false, 3);
}
