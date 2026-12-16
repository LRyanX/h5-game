// Synthesized only: sine/triangle + filtered noise. Every one-shot is rate-limited; loops stop with the action.
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };
function noise({ dur = 0.3, f = 800, q = 1, g = 0.3, type = 'bandpass', when = 0, glide = null, a = 0.005, bus = 'sfx' }) {
  const ctx = audio.ctx; if (!ctx || !audio.ready) return;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), v = ctx.createGain();
  src.buffer = audio.noise(); src.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (glide) fl.frequency.exponentialRampToValueAtTime(glide, t + dur);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(v); v.connect(bus === 'music' ? audio.music : audio.sfx);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}
const tone = o => audio.tone(o);

export const sfx = {
  launch() { if (!gate('launch', 400)) return; noise({ dur: 0.5, f: 300, q: 0.8, g: 0.18, glide: 1200, type: 'lowpass' }); tone({ f: 140, type: 'triangle', d: 0.4, g: 0.08, glide: 260 }); },
  land(k = 1) { if (!gate('land', 250)) return; tone({ f: 72, type: 'sine', d: 0.45, g: 0.55 * k, glide: 34 }); noise({ dur: 0.5, f: 700, q: 0.6, g: 0.3 * k, glide: 150, type: 'lowpass' }); noise({ dur: 0.18, f: 2600, q: 2, g: 0.05 * k, when: 0.06 }); },
  perfect() { if (!gate('perfect', 600)) return; [659, 880, 1175].forEach((f, i) => tone({ f, type: 'sine', d: 0.35, g: 0.12, when: i * 0.07 })); },
  good() { if (!gate('good', 600)) return; [587, 740].forEach((f, i) => tone({ f, type: 'triangle', d: 0.25, g: 0.09, when: i * 0.08 })); },
  rough() { if (!gate('rough', 600)) return; tone({ f: 220, type: 'triangle', d: 0.25, g: 0.1, glide: 150 }); },
  crash() {
    if (!gate('crash', 500)) return;
    tone({ f: 60, type: 'sine', d: 0.9, g: 0.6, glide: 30 });
    noise({ dur: 1.1, f: 900, q: 0.6, g: 0.4, glide: 160, type: 'lowpass' });
    for (let i = 0; i < 9; i++) noise({ dur: 0.07, f: 1200 + Math.random() * 2400, q: 3, g: 0.09, when: 0.08 + i * 0.08 }); // gravel
  },
  fall() { if (!gate('fall', 800)) return; tone({ f: 520, type: 'sine', d: 1.4, g: 0.1, glide: 90 }); noise({ dur: 1.6, f: 900, q: 1.2, g: 0.12, glide: 300 }); for (let i = 0; i < 6; i++) noise({ dur: 0.08, f: 1800 + Math.random() * 1500, q: 3, g: 0.05, when: 1.2 + i * 0.1 }); },
  boost() { if (!gate('boost', 800)) return; noise({ dur: 0.7, f: 400, q: 1.5, g: 0.16, glide: 2400 }); tone({ f: 330, type: 'triangle', d: 0.4, g: 0.08, glide: 660 }); },
  tick() { if (!gate('tick', 200)) return; tone({ f: 880, type: 'sine', d: 0.08, g: 0.08 }); },
  go() { if (!gate('go', 500)) return; tone({ f: 1320, type: 'sine', d: 0.35, g: 0.12 }); },
  click() { if (!gate('click', 80)) return; tone({ f: 660, type: 'sine', d: 0.08, g: 0.12 }); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone({ f, type: 'triangle', d: 0.5, g: 0.13, when: i * 0.11 })); },
  fail() { [330, 262, 196].forEach((f, i) => tone({ f, type: 'triangle', d: 0.45, g: 0.13, when: i * 0.16 })); },
  star(i) { tone({ f: 660 * Math.pow(1.26, i), type: 'sine', d: 0.3, g: 0.12 }); }
};

