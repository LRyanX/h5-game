// Shared materials: triplanar sandstone with world-height strata, dusty clearcoat paint, metals, rubber.
import * as THREE from 'three';
import { noiseTex, strataTex, grainBump } from './tex.js';

export const NOISE = noiseTex(512);
export const STRATA = strataTex(512);
// road centres along z (4 paths, 999 = none), filled per track
export const ROAD = { tex: null, uRZ: { value: new THREE.Vector2(80, -800) } };
{ const d = new Float32Array(4 * 4).fill(0); ROAD.tex = { value: new THREE.DataTexture(d, 1, 4, THREE.RGBAFormat, THREE.FloatType) }; ROAD.tex.value.needsUpdate = true; }
export function setRoad(T) {
  const N = T.N, d = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) for (let c = 0; c < 4; c++) { const p = T.paths[c]; const x = p ? p.xs[i] : NaN; d[i * 4 + c] = isNaN(x) ? 999 : x; }
  const t = new THREE.DataTexture(d, 1, N, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  if (ROAD.tex.value) ROAD.tex.value.dispose();
  ROAD.tex.value = t; ROAD.uRZ.value.set(T.z0, T.z0 - (N - 1) * 0.5);
}

const PERTURB = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
uniform sampler2D tNoise;
vec3 perturbH(vec3 surf_pos, vec3 surf_norm, float h, float k, float faceDir) {
  vec3 dx = dFdx(surf_pos), dy = dFdy(surf_pos);
  vec2 dH = vec2(dFdx(h) / max(length(dx), 1e-4), dFdy(h) / max(length(dy), 1e-4)) * k;
  vec3 sx = normalize(dx), sy = normalize(dy);
  vec3 R1 = cross(sy, surf_norm), R2 = cross(surf_norm, sx);
  float fDet = dot(sx, R1) * faceDir;
  vec3 g = sign(fDet) * (dH.x * R1 + dH.y * R2);
  return normalize(abs(fDet) * surf_norm - g);
}
vec4 tri(vec3 p, vec3 bl) { return texture2D(tNoise, p.zy) * bl.x + texture2D(tNoise, p.xz) * bl.y + texture2D(tNoise, p.xy) * bl.z; }
`;
const WORLD_VARY = /* glsl */`
{
  vec4 rwp = vec4(transformed, 1.0); vec3 rwn = objectNormal;
  #ifdef USE_INSTANCING
  rwp = instanceMatrix * rwp; rwn = mat3(instanceMatrix) * rwn;
  #endif
  vWP = (modelMatrix * rwp).xyz; vWN = normalize(mat3(modelMatrix) * rwn);
}
`;

// Sandstone. opts.road: dirt road with tire ruts along x = 0. opts.dust: how much the flat tops fill with sand.
export function rockMat({ road = 0, dust = 1, scale = 0.045, bump = 1, tint = '#ffffff', deep = 0, sk = 0.02 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.94, metalness: 0, envMapIntensity: 0.55 });
  const U = {
    tNoise: { value: NOISE }, tStrata: { value: STRATA }, uRoad: { value: road }, uDustAmt: { value: dust },
    uScale: { value: scale }, uBump: { value: bump }, uDeep: { value: deep }, uBase: { value: 0 }, uSK: { value: sk },
    uDust: { value: new THREE.Color('#bf8f67') }, uRoadCol: { value: new THREE.Color('#a87c5a') }
  };
  U.tRoad = ROAD.tex; U.uRZ = ROAD.uRZ;
  m.userData.u = U;
  m.customProgramCacheKey = () => 'rock1';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n' + WORLD_VARY);
    s.fragmentShader = PERTURB + `
