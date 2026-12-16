// 第8期公共技术底座：只管渲染/音频/循环这些"技术底线"，不含任何美术、镜头、UI 模板。
// 用法：import { makeRenderer, startLoop, audio } from '../../kit/kit.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 渲染：抗锯齿常开，像素比 2–3（平台要求），尺寸跟随容器。
export function makeRenderer(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', ...opts });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const fit = () => {
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    for (const f of listeners) f(w, h);
  };
  const listeners = [];
  renderer.onFit = f => { listeners.push(f); f(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight); };
  addEventListener('resize', fit);
  fit();
  return renderer;
}

// 主循环：dt 限制在 1/20 秒内；页面切后台自动暂停。
export function startLoop(fn) {
  let last = performance.now(), running = true;
  const tick = now => {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (running) fn(dt, now / 1000);
    requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });
  requestAnimationFrame(tick);
}

// 音频：首次手势后解锁；音乐/音效两条总线都进压缩器；切后台暂停；带静音开关。
// 只建议用 sine / triangle 合成，或自己的采样；每种音效自己做限频。
export const audio = (() => {
  let ctx = null, master, music, sfx, muted = false;
  const unlockers = [];
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.8;
    music = ctx.createGain(); music.gain.value = 0.45;
    sfx = ctx.createGain(); sfx.gain.value = 0.9;
    music.connect(comp); sfx.connect(comp); comp.connect(master); master.connect(ctx.destination);
    for (const f of unlockers) f(ctx);
  }
  const unlock = () => { init(); if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume(); };
  ['pointerdown', 'touchstart', 'keydown'].forEach(e => addEventListener(e, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!ctx) return; document.hidden ? ctx.suspend() : (!muted && ctx.resume()); });
  return {
    get ctx() { return ctx; }, get music() { return music; }, get sfx() { return sfx; },
    get ready() { return !!ctx && ctx.state === 'running'; },
    onUnlock(f) { ctx ? f(ctx) : unlockers.push(f); },
    get muted() { return muted; },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03); },
    // 一个简单的包络音：tone({f:440, type:'sine', a:0.005, d:0.2, g:0.3, bus:'sfx', glide:660})
    tone({ f = 440, type = 'sine', a = 0.005, d = 0.2, g = 0.3, bus = 'sfx', glide = null, when = 0, detune = 0 } = {}) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + when, o = ctx.createOscillator(), v = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
      if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
      o.connect(v); v.connect(bus === 'music' ? music : sfx); o.start(t); o.stop(t + a + d + 0.05);
    },
    // 共享噪声 buffer（滤波后做摩擦、雪、布料等质感声）
    noise() {
      if (!ctx) return null;
      if (!this._nb) { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this._nb = b; }
      return this._nb;
    }
  };
})();

// ===== 质感（第十五期新增）=====
// 环境反射：金属、车漆、清漆层都靠它才有"质感"。intensity 0.6–1.2 常用；背景另设，不会显示这个房间。
export function studioEnv(renderer, scene, { intensity = 0.9, blur = 0.04 } = {}) {
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(new RoomEnvironment(), blur).texture;
  pm.dispose();
  scene.environment = tex; scene.environmentIntensity = intensity;
  return tex;
}
// 竖向渐变天空：skyGradient(['#9fd3ff', '#ffe9c7'])，可传 3 个以上色标（从上到下）。
export function skyGradient(stops) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// 接触阴影贴片（贴地的柔和黑影，补实时阴影的"落地感"）。共享纹理，放在物体脚下：mesh.position.y = 0.01。
let _csTex = null;
export function contactShadow(w = 1, d = w, opacity = 0.45) {
  if (!_csTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _csTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: _csTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m;
}

// 小工具
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
