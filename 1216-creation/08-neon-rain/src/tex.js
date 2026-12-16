// Procedural canvas textures for Neon Rain (no external assets).
import * as THREE from 'three';

let seed = 1337;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const setSeed = v => { seed = v; };
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const toTex = (c, srgb = true, rep = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
};

// Asphalt set: color, roughness (puddles = smooth), normal (grain). Tiles 1 per 12m of road.
export function asphalt() {
  const S = 512;
  // puddle mask (shared): soft blobs, more near the lane centres / gutters
  const [mc, m] = cv(S); m.fillStyle = '#000'; m.fillRect(0, 0, S, S);
  m.filter = 'blur(24px)';
  for (let i = 0; i < 12; i++) {
    const x = rnd() * S, y = rnd() * S, rx = 30 + rnd() * 60, ry = rx * (0.5 + rnd() * 1.4);
    m.fillStyle = `rgba(255,255,255,${0.7 + rnd() * 0.3})`;
    for (let k = 0; k < 3; k++) { m.beginPath(); m.ellipse((x + (rnd() - 0.5) * rx) % S, (y + (rnd() - 0.5) * ry) % S, rx * (0.5 + rnd() * 0.5), ry * (0.5 + rnd() * 0.5), rnd() * 3, 0, 7); m.fill(); }
  }
  // gutters along both edges stay wet
  const gg = m.createLinearGradient(0, 0, S, 0);
  gg.addColorStop(0, 'rgba(255,255,255,.9)'); gg.addColorStop(0.06, 'rgba(255,255,255,0)'); gg.addColorStop(0.94, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(255,255,255,.9)');
  m.fillStyle = gg; m.fillRect(0, 0, S, S); m.filter = 'none';
  const mask = m.getImageData(0, 0, S, S).data;

  // grain height field
  const H = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) H[i] = rnd();
  for (let pass = 0; pass < 1; pass++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x; H[i] = (H[i] * 2 + H[y * S + (x + 1) % S] + H[((y + 1) % S) * S + x]) / 4;
  }
  const [cc, c] = cv(S), [rc, r] = cv(S), [nc, n] = cv(S);
  const ci = c.createImageData(S, S), ri = r.createImageData(S, S), ni = n.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, p = i * 4, w = mask[p] / 255, h = H[i];
    const stone = h > 0.78 ? 14 : 0; // pale aggregate flecks
    const v = (26 + h * 18 + stone) * (1 - w * 0.25);
    ci.data[p] = v * 0.96; ci.data[p + 1] = v * 0.95; ci.data[p + 2] = v * 1.06; ci.data[p + 3] = 255;
    const rough = (0.62 + h * 0.18) * (1 - w) + 0.04 * w;
    ri.data[p] = ri.data[p + 1] = ri.data[p + 2] = rough * 255; ri.data[p + 3] = 255;
    const dx = H[y * S + (x + 1) % S] - h, dy = H[((y + 1) % S) * S + x] - h, k = 2.2 * (1 - w * 0.97);
    let nx = -dx * k, ny = -dy * k, nz = 1; const l = Math.hypot(nx, ny, nz);
    ni.data[p] = (nx / l * 0.5 + 0.5) * 255; ni.data[p + 1] = (ny / l * 0.5 + 0.5) * 255; ni.data[p + 2] = (nz / l * 0.5 + 0.5) * 255; ni.data[p + 3] = 255;
  }
  c.putImageData(ci, 0, 0); r.putImageData(ri, 0, 0); n.putImageData(ni, 0, 0);
  return { map: toTex(cc), roughnessMap: toTex(rc, false), normalMap: toTex(nc, false) };
}

