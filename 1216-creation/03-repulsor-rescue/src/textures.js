// Procedural canvas textures: armor panel seams, micro roughness, facades, paving, cloth, glow.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true, rep = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Armor: white base with engraved panel lines + rivets. Used as color multiplier AND bump.
export function armorPanel() {
  const [c, g] = cv(512);
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 512, 512);
  // faint large-scale tone variation
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(0,0,0,${0.02 * rnd()})`;
    g.fillRect(rnd() * 512, rnd() * 512, 60 + rnd() * 160, 40 + rnd() * 120);
  }
  const line = (pts, w = 3) => {
    g.strokeStyle = '#4a4a4a'; g.lineWidth = w; g.lineCap = 'square'; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    // bevel highlight next to the groove
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.5; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x + 2.5, y + 2.5) : g.moveTo(x + 2.5, y + 2.5))); g.stroke();
  };
  line([[0, 150], [200, 150], [236, 186], [512, 186]]);
  line([[0, 400], [300, 400], [330, 370], [512, 370]]);
  line([[150, 0], [150, 150]]); line([[400, 186], [400, 370]]);
  line([[120, 400], [120, 512]]); line([[420, 0], [420, 186]]);
  g.strokeStyle = 'rgba(60,60,60,0.4)'; g.lineWidth = 2; g.strokeRect(250, 230, 80, 80);
  for (const [x, y] of [[214, 168], [384, 202], [314, 386], [136, 416], [262, 242], [318, 242], [262, 298], [318, 298]]) {
    g.fillStyle = '#666'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 1, y - 1, 1.4, 0, 7); g.fill();
  }
  return tex(c, true);
}

// Micro roughness: brushed streaks around 0.8–1.0 (multiplies material roughness).
export function microRough() {
  const [c, g] = cv(256);
  const img = g.createImageData(256, 256), d = img.data;
  const row = new Float32Array(256); for (let y = 0; y < 256; y++) row[y] = rnd();
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const v = 205 + row[y] * 35 + rnd() * 15, i = (y * 256 + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, false);
}

// Facades. Returns {map, orm, emis}. One tile = 8 columns x 8 floors.
export function facade(kind) {
  const N = 512, cols = 10, rows = 10, cw = N / cols, rh = N / rows;
  const [c1, a] = cv(N), [c2, o] = cv(N), [c3, e] = cv(N);
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  const orm = (r, m) => `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`;
  const P = {
    glass: { mull: '#7a828c', span: '#3a4552', pane: [150, 178, 196], lit: 0.12 },
    bronze: { mull: '#3a322c', span: '#4a3a2e', pane: [196, 160, 122], lit: 0.14 },
    teal: { mull: '#c8ccd2', span: '#6f7b84', pane: [120, 178, 182], lit: 0.1 }
  }[kind];
  if (kind === 'stone') {
    a.fillStyle = '#c9bca9'; a.fillRect(0, 0, N, N);
    for (let i = 0; i < 3000; i++) { a.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,50,40'},${0.06 * rnd()})`; a.fillRect(rnd() * N, rnd() * N, 2 + rnd() * 6, 1 + rnd() * 3); }
    o.fillStyle = orm(0.82, 0); o.fillRect(0, 0, N, N);
    for (let r = 0; r < rows; r++) {
      a.fillStyle = 'rgba(80,65,50,0.35)'; a.fillRect(0, r * rh + rh - 3, N, 2); // floor joint
      for (let k = 0; k < cols; k++) {
        const x = k * cw + 11, y = r * rh + 12, w = cw - 22, h = rh - 24;
        a.fillStyle = '#2b2a2c'; a.fillRect(x - 3, y - 3, w + 6, h + 6); // deep reveal
        const t = 0.85 + rnd() * 0.3;
        a.fillStyle = `rgb(${70 * t | 0},${88 * t | 0},${104 * t | 0})`; a.fillRect(x, y, w, h);
        a.fillStyle = '#3a3634'; a.fillRect(x + w / 2 - 1, y, 2, h);
        o.fillStyle = orm(0.9, 0.2); o.fillRect(x - 3, y - 3, w + 6, h + 6);
        o.fillStyle = orm(0.05, 0.85); o.fillRect(x, y, w, h);
        if (rnd() < 0.22) { e.fillStyle = `rgba(255,${190 + rnd() * 40 | 0},${120 + rnd() * 50 | 0},${0.55 + rnd() * 0.45})`; e.fillRect(x, y + h * (rnd() < 0.4 ? 0.4 : 0), w, h); }
        a.fillStyle = 'rgba(255,250,240,0.5)'; a.fillRect(x - 3, y + h + 3, w + 6, 3); // sill
      }
    }
  } else {
    a.fillStyle = P.mull; a.fillRect(0, 0, N, N);
    o.fillStyle = orm(0.38, 0.9); o.fillRect(0, 0, N, N);
    for (let r = 0; r < rows; r++) {
      const sy = r * rh, spanH = 10;
      a.fillStyle = P.span; a.fillRect(0, sy + rh - spanH, N, spanH - 2);
      o.fillStyle = orm(0.3, 0.75); o.fillRect(0, sy + rh - spanH, N, spanH - 2);
      for (let k = 0; k < cols; k++) {
        const x = k * cw + 2, y = sy + 2, w = cw - 4, h = rh - spanH - 3;
        const t = 0.82 + rnd() * 0.32;
        a.fillStyle = `rgb(${P.pane[0] * t | 0},${P.pane[1] * t | 0},${P.pane[2] * t | 0})`; a.fillRect(x, y, w, h);
        o.fillStyle = orm(0.03 + rnd() * 0.04, 1); o.fillRect(x, y, w, h);
        if (rnd() < P.lit) { const gr = e.createLinearGradient(0, y, 0, y + h); const al = 0.25 + rnd() * 0.4; gr.addColorStop(0, `rgba(255,200,130,${al * 0.4})`); gr.addColorStop(1, `rgba(255,190,120,${al})`); e.fillStyle = gr; e.fillRect(x, y, w, h); }
      }
    }
  }
  return { map: tex(c1), orm: tex(c2, false), emis: tex(c3) };
}

