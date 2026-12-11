import * as T from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from '../vendor/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';
import { bands, course, floor, roof, slotY } from './dive.js';

const v = (x, y, z) => new T.Vector3(x, y, z);
const asset = name => new URL('../assets/' + name, import.meta.url).href;
const standard = (color, metalness = 0, roughness = 0.6, maps = {}) => new T.MeshStandardMaterial({ color, metalness, roughness, ...maps });
const glowing = color => new T.MeshBasicMaterial({ color });
const boxGeometry = new T.BoxGeometry(1, 1, 1);
const roundGeometry = new T.CylinderGeometry(1, 1, 1, 16);
const ballGeometry = new T.IcosahedronGeometry(1, 1);
const up = v(0, 1, 0);
const ink = standard(0x26363b, 0.28, 0.64);
const rail = standard(0x63716c, 0.62, 0.44);
const hullSteel = standard(0x4d615e, 0.47, 0.62);
const ochre = standard(0xd28545, 0.36, 0.49);
const moss = standard(0x41634f, 0.02, 0.9);
const mint = glowing(0x8cebc6);
const warning = glowing(0xffaa62);
const warm = glowing(0xffe0a2);

function mesh(parent, geometry, material, position, scale = [1, 1, 1]) {
  const object = new T.Mesh(geometry, material);
  object.position.set(...position);
  object.scale.set(...scale);
  parent.add(object);
  return object;
}

function box(parent, at, dimensions, material) {
  return mesh(parent, boxGeometry, material, at, dimensions);
}

function pipe(parent, from, to, radius, material = rail) {
  const start = v(...from);
  const finish = v(...to);
  const delta = finish.clone().sub(start);
  const tube = mesh(parent, roundGeometry, material, start.lerp(finish, 0.5).toArray(), [radius, delta.length(), radius]);
  tube.quaternion.setFromUnitVectors(up, delta.normalize());
  return tube;
}

function face(parent, at, width, height, material) {
  return mesh(parent, new T.PlaneGeometry(width, height), material, at);
}

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function plateText(parent, text, at, width, height) {
  const map = canvasTexture(512, 92, (ctx, w, h) => {
    ctx.fillStyle = '#273d43';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9aac9a';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#deefce';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 52px monospace';
    ctx.fillText(text, w / 2, h / 2 + 1, w - 28);
  });
  face(parent, at, width, height, new T.MeshBasicMaterial({ map, color: 0xc5d9cd }));
}

function makeGate(scene, definition, plate, stripes) {
  const arch = new T.Group();
  arch.position.z = -definition.distance;
  scene.add(arch);
  for (const side of [-1, 1]) {
    box(arch, [side * 4.24, 4.02, 0], [0.68, 8.12, 1.28], ink);
    box(arch, [side * 3.79, 4.02, 0.21], [0.29, 8.08, 0.74], rail);
    pipe(arch, [side * 4.28, 0.21, 0.78], [side * 4.28, 8.16, 0.78], 0.085, ochre);
    for (const y of [1.1, 3.58, 6, 7.75]) {
      box(arch, [side * 4.28, y, 0.77], [0.41, 0.24, 0.22], rail);
    }
    box(arch, [side * 4.83, 1.25, 1.17], [1.35, 2.0, 1.72], plate);
  }
  box(arch, [0, 8.10, 0], [9.12, 0.51, 1.38], ink);
  box(arch, [0, 0.15, 0], [8.8, 0.35, 1.38], rail);
  const names = { reef: '01  REEF ACCESS', pump: '02  PUMP GALLERY', lock: '03  RECOVERY LOCK' };
  plateText(arch, names[definition.id], [0, 7.74, 0.72], 3.95, 0.54);
  const lower = box(arch, [0, 0, 0], [7.35, 1, 0.41], plate);
  const upper = box(arch, [0, 0, 0], [7.35, 1, 0.41], plate);
  const lowerLip = box(arch, [0, 0, 0.04], [7.44, 0.125, 0.65], rail);
  const upperLip = box(arch, [0, 0, 0.04], [7.44, 0.125, 0.65], rail);
  const lowerPaint = face(arch, [0, 0, 0.218], 7.28, 0.28, stripes);
  const upperPaint = face(arch, [0, 0, 0.218], 7.28, 0.28, stripes);
  const lowerLed = box(arch, [0, 0, 0.37], [7.34, 0.058, 0.05], mint);
  const upperLed = box(arch, [0, 0, 0.37], [7.34, 0.058, 0.05], mint);
  if (definition.sliding) {
    for (const side of [-1, 1]) {
      box(arch, [side * 3.26, .014, 5.4], [1.27, .022, .19], ochre);
    }
  }
  return { definition, lower, upper, lowerLip, upperLip, lowerPaint, upperPaint, lowerLed, upperLed };
}

