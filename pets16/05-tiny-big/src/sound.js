// 声音：只用 sine / triangle + 滤波噪声。每种音效限频；持续音（车、推积木）在动作停止时淡出。
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, gap) => { const c = audio.ctx; if (!c || !audio.ready) return false; const t = c.currentTime; if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };
const T = (o) => audio.tone(o);
function noise({ f = 1000, q = 1, type = 'bandpass', d = 0.3, g = 0.2, when = 0, sweep = null, a = 0.01 }) {
  const c = audio.ctx; if (!c || !audio.ready) return;
  const t = c.currentTime + when, src = c.createBufferSource(); src.buffer = audio.noise();
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (sweep) fl.frequency.exponentialRampToValueAtTime(sweep, t + d);
  const v = c.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(fl); fl.connect(v); v.connect(audio.sfx); src.start(t, Math.random() * 1.5); src.stop(t + d + 0.05);
}

export const sfx = {
  shrink() { if (!gate('sz', 0.2)) return; T({ f: 900, glide: 160, type: 'sine', d: 0.38, g: 0.22 }); T({ f: 1400, glide: 300, type: 'sine', d: 0.3, g: 0.08, when: 0.03 }); noise({ f: 5000, sweep: 600, q: 2, d: 0.4, g: 0.12 }); },
  grow() { if (!gate('sz', 0.2)) return; T({ f: 55, glide: 120, type: 'triangle', d: 0.7, g: 0.32, a: 0.05 }); T({ f: 110, glide: 220, type: 'sine', d: 0.6, g: 0.12, a: 0.05 }); noise({ f: 200, sweep: 900, type: 'lowpass', d: 0.7, g: 0.18, a: 0.08 }); },
  stepSmall() { if (!gate('st', 0.13)) return; T({ f: 1900 + Math.random() * 300, type: 'sine', d: 0.03, g: 0.025 }); noise({ f: 6000, q: 3, d: 0.04, g: 0.03 }); },
  stepBig() { if (!gate('st', 0.3)) return; T({ f: 72, glide: 38, type: 'triangle', d: 0.22, g: 0.3 }); noise({ f: 180, type: 'lowpass', d: 0.25, g: 0.2 }); },
  splashBig() { if (!gate('spb', 0.32)) return; noise({ f: 700, q: 0.8, d: 0.35, g: 0.18, sweep: 300 }); },
  splash() { if (!gate('sp', 0.3)) return; noise({ f: 1500, q: 0.7, d: 0.5, g: 0.3, sweep: 400 }); T({ f: 600, glide: 1400, type: 'sine', d: 0.12, g: 0.12, when: 0.05 }); T({ f: 900, glide: 1800, type: 'sine', d: 0.1, g: 0.08, when: 0.15 }); },
  drip() { if (!gate('dr', 0.12)) return; T({ f: 1300, glide: 520, type: 'sine', d: 0.12, g: 0.1 }); },
  hit() { if (!gate('hit', 0.3)) return; T({ f: 420, glide: 140, type: 'triangle', d: 0.3, g: 0.25 }); noise({ f: 900, d: 0.2, g: 0.15 }); },
  thud() { if (!gate('th', 0.3)) return; noise({ f: 260, type: 'lowpass', d: 0.6, g: 0.45, a: 0.005 }); T({ f: 62, glide: 40, type: 'triangle', d: 0.5, g: 0.35 }); noise({ f: 2400, q: 1.5, d: 0.15, g: 0.06, when: 0.02 }); },
  bump() { if (!gate('bp', 0.2)) return; T({ f: 210, glide: 150, type: 'triangle', d: 0.1, g: 0.14 }); },
  chip() { if (!gate('ch', 0.5)) return; [880, 1320, 1760, 2349].forEach((f, i) => T({ f, type: 'sine', d: 0.35, g: 0.12, when: i * 0.07 })); },
  noRoom() { if (!gate('nr', 0.35)) return; T({ f: 180, type: 'triangle', d: 0.1, g: 0.15 }); T({ f: 150, type: 'triangle', d: 0.12, g: 0.15, when: 0.12 }); },
  checkpoint() { if (!gate('cp', 0.5)) return; T({ f: 660, type: 'sine', d: 0.15, g: 0.08 }); T({ f: 990, type: 'sine', d: 0.2, g: 0.07, when: 0.08 }); },
  tap() { if (!gate('tap', 0.08)) return; T({ f: 520, type: 'sine', d: 0.06, g: 0.08 }); },
  fail() { if (!gate('fl', 1)) return; [392, 330, 262, 196].forEach((f, i) => T({ f, type: 'triangle', d: 0.4, g: 0.16, when: i * 0.18 })); },
  win() { if (!gate('wn', 1)) return; [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { T({ f, type: 'triangle', d: 0.35, g: 0.14, when: i * 0.12 }); T({ f: f / 2, type: 'sine', d: 0.4, g: 0.08, when: i * 0.12 }); }); },
  clear() { if (!gate('cl', 1)) return; [659, 784, 988, 1319].forEach((f, i) => T({ f, type: 'triangle', d: 0.3, g: 0.12, when: i * 0.09 })); }
};

