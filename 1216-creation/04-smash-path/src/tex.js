// Procedural canvas textures (all generated, no external assets).
import * as THREE from 'three';

let seed = 1337;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const rr = (a, b) => a + (b - a) * rnd();

function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
function tex(c, srgb, rep = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// value noise blotches
function blotches(g, n, count, rMin, rMax, col, aMin, aMax) {
  for (let i = 0; i < count; i++) {
    const x = rnd() * n, y = rnd() * n, r = rr(rMin, rMax);
    for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      const a = rr(aMin, aMax);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
}
function speckle(g, n, count, col, aMax, size = 1.5) {
  for (let i = 0; i < count; i++) { g.fillStyle = `rgba(${col},${rnd() * aMax})`; const s = rnd() * size + 0.5; g.fillRect(rnd() * n, rnd() * n, s, s); }
}
function crack(g, x, y, len, w, col) {
  g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
  let a = rnd() * 6.28;
  for (let i = 0; i < len; i++) { a += rr(-0.6, 0.6); x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y); if (rnd() < 0.08) crack(g, x, y, len / 3, w * 0.6, col); }
  g.stroke();
}

// Concrete: albedo + bump (same layout). formwork=true adds board seams and tie holes.
export function concreteSet(formwork = false, tint = [148, 146, 140]) {
  const n = 512;
  const [c, g] = canvas(n), [b, gb] = canvas(n);
  g.fillStyle = `rgb(${tint})`; g.fillRect(0, 0, n, n);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, n, n);
  blotches(g, n, 70, 20, 90, '90,86,80', 0.05, 0.18);
  blotches(g, n, 50, 15, 70, '215,210,200', 0.04, 0.14);
  blotches(g, n, 14, 30, 80, '70,62,50', 0.06, 0.16); // water stains
  blotches(gb, n, 120, 6, 40, '255,255,255', 0.05, 0.2);
  blotches(gb, n, 120, 6, 40, '0,0,0', 0.05, 0.2);
  speckle(g, n, 9000, '40,40,40', 0.35); speckle(g, n, 5000, '255,255,255', 0.25);
  speckle(gb, n, 14000, '0,0,0', 0.7, 2.2); speckle(gb, n, 6000, '255,255,255', 0.5, 1.5);
  if (formwork) {
    for (let y = 0; y < n; y += 64) {
      g.fillStyle = 'rgba(60,58,54,0.35)'; g.fillRect(0, y, n, 2);
      gb.fillStyle = 'rgba(0,0,0,0.8)'; gb.fillRect(0, y, n, 2);
      for (let x = 32; x < n; x += 128) { g.fillStyle = 'rgba(40,38,36,0.7)'; g.beginPath(); g.arc(x + (y / 64 % 2) * 64, y + 32, 3, 0, 7); g.fill(); gb.fillStyle = '#000'; gb.beginPath(); gb.arc(x + (y / 64 % 2) * 64, y + 32, 4, 0, 7); gb.fill(); }
    }
  }
  for (let i = 0; i < 6; i++) { const x = rnd() * n, y = rnd() * n, L = 10 + rnd() * 25; crack(g, x, y, L, 1.2, 'rgba(45,42,38,0.6)'); crack(gb, x, y, L, 1.6, 'rgba(0,0,0,0.9)'); }
  return { map: tex(c, true), bump: tex(b, false) };
}

// Hazard stripes (yellow/black diagonal) with wear.
export function hazardSet() {
  const n = 256; const [c, g] = canvas(n), [b, gb] = canvas(n);
  g.fillStyle = '#f2b705'; g.fillRect(0, 0, n, n);
  g.fillStyle = '#18181a';
  for (let i = -n; i < n * 2; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 + n, n); g.lineTo(i + n, n); g.closePath(); g.fill(); }
  blotches(g, n, 40, 5, 30, '120,100,70', 0.08, 0.3);
  speckle(g, n, 2500, '220,220,210', 0.45, 2.5); speckle(g, n, 2500, '30,25,20', 0.4, 2);
  gb.fillStyle = '#888'; gb.fillRect(0, 0, n, n); speckle(gb, n, 4000, '0,0,0', 0.6, 2.5);
  return { map: tex(c, true), bump: tex(b, false) };
}

