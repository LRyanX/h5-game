// All sounds are synthesized: sine/triangle + filtered noise. Every effect is rate-limited.
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, ms) => { const n = performance.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; };
function noise({ f = 1200, q = 1, type = 'bandpass', g = 0.2, a = 0.004, d = 0.2, when = 0, glide = null }) {
  const ctx = audio.ctx; if (!ctx || !audio.ready) return;
  const t = ctx.currentTime + when, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain();
  s.buffer = audio.noise(); s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (glide) fl.frequency.exponentialRampToValueAtTime(glide, t + a + d);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  s.connect(fl); fl.connect(v); v.connect(audio.sfx); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
const T = o => audio.tone(o);

export const sfx = {
  aim() { if (!gate('aim', 250)) return; noise({ f: 900, q: 0.8, g: 0.05, a: 0.05, d: 0.25, glide: 2400 }); },
  throw() { if (!gate('throw', 200)) return; noise({ f: 600, q: 0.7, g: 0.22, a: 0.01, d: 0.3, glide: 2600 }); T({ f: 220, type: 'triangle', g: 0.12, d: 0.18, glide: 440 }); },
  clang(power = 1) {
    if (!gate('clang', 70)) return;
    const g = 0.16 * power, base = 480 + Math.random() * 60;
    [[1, 0.9], [2.76, 0.5], [5.4, 0.28], [8.9, 0.14]].forEach(([m, k]) => T({ f: base * m, type: 'sine', g: g * k, a: 0.001, d: 0.35 / Math.sqrt(m) + 0.08 }));
    noise({ f: 4200, q: 1.2, g: 0.12 * power, a: 0.001, d: 0.05 });
  },
  deflect() { if (!gate('defl', 90)) return; T({ f: 1900, type: 'sine', g: 0.12, a: 0.002, d: 0.35, glide: 1100 }); T({ f: 950, type: 'triangle', g: 0.08, d: 0.25, glide: 600 }); noise({ f: 6000, q: 2, g: 0.06, d: 0.12 }); },
  smash(n = 1) {
    if (!gate('smash', 60)) return;
    noise({ f: 1800, q: 0.6, type: 'lowpass', g: 0.32, a: 0.002, d: 0.42, glide: 300 });
    T({ f: 170, type: 'triangle', g: 0.26, a: 0.002, d: 0.3, glide: 55 });
    for (let i = 0; i < 4; i++) T({ f: 1400 + Math.random() * 1600, type: 'sine', g: 0.05, a: 0.001, d: 0.08, when: 0.04 + i * 0.05 + Math.random() * 0.03 });
    if (n > 1) [0, 4, 7].forEach((s, i) => T({ f: 523 * Math.pow(2, (s + (n - 2) * 2) / 12), type: 'sine', g: 0.09, d: 0.22, when: 0.08 + i * 0.06 }));
  },
  catch() { if (!gate('catch', 150)) return; T({ f: 130, type: 'sine', g: 0.3, a: 0.002, d: 0.16, glide: 80 }); noise({ f: 900, q: 0.9, g: 0.16, a: 0.002, d: 0.07 }); T({ f: 640, type: 'sine', g: 0.05, d: 0.25 }); },
  star(i) { T({ f: [784, 988, 1175][i] || 1175, type: 'sine', g: 0.14, a: 0.005, d: 0.5 }); T({ f: ([784, 988, 1175][i] || 1175) * 2, type: 'sine', g: 0.04, d: 0.35 }); },
  clear() { if (!gate('clear', 800)) return; [523, 659, 784, 1047].forEach((f, i) => T({ f, type: 'triangle', g: 0.13, d: 0.4, when: i * 0.09 })); },
  fail() { if (!gate('fail', 800)) return; [392, 330, 262].forEach((f, i) => T({ f, type: 'triangle', g: 0.13, d: 0.45, when: i * 0.16 })); },
  ui() { if (!gate('ui', 120)) return; T({ f: 880, type: 'sine', g: 0.08, d: 0.08 }); }
};

// continuous spin whoosh while the shield flies (stops on catch)
let spin = null;
export function spinStart() {
  const ctx = audio.ctx; if (!ctx || !audio.ready || spin) return;
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  s.buffer = audio.noise(); s.loop = true; fl.type = 'bandpass'; fl.frequency.value = 1300; fl.Q.value = 2.5;
  lfo.frequency.value = 9; lg.gain.value = 700; lfo.connect(lg); lg.connect(fl.frequency);
  v.gain.value = 0; v.gain.setTargetAtTime(0.09, ctx.currentTime, 0.04);
  s.connect(fl); fl.connect(v); v.connect(audio.sfx); s.start(); lfo.start();
  spin = { s, v, lfo, fl };
}
export function spinSet(speedK) { if (spin) { spin.lfo.frequency.value = 6 + speedK * 6; spin.fl.frequency.value = 900 + speedK * 700; } }
export function spinStop() {
  if (!spin) return; const ctx = audio.ctx, S = spin; spin = null;
  S.v.gain.setTargetAtTime(0, ctx.currentTime, 0.03); S.s.stop(ctx.currentTime + 0.2); S.lfo.stop(ctx.currentTime + 0.2);
}

// original BGM: 8-bar heroic march, soft (music bus is quieter than sfx)
export function startMusic() {
  audio.onUnlock(ctx => {
    const bpm = 100, beat = 60 / bpm;
    // C  Am  F  G | C  Em  F  G   (root midi)
    const chords = [[48, 0], [45, 1], [41, 0], [43, 0], [48, 0], [40, 1], [41, 0], [43, 0]];
    const mel = [67, 69, 72, 71, 69, 67, 64, 67, 65, 67, 69, 72, 71, 67, 74, 72];
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    let next = ctx.currentTime + 0.1, step = 0;
    const tone = (f, type, g, t, d) => {
      const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f;
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(v); v.connect(audio.music); o.start(t); o.stop(t + d + 0.05);
    };
    const snare = t => {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain();
      s.buffer = audio.noise(); fl.type = 'bandpass'; fl.frequency.value = 2200; fl.Q.value = 0.7;
      v.gain.setValueAtTime(0.05, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      s.connect(fl); fl.connect(v); v.connect(audio.music); s.start(t, Math.random()); s.stop(t + 0.15);
    };
    setInterval(() => {
      if (ctx.state !== 'running') { next = ctx.currentTime + 0.1; return; }
      while (next < ctx.currentTime + 0.4) {
        const bar = Math.floor(step / 8) % 8, eighth = step % 8, [root, minor] = chords[bar], t = next;
        if (eighth % 2 === 0) tone(hz(root - 12 + (eighth === 4 ? 7 : 0)), 'triangle', 0.16, t, beat * 0.9);
        if (eighth === 2 || eighth === 6) snare(t);
        if (eighth % 2 === 1) for (const iv of [0, minor ? 3 : 4, 7]) tone(hz(root + 12 + iv), 'sine', 0.028, t, beat * 0.45);
        if (eighth % 4 === 0) tone(hz(mel[(bar * 2 + eighth / 4) % 16]), 'sine', 0.06, t, beat * 1.6);
        step++; next += beat / 2;
      }
    }, 100);
  });
}
