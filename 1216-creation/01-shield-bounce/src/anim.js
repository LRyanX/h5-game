// Hero poses: blended joint targets + timed throw/catch keyframes.
import * as THREE from 'three';
import { damp, lerp } from '../../kit/kit.js';

// tw: waist twist, ln: lean fwd, r*/l*: right/left shoulder x,z + elbow, kn: knee bend
export const POSES = {
  ready:   { tw: 0.0,  ln: 0.05, rx: -0.55, rz: -0.28, re: -1.2,  lx: -0.12, lz: 0.2,  le: -0.4, kn: 0.08 },
  windup:  { tw: 0.7,  ln: 0.14, rx: -1.15, rz: 0.62,  re: -1.75, lx: 0.25,  lz: 0.4,  le: -0.6, kn: 0.22 },
  release: { tw: -0.5, ln: 0.12, rx: -1.5,  rz: -1.05, re: -0.12, lx: 0.35,  lz: 0.5,  le: -0.7, kn: 0.18 },
  empty:   { tw: -0.1, ln: 0.06, rx: -1.0,  rz: -0.45, re: -0.45, lx: -0.1,  lz: 0.22, le: -0.5, kn: 0.12 },
  impact:  { tw: 0.2,  ln: -0.08, rx: -0.9, rz: -0.3,  re: -1.0,  lx: 0.1,   lz: 0.3,  le: -0.5, kn: 0.25 },
  cheer:   { tw: 0.0,  ln: -0.04, rx: -2.9, rz: -0.25, re: -0.25, lx: -0.1,  lz: 0.35, le: -0.9, kn: 0.04 },
  slump:   { tw: 0.0,  ln: 0.3,  rx: -0.1, rz: -0.12, re: -0.3,  lx: -0.1,  lz: 0.12, le: -0.3, kn: 0.15 }
};
const KEYS = Object.keys(POSES.ready);
export function makeAnimator(hero) {
  const U = hero.userData, cur = { ...POSES.ready };
  let target = POSES.ready, aimK = 0, clip = null, ct = 0, breath = 0;
  const api = {
    set(name) { target = POSES[name]; clip = null; },
    aim(k) { aimK = k; },
    // play a timed clip: list of [time, poseName], holds last
    play(list) { clip = list; ct = 0; },
    update(dt) {
      breath += dt;
      let goal = target;
      if (clip) {
        ct += dt; let i = 0; while (i < clip.length - 1 && ct >= clip[i + 1][0]) i++;
        goal = POSES[clip[i][1]];
        if (i === clip.length - 1 && ct > clip[i][0] + 0.05) { target = goal; clip = null; }
      }
      const k = clip ? 26 : 9;
      for (const key of KEYS) {
        let g = goal[key];
        if (!clip && goal === POSES.ready && aimK > 0) g = lerp(g, POSES.windup[key], aimK);
        cur[key] = damp(cur[key], g, k, dt);
      }
      const b = Math.sin(breath * 2.2) * 0.012;
      U.upper.rotation.set(cur.ln + b, cur.tw, 0);
      U.head.rotation.set(-cur.ln * 0.6, -cur.tw * 0.55, 0);
      U.right.sh.rotation.set(cur.rx, 0, cur.rz); U.right.el.rotation.set(cur.re, 0, 0);
      U.left.sh.rotation.set(cur.lx + b, 0, cur.lz); U.left.el.rotation.set(cur.le, 0, 0);
      for (const [i, L] of U.legs.entries()) {
        const s = i ? 1 : -1;
        L.hip.rotation.set(-cur.kn, 0, 0.06 * s); L.knee.rotation.set(cur.kn * 2, 0, 0); L.ank.rotation.set(-cur.kn, 0, -0.06 * s);
      }
      U.body.position.y = -cur.kn * 0.09 + b * 0.5;
    }
  };
  return api;
}

// where the shield sits when held in the right hand (flat, face up)
const _h = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
export function heldShieldPose(hero, out, q) {
  const U = hero.userData;
  U.right.hand.getWorldPosition(_h); U.right.sh.getWorldPosition(_s);
  let ox = _h.x - _s.x, oz = _h.z - _s.z; const L = Math.hypot(ox, oz) || 1; ox /= L; oz /= L;
  const R = U.shield.userData.R;
  out.set(_h.x + ox * R * 0.88, _h.y - 0.07, _h.z + oz * R * 0.88);
  q.setFromEuler(_e.set(-Math.PI / 2 + 0.12 * oz, 0, 0.12 * ox));
  return out;
}