function drawGate(gate, time) {
  const center = slotY(gate.definition, time);
  const bottom = center - gate.definition.opening / 2;
  const top = center + gate.definition.opening / 2;
  gate.lower.position.y = (floor + bottom) / 2;
  gate.lower.scale.y = bottom - floor;
  gate.upper.position.y = (roof + top) / 2;
  gate.upper.scale.y = roof - top;
  gate.lowerLip.position.y = gate.lowerLed.position.y = bottom - 0.06;
  gate.upperLip.position.y = gate.upperLed.position.y = top + 0.06;
  gate.lowerPaint.position.y = bottom - 0.27;
  gate.upperPaint.position.y = top + 0.27;
  const moving = gate.definition.sliding && center > bands.low + .35 && center < bands.high - .35;
  gate.lowerLed.material = gate.upperLed.material = moving ? warning : mint;
}

function makeRecorder(scene, beacon, metal) {
  const object = new T.Group();
  object.position.set(0, bands[beacon.band], -beacon.distance);
  scene.add(object);
  const dock = beacon.kind === 'dock';
  const diameter = dock ? 2.26 : 1.47;
  const torus = new T.TorusGeometry(diameter, 0.086, 9, 52);
  const outline = mesh(object, torus, rail, [0, 0, 0]);
  mesh(object, new T.TorusGeometry(diameter - .10, .035, 7, 48), dock ? warm : mint, [0, 0, .07]);
  const wave = mesh(object, new T.TorusGeometry(diameter, 0.018, 6, 40), mint, [0, 0, 0]);
  wave.visible = false;
  const lamps = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const x = Math.cos(a) * diameter;
    const y = Math.sin(a) * diameter;
    box(object, [x, y, 0.10], [.22, .20, .40], ochre);
    lamps.push(mesh(object, ballGeometry, dock ? warm : mint, [x, y, .36], [.069, .069, .069]));
  }
  if (!dock) {
    const center = beacon.band === 'mid' ? -3.55 : 3.55;
    const pod = new T.Group();
    pod.position.set(center, -.02, .3);
    object.add(pod);
    box(pod, [0, 0, 0], [.95, .72, 1.05], metal);
    box(pod, [0, .27, .55], [.56, .12, .035], mint);
    pipe(scene, [center, .15, -beacon.distance], [center, bands[beacon.band] - .42, -beacon.distance], .13, ink);
  }
  return { definition: beacon, object, outline, wave, lamps };
}

