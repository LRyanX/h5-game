// 5 条赛道：书桌 → 厨房台面 → 床上 → 浴缸边 → 全屋组合。每条一个不同的决策。
// def: 中心线、宽度、捷径、setup(track) 填高度/表面/开口边，build(ctx) 搭场景并返回可撞飞的道具。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { contactShadow } from '../../kit/kit.js';
import * as T from './tex.js';
import * as P from './props.js';
import { M, S, mesh } from './props.js';

// ---------- 通用工具 ----------
const F = {};
function place(obj, seg, s, d = 0, y = 0, yawAdd = 0) { const f = seg.path.point(s, d, F); obj.position.set(f.x, y, f.z); obj.rotation.y = Math.atan2(-f.tx, -f.tz) + yawAdd; return obj; }
function ramp(seg, s0, s1, h0, h1, hw) { seg.elev.push({ s0, s1, h0, h1, hw }); }
function surf(seg, s0, s1, d0, d1, type) { seg.surf.push({ s0, s1, d0, d1, type }); }
// 曲率内侧（左转内侧是 +d）
function insideSign(seg, s0, s1) { let k = 0; for (let s = s0; s < s1; s += 2) k += seg.path.at(s, F).k; return k >= 0 ? 1 : -1; }

// 赛道标线：胶带边线 + 护栏 + 中心虚线 + 起跑线 + 旗门
function trackViz(ctx, style) {
  const { root, track } = ctx, rails = [];
  const tapeM = [P.M({ map: T.tapeTex(...style.tape[0]), roughness: 0.85, transparent: true, opacity: 0.95 }), P.M({ map: T.tapeTex(...style.tape[1]), roughness: 0.85, transparent: true, opacity: 0.95 })];
  const br = track.branch;
  const gap = (seg, s, side) => {
    if (seg === track.main && br && side === br.side) { const a = seg.path.wrap(s - br.sF), b = seg.path.wrap(br.sM - s); if (a < 26 || b < 26) return true; }
    if (seg === br && side === -br.side && (s < 26 || s > seg.path.L - 26)) return true;
    return false;
  };
  const skip = (seg, s, side) => seg.openSide(s, side) || seg.ground(s, side * (seg.hw - 1)) > seg.base + 0.3 || gap(seg, s, side) || (style.skip && style.skip(seg, s, side));
  const yOf = (seg, s) => (style.y ?? 0.03) + (seg.surfaceY ? seg.surfaceY(s) : 0);
  for (const seg of track.segs) {
    const L = seg.path.L, closed = seg.path.closed;
    for (const side of [1, -1]) {
      // 胶带
      const pos = [], uv = [], idx = []; let k = 0, prev = false, acc = 0; const f = {};
      for (let s = 0; s <= L + 0.01; s += 1) {
        if (skip(seg, s, side)) { prev = false; continue; }
        const y = yOf(seg, s);
        seg.path.point(s, side * seg.hw, f); const a = [f.x - f.nx * 0.7 * side, f.z - f.nz * 0.7 * side], b = [f.x + f.nx * 0.7 * side, f.z + f.nz * 0.7 * side];
        acc += 1; pos.push(a[0], y, a[1], b[0], y, b[1]); uv.push(0, acc / 3, 1, acc / 3);
        if (prev) idx.push(k - 2, k - 1, k, k - 1, k + 1, k); prev = true; k += 2;
      }
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, tapeM[side > 0 ? 0 : 1]); m.receiveShadow = true; root.add(m); }
      // 护栏
      if (!style.rail) continue;
      const mk = P.RAILS[style.rail], probe = mk(0), len = probe.userData.len;
      let i = 0;
      for (let s = 1, l = len; s < L - (closed ? 0 : len); s += l + 0.5) {
        const kk = Math.abs(seg.path.at(s + len / 2, F).k) * (1 + Math.max(0, -side * Math.sign(F.k)) * 0); l = Math.min(len, Math.max(len * 0.35, 0.3 / Math.max(kk, 1e-4)));
        const sm = s + l / 2;
        if (skip(seg, s, side) || skip(seg, s + l, side) || skip(seg, sm, side)) continue;
        const a = seg.path.point(s, side * (seg.hw + 1.7), {}), b = seg.path.point(s + l, side * (seg.hw + 1.7), {});
        const r = mk(i++ + (side > 0 ? 0 : 3)); if (l < len) r.scale.z = l / len; r.position.set((a.x + b.x) / 2, probe.userData.h + yOf(seg, sm) - 0.03, (a.z + b.z) / 2); r.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        root.add(r); rails.push({ obj: r, seg, s: sm, side, base: r.position.clone(), wob: 0 });
      }
    }
    // 中心虚线
    const dg = new THREE.PlaneGeometry(0.28, 2.2); dg.rotateX(-Math.PI / 2);
    const dm = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: style.dash || '#3b3a3f', roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.5 }), Math.ceil(L / 5) + 2); let c = 0; const Mx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let s = 3; s < L - 2; s += 5) { if (seg.ground(s, 0) > seg.base + 0.3 || seg.surface(s, 0)) continue; seg.path.at(s, F); q.setFromAxisAngle(up, Math.atan2(F.tx, F.tz)); Mx.compose(new THREE.Vector3(F.x, yOf(seg, s) + 0.01, F.z), q, new THREE.Vector3(1, 1, 1)); dm.setMatrixAt(c++, Mx); }
    dm.count = c; root.add(dm);
  }
  // 起跑线 + 旗门
  const m = track.main, s0 = track.startS;
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(m.W + 2, 4.2), P.M({ map: T.checkerTex(), roughness: 0.8 })); chk.rotation.x = -Math.PI / 2; const cg = new THREE.Group(); cg.add(chk); place(cg, m, s0, 0, yOf(m, s0) + 0.02); chk.receiveShadow = true; root.add(cg);
  const gate = new THREE.Group();
  const hA = P.highlighter(style.gate?.[0] || '#f4e04d'), hB = P.highlighter(style.gate?.[1] || '#ff7aa8'); hA.position.x = -(m.hw + 3.5); hB.position.x = m.hw + 3.5; gate.add(hA, hB);
  const ban = P.banner(style.banner || 'DESK  GP', m.W + 8, style.bannerCol); ban.position.y = 15.5; gate.add(ban);
  place(gate, m, s0, 0, yOf(m, s0)); root.add(gate);
  return rails;
}

