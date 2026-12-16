// Rival AI: grip drivers on the normal line (main road only, no drifting, no boost).
// They brake for bends, keep their lane, dodge slow hazards and give a little room.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const RIVALS = [
  { name: 'Blue', paint: '#2f6fd6', pace: 1.03, grip: 1.2, lane: 1.7 },
  { name: 'White', paint: '#eceae4', pace: 1.0, grip: 1.12, lane: -1.7 },
  { name: 'Green', paint: '#2d6a4f', pace: 0.96, grip: 1.04, lane: 0.4 }
];
export function makeRivals(S, start) {
  const VMAX = S.def.vmax || 42, A = 19.5;
  const list = RIVALS.map((r, i) => ({ ...r, s: start + 9 + i * 8, x: r.lane, v: 0, phi: 0, done: false, finT: 0, bend: 0 }));
  const kAhead = (from, len) => { let km = 0, sg = 0; for (let a = 0; a <= len; a += 3) { const k = S.kAt(from + a); if (Math.abs(k) > km) { km = Math.abs(k); sg = Math.sign(k); } } return [km, sg]; };
  return {
    list,
    reset() { list.forEach((r, i) => Object.assign(r, { s: start + 9 + i * 8, x: r.lane, v: 0, phi: 0, done: false, finT: 0 })); },
    update(dt, time, hazards, player) {
      for (const r of list) {
        if (r.s >= S.len - 3) { r.v = Math.max(0, r.v - 12 * dt); continue; }
        const [kl, ks] = kAhead(r.s, 34);
        const vSafe = Math.sqrt(A * r.grip / Math.max(kl, 0.004)) * 0.97;
        const vm = VMAX * r.pace;
        if (r.v > vSafe) r.v -= 11 * dt; else r.v = Math.min(vm, r.v + Math.min(11, (vm - r.v) * 0.6 + 2) * dt);
        // line: own lane, a little inside in bends; dodge hazards / the player when close behind them
        let xT = clamp(r.lane + (kl > 0.02 ? ks * 1.4 : 0), -3, 3);
        for (const h of hazards) if (h.s - r.s > 0 && h.s - r.s < 32 && Math.abs(h.x - xT) < 2.6) xT = h.x > 0 ? -2.4 : 2.4;
        if (player && player.s - r.s > 0 && player.s - r.s < 9 && Math.abs(player.x - r.x) < 2.2) { r.v = Math.min(r.v, player.v * 0.98); xT = player.x > 0 ? -2.6 : 2.6; }
        const dx = clamp(xT - r.x, -1, 1) * 2.2 * dt;
        r.x += dx; r.phi = Math.atan2(dx, Math.max(0.01, r.v * dt));
        r.s += r.v * dt;
        if (!r.done && r.s >= S.finish) { r.done = true; r.finT = time; }
      }
    }
  };
}
