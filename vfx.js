// hedĕra — 실시간 VFX. 그림을 붙이지 않고 셰이더로 부피(레이마칭)·입자·충격파를 직접 계산한다
import * as THREE from 'three';

export const VT = { value: 0 };                   // 모든 이펙트가 함께 쓰는 시계
const NOISE = `
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.52 + vn(p*2.07+7.1)*.27 + vn(p*4.3+3.7)*.14 + vn(p*8.9+1.3)*.07; }
float fb2(vec3 p){ return vn(p)*.62 + vn(p*2.13+5.3)*.38; }
`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };      // 빛(더하기)과 연기(가리기)를 한 번에 섞는다
const quad = new THREE.PlaneGeometry(2, 2);
const BB = 'varying vec2 vU; uniform float size; void main(){ vU = position.xy; vec4 mv = modelViewMatrix * vec4(0.,0.,0.,1.); mv.xy += position.xy * size * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * mv; }';
const mesh = (mat, order = 40) => { const m = new THREE.Mesh(quad, mat); m.frustumCulled = false; m.renderOrder = order; m.visible = false; return m; };

/* ---------- 검은 불꽃: 몸을 감싸고 타오르는 부피. 두꺼운 곳은 빛을 삼키는 검정, 얇은 가장자리만 보랏빛으로 달아오른다 ---------- */
export function blackFire() {
  const g = new THREE.Group(), k = { value: 0 }, mk = front => mesh(new THREE.ShaderMaterial({ ...PRE, uniforms: { t: VT, k, fr: { value: front } },
    vertexShader: `varying vec2 vU; uniform float fr; void main(){ vU = vec2(position.x * 1.45, (position.y * .5 + .5) * 3.7); vec3 c = (modelMatrix * vec4(0.,0.,0.,1.)).xyz, d = cameraPosition - c; d.y = 0.; d = normalize(d); vec3 r = vec3(d.z, 0., -d.x); vec3 w = c + r * vU.x + vec3(0., vU.y - .12, 0.) + d * mix(-.30, .42, fr); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vU; uniform float t, k, fr;${NOISE}
    float dens(vec3 p){ float y = p.y, R = mix(.62, .30, smoothstep(0., 2.6, y)) * smoothstep(-.12, .22, y), base = R - length(p.xz * vec2(1., .9)) - smoothstep(1.7, 3.5, y) * .75 - (1. - k) * 1.1; if (base + .45 * (.95 + y * .75) < -.06) return -1.; vec3 q = vec3(p.x * 2.5, y * 1.05 - t * 2.35, p.z * 2.5); float w = fb2(vec3(p.x*1.3, y*.8 - t*1.3, p.z*1.3 + 9.)); q.x += (w - .5) * 2.4; q.z += (w - .5) * 1.4;
      float n = fbm(q); float lick = (n - .47) * (.95 + y * .75);
      return base + lick; }
    void main(){ if (k < .004) discard; vec3 col = vec3(0.); float a = 0.; float j = h13(vec3(gl_FragCoord.xy, t * 60.)); const int N = ${front ? 9 : 14};
      for (int i = 0; i < N; i++) { float z = mix(${front ? '0., .72' : '-.72, .25'}, (float(i) + j) / float(N)); vec3 p = vec3(vU.x, vU.y, z); float d = dens(p); if (d < -.06) continue;
        float body = smoothstep(0., .16, d), rim = smoothstep(-.06, .015, d) * (1. - smoothstep(.02, .11, d)); float h = clamp(p.y / 3., 0., 1.);
        vec3 hot = mix(vec3(.95,.20,2.5), vec3(.20,.02,.85), h); float da = body * .8; col += (1. - a) * hot * rim * .17 * (1. - h * .55); a += (1. - a) * da; if (a > .985) break; }
      float f = fr > .5 ? smoothstep(1.15, .15, vU.y) * .62 : 1.; f *= smoothstep(1.45, 1.15, abs(vU.x)); gl_FragColor = vec4(col * f, a * f);${END}` }), front ? 42 : 38);
  const back = mk(0), fore = mk(1); g.add(back, fore);
  // 바닥에 번지는 검은 얼룩과 갈라진 보랏빛 금
  const fl = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...PRE, uniforms: { t: VT, k }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform float t, k;${NOISE} void main(){ float r = length(vU), a = atan(vU.y, vU.x); vec3 q = vec3(cos(a) * 2.2, sin(a) * 2.2, r * 2.4 - t * .5); float n = fbm(q); float edge = k * .95 - r - (n - .5) * 1.1; float body = smoothstep(0., .32, edge); float cr = abs(fb2(vec3(vU * 5., t * .12)) - .5); float c = smoothstep(.035, 0., cr) * smoothstep(.02, .35, edge) * (.6 + .4 * sin(t * 5. + r * 9.)); gl_FragColor = vec4(vec3(1.1,.2,2.8) * c * .9, body * .88);${END}` }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = .022; fl.scale.setScalar(1.75); fl.renderOrder = 5; fl.frustumCulled = false; g.add(fl);
  const em = swarm(230, 'rise', { a: [2.4, .6, 6.5], b: [.10, .02, .5], size: .011, len: .055, life: 1.7 }); em.mesh.visible = true; g.add(em.mesh); const ash = swarm(130, 'rise', { a: [.0, .0, .0], b: [0, 0, 0], size: .013, len: .012, life: 2.4, dark: 1 }); ash.mesh.visible = true; g.add(ash.mesh);
  g.k = k; g.set = v => { k.value = v; back.visible = fore.visible = fl.visible = v > .004; em.u.amt.value = v; ash.u.amt.value = v; }; g.set(0); return g;
}

/* ---------- 입자 떼: 위치를 정점 셰이더가 시간으로 직접 계산한다. 속도 방향으로 길게 늘어나는 불티 ---------- */
export function swarm(n, mode, o) {
  const geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); geo.setAttribute('sd', new THREE.InstancedBufferAttribute(s, 4)); geo.instanceCount = n;
  const u = { t: VT, u0: { value: 0 }, amt: { value: 1 }, ca: { value: new THREE.Vector3(...o.a) }, cb: { value: new THREE.Vector3(...o.b) }, size: { value: o.size }, len: { value: o.len }, life: { value: o.life }, pw: { value: o.power || 1 }, dark: { value: o.dark || 0 }, rad: { value: o.rad || 0 } };
  const PATH = {
    rise: `float ph = fract(sd.x + t / (life * (.7 + sd.y * .7))); age = ph; float b = ph + e; float a = sd.z * 6.283 + b * (1.8 + sd.w * 3.); float r = (.22 + sd.w * .62) * (1. - b * .35); return vec3(cos(a) * r + sin(t * 1.7 + sd.x * 40. + b * 6.) * .1, b * (1.5 + sd.y * 1.7), sin(a) * r);`,
    burst: `age = clamp(u0 / (life * (.45 + sd.w * .55)), 0., 1.); float b = max(0., u0 + e * .06); float th = sd.x * 6.283, cz = sd.y * 2. - 1., sz = sqrt(1. - cz * cz); vec3 v = vec3(cos(th) * sz, cz, sin(th) * sz) * pw * (.25 + sd.z * sd.z * 1.35); return v * (1. - exp(-b * 4.2)) / 4.2 * 4. + vec3(0., -1.9 * b * b * pw * .35, 0.) + rad * vec3(cos(sd.w * 40.) * .8, (fract(sd.z * 17.3) - .5) * 5.4, sin(sd.w * 40.) * .8);`,
    gather: `float st = sd.w * .45; age = clamp((u0 - st) / (life * .55), 0., 1.); float b = clamp(age + e, 0., 1.); float q = b * b * (3. - 2. * b); float a = sd.x * 6.283 + q * (2.6 + sd.y * 2.); float r = mix(1.1 + sd.z * 1.7, .10 + sd.z * .16, q); return vec3(cos(a) * r, mix(sd.y * 2.6 - .2, .15 + sd.y * 1.65, q), sin(a) * r);` }[mode];
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec4 sd; uniform float t, u0, amt, size, len, life, pw, rad; varying vec2 vU; varying float vA; float age; vec3 path(float e){ ${PATH} }
    void main(){ vec3 q = path(-.045), p = path(0.); vec4 a = modelViewMatrix * vec4(p, 1.), b = modelViewMatrix * vec4(q, 1.); vec2 d = a.xy / -a.z - b.xy / -b.z; float L = length(d); d = L > 1e-5 ? d / L : vec2(0., 1.); vec2 nr = vec2(-d.y, d.x); float s = size * (.45 + sd.z * .9) * (1. - age * .6); vU = position.xy; float st = s + min(len * (.5 + sd.w), L * -a.z * 1.4); a.xy += d * position.y * st + nr * position.x * s;
      vA = smoothstep(0., .1, age) * (1. - smoothstep(.55, 1., age)) * step(sd.y * .98, amt) * (.6 + .4 * sin(t * (22. + sd.x * 30.) + sd.w * 40.)); if (age <= 0. || age >= 1.) vA = 0.; vA *= smoothstep(.45, 1.5, -a.z); gl_Position = projectionMatrix * a; if (vA < .003) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `uniform vec3 ca, cb; uniform float dark; varying vec2 vU; varying float vA; void main(){ float r = length(vU), a = smoothstep(1., .1, r); if (dark > .5) { gl_FragColor = vec4(vec3(.004), a * vA); } else { vec3 c = mix(cb, ca, vA) + ca * smoothstep(.45, 0., r) * .8; gl_FragColor = vec4(c * a, a * vA); }${END}` }));
  m.frustumCulled = false; m.renderOrder = 44; m.visible = false; return { mesh: m, u };
}

/* ---------- 폭발·연기: 노이즈로 부푸는 공을 레이마칭. 온도가 식으며 흰빛 → 주황 → 검은 연기로 변한다 ---------- */
const ballMat = steps => new THREE.ShaderMaterial({ ...PRE, uniforms: { t: VT, u: { value: 0 }, seed: { value: 0 }, size: { value: 1 }, heat: { value: 1 }, tint: { value: new THREE.Color(0x2a2420) }, op: { value: 1 } }, vertexShader: BB,
  fragmentShader: `varying vec2 vU; uniform float t, u, seed, heat, op; uniform vec3 tint;${NOISE}
  vec3 bb(float x){ x = clamp(x, 0., 1.6); return vec3(1.5, .36, .05) * x * x + vec3(.9, .95, .5) * pow(max(0., x - .5), 2.) * 2.2; }
  float den(vec3 p, float R, out float n){ n = .5; if (R - length(p) + .625 * (.55 + u * .45) < 0.) return -1.; vec3 q = p * (3.7 - u * 1.1) + vec3(seed, -u * 1.9, seed * 1.7); n = fbm(q + fb2(q * .8 + 3.) * .9); return R - length(p) + (n - .5) * 1.25 * (.55 + u * .45); }
  void main(){ float r2 = dot(vU, vU); if (r2 > 1.) discard; float e = 1. - pow(max(0., 1. - u), 3.2), R = mix(.18, .66, e); vec3 col = vec3(0.); float a = 0., j = h13(vec3(gl_FragCoord.xy, t * 60.)), zz = sqrt(1. - r2); const int N = ${steps};
    for (int i = 0; i < N; i++) { vec3 p = vec3(vU, mix(zz, -zz, (float(i) + j) / float(N))); float n, d = den(p, R, n); if (d < 0.) continue; float s = smoothstep(0., .08, d) * (1. - smoothstep(.55, 1., u + (1. - n) * .25)) * op, T = heat * (1.35 - u * 2.35 + (n - .5) * 3. - length(p) / R * .28 + (d < .1 ? .12 : 0.));
      float lit = .35 + .65 * smoothstep(-.6, .7, p.y + (n - .5) * 1.6); float da = s * ${(7.5 / steps).toFixed(3)}; col += (1. - a) * da * (tint * lit + (T > 0. ? bb(T) * 1.25 : vec3(0.))); a += (1. - a) * da * (.55 + .45 * smoothstep(.9, .2, T)); if (a > .985) break; }
    float f = smoothstep(1., .72, r2); gl_FragColor = vec4(col * f, a * f);${END}` });

/* ---------- 섬광: 총구 불꽃·쇠 부딪히는 빛. 갈래마다 길이가 다른 불꽃 혀 + 가로로 번지는 렌즈 빛 ---------- */
export const flareMat = (col = [3.4, 1.7, .5], streak = 1) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { u: { value: 0 }, seed: { value: 0 }, size: { value: 1 }, col: { value: new THREE.Vector3(...col) }, st: { value: streak } }, vertexShader: BB,
  fragmentShader: `varying vec2 vU; uniform float u, seed, st; uniform vec3 col;${NOISE} void main(){ vec2 p = vU; float r = length(p), a = atan(p.y, p.x); vec3 q = vec3(cos(a), sin(a), 0.) * 2.6 + seed; float tg = pow(vn(q) * .6 + vn(q * 2.7) * .5, 3.2) * 1.5; float g = (1. - u); float R = (.16 + tg * .85) * (.55 + .6 * sqrt(u)); float body = smoothstep(R, R * .15, r) * (.55 + .8 * vn(vec3(p * 9., seed + u * 3.))); float core = exp(-r * r * 60.) * 2.6 + exp(-r * 9.) * .5; float s = st * exp(-abs(p.y) * 70.) * exp(-abs(p.x) * 3.2) * 1.2; float v = (body * 1.3 + core + s) * g * g * smoothstep(1., .75, r); vec3 c = col * v + vec3(1.5,1.4,1.2) * core * g * g; gl_FragColor = vec4(c, 1.);${END}` });
export const flareMesh = (size, col, streak) => { const m = mesh(flareMat(col, streak), 46); m.material.uniforms.size.value = size; m.onBeforeRender = () => { }; return m; };

/* ---------- 머리에 붙은 푸른 불: 두개골을 감싸고 위로 날름거리는 불꽃. 머리가 불꽃 가운데를 가린다 ---------- */
export function headFire(seed = 0) {
  const u = { t: VT, k: { value: 0 }, a: { value: 1 }, seed: { value: seed }, size: { value: .98 } }, mk = front => mesh(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...u, fr: { value: front } },
    vertexShader: `varying vec2 vU; uniform float size, fr; void main(){ vU = position.xy; vec4 mv = viewMatrix * vec4(modelMatrix[3].xyz, 1.); mv.xy += (position.xy + vec2(0., .34)) * size * length(modelMatrix[0].xyz); mv.z += mix(-.12, .36, fr); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; uniform float t, k, a, seed, fr;${NOISE} void main(){ vec2 p = vU; float y = p.y + .36; vec3 q = vec3(p.x * 2.6, p.y * 1.7 - t * 2.5, seed + t * .35); float n = fbm(q + fb2(q * 1.4 + 2.) * .7), up = smoothstep(-.1, 1.2, y); p.x += (n - .5) * .55 * up + sin(t * 3. + seed + y * 4.) * .05 * up;
      float R = mix(.46, .02, pow(clamp(y / 1.28, 0., 1.), .8)), d = y < 0. ? .46 - length(vec2(p.x, y * 1.15)) : R - abs(p.x); d += (n - .5) * (.34 + up * .5) - (1. - k) * .6; float b = smoothstep(-.02, .30, d), e = smoothstep(-.04, .05, d) * (1. - smoothstep(.05, .22, d)); vec2 w = 1. - smoothstep(vec2(.78), vec2(1.), abs(vU)); float m = w.x * w.y * k * a;
      vec3 c = vec3(.012, .10, .62) * b + vec3(.05, .34, 1.05) * b * b * .7 + vec3(.05, .30, 1.15) * e; c *= mix(1., .10 + .55 * e * up, fr) * (.75 + .5 * n); gl_FragColor = vec4(c * m, m);${END}` }), front ? 45 : 37);
  const g = new THREE.Group(), b = mk(0), f = mk(1); b.visible = f.visible = true; g.add(b, f); g.u = u; return g;
}

/* ---------- 바닥 충격파 고리 ---------- */
const ringMat = () => new THREE.ShaderMaterial({ ...PRE, uniforms: { t: VT, u: { value: 0 }, col: { value: new THREE.Vector3(.4, 1.4, 4) } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vU; uniform float t, u; uniform vec3 col;${NOISE} void main(){ float r = length(vU), a = atan(vU.y, vU.x), R = 1. - pow(max(0., 1. - u), 2.6); float n = fbm(vec3(cos(a) * 3.5, sin(a) * 3.5, r * 5. - t * 1.5)); float x = r - R * .92 - (n - .5) * .16; float line = exp(-x * x * 2600.) + exp(-x * x * 260.) * .35, trail = smoothstep(-.42, 0., x) * step(x, 0.) * pow(n, 2.4) * 1.5; float f = (1. - u) * (1. - u); gl_FragColor = vec4(col * (line + trail) * f, 0.);${END}` });

/* ---------- 푸른 잔상: 몸의 윤곽만 빛나고(프레넬) 안쪽은 노이즈로 부서진다 ---------- */
export const ghostMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { t: VT, op: { value: 0 }, dis: { value: 0 } },
  vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN, vV, vW; void main(){\n#include <skinbase_vertex>\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vV = -mv.xyz; vN = normalMatrix * objectNormal; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying vec3 vN, vV, vW; uniform float t, op, dis;${NOISE} void main(){ if (op < .003) discard; float fr = pow(clamp(1. - abs(dot(vN, normalize(vV))) / max(1e-4, length(vN)), 0., 1.), 2.2); float n = fb2(vec3(vW.x * 7., vW.y * 5. - t * 1.8, vW.z * 7.)); float c = n - dis; if (c < 0.) discard; float edge = smoothstep(.09, 0., c); float sc = .75 + .25 * sin(vW.y * 190. - t * 14.); vec3 col = vec3(.12,.55,2.2) * fr * 2.1 * sc + vec3(.02,.09,.32) * n + vec3(.25,.9,2.4) * edge * .75 * step(.02, dis); gl_FragColor = vec4(col * op * .68, 1.);${END}` });

/* 실제 몸: 발끝부터 푸른 불씨가 타오르며 형체가 맺힌다 (rv = 맺힌 높이) / 해골: 검은 불꽃이 켜지면 윤곽에 보랏빛이 돈다 */
const patchMat = (m, fn, key) => { const c = m.clone(); c.onBeforeCompile = fn; c.customProgramCacheKey = () => key; return c; };
/* 주인공의 몸: u = { rv 맺힌 높이, dz 먼지로 부서진 정도 }. 팔다리는 hero.js 가 뼈로 움직인다 */
export function bodyPatch(root, u) {
  const vs = s => { Object.assign(s.uniforms, { rv: u.rv, dz: u.dz, vt: VT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw; varying vec3 vRest; varying float vOrd;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvRest = position - vec3(0., .95, 0.); vOrd = position.y / 1.9;').replace('#include <project_vertex>', '#include <project_vertex>\nvRw = (modelMatrix * vec4(transformed, 1.)).xyz;'); };
  const cutF = '#include <clipping_planes_fragment>\nfloat rvE = 0., ash = 0.; if (dz > .001) { float o = vOrd * .78 + (fbm(vRest * 9.) - .5) * .5 + (vn(vRest * 95.) - .5) * .09 + .11; if (o < dz) discard; ash = smoothstep(dz + .34, dz + .03, o); }';
  root.traverse(o => { if (!o.isSkinnedMesh) return; o.material = patchMat(o.material, s => { vs(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRw, vRest; varying float vOrd; uniform float rv, vt, dz;${NOISE}`).replace('#include <clipping_planes_fragment>', cutF + ' if (rv < 8.) { float c = rv - vRw.y + (fbm(vRw * vec3(7., 5., 7.)) - .5) * .8; if (c < 0.) discard; rvE = exp(-c * 9.); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1., ash); { float g = dot(diffuseColor.rgb, vec3(.3,.6,.1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.275,.25) * (.55 + .7 * vn(vRest * 60.)) + g * .25, ash); }').replace('#include <opaque_fragment>', 'outgoingLight += vec3(.16, .75, 2.6) * rvE * 1.3;\n#include <opaque_fragment>'); }, 'body');
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { vs(s); s.vertexShader = s.vertexShader.replace('varying vec3 vRw; varying vec3 vRest;', 'varying vec3 vRw; varying vec3 vRest; uniform float rv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRw, vRest; varying float vOrd; uniform float dz;${NOISE}`).replace('#include <clipping_planes_fragment>', cutF); }; d.customProgramCacheKey = () => 'bodyD'; o.customDepthMaterial = d; }); }
/* 몸이 부서져 생기는 먼지: 실제 몸 표면에서 태어나 바람에 날리고, 일부는 바닥에 내려앉아 남는다 */
export function ashPile() {
  const u = { k: { value: 0 }, s: { value: 0 }, lit: { value: 1 }, sk: { value: new THREE.Vector2() } }, m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, uniforms: u, vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float k, s, lit; uniform vec2 sk;${NOISE} float H(vec2 p){ return fbm(vec3(p * 3.1, 2.)) * .6 + fbm(vec3(p * 13., 5.)) * .28 + vn(vec3(p * 90., 1.)) * .12; } void main(){ vec2 p = vP; p.x += (fbm(vec3(vP * 1.6, 9.)) - .5) * .5; float d = 1. - length(p / vec2(.52, 1.12)); float h = H(vP), a = smoothstep(.0, .55, d + (h - .5) * 1.5) * smoothstep(0., .35, k - (vP.y * -.38 + .42) * .75); float gx = H(vP + vec2(.012, 0.)) - h, gy = H(vP + vec2(0., .012)) - h; float l = clamp(.72 + (gx * 1.0 - gy * .6) * 2.6, .45, 1.25); vec3 c = vec3(.250,.178,.112) * l * lit * (.75 + .5 * vn(vec3(vP * 210., 3.)));
      vec2 q = vP - sk; float ao = exp(-dot(q, q) * 95.) * s; a = max(a * .9, ao * .85); c *= 1. - ao * .9; gl_FragColor = vec4(c, a);${END}` })); m.renderOrder = 6; m.visible = false; m.u = u; return m; }
export function dustBody(n) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), S = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('sd', new THREE.BufferAttribute(S, 4)); const u = { t: { value: 0 }, D: { value: 5 }, px: { value: 600 }, lit: { value: 1 }, wind: { value: new THREE.Vector3(.7, .1, .25) } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute vec4 sd; uniform float t, D, px; uniform vec3 wind; varying float vA, vC;${NOISE} void main(){ float a = t - sd.x * D, stay = step(sd.y, .36); vec3 p = position; vA = 0.; vC = .5 + sd.z * .7; if (a > 0.) { float e = smoothstep(0., 1.2, a); vec3 q = position * 2.2 + vec3(0., 0., a * .5); vec3 cu = vec3(vn(q), vn(q + 7.), vn(q + 13.)) - .5; if (stay > .5) { float f = min(a * a * 1.7, max(0., position.y - .008 - sd.w * .012)); p.y -= f; p.xz += (wind.xz * .30 + cu.xz * 1.1 + (vec2(fract(sd.w * 71.3), fract(sd.z * 53.7)) - .5) * .42) * (1. - exp(-a * 1.1)) * (.35 + sd.w); vA = min(1., a * 8.) * .9; } else { p += wind * (a * .35 + a * a * .30) * (.45 + sd.w * 1.1) + cu * a * .95 + vec3(0., .10 * a + .05 * a * a * sd.z, 0.); p.y = max(.012, p.y); vA = min(1., a * 8.) * smoothstep(2.4 + sd.w * 2.4, .7, a) * .85; } }
      vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1., px * (.0016 + sd.z * sd.z * sd.z * .0042) / -mv.z); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying float vA, vC; uniform float lit; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .35, r) * vA; vec2 d = gl_PointCoord - .5; gl_FragColor = vec4(vec3(.250,.178,.112) * vC * lit * (.8 - d.y * .7), a * .9);${END}` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 12; m.u = u;
  m.bake = root => { const M = []; let N = 0; root.updateMatrixWorld(true); root.traverse(o => { if (o.isSkinnedMesh) { N += o.geometry.attributes.position.count; M.push([N, o]); } }); const r = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { let k = (Math.random() * N) | 0; const e = M.find(q => k < q[0]), sk = e[1], pos = sk.geometry.attributes.position; k -= e[0] - pos.count; r.fromBufferAttribute(pos, k); v.copy(r); sk.applyBoneTransform(k, v); v.applyMatrix4(sk.matrixWorld); v.toArray(P, i * 3); S[i * 4] = Math.min(1, Math.max(0, r.y / 1.9 * .78 + .11 + (Math.random() - .5) * .3)); S[i * 4 + 1] = Math.random(); S[i * 4 + 2] = Math.random(); S[i * 4 + 3] = Math.random(); } g.attributes.position.needsUpdate = g.attributes.sd.needsUpdate = true; };
  return m; }
export function rimPatch(root, k) { const done = new Map(); root.traverse(o => { if (!o.isMesh || !o.material || !o.material.isMeshStandardMaterial) return; if (!done.has(o.material)) done.set(o.material, patchMat(o.material, s => { s.uniforms.rk = k; s.uniforms.vt = VT; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rk, vt;').replace('#include <opaque_fragment>', 'if (rk > .003) { float fr = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight = outgoingLight * mix(1., .72, rk) + vec3(.34, .06, 1.25) * fr * rk * (.75 + .25 * sin(vt * 11. + vViewPosition.y * 7.)); }\n#include <opaque_fragment>'); }, 'rim')); o.material = done.get(o.material); }); }

/* ---------- 한 번 터지는 이펙트 모음 (미리 만들어 두고 돌려 쓴다) ---------- */
export function makeVfx(root) {
  const live = [], pool = (n, mk) => Array.from({ length: n }, () => { const m = mk(); root.add(m); return { m, on: false }; });
  const P = { boom: pool(3, () => mesh(ballMat(18), 43)), smoke: pool(10, () => mesh(ballMat(11), 41)), flare: pool(8, () => mesh(flareMat(), 46)), ring: pool(3, () => { const m = new THREE.Mesh(quad, ringMat()); m.rotation.x = -Math.PI / 2; m.visible = false; m.frustumCulled = false; m.renderOrder = 39; return m; }) };
  const mkS = (n, mode, o) => { const s = swarm(n, mode, o); root.add(s.mesh); return { m: s.mesh, u: s.u, on: false, life: o.life }; };
  P.spark = [0, 1, 2, 3].map(() => mkS(90, 'burst', { a: [5, 2.6, .9], b: [1.4, .25, .03], size: .010, len: .20, life: .75, power: 1 })); P.debris = [0, 1].map(() => mkS(220, 'burst', { a: [5, 2.0, .45], b: [1.2, .16, .02], size: .028, len: .42, life: 1.5, power: 3 })); P.gather = [mkS(420, 'gather', { a: [.28, 1.1, 3.4], b: [.04, .2, 1.1], size: .011, len: .16, life: 1.7 })]; P.soul = [mkS(260, 'burst', { a: [.25, 1.0, 3.2], b: [.03, .16, .9], size: .009, len: .16, life: 1.2, power: 1.7, rad: .3 })];
  const take = a => a.find(e => !e.on) || a[0], go = (e, p, life, up) => { e.on = true; e.t = 0; e.life = life; e.up = up; e.m.visible = true; e.m.position.copy(p); if (!live.includes(e)) live.push(e); up(0, 0); return e; };
  const V = {
    boom(p, size, life = 1.35) { const e = take(P.boom), U = e.m.material.uniforms; U.seed.value = Math.random() * 40; U.size.value = size; U.heat.value = 1; U.tint.value.set(0x15110e); go(e, p, life, k => { U.u.value = k; }); const d = take(P.debris); d.m.scale.setScalar(size * .5); go(d, p, 1.5, (k, t) => { d.u.u0.value = t; }); V.flare(p, size * 1.25, [1.8, 1.0, .42], .13, .7); },
    smoke(p, size, col, life = 1, op = .6) { const e = take(P.smoke), U = e.m.material.uniforms; U.seed.value = Math.random() * 40; U.size.value = size; U.heat.value = 0; U.tint.value.set(col); U.op.value = op; const y = p.y; go(e, p, life, (k, t) => { U.u.value = .12 + k * .88; e.m.position.y = y + t * size * .18; }); },
    flare(p, size, col = [3.4, 1.7, .5], life = .14, streak = 1) { const e = take(P.flare), U = e.m.material.uniforms; U.seed.value = Math.random() * 90; U.size.value = size; U.col.value.set(...col); U.st.value = streak; go(e, p, life, k => { U.u.value = k; }); },
    spark(p, scale, soul) { const e = take(soul ? P.soul : P.spark); e.m.scale.setScalar(scale); go(e, p, soul ? 1.2 : .75, (k, t) => { e.u.u0.value = t; }); },
    gather(p) { const e = P.gather[0]; go(e, p, 1.6, (k, t) => { e.u.u0.value = t; }); },
    ring(p, size, col, life = .9) { const e = take(P.ring), U = e.m.material.uniforms; U.col.value.set(...col); e.m.scale.setScalar(size); go(e, p, life, k => { U.u.value = k; }); },
    update(dt) { for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; if (e.t >= e.life) { e.on = false; e.m.visible = false; live.splice(i, 1); continue; } e.up(e.t / e.life, e.t); } },
    clear() { for (const e of live) { e.on = false; e.m.visible = false; } live.length = 0; },
    warm(on) { for (const a of Object.values(P)) a.forEach(e => { e.m.visible = on || e.on; }); }
  };
  return V;
}

/* ---------- 화면 전체: 충격파 일그러짐 · 아지랑이 · 영혼의 푸른 불길 (마지막 합성 패스에 끼워 넣는다) ---------- */
export const SCREEN = { sh: { value: new THREE.Vector4(.5, .5, 0, 0) }, hz: { value: new THREE.Vector4(.5, .5, .1, 0) }, soul: { value: 0 }, asp: { value: 16 / 9 }, vt: VT };
export const SCREEN_HEAD = `uniform vec4 sh, hz; uniform float soul, asp, vt;${NOISE}
  vec2 warp(vec2 uv){ vec2 o = vec2(0.); if (sh.w > .0005) { vec2 d = (uv - sh.xy) * vec2(asp, 1.); float r = length(d), x = (r - sh.z) / .085; o -= normalize(d + 1e-5) / vec2(asp, 1.) * exp(-x * x) * sh.w * (1. - x * .6); }
    if (hz.w > .0005) { vec2 d = (uv - hz.xy) * vec2(asp, 1.) / hz.z; float m = smoothstep(1.25, .2, length(d * vec2(1., .62) - vec2(0., .25))); if (m > 0.) { vec3 q = vec3(d * 3.2, vt * .4); q.y -= vt * 2.4; o += (vec2(fb2(q), fb2(q + 9.)) - .5) * hz.w * hz.z * m; } } return uv + o; }`;
export const SCREEN_TAIL = `if (soul > .002) { vec2 q = (vUv - .5) * vec2(asp, 1.); float r = length(q) , a = atan(q.y, q.x); float n = fbm(vec3(cos(a) * 2.4, sin(a) * 2.4, r * 3.2 + vt * 1.6)); float e = r * 1.05 - .52 + (n - .5) * .75 + soul * .22; float body = smoothstep(0., .5, e), rim = smoothstep(-.03, .04, e) * smoothstep(.2, .05, e); float g = dot(col, vec3(.3,.6,.1)); col = mix(col, vec3(g) * vec3(.62,.86,1.25), soul * .6); col += (vec3(.05,.24,.85) * body * n * 1.5 + vec3(.45,.95,1.5) * rim * .8) * soul; }`;

/* ---------- 담배에 붙는 작은 불꽃: 아래는 푸르고 심지는 어둡고 끝은 주황으로 갈라지는 불 ---------- */
export function cigFlame() { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: VT, k: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU = vec2(position.x, position.y * .5 + .5); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * .034, vU.y * .125 - .008, 0., 1.); }',
  fragmentShader: `varying vec2 vU; uniform float t, k;${NOISE} void main(){ float y = vU.y / max(.12, min(1., k * .8)); float w = fb2(vec3(vU.x * 1.2, y * 2.2 - t * 3.6, t * .7)) - .5; float x = vU.x + w * y * 1.15; float wd = mix(.46, .02, pow(clamp(y, 0., 1.), 1.25)) * smoothstep(-.02, .16, y); float n = fb2(vec3(x * 4., y * 4.5 - t * 6., 3.)); float d = wd * (1. + (n - .5) * .7 * y) - abs(x); if (y > 1. || d < -.06) discard;
    float b = smoothstep(-.02, .10, d), core = smoothstep(.05, .30, d) * smoothstep(.02, .3, y) * (1. - smoothstep(.45, .95, y)); vec3 c = mix(vec3(1.7,.42,.06), vec3(2.6,1.55,.55), core) * b * smoothstep(.02, .28, y); c += vec3(.05,.22,1.1) * b * smoothstep(.32, .02, y) * .9; c *= 1. - .35 * smoothstep(.12, 0., length(vec2(x * 1.6, y - .13))); gl_FragColor = vec4(c * min(1., k * 1.6) * (1. - smoothstep(.8, 1., y)), 1.);${END}` })); m.frustumCulled = false; return m; }
/* 담배 연기 한 가닥: 결이 말리며 흩어지는 연기를 픽셀마다 계산한다 */
export function smokeWisp(i) { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: VT, op: { value: 0 }, age: { value: 0 }, seed: { value: i * 3.71 } }, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * .5, 0., 1.); }',
  fragmentShader: `varying vec2 vU; uniform float t, op, age, seed;${NOISE} void main(){ float r = length(vU); if (r > 1. || op < .003) discard; vec3 q = vec3(vU * 1.5, seed + age * 1.1); vec2 w = vec2(fb2(q), fb2(q + 11.)) - .5; float n = fbm(vec3(vU * 2.1 + w * 2.4, seed + age * .8)), v = 1. - abs(n - .5) * 5.5; float d = smoothstep(1., .1, r) * (smoothstep(.36, .74, n) * .75 + max(0., v) * .34); d *= mix(1., smoothstep(.3, .65, n), age); float lit = .55 + .55 * smoothstep(-.4, .5, w.y + vU.y * .3); gl_FragColor = vec4(vec3(.50,.46,.42) * lit, d * op);${END}` })); m.frustumCulled = false; return m; }

/* 떠다니는 먼지: 네모난 점 대신 가장자리가 부드러운 둥근 알갱이 */
export const roundDots = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_particle_fragment>', '#include <map_particle_fragment>\ndiffuseColor.a *= smoothstep(.5, .12, length(gl_PointCoord - .5));'); }; return m; };

/* ---------- 화약 연기: 총구에서 뿜어져 나와 공기에 막혀 멈추고, 뭉치다가 결이 풀리며 사라진다 (1인칭 총 전용) ---------- */
const powderMat = () => new THREE.ShaderMaterial({ ...PRE, uniforms: { size: { value: .1 }, age: { value: 0 }, seed: { value: 0 }, op: { value: 0 }, glow: { value: 0 } }, vertexShader: BB,
  fragmentShader: `varying vec2 vU; uniform float age, seed, op, glow;${NOISE} void main(){ float r = length(vU); if (r > 1. || op < .003) discard; vec3 q = vec3(vU * 1.25 + seed, seed * 1.7 + age * .9); vec2 w = vec2(fb2(q * 1.3), fb2(q * 1.3 + 11.)) - .5; vec3 p = vec3(vU * 1.7 + w * 1.5 + seed, seed + age * .7); float n = fbm(p), m = fb2(p + vec3(.22, .34, 0.));
    float d = smoothstep(1., .05, r + (n - .5) * .9) * smoothstep(age * .62 - .1, age * .62 + .34, n); float lit = clamp(.74 + (n - m) * 1.9 + vU.y * .10, .4, 1.15); vec3 c = vec3(.60,.565,.52) * lit + vec3(1.9,.75,.18) * glow * (.4 + n); float a = d * op; gl_FragColor = vec4(c * a, a);${END}` });
export function gunSmoke(root, n = 34) {
  const P = Array.from({ length: n }, () => { const m = mesh(powderMat(), 41); root.add(m); return { m, t: 9, life: 1, v: new THREE.Vector3(), s0: 0, s1: 0, op: 0, drag: 5, up: 0, gl: 0, ph: 0 }; }); let ix = 0;
  return { P,
    add(p, v, s0, s1, life, op, o = {}) { const e = P[ix = (ix + 1) % n]; e.m.position.copy(p); e.v.copy(v); e.t = 0; e.life = life; e.s0 = s0; e.s1 = s1; e.op = op; e.drag = o.drag ?? 6; e.up = o.up ?? .05; e.gl = o.glow ?? 0; e.ph = Math.random() * 6.28; e.m.material.uniforms.seed.value = Math.random() * 30; e.m.visible = true; },
    update(dt) { for (const e of P) { if (!e.m.visible) continue; e.t += dt; const k = e.t / e.life; if (k >= 1) { e.m.visible = false; continue; } e.v.multiplyScalar(Math.exp(-e.drag * dt)); e.m.position.addScaledVector(e.v, dt); e.m.position.y += e.up * dt * Math.min(1, e.t * 3); e.m.position.x += Math.sin(e.t * 3.1 + e.ph) * .018 * dt * (1 + e.t * 2); const U = e.m.material.uniforms; U.age.value = k; U.size.value = e.s0 + (e.s1 - e.s0) * (1 - Math.exp(-e.t * 4.2)) * (.85 + .15 * k); U.op.value = e.op * Math.min(1, e.t * 40) * Math.pow(1 - k, 1.35); U.glow.value = e.gl * Math.exp(-e.t * 26); } },
    clear() { for (const e of P) e.m.visible = false; }, warm(on) { P[0].m.visible = on; } };
}
