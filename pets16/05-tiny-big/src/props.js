// 共享材质（惰性创建、全局复用）+ 常用道具几何（面包屑、木勺、芯片、书、玩具车……）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { tileMaps, woodMaps, noiseBump, fbm, planksMaps, carpetMaps } from './textures.js';

export const V3 = THREE.Vector3;
export const sm01 = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export function M(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
export const RB = (w, h, d, r = 0.3, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));

const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());
const phys = o => new THREE.MeshPhysicalMaterial(o);

// ---------- 材质 ----------
export const MAT = {
  get plasterBump() { return once('pb', () => { const t = noiseBump(256, 6, 9); t.repeat.set(6, 6); return t; }); },
  plaster(hex) { return once('pl' + hex, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, bumpMap: this.plasterBump, bumpScale: 1.5 })); },
  get trim() { return once('trim', () => phys({ color: '#f1ece2', roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25, bumpMap: this.plasterBump, bumpScale: 0.25 })); },
  get steel() { return once('steel', () => phys({ color: '#c9c3b8', metalness: 1, roughness: 0.28, clearcoat: 0.6, envMapIntensity: 1.4 })); },
  get chrome() { return once('chrome', () => phys({ color: '#e8eaee', metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.8 })); },
  get kick() { return once('kick', () => new THREE.MeshStandardMaterial({ color: '#2a2420', roughness: 0.85 })); },
  wood(tone, seed, rot = 0, extra = {}) {
    return once('w' + tone + seed + rot, () => { const w = woodMaps(512, 1024, tone, seed); if (rot) { w.map.rotation = w.bump.rotation = rot; }
      return phys({ map: w.map, bumpMap: w.bump, bumpScale: 2.2, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.3, ...extra }); });
  },
  floorTile(key, opt, size, tex = 1024) {
    return once('ft' + key, () => { const t = tileMaps(tex, opt); const r = 320 / size / (opt.tiles || 2); for (const x of [t.map, t.bump, t.rough]) x.repeat.set(r, r);
      return phys({ map: t.map, bumpMap: t.bump, bumpScale: opt.bump || 2.6, roughnessMap: t.rough, roughness: 1, specularIntensity: 0.85 }); });
  },
  floorPlanks(key, tone, plankW) {
    return once('fp' + key, () => { const t = planksMaps(1024, tone, 4, key.length); const r = 320 / (plankW * 4); for (const x of [t.map, t.bump, t.rough]) x.repeat.set(r, r * 0.5);
      return phys({ map: t.map, bumpMap: t.bump, bumpScale: 2.4, roughnessMap: t.rough, roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.35 }); });
  },
  carpet(key, c1, c2, stripes, rep) {
    return once('cp' + key, () => { const t = carpetMaps(512, c1, c2, stripes, key.length + 3); t.map.repeat.set(rep, rep); t.bump.repeat.set(rep, rep);
      return phys({ map: t.map, bumpMap: t.bump, bumpScale: 5, roughness: 0.95, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(`rgb(${c1.map(v => Math.min(255, v + 70) | 0).join(',')})`) }); });
  },
  get puddle() { return once('pud', () => { const b = noiseBump(256, 14, 21); b.repeat.set(3, 3);
    return phys({ color: '#8fc3d6', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.78, clearcoat: 1, clearcoatRoughness: 0.02, bumpMap: b, bumpScale: 0.6, envMapIntensity: 1.8, depthWrite: false }); }); },
  get juice() { return once('juice', () => { const b = noiseBump(256, 14, 22); b.repeat.set(3, 3);
    return phys({ color: '#f29a2e', roughness: 0.05, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.03, bumpMap: b, bumpScale: 0.5, envMapIntensity: 1.6, depthWrite: false }); }); },
  get drop() { return once('drop', () => phys({ color: '#f4fbff', roughness: 0.02, transmission: 1, thickness: 1.6, ior: 1.33, attenuationColor: new THREE.Color('#bfe6ff'), attenuationDistance: 6, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 })); },
  get dripDrop() { return once('dd', () => phys({ color: '#dff3ff', roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.8, clearcoat: 1, envMapIntensity: 2.2 })); },
  get crumb() { return once('crumb', () => { const b = noiseBump(256, 3.2, 3); b.repeat.set(3, 2); return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, bumpMap: b, bumpScale: 4 }); }); },
  get choc() { return once('choc', () => phys({ color: '#3b1f12', roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.3 })); },
  get sugar() { return once('sugar', () => phys({ color: '#ffffff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4 })); },
  get rubber() { return once('rub', () => phys({ color: '#18181b', roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4, bumpMap: noiseBump(128, 8, 4), bumpScale: 0.8 })); },
  get ceramic() { return once('cer', () => phys({ color: '#f5f3ee', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })); },
  get paper() { return once('paper', () => { const b = noiseBump(256, 2, 7); b.repeat.set(1, 8); return new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: 0.9, bumpMap: b, bumpScale: 1.2 }); }); },
  cloth(hex) { return once('cl' + hex, () => { const b = noiseBump(256, 1.6, 11); b.repeat.set(4, 4); return phys({ color: hex, roughness: 0.75, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(hex).offsetHSL(0, 0, 0.25), bumpMap: b, bumpScale: 1.4 }); }); },
  plastic(hex) { return once('pc' + hex, () => phys({ color: hex, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12 })); },
  metal(hex, r = 0.3) { return once('mt' + hex + r, () => phys({ color: hex, metalness: 1, roughness: r, clearcoat: 0.5, envMapIntensity: 1.5 })); },
  get gold() { return once('gold', () => phys({ color: '#f2c14e', metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2 })); },
  get pcb() { return once('pcb', () => phys({ color: '#1e2a26', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 })); },
  get core() { return once('core', () => new THREE.MeshStandardMaterial({ color: '#ff6a3a', emissive: '#ff4a1c', emissiveIntensity: 3 })); },
  get beam() { return once('beam', () => new THREE.MeshBasicMaterial({ color: '#ffb35a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); },
  get ring() { return once('ring', () => new THREE.MeshBasicMaterial({ color: '#2a3a44', transparent: true, opacity: 0.45, depthWrite: false })); },
  get warn() { return once('warn', () => new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.55, depthWrite: false })); },
  get glowBasic() { return once('gb', () => new THREE.MeshBasicMaterial({ color: '#ffcf8a' })); },
  get dark() { return once('dark', () => new THREE.MeshStandardMaterial({ color: '#141210', roughness: 1 })); }
};

// ---------- 面包屑：破碎平面 + 气孔 + 外壳/断面两色 ----------
const crumbGeoCache = {};
export function crumbGeo(seed, flat = 0.7) {
  const key = seed + '_' + flat; if (crumbGeoCache[key]) return crumbGeoCache[key];
  const g0 = new THREE.IcosahedronGeometry(1, 4); g0.deleteAttribute('normal'); g0.deleteAttribute('uv');
  const g = mergeVertices(g0), p = g.attributes.position, col = [];
  const v = new V3(), c = new THREE.Color(), cA = new THREE.Color('#8a5224'), cB = new THREE.Color('#e2c48e'), cC = new THREE.Color('#5a3010'), cP = new THREE.Color('#a8844e');
  // 3–4 个随机断裂面
  let s = seed * 97 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const planes = []; for (let k = 0; k < 3 + (seed % 2); k++) { const n = new V3(rnd() - 0.5, rnd() * 0.9 - 0.2, rnd() - 0.5).normalize(); planes.push([n, 0.45 + rnd() * 0.3]); }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.7 + seed * 3.1, v.y * 1.7 + v.z * 1.3, seed, 4) * 0.7 + fbm(v.x * 7 + v.z * 3, v.y * 7 - v.z * 2, seed + 5, 2) * 0.3;
    v.multiplyScalar(0.7 + n * 0.6);
    let cut = 0;
    for (const [pn, d] of planes) { const e = v.dot(pn) - d; if (e > 0) { v.addScaledVector(pn, -e); cut = 1; } }
    // 气孔：高频噪声挖坑（断面上更多）
    const pit = sm01((fbm(v.x * 9 + 3, v.z * 9 - v.y * 4, seed + 8, 2) - (cut ? 0.56 : 0.64)) * 9);
    v.multiplyScalar(1 - pit * (cut ? 0.12 : 0.07));
    v.y *= flat; p.setXYZ(i, v.x, v.y, v.z);
    const t = fbm(v.x * 5, v.z * 5 + seed, seed + 4, 2);
    if (cut) c.copy(cB).lerp(cP, pit * 0.8 + t * 0.2); else c.copy(cA).lerp(cC, t * 0.6 + pit * 0.3);
    col.push(c.r, c.g, c.b);
  }
  const uv = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); uv.push(Math.atan2(v.z, v.x) / (Math.PI * 2) + 0.5, Math.acos(Math.max(-1, Math.min(1, v.y))) / Math.PI); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.userData.shared = true;
  return (crumbGeoCache[key] = g);
}