function random(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function landscape(scene, floorMaterial, metal) {
  const ground = mesh(scene, new T.PlaneGeometry(66, 155), floorMaterial, [0, floor, -46]);
  ground.rotation.x = -Math.PI / 2;
  const generator = random(341);
  const dummy = new T.Object3D();
  const stone = new T.IcosahedronGeometry(1, 1);
  const positions = stone.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const g = 0.94 + .16 * Math.sin(x * 18 + y * 23 + z * 15);
    positions.setXYZ(i, g * x, g * y, g * z);
  }
  stone.computeVertexNormals();
  const rocks = new T.InstancedMesh(stone, standard(0x395457, 0.02, 0.93), 70);
  for (let i = 0; i < rocks.count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cliff = i % 5 === 0;
    dummy.position.set(side * (4.8 + generator() * 8.7), cliff ? .8 : .05, 6 - generator() * 97);
    dummy.rotation.set(generator() * .50, generator() * 8, generator() * .25);
    dummy.scale.set(0.5 + generator() * 2.5, cliff ? 2.7 + generator() * 2.1 : .35 + generator() * .85, 0.55 + generator() * 2.5);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, new T.Color().setHSL(.46 + generator() * .07, .2, .32 + generator() * .42));
  }
  scene.add(rocks);

  const kelp = new T.InstancedMesh(new T.ConeGeometry(0.12, 1, 4), moss, 116);
  for (let i = 0; i < kelp.count; i++) {
    const x = (i % 2 ? 1 : -1) * (4.15 + generator() * 3.9);
    const length = 0.35 + generator() * .83;
    dummy.position.set(x, length * .40, 6 - generator() * 92);
    dummy.rotation.set(generator() * .52 - .25, generator() * 6, generator() * .44 - .22);
    dummy.scale.set(.81, length, .54);
    dummy.updateMatrix();
    kelp.setMatrixAt(i, dummy.matrix);
  }
  scene.add(kelp);

  for (const x of [-4.9, 4.9]) {
    pipe(scene, [x, .38, 6], [x, .38, -89], .16, rail);
    pipe(scene, [x * 1.10, .53, 6], [x * 1.10, .53, -89], .12, ochre);
  }
  const materials = [metal, ink, hullSteel];
  const ribs = [4, -5, -17, -31, -37, -46, -55, -70, -80];
  ribs.forEach((z, i) => {
    for (const side of [-1, 1]) {
      const x = side * (i < 3 ? 5.45 : 6.1);
      box(scene, [x, 1.1, z], [1.32, 2.2, 1.22], materials[i % 3]);
      box(scene, [x, 4.38, z], [.53, 8.32, .66], hullSteel);
      box(scene, [x - side * .2, 4.83, z + .24], [.20, 1.28, .19], rail);
      box(scene, [x - side * .22, 4.83, z + .36], [.08, .54, .035], i >= 7 ? warm : i % 3 === 1 ? warning : mint);
    }
    if (i > 2) box(scene, [0, 8.42, z], [12.49, .34, .68], ink);
  });
  for (const z of [-31, -46, -55, -70]) {
    for (const side of [-1, 1]) {
      box(scene, [side * 5.62, 2.24, z + 3.1], [1.3, 4.2, 4.4], metal);
      for (const y of [1.6, 2.15, 3.20]) box(scene, [side * 4.91, y, z + 3.2], [.14, .09, 3.4], rail);
    }
  }
  for (let i = 0; i < 21; i++) {
    const z = -i * 4.0;
    for (const side of [-1, 1]) box(scene, [side * 3.41, .01, z], [.22, .055, .62], i > 15 ? warm : mint);
  }
  plateText(scene, 'SILT RESEARCH ARRAY', [4.98, 4.05, -5.01], 2.72, .55);
}

function particles(scene) {
  const randomNumber = random(128);
  const count = 330;
  const vertices = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    vertices[i * 3] = (randomNumber() * 2 - 1) * 8;
    vertices[i * 3 + 1] = randomNumber() * 8.5;
    vertices[i * 3 + 2] = 10 - randomNumber() * 106;
  }
  const impl = new T.BufferGeometry();
  impl.setAttribute('position', new T.BufferAttribute(vertices, 3));
  const dot = canvasTexture(32, 32, (ctx, w, h) => {
    const fade = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    fade.addColorStop(0, '#e4ffef');
    fade.addColorStop(.2, '#c8ead4a5');
    fade.addColorStop(1, '#c8ead400');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  });
  const dust = new T.Points(impl, new T.PointsMaterial({ size: 0.12, map: dot, transparent: true, depthWrite: false, opacity: 0.63, color: 0xa0cacc }));
  scene.add(dust);
  return dust;
}

