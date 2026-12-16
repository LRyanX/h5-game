// 2D (XZ-plane) shield physics. Continuous ray casting, so the path does not depend on frame rate.
// Used by the game, the aim preview, and the read-only test helper (bestAim).
export const HW = 3.6, ZFAR = -7.5, HERO_Z = 5.4;
export const SHR = 0.3;          // shield collision radius
export const ROBOT_R = 0.42;     // robot body radius
export const SPEED = 12, BACK_SPEED = 15, MAX_BOUNCE = 4, MAX_DIST = 46, RETURN_Z = HERO_Z - 1.4;

export const MISSIONS = [
  { name: 'Straight Shot', tip: 'Line them up: one shield can hit two', shields: 3, par: 2, bounce: 1,
    robots: [[0, -0.6], [0, -4.2], [2.3, -2.6]],
    walls: [{ x: -1.9, z: -2.2, len: 2.0, rot: 0.62 }] },
  { name: 'Bank Shot', tip: 'Bounce off the side wall', shields: 3, par: 2, bounce: 1,
    robots: [[0.4, -1.3], [-1.3, -2.6], [1.7, -5.6]],
    walls: [{ x: 0, z: 0.6, len: 3.8, rot: 0 }] },
  { name: 'Moving Wall', tip: 'Two bounces now. Time the moving wall', shields: 4, par: 2, bounce: 2,
    robots: [[-2.7, -6.3], [2.7, -6.3], [0, -4.4], [-1.3, -6.6]],
    walls: [{ x: 0, z: -0.8, len: 2.2, rot: 0, move: { amp: 1.6, w: 1.1 } },
      { x: -2.55, z: -3.4, len: 1.7, rot: -0.5 }, { x: 2.55, z: -3.4, len: 1.7, rot: 0.5 }] },
  { name: 'Back Door', tip: 'Blue shields block the front and they turn. Hit from behind', shields: 4, par: 2, bounce: 2,
    robots: [[-1.4, -3.4, 1, 0.7, 0], [1.4, -3.4, 1, 0.7, 3.14], [0, -0.6], [2.6, -6.0]],
    walls: [] },
  { name: 'Final Exam', tip: 'Use everything you learned', shields: 5, par: 2, bounce: 2,
    robots: [[0, -5.9, 1], [-2.6, -2.2], [2.6, -4.4], [1.0, -6.7]],
    walls: [{ x: 0, z: -0.4, len: 2.0, rot: 0, move: { amp: 1.5, w: 1.4 } }, { x: -2.3, z: -5.4, len: 1.6, rot: 0.8 }] }
];

