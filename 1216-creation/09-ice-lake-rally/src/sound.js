// 声音：只用 sine / triangle + 滤波噪声。引擎、冰上吱吱、雪地闷响、冰裂、落水、旗门、风；原创低音量 BGM。
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, gap) => { const c = audio.ctx; if (!c || !audio.ready) return false; const t = c.currentTime; if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };
function noiseBurst({ type = 'lowpass', f = 800, f2 = null, q = 1, g = 0.3, a = 0.005, d = 0.2, when = 0 }) {
  const c = audio.ctx; const t = c.currentTime + when;
  const src = c.createBufferSource(); src.buffer = audio.noise(); src.loop = true;
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q; if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const v = c.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  src.connect(fl); fl.connect(v); v.connect(audio.sfx); src.start(t, Math.random()); src.stop(t + a + d + 0.05);
}

export const sfx = {
  gate() { if (!gate('gate', 0.15)) return; audio.tone({ f: 988, type: 'triangle', d: 0.18, g: 0.22 }); audio.tone({ f: 1480, type: 'sine', d: 0.3, g: 0.14, when: 0.06 }); },
  pole() { if (!gate('pole', 0.2)) return; audio.tone({ f: 420, type: 'triangle', d: 0.12, g: 0.18, glide: 300 }); noiseBurst({ type: 'bandpass', f: 1800, q: 3, g: 0.12, d: 0.08 }); },
  thud(k = 1) { if (!gate('thud', 0.16)) return; audio.tone({ f: 90, type: 'sine', d: 0.28, g: 0.35 * k, glide: 42 }); noiseBurst({ type: 'lowpass', f: 900, f2: 200, g: 0.35 * k, d: 0.3 }); },
  crack() { if (!gate('crack', 0.09)) return; noiseBurst({ type: 'highpass', f: 2500, g: 0.28, a: 0.001, d: 0.05 }); audio.tone({ f: 1100 + Math.random() * 500, type: 'triangle', d: 0.07, g: 0.12, glide: 260 }); },
  splash() { if (!gate('splash', 0.5)) return; noiseBurst({ type: 'lowpass', f: 2600, f2: 260, g: 0.5, a: 0.01, d: 0.8 }); audio.tone({ f: 140, type: 'sine', d: 0.5, g: 0.3, glide: 45 }); noiseBurst({ type: 'highpass', f: 3000, g: 0.25, a: 0.001, d: 0.1 }); },
  squeak() { if (!gate('squeak', 0.11)) return; const f = 1500 + Math.random() * 500; audio.tone({ f, type: 'sine', a: 0.01, d: 0.09, g: 0.05, glide: f * 1.12 }); },
  gust() { if (!gate('gust', 1)) return; noiseBurst({ type: 'bandpass', f: 380, f2: 900, q: 0.8, g: 0.22, a: 0.6, d: 1.4 }); },
  miss() { if (!gate('miss', 0.5)) return; audio.tone({ f: 330, type: 'triangle', d: 0.35, g: 0.25, glide: 160 }); audio.tone({ f: 247, type: 'triangle', d: 0.5, g: 0.2, glide: 120, when: 0.18 }); },
  finish() { if (!gate('finish', 0.5)) return; [523, 659, 784, 1047].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.4, g: 0.2, when: i * 0.09 })); },
  star(i) { audio.tone({ f: 880 * Math.pow(1.26, i), type: 'sine', d: 0.3, g: 0.18 }); },
  click() { if (!gate('click', 0.08)) return; audio.tone({ f: 660, type: 'triangle', d: 0.06, g: 0.15 }); },
  penalty() { if (!gate('pen', 0.3)) return; audio.tone({ f: 392, type: 'triangle', d: 0.15, g: 0.2 }); audio.tone({ f: 330, type: 'triangle', d: 0.2, g: 0.2, when: 0.12 }); }
};

// 持续音：引擎（两个振荡器 + 低通）、冰面摩擦（带通噪声）、雪地压实（低通噪声）、暴风雪风声
let loops = null;
function makeLoops() {
  const c = audio.ctx; if (!c) return null;
  const mk = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
  const eng = c.createGain(); eng.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  const o1 = mk('triangle', 60), o2 = mk('sine', 120), o2g = c.createGain(); o2g.gain.value = 0.5;
  o1.connect(lp); o2.connect(o2g); o2g.connect(lp); lp.connect(eng); eng.connect(audio.sfx);
  const nz = (type, f, q) => { const s = c.createBufferSource(); s.buffer = audio.noise(); s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(audio.sfx); s.start(); return { g, fl }; };
  return { eng, lp, o1, o2, ice: nz('bandpass', 3200, 1.5), snow: nz('lowpass', 500, 0.7), wind: nz('bandpass', 500, 0.6) };
}
export function loopsSet({ on, speed = 0, thr = 0, slip = 0, surf = 'ice', blizz = 0 }) {
  if (!audio.ready) return;
  if (!loops) loops = makeLoops(); if (!loops) return;
  const t = audio.ctx.currentTime, k = 0.08;
  const rpm = 55 + speed * 4.2 + thr * 18;
  loops.o1.frequency.setTargetAtTime(rpm, t, k); loops.o2.frequency.setTargetAtTime(rpm * 2.01, t, k);
  loops.lp.frequency.setTargetAtTime(380 + speed * 40 + thr * 300, t, k);
  loops.eng.gain.setTargetAtTime(on ? 0.08 + thr * 0.06 : 0, t, 0.1);
  loops.ice.g.gain.setTargetAtTime(on && surf === 'ice' ? Math.min(0.16, slip * 0.25) * Math.min(1, speed / 6) : 0, t, 0.06);
  loops.snow.g.gain.setTargetAtTime(on && surf !== 'ice' ? Math.min(0.22, speed / 60) : 0, t, 0.08);
  loops.wind.g.gain.setTargetAtTime(blizz * 0.12 + (on ? Math.min(0.04, speed / 600) : 0), t, 0.3);
  loops.wind.fl.frequency.setTargetAtTime(400 + Math.sin(t * 0.7) * 150 + speed * 10, t, 0.3);
}

