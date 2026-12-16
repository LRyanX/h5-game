// 赛道数据：中心线采样（弧长参数）、曲率、分叉捷径、高度剖面（坡道/台面/桥）、表面（滑/软/硬）、开口边（会掉下去）。
// 坐标约定：d 为相对中心线的横向偏移，正 = 行驶方向左侧。左法线 N = (tz, -tx)。
import * as THREE from 'three';

const STEP = 0.5;
export class Path {
  constructor(pts, closed) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal');
    this.closed = closed;
    this.L = curve.getLength();
    const n = Math.max(8, Math.round(this.L / STEP));
    this.n = n; this.step = this.L / n;
    this.px = new Float32Array(n + 1); this.pz = new Float32Array(n + 1); this.tx = new Float32Array(n + 1); this.tz = new Float32Array(n + 1); this.k = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = curve.getPointAt(Math.min(u, 1)), t = curve.getTangentAt(Math.min(u, 1));
      this.px[i] = p.x; this.pz[i] = p.z; const l = Math.hypot(t.x, t.z) || 1; this.tx[i] = t.x / l; this.tz[i] = t.z / l;
    }
    // 有符号曲率（左转为正），再平滑一下
    const raw = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const a = this.idx(i - 2), b = this.idx(i + 2);
      const ang = Math.atan2(this.tx[a] * this.tz[b] - this.tz[a] * this.tx[b], this.tx[a] * this.tx[b] + this.tz[a] * this.tz[b]);
      raw[i] = -ang / (4 * this.step); // tz 向下为正的坐标系里，左转使叉积为负
    }
    for (let i = 0; i <= n; i++) { let s = 0; for (let j = -6; j <= 6; j++) s += raw[this.idx(i + j)]; this.k[i] = s / 13; }
  }
  idx(i) { const n = this.n; if (this.closed) return ((i % n) + n) % n; return Math.max(0, Math.min(n, i)); }
  wrap(s) { return this.closed ? ((s % this.L) + this.L) % this.L : Math.max(0, Math.min(this.L, s)); }
  // 取 s 处的帧：位置、切线、左法线、曲率
  at(s, o = {}) {
    s = this.wrap(s); const f = s / this.step, i = Math.floor(f), t = f - i, a = this.idx(i), b = this.idx(i + 1);
    o.x = this.px[a] + (this.px[b] - this.px[a]) * t; o.z = this.pz[a] + (this.pz[b] - this.pz[a]) * t;
    let tx = this.tx[a] + (this.tx[b] - this.tx[a]) * t, tz = this.tz[a] + (this.tz[b] - this.tz[a]) * t; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    o.tx = tx; o.tz = tz; o.nx = tz; o.nz = -tx; o.k = this.k[a] + (this.k[b] - this.k[a]) * t; o.s = s;
    return o;
  }
  point(s, d, o = {}) { this.at(s, o); o.x += o.nx * d; o.z += o.nz * d; return o; }
  yaw(s) { const f = this.at(s, TMP); return Math.atan2(-f.tx, -f.tz); }
  nearest(x, z) { let best = 1e9, bi = 0; for (let i = 0; i < this.n; i++) { const d = (this.px[i] - x) ** 2 + (this.pz[i] - z) ** 2; if (d < best) { best = d; bi = i; } } return bi * this.step; }
}
const TMP = {};

// 一段赛道（主路或捷径）：宽度、高度剖面、表面、开口边
export class Seg {
  constructor(path, W, opt = {}) {
    this.path = path; this.W = W; this.hw = W / 2;
    this.elev = []; // {s0,s1,h0,h1}
    this.surf = []; // {s0,s1,d0,d1,type}
    this.fall = []; // {s0,s1,side:0 双侧|1 左|-1 右, depth}
    this.base = opt.base ?? 0; this.fallDepth = opt.fallDepth ?? -8;
  }
  // 地面高度：elev 片段内线性插值，其他地方为 base
  ground(s, d) {
    let h = this.base;
    for (const e of this.elev) if (s >= e.s0 && s < e.s1) { h = e.h0 + (e.h1 - e.h0) * (s - e.s0) / (e.s1 - e.s0); if (e.hw != null && Math.abs(d) > e.hw) h = this.base; break; }
    if (this.offEdge(s, d)) h = this.fallDepth;
    return h;
  }
  slope(s, d) { return (this.ground(s + 0.6, d) - this.ground(s - 0.6, d)) / 1.2; }
  surface(s, d) { for (const u of this.surf) if (s >= u.s0 && s < u.s1 && d >= u.d0 && d <= u.d1) return u.type; return null; }
  // 这里是不是没有护栏（会掉下去）
  openSide(s, side) { for (const f of this.fall) if (s >= f.s0 && s < f.s1 && (f.side === 0 || f.side === side)) return f; return null; }
  offEdge(s, d) { const side = d > 0 ? 1 : -1; return Math.abs(d) > this.hw + 0.3 && !!this.openSide(s, side); }
}

// 整条赛道 = 主路 + 可选捷径。progress() 把捷径上的位置映射成主路等效进度。
export class Track {
  constructor(def) {
    this.def = def;
    const main = new Path(def.ctrl, true);
    // 让 s=0 落在 ctrl[0]（CatmullRom 闭合曲线本来就从第一个点开始）
    this.main = new Seg(main, def.W, { base: 0, fallDepth: def.fallDepth ?? -8 });
    this.segs = [this.main];
    this.L = main.L;
    this.startS = def.startS ?? 20;
    if (def.branch) {
      const b = def.branch, side = b.side; // -1 右侧分出
      const sF = main.nearest(...b.from), sM = main.nearest(...b.to);
      const off = (def.W / 2 - b.W / 2) * side;
      const f0 = main.point(sF, off), f1 = main.point(sF + 7, off), m0 = main.point(sM - 7, off), m1 = main.point(sM, off);
      const pts = [[f0.x, f0.z], [f1.x, f1.z], ...b.ctrl, [m0.x, m0.z], [m1.x, m1.z]];
      const bp = new Path(pts, false);
      const seg = new Seg(bp, b.W, { base: 0, fallDepth: b.fallDepth ?? -8 });
      seg.isBranch = true; seg.sF = sF; seg.sM = sM; seg.off = off; seg.side = side;
      this.branch = seg; this.segs.push(seg);
    }
  }
  S(seg, xz) { return seg.path.nearest(xz[0], xz[1]); }
  // 进度：主路 s（相对起跑线），捷径按比例映射
  progressS(car) {
    if (car.seg === this.branch) { const b = this.branch; let span = b.sM - b.sF; if (span < 0) span += this.L; return b.sF + car.s / b.path.L * span; }
    return car.s;
  }
}