// 房间：主平面（桌面/台面/床/地面）+ 背墙 + 窗
function room(ctx, o) {
  const { root } = ctx;
  const slab = mesh(new RoundedBoxGeometry(o.w, o.t || 5, o.d, 4, 1.2), o.mat, o.cx || 0, -(o.t || 5) / 2, o.cz || 0, false); root.add(slab);
  const wallMat = o.wall || new THREE.MeshStandardMaterial({ color: '#d9cdb9', roughness: 0.95 });
  const wz = (o.cz || 0) - o.d / 2 - 2;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(700, 320), wallMat); wall.position.set(0, 70, wz); wall.receiveShadow = true; root.add(wall);
  for (const sx of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(600, 320), wallMat); sw.position.set(sx * 220, 70, wz + 300); sw.rotation.y = -sx * Math.PI / 2; root.add(sw); }
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(700, 320), wallMat); bw.position.set(0, 70, wz + 520); bw.rotation.y = Math.PI; root.add(bw);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: o.floor || '#5b4838', roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = o.floorY ?? -75; root.add(floor);
  if (o.window !== false) {
    const wx = o.wx ?? -70;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(130, 95), new THREE.MeshBasicMaterial({ map: T.windowView(), toneMapped: false, color: '#d8dee6' })); sky.position.set(wx, (o.wy ?? 70), wz + 0.5); root.add(sky);
    const frameM = P.M({ color: '#f2efe8', roughness: 0.45, clearcoat: 0.3 }), y0 = o.wy ?? 70;
    const fr = (w, h, x, y) => root.add(mesh(new RoundedBoxGeometry(w, h, 4, 2, 0.8), frameM, x, y, wz + 2));
    fr(136, 5, wx, y0 + 50); fr(136, 5, wx, y0 - 49); fr(5, 104, wx - 67, y0); fr(5, 104, wx + 67, y0); fr(3, 98, wx, y0); fr(132, 3, wx, y0 + 5);
  }
  return wz;
}

// 书本坡道（坡 + 书堆 + 起跳唇），沿赛道方向摆放
function bookRamp(ctx, seg, sA, run, plat, h, pal0 = 0, width = 24) {
  const { root } = ctx;
  const ang = Math.atan2(h, run), rl = Math.hypot(run, h) + 1.5;
  const rb = P.book(rl, width - 2, 1.6, pal0 + 1, { foil: ['GRAND', 'ATLAS'] });
  const g = new THREE.Group(); rb.rotation.x = ang; rb.position.set(0, h / 2 - 1.6 * Math.cos(ang), 0); g.add(rb); place(g, seg, sA + run / 2); root.add(g);
  // 书堆：3 本叠起来，总高 h
  const hs = [h * 0.37, h * 0.32, h * 0.31]; let y = 0;
  hs.forEach((t, i) => { const b = P.book(plat + 1 - i * 0.6, width + 2 - i * 1.5, t, pal0 + 2 + i); const gg = new THREE.Group(); b.position.set((i - 1) * 0.6, y, 0); b.rotation.y = (i - 1) * 0.03; gg.add(b); place(gg, seg, sA + run + plat / 2 - 0.3, 0, 0); root.add(gg); y += t; });
  // 起跳唇：一块橡皮垫在书顶末端
  const lip = mesh(new RoundedBoxGeometry(width - 4, 1.0, 3.2, 2, 0.3), P.M({ color: '#f3f0ea', roughness: 0.75 }), 0, 0, 0); lip.rotation.x = -0.32; const lg = new THREE.Group(); lip.position.y = h + 0.35; lg.add(lip); place(lg, seg, sA + run + plat - 1.8); root.add(lg);
  const sh = contactShadow(width + 8, run + plat + 8, 0.45); sh.rotation.z = 0; const sg = new THREE.Group(); sg.add(sh); sh.position.y = 0.02; place(sg, seg, sA + (run + plat) / 2); root.add(sg);
}
function setBookRamp(seg, sA, run, plat, h) { ramp(seg, sA, sA + run, 0, h); ramp(seg, sA + run, sA + run + plat - 3, h, h); ramp(seg, sA + run + plat - 3, sA + run + plat, h, h + 1.1); }