// continuous engine (two detuned triangles through a lowpass) + gravel hiss + air wind. update every frame; silent() stops all.
let E = null;
function engine() {
  const ctx = audio.ctx; if (!ctx) return null;
  if (E) return E;
  const out = ctx.createGain(); out.gain.value = 0; out.connect(audio.sfx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.connect(out);
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), sub = ctx.createOscillator();
  o1.type = 'triangle'; o2.type = 'triangle'; sub.type = 'sine';
  const g1 = ctx.createGain(), g2 = ctx.createGain(), gs = ctx.createGain(); g1.gain.value = 0.32; g2.gain.value = 0.22; gs.gain.value = 0.4;
  o1.connect(g1); o2.connect(g2); sub.connect(gs); g1.connect(lp); g2.connect(lp); gs.connect(lp);
  // amplitude flutter = cylinder firing feel
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'sine'; lg.gain.value = 0.12; lfo.connect(lg); lg.connect(g1.gain);
  const gr = ctx.createBufferSource(); gr.buffer = audio.noise(); gr.loop = true;
  const gf = ctx.createBiquadFilter(); gf.type = 'bandpass'; gf.frequency.value = 900; gf.Q.value = 0.7;
  const gg = ctx.createGain(); gg.gain.value = 0; gr.connect(gf); gf.connect(gg); gg.connect(audio.sfx);
  const wn = ctx.createBufferSource(); wn.buffer = audio.noise(); wn.loop = true;
  const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 1.4;
  const wg = ctx.createGain(); wg.gain.value = 0; wn.connect(wf); wf.connect(wg); wg.connect(audio.sfx);
  for (const o of [o1, o2, sub, lfo, gr, wn]) o.start();
  E = { out, lp, o1, o2, sub, lfo, gg, gf, wg, wf };
  return E;
}
export function setEngine(on, speed = 0, air = false, offroad = 0, wind = 0) {
  if (!audio.ready) return;
  const e = engine(); if (!e) return;
  const t = audio.ctx.currentTime, k = 0.06;
  const rpm = air ? 1.45 : 0.55 + Math.min(1.2, speed / 22) * 0.75;
  e.o1.frequency.setTargetAtTime(48 * rpm * 1.6, t, k); e.o2.frequency.setTargetAtTime(48 * rpm * 2.41, t, k); e.sub.frequency.setTargetAtTime(48 * rpm * 0.8, t, k);
  e.lfo.frequency.setTargetAtTime(18 * rpm, t, k); e.lp.frequency.setTargetAtTime(380 + 700 * rpm, t, k);
  e.out.gain.setTargetAtTime(on ? 0.16 : 0, t, 0.08);
  e.gg.gain.setTargetAtTime(on && !air ? Math.min(0.12, speed / 22 * 0.06 + offroad * 0.08) : 0, t, 0.08);
  e.gf.frequency.setTargetAtTime(600 + speed * 40, t, 0.1);
  e.wg.gain.setTargetAtTime(on ? (air ? 0.1 + Math.abs(wind) * 0.02 : Math.abs(wind) * 0.01) : 0, t, 0.12);
  e.wf.frequency.setTargetAtTime(air ? 900 : 400, t, 0.2);
}

// original loop: warm desert groove in D minor pentatonic; triangle bass, sine plucks, soft shaker. Music bus sits under the SFX.
export function startMusic() {
  let started = false;
  audio.onUnlock(() => {
    if (started) return; started = true;
    const ctx = audio.ctx, bpm = 104, beat = 60 / bpm, mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    const bass = [38, 0, 38, 0, 41, 0, 43, 0, 38, 0, 45, 0, 43, 41, 0, 0];
    const lead = [62, 0, 0, 65, 0, 67, 0, 0, 69, 0, 67, 0, 65, 0, 62, 0, 60, 0, 0, 62, 0, 65, 0, 0, 67, 0, 0, 65, 62, 0, 0, 0];
    let step = 0, next = ctx.currentTime + 0.2;
    setInterval(() => {
      if (!audio.ready) { next = ctx.currentTime + 0.2; return; }
      while (next < ctx.currentTime + 0.4) {
        const w = next - ctx.currentTime, s = step % 16;
        if (bass[s]) tone({ f: mtof(bass[s]), type: 'triangle', d: beat * 0.4, g: 0.15, bus: 'music', when: w });
        if (s % 4 === 0) tone({ f: 55, type: 'sine', d: 0.22, g: 0.2, bus: 'music', when: w, glide: 38 });
        if (s % 4 === 2) noise({ dur: 0.09, f: 1800, q: 0.8, g: 0.04, when: w, bus: 'music' });
        if (s % 2 === 1) noise({ dur: 0.04, f: 6000, q: 1, g: 0.02, type: 'highpass', when: w, bus: 'music' });
        const l = lead[step % 32]; if (l && (step >> 5) % 2) tone({ f: mtof(l), type: 'sine', d: beat * 0.7, g: 0.05, bus: 'music', when: w });
        next += beat / 2; step++;
      }
    }, 100);
  });
}
