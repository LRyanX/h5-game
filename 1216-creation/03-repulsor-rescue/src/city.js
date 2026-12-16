// Dusk city plaza: sky dome, glass curtain-wall towers, paving, scaffold, rooftop safe pad, props.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { facade, paving, concrete, woodGrain, cloth, skylineWin, glow, flameGrad, rnd } from './textures.js';

export const SUN_DIR = new THREE.Vector3(-0.72, 0.36, 0.5).normalize();

export function skyDome(radius = 900) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      cZen: { value: new THREE.Color('#1c2458') }, cHigh: { value: new THREE.Color('#4a4486') },
      cMid: { value: new THREE.Color('#c86a86') }, cHor: { value: new THREE.Color('#ffb784') },
      cGround: { value: new THREE.Color('#2a2130') }, sunDir: { value: SUN_DIR }, sunCol: { value: new THREE.Color('#ffa060') }
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix*vec4(position,0.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 cZen,cHigh,cMid,cHor,cGround,sunDir,sunCol; varying vec3 vDir;
      void main(){ vec3 d=normalize(vDir); float h=d.y; vec3 col;
        if(h>0.){ col=mix(cHor,cMid,smoothstep(0.,0.12,h)); col=mix(col,cHigh,smoothstep(0.1,0.35,h)); col=mix(col,cZen,smoothstep(0.3,0.95,h)); }
        else { col=mix(cHor*0.7,cGround,smoothstep(0.,0.12,-h)); }
        float s=max(dot(d,sunDir),0.);
        if(h>0.){ float az=atan(d.z,d.x); float band=sin(h*38.+sin(az*3.)*1.6)*0.5+0.5; band*=sin(az*7.+h*20.)*0.5+0.5;
          float cl=smoothstep(0.55,0.95,band)*smoothstep(0.02,0.08,h)*(1.-smoothstep(0.25,0.5,h));
          vec3 cc=mix(vec3(0.55,0.32,0.45),vec3(1.0,0.62,0.42),pow(s,2.)); col=mix(col,cc*1.2,cl*0.6); }
        col += sunCol*(pow(s,6.)*0.45+pow(s,60.)*0.9) + vec3(1.,0.85,0.6)*smoothstep(0.9994,0.9997,s)*5.;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat); m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

// Box with UVs in world units / tile size so the facade texture repeats at real scale.
function facadeBox(w, h, d, tw = 22, th = 36) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [a, b] = dims[f];
    uv.setXY(i, uv.getX(i) * a / (f === 2 || f === 3 ? 10 : tw), uv.getY(i) * b / (f === 2 || f === 3 ? 10 : th));
  }
  return g;
}

const V3 = THREE.Vector3;
const DAY = { cZen: '#1c2458', cHigh: '#4a4486', cMid: '#c86a86', cHor: '#ffb784', cGround: '#2a2130', sunCol: '#ffa060' };
const NIGHT = { cZen: '#03050f', cHigh: '#0a0f26', cMid: '#1a1d3c', cHor: '#3b3456', cGround: '#0b0a12', sunCol: '#202848' };