// Paving stones for sidewalks
export function paving() {
  const S = 256, [c, g] = cv(S);
  g.fillStyle = '#2b2733'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 52 + rnd() * 14; g.fillStyle = `rgb(${v},${v - 4},${v + 6})`;
    g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
  }
  const [rc, r] = cv(S); r.fillStyle = '#5a5a5a'; r.fillRect(0, 0, S, S); r.fillStyle = '#202020';
  for (let i = 0; i < 5; i++) { r.beginPath(); r.ellipse(rnd() * S, rnd() * S, 20 + rnd() * 30, 10 + rnd() * 20, rnd() * 3, 0, 7); r.fill(); }
  r.fillStyle = '#1a1a1a'; for (let k = 0; k <= 4; k++) { r.fillRect(k * 64 - 2, 0, 4, S); r.fillRect(0, k * 64 - 2, S, 4); }
  return { map: toTex(c), roughnessMap: toTex(rc, false) };
}

// Building facade windows (emissive map) — dark frame with scattered lit windows
export function windows(cols = 8, rows = 16, tint = 'warm') {
  const W = 256, H = 512, [c, g] = cv(W, H);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const cw = W / cols, rh = H / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const on = rnd();
    if (on < 0.42) continue;
    const pal = tint === 'warm' ? ['#ffb46b', '#ffd59a', '#ff9a5c', '#9fc4ff'] : ['#8fb8ff', '#c9a7ff', '#ffd1f0', '#ffcf8a'];
    const col = pal[Math.floor(rnd() * pal.length)], a = 0.25 + rnd() * 0.75;
    g.globalAlpha = a; g.fillStyle = col;
    g.fillRect(x * cw + cw * 0.18, y * rh + rh * 0.2, cw * 0.64, rh * 0.6);
    g.globalAlpha = a * 0.6; g.fillStyle = '#000'; // blinds
    if (rnd() < 0.4) g.fillRect(x * cw + cw * 0.18, y * rh + rh * 0.2, cw * 0.64, rh * 0.6 * rnd());
  }
  g.globalAlpha = 1;
  return toTex(c);
}
// facade albedo: concrete panels with mullions
export function facade() {
  const W = 256, H = 512, [c, g] = cv(W, H);
  g.fillStyle = '#3a3542'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2500; i++) { const v = 40 + rnd() * 30; g.fillStyle = `rgba(${v},${v},${v + 8},.35)`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  g.fillStyle = '#17141c';
  const cols = 8, rows = 16, cw = W / cols, rh = H / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) g.fillRect(x * cw + cw * 0.18, y * rh + rh * 0.2, cw * 0.64, rh * 0.6);
  // rain stains
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(10,8,14,.25)'; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 30 + rnd() * 120); }
  return toTex(c);
}

// Neon sign: glowing tube letters on transparent bg. Returns texture + aspect.
export function neonSign(text, color, { vertical = false, font = 'bold 120px "Avenir Next Condensed","Arial Narrow",Arial,sans-serif', frame = true } = {}) {
  const chars = vertical ? text.split('') : [text];
  const W = vertical ? 160 : Math.max(256, text.length * 92 + 80), H = vertical ? chars.length * 130 + 60 : 200;
  const [c, g] = cv(W, H);
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const draw = (blur, lw, col, alpha) => {
    g.save(); g.shadowColor = color; g.shadowBlur = blur; g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = lw;
    if (frame) { g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 26); g.stroke(); }
    chars.forEach((ch, i) => {
      const x = W / 2, y = vertical ? 60 + i * 130 + 4 : H / 2 + 6;
      g.strokeText(ch, x, y);
    });
    g.restore();
  };
  draw(40, 12, color, 0.9);
  draw(16, 7, color, 1);
  draw(4, 3, '#ffffff', 0.95);
  const t = toTex(c, true, false);
  return { tex: t, aspect: W / H };
}

