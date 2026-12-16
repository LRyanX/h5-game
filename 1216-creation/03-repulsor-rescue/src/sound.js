// All audio: sine/triangle synthesis + filtered noise. Every effect is rate-limited.
import { audio } from '../../kit/kit.js';

const last = {};
const ok = (k, gap) => { const c = audio.ctx; if (!c || !audio.ready) return false; const t = c.currentTime; if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };

function noiseBurst({ dur = 0.3, f = 1200, q = 0.8, g = 0.3, type = 'bandpass', glide = null, when = 0 } = {}) {
  const c = audio.ctx; const t = c.currentTime + when;
  const src = c.createBufferSource(); src.buffer = audio.noise();
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (glide) fl.frequency.exponentialRampToValueAtTime(glide, t + dur);
  const v = c.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(v); v.connect(audio.sfx); src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

// ---- continuous thruster hum + wind (follows speed; silenced when stopped) ----
let thr = null;
function ensureThruster() {
  const c = audio.ctx; if (!c || thr) return;
  const src = c.createBufferSource(); src.buffer = audio.noise(); src.loop = true;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
  const g = c.createGain(); g.gain.value = 0;
  const hum = c.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 70;
  const hg = c.createGain(); hg.gain.value = 0;
  const wsrc = c.createBufferSource(); wsrc.buffer = audio.noise(); wsrc.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
  const wg = c.createGain(); wg.gain.value = 0;
  src.connect(lp); lp.connect(g); g.connect(audio.sfx);
  hum.connect(hg); hg.connect(audio.sfx);
  wsrc.connect(bp); bp.connect(wg); wg.connect(audio.sfx);
  src.start(); hum.start(); wsrc.start();
  thr = { lp, g, hum, hg, bp, wg };
}
export function thruster(level, speed01) {
  if (!audio.ready) return; ensureThruster();
  const t = audio.ctx.currentTime;
  thr.g.gain.setTargetAtTime(level * (0.05 + speed01 * 0.07), t, 0.08);
  thr.lp.frequency.setTargetAtTime(300 + speed01 * 900, t, 0.1);
  thr.hg.gain.setTargetAtTime(level * 0.035, t, 0.1);
  thr.hum.frequency.setTargetAtTime(60 + speed01 * 50, t, 0.1);
  thr.wg.gain.setTargetAtTime(level * speed01 * speed01 * 0.06, t, 0.1);
  thr.bp.frequency.setTargetAtTime(600 + speed01 * 900, t, 0.1);
}

export const sfx = {
  repulsor() { if (!ok('rep', 0.12)) return; audio.tone({ f: 1400, glide: 380, type: 'sine', a: 0.004, d: 0.16, g: 0.16 }); noiseBurst({ dur: 0.18, f: 3000, glide: 700, q: 1.2, g: 0.18 }); },
  blast() { if (!ok('blast', 0.08)) return; noiseBurst({ dur: 0.4, f: 900, glide: 160, type: 'lowpass', q: 0.7, g: 0.42 }); audio.tone({ f: 120, glide: 50, type: 'sine', a: 0.003, d: 0.3, g: 0.3 }); },
  miss() { if (!ok('miss', 0.15)) return; noiseBurst({ dur: 0.15, f: 2200, glide: 600, q: 1, g: 0.08 }); },
  catch() { if (!ok('catch', 0.15)) return; audio.tone({ f: 1318, type: 'triangle', a: 0.003, d: 0.35, g: 0.2 }); audio.tone({ f: 1975, type: 'sine', a: 0.003, d: 0.45, g: 0.12, when: 0.06 }); },
  help() { if (!ok('help', 0.9)) return; audio.tone({ f: 620, glide: 820, type: 'triangle', a: 0.01, d: 0.12, g: 0.07 }); audio.tone({ f: 800, glide: 560, type: 'triangle', a: 0.01, d: 0.16, g: 0.07, when: 0.14 }); },
  slip() { if (!ok('slip', 0.3)) return; audio.tone({ f: 900, glide: 300, type: 'sine', a: 0.01, d: 0.5, g: 0.12 }); },
  thud() { if (!ok('thud', 0.2)) return; audio.tone({ f: 90, glide: 45, type: 'sine', a: 0.004, d: 0.3, g: 0.35 }); noiseBurst({ dur: 0.25, f: 400, type: 'lowpass', g: 0.25 }); },
  crash() { if (!ok('crash', 0.12)) return; noiseBurst({ dur: 0.5, f: 700, glide: 120, type: 'lowpass', g: 0.35 }); audio.tone({ f: 70, glide: 40, type: 'sine', a: 0.003, d: 0.35, g: 0.25 }); },
  hitHero() { if (!ok('hitHero', 0.3)) return; audio.tone({ f: 220, glide: 110, type: 'triangle', a: 0.003, d: 0.25, g: 0.22 }); noiseBurst({ dur: 0.2, f: 1800, q: 2, g: 0.2 }); },
  deliver() { if (!ok('deliver', 0.3)) return; [784, 988, 1175].forEach((f, i) => audio.tone({ f, type: 'triangle', a: 0.005, d: 0.3, g: 0.13, when: i * 0.08 })); noiseBurst({ dur: 0.9, f: 1500, q: 0.4, g: 0.1, when: 0.05 }); },
  cheer() { if (!ok('cheer', 0.6)) return; noiseBurst({ dur: 1.0, f: 1200, q: 0.5, g: 0.08 }); for (let i = 0; i < 4; i++) audio.tone({ f: 700 + Math.random() * 400, glide: 900 + Math.random() * 300, type: 'sine', a: 0.02, d: 0.18, g: 0.03, when: i * 0.12 }); },
  warn() { if (!ok('warn', 0.5)) return; audio.tone({ f: 880, type: 'sine', a: 0.005, d: 0.1, g: 0.08 }); audio.tone({ f: 880, type: 'sine', a: 0.005, d: 0.1, g: 0.08, when: 0.16 }); },
  creak() { if (!ok('creak', 0.5)) return; audio.tone({ f: 140, glide: 90, type: 'triangle', a: 0.05, d: 0.6, g: 0.12 }); noiseBurst({ dur: 0.6, f: 500, q: 3, g: 0.1 }); },
  win() { if (!ok('win', 1)) return; [523, 659, 784, 1046].forEach((f, i) => audio.tone({ f, type: 'triangle', a: 0.01, d: 0.5, g: 0.14, when: i * 0.12 })); },
  lose() { if (!ok('lose', 1)) return; [440, 392, 330, 262].forEach((f, i) => audio.tone({ f, type: 'triangle', a: 0.01, d: 0.45, g: 0.12, when: i * 0.16 })); },
  click() { if (!ok('click', 0.08)) return; audio.tone({ f: 1200, type: 'sine', a: 0.002, d: 0.06, g: 0.08 }); }
};

// ---- original looping BGM: low pulse bass + soft triangle arpeggio (A minor -> F -> C -> G) ----
let bgmOn = false, nextT = 0, step = 0, timer = null, night = false;
const prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function sched() {
  const c = audio.ctx; if (!c || !audio.ready) return;
  const spb = 60 / 104 / 2; // eighth notes
  while (nextT < c.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 4, s = step % 8, ch = prog[bar];
    if (s % 2 === 0) audio.tone({ f: mtof(ch[0] - 24), type: 'sine', a: 0.01, d: spb * 1.6, g: 0.12, bus: 'music', when: nextT - c.currentTime });
    const n = ch[[0, 1, 2, 1, 2, 0, 1, 2][s]] + (s >= 4 ? 12 : 0);
    audio.tone({ f: mtof(n), type: 'triangle', a: 0.008, d: spb * 0.9, g: night ? 0.025 : 0.035, bus: 'music', when: nextT - c.currentTime });
    if (s === 0) audio.tone({ f: mtof(ch[2] + 12), type: 'sine', a: 0.2, d: spb * 7, g: 0.02, bus: 'music', when: nextT - c.currentTime });
    nextT += spb; step++;
  }
}
export function startBgm() {
  if (bgmOn) return; bgmOn = true;
  audio.onUnlock(c => { nextT = c.currentTime + 0.1; if (!timer) timer = setInterval(sched, 90); });
}
export function setBgmNight(n) { night = n; }
