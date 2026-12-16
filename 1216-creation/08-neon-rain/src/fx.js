// Small pooled effects: sparks, wheel spray / tyre smoke, glass debris, nitro speed lines.
import * as THREE from 'three';
import { glowDot } from './tex.js';

const dot = glowDot();
export function makeFx(scene, camera) {
  // ---- sprite particles (sparks additive, mist normal) ----
  function pool(n, blending, baseColor) {
    const items = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: dot, color: baseColor, blending, transparent: true, depthWrite: false, opacity: 0 });
      const sp = new THREE.Sprite(m); sp.visible = false; scene.add(sp);
      items.push({ sp, v: new THREE.Vector3(), life: 0, max: 1, size: 1, grow: 0, g: 0 });
    }
    let k = 0;
    return {
      emit(pos, vel, { life = 0.5, size = 0.2, grow = 0, g = -9, color = null, op = 1 } = {}) {
        const p = items[k = (k + 1) % n]; p.sp.position.copy(pos); p.v.copy(vel); p.life = p.max = life; p.size = size; p.grow = grow; p.g = g; p.op = op;
        if (color) p.sp.material.color.set(color); p.sp.visible = true;
      },
      update(dt) {
        for (const p of items) {
          if (p.life <= 0) continue;
          p.life -= dt; if (p.life <= 0) { p.sp.visible = false; continue; }
          p.v.y += p.g * dt; p.sp.position.addScaledVector(p.v, dt);
          if (p.sp.position.y < 0.03) { p.sp.position.y = 0.03; p.v.y *= -0.3; }
          const f = p.life / p.max, s = p.size + p.grow * (1 - f);
          p.sp.scale.set(s, s, 1); p.sp.material.opacity = p.op * Math.min(1, f * 2);
        }
      },
      clear() { items.forEach(p => { p.life = 0; p.sp.visible = false; }); }
    };
  }
  const sparks = pool(70, THREE.AdditiveBlending, 0xffc070);
  const mist = pool(90, THREE.NormalBlending, 0xb8c0d8);
  // ---- glass / plastic debris ----
  const shardG = new THREE.BoxGeometry(0.09, 0.02, 0.07), shardM = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, metalness: 0.3, roughness: 0.1, transparent: true, opacity: 0.85 });
  const shards = Array.from({ length: 28 }, () => { const m = new THREE.Mesh(shardG, shardM); m.visible = false; scene.add(m); return { m, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0 }; });
  let sk = 0;
  // ---- speed lines (camera space) ----
  const lineG = new THREE.PlaneGeometry(0.006, 0.9), lineM = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
  const lines = new THREE.InstancedMesh(lineG, lineM, 46); lines.frustumCulled = false; lines.renderOrder = 10; camera.add(lines);
  const L = Array.from({ length: 46 }, () => ({ a: Math.random() * Math.PI * 2, r: 0.5 + Math.random() * 1.1, z: -2 - Math.random() * 8, sp: 18 + Math.random() * 14 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let lineAmt = 0;
  const tmp = new THREE.Vector3(), tv = new THREE.Vector3();
  return {
    sparks, mist,
    burst(pos, n, spread = 4, up = 3, opts = {}) { for (let i = 0; i < n; i++) sparks.emit(pos, tv.set((Math.random() - 0.5) * spread, Math.random() * up, (Math.random() - 0.5) * spread), { life: 0.25 + Math.random() * 0.35, size: 0.12 + Math.random() * 0.1, ...opts }); },
    debris(pos, base) {
      for (let i = 0; i < 12; i++) {
        const s = shards[sk = (sk + 1) % shards.length]; s.m.position.copy(pos); s.m.visible = true; s.life = 1.4;
        s.v.set((Math.random() - 0.5) * 6, 2 + Math.random() * 3, (Math.random() - 0.5) * 6).add(base); s.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
      }
    },
    set lines(v) { lineAmt = v; },
    update(dt) {
      sparks.update(dt); mist.update(dt);
      for (const s of shards) {
        if (s.life <= 0) continue; s.life -= dt; if (s.life <= 0) { s.m.visible = false; continue; }
        s.v.y -= 12 * dt; s.m.position.addScaledVector(s.v, dt);
        if (s.m.position.y < 0.02) { s.m.position.y = 0.02; s.v.multiplyScalar(0.5); s.v.y = Math.abs(s.v.y) * 0.3; s.w.multiplyScalar(0.6); }
        s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt;
      }
      lineM.opacity += (lineAmt * 0.4 - lineM.opacity) * Math.min(1, dt * 6);
      lines.visible = lineM.opacity > 0.01;
      if (lines.visible) for (let i = 0; i < L.length; i++) {
        const l = L[i]; l.z += l.sp * dt * (0.5 + lineAmt); if (l.z > -0.5) { l.z = -9 - Math.random() * 3; l.a = Math.random() * Math.PI * 2; l.r = 0.55 + Math.random() * 1.0; }
        const x = Math.cos(l.a) * l.r * (-l.z) * 0.42, y = Math.sin(l.a) * l.r * (-l.z) * 0.3 - 0.15 * (-l.z);
        e.set(Math.PI / 2, 0, 0); q.setFromEuler(e); m4.compose(v3.set(x, y, l.z), q, one); lines.setMatrixAt(i, m4);
      }
      lines.instanceMatrix.needsUpdate = true;
    },
    clear() { sparks.clear(); mist.clear(); shards.forEach(s => { s.life = 0; s.m.visible = false; }); lineAmt = 0; lineM.opacity = 0; }
  };
}
