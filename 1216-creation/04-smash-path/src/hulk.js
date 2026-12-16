// The hero: a collectible-figure style giant. Each rigid body part is one smooth SDF-blended
// mass (surface nets), with baked crease AO and a skin colour gradient in vertex colours.
// Local frame: faces +Z, feet at y=0, ~2.7 units tall. Rig = nested groups for later animation.
import * as THREE from 'three';
import { clothSet, rnd } from './tex.js';
import { E, B, C, U, S, meshSDF } from './sdf.js';

const col = h => new THREE.Color(h);
const BELLY = col('#486f37'), CHEST = col('#4a6131'), LIMB = col('#35582c'), HEAD = col('#415e2f'), HAND = col('#37592e'), HAIRC = col('#161514');
const tmp = new THREE.Color();
const shade = (c, ao, lift = 0) => tmp.copy(c).multiplyScalar(0.28 + 0.72 * ao + lift).clone();

function mats() {
  const c = clothSet();
  return {
    skin: new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.58, sheen: 0.55, sheenColor: new THREE.Color('#bfe08c'), sheenRoughness: 0.42,
      clearcoat: 0.07, clearcoatRoughness: 0.6
    }),
    hair: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#5a6470'), sheenRoughness: 0.45 }),
    cloth: new THREE.MeshPhysicalMaterial({
      color: '#5a2a8f', map: c.map, bumpMap: c.bump, bumpScale: 1.5, roughness: 0.88,
      sheen: 0.4, sheenColor: new THREE.Color('#a07fd0'), sheenRoughness: 0.8, side: THREE.DoubleSide
    }),
    clothDark: new THREE.MeshStandardMaterial({ color: '#2e1550', roughness: 0.95, side: THREE.DoubleSide }),
    eye: new THREE.MeshPhysicalMaterial({ color: '#e2f2a6', emissive: '#8fc23a', emissiveIntensity: 1.1, roughness: 0.12, clearcoat: 1 }),
    pupil: new THREE.MeshStandardMaterial({ color: '#0b1606', roughness: 0.2 }),
    mouth: new THREE.MeshStandardMaterial({ color: '#170c0a', roughness: 0.9 }),
    teeth: new THREE.MeshPhysicalMaterial({ color: '#cfc5a6', roughness: 0.35, clearcoat: 0.4 })
  };
}

function part(parent, mat, f, min, max, h, colorFn, ao) {
  const m = new THREE.Mesh(meshSDF(f, min, max, h, colorFn, ao), mat);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function prim(parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const SPH = new THREE.SphereGeometry(1, 24, 16);

// Torn shorts: waist barrel plus two leg tubes with deep ragged hems.
function shorts(parent, M) {
  const g = new THREE.Group(); parent.add(g);
  const prof = [[0.41, 0.15], [0.455, 0.08], [0.48, 0.0], [0.48, -0.10], [0.46, -0.17]].map(([r, y]) => new THREE.Vector2(r, y));
  const seat = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), M.cloth);
  seat.scale.set(1, 1, 0.76); seat.castShadow = seat.receiveShadow = true; g.add(seat);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.026, 8, 44), M.clothDark);
  band.rotation.x = Math.PI / 2; band.scale.set(1, 0.76, 1); band.position.y = 0.13; g.add(band);
  for (const s of [-1, 1]) {
    const geo = new THREE.CylinderGeometry(0.265, 0.31, 0.36, 30, 4, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < -0.17) {
        const a = Math.atan2(pos.getZ(i), pos.getX(i));
        const tear = Math.max(0, Math.sin(a * 3 + s * 1.7)) * 0.13 + Math.abs(Math.sin(a * 7.3 + s)) * 0.05 + rnd() * 0.03;
        pos.setY(i, y + tear);
        pos.setX(i, pos.getX(i) * (1.03 + rnd() * 0.04)); pos.setZ(i, pos.getZ(i) * (1.03 + rnd() * 0.04));
      }
    }
    geo.computeVertexNormals();
    const leg = new THREE.Mesh(geo, M.cloth);
    leg.position.set(s * 0.25, -0.27, 0.0); leg.rotation.z = s * 0.1; leg.castShadow = leg.receiveShadow = true; g.add(leg);
  }
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.22, 0.02), M.clothDark);
  seam.position.set(0, -0.05, 0.362); seam.rotation.x = -0.15; g.add(seam);
}

