// Vehicle models: player sports car, city bus, taxi sedan. Nose points to -Z, ground at y=0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tread, ledText, glowDot, neonSign, rearGlass } from './tex.js';

const glowTex = glowDot();
const TAXIBOX = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffd36a, emissiveIntensity: 1.2, roughness: 0.4 });
export const M = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x07080d, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.45, metalness: 0.3 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.82, metalness: 0, bumpMap: tread(), bumpScale: 1.5 }),
  rim: new THREE.MeshPhysicalMaterial({ color: 0xb8bcc6, metalness: 1, roughness: 0.22, clearcoat: 0.6 }),
  rimDark: new THREE.MeshStandardMaterial({ color: 0x1c1d22, metalness: 0.9, roughness: 0.35 }),
  caliper: new THREE.MeshStandardMaterial({ color: 0xff1e6e, roughness: 0.35, metalness: 0.2 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdadde6, metalness: 1, roughness: 0.12 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde8ff, emissiveIntensity: 6, roughness: 0.2 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x400008, emissive: 0xff1030, emissiveIntensity: 5, roughness: 0.25 }),
  tailDim: new THREE.MeshStandardMaterial({ color: 0x2a0006, emissive: 0xff1020, emissiveIntensity: 1.6, roughness: 0.25 }),
  amber: new THREE.MeshStandardMaterial({ color: 0x402000, emissive: 0xff9a1a, emissiveIntensity: 2.5, roughness: 0.3 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xd8dbe2, roughness: 0.4, metalness: 0.1 }),
};
const glowMat = c => new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
function glow(color, s, x, y, z, op = 1) { const m = glowMat(color); m.opacity = op; const sp = new THREE.Sprite(m); sp.scale.set(s, s, 1); sp.position.set(x, y, z); return sp; }

// Extrude a side profile (shape x = forward(+), y = up) across the width, then taper in x.
function profileBody(pts, width, { bevel = 0.07, taper = () => 1, holes = [] } = {}) {
  const sh = new THREE.Shape();
  pts.forEach(([x, y, cmd], i) => {
    if (i === 0) sh.moveTo(x, y);
    else if (cmd === 'arc') sh.absarc(x, y, pts[i][3], pts[i][4], pts[i][5], false);
    else sh.lineTo(x, y);
  });
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(Math.PI / 2); // shape +x (forward) -> -z
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setX(i, x * taper(y, z)); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function wheel(r = 0.35, w = 0.27, sporty = true) {
  const g = new THREE.Group();
  // tyre: lathe of a rounded section
  const sec = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + Math.PI * i / 12; sec.push(new THREE.Vector2(r - 0.07 + Math.cos(a) * 0.075, Math.sin(a) * w / 2)); }
  sec.unshift(new THREE.Vector2(r * 0.68, -w / 2)); sec.push(new THREE.Vector2(r * 0.68, w / 2));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(sec, 36), M.rubber);
  tyre.rotation.z = Math.PI / 2; tyre.castShadow = true; g.add(tyre);
  // rim face + spokes
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.7, w * 0.6, 32), M.rimDark); disc.rotation.z = Math.PI / 2; g.add(disc);
  const face = new THREE.Group(); face.position.x = w * 0.31; g.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, 0.018, 8, 36), M.rim); ring.rotation.y = Math.PI / 2; face.add(ring);
  const n = sporty ? 5 : 6;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new RoundedBoxGeometry(0.03, r * 0.62, sporty ? 0.07 : 0.05, 2, 0.012), M.rim);
    s.position.y = r * 0.33; const piv = new THREE.Group(); piv.rotation.x = i * Math.PI * 2 / n; piv.add(s); face.add(piv);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 16), M.chrome); hub.rotation.z = Math.PI / 2; face.add(hub);
  if (sporty) { const cal = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.16, 0.1, 2, 0.02), M.caliper); cal.position.set(w * 0.12, 0.1, -0.12); g.add(cal); }
  g.userData.spin = face; g.userData.r = r;
  return g;
}

