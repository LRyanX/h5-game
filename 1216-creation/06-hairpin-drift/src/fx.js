// Pooled effects (all objects created once): tyre smoke / dust sprites, drift + rail sparks,
// skid-mark ring buffer, kicked-up leaves.
import * as THREE from 'three';

function softTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeFx(scene) {
  const root = new THREE.Group(); scene.add(root);
  const tex = softTex();
  // smoke
  const NS = 90, smoke = [];
  for (let i = 0; i < NS; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    sp.visible = false; root.add(sp); smoke.push({ sp, life: 0, max: 1, vel: new THREE.Vector3(), size: 1, grow: 1, op: 0.5 });
  }
  let si = 0;
  // sparks
  const NP = 220, pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3), parts = [];
  for (let i = 0; i < NP; i++) parts.push({ life: 0, vel: new THREE.Vector3(), col: new THREE.Color() });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: tex }));
  points.frustumCulled = false; root.add(points);
  let pi = 0;
  // skid marks
  const NK = 900, kg = new THREE.PlaneGeometry(0.24, 0.42); kg.rotateX(-Math.PI / 2);
  const skids = new THREE.InstancedMesh(kg, new THREE.MeshBasicMaterial({ color: '#141210', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), NK);
  skids.count = 0; skids.frustumCulled = false; root.add(skids);
  let ki = 0;
  // leaves
  const sh = new THREE.Shape(); sh.moveTo(0, -0.08); sh.quadraticCurveTo(0.07, -0.02, 0.05, 0.03); sh.lineTo(0, 0.08); sh.lineTo(-0.05, 0.03); sh.quadraticCurveTo(-0.07, -0.02, 0, -0.08);
  const NL = 120, leafMesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }), NL);
  const lpal = ['#d9541a', '#ef8f22', '#b2301a', '#f2bf3c'].map(c => new THREE.Color(c));
  const leaves = []; for (let i = 0; i < NL; i++) { leaves.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3() }); leafMesh.setColorAt(i, lpal[i % 4]); }
  leafMesh.frustumCulled = false; root.add(leafMesh);
  let li = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), e = new THREE.Euler();

  const api = {
    smoke(pos, vel, color = '#e8e2da', size = 1, life = 1.4, op = 0.5) {
      const o = smoke[si = (si + 1) % NS]; o.sp.visible = true; o.sp.position.copy(pos); o.vel.copy(vel); o.life = o.max = life; o.size = size; o.op = op;
      o.sp.material.color.set(color); o.sp.material.rotation = Math.random() * 6.28;
    },
    spark(pos, vel, color) { const o = parts[pi]; o.life = 0.35 + Math.random() * 0.3; o.vel.copy(vel); o.col.set(color); pPos.set([pos.x, pos.y, pos.z], pi * 3); pi = (pi + 1) % NP; },
    skid(pos, yaw) { e.set(0, yaw, 0); q.setFromEuler(e); m4.compose(pos, q, one); skids.setMatrixAt(ki, m4); ki = (ki + 1) % NK; skids.count = Math.min(NK, skids.count + 1); skids.instanceMatrix.needsUpdate = true; },
    leaf(pos, vel) { const o = leaves[li = (li + 1) % NL]; o.life = 1.6 + Math.random(); o.p.copy(pos); o.v.copy(vel); o.w.set(Math.random() * 9, Math.random() * 9, Math.random() * 9); },
    update(dt, groundY) {
      for (const o of smoke) {
        if (o.life <= 0) continue;
        o.life -= dt; if (o.life <= 0) { o.sp.visible = false; continue; }
        const t = 1 - o.life / o.max; o.vel.multiplyScalar(1 - 1.8 * dt); o.vel.y += 0.6 * dt; o.sp.position.addScaledVector(o.vel, dt);
        o.sp.scale.setScalar(o.size * (0.6 + t * 2.6)); o.sp.material.opacity = o.op * Math.sin(Math.min(1, t * 4) * 1.57) * (1 - t);
      }
      for (let i = 0; i < NP; i++) {
        const o = parts[i];
        if (o.life > 0) {
          o.life -= dt; o.vel.y -= 9.8 * dt;
          pPos[i * 3] += o.vel.x * dt; pPos[i * 3 + 1] += o.vel.y * dt; pPos[i * 3 + 2] += o.vel.z * dt;
          const f = Math.max(0, o.life * 2.2); pCol[i * 3] = o.col.r * f; pCol[i * 3 + 1] = o.col.g * f; pCol[i * 3 + 2] = o.col.b * f;
        } else { pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; }
      }
      pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
      for (let i = 0; i < NL; i++) {
        const o = leaves[i];
        if (o.life > 0) {
          o.life -= dt; o.v.y -= 3.2 * dt; o.v.multiplyScalar(1 - 1.2 * dt); o.p.addScaledVector(o.v, dt);
          const gy = groundY(o.p) + 0.02; if (o.p.y < gy) { o.p.y = gy; o.v.set(0, 0, 0); o.w.multiplyScalar(0.0); }
          o.r.x += o.w.x * dt; o.r.y += o.w.y * dt; o.r.z += o.w.z * dt; q.setFromEuler(o.r);
          m4.compose(o.p, q, o.life < 0.4 ? one.clone().multiplyScalar(o.life / 0.4) : one);
        } else m4.compose(o.p, q, zero);
        leafMesh.setMatrixAt(i, m4);
      }
      leafMesh.instanceMatrix.needsUpdate = true;
    },
    clear() {
      for (const o of smoke) { o.life = 0; o.sp.visible = false; }
      for (const o of parts) o.life = 0;
      for (const o of leaves) o.life = 0;
      skids.count = 0; ki = 0;
    }
  };
  return api;
}
