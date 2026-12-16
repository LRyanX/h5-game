// 第一关场景：夜色中的彩虹桥，桥面尽头被冰霜侵蚀，冰霜巨人小兵列阵。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { skyGradient } from '../../kit/kit.js';
import * as T from './tex.js';

export const BRIDGE_W = 5.2;
const V = (x, y) => new THREE.Vector2(x, y);
function mesh(g, m, parent, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; parent && parent.add(o); return o; }

export function buildWorld(scene) {
  const W = new THREE.Group(); scene.add(W);
  // ---------- 天空 ----------
  scene.background = skyGradient(['#070d22', '#14224a', '#2b4a86', '#3f6299', '#6688bd']);
  scene.fog = new THREE.Fog(0x5272a8, 34, 240);
  // 星
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 500; i++) { const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.2, r = 160; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  W.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 0.9, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.85 })));
  // 极光丝带（少量）
  const auroraC = document.createElement('canvas'); auroraC.width = 256; auroraC.height = 64;
  const ag = auroraC.getContext('2d'); const agr = ag.createLinearGradient(0, 0, 0, 64);
  agr.addColorStop(0, 'rgba(120,255,220,0)'); agr.addColorStop(0.6, 'rgba(120,230,255,.55)'); agr.addColorStop(1, 'rgba(150,120,255,0)');
  ag.fillStyle = agr; ag.fillRect(0, 0, 256, 64);
  const auroraT = new THREE.CanvasTexture(auroraC); auroraT.colorSpace = THREE.SRGBColorSpace;
  const auroraM = new THREE.MeshBasicMaterial({ map: auroraT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, opacity: 0.55 });
  for (let k = 0; k < 2; k++) {
    const g = new THREE.PlaneGeometry(220, 26, 40, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 0.03 + k * 2) * 18); p.setY(i, p.getY(i) + Math.sin(x * 0.05 + k) * 4); }
    const a = mesh(g, auroraM, W, false, false); a.position.set(-10 + k * 25, 34 + k * 8, -110 - k * 10); a.rotation.y = 0.2 - k * 0.4;
  }

  // ---------- 彩虹桥 ----------
  const bt = T.skybridge();
  const LEN = 80, Z0 = 10;
  for (const t of [bt.map, bt.emissive, bt.rough]) t.repeat.set(1, LEN / BRIDGE_W);
  const deckM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: bt.map, emissive: 0xffffff, emissiveMap: bt.emissive, emissiveIntensity: 0.38, roughness: 0.55, roughnessMap: bt.rough, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.03, specularIntensity: 0.08 });
  const deck = mesh(new THREE.PlaneGeometry(BRIDGE_W, LEN), deckM, W, false, true);
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, Z0 - LEN / 2);
  // 桥体：深色金属腹板
  const darkMetal = new THREE.MeshPhysicalMaterial({ color: 0x2a3142, metalness: 0.9, roughness: 0.42, roughnessMap: T.speckle(256, 80, 200) });
  const hull = mesh(new THREE.BoxGeometry(BRIDGE_W - 0.1, 0.5, LEN), darkMetal, W, false, true); hull.position.set(0, -0.26, Z0 - LEN / 2);
  // 金色护栏（阿斯加德金）
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xd8ab55, metalness: 1, roughness: 0.26, roughnessMap: T.brushed(), clearcoat: 0.5, clearcoatRoughness: 0.15 });
  for (const s of [-1, 1]) {
    const rail = mesh(new RoundedBoxGeometry(0.34, 0.26, LEN, 3, 0.07), gold, W); rail.position.set(s * (BRIDGE_W / 2 + 0.05), 0.07, Z0 - LEN / 2);
    const lip = mesh(new RoundedBoxGeometry(0.2, 0.12, LEN, 2, 0.04), darkMetal, W); lip.position.set(s * (BRIDGE_W / 2 + 0.12), -0.12, Z0 - LEN / 2);
  }
  // 护栏立柱：金色 Lathe 灯柱，顶上一枚发光水晶
  const postG = new THREE.LatheGeometry([V(0, 0), V(0.2, 0), V(0.2, 0.08), V(0.12, 0.14), V(0.1, 0.6), V(0.14, 0.66), V(0.16, 0.74), V(0.08, 0.8), V(0, 0.82)], 24);
  const gemM = new THREE.MeshPhysicalMaterial({ color: 0x9fd4ff, emissive: 0x4aa8ff, emissiveIntensity: 1.6, roughness: 0.05, transmission: 0.0, clearcoat: 1 });
  const gemG = new THREE.OctahedronGeometry(0.11, 0);
  const posts = new THREE.InstancedMesh(postG, gold, 40), gems = new THREE.InstancedMesh(gemG, gemM, 40);
  posts.castShadow = true; posts.receiveShadow = true;
  const mtx = new THREE.Matrix4(); let n = 0;
  for (let z = Z0 - 2; z > Z0 - LEN; z -= 4) for (const s of [-1, 1]) {
    if (n >= 40) break;
    mtx.makeTranslation(s * (BRIDGE_W / 2 + 0.05), 0.2, z); posts.setMatrixAt(n, mtx);
    mtx.compose(new THREE.Vector3(s * (BRIDGE_W / 2 + 0.05), 1.12, z), new THREE.Quaternion(), new THREE.Vector3(1, 1.6, 1)); gems.setMatrixAt(n, mtx); n++;
  }
  posts.count = gems.count = n; W.add(posts, gems);

  // ---------- 冰 ----------
  const iceT = T.ice(); iceT.repeat.set(2, 2);
  const iceM = new THREE.MeshPhysicalMaterial({ color: 0xc4e2ff, map: iceT, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.85, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 1 });
  // 冰板：不规则轮廓挤出 + 倒角，透明厚冰（侧面倒角吃高光）
  const crackT = T.ice(); crackT.repeat.set(1.5, 1.5); crackT.colorSpace = THREE.NoColorSpace;
  // 不依赖 transmission（移动端开销大、无头渲染下也不稳定）：半透明 + 清漆 + 倒角边吃高光
  const slabM = new THREE.MeshPhysicalMaterial({ color: 0x6fb0f0, roughness: 0.04, bumpMap: crackT, bumpScale: 1.2, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, emissive: 0x1d5aa8, emissiveIntensity: 0.35 });
  const frostM = slabM;
  const rnd = (() => { let s = 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  function slabGeo(rx, rz, h) {
    const sh = new THREE.Shape(), N = 16;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 + (rnd() - 0.5) * 0.25, k = 0.6 + rnd() * 0.45; const x = Math.cos(a) * rx * k, y = Math.sin(a) * rz * k; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelThickness: h * 0.6, bevelSize: Math.min(rx, rz) * 0.14, bevelSegments: 2, steps: 1 });
    g.rotateX(-Math.PI / 2); g.computeVertexNormals();
    return g;
  }
  const slabs = [[0.1, -11.4, 2.2, 1.6, 0.09], [-1.4, -7.9, 1.0, 0.8, 0.07], [1.5, -8.6, 0.95, 0.75, 0.07], [0.2, -6.0, 0.42, 0.32, 0.05], [-0.9, -15, 1.9, 1.7, 0.1], [1.2, -18.5, 2.0, 1.8, 0.11], [0, -23, 2.4, 2.6, 0.12]];
  const edgeM = new THREE.LineBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [x, z, rx, rz, h] of slabs) {
    const sg = slabGeo(rx, rz, h), o = mesh(sg, slabM, W, true, true); o.position.set(x, 0.0, z); o.rotation.y = rnd() * 3;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(sg, 25), edgeM); o.add(e); // 倒角边亮线：冰板边缘高光
  }
  // 冰刺簇：从护栏外侧和桥面钻出
  const shardG = new THREE.ConeGeometry(0.22, 1, 5, 1); shardG.translate(0, 0.5, 0);
  const crystG = new THREE.OctahedronGeometry(0.5, 0);
  const shards = [];
  function cluster(x, z, scale, count) {
    for (let i = 0; i < count; i++) {
      const o = mesh(i % 3 === 2 ? crystG : shardG, iceM, W);
      const h = scale * (0.6 + rnd() * 0.9);
      o.position.set(x + (rnd() - 0.5) * scale * 0.9, 0, z + (rnd() - 0.5) * scale * 0.9);
      o.scale.set(scale * (0.5 + rnd() * 0.5), h * (i % 3 === 2 ? 0.7 : 1.4), scale * (0.5 + rnd() * 0.5));
      o.rotation.set((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7 + (x > 0 ? -0.25 : 0.25));
      shards.push(o);
    }
  }
  cluster(-2.9, -6, 0.8, 4); cluster(3.0, -8.5, 0.9, 5); cluster(-3.0, -12, 1.1, 5); cluster(3.1, -15, 1.2, 5);
  cluster(-2.2, -19, 1.4, 6); cluster(2.3, -21, 1.5, 6); cluster(0, -26, 2.2, 7);

  // ---------- 远景：雾中冰峰剪影 + 多层云海 ----------
  const peakM = new THREE.MeshStandardMaterial({ color: 0x5677ab, roughness: 0.6, metalness: 0 });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.ConeGeometry(14 + rnd() * 16, 30 + rnd() * 40, 28, 10), p = g.attributes.position;
    const ph = rnd() * 10;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x);
      const n = 1 + 0.18 * Math.sin(a * 5 + ph + y * 0.08) + 0.08 * Math.sin(a * 13 + ph * 2 + y * 0.2);
      p.setXYZ(k, x * n, y, z * n);
    }
    g.computeVertexNormals();
    const side = i % 2 ? 1 : -1, b = mesh(g, peakM, W, false, false);
    b.position.set(side * (35 + rnd() * 70), 6, -130 - rnd() * 60);
  }
  // 云海：底层深色 + 三层半透明云片，越高越淡
  const seaM = new THREE.MeshBasicMaterial({ color: 0x223a68 });
  const sea = mesh(new THREE.PlaneGeometry(600, 600), seaM, W, false, false); sea.rotation.x = -Math.PI / 2; sea.position.y = -7;
  const cloudLayers = [];
  [[-5.8, 0x6f90c4, 0.85, 5], [-4.2, 0x8aa8da, 0.5, 7], [-2.8, 0xa9c2ea, 0.22, 9]].forEach(([y, col, op, rep], k) => {
    const t = T.clouds(k, 1); t.repeat.set(rep, rep); t.offset.set(k * 0.3, k * 0.17);
    const m = new THREE.MeshBasicMaterial({ map: t, color: col, transparent: true, opacity: op, depthWrite: false });
    const c = mesh(new THREE.PlaneGeometry(600, 600), m, W, false, false); c.rotation.x = -Math.PI / 2; c.position.y = y; cloudLayers.push(t);
  });

  // ---------- 冰霜巨人小兵 ----------
  const giantMats = {
    // 半透明多面冰皮：透射 + 清漆，平直着色出棱面
    shell: new THREE.MeshPhysicalMaterial({ color: 0x6aa6e8, roughness: 0.08, transparent: true, opacity: 0.5, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.04, flatShading: true, specularIntensity: 1 }),
    core: new THREE.MeshPhysicalMaterial({ color: 0x0d1d3d, roughness: 0.3, flatShading: true, clearcoat: 0.6, emissive: 0x06142e, emissiveIntensity: 0.5 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
    glow: new THREE.SpriteMaterial({ map: glowTex(), color: 0xff1a00, opacity: 0.8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    spike: iceM,
    // 深色兽皮腰围：粗糙、带毛丝 bump 和 sheen
    fur: new THREE.MeshPhysicalMaterial({ color: 0x2b211b, roughness: 0.95, bumpMap: T.hairStrands(), bumpScale: 3, sheen: 0.8, sheenColor: 0x8a7766, sheenRoughness: 0.6 }),
    belt: new THREE.MeshPhysicalMaterial({ color: 0x1a2c50, roughness: 0.15, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true }),
    // 冰盾：半透明青色，清漆
    shield: new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, emissive: 0x2a8cc8, emissiveIntensity: 0.5, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, flatShading: true, depthWrite: false }),
    ring: new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
  };

  return { W, deck, deckM, shards, iceM, frostM, gold, cloudLayers, giantMats };
}

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

// 冰霜巨人小兵：佝偻、宽肩、小头、红眼发光；深色内核 + 半透明多面冰壳；肩背长冰刺
const MG = {
  chunk: new THREE.IcosahedronGeometry(1, 1),
  rock: new THREE.DodecahedronGeometry(1, 0),
  spike: (() => { const g = new THREE.ConeGeometry(1, 1, 5); g.translate(0, 0.5, 0); return g; })(),
  eye: new THREE.SphereGeometry(1, 8, 6)
};
const FUR_G = (() => { const g = new THREE.CylinderGeometry(1, 1.25, 1, 14, 2, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.4) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) - (Math.sin(a * 7) * 0.5 + 0.5) * 0.45); } g.computeVertexNormals(); return g; })();
const SHIELD_G = new THREE.SphereGeometry(1, 8, 5, Math.PI * 0.2, Math.PI * 0.6, Math.PI * 0.15, Math.PI * 0.6);
const RING_G = new THREE.RingGeometry(0.75, 1, 32).rotateX(-Math.PI / 2);
export function buildMinion(M, boss = false) {
  const g = new THREE.Group();
  const S = 0.9;
  const glows = [];
  const part = (geo, m, x, y, z, sx, sy, sz, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x * S, y * S, z * S); o.scale.set(sx * S, sy * S, sz * S); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const iceLimb = (x, y, z, sx, sy, sz, rot = [0, 0, 0], parent = g) => {
    const s = part(MG.chunk, M.shell, x, y, z, sx, sy, sz, parent); s.rotation.set(...rot);
    const c = part(MG.rock, M.core, x, y, z, sx * 0.84, sy * 0.84, sz * 0.84, parent); c.rotation.set(...rot);
    return s;
  };
  for (const sx of [-1, 1]) { iceLimb(sx * 0.17, 0.26, 0, 0.12, 0.27, 0.13, [0, 0, sx * 0.15]); iceLimb(sx * 0.2, 0.06, 0.05, 0.13, 0.07, 0.17); }
  // 兽皮腰围 + 冰甲腰带
  part(FUR_G, M.fur, 0, 0.55, 0, 0.27, 0.2, 0.23);
  for (let k = 0; k < 7; k++) { const a = -1.3 + k * 0.43; const pl = part(MG.rock, M.belt, Math.sin(a) * 0.28, 0.64, Math.cos(a) * 0.23, 0.07, 0.05, 0.03); pl.rotation.y = a; }
  const up = new THREE.Group(); up.position.set(0, 0.6 * S, 0); up.rotation.x = 0.42; g.add(up);
  iceLimb(0, 0.32, 0, 0.32, 0.36, 0.26, [0, 0, 0], up);
  iceLimb(0, 0.12, 0.02, 0.24, 0.2, 0.2, [0, 0, 0], up);
  const arms = [];
  for (const sx of [-1, 1]) {
    iceLimb(sx * 0.36, 0.52, -0.02, 0.2, 0.17, 0.19, [0, 0, sx * 0.4], up);
    const arm = new THREE.Group(); arm.position.set(sx * 0.44 * S, 0.48 * S, 0.02); arm.rotation.set(-0.35, 0, sx * 0.18); up.add(arm); arms.push(arm);
    iceLimb(0, -0.2, 0, 0.1, 0.22, 0.1, [0, 0, 0], arm);
    iceLimb(0, -0.5, 0.04, 0.085, 0.2, 0.085, [0.2, 0, 0], arm);
    iceLimb(0, -0.74, 0.08, 0.13, 0.12, 0.13, [0, 0.5, 0], arm);
    for (let k = 0; k < 3; k++) { const sp = part(MG.spike, M.spike, sx * (0.32 + k * 0.08), 0.6, -0.05 - k * 0.06, 0.05, 0.3 - k * 0.06, 0.05, up); sp.rotation.set(-0.5 - k * 0.2, 0, -sx * (0.4 + k * 0.3)); }
  }
  const head = new THREE.Group(); head.position.set(0, 0.6 * S, 0.17 * S); head.rotation.x = -0.35; up.add(head);
  iceLimb(0, 0.04, 0, 0.11, 0.1, 0.11, [0, 0, 0], head);
  part(MG.rock, M.core, 0, 0.08, 0.07, 0.12, 0.035, 0.06, head);
  for (const sx of [-1, 1]) {
    part(MG.eye, M.eye, sx * 0.042, 0.045, 0.095, 0.017, 0.012, 0.012, head);
    const gl = new THREE.Sprite(M.glow); gl.position.set(sx * 0.042 * S, 0.045 * S, 0.11 * S); gl.scale.setScalar(0.055); head.add(gl); glows.push(gl);
  }
  if (boss) for (let k = 0; k < 5; k++) { const sp = part(MG.spike, M.spike, (k - 2) * 0.045, 0.1, -0.02, 0.025, 0.16 + (2 - Math.abs(k - 2)) * 0.05, 0.025, head); sp.rotation.z = (2 - k) * 0.3; }
  for (let k = 0; k < 5; k++) { const sp = part(MG.spike, M.spike, (k % 2 ? 0.07 : -0.07), 0.62 - k * 0.12, -0.2 + k * 0.01, 0.05, 0.34 - k * 0.04, 0.05, up); sp.rotation.set(-1.2 + k * 0.08, 0, (k % 2 ? -0.3 : 0.3)); }
  // 冰盾（默认隐藏）：挡在身前的弧形多面冰壳
  const shield = new THREE.Mesh(SHIELD_G, M.shield); shield.position.set(0, 0.75, 0.05); shield.scale.set(0.62, 0.75, 0.62); shield.visible = false; g.add(shield);
  // 预判命中圈（默认隐藏）
  const ring = new THREE.Mesh(RING_G, M.ring); ring.position.y = 0.03; ring.scale.setScalar(0.5); ring.visible = false; g.add(ring);
  g.userData = { up, head, arms, glows, shield, ring };
  return g;
}
