/* 이페리아의 머릿결: 넓은 붓자국이 세로로 겹친 무광 결. 빛을 받는 획만 띄엄띄엄 밝아진다. 모양은 tools/make_mane.py (KnightHair) */
import * as THREE from 'three';
const VTX = 'attribute vec2 _hair; varying vec2 vHu, vHr;', VSET = 'vHu = uv; vHr = _hair;';
const GL = `varying vec2 vHu, vHr;
  float mnh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  /* 붓자국 한 줄: 폭 w, 길이 l 의 세로 획. 옆 줄과는 또렷하게, 위아래로는 스르르 바뀐다 */
  float mnc(float c, float y, float sd){ float o = mnh(vec2(c, sd + 3.7)); y = y * (.75 + .5 * o) + o * 19.; float r = floor(y); return mix(mnh(vec2(c + sd, r)), mnh(vec2(c + sd, r + 1.)), smoothstep(.62, 1., y - r)); }
  float mnb(float w, float l, float sd, float px){ float x = vHu.x / w + sd * 1.7, c = floor(x - .5), e = clamp(px / w, .07, .5), y = vHu.y / l; return mix(mnc(c, y, sd), mnc(c + 1., y, sd), smoothstep(.5 - e, .5 + e, x - .5 - c)); }
  /* x = 획의 밝기, y = 획마다 조금씩 다른 기울기, z = 윤기가 끊기는 정도 */
  vec3 mane(){ float px = fwidth(vHu.x), sd = vHr.x, k1 = 1. - smoothstep(.35, 1., px / .0052), k2 = 1. - smoothstep(.35, 1., px / .0021); float A = mnb(.0105, .075, sd, px), Bb = mnb(.0052, .050, sd + 11., px), Cc = mnb(.0021, .085, sd + 23., px);
    float h = .5 + (A - .5) * .62 + (Bb - .5) * .46 * k1 + (Cc - .5) * .30 * k2; return vec3(clamp(h, 0., 1.), (A - .5) * .55 + (Bb - .5) * .45 * k1, (A - .5) * .7 + (Bb - .5) * .6 * k1); }
  /* 가닥이 흐르는 쪽 */
  vec3 maneT(vec3 p, vec3 N){ vec3 x = dFdx(p), y = dFdy(p); vec3 t = y * dFdx(vHu.x) - x * dFdy(vHu.x); t -= N * dot(N, t); float l = length(t); return l > 1e-9 ? t / l : normalize(cross(N, vec3(1., .01, 0.))); }
  float maneS(vec3 T, vec3 N, vec3 H, float sh, float p){ float d = dot(normalize(T + N * sh), H); return pow(max(1. - d * d, 0.), p * .5); }
  vec3 maneC(float h, float ao){ return mix(vec3(.0042, .0045, .0049), vec3(.0222, .0226, .0222), h * h) * mix(.35, 1., ao); }`;
/* 햇빛 아래(호숫가) */
export function maneStd() {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); m.name = 'KnightHair'; m.envMapIntensity = .35;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VTX).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VSET);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL).replace('#include <map_fragment>', 'vec3 mn = mane(); diffuseColor.rgb = maneC(mn.x, vHr.y) * 1.6;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .72;')
      .replace('#include <normal_fragment_maps>', 'vec3 mT = maneT(-vViewPosition, normal), mB = cross(normal, mT); vec3 mN = normal; normal = normalize(normal + mB * mn.y * .55);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 V = normalize(vViewPosition), sp = vec3(0.);
        #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 l = directionalLights[i].direction, H = normalize(l + V); float w = smoothstep(-.25, .55, dot(mN, l)); sp += directionalLights[i].color * w * maneS(mT, mN, H, .08 + mn.z * .22, 26.) * .0120 * smoothstep(.30, .85, mn.x) * vec3(.98, 1., .98); }
        #endif
          float f = pow(1. - max(dot(mN, V), 0.), 3.); reflectedLight.directSpecular *= .35; reflectedLight.directSpecular += sp * vHr.y * (.45 + mn.x) ; reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * f * 1.5; }`);
  };
  m.customProgramCacheKey = () => 'mane'; return m;
}
/* 던전 불빛 아래. base = { fl, fogC }, lit = L·D·L2·D2 */
export function maneDg(base, lit) {
  return new THREE.ShaderMaterial({ name: 'KnightHair', uniforms: { fl: base.fl, fogC: { value: base.fogC }, L: lit.L, D: lit.D, L2: lit.L2, D2: lit.D2 },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      ${VTX} varying vec3 vP, vN;
      void main(){ ${VSET}
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 L, D, L2, D2, fogC; uniform vec4 fl; varying vec3 vP, vN; ${GL}
      vec3 mn, T, N0;
      vec3 one(vec3 al, vec3 N, vec3 V, vec3 l, vec3 c){ float nl = dot(N, l), w = max(nl * .7 + .3, 0.); w *= w; vec3 H = normalize(l + V); float g = smoothstep(-.25, .55, dot(N0, l)); return c * (al * w + g * (.45 + mn.x) * maneS(T, N0, H, .08 + mn.z * .22, 26.) * .0200 * smoothstep(.30, .85, mn.x) * vec3(.98, 1., .98)); }
      void main(){ N0 = normalize(vN); vec3 V = normalize(cameraPosition - vP); mn = mane(); T = maneT(vP, N0); vec3 N = normalize(N0 + cross(N0, T) * mn.y * .55), al = maneC(mn.x, vHr.y); float dr = length(D);
        vec3 col = one(al, N, V, D / max(dr, 1e-3), L * 1.15 * mix(.6, 1., clamp(dr, 0., 1.))) + one(al, N, V, normalize(D2), L2);
        if (fl.w > .001) { vec3 k = fl.xyz - vP; float d2 = dot(k, k); col += one(al, N, V, k * inversesqrt(d2), vec3(1., .66, .34) * fl.w / (d2 * 1.4 + 2.2)); }
        col += al * (vec3(.026, .042, .046) * (.75 + .35 * N.y) + L * .12); col += (L * .10 + vec3(.012, .034, .040)) * pow(1. - max(dot(N, V), 0.), 4.) * .45; col *= mix(.4, 1., vHr.y);
        float z = length(cameraPosition - vP); col = mix(col, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(max(col, 0.), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
