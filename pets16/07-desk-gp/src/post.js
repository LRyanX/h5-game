// 微距镜头：先渲染到带深度的 MSAA 浮点目标，再按深度做散景（焦外按 CoC 圆盘采样）+ 暗角 + 轻微暖色分级，
// shader 末尾做色调映射和 sRGB 输出。
import * as THREE from 'three';

export function makeMacroPost(renderer) {
  const size = new THREE.Vector2();
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture },
      near: { value: 0.1 }, far: { value: 1000 }, focus: { value: 15 }, depthOfField: { value: 6 }, aperture: { value: 8 }, maxR: { value: 12 },
      texel: { value: new THREE.Vector2() }, vig: { value: 0.32 }
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      #include <packing>
      varying vec2 vUv;
      uniform sampler2D tColor, tDepth; uniform float near, far, focus, depthOfField, aperture, maxR, vig; uniform vec2 texel;
      float dz(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
      float coc(float z){ float d = max(abs(z - focus) - depthOfField, 0.0); return clamp(d / max(z, 0.001) * aperture, 0.0, maxR); }
      void main(){
        float zc = dz(vUv), C = coc(zc);
        vec3 acc = texture2D(tColor, vUv).rgb; float wsum = 1.0;
        if (C > 0.5) {
          float rot = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
          for (int i = 1; i < 36; i++) {
            float fi = float(i), r = C * sqrt(fi / 36.0), a = fi * 2.39996323 + rot;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
            float zs = dz(uv), cs = coc(zs);
            float w = clamp(cs - r + 1.0, 0.0, 1.0);
            if (zs > zc) w *= clamp(C - r + 1.0, 0.0, 1.0);
            acc += texture2D(tColor, uv).rgb * w; wsum += w;
          }
        }
        vec3 col = acc / wsum;
        vec2 d = vUv - 0.5; col *= 1.0 - vig * dot(d, d) * 2.0;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    u: mat.uniforms,
    render(scene, camera) {
      renderer.getDrawingBufferSize(size);
      if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
      mat.uniforms.texel.value.set(1 / size.x, 1 / size.y).multiplyScalar(renderer.getPixelRatio());
      mat.uniforms.near.value = camera.near; mat.uniforms.far.value = camera.far;
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(qs, qc);
    }
  };
}
