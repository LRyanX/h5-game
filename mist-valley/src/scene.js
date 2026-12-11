import * as T from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { slope } from './levels.js';

const point = (x, y, z) => new T.Vector3(x, y, z);
const unitY = point(0, 1, 0);
const unitZ = point(0, 0, 1);
const physical = (color, metalness = 0, roughness = 0.7) => new T.MeshStandardMaterial({ color, metalness, roughness });
const lightMaterial = color => new T.MeshBasicMaterial({ color });
const slate = physical(0x344d4f);
const copper = physical(0xa87246, 0.56, 0.32);
const bronze = physical(0x715042, 0.45, 0.4);
const dark = physical(0x20333a, 0.25, 0.49);
const mint = lightMaterial(0x8edac0);
const amber = lightMaterial(0xfcc07c);
const flowing = lightMaterial(0x86f2dc);
const bright = lightMaterial(0xd3fff0);
const cube = new T.BoxGeometry(1, 1, 1);
const core = new T.IcosahedronGeometry(1, 0);
const seed = new T.SphereGeometry(1, 12, 8);
const hoop = new T.TorusGeometry(1, 0.035, 6, 32);
const cylinders = new Map();
const cylinder = (top, bottom, count) => {
  const key = [top, bottom, count].join('/');
  if (!cylinders.has(key)) cylinders.set(key, new T.CylinderGeometry(top, bottom, 1, count));
  return cylinders.get(key);
};

function mesh(parent, geometry, material, at, scale = [1, 1, 1]) {
  const item = new T.Mesh(geometry, material);
  item.position.set(...at);
  item.scale.set(...scale);
  parent.add(item);
  return item;
}

function beam(parent, from, to, width, depth, material) {
  const delta = to.clone().sub(from);
  const mid = from.clone().lerp(to, 0.5);
  const item = mesh(parent, cube, material, mid.toArray(), [width, depth, delta.length()]);
  item.quaternion.setFromUnitVectors(unitZ, delta.normalize());
  return item;
}

function ring(parent, radius, y, material) {
  const item = mesh(parent, hoop, material, [0, y, 0], [radius, radius, radius]);
  item.rotation.x = -Math.PI / 2;
  return item;
}

