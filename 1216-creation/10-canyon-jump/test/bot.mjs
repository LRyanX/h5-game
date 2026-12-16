// Test driver: plays with real pointer input (mouse drag on the canvas), reading game state from window.__game.
const ST = () => ({ track: __game.track, state: __game.state, z: __game.z, x: __game.x, y: __game.y, v: __game.v, yaw: __game.yaw, pitch: __game.pitch,
  target: __game.target, omega: __game.omega, landX: __game.landX, vx: __game.vx, lives: __game.lives, time: __game.time, boost: __game.boost,
  card: __game.card, landings: __game.landings, airT: __game.airT, finishZ: __game.finishZ });

// which path (road) to follow; mode 'win' plays well, 'fail' drives off the edge
export function plan(s, mem, mode) {
  if (mode === 'fail') return { offX: 14 }; // aim off the road, into the gorge beside the ramp
  const t = s.track, z = s.z;
  if (t === 1) { if (z < -150 && mem.det == null) mem.det = (s.boost > 0.05 || mode === 'sloppyStraight') ? 0 : 1; return { path: z < -150 ? (mem.det ?? 0) : 0 }; }
  if (t === 3) return mode === 'downwind' ? { path: z > -240 ? 1 : 2 } : { path: z > -240 ? 0 : 3 };
  if (t === 4) return { path: mem.detour ? (z > -230 ? 1 : 0) : 0 };
  return { path: 0 };
}

export async function makeBot(page, { w, h }) {
  const R = Math.min(w, h) * 0.2, RY = h * 0.16;
  const ax = w / 2, ay = h * 0.55;
  let down = false, my = ay, y0 = ay, wasAir = false;
  const bot = {
    async press() { await page.mouse.move(ax, ay); await page.mouse.down(); down = true; my = ay; y0 = ay; },
    async release() { if (down) { await page.mouse.up(); down = false; } },
    async state() { return page.evaluate(ST); },
    async set(st, pt) {
      if (!down) await bot.press();
      const ny = y0 - pt * RY * 0.95; my = ny;
      await page.mouse.move(ax + st * R * 0.95, ny);
    },
    // one control tick: returns state
    async tick(mode, mem) {
      const s = await bot.state();
      if (s.card) return s;
      const air = s.state === 'air';
      if (air && !wasAir) y0 = my; // the game re-anchors pitch at take-off
      wasAir = air;
      let st = 0, pt = 0;
      if (s.state === 'drive') {
        const p = plan(s, mem, mode);
        const want = p.offX != null ? (s.z < -120 ? p.offX : 0) : (await page.evaluate(([i, z]) => __game.pathX(i, z), [p.path, s.z - 10]) ?? s.x);
        const yawDes = -Math.max(-0.5, Math.min(0.5, (want - s.x) * 0.12));
        st = Math.max(-1, Math.min(1, (s.yaw - yawDes) * 2.5));
      } else if (air) {
        const off = mode.startsWith('sloppy') ? 0.42 : 0;
        const r = Math.max(-2, Math.min(2, (s.target + off - s.pitch) * 3));
        pt = mode === 'idle' ? 0 : Math.max(-1, Math.min(1, (r - s.omega) / 1.25));
        st = mode === 'fail' ? 0 : Math.max(-1, Math.min(1, (s.landX - (s.x + s.vx * 0.6)) * 0.5));
      }
      await bot.set(st, pt);
      return s;
    },
    // drive until the track's result card shows (or the fail card); onTick(s) for screenshots
    async play(mode = 'win', onTick, limitMs = 900000) {
      const mem = {}; const t0 = Date.now(); let s;
      while (Date.now() - t0 < limitMs) {
        s = await bot.tick(mode, mem);
        if (onTick) await onTick(s, mem);
        if (s.card) { await bot.release(); return s; }
      }
      throw new Error('bot timeout at track ' + (s && s.track) + ' z ' + (s && s.z));
    },
    async clickCard() {
      await bot.release();
      const b = await page.evaluate(() => __game.cardButton());
      await page.mouse.click(b.x, b.y);
      await page.waitForFunction(() => !__game.card, null, { timeout: 120000, polling: 200 });
    }
  };
  return bot;
}
