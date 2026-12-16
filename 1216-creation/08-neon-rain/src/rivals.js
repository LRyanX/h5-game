// Rival racers (stay on the main road, dodge traffic, rubber-banded to the player) and the police cruiser.
import * as THREE from 'three';
import { contactShadow } from '../../kit/kit.js';
import { makePlayerCar, makeSedan, bakeModel } from './cars.js';
import { flat, LANES_D, lightSprite } from './track.js';
import { tailSmear } from './traffic.js';
import { VP, VN } from './levels.js';

export const RIVALS = [
  { name: 'VOLT', color: 0x1a8fd0, glow: 0x35d6ff, css: '#35d6ff' },
  { name: 'ROSE', color: 0xb01848, glow: 0xff2a8a, css: '#ff5aa0' },
  { name: 'JADE', color: 0x1f9a6a, glow: 0x50ffb0, css: '#50ffb0' }
];
const CAR_HS = 2.25, CAR_HD = 0.97;

export function makeRivals(scene, env) {
  const meshes = RIVALS.map(r => {
    const src = makePlayerCar(env, { color: r.color, glowCol: r.glow });
    const m = bakeModel(src); src.traverse(o => o.geometry && o.geometry.dispose());
    const cs = contactShadow(2.6, 5.2, 0.8); cs.position.y = 0.025; m.add(flat(cs));
    for (const x of [-0.65, 0.65]) m.add(tailSmear(x, 2.35, 0.6, 4));
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: lightSprite(), color: 0x58d8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    fl.scale.set(1.2, 0.8, 1); fl.position.set(0, 0.35, 2.6); m.add(fl); m.userData.flame = fl;
    m.visible = false; scene.add(m); return m;
  });
  // police cruiser with a flashing light bar
  const psrc = makeSedan(0x15161c, false), cop = bakeModel(psrc); psrc.traverse(o => o.geometry && o.geometry.dispose());
  { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0x111111 })); bar.position.set(0, 1.52, 0.3); cop.add(bar);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.34, 2.0), new THREE.MeshStandardMaterial({ color: 0xe8eaf0, roughness: 0.4 })); door.position.set(0, 0.62, 0.1); cop.add(door);
    const cs = contactShadow(2.6, 5.2, 0.8); cs.position.y = 0.025; cop.add(flat(cs)); }
  const sir = [0xff2030, 0x2060ff].map((c, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lightSprite(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(2.2, 2.2, 1); sp.position.set(i ? 0.4 : -0.4, 1.62, 0.3); cop.add(sp); return sp; });
  const copLight = new THREE.PointLight(0xff2030, 0, 22, 1.6); copLight.position.set(0, 2, 0); cop.add(copLight);
  cop.visible = false; scene.add(cop);

  let list = [], P = null, track = null, copS = null;
  const o = {};
  const api = {
    get list() { return list; }, get cop() { return copS; },
    load(tr, skills, copDef) {
      track = tr; P = tr.P; list = []; copS = null;
      meshes.forEach(m => (m.visible = false)); cop.visible = false;
      (skills || []).forEach((k, i) => {
        list.push({ i, name: RIVALS[i].name, css: RIVALS[i].css, s: [26, 18, 34][i], d: LANES_D[[0, 2, 1][i]], dT: LANES_D[[0, 2, 1][i]], v: 0, skill: k, boost: 0, cool: 3 + i * 2.5, done: false, t: 0, hs: CAR_HS, hd: CAR_HD, bump: 0, y: 0, m: meshes[i] });
        meshes[i].visible = true;
      });
      if (copDef) { copS = { s: 10 - copDef.lead, v: 0, k: copDef.k, emp: 0, d: 0, hs: CAR_HS, hd: CAR_HD }; cop.visible = true; }
    },
    clear() { list = []; copS = null; meshes.forEach(m => (m.visible = false)); cop.visible = false; },
    // ctx: {go, playerP, playerD, playerOnMain, traffic, dt, elapsed, finish}
    update(dt, ctx) {
      for (const r of list) {
        if (r.done) { r.v *= Math.exp(-1.2 * dt); r.s += r.v * dt; place(r); continue; }
        if (!ctx.go) { place(r); continue; }
        const gap = r.s - ctx.playerP;
        const rub = gap > 0 ? Math.max(0.95, 1 - gap / 1400) : Math.min(1.12, 1 - gap / 700);
        r.cool -= dt; if (r.cool <= 0 && r.boost <= 0 && Math.abs(P.k(r.s + 30)) < 1 / 140) { r.boost = 1.2 + Math.random() * 1.2; r.cool = 6 + Math.random() * 6; }
        r.boost -= dt;
        let vt = (r.boost > 0 ? VN * 0.9 : VP * r.skill) * rub;
        const env = P.env(r.s); if (env === 'garage') vt = Math.min(vt, VP * 1.02);
        // traffic + obstacle avoidance: pick the lane with the most room
        const look = 34 + r.v * 0.6, room = [99, 99, 99];
        const blockers = ctx.traffic.filter(c => !c.cross && !c.off && c.s - r.s > -3 && c.s - r.s < look);
        for (const c of blockers) for (let l = 0; l < 3; l++) if (Math.abs(c.d - LANES_D[l]) < 2.2) room[l] = Math.min(room[l], c.s - c.hs - r.s - r.hs);
        for (const ob of track.obstacles) if (ob.rd === 0 && ob.s - r.s > -3 && ob.s - r.s < look) for (let l = 0; l < 3; l++) if (Math.abs(ob.d - LANES_D[l]) < ob.hd + 1.1) room[l] = Math.min(room[l], ob.s - ob.hs - r.s - r.hs);
        const cur = nearest(r.dT);
        let best = cur; for (const l of [cur - 1, cur + 1]) if (l >= 0 && l <= 2 && room[l] > room[best] + 6) best = l;
        if (room[cur] > 26) best = cur;
        r.dT = LANES_D[best];
        if (room[best] < 14) { const lead = blockers.find(c => Math.abs(c.d - r.dT) < 2.2 && c.s > r.s); if (lead) vt = Math.min(vt, lead.v + 1); }
        r.v += (vt - r.v) * Math.min(1, dt * (r.boost > 0 ? 1.6 : 0.8));
        r.d += (r.dT - r.d) * Math.min(1, dt * 4);
        r.d += r.bump * dt; r.bump *= Math.exp(-4 * dt);
        r.s += r.v * dt;
        // contact with traffic: slows the rival down, knocks the car
        for (const c of blockers) if (Math.abs(c.s - r.s) < c.hs + r.hs && Math.abs(c.d - r.d) < c.hd + r.hd) { r.v *= 0.55; c.hit = 1.5; c.flash = 2; c.slide = Math.sign(c.d - r.d || 1) * 2; r.s = c.s - c.hs - r.hs - 0.2; }
        if (r.s >= ctx.finish && !r.done) { r.done = true; r.t = ctx.elapsed; }
        place(r);
      }
      if (copS) {
        if (ctx.go) {
          copS.emp -= dt;
          const vt = copS.emp > 0 ? VP * 0.55 : VP * copS.k * (ctx.playerP - copS.s > 160 ? 1.06 : 1);
          copS.v += (vt - copS.v) * Math.min(1, dt * 1.2); copS.s += copS.v * dt;
          copS.d += ((ctx.playerOnMain ? ctx.playerD : 0) - copS.d) * Math.min(1, dt * 1.5);
        }
        P.at(copS.s, o); const y = P.gap(copS.s) ? o.y : o.y;
        cop.position.set(o.x + o.rx * copS.d, y, o.z + o.rz * copS.d); cop.rotation.set(Math.atan(o.slope), -o.th, 0, 'YXZ');
        const t = ctx.elapsed; sir[0].material.opacity = Math.sin(t * 14) > 0 ? 1 : 0.1; sir[1].material.opacity = Math.sin(t * 14) > 0 ? 0.1 : 1;
        copLight.color.set(Math.sin(t * 14) > 0 ? 0xff2030 : 0x2060ff); copLight.intensity = 18;
      }
    },
    rank(playerP) { let n = 1; for (const r of list) if (r.done || r.s > playerP) n++; return n; },
    finishedCount() { return list.filter(r => r.done).length; }
  };
  function nearest(d) { let b = 0; for (let i = 1; i < 3; i++) if (Math.abs(LANES_D[i] - d) < Math.abs(LANES_D[b] - d)) b = i; return b; }
  function place(r) {
    P.at(r.s, o); let y = o.y;
    if (P.gap(r.s)) { let a = Math.floor(r.s); while (a > 0 && P.gap(a)) a--; let b = Math.ceil(r.s); while (b < P.n - 2 && P.gap(b)) b++; const u = (r.s - a) / (b - a); y = P.y(a) + (P.y(b) - P.y(a)) * u + 7 * u * (1 - u); }
    r.y = y;
    r.m.position.set(o.x + o.rx * r.d, y, o.z + o.rz * r.d);
    r.m.rotation.set(Math.atan(o.slope), -o.th + (r.dT - r.d) * -0.05, 0, 'YXZ');
    r.m.userData.flame.material.opacity = r.boost > 0 ? 0.9 : 0;
  }
  return api;
}