// ---------- 能量芯片（目标）：PCB + 金针脚 + 发光核心 + 光柱 ----------
export function makeChip(scale = 1) {
  const g = new THREE.Group();
  const spin = new THREE.Group(); g.add(spin);
  spin.add(M(RB(0.9, 0.14, 0.9, 0.06), MAT.pcb));
  spin.add(M(RB(0.5, 0.1, 0.5, 0.05), MAT.gold, 0, 0.09, 0));
  spin.add(M(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20), MAT.core, 0, 0.15, 0));
  for (let k = 0; k < 4; k++) for (let j = -2; j <= 2; j++) {
    const pin = M(new THREE.BoxGeometry(0.06, 0.04, 0.16), MAT.gold);
    const a = k * Math.PI / 2; pin.position.set(Math.sin(a) * 0.5 + Math.cos(a) * j * 0.15, 0, Math.cos(a) * 0.5 - Math.sin(a) * j * 0.15); pin.rotation.y = a; spin.add(pin);
  }
  spin.position.y = 0.6; spin.rotation.x = 0.35;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 30, 16, 1, true), MAT.beam); beam.position.y = 15; g.add(beam);
  const halo = new THREE.PointLight('#ff8a3a', 6, 6, 1.5); halo.position.y = 0.9; g.add(halo);
  g.scale.setScalar(scale);
  return { group: g, spin, beam, halo };
}

