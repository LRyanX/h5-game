// All sound is synthesized: sine/triangle + filtered noise only. Every effect is rate-limited.
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };

function noise({ dur = 0.3, f = 800, q = 1, g = 0.3, type = 'bandpass', when = 0, glide = null, a = 0.005, bus = 'sfx' }) {
  const ctx = audio.ctx; if (!ctx || !audio.ready) return;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain();
  src.buffer = audio.noise(); src.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (glide) fl.frequency.exponentialRampToValueAtTime(glide, t + dur);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(v); v.connect(bus === 'music' ? audio.music : audio.sfx);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
const tone = o => audio.tone(o);

export const sfx = {
  step() { if (!gate('step', 120)) return; tone({ f: 70, type: 'sine', d: 0.12, g: 0.22, glide: 45 }); noise({ dur: 0.08, f: 300, q: 0.8, g: 0.06 }); },
  jump() { if (!gate('jump', 200)) return; noise({ dur: 0.35, f: 400, q: 1.2, g: 0.12, glide: 1600 }); tone({ f: 110, type: 'triangle', d: 0.25, g: 0.1, glide: 180 }); },
  punch() {
    if (!gate('punch', 250)) return;
    tone({ f: 95, type: 'sine', d: 0.45, g: 0.6, glide: 38 });
    tone({ f: 190, type: 'triangle', d: 0.12, g: 0.2, glide: 70 });
    noise({ dur: 0.5, f: 1800, q: 0.7, g: 0.35, glide: 300 });
    noise({ dur: 0.6, f: 3500, q: 2, g: 0.08, when: 0.03, type: 'highpass' });
  },
  crack() { // concrete cracking: short crackles
    if (!gate('crack', 300)) return;
    for (let i = 0; i < 6; i++) noise({ dur: 0.05 + Math.random() * 0.05, f: 1200 + Math.random() * 2500, q: 4, g: 0.12, when: i * 0.06 + Math.random() * 0.03 });
  },
  creak() { // tower leaning: low groan + rebar bend
    if (!gate('creak', 500)) return;
    tone({ f: 62, type: 'triangle', d: 1.1, g: 0.18, glide: 48, a: 0.2 });
    tone({ f: 420, type: 'sine', d: 0.7, g: 0.04, glide: 260, a: 0.1, when: 0.15 });
    noise({ dur: 1.0, f: 500, q: 3, g: 0.06, glide: 250, a: 0.2 });
  },
  crash(big = 1) {
    if (!gate('crash', 300)) return;
    tone({ f: 58, type: 'sine', d: 1.0 * big, g: 0.7, glide: 30 });
    tone({ f: 120, type: 'triangle', d: 0.3, g: 0.25, glide: 50 });
    noise({ dur: 1.4 * big, f: 900, q: 0.6, g: 0.45, glide: 160, type: 'lowpass' });
    for (let i = 0; i < 8; i++) noise({ dur: 0.08, f: 1500 + Math.random() * 2000, q: 3, g: 0.08, when: 0.1 + i * 0.09 });
  },
  clang() { if (!gate('clang', 300)) return; for (const [f, g] of [[523, 0.16], [1271, 0.08], [2093, 0.04]]) tone({ f, type: 'sine', d: 0.9, g }); noise({ dur: 0.05, f: 4000, q: 1, g: 0.1 }); },
  land() { if (!gate('land', 200)) return; tone({ f: 80, type: 'sine', d: 0.35, g: 0.5, glide: 40 }); noise({ dur: 0.3, f: 500, q: 0.7, g: 0.18, type: 'lowpass' }); },
  roar() { // restrained: low formant swell, not loud
    if (!gate('roar', 1500)) return;
    noise({ dur: 1.3, f: 380, q: 5, g: 0.16, glide: 260, a: 0.15 });
    noise({ dur: 1.2, f: 820, q: 6, g: 0.08, glide: 520, a: 0.15 });
    tone({ f: 92, type: 'triangle', d: 1.2, g: 0.16, glide: 70, a: 0.12 });
  },
  collapse() { if (!gate('collapse', 400)) return; noise({ dur: 1.2, f: 600, q: 0.7, g: 0.35, glide: 120, type: 'lowpass' }); tone({ f: 50, type: 'sine', d: 0.9, g: 0.4, glide: 28 }); },
  warn() { if (!gate('warn', 700)) return; for (let i = 0; i < 4; i++) noise({ dur: 0.06, f: 900 + Math.random() * 800, q: 3, g: 0.08, when: i * 0.08 }); },
  click() { if (!gate('click', 80)) return; tone({ f: 660, type: 'sine', d: 0.08, g: 0.12 }); },
  deny() { if (!gate('deny', 300)) return; tone({ f: 180, type: 'triangle', d: 0.18, g: 0.14, glide: 120 }); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone({ f, type: 'triangle', d: 0.5, g: 0.13, when: i * 0.11 })); },
  fail() { [330, 262, 196].forEach((f, i) => tone({ f, type: 'triangle', d: 0.45, g: 0.13, when: i * 0.16 })); },
  star(i) { tone({ f: 660 * Math.pow(1.26, i), type: 'sine', d: 0.3, g: 0.12 }); }
};

// continuous rumble (crumbling roof) - stops when the action stops
let rumble = null;
export function setRumble(on) {
  const ctx = audio.ctx;
  if (on && !rumble && ctx && audio.ready) {
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain();
    src.buffer = audio.noise(); src.loop = true; fl.type = 'lowpass'; fl.frequency.value = 220;
    v.gain.setValueAtTime(0, ctx.currentTime); v.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.5);
    src.connect(fl); fl.connect(v); v.connect(audio.sfx); src.start(); rumble = { src, v };
  } else if (!on && rumble && ctx) {
    const r = rumble; rumble = null;
    r.v.gain.setTargetAtTime(0, ctx.currentTime, 0.15); r.src.stop(ctx.currentTime + 0.8);
  }
}

// low, heavy original loop: triangle bass riff + soft sine pad + muted noise pulse (music bus, under the SFX)
export function startMusic() {
  let started = false;
  audio.onUnlock(() => {
    if (started) return; started = true;
    const ctx = audio.ctx, bpm = 88, beat = 60 / bpm;
    const bass = [43, 0, 43, 46, 0, 41, 0, 38, 43, 0, 43, 46, 0, 48, 46, 41];
    const pads = [[55, 58, 62], [53, 57, 60], [51, 55, 58], [50, 53, 57]];
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    let step = 0, next = ctx.currentTime + 0.2;
    setInterval(() => {
      if (!audio.ready) { next = ctx.currentTime + 0.2; return; }
      while (next < ctx.currentTime + 0.4) {
        const w = next - ctx.currentTime, s = step % 16;
        if (bass[s]) tone({ f: mtof(bass[s]), type: 'triangle', d: beat * 0.45, g: 0.16, bus: 'music', when: w });
        if (s % 4 === 0) tone({ f: 48, type: 'sine', d: beat * 0.6, g: 0.18, bus: 'music', when: w, glide: 36 });
        if (s % 2 === 1) noise({ dur: 0.05, f: 5000, q: 1, g: 0.025, type: 'highpass', when: w, bus: 'music' });
        if (s === 0) for (const m of pads[Math.floor(step / 16) % 4]) tone({ f: mtof(m), type: 'sine', a: 0.4, d: beat * 7, g: 0.035, bus: 'music', when: w });
        next += beat / 2; step++;
      }
    }, 100);
  });
}