function profile(radius, depth, number) {
  const geometry = new T.BufferGeometry();
  const vertices = [];
  const colors = [];
  const tones = [0x52695a, 0x385156, 0x29444c, 0x213a43, 0x142e36];
  const counts = 9;
  const rings = [0.015, -0.15, -depth * 0.31, -depth * 0.61, -depth];
  const radii = [0.91, 1, 0.88, 0.7, 0.31];
  const rad = (row, i) => {
    const angle = (i + 0.5) * Math.PI * 2 / counts;
    const irregular = 1 + Math.sin(i * 19.7 + number * 3.4) * 0.13 + Math.sin(row * 9 + i * 4.1) * 0.055;
    return [Math.cos(angle) * radius * radii[row] * irregular, rings[row] + Math.sin(i * 2 + number) * (row < 2 ? 0.035 : 0.22), Math.sin(angle) * radius * radii[row] * irregular];
  };
  const tri = (a, b, c, tone, shade) => {
    const color = new T.Color(tone).multiplyScalar(shade);
    for (const vertex of [a, b, c]) {
      vertices.push(...vertex);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (let i = 0; i < counts; i++) {
    const next = (i + 1) % counts;
    tri([0, 0.03, 0], rad(0, next), rad(0, i), tones[0], 0.93 + 0.07 * Math.sin(i));
    for (let row = 0; row < rings.length - 1; row++) {
      const shade = 0.83 + 0.16 * (1 + Math.sin(i * 5.1 + row * 2.7));
      tri(rad(row, i), rad(row, next), rad(row + 1, i), tones[row + 1], shade);
      tri(rad(row + 1, i), rad(row, next), rad(row + 1, next), tones[row + 1], shade * 1.03);
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide });
const green = physical(0x527d59);
const blossom = new T.MeshStandardMaterial({ color: 0xa6efb9, emissive: 0x177557, emissiveIntensity: 0.85, roughness: 0.64 });
const emptyBasin = physical(0x273b39);
const fullBasin = new T.MeshStandardMaterial({ color: 0x53c7a4, emissive: 0x136858, emissiveIntensity: 0.85, metalness: 0.22, roughness: 0.32 });

export function createScene(host, onAssets) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearAlpha(0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x183a42, 0.026);
  const map = new T.Group();
  scene.add(map, new T.HemisphereLight(0xc8f3e6, 0x3d4353, 1.45));
  const sun = new T.DirectionalLight(0xffdda6, 2.55);
  sun.position.set(-7, 12, 5);
  const bounce = new T.DirectionalLight(0x73e8ee, 1.3);
  bounce.position.set(7, 5, -8);
  scene.add(sun, bounce);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 90);
  const scatter = new T.Group();
  scene.add(scatter);
  const distantStone = new T.MeshBasicMaterial({ vertexColors: true, color: 0x8daab3, side: T.DoubleSide });
  for (let i = 0; i < 20; i++) {
    const x = (i < 10 ? -1 : 1) * (7.8 + i % 5 * 2.5);
    const y = -0.9 + Math.sin(i * 1.7) * 2.2;
    const z = -19 + i % 10 * 3.05;
    const cliff = mesh(scatter, profile(1.42 + i % 3 * 0.63, 4.5 + i % 4, i), distantStone, [x, y, z]);
    cliff.rotation.y = i * 0.9;
  }
  const starGeometry = new T.BufferGeometry();
  const stars = [];
  for (let i = 0; i < 175; i++) stars.push(Math.sin(i * 25.31) * 17, 0.3 + Math.cos(i * 22.73) * 10, Math.sin(i * 9.37) * 13);
  starGeometry.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
  const dust = new T.Points(starGeometry, new T.PointsMaterial({ color: 0xc6e7aa, size: 0.065, transparent: true, opacity: 0.40 }));
  scene.add(dust);

  let islands = {};
  let channels = {};
  let level;
  let assets = {};
  let angle = 0.14;
  let targetAngle = angle;
  let width = 1;
  let height = 1;
  let time = 0;
  let ceremony = false;
  const loader = new GLTFLoader();
  const loaderURL = name => new URL('../assets/' + name, import.meta.url).href;
  const loadModel = async (key, file, tint) => {
    const model = (await loader.loadAsync(loaderURL(file))).scene;
    model.traverse(object => {
      if (!object.isMesh) return;
      object.material = object.material.clone();
      object.material.color.multiply(new T.Color(tint));
      object.material.roughness = 0.9;
    });
    assets[key] = model;
  };
  Promise.allSettled([
    loadModel('rock', 'rock-largec.glb', 0xa0b4ad),
    loadModel('pine', 'tree-pinedefaulta.glb', 0x96cea1),
  ]).then(results => {
    for (const result of results) if (result.status === 'rejected') console.warn('Could not load a CC0 model', result.reason);
    for (const island of Object.values(islands)) addNature(island);
    onAssets(results.every(result => result.status === 'fulfilled'));
  });

  function addNature(island) {
    const { group, node, index, radius } = island;
    if (assets.rock) {
      const rock = assets.rock.clone();
      rock.position.set(radius * -0.72, -0.04, radius * 0.52);
      rock.scale.setScalar(node.drain ? 1.5 : 0.76);
      rock.rotation.y = index * 1.8;
      group.add(rock);
    }
    if (assets.pine && (node.needs || node.outlet)) {
      const pine = assets.pine.clone();
      pine.position.set(radius * (node.needs ? 0.23 : 0.72), 0.03, radius * (node.needs ? 0.17 : -0.35));
      pine.scale.setScalar(node.needs ? (island.received >= node.needs ? 1.62 : 1.3) : 0.9);
      pine.rotation.y = index * 1.3;
      group.add(pine);
      if (node.needs) island.pine = pine;
    }
  }

  function addIsland(id, node, index) {
    const group = new T.Group();
    group.position.set(...node.at);
    map.add(group);
    const radius = node.outlet ? 1.18 : node.needs ? 1.16 : node.drain ? 0.71 : 0.92;
    const cliff = mesh(group, profile(radius, node.at[1] + 0.25, index + 1), stone, [0, 0, 0]);
    cliff.userData.disposeGeometry = true;
    const platform = mesh(group, cylinder(1, 1.06, 10), slate, [0, 0.045, 0], [radius * 0.82, 0.13, radius * 0.82]);
    platform.rotation.y = index * 0.35;
    const island = { group, node, index, radius, marker: point(node.at[0], node.at[1] + (node.outlet ? 0.87 : 0.98), node.at[2]), lamps: [] };
    islands[id] = island;
    if (node.outlet) {
      mesh(group, cylinder(1, 0.92, 16), bronze, [0, 0.2, 0], [0.76, 0.34, 0.76]);
      island.pool = mesh(group, cylinder(1, 1, 20), fullBasin, [0, 0.371, 0], [0.69, 0.023, 0.69]);
      ring(group, 0.74, 0.382, copper);
      island.wheel = ring(group, 0.37, 0.39, mint);
      for (const side of [-1, 1]) {
        mesh(group, cube, copper, [side * 0.52, 0.49, -0.46], [0.09, 0.68, 0.10]);
      }
      mesh(group, cube, copper, [0, 0.82, -0.46], [1.12, 0.1, 0.10]);
    } else if (node.needs) {
      mesh(group, cylinder(1, 0.84, 10), copper, [0, 0.17, 0], [0.88, 0.18, 0.88]);
      island.pool = mesh(group, cylinder(1, 1, 12), emptyBasin, [0, 0.28, 0], [0.79, 0.06, 0.79]);
      ring(group, 0.83, 0.28, bronze);
      for (let i = 0; i < 6; i++) {
        const theta = i * Math.PI / 3;
        const x = Math.cos(theta) * 0.57;
        const z = Math.sin(theta) * 0.57;
        mesh(group, core, green, [x, 0.31, z], [0.15, 0.21, 0.15]);
        const lamp = mesh(group, seed, blossom, [x * 1.31, 0.44, z * 1.31], [0.065, 0.09, 0.065]);
        lamp.visible = false;
        island.lamps.push(lamp);
      }
    } else if (node.options) {
      mesh(group, cylinder(1, 1.1, 10), bronze, [0, 0.18, 0], [0.58, 0.25, 0.58]);
      ring(group, 0.55, 0.32, copper);
      island.wheel = new T.Group();
      island.wheel.position.y = 0.33;
      group.add(island.wheel);
      mesh(island.wheel, cylinder(1, 1, 8), dark, [0, 0.05, 0], [0.27, 0.10, 0.27]);
      mesh(island.wheel, cube, copper, [0, 0.12, 0.13], [0.12, 0.14, 0.60]);
      mesh(island.wheel, seed, amber, [0, 0.18, 0.43], [0.12, 0.12, 0.12]);
      island.halo = ring(group, 0.68, 0.34, amber);
    } else {
      mesh(group, cylinder(1, 0.6, 8), dark, [0, 0.18, 0], [0.45, 0.28, 0.45]);
      ring(group, 0.49, 0.3, bronze);
    }
    addNature(island);
  }

  const channelKey = (from, to) => from + to;
  function addChannel(from, to) {
    const key = channelKey(from, to);
    if (channels[key]) return;
    const a = point(...level.nodes[from].at).add(point(0, 0.25, 0));
    const b = point(...level.nodes[to].at).add(point(0, 0.25, 0));
    const start = a.clone().lerp(b, 0.12);
    const finish = b.clone().lerp(a, 0.10);
    const side = finish.clone().sub(start).cross(unitY).normalize().multiplyScalar(0.195);
    const railMaterial = physical(0x526365, 0.34, 0.62);
    const bedMaterial = physical(0x33484b, 0.18, 0.56);
    const bed = beam(map, start, finish, 0.38, 0.115, bedMaterial);
    const rails = [1, -1].map(sign => beam(map,
      start.clone().addScaledVector(side, sign).add(point(0, 0.06, 0)),
      finish.clone().addScaledVector(side, sign).add(point(0, 0.06, 0)), 0.062, 0.13, railMaterial));
    for (const item of [bed, ...rails]) item.material.userData.disposeWithMap = true;
    const waterStart = start.clone().add(point(0, 0.085, 0));
    const waterFinish = finish.clone().add(point(0, 0.085, 0));
    const span = waterStart.distanceTo(waterFinish);
    const ribbon = beam(map, waterStart, waterFinish, 0.24, 0.038, flowing);
    ribbon.visible = false;
    const drops = Array.from({ length: 4 }, () => {
      const drop = mesh(map, seed, bright, [0, 0, 0], [0.055, 0.063, 0.055]);
      drop.visible = false;
      return drop;
    });
    channels[key] = { start: waterStart, finish: waterFinish, span, ribbon, drops, railMaterial, bedMaterial, blocked: slope(level, from, to) <= 0 };
  }

  function showLevel(data) {
    map.traverse(object => {
      if (object.userData.disposeGeometry) object.geometry.dispose();
      if (object.material?.userData.disposeWithMap) object.material.dispose();
    });
    map.clear();
    islands = {};
    channels = {};
    level = data;
    ceremony = false;
    targetAngle = angle = 0.14;
    Object.entries(level.nodes).forEach(([id, node], index) => addIsland(id, node, index));
    for (const [id, node] of Object.entries(level.nodes)) {
      const targets = node.options?.flatMap(option => option.to) || (node.outlet ? [node.outlet] : []);
      for (const to of targets) addChannel(id, to);
    }
  }

  function showGates(selections, selected) {
    for (const channel of Object.values(channels)) {
      channel.railMaterial.color.setHex(0x56696a);
      channel.bedMaterial.color.setHex(0x36484a);
    }
    for (const [id, index] of Object.entries(selections)) {
      const island = islands[id];
      const { to } = island.node.options[index];
      const directions = to.map(target => point(...level.nodes[target].at).sub(island.group.position).setY(0).normalize());
      const heading = directions.reduce((sum, direction) => sum.add(direction), point(0, 0, 0));
      island.heading = Math.atan2(heading.x, heading.z);
      island.halo.visible = id === selected;
      for (const target of to) {
        const channel = channels[channelKey(id, target)];
        channel.railMaterial.color.setHex(channel.blocked ? 0xb16d4a : 0x68a78a);
        channel.bedMaterial.color.setHex(channel.blocked ? 0x743f35 : 0x456f64);
      }
    }
    channels.SA.railMaterial.color.setHex(0x7ca58b);
  }

  function waterAt(id, amount) {
    const island = islands[id];
    if (!island.pool) return;
    island.received = amount;
    if (island.node.outlet) {
      island.pool.scale.y = amount ? 0.023 : 0.01;
      island.pool.material = amount ? fullBasin : emptyBasin;
      return;
    }
    island.pool.material = amount ? fullBasin : emptyBasin;
    island.lamps.forEach((lamp, index) => { lamp.visible = index < Math.floor(amount / island.node.needs * island.lamps.length); });
    if (island.pine) island.pine.scale.setScalar(amount >= island.node.needs ? 1.62 : 1.3);
  }

  function clearWater() {
    for (const id of Object.keys(islands)) waterAt(id, id === 'S' ? level.supply : 0);
    for (const channel of Object.values(channels)) {
      channel.ribbon.visible = false;
      for (const drop of channel.drops) drop.visible = false;
    }
  }

  function drawWater(paths, elapsed) {
    for (const path of paths) {
      const channel = channels[channelKey(path.from, path.to)];
      if (elapsed < path.start) continue;
      const fraction = T.MathUtils.clamp((elapsed - path.start) / (path.end - path.start), 0, 1);
      const reach = path.blocked ? Math.sin(fraction * Math.PI) * 0.30 : fraction;
      const drain = path.blocked ? 0 : T.MathUtils.clamp((elapsed - path.end - 0.2) / 0.52, 0, 1);
      channel.ribbon.visible = reach > drain + 0.01;
      channel.ribbon.position.copy(channel.start).lerp(channel.finish, (reach + drain) / 2);
      channel.ribbon.scale.z = channel.span * Math.max(0.01, reach - drain);
      channel.drops.forEach((drop, i) => {
        const t = fraction * (path.blocked ? 0.3 : 1.32) - i * 0.145;
        drop.visible = i < path.drops && t > 0 && t < 1 && elapsed < path.end + 0.24 && (!path.blocked || fraction < 0.8);
        if (drop.visible) drop.position.copy(channel.start).lerp(channel.finish, t).add(point(0, 0.06 + Math.sin(t * Math.PI) * 0.1, 0));
      });
    }
  }

  function resize() {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  function frame(now, delta, placeMarker) {
    if (!level) return;
    time = now;
    angle += (targetAngle - angle) * Math.min(1, delta * 8);
    dust.rotation.y = time * 0.018;
    const elev = 0.56;
    const forward = point(Math.sin(angle) * Math.cos(elev), Math.sin(elev), Math.cos(angle) * Math.cos(elev));
    const right = unitY.clone().cross(forward).normalize();
    const up = forward.clone().cross(right).normalize();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const island of Object.values(islands)) {
      const p = island.group.position;
      const px = p.dot(right);
      const py = p.dot(up);
      minX = Math.min(minX, px - island.radius);
      maxX = Math.max(maxX, px + island.radius);
      minY = Math.min(minY, py - 1.7);
      maxY = Math.max(maxY, py + 1.35);
      if (island.heading !== undefined) {
        island.wheel.rotation.y = T.MathUtils.lerp(island.wheel.rotation.y, island.heading, Math.min(1, delta * 12));
        if (island.halo.visible) island.halo.scale.setScalar(0.68 + Math.sin(now * 4) * 0.047);
      }
      if (island.node.outlet) island.wheel.scale.setScalar(0.34 + Math.sin(now * 2.2) * 0.08);
      if (ceremony) island.lamps.forEach((lamp, i) => { lamp.position.y = 0.42 + Math.sin(now * 2.8 + i) * 0.12; });
    }
    const center = right.multiplyScalar((minX + maxX) / 2).addScaledVector(up, (minY + maxY) / 2);
    camera.position.copy(center).addScaledVector(forward, 24);
    camera.lookAt(center);
    const aspect = width / height;
    const halfHeight = Math.max((maxY - minY) * 0.59, (maxX - minX) * 0.58 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    for (const [id, island] of Object.entries(islands)) {
      const projection = island.marker.clone().project(camera);
      placeMarker(id, (projection.x + 1) * width / 2, (1 - projection.y) * height / 2);
    }
  }

  return {
    showLevel, showGates, clearWater, drawWater, waterAt, frame,
    rotate: by => { targetAngle = T.MathUtils.clamp(targetAngle + by, -1.14, 1.14); return targetAngle; },
    sideView: () => { targetAngle = Math.abs(targetAngle - 0.14) > 0.35 ? 0.14 : 0.90; return targetAngle; },
    finish: () => { ceremony = true; targetAngle = -0.27; },
  };
}
