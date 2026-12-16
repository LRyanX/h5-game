// 蚁人模型：身高约 1（含天线 ~1.04），面朝 +z，脚底在 y=0。全部几何体自建。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { suitMaps, brushedRough, noiseBump } from './textures.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3;
// 平滑车削体：控制点 [r,y] 从下到上，按弧长重采样（UV 的 v 均匀）
function lathe(pts, n = 28, segs = 40) {
  const curve = new THREE.SplineCurve(pts.map(([r, y]) => new V2(r, y)));
  const g = new THREE.LatheGeometry(curve.getSpacedPoints(n), segs);
  g.computeVertexNormals(); return g;
}

let M = null;
function materials() {
  if (M) return M;
  const torso = suitMaps('torso'), limb = suitMaps('limb', 512, 512), blk = suitMaps('black', 512, 512);
  const brushed = brushedRough(), grain = noiseBump(128, 10, 6);
  const red = (maps) => new THREE.MeshPhysicalMaterial({
    map: maps.map, bumpMap: maps.bump, bumpScale: 1.4, roughness: 0.46,
    sheen: 0.7, sheenColor: new THREE.Color('#ff5a4a'), sheenRoughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.35
  });
  M = {
    torso: red(torso), limb: red(limb),
    black: new THREE.MeshPhysicalMaterial({ map: blk.map, bumpMap: blk.bump, bumpScale: 1.2, roughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#8a8f9a'), sheenRoughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
    rubber: new THREE.MeshPhysicalMaterial({ color: '#141416', roughness: 0.62, bumpMap: grain, bumpScale: 0.6, clearcoat: 0.1 }),
    silver: new THREE.MeshPhysicalMaterial({ color: '#dde1e6', metalness: 1, roughness: 0.2, roughnessMap: brushed, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 2.2 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: '#eef0f4', metalness: 1, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4 }),
    gun: new THREE.MeshPhysicalMaterial({ color: '#4a4e56', metalness: 1, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.8 }),
    lens: new THREE.MeshPhysicalMaterial({ color: '#7a0a10', metalness: 0.35, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.01, emissive: '#3a0306', iridescence: 0.35, iridescenceIOR: 1.6, envMapIntensity: 2.6 }),
    redGloss: new THREE.MeshPhysicalMaterial({ color: '#c0161c', metalness: 0.2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#2a0000' }),
    glow: new THREE.MeshStandardMaterial({ color: '#ff3b2e', emissive: '#ff2a1a', emissiveIntensity: 2.2 })
  };
  return M;
}

function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }

export function buildHero() {
  const m = materials();
  const hero = new THREE.Group();
  const body = new THREE.Group(); hero.add(body); // body 用来做呼吸/蹲起
  const parts = { body };

  // ---- 躯干 ----
  const torso = mesh(lathe([[0, 0.43], [0.07, 0.436], [0.095, 0.462], [0.103, 0.5], [0.097, 0.552], [0.106, 0.61], [0.126, 0.672], [0.136, 0.716], [0.13, 0.752], [0.1, 0.776], [0.05, 0.795], [0, 0.8]], 40, 48), m.torso);
  torso.scale.z = 0.72; body.add(torso);
  // 腰带：拉丝银 + 上下凸边 + 圆扣（红芯）
  const beltG = new THREE.CylinderGeometry(0.1075, 0.1055, 0.028, 48, 1, true);
  const belt = mesh(beltG, m.silver, 0, 0.5, 0); belt.scale.z = 0.74; body.add(belt);
  for (const dy of [-0.014, 0.014]) { const e = mesh(new THREE.TorusGeometry(0.1065, 0.0035, 6, 48), m.gun, 0, 0.5 + dy, 0); e.rotation.x = Math.PI / 2; e.scale.y = 0.74; body.add(e); }
  const buckle = new THREE.Group(); buckle.position.set(0, 0.5, 0.079); body.add(buckle);
  { const ring = mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.012, 32), m.chrome); ring.rotation.x = Math.PI / 2; buckle.add(ring);
    const core = mesh(new THREE.SphereGeometry(0.019, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.redGloss, 0, 0, 0.005); core.rotation.x = Math.PI / 2; core.scale.y = 0.45; buckle.add(core);
    for (const s of [-1, 1]) { const tab = mesh(new RoundedBoxGeometry(0.03, 0.02, 0.01, 2, 0.003), m.gun, s * 0.04, 0, -0.004); buckle.add(tab); } }
  // 胸前中心小装置
  { const chest = mesh(new RoundedBoxGeometry(0.03, 0.022, 0.012, 2, 0.004), m.gun, 0, 0.705, 0.099); chest.rotation.x = -0.25; body.add(chest);
    const led = mesh(new THREE.SphereGeometry(0.0055, 12, 8), m.glow, 0, 0.707, 0.106); body.add(led); }
  // 背包：调节器 + 两根银罐
  { const pack = new THREE.Group(); pack.position.set(0, 0.665, -0.097); body.add(pack);
    pack.add(mesh(new RoundedBoxGeometry(0.13, 0.12, 0.04, 3, 0.012), m.gun));
    for (const s of [-1, 1]) {
      const can = mesh(new THREE.CapsuleGeometry(0.017, 0.085, 6, 20), m.silver, s * 0.036, 0.005, -0.03); pack.add(can);
      const band = mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.012, 20), m.black, s * 0.036, 0.03, -0.03); pack.add(band);
    }
    pack.add(mesh(new THREE.SphereGeometry(0.006, 10, 8), m.glow, 0, -0.035, -0.022)); }

  // ---- 脖子 + 流线型头盔 ----
  body.add(mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.05, 20), m.black, 0, 0.805, 0));
  const head = new THREE.Group(); head.position.set(0, 0.798, 0); body.add(head); parts.head = head;
  const HC = new V3(0, 0.083, -0.008); // 头盔中心（相对脖子）
  // 单位球 → 头盔：后脑拉长、后上方扫出一道弧、底部收平
  const deform = (v, out = new V3()) => {
    const back = Math.max(0, -v.z);
    out.set(v.x * 0.073 * (1 - 0.22 * back * back), v.y * 0.075 + back * Math.max(0, v.y + 0.3) * 0.012, v.z > 0 ? v.z * 0.082 : v.z * 0.128);
    if (out.y < -0.058) out.y = -0.058 + (out.y + 0.058) * 0.25;
    return out.add(HC);
  };
  { const g = new THREE.SphereGeometry(1, 56, 36), p = g.attributes.position, v = new V3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deform(v, v); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); head.add(mesh(g, m.silver)); }
  // 顶部镀铬脊线（沿头盔中线从额头扫到后脑）
  { const pts = []; for (let k = 0; k <= 16; k++) { const t = 0.32 + k / 16 * 1.75; pts.push(deform(new V3(0, Math.sin(t), Math.cos(t)).multiplyScalar(1.015))); }
    head.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0042, 8), m.chrome));
  }
  // 两只大红镜片：靠近、外侧上挑，银色框 + 鼻梁
  for (const s of [-1, 1]) {
    const a = s * 0.4, y = HC.y + 0.013;
    const px = Math.sin(a) * 0.072, pz = HC.z + Math.cos(a) * 0.0835;
    const lens = mesh(new THREE.SphereGeometry(1, 32, 16), m.lens, px, y, pz); lens.scale.set(0.027, 0.0175, 0.011); lens.rotation.set(0, a, s * 0.4); head.add(lens);
    const rim = mesh(new THREE.TorusGeometry(1, 0.13, 8, 40), m.chrome, px, y, pz - 0.001); rim.scale.set(0.0295, 0.0198, 0.03); rim.rotation.set(0, a, s * 0.4); head.add(rim);
  }
  { const br = mesh(new THREE.CapsuleGeometry(0.0032, 0.014, 4, 8), m.chrome, 0, HC.y + 0.004, HC.z + 0.0858); br.rotation.z = Math.PI / 2; head.add(br); }
  // 一体式下颌护甲：向前突出的呼吸面罩
  { const prof = [[0.05, 0], [0.05, 0.01], [0.045, 0.024], [0.034, 0.036], [0.018, 0.043], [0.001, 0.045]].map(([r, h]) => new V2(r, h));
    const g = new THREE.LatheGeometry(prof, 40); g.rotateX(Math.PI / 2); g.computeVertexNormals();
    const jaw = mesh(g, m.silver, 0, HC.y - 0.042, HC.z + 0.04); jaw.scale.set(1, 0.72, 1); jaw.rotation.x = -0.12; head.add(jaw);
    const snout = mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.022, 28), m.gun, 0, HC.y - 0.046, HC.z + 0.083); snout.rotation.x = Math.PI / 2 - 0.12; snout.scale.z = 0.75; head.add(snout);
    const grill = mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.004, 28), m.rubber, 0, HC.y - 0.0465, HC.z + 0.0945); grill.rotation.x = Math.PI / 2 - 0.12; grill.scale.z = 0.75; head.add(grill);
    for (let k = -1; k <= 1; k++) { const sl = mesh(new THREE.BoxGeometry(0.0025, 0.017, 0.003), m.chrome, k * 0.007, HC.y - 0.0465, HC.z + 0.0965); sl.rotation.x = -0.12; head.add(sl); }
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { const v = mesh(new RoundedBoxGeometry(0.004, 0.012, 0.016, 1, 0.0015), m.rubber, s * (0.043 - k * 0.004), HC.y - 0.042, HC.z + 0.05 + k * 0.009); v.rotation.y = s * 0.5; head.add(v); } }
  }
  // 耳侧圆盘 + 两根细长、向后扫的触须天线
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.012, 24), m.gun, s * 0.071, HC.y - 0.002, HC.z - 0.006); ear.rotation.z = Math.PI / 2; head.add(ear);
    const earC = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.004, 20), m.redGloss, s * 0.078, HC.y - 0.002, HC.z - 0.006); earC.rotation.z = Math.PI / 2; head.add(earC);
    const b0 = new V3(s * 0.05, HC.y + 0.056, HC.z - 0.004);
    const curve = new THREE.CatmullRomCurve3([b0, new V3(s * 0.062, HC.y + 0.08, HC.z - 0.045), new V3(s * 0.068, HC.y + 0.093, HC.z - 0.1), new V3(s * 0.07, HC.y + 0.098, HC.z - 0.16)]);
    head.add(mesh(new THREE.TubeGeometry(curve, 28, 0.0028, 6), m.chrome));
    head.add(mesh(new THREE.SphereGeometry(0.0048, 10, 8), m.redGloss, s * 0.07, HC.y + 0.098, HC.z - 0.16));
    const base = mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.01, 14), m.gun, b0.x, b0.y - 0.003, b0.z); base.rotation.set(-0.5, 0, -s * 0.45); head.add(base);
  }

  // ---- 手臂 ----
  const upperArmG = lathe([[0.03, -0.175], [0.034, -0.135], [0.04, -0.07], [0.042, -0.02], [0.035, 0.005]], 20, 32);
  const foreArmG = lathe([[0.025, -0.15], [0.03, -0.1], [0.035, -0.035], [0.032, 0.0]], 18, 32);
  const shoulderG = new THREE.SphereGeometry(0.05, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.148, 0.744, 0); arm.rotation.z = s * 0.13; arm.rotation.x = 0.06; body.add(arm);
    const sh = mesh(shoulderG, m.black, 0, 0.004, 0); sh.scale.set(1, 0.8, 0.95); arm.add(sh);
    const shTrim = mesh(new THREE.TorusGeometry(0.048, 0.0038, 6, 32), m.silver, 0, 0.004, 0); shTrim.rotation.x = Math.PI / 2; arm.add(shTrim);
    const up = mesh(upperArmG, m.limb); arm.add(up);
    const elbow = new THREE.Group(); elbow.position.y = -0.175; elbow.rotation.x = -0.18; arm.add(elbow);
    elbow.add(mesh(new THREE.SphereGeometry(0.031, 18, 12), m.black));
    elbow.add(mesh(foreArmG, m.black, 0, -0.005, 0));
    // 腕甲：银环 + 红按钮
    const cuff = mesh(new THREE.CylinderGeometry(0.031, 0.028, 0.03, 24), m.silver, 0, -0.118, 0); elbow.add(cuff);
    const btn = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 14), m.redGloss, s * 0.0, -0.118, 0.03); btn.rotation.x = Math.PI / 2; elbow.add(btn);
    const hand = mesh(new THREE.SphereGeometry(1, 20, 14), m.black, 0, -0.175, 0.004); hand.scale.set(0.026, 0.036, 0.03); elbow.add(hand);
    const thumb = mesh(new THREE.CapsuleGeometry(0.009, 0.02, 4, 10), m.black, -s * 0.018, -0.167, 0.022); thumb.rotation.set(0.6, 0, -s * 0.5); elbow.add(thumb);
    parts[s > 0 ? 'armL' : 'armR'] = arm; parts[s > 0 ? 'elbowL' : 'elbowR'] = elbow;
  }

  // ---- 腿 ----
  const thighG = lathe([[0.043, -0.205], [0.048, -0.16], [0.056, -0.09], [0.058, -0.03], [0.05, 0.01]], 20, 32);
  const shinG = lathe([[0.034, -0.18], [0.037, -0.13], [0.045, -0.07], [0.042, -0.02], [0.038, 0.0]], 20, 32);
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.056, 0.488, 0); leg.rotation.z = s * 0.035; body.add(leg);
    const th = mesh(thighG, m.limb); leg.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.208; leg.add(knee);
    knee.add(mesh(new THREE.SphereGeometry(0.04, 18, 12), m.black));
    const pad = mesh(new RoundedBoxGeometry(0.06, 0.05, 0.03, 3, 0.012), m.black, 0, 0.0, 0.034); pad.rotation.x = -0.1; knee.add(pad);
    const padTrim = mesh(new RoundedBoxGeometry(0.036, 0.008, 0.008, 2, 0.003), m.silver, 0, -0.006, 0.05); knee.add(padTrim);
    const sh = mesh(shinG, m.limb, 0, -0.005, 0); sh.rotation.y = Math.PI; knee.add(sh);
    // 靴子
    const boot = new THREE.Group(); boot.position.y = -0.19; knee.add(boot);
    boot.add(mesh(new THREE.CylinderGeometry(0.041, 0.043, 0.04, 24), m.black, 0, 0.0, 0));
    { const rr = mesh(new THREE.TorusGeometry(0.041, 0.005, 8, 28), m.redGloss, 0, 0.02, 0); rr.rotation.x = Math.PI / 2; boot.add(rr); }
    const foot = mesh(new RoundedBoxGeometry(0.078, 0.06, 0.14, 4, 0.024), m.black, 0, -0.045, 0.03); boot.add(foot);
    const sole = mesh(new RoundedBoxGeometry(0.084, 0.018, 0.148, 3, 0.007), m.rubber, 0, -0.077, 0.03); boot.add(sole);
    const toe = mesh(new RoundedBoxGeometry(0.06, 0.02, 0.03, 2, 0.008), m.silver, 0, -0.035, 0.093); toe.rotation.x = 0.4; boot.add(toe);
    parts[s > 0 ? 'legL' : 'legR'] = leg; parts[s > 0 ? 'kneeL' : 'kneeR'] = knee;
  }
  // 微调腿站姿：膝盖稍弯，重心更英雄
  parts.legL.rotation.x = -0.14; parts.legR.rotation.x = 0.1; parts.kneeL.rotation.x = 0.12; parts.kneeR.rotation.x = 0.04;
  parts.elbowL.rotation.x = -0.42; parts.elbowR.rotation.x = -0.3; parts.armL.rotation.x = 0.12; parts.armR.rotation.x = -0.06;
  return { hero, parts, materials: m };
}
