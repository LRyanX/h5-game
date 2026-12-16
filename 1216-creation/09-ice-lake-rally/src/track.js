// 5 条赛道的数据 + 每条赛道的场景内容（雪堆护栏、旗门、压实雪道、薄冰、起终点）+ 碰撞/路面查询 + 俯视图。
import * as THREE from 'three';
import { flagTex, poleTex, rng, laneTex, crackTex, bannerTex } from './tex.js';
import { sparkleMaterial } from './world.js';
import { Props, ITEM_INFO } from './props.js';

// s = 沿中心线的距离（米），off = 横向偏移（正 = 行进方向右侧）
export const STAGES = [
  { name: 'Lighthouse Bay', hint: 'Ice line is fast. Snow road grips.', limit: 50, stars: [29, 35],
    pts: [[0, 10], [0, 0], [0, -120], [-14, -260], [10, -420], [30, -560], [10, -690], [-28, -790], [-40, -880], [-26, -940]], hw: 18,
    gates: [[110, -5], [250, 6], [390, -6], [530, 5], [670, -5], [820, 4]],
    lanes: [{ k: [[24, 0], [110, -5], [250, 6], [390, -6], [530, 5], [670, -5], [820, 4], [900, 0]], w: 7 }],
    items: [['nitro', 180, -12], ['nitro', 460, 12], ['time', 745, -12]],
    land: { lighthouse: [800, 52] },
    tip: [[40, 'Hold DRIFT in turns to charge BOOST']] },
  { name: 'Fishing Village', hint: 'Drift the slalom to charge boost', limit: 48, stars: [28, 34],
    pts: [[0, 10], [0, 0], [0, -200], [8, -400], [0, -600], [-8, -800], [-4, -880]], hw: 16, gateHalf: 4.2, cushion: true,
    gates: [90, 160, 230, 300, 370, 440, 510, 580, 650, 720].map((s, i) => [s, i % 2 ? 5.5 : -5.5]),
    black: [[125, 0, 3.5, 9], [265, 0, 3.5, 9], [405, 0, 3.5, 9], [545, 0, 3.5, 9], [685, 0, 3.5, 9]],
    items: [['studs', 230, 12], ['nitro', 440, -12], ['time', 650, 12]],
    land: { huts: [[60, -26], [140, 24], [200, -30], [300, 27], [360, -24], [470, 29], [560, 27], [600, -25], [660, -31], [740, 26], [790, -25], [840, 30]], pier: [480, -32, 90] },
    tip: [[60, 'Black ice: no grip! Cross it straight']] },
  { name: 'River Canyon', hint: 'Thin ice: keep your speed!', limit: 48, stars: [27, 34],
    pts: [[0, 10], [0, 0], [0, -100], [12, -250], [-10, -420], [8, -600], [0, -760], [-4, -880]], hw: 13,
    gates: [[80, 0, 5], [320, 0, 5], [560, 0, 5], [820, 0, 5]],
    thin: [[150, 0, 5, 15], [205, 0, 5, 15], [260, 0, 5, 13], [390, 0, 5, 15], [445, 0, 5, 15], [620, 0, 5, 15], [675, 0, 5, 15], [730, 0, 5, 13]],
    lanes: [[110, 290], [355, 530], [590, 790]].flatMap(([a, b]) => [-9, 9].map(o => ({ k: [[a, o], [b, o]], w: 6 }))),
    ridges: [[340, 0, 6], [580, -9, 5]],
    items: [['studs', 100, 9], ['time', 418, 0], ['nitro', 702, 0]],
    land: { canyon: true },
    tip: [[100, 'Thin middle or snowy banks?'], [300, 'Hit the ramp to jump the ridge']] },
  { name: 'Forest Whiteout', hint: 'Follow the beacon road', limit: 48, stars: [27, 34], blizzard: [0, 9999], gusts: true,
    pts: [[0, 10], [0, 0], [0, -90], [18, -220], [-8, -380], [-26, -520], [-6, -660], [14, -800], [6, -880]], hw: 17,
    gates: [100, 220, 340, 460, 580, 700, 820].map(s => [s, -4, 6.5]),
    lanes: [{ k: [[20, -9], [870, -9]], w: 7 }],
    piles: [[270, -9], [520, -9], [760, -9]],
    items: [['plow', 170, -9], ['nitro', 400, 12], ['time', 640, 13]],
    land: { forest: [[-1, 0, 900]], beacons: [-13.5, 20, 880, 22] },
    tip: [[40, 'Road shelters you from gusts'], [200, 'PLOW smashes snow piles']] },
  { name: 'Frozen Falls', hint: 'Everything at once!', limit: 60, stars: [33, 41], blizzard: [740, 9999], gusts: true, cushion: true, cushionUntil: 300, gateHalf: 4.2,
    pts: [[0, 10], [0, 0], [0, -150], [6, -300], [-4, -450], [-8, -600], [6, -750], [0, -900], [0, -970]],
    hwK: [[0, 16, 16], [330, 16, 16], [350, 32, 16], [520, 32, 16], [540, 16, 16], [1000, 16, 16]],
    gates: [[80, -5], [150, 5], [220, -5], [290, 5], [345, 0, 5], [545, 0, 5], [625, -4], [700, 4], [780, -3], [860, 3], [930, 0]],
    ridges: [[318, 0, 6]],
    thin: [[385, 0, 5, 14], [435, 1, 5, 14], [485, -1, 5, 13]],
    lanes: [{ k: [[350, 0], [385, -20], [440, -24], [500, -18], [530, -2], [540, 0]], w: 7 }],
    black: [[590, 2, 3.5, 9], [665, -1, 3.5, 9]],
    items: [['nitro', 185, -12], ['time', 460, 0], ['studs', 600, -12], ['plow', 800, 11]],
    land: { huts: [[60, -26], [130, 25], [210, -28], [280, 26]], falls: [1020, 0, 100] },
    tip: [[300, 'Ramp!'], [700, 'Whiteout ahead!']] }
];
export const START_S = 10;