// ---- 持续音：玩具车马达、推积木摩擦 ----
function loopVoice(build) {
  let v = null;
  return {
    set(level) { const c = audio.ctx; if (!c || !audio.ready) return; if (!v) v = build(c); v.gain.gain.setTargetAtTime(level, c.currentTime, 0.08); if (v.update) v.update(level); },
    stop() { const c = audio.ctx; if (v && c) v.gain.gain.setTargetAtTime(0, c.currentTime, 0.05); }
  };
}
export const motor = loopVoice(c => {
  const g = c.createGain(); g.gain.value = 0; g.connect(audio.sfx);
  const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 95; const og = c.createGain(); og.gain.value = 0.35; o.connect(og); og.connect(g); o.start();
  const lfo = c.createOscillator(); lfo.frequency.value = 14; const lg = c.createGain(); lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency); lfo.start();
  const n = c.createBufferSource(); n.buffer = audio.noise(); n.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 2; const ng = c.createGain(); ng.gain.value = 0.25; n.connect(f); f.connect(ng); ng.connect(g); n.start();
  return { gain: g };
});
export const scrape = loopVoice(c => {
  const g = c.createGain(); g.gain.value = 0; g.connect(audio.sfx);
  const n = c.createBufferSource(); n.buffer = audio.noise(); n.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.4; n.connect(f); f.connect(g); n.start();
  return { gain: g };
});
export function silenceLoops() { motor.stop(); scrape.stop(); }

// ---- 原创 BGM：轻快的"潜入"循环（三角波贝斯 + 正弦琶音），音量低于音效 ----
let bgmOn = false, nextT = 0, step = 0, timer = null;
const BPM = 104, S16 = 60 / BPM / 4;
const BASS = [41, 41, 0, 41, 44, 0, 41, 0, 39, 39, 0, 39, 36, 0, 39, 0]; // MIDI，0 = 休止
const ARP = [65, 68, 72, 68, 63, 67, 70, 67, 61, 65, 68, 65, 60, 63, 67, 70];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function tick() {
  const c = audio.ctx; if (!c || !audio.ready) return;
  if (nextT < c.currentTime - 0.05) nextT = c.currentTime + 0.05;
  while (nextT < c.currentTime + 0.25) {
    const when = nextT - c.currentTime, bar = Math.floor(step / 16) % 4, i = step % 16;
    const b = BASS[i]; if (b) T({ f: mtof(b - (bar === 3 ? 2 : 0)), type: 'triangle', d: S16 * 1.6, g: 0.16, bus: 'music', when: Math.max(0, when) });
    if (i % 2 === 0) T({ f: mtof(ARP[(i + bar * 4) % 16] + 12), type: 'sine', d: S16 * 1.2, g: 0.045, bus: 'music', when: Math.max(0, when) });
    if (i % 4 === 2) { const cc = audio.ctx, t = cc.currentTime + Math.max(0, when); const src = cc.createBufferSource(); src.buffer = audio.noise(); const f = cc.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const v = cc.createGain(); v.gain.setValueAtTime(0.03, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); src.connect(f); f.connect(v); v.connect(audio.music); src.start(t); src.stop(t + 0.06); }
    nextT += S16; step++;
  }
}
export function startBgm() {
  if (bgmOn) return; bgmOn = true;
  audio.onUnlock(c => { nextT = c.currentTime + 0.1; if (!timer) timer = setInterval(tick, 90); });
}