// ---------------- player: "Nightshade" sports coupe ----------------
export function makePlayerCar(env, { color = 0x1b1836, glowCol = 0xff2a8a, rearGlass: rgOn = true } = {}) {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.4, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env || null, envMapIntensity: 1.3 });
  const W = 1.94, R = 0.355, WB = 1.36; // half wheelbase
  // side profile with wheel arches (front = +x)
  const pts = [
    [-2.18, 0.30], [-2.26, 0.52], [-2.22, 0.74], [-2.05, 0.84], [-1.2, 0.88],
    [0.9, 0.83], [1.8, 0.66], [2.22, 0.5], [2.28, 0.38], [2.2, 0.26],
    [WB + 0.47, 0.24], [WB, 0.36, 'arc', 0.47, 0, Math.PI], // front arch (clockwise over the top)
    [-WB + 0.47, 0.24], [-WB, 0.36, 'arc', 0.47, 0, Math.PI],
    [-2.18, 0.24]
  ];
  const geoBody = profileBody(pts.map(p => p), W, {
    bevel: 0.09,
    taper: (y, z) => {
      const top = 1 - 0.13 * smooth(0.55, 0.9, y);           // tumblehome
      const nose = 1 - 0.11 * smooth(1.0, 2.35, -z) * smooth(0.3, 0.8, y); // pinched nose
      const tail = 1 - 0.07 * smooth(1.5, 2.3, z);
      return top * nose * tail;
    }
  });
  const shell = new THREE.Mesh(geoBody, paint); shell.castShadow = true; shell.receiveShadow = true; body.add(shell);
  // greenhouse in paint (pillars, roof) + separate glass panes laid on it
  const ghT = y => 1 - 0.22 * smooth(0.85, 1.15, y);
  const gh = profileBody([[0.98, 0.80], [0.12, 1.14], [-0.6, 1.15], [-1.9, 0.86], [-1.9, 0.8]], 1.5, { bevel: 0.1, taper: ghT });
  const cabin = new THREE.Mesh(gh, paint); cabin.castShadow = true; body.add(cabin);
  const pane = (p0, p1, off, wdt, t0 = 0.04, t1 = 0.04) => { // strip along segment p0->p1, pushed out along its normal
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    const s = Math.sign(ny) || 1, NX = nx * s, NY = ny * s;
    const A = [p0[0] + ux * t0 * l, p0[1] + uy * t0 * l], B = [p1[0] - ux * t1 * l, p1[1] - uy * t1 * l];
    const q = (P, o) => [P[0] + NX * o, P[1] + NY * o];
    return new THREE.Mesh(profileBody([q(A, off), q(B, off), q(B, off + 0.015), q(A, off + 0.015)], wdt, { bevel: 0.006, taper: ghT }), M.glass);
  };
  body.add(pane([0.98, 0.80], [0.12, 1.14], 0.083, 1.34, 0.06, 0.06));
  body.add(pane([-0.6, 1.15], [-1.9, 0.86], 0.083, 1.24, 0.08, 0.1));
  // side windows (DLO) on the tumblehome
  const dlo = [[0.82, 0.87], [0.14, 1.1], [-0.55, 1.11], [-1.5, 0.9], [-1.45, 0.87]].map(([u, v]) => new THREE.Vector2(u, v));
  const tri = THREE.ShapeUtils.triangulateShape(dlo, []);
  for (const sd of [-1, 1]) {
    const pos = []; for (const t of tri) for (const k of (sd > 0 ? t : [t[0], t[2], t[1]])) { const P = dlo[k]; pos.push(sd * (0.75 * ghT(P.y) + 0.006), P.y, -P.x); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    body.add(new THREE.Mesh(g, M.glass));
    // chrome window trim (thin line under the DLO)
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 2.2), M.chrome); tr.position.set(sd * (0.75 * ghT(0.87) + 0.01), 0.865, 0.33); body.add(tr);
  }
  // side skirts + diffuser + splitter (carbon trim)
  for (const s of [-1, 1]) {
    const sk = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.1, 1.7, 2, 0.03), M.trim); sk.position.set(s * 0.93, 0.27, 0); body.add(sk);
    const mir = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.09, 0.13, 3, 0.04), paint); mir.position.set(s * 0.86, 0.95, -0.62); body.add(mir);
    const mg = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.07, 0.1, 2, 0.01), M.glass); mg.position.set(s * 0.86, 0.95, -0.55); body.add(mg);
    // headlight: slanted slim blade + glow
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.05, 0.12, 2, 0.02), M.head);
    hl.position.set(s * 0.6, 0.6, -2.13); hl.rotation.set(0.4, 0, s * 0.12); body.add(hl);
    body.add(glow(0xcfe0ff, 0.9, s * 0.6, 0.6, -2.28, 0.75));
    // side vent
    const vent = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.12, 0.45, 2, 0.02), M.trim); vent.position.set(s * 0.92, 0.55, 0.62); vent.rotation.x = 0.15; body.add(vent);
    // exhaust
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 16, 1, true), M.chrome); ex.rotation.x = Math.PI / 2; ex.position.set(s * 0.45, 0.3, 2.3); body.add(ex);
    // tail glows
    body.add(glow(0xff2040, 0.7, s * 0.7, 0.74, 2.42, 0.85));
  }
  // full-width tail light bar
  const tl = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.06, 0.06, 2, 0.025), M.tail); tl.position.set(0, 0.74, 2.31); body.add(tl);
  const tl2 = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.03, 0.04, 2, 0.012), M.tailDim); tl2.position.set(0, 0.64, 2.34); body.add(tl2);
  // diffuser
  const df = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.12, 0.3, 2, 0.04), M.trim); df.position.set(0, 0.3, 2.2); body.add(df);
  for (let i = -2; i <= 2; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.28), M.trim); f.position.set(i * 0.2, 0.3, 2.26); body.add(f); }
  // front splitter + grille
  const sp = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.05, 0.25, 2, 0.02), M.trim); sp.position.set(0, 0.25, -2.22); body.add(sp);
  const gr = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.12, 0.08, 2, 0.04), M.trim); gr.position.set(0, 0.38, -2.3); body.add(gr);
  // ducktail spoiler
  const spl = profileBody([[-1.8, 0.86], [-2.18, 0.9], [-2.2, 0.86], [-1.8, 0.83]], 1.72, { bevel: 0.03 });
  const spoiler = new THREE.Mesh(spl, paint); spoiler.castShadow = true; body.add(spoiler);
  // plate
  const pl = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.11, 0.02, 2, 0.01), M.plate); pl.position.set(0, 0.48, 2.36); body.add(pl);
  // neon underglow strip
  const ug = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.02, 3.2), new THREE.MeshBasicMaterial({ color: glowCol })); ug.position.set(0, 0.2, 0); body.add(ug);
  // wheels
  const wheels = [];
  for (const [x, z] of [[-0.8, -WB], [0.8, -WB], [-0.8, WB], [0.8, WB]]) {
    const piv = new THREE.Group(); piv.position.set(x, R, z); car.add(piv);
    const w = wheel(R, 0.27, true); if (x < 0) w.rotation.y = Math.PI; piv.add(w); wheels.push({ piv, w, front: z < 0, side: Math.sign(x) });
  }
  // rear glass overlay: faint interior (headrests) + neon reflection streaks so it reads as glass
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.06), new THREE.MeshBasicMaterial({ map: rearGlass(), color: new THREE.Color(1.9, 1.9, 1.9), transparent: true, opacity: 0.95, depthWrite: false }));
  rg.position.set(0, 1.105, 1.272); rg.rotation.x = -Math.atan2(0.976, 0.218); if (rgOn) body.add(rg);
  // nitro flames (hidden until boosting)
  const flames = [-0.45, 0.45].map(x => { const f = glow(0x58d8ff, 0.5, x, 0.3, 2.45, 0); f.material.depthWrite = false; body.add(f); return f; });
  car.userData = { body, wheels, paint, flames, len: 4.5, width: W };
  return car;
}

