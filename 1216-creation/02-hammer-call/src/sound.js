// 声音：只用 sine / triangle + 滤波噪声。每种音效限频；持续声（飞行嗡鸣、召回电流）随状态启停。
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, gap) => { const t = performance.now(); if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };

function noise({ dur = 0.3, g = 0.3, type = 'bandpass', f = 1200, f2 = null, q = 1, a = 0.005, bus = 'sfx', when = 0 }) {
  const ctx = audio.ctx; if (!audio.ready) return;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(); src.buffer = audio.noise();
  src.loop = true; src.loopStart = Math.random();
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const v = ctx.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(v); v.connect(bus === 'music' ? audio.music : audio.sfx);
  src.start(t, Math.random()); src.stop(t + dur + 0.05);
}

export const sfx = {
  throw() { if (!gate('throw', 120)) return; noise({ dur: 0.35, g: 0.35, f: 400, f2: 2400, q: 0.8 }); audio.tone({ f: 180, glide: 90, type: 'triangle', d: 0.25, g: 0.18 }); },
  shatter(big = false) {
    if (!gate('shatter', 45)) return;
    noise({ dur: big ? 0.6 : 0.4, g: 0.45, f: 3200, f2: 1400, q: 0.7 });
    noise({ dur: 0.2, g: 0.3, type: 'lowpass', f: 500, q: 0.5 });
    for (let i = 0; i < 4; i++) audio.tone({ f: 1800 + Math.random() * 2200, type: 'sine', d: 0.15 + Math.random() * 0.2, g: 0.06, when: i * 0.03 });
    audio.tone({ f: big ? 70 : 110, glide: 45, type: 'sine', d: 0.25, g: 0.35 });
  },
  clang() { if (!gate('clang', 90)) return; [620, 931, 1410].forEach((f, i) => audio.tone({ f, type: 'sine', d: 0.5 - i * 0.1, g: 0.12 })); noise({ dur: 0.08, g: 0.25, f: 4000, q: 1 }); },
  pillar() { if (!gate('pillar', 120)) return; audio.tone({ f: 140, glide: 70, type: 'sine', d: 0.3, g: 0.35 }); noise({ dur: 0.25, g: 0.3, f: 2400, q: 1 }); },
  land() { if (!gate('land', 120)) return; audio.tone({ f: 90, glide: 40, type: 'sine', d: 0.3, g: 0.4 }); noise({ dur: 0.18, g: 0.2, type: 'lowpass', f: 800 }); },
  catch() { if (!gate('catch', 150)) return; audio.tone({ f: 220, glide: 160, type: 'triangle', d: 0.15, g: 0.25 }); noise({ dur: 0.08, g: 0.2, type: 'lowpass', f: 1200 }); },
  thunder() {
    if (!gate('thunder', 900)) return;
    noise({ dur: 0.12, g: 0.5, type: 'highpass', f: 2500, q: 0.5 });
    noise({ dur: 1.6, g: 0.4, type: 'lowpass', f: 300, f2: 80, q: 0.6, a: 0.02 });
    audio.tone({ f: 60, glide: 35, type: 'sine', d: 1.0, g: 0.3 });
  },
  charge() { if (!gate('charge', 80)) return; audio.tone({ f: 880, glide: 1320, type: 'sine', d: 0.12, g: 0.08 }); },
  ready() { if (!gate('ready', 500)) return; [660, 990, 1320].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.25, g: 0.1, when: i * 0.07 })); noise({ dur: 0.3, g: 0.15, type: 'highpass', f: 3000 }); },
  aim() { if (!gate('aim', 200)) return; audio.tone({ f: 520, type: 'sine', d: 0.06, g: 0.05 }); },
  step() { if (!gate('step', 260)) return; noise({ dur: 0.07, g: 0.08, type: 'lowpass', f: 600 }); },
  clear() { if (!gate('clear', 800)) return; [392, 494, 587, 784].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.5, g: 0.13, when: i * 0.1 })); },
  fail() { if (!gate('fail', 800)) return; [330, 262, 196].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.5, g: 0.13, when: i * 0.16 })); },
  win() { if (!gate('win', 800)) return; [392, 494, 587, 784, 988].forEach((f, i) => audio.tone({ f, type: 'triangle', d: 0.7, g: 0.13, when: i * 0.12 })); }
};

