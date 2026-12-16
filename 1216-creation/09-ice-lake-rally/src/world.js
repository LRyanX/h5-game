// 冰湖环境（静态，只建一次）：三层冰 + 薄雪粉、岸边雪地、雪松、湖中雪岛、远山、天空、天空环境图。赛道内容在 track.js。
import * as THREE from 'three';
import { iceTextures, snowTextures, flagTex, poleTex, rng, fbm } from './tex.js';
import { skyGradient } from '../../kit/kit.js';

export const SUN_DIR = new THREE.Vector3(-0.78, 0.3, -0.55).normalize();
export const LAKE = { cz: -420, rx: 105, rz: 590 };
// 湖岸距离（<0 在冰上）
export function lakeD(x, z) { const rx = LAKE.rx + 9 * Math.sin(z * 0.031) + 5 * Math.sin(z * 0.087 + 1); const dx = x / rx, dz = (z - LAKE.cz) / LAKE.rz; return Math.sqrt(dx * dx + dz * dz) - 1; }
export function buildEnv(scene, renderer) {
  const I = iceTextures(), S = snowTextures();
  const W = {};

  // ---------- 天空 + 天空环境（冰面镜面反射用）----------
  const skyStops = ['#0d3a86', '#14499e', '#1e5cb3', '#336fc0', '#6a9bd2', '#e2d4c6', '#d4d6da'];
  const skyM = new THREE.MeshBasicMaterial({ map: skyGradient(skyStops), side: THREE.BackSide, fog: false, depthWrite: false });
  const skyG = new THREE.SphereGeometry(1400, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const sky = new THREE.Mesh(skyG, skyM); scene.add(sky);
  // 太阳光晕
  const sunC = document.createElement('canvas'); sunC.width = sunC.height = 256; { const g = sunC.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,252,240,1)'); gr.addColorStop(0.07, 'rgba(255,246,225,1)'); gr.addColorStop(0.16, 'rgba(255,225,180,0.45)'); gr.addColorStop(0.45, 'rgba(255,210,160,0.12)'); gr.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  const sunTex = new THREE.CanvasTexture(sunC); sunTex.colorSpace = THREE.SRGBColorSpace;
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  sun.scale.setScalar(420); sun.position.copy(SUN_DIR).multiplyScalar(1300); scene.add(sun);
  W.sky = sky; W.sun = sun;

  let skyEnv;
  {
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: skyGradient(['#3d78b8', '#7fb0dd', '#c4dbef', '#eef2f4', '#c9d6e2', '#6c7f94', '#5a6b7e']), side: THREE.BackSide })));
    const sd = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.92, 0.78).multiplyScalar(30) })); sd.position.copy(SUN_DIR).multiplyScalar(45); es.add(sd);
    // 地平线上的深色山脊 + 树线（让反射里有"地平线"）
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(8 + (i * 7 % 5), 10, 6), new THREE.MeshBasicMaterial({ color: i % 3 ? 0x8a9db2 : 0x2d3d46 })); m.scale.set(1.4, 0.35, 0.6); m.position.set(Math.cos(a) * 46, -1.5, Math.sin(a) * 46); m.lookAt(0, -1.5, 0); es.add(m); }
    const pm = new THREE.PMREMGenerator(renderer); skyEnv = pm.fromScene(es, 0.015).texture; pm.dispose();
  }

  // ---------- 冰 ----------
  const iceW = 480, iceL = 1500, iceCZ = -420;
  const deepTex = I.deep.clone(); deepTex.repeat.set(iceW / 36, iceL / 36); deepTex.needsUpdate = true;
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(iceW, iceL), new THREE.MeshLambertMaterial({ map: deepTex, color: 0xffffff }));
  deep.rotation.x = -Math.PI / 2; deep.position.set(0, -0.9, iceCZ); scene.add(deep);
  const midTex = I.mid.clone(); midTex.repeat.set(iceW / 14, iceL / 14); midTex.needsUpdate = true;
  const mid = new THREE.Mesh(new THREE.PlaneGeometry(iceW, iceL), new THREE.MeshBasicMaterial({ map: midTex, color: 0xb9dcf0, transparent: true, opacity: 0.75, depthWrite: false }));
  mid.rotation.x = -Math.PI / 2; mid.position.set(0, -0.28, iceCZ); mid.renderOrder = 2; scene.add(mid); W.mid = mid;
  const nT = I.normal.clone(), rT = I.rough.clone(); for (const t of [nT, rT]) { t.repeat.set(iceW / 9, iceL / 9); t.needsUpdate = true; }
  const topT = S.iceTop.clone(), coatT = S.iceCoat.clone(); for (const t of [topT, coatT]) { t.repeat.set(iceW / 38, iceL / 38); t.needsUpdate = true; }
  const iceM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: topT, clearcoatMap: coatT, roughness: 1, roughnessMap: rT, normalMap: nT, normalScale: new THREE.Vector2(0.35, 0.35), metalness: 0, transparent: true, opacity: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMap: skyEnv, envMapIntensity: 0.75, specularIntensity: 1, depthWrite: false });
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(iceW, iceL), iceM);
  ice.rotation.x = -Math.PI / 2; ice.position.set(0, 0, iceCZ); ice.receiveShadow = true; ice.renderOrder = 3; scene.add(ice);

  W.iceM = iceM; W.ice = ice; W.skyEnv = skyEnv;

  // ---------- 雪材质 ----------
  const sCol = S.color.clone(), sNrm = S.normal.clone(); for (const t of [sCol, sNrm]) { t.repeat.set(70, 70); t.needsUpdate = true; }
  const snowGround = new THREE.MeshStandardMaterial({ map: sCol, normalMap: sNrm, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92, metalness: 0, color: 0xe8eef6, envMapIntensity: 0.35 });
  const snowM = new THREE.MeshStandardMaterial({ map: S.color, normalMap: S.normal, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.9, metalness: 0, color: 0xe9eff7, envMapIntensity: 0.35 });
  W.snowM = snowM; W.snowGround = snowGround;
  const dCol = S.color.clone(), dNrm = S.normal.clone(); for (const t of [dCol, dNrm]) { t.repeat.set(22, 6); t.needsUpdate = true; }
  const driftM = W.driftM = new THREE.MeshStandardMaterial({ map: dCol, normalMap: dNrm, normalScale: new THREE.Vector2(3.2, 3.2), roughness: 0.88, metalness: 0, color: 0xe2eaf4, envMapIntensity: 0.35 });

  // ---------- 岸边雪地 ----------
  const gW = 2300, seg = 230;
  const gg = new THREE.PlaneGeometry(gW, gW, seg, seg); gg.rotateX(-Math.PI / 2); gg.translate(0, 0, LAKE.cz);
  const gp = gg.attributes.position;
  const groundH = (x, z) => {
    const d = lakeD(x, z);
    if (d < 0) return -0.15 - Math.min(1, -d / 0.02) * 1.6;
    const shore = Math.min(1, d / 0.05), dist = Math.max(0, d);
    return -0.15 + shore * 0.9 + fbm(x * 0.02, z * 0.02, 4, 3) * Math.min(1, dist * 3) * 7 + 12 * Math.min(1, Math.max(0, (dist - 0.08) / 0.7)) ** 2 + fbm(x * 0.004, z * 0.004, 3, 9) * Math.min(1, dist) * 26;
  };
  for (let i = 0; i < gp.count; i++) gp.setY(i, groundH(gp.getX(i), gp.getZ(i)));
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, snowGround); ground.receiveShadow = true; scene.add(ground);
  W.groundH = groundH;

  // ---------- 远山（坡度上色：陡处露出蓝灰岩石）----------
  const hillG = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const hillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false, envMapIntensity: 0.3 });
  const hr = rng(21);
  for (let k = 0; k < 14; k++) {
    const g = hillG.clone(), p = g.attributes.position, cols = [];
    const seedK = k * 13;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = fbm(x * 2.5 + seedK, z * 2.5, 4, seedK) - 0.5; const ridge = 1 - Math.abs(fbm(x * 4 + seedK, z * 4 - 3, 3, seedK + 5) - 0.5) * 2; p.setXYZ(i, x * (1 + n * 0.3), Math.max(0, y * (0.75 + ridge * 0.5 + n)), z * (1 + n * 0.3)); }
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const ny = nn.getY(i), rock = Math.max(0, Math.min(1, (0.8 - ny) * 3.5)) * (p.getY(i) > 0.05 ? 1 : 0); const c = new THREE.Color(0xe4edf6).lerp(new THREE.Color(0x46586c), rock); cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, hillMat);
    const a = -Math.PI / 2 + (k / 13 - 0.5) * Math.PI * 1.5, R = 700 + hr() * 300;
    m.position.set(Math.cos(a) * R * 0.9, 4, LAKE.cz + Math.sin(a) * R);
    m.scale.set(160 + hr() * 140, 45 + hr() * 70, 110 + hr() * 80); m.rotation.y = hr() * 6;
    scene.add(m);
  }

  // ---------- 雪松（实例化：树冠 / 积雪 / 树干）----------
  const tiers = [], snows = []; const tr = rng(3);
  for (let t = 0; t < 5; t++) {
    const r0 = 1.55 - t * 0.27, h = 1.7 - t * 0.17, y = 1.0 + t * 0.95;
    const c = new THREE.ConeGeometry(r0, h, 11, 2); const p = c.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (yy < -h / 2 + 0.01) { const ang = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + Math.sin(ang * 11) * 0.12 + (tr() - 0.5) * 0.1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, yy - Math.abs(Math.sin(ang * 5.5)) * 0.15); } }
    c.translate(0, y, 0); tiers.push(c.toNonIndexed());
    const s = new THREE.ConeGeometry(r0 * 0.86, h * 0.6, 11, 1); const sp = s.attributes.position;
    for (let i = 0; i < sp.count; i++) { const yy = sp.getY(i); if (yy < 0) { const ang = Math.atan2(sp.getZ(i), sp.getX(i)); sp.setY(i, yy - (Math.sin(ang * 3 + t) * 0.5 + 0.5) * 0.18); } }
    s.translate(0, y + h * 0.22, 0); snows.push(s.toNonIndexed());
  }
  const pineG = merge(tiers), pineSnowG = merge(snows); pineG.computeVertexNormals(); pineSnowG.computeVertexNormals();
  const trunkG = new THREE.CylinderGeometry(0.12, 0.2, 1.4, 7); trunkG.translate(0, 0.6, 0);
  const pineM = new THREE.MeshStandardMaterial({ color: 0x1f3d32, roughness: 0.85, flatShading: true });
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.9 });
  const spots = [];
  for (let i = 0; i < 3200 && spots.length < 520; i++) {
    const x = (tr() - 0.5) * 440, z = LAKE.cz + (tr() - 0.5) * 1260, d = lakeD(x, z);
    if (d < 0.04 || d > 0.9) continue;
    if (tr() > 1.1 - d * 1.2 && d > 0.25) continue;
    spots.push([x, groundH(x, z) - 0.2, z, 0.8 + tr() * 1.1 + Math.min(1, d) * 0.8, tr() * 6]);
  }
  // 湖中雪岛（远离各赛道的 |x|<48 区域）：小树丛
  const islands = [[-82, -60, 9], [84, -150, 11], [-86, -300, 10], [86, -450, 9], [-84, -600, 8], [86, -760, 10], [-80, -880, 9], [74, 40, 8], [-74, 70, 7]];
  for (const [ix, iz, ir] of islands) { const n = 3 + (ir > 9 ? 3 : 1); for (let k = 0; k < n; k++) { const a = tr() * 6.28, rr = tr() * ir * 0.5; spots.push([ix + Math.cos(a) * rr, 0.2, iz + Math.sin(a) * rr, 0.9 + tr() * 0.9, tr() * 6]); } }
  W.islands = islands;
  const N = spots.length;
  const imP = new THREE.InstancedMesh(pineG, pineM, N), imS = new THREE.InstancedMesh(pineSnowG, snowM, N), imT = new THREE.InstancedMesh(trunkG, trunkM, N);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  spots.forEach(([x, y, z, s, ry], i) => { pos.set(x, y, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); sc.set(s, s * (0.9 + (i % 5) * 0.06), s); mtx.compose(pos, q, sc); imP.setMatrixAt(i, mtx); imS.setMatrixAt(i, mtx); imT.setMatrixAt(i, mtx); });
  for (const m of [imP, imS, imT]) { m.castShadow = false; m.receiveShadow = true; scene.add(m); }
  W.pine = { pineG, pineSnowG, trunkG, pineM, trunkM };
  // 雪岛本体
  W.moundG = moundGeometry();
  for (const [ix, iz, ir] of islands) { const m = new THREE.Mesh(W.moundG, driftM); m.position.set(ix, -0.1, iz); m.scale.set(ir, 1.6, ir * 0.85); m.castShadow = m.receiveShadow = true; scene.add(m); }
  // 雪面闪光（雪岛 + 岸边；赛道雪堆的闪光由 track.js 加）
  const sp = [], ph = [], dr = rng(8);
  for (const [ix, iz, ir] of islands) for (let k = 0; k < 120; k++) { const a = dr() * 6.28, rr = Math.sqrt(dr()) * 0.95; sp.push(ix + Math.cos(a) * rr * ir, Math.sqrt(1 - rr * rr) * 1.5, iz + Math.sin(a) * rr * ir * 0.85); ph.push(dr() * 100); }
  for (let i = 0; i < 3500; i++) { const x = (dr() - 0.5) * 270, z = 60 - dr() * 1000, d = lakeD(x, z); if (d < 0.005) continue; sp.push(x, groundH(x, z) + 0.05, z); ph.push(dr() * 100); }
  W.sparkleM = sparkleMaterial();
  const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); spG.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
  const sparkle = new THREE.Points(spG, W.sparkleM); sparkle.frustumCulled = false; scene.add(sparkle);
  return W;
}

