// Procedural textures (canvas). All generated once and shared.
import * as THREE from 'three';

const rnd = (() => { let s = 1234567; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { srgb = false, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = aniso; return t;
}
function star(g, cx, cy, R, r = R * 0.382, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath();
}
export function starShape(R, r = R * 0.382) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  s.closePath(); return s;
}

// ---- Shield: color, bump, roughness, circular-brush anisotropy ----
export const SHIELD_RINGS = [1.0, 0.8, 0.6, 0.4]; // red, white, red, blue(+star)
export function shieldTextures() {
  const N = 1024, C = N / 2, R = N / 2;
  const [c1, g] = cv(N), [c2, b] = cv(N), [c3, r] = cv(N), [c4, a] = cv(N);
  const cols = ['#b5121b', '#eef0f2', '#b5121b', '#123a8c'];
  g.fillStyle = '#b5121b'; g.fillRect(0, 0, N, N);
  SHIELD_RINGS.forEach((f, i) => { g.beginPath(); g.arc(C, C, R * f, 0, 7); g.fillStyle = cols[i]; g.fill(); });
  star(g, C, C, R * 0.38); g.fillStyle = '#eef0f2'; g.fill();
  // paint wear: tiny scuffs near rim
  for (let i = 0; i < 260; i++) { const ang = rnd() * 7, rr = R * (0.55 + rnd() * 0.45); g.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`; g.fillRect(C + Math.cos(ang) * rr, C + Math.sin(ang) * rr, 1 + rnd() * 5, 1); }
  // bump: mid gray, grooves at ring borders, star raised
  b.fillStyle = '#808080'; b.fillRect(0, 0, N, N);
  SHIELD_RINGS.forEach(f => { b.beginPath(); b.arc(C, C, R * f - 1, 0, 7); b.lineWidth = 5; b.strokeStyle = '#3a3a3a'; b.stroke(); });
  // roughness: concentric lathe marks
  r.fillStyle = '#5a5a5a'; r.fillRect(0, 0, N, N);
  for (let i = 0; i < 1400; i++) { const rr = rnd() * R; r.beginPath(); r.arc(C, C, rr, 0, 7); const v = 70 + rnd() * 50 | 0; r.strokeStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.3})`; r.lineWidth = 0.6 + rnd() * 1.4; r.stroke(); }
  // anisotropy direction map: tangent of circle, encoded RG, strength in B
  const img = a.createImageData(N, N), d = img.data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = x - C, dy = C - y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const tx = -dy, ty = dx, k = (y * N + x) * 4;
    d[k] = (tx * 0.5 + 0.5) * 255; d[k + 1] = (ty * 0.5 + 0.5) * 255; d[k + 2] = 255; d[k + 3] = 255;
  }
  a.putImageData(img, 0, 0);
  return { map: tex(c1, { srgb: true }), bump: tex(c2), rough: tex(c3), aniso: tex(c4) };
}

// ---- Suit fabric: tiny overlapping scales (bump) ----
export function scaleBump() {
  const N = 256, [c, g] = cv(N);
  g.fillStyle = '#707070'; g.fillRect(0, 0, N, N);
  const s = 16;
  for (let row = -1; row < N / s * 1.4 + 2; row++) for (let col = -1; col < N / s + 2; col++) {
    const x = col * s + (row % 2 ? s / 2 : 0), y = row * s * 0.7;
    const gr = g.createRadialGradient(x, y - 3, 1, x, y, s * 0.62);
    gr.addColorStop(0, '#b8b8b8'); gr.addColorStop(0.75, '#8a8a8a'); gr.addColorStop(1, '#404040');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, s * 0.6, 0, Math.PI); g.lineTo(x - s * 0.6, y - s * 0.2); g.arc(x, y - s * 0.2, s * 0.6, Math.PI, 0); g.fill();
  }
  return tex(c, { repeat: [10, 10] });
}

// ---- Torso: lathe UV (u around, front at 0.5; v bottom->top) ----
export function torsoTextures() {
  const W = 1024, H = 512, [c, g] = cv(W, H), [cb, b] = cv(W, H);
  g.fillStyle = '#1e3c86'; g.fillRect(0, 0, W, H);
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  // darker navy side panels (gives the suit a tailored, two-tone read)
  g.fillStyle = '#132a5e'; g.fillRect(W * 0.17, 0, W * 0.15, H); g.fillRect(W * 0.68, 0, W * 0.15, H);
  b.fillStyle = '#5a5a5a'; [0.17, 0.32, 0.68, 0.83].forEach(u => b.fillRect(W * u - 1.5, 0, 3, H));
  // abdomen stripes: lower 46% of torso, front span u 0.36..0.64
  const y0 = H * 0.54, x0 = W * 0.355, x1 = W * 0.645, n = 7, sw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#eef0f2' : '#b3141c'; g.fillRect(x0 + i * sw, y0, sw + 1, H - y0);
    b.fillStyle = '#4a4a4a'; b.fillRect(x0 + i * sw - 1.5, y0, 3, H - y0);
  }
  // white piping under chest
  g.fillStyle = '#eef0f2'; g.fillRect(x0 - 6, y0 - 7, x1 - x0 + 12, 7);
  b.fillStyle = '#b0b0b0'; b.fillRect(x0 - 6, y0 - 7, x1 - x0 + 12, 7);
  // chest star (stretched horizontally to compensate lathe circumference)
  g.save(); g.translate(W * 0.5, H * 0.29); g.scale(1, 1.55); star(g, 0, 0, 58); g.fillStyle = '#f2f4f6'; g.fill(); g.restore();
  b.save(); b.translate(W * 0.5, H * 0.29); b.scale(1, 1.55); star(b, 0, 0, 58); b.fillStyle = '#d0d0d0'; b.fill(); b.lineWidth = 3; b.strokeStyle = '#303030'; b.stroke(); b.restore();
  // panel seams: side seams + shoulder yoke
  b.strokeStyle = '#404040'; b.lineWidth = 2.5;
  [0.25, 0.75].forEach(u => { b.beginPath(); b.moveTo(W * u, 0); b.lineTo(W * u, H); b.stroke(); });
  b.beginPath(); b.moveTo(0, H * 0.08); b.lineTo(W, H * 0.08); b.stroke();
  // back: vertical centre seam
  b.beginPath(); b.moveTo(2, 0); b.lineTo(2, H); b.stroke(); b.beginPath(); b.moveTo(W - 2, 0); b.lineTo(W - 2, H); b.stroke();
  return { map: tex(c, { srgb: true }), bump: tex(cb) };
}