export function makeWorld(def) {
  const w = {
    t: 0,
    walls: def.walls.map(d => ({ ...d, r: 0.09, ax: 0, az: 0, bx: 0, bz: 0, cx: d.x, cz: d.z })),
    robots: def.robots.map((r, i) => ({ id: i, x: r[0], z: r[1], shielded: !!r[2], turn: r[3] || 0, ph: r[4] || 0, fx: 0, fz: 1, alive: true }))
  };
  setTime(w, 0); return w;
}
export function setTime(w, t) {
  w.t = t;
  // shielded robots that turn: slow sweep of the facing (radians amplitude = turn)
  for (const r of w.robots) if (r.turn) { const a = r.turn * Math.sin(t * 0.55 + r.ph); r.fx = Math.sin(a); r.fz = Math.cos(a); }
  for (const wl of w.walls) {
    wl.cx = wl.x + (wl.move ? wl.move.amp * Math.sin(t * wl.move.w) : 0); wl.cz = wl.z;
    const c = Math.cos(wl.rot) * wl.len / 2, s = Math.sin(wl.rot) * wl.len / 2;
    wl.ax = wl.cx - c; wl.az = wl.cz + s; wl.bx = wl.cx + c; wl.bz = wl.cz - s;
  }
}
const EPS = 1e-6;
// ray vs circle (entering only)
function rayCircle(px, pz, dx, dz, cx, cz, R) {
  const ox = px - cx, oz = pz - cz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - R * R;
  if (c < 0 || b > 0) return Infinity;
  const disc = b * b - c; if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc); return t > EPS ? t : Infinity;
}
// ray vs capsule around segment A-B; returns {t,nx,nz}
function rayCapsule(px, pz, dx, dz, w, R, out) {
  const ex = w.bx - w.ax, ez = w.bz - w.az, L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L;
  let best = Infinity, bnx = 0, bnz = 0;
  for (const s of [1, -1]) {
    const nx = -uz * s, nz = ux * s, den = dx * nx + dz * nz;
    if (den >= -EPS) continue;
    const qx = w.ax + nx * R, qz = w.az + nz * R;
    const t = ((qx - px) * nx + (qz - pz) * nz) / den;
    if (t <= EPS || t >= best) continue;
    const hx = px + dx * t - qx, hz = pz + dz * t - qz, proj = hx * ux + hz * uz;
    if (proj < 0 || proj > L) continue;
    best = t; bnx = nx; bnz = nz;
  }
  for (const [cx, cz] of [[w.ax, w.az], [w.bx, w.bz]]) {
    const t = rayCircle(px, pz, dx, dz, cx, cz, R);
    if (t < best) { best = t; bnx = (px + dx * t - cx) / R; bnz = (pz + dz * t - cz) / R; }
  }
  out.t = best; out.nx = bnx; out.nz = bnz; return out;
}
const tmp = { t: 0, nx: 0, nz: 0 };
// nearest wall/boundary hit
export function castWalls(w, px, pz, dx, dz, maxT) {
  let hit = null;
  const consider = (t, nx, nz, wall) => { if (t > EPS && t < maxT && (!hit || t < hit.t)) hit = { t, nx, nz, wall }; };
  if (dx > EPS) consider((HW - SHR - px) / dx, -1, 0, 'R');
  if (dx < -EPS) consider((-HW + SHR - px) / dx, 1, 0, 'L');
  if (dz < -EPS) consider((ZFAR + SHR - pz) / dz, 0, 1, 'B');
  for (const wl of w.walls) { rayCapsule(px, pz, dx, dz, wl, wl.r + SHR, tmp); consider(tmp.t, tmp.nx, tmp.nz, wl); }
  return hit;
}
export function castRobot(w, px, pz, dx, dz, maxT, skip) {
  let hit = null;
  for (const r of w.robots) {
    if (!r.alive || skip.has(r.id)) continue;
    const t = rayCircle(px, pz, dx, dz, r.x, r.z, ROBOT_R + SHR);
    if (t < maxT && (!hit || t < hit.t)) hit = { t, r };
  }
  return hit;
}

