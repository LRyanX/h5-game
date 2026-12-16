// Pooled effects: sprite particles, concrete shards, repulsor beams, flashes, catch pulses, wind lines, trail.
import * as THREE from 'three';
import { glow } from './textures.js';

export class FX {
  constructor(scene) {
    this.scene = scene;
    const gt = glow();
    const sm = (c, add = true) => new THREE.SpriteMaterial({ map: gt, color: c, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true, opacity: add ? 1 : 0.55 });
    this.mats = { cyan: sm('#6fd8ff'), white: sm('#ffffff'), orange: sm('#ffb060'), green: sm('#5dff9a'), gold: sm('#ffd25a'), dust: sm('#b9a99a', false), smoke: sm('#8a8590', false) };
    this.parts = [];
    for (let i = 0; i < 120; i++) { const s = new THREE.Sprite(this.mats.cyan); s.visible = false; scene.add(s); this.parts.push({ s, life: 0, max: 1, v: new THREE.Vector3(), g: 0, size: 1, grow: 0 }); }
    this.shardG = new THREE.DodecahedronGeometry(0.22, 0);
    this.shards = [];
    for (let i = 0; i < 48; i++) { const m = new THREE.Mesh(this.shardG, null); m.visible = false; m.castShadow = true; scene.add(m); this.shards.push({ m, life: 0, v: new THREE.Vector3(), w: new THREE.Vector3() }); }
    this.beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.5, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.beamCore = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const bg = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); bg.translate(0, 0.5, 0); bg.rotateX(Math.PI / 2);
    this.beams = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(); const a = new THREE.Mesh(bg, this.beamMat), b = new THREE.Mesh(bg, this.beamCore); b.scale.set(0.4, 0.4, 1); g.add(a, b); g.visible = false; scene.add(g);
      this.beams.push({ g, life: 0 });
    }
    this.ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.0, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.ringG = new THREE.TorusGeometry(1, 0.06, 6, 40);
    this.rings = [];
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(this.ringG, this.ringMat); m.visible = false; scene.add(m); this.rings.push({ m, life: 0, max: 0.5, size: 2 }); }
  }
  spark(pos, mat, n, speed, size, life, g = 0, grow = 0) {
    for (let i = 0; i < n; i++) {
      const p = this.parts.find(q => q.life <= 0); if (!p) return;
      p.s.material = this.mats[mat]; p.s.visible = true; p.s.position.copy(pos);
      p.v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      p.life = p.max = life * (0.7 + Math.random() * 0.6); p.g = g; p.size = size * (0.7 + Math.random() * 0.6); p.grow = grow;
      p.s.scale.setScalar(p.size);
    }
  }
  shatter(pos, mat, n = 8, speed = 6) {
    for (let i = 0; i < n; i++) {
      const s = this.shards.find(q => q.life <= 0); if (!s) return;
      s.m.material = mat; s.m.visible = true; s.m.position.copy(pos); s.life = 1.4 + Math.random() * 0.6;
      s.v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random()));
      s.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8); s.m.scale.setScalar(0.6 + Math.random() * 0.9);
    }
  }
  beam(from, to) {
    const b = this.beams.find(q => q.life <= 0) || this.beams[0];
    b.g.visible = true; b.g.position.copy(from); b.g.lookAt(to); b.len = from.distanceTo(to); b.life = 0.16;
    b.g.scale.set(0.09, 0.09, b.len);
  }
  pulse(pos, size = 2, max = 0.5, quat = null) {
    const r = this.rings.find(q => q.life <= 0) || this.rings[0];
    r.m.visible = true; r.m.position.copy(pos); r.life = r.max = max; r.size = size;
    if (quat) r.m.quaternion.copy(quat); else r.m.rotation.set(Math.PI / 2, 0, 0);
  }
  update(dt) {
    for (const p of this.parts) if (p.life > 0) {
      p.life -= dt; if (p.life <= 0) { p.s.visible = false; continue; }
      p.v.y -= p.g * dt; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 1.5);
      const k = p.life / p.max; p.s.scale.setScalar(p.size * (p.grow ? (1 + (1 - k) * p.grow) * k : k));
    }
    for (const s of this.shards) if (s.life > 0) {
      s.life -= dt; if (s.life <= 0) { s.m.visible = false; continue; }
      s.v.y -= 14 * dt; s.m.position.addScaledVector(s.v, dt);
      if (s.m.position.y < 0.12) { s.m.position.y = 0.12; s.v.y *= -0.35; s.v.x *= 0.6; s.v.z *= 0.6; s.w.multiplyScalar(0.6); }
      s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt;
      if (s.life < 0.4) s.m.scale.multiplyScalar(1 - dt * 6);
    }
    for (const b of this.beams) if (b.life > 0) {
      b.life -= dt; if (b.life <= 0) { b.g.visible = false; continue; }
      const k = b.life / 0.16; b.g.scale.set(0.12 * k + 0.02, 0.12 * k + 0.02, b.len);
    }
    for (const r of this.rings) if (r.life > 0) {
      r.life -= dt; if (r.life <= 0) { r.m.visible = false; continue; }
      const k = 1 - r.life / r.max; r.m.scale.setScalar(r.size * (0.4 + k));
    }
    this.ringMat.opacity = 1;
  }
  clear() {
    for (const p of this.parts) { p.life = 0; p.s.visible = false; }
    for (const s of this.shards) { s.life = 0; s.m.visible = false; }
    for (const b of this.beams) { b.life = 0; b.g.visible = false; }
    for (const r of this.rings) { r.life = 0; r.m.visible = false; }
  }
}

// Speed lines streaming past the camera (child of camera).
export class Wind {
  constructor(camera) {
    this.mat = new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.PlaneGeometry(0.025, 2.2); g.rotateX(Math.PI / 2);
    this.lines = [];
    this.group = new THREE.Group(); camera.add(this.group);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(g, this.mat); this.reset(m, true); m.frustumCulled = false; this.group.add(m); this.lines.push(m);
      const m2 = m; m2.rotation.z = Math.random() * Math.PI;
    }
  }
  reset(m, any) {
    let x, y; do { x = (Math.random() - 0.5) * 9; y = (Math.random() - 0.5) * 7; } while (Math.abs(x) < 1.6 && Math.abs(y) < 1.6);
    m.position.set(x, y, any ? -Math.random() * 24 : -24);
  }
  update(dt, speed01) {
    this.mat.opacity = Math.max(0, speed01 - 0.35) * 0.55;
    const v = 10 + speed01 * 45;
    for (const m of this.lines) { m.position.z += v * dt; if (m.position.z > 1) this.reset(m, false); }
  }
}

// Flight trail: sampled positions, turned into a tube for the mission review.
export class Trail {
  constructor(scene) { this.scene = scene; this.pts = []; this.acc = 0; this.mesh = null; this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.4, 2.0), transparent: true, opacity: 0.85 }); }
  reset() { this.pts.length = 0; this.acc = 0; this.hide(); }
  record(dt, p) { this.acc += dt; if (this.acc > 0.18 && this.pts.length < 900) { this.acc = 0; const l = this.pts[this.pts.length - 1]; if (!l || l.distanceToSquared(p) > 0.6) this.pts.push(p.clone()); } }
  show() {
    this.hide(); if (this.pts.length < 3) return;
    const curve = new THREE.CatmullRomCurve3(this.pts);
    this.mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(600, this.pts.length * 3), 0.12, 6, false), this.mat);
    this.scene.add(this.mesh);
  }
  hide() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } }
}
