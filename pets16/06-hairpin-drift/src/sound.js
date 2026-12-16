// Sound: sine / triangle oscillators + filtered noise only (kit audio buses).
// Continuous: engine (rpm from speed + gears), tyre squeal (band-passed noise by drift angle),
// leaf rustle. One-shots are rate-limited. BGM is a quiet triangle/sine loop on the music bus.
import { audio } from '../../kit/kit.js';

let eng = null, last = {};
const can = (k, gap) => { const n = performance.now(); if (n - (last[k] || 0) < gap) return false; last[k] = n; return true; };

function setup(ctx) {
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
  o1.type = 'triangle'; o2.type = 'sine'; o3.type = 'sine';
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 2;
  const eg = ctx.createGain(); eg.gain.value = 0;
  const g2 = ctx.createGain(); g2.gain.value = 0.5; const g3 = ctx.createGain(); g3.gain.value = 0.35;
  o1.connect(lp); o2.connect(g2); g2.connect(lp); o3.connect(g3); g3.connect(lp); lp.connect(eg); eg.connect(audio.sfx);
  o1.start(); o2.start(); o3.start();
  const noise = (type, f, Q) => {
    const src = ctx.createBufferSource(); src.buffer = audio.noise(); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = Q;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(g); g.connect(audio.sfx); src.start(); return { bp, g };
  };
  const sq = noise('bandpass', 1800, 9), sq2 = noise('bandpass', 2600, 12), rust = noise('highpass', 3200, 0.7), road = noise('lowpass', 260, 0.8);
  eng = { o1, o2, o3, lp, eg, sq, sq2, rust, road };
  startBgm(ctx);
}
audio.onUnlock(ctx => setup(ctx));

