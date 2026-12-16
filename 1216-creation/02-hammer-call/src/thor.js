// 雷神模型：全部几何体自建。正面朝 +z，脚底在原点，身高约 1.95。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';

const V = (x, y) => new THREE.Vector2(x, y);

export function makeMaterials() {
  const sc = T.scales(); sc.repeat.set(10, 7);
  const brushed = T.brushed(), face = T.hammerFace(), leatherT = T.leather(), weaveT = T.weave(), hairT = T.hairStrands(), spk = T.speckle(256, 70, 190);
  weaveT.repeat.set(6, 8);
  const M = {
    // 银甲：抛光不锈钢感，环境反射 + 轻清漆
    silver: new THREE.MeshPhysicalMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.22, roughnessMap: brushed, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
    silverDark: new THREE.MeshPhysicalMaterial({ color: 0x8d949f, metalness: 1, roughness: 0.38, roughnessMap: brushed }),
    // 锤头：厚重拉丝钢，各向异性高光
    hammer: new THREE.MeshPhysicalMaterial({ color: 0xaab1bb, metalness: 1, roughness: 0.34, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.6, anisotropy: 0.7, clearcoat: 0.25, clearcoatRoughness: 0.3 }),
    hammerFace: new THREE.MeshPhysicalMaterial({ color: 0xb4bbc5, metalness: 1, roughness: 0.3, roughnessMap: face, bumpMap: face, bumpScale: 3.2 }),
    // 皮革：缠柄、腰带、靴
    leather: new THREE.MeshPhysicalMaterial({ color: 0x5a3720, roughness: 0.62, roughnessMap: leatherT, bumpMap: leatherT, bumpScale: 2.5, clearcoat: 0.15, clearcoatRoughness: 0.6 }),
    boot: new THREE.MeshPhysicalMaterial({ color: 0x2e2420, roughness: 0.55, bumpMap: spk, bumpScale: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
    // 战衣：深色鳞甲皮革
    suit: new THREE.MeshPhysicalMaterial({ color: 0x1a1d26, roughness: 0.48, roughnessMap: sc, bumpMap: sc, bumpScale: 2.2, metalness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    mail: new THREE.MeshPhysicalMaterial({ color: 0x3a3f4a, roughness: 0.45, metalness: 0.75, bumpMap: spk, bumpScale: 2.2 }),
    pants: new THREE.MeshPhysicalMaterial({ color: 0x2a2624, roughness: 0.85, bumpMap: weaveT, bumpScale: 0.8, sheen: 0.4, sheenColor: 0x556070, sheenRoughness: 0.6 }),
    // 披风：天鹅绒般的红布，sheen 做布料边缘泛光
    cape: new THREE.MeshPhysicalMaterial({ color: 0x8c0c16, vertexColors: true, roughness: 0.85, bumpMap: weaveT, bumpScale: 1.2, sheen: 0.3, sheenColor: 0xb83028, sheenRoughness: 0.55, side: THREE.DoubleSide }),
    skin: new THREE.MeshPhysicalMaterial({ color: 0xe7b394, roughness: 0.55, sheen: 0.3, sheenColor: 0xffc2a0, clearcoat: 0.08 }),
    hair: new THREE.MeshPhysicalMaterial({ color: 0xd8a94a, roughness: 0.42, bumpMap: hairT, bumpScale: 1.6, sheen: 0.8, sheenColor: 0xfff0b0, sheenRoughness: 0.35 }),
    beard: new THREE.MeshPhysicalMaterial({ color: 0xb98634, roughness: 0.62, bumpMap: hairT, bumpScale: 2.2, sheen: 0.5, sheenColor: 0xffe0a0, sheenRoughness: 0.4 }),
    eye: new THREE.MeshPhysicalMaterial({ color: 0x1b3d6e, roughness: 0.15, clearcoat: 1 }),
    lip: new THREE.MeshPhysicalMaterial({ color: 0x5a2e26, roughness: 0.5 }),
    sclera: new THREE.MeshPhysicalMaterial({ color: 0xe6ddd2, roughness: 0.3, clearcoat: 0.6 })
  };
  hairT.repeat.set(3, 1);
  M.capeHem = M.cape.clone(); M.capeHem.vertexColors = false; M.capeHem.color.set(0x6e0a12);
  return M;
}

function mesh(g, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  if (parent) parent.add(o); return o;
}

// 胸前银盘：同心圆凸环 + 中心凸起（Lathe 截面），面朝 +y，需要旋转到法线方向
function discGeo(r) {
  const p = [V(r * 0.3, 0.03), V(r * 0.22, 0.034), V(r * 0.1, 0.036), V(0, 0.036)];
  const ring = [V(r, 0), V(r, 0.006), V(r * 0.97, 0.014), V(r * 0.9, 0.02), V(r * 0.84, 0.018), V(r * 0.78, 0.013), V(r * 0.7, 0.013), V(r * 0.64, 0.019), V(r * 0.55, 0.022), V(r * 0.46, 0.018), V(r * 0.4, 0.016), V(r * 0.34, 0.022)];
  return new THREE.LatheGeometry([...ring, ...p], 40);
}

export function buildMjolnir(M) {
  const g = new THREE.Group();
  const L = 0.36, W = 0.21;
  // 锤头本体（长轴沿 x），柄沿 -y 伸出；锤的原点 = 握把中点
  const head = new THREE.Group(); head.position.y = 0.27; g.add(head);
  mesh(new RoundedBoxGeometry(L, W, W, 4, 0.025), M.hammer, 0, 0, 0, head);
  // 两端刻纹面板（略凸出）
  const plate = new RoundedBoxGeometry(0.022, W * 0.86, W * 0.86, 3, 0.008);
  const faceG = new THREE.PlaneGeometry(W * 0.8, W * 0.8);
  for (const s of [-1, 1]) {
    mesh(plate, M.hammer, s * (L / 2 + 0.004), 0, 0, head);
    const f = mesh(faceG, M.hammerFace, s * (L / 2 + 0.0155), 0, 0, head); f.rotation.y = s * Math.PI / 2;
    // 靠近两端的凸起环带
    mesh(new RoundedBoxGeometry(0.03, W + 0.016, W + 0.016, 3, 0.01), M.silverDark, s * (L / 2 - 0.05), 0, 0, head);
  }
  // 中段的竖向刻线（四面浅槽用暗钢细条表现）
  const groove = new THREE.BoxGeometry(0.006, W + 0.004, W + 0.004);
  for (const x of [-0.07, 0.07]) mesh(groove, M.silverDark, x, 0, 0, head);
  // 柄座
  mesh(new THREE.CylinderGeometry(0.034, 0.04, 0.03, 20), M.silverDark, 0, 0.27 - W / 2 - 0.012, 0, g);
  // 皮革缠柄
  const hg = new THREE.CylinderGeometry(0.023, 0.025, 0.3, 20, 1);
  const ht = M.leather.bumpMap; ht.repeat.set(1, 3);
  mesh(hg, M.leather, 0, 0.0, 0, g);
  // 柄尾：银箍 + 球形尾 + 皮绳圈
  const pom = new THREE.LatheGeometry([V(0, -0.06), V(0.02, -0.058), V(0.032, -0.045), V(0.03, -0.025), V(0.026, -0.012), V(0.03, 0), V(0.026, 0.006), V(0, 0.006)], 24);
  mesh(pom, M.silver, 0, -0.15, 0, g);
  const loop = mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 24), M.leather, 0, -0.26, 0, g);
  loop.scale.set(0.6, 1.4, 1);
  return g;
}

export function buildThor(M) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);

  // ---------- 腿 ----------
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.115, 0.94, 0); body.add(leg);
    mesh(new THREE.CapsuleGeometry(0.1, 0.3, 6, 16), M.pants, 0, -0.2, 0, leg);
    // 膝甲
    { const kp = mesh(new THREE.SphereGeometry(0.07, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.silverDark, 0, -0.43, 0.06, leg); kp.rotation.x = Math.PI / 2.2; kp.scale.set(1, 0.45, 1.15); }
    mesh(new THREE.CapsuleGeometry(0.076, 0.3, 6, 16), M.pants, 0, -0.6, -0.01, leg);
    // 护胫：前半圆银甲
    const gr = mesh(new THREE.CylinderGeometry(0.086, 0.075, 0.26, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84), M.silver, 0, -0.62, -0.005, leg);
    gr.material = M.silver;
    // 靴
    mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.16, 18), M.boot, 0, -0.82, -0.01, leg);
    mesh(new RoundedBoxGeometry(0.15, 0.1, 0.27, 3, 0.04), M.boot, 0, -0.89, 0.04, leg);
    mesh(new THREE.TorusGeometry(0.087, 0.012, 8, 24), M.silverDark, 0, -0.745, -0.01, leg).rotation.x = Math.PI / 2;
    legs.push(leg);
  }
  legs[0].rotation.z = 0.05; legs[1].rotation.z = -0.05;

  // ---------- 躯干（扁椭圆 Lathe） ----------
  const torsoP = [V(0.0, 0.88), V(0.175, 0.9), V(0.19, 1.0), V(0.212, 1.12), V(0.262, 1.28), V(0.288, 1.4), V(0.284, 1.48), V(0.24, 1.545), V(0.13, 1.585), V(0.07, 1.6), V(0, 1.6)];
  const torsoGeo = new THREE.LatheGeometry(torsoP, 40); const ZS = 0.66;
  const torso = mesh(torsoGeo, M.suit, 0, 0, 0, body); torso.scale.z = ZS;
  const rAt = y => { for (let i = 1; i < torsoP.length; i++) if (torsoP[i].y >= y) { const a = torsoP[i - 1], b = torsoP[i]; return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y); } return 0; };
  // 胸甲边：前胸一道银色"V"领口和两条竖向银边（细胶囊）
  const trim = new THREE.CapsuleGeometry(0.011, 0.36, 4, 8);
  for (const s of [-1, 1]) { const t = mesh(trim, M.silverDark, s * 0.185, 1.3, 0, body); t.position.z = ZS * Math.sqrt(Math.max(0, rAt(1.3) ** 2 - 0.185 ** 2)) + 0.004; t.rotation.z = s * 0.08; }
  // 六枚银盘：2 列 × 3 行
  const dg = discGeo(0.068);
  for (const [x, y] of [[-0.1, 1.42], [0.1, 1.42], [-0.098, 1.285], [0.098, 1.285], [-0.09, 1.15], [0.09, 1.15]]) {
    const r = rAt(y), z = ZS * Math.sqrt(Math.max(0, r * r - x * x));
    const n = new THREE.Vector3(x / (r * r), 0.12, z / ((ZS * r) ** 2)).normalize();
    const d = mesh(dg, M.silver, x, y, z - 0.008, body);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  }
  // 胸甲下沿与领口银边
  const seam = mesh(new THREE.TorusGeometry(0.21, 0.008, 6, 40), M.silverDark, 0, 1.08, 0, body); seam.rotation.x = Math.PI / 2; seam.scale.y = ZS * 1.02;
  const collar = mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 28), M.silverDark, 0, 1.585, 0.0, body); collar.rotation.x = Math.PI / 2; collar.scale.y = 0.85;
  // 腰带 + 扣
  const belt = mesh(new THREE.CylinderGeometry(0.19, 0.185, 0.07, 32, 1, true), M.leather, 0, 0.95, 0, body); belt.scale.z = ZS * 1.05;
  M.leather.side = THREE.DoubleSide;
  mesh(new RoundedBoxGeometry(0.09, 0.07, 0.03, 3, 0.012), M.silver, 0, 0.95, 0.128, body);
  // 皮甲裙片
  const flap = new RoundedBoxGeometry(0.1, 0.17, 0.02, 2, 0.008);
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.38; if (Math.abs(a) < 0.2) continue;
    const f = mesh(flap, M.boot, Math.sin(a) * 0.19, 0.85, Math.cos(a) * 0.19 * ZS + 0.01, body); f.rotation.y = a; f.rotation.x = -0.12;
  }

  // ---------- 头颈 ----------
  mesh(new THREE.CylinderGeometry(0.058, 0.07, 0.12, 16), M.skin, 0, 1.62, 0.005, body);
  const head = new THREE.Group(); head.position.set(0, 1.735, 0.012); body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.105, 32, 24), M.skin, 0, 0.005, -0.005, head); skull.scale.set(0.88, 1.05, 0.95);
  // 方下颌、颧骨、眉骨、鼻梁
  mesh(new RoundedBoxGeometry(0.152, 0.095, 0.135, 4, 0.034), M.skin, 0, -0.052, 0.014, head);
  for (const s of [-1, 1]) {
    const br = mesh(new THREE.CapsuleGeometry(0.011, 0.04, 4, 10), M.skin, s * 0.034, 0.034, 0.085, head); br.rotation.z = Math.PI / 2 + s * 0.16;
    const nw = mesh(new THREE.SphereGeometry(0.008, 10, 8), M.skin, s * 0.012, -0.03, 0.104, head);
  }
  const nose = mesh(new RoundedBoxGeometry(0.02, 0.058, 0.03, 3, 0.009), M.skin, 0, 0.002, 0.097, head); nose.rotation.x = 0.3;
  mesh(new THREE.SphereGeometry(0.0125, 12, 8), M.skin, 0, -0.027, 0.11, head);
  // 眼：嵌在眉骨下的眼窝里（眼白 + 虹膜 + 上眼睑）
  for (const s of [-1, 1]) {
    const sc = mesh(new THREE.SphereGeometry(0.013, 14, 10), M.sclera, s * 0.037, 0.014, 0.08, head); sc.scale.set(1.25, 0.72, 0.7);
    mesh(new THREE.SphereGeometry(0.0072, 12, 8), M.eye, s * 0.036, 0.013, 0.088, head);
    const lid = mesh(new THREE.CapsuleGeometry(0.006, 0.022, 4, 8), M.skin, s * 0.037, 0.022, 0.087, head); lid.rotation.z = Math.PI / 2 + s * 0.12;
    const b = mesh(new RoundedBoxGeometry(0.042, 0.008, 0.012, 2, 0.003), M.beard, s * 0.036, 0.046, 0.096, head); b.rotation.z = s * -0.2;
    const ear = mesh(new THREE.SphereGeometry(0.024, 12, 8), M.skin, s * 0.09, 0.0, -0.005, head); ear.scale.set(0.5, 1, 0.8);
  }
  // 浓密络腮胡：从耳前包到下巴，下巴处向下堆出一截
  const beard = mesh(new THREE.SphereGeometry(0.1, 32, 18, -Math.PI * 0.1, Math.PI * 1.2, Math.PI * 0.45, Math.PI * 0.55), M.beard, 0, -0.035, 0.016, head); beard.scale.set(0.98, 1.05, 1.05);
  const chin = mesh(new THREE.SphereGeometry(0.05, 18, 12), M.beard, 0, -0.118, 0.06, head); chin.scale.set(1.25, 0.95, 0.95);
  for (const s of [-1, 1]) {
    const side = mesh(new THREE.SphereGeometry(0.04, 14, 10), M.beard, s * 0.062, -0.07, 0.05, head); side.scale.set(0.8, 1.2, 1);
    const mu = mesh(new THREE.CapsuleGeometry(0.008, 0.032, 4, 8), M.beard, s * 0.019, -0.042, 0.113, head); mu.rotation.z = Math.PI / 2 - s * 0.45;
  }
  const mouth = mesh(new THREE.CapsuleGeometry(0.0045, 0.022, 4, 6), M.lip, 0, -0.06, 0.118, head); mouth.rotation.z = Math.PI / 2;
  // 头发：顶盖 + 后脑长发到肩 + 两侧发束
  const cap = mesh(new THREE.SphereGeometry(0.114, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hair, 0, 0.01, -0.012, head); cap.scale.set(0.97, 1.08, 1.04); cap.rotation.x = -0.75;
  // 前额向两侧分开的发片
  for (const s of [-1, 1]) { const fr = mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hair, s * 0.045, 0.085, 0.045, head); fr.scale.set(1.1, 0.4, 0.8); fr.rotation.set(0.35, 0, s * -0.5); }
  const backHair = new THREE.LatheGeometry([V(0.104, 0.04), V(0.112, -0.02), V(0.118, -0.1), V(0.13, -0.18), V(0.15, -0.24), V(0.12, -0.255)].reverse(), 32, Math.PI * 0.55, Math.PI * 0.9);
  const bh = mesh(backHair, M.hair, 0, 0, -0.01, head); bh.scale.z = 0.85;
  M.hair.side = THREE.DoubleSide;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const lock = mesh(new THREE.CapsuleGeometry(0.02 - k * 0.002, 0.15, 4, 8), M.hair, s * (0.09 + k * 0.012), -0.1 - k * 0.01, 0.0 - k * 0.04, head);
      lock.rotation.z = s * (0.12 + k * 0.06); lock.rotation.x = 0.1;
    }
  }

  // ---------- 肩甲与手臂 ----------
  const arms = [];
  const palmG = new RoundedBoxGeometry(0.072, 0.075, 0.07, 3, 0.022), fingG = new RoundedBoxGeometry(0.068, 0.055, 0.04, 3, 0.016), knuckG = new THREE.CapsuleGeometry(0.012, 0.05, 4, 8).rotateZ(Math.PI / 2), thumbG = new THREE.CapsuleGeometry(0.013, 0.035, 4, 8);
  const pauldron = new THREE.LatheGeometry([V(0.128, -0.012), V(0.134, -0.002), V(0.13, 0.01), V(0.118, 0.032), V(0.095, 0.06), V(0.06, 0.082), V(0.025, 0.09), V(0, 0.092)], 32);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.288, 1.49, 0); body.add(sh);
    // 银色肩甲：两层半球
    // 银色肩甲：三层带卷边的甲片，向外向下叠
    for (let k = 0; k < 3; k++) {
      const pl = mesh(pauldron, k === 0 ? M.silver : M.silverDark, s * (0.01 + k * 0.035), 0.01 - k * 0.055, 0, sh);
      const sc = 1 - k * 0.1; pl.scale.set(sc, sc * 0.9, sc * 1.05); pl.rotation.z = -s * (0.3 + k * 0.32);
    }
    // 披风扣（肩前银盘）
    const clasp = mesh(discGeo(0.042), M.silver, -s * 0.06, 0.02, 0.13, sh); clasp.rotation.x = Math.PI / 2;
    const arm = new THREE.Group(); sh.add(arm); arm.rotation.z = s * 0.14;
    mesh(new THREE.CapsuleGeometry(0.072, 0.2, 6, 14), M.mail, 0, -0.17, 0, arm);
    const fore = new THREE.Group(); fore.position.y = -0.33; arm.add(fore);
    mesh(new THREE.CapsuleGeometry(0.06, 0.18, 6, 14), M.skin, 0, -0.12, 0, fore);
    // 护臂：外翻的 Lathe
    const br = new THREE.LatheGeometry([V(0.064, -0.0), V(0.07, -0.04), V(0.069, -0.12), V(0.078, -0.17), V(0.072, -0.18)].reverse(), 24);
    mesh(br, M.silver, 0, -0.04, 0, fore);
    mesh(new THREE.TorusGeometry(0.068, 0.008, 6, 24), M.silverDark, 0, -0.1, 0, fore).rotation.x = Math.PI / 2;
    // 手：掌 + 四指一块（向内弯）+ 分开的拇指
    const hand = new THREE.Group(); hand.position.set(0, -0.27, 0.005); fore.add(hand);
    mesh(palmG, M.skin, 0, 0, 0, hand);
    const fing = mesh(fingG, M.skin, 0, -0.05, 0.018, hand); fing.rotation.x = 0.55;
    mesh(knuckG, M.skin, 0, -0.03, 0.04, hand);
    const th = mesh(thumbG, M.skin, -s * 0.034, -0.04, 0.03, hand); th.rotation.set(0.45, 0, -s * 0.25);
    arms.push({ sh, arm, fore, hand });
  }
  // 自然站姿：左臂（+x）微张，右臂（-x）握锤
  arms[1].arm.rotation.set(0.08, 0, 0.26); arms[1].fore.rotation.set(-0.35, 0, 0.08);
  arms[0].arm.rotation.set(-0.12, 0, -0.22); arms[0].fore.rotation.set(-0.3, 0, -0.05);

  // ---------- 披风 ----------
  const cape = buildCape(M); body.add(cape);

  // ---------- 锤 ----------
  const hammer = buildMjolnir(M);
  const grip = new THREE.Group(); grip.position.set(0, -0.3, 0.01); arms[0].fore.add(grip);
  hammer.rotation.x = Math.PI; // 锤头朝下
  grip.add(hammer);

  // 腿加长：上半身整体抬高 0.07，腿按比例拉长
  const upper = new THREE.Group(); upper.position.y = 0.07;
  for (const c of [...body.children]) if (!legs.includes(c)) upper.add(c);
  body.add(upper);
  for (const l of legs) { l.position.y = 1.01; l.scale.y = 1.075; }
  return { root, body, upper, head, arms, cape, hammer, grip, legs };
}