// 持续声：锤子飞行嗡鸣（去程）与召回电流（回程渐强）
let hum = null;
export function humStart(kind) {
  humStop();
  if (!audio.ready) return;
  const ctx = audio.ctx, t = ctx.currentTime;
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), v = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'triangle'; o2.type = 'sine';
  o.frequency.value = kind === 'back' ? 110 : 85; o2.frequency.value = kind === 'back' ? 223 : 171;
  lfo.frequency.value = kind === 'back' ? 22 : 9; lg.gain.value = kind === 'back' ? 0.05 : 0.04;
  lfo.connect(lg); lg.connect(v.gain);
  v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(kind === 'back' ? 0.06 : 0.09, t + 0.08);
  o.connect(v); o2.connect(v); v.connect(audio.sfx);
  // 电流噼啪（回程）
  let src = null, nf = null, ng = null;
  if (kind === 'back') {
    src = ctx.createBufferSource(); src.buffer = audio.noise(); src.loop = true;
    nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 3500; nf.Q.value = 2;
    ng = ctx.createGain(); ng.gain.value = 0.03; src.connect(nf); nf.connect(ng); ng.connect(audio.sfx); src.start();
  }
  o.start(); o2.start(); lfo.start();
  hum = { o, o2, v, lfo, src, ng, kind };
}
// k: 0..1 进度/速度，召回时音高与音量随之上升
export function humSet(k) {
  if (!hum || !audio.ready) return;
  const t = audio.ctx.currentTime;
  if (hum.kind === 'back') {
    hum.o.frequency.setTargetAtTime(110 + k * 260, t, 0.05); hum.o2.frequency.setTargetAtTime(223 + k * 520, t, 0.05);
    hum.v.gain.setTargetAtTime(0.06 + k * 0.1, t, 0.05); if (hum.ng) hum.ng.gain.setTargetAtTime(0.03 + k * 0.08, t, 0.05);
  } else {
    hum.lfo.frequency.setTargetAtTime(9 + k * 6, t, 0.05);
  }
}
export function humStop() {
  if (!hum) return;
  const h = hum; hum = null;
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  h.v.gain.cancelScheduledValues(t); h.v.gain.setTargetAtTime(0.0001, t, 0.03);
  if (h.ng) h.ng.gain.setTargetAtTime(0.0001, t, 0.03);
  setTimeout(() => { try { h.o.stop(); h.o2.stop(); h.lfo.stop(); h.src && h.src.stop(); } catch (e) {} }, 200);
}

// 原创循环 BGM：D 小调，低音三角 + 正弦琶音 + 柔和噪声风声；音量低于音效
let bgmOn = false;
export function startBgm() {
  if (bgmOn) return; bgmOn = true;
  audio.onUnlock(ctx => {
    const bass = [146.8, 146.8, 116.5, 130.8]; // D D Bb C
    const arp = [[293.7, 349.2, 440, 587.3], [293.7, 349.2, 440, 523.3], [233.1, 293.7, 349.2, 466.2], [261.6, 329.6, 392, 523.3]];
    const beat = 0.42; let bar = 0, next = ctx.currentTime + 0.2;
    const tick = () => {
      if (!audio.ctx) return;
      while (next < ctx.currentTime + 0.6) {
        const b = bar % 4;
        audio.tone({ f: bass[b] / 2, type: 'triangle', a: 0.05, d: beat * 3.6, g: 0.16, bus: 'music', when: next - ctx.currentTime });
        for (let i = 0; i < 8; i++) {
          const f = arp[b][[0, 1, 2, 3, 2, 1, 2, 3][i]];
          audio.tone({ f, type: 'sine', a: 0.01, d: beat * 0.9, g: i % 4 === 0 ? 0.07 : 0.045, bus: 'music', when: next - ctx.currentTime + i * beat / 2 });
        }
        if (b === 0) noise({ dur: beat * 6, g: 0.025, type: 'lowpass', f: 500, f2: 900, a: 1.2, bus: 'music', when: next - ctx.currentTime });
        next += beat * 4; bar++;
      }
    };
    setInterval(tick, 200);
  });
}
