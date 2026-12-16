// 特效：面向镜头的光带（拖尾 / 电弧 / 闪电）、冰块碎片池、地面路线、冲击环。全部预分配，运行中不新建对象。
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// 面向镜头的折线光带：最多 N 个点；每帧传入点列，按视线方向展开宽度；顶点色带透明度（加色混合下用亮度当透明）
export class Ribbon {
  constructor(N, color, width = 0.1, parent) {
    this.N = N; this.width = width;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(N * 2 * 3); this.col = new Float32Array(N * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.color = new THREE.Color(color);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5;
    parent.add(this.mesh);
  }
  // pts: Vector3 数组（长度 n ≤ N）；fade(i/n) → 亮度；widthFn(i/n) → 宽度系数
  set(pts, n, camera, fade = t => t, widthFn = () => 1) {
    if (n < 2) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    for (let i = 0; i < this.N; i++) {
      const k = Math.min(i, n - 1), p = pts[k];
      const q = pts[Math.min(n - 1, k + 1)], o = pts[Math.max(0, k - 1)];
      _d.subVectors(q, o); if (_d.lengthSq() < 1e-8) _d.set(1, 0, 0);
      _v.subVectors(camera.position, p);
      _s.crossVectors(_d, _v).normalize();
      const t = k / (n - 1), w = this.width * widthFn(t) * (i < n ? 1 : 0);
      this.pos.set([p.x + _s.x * w, p.y + _s.y * w, p.z + _s.z * w, p.x - _s.x * w, p.y - _s.y * w, p.z - _s.z * w], i * 6);
      const f = i < n ? fade(t) : 0;
      const c = this.color;
      this.col.set([c.r * f, c.g * f, c.b * f, c.r * f, c.g * f, c.b * f], i * 6);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
  hide() { this.mesh.visible = false; }
}

// 锯齿电弧点列：从 a 到 b，n 个点，jitter 抖动
export function zigzag(out, a, b, n, jitter) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), e = Math.sin(t * Math.PI);
    out[i].lerpVectors(a, b, t);
    if (i > 0 && i < n - 1) out[i].add(_v.set((Math.random() - 0.5) * jitter * e, (Math.random() - 0.5) * jitter * e, (Math.random() - 0.5) * jitter * e));
  }
  return out;
}
export const pts = n => Array.from({ length: n }, () => new THREE.Vector3());

// 冰块碎片池
export class Shards {
  constructor(scene, shellM, coreM, count = 160) {
    this.items = [];
    const geos = [new THREE.IcosahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 0), new THREE.TetrahedronGeometry(1, 0)];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geos[i % 3], i % 3 === 2 ? coreM : shellM);
      m.visible = false; m.castShadow = true; scene.add(m);
      this.items.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0, s: 0.1 });
    }
    this.i = 0;
  }
  burst(x, y, z, dir, n, scale = 1) {
    for (let k = 0; k < n; k++) {
      const it = this.items[this.i]; this.i = (this.i + 1) % this.items.length;
      it.m.visible = true; it.life = 1.4 + Math.random() * 0.6; it.s = (0.05 + Math.random() * 0.12) * scale;
      it.m.position.set(x + (Math.random() - 0.5) * 0.4 * scale, y + (Math.random() - 0.2) * 0.8 * scale, z + (Math.random() - 0.5) * 0.4 * scale);
      it.m.scale.setScalar(it.s);
      const sp = 2 + Math.random() * 4;
      it.v.set(dir.x * sp + (Math.random() - 0.5) * 4, 2 + Math.random() * 4.5, dir.z * sp + (Math.random() - 0.5) * 4);
      it.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
    }
  }
  update(dt) {
    for (const it of this.items) {
      if (!it.m.visible) continue;
      it.life -= dt;
      if (it.life <= 0) { it.m.visible = false; continue; }
      it.v.y -= 14 * dt;
      it.m.position.addScaledVector(it.v, dt);
      if (it.m.position.y < it.s * 0.6) { it.m.position.y = it.s * 0.6; it.v.y *= -0.3; it.v.x *= 0.6; it.v.z *= 0.6; it.w.multiplyScalar(0.6); }
      it.m.rotation.x += it.w.x * dt; it.m.rotation.y += it.w.y * dt; it.m.rotation.z += it.w.z * dt;
      if (it.life < 0.4) it.m.scale.setScalar(it.s * it.life / 0.4);
    }
  }
  clear() { for (const it of this.items) it.m.visible = false; }
}

// 地面路线：去程金色、回程蓝色；每关最多 16 段，复用
export class Routes {
  constructor(scene) {
    this.segs = [];
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5); // 从原点沿 -z 伸出
    this.mats = { out: new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }), back: new THREE.MeshBasicMaterial({ color: 0x6fd0ff, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }) };
    for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(g, this.mats.out); m.visible = false; m.renderOrder = 2; scene.add(m); this.segs.push(m); }
    this.n = 0; this.log = [];
  }
  add(kind, ax, az, bx, bz) {
    this.log.push([kind, ax, az, bx, bz]);
    if (this.n >= this.segs.length) return;
    const m = this.segs[this.n++]; m.visible = true; m.material = this.mats[kind];
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    m.position.set(ax, 0.025 + this.n * 0.001, az); m.rotation.y = Math.atan2(-dx, -dz); m.scale.set(kind === 'out' ? 0.09 : 0.12, 1, L);
  }
  clear() { for (const m of this.segs) m.visible = false; this.n = 0; this.log = []; }
}

// 地面冲击环（雷击、落锤）：几个复用
export class Rings {
  constructor(scene, count = 6) {
    this.items = [];
    const g = new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; m.renderOrder = 3; scene.add(m); this.items.push({ m, t: 1, dur: 0.5, r: 1 });
    }
    this.i = 0;
  }
  spawn(x, z, r, color, dur = 0.5) {
    const it = this.items[this.i]; this.i = (this.i + 1) % this.items.length;
    it.m.position.set(x, 0.04, z); it.m.material.color.set(color); it.t = 0; it.dur = dur; it.r = r; it.m.visible = true;
  }
  update(dt) {
    for (const it of this.items) {
      if (!it.m.visible) continue;
      it.t += dt / it.dur;
      if (it.t >= 1) { it.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - it.t, 3);
      it.m.scale.setScalar(0.2 + e * it.r); it.m.material.opacity = (1 - it.t) * 0.9;
    }
  }
}
