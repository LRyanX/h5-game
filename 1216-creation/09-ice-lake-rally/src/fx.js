// 特效池（全部预分配，运行时不新建对象）：冰面划痕/雪辙、雪块冰渣、冰雾（轮胎烟）、暴风雪雪线。
import * as THREE from 'three';

// 轮胎痕：环形缓冲的四边形条带，每个顶点带 RGBA
export class Skids {
  constructor(scene, maxQ = 1600) {
    this.max = maxQ; this.n = 0;
    this.pos = new Float32Array(maxQ * 4 * 3); this.col = new Float32Array(maxQ * 4 * 4);
    const idx = new Uint32Array(maxQ * 6); for (let q = 0; q < maxQ; q++) { const a = q * 4; idx.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], q * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
    this.trk = [{ x: 0, z: 0, has: false }, { x: 0, z: 0, has: false }];
  }
  clear() { this.col.fill(0); this.mesh.geometry.attributes.color.needsUpdate = true; this.trk.forEach(t => t.has = false); }
  // w: 0/1 哪个后轮；r,g,b,a 颜色；返回是否画了
  add(w, x, z, nx, nz, r, g, b, a) {
    const t = this.trk[w];
    if (!t.has) { t.x = x; t.z = z; t.has = true; return; }
    const dx = x - t.x, dz = z - t.z; if (dx * dx + dz * dz < 0.2) return;
    if (a <= 0.01) { t.x = x; t.z = z; return; }
    const q = this.n % this.max, hw = 0.13, P = this.pos, C = this.col, o = q * 12, y = 0.03;
    P[o] = t.x - nx * hw; P[o + 1] = y; P[o + 2] = t.z - nz * hw; P[o + 3] = t.x + nx * hw; P[o + 4] = y; P[o + 5] = t.z + nz * hw;
    P[o + 6] = x - nx * hw; P[o + 7] = y; P[o + 8] = z - nz * hw; P[o + 9] = x + nx * hw; P[o + 10] = y; P[o + 11] = z + nz * hw;
    for (let k = 0; k < 4; k++) { const c = q * 16 + k * 4; C[c] = r; C[c + 1] = g; C[c + 2] = b; C[c + 3] = a; }
    this.n++; t.x = x; t.z = z;
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
  stop(w) { this.trk[w].has = false; }
}

// 雪块 / 冰渣：实例化小多面体
export class Chunks {
  constructor(scene, mat, max = 180) {
    this.max = max; this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.size = new Float32Array(max); this.rot = new Float32Array(max); this.i = 0;
    const g = new THREE.IcosahedronGeometry(0.08, 0);
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = true; scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new THREE.Vector3(); this.t = new THREE.Vector3();
    this.clear();
  }
  clear() { this.life.fill(0); this.m.makeScale(0, 0, 0); for (let i = 0; i < this.max; i++) this.mesh.setMatrixAt(i, this.m); this.mesh.instanceMatrix.needsUpdate = true; }
  emit(x, y, z, vx, vy, vz, size, life) { const i = this.i = (this.i + 1) % this.max; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = life; this.size[i] = size; this.rot[i] = Math.random() * 6; }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue; any = true;
      this.life[i] -= dt; const o = i * 3;
      this.v[o + 1] -= 9.8 * dt; this.v[o] *= 1 - dt * 0.8; this.v[o + 2] *= 1 - dt * 0.8;
      this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt;
      if (this.p[o + 1] < 0.03) { this.p[o + 1] = 0.03; this.v[o + 1] *= -0.25; this.v[o] *= 0.6; this.v[o + 2] *= 0.6; }
      const s = this.life[i] > 0 ? this.size[i] * Math.min(1, this.life[i] * 3) : 0;
      this.rot[i] += dt * 5; this.e.set(this.rot[i], this.rot[i] * 0.7, 0); this.q.setFromEuler(this.e); this.t.set(this.p[o], this.p[o + 1], this.p[o + 2]); this.s.setScalar(s);
      this.m.compose(this.t, this.q, this.s); this.mesh.setMatrixAt(i, this.m);
    }
    if (any || this._any) this.mesh.instanceMatrix.needsUpdate = true; this._any = any;
  }
}

