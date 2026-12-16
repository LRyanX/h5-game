// Neon Rain sound: synthwave BGM (triangle bass arp, sine pads, soft kick, filtered-noise hats),
// rain bed, engine (follows speed, stops with the car), nitro roar (held), graze whoosh, crash, sparks.
// Only sine/triangle oscillators + filtered noise. Every one-shot is rate-limited.
import { audio } from '../../kit/kit.js';

const last = {};
const ok = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };
let E = null; // live nodes

function noise(ctx, { type = 'bandpass', f = 1000, q = 1, g = 0.2, a = 0.005, d = 0.3, when = 0, bus, f2 = null }) {
  const t = ctx.currentTime + when, s = ctx.createBufferSource(); s.buffer = audio.noise();
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const v = ctx.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  s.connect(fl); fl.connect(v); v.connect(bus || audio.sfx); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}

export function initSound() {
  audio.onUnlock(ctx => {
    if (E) return;
    // engine: two detuned oscillators through a lowpass
    const eg = ctx.createGain(); eg.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 2;
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; const o2 = ctx.createOscillator(); o2.type = 'sine';
    o1.connect(lp); o2.connect(lp); lp.connect(eg); eg.connect(audio.sfx); o1.start(); o2.start();
    // rain bed (music bus so it sits under everything)
    const rs = ctx.createBufferSource(); rs.buffer = audio.noise(); rs.loop = true;
    const rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 2500; const rf2 = ctx.createBiquadFilter(); rf2.type = 'lowpass'; rf2.frequency.value = 9000;
    const rg = ctx.createGain(); rg.gain.value = 0.07; rs.connect(rf); rf.connect(rf2); rf2.connect(rg); rg.connect(audio.music); rs.start();
    // nitro roar: band noise + low sine
    const ns = ctx.createBufferSource(); ns.buffer = audio.noise(); ns.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = 0; ns.connect(nf); nf.connect(ng); ng.connect(audio.sfx); ns.start();
    const no = ctx.createOscillator(); no.type = 'sine'; no.frequency.value = 55; no.connect(ng); no.start();
    // police siren: sine whose pitch is swept by a slow sine LFO
    const so = ctx.createOscillator(); so.type = 'sine'; so.frequency.value = 820;
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.9; const lg = ctx.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(so.frequency);
    const sg = ctx.createGain(); sg.gain.value = 0; so.connect(sg); sg.connect(audio.sfx); so.start(); lfo.start();
    E = { eg, lp, o1, o2, rg, ng, nf, no, sg };
    startMusic(ctx);
  });
}
export function setEngine(v, boost, on) {
  if (!E || !audio.ctx) return; const t = audio.ctx.currentTime;
  const f = 38 + v * 2.1 + (boost ? 18 : 0);
  E.o1.frequency.setTargetAtTime(f, t, 0.08); E.o2.frequency.setTargetAtTime(f * 2.01, t, 0.08);
  E.lp.frequency.setTargetAtTime(400 + v * 30, t, 0.1);
  E.eg.gain.setTargetAtTime(on ? 0.05 + v * 0.0018 : 0, t, on ? 0.1 : 0.05);
  E.ng.gain.setTargetAtTime(on && boost ? 0.16 : 0, t, boost ? 0.06 : 0.04);
  E.nf.frequency.setTargetAtTime(boost ? 900 : 400, t, 0.2);
}
export function setSiren(v) { if (E) E.sg.gain.setTargetAtTime(v * 0.07, audio.ctx.currentTime, 0.15); }
export function setRain(a) { if (E) E.rg.gain.setTargetAtTime(0.07 * a, audio.ctx.currentTime, 0.3); }