const COLS = { red: '#d7263d', blue: '#1d5fd1' };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class Track {
  constructor(scene, env) {
    this.scene = scene; this.env = env;
    // 雪堆（实例化，最多 420）
    this.driftIM = new THREE.InstancedMesh(env.moundG, env.driftM, 420); this.driftIM.castShadow = this.driftIM.receiveShadow = true; this.driftIM.count = 0; scene.add(this.driftIM);
    // 旗门池
    this.mats = {};
    for (const k of ['red', 'blue']) this.mats[k] = {
      pole: new THREE.MeshPhysicalMaterial({ map: poleTex(COLS[k]), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
      flag: new THREE.MeshStandardMaterial({ map: flagTex(COLS[k]), roughness: 0.75, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0 }),
      cap: new THREE.MeshStandardMaterial({ color: k === 'red' ? 0xff5a2a : 0x4aa0ff, emissive: k === 'red' ? 0xff4a10 : 0x3a8cff, emissiveIntensity: 0.4, roughness: 0.3 })
    };
    this.grey = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.8, side: THREE.DoubleSide });
    const poleG = new THREE.CylinderGeometry(0.045, 0.055, 3.2, 10); poleG.translate(0, 1.6, 0);
    const capG = new THREE.SphereGeometry(0.11, 14, 10);
    this.flagBase = new THREE.PlaneGeometry(1.15, 0.8, 10, 3); this.flagBase.translate(0.575, 0, 0);
    this.gatePool = [];
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group(); g.visible = false; scene.add(g);
      const parts = [];
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group(); g.add(pivot);
        const pole = new THREE.Mesh(poleG, this.mats.red.pole); pole.castShadow = true; pivot.add(pole);
        const cap = new THREE.Mesh(capG, this.mats.red.cap); cap.position.y = 3.25; pivot.add(cap);
        const flag = new THREE.Mesh(this.flagBase.clone(), this.mats.red.flag); flag.position.y = 2.7; flag.rotation.y = side > 0 ? 0 : Math.PI; flag.castShadow = true; pivot.add(flag);
        const base = new THREE.Mesh(env.moundG, env.driftM); base.scale.set(0.7, 0.35, 0.7); base.position.y = -0.05; base.receiveShadow = true; pivot.add(base);
        parts.push({ pivot, pole, cap, flag, wob: 0, wv: 0, ph: Math.random() * 6 });
      }
      this.gatePool.push({ g, parts });
    }
    // 压实雪道
    this.laneM = new THREE.MeshStandardMaterial({ map: laneTex(), transparent: true, depthWrite: false, roughness: 0.95, color: 0xf0f4f9 });
    this.laneMeshes = [];
    // 薄冰池
    const crack = crackTex();
    this.thinM = new THREE.MeshPhysicalMaterial({ color: 0x082038, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.88, envMap: env.skyEnv, envMapIntensity: 1.1, depthWrite: false });
    this.waterM = new THREE.MeshPhysicalMaterial({ color: 0x041526, roughness: 0.12, clearcoat: 1, envMap: env.skyEnv, envMapIntensity: 0.6, transparent: true, opacity: 0.97, depthWrite: false });
    this.rimM = new THREE.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.4, transparent: true, opacity: 0.85, depthWrite: false });
    this.shardM = new THREE.MeshPhysicalMaterial({ color: 0xcfe9ff, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.8 });
    this.warnM = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.3, roughness: 0.5 });
    const disc = new THREE.CircleGeometry(1, 48); disc.rotateX(-Math.PI / 2);
    const ring = new THREE.RingGeometry(0.94, 1.06, 48); ring.rotateX(-Math.PI / 2);
    const shardG = new THREE.BoxGeometry(0.9, 0.08, 0.7);
    const coneG = new THREE.ConeGeometry(0.22, 0.6, 10); coneG.translate(0, 0.3, 0);
    this.thinPool = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group(); g.visible = false; scene.add(g);
      const ice = new THREE.Mesh(disc, this.thinM); ice.position.y = 0.006; ice.renderOrder = 4; ice.receiveShadow = true;
      const cm = new THREE.MeshBasicMaterial({ map: crack, transparent: true, opacity: 0, depthWrite: false });
      const cr = new THREE.Mesh(disc, cm); cr.position.y = 0.02; cr.renderOrder = 5;
      const rim = new THREE.Mesh(ring, this.rimM); rim.position.y = 0.014; rim.renderOrder = 5;
      const water = new THREE.Mesh(disc, this.waterM); water.position.y = 0.008; water.visible = false; water.renderOrder = 4;
      const shards = []; for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(shardG, this.shardM); s.visible = false; s.castShadow = true; g.add(s); shards.push(s); }
      const cones = []; for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(coneG, this.warnM); c.castShadow = true; scene.add(c); cones.push(c); }
      g.add(ice, cr, rim, water);
      this.thinPool.push({ g, ice, cr, rim, water, shards, cones });
    }
    // 起点线、终点拱门
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 64; { const g = sc.getContext('2d'); for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? 'rgba(20,24,30,0.85)' : 'rgba(245,247,250,0.9)'; g.fillRect(x * 32, y * 32, 32, 32); } }
    const stT = new THREE.CanvasTexture(sc); stT.colorSpace = THREE.SRGBColorSpace;
    const stripM = new THREE.MeshStandardMaterial({ map: stT, transparent: true, roughness: 0.6, depthWrite: false });
    this.startStrip = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.5), stripM); this.startStrip.rotation.x = -Math.PI / 2; this.startStrip.renderOrder = 6; scene.add(this.startStrip);
    this.finish = new THREE.Group(); scene.add(this.finish);
    const fStrip = new THREE.Mesh(new THREE.PlaneGeometry(1, 2), stripM); fStrip.rotation.x = -Math.PI / 2; fStrip.renderOrder = 6; this.finish.add(fStrip); this.fStrip = fStrip;
    const postM = new THREE.MeshPhysicalMaterial({ color: 0xd7263d, roughness: 0.35, clearcoat: 0.8 });
    const postG = new THREE.CylinderGeometry(0.45, 0.55, 5.2, 18); postG.translate(0, 2.6, 0);
    this.posts = [new THREE.Mesh(postG, postM), new THREE.Mesh(postG, postM)];
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 0.18), [postM, postM, postM, postM, new THREE.MeshStandardMaterial({ map: bannerTex('FINISH'), roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: bannerTex('FINISH'), roughness: 0.6 })]);
    banner.position.y = 4.7; this.banner = banner;
    for (const p of this.posts) { p.castShadow = true; this.finish.add(p); }
    banner.castShadow = true; this.finish.add(banner);
    this.sparkle = null;
    this.dustM = new THREE.MeshStandardMaterial({ map: this.laneM.map, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.9, color: 0xe6eef6 });
    this.props = new Props(scene, env);
  }

  load(idx) {
    const st = STAGES[idx]; this.st = st; this.idx = idx;
    const curve = new THREE.CatmullRomCurve3(st.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const L = curve.getLength(), N = Math.ceil(L), P = curve.getSpacedPoints(N);
    this.L = L; this.N = N; this.ds = L / N;
    this.px = new Float32Array(N + 1); this.pz = new Float32Array(N + 1); this.tx = new Float32Array(N + 1); this.tz = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { this.px[i] = P[i].x; this.pz[i] = P[i].z; }
    for (let i = 0; i <= N; i++) { const a = Math.max(0, i - 1), b = Math.min(N, i + 1); const dx = this.px[b] - this.px[a], dz = this.pz[b] - this.pz[a], l = Math.hypot(dx, dz) || 1; this.tx[i] = dx / l; this.tz[i] = dz / l; }
    this.finishS = L - 8;
    const r = rng(100 + idx * 7);
    // —— 雪堆护栏 ——
    this.drifts = [];
    const addDrift = (x, z, sx, sy, sz, ry, cushion = false) => this.drifts.push({ x, z, sx, sy, sz, ry, c: Math.cos(ry), s: Math.sin(ry), hit: 0, cushion });
    for (let s = 6; s < L - 2 && !(st.land && st.land.canyon); s += 8 + r() * 6) {
      const p = this.at(s), ang = Math.atan2(p.tx, p.tz);
      for (const side of [-1, 1]) {
        if (r() < 0.12) continue;
        const hw = this.hw(s, side), off = side * (hw + 1 + r() * 2.5);
        addDrift(p.x + p.nx * off, p.z + p.nz * off, 1.3 + r() * 1.4, 0.45 + r() * 0.7, 3 + r() * 4.5, ang + (r() - 0.5) * 0.4);
        if (r() < 0.2) { const o2 = side * (hw + 4.5 + r() * 3); addDrift(p.x + p.nx * o2, p.z + p.nz * o2 + (r() - 0.5) * 3, 1.2 + r(), 0.7 + r() * 0.7, 2 + r() * 3, ang + r()); }
      }
    }
    // —— 旗门 ——
    this.gates = st.gates.map(([s, off, half], i) => {
      const p = this.at(s); const cx = p.x + p.nx * off, cz = p.z + p.nz * off;
      return { s, off, half: half || st.gateHalf || 4.5, x: cx, z: cz, tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz, col: i % 2 ? 'blue' : 'red', state: 0, flash: 0 };
    });
    if (st.cushion) for (const g of this.gates) { if (st.cushionUntil && g.s > st.cushionUntil) continue; if (!g.off) continue; const side = Math.sign(g.off), off = g.off + side * (g.half + 2.6), p = this.at(g.s + 3); addDrift(p.x + p.nx * off, p.z + p.nz * off, 1.7, 0.85, 4.2, Math.atan2(p.tx, p.tz), true); }
    for (const [ps, po] of st.piles || []) { const p = this.at(ps); addDrift(p.x + p.nx * po, p.z + p.nz * po, 4.2, 1.0, 2.4, Math.atan2(p.tx, p.tz), true); }
    this.gatePool.forEach((gp, i) => {
      const g = this.gates[i]; gp.g.visible = !!g; if (!g) return;
      gp.g.position.set(g.x, 0, g.z); gp.g.rotation.y = Math.atan2(g.tx, g.tz);
      const M = this.mats[g.col];
      gp.parts.forEach((pt, k) => { pt.pivot.position.set((k ? 1 : -1) * g.half, 0, 0); pt.pole.material = M.pole; pt.cap.material = M.cap; pt.flag.material = M.flag; pt.wob = 0; pt.wv = 0; pt.pivot.rotation.set(0, 0, 0); });
      g.gp = gp;
    });
    // —— 薄冰 ——
    this.thin = (st.thin || []).map(([s, off, rx, rz], i) => { const p = this.at(s); return { x: p.x + p.nx * off, z: p.z + p.nz * off, rx, rz, ry: Math.atan2(p.tx, p.tz), crack: 0, broken: false, bt: 0, pool: this.thinPool[i] }; });
    this.thinPool.forEach((tp, i) => { const t = this.thin[i]; tp.g.visible = !!t; tp.cones.forEach(c => c.visible = !!t); if (!t) return;
      tp.g.position.set(t.x, 0, t.z); tp.g.rotation.y = t.ry; tp.g.scale.set(1, 1, 1);
      for (const m of [tp.ice, tp.cr, tp.rim, tp.water]) m.scale.set(t.rx, 1, t.rz);
      tp.cr.rotation.y = i * 1.3;
      tp.cones.forEach((c, k) => { const lx = (k ? 1 : -1) * (t.rx + 0.8), lz = -t.rz * 0.9; c.position.set(t.x + lx * Math.cos(t.ry) + lz * Math.sin(t.ry), 0, t.z - lx * Math.sin(t.ry) + lz * Math.cos(t.ry)); });
      this.resetThin(t); });
    // —— 压实雪道 ——
    for (const m of this.laneMeshes) { m.geometry.dispose(); this.scene.remove(m); }
    this.laneMeshes = [];
    this.lanes = (st.lanes || []).map(l => ({ k: l.k, w: l.w, kind: l.kind || 'snow', s0: l.k[0][0], s1: l.k[l.k.length - 1][0] }));
    for (const l of this.lanes) {
      const pos = [], uv = [], idxA = []; let n = 0;
      for (let s = l.s0; s <= l.s1 + 0.01; s += 1.5) {
        const p = this.at(s), o = this.laneOff(l, s);
        for (const u of [-1, 1]) { const oo = o + u * l.w / 2; pos.push(p.x + p.nx * oo, 0.016, p.z + p.nz * oo); uv.push(u < 0 ? 0 : 1, s / 5); }
        if (n) { const a = (n - 1) * 2; idxA.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n++;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idxA); g.computeVertexNormals();
      const m = new THREE.Mesh(g, l.kind === 'dust' ? this.dustM : this.laneM); m.renderOrder = 4; m.receiveShadow = true; this.scene.add(m); this.laneMeshes.push(m);
    }
    // —— 雪堆实例 ——
    this.driftIM.count = this.drifts.length;
    this.drifts.forEach((d, i) => { d.i = i; this.setDriftMatrix(d); });
    this.driftIM.instanceMatrix.needsUpdate = true;
    this.driftIM.computeBoundingSphere();
    // —— 雪堆闪光 ——
    if (this.sparkle) { this.sparkle.geometry.dispose(); this.scene.remove(this.sparkle); }
    const sp = [], ph = [];
    for (const d of this.drifts) for (let k = 0; k < 40; k++) { const a = r() * 6.283, rr = Math.sqrt(r()) * 0.95, lx = Math.cos(a) * rr * d.sx, lz = Math.sin(a) * rr * d.sz, h = Math.sqrt(Math.max(0, 1 - rr * rr)) * d.sy; sp.push(d.x + lx * d.c + lz * d.s, h - 0.03, d.z - lx * d.s + lz * d.c); ph.push(r() * 100); }
    const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); spG.setAttribute('phase', new THREE.Float32BufferAttribute(ph, 1));
    this.sparkle = new THREE.Points(spG, this.env.sparkleM); this.sparkle.frustumCulled = false; this.scene.add(this.sparkle);
    // —— 起终点 ——
    const s0 = this.at(START_S + 3); this.startStrip.position.set(s0.x, 0.02, s0.z); this.startStrip.rotation.z = -Math.atan2(s0.tx, s0.tz) + Math.PI;
    const f = this.at(this.finishS), fw = Math.max(this.hw(this.finishS, -1), this.hw(this.finishS, 1)) + 1;
    this.finish.position.set(f.x, 0, f.z); this.finish.rotation.y = Math.atan2(f.tx, f.tz);
    this.posts[0].position.set(-fw, 0, 0); this.posts[1].position.set(fw, 0, 0);
    this.banner.scale.x = fw * 2; this.fStrip.scale.set(fw * 2, 1, 1); this.fStrip.position.set(0, 0.02, 0);
    this.fW = fw;
    this.props.load(idx, this);
  }

  resetThin(t) {
    t.crack = 0; t.broken = false; t.bt = 0; const tp = t.pool;
    tp.ice.visible = true; tp.rim.visible = true; tp.water.visible = false; tp.cr.material.opacity = 0; tp.shards.forEach(s => s.visible = false);
  }
  reset() { // 重开本关：雪堆、旗门、薄冰全部复原
    for (const d of this.drifts) { d.hit = 0; this.setDriftMatrix(d); } this.driftIM.instanceMatrix.needsUpdate = true;
    for (const g of this.gates) { g.state = 0; g.flash = 0; g.gp.parts.forEach(p => { p.wob = 0; p.wv = 0; p.pivot.rotation.set(0, 0, 0); p.flag.material = this.mats[g.col].flag; }); }
    for (const t of this.thin) this.resetThin(t);
    this.props.reset();
  }
  setDriftMatrix(d) {
    const k = d.hit; _v.set(d.x, -0.08, d.z); _q.setFromAxisAngle(UP, d.ry); _s.set(d.sx * (1 + 0.12 * k), d.sy * (1 - 0.35 * k), d.sz * (1 + 0.08 * k)); _m.compose(_v, _q, _s); this.driftIM.setMatrixAt(d.i, _m);
  }
  hw(s, side) {
    const st = this.st; if (!st.hwK) return st.hw;
    const K = st.hwK; let i = 0; while (i < K.length - 2 && K[i + 1][0] < s) i++;
    const a = K[i], b = K[i + 1], t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0] || 1))), e = t * t * (3 - 2 * t);
    const c = side < 0 ? 1 : 2; return a[c] + (b[c] - a[c]) * e;
  }
  laneOff(l, s) {
    const K = l.k; let i = 0; while (i < K.length - 2 && K[i + 1][0] < s) i++;
    const a = K[i], b = K[i + 1], t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))), e = t * t * (3 - 2 * t);
    return a[1] + (b[1] - a[1]) * e;
  }
  at(s) {
    if (s > this.L) { const e = this.at(this.L), k = s - this.L; e.x += e.tx * k; e.z += e.tz * k; return e; }
    const f = Math.max(0, Math.min(this.N, s / this.ds)), i = Math.min(this.N - 1, Math.floor(f)), t = f - i;
    const x = this.px[i] + (this.px[i + 1] - this.px[i]) * t, z = this.pz[i] + (this.pz[i + 1] - this.pz[i]) * t;
    const tx = this.tx[i], tz = this.tz[i];
    return { x, z, tx, tz, nx: -tz, nz: tx };
  }
  // 投影：返回 s 与横向偏移 d（hint = 上次的采样序号）
  project(x, z, hint) {
    let best = hint, bd = 1e9; const a = Math.max(0, hint - 40), b = Math.min(this.N, hint + 40);
    for (let i = a; i <= b; i++) { const dx = x - this.px[i], dz = z - this.pz[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
    const dx = x - this.px[best], dz = z - this.pz[best];
    return { i: best, s: best * this.ds + dx * this.tx[best] + dz * this.tz[best], d: dx * -this.tz[best] + dz * this.tx[best] };
  }
  onLane(s, d) { for (const l of this.lanes) if (s >= l.s0 && s <= l.s1 && Math.abs(d - this.laneOff(l, s)) < l.w / 2) return l.kind; return null; }
  thinAt(x, z) {
    for (const t of this.thin) { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.ry), s = Math.sin(t.ry); const lx = dx * c - dz * s, lz = dx * s + dz * c; if ((lx / t.rx) ** 2 + (lz / t.rz) ** 2 < 1) return t; }
    return null;
  }
  breakThin(t) {
    t.broken = true; const tp = t.pool; tp.ice.visible = false; tp.rim.visible = true; tp.water.visible = true; tp.cr.material.opacity = 0;
    tp.shards.forEach((sh, k) => { sh.visible = true; const a = k / 6 * 6.283 + 0.4, rr = 0.55; sh.position.set(Math.cos(a) * t.rx * rr, 0.02, Math.sin(a) * t.rz * rr); sh.rotation.set(0.1 * k, a, 0.08); sh.scale.set(1 + (k % 3) * 0.5, 1, 1 + (k % 2) * 0.6); });
  }
  update(dt, t, camPos, blizz) {
    // 旗：飘动（只更新近处的）+ 过门闪光 + 杆子被碰后摇晃
    for (const g of this.gates) {
      const near = Math.abs(g.x - camPos.x) + Math.abs(g.z - camPos.z) < 140;
      g.flash = Math.max(0, g.flash - dt * 2);
      g.gp.parts.forEach(p => {
        p.wv += (-p.wob * 60 - p.wv * 6) * dt; p.wob += p.wv * dt; p.pivot.rotation.z = p.wob;
        if (!near) return;
        const a = p.flag.geometry.attributes.position, b = this.flagBase.attributes.position.array, gust = 1 + blizz * 1.5;
        for (let i = 0; i < a.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], k = x / 1.15; a.setZ(i, (Math.sin(x * 4 - t * 6 * gust + p.ph) * 0.1 * k + Math.sin(y * 3 + t * 4) * 0.03 * k) * gust); a.setY(i, y - k * k * 0.08 + g.flash * 0.15 * k); }
        a.needsUpdate = true;
      });
    }
    this.props.update(dt, t, blizz);
    for (const k of ['red', 'blue']) { this.mats[k].cap.emissiveIntensity = 0.4 + blizz * (2.2 + 1.8 * Math.max(0, Math.sin(t * 6))); }
    let dirty = false;
    for (const d of this.drifts) if (d.hit > 0) { d.hit = Math.max(0, d.hit - dt * 1.5); this.setDriftMatrix(d); dirty = true; }
    if (dirty) this.driftIM.instanceMatrix.needsUpdate = true;
    for (const th of this.thin) {
      const tp = th.pool;
      if (!th.broken) tp.cr.material.opacity = Math.min(1, th.crack * 1.1);
      else { th.bt += dt; tp.shards.forEach((sh, k) => { sh.position.y = 0.02 + Math.sin(t * 1.6 + k) * 0.03; sh.rotation.x = Math.sin(t * 1.2 + k) * 0.08; }); }
    }
  }

  // 俯视图：赛道带、雪道、薄冰、旗门、轨迹（按速度上色）
  drawMap(cv, trail, opt = {}) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i <= this.N; i += 4) { const s = i * this.ds; const p = this.at(s); for (const side of [-1, 1]) { const o = side * this.hw(s, side); x0 = Math.min(x0, p.x + p.nx * o); x1 = Math.max(x1, p.x + p.nx * o); z0 = Math.min(z0, p.z + p.nz * o); z1 = Math.max(z1, p.z + p.nz * o); } }
    const pad = 6, sc = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (z1 - z0));
    const ox = (W - (x1 - x0) * sc) / 2, oy = (H - (z1 - z0) * sc) / 2;
    const X = x => ox + (x - x0) * sc, Y = z => oy + (z - z0) * sc; // 北（-z）在上
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c3a66'); bg.addColorStop(1, '#14527f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // 赛道带
    g.beginPath();
    for (let i = 0; i <= this.N; i += 2) { const s = i * this.ds, p = this.at(s), o = this.hw(s, 1); g.lineTo(X(p.x + p.nx * o), Y(p.z + p.nz * o)); }
    for (let i = this.N; i >= 0; i -= 2) { const s = i * this.ds, p = this.at(s), o = -this.hw(s, -1); g.lineTo(X(p.x + p.nx * o), Y(p.z + p.nz * o)); }
    g.closePath(); g.fillStyle = 'rgba(160,215,245,0.35)'; g.fill(); g.strokeStyle = 'rgba(240,248,255,0.85)'; g.lineWidth = Math.max(1.5, sc * 1.6); g.stroke();
    for (const l of this.lanes) { g.beginPath(); for (let s = l.s0; s <= l.s1; s += 3) { const p = this.at(s), o = this.laneOff(l, s); g.lineTo(X(p.x + p.nx * o), Y(p.z + p.nz * o)); } g.strokeStyle = 'rgba(245,248,252,0.75)'; g.lineWidth = Math.max(2, l.w * sc); g.stroke(); }
    for (const t of this.thin) { g.save(); g.translate(X(t.x), Y(t.z)); g.rotate(-t.ry); g.beginPath(); g.ellipse(0, 0, t.rx * sc, t.rz * sc, 0, 0, 7); g.fillStyle = t.broken ? '#020a14' : 'rgba(10,30,60,0.9)'; g.fill(); g.strokeStyle = t.broken ? '#9fdcff' : 'rgba(200,235,255,0.6)'; g.lineWidth = 1; g.stroke(); g.restore(); }
    for (const b of this.props.blacks) { g.save(); g.translate(X(b.x), Y(b.z)); g.rotate(-b.ry); g.beginPath(); g.ellipse(0, 0, b.rx * sc, b.rz * sc, 0, 0, 7); g.fillStyle = 'rgba(3,10,20,0.95)'; g.fill(); g.restore(); }
    for (const rg of this.props.ridges) { const p = this.at(rg.s), wl = this.hw(rg.s, -1), wr = this.hw(rg.s, 1); g.strokeStyle = 'rgba(220,240,255,0.95)'; g.lineWidth = Math.max(2, sc * 1.5); g.setLineDash([2, 2]); g.beginPath(); g.moveTo(X(p.x - p.nx * wl), Y(p.z - p.nz * wl)); g.lineTo(X(p.x + p.nx * wr), Y(p.z + p.nz * wr)); g.stroke(); g.setLineDash([]); const ro = rg.rampOff; g.strokeStyle = '#ff7a1a'; g.lineWidth = Math.max(3, sc * 2.5); g.beginPath(); g.moveTo(X(p.x + p.nx * (ro - rg.rampW / 2)), Y(p.z + p.nz * (ro - rg.rampW / 2))); g.lineTo(X(p.x + p.nx * (ro + rg.rampW / 2)), Y(p.z + p.nz * (ro + rg.rampW / 2))); g.stroke(); }
    if (opt.items !== false) for (const it of this.props.items) { if (it.taken) continue; g.fillStyle = ITEM_INFO[it.k].col; g.beginPath(); g.arc(X(it.x), Y(it.z), Math.max(2.5, sc * 2.2), 0, 7); g.fill(); }
    // 轨迹
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; if (b[3]) continue; const v = Math.min(1, b[2] / 42); g.strokeStyle = `hsl(${(1 - v) * 190 + 10},95%,${55 + v * 10}%)`; g.lineWidth = Math.max(2, sc * 1.4); g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); }
    // 旗门
    for (const gt of this.gates) { g.strokeStyle = gt.state === 2 ? '#7a7f86' : COLS[gt.col]; g.lineWidth = Math.max(2.5, sc * 1.2); g.beginPath(); g.moveTo(X(gt.x - gt.nx * gt.half), Y(gt.z - gt.nz * gt.half)); g.lineTo(X(gt.x + gt.nx * gt.half), Y(gt.z + gt.nz * gt.half)); g.stroke();
      if (gt.state === 2) { g.strokeStyle = '#ff5050'; g.lineWidth = 2; const cx = X(gt.x), cy = Y(gt.z), r = 5; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke(); } }
    const f = this.at(this.finishS); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(f.x - f.nx * this.fW), Y(f.z - f.nz * this.fW)); g.lineTo(X(f.x + f.nx * this.fW), Y(f.z + f.nz * this.fW)); g.stroke(); g.setLineDash([]);
    if (trail.length) { const e = trail[trail.length - 1]; g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(X(e[0]), Y(e[1]), 3.5, 0, 7); g.fill(); }
    return { X, Y };
  }
}
