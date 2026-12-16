// Traffic: lane cars (scripted), red-light cross traffic, static closures. Pooled baked meshes.
import * as THREE from 'three';
import { contactShadow } from '../../kit/kit.js';
import { makeBus, makeSedan, bakeModel } from './cars.js';
import { smear, glowDot } from './tex.js';
import { flat, LANES_D } from './track.js';

const SEDAN_COLS = [0xe8e8ec, 0xc8102e, 0x9aa0aa, 0x0f7c8c, 0x34343c, 0x5b2a86];
const smearTex = smear(), glowTex = glowDot();
const smearMat = new THREE.MeshBasicMaterial({ map: smearTex, color: new THREE.Color('#ff2238').multiplyScalar(0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
export const tailSmear = (x, z, w, len, mat = smearMat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z + len / 2); m.renderOrder = 2; return flat(m); };
export { smearMat };

export function makeTraffic(scene) {
  const pools = { bus: [], taxi: [], sedan: [] };
  let nSedan = 0;
  function create(type) {
    const src = type === 'bus' ? makeBus() : type === 'taxi' ? makeSedan(0xffc21a, true) : makeSedan(SEDAN_COLS[nSedan++ % SEDAN_COLS.length], false);
    const m = bakeModel(src); src.traverse(o => o.geometry && o.geometry.dispose());
    const { len, width } = src.userData; m.userData = { type, len, width };
    const cs = contactShadow(width + 0.8, len + 0.9, 0.85); cs.position.y = 0.025; m.add(flat(cs));
    const tx = type === 'bus' ? 1.0 : 0.6, tz = type === 'bus' ? 5.5 : 2.3;
    for (const x of [-tx, tx]) m.add(tailSmear(x, tz, type === 'bus' ? 0.9 : 0.7, type === 'bus' ? 7 : 4.5));
    // hazard lights: blink when you graze them, stay on after a crash
    const hz = new THREE.SpriteMaterial({ map: glowTex, color: 0xffa020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const sp = new THREE.Sprite(hz); sp.scale.set(0.9, 0.9, 1); sp.position.set(x * width * 0.48, type === 'bus' ? 1.45 : 0.75, z * len * 0.5); m.add(sp); }
    m.userData.hz = hz;
    m.visible = false; scene.add(m); return m;
  }
  // pre-warm the pools so nothing is built mid-race
  const warm = { bus: 6, taxi: 7, sedan: 8 };
  for (const t in warm) for (let i = 0; i < warm[t]; i++) pools[t].push({ m: create(t), used: false });
  const take = t => { let p = pools[t].find(x => !x.used); if (!p) { p = { m: create(t), used: false }; pools[t].push(p); } p.used = true; p.m.visible = true; return p; };
  const give = p => { p.used = false; p.m.visible = false; };

  let list = [], P = null;
  const o = {};
  return {
    get list() { return list; },
    load(track, script, vt) {
      this.clear(); P = track.P;
      for (const r of script) {
        const len = r.type === 'bus' ? 11 : 4.6, w = r.type === 'bus' ? 2.5 : 1.85;
        list.push({ type: r.type, s: r.s0, d: LANES_D[r.lane], d0: LANES_D[r.lane], v: vt, vBase: vt, hs: len / 2, hd: w / 2, len, w, p: null, yaw: 0, slide: 0, hit: 0, flash: 0, wob: 0, near: null, bob: Math.random() * 6, emp: 0, off: false });
      }
    },
    clear() { for (const t in pools) pools[t].forEach(give); list = []; },
    // EMP: cars ahead of the player steer out of the player's lane for a few seconds
    emp(playerS, playerD, range = 90) {
      let n = 0;
      for (const c of list) {
        if (c.cross || c.off) continue; const rel = c.s - playerS; if (rel < -4 || rel > range) continue;
        const away = Math.abs(c.d - playerD) < 2.4 ? (playerD > 0.5 ? -1 : playerD < -0.5 ? 1 : (c.d >= playerD ? 1 : -1)) : Math.sign(c.d - playerD);
        c.empD = Math.max(-4.3, Math.min(4.3, playerD + away * 4.4)); c.emp = 3.2; c.flash = 3.2; c.v = c.vBase * 0.75; n++;
      }
      return n;
    },
    // cross platoon at an intersection: cars sweep across the road along the cross street
    addCross(sI, t0, n, gap, speed) {
      for (let k = 0; k < n; k++) {
        const dir = k % 2 ? -1 : 1, type = k % 3 === 1 ? 'taxi' : 'sedan';
        // start so that the car reaches the road centre at t0 + k*gap
        const u = -dir * speed * (t0 + k * gap);
        list.push({ type, cross: { sI, dir, off: dir > 0 ? -1.9 : 1.9 }, s: sI + (dir > 0 ? -1.9 : 1.9), d: u, v: speed, hs: 0.95, hd: 2.3, len: 4.6, w: 1.85, p: null, yaw: 0, slide: 0, hit: 0, flash: 0, wob: 0, near: null, bob: Math.random() * 6 });
      }
    },
    update(dt, playerS, t) {
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i];
        if (c.static) continue;
        if (c.cross) {
          c.d += c.cross.dir * c.v * dt;
          if (c.d * c.cross.dir > 45) { if (c.p) give(c.p); list.splice(i, 1); continue; }
        } else {
          if (c.hit > 0) { c.hit -= dt; c.v += (c.vBase - c.v) * Math.min(1, dt * 0.4); }
          c.s += c.v * dt;
          if (c.emp > 0) { c.emp -= dt; c.d += (c.empD - c.d) * Math.min(1, dt * 3); if (c.emp <= 0) c.v = c.vBase; }
          else if (!c.hit || c.hit <= 0) c.d += (c.d0 - c.d) * Math.min(1, dt * 0.25);
          c.d += c.slide * dt; c.slide *= Math.exp(-3 * dt);
          c.d = Math.max(-4.4, Math.min(4.4, c.d));
          c.off = P.gap(c.s) || P.env(c.s) === 'roof';
        }
        c.yaw *= Math.exp(-1.2 * dt); c.wob *= Math.exp(-4 * dt); c.flash = Math.max(0, c.flash - dt);
        const rel = c.s - playerS, show = rel > -40 && rel < 300 && !c.off;
        if (show && !c.p) c.p = take(c.type);
        else if (!show && c.p) { give(c.p); c.p = null; }
        if (c.p) {
          const m = c.p.m; P.at(c.s, o);
          m.position.set(o.x + o.rx * c.d, o.y + Math.sin(t * 9 + c.bob) * 0.012, o.z + o.rz * c.d);
          let ry = -o.th + c.yaw; if (c.cross) ry += c.cross.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          m.rotation.set(c.cross ? 0 : Math.atan(o.slope), ry, Math.sin(t * 30) * c.wob * 0.04, 'YXZ');
          m.userData.hz.opacity = c.hit > 0 || c.flash > 0 ? (Math.sin(t * 14) > 0 ? 0.95 : 0.1) : 0;
        }
      }
    }
  };
}