export const sfx = {
  lane() { if (!audio.ready || !ok('lane', 160)) return; noise(audio.ctx, { type: 'bandpass', f: 1800, q: 2, g: 0.05, d: 0.18, f2: 900 }); },
  graze(q) {
    if (!audio.ready || !ok('graze', 140)) return; const c = audio.ctx;
    noise(c, { type: 'bandpass', f: 600, q: 1.2, g: 0.22 + q * 0.2, a: 0.02, d: 0.35, f2: 3200 });
    audio.tone({ f: 880 + q * 440, type: 'sine', d: 0.25, g: 0.08, glide: 1320 + q * 660 });
    audio.tone({ f: 1320 + q * 660, type: 'triangle', d: 0.3, g: 0.05, when: 0.06 });
  },
  scrape() { if (!audio.ready || !ok('scrape', 90)) return; noise(audio.ctx, { type: 'highpass', f: 3500, q: 0.7, g: 0.08, d: 0.09 }); },
  crash() {
    if (!audio.ready || !ok('crash', 300)) return; const c = audio.ctx;
    noise(c, { type: 'lowpass', f: 1800, q: 0.5, g: 0.5, d: 0.5, f2: 200 });
    noise(c, { type: 'highpass', f: 4000, q: 0.5, g: 0.12, d: 0.35, when: 0.03 }); // glass
    audio.tone({ f: 90, type: 'sine', d: 0.35, g: 0.45, glide: 40 });
  },
  boost() { if (!audio.ready || !ok('boost', 400)) return; audio.tone({ f: 220, type: 'triangle', d: 0.3, g: 0.09, glide: 440 }); },
  empty() { if (!audio.ready || !ok('empty', 600)) return; audio.tone({ f: 330, type: 'triangle', d: 0.12, g: 0.06, glide: 220 }); },
  light() { if (!audio.ready || !ok('light', 500)) return; audio.tone({ f: 988, type: 'sine', d: 0.1, g: 0.06 }); audio.tone({ f: 988, type: 'sine', d: 0.1, g: 0.06, when: 0.18 }); },
  tick() { if (!audio.ready || !ok('tick', 800)) return; audio.tone({ f: 1400, type: 'sine', d: 0.05, g: 0.05 }); },
  win() { if (!audio.ready || !ok('end', 800)) return; [523, 659, 784, 1047].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.35, g: 0.1, when: i * 0.11 })); },
  fail() { if (!audio.ready || !ok('end', 800)) return; [392, 330, 262].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.4, g: 0.1, when: i * 0.16 })); },
  count(go) { if (!audio.ready) return; audio.tone({ f: go ? 1320 : 660, type: 'sine', d: go ? 0.4 : 0.16, g: 0.1 }); },
  pickup(type) {
    if (!audio.ready || !ok('pick', 120)) return; const c = audio.ctx;
    if (type === 'nitro') [660, 880, 1320].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.14, g: 0.08, when: i * 0.05 }));
    if (type === 'shield') { audio.tone({ f: 1040, type: 'sine', d: 0.6, g: 0.08 }); audio.tone({ f: 1560, type: 'sine', d: 0.5, g: 0.05, when: 0.04 }); }
    if (type === 'ghost') { audio.tone({ f: 300, type: 'sine', d: 0.6, g: 0.08, glide: 900 }); noise(c, { type: 'bandpass', f: 800, q: 3, g: 0.08, d: 0.5, f2: 2400 }); }
    if (type === 'emp') { noise(c, { type: 'bandpass', f: 3000, q: 2, g: 0.2, d: 0.5, f2: 200 }); audio.tone({ f: 1200, type: 'sine', d: 0.5, g: 0.1, glide: 80 }); }
  },
  shieldPop() { if (!audio.ready || !ok('spop', 300)) return; audio.tone({ f: 900, type: 'sine', d: 0.3, g: 0.1, glide: 300 }); noise(audio.ctx, { type: 'highpass', f: 5000, g: 0.1, d: 0.25 }); },
  jump() { if (!audio.ready || !ok('jump', 300)) return; noise(audio.ctx, { type: 'bandpass', f: 400, q: 1, g: 0.12, d: 0.4, f2: 1600 }); },
  land(h) { if (!audio.ready || !ok('land', 250)) return; audio.tone({ f: 80, type: 'sine', d: 0.25, g: 0.18 + h * 0.15, glide: 40 }); noise(audio.ctx, { type: 'lowpass', f: 900, g: 0.18, d: 0.22 }); },
  splash() { if (!audio.ready || !ok('splash', 400)) return; noise(audio.ctx, { type: 'bandpass', f: 1400, q: 0.7, g: 0.25, d: 0.55, f2: 500 }); },
  combo(n) { if (!audio.ready || !ok('combo', 150)) return; const f = 523 * Math.pow(2, Math.min(n, 8) / 6); audio.tone({ f, type: 'triangle', d: 0.18, g: 0.08 }); audio.tone({ f: f * 1.5, type: 'sine', d: 0.22, g: 0.05, when: 0.07 }); },
  bump() { if (!audio.ready || !ok('bump', 250)) return; audio.tone({ f: 120, type: 'sine', d: 0.15, g: 0.2, glide: 60 }); noise(audio.ctx, { type: 'bandpass', f: 1200, g: 0.12, d: 0.12 }); },
  busted() { if (!audio.ready || !ok('end', 800)) return; [440, 415, 392, 370].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.3, g: 0.1, when: i * 0.14 })); },
  click() { if (!audio.ready || !ok('click', 120)) return; audio.tone({ f: 660, type: 'sine', d: 0.08, g: 0.07 }); }
};

// ---- BGM: 100 bpm, A minor synthwave loop ----
function startMusic(ctx) {
  const bpm = 100, step = 60 / bpm / 4; let next = ctx.currentTime + 0.1, i = 0;
  const prog = [[45, 52, 57, 60], [41, 48, 53, 57], [48, 55, 60, 64], [43, 50, 55, 59]]; // Am F C G (midi)
  const mf = n => 440 * Math.pow(2, (n - 69) / 12);
  setInterval(() => {
    if (ctx.state !== 'running') { next = ctx.currentTime + 0.1; return; }
    while (next < ctx.currentTime + 0.25) {
      const bar = Math.floor(i / 16) % 4, s = i % 16, ch = prog[bar], when = next - ctx.currentTime;
      // bass: 8th-note octave arp
      if (s % 2 === 0) audio.tone({ f: mf(ch[0] - 12 + (s % 4 === 2 ? 12 : 0)), type: 'triangle', d: step * 1.6, g: 0.12, bus: 'music', when });
      // arp lead
      if (s % 2 === 1) audio.tone({ f: mf(ch[(s >> 1) % 4] + 12), type: 'sine', d: step * 1.8, g: 0.035, bus: 'music', when });
      // pad on bar start
      if (s === 0) ch.slice(1).forEach(n => audio.tone({ f: mf(n), type: 'sine', a: 0.4, d: step * 15, g: 0.03, bus: 'music', when }));
      // soft kick on beats, hats on offbeats
      if (s % 4 === 0) audio.tone({ f: 110, type: 'sine', d: 0.18, g: 0.16, glide: 42, bus: 'music', when });
      if (s % 4 === 2) noise(ctx, { type: 'highpass', f: 7000, q: 0.6, g: 0.03, d: 0.05, when, bus: audio.music });
      if (s === 12 && bar % 2) noise(ctx, { type: 'bandpass', f: 1800, q: 0.8, g: 0.05, d: 0.16, when, bus: audio.music });
      next += step; i++;
    }
  }, 60);
}