// Soft radial / streak sprites
export function glowDot() {
  const S = 128, [c, g] = cv(S), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return toTex(c, true, false);
}
// wet-road reflection streak: bright core at one end (v=1), fading & widening toward v=0 with ripples
export function streak() {
  const W = 64, H = 256, [c, g] = cv(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / H, a = Math.pow(v, 1.6);
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, y, W, 1);
  }
  return toTex(c, true, false);
}
// lamp light pool on the ground
export function pool() {
  const S = 128, [c, g] = cv(S), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S); return toTex(c, true, false);
}
// headlight beam footprint (cone on road), bright near end at v=0
export function beam() {
  const W = 128, H = 256, [c, g] = cv(W, H);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / H, u = (x / W - 0.5) * 2, half = 0.25 + 0.75 * v;
    const side = Math.max(0, 1 - Math.pow(Math.abs(u) / half, 2));
    const a = side * Math.pow(1 - v, 1.2) * Math.min(1, v * 8);
    const p = (y * W + x) * 4; img.data[p] = img.data[p + 1] = img.data[p + 2] = 255; img.data[p + 3] = a * 255;
  }
  g.putImageData(img, 0, 0); return toTex(c, true, false);
}
// bus LED destination text
export function ledText(text, color = '#ffb020') {
  const W = 512, H = 64, [c, g] = cv(W, H);
  g.fillStyle = '#050505'; g.fillRect(0, 0, W, H);
  g.font = 'bold 44px "Courier New",monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 10; g.fillText(text, W / 2, H / 2 + 2);
  g.fillStyle = 'rgba(0,0,0,.5)'; for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  return toTex(c, true, false);
}
// tread pattern for tyres
export function tread() {
  const [c, g] = cv(64, 256); g.fillStyle = '#777'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#222'; for (let y = 0; y < 256; y += 16) { g.fillRect(6, y, 20, 6); g.fillRect(38, y + 8, 20, 6); }
  g.fillRect(30, 0, 4, 256);
  return toTex(c, false);
}

// Shop window: lit interior with mullions, shelves and a few silhouettes (emissive map)
export function shopfront(col = '#ffcf8a') {
  const W = 512, H = 128, [c, g] = cv(W, H);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalAlpha = 0.85; g.fillStyle = gr; g.fillRect(0, 10, W, H - 10); g.globalAlpha = 1;
  g.fillStyle = 'rgba(0,0,0,.75)';
  for (let y = 40; y < H; y += 30) g.fillRect(0, y, W, 4);           // shelves
  for (let i = 0; i < 60; i++) g.fillRect(rnd() * W, 44 + Math.floor(rnd() * 3) * 30 - 12, 6 + rnd() * 10, 12); // goods
  for (let i = 0; i < 3; i++) { const x = rnd() * W; g.beginPath(); g.arc(x, 58, 9, 0, 7); g.fill(); g.fillRect(x - 11, 66, 22, 62); } // people
  g.fillStyle = '#050407'; for (let x = 0; x <= W; x += 128) g.fillRect(x - 5, 0, 10, H); g.fillRect(0, 0, W, 10);
  return toTex(c);
}