// ---------- 木勺 ----------
export function makeSpoon(len = 1) {
  const mat = MAT.wood('beech', 12, 0, { roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.6, sheen: 0.3, sheenColor: new THREE.Color('#ffe0b0'), bumpScale: 2.6 });
  const spoon = new THREE.Group();
  const handleCurve = new THREE.SplineCurve([new THREE.Vector2(0.55, 0), new THREE.Vector2(0.72, 4), new THREE.Vector2(0.62, 12), new THREE.Vector2(0.95, 18), new THREE.Vector2(0.001, 18.6)].map(v => v.multiply(new THREE.Vector2(1, len))));
  const hg = new THREE.LatheGeometry(handleCurve.getSpacedPoints(40), 36); hg.rotateZ(-Math.PI / 2); hg.computeVertexNormals();
  const handle = M(hg, mat, 3.6, 0.72, 0); handle.scale.set(1, 0.85, 1); spoon.add(handle);
  const bowlMat = once('bowlMat', () => { const m = mat.clone(); m.side = THREE.DoubleSide; return m; });
  const bowl = M(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), bowlMat, 0.2, 1.15, 0); bowl.scale.set(3.6, 1.15, 2.6); bowl.rotation.x = Math.PI; spoon.add(bowl);
  const lip = M(new THREE.TorusGeometry(1, 0.08, 10, 48), mat, 0.2, 1.12, 0); lip.rotation.x = Math.PI / 2; lip.scale.set(3.55, 2.55, 3); spoon.add(lip);
  return spoon;
}