export function makeHulk() {
  const M = mats();
  const root = new THREE.Group();
  const rig = {};
  const limbCol = (x, y, z, ao) => shade(LIMB, ao);
  const hips = new THREE.Group(); hips.position.y = 1.14; root.add(hips); rig.hips = hips;
  part(hips, M.skin, E(0, 0, 0, 0.42, 0.25, 0.31), [-0.5, -0.32, -0.38], [0.5, 0.32, 0.38], 0.04, limbCol, 0);
  shorts(hips, M);

  // ---------- legs ----------
  rig.legs = [];
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(s * 0.26, -0.08, 0); thigh.rotation.set(-0.05, 0, s * 0.1); hips.add(thigh);
    part(thigh, M.skin, U(0.1,
      C([0, 0.05, 0], [0, -0.54, 0], 0.25, 0.16),
      E(s * 0.02, -0.25, 0.09, 0.17, 0.27, 0.13),
      E(-s * 0.09, -0.43, 0.07, 0.11, 0.13, 0.1),
      E(s * 0.12, -0.28, -0.02, 0.11, 0.25, 0.13)
    ), [-0.35, -0.75, -0.3], [0.35, 0.32, 0.3], 0.02, (x, y, z, ao) => shade(LIMB, y > -0.25 ? Math.max(ao, 0.85) : ao));
    const shin = new THREE.Group(); shin.position.set(0, -0.54, 0); shin.rotation.set(0.08, 0, -s * 0.07); thigh.add(shin);
    part(shin, M.skin, U(0.08,
      E(0, -0.01, 0.03, 0.15, 0.13, 0.14),
      C([0, 0, 0], [0, -0.46, 0], 0.16, 0.095),
      E(0, -0.15, -0.065, 0.14, 0.19, 0.13),
      E(s * 0.03, -0.14, 0.05, 0.09, 0.17, 0.08)
    ), [-0.25, -0.6, -0.25], [0.25, 0.18, 0.25], 0.018, limbCol);
    const foot = new THREE.Group(); foot.position.set(0, -0.46, 0); foot.rotation.x = -0.03; shin.add(foot);
    part(foot, M.skin, U(0.05,
      B(0, -0.05, 0.1, 0.125, 0.07, 0.21, 0.065),
      E(0, -0.03, -0.07, 0.1, 0.08, 0.1),
      C([0, 0.06, 0], [0, -0.04, 0.04], 0.1, 0.11),
      B(-s * 0.035, -0.075, 0.29, 0.1, 0.045, 0.06, 0.04)
    ), [-0.2, -0.16, -0.22], [0.2, 0.14, 0.42], 0.014, (x, y, z, ao) => shade(HAND, ao));
    rig.legs.push({ thigh, shin, foot });
  }

  // ---------- torso: one continuous mass incl. shoulders/deltoids/neck ----------
  const torso = new THREE.Group(); torso.position.y = 0.1; torso.rotation.x = 0.16; hips.add(torso); rig.torso = torso;
  const torsoF = S(0.035,
    U(0.055,
      E(0, 0.16, 0.03, 0.36, 0.32, 0.27),                  // abdomen
      E(0, 0.6, -0.02, 0.55, 0.42, 0.38),                  // rib cage
      E(0, 0.64, -0.16, 0.52, 0.4, 0.3),                   // upper back
      E(-0.21, 0.67, 0.25, 0.3, 0.22, 0.16, [0.15, 0, -0.2]), // pecs (proud of the rib cage)
      E(0.21, 0.67, 0.25, 0.3, 0.22, 0.16, [0.15, 0, 0.2]),
      E(0, 0.2, 0.17, 0.2, 0.2, 0.16),                     // abdominal wall
      E(-0.45, 0.5, -0.06, 0.2, 0.34, 0.25, [0, 0, 0.3]),  // lats
      E(0.45, 0.5, -0.06, 0.2, 0.34, 0.25, [0, 0, -0.3]),
      E(-0.28, 0.18, 0.04, 0.14, 0.22, 0.2),               // obliques
      E(0.28, 0.18, 0.04, 0.14, 0.22, 0.2),
      E(0, 0.93, -0.08, 0.42, 0.24, 0.28),                 // traps
      E(-0.32, 0.88, -0.06, 0.26, 0.2, 0.26, [0, 0, 0.5]),
      E(0.32, 0.88, -0.06, 0.26, 0.2, 0.26, [0, 0, -0.5]),
      C([0, 0.95, 0], [0, 1.2, 0.07], 0.2, 0.18),          // neck
      E(-0.69, 0.75, -0.02, 0.25, 0.32, 0.27, [0, 0, -0.3]), // deltoids
      E(0.69, 0.75, -0.02, 0.25, 0.32, 0.27, [0, 0, 0.3])
    ),
    C([0, -0.02, 0.33], [0, 0.42, 0.32], 0.022),           // linea alba (soft)
    C([0, 0.56, 0.38], [0, 0.82, 0.37], 0.026),            // sternum valley
    C([-0.16, 0.26, 0.305], [0.16, 0.26, 0.305], 0.016)    // one soft ab line
  );
  part(torso, M.skin, torsoF, [-1.0, -0.22, -0.52], [1.0, 1.28, 0.56], 0.02,
    (x, y, z, ao) => { const t = THREE.MathUtils.clamp((y - 0.05) / 0.95, 0, 1); return shade(tmp.copy(BELLY).lerp(CHEST, t).clone(), ao); }, 1.4);

  // ---------- head ----------
  const head = new THREE.Group(); head.position.set(0, 1.15, 0.14); head.rotation.x = -0.14; head.scale.setScalar(1.26); torso.add(head); rig.head = head;
  const headF = S(0.018,
    U(0.035,
      E(0, 0.07, -0.03, 0.165, 0.175, 0.19),                                  // cranium
      B(0, -0.08, 0.05, 0.175, 0.105, 0.13, 0.06),                            // wide square jaw
      E(-0.135, -0.06, 0.02, 0.06, 0.09, 0.08), E(0.135, -0.06, 0.02, 0.06, 0.09, 0.08), // masseters
      B(0, -0.13, 0.12, 0.085, 0.05, 0.06, 0.04),                             // chin
      C([-0.155, 0.085, 0.135], [0, 0.045, 0.205], 0.05, 0.048),              // ONE heavy brow ridge, pressed down in a V
      C([0.155, 0.085, 0.135], [0, 0.045, 0.205], 0.05, 0.048),
      E(0, 0.1, 0.15, 0.13, 0.05, 0.06),                                      // forehead bulk behind the brow
      E(-0.1, -0.005, 0.125, 0.07, 0.048, 0.06), E(0.1, -0.005, 0.125, 0.07, 0.048, 0.06), // cheekbones
      C([0, 0.03, 0.205], [0, -0.035, 0.228], 0.03, 0.05),                    // broad nose
      E(-0.04, -0.04, 0.2, 0.034, 0.026, 0.03), E(0.04, -0.04, 0.2, 0.034, 0.026, 0.03),
      E(0, -0.072, 0.19, 0.085, 0.028, 0.032),                                // snarling upper lip
      E(0, -0.128, 0.175, 0.075, 0.022, 0.03),                                // lower lip
      E(-0.165, 0.0, -0.02, 0.03, 0.055, 0.04), E(0.165, 0.0, -0.02, 0.03, 0.055, 0.04) // ears
    ),
    E(-0.066, 0.012, 0.165, 0.04, 0.022, 0.04), E(0.066, 0.012, 0.165, 0.04, 0.022, 0.04), // deep-set sockets
    C([-0.013, 0.03, 0.252], [-0.009, 0.09, 0.236], 0.011), C([0.013, 0.03, 0.252], [0.009, 0.09, 0.236], 0.011), // frown furrows splitting the brow
    B(0, -0.1, 0.205, 0.072, 0.017, 0.05, 0.012),                             // wide snarl slot
    E(-0.074, -0.114, 0.19, 0.016, 0.022, 0.03), E(0.074, -0.114, 0.19, 0.016, 0.022, 0.03) // corners pulled down
  );
  part(head, M.skin, headF, [-0.24, -0.22, -0.26], [0.24, 0.3, 0.28], 0.0075,
    (x, y, z, ao) => shade(HEAD, y > 0.0 && y < 0.13 && z > 0.13 ? ao * 0.78 : ao), 1.8); // darker brow band
  for (const s of [-1, 1]) {
    const ey = prim(head, SPH, M.eye, s * 0.064, 0.009, 0.16, 0.021, 0.009, 0.011); ey.rotation.z = s * 0.25;
    prim(head, SPH, M.pupil, s * 0.058, 0.007, 0.167, 0.0075, 0.0065, 0.003);
  }
  // clenched teeth inside the snarl
  prim(head, new THREE.BoxGeometry(0.15, 0.045, 0.04), M.mouth, 0, -0.1, 0.168);
  const tg = new THREE.BoxGeometry(0.017, 0.015, 0.012);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.021;
    prim(head, tg, M.teeth, x, -0.0915, 0.196 - x * x * 3);
    prim(head, tg, M.teeth, x, -0.1085, 0.194 - x * x * 3);
  }
  // hair: one shaggy mass with a few big, clear tufts
  const hairF = U(0.05,
    E(0, 0.13, -0.05, 0.19, 0.14, 0.205),
    E(0, 0.03, -0.13, 0.175, 0.15, 0.115),
    C([-0.08, 0.2, 0.1], [-0.11, 0.135, 0.19], 0.05, 0.022),   // fringe locks over the brow
    C([0.0, 0.21, 0.11], [0.02, 0.14, 0.2], 0.05, 0.022),
    C([0.08, 0.2, 0.1], [0.12, 0.13, 0.18], 0.048, 0.022),
    C([-0.06, 0.26, 0.0], [-0.1, 0.21, -0.2], 0.06, 0.03),     // top locks swept back
    C([0.07, 0.26, -0.01], [0.12, 0.2, -0.2], 0.06, 0.03),
    C([0.02, 0.27, -0.03], [0.06, 0.33, -0.1], 0.05, 0.028),   // one unruly lock up
    C([-0.16, 0.18, 0.03], [-0.22, 0.06, -0.06], 0.05, 0.026), // sides
    C([0.16, 0.18, 0.03], [0.22, 0.06, -0.07], 0.05, 0.026),
    C([-0.08, 0.14, -0.2], [-0.11, -0.02, -0.27], 0.055, 0.028), // back
    C([0.08, 0.14, -0.2], [0.11, -0.02, -0.27], 0.055, 0.028)
  );
  part(head, M.hair, S(0.02, hairF, E(0, 0.0, 0.16, 0.17, 0.11, 0.08)), [-0.32, -0.12, -0.36], [0.32, 0.38, 0.3], 0.009,
    (x, y, z, ao) => shade(HAIRC, ao, 0.05), 1.2);

  // ---------- arms ----------
  rig.arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.64, 0.8, -0.03); torso.add(sh);
    const up = new THREE.Group(); up.rotation.set(-0.12, 0, s * 0.34); sh.add(up);
    part(up, M.skin, U(0.09,
      C([0, 0, 0], [0, -0.58, 0], 0.2, 0.16),
      E(0, -0.3, 0.1, 0.16, 0.22, 0.15),
      E(0, -0.26, -0.08, 0.15, 0.24, 0.15)
    ), [-0.3, -0.8, -0.3], [0.3, 0.24, 0.3], 0.02, limbCol);
    const fore = new THREE.Group(); fore.position.y = -0.58; fore.rotation.set(-0.42, 0, -s * 0.14); up.add(fore);
    part(fore, M.skin, U(0.09,
      E(0, 0, -0.02, 0.155, 0.14, 0.15),
      C([0, 0, 0], [0, -0.5, 0], 0.21, 0.135),
      E(s * 0.05, -0.13, 0.05, 0.14, 0.2, 0.13),
      E(-s * 0.05, -0.15, -0.03, 0.13, 0.18, 0.13)
    ), [-0.32, -0.7, -0.3], [0.32, 0.2, 0.3], 0.018, limbCol);
    const hand = new THREE.Group(); hand.position.y = -0.5; hand.rotation.y = s * 0.25; fore.add(hand);
    // big heavy fist: palm block + one knuckle block + folded fingers + thumb
    part(hand, M.skin, U(0.03,
      C([0, 0.06, 0], [0, -0.06, 0], 0.135, 0.15),
      B(0, -0.14, 0.0, 0.175, 0.15, 0.165, 0.07),
      B(0, -0.15, 0.125, 0.172, 0.07, 0.065, 0.05),
      B(0, -0.265, 0.065, 0.165, 0.055, 0.095, 0.045),
      C([-s * 0.155, -0.09, 0.04], [-s * 0.085, -0.25, 0.16], 0.065, 0.052)
    ), [-0.28, -0.38, -0.25], [0.28, 0.16, 0.28], 0.013, (x, y, z, ao) => shade(HAND, ao));
    rig.arms.push({ sh, up, fore, hand });
  }
  root.userData.rig = rig;
  return root;
}