function shafts(scene) {
  const light = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec2 tex; void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time; varying vec2 tex;
      void main(){float ray=(.5+.5*sin(tex.x*8.0+tex.y*3.0+time*.19));
      float fade=sin(3.14159*tex.x)*smoothstep(0.,.45,tex.y);
      gl_FragColor=vec4(.31,.62,.55,fade*ray*.075);}`,
  });
  for (const [x, z, width] of [[-4.8, -9, 2.9], [2.4, -21, 1.75], [-2.7, -55, 2.2], [1.5, -75, 2.95]]) {
    const geometry = new T.CylinderGeometry(0.3, width, 7.9, 18, 1, true);
    const glow = mesh(scene, geometry, light, [x, 4.55, z]);
    glow.rotation.z = -0.16;
  }
  return light;
}

export async function openScene(host) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  const water = new T.Color(0x143b47);
  scene.background = water;
  scene.fog = new T.FogExp2(water, 0.043);
  scene.add(new T.HemisphereLight(0xbcf9ef, 0x555460, 2.25));
  const overhead = new T.DirectionalLight(0xafeddb, 2.0);
  overhead.position.set(-4, 13, 1);
  const warmLight = new T.DirectionalLight(0xffca80, 1.6);
  warmLight.position.set(3, 5, 8);
  scene.add(overhead, warmLight);
  const gateLight = new T.PointLight(0x81efd4, 34, 13, 1.7);
  const lamp = new T.SpotLight(0xa6f4d7, 41, 16, 0.43, 0.51, 1.5);
  scene.add(gateLight, lamp, lamp.target);
  const camera = new T.PerspectiveCamera(52, 1, 0.12, 90);
  const loader = new T.TextureLoader();
  const ktx = new KTX2Loader().setTranscoderPath(new URL('../vendor/addons/libs/basis/', import.meta.url).href).setWorkerLimit(2).detectSupport(renderer);
  const model = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const [heroFile, metalColor, metalNormal, roughness, floorColor, floorNormal] = await Promise.all([
    model.loadAsync(asset('submersible.glb')),
    loader.loadAsync(asset('steel-color.jpg')), loader.loadAsync(asset('steel-normal.jpg')), loader.loadAsync(asset('steel-roughness.jpg')),
    loader.loadAsync(asset('floor-color.jpg')), loader.loadAsync(asset('floor-normal.jpg')),
  ]).finally(() => ktx.dispose());
  for (const texture of [metalColor, floorColor]) texture.colorSpace = T.SRGBColorSpace;
  for (const texture of [metalColor, metalNormal, roughness]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(2, 1);
    texture.anisotropy = 4;
  }
  for (const texture of [floorColor, floorNormal]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(20, 52);
    texture.anisotropy = 5;
  }
  const floorMaterial = standard(0x91afa6, 0.04, 0.83, { map: floorColor, normalMap: floorNormal, normalScale: new T.Vector2(.65, .65) });
  const plate = standard(0xa0b2ac, 0.48, 0.84, { map: metalColor, normalMap: metalNormal, roughnessMap: roughness });
  const stripeMap = canvasTexture(256, 24, (ctx, w, h) => {
    ctx.fillStyle = '#232b2d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ac7949';
    for (let i = -1; i < 16; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 18, 0);ctx.lineTo(i * 18 + 8, 0);ctx.lineTo(i * 18 + 20, h);ctx.lineTo(i * 18 + 12, h);ctx.closePath();ctx.fill();
    }
  });
  const stripes = new T.MeshBasicMaterial({ map: stripeMap, color: 0xabc1ad });
  landscape(scene, floorMaterial, plate);
  const beams = shafts(scene);
  const dust = particles(scene);
  const gates = course.filter(item => item.kind === 'gate').map(item => makeGate(scene, item, plate, stripes));
  const recorders = course.filter(item => item.kind !== 'gate').map(item => makeRecorder(scene, item, plate));
  const hero = new T.Group();
  scene.add(hero);
  const hullModel = heroFile.scene;
  const bodyBox = new T.Box3().setFromObject(hullModel);
  const bodyCenter = bodyBox.getCenter(v(0, 0, 0));
  const size = bodyBox.getSize(v(0, 0, 0));
  const scale = 2.02 / size.z;
  const swivel = new T.Group();
  hero.add(swivel);
  hullModel.scale.setScalar(scale);
  hullModel.position.copy(bodyCenter).multiplyScalar(-scale);
  swivel.rotation.y = Math.PI;
  swivel.add(hullModel);
  const props = ['prop_L', 'prop_R', 'prop_top_L', 'prop_top_R'].map(name => hullModel.getObjectByName(name));
  const foreLamps = [-0.34, 0.34].map(x => mesh(hero, ballGeometry, warm, [x, 0.035, -.63], [.094, .081, .093]));
  const wakeGeometry = new T.BufferGeometry();
  const wakes = new Float32Array(28 * 3);
  wakeGeometry.setAttribute('position', new T.BufferAttribute(wakes, 3));
  const bubbles = new T.Points(wakeGeometry, new T.PointsMaterial({ color: 0xb8f3e2, size: .086, opacity: .55, transparent: true, depthWrite: false }));
  scene.add(bubbles);

  let viewWidth, viewHeight;
  let turned = 0;
  let previousBandHeight = bands.mid;
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  function resize() {
    viewWidth = Math.max(1, host.clientWidth);
    viewHeight = Math.max(1, host.clientHeight);
    renderer.setSize(viewWidth, viewHeight, false);
    camera.aspect = viewWidth / viewHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  const cameraLead = v(0, 0, 0);
  let first = true;

  function render(state, elapsed, dt, profile) {
    const distance = state.distance;
    const objective = course[state.event];
    const phase = state.mode === 'won' ? elapsed * 1.35 : elapsed;
    const y = state.y;
    const z = -distance;
    hero.position.set(0, y + Math.sin(elapsed * 2.35) * 0.036, z);
    hero.rotation.x = T.MathUtils.damp(hero.rotation.x, T.MathUtils.clamp(previousBandHeight - y, -.06, .06) * -3.8, 8, dt);
    hero.rotation.z = Math.sin(elapsed * 1.73) * 0.016;
    previousBandHeight = y;
    props.forEach((prop, i) => { if (prop) prop.rotation[i < 2 ? 'z' : 'y'] += (i % 2 ? 1 : -1) * dt * (3 + state.speed * 7); });
    foreLamps.forEach(item => { item.visible = state.mode !== 'lost' || Math.sin(elapsed * 14) > 0; });
    lamp.position.set(0, y - 0.02, z - 0.73);
    lamp.target.position.set(0, y - 0.55, z - 7);
    lamp.intensity = state.mode === 'lost' ? 12 + 14 * Math.sin(elapsed * 19) ** 2 : 31;
    gateLight.color.setHex(state.mode === 'lost' ? 0xff8c42 : state.mode === 'won' ? 0xffcc91 : 0x73e8c2);
    gateLight.position.set(-1.9, Math.min(y + 2, 7.7), Math.max(-objective.distance + 1.8, z - 11.5));
    gateLight.intensity = state.mode === 'won' ? 115 : 34;
    for (const gate of gates) drawGate(gate, state.time);
    for (const beacon of recorders) {
      const active = objective === beacon.definition && state.mode === 'scan';
      const secured = state.distance > beacon.definition.distance + .4 || state.mode === 'won' && beacon.definition.kind === 'dock';
      beacon.wave.visible = active;
      beacon.wave.scale.setScalar(.55 + state.scan * .47);
      beacon.wave.position.z = .34 - state.scan * .41;
      beacon.lamps.forEach((light, i) => { light.visible = secured || !active || i / 6 < state.scan / 1.2; });
    }
    dust.position.x = .38 * Math.sin(elapsed * .22);
    dust.position.y = .25 * Math.cos(elapsed * .28);
    beams.uniforms.time.value = elapsed;
    drawWake(state, elapsed, wakes, wakeGeometry, bubbles);
    turned = T.MathUtils.damp(turned, profile ? 1 : 0, 5, dt);
    const ideal = v(.82 + 3.02 * turned, 5.08 + .19 * (y - bands.mid) + .33 * turned, z + 6.32 - turned * .75);
    const look = v(0.08, 3.58 + .15 * (y - bands.mid), z - 8.15 + turned * 6.9);
    if (state.mode === 'won') ideal.x += Math.sin(phase * .8) * .31;
    if (first || Math.abs(camera.position.z - ideal.z) > 13) {
      camera.position.copy(ideal);
      cameraLead.copy(look);
      first = false;
    } else {
      const friction = 1 - Math.exp(-dt * 7.3);
      camera.position.lerp(ideal, friction);
      cameraLead.lerp(look, friction);
    }
    camera.lookAt(cameraLead);
    renderer.render(scene, camera);
  }

  function objectiveLabel(state) {
    if (state.mode === 'lost' || state.mode === 'won') return null;
    const target = course[state.event];
    const z = -target.distance + .55;
    const center = target.kind === 'gate' ? slotY(target, state.time) : bands[target.band];
    const position = v(0, center + (target.kind === 'gate' ? 0.24 : 0.94), z).project(camera);
    if (position.z < -1 || position.z > 1 || Math.abs(position.x) > .80 || position.y < -.80 || position.y > .72) return null;
    const isMoving = target.sliding && center > bands.low + .48 && center < bands.high - .48;
    let text = target.label;
    if (target.sliding) text = isMoving ? 'Shutter moving' : center > bands.mid ? 'Upper window' : 'Lower window';
    if (state.mode === 'scan' && state.scan > 0) text = target.kind === 'dock' ? 'Securing cradle' : 'Reading recorder';
    return { x: (position.x + 1) * viewWidth / 2, y: (1 - position.y) * viewHeight / 2, text, warning: isMoving };
  }

  return { render, objectiveLabel, pan: (state, offset) => T.MathUtils.clamp(v(offset, state.y, -course[state.event].distance).project(camera).x, -.82, .82) };
}

function drawWake(state, elapsed, wakes, geometry, bubbles) {
  bubbles.visible = state.speed > .2;
  if (!bubbles.visible) return;
  for (let i = 0; i < wakes.length / 3; i++) {
    const age = (elapsed * 0.66 + i / 28) % 1;
    wakes[i * 3] = (i % 2 ? -1 : 1) * (.35 + .28 * age) + Math.sin(i * 21 + elapsed) * .1;
    wakes[i * 3 + 1] = state.y - .18 + age * 1.7;
    wakes[i * 3 + 2] = -state.distance + .78 + age * 3.9;
  }
  geometry.getAttribute('position').needsUpdate = true;
  bubbles.frustumCulled = false;
}