// 尺子桥捷径：坡 → 书堆 → 尺子（两侧无护栏）→ 书堆 → 下坡
function setBridge(seg, sA, h, upRun = 12, padA = 6, span = 20, padB = 5, downRun = 11) {
  let s = sA; ramp(seg, s, s + upRun, 0, h); s += upRun; ramp(seg, s, s + padA, h, h); s += padA;
  ramp(seg, s, s + span, h, h); seg.fall.push({ s0: s, s1: s + span, side: 0 }); seg.bridge = { s0: s, s1: s + span }; s += span;
  ramp(seg, s, s + padB, h, h); s += padB; ramp(seg, s, s + downRun, h, 0);
}

// 可撞飞的道具：放在赛道上
function propAt(ctx, obj, seg, s, d, list) { place(obj, seg, s, d, 0, Math.random() * 6); ctx.root.add(obj); list.push({ obj, r: obj.userData.r || 2, home: obj.position.clone(), rot: obj.rotation.clone(), v: new THREE.Vector3(), w: new THREE.Vector3(), hit: false, seg, s }); }

// =====================================================================
export const LEVELS = [
  // ---------- 1. 书桌：书坡大路 vs 尺子桥捷径 ----------
  {
    name: 'Study Desk', W: 16, laps: 2, startS: 20,
    goal: 'Ruler bridge = shortcut, no rails',
    ctrl: [[-60, 64], [-60, 20], [-60, -20], [-60, -40], [-64, -58], [-52, -72], [-25, -76], [10, -74], [45, -66], [70, -48], [78, -20], [66, 4], [40, 10], [25, 26], [34, 46], [58, 56], [48, 72], [10, 74], [-30, 75], [-52, 70]],
    branch: { side: -1, W: 8.6, from: [-60, 31], to: [-25, -76], ctrl: [[-50, 20], [-42, 10], [-40, 2], [-40, -50], [-36, -64]] },
    rivals: [0.93, 0.96, 0.99],
    light: { win: 3.6, lamp: 70000, lampPos: [95, 0, -70], lampAim: [-55, 0, 5], bg: '#3a2e24' },
    setup(tr) {
      const m = tr.main, b = tr.branch;
      setBookRamp(m, tr.S(m, [-60, 17]), 18, 18, 7.6);
      setBridge(b, tr.S(b, [-40, 1]), 7.6, 12, 6, 18, 5, 11);
    },
    build(ctx) {
      const { root, track } = ctx, m = track.main, b = track.branch;
      const dm = T.deskMaps(); for (const t of [dm.map, dm.bump, dm.rough]) t.repeat.set(230 / 110, 186 / 55);
      room(ctx, { w: 230, d: 186, cz: -7, mat: P.M({ map: dm.map, bumpMap: dm.bump, bumpScale: 0.9, roughnessMap: dm.rough, roughness: 0.9, clearcoat: 0.35, clearcoatRoughness: 0.22 }) });
      const rails = trackViz(ctx, { tape: [[[228, 98, 70], [238, 120, 92]], [[58, 92, 146], [72, 108, 160]]], rail: 'pencil' });
      const e = m.elev[0]; bookRamp(ctx, m, e.s0, 18, 18, 7.6, 0, 24);
      // 捷径：小书坡、书堆、木尺 + 透明尺并排
      const br = b.bridge, h = 7.6;
      { const s0 = b.elev[0].s0, run = 12, ang = Math.atan2(h, run), rl = Math.hypot(run, h) + 1; const rb = P.book(rl, 10, 1.4, 6); const g = new THREE.Group(); rb.rotation.x = ang; rb.position.y = h / 2 - 1.4 * Math.cos(ang); g.add(rb); place(g, b, s0 + run / 2); root.add(g); }
      { const s1 = br.s1 + 5, run = 11, ang = Math.atan2(h, run), rl = Math.hypot(run, h) + 1; const rb = P.book(rl, 10, 1.4, 7); const g = new THREE.Group(); rb.rotation.x = -ang; rb.position.y = h / 2 - 1.4 * Math.cos(ang); g.add(rb); place(g, b, s1 + run / 2); root.add(g); }
      for (const [sa, len, pal] of [[br.s0 - 6, 7, 3], [br.s1, 6, 5]]) { let y = 0; [2.6, 2.5, 2.5].forEach((t, i) => { const bk = P.book(len + 2 - i * 0.5, 14 - i, t, pal + i); const g = new THREE.Group(); bk.position.y = y; bk.rotation.y = (i - 1) * 0.04; g.add(bk); place(g, b, sa + len / 2); root.add(g); y += t; }); }
      { const span = br.s1 - br.s0 + 7, g = new THREE.Group();
        const rt = T.rulerTex(false); rt.center.set(0.5, 0.5); rt.rotation = Math.PI / 2;
        const beech = P.M({ color: '#d8b07a', roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3 });
        g.add(mesh(new THREE.BoxGeometry(4.2, 0.35, span), [beech, beech, P.M({ map: rt, roughness: 0.5, clearcoat: 0.5 }), beech, beech, beech], -2.1, h + 0.17, 0));
        g.add(mesh(new THREE.BoxGeometry(0.12, 0.2, span), P.M({ color: '#c9ced6', metalness: 1, roughness: 0.25 }), -4.25, h + 0.25, 0));
        const ct = T.rulerTex(true); ct.center.set(0.5, 0.5); ct.rotation = Math.PI / 2;
        const clear = mesh(new THREE.BoxGeometry(4.4, 0.3, span), P.M({ color: '#cfe8f8', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.4, depthWrite: false }), 2.2, h + 0.15, 0, false); g.add(clear);
        const mk = new THREE.Mesh(new THREE.PlaneGeometry(4.4, span), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false })); mk.rotation.x = -Math.PI / 2; mk.position.set(2.2, h + 0.31, 0); g.add(mk);
        place(g, b, (br.s0 + br.s1) / 2); root.add(g); }
      // 地标与杂物
      const mg = P.mug(); mg.position.set(52, 0.5, -26); mg.rotation.y = 2.4; root.add(mg);
      const cork = mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.5, 40), P.M({ color: '#b48a5c', roughness: 1 }), 52, 0.25, -26); root.add(cork);
      [['lined', 21.6, 27.9, -88, 18, 0.22, 0.8], ['grid', 21, 29.7, 5, -40, -0.35, 0.5], ['note', 7.6, 7.6, 58, 30, 0.4, 0.3], ['lined', 21.6, 27.9, 0, 50, 1.4, 0.6], ['kraft', 24, 18, -10, -10, -0.15, 0.2]].forEach(([k, w, hh, x, z, ry, c], i) => { const sh = P.sheet(k, w, hh, c); sh.position.set(x, i * 0.03, z); sh.rotation.y = ry; root.add(sh); });
      root.add(mesh(new RoundedBoxGeometry(3.2, 2.2, 2.4, 3, 0.35), P.M({ color: '#c9ced6', metalness: 1, roughness: 0.28 }), -90, 1.1, -30));
      const props = [];
      propAt(ctx, P.eraser(), m, m.path.nearest(10, -74), 2, props);
      propAt(ctx, P.penCap('#2f6fc0'), m, m.path.nearest(45, -66), -3, props);
      propAt(ctx, P.penCap('#e0483a'), m, m.path.nearest(30, 40), 3, props);
      propAt(ctx, P.eraser(), m, m.path.nearest(-30, 75), -2, props);
      return { rails, props };
    }
  },
  // ---------- 2. 厨房台面：内线有油/黄油会打滑 vs 外线干净 ----------
  {
    name: 'Kitchen Counter', W: 17, laps: 2, startS: 20,
    goal: 'Inside line is slippery butter',
    ctrl: [[-65, 50], [-65, 10], [-65, -30], [-58, -56], [-30, -66], [10, -62], [42, -52], [72, -50], [84, -25], [70, 0], [40, 4], [18, 14], [20, 38], [45, 50], [72, 56], [55, 72], [10, 72], [-30, 70], [-56, 64]],
    rivals: [0.95, 0.98, 1.01],
    light: { win: 3.4, lamp: 50000, lampPos: [100, 0, -60], lampAim: [40, 0, -20], bg: '#2e3438', winCol: '#f2f6ff' },
    setup(tr) {
      const m = tr.main;
      setBookRamp(m, tr.S(m, [-65, 14]), 16, 12, 5.0);
      // 发夹弯内侧两片黄油，S 弯内侧一摊水
      for (const [a, b] of [[[84, -25], [52, 3]], [[18, 14], [30, 46]]]) { const s0 = tr.S(m, a), s1 = tr.S(m, b), sg = insideSign(m, s0, s1); surf(m, s0, s1, sg > 0 ? 0.5 : -m.hw, sg > 0 ? m.hw : -0.5, 'slick'); }
    },
    build(ctx) {
      const { root, track } = ctx, m = track.main;
      const mm = T.marbleMaps(); for (const t of [mm.map, mm.rough]) t.repeat.set(2, 1.4);
      room(ctx, { w: 240, d: 170, cz: -5, mat: P.M({ map: mm.map, roughnessMap: mm.rough, roughness: 1, clearcoat: 0.6, clearcoatRoughness: 0.08 }), wall: (() => { const t = T.tileMaps([170, 214, 200], 512, 4); t.map.repeat.set(14, 6); t.bump.repeat.set(14, 6); t.rough.repeat.set(14, 6); return P.M({ map: t.map, bumpMap: t.bump, roughnessMap: t.rough, roughness: 1, clearcoat: 0.6 }); })(), floor: '#3b3f44', wx: -40 });
      const rails = trackViz(ctx, { tape: [[[225, 72, 60], [238, 96, 82]], [[50, 110, 196], [66, 126, 210]]], rail: 'chopstick', banner: 'KITCHEN GP', bannerCol: '#2a6fd6', gate: ['#6ad1a8', '#f2c230'] });
      // 砧板坡道 + 菜谱书堆
      { const e = m.elev[0], run = 16, h = 5.0, ang = Math.atan2(h, run), rl = Math.hypot(run, h) + 2; const cb = P.cuttingBoard(rl, 22, 1.6); const g = new THREE.Group(); cb.rotation.x = ang; cb.position.y = h / 2 - 1.6 * Math.cos(ang); g.add(cb); place(g, m, e.s0 + run / 2); root.add(g);
        let y = 0; [2.6, 2.4].forEach((t, i) => { const bk = P.book(14 - i, 25 - i, t, 7 - i); const gg = new THREE.Group(); bk.position.y = y; gg.add(bk); place(gg, m, e.s0 + run + 6); root.add(gg); y += t; }); }
      // 黄油 / 水渍：亮面薄片
      const butter = P.M({ color: '#f6d77a', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85 }), water = P.M({ color: '#cfe6f2', roughness: 0.0, clearcoat: 1, transparent: true, opacity: 0.45 });
      m.surf.forEach((u, i) => { for (let s = u.s0 + 3; s < u.s1 - 2; s += 7) { const d = (u.d0 + u.d1) / 2 + (Math.sin(s) * 1.2); const p = new THREE.Mesh(new THREE.CircleGeometry(1, 28), i === 0 ? butter : water); p.rotation.x = -Math.PI / 2; p.scale.set(4 + (s % 3), 5 + (s % 2) * 2, 1); const g = new THREE.Group(); g.add(p); place(g, m, s, d, 0.05); root.add(g); } if (i === 0) { const bb = mesh(new RoundedBoxGeometry(6, 3, 4, 3, 0.6), P.M({ color: '#f8e39a', roughness: 0.3, clearcoat: 0.6 }), 0, 1.5, 0); const g = new THREE.Group(); g.add(bb); place(g, m, u.s0 + 8, u.d0 > 0 ? m.hw + 7 : -m.hw - 7); root.add(g); } });
      // 地标：水壶、麦片盒、水果、杯子
      const k = P.kettle(); k.position.set(52, 0, -26); k.rotation.y = 0.6; root.add(k);
      const cb = P.cerealBox(); cb.position.set(-20, 0, -78); cb.rotation.y = 0.15; root.add(cb);
      const ap = P.fruit('apple'); ap.position.set(-88, 0, -20); root.add(ap); const or = P.fruit('orange'); or.position.set(-84, 0, -8); root.add(or); const or2 = P.fruit('orange'); or2.position.set(35, 0, 28); root.add(or2);
      const mg = P.mug('#c8262c', 'Coffee'); mg.position.set(-20, 0, 30); root.add(mg);
      const props = [];
      for (const [x, z, d] of [[10, -62, 3], [12, -62, -3], [-30, 70, 0], [55, 72, 4], [42, -52, -2]]) propAt(ctx, P.sugarCube(), m, m.path.nearest(x, z), d, props);
      propAt(ctx, P.bottleCap('#c8262c'), m, m.path.nearest(-65, -30), 3, props);
      return { rails, props };
    }
  },
  // ---------- 3. 床上：软被子减速 vs 窄窄的杂志硬路 ----------
  {
    name: 'Bedtime Dunes', W: 18, laps: 2, startS: 20, softY: -0.35, hardY: 0.55,
    goal: 'Duvet is slow; ride the magazines',
    ctrl: [[-62, 52], [-62, 10], [-60, -30], [-48, -58], [-15, -66], [25, -62], [60, -55], [76, -30], [68, 0], [40, 8], [15, 18], [10, 42], [35, 58], [62, 62], [50, 76], [10, 76], [-30, 74], [-54, 68]],
    rivals: [0.96, 0.99, 1.02],
    light: { win: 3.0, lamp: 60000, lampPos: [-100, 0, -60], lampAim: [-30, 0, 10], bg: '#2a2638', winCol: '#dfe6ff', lampCol: '#ffb070' },
    setup(tr) {
      const m = tr.main;
      surf(m, 0, m.path.L, -m.hw - 1, m.hw + 1, 'soft');
      // 硬路：杂志/书平铺成的窄条（先加，优先命中）
      const hard = [[[-62, 40], [-60, -34], -1], [[-15, -66], [60, -55], 1], [[40, 8], [12, 40], -1], [[50, 76], [-40, 73], 1]];
      for (const [a, b, side] of hard) { const s0 = tr.S(m, a), s1 = tr.S(m, b); m.surf.unshift({ s0, s1, d0: side > 0 ? m.hw - 7.5 : -m.hw + 0.5, d1: side > 0 ? m.hw - 0.5 : -m.hw + 7.5, type: 'hard' }); }
    },
    build(ctx) {
      const { root, track } = ctx, m = track.main;
      const dv = T.duvetMaps([176, 170, 214]); dv.map.repeat.set(10, 8); dv.bump.repeat.set(10, 8);
      room(ctx, { w: 240, d: 180, cz: -5, t: 14, mat: P.M({ map: dv.map, bumpMap: dv.bump, bumpScale: 3, roughness: 0.95, sheen: 1, sheenColor: '#ffffff', sheenRoughness: 0.5 }), wall: new THREE.MeshStandardMaterial({ color: '#c9c3d8', roughness: 0.95 }), floor: '#4a3a30', wx: 60 });
      const rails = trackViz(ctx, { tape: [[[250, 210, 90], [255, 225, 120]], [[255, 160, 180], [255, 180, 200]]], rail: 'crayon', banner: 'PILLOW GP', bannerCol: '#7b4fc8', gate: ['#9b5de5', '#2a9d8f'], skip: (seg, s, side) => { const u = seg.surface(s, side * (seg.hw - 1)); return u === 'hard'; } });
      // 杂志/书铺成的硬路
      const mags = ['#e63946', '#2a6fd6', '#f2c230', '#2a9d8f', '#f4a261'].map((c, i) => P.M({ map: T.labelTex(c, '#ffffff', ['WHEELS', 'RACER', 'TOYS', 'SPEED', 'GARAGE'][i], 'MONTHLY', 256, 340), roughness: 0.25, clearcoat: 0.8 }));
      const pageM = P.M({ color: '#f1ede3', roughness: 0.9 });
      m.surf.filter(u => u.type === 'hard').forEach((u, j) => { let i = 0; for (let s = u.s0; s < u.s1 - 4; s += 11) { const g = new THREE.Group(); const mg = mesh(new THREE.BoxGeometry(8.2, 0.55, 11.5), [pageM, pageM, mags[(i + j) % 5], pageM, pageM, pageM], 0, 0.27, 0); mg.rotation.y = (i % 2 ? 0.04 : -0.05); g.add(mg); place(g, m, s + 5.5, (u.d0 + u.d1) / 2); root.add(g); i++; } });
      // 枕头、床头板、小熊、闹钟
      for (const [x, c] of [[-50, '#f4f1ea'], [10, '#efe7f7'], [70, '#f4f1ea']]) { const p = P.pillow(56, 34, c); const g = new THREE.Group(); g.add(p); g.position.set(x, 0, -82); g.rotation.y = (x % 3) * 0.04; root.add(g); }
      const hb = mesh(new RoundedBoxGeometry(250, 70, 6, 4, 2), P.M({ color: '#6b4a32', roughness: 0.6, clearcoat: 0.4 }), 0, 20, -100); root.add(hb);
      const td = P.teddy(); td.position.set(85, 0, -10); td.rotation.y = -0.9; root.add(td);
      const ac = P.alarmClock(); ac.position.set(-30, 0, -20); ac.rotation.y = 0.4; root.add(ac);
      const props = [];
      for (const [x, z, d, c] of [[-15, -66, -3, '#e63946'], [76, -30, 2, '#f2c230'], [10, 42, 0, '#2a6fd6'], [10, 76, -4, '#3d9a5b']]) propAt(ctx, P.lego(c), m, m.path.nearest(x, z), d, props);
      return { rails, props, sink: true };
    }
  },
  // ---------- 4. 浴缸边：内侧没有护栏（掉进浴缸），内线短但危险 ----------
  {
    name: 'Bathtub Rim', W: 14, laps: 2, startS: 20, fallDepth: -16,
    goal: 'No rail inside — the tub is wet',
    ctrl: [[-59, 30], [-59, 0], [-59, -30], [-55, -48], [-30, -51], [0, -51], [30, -51], [55, -48], [59, -30], [59, 0], [59, 24], [55, 38], [30, 41], [0, 41], [-30, 41], [-55, 38]],
    rivals: [0.96, 0.99, 1.02],
    light: { win: 3.2, lamp: 45000, lampPos: [100, 0, -60], lampAim: [0, 0, 0], bg: '#2a3a40', winCol: '#eef6ff', lampCol: '#fff0d8' },
    setup(tr) {
      const m = tr.main;
      // 沿浴缸的直道内侧（右侧，d<0）无护栏
      for (const [a, b] of [[[-59, 26], [-59, -30]], [[-26, -51], [26, -51]], [[59, -26], [59, 22]], [[26, 41], [-26, 41]]]) m.fall.push({ s0: tr.S(m, a), s1: tr.S(m, b), side: -1 });
      // 龙头下的肥皂水
      const s0 = tr.S(m, [-20, -51]), s1 = tr.S(m, [20, -51]); surf(m, s0, s1, -m.hw - 1, m.hw, 'slick');
    },
    build(ctx) {
      const { root, track } = ctx, m = track.main;
      const tm = T.tileMaps([150, 196, 204], 512, 4); for (const t of [tm.map, tm.bump, tm.rough]) t.repeat.set(12, 9);
      const tileMat = P.M({ map: tm.map, bumpMap: tm.bump, bumpScale: 1, roughnessMap: tm.rough, roughness: 1, clearcoat: 0.7 });
      // 台面四块，中间挖出浴缸
      const tub = { x0: -52, x1: 52, z0: -44, z1: 34 };
      const slab = (x0, x1, z0, z1) => root.add(mesh(new THREE.BoxGeometry(x1 - x0, 5, z1 - z0), tileMat, (x0 + x1) / 2, -2.5, (z0 + z1) / 2, false));
      slab(-125, 125, -95, tub.z0); slab(-125, 125, tub.z1, 85); slab(-125, tub.x0, tub.z0, tub.z1); slab(tub.x1, 125, tub.z0, tub.z1);
      const wallT = T.tileMaps([150, 205, 210], 512, 4); wallT.map.repeat.set(14, 6); wallT.bump.repeat.set(14, 6);
      room(ctx, { w: 1, d: 180, cz: -5, t: 0.1, mat: tileMat, wall: P.M({ map: wallT.map, bumpMap: wallT.bump, roughness: 0.2, clearcoat: 0.8 }), floor: '#5a6a70', wx: 40, wy: 80 });
      // 浴缸：白色陶瓷内壁 + 圆角缸沿 + 水
      const cer = P.M({ color: '#f6f7f8', roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide });
      const W = tub.x1 - tub.x0, D = tub.z1 - tub.z0, cx = (tub.x0 + tub.x1) / 2, cz = (tub.z0 + tub.z1) / 2;
      const shp = new THREE.Shape(); const r = 14; shp.moveTo(-W / 2 + r, -D / 2); shp.lineTo(W / 2 - r, -D / 2); shp.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + r); shp.lineTo(W / 2, D / 2 - r); shp.quadraticCurveTo(W / 2, D / 2, W / 2 - r, D / 2); shp.lineTo(-W / 2 + r, D / 2); shp.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - r); shp.lineTo(-W / 2, -D / 2 + r); shp.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + r, -D / 2);
      const wallG = new THREE.ExtrudeGeometry(shp, { depth: 30, bevelEnabled: false, curveSegments: 16 }); wallG.rotateX(Math.PI / 2); const tw = mesh(wallG, cer, cx, 0, cz, false); root.add(tw);
      const water = new THREE.Mesh(new THREE.ShapeGeometry(shp, 16), P.M({ color: '#4fa9c9', roughness: 0.02, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.9 })); water.rotation.x = -Math.PI / 2; water.position.set(cx, -16, cz); root.add(water);
      const rimG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shp.getPoints(16).map(p => new THREE.Vector3(p.x, 0, -p.y)), true), 120, 0.9, 10, true); root.add(mesh(rimG, cer, cx, 0.2, cz));
      const duck = P.rubberDuck(1.2); duck.position.set(-10, -16, 0); duck.rotation.y = 0.8; root.add(duck); ctx.anim.push(t => { duck.position.y = -16.5 + Math.sin(t * 1.6) * 0.4; duck.rotation.z = Math.sin(t * 1.1) * 0.05; });
      const duck2 = P.rubberDuck(0.7); duck2.position.set(22, -16, 10); duck2.rotation.y = -2; root.add(duck2); ctx.anim.push(t => { duck2.position.y = -16.3 + Math.sin(t * 1.3 + 1) * 0.3; });
      const fc = P.faucet(); fc.position.set(0, 0, -62); fc.rotation.y = -Math.PI / 2; root.add(fc);
      const sp = P.shampoo(); sp.position.set(-90, 0, -70); root.add(sp); const sp2 = P.shampoo(); sp2.position.set(-78, 0, -74); sp2.rotation.y = 0.4; sp2.scale.set(0.8, 0.8, 0.8); root.add(sp2);
      const rails = trackViz(ctx, { tape: [[[245, 190, 30], [252, 206, 70]], [[30, 150, 170], [44, 168, 186]]], rail: 'qtip', banner: 'SPLASH GP', bannerCol: '#1f8fb0', gate: ['#3aa6b9', '#ffd21f'], dash: '#7aa' });
      // 肥皂泡
      const foam = P.M({ color: '#ffffff', roughness: 0.2, transparent: true, opacity: 0.55, clearcoat: 1 });
      const u = m.surf[0]; for (let s = u.s0; s < u.s1; s += 2.5) for (let k = 0; k < 2; k++) { const b = mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.6, 10, 8), foam, 0, 0, 0, false); const g = new THREE.Group(); g.add(b); place(g, m, s, (Math.random() - 0.5) * m.W, 0.2); root.add(g); }
      const props = [];
      propAt(ctx, P.soap(), m, m.path.nearest(0, -51), 2, props);
      propAt(ctx, P.bottleCap('#3aa6b9'), m, m.path.nearest(59, 0), 3, props);
      propAt(ctx, P.bottleCap('#ffd21f'), m, m.path.nearest(-30, 41), 1, props);
      return { rails, props };
    }
  },
  // ---------- 5. 全屋组合：书坡飞跃 + 鞋盒木板捷径 + 地毯软路/硬条 + 厨房地砖打滑 ----------
  {
    name: 'Whole House', W: 18, laps: 2, startS: 20, softY: 0.6, hardY: 1.0,
    goal: 'Everything at once — pick your lines',
    ctrl: [[-80, 60], [-80, 10], [-80, -40], [-66, -70], [-30, -80], [10, -78], [50, -72], [85, -55], [95, -20], [80, 10], [50, 15], [30, 30], [40, 55], [70, 65], [60, 85], [20, 88], [-30, 86], [-65, 80]],
    branch: { side: -1, W: 8, from: [10, -78], to: [80, 10], ctrl: [[30, -62], [36, -56], [62, -26], [66, -10]] },
    rivals: [0.98, 1.01, 1.04],
    light: { win: 3.4, lamp: 70000, lampPos: [120, 0, -70], lampAim: [20, 0, 0], bg: '#2e2620' },
    setup(tr) {
      const m = tr.main, b = tr.branch;
      setBookRamp(m, tr.S(m, [-80, 22]), 18, 16, 7);
      setBridge(b, tr.S(b, [37, -55]), 9, 9, 4, 16, 4, 9);
      // 地毯：软；左侧一条木尺硬路
      const s0 = tr.S(m, [20, 88]), s1 = tr.S(m, [-60, 82]); m.surf.push({ s0, s1, d0: -m.hw + 7, d1: m.hw + 1, type: 'soft' });
      // S 弯内侧：厨房地砖（洒了水）
      const a = tr.S(m, [50, 15]), c = tr.S(m, [38, 50]), sg = insideSign(m, a, c); surf(m, a, c, sg > 0 ? 0.5 : -m.hw, sg > 0 ? m.hw : -0.5, 'slick');
    },
    build(ctx) {
      const { root, track } = ctx, m = track.main, b = track.branch;
      const fm = T.deskMaps(2048, 1024, [[176, 118, 70], [96, 58, 30]], 6); for (const t of [fm.map, fm.bump, fm.rough]) t.repeat.set(2.4, 3);
      room(ctx, { w: 270, d: 200, cz: 0, mat: P.M({ map: fm.map, bumpMap: fm.bump, bumpScale: 1, roughnessMap: fm.rough, roughness: 0.9, clearcoat: 0.3, clearcoatRoughness: 0.3 }), floor: '#3a2e24', floorY: -6, wx: -60, wy: 70 });
      const rails = trackViz(ctx, { tape: [[[240, 200, 60], [245, 210, 80]], [[60, 60, 64], [70, 70, 74]]], rail: 'toyBlock', banner: 'GRAND PRIX', bannerCol: '#c8262c', gate: ['#e63946', '#2a9d8f'] });
      bookRamp(ctx, m, m.elev[0].s0, 18, 16, 7, 2, 26);
      // 捷径：两只鞋盒 + 木板
      const br = b.bridge, h = 9;
      const box1 = P.shoeBox(14, h - 0.6, 12, 'SNEAKERS'), box2 = P.shoeBox(14, h - 0.6, 12, 'BOOTS');
      place(box1, b, br.s0 - 4); place(box2, b, br.s1 + 3.5); root.add(box1, box2);
      const pk = P.plank(br.s1 - br.s0 + 8, 8, 0.8); const pg = new THREE.Group(); pk.position.y = h - 0.4; pg.add(pk); place(pg, b, (br.s0 + br.s1) / 2); root.add(pg);
      for (const [s, dir] of [[b.elev[0].s0, 1], [br.s1 + 4, -1]]) { const run = 9, ang = Math.atan2(h, run), rl = Math.hypot(run, h) + 1; const rb = P.plank(rl, 8, 0.8); const g = new THREE.Group(); rb.rotation.x = ang * dir; rb.position.y = h / 2 - 0.4; g.add(rb); place(g, b, s + run / 2); root.add(g); }
      // 地毯
      const rug = T.rugMaps([150, 40, 44], [40, 46, 80], [230, 196, 120]);
      const rm = mesh(new THREE.BoxGeometry(110, 0.6, 34), P.M({ map: rug.map, bumpMap: rug.bump, bumpScale: 2, roughness: 1, sheen: 0.8, sheenColor: '#ffccaa' }), -20, 0.3, 84, false); root.add(rm);
      const u = m.surf[0]; { let i = 0; for (let s = u.s0 + 2; s < u.s1 - 8; s += 12) { const g = new THREE.Group(); const r = mesh(new THREE.BoxGeometry(5.6, 0.4, 11.6), P.M({ color: i % 2 ? '#d8b07a' : '#c9a06a', roughness: 0.5, clearcoat: 0.4 }), 0, 0.8, 0); g.add(r); place(g, m, s + 6, -m.hw + 3.5); root.add(g); i++; } }
      // 厨房地砖
      const tt = T.tileMaps([230, 230, 226], 256, 2); const tileM = P.M({ map: tt.map, bumpMap: tt.bump, roughness: 0.05, clearcoat: 1 }); tt.map.repeat.set(3, 3); tt.bump.repeat.set(3, 3);
      const tl = mesh(new THREE.BoxGeometry(46, 0.3, 46), tileM, 40, 0.15, 34, false); tl.rotation.y = 0.3; root.add(tl);
      // 地标：拖鞋、盆栽、沙发脚
      const sl = P.slipper('#e87a90'); sl.position.set(-30, 0, 30); sl.rotation.y = 0.5; root.add(sl); const sl2 = P.slipper('#e87a90'); sl2.position.set(-12, 0, 36); sl2.rotation.y = 0.2; root.add(sl2);
      const pl = P.plant(); pl.position.set(110, 0, -70); root.add(pl);
      for (const x of [-110, 110]) root.add(mesh(new THREE.CylinderGeometry(3, 2.4, 14, 16), P.M({ color: '#3a2a20', roughness: 0.4, clearcoat: 0.6 }), x, 7, -90));
      root.add(mesh(new RoundedBoxGeometry(240, 30, 60, 4, 8), P.M({ color: '#6c7a8a', roughness: 0.95, sheen: 1, sheenColor: '#cfd8e0' }), 0, 29, -122));
      const mg = P.mug('#3d9a5b', 'Home'); mg.position.set(-40, 0, -30); root.add(mg);
      const props = [];
      propAt(ctx, P.lego('#e63946'), m, m.path.nearest(-80, -40), 2, props);
      propAt(ctx, P.eraser(), m, m.path.nearest(95, -20), -3, props);
      propAt(ctx, P.penCap('#2f6fc0'), m, m.path.nearest(60, 85), 0, props);
      propAt(ctx, P.sugarCube(), m, m.path.nearest(30, 30), 3, props);
      return { rails, props };
    }
  }
];