// 披风：分段平面，按 u/v 塑形成绕背的弧面 + 竖向褶皱；顶部固定在两肩
export function buildCape(M) {
  const g = new THREE.PlaneGeometry(1, 1, 36, 44);
  const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i); // v: 0 顶 → 1 底
    const edge = (u - 0.5) * 2;
    // 顶部 8% 搭在肩上（向前包），之后垂下并张开
    const top = Math.max(0, 1 - v / 0.1);
    const w = 0.64 + 0.5 * Math.pow(v, 0.75) - top * 0.02;
    const x = edge * w / 2;
    let z = -0.205 - Math.pow(v, 1.2) * 0.24 + edge * edge * (0.16 - v * 0.05) + top * Math.abs(edge) * 0.1;
    // 大褶（低频）+ 小褶（高频），越往下越深
    const deep = Math.min(1, v * 1.4);
    const f1 = Math.sin(u * Math.PI * 5 + v * 1.6), f2 = Math.sin(u * Math.PI * 11 + 0.7 + v * 0.8);
    z -= (f1 * 0.1 + f2 * 0.026) * deep;
    // 褶皱凹处压暗（模拟布料内部遮蔽），顶部肩下也暗一些
    const ao = 1 - deep * (0.55 * (0.5 - f1 * 0.5) + 0.15 * (0.5 - f2 * 0.5)) - top * 0.2 - Math.abs(edge) * 0.12;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
    let y = 1.535 + top * 0.03 - v * 1.36;
    y += Math.cos(u * Math.PI * 5 + v * 1.6) * 0.02 * v * v; // 下摆起伏
    p.setXYZ(i, x, y, z);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.cape); m.castShadow = true; m.receiveShadow = true;
  // 下摆和两侧加一道卷边管，给布料厚度
  const NX = 37, pts = [], P = i => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
  for (let iy = 6; iy <= 44; iy += 2) pts.push(P(iy * NX));
  for (let ix = 1; ix < 36; ix++) pts.push(P(44 * NX + ix));
  for (let iy = 44; iy >= 6; iy -= 2) pts.push(P(iy * NX + 36));
  const hem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.014, 6), M.capeHem); hem.castShadow = true;
  const grp = new THREE.Group(); grp.add(m, hem); grp.userData.geo = g;
  return grp;
}