uniform sampler2D tStrata, tRoad; uniform vec2 uRZ; uniform float uRoad, uDustAmt, uScale, uBump, uDeep, uSK, uBase; uniform vec3 uDust, uRoadCol;
float gH;
` + s.fragmentShader
      .replace('#include <map_fragment>', /* glsl */`
{
  vec3 bl = pow(abs(vWN), vec3(4.0)); bl /= (bl.x + bl.y + bl.z);
  vec3 p = vWP * uScale;
  vec4 N = tri(p, bl), N2 = tri(p * 5.3 + 0.37, bl), N3 = tri(p * 23.0 + 0.71, bl);
  float sy = vWP.y + (N.r - 0.5) * 1.2 + (N.a - 0.5) * 0.4 + (N2.r - 0.5) * 0.2;
  vec4 S = texture2D(tStrata, vec2(sy * uSK, 0.5));
  float crack = max(N.b, N2.b * 0.7);
  vec3 rock = S.rgb * (0.80 + 0.32 * N2.g + 0.18 * N3.g) * (1.0 - crack * 0.45);
  // desert varnish streaks running down the faces
  float streak = texture2D(tNoise, vec2(vWP.x * 0.11 + vWP.z * 0.11, vWP.y * 0.006)).a;
  rock *= mix(1.0, 0.72, smoothstep(0.62, 0.85, streak) * (1.0 - bl.y));
  float up = smoothstep(0.62, 0.92, vWN.y);
  float dustM = clamp(up * uDustAmt * (0.55 + 0.6 * smoothstep(0.25, 0.6, N.a + N2.r * 0.35)), 0.0, 1.0);
  vec3 dirt = uDust * (0.82 + 0.26 * N2.g + 0.12 * N3.r);
  vec3 col = mix(rock, dirt, dustM);
  float h = S.a * 0.55 * (1.0 - up) + N2.g * 0.25 + N3.g * 0.10 - crack * 0.5;
  // road and tyre ruts
  vec4 RP = texture2D(tRoad, vec2(0.5, clamp((uRZ.x - vWP.z) / (uRZ.x - uRZ.y), 0.0, 1.0)));
  float ax = min(min(abs(vWP.x - RP.r), abs(vWP.x - RP.g)), min(abs(vWP.x - RP.b), abs(vWP.x - RP.a)));
  float road = uRoad * (1.0 - smoothstep(3.6, 6.2, ax + (N.r - 0.5) * 3.0)) * up;
  float rut = exp(-pow((ax - 1.08) / 0.30, 2.0));
  float tread = smoothstep(0.2, 0.9, sin(vWP.z * 15.0 + (vWP.x > 0.0 ? 1.3 : 0.0)));
  vec3 rc = uRoadCol * (0.86 + 0.22 * N2.g + 0.12 * N3.g);
  rc = mix(rc, rc * 0.62, rut * (0.7 + 0.3 * tread));
  rc = mix(rc, rc * 1.12, exp(-pow(ax / 0.5, 2.0)) * 0.6); // crown between ruts, loose and lighter
  // wind ripples in the loose sand (not in the ruts), plus broad colour drift
  float rip = sin(dot(vWP.xz, vec2(0.62, 0.78)) * 15.0 + N.r * 9.0 + N2.a * 3.0);
  float ripM = (1.0 - rut) * (0.55 + 0.45 * smoothstep(0.3, 0.7, N.a));
  rc *= 0.93 + 0.14 * N.r + 0.05 * rip * ripM;
  rc = mix(rc, rc * vec3(1.06, 0.97, 0.9), smoothstep(0.45, 0.8, N2.r) * 0.6);
  col = mix(col, rc, road);
  h = mix(h, N3.g * 0.08 + N2.g * 0.06 - rut * 0.10 + rut * tread * 0.012 + rip * ripM * 0.022, road);
  // canyon depth falloff (bounce-shadowed gorge)
  { float dk = pow(smoothstep(-4.0, 0.3, vWP.y - uBase), 1.6); col = mix(col, mix(vec3(0.06, 0.03, 0.025), col * 0.9, dk), uDeep); }
  diffuseColor.rgb *= col;
  gH = h;
}
`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - 0.08 * gH, 0.75, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = perturbH(-vViewPosition, normal, gH, 0.16 * uBump, faceDirection);');
  };
  return m;
}

// Paint / plastic with dust that builds up on the lower panels (per-vertex aDust 0..1) and gets broken up by noise.
const DUST_FRAG = /* glsl */`
varying float vDust; varying vec3 vOP;
float hsh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }
uniform vec3 uDustC; uniform float uDustK;
float gDust;
`;
export function dusty(m, { color = '#b98b62', k = 1, uniform = 0 } = {}) {
  const U = { uDustC: { value: new THREE.Color(color) }, uDustK: { value: k } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = (uniform ? '' : 'attribute float aDust;\n') + 'varying float vDust; varying vec3 vOP;\n' + s.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDust = ${uniform ? uniform.toFixed(3) : 'aDust'}; vOP = position;`);
    s.fragmentShader = DUST_FRAG + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float n = vnoise(vOP * 7.0) * 0.6 + vnoise(vOP * 23.0) * 0.4;
  float spl = vnoise(vOP * 41.0);
  gDust = clamp(smoothstep(0.35, 0.95, vDust * uDustK + (n - 0.5) * 0.55) * (0.6 + 0.3 * spl), 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uDustC * (0.85 + 0.3 * n), gDust * 0.92);
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, gDust);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, gDust);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= (1.0 - gDust);\n#endif');
  };
  m.customProgramCacheKey = () => 'dust' + (uniform ? uniform.toFixed(3) : 'a');
  return m;
}