// Pack several canvases into one atlas texture (shelf packer). Returns {tex, rects:[{u0,u1,v0,v1,aspect}]}
export function packAtlas(canvases, W = 2048, H = 2048, scale = 1) {
  const [c, g] = cv(W, H); let x = 0, y = 0, row = 0; const rects = new Array(canvases.length);
  const order = canvases.map((k, i) => i).sort((a, b) => canvases[b].height - canvases[a].height);
  for (const i of order) {
    const k = canvases[i], kw = Math.round(k.width * scale), kh = Math.round(k.height * scale);
    if (x + kw > W) { x = 0; y += row + 4; row = 0; }
    g.drawImage(k, x, y, kw, kh);
    rects[i] = { u0: x / W, u1: (x + kw) / W, v0: 1 - (y + kh) / H, v1: 1 - y / H, aspect: k.width / k.height };
    x += kw + 4; row = Math.max(row, kh);
  }
  if (y + row > H) console.warn('atlas overflow');
  const t = toTex(c, true, false); t.generateMipmaps = true; return { tex: t, rects };
}
// glossy tunnel wall tiles
export function tiles() {
  const S = 256, [c, g] = cv(S); g.fillStyle = '#1a1820'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const v = 150 + rnd() * 30; g.fillStyle = `rgb(${v},${v - 6},${v + 8})`; g.fillRect(x * 64 + 2, y * 32 + 2, 60, 28); }
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(20,16,24,.25)'; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 2, 20 + rnd() * 60); }
  return toTex(c);
}
// city grid seen from the skyway (emissive): streets of orange lamps on black
export function cityGrid() {
  const S = 512, [c, g] = cv(S); g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 8; k++) {
    const p = k * 64 + 32;
    for (let t = 0; t < S; t += 6) {
      g.fillStyle = rnd() < 0.15 ? '#ffffff' : (rnd() < 0.5 ? '#ff9a40' : '#ffcf7a'); g.globalAlpha = 0.5 + rnd() * 0.5;
      g.fillRect(p, t, 2, 2); g.fillRect(t, p, 2, 2);
    }
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#ff2a8a', '#35d6ff', '#b44bff', '#ffd0a0'][i % 4]; g.globalAlpha = 0.3 + rnd() * 0.4; g.fillRect(rnd() * S, rnd() * S, 3, 3); }
  g.globalAlpha = 1; return toTex(c);
}
export function checker(n = 16, m = 2) {
  const [c, g] = cv(n * 16, m * 16);
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4'; g.fillRect(x * 16, y * 16, 16, 16); }
  const t = toTex(c); t.magFilter = THREE.NearestFilter; return t;
}
// rear-glass overlay: dark tint, headrest silhouettes against the windscreen glow, neon reflection streaks
export function rearGlass() {
  const W = 256, H = 192, [c, g] = cv(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#5a3080'); bg.addColorStop(0.55, '#2a1a48'); bg.addColorStop(1, '#100a1c');
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 18); g.fill();
  const glow = g.createRadialGradient(W / 2, 30, 4, W / 2, 30, 150); glow.addColorStop(0, 'rgba(255,90,180,.6)'); glow.addColorStop(1, 'rgba(255,90,180,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.fillStyle = '#040308';
  for (const x of [78, 178]) { g.beginPath(); g.roundRect(x - 26, 58, 52, 40, 14); g.fill(); g.fillRect(x - 6, 96, 12, 14); g.beginPath(); g.roundRect(x - 44, 108, 88, 90, 16); g.fill(); }
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [x, w, col, a] of [[40, 26, '#7fd8ff', 0.22], [84, 9, '#ffffff', 0.25], [196, 18, '#ff6ab8', 0.16]]) {
    g.save(); g.translate(x, 0); g.transform(1, 0, -0.55, 1, 0, 0);
    const lg = g.createLinearGradient(0, 0, w, 0); lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, col); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = a; g.fillStyle = lg; g.fillRect(0, 0, w, H); g.restore();
  }
  g.restore();
  return toTex(c, true, false);
}
// tail/head-light reflection: smooth vertical smear, brightest at the top
export function smear() {
  const W = 64, H = 256, [c, g] = cv(W, H); const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = 1 - y / H, u = (x / W - 0.5) * 2, half = 0.35 + 0.65 * (1 - v);
    const a = Math.exp(-Math.pow(u / half, 2) * 3) * Math.pow(v, 1.4);
    const p = (y * W + x) * 4; img.data[p] = img.data[p + 1] = img.data[p + 2] = 255; img.data[p + 3] = a * 255;
  }
  g.putImageData(img, 0, 0); return toTex(c, true, false);
}
export function arrowBoard() {
  const [c, g] = cv(128, 64); g.fillStyle = '#050505'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#ffb020';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
    const ax = x - 3, ay = Math.abs(y - 3.5);
    if ((ax >= 0 && ax < 7 && ay < 1.2) || (ax >= 5 - ay * 1.0 && ax <= 7 - ay * 1.0 + 1 && ay < 3.6)) { g.beginPath(); g.arc(x * 8 + 4, y * 8 + 4, 3, 0, 7); g.fill(); }
  }
  return toTex(c, true, false);
}