// Rust / paint chip for steel.
export function steelSet(base = [196, 72, 40]) {
  const n = 256; const [c, g] = canvas(n), [r, gr] = canvas(n);
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, n, n);
  gr.fillStyle = '#7a7a7a'; gr.fillRect(0, 0, n, n); // roughness (G channel used)
  blotches(g, n, 40, 6, 36, '90,40,20', 0.15, 0.5);
  blotches(gr, n, 40, 6, 36, '230,230,230', 0.2, 0.6);
  blotches(g, n, 20, 4, 18, '60,55,50', 0.2, 0.5);
  speckle(g, n, 3000, '40,20,10', 0.5, 2);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(120,58,30,${rr(0.2, 0.6)})`; g.fillRect(rnd() * n, rnd() * n, 1.5, rr(10, 60)); }
  return { map: tex(c, true), rough: tex(r, false) };
}

// Skin: subtle pores + mottling (albedo multiplier and bump).
export function skinSet() {
  const n = 512; const [c, g] = canvas(n), [b, gb] = canvas(n);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  blotches(g, n, 90, 10, 50, '170,190,150', 0.08, 0.25);
  blotches(g, n, 60, 8, 40, '255,250,220', 0.06, 0.2);
  speckle(g, n, 6000, '120,140,100', 0.18, 1.5);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, n, n);
  blotches(gb, n, 160, 6, 30, '255,255,255', 0.04, 0.12);
  speckle(gb, n, 22000, '0,0,0', 0.45, 1.6);
  return { map: tex(c, true, 3), bump: tex(b, false, 3) };
}

// Denim-like purple cloth weave + frays.
export function clothSet() {
  const n = 256; const [c, g] = canvas(n), [b, gb] = canvas(n);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  gb.fillStyle = '#808080'; gb.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) {
    const v = ((x + y) / 2) % 4 < 2;
    gb.fillStyle = v ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'; gb.fillRect(x, y, 2, 2);
  }
  speckle(g, n, 3000, '200,190,210', 0.12, 1.5);
  return { map: tex(c, true, 4), bump: tex(b, false, 4) };
}

// Building body facade: one tile = one cell wide x one floor tall. Concrete frame + dark openings.
export function bodySet() {
  const n = 256; const [c, g] = canvas(n), [b, gb] = canvas(n);
  g.fillStyle = 'rgb(128,124,116)'; g.fillRect(0, 0, n, n);
  blotches(g, n, 40, 10, 50, '80,76,70', 0.06, 0.18); speckle(g, n, 5000, '40,40,40', 0.3);
  gb.fillStyle = '#9a9a9a'; gb.fillRect(0, 0, n, n); speckle(gb, n, 6000, '0,0,0', 0.5, 2);
  // opening between columns and below the slab band
  const grd = g.createLinearGradient(0, 40, 0, n);
  grd.addColorStop(0, '#141312'); grd.addColorStop(1, '#2a2826');
  g.fillStyle = grd; g.fillRect(30, 40, n - 60, n - 40);
  gb.fillStyle = '#202020'; gb.fillRect(30, 40, n - 60, n - 40);
  // a floor slab edge seen through the opening + some formwork props
  g.fillStyle = 'rgba(90,86,80,0.9)'; g.fillRect(30, n - 26, n - 60, 6);
  // slab band + column edges
  g.fillStyle = 'rgba(160,156,148,0.55)'; g.fillRect(0, 0, n, 6); g.fillRect(0, 34, n, 4);
  gb.fillStyle = '#ffffff'; gb.fillRect(0, 0, n, 4); gb.fillStyle = '#000'; gb.fillRect(0, 38, n, 3); gb.fillRect(28, 40, 3, n); gb.fillRect(n - 31, 40, 3, n);
  for (let y = 60; y < n; y += 48) { g.fillStyle = 'rgba(70,66,60,0.4)'; g.fillRect(0, y, 30, 2); g.fillRect(n - 30, y, 30, 2); }
  return { map: tex(c, true), bump: tex(b, false) };
}
// Cracked-slab decal (alpha) for crumbling roofs.
export function crackTex() {
  const n = 256; const [c, g] = canvas(n);
  g.clearRect(0, 0, n, n);
  for (let i = 0; i < 7; i++) { crack(g, n / 2 + rr(-30, 30), n / 2 + rr(-30, 30), 22 + rnd() * 12, 3, 'rgba(20,16,12,0.95)'); }
  return tex(c, true);
}
// Soft round puff (dust, clouds).
export function puffTex(warm = false) {
  const n = 128; const [c, g] = canvas(n);
  for (let i = 0; i < 9; i++) {
    const x = n / 2 + rr(-22, 22), y = n / 2 + rr(-14, 14), r = rr(22, 40);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, warm ? 'rgba(255,240,225,0.55)' : 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
