// Tiny SDF toolkit + surface-nets mesher: smooth-blended organic masses with
// gradient normals and baked vertex-color AO (creases darken). Runs once at load.
import * as THREE from 'three';

// ---------- primitives (return f(x,y,z) -> signed distance) ----------
function rotInv(rx = 0, ry = 0, rz = 0) {
  if (!rx && !ry && !rz) return null;
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).invert().elements;
  return m;
}
export function E(cx, cy, cz, rx, ry, rz, rot) {
  const m = rot ? rotInv(...rot) : null;
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const a = m[0] * px + m[4] * py + m[8] * pz, b = m[1] * px + m[5] * py + m[9] * pz, c = m[2] * px + m[6] * py + m[10] * pz; px = a; py = b; pz = c; }
    const k0 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
    const k1 = Math.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2 + (pz / (rz * rz)) ** 2);
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
}
export function B(cx, cy, cz, bx, by, bz, r, rot) {
  const m = rot ? rotInv(...rot) : null;
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const a = m[0] * px + m[4] * py + m[8] * pz, b = m[1] * px + m[5] * py + m[9] * pz, c = m[2] * px + m[6] * py + m[10] * pz; px = a; py = b; pz = c; }
    const qx = Math.abs(px) - bx + r, qy = Math.abs(py) - by + r, qz = Math.abs(pz) - bz + r;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
}
// round cone from a (radius r1) to b (radius r2)
export function C(a, b, r1, r2 = r1) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const yy = pax * bax + pay * bay + paz * baz, zz = yy - l2;
    const wx = pax * l2 - bax * yy, wy = pay * l2 - bay * yy, wz = paz * l2 - baz * yy;
    const x2 = wx * wx + wy * wy + wz * wz, y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
export const U = (k, ...fs) => (x, y, z) => { let d = fs[0](x, y, z); for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k); return d; };
export const S = (k, base, ...cut) => (x, y, z) => { let d = base(x, y, z); for (const c of cut) d = smax(d, -c(x, y, z), k); return d; };

// ---------- surface nets ----------
const CORN = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const EDGES = []; for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);

// colorFn(x,y,z,ao) -> THREE.Color (linear)
export function meshSDF(f, min, max, h, colorFn, aoStrength = 1) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const cx = nx - 1, cy = ny - 1;
  const cell = new Int32Array(cx * cy * (nz - 1)).fill(-1);
  const cid = (i, j, k) => i + cx * (j + cy * k);
  const P = [];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = F[id(i + CORN[c][0], j + CORN[c][1], k + CORN[c][2])]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += CORN[a][0] + (CORN[b][0] - CORN[a][0]) * t; sy += CORN[a][1] + (CORN[b][1] - CORN[a][1]) * t; sz += CORN[a][2] + (CORN[b][2] - CORN[a][2]) * t; n++;
    }
    cell[cid(i, j, k)] = P.length / 3;
    P.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
  }
  const I = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const s0 = F[id(i, j, k)] < 0;
    if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1) {
      const s1 = F[id(i + 1, j, k)] < 0;
      if (s0 !== s1) quad(cell[cid(i, j - 1, k - 1)], cell[cid(i, j, k - 1)], cell[cid(i, j, k)], cell[cid(i, j - 1, k)], !s0);
    }
    if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1) {
      const s1 = F[id(i, j + 1, k)] < 0;
      if (s0 !== s1) quad(cell[cid(i - 1, j, k - 1)], cell[cid(i - 1, j, k)], cell[cid(i, j, k)], cell[cid(i, j, k - 1)], !s0);
    }
    if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1) {
      const s1 = F[id(i, j, k + 1)] < 0;
      if (s0 !== s1) quad(cell[cid(i - 1, j - 1, k)], cell[cid(i, j - 1, k)], cell[cid(i, j, k)], cell[cid(i - 1, j, k)], !s0);
    }
  }
  // project onto surface, gradient normals, AO
  const nv = P.length / 3, N = new Float32Array(nv * 3), Cc = new Float32Array(nv * 3), e = h * 0.3;
  const grad = (x, y, z) => [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
  for (let q = 0; q < nv; q++) {
    let x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2];
    for (let it = 0; it < 2; it++) {
      const d = f(x, y, z), g = grad(x, y, z), gl = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (gl < 1e-12) break; const s = d * (2 * e) / gl * (2 * e);
      x -= g[0] * s / (2 * e); y -= g[1] * s / (2 * e); z -= g[2] * s / (2 * e);
    }
    P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z;
    const g = grad(x, y, z), gl = Math.hypot(g[0], g[1], g[2]) || 1;
    const n0 = g[0] / gl, n1 = g[1] / gl, n2 = g[2] / gl;
    N[q * 3] = n0; N[q * 3 + 1] = n1; N[q * 3 + 2] = n2;
    let occ = 0, w = 0.5;
    for (let s = 1; s <= 5; s++) { const dd = s * 0.025; occ += w * (dd - f(x + n0 * dd, y + n1 * dd, z + n2 * dd)); w *= 0.5; }
    const ao = Math.min(1, Math.max(0, 1 - occ * 9 * aoStrength));
    const col = colorFn(x, y, z, ao);
    Cc[q * 3] = col.r; Cc[q * 3 + 1] = col.g; Cc[q * 3 + 2] = col.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
  g.setIndex(I);
  return g;
}
