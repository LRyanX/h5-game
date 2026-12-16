// Pooled impact effects: concrete chunks (physics), dust puffs, shock rings. Fixed pools, no per-frame allocation.
import * as THREE from 'three';
import { puffTex, rnd, rr } from './tex.js';

export function makeFX(scene, M) {
  const CH = new THREE.DodecahedronGeometry(1, 0);
  const chunks = [];
  const mats = [M.slab, M.old, M.col];
  for (let i = 0; i < 90; i++) {
    const m = new THREE.Mesh(CH, mats[i % 3]); m.visible = false; m.castShadow = true; scene.add(m);
    chunks.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0, floor: -99 });
  }
  const dustTex = puffTex(false);
  const dust = [];
  for (let i = 0; i < 56; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: '#cdbba4', transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s); dust.push({ s, v: new THREE.Vector3(), life: 0, max: 1, size: 1, grow: 1 });
  }
  const RG = new THREE.RingGeometry(0.7, 1, 40);
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(RG, new THREE.MeshBasicMaterial({ color: '#e8d6bc', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); rings.push({ m, life: 0, max: 0.6, r: 4 });
  }
  let ci = 0, di = 0, ri = 0;
  return {
    chunks(pos, n, { dir = null, speed = 6, size = 0.18, up = 5, floor = -99, spread = 0.6 } = {}) {
      for (let k = 0; k < n; k++) {
        const c = chunks[ci = (ci + 1) % chunks.length];
        c.m.visible = true; c.m.position.set(pos.x + rr(-spread, spread), pos.y + rr(-spread, spread), pos.z + rr(-spread, spread));
        const s = size * rr(0.5, 1.4); c.m.scale.set(s, s * rr(0.6, 1), s * rr(0.8, 1.3));
        c.v.set(rr(-1, 1), rr(0.3, 1), rr(-1, 1)).normalize().multiplyScalar(speed * rr(0.4, 1));
        if (dir) c.v.addScaledVector(dir, speed * 0.8);
        c.v.y += up * rr(0.5, 1);
        c.w.set(rr(-8, 8), rr(-8, 8), rr(-8, 8)); c.life = rr(1.6, 2.6); c.floor = floor;
      }
    },
    dust(pos, n, { radius = 1, size = 2.2, rise = 1.2, life = 1.6, out = 2.5, color = null } = {}) {
      for (let k = 0; k < n; k++) {
        const d = dust[di = (di + 1) % dust.length];
        d.s.visible = true; d.s.position.set(pos.x + rr(-radius, radius), pos.y + rr(0, 0.4), pos.z + rr(-radius, radius));
        const a = rnd() * 6.28; d.v.set(Math.cos(a) * out * rr(0.3, 1), rise * rr(0.4, 1), Math.sin(a) * out * rr(0.3, 1));
        d.life = d.max = life * rr(0.7, 1.2); d.size = size * rr(0.7, 1.3); d.grow = rr(1.4, 2.4);
        d.s.material.rotation = rnd() * 6; if (color) d.s.material.color.set(color); else d.s.material.color.set('#cdbba4');
      }
    },
    ring(pos, r = 4) {
      const g = rings[ri = (ri + 1) % rings.length];
      g.m.visible = true; g.m.position.set(pos.x, pos.y + 0.06, pos.z); g.life = g.max; g.r = r;
    },
    update(dt) {
      for (const c of chunks) {
        if (!c.m.visible) continue;
        c.life -= dt; c.v.y -= 22 * dt;
        c.m.position.addScaledVector(c.v, dt);
        c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt;
        if (c.m.position.y < c.floor) { c.m.position.y = c.floor; c.v.y *= -0.3; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.6); }
        if (c.life <= 0) c.m.visible = false;
      }
      for (const d of dust) {
        if (!d.s.visible) continue;
        d.life -= dt; const t = 1 - d.life / d.max;
        d.s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(1 - 1.6 * dt);
        const sc = d.size * (1 + t * d.grow); d.s.scale.set(sc, sc, 1);
        d.s.material.opacity = Math.min(1, t * 6) * (1 - t) * 0.75;
        if (d.life <= 0) d.s.visible = false;
      }
      for (const g of rings) {
        if (!g.m.visible) continue;
        g.life -= dt; const t = 1 - g.life / g.max;
        const s = 0.5 + t * g.r; g.m.scale.set(s, s, s); g.m.material.opacity = (1 - t) * 0.55;
        if (g.life <= 0) g.m.visible = false;
      }
    },
    clear() { chunks.forEach(c => (c.m.visible = false)); dust.forEach(d => (d.s.visible = false)); rings.forEach(g => (g.m.visible = false)); }
  };
}
