// Dust puffs (pooled sprites) + falling grit. No allocation per frame.
import * as THREE from 'three';

export function makeFX(scene) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const N = 90, pool = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: '#c99a72', transparent: true, opacity: 0, depthWrite: false });
    const s = new THREE.Sprite(m); s.visible = false; scene.add(s);
    pool.push({ s, v: new THREE.Vector3(), life: 0, max: 1, size: 1, grow: 1, a: 0.5 });
  }
  let idx = 0;
  function puff(p, { vel = null, spread = 1, size = 1, life = 1, a = 0.5, up = 0.6, grow = 2.5, color = null } = {}) {
    const q = pool[idx]; idx = (idx + 1) % N;
    q.s.position.set(p.x + (Math.random() - 0.5) * spread, p.y + Math.random() * 0.2, p.z + (Math.random() - 0.5) * spread);
    q.v.set((Math.random() - 0.5) * spread * 1.5, up * (0.5 + Math.random()), (Math.random() - 0.5) * spread * 1.5);
    if (vel) q.v.add(vel);
    q.life = q.max = life * (0.7 + Math.random() * 0.6); q.size = size; q.grow = grow; q.a = a;
    q.s.material.color.set(color || '#c99a72'); q.s.visible = true;
  }
  function update(dt) {
    for (const q of pool) {
      if (q.life <= 0) continue;
      q.life -= dt;
      if (q.life <= 0) { q.s.visible = false; continue; }
      const k = 1 - q.life / q.max;
      q.s.position.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.exp(-1.8 * dt));
      const sz = q.size * (1 + k * q.grow); q.s.scale.set(sz, sz, 1);
      q.s.material.opacity = q.a * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k);
    }
  }
  function clear() { for (const q of pool) { q.life = 0; q.s.visible = false; } }
  return { puff, update, clear };
}