// ---- Arena floor: navy steel plates, seams, diamond tread ----
export function floorTextures(tilesX, tilesZ) {
  const N = 512, [c, g] = cv(N), [cr, r] = cv(N), [cb, b] = cv(N);
  g.fillStyle = '#1b2c4e'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 9000; i++) { const v = rnd(); g.fillStyle = `rgba(${v > .5 ? '120,150,200' : '0,0,10'},${rnd() * 0.06})`; g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 3, 1); }
  r.fillStyle = '#a2a2a2'; r.fillRect(0, 0, N, N);
  b.fillStyle = '#808080'; b.fillRect(0, 0, N, N);
  // diamond tread on plate centre quadrants
  const step = 32;
  for (let y = step / 2; y < N; y += step) for (let x = ((y / step | 0) % 2 ? step / 2 : 0) + step / 4; x < N; x += step) {
    b.save(); b.translate(x, y); b.rotate(((x / step + y / step) | 0) % 2 ? 0.6 : -0.6);
    b.fillStyle = '#b4b4b4'; b.fillRect(-9, -2.5, 18, 5); b.restore();
    r.save(); r.translate(x, y); r.rotate(((x / step + y / step) | 0) % 2 ? 0.6 : -0.6); r.fillStyle = '#4c4c4c'; r.fillRect(-9, -2.5, 18, 5); r.restore();
  }
  // seams + bolts
  g.fillStyle = '#0a1426'; g.fillRect(0, 0, N, 6); g.fillRect(0, 0, 6, N);
  b.fillStyle = '#202020'; b.fillRect(0, 0, N, 6); b.fillRect(0, 0, 6, N);
  r.fillStyle = '#d0d0d0'; r.fillRect(0, 0, N, 6); r.fillRect(0, 0, 6, N);
  for (const [x, y] of [[22, 22], [N - 16, 22], [22, N - 16], [N - 16, N - 16]]) {
    g.fillStyle = '#6e7f9e'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    b.fillStyle = '#d8d8d8'; b.beginPath(); b.arc(x, y, 6, 0, 7); b.fill();
    r.fillStyle = '#303030'; r.beginPath(); r.arc(x, y, 6, 0, 7); r.fill();
  }
  const o = { repeat: [tilesX, tilesZ], aniso: 16 };
  return { map: tex(c, { srgb: true, ...o }), rough: tex(cr, o), bump: tex(cb, o) };
}

// ---- Wall panels: off-white composite with subtle grain ----
export function panelTextures() {
  const N = 256, [c, g] = cv(N), [cr, r] = cv(N);
  g.fillStyle = '#e9ecef'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,10,30,${rnd() * 0.035})`; g.fillRect(rnd() * N, rnd() * N, 2, 2); }
  r.fillStyle = '#9a9a9a'; r.fillRect(0, 0, N, N);
  for (let i = 0; i < 3000; i++) { const v = 130 + rnd() * 60 | 0; r.fillStyle = `rgb(${v},${v},${v})`; r.fillRect(rnd() * N, rnd() * N, 2, 2); }
  return { map: tex(c, { srgb: true }), rough: tex(cr) };
}

// ---- Hazard stripe (for wall bases / deflector edge) ----
export function hazardTexture() {
  const [c, g] = cv(256, 32);
  g.fillStyle = '#0b2a5b'; g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#e8eef7';
  for (let x = -32; x < 288; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 0); g.lineTo(x + 28, 0); g.lineTo(x + 12, 32); g.fill(); }
  return tex(c, { srgb: true, repeat: [4, 1] });
}

// ---- Helmet alpha: eye holes cut into the sphere UV (front = u 0.25) ----
// thetaLen: fraction of PI covered by the helmet sphere; eyeTheta: polar angle of eye centre
export function helmetAlpha(thetaLen, eyeTheta, eyeDu, holeW, holeH) {
  const W = 1024, H = 512, [c, g] = cv(W, H);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const v = eyeTheta / thetaLen; // 0 at top
  g.fillStyle = '#000';
  for (const s of [-1, 1]) {
    // u increases toward -x on three's sphere, so mirror is symmetric anyway
    const cx = (0.25 + s * eyeDu) * W, cy = v * H;
    g.save(); g.translate(cx, cy); g.rotate(s * -0.18);
    g.beginPath(); g.ellipse(0, 0, holeW * W, holeH * H, 0, 0, 7); g.fill();
    g.restore();
  }
  const t = tex(c); return t;
}
