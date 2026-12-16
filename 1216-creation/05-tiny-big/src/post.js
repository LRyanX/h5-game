// 微距景深 + 暗角：场景先渲染到带深度的 MSAA 半浮点目标，再用一个全屏 shader 按深度做圆形散景模糊，
// 最后在 shader 里做 ACES 色调映射和 sRGB 输出（与直接渲染到屏幕一致）。
import * as THREE from 'three';

export function makeLensPost(renderer) {
  const size = new THREE.Vector2();
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture },
      near: { value: 0.05 }, far: { value: 400 }, focus: { value: 3 }, range: { value: 0 }, strength: { value: 10 }, maxR: { value: 10 },
      texel: { value: new THREE.Vector2() }, vig: { value: 0.28 }
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      #include <packing>
      varying vec2 vUv;
      uniform sampler2D tColor, tDepth; uniform float near, far, focus, range, strength, maxR, vig; uniform vec2 texel;
      float vz(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
      float coc(float z){ return clamp(max(abs(z - focus) - range, 0.0) / z * strength, 0.0, maxR); }
      void main(){
        float zc = vz(vUv), C = coc(zc);
        vec3 sum = texture2D(tColor, vUv).rgb; float ws = 1.0;
        if (C > 0.6) {
          const int N = 40; const float GA = 2.39996323;
          float rot = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
          for (int i = 1; i < N; i++) {
            float fi = float(i), r = C * sqrt(fi / float(N));
            vec2 o = vec2(cos(fi * GA + rot), sin(fi * GA + rot)) * r;
            vec2 uv = vUv + o * texel;
            float zs = vz(uv), cs = coc(zs);
            float w = clamp(cs - r + 1.0, 0.0, 1.0);
            if (zs > zc) w *= clamp(C - r + 1.0, 0.0, 1.0);
            sum += texture2D(tColor, uv).rgb * w; ws += w;
          }
        }
        vec3 col = sum / ws;
        vec2 d = vUv - 0.5; col *= 1.0 - vig * dot(d, d) * 2.2;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    uniforms: mat.uniforms,
    render(scene, camera) {
      renderer.getDrawingBufferSize(size);
      if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
      const pr = renderer.getPixelRatio();
      mat.uniforms.texel.value.set(1 / size.x, 1 / size.y).multiplyScalar(pr); // 半径按 CSS 像素
      mat.uniforms.near.value = camera.near; mat.uniforms.far.value = camera.far;
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(qs, qc);
    }
  };
}