// Plaza paving: large granite slabs with grout and speckle.
export function paving() {
  const N = 1024, n = 10, s = N / n;
  const [c, g] = cv(N);
  g.fillStyle = '#6a625a'; g.fillRect(0, 0, N, N);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const off = (y % 2) * s / 2, t = 0.86 + rnd() * 0.22;
    const col = `rgb(${150 * t | 0},${138 * t | 0},${126 * t | 0})`;
    g.fillStyle = col;
    g.fillRect(x * s + off + 2, y * s + 2, s - 4, s - 4);
    if (off) g.fillRect(off - s + x * s + 3 + (x === 0 ? 0 : 0), y * s + 3, 0, 0);
  }
  // wrap the offset rows
  for (let y = 1; y < n; y += 2) { const t = 0.86 + rnd() * 0.22; g.fillStyle = `rgb(${150 * t | 0},${138 * t | 0},${126 * t | 0})`; g.fillRect(0, y * s + 3, s / 2 - 3, s - 6); }
  const img = g.getImageData(0, 0, N, N), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const k = (rnd() - 0.5) * 26; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(30,25,22,${0.08 * rnd()})`; g.beginPath(); g.arc(rnd() * N, rnd() * N, 6 + rnd() * 30, 0, 7); g.fill(); }
  return tex(c);
}

export function concrete(base = '#8d8a86') {
  const [c, g] = cv(256);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const k = (rnd() - 0.5) * 30; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${0.06 * rnd()})`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 20, 0, 7); g.fill(); }
  return tex(c);
}

export function woodGrain() {
  const [c, g] = cv(256, 64);
  g.fillStyle = '#9a6a3c'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '60,35,15' : '200,150,100'},${0.25 * rnd()})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const y = rnd() * 64; g.moveTo(0, y); g.bezierCurveTo(80, y + rnd() * 6 - 3, 170, y + rnd() * 6 - 3, 256, y + rnd() * 4 - 2); g.stroke(); }
  return tex(c);
}

export function cloth() {
  const [c, g] = cv(128);
  g.fillStyle = '#ddd'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) { g.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.08})`; g.fillRect(0, y, 128, 1); }
  for (let x = 0; x < 128; x += 2) { g.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.08})`; g.fillRect(x, 0, 1, 128); }
  return tex(c);
}

// Soft radial glow (for additive sprites) and flame gradient.
export function glow() {
  const [c, g] = cv(128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return tex(c, true, false);
}
export function flameGrad() {
  const [c, g] = cv(16, 128);
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 128);
  return tex(c, true, false);
}
// Distant skyline windows (tiny warm dots on dark)
export function skylineWin() {
  const [c, g] = cv(128);
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 6) if (rnd() < 0.18) { g.fillStyle = `rgb(255,${200 + rnd() * 40 | 0},140)`; g.fillRect(x + 1, y + 2, 3, 4); }
  return tex(c);
}