// 冰雾（轮胎烟）：软圆点，放大并淡出
export class Mist {
  constructor(scene, max = 160) {
    this.max = max; this.i = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.a = new Float32Array(max); this.sz = new Float32Array(max); this.life = new Float32Array(max); this.L = new Float32Array(max);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 2 }, uH: { value: 800 } }, transparent: true, depthWrite: false,
      vertexShader: `attribute float alpha; attribute float size; uniform float uPx; uniform float uH; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vA = alpha; gl_PointSize = size * uH * 0.9 / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.005) discard; gl_FragColor = vec4(0.93, 0.96, 1.0, a); }` });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 8; scene.add(this.pts);
  }
  clear() { this.life.fill(0); this.a.fill(0); this.pts.geometry.attributes.alpha.needsUpdate = true; }
  emit(x, y, z, vx, vy, vz, size, life) { const i = this.i = (this.i + 1) % this.max; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = this.L[i] = life; this.sz[i] = size; }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt; const o = i * 3, k = this.life[i] / this.L[i];
      this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt; this.v[o] *= 1 - dt; this.v[o + 2] *= 1 - dt;
      this.sz[i] += dt * 1.6; this.a[i] = Math.max(0, k) * 0.45;
    }
    const g = this.pts.geometry.attributes; g.position.needsUpdate = g.alpha.needsUpdate = g.size.needsUpdate = true;
  }
}

// 暴风雪：跟随镜头的雪线（全在 GPU 里移动）
export function makeSnowfall(scene, n = 2200) {
  const p = new Float32Array(n * 3), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 60; p[i * 3 + 1] = Math.random() * 24; p[i * 3 + 2] = (Math.random() - 0.5) * 60; r[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('rnd', new THREE.BufferAttribute(r, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(6, 0) }, uA: { value: 0 }, uH: { value: 800 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float rnd; uniform float uTime; uniform vec3 uCam; uniform vec2 uWind; uniform float uH; varying float vA; uniform float uA;
      void main(){ vec3 q = position; q.x += uWind.x * uTime * (0.7 + rnd * 0.6); q.z += uWind.y * uTime * (0.7 + rnd * 0.6); q.y -= uTime * (3.0 + rnd * 3.0);
        q.x = mod(q.x - uCam.x + 30.0, 60.0) - 30.0 + uCam.x; q.z = mod(q.z - uCam.z + 30.0, 60.0) - 30.0 + uCam.z; q.y = mod(q.y - uCam.y + 8.0, 24.0) - 8.0 + uCam.y;
        vec4 mv = modelViewMatrix * vec4(q, 1.0); float d = -mv.z; vA = uA * smoothstep(0.5, 3.0, d) * smoothstep(55.0, 15.0, d); gl_PointSize = (0.07 + rnd * 0.06) * uH / d; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, a); }`
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
  return mat;
}

// 漂移火花：加色小亮点，带颜色（橙 → 蓝，表示漂移蓄力等级），重力 + 短寿命
export class Sparks {
  constructor(scene, max = 240) {
    this.max = max; this.i = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 3); this.a = new Float32Array(max); this.life = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float alpha; attribute vec3 color; uniform float uH; varying float vA; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vA = alpha; vC = color; gl_PointSize = 0.2 * uH / -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5, 0.0, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.25, 0.0, d)) * a * 1.6, a); }` });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 9; scene.add(this.pts);
  }
  clear() { this.life.fill(0); this.a.fill(0); this.pts.geometry.attributes.alpha.needsUpdate = true; }
  emit(x, y, z, vx, vy, vz, r, g, b, life) { const i = this.i = (this.i + 1) % this.max; const j = i * 3, P = this.p, V = this.v, C = this.c; P[j] = x; P[j + 1] = y; P[j + 2] = z; V[j] = vx; V[j + 1] = vy; V[j + 2] = vz; C[j] = r; C[j + 1] = g; C[j + 2] = b; this.life[i] = life; }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt; const o = i * 3;
      this.v[o + 1] -= 9.8 * dt; this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt;
      if (this.p[o + 1] < 0.02) { this.p[o + 1] = 0.02; this.v[o + 1] *= -0.4; }
      this.a[i] = Math.min(1, this.life[i] * 4);
    }
    const g = this.pts.geometry.attributes; g.position.needsUpdate = g.alpha.needsUpdate = g.color.needsUpdate = true;
  }
}
