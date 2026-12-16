// 每关的地标与玩法物件：灯塔岛、冰钓小屋 + 冻结栈桥、冰河峡谷冰壁、湖边松林 + 信标、冰瀑终点；
// 冰脊（压力脊）+ 跳台、黑冰、道具（Nitro / Studs / Plow / Time Crystal）。
// 地标第一次进入该关时建好并缓存，之后只切换显示；道具与黑冰用对象池，不在运行时新建。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvas, tex, rng } from './tex.js';

const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
export const ITEM_INFO = {
  nitro: { label: 'NITRO', col: '#3aa8ff' },
  studs: { label: 'STUDS', col: '#ffc53a', dur: 7 },
  plow: { label: 'PLOW', col: '#ff8a2a', dur: 8 },
  time: { label: '-2s', col: '#c27bff' }
};

function plankTex(base, dark) {
  const [c, g] = canvas(256, 256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  const r = rng(9);
  for (let y = 0; y < 256; y += 32) { g.fillStyle = dark; g.fillRect(0, y, 256, 3); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`; g.fillRect(r() * 256, y + 4 + r() * 26, 20 + r() * 60, 1.5); } }
  return tex(c, { srgb: true });
}
function stripeTex() {
  const [c, g] = canvas(64, 256); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f4f2' : '#c8202f'; g.fillRect(0, i * 32, 64, 32); }
  const t = tex(c, { srgb: true }); return t;
}
function chevronTex() {
  const [c, g] = canvas(128, 64); g.fillStyle = '#ff7a1a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineJoin = 'round';
  for (const x of [22, 58, 94]) { g.beginPath(); g.moveTo(x - 10, 50); g.lineTo(x + 8, 32); g.lineTo(x - 10, 14); g.stroke(); }
  return tex(c, { srgb: true, wrap: false });
}

export class Props {
  constructor(scene, env) {
    this.scene = scene; this.env = env; this.cache = {}; this.cur = null;
    const M = this.M = {
      wood: new THREE.MeshStandardMaterial({ map: plankTex('#8a5a3a', '#4a2e1c'), roughness: 0.85 }),
      hutR: new THREE.MeshStandardMaterial({ map: plankTex('#c7392f', '#6e1a14'), roughness: 0.8 }),
      hutB: new THREE.MeshStandardMaterial({ map: plankTex('#2f6fc7', '#163a6e'), roughness: 0.8 }),
      hutY: new THREE.MeshStandardMaterial({ map: plankTex('#e3a92b', '#7a5410'), roughness: 0.8 }),
      hutG: new THREE.MeshStandardMaterial({ map: plankTex('#3d8f5a', '#1d4a2c'), roughness: 0.8 }),
      roof: new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.3 }),
      snow: env.snowM, drift: env.driftM, snowD: (() => { const m = env.snowM.clone(); m.side = THREE.DoubleSide; return m; })(),
      warm: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb050, emissiveIntensity: 1.4 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x5a6068, roughness: 0.4, metalness: 0.8 }),
      tower: new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.55 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xfff3c0, emissive: 0xffe08a, emissiveIntensity: 2.2, roughness: 0.2 }),
      red: new THREE.MeshPhysicalMaterial({ color: 0xc8202f, roughness: 0.35, clearcoat: 0.6 }),
      hole: new THREE.MeshPhysicalMaterial({ color: 0x031322, roughness: 0.05, clearcoat: 1, envMap: env.skyEnv, envMapIntensity: 0.6 }),
      iceWall: new THREE.MeshPhysicalMaterial({ color: 0x8fcbe8, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.15, envMap: env.skyEnv, envMapIntensity: 0.9, flatShading: true, side: THREE.DoubleSide }),
      iceBlock: new THREE.MeshPhysicalMaterial({ color: 0xb4e2f6, roughness: 0.12, clearcoat: 1, envMap: env.skyEnv, envMapIntensity: 1, flatShading: true }),
      rock: new THREE.MeshStandardMaterial({ color: 0x4d5c6c, roughness: 0.95, flatShading: true }),
      chev: new THREE.MeshStandardMaterial({ map: chevronTex(), roughness: 0.5, emissive: 0xff7a1a, emissiveIntensity: 0.25 }),
      beacon: new THREE.MeshStandardMaterial({ color: 0xffb02a, emissive: 0xff9a10, emissiveIntensity: 1.5, roughness: 0.3 }),
      black: new THREE.MeshPhysicalMaterial({ color: 0x0a1622, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, envMap: env.skyEnv, envMapIntensity: 1.6, transparent: true, opacity: 0.9, depthWrite: false })
    };
    // —— 共享几何 ——
    this.G = {
      blockA: new THREE.DodecahedronGeometry(1, 0), post: new THREE.CylinderGeometry(0.12, 0.14, 1, 8), bulb: new THREE.SphereGeometry(0.22, 12, 8),
      disc: (() => { const g = new THREE.CircleGeometry(1, 40); g.rotateX(-Math.PI / 2); return g; })(),
      ring: (() => { const g = new THREE.RingGeometry(0.93, 1.05, 40); g.rotateX(-Math.PI / 2); return g; })()
    };
    // —— 黑冰池 ——
    this.blackPool = [];
    const edgeM = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35, depthWrite: false });
    for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.visible = false; const d = new THREE.Mesh(this.G.disc, M.black); d.position.y = 0.012; d.renderOrder = 4; const e = new THREE.Mesh(this.G.ring, edgeM); e.position.y = 0.018; e.renderOrder = 5; g.add(d, e); scene.add(g); this.blackPool.push({ g, d, e }); }
    // —— 冰脊方块（实例化）+ 跳台池 ——
    this.blockIM = new THREE.InstancedMesh(this.G.blockA, M.iceBlock, 320); this.blockIM.count = 0; this.blockIM.castShadow = this.blockIM.receiveShadow = true; scene.add(this.blockIM);
    const rampShape = new THREE.Shape(); rampShape.moveTo(0, 0); rampShape.lineTo(6.5, 0); rampShape.lineTo(6.5, 1.25); rampShape.quadraticCurveTo(3, 0.75, 0, 0);
    const rampG = new THREE.ExtrudeGeometry(rampShape, { depth: 1, bevelEnabled: false, curveSegments: 8 }); rampG.translate(0, 0, -0.5); rampG.rotateY(-Math.PI / 2); // 坡沿 +z 上升
    this.rampPool = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group(); g.visible = false; scene.add(g);
      const r = new THREE.Mesh(rampG, M.drift); r.castShadow = r.receiveShadow = true; g.add(r);
      const signs = [];
      for (const sd of [-1, 1]) { const p = new THREE.Mesh(this.G.post, M.metal); p.scale.y = 2.2; p.position.set(0, 1.1, 0); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), M.chev); s.position.set(0, 2.0, 0.02); const h = new THREE.Group(); h.add(p, s); g.add(h); signs.push({ h, sd }); }
      this.rampPool.push({ g, r, signs });
    }
    // —— 道具池 ——
    this.itemPool = { nitro: [], studs: [], plow: [], time: [] };
    const haloM = {}; for (const k in ITEM_INFO) haloM[k] = new THREE.MeshBasicMaterial({ color: ITEM_INFO[k].col, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    const mk = k => {
      const g = new THREE.Group(); g.visible = false; scene.add(g);
      const spin = new THREE.Group(); spin.position.y = 1.2; g.add(spin);
      if (k === 'nitro') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 20), new THREE.MeshPhysicalMaterial({ color: 0x1d6fe0, roughness: 0.2, metalness: 0.6, clearcoat: 1, emissive: 0x0a3a90, emissiveIntensity: 0.5 }));
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.22, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 12), M.metal); cap.position.y = 0.58;
        spin.add(body, band, cap); spin.rotation.z = 0.35;
      } else if (k === 'studs') {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 10, 24), new THREE.MeshStandardMaterial({ color: 0x222326, roughness: 0.8 }));
        const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc53a, metalness: 1, roughness: 0.25, emissive: 0x8a5a00, emissiveIntensity: 0.6 });
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16), gold); hub.rotation.x = Math.PI / 2;
        const spikeG = new THREE.ConeGeometry(0.06, 0.16, 6);
        for (let a = 0; a < 12; a++) { const s = new THREE.Mesh(spikeG, gold); const an = a / 12 * Math.PI * 2; s.position.set(Math.cos(an) * 0.6, Math.sin(an) * 0.6, 0); s.rotation.z = an - Math.PI / 2; spin.add(s); }
        spin.add(tire, hub);
      } else if (k === 'plow') {
        const sh = new THREE.Shape(); sh.moveTo(-0.7, 0); sh.lineTo(0.7, 0); sh.lineTo(0.55, 0.6); sh.lineTo(-0.55, 0.6); sh.closePath();
        const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), new THREE.MeshPhysicalMaterial({ color: 0xff8a2a, roughness: 0.35, clearcoat: 0.8, emissive: 0x7a3000, emissiveIntensity: 0.4 }));
        bl.position.set(0, -0.3, -0.09); const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.2), new THREE.MeshStandardMaterial({ color: 0x111111 })); stripe.position.y = 0.05; spin.add(bl, stripe);
      } else {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshPhysicalMaterial({ color: 0xc27bff, roughness: 0.05, metalness: 0.1, clearcoat: 1, emissive: 0x6a20c0, emissiveIntensity: 0.9, flatShading: true }));
        cr.scale.y = 1.5; spin.add(cr);
      }
      const halo = new THREE.Mesh(this.G.ring, haloM[k]); halo.scale.setScalar(1.4); halo.position.y = 0.03; halo.renderOrder = 6; g.add(halo);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), new THREE.MeshBasicMaterial({ color: ITEM_INFO[k].col, transparent: true, opacity: 0.5 })); pole.position.y = 0.5; g.add(pole);
      return { g, spin, halo, k };
    };
    for (const k in this.itemPool) for (let i = 0; i < 4; i++) this.itemPool[k].push(mk(k));
    this.items = []; this.blacks = []; this.ridges = []; this.walls = false;
  }

  // ---------- 地标 ----------
  hut(mat, r) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(2.6, 2.1, 2.2, 2, 0.06), mat); body.position.y = 1.05; body.castShadow = body.receiveShadow = true; g.add(body);
    const rs = new THREE.Shape(); rs.moveTo(-1.55, 0); rs.lineTo(1.55, 0); rs.lineTo(0, 0.95); rs.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 2.5, bevelEnabled: false }), this.M.roof); roof.position.set(0, 2.08, -1.25); roof.castShadow = true; g.add(roof);
    const cap = new THREE.Mesh(new THREE.ExtrudeGeometry(rs, { depth: 2.55, bevelEnabled: false }), this.M.snow); cap.scale.set(0.98, 0.5, 1); cap.position.set(0, 2.62, -1.275); g.add(cap);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.06), this.M.wood); door.position.set(-0.6, 0.78, 1.11); g.add(door);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.05), this.M.warm); win.position.set(0.55, 1.35, 1.12); g.add(win);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 10), this.M.metal); ch.position.set(0.8, 2.75, -0.4); g.add(ch);
    const hole = new THREE.Mesh(this.G.disc, this.M.hole); hole.scale.setScalar(0.45); hole.position.set(1.9, 0.015, 0.6); g.add(hole);
    const rim = new THREE.Mesh(this.G.ring, this.M.snow); rim.scale.setScalar(0.5); rim.position.set(1.9, 0.02, 0.6); g.add(rim);
    const sled = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 1.3), this.M.wood); sled.position.set(-1.9, 0.12, -0.3 + r() * 0.6); sled.rotation.y = r(); g.add(sled);
    return g;
  }
  lighthouse() {
    const g = new THREE.Group();
    const isle = new THREE.Mesh(this.env.moundG, this.M.drift); isle.scale.set(16, 3.2, 13); isle.position.y = -0.3; isle.receiveShadow = isle.castShadow = true; g.add(isle);
    for (let i = 0; i < 7; i++) { const rk = new THREE.Mesh(this.G.blockA, this.M.rock); const a = i / 7 * 6.28; rk.position.set(Math.cos(a) * 12, 0.3, Math.sin(a) * 10); rk.scale.set(1.6, 1.1, 1.3); rk.rotation.set(a, a * 2, 0); g.add(rk); }
    const prof = [[2.6, 0], [2.5, 1], [2.2, 8], [1.85, 15], [1.85, 15.4]].map(([r, y]) => new THREE.Vector2(r, y));
    const tw = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), this.M.tower); tw.position.y = 2.4; tw.castShadow = true; g.add(tw);
    const gal = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.3, 28), this.M.metal); gal.position.y = 17.9; g.add(gal);
    for (let a = 0; a < 16; a++) { const p = new THREE.Mesh(this.G.post, this.M.metal); p.scale.set(0.3, 0.9, 0.3); const an = a / 16 * 6.28; p.position.set(Math.cos(an) * 2.4, 18.5, Math.sin(an) * 2.4); g.add(p); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.05, 6, 32), this.M.metal); rail.rotation.x = Math.PI / 2; rail.position.y = 18.95; g.add(rail);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.8, 16), this.M.lamp); lamp.position.y = 19.1; g.add(lamp);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.M.red); dome.position.y = 20; g.add(dome);
    const beamM = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beamG = new THREE.ConeGeometry(4, 60, 16, 1, true); beamG.rotateZ(Math.PI / 2); beamG.translate(30, 0, 0);
    const beam = new THREE.Mesh(beamG, beamM); beam.position.y = 19.1; g.add(beam); g.userData.beam = beam;
    const keeper = this.hut(this.M.hutR, rng(4)); keeper.position.set(5, 1.5, 4); keeper.scale.setScalar(1.3); g.add(keeper);
    return g;
  }
  pier(len) {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, len), this.M.wood); deck.position.y = 1.3; deck.castShadow = deck.receiveShadow = true; g.add(deck);
    const snowTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, len - 0.6), this.M.snow); snowTop.position.y = 1.5; g.add(snowTop);
    const pIM = new THREE.InstancedMesh(this.G.post, this.M.wood, Math.ceil(len / 4) * 2 + 2); let n = 0;
    for (let z = -len / 2 + 0.5; z <= len / 2; z += 4) for (const x of [-1.8, 1.8]) { _m.compose(_v.set(x, 0.6, z), _q.identity(), _s.set(1.6, 1.8, 1.6)); pIM.setMatrixAt(n++, _m); }
    pIM.count = n; pIM.castShadow = true; g.add(pIM);
    for (let z = -len / 2 + 4; z < len / 2; z += 12) { const p = new THREE.Mesh(this.G.post, this.M.metal); p.scale.set(0.5, 3, 0.5); p.position.set(1.7, 2.95, z); const b = new THREE.Mesh(this.G.bulb, this.M.lamp); b.position.set(1.7, 4.5, z); g.add(p, b); }
    for (const x of [-1.95, 1.95]) { const rl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), this.M.wood); rl.position.set(x, 2.2, 0); g.add(rl); }
    return g;
  }
  waterfall(w) {
    const g = new THREE.Group(), r = rng(31);
    const cliff = new THREE.Mesh(new THREE.BoxGeometry(w, 26, 10, 12, 6, 2), this.M.rock); { const p = cliff.geometry.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) + (r() - 0.5) * 3); p.setX(i, p.getX(i) + (r() - 0.5) * 1.5); } cliff.geometry.computeVertexNormals(); }
    cliff.position.set(0, 12, -6); g.add(cliff);
    const capS = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 1.5, 11), this.M.snow); capS.position.set(0, 25.5, -6); g.add(capS);
    const colG = new THREE.CylinderGeometry(1, 0.55, 1, 7, 3), icG = new THREE.ConeGeometry(0.5, 1, 6);
    const cIM = new THREE.InstancedMesh(colG, this.M.iceBlock, 46), iIM = new THREE.InstancedMesh(icG, this.M.iceBlock, 60);
    for (let i = 0; i < 46; i++) { const x = (i / 45 - 0.5) * w * 0.55 + (r() - 0.5) * 3, h = 14 + r() * 12, rr = 1.2 + r() * 2.2; _m.compose(_v.set(x, h / 2, -0.5 + r() * 2), _q.setFromAxisAngle(UP, r() * 6), _s.set(rr, h, rr)); cIM.setMatrixAt(i, _m); }
    for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * w * 0.9, h = 2 + r() * 4; _m.compose(_v.set(x, 24 - h / 2, 0.8 + r()), _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI), _s.set(0.5 + r(), h, 0.5 + r())); iIM.setMatrixAt(i, _m); }
    cIM.castShadow = true; g.add(cIM, iIM);
    const pool = new THREE.Mesh(this.env.moundG, this.M.iceBlock); pool.scale.set(w * 0.35, 2.2, 7); pool.position.set(0, -0.2, 3); g.add(pool);
    return g;
  }
  canyon(track) { // 两侧冰壁：沿赛道的条带，上下两排 + 中间外凸，锯齿状冰柱
    const g = new THREE.Group(), r = rng(17);
    for (const side of [-1, 1]) {
      const pos = [], idx = [], idxS = []; let n = 0;
      for (let s = -20; s <= track.L + 30; s += 3) {
        const p = track.at(Math.max(0, Math.min(track.L, s))), base = track.hw(s, side) + 1.6, jag = Math.sin(s * 0.9) * 0.6 + (r() - 0.5) * 0.8;
        const h = 7 + Math.sin(s * 0.07) * 3 + r() * 3.5;
        const rows = [[base + 0.2, -0.3], [base - 0.6 + jag * 0.5, h * 0.45], [base + 1.4 + jag, h], [base + 6 + r() * 2, h + 1.2]];
        for (const [o, y] of rows) pos.push(p.x + p.nx * side * o, y, p.z + p.nz * side * o);
        if (n) for (let k = 0; k < 3; k++) { const a = (n - 1) * 4 + k, b = n * 4 + k; (k < 2 ? idx : idxS).push(a, b, a + 1, a + 1, b, b + 1); }
        n++;
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, this.M.iceWall); m.receiveShadow = true; g.add(m);
      const topG = new THREE.BufferGeometry(); topG.setAttribute('position', geo.attributes.position); topG.setIndex(idxS); topG.computeVertexNormals();
      const snow = new THREE.Mesh(topG, this.M.snowD); snow.position.y = 0.05; g.add(snow);
    }
    return g;
  }
  forest(track, side, from, to) {
    const P = this.env.pine, r = rng(23), spots = [];
    for (let s = from; s < to; s += 2.2) for (let k = 0; k < 2; k++) { const p = track.at(s), o = side * (track.hw(s, side) + 4 + r() * 22); spots.push([p.x + p.nx * o, p.z + p.nz * o, 0.9 + r() * 1.1]); }
    const g = new THREE.Group(), N = spots.length;
    const ims = [new THREE.InstancedMesh(P.pineG, P.pineM, N), new THREE.InstancedMesh(P.pineSnowG, this.M.snow, N), new THREE.InstancedMesh(P.trunkG, P.trunkM, N)];
    spots.forEach(([x, z, s], i) => { _m.compose(_v.set(x, -0.1, z), _q.setFromAxisAngle(UP, r() * 6), _s.set(s, s * (0.9 + r() * 0.3), s)); ims.forEach(m => m.setMatrixAt(i, _m)); });
    ims.forEach(m => { m.receiveShadow = true; g.add(m); });
    return g;
  }
  beacons(track, off, from, to, step) {
    const g = new THREE.Group(), n = Math.floor((to - from) / step) + 1;
    const pIM = new THREE.InstancedMesh(this.G.post, this.M.metal, n), bIM = new THREE.InstancedMesh(this.G.bulb, this.M.beacon, n);
    for (let i = 0; i < n; i++) { const p = track.at(from + i * step), x = p.x + p.nx * off, z = p.z + p.nz * off; _m.compose(_v.set(x, 1, z), _q.identity(), _s.set(1, 2, 1)); pIM.setMatrixAt(i, _m); _m.compose(_v.set(x, 2.15, z), _q.identity(), _s.set(1, 1, 1)); bIM.setMatrixAt(i, _m); }
    g.add(pIM, bIM); return g;
  }
  place(obj, track, s, off, rot = 0) { const p = track.at(s); obj.position.set(p.x + p.nx * off, 0, p.z + p.nz * off); obj.rotation.y = Math.atan2(p.tx, p.tz) + rot; return obj; }

  buildStage(idx, track) {
    const g = new THREE.Group(), st = track.st, r = rng(300 + idx), L = st.land || {};
    if (L.lighthouse) g.add(this.place(this.lighthouse(), track, L.lighthouse[0], L.lighthouse[1]));
    if (L.huts) { const mats = [this.M.hutR, this.M.hutB, this.M.hutY, this.M.hutG]; L.huts.forEach(([s, off], i) => g.add(this.place(this.hut(mats[i % 4], r), track, s, off, (r() - 0.5) * 1.2))); }
    if (L.pier) g.add(this.place(this.pier(L.pier[2]), track, L.pier[0], L.pier[1]));
    if (L.canyon) g.add(this.canyon(track));
    if (L.forest) for (const [side, a, b] of L.forest) g.add(this.forest(track, side, a, b));
    if (L.beacons) g.add(this.beacons(track, ...L.beacons));
    if (L.falls) g.add(this.place(this.waterfall(L.falls[2]), track, L.falls[0], L.falls[1], Math.PI));
    this.scene.add(g); return g;
  }

  load(idx, track) {
    if (this.cur) this.cur.visible = false;
    if (!this.cache[idx]) this.cache[idx] = this.buildStage(idx, track);
    this.cur = this.cache[idx]; this.cur.visible = true;
    const st = track.st;
    this.walls = !!(st.land && st.land.canyon);
    // 黑冰
    this.blacks = (st.black || []).map(([s, off, rx, rz], i) => { const p = track.at(s); return { x: p.x + p.nx * off, z: p.z + p.nz * off, rx, rz, ry: Math.atan2(p.tx, p.tz) }; });
    this.blackPool.forEach((bp, i) => { const b = this.blacks[i]; bp.g.visible = !!b; if (!b) return; bp.g.position.set(b.x, 0, b.z); bp.g.rotation.y = b.ry; bp.d.scale.set(b.rx, 1, b.rz); bp.e.scale.set(b.rx, 1, b.rz); });
    // 冰脊 + 跳台
    this.ridges = (st.ridges || []).map(([s, rampOff, rampW]) => ({ s, rampOff, rampW }));
    let n = 0; const rr = rng(77 + idx);
    this.ridges.forEach((rg, i) => {
      const p = track.at(rg.s), ang = Math.atan2(p.tx, p.tz), wl = track.hw(rg.s, -1) + 3, wr = track.hw(rg.s, 1) + 3;
      for (let o = -wl; o <= wr; o += 1.1) {
        if (Math.abs(o - rg.rampOff) < rg.rampW / 2 + 0.3) continue;
        const sc = 0.45 + rr() * 0.6; _m.compose(_v.set(p.x + p.nx * o + p.tx * (rr() - 0.5) * 1.2, sc * 0.35, p.z + p.nz * o + p.tz * (rr() - 0.5) * 1.2), _q.setFromEuler(new THREE.Euler(rr() * 3, rr() * 3, rr() * 3)), _s.set(sc * 1.2, sc * (0.8 + rr() * 0.7), sc));
        if (n < 320) this.blockIM.setMatrixAt(n++, _m);
      }
      const rp = this.rampPool[i]; if (!rp) return;
      rp.g.visible = true; const q = track.at(rg.s - 6.5); rp.g.position.set(q.x + q.nx * rg.rampOff, 0, q.z + q.nz * rg.rampOff); rp.g.rotation.y = ang; rp.r.scale.set(rg.rampW, 1, 1);
      rp.signs.forEach(sg => sg.h.position.set(sg.sd * (rg.rampW / 2 + 0.5), 0, -1));
    });
    this.blockIM.count = n; this.blockIM.instanceMatrix.needsUpdate = true; this.blockIM.computeBoundingSphere();
    this.rampPool.forEach((rp, i) => { if (!this.ridges[i]) rp.g.visible = false; });
    // 道具
    const used = { nitro: 0, studs: 0, plow: 0, time: 0 };
    for (const k in this.itemPool) this.itemPool[k].forEach(it => it.g.visible = false);
    this.items = (st.items || []).map(([k, s, off]) => { const it = this.itemPool[k][used[k]++]; const p = track.at(s); const x = p.x + p.nx * off, z = p.z + p.nz * off; it.g.position.set(x, 0, z); it.g.visible = true; return { k, x, z, s, off, it, taken: false }; });
  }
  reset() { for (const i of this.items) { i.taken = false; i.it.g.visible = true; i.it.g.scale.setScalar(1); } }
  blackAt(x, z) { for (const b of this.blacks) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if ((lx / b.rx) ** 2 + (lz / b.rz) ** 2 < 1) return b; } return null; }
  pick(x, z) { for (const i of this.items) { if (i.taken) continue; const dx = x - i.x, dz = z - i.z; if (dx * dx + dz * dz < 6.5) { i.taken = true; i.pickT = 0; return i; } } return null; }
  // 是否在 s0→s1 之间越过冰脊；返回 { ramp: bool }
  ridgeCross(s0, s1, d) { for (const rg of this.ridges) if (s0 < rg.s && s1 >= rg.s) return { ramp: Math.abs(d - rg.rampOff) < rg.rampW / 2 + 0.4, rg }; return null; }
  update(dt, t, blizz) {
    for (const i of this.items) {
      const it = i.it;
      if (i.taken) { if (it.g.visible) { i.pickT += dt; const k = i.pickT / 0.35; it.g.scale.setScalar(Math.max(0.001, 1 + k * 0.8) * (1 - Math.min(1, k))); it.spin.position.y = 1.2 + k * 1.5; if (k >= 1) it.g.visible = false; } continue; }
      it.spin.rotation.y = t * 2.2 + i.s; it.spin.position.y = 1.2 + Math.sin(t * 3 + i.s) * 0.18; it.halo.scale.setScalar(1.3 + Math.sin(t * 4 + i.s) * 0.15);
    }
    if (this.cur && this.cur.children[0] && this.cur.children[0].userData.beam) this.cur.children[0].userData.beam.rotation.y = t * 0.8;
    this.M.beacon.emissiveIntensity = 1.2 + blizz * (2 + 1.5 * Math.max(0, Math.sin(t * 5)));
  }
}
