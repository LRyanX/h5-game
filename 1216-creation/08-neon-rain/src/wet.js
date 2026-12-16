// Wet-road planar reflection: a half-res mirror render (three's Reflector, kept invisible) that the
// asphalt shader samples with normal-map ripples and a roughness-driven, dithered vertical smear.
// Puddles (low roughness) mirror crisply, dry asphalt only gets a soft streak. One extra low-res pass.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export function makeWet(renderer, scene, mat, { scale = 0.5, strength = 1.0 } = {}) {
  const size = new THREE.Vector2(); renderer.getDrawingBufferSize(size);
  const refl = new Reflector(new THREE.PlaneGeometry(8000, 8000), { textureWidth: size.x * scale, textureHeight: size.y * scale, clipBias: 0.003, multisample: 0 });
  refl.rotation.x = -Math.PI / 2; refl.renderOrder = -10; refl.frustumCulled = false;
  refl.material.colorWrite = false; refl.material.depthWrite = false;
  refl.updateMatrixWorld(true);
  const ob = refl.onBeforeRender;
  refl.onBeforeRender = function (...a) {
    this.getReflectionCamera(a[2]).layers.set(0); // mirror skips layer-1 road decals (and the road itself)
    ob.apply(this, a);
  };
  scene.add(refl);
  const U = {
    tRefl: { value: refl.getRenderTarget().texture },
    uTexM: refl.material.uniforms.textureMatrix,
    uInv: { value: refl.matrixWorld.clone().invert() },
    uWet: { value: strength }, uSpd: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / (size.x * scale), 1 / (size.y * scale)) }
  };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uTexM; uniform mat4 uInv; varying vec4 vReflUv;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvReflUv = uTexM * uInv * (modelMatrix * vec4(transformed,1.0));');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tRefl; uniform float uWet; uniform float uSpd; uniform vec2 uTexel; varying vec4 vReflUv;')
      .replace('#include <opaque_fragment>', `
        {
          float wet = 1.0 - smoothstep(0.04, 0.75, roughnessFactor);
          vec2 ruv = vReflUv.xy / vReflUv.w;
          ruv += (normal.xy - normalize(vNormal).xy) * (0.006 + 0.012 * roughnessFactor); // gentle ripples
          float edge = smoothstep(0.0, 0.06, ruv.y) * smoothstep(1.0, 0.94, ruv.y) * smoothstep(0.0, 0.03, ruv.x) * smoothstep(1.0, 0.97, ruv.x);
          float r = 2.0 + 34.0 * roughnessFactor + uSpd * (10.0 + 14.0 * roughnessFactor);                           // smear length (texels per tap)
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; // IGN dither
          vec3 rc = vec3(0.0); float wsum = 0.0;
          for (int i = -4; i <= 4; i++) {
            float fi = float(i) + jit, w = 1.0 - abs(fi) / 5.0;
            rc += texture2D(tRefl, ruv + vec2(fi * 0.06, fi) * uTexel * r).rgb * w; wsum += w;
          }
          rc /= wsum;
          float nv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
          float fres = 0.08 + 0.92 * pow(1.0 - nv, 4.0);
          outgoingLight += rc * edge * uWet * fres * (0.35 + 0.65 * wet);
        }
        #include <opaque_fragment>`);
  };
  mat.needsUpdate = true;
  renderer.onFit(() => {
    renderer.getDrawingBufferSize(size);
    refl.getRenderTarget().setSize(Math.max(2, size.x * scale), Math.max(2, size.y * scale));
    U.uTexel.value.set(1 / (size.x * scale), 1 / (size.y * scale));
  });
  // the mirror plane follows the road height under the car (ramps, helix, bridge)
  const setY = y => { if (Math.abs(refl.position.y - y) < 0.01) return; refl.position.y = y; refl.updateMatrixWorld(true); U.uInv.value.copy(refl.matrixWorld).invert(); };
  return { refl, U, setY };
}