// ---------- world: everything that persists across missions ----------
export function buildWorld(scene, renderer) {
  const W = { scene };
  const aniso = renderer.capabilities.getMaxAnisotropy();
  W.sky = skyDome(); scene.add(W.sky);
  const winT = skylineWin();
  W.skylineMat = new THREE.MeshLambertMaterial({ color: '#8a7a92', emissive: '#ffffff', emissiveMap: winT, emissiveIntensity: 0.45 });
  const skyGeo = new THREE.BoxGeometry(1, 1, 1);
  const N = 70, inst = new THREE.InstancedMesh(skyGeo, W.skylineMat, N), mm = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2 + rnd() * 0.05, r = 200 + rnd() * 160, h = 40 + rnd() * 140;
    mm.compose(new V3(Math.cos(a) * r, h / 2, Math.sin(a) * r), q.setFromAxisAngle(new V3(0, 1, 0), -a), new V3(18 + rnd() * 22, h, 18 + rnd() * 22));
    inst.setMatrixAt(i, mm);
  }
  scene.add(inst);
  const pav = paving(); pav.repeat.set(300 / 9, 300 / 9); pav.anisotropy = aniso;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: '#b3a394', map: pav, bumpMap: pav, bumpScale: 0.8, roughness: 0.84, metalness: 0, envMapIntensity: 0.35 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const asph = concrete('#3c3a3c'); asph.repeat.set(40, 40);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ map: asph, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.y = -0.02; road.receiveShadow = true; scene.add(road);

  W.granite = new THREE.MeshPhysicalMaterial({ color: '#5a524e', roughness: 0.18, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.1 });
  W.facade = {};
  W.roof = new THREE.MeshStandardMaterial({ map: concrete('#7d7a78'), roughness: 0.92 });
  for (const kind of ['glass', 'bronze', 'stone', 'teal']) {
    const f = facade(kind);
    for (const t of [f.map, f.orm, f.emis]) t.anisotropy = aniso;
    W.facade[kind] = new THREE.MeshPhysicalMaterial({
      map: f.map, roughness: 1, metalness: 1, roughnessMap: f.orm, metalnessMap: f.orm,
      emissive: '#ffd8a0', emissiveMap: f.emis, emissiveIntensity: kind === 'stone' ? 0.9 : 0.7,
      clearcoat: kind === 'stone' ? 0 : 1, clearcoatRoughness: 0.03, envMapIntensity: kind === 'stone' ? 1.0 : 1.35
    });
  }
  W.cap = new THREE.MeshPhysicalMaterial({ color: '#7e7872', roughness: 0.5, metalness: 0.4, envMapIntensity: 0.6 });
  W.fin = new THREE.MeshPhysicalMaterial({ color: '#4a4e56', roughness: 0.35, metalness: 0.9, clearcoat: 0.5 });
  W.steel = new THREE.MeshPhysicalMaterial({ color: '#9aa0a6', metalness: 0.85, roughness: 0.38, clearcoat: 0.2 });
  W.craneY = new THREE.MeshPhysicalMaterial({ color: '#e8b021', metalness: 0.5, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  W.plank = new THREE.MeshStandardMaterial({ map: woodGrain(), roughness: 0.82, metalness: 0 });
  W.stone = new THREE.MeshStandardMaterial({ map: concrete('#857a6e'), roughness: 0.8, envMapIntensity: 0.4 });
  W.concrete = new THREE.MeshStandardMaterial({ map: concrete('#9a958e'), roughness: 0.9 });
  W.dirt = new THREE.MeshStandardMaterial({ map: concrete('#7a6a58'), roughness: 0.97, envMapIntensity: 0.2 });
  W.dirt.map.repeat.set(8, 8);
  W.lampPole = new THREE.MeshPhysicalMaterial({ color: '#23262b', metalness: 0.8, roughness: 0.4, clearcoat: 0.5 });
  W.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.9) });
  W.lampGlow = new THREE.SpriteMaterial({ map: glow(), color: '#ffc27a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
  W.leaf = new THREE.MeshStandardMaterial({ color: '#4d7a3c', roughness: 0.85 });
  W.planter = new THREE.MeshStandardMaterial({ map: concrete('#8f877e'), roughness: 0.85 });
  W.bark = new THREE.MeshStandardMaterial({ color: '#4a3a2e', roughness: 0.95 });
  W.net = new THREE.MeshStandardMaterial({ color: '#2f6b4a', roughness: 0.95, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  W.water = new THREE.MeshPhysicalMaterial({ color: '#1d3340', roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.92 });
  W.padM = new THREE.MeshStandardMaterial({ color: '#2b3a33', roughness: 0.7 });
  W.padRing = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 0.9) });
  const beamTex = flameGrad(); beamTex.flipY = false; // bright at the roof, fading upward
  W.beam = new THREE.MeshBasicMaterial({ color: '#36e07a', map: beamTex, transparent: true, opacity: 0.75, fog: false, depthWrite: false, side: THREE.DoubleSide });
  W.neon = [new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.5, 1.2) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 2.2) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 0.3) })];
  W.signBox = new THREE.MeshPhysicalMaterial({ color: '#2a2d33', metalness: 0.7, roughness: 0.45, clearcoat: 0.4 });
  W.acM = new THREE.MeshStandardMaterial({ color: '#b9bcbf', metalness: 0.5, roughness: 0.55 });
  W.clothT = cloth();

  // reflection env for glass: dusk sky + skyline, captured once
  const refl = new THREE.Scene();
  refl.add(skyDome(400));
  const inst2 = new THREE.InstancedMesh(skyGeo, new THREE.MeshBasicMaterial({ color: '#6a5470' }), N);
  const sv = new V3(), sq = new THREE.Quaternion(), ss = new V3();
  for (let i = 0; i < N; i++) { inst.getMatrixAt(i, mm); mm.decompose(sv, sq, ss); ss.y *= 0.35; sv.y = ss.y / 2; mm.compose(sv, sq, ss); inst2.setMatrixAt(i, mm); }
  refl.add(inst2);
  const gT = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ color: '#5a4a50' })); gT.rotation.x = -Math.PI / 2; refl.add(gT);
  const pm = new THREE.PMREMGenerator(renderer);
  W.envTex = pm.fromScene(refl, 0, 1, 1200, { size: 256, position: new V3(0, 30, 0) }).texture;
  pm.dispose();
  for (const m of [...Object.values(W.facade), W.water, W.granite]) { m.envMap = W.envTex; m.needsUpdate = true; }

  W.setNight = (n) => {
    const P = n ? NIGHT : DAY, u = W.sky.material.uniforms;
    for (const k of Object.keys(P)) u[k].value.set(P[k]);
    for (const k of ['glass', 'bronze', 'teal']) { W.facade[k].envMapIntensity = n ? 0.35 : 1.35; W.facade[k].emissiveIntensity = n ? 1.3 : 0.7; }
    W.facade.stone.envMapIntensity = n ? 0.3 : 1.0; W.facade.stone.emissiveIntensity = n ? 1.5 : 0.9;
    W.skylineMat.color.set(n ? '#1e1c2c' : '#8a7a92'); W.skylineMat.emissiveIntensity = n ? 0.9 : 0.45;
    W.beam.opacity = n ? 0.9 : 0.75;
  };
  return W;
}

