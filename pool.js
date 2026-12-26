/* 바닥에 고이는 피: 그림을 늘리지 않는다. 무늬는 땅에 붙어 있고, 물이 차오르듯 가장자리만 기어 나간다 */
import * as THREE from 'three';
export function makeBloodPool() {
  const u = { r: { value: 0 }, seed: { value: 0 }, rain: { value: 0 }, t: { value: 0 }, sun: { value: new THREE.Vector3(.35, .62, -.70).normalize() }, k: { value: 1 } }, m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uR: u.r, uSd: u.seed, uRn: u.rain, uTm: u.t, uSun: u.sun, uK: u.k });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz; vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vP; varying vec3 vWp; uniform float uR, uSd, uRn, uTm, uK; uniform vec3 uSun;
      float bhs(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float bvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bhs(i), bhs(i + vec2(1., 0.)), f.x), mix(bhs(i + vec2(0., 1.)), bhs(i + vec2(1., 1.)), f.x), f.y); }
      float bfb(vec2 p){ return bvn(p) * .52 + bvn(p * 2.07 + 7.3) * .27 + bvn(p * 4.3 + 1.7) * .14 + bvn(p * 9.1 + 4.1) * .07; }
      /* 피의 높이: 흙의 낮은 곳을 먼저 채우며 번진다 */
      float bH(vec2 p){ vec2 q = p + uSd * 3.7; float a = uSd * 6.283, d = length(p * vec2(1.10, .92)); d = min(d, length(p - vec2(cos(a), sin(a)) * .24) + .13); d = min(d, length(p - vec2(cos(a + 2.3), sin(a + 2.3)) * .20) + .17); float g = smoothstep(.02, .30, uR); return uR - d + (bfb(q * 2.6) - .5) * .62 * g + (bfb(q * 9.) - .5) * .13 * g + (bvn(q * 46.) - .5) * .022; }`)
      .replace('#include <map_fragment>', `
      if (uR < .004) discard; float H = bH(vP), w = max(fwidth(H), .003), al = smoothstep(0., .010 + w, H), hw = mix(.055, .26, uRn), so = smoothstep(-hw, 0., H) * (1. - al) * mix(.50, .62, uRn) * (.55 + .75 * bfb(vP * 24. + uSd)); if (al + so < .012) discard;
      float th = smoothstep(0., .17, H), e = .006, ed = smoothstep(.055, .004, H); vec2 q = vec2(bH(vP + vec2(e, 0.)) - H, bH(vP + vec2(0., e)) - H) / e;
      vec2 rp = vec2(0.); if (uRn > .01) { vec2 c = vP * 5.5 + vec2(uSd * 9., 0.), i = floor(c), f = fract(c) - .5; float ph = fract(uTm * 1.7 + bhs(i) * 7.), l = length(f); rp = f / max(l, .02) * sin((l - ph * .5) * 60.) * smoothstep(.10, .0, abs(l - ph * .5)) * (1. - ph) * .5 * uRn; }
      vec3 N = normalize(vec3(-q.x * ed * .75 + (bvn(vP * 21.) - .5) * .05 + rp.x, 1., -q.y * ed * .75 + (bvn(vP * 21. + 9.) - .5) * .05 + rp.y)), Vv = normalize(cameraPosition - vWp), Hf = normalize(Vv + uSun);
      float fr = .03 + .60 * pow(1. - max(dot(N, Vv), 0.), 5.), sp = pow(max(dot(N, Hf), 0.), 220.) * mix(1.1, .55, ed) + pow(max(dot(N, Hf), 0.), 30.) * .035; vec3 deep = mix(vec3(.115, .0040, .0034), vec3(.034, .0011, .0011), th), wet = deep + (vec3(.42, .34, .27) * fr + vec3(1., .82, .62) * sp) * uK;
      diffuseColor = vec4(mix(mix(vec3(.050, .010, .007), vec3(.105, .012, .010), uRn), wet, al), max(al * mix(.90, .985, th), so));`);
  };
  m.customProgramCacheKey = () => 'bpool'; const o = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2), m); o.u = u; o.visible = false;
  o.start = () => { u.r.value = 0; u.seed.value = Math.random(); }; o.grow = t => { u.t.value = t; u.r.value = .70 * (1 - Math.exp(-Math.max(0, t) * .40)); }; return o;      // 처음에는 빠르게, 갈수록 더디게
}
