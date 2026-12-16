// Pooled effects: sparks, aim dots, flight trail, target rings, robot debris. No per-frame allocation.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

export function makeFx(scene) {
  // --- sparks ---
  const sparkGeo = new THREE.BoxGeometry(0.03, 0.03, 0.14);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const blueMat = new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = [];
  for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(sparkGeo, sparkMat); m.visible = false; scene.add(m); sparks.push({ m, v: new THREE.Vector3(), life: 0 }); }
  let si = 0;
  function burst(x, y, z, nx, nz, n = 12, blue = false, spread = 1) {
    for (let i = 0; i < n; i++) {
      const S = sparks[si++ % sparks.length];
      S.m.material = blue ? blueMat : sparkMat; S.m.visible = true; S.m.position.set(x, y, z); S.life = 0.25 + Math.random() * 0.3;
      S.v.set(nx * 3 + (Math.random() - 0.5) * 6 * spread, Math.random() * 3.2, nz * 3 + (Math.random() - 0.5) * 6 * spread);
    }
  }
  // --- aim dots + bounce marker ---
  const dotGeo = new THREE.CircleGeometry(0.055, 12); dotGeo.rotateX(-Math.PI / 2);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
  const DOTS = 90, dots = new THREE.InstancedMesh(dotGeo, dotMat, DOTS); dots.count = 0; dots.frustumCulled = false; dots.renderOrder = 3; scene.add(dots);
  const markGeo = new THREE.RingGeometry(0.13, 0.19, 28); markGeo.rotateX(-Math.PI / 2);
  const mark = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, depthWrite: false })); mark.visible = false; mark.renderOrder = 3; scene.add(mark);
  function setAim(pts, t) {
    let n = 0; const sp = 0.32, off = (t * 1.6) % sp;
    for (let s = 0; s < pts.length - 1 && n < DOTS; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az);
      for (let d = s === 0 ? 0.5 + off : off; d < L && n < DOTS; d += sp) {
        const fade = s === 0 ? 1 : Math.max(0.15, 1 - d / L);
        _s.setScalar(s === 0 ? 1 : fade); _p.set(ax + (bx - ax) * d / L, 0.03, az + (bz - az) * d / L);
        dots.setMatrixAt(n++, _m.compose(_p, _q.identity(), _s));
      }
    }
    dots.count = n; dots.instanceMatrix.needsUpdate = true;
    if (pts.length > 2) { mark.visible = true; mark.position.set(pts[1][0], 0.035, pts[1][1]); } else mark.visible = false;
  }
  function clearAim() { dots.count = 0; mark.visible = false; }
  // --- target rings under robots in the aim path ---
  const ringGeo = new THREE.RingGeometry(0.62, 0.72, 40); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, depthWrite: false });
  const rings = []; for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(ringGeo, ringMat); r.visible = false; r.renderOrder = 3; scene.add(r); rings.push(r); }
  function setTargets(list) { rings.forEach((r, i) => { const t = list[i]; r.visible = !!t; if (t) r.position.set(t.x, 0.03, t.z); }); }
  // --- flight trail: flat streaks that shrink ---
  const trGeo = new THREE.PlaneGeometry(0.5, 0.16); trGeo.rotateX(-Math.PI / 2);
  const trMat = new THREE.MeshBasicMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
  const TR = 60, trail = new THREE.InstancedMesh(trGeo, trMat, TR); trail.frustumCulled = false; scene.add(trail);
  const trs = Array.from({ length: TR }, () => ({ x: 0, y: -10, z: 0, a: 0, life: 0 })); let ti = 0;
  function trailAdd(x, y, z, dx, dz) { const T = trs[ti++ % TR]; T.x = x; T.y = y; T.z = z; T.a = Math.atan2(dx, dz) + Math.PI / 2; T.life = 0.35; }
  // --- debris for robot parts ---
  const debris = [];
  function shatter(robot, dx, dz) {
    for (const P of robot.userData.parts) {
      P.v.set(dx * (2 + Math.random() * 3) + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, dz * (2 + Math.random() * 3) + (Math.random() - 0.5) * 3);
      P.w.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12); P.rest = false;
      debris.push({ P, robot });
    }
  }
  function update(dt) {
    for (const S of sparks) {
      if (S.life <= 0) continue; S.life -= dt;
      if (S.life <= 0) { S.m.visible = false; continue; }
      S.v.y -= 9 * dt; S.m.position.addScaledVector(S.v, dt); S.m.lookAt(_p.copy(S.m.position).add(S.v));
      S.m.scale.setScalar(Math.min(1, S.life * 4));
    }
    for (let i = 0; i < TR; i++) {
      const T = trs[i]; if (T.life > 0) T.life -= dt;
      const k = Math.max(0, T.life / 0.35);
      _s.set(k, 1, k); _q.setFromEuler(_e.set(0, T.a, 0)); _p.set(T.x, k > 0 ? T.y : -10, T.z);
      trail.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    trail.instanceMatrix.needsUpdate = true;
    for (let i = debris.length - 1; i >= 0; i--) {
      const { P, robot } = debris[i], o = P.o;
      if (P.rest) { debris.splice(i, 1); continue; }
      P.v.y -= 9.8 * dt; o.position.addScaledVector(P.v, dt);
      o.rotateX(P.w.x * dt); o.rotateY(P.w.y * dt); o.rotateZ(P.w.z * dt);
      // robot-local floor (robot root sits on the floor at y=0)
      if (o.position.y < 0.08) {
        o.position.y = 0.08; P.v.y *= -0.3; P.v.x *= 0.6; P.v.z *= 0.6; P.w.multiplyScalar(0.6);
        if (Math.abs(P.v.y) < 0.4 && P.v.lengthSq() < 0.3) P.rest = true;
      }
    }
  }
  function resetAll() {
    debris.length = 0; sparks.forEach(S => { S.life = 0; S.m.visible = false; }); trs.forEach(T => { T.life = 0; });
    clearAim(); setTargets([]);
  }
  return { burst, setAim, clearAim, setTargets, trailAdd, shatter, update, resetAll };
}
