// 声音：只用 sine / triangle + 滤波噪声。电机呜呜声（持续，随速度）、轮胎吱吱（打滑时）、塑料碰撞、落地"哒"、加速、超车、倒数、冲线、原创 BGM。
import { audio } from '../../kit/kit.js';

const last = {};
const gate = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };
function noiseHit({ f = 1200, q = 1, g = 0.3, d = 0.12, type = 'bandpass', when = 0 }) {
  const ctx = audio.ctx; if (!audio.ready) return;
  const t = ctx.currentTime + when, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), v = ctx.createGain();
  src.buffer = audio.noise(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(flt); flt.connect(v); v.connect(audio.sfx); src.start(t, Math.random()); src.stop(t + d + 0.05);
}
export const sfx = {
  wall() { if (!gate('wall', 140)) return; noiseHit({ f: 500, q: 0.8, g: 0.45, d: 0.12, type: 'lowpass' }); audio.tone({ f: 140, type: 'sine', d: 0.12, g: 0.3, glide: 80 }); },
  clack() { if (!gate('clack', 90)) return; noiseHit({ f: 2600, q: 3, g: 0.35, d: 0.06 }); audio.tone({ f: 900, type: 'triangle', d: 0.05, g: 0.15, glide: 600 }); },
  land() { if (!gate('land', 200)) return; noiseHit({ f: 900, q: 1.5, g: 0.5, d: 0.09 }); audio.tone({ f: 220, type: 'sine', d: 0.08, g: 0.35, glide: 120 }); },
  boost() { if (!gate('boost', 400)) return; audio.tone({ f: 300, type: 'triangle', d: 0.35, g: 0.18, glide: 900 }); noiseHit({ f: 1800, q: 0.7, g: 0.2, d: 0.35 }); },
  pass(up) { if (!gate('pass', 500)) return; audio.tone({ f: up ? 660 : 520, type: 'sine', d: 0.12, g: 0.2, glide: up ? 990 : 330 }); },
  beep(hi) { audio.tone({ f: hi ? 880 : 520, type: 'sine', d: hi ? 0.4 : 0.16, g: 0.3 }); audio.tone({ f: hi ? 1320 : 780, type: 'triangle', d: hi ? 0.3 : 0.12, g: 0.08 }); },
  splash() { if (!gate('splash', 400)) return; noiseHit({ f: 700, q: 0.6, g: 0.5, d: 0.5, type: 'lowpass' }); noiseHit({ f: 3000, q: 1, g: 0.2, d: 0.3, when: 0.05 }); },
  fall() { if (!gate('fall', 400)) return; audio.tone({ f: 600, type: 'sine', d: 0.5, g: 0.2, glide: 150 }); },
  finish(win) { const n = win ? [523, 659, 784, 1047] : [392, 349, 311, 262]; n.forEach((f, i) => { audio.tone({ f, type: 'triangle', d: 0.3, g: 0.22, when: i * 0.13 }); audio.tone({ f: f / 2, type: 'sine', d: 0.35, g: 0.15, when: i * 0.13 }); }); },
  tap() { audio.tone({ f: 700, type: 'sine', d: 0.06, g: 0.15 }); }
};

// 持续声：电机 + 轮胎吱吱；update(speed01, slip01, on)
let motor = null;
export function motorUpdate(v, slip, on) {
  const ctx = audio.ctx; if (!audio.ready) return;
  if (!motor) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o1.type = 'sine'; o2.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 1400; g.gain.value = 0;
    lfo.frequency.value = 22; lg.gain.value = 6; lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(audio.sfx); o1.start(); o2.start(); lfo.start();
    const ns = ctx.createBufferSource(); ns.buffer = audio.noise(); ns.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 4; const sg = ctx.createGain(); sg.gain.value = 0; ns.connect(bp); bp.connect(sg); sg.connect(audio.sfx); ns.start();
    motor = { o1, o2, g, lp, sg, bp };
  }
  const t = ctx.currentTime;
  motor.o1.frequency.setTargetAtTime(170 + v * 380, t, 0.08); motor.o2.frequency.setTargetAtTime(340 + v * 760, t, 0.08);
  motor.g.gain.setTargetAtTime(on ? 0.035 + v * 0.05 : 0, t, 0.08);
  motor.sg.gain.setTargetAtTime(on ? slip * 0.12 : 0, t, 0.05); motor.bp.frequency.setTargetAtTime(2000 + slip * 1400, t, 0.1);
}

// BGM：原创 4 小节循环（112 bpm）：triangle 低音 + sine 琶音 + 轻刷噪声
let bgmOn = false, bgmTimer = null, nextT = 0, step = 0;
const BPM = 112, SPB = 60 / BPM / 2; // 八分音符
const CH = [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]]; // Cmaj7 Fmaj7 Dm7 G7
const MEL = [12, 14, 16, 19, 16, 14, 12, 11, 9, 12, 16, 17, 16, 12, 9, 7, 14, 12, 9, 12, 14, 17, 14, 12, 11, 14, 19, 17, 14, 11, 7, 11];
export function startBgm() {
  if (bgmOn) return; bgmOn = true;
  audio.onUnlock(() => { nextT = audio.ctx.currentTime + 0.1; bgmTimer = setInterval(tick, 60); });
}
const hz = n => 261.63 * Math.pow(2, n / 12);
function tick() {
  const ctx = audio.ctx; if (!ctx || ctx.state !== 'running') return;
  while (nextT < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 4, b = step % 8, ch = CH[bar], when = nextT - ctx.currentTime;
    if (b === 0 || b === 4) audio.tone({ f: hz(ch[0] - 24), type: 'triangle', d: SPB * 3.5, g: 0.16, bus: 'music', when });
    audio.tone({ f: hz(ch[b % 4] - (b > 3 ? 0 : 12)), type: 'sine', d: SPB * 0.9, g: 0.05, bus: 'music', when });
    if (b % 2 === 0) audio.tone({ f: hz(MEL[step % 32]), type: 'triangle', d: SPB * 1.6, g: 0.045, bus: 'music', when });
    if (b % 2 === 1) { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); src.buffer = audio.noise(); f.type = 'highpass'; f.frequency.value = 7000; v.gain.setValueAtTime(0.03, nextT); v.gain.exponentialRampToValueAtTime(0.0001, nextT + 0.05); src.connect(f); f.connect(v); v.connect(audio.music); src.start(nextT, Math.random()); src.stop(nextT + 0.08); }
    nextT += SPB; step++;
  }
}
