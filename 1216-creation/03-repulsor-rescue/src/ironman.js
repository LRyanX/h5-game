// Iron Man: all geometry built here. Origin at feet, front = +Z, height ~1.93.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { armorPanel, microRough, glow, flameGrad } from './textures.js';

const V2 = THREE.Vector2;
function taper(geo, bot, top, zbot = bot, ztop = top) {
  geo.computeBoundingBox();
  const p = geo.attributes.position, y0 = geo.boundingBox.min.y, h = geo.boundingBox.max.y - y0;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - y0) / h;
    p.setX(i, p.getX(i) * (bot + (top - bot) * t));
    p.setZ(i, p.getZ(i) * (zbot + (ztop - zbot) * t));
  }
  geo.computeVertexNormals();
  return geo;
}
const lathe = (pts, seg = 28, ps = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg, ps, pl);

// Partial lathe (plate following a limb/torso profile). phi=0 is +Z (front).
const shell = (pts, phiC, phiL, dr = 0.006, seg = 12) => lathe(pts.map(([r, y]) => [r + dr, y]), seg, phiC - phiL / 2, phiL);

export function makeArmorMaterials() {
  const panel = armorPanel(), micro = microRough();
  const red = new THREE.MeshPhysicalMaterial({
    color: '#a3141a', metalness: 0.72, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05,
    map: panel, bumpMap: panel, bumpScale: 1.4, roughnessMap: micro
  });
  const redSmall = red.clone(); redSmall.map = redSmall.bumpMap = panel.clone(); redSmall.map.repeat.set(0.45, 0.45); redSmall.bumpMap = redSmall.map;
  const gold = new THREE.MeshPhysicalMaterial({
    color: '#e0aa3e', metalness: 1, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.08,
    map: panel, bumpMap: panel, bumpScale: 1.2, roughnessMap: micro
  });
  const goldPlain = new THREE.MeshPhysicalMaterial({ color: '#e0aa3e', metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.08, roughnessMap: micro });
  const gun = new THREE.MeshPhysicalMaterial({ color: '#3b3f47', metalness: 0.9, roughness: 0.42, roughnessMap: micro });
  const dark = new THREE.MeshStandardMaterial({ color: '#141518', metalness: 0.6, roughness: 0.6 });
  const glowBlue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 1.6, 2.2) });
  const glowEye = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.9, 3.2) });
  const gtex = glow(), ftex = flameGrad();
  const sprite = new THREE.SpriteMaterial({ map: gtex, color: '#6fd8ff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 });
  const flame = new THREE.MeshBasicMaterial({ map: ftex, color: '#59c2ff', opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide });
  const flameCore = new THREE.MeshBasicMaterial({ map: ftex, color: '#e6f8ff', opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide });
  const redFlat = red.clone(); redFlat.clearcoat = 0.35; redFlat.clearcoatRoughness = 0.3; redFlat.roughness = 0.42; redFlat.envMapIntensity = 0.6;
  return { redFlat, red, redSmall, gold, goldPlain, gun, dark, glowBlue, glowEye, sprite, flame, flameCore };
}

export function buildIronMan(M) {
  const root = new THREE.Group();
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const glowSprite = (parent, s, x, y, z, op = 0.9) => {
    const sp = new THREE.Sprite(M.sprite); sp.scale.set(s, s, s); sp.position.set(x, y, z); sp.material = M.sprite; sp.renderOrder = 5; parent.add(sp); return sp;
  };
  // pivot for flight lean sits at the pelvis; upper body lowered 0.13 (legs 15% shorter)
  const HIP = 0.84;
  const lean = new THREE.Group(); lean.position.y = HIP; root.add(lean);
  const body = new THREE.Group(); body.position.y = -HIP; lean.add(body);
  const up = new THREE.Group(); up.position.y = -0.13; body.add(up);

  // ---------- torso (sculpted lathe shells, elliptical) ----------
  const TZ = 0.62;
  const pelv = add(up, lathe([[0.115, 0.9], [0.15, 0.95], [0.168, 1.0], [0.165, 1.05], [0.145, 1.085]], 32), M.red); pelv.scale.z = 0.8;
  add(up, new THREE.TorusGeometry(0.155, 0.018, 10, 40), M.goldPlain, 0, 1.065, 0, Math.PI / 2).scale.set(1, 0.8, 1);
  add(up, shell([[0.155, 0.91], [0.17, 0.97], [0.173, 1.03]], 0, 0.7, 0.008), M.gold).scale.z = 0.8;
  add(up, lathe([[0.13, 1.06], [0.124, 1.13], [0.14, 1.2], [0.16, 1.25]], 28), M.gun).scale.z = 0.68;
  const abProf = y => 0.124 + Math.pow((y - 1.13) / 0.12, 2) * 0.065;
  for (let i = 0; i < 3; i++) {
    const y0 = 1.09 + i * 0.048, y1 = y0 + 0.04;
    const pts = [[abProf(y0) + 0.004, y0], [abProf(y0) + 0.014, y0 + 0.008], [abProf((y0 + y1) / 2) + 0.016, (y0 + y1) / 2], [abProf(y1) + 0.014, y1 - 0.008], [abProf(y1) + 0.004, y1]];
    for (const sd of [-1, 1]) add(up, shell(pts, sd * 0.62, 1.1, 0, 12), M.goldPlain).scale.z = 0.72;
    add(up, shell(pts, Math.PI, 3.0, -0.002, 24), M.red).scale.z = 0.72;
  }
  // chest: wider and deeper, flaring into a heavy shoulder yoke
  const chestProf = [[0.16, 1.22], [0.19, 1.28], [0.226, 1.36], [0.258, 1.44], [0.282, 1.51], [0.285, 1.56], [0.24, 1.61], [0.1, 1.64]];
  add(up, lathe(chestProf, 44), M.red).scale.z = 0.66;
  for (const s of [-1, 1]) {
    add(up, shell([[0.245, 1.40], [0.265, 1.45], [0.286, 1.51], [0.288, 1.56]], s * 0.48, 0.84, 0.009, 14), M.red).scale.z = 0.66;
    add(up, shell([[0.19, 1.29], [0.212, 1.34], [0.228, 1.37]], s * 0.62, 0.6, 0.01, 10), M.gold).scale.z = 0.66;
    add(up, shell([[0.226, 1.36], [0.258, 1.44], [0.282, 1.51], [0.285, 1.56]], s * 1.45, 0.5, 0.008, 8), M.gold).scale.z = 0.66;
  }
  // shoulder/back yoke: trapezoid block, upper back much wider than waist
  const yoke = add(up, taper(new RoundedBoxGeometry(0.66, 0.24, 0.24, 5, 0.1), 0.62, 1.0, 0.8, 1.0), M.red, 0, 1.5, 0.0);
  add(up, new THREE.TorusGeometry(0.095, 0.022, 10, 28), M.goldPlain, 0, 1.615, 0, Math.PI / 2).scale.set(1, 0.8, 1);
  // back: big thruster flaps with glowing vents + gold spine strip
  add(up, shell([[0.21, 1.25], [0.26, 1.4], [0.284, 1.5], [0.286, 1.58]], Math.PI, 0.16, 0.014, 6), M.gold).scale.z = 0.66;
  for (const s of [-1, 1]) {
    const flap = add(up, taper(new RoundedBoxGeometry(0.15, 0.26, 0.04, 3, 0.015), 0.7, 1), M.redFlat, s * 0.12, 1.43, -0.205, 0.22, s * -0.25, s * 0.08);
    add(up, new RoundedBoxGeometry(0.12, 0.06, 0.04, 2, 0.01), M.gun, s * 0.115, 1.29, -0.18, 0.4, s * -0.25, s * 0.08);
    add(up, new RoundedBoxGeometry(0.1, 0.022, 0.02, 2, 0.008), M.glowBlue, s * 0.115, 1.282, -0.205, 0.4, s * -0.25, s * 0.08);
    glowSprite(up, 0.16, s * 0.115, 1.27, -0.23);
  }
  // arc reactor
  const reactor = new THREE.Group(); reactor.position.set(0, 1.45, 0.166); up.add(reactor);
  add(reactor, new THREE.CylinderGeometry(0.072, 0.076, 0.03, 32), M.gun, 0, 0, 0, Math.PI / 2);
  add(reactor, new THREE.TorusGeometry(0.06, 0.011, 12, 40), M.goldPlain, 0, 0, 0.016);
  add(reactor, new THREE.CircleGeometry(0.052, 40), M.glowBlue, 0, 0, 0.017);
  add(reactor, new THREE.TorusGeometry(0.033, 0.005, 8, 10), M.gun, 0, 0, 0.02);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; add(reactor, new THREE.BoxGeometry(0.004, 0.016, 0.004), M.gun, Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.02, 0, 0, a + Math.PI / 2); }
  glowSprite(reactor, 0.4, 0, 0, 0.05);
  const reactorLight = new THREE.PointLight('#6fd8ff', 1.2, 2.0, 2); reactorLight.position.set(0, 0, 0.14); reactor.add(reactorLight);

  // ---------- head ----------
  add(up, new THREE.CylinderGeometry(0.058, 0.07, 0.07, 18), M.gun, 0, 1.635, 0);
  const head = new THREE.Group(); head.position.set(0, 1.63, 0.02); head.scale.setScalar(1.06); up.add(head);
  const prof = [[0.001, 0], [0.05, 0.004], [0.078, 0.026], [0.098, 0.062], [0.112, 0.102], [0.12, 0.142], [0.122, 0.18], [0.116, 0.215], [0.1, 0.245], [0.07, 0.266], [0.03, 0.275], [0.001, 0.277]];
  const HX = 0.86;
  add(head, lathe(prof, 40), M.red).scale.set(HX, 1, 1);
  const rAt = y => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  const zOn = (x, y, off) => { const r = rAt(y) + off, u = x / HX; return Math.sqrt(Math.max(1e-6, r * r - u * u)); };
  // classic faceplate outline: wide forehead, cheekbones, tapering to the chin
  const outline = [[0, 0.236], [0.04, 0.234], [0.07, 0.222], [0.084, 0.196], [0.088, 0.15], [0.084, 0.118], [0.07, 0.08], [0.05, 0.042], [0.028, 0.014], [0, 0.006]];
  const poly = [...outline, ...outline.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const inside = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  {
    const N = 44, pos = [], idx = [], id = {}, x0 = -0.09, y0 = 0.0, st = 0.18 / N, sy = 0.24 / N;
    const vid = (i, j) => { const k = i + ',' + j; if (id[k] === undefined) { const x = x0 + i * st, y = y0 + j * sy; id[k] = pos.length / 3; pos.push(x, y, zOn(x, y, 0.005)); } return id[k]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const cx = x0 + (i + 0.5) * st, cy = y0 + (j + 0.5) * sy;
      if (!inside(cx, cy)) continue;
      const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), d = vid(i, j + 1);
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(head, g, M.goldPlain);
  }
  // red shell lip wrapping around the faceplate edge
  const curveOn = (pts, off) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, zOn(x, y, off))));
  add(head, new THREE.TubeGeometry(curveOn(poly.concat([poly[0]]), 0.006), 120, 0.0055, 8, true), M.red);
  // cheek lines + mouth groove + brow ridge
  for (const sd of [-1, 1]) {
    add(head, new THREE.TubeGeometry(curveOn([[sd * 0.062, 0.128], [sd * 0.056, 0.095], [sd * 0.034, 0.058]], 0.006), 12, 0.0026, 5), M.dark);
    add(head, new THREE.TubeGeometry(curveOn([[sd * 0.02, 0.128], [sd * 0.024, 0.09], [sd * 0.03, 0.06]], 0.0058), 10, 0.0018, 5), M.dark);
  }
  add(head, new THREE.TubeGeometry(curveOn([[-0.03, 0.056], [0, 0.057], [0.03, 0.056]], 0.0062), 10, 0.0028, 5), M.dark);
  // eye slits: bigger, brighter, conformal
  const eyeShape = new THREE.Shape([new V2(-0.032, 0.006), new V2(0.026, 0.013), new V2(0.034, -0.002), new V2(-0.02, -0.01)]);
  const eyeGeo = new THREE.ExtrudeGeometry(eyeShape, { depth: 0.01, bevelEnabled: false });
  for (const sd of [-1, 1]) {
    const ex = sd * 0.04, ey = 0.152;
    const e = add(head, eyeGeo, M.glowEye, ex, ey, zOn(ex, ey, 0.0), 0, sd * 0.42, sd * -0.12);
    e.scale.x = -sd; e.castShadow = false;
    glowSprite(head, 0.1, ex, ey + 0.002, zOn(ex, ey, 0.03));
  }
  for (const sd of [-1, 1]) {
    add(head, new THREE.CylinderGeometry(0.036, 0.04, 0.02, 22), M.gun, sd * 0.1, 0.15, -0.02, 0, 0, Math.PI / 2);
    add(head, new THREE.TorusGeometry(0.03, 0.006, 8, 22), M.goldPlain, sd * 0.111, 0.15, -0.02, 0, Math.PI / 2);
  }

  // ---------- arms (heavy gauntlets) ----------
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.33, 1.53, -0.01); up.add(sh);
    add(sh, new THREE.SphereGeometry(0.08, 20, 14), M.gun);
    const pad = add(sh, new THREE.SphereGeometry(0.15, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), M.red, s * 0.01, 0.02, 0);
    pad.scale.set(1.0, 0.82, 1.0);
    add(sh, new THREE.SphereGeometry(0.153, 28, 6, 0, Math.PI * 2, Math.PI * 0.18, Math.PI * 0.07), M.goldPlain, s * 0.01, 0.02, 0).scale.set(1.0, 0.82, 1.0);
    add(sh, new THREE.TorusGeometry(0.136, 0.01, 8, 32), M.dark, s * 0.01, -0.0, 0, Math.PI / 2);
    const UA = [[0.058, -0.27], [0.065, -0.22], [0.072, -0.11], [0.07, -0.03], [0.062, 0]];
    add(sh, lathe(UA, 24), M.redSmall);
    add(sh, shell(UA.slice(0, 4), s * Math.PI / 2, 0.9, 0.006, 10), M.gold);
    const el = new THREE.Group(); el.position.y = -0.285; sh.add(el);
    add(el, new THREE.SphereGeometry(0.058, 16, 12), M.gun);
    const FA = [[0.074, -0.25], [0.084, -0.2], [0.082, -0.1], [0.068, -0.03], [0.056, 0]];
    add(el, lathe(FA, 26), M.redSmall);
    add(el, new THREE.CylinderGeometry(0.084, 0.08, 0.045, 24), M.goldPlain, 0, -0.232, 0);
    add(el, shell(FA.slice(0, 4), s * Math.PI / 2, 0.9, 0.007, 10), M.gold);
    add(el, shell(FA.slice(1, 4), 0, 0.8, 0.005, 10), M.red);
    const wr = new THREE.Group(); wr.position.y = -0.262; el.add(wr);
    const hand = new THREE.Group(); hand.scale.setScalar(1.12); wr.add(hand);
    add(hand, new RoundedBoxGeometry(0.085, 0.034, 0.1, 3, 0.012), M.red, 0, -0.012, -0.045);
    add(hand, new RoundedBoxGeometry(0.075, 0.012, 0.085, 2, 0.005), M.gun, 0, -0.03, -0.045);
    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.02;
      add(hand, new THREE.CapsuleGeometry(0.0095, 0.045, 4, 8), M.gun, fx, -0.02, -0.12, Math.PI / 2 + 0.25, 0, 0);
      add(hand, new THREE.CapsuleGeometry(0.01, 0.02, 4, 8), M.red, fx, -0.006, -0.11, Math.PI / 2 + 0.25, 0, 0);
    }
    add(hand, new THREE.CapsuleGeometry(0.011, 0.04, 4, 8), M.red, -s * 0.05, -0.02, -0.04, Math.PI / 2, -s * 0.5, 0);
    add(hand, new THREE.TorusGeometry(0.024, 0.005, 8, 24), M.goldPlain, 0, -0.037, -0.045, Math.PI / 2);
    add(hand, new THREE.CircleGeometry(0.021, 24), M.glowBlue, 0, -0.038, -0.045, Math.PI / 2);
    const rp = glowSprite(hand, 0.2, 0, -0.06, -0.045);
    arms.push({ sh, el, wr, hand, rp, s });
  }

  // ---------- legs (15% shorter, heavy calves and boots) ----------
  const legs = [], flames = [];
  const LY = 0.85, sc = pts => pts.map(([r, y]) => [r, y * LY]);
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.11, HIP, 0); body.add(hip);
    add(hip, new THREE.SphereGeometry(0.082, 18, 12), M.gun);
    const TH = sc([[0.07, -0.43], [0.082, -0.36], [0.098, -0.22], [0.106, -0.1], [0.1, -0.02], [0.076, 0.03]]);
    add(hip, lathe(TH, 28), M.redSmall).scale.z = 1.1;
    add(hip, shell(TH.slice(1, 4), s * Math.PI / 2, 0.7, 0.006, 10), M.gold).scale.z = 1.1;
    add(hip, shell(TH.slice(2, 5), 0, 0.9, 0.005, 10), M.red).scale.z = 1.1;
    const kn = new THREE.Group(); kn.position.y = -0.44 * LY; hip.add(kn);
    add(kn, new THREE.SphereGeometry(0.066, 16, 12), M.gun);
    add(kn, new RoundedBoxGeometry(0.095, 0.095, 0.045, 3, 0.016), M.goldPlain, 0, 0.0, 0.062, -0.1);
    const SH = sc([[0.066, -0.41], [0.082, -0.34], [0.096, -0.21], [0.09, -0.09], [0.07, 0]]);
    add(kn, lathe(SH, 28), M.redSmall).scale.z = 1.08;
    add(kn, shell(SH.slice(1, 4), 0, 1.1, 0.006, 12), M.gold).scale.z = 1.08;
    add(kn, new RoundedBoxGeometry(0.09, 0.15, 0.035, 2, 0.012), M.gun, 0, -0.16, -0.09, -0.12);
    add(kn, new RoundedBoxGeometry(0.05, 0.016, 0.02, 2, 0.006), M.glowBlue, 0, -0.235, -0.1, -0.12);
    const an = new THREE.Group(); an.position.y = -0.42 * LY; kn.add(an);
    add(an, new RoundedBoxGeometry(0.16, 0.13, 0.32, 4, 0.045), M.red, 0, -0.06, 0.04);
    add(an, new RoundedBoxGeometry(0.155, 0.028, 0.32, 3, 0.01), M.gun, 0, -0.118, 0.04);
    add(an, new RoundedBoxGeometry(0.11, 0.045, 0.09, 3, 0.016), M.goldPlain, 0, -0.02, 0.145, 0.25);
    add(an, new THREE.CylinderGeometry(0.045, 0.05, 0.02, 20), M.gun, 0, -0.135, 0.0);
    add(an, new THREE.CircleGeometry(0.036, 20), M.glowBlue, 0, -0.146, 0.0, Math.PI / 2);
    const fl = new THREE.Group(); fl.position.set(0, -0.145, 0); an.add(fl);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.5, 18, 1, true), M.flame); cone.rotation.x = Math.PI; cone.position.y = -0.25; fl.add(cone);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.28, 12, 1, true), M.flameCore); core.rotation.x = Math.PI; core.position.y = -0.14; fl.add(core);
    glowSprite(fl, 0.34, 0, -0.04, 0);
    legs.push({ hip, kn, an, s }); flames.push(fl);
  }

  // poses: 'hover' (upright, palms down) / 'fly' (lean forward, arms trailing back)
  function setPose(name) {
    const fly = name === 'fly';
    lean.rotation.x = fly ? 0.52 : 0;
    for (const { sh, el, wr, s } of arms) {
      sh.rotation.set(fly ? -0.85 : 0.12, 0, s * (fly ? 0.38 : 0.24));
      el.rotation.set(fly ? -0.15 : -0.3, 0, -s * 0.06);
      wr.rotation.set(fly ? -0.25 : 0.25, 0, s * -0.15);
    }
    for (const { hip, kn, an, s } of legs) {
      hip.rotation.set(fly ? (s < 0 ? -0.18 : -0.08) : (s < 0 ? 0.08 : -0.06), 0, s * 0.05);
      kn.rotation.x = fly ? (s < 0 ? 0.25 : 0.4) : (s < 0 ? 0.12 : 0.22);
      an.rotation.x = fly ? 0.55 : 0.35;
    }
  }
  setPose('hover');

  root.traverse(o => { if (o.isMesh && (o.material === M.glowBlue || o.material === M.glowEye || o.material === M.flame || o.material === M.flameCore)) { o.castShadow = false; o.receiveShadow = false; } });
  let t = 0;
  const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  // point one arm (palm) at a world target; call every frame while aiming
  function aim(i, target) {
    const A = arms[i];
    A.sh.getWorldPosition(_v); _w.subVectors(target, _v).normalize();
    up.getWorldQuaternion(_q); _w.applyQuaternion(_q.invert());
    A.sh.quaternion.setFromUnitVectors(DOWN, _w);
    A.el.rotation.set(0, 0, 0); A.wr.rotation.set(0, 0, 0);
  }
  function update(dt) {
    t += dt;
    lean.position.y = HIP + Math.sin(t * 2.1) * 0.03;
    for (let i = 0; i < 2; i++) {
      const f = flames[i], k = 1 + Math.sin(t * 37 + i * 2) * 0.08 + Math.sin(t * 23 + i) * 0.06;
      f.scale.set(1, k * flameBoost, 1);
    }
    reactorLight.intensity = 1.1 + Math.sin(t * 5) * 0.1;
  }
  let flameBoost = 1;
  return { root, body, lean, head, arms, legs, flames, reactor, update, setPose, aim, setFlame(b) { flameBoost = b; } };
}
