// Player car sim in track space on the current path (main road or a fork branch).
// Grip mode steers itself along a lane (swipe to change lane / take a fork); holding drifts
// (drag tightens or widens); releasing banks the charge into the BOOST tank (+ a small kick).
// Real vertical motion: crests go light, ramps jump, landings bounce.
import { RAIL_X, BANK_X, W2 } from './track.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const A_GRIP = 19.5, A_DRIFT = 47, HALF_W = 0.95, G = 15.5;
export const LEVELS = [0.6, 1.3, 2.2];
const BANK = [0, 0.5, 0.9, 1.4], KICK = [0, 3, 4, 5];
export const TANK_MAX = 3;

export function makeSim(S) {
  const d = S.def;
  const VMAX = d.vmax || 42;
  const st = {};
  const reset = s0 => Object.assign(st, {
    path: S, pi: 0, s: s0, x: 0, phi: 0, v: 0, c: 0, ay: 0, ax: 0, y: S.yAt(s0), vy: 0, air: false, airT: 0,
    drifting: false, dDir: 0, mul: 1, charge: 0, beta: 0, boostT: 0, kickT: 0, tank: 0, lane: 0,
    perfect: false, perfectDrift: false, regrab: 0, surf: 'road', wall: null, scrape: false, events: []
  });
  reset(S.finish ? 25 : 0);
  const kAhead = (from, len) => { const P = st.path; let km = 0, sg = 0; for (let a = 0; a <= len; a += 2) { const k = P.kAt(from + a); if (Math.abs(k) > km) { km = Math.abs(k); sg = Math.sign(k); } } return [km, sg]; };
  const level = c => c >= LEVELS[2] ? 3 : c >= LEVELS[1] ? 2 : c >= LEVELS[0] ? 1 : 0;
  const yAt = q => { const P = st.path, f = clamp(q, 0, P.len); const i = P.idx(f); const j = P.s[i] > f ? Math.max(0, i - 1) : Math.min(P.N - 1, i); const a = clamp((f - P.s[j]) / ((P.s[j + 1] - P.s[j]) || 1), 0, 1); return P.P[j].y + (P.P[j + 1].y - P.P[j].y) * a; };

  function startDrift() {
    let dir = 0;
    for (let a = 0; a <= 55 && !dir; a += 1.5) { const k = st.path.kAt(st.s + a); if (Math.abs(k) > 0.012) dir = Math.sign(k); }
    st.dDir = dir || Math.sign(st.phi) || 1;
    st.drifting = true; st.perfectDrift = st.perfect; st.perfect = false;
    st.events.push({ type: 'driftStart', dir: st.dDir, perfect: st.perfectDrift });
  }
  function endDrift(pay) {
    if (!st.drifting) return;
    st.drifting = false;
    const lv = pay ? level(st.charge) : 0;
    if (lv) { st.tank = Math.min(TANK_MAX, st.tank + BANK[lv]); st.v += KICK[lv]; st.kickT = 0.35; }
    st.events.push({ type: 'driftEnd', lv, charge: st.charge });
    st.charge = 0; st.perfectDrift = false;
  }

  function step(dt, inp) {
    const P = st.path, k = P.kAt(st.s), sdot = st.v * Math.cos(st.phi) / Math.max(0.3, 1 - k * st.x);
    const onBranch = st.pi > 0, gravel = onBranch && P.kind === 'gravel';
    st.surf = gravel ? 'gravel' : onBranch ? 'ledge' : S.surf(st.s, st.x);
    const grip = st.surf === 'wet' ? 0.55 : st.surf === 'gravel' ? 0.62 : 1;
    st.regrab = Math.max(0, st.regrab - dt);
    if (inp.hold && !st.drifting && st.regrab <= 0 && st.v > 10 && !st.air) startDrift();
    if (!inp.hold && st.drifting) endDrift(true);
    const vm = VMAX * (gravel ? 0.93 : 1) + (st.boostT > 0 ? 14 : 0);

    let c, acc;
    if (st.drifting) {
      const ud = st.perfectDrift ? 0.35 : clamp(inp.u * st.dDir, -1, 1);
      const slide = grip < 1 ? 0.8 : 1;
      st.mul = (1 + ud * 0.3) * slide;
      const kRoad = (Math.abs(k) > 0.004 && Math.sign(k) === st.dDir ? Math.abs(k) : 0.012) * 0.9;
      const xT = st.dDir * (-1.4 + ud * 3.2) - (grip < 1 ? st.dDir * 1.3 : 0);
      const phiD = clamp(0.12 * (xT - st.x), -0.4, 0.4);
      c = st.dDir * st.mul * kRoad + (st.perfectDrift ? 2.2 : 1.6) * (phiD - st.phi) / Math.max(6, st.v);
      const [ka] = kAhead(st.s, 18);
      const vD = clamp(Math.sqrt(A_DRIFT / Math.max(ka, 0.01)), 18, 38);
      acc = st.v > vD ? -(st.v - vD) * 2.4 - 1.4 : 4;
      if (st.v > 15 && !st.air) st.charge += dt * (st.perfectDrift ? 1.6 : 1) * (gravel ? 1.3 : 1);
    } else {
      const [ka, ks] = kAhead(st.s, 10);
      const wl = onBranch ? 0 : st.lane * 2.6;
      const xT = st.lane ? wl : (ka > 0.02 ? ks * 2.0 : 0);
      const phiD = clamp(0.08 * (xT - st.x), -0.3, 0.3);
      c = (k * sdot + 3 * (phiD - st.phi)) / Math.max(4, st.v);
      const lim = A_GRIP * grip / Math.max(1, st.v * st.v);
      c = clamp(c, -lim, lim);
      const [kl] = kAhead(st.s, d.key === 'falls' && st.s > 120 && st.s < 240 ? 16 : 26);
      const vSafe = Math.sqrt(A_GRIP * grip / Math.max(kl, 0.004));
      if (st.v > vSafe && st.boostT <= 0) acc = -11;
      else acc = st.v < vm ? Math.min(13, (vm - st.v) * 0.6 + 2) : -(st.v - vm) * 1.5;
    }
    if (st.boostT > 0) { st.boostT -= dt; if (!st.drifting && st.v < vm) acc = Math.max(acc, 16); }
    if (st.kickT > 0) st.kickT -= dt;
    acc += -9.8 * P.T[P.idx(st.s)].y * 0.6;
    if (st.air) { c = 0; acc = 0; }
    st.v = Math.max(0, st.v + acc * dt);
    st.ax = acc; st.c = c; st.ay = st.v * st.v * c;
    st.phi = clamp(st.phi + (st.v * c - k * sdot) * dt, -1.2, 1.2);
    st.s += sdot * dt;
    st.x += st.v * Math.sin(st.phi) * dt;

    // vertical: follow the road unless it falls away faster than gravity (crest / ramp lip)
    const ry = yAt(st.s);
    if (st.air) {
      st.vy -= G * dt; st.y += st.vy * dt; st.airT += dt;
      if (st.y <= ry) { const p = clamp((sdot * (yAt(st.s + 0.5) - yAt(st.s - 0.5)) - st.vy) / 9, 0, 1); st.y = ry; st.air = false; st.airCd = 0.35; st.events.push({ type: 'land', power: p, t: st.airT }); }
    } else {
      const slope = yAt(st.s + 1) - yAt(st.s - 1), curv = (yAt(st.s + 2) - 2 * ry + yAt(st.s - 2)) / 4;
      st.vy = sdot * slope / 2;
      st.light = clamp(-curv * sdot * sdot / G, 0, 1.5);
      st.airCd = Math.max(0, (st.airCd || 0) - dt);
      if (-curv * sdot * sdot > G * 1.15 && sdot > 14 && st.airCd <= 0) { st.air = true; st.airT = 0; endDrift(true); st.events.push({ type: 'air' }); }
      st.y = ry;
    }

    // forks: take the branch if you are on its half of the road at the split
    if (!onBranch) {
      for (let fi = 0; fi < S.forks.length; fi++) {
        const f = S.forks[fi];
        if (st.s >= f.s0 && st.s - sdot * dt < f.s0 && st.x * f.side > 0.6) {
          st.path = f.branch; st.pi = fi + 1; st.s = 0; st.x -= f.side * f.off; st.lane = 0; st.events.push({ type: 'fork', kind: f.kind }); break;
        }
      }
    } else if (st.s >= P.len) {
      const f = S.forks[st.pi - 1];
      st.path = S; st.s = f.s1; st.x = clamp(st.x + f.side * f.off, -W2 + 1, W2 - 1); st.pi = 0; st.lane = 0; st.events.push({ type: 'rejoin' });
    }

    // walls: rail (valley / cliff side), bank (hill side); branches have their own edges
    const Q = st.path, w2 = Q.w2 || W2;
    const lo = Q.branch ? -(w2 + 0.45) : RAIL_X, hi = Q.branch ? w2 + 0.45 : BANK_X;
    const was = st.wall; st.wall = null;
    const hit = (lim, side, keep, type) => {
      const vl = Math.abs(st.v * Math.sin(st.phi));
      st.x = lim;
      if (st.phi * side > 0) st.phi = -st.phi * 0.3;
      if (!was) { st.v *= keep - Math.min(0.25, vl * 0.025); endDrift(false); st.regrab = 0.6; st.boostT = 0; st.events.push({ type, power: clamp(vl / 10, 0.25, 1) }); }
      st.wall = type;
    };
    if (st.perfectDrift) st.x = clamp(st.x, lo + HALF_W + 0.3, hi - HALF_W - 0.3);
    if (st.x < lo + HALF_W) hit(lo + HALF_W, -1, 0.55, Q.branch ? 'bank' : 'rail');
    else if (st.x > hi - HALF_W) hit(hi - HALF_W, 1, 0.6, 'bank');
    else if (was && (st.x < lo + HALF_W + 0.05 || st.x > hi - HALF_W - 0.05)) st.wall = was;
    if (st.wall && was) { if (st.v > 9) st.v -= (4 + st.v * 0.25) * dt; st.scrape = true; } else st.scrape = false;

    const bT = st.drifting ? st.dDir * (0.42 + 0.3 * (st.mul - 1)) * clamp(st.v / 18, 0, 1) : 0;
    st.beta += (bT - st.beta) * (1 - Math.exp(-(st.drifting ? 5 : 3.5) * dt));
  }

  return {
    st, VMAX, level,
    get mainS() { return S.mainS(st.pi, st.s); },
    update(dt, inp) { st.events.length = 0; const n = Math.ceil(dt / (1 / 120)); for (let i = 0; i < n; i++) step(dt / n, inp); return st.events; },
    reset(s0) { reset(s0); },
    boost() { if (st.tank < 0.3 || st.boostT > 0) return false; st.boostT = st.tank * 1.15; st.tank = 0; st.events.push({ type: 'boost' }); return true; },
    nitro() { st.boostT = Math.max(st.boostT, 1.6); st.v += 6; },
    addTank(a) { st.tank = Math.min(TANK_MAX, st.tank + a); },
    gripTire() { st.perfect = true; },
    lane(dir) { if (st.pi) return; st.lane = clamp(st.lane + dir, -1, 1); },
    bump(power, dv) { st.v = Math.max(0, st.v * (1 - power)); endDrift(false); st.regrab = 0.5; st.boostT = 0; if (dv) st.x += dv; }
  };
}