// ---------- mission sites (rebuilt per mission, fully disposed) ----------
export function buildSite(W, kind, opt = {}) {
  const group = new THREE.Group(); W.scene.add(group);
  const S = { kind, group, colliders: [], ledges: [], lamps: [], obstacles: [] };
  const add = (geo, mat, x, y, z, parent = group, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

  function tower(x, z, w, d, h, kind, o = {}) {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    const fm = W.facade[kind];
    add(facadeBox(w, h, d), [fm, fm, W.roof, W.roof, fm, fm], 0, h / 2, 0, g);
    add(new RoundedBoxGeometry(w + 0.8, 4.2, d + 0.8, 2, 0.15), W.granite, 0, 2.1, 0, g);
    add(new RoundedBoxGeometry(w + 0.5, 1.1, d + 0.5, 2, 0.12), W.cap, 0, h + 0.3, 0, g);
    let top = h;
    if (o.setback) {
      const [sw, sd, sh] = o.setback;
      add(facadeBox(sw, sh, sd), [fm, fm, W.roof, W.roof, fm, fm], 0, h + sh / 2, 0, g);
      add(new RoundedBoxGeometry(sw + 0.4, 0.9, sd + 0.4, 2, 0.1), W.cap, 0, h + sh + 0.3, 0, g, false);
      add(new THREE.CylinderGeometry(0.15, 0.4, 14, 10), W.cap, 0, h + sh + 7, 0, g, false);
      top = h + sh;
    }
    if (kind !== 'stone') for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.5, h - 4, 0.5), W.fin, sx * w / 2, h / 2 + 2, sz * d / 2, g);
    S.colliders.push({ minX: x - w / 2 - 0.4, maxX: x + w / 2 + 0.4, minZ: z - d / 2 - 0.4, maxZ: z + d / 2 + 0.4, minY: -1, maxY: top + 1.2 });
    return g;
  }
  // balcony slab sticking out of a facade; returns the citizen standing spot
  function balcony(x, y, z, nx, nz) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(nx, nz); group.add(g);
    add(new RoundedBoxGeometry(3.2, 0.22, 2.4, 2, 0.06), W.concrete, 0, 0, 1.2, g);
    add(new THREE.BoxGeometry(3.2, 0.06, 0.06), W.steel, 0, 1.0, 2.35, g, false);
    for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(0.04, 1.0, 0.04), W.steel, i * 0.5, 0.5, 2.35, g, false);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.06, 2.4), W.steel, sx * 1.58, 1.0, 1.2, g, false);
    S.ledges.push({ x: x + nx * 1.5, y: y + 0.11, z: z + nz * 1.5, nx, nz });
  }
  // scaffold against a facade; local +x is outward (normal), planks run along local z
  function scaffold(x, z, rotY, levels, standZ) {
    const sc = new THREE.Group(); sc.position.set(x, 0, z); sc.rotation.y = rotY; group.add(sc);
    const poleG = new THREE.CylinderGeometry(0.07, 0.07, 1, 8), plankG = new RoundedBoxGeometry(2.0, 0.08, 9.6, 2, 0.02);
    const top = levels[levels.length - 1];
    for (const zz of [-4.6, -1.5, 1.5, 4.6]) for (const xx of [0.3, 1.9]) { const p = add(poleG, W.steel, xx, (top + 1.4) / 2, zz, sc); p.scale.y = top + 1.4; }
    for (const y of levels) {
      add(plankG, W.plank, 1.1, y, 0, sc);
      const r = add(poleG, W.steel, 1.95, y + 1.0, 0, sc, false); r.scale.y = 9.4; r.rotation.x = Math.PI / 2;
      for (const xx of [0.3, 1.9]) { const b = add(poleG, W.steel, xx, y - 0.05, 0, sc, false); b.scale.y = 9.3; b.rotation.x = Math.PI / 2; }
    }
    for (let i = 0; i < levels.length - 1; i++) { const b = add(poleG, W.steel, 1.95, (levels[i] + levels[i + 1]) / 2, 0, sc, false); b.scale.y = 4.9; b.rotation.x = 0.88 * (i % 2 ? 1 : -1); }
    const net = add(new THREE.PlaneGeometry(9.6, 2.2), W.net, 2.0, levels[1] - 2, 0, sc, false); net.rotation.y = Math.PI / 2;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    { // axis-aligned collider around the scaffold body (rotY is a multiple of 90 deg)
      const pts = [[0, -4.8], [2.1, -4.8], [0, 4.8], [2.1, 4.8]].map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c]);
      S.colliders.push({ minX: Math.min(...pts.map(p => p[0])), maxX: Math.max(...pts.map(p => p[0])), minZ: Math.min(...pts.map(p => p[1])), maxZ: Math.max(...pts.map(p => p[1])), minY: 0, maxY: top + 1.4, seeThrough: true });
    }
    for (const [lvl, lz] of standZ) { const lx = 1.45, y = levels[lvl]; S.ledges.push({ x: x + lx * c + lz * s, y: y + 0.05, z: z - lx * s + lz * c, nx: c, nz: -s }); }
  }
  function pad(x, y, z) {
    const p = new THREE.Group(); p.position.set(x, y + 0.01, z); group.add(p);
    add(new THREE.CylinderGeometry(4.2, 4.2, 0.12, 48), W.padM, 0, 0.06, 0, p, false);
    const ring = add(new THREE.TorusGeometry(3.6, 0.12, 8, 64), W.padRing, 0, 0.16, 0, p, false); ring.rotation.x = Math.PI / 2;
    const h = add(new THREE.RingGeometry(1.0, 1.25, 4, 1), W.padRing, 0, 0.14, 0, p, false); h.rotation.x = -Math.PI / 2; h.rotation.z = Math.PI / 4;
    add(new THREE.CylinderGeometry(3.5, 3.5, 30, 40, 1, true), W.beam, 0, 15, 0, p, false);
    S.pad = { x, y, z, r: 4.2, group: p };
  }
  function lamps(list) {
    for (const [x, z, dir] of list) {
      const l = new THREE.Group(); l.position.set(x, 0, z); group.add(l);
      add(new THREE.CylinderGeometry(0.09, 0.14, 6, 12), W.lampPole, 0, 3, 0, l);
      add(new RoundedBoxGeometry(1.4, 0.12, 0.2, 2, 0.04), W.lampPole, dir * 0.6, 6, 0, l, false);
      add(new RoundedBoxGeometry(0.7, 0.16, 0.38, 2, 0.06), W.lampPole, dir * 1.2, 5.95, 0, l, false);
      const b = add(new THREE.PlaneGeometry(0.55, 0.26), W.bulb, dir * 1.2, 5.86, 0, l, false); b.rotation.x = Math.PI / 2;
      const s = new THREE.Sprite(W.lampGlow); s.scale.set(2.2, 2.2, 1); s.position.set(dir * 1.2, 5.7, 0); l.add(s);
      S.lamps.push(new V3(x + dir * 1.2, 5.5, z));
    }
  }
  const canG = new THREE.SphereGeometry(1.2, 18, 12);
  { const p = canG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getX(i) * 5.1) * Math.cos(p.getZ(i) * 4.3) + Math.sin(p.getY(i) * 6.7)) * 0.06; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } canG.computeVertexNormals(); }
  function tree(x, z) {
    add(new THREE.CylinderGeometry(1.2, 1.2, 0.35, 20), W.planter, x, 0.17, z, group, false);
    add(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 8), W.bark, x, 1.8, z);
    for (let k = 0; k < 3; k++) { const c = add(canG, W.leaf, x + (rnd() - 0.5) * 1.1, 3.9 + k * 0.55, z + (rnd() - 0.5) * 1.1); const sz = 0.85 + rnd() * 0.3; c.scale.set(sz, sz * 0.82, sz); }
  }
  function planterBench(x, z) {
    add(new RoundedBoxGeometry(3.2, 0.9, 3.2, 2, 0.12), W.planter, x, 0.45, z);
    for (let k = 0; k < 3; k++) { const s = add(canG, W.leaf, x + (rnd() - 0.5) * 1.3, 1.25 + rnd() * 0.25, z + (rnd() - 0.5) * 1.3); s.scale.setScalar(0.62 + rnd() * 0.2); }
    const bx = x + (x < 0 ? 2.6 : -2.6);
    add(new RoundedBoxGeometry(0.6, 0.1, 2.6, 2, 0.03), W.plank, bx, 0.48, z);
    add(new RoundedBoxGeometry(0.08, 0.5, 2.6, 2, 0.02), W.plank, bx + (x < 0 ? 0.28 : -0.28), 0.78, z);
    for (const zz of [-1.1, 1.1]) add(new RoundedBoxGeometry(0.5, 0.46, 0.08, 2, 0.02), W.lampPole, bx, 0.23, z + zz, group, false);
  }
  function fountain(x, z) {
    const f = new THREE.Group(); f.position.set(x, 0, z); group.add(f);
    add(new THREE.LatheGeometry([[6.2, 0], [6.4, 0.1], [6.4, 0.75], [6.0, 0.85], [5.8, 0.8], [5.8, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 64), W.stone, 0, 0, 0, f);
    const w = add(new THREE.CircleGeometry(5.85, 64), W.water, 0, 0.6, 0, f, false); w.rotation.x = -Math.PI / 2;
    add(new THREE.LatheGeometry([[1.2, 0], [1.0, 0.5], [0.5, 1.6], [0.45, 2.4], [1.6, 2.6], [1.7, 2.8], [0.3, 2.9], [0.25, 3.6], [0.6, 3.8], [0, 3.9]].map(([r, y]) => new THREE.Vector2(r, y)), 40), W.stone, 0, 0, 0, f);
    for (const [a, b] of [[9.6, 10.2], [14.5, 15]]) { const r = add(new THREE.RingGeometry(a, b, 96), W.granite, 0, 0.012, 0, f, false); r.rotation.x = -Math.PI / 2; }
  }
  function sign(x, z, fromSide, yMid, len, i) {
    // jutting neon sign / AC block: an obstacle in the flight lane
    const g = new THREE.Group(); g.position.set(x, yMid, z); group.add(g);
    const dir = -fromSide; // extends toward the lane centre
    add(new RoundedBoxGeometry(len, 3.0, 0.7, 3, 0.12), W.signBox, dir * len / 2, 0, 0, g);
    for (const sz of [-1, 1]) { const n = add(new THREE.BoxGeometry(len - 0.6, 2.3, 0.05), W.neon[i % 3], dir * len / 2, 0, sz * 0.38, g, false); n.scale.y = 0.18; n.position.y = 0.75; const n2 = n.clone(); n2.position.y = -0.4; n2.scale.set(0.7, 0.14, 1); g.add(n2); }
    add(new THREE.BoxGeometry(0.12, 2.6, 0.12), W.steel, dir * (len - 0.3), 1.9, 0, g, false).rotation.z = dir * 0.6;
    const x0 = Math.min(x, x + dir * len), x1 = Math.max(x, x + dir * len);
    const c = { minX: x0 - 0.6, maxX: x1 + 0.6, minZ: z - 1.0, maxZ: z + 1.0, minY: yMid - 2.2, maxY: yMid + 2.2, obstacle: true };
    S.colliders.push(c); S.obstacles.push(c);
  }

  if (kind === 'plaza') {
    tower(-16, -50, 18, 14, 40, 'stone');
    tower(16, -46, 16, 14, 12, 'stone'); pad(16, 12, -46);
    tower(-28, -86, 22, 18, 78, 'glass', { setback: [15, 12, 16] });
    tower(8, -94, 18, 18, 104, 'bronze'); tower(38, -80, 20, 16, 62, 'teal');
    tower(-54, -48, 18, 22, 52, 'glass'); tower(56, -46, 16, 18, 88, 'glass');
    tower(-46, -8, 16, 24, 34, 'teal'); tower(-46, 24, 18, 20, 56, 'glass');
    tower(44, -12, 14, 16, 30, 'bronze'); tower(46, 16, 16, 22, 70, 'bronze', { setback: [11, 15, 10] });
    tower(-22, 56, 24, 16, 60, 'teal'); tower(14, 62, 22, 18, 46, 'glass'); tower(46, 52, 16, 16, 82, 'stone'); tower(-54, 50, 16, 16, 38, 'bronze');
    scaffold(-16, -43, -Math.PI / 2, [4.2, 8, 11.8, 15.6], [[3, -2.5], [3, 2.5], [2, 0]]); // ledges 0..2
    balcony(-37.6, 15, -4, 1, 0);  // 3
    balcony(36.6, 14, -16, -1, 0); // 4
    balcony(37.6, 18, 10, -1, 0);  // 5
    fountain(0, -14);
    lamps([[-13, -30, 1], [13, -30, -1], [-13, -2, 1], [13, -2, -1], [-13, 22, 1], [13, 22, -1]]);
    for (const [x, z] of [[-18, -14], [18, -14], [-18, 10], [18, 10], [-6, 2], [6, 2]]) planterBench(x, z);
    for (let x = -28; x <= 28; x += 8) for (const z of [18, 32]) if (Math.abs(x) > 6) tree(x, z);
    S.start = { x: 0, z: 22, yaw: 0 }; S.bounds = { minX: -40, maxX: 40, minZ: -72, maxZ: 40 };
  } else if (kind === 'alley') {
    const kinds = ['stone', 'teal', 'bronze', 'glass', 'stone', 'glass'];
    let i = 0;
    for (let z = -84; z <= 12; z += 18) { tower(-15, z, 14, 16, 26 + ((i * 7) % 22), kinds[i % 6]); tower(15, z, 14, 16, 30 + ((i * 11) % 20), kinds[(i + 3) % 6]); i++; }
    tower(0, -104, 34, 10, 11, 'stone'); pad(0, 11, -104);
    tower(-30, -60, 16, 40, 70, 'glass'); tower(30, -40, 16, 40, 84, 'bronze'); tower(0, -130, 40, 14, 95, 'teal');
    balcony(-8.4, 15, -20, 1, 0); balcony(8.4, 14, -40, -1, 0); balcony(-8.4, 16, -58, 1, 0); balcony(8.4, 15, -78, -1, 0);
    sign(-7.8, -8, -1, 7.4, 5.2, 0); sign(7.8, -30, 1, 7.6, 5.2, 1); sign(-7.8, -48, -1, 7.2, 5.6, 2); sign(7.8, -66, 1, 7.6, 5.2, 0); sign(-7.8, -88, -1, 7.4, 5.4, 1);
    lamps([[-6.5, 0, 1], [6.5, -22, -1], [-6.5, -44, 1], [6.5, -66, -1], [-6.5, -90, 1]]);
    S.start = { x: 0, z: 18, yaw: 0 }; S.bounds = { minX: -7.6, maxX: 7.6, minZ: -110, maxZ: 26 };
  } else if (kind === 'crane') {
    const yard = add(new THREE.PlaneGeometry(70, 60), W.dirt, 0, 0.015, -24, group, false); yard.rotation.x = -Math.PI / 2;
    // tower crane
    const cx = -12, cz = -34, H = 21;
    const crane = new THREE.Group(); crane.position.set(cx, 0, cz); group.add(crane);
    add(new RoundedBoxGeometry(5, 1.2, 5, 2, 0.1), W.concrete, 0, 0.6, 0, crane);
    const mastG = new THREE.CylinderGeometry(0.12, 0.12, H, 6);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(mastG, W.craneY, sx * 1.1, H / 2, sz * 1.1, crane);
    const brG = new THREE.CylinderGeometry(0.05, 0.05, 2.9, 4);
    for (let y = 1.5; y < H; y += 2.2) for (let f = 0; f < 4; f++) { const b = add(brG, W.craneY, 0, y + 1.1, 0, crane, false); const a = f * Math.PI / 2; b.position.x = Math.cos(a) * 1.1; b.position.z = Math.sin(a) * 1.1; b.rotation.set(0, -a, 0.75 * (f % 2 ? 1 : -1)); b.rotateX(0); b.rotation.order = 'YXZ'; b.rotation.set(0.72 * (f % 2 ? 1 : -1), a, 0); }
    add(new RoundedBoxGeometry(2.6, 2.2, 2.8, 2, 0.2), W.craneY, 0, H + 1.3, 1.6, crane);
    add(new RoundedBoxGeometry(2.2, 1.2, 0.1, 2, 0.04), W.facade.glass, 0, H + 1.6, 3.02, crane, false);
    // counter-jib + weight
    add(new THREE.BoxGeometry(12, 0.9, 1.4), W.craneY, -6.5, H + 0.6, 0, crane);
    add(new RoundedBoxGeometry(3, 2.4, 2, 2, 0.1), W.concrete, -10.5, H - 0.6, 0, crane);
    add(new THREE.CylinderGeometry(0.1, 0.1, 9, 6), W.craneY, 0, H + 4.5, 0, crane);
    // jib in 4 droppable segments (pivot at inner end)
    S.crane = { group: crane, segs: [], cx, cz, H };
    let px = 2;
    const triG = new THREE.CylinderGeometry(0.1, 0.1, 8, 6);
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Group(); seg.position.set(px, H + 0.6, 0); crane.add(seg);
      for (const [yy, zz] of [[-0.45, -0.6], [-0.45, 0.6], [0.55, 0]]) { const r = add(triG, W.craneY, 4, yy, zz, seg); r.rotation.z = Math.PI / 2; }
      for (let j = 0; j < 4; j++) { const d = add(brG, W.craneY, j * 2 + 1, 0, 0, seg, false); d.rotation.z = j % 2 ? 0.8 : -0.8; }
      add(new THREE.BoxGeometry(8, 0.08, 1.3), W.steel, 4, -0.5, 0, seg, false);
      S.crane.segs.push({ g: seg, drop: 0, target: 0 });
      px += 8;
    }
    // ledges: far end first (citizens cling to the jib walkway)
    for (let k = 3; k >= 0; k--) S.ledges.push({ x: cx + 2 + k * 8 + 5, y: H + 0.1, z: cz, nx: 0, nz: 1, seg: k });
    S.colliders.push({ minX: cx - 2.4, maxX: cx + 2.4, minZ: cz - 2.4, maxZ: cz + 2.4, minY: -1, maxY: H + 3 });
    // building under construction: bare concrete frame
    const fx0 = -32, fz0 = -8, fw = 14, fl = 4;
    for (let y = 0; y < fl; y++) { add(new THREE.BoxGeometry(fw, 0.4, fw), W.concrete, fx0, 4 + y * 4.5, fz0); }
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) add(new THREE.BoxGeometry(0.6, 4 + fl * 4.5, 0.6), W.concrete, fx0 + sx * 6.5, (4 + fl * 4.5) / 2, fz0 + sz * 6.5);
    S.colliders.push({ minX: fx0 - 7.6, maxX: fx0 + 7.6, minZ: fz0 - 7.6, maxZ: fz0 + 7.6, minY: -1, maxY: 4 + fl * 4.5 + 1 });
    tower(22, -8, 16, 14, 14, 'stone'); pad(22, 14, -8);
    // material stacks & barriers
    for (const [x, z] of [[4, -16], [8, -44], [-24, -40], [14, -30]]) { for (let k = 0; k < 3; k++) { const b = add(new THREE.BoxGeometry(5, 0.35, 0.35), W.craneY, x, 0.2 + k * 0.36, z + k * 0.1); b.rotation.y = 0.2 * k; } add(new RoundedBoxGeometry(2, 1.2, 1.4, 2, 0.08), W.concrete, x + 4, 0.6, z); }
    tower(-50, -50, 18, 22, 56, 'glass'); tower(50, -46, 16, 18, 80, 'teal'); tower(-24, -80, 22, 18, 72, 'bronze', { setback: [14, 12, 12] }); tower(14, -84, 18, 18, 96, 'glass');
    tower(48, 6, 14, 18, 40, 'bronze'); tower(-22, 50, 24, 16, 58, 'teal'); tower(16, 56, 22, 18, 44, 'glass');
    if (opt.finale) { tower(44, -34, 14, 18, 30, 'stone'); scaffold(37, -34, Math.PI, [4.2, 8, 11.8, 15.6], [[3, -2.4], [2, 2.4]]); } // second rescue site, east of the jib tip
    lamps([[-10, 6, 1], [10, 6, -1], [30, -26, -1], [-26, 10, 1]]);
    for (const [x, z] of [[-14, 18], [14, 18]]) planterBench(x, z);
    S.start = { x: 0, z: 20, yaw: 0 }; S.bounds = { minX: -42, maxX: 42, minZ: -62, maxZ: 32 };
  }
  S.dispose = () => {
    W.scene.remove(group);
    group.traverse(o => { if (o.geometry && o.geometry !== canG) o.geometry.dispose(); });
    canG.dispose();
  };
  return S;
}