// ---------------- city bus ----------------
export function makeBus() {
  const bus = new THREE.Group(), body = new THREE.Group(); bus.add(body);
  const L = 11, W = 2.5, H = 3.05;
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xe8ecef, metalness: 0.1, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  const stripe = new THREE.MeshPhysicalMaterial({ color: 0x00a6c8, metalness: 0.2, roughness: 0.35, clearcoat: 0.6 });
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, H - 0.35, L, 4, 0.22), paint); shell.position.y = 0.35 + (H - 0.35) / 2; shell.castShadow = true; shell.receiveShadow = true; body.add(shell);
  // skirt stripe
  const st = new THREE.Mesh(new RoundedBoxGeometry(W + 0.02, 0.32, L - 0.3, 2, 0.08), stripe); st.position.y = 0.95; body.add(st);
  // window band, lit interior seen through
  const interior = new THREE.MeshStandardMaterial({ color: 0x111014, emissive: 0xffc888, emissiveIntensity: 0.32, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const band = new THREE.Mesh(new RoundedBoxGeometry(0.04, 1.0, L - 1.2, 2, 0.02), interior); band.position.set(s * (W / 2 + 0.005), 2.15, 0.2); body.add(band);
    const gl = new THREE.Mesh(new RoundedBoxGeometry(0.03, 1.04, L - 1.16, 2, 0.02), new THREE.MeshPhysicalMaterial({ color: 0x0a0c12, transparent: true, opacity: 0.68, roughness: 0.05, metalness: 0.2, clearcoat: 1 }));
    gl.position.set(s * (W / 2 + 0.03), 2.15, 0.2); body.add(gl);
    for (let i = 0; i < 6; i++) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.04, 0.12), paint); pil.position.set(s * (W / 2 + 0.04), 2.15, -4.4 + i * 1.8); body.add(pil); }
    // rear tail lamps (vertical clusters)
    const t = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.62, 0.06, 2, 0.04), M.tail); t.position.set(s * 1.0, 1.0, L / 2 + 0.01); body.add(t);
    const a = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.16, 0.06, 2, 0.04), M.amber); a.position.set(s * 1.0, 1.42, L / 2 + 0.01); body.add(a);
    body.add(glow(0xff2a2a, 1.1, s * 1.0, 1.0, L / 2 + 0.15, 0.8));
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.16, 0.05, 2, 0.04), M.head); hl.position.set(s * 0.85, 0.8, -L / 2 - 0.01); body.add(hl);
  }
  // rear window + LED route panel
  const rw = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.9, 0.04, 2, 0.06), interior); rw.position.set(0, 2.2, L / 2 + 0.005); body.add(rw);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.22), new THREE.MeshBasicMaterial({ map: ledText('08  DOWNTOWN'), toneMapped: false })); led.position.set(0, 2.82, L / 2 + 0.03); body.add(led);
  const grille = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.55, 0.05, 2, 0.05), M.trim); grille.position.set(0, 1.25, L / 2 + 0.01); body.add(grille);
  for (let i = 0; i < 6; i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.03, 0.02), M.chrome); sl.position.set(0, 1.05 + i * 0.08, L / 2 + 0.045); body.add(sl); }
  const bump = new THREE.Mesh(new RoundedBoxGeometry(W + 0.04, 0.3, 0.25, 2, 0.08), M.trim); bump.position.set(0, 0.5, L / 2); body.add(bump);
  const pl = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.13, 0.02, 2, 0.01), M.plate); pl.position.set(0, 0.55, L / 2 + 0.13); body.add(pl);
  // front windscreen
  const ws = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.4, 0.04, 2, 0.08), M.glass); ws.position.set(0, 2.1, -L / 2 - 0.005); body.add(ws);
  // roof AC unit
  const ac = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.25, 2.6, 3, 0.1), paint); ac.position.set(0, H + 0.1, -1); ac.castShadow = true; body.add(ac);
  const wheels = [];
  for (const [x, z] of [[-1.05, -3.6], [1.05, -3.6], [-1.05, 3.1], [1.05, 3.1]]) {
    const w = wheel(0.5, 0.36, false); w.position.set(x, 0.5, z); if (x < 0) w.rotation.y = Math.PI; bus.add(w); wheels.push(w);
  }
  bus.userData = { body, wheels, len: L, width: W };
  return bus;
}