const GRAIN = grainBump();
export function truckMats() {
  return {
    paint: dusty(new THREE.MeshPhysicalMaterial({ color: '#0f8f86', metalness: 0.35, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25 })),
    accent: dusty(new THREE.MeshPhysicalMaterial({ color: '#f08a3c', metalness: 0.2, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 })),
    plastic: dusty(new THREE.MeshStandardMaterial({ color: '#232325', roughness: 0.72, bumpMap: GRAIN, bumpScale: 0.6, envMapIntensity: 0.6 }), { k: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#2a4048', metalness: 0.2, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.4, reflectivity: 1 }),
    cage: new THREE.MeshPhysicalMaterial({ color: '#2b2e33', metalness: 0.85, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.1 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#e8e8ec', metalness: 1, roughness: 0.12, envMapIntensity: 1.4 }),
    alu: new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 1, roughness: 0.3, envMapIntensity: 1.2 }),
    bronze: dusty(new THREE.MeshPhysicalMaterial({ color: '#b48a4e', metalness: 1, roughness: 0.26, clearcoat: 0.4, envMapIntensity: 1.3 }), { uniform: 0.35 }),
    spring: new THREE.MeshPhysicalMaterial({ color: '#f4a261', metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.1 }),
    shock: new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.9, roughness: 0.25, envMapIntensity: 1.2 }),
    rubber: dusty(new THREE.MeshStandardMaterial({ color: '#1d1b1a', roughness: 0.9, bumpMap: GRAIN, bumpScale: 1.2, envMapIntensity: 0.4 }), { color: '#8a6648', uniform: 0.42 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff7e6', emissive: '#fff1cf', emissiveIntensity: 1.4, roughness: 0.15 }),
    lampAmber: new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a2a', emissiveIntensity: 0.8, roughness: 0.2 }),
    tail: new THREE.MeshStandardMaterial({ color: '#b3121b', emissive: '#c0101a', emissiveIntensity: 0.6, roughness: 0.2 }),
    reflector: new THREE.MeshStandardMaterial({ color: '#d9dde2', metalness: 1, roughness: 0.08, envMapIntensity: 1.6 }),
    dark: new THREE.MeshStandardMaterial({ color: '#121214', roughness: 0.6, metalness: 0.4 })
  };
}

// Canyon environment for glass and paint only: warm sky, red cliffs ring, sand floor, sun.
export function canyonEnv(renderer) {
  const sc = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vD; void main(){ float h = vD.y; vec3 c = mix(vec3(0.95,0.75,0.55), vec3(0.45,0.62,0.85), smoothstep(0.0,0.3,h)); c = mix(c, vec3(0.2,0.36,0.66), smoothstep(0.3,0.9,h)); if (h < 0.0) c = vec3(0.55,0.36,0.24); gl_FragColor = vec4(c,1.0); }' }));
  sc.add(sky);
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 128; const g = cv.getContext('2d');
  for (let y = 0; y < 128; y += 4) { const k = Math.sin(y * 0.37) * 0.5 + 0.5; g.fillStyle = `rgb(${150 + 50 * k},${60 + 40 * k},${35 + 25 * k})`; g.fillRect(0, y, 16, 4); }
  const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 26, 48, 1, true), new THREE.MeshBasicMaterial({ map: ct, side: THREE.BackSide }));
  ring.position.y = 6; sc.add(ring);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b98a62' })); floor.position.y = -6; sc.add(floor);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 5) }));
  sun.position.set(-40, 42, 80).setLength(90); sc.add(sun);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(sc, 0.02).texture; pm.dispose();
  return t;
}
