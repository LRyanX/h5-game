// Civilians: articulated cloth figures with readable prompts (outline, head beacon, HELP bubble,
// countdown arc, catch ring at flight altitude). Geometry/materials shared across all instances.
import * as THREE from 'three';
import { cloth, glow } from './textures.js';

let G = null;
function shared() {
  if (G) return G;
  const cl = cloth();
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  G = {
    leg: cap(0.075, 0.6), torso: cap(0.17, 0.34), arm: cap(0.058, 0.46), head: new THREE.SphereGeometry(0.12, 18, 14),
    hair: new THREE.SphereGeometry(0.128, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), shoe: new THREE.BoxGeometry(0.12, 0.07, 0.22), hand: new THREE.SphereGeometry(0.055, 10, 8),
    skin: new THREE.MeshStandardMaterial({ color: '#d9a07a', roughness: 0.6 }),
    shoeM: new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.7 }),
    outline: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.25), side: THREE.BackSide }),
    cl,
    clothCache: {},
    plane: new THREE.PlaneGeometry(1, 1),
    beacon: new THREE.MeshBasicMaterial({ map: ringTex(), color: new THREE.Color(1.6, 1.3, 0.3), transparent: true, depthWrite: false, depthTest: false }),
    bubble: new THREE.MeshBasicMaterial({ map: helpTex(), transparent: true, depthWrite: false, depthTest: false }),
    arcMat: new THREE.ShaderMaterial({
      uniforms: { p: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float p; varying vec2 vUv; void main(){ vec2 d=vUv-0.5; float r=length(d)*2.; if(r<0.68||r>1.0) discard;
        float a=atan(d.x,d.y)/6.28318+0.5; float on=step(1.0-p,a); vec3 c=mix(vec3(0.15,0.12,0.12), mix(vec3(1.0,0.75,0.1),vec3(1.0,0.12,0.08),p), on);
        gl_FragColor=vec4(c, on>0.5?1.0:0.55);
        #include <colorspace_fragment>
      }`
    }),
    catchRing: new THREE.MeshBasicMaterial({ map: ringTex(), color: new THREE.Color(0.5, 1.6, 2.2), transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }),
    line: new THREE.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
    lineG: new THREE.CylinderGeometry(0.03, 0.03, 1, 6, 1, true),
    phone: new THREE.SpriteMaterial({ map: glow(), color: '#e8f4ff', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
  };
  return G;
}
function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 12; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 22; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function helpTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = '#c4161c'; g.lineWidth = 8;
  g.beginPath(); g.roundRect(10, 8, 236, 86, 30); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(110, 92); g.lineTo(128, 122); g.lineTo(146, 92); g.closePath(); g.fill();
  g.fillStyle = '#c4161c'; g.font = '900 60px system-ui,-apple-system,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HELP!', 128, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function clothMat(col) {
  const s = shared();
  if (!s.clothCache[col]) s.clothCache[col] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92, bumpMap: s.cl, bumpScale: 0.6 });
  return s.clothCache[col];
}

const LOOKS = [['#e07a2e', '#2f4a6e', '#2a1d16'], ['#3f8fd0', '#3a3a40', '#6b4423'], ['#d64f7a', '#e8e0d0', '#1b1410'], ['#5aa05a', '#3b4d6b', '#c9a15a'], ['#f0c33c', '#2b3a55', '#3a2418'], ['#8e5ad0', '#2a2a2e', '#111']];

export class Citizen {
  constructor(i) {
    const s = shared(), look = LOOKS[i % LOOKS.length];
    this.group = new THREE.Group();
    const fig = this.fig = new THREE.Group(); this.group.add(fig); fig.scale.setScalar(1.12);
    const shirt = clothMat(look[0]), pants = clothMat(look[1]), hair = clothMat(look[2]);
    const mk = (geo, m, parent, x, y, z) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = true; parent.add(k); return k; };
    const ol = (src) => { const o = new THREE.Mesh(src.geometry, s.outline); o.scale.setScalar(1.18); src.add(o); this.outlines.push(o); };
    this.outlines = [];
    this.hips = new THREE.Group(); this.hips.position.y = 0.82; fig.add(this.hips);
    this.legs = [];
    for (const sd of [-1, 1]) {
      const p = new THREE.Group(); p.position.set(sd * 0.1, 0, 0); this.hips.add(p);
      const l = mk(s.leg, pants, p, 0, -0.38, 0); ol(l);
      mk(s.shoe, s.shoeM, p, 0, -0.78, 0.04);
      this.legs.push(p);
    }
    this.torso = new THREE.Group(); this.hips.add(this.torso);
    const t = mk(s.torso, shirt, this.torso, 0, 0.27, 0); t.scale.z = 0.72; ol(t);
    const hd = mk(s.head, s.skin, this.torso, 0, 0.72, 0); ol(hd);
    mk(s.hair, hair, this.torso, 0, 0.745, -0.01);
    this.arms = [];
    for (const sd of [-1, 1]) {
      const p = new THREE.Group(); p.position.set(sd * 0.23, 0.5, 0); this.torso.add(p);
      const a = mk(s.arm, shirt, p, 0, -0.25, 0); ol(a);
      mk(s.hand, s.skin, p, 0, -0.52, 0);
      this.arms.push(p);
    }
    // prompts (billboards; scaled by distance in update)
    const bill = (mat, order) => { const m = new THREE.Mesh(s.plane, mat); m.renderOrder = order; m.frustumCulled = false; this.group.add(m); return m; };
    this.beacon = bill(s.beacon, 20); this.bubble = bill(s.bubble, 22);
    this.arc = bill(new THREE.ShaderMaterial({ uniforms: { p: { value: 0 } }, vertexShader: s.arcMat.vertexShader, fragmentShader: s.arcMat.fragmentShader, transparent: true, depthWrite: false, depthTest: false }), 21);
    this.phone = new THREE.Sprite(s.phone); this.phone.scale.setScalar(0.8); this.phone.position.set(0.3, 1.6, 0.2); this.group.add(this.phone);
    // catch ring at flight altitude + guide line (world space, added to scene by owner)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.05, 48), s.catchRing); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 8;
    this.guide = new THREE.Mesh(s.lineG, s.line);
    this.state = 'wait'; this.t = 0; this.timer = 0; this.dur = 4; this.vy = 0; this.seed = Math.random() * 10;
  }
  setOutline(on) { for (const o of this.outlines) o.visible = on; }
  // anim + prompt layout. cam: camera, now: seconds
  update(dt, cam, now, reveal = true) {
    this.t += dt;
    const st = this.state, w = now * 1 + this.seed;
    const A = this.arms, L = this.legs;
    let bob = 0;
    this.fig.rotation.set(0, 0, 0); this.hips.position.y = 0.82; this.torso.rotation.set(0, 0, 0);
    for (const l of L) l.rotation.set(0, 0, 0);
    if (st === 'wait') {
      A[1].rotation.set(0, 0, 2.6 + Math.sin(w * 8) * 0.35); A[0].rotation.set(0, 0, -0.25);
    } else if (st === 'warn') {
      A[0].rotation.set(0, 0, -2.5 - Math.sin(w * 13) * 0.4); A[1].rotation.set(0, 0, 2.5 + Math.sin(w * 13) * 0.4);
      this.fig.rotation.z = Math.sin(w * 9) * 0.12; this.fig.rotation.x = 0.1 + Math.sin(w * 6) * 0.1;
    } else if (st === 'fall') {
      A[0].rotation.set(Math.sin(w * 15) * 0.6, 0, -2.4); A[1].rotation.set(-Math.sin(w * 15) * 0.6, 0, 2.4);
      L[0].rotation.x = Math.sin(w * 12) * 0.6; L[1].rotation.x = -Math.sin(w * 12) * 0.6;
      this.fig.rotation.x = 0.3;
    } else if (st === 'carried') {
      A[0].rotation.set(0, 0, -2.9); A[1].rotation.set(0, 0, 2.9); L[0].rotation.x = 0.3; L[1].rotation.x = -0.15;
    } else if (st === 'saved') {
      const j = Math.max(0, Math.sin(w * 5)); bob = j * 0.18;
      A[0].rotation.set(0, 0, -2.6 - Math.sin(w * 7) * 0.3); A[1].rotation.set(0, 0, 2.6 + Math.sin(w * 7 + 1) * 0.3);
    } else if (st === 'down') {
      this.hips.position.y = 0.2; L[0].rotation.x = -1.45; L[1].rotation.x = -1.35; this.torso.rotation.x = -0.25;
      A[0].rotation.set(0, 0, -0.5); A[1].rotation.set(0.4, 0, 0.5); this.torso.rotation.z = Math.sin(w * 2) * 0.08;
    }
    this.fig.position.y = bob;
    // prompts
    const showPrompt = reveal && (st === 'wait' || st === 'warn');
    const camPos = cam.position, gp = this.group.getWorldPosition(_v);
    const d = camPos.distanceTo(gp), k = Math.max(1, d * 0.045);
    this.beacon.visible = showPrompt || st === 'fall';
    this.beacon.position.set(0, 2.55 + k * 0.5, 0); this.beacon.scale.setScalar(k * (0.9 + Math.sin(now * 6) * 0.08));
    this.bubble.visible = showPrompt && (st === 'warn' || (this.t % 3) < 1.6);
    this.bubble.position.set(0, 2.6 + k * 1.5, 0); this.bubble.scale.set(k * 1.7, k * 0.85, 1);
    this.arc.visible = reveal && st === 'warn';
    this.arc.position.set(0, 2.55 + k * 0.5, 0); this.arc.scale.setScalar(k * 1.55);
    this.arc.material.uniforms.p.value = Math.min(1, this.timer / this.dur);
    this.group.getWorldQuaternion(_q).invert().multiply(cam.quaternion); // billboard in the group's local frame
    this.beacon.quaternion.copy(_q); this.bubble.quaternion.copy(_q); this.arc.quaternion.copy(_q);
    this.setOutline(showPrompt || st === 'fall');
    this.phone.visible = !!this.night && (st === 'wait' || st === 'warn') && ((now * 2 + this.seed) % 1.6) < 0.45;
    this.group.visible = reveal || st === 'carried' || st === 'saved' || st === 'down' || st === 'fall' || st === 'warn';
  }
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