// ---------------- taxi sedan ----------------
export function makeSedan(color = 0xffc21a, taxi = true) {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const W = 1.82, R = 0.33, WB = 1.4;
  const pts = [
    [-2.25, 0.32], [-2.32, 0.6], [-2.25, 0.86], [-1.5, 0.92], [0.95, 0.9], [2.05, 0.8], [2.32, 0.62], [2.3, 0.3],
    [WB + 0.44, 0.26], [WB, 0.34, 'arc', 0.44, 0, Math.PI],
    [-WB + 0.44, 0.26], [-WB, 0.34, 'arc', 0.44, 0, Math.PI], [-2.25, 0.26]
  ];
  const shell = new THREE.Mesh(profileBody(pts, W, { bevel: 0.08, taper: (y, z) => (1 - 0.08 * smooth(0.6, 0.92, y)) * (1 - 0.05 * smooth(1.8, 2.3, Math.abs(z))) }), paint);
  shell.castShadow = true; shell.receiveShadow = true; body.add(shell);
  const gh = profileBody([[0.9, 0.88], [0.25, 1.4], [-1.0, 1.4], [-1.6, 0.9], [-1.6, 0.86]], 1.62, { bevel: 0.08, taper: (y) => 1 - 0.14 * smooth(0.9, 1.4, y) });
  const glass = new THREE.Mesh(gh, M.glass); glass.castShadow = true; body.add(glass);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.06, 1.18, 3, 0.03), paint); roof.position.set(0, 1.43, 0.37); body.add(roof);
  // TAXI roof sign
  if (taxi) { const box = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.2, 0.22, 2, 0.06), TAXIBOX); box.position.set(0, 1.56, 0.35); body.add(box); }
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.12, 0.06, 2, 0.03), M.head); hl.position.set(s * 0.62, 0.66, -2.28); body.add(hl);
    const t = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.14, 0.06, 2, 0.03), M.tail); t.position.set(s * 0.6, 0.74, 2.26); body.add(t);
    body.add(glow(0xff2a2a, 0.8, s * 0.6, 0.74, 2.36, 0.8));
    const mir = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.1, 0.12, 2, 0.04), M.trim); mir.position.set(s * 0.92, 0.98, -0.75); body.add(mir);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.18), M.chrome); handle.position.set(s * 0.9, 0.82, 0.1); body.add(handle);
  }
  // checker stripe
  const chk = document.createElement('canvas'); chk.width = 256; chk.height = 16; const cg = chk.getContext('2d');
  for (let i = 0; i < 32; i++) { cg.fillStyle = i % 2 ? '#111' : '#f4f4f4'; cg.fillRect(i * 8, 0, 8, 8); cg.fillStyle = i % 2 ? '#f4f4f4' : '#111'; cg.fillRect(i * 8, 8, 8, 8); }
  const ct = new THREE.CanvasTexture(chk); ct.colorSpace = THREE.SRGBColorSpace;
  if (taxi) for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.09), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.4 })); c.position.set(s * 0.915, 0.66, 0); c.rotation.y = s * Math.PI / 2; body.add(c); }
  const bump = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.18, 0.16, 2, 0.06), M.trim); bump.position.set(0, 0.36, 2.28); body.add(bump);
  const bumpF = bump.clone(); bumpF.position.z = -2.32; body.add(bumpF);
  const pl = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.11, 0.02, 2, 0.01), M.plate); pl.position.set(0, 0.52, 2.3); body.add(pl);
  const wheels = [];
  for (const [x, z] of [[-0.78, -WB], [0.78, -WB], [-0.78, WB], [0.78, WB]]) {
    const w = wheel(R, 0.24, false); w.position.set(x, R, z); if (x < 0) w.rotation.y = Math.PI; car.add(w); wheels.push(w);
  }
  car.userData = { body, wheels, len: 4.6, width: W };
  return car;
}

// Merge a vehicle's meshes per material (few draw calls for pooled traffic). Sprites stay as children.
export function bakeModel(src) {
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert(), map = new Map(), out = new THREE.Group(), sprites = [];
  src.traverse(o => {
    if (o.isSprite) { sprites.push(o); return; }
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld.clone().premultiply(inv));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!map.has(o.material)) map.set(o.material, []); map.get(o.material).push(g);
  });
  for (const [m, list] of map) { const mesh = new THREE.Mesh(mergeGeometries(list), m); list.forEach(x => x.dispose()); mesh.castShadow = !m.transparent; mesh.receiveShadow = true; out.add(mesh); }
  for (const sp of sprites) { const c = sp.clone(); sp.updateMatrixWorld(); c.position.setFromMatrixPosition(sp.matrixWorld.clone().premultiply(inv)); out.add(c); }
  out.userData = { ...src.userData };
  return out;
}