// shield state
export function launch(x, z, dx, dz, maxB = MAX_BOUNCE) {
  const L = Math.hypot(dx, dz);
  return { maxB, x, z, dx: dx / L, dz: dz / L, mode: 'out', bounces: 0, dist: 0, skip: new Set(), route: [[x, z]], kills: 0 };
}
// advance the outgoing shield by distance d; pushes events
export function stepOut(w, S, d, events) {
  let guard = 0;
  while (d > EPS && S.mode === 'out' && guard++ < 20) {
    const wh = castWalls(w, S.x, S.z, S.dx, S.dz, d + EPS);
    const lim = wh ? wh.t : d;
    const rh = castRobot(w, S.x, S.z, S.dx, S.dz, lim, S.skip);
    if (rh) {
      const r = rh.r; S.x += S.dx * rh.t; S.z += S.dz * rh.t; d -= rh.t; S.dist += rh.t;
      const nx = (S.x - r.x) / (ROBOT_R + SHR), nz = (S.z - r.z) / (ROBOT_R + SHR);
      if (r.shielded && nx * r.fx + nz * r.fz > 0.15) {
        // front energy shield: reflect
        const k = S.dx * nx + S.dz * nz; S.dx -= 2 * k * nx; S.dz -= 2 * k * nz;
        S.bounces++; S.route.push([S.x, S.z]);
        events.push({ type: 'deflect', r, x: S.x, z: S.z, nx, nz });
      } else {
        r.alive = false; S.skip.add(r.id); S.kills++; S.route.push([S.x, S.z]);
        events.push({ type: 'kill', r, x: S.x, z: S.z, dx: S.dx, dz: S.dz, n: S.kills });
      }
      if (S.bounces > S.maxB) S.mode = 'back';
      continue;
    }
    if (wh) {
      S.x += S.dx * wh.t; S.z += S.dz * wh.t; d -= wh.t; S.dist += wh.t;
      const k = S.dx * wh.nx + S.dz * wh.nz; S.dx -= 2 * k * wh.nx; S.dz -= 2 * k * wh.nz;
      S.x += wh.nx * 1e-4; S.z += wh.nz * 1e-4;
      S.bounces++; S.route.push([S.x, S.z]);
      events.push({ type: 'wall', wall: wh.wall, x: S.x, z: S.z, nx: wh.nx, nz: wh.nz });
      if (S.bounces > S.maxB) S.mode = 'back';
      continue;
    }
    S.x += S.dx * d; S.z += S.dz * d; S.dist += d; d = 0;
  }
  if (S.mode === 'out' && ((S.dz > 0 && S.z > RETURN_Z) || S.dist > MAX_DIST)) S.mode = 'back';
  if (S.mode === 'back' && S.route[S.route.length - 1][0] !== S.x) S.route.push([S.x, S.z]);
}

// aim preview: first segment + first bounce (+ 2.6 units). Robots are pierced (listed as targets).
export function preview(w, x, z, dx, dz) {
  const L = Math.hypot(dx, dz); dx /= L; dz /= L;
  const pts = [[x, z]], targets = [];
  let left = 60, bounced = false, guard = 0;
  while (left > 0 && guard++ < 6) {
    const wh = castWalls(w, x, z, dx, dz, left);
    const lim = wh ? wh.t : left;
    // shielded fronts reflect, others are targets
    let rh = null; const skip = new Set();
    for (;;) {
      rh = castRobot(w, x, z, dx, dz, lim, skip); if (!rh) break;
      const nx = (x + dx * rh.t - rh.r.x) / (ROBOT_R + SHR), nz = (z + dz * rh.t - rh.r.z) / (ROBOT_R + SHR);
      if (rh.r.shielded && nx * rh.r.fx + nz * rh.r.fz > 0.15) { rh.nx = nx; rh.nz = nz; break; }
      targets.push(rh.r.id); skip.add(rh.r.id); rh = null;
    }
    const t = rh ? rh.t : lim, nx = rh ? rh.nx : wh && wh.nx, nz = rh ? rh.nz : wh && wh.nz;
    x += dx * t; z += dz * t; pts.push([x, z]); left -= t;
    if (!(rh || wh)) break;
    const k = dx * nx + dz * nz; dx -= 2 * k * nx; dz -= 2 * k * nz;
    if (bounced) break;
    bounced = true; left = Math.min(left, 2.6);
  }
  return { pts, targets };
}

// full deterministic throw from mission time t0 (fixed step), returns kills
export function simulateThrow(def, aliveIds, t0, ox, oz, dx, dz) {
  const w = makeWorld(def); w.robots.forEach(r => { r.alive = aliveIds.includes(r.id); });
  setTime(w, t0);
  const S = launch(ox, oz, dx, dz, def.bounce), ev = [], dt = 1 / 120;
  let t = t0, n = 0;
  while (S.mode === 'out' && n++ < 2000) { t += dt; setTime(w, t); stepOut(w, S, SPEED * dt, ev); if (!w.robots.some(r => r.alive)) break; }
  return { kills: S.kills, route: S.route, bounces: S.bounces };
}
export const heroOrigin = (dx, dz) => { const L = Math.hypot(dx, dz); return [dx / L * 0.55, HERO_Z + dz / L * 0.55]; };