// ---------- 大书（站立，可推倒）：布面封皮 + 纸页 + 书脊烫金线 ----------
export function makeBook(w, h, t, coverHex) {
  const g = new THREE.Group();
  const cover = MAT.cloth(coverHex);
  g.add(M(RB(w, h, t, 0.25), cover, 0, h / 2, t / 2));
  g.add(M(new THREE.BoxGeometry(w - 0.7, h - 0.5, t + 0.02 - 0.5), MAT.paper, 0.36, h / 2, t / 2)); // 页边（露在开口侧）
  for (const y of [h * 0.12, h * 0.88]) g.add(M(new THREE.BoxGeometry(0.06, 0.25, t + 0.04), MAT.gold, -w / 2 - 0.01, y, t / 2));
  return g;
}

// ---------- 玩具车：圆角车身、车窗、轮子、车灯 ----------
export function makeToyCar(len, w, h, hex) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = MAT.plastic(hex);
  body.add(M(RB(len, h * 0.5, w, 0.5), paint, 0, h * 0.42, 0));
  body.add(M(RB(len * 0.55, h * 0.38, w * 0.86, 0.45), paint, -len * 0.06, h * 0.82, 0));
  const glass = MAT.plastic('#22303a');
  for (const s of [-1, 1]) body.add(M(new THREE.BoxGeometry(len * 0.42, h * 0.24, 0.05), glass, -len * 0.06, h * 0.84, s * w * 0.43));
  body.add(M(new THREE.BoxGeometry(0.05, h * 0.24, w * 0.72), glass, len * 0.22, h * 0.84, 0));
  const wheels = [];
  const wg = new THREE.CylinderGeometry(h * 0.24, h * 0.24, w * 0.18, 22); wg.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = M(wg, MAT.rubber, sx * len * 0.32, h * 0.24, sz * w * 0.46); body.add(wh); wheels.push(wh);
    const hub = M(new THREE.CylinderGeometry(h * 0.11, h * 0.11, w * 0.2, 14).rotateX(Math.PI / 2), MAT.chrome, sx * len * 0.32, h * 0.24, sz * w * 0.47); body.add(hub); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) body.add(M(new THREE.SphereGeometry(h * 0.07, 10, 8), e > 0 ? MAT.core : MAT.plastic('#ff2a2a'), e * len * 0.5, h * 0.48, s * w * 0.3));
  return { group: g, body, wheels };
}

// ---------- 木积木（字母面） ----------
const letterTex = {};
export function blockMat(letter, hex) {
  const k = letter + hex; if (letterTex[k]) return letterTex[k];
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const w = woodMaps(256, 256, 'beech', letter.charCodeAt(0));
  x.fillStyle = '#e6c08a'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = hex; x.fillRect(18, 18, 220, 220);
  x.fillStyle = '#fff6e0'; x.font = 'bold 170px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(letter, 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (letterTex[k] = phys({ map: t, bumpMap: w.bump, bumpScale: 1.2, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
}

// 不规则水洼形状（圆角矩形 + 噪声边缘）
export function puddleGeo(w, d, seed = 1) {
  const sh = new THREE.Shape(), N = 64;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
    const sq = Math.pow(Math.abs(cx), 0.35) * Math.sign(cx), sz = Math.pow(Math.abs(cz), 0.35) * Math.sign(cz);
    const n = 1 + (fbm(cx * 2 + seed, cz * 2, seed, 3) - 0.5) * 0.18;
    const x = sq * w / 2 * n, z = sz * d / 2 * n;
    i ? sh.lineTo(x, z) : sh.moveTo(x, z);
  }
  const g = new THREE.ShapeGeometry(sh, 2); g.rotateX(-Math.PI / 2);
  // ShapeGeometry 的 UV 是世界尺寸，缩放到 0..1 给 bumpMap
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 12, uv.getY(i) / 12);
  return g;
}