// yellow / black chevrons for kickers, crash cushions and gore signs (arrows point up = forward)
export function chevron(fg = '#ffc21a', bg = '#111') {
  const [c, g] = cv(128, 128); g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
  g.fillStyle = fg;
  for (let k = -1; k < 3; k++) { const y = k * 64; g.beginPath(); g.moveTo(0, y + 64); g.lineTo(64, y); g.lineTo(128, y + 64); g.lineTo(128, y + 96); g.lineTo(64, y + 32); g.lineTo(0, y + 96); g.closePath(); g.fill(); }
  return toTex(c);
}
// pickup badge: coloured disc + white glyph
export function itemIcon(type) {
  const S = 128, [c, g] = cv(S), col = { nitro: '#2f9bff', emp: '#b44bff', shield: '#35e0c0', ghost: '#e8e8ff' }[type];
  const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(0.72, col); gr.addColorStop(0.73, 'rgba(255,255,255,.95)'); gr.addColorStop(0.8, 'rgba(255,255,255,.95)'); gr.addColorStop(0.82, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill();
  g.fillStyle = type === 'ghost' ? '#3a2a6a' : '#fff'; g.strokeStyle = g.fillStyle; g.lineWidth = 8; g.lineJoin = 'round'; g.lineCap = 'round';
  if (type === 'nitro') { g.beginPath(); g.moveTo(70, 22); g.lineTo(42, 70); g.lineTo(62, 70); g.lineTo(55, 106); g.lineTo(86, 56); g.lineTo(66, 56); g.closePath(); g.fill(); }
  if (type === 'emp') { g.beginPath(); g.arc(64, 64, 30, 0, 7); g.stroke(); g.beginPath(); g.arc(64, 64, 14, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36); g.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.stroke(); } }
  if (type === 'shield') { g.beginPath(); g.moveTo(64, 24); g.lineTo(96, 36); g.lineTo(92, 72); g.quadraticCurveTo(84, 96, 64, 106); g.quadraticCurveTo(44, 96, 36, 72); g.lineTo(32, 36); g.closePath(); g.fill(); }
  if (type === 'ghost') { g.beginPath(); g.moveTo(38, 100); g.lineTo(38, 58); g.arc(64, 58, 26, Math.PI, 0); g.lineTo(90, 100); for (let i = 0; i < 4; i++) g.lineTo(90 - (i + 0.5) * 13, i % 2 ? 100 : 90); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(54, 60, 6, 0, 7); g.arc(76, 60, 6, 0, 7); g.fill(); }
  return toTex(c, true, false);
}
// splash zone: deep standing water with ripple rings (alpha)
export function puddleTex() {
  const S = 256, [c, g] = cv(S); const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  gr.addColorStop(0, 'rgba(20,30,60,.85)'); gr.addColorStop(0.75, 'rgba(20,30,60,.75)'); gr.addColorStop(1, 'rgba(20,30,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(190,220,255,.35)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const x = 40 + rnd() * 176, y = 40 + rnd() * 176, r = 4 + rnd() * 16; g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, 7); g.stroke(); }
  return toTex(c, true, false);
}
// lattice / brick-ish wall for alleys (colour map)
export function brick() {
  const [c, g] = cv(256); g.fillStyle = '#3a2a2e'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const v = 60 + rnd() * 30; g.fillStyle = `rgb(${v + 20},${v - 4},${v})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(10,6,10,.35)'; g.fillRect(rnd() * 256, rnd() * 256, 3, 30 + rnd() * 90); }
  return toTex(c);
}