// BGM：112 BPM，Dm–Bb–F–C，sine 低音 + triangle 琶音 + 滤波噪声沙锤
let bgmOn = false;
export function startBgm() {
  if (bgmOn) return; bgmOn = true;
  audio.onUnlock(c => {
    const step = 60 / 112 / 2; let next = c.currentTime + 0.1, n = 0;
    const roots = [146.83, 116.54, 174.61, 130.81]; const arp = [0, 7, 12, 15, 12, 7, 3, 7];
    setInterval(() => {
      if (!audio.ready) { next = c.currentTime + 0.1; return; }
      while (next < c.currentTime + 0.25) {
        const bar = Math.floor(n / 16) % 4, r = roots[bar], i = n % 16, w = next - c.currentTime;
        if (i % 4 === 0) audio.tone({ f: r / 2, type: 'sine', a: 0.01, d: 0.5, g: 0.11, bus: 'music', when: w });
        if (i % 2 === 0) audio.tone({ f: r * Math.pow(2, (bar === 0 || bar === 3 ? [0, 7, 12, 15, 12, 7, 3, 7] : [0, 7, 12, 16, 12, 7, 4, 7])[(i / 2) % 8] / 12) * 2, type: 'triangle', a: 0.005, d: 0.22, g: 0.035, bus: 'music', when: w });
        if (i % 2 === 1) { const s = c.createBufferSource(); s.buffer = audio.noise(); const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = c.createGain(); const t = next; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f); f.connect(g); g.connect(audio.music); s.start(t, Math.random()); s.stop(t + 0.07); }
        next += step; n++;
      }
    }, 90);
    void arp;
  });
}

// —— 漂移 / 加速 / 道具 / 冰脊 / 冰壁 ——
export const sfx2 = {
  boost() { if (!gate('boost', 0.3)) return; noiseBurst({ type: 'bandpass', f: 500, f2: 3200, q: 1.2, g: 0.4, a: 0.05, d: 0.7 }); audio.tone({ f: 180, type: 'sine', a: 0.02, d: 0.6, g: 0.25, glide: 520 }); audio.tone({ f: 360, type: 'triangle', a: 0.02, d: 0.4, g: 0.1, glide: 900 }); },
  deny() { if (!gate('deny', 0.25)) return; audio.tone({ f: 220, type: 'triangle', d: 0.12, g: 0.16 }); audio.tone({ f: 185, type: 'triangle', d: 0.14, g: 0.14, when: 0.08 }); },
  pickup(k) { if (!gate('pick', 0.12)) return; const base = { nitro: 660, studs: 523, plow: 392, time: 784 }[k] || 600; [1, 1.25, 1.5].forEach((m, i) => audio.tone({ f: base * m, type: i ? 'sine' : 'triangle', d: 0.22, g: 0.18, when: i * 0.06 })); noiseBurst({ type: 'highpass', f: 5000, g: 0.12, d: 0.15 }); },
  ridge() { if (!gate('ridge', 0.3)) return; audio.tone({ f: 70, type: 'sine', d: 0.4, g: 0.45, glide: 35 }); noiseBurst({ type: 'lowpass', f: 1400, f2: 180, g: 0.45, d: 0.4 }); noiseBurst({ type: 'highpass', f: 2600, g: 0.2, a: 0.001, d: 0.12 }); },
  jump() { if (!gate('jump', 0.4)) return; noiseBurst({ type: 'bandpass', f: 900, f2: 300, q: 0.8, g: 0.2, d: 0.35 }); },
  land() { if (!gate('land', 0.3)) return; audio.tone({ f: 85, type: 'sine', d: 0.3, g: 0.35, glide: 45 }); noiseBurst({ type: 'lowpass', f: 1200, f2: 200, g: 0.3, d: 0.25 }); },
  wall() { if (!gate('wall', 0.25)) return; noiseBurst({ type: 'highpass', f: 1800, g: 0.3, a: 0.001, d: 0.15 }); audio.tone({ f: 260, type: 'triangle', d: 0.15, g: 0.18, glide: 140 }); },
  smash() { if (!gate('smash', 0.15)) return; noiseBurst({ type: 'lowpass', f: 2200, f2: 300, g: 0.4, a: 0.003, d: 0.3 }); audio.tone({ f: 120, type: 'sine', d: 0.2, g: 0.25, glide: 60 }); }
};
let dLoop = null;
export function driftLoop(on, slip, boost) {
  if (!audio.ready) return; const c = audio.ctx;
  if (!dLoop) { const s = c.createBufferSource(); s.buffer = audio.noise(); s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 2.5; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(audio.sfx); s.start();
    const b = c.createBufferSource(); b.buffer = audio.noise(); b.loop = true; const bf = c.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 700; const bg = c.createGain(); bg.gain.value = 0; b.connect(bf); bf.connect(bg); bg.connect(audio.sfx); b.start(); dLoop = { g, f, bg }; }
  const t = c.currentTime;
  dLoop.g.gain.setTargetAtTime(on ? 0.05 + Math.min(0.1, slip * 0.12) : 0, t, 0.05); dLoop.f.frequency.setTargetAtTime(2000 + slip * 1500, t, 0.1);
  dLoop.bg.gain.setTargetAtTime(boost ? 0.16 : 0, t, 0.08);
}