// 雪堆基础几何：半球 + 噪声起伏 + 迎风坡缓背风坡陡 + 风纹（几何上的波纹，中远景也看得见）
export function moundGeometry() {
  const g = new THREE.SphereGeometry(1, 24, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm(x * 2 + 5, z * 2, 3, 8) - 0.5, k = 1 + n * 0.35;
    const ripple = Math.sin(z * 9 + x * 2.5 + n * 4) * 0.035 * Math.min(1, y * 3);
    p.setXYZ(i, x * k, (y * (0.85 + n * 0.7) + ripple) * (1 - 0.25 * Math.max(0, x)), z * k);
  }
  g.computeVertexNormals();
  return g;
}
export function sparkleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPx: { value: 2 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float phase; uniform float uTime; uniform float uPx; varying float vA;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); float tw = pow(max(0.0, sin(uTime*1.3+phase*6.283)), 8.0);
        float dist=-mv.z; vA = tw * smoothstep(90.0, 8.0, dist); gl_PointSize = uPx*(2.0+7.0*tw)*clamp(12.0/dist,0.35,1.6); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vA; void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); float star=max(0.0,1.0-d*2.0); float cross=max(0.0,1.0-abs(c.x)*14.0)*max(0.0,1.0-abs(c.y)*2.2)+max(0.0,1.0-abs(c.y)*14.0)*max(0.0,1.0-abs(c.x)*2.2);
      float a=(pow(star,3.0)+cross*0.6)*vA; if(a<0.01) discard; gl_FragColor=vec4(vec3(1.0,0.98,0.92)*a*1.4, a); }`
  });
}

function merge(list) {
  // 小型合并（避免再引一次 BufferGeometryUtils 的命名冲突）
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return out;
}

export function updateEnv(W, t, camera, px) {
  W.sparkleM.uniforms.uTime.value = t; W.sparkleM.uniforms.uPx.value = px;
  W.sky.position.copy(camera.position); W.sun.position.copy(camera.position).addScaledVector(SUN_DIR, 1300);
}