export const sound = {
  // called every frame
  drive({ v, drifting, beta, boost, pile, live }) {
    if (!eng || !audio.ctx) return;
    const t = audio.ctx.currentTime;
    const gears = [0, 9, 16, 23, 31, 99]; let g = 1; while (v > gears[g]) g++;
    const r = Math.min(1, (v - gears[g - 1]) / (gears[g] - gears[g - 1]));
    const rpm = 900 + r * 5200 + (drifting ? 700 : 0) + (boost ? 600 : 0);
    const f = rpm / 60 * 1.0;
    eng.o1.frequency.setTargetAtTime(f, t, 0.05); eng.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05); eng.o3.frequency.setTargetAtTime(f * 2.01, t, 0.05);
    eng.lp.frequency.setTargetAtTime(500 + rpm * 0.35, t, 0.08);
    eng.eg.gain.setTargetAtTime(live ? 0.07 + r * 0.04 : 0.0, t, 0.1);
    const sq = live && drifting ? Math.min(1, Math.abs(beta) * 1.8) * Math.min(1, v / 14) : 0;
    eng.sq.g.gain.setTargetAtTime(sq * 0.16, t, 0.06); eng.sq2.g.gain.setTargetAtTime(sq * 0.07, t, 0.06);
    eng.sq.bp.frequency.setTargetAtTime(1500 + Math.abs(beta) * 1400 + Math.sin(t * 23) * 120, t, 0.05);
    eng.sq2.bp.frequency.setTargetAtTime(2400 + Math.abs(beta) * 900, t, 0.05);
    eng.rust.g.gain.setTargetAtTime(live && pile ? 0.09 : (live && drifting ? 0.012 : 0), t, 0.08);
    eng.road.g.gain.setTargetAtTime(live ? Math.min(0.12, v * 0.004) : 0, t, 0.1);
  },
  stopLoops() { if (!eng || !audio.ctx) return; const t = audio.ctx.currentTime; for (const g of [eng.eg, eng.sq.g, eng.sq2.g, eng.rust.g, eng.road.g]) g.gain.setTargetAtTime(0, t, 0.05); },
  boost(lv) {
    if (!can('boost', 250)) return;
    audio.tone({ f: 150, glide: 42, type: 'sine', a: 0.004, d: 0.35, g: 0.5 });
    audio.tone({ f: 300 + lv * 80, glide: 900 + lv * 200, type: 'triangle', a: 0.01, d: 0.25, g: 0.07 });
    burst(0.25, 'lowpass', 700, 0.35);
  },
  charge(lv) { if (!can('ch', 120)) return; audio.tone({ f: [0, 660, 880, 1175][lv], type: 'sine', a: 0.004, d: 0.14, g: 0.12 }); },
  rail(p) { if (!can('rail', 140)) return; burst(0.22, 'bandpass', 1100, 0.35 * p + 0.1, 3); audio.tone({ f: 210, glide: 120, type: 'triangle', a: 0.002, d: 0.18, g: 0.18 * p + 0.05 }); },
  bank(p) { if (!can('bank', 160)) return; burst(0.3, 'lowpass', 420, 0.4 * p + 0.1); },
  leaves() { if (!can('leaf', 300)) return; burst(0.35, 'highpass', 2600, 0.12); },
  flick() { if (!can('flick', 200)) return; audio.tone({ f: 520, glide: 780, type: 'triangle', a: 0.004, d: 0.1, g: 0.08 }); },
  beep(hi) { audio.tone({ f: hi ? 1046 : 523, type: 'sine', a: 0.004, d: hi ? 0.35 : 0.16, g: 0.16 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => audio.tone({ f, type: 'triangle', a: 0.01, d: 0.4, g: 0.14, when: i * 0.11 })); },
  fail() { [392, 330, 262].forEach((f, i) => audio.tone({ f, type: 'triangle', a: 0.01, d: 0.45, g: 0.13, when: i * 0.16 })); },
  pickup(k) { if (can('pick', 60)) audio.tone({ f: 990 + (k % 4) * 130, type: 'sine', a: 0.003, d: 0.12, g: 0.09 }); },
  nitro() { if (!can('nitro', 300)) return; audio.tone({ f: 220, glide: 1200, type: 'triangle', a: 0.01, d: 0.4, g: 0.1 }); burst(0.5, 'bandpass', 1400, 0.25, 1.2); },
  grip() { if (can('grip', 300)) [660, 990].forEach((f, i) => audio.tone({ f, type: 'sine', a: 0.004, d: 0.18, g: 0.1, when: i * 0.07 })); },
  land(p) { if (!can('land', 250)) return; audio.tone({ f: 90, glide: 45, type: 'sine', a: 0.003, d: 0.25, g: 0.25 + p * 0.3 }); burst(0.2, 'lowpass', 500, 0.2 + p * 0.3); },
  hit(p) { if (!can('hit', 220)) return; burst(0.3, 'lowpass', 600, 0.3 + p * 0.3); audio.tone({ f: 140, glide: 70, type: 'triangle', a: 0.002, d: 0.2, g: 0.15 }); },
  goat() { if (!can('goat', 800)) return; for (let i = 0; i < 3; i++) audio.tone({ f: 520 - i * 20, glide: 470, type: 'sine', a: 0.01, d: 0.09, g: 0.08, when: i * 0.1 }); },
  click() { if (can('click', 80)) audio.tone({ f: 880, type: 'sine', a: 0.002, d: 0.06, g: 0.08 }); }
};

function burst(d, type, f, g, Q = 0.7) {
  const ctx = audio.ctx; if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = audio.noise();
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = Q;
  const v = ctx.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(fl); fl.connect(v); v.connect(audio.sfx); src.start(t, Math.random()); src.stop(t + d + 0.05);
}

// quiet driving loop: triangle bass + sine arpeggio, scheduled ahead
function startBgm(ctx) {
  const bpm = 112, beat = 60 / bpm;
  const prog = [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  let next = ctx.currentTime + 0.2, step = 0;
  setInterval(() => {
    if (ctx.state !== 'running') { next = ctx.currentTime + 0.1; return; }
    while (next < ctx.currentTime + 0.6) {
      const ch = prog[Math.floor(step / 8) % 4], i = step % 8, when = next - ctx.currentTime;
      if (i % 4 === 0) audio.tone({ f: hz(ch[0]), type: 'triangle', a: 0.01, d: beat * 1.8, g: 0.16, bus: 'music', when });
      if (i % 2 === 0) audio.tone({ f: hz(ch[0] + 12), type: 'triangle', a: 0.005, d: beat * 0.4, g: 0.05, bus: 'music', when });
      audio.tone({ f: hz(ch[1 + (i * 2 + (i >> 2)) % 3] + 12), type: 'sine', a: 0.005, d: beat * 0.45, g: 0.045, bus: 'music', when });
      next += beat / 2; step++;
    }
  }, 120);
}
