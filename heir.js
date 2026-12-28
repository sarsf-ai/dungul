/* 주점에서 일하는 딸 (models/sesia.glb).
   평소에는 주점의 탁자 사이를 오가며 일한다. 일반 엔딩에서는 아버지의 피를 뒤집어쓰고, 주인공의 등을 쏘고, 계약을 물려받는다 */
import { girlHands } from './hands.js';
import * as THREE from 'three';
import { body } from './daughter.js';
import { NOISE } from './vfx.js';
const DAD = { x: -5.24, z: -.70 };

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, PI = Math.PI, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, UP = V3(0, 1, 0);

/* 옷에 스미는 것들은 모두 '처음 자세'의 자리로 그린다. br = 배에서 번진 피 · sp = 뒤집어쓴 피 · dr = 말라붙은 정도 · kr = 배에서부터 옷이 검어진 반지름 */
function skinMat(src, U) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, roughness: .86, metalness: 0 }); if (m.map) m.map.anisotropy = 8;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; attribute float fc; varying float vF; attribute vec3 hc; varying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position; vF = fc; vH = hc;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR, vH; uniform float br, sp, dr, kr, lift, gain, face;${NOISE}${FACE_GLSL}
      float cell(vec2 p, float s){ vec2 i = floor(p), f = fract(p) - .5; float a = vn(vec3(i * 3.7, s)), b = vn(vec3(i * 5.3, s + 9.)); vec2 o = vec2(a, b) - .5; return length(f - o * .7) - .42 * a * a * b; }`)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vH; if (vF > .5) diffuseColor = faceTex(vR.xy, diffuseColor); { float sk = smoothstep(.020, .015, distance(vec3(abs(vR.x), vR.yz), vec3(.043, 1.355, -.012))) * smoothstep(.62, .42, diffuseColor.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .56, .43), sk); }')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 c0 = diffuseColor.rgb; float gr = c0.g / max(c0.r, .001); bool reg = vR.y > 1.18 || abs(vR.x) > .22 || vR.y < .66; float skin = reg ? smoothstep(.87, .80, gr) * smoothstep(.16, .26, c0.r) : 0.; if (vR.y > 1.355) skin = 1.;
        float wet = 0., ink = 0.; vec3 d = vR - vec3(-.02, 1.035, .13);
        if (kr > .001) { float r = length(d * vec3(1., .85, .75)) + (fbm(vR * vec3(9., 4., 9.)) - .5) * .30; ink = smoothstep(kr, kr - .10, r) * (1. - skin); }
        if (br > .001) { vec3 q = d; q.y *= q.y < 0. ? mix(.60, .30, vn(vec3(vR.x * 46., 1., 2.))) : 1.2; float r = length(q) + (fbm(vR * 16.) - .5) * .09; float w = smoothstep(br, br - .03, r) * step(-.02, vR.z); if (vR.x > .47) w = max(w, smoothstep(.30, .42, fbm(vR * 24.) + br * 1.1 - .12)); wet = max(wet, w); }
        if (sp > .001) { vec2 p = vec2(atan(vR.x, vR.z + .12) * .22, vR.y); float fall = smoothstep(.90, 1.22, vR.y) * smoothstep(-.06, .05, vR.z) * smoothstep(.34, .16, abs(vR.x)), face = smoothstep(1.34, 1.38, vR.y), hair = smoothstep(1.50, 1.56, vR.y);
          float n = fbm(vec3(p * vec2(17., 9.), 3.)) * .75 + fbm(vec3(p * vec2(52., 30.), 8.)) * .25, th = mix(.525, .555, face) + hair * .06 + (1. - fall) * .30 + (1. - sp) * .5, w = smoothstep(th, th + .018, n);      // 크게 튄 자국
          w = max(w, smoothstep(.02, -.02, cell(p * 26., 2.)) * step(.25, fall) * sp); w = max(w, smoothstep(.02, -.02, cell(p * 62. + 4., 7.)) * step(.10, fall) * sp); w = max(w, smoothstep(.02, -.02, cell(p * 120. + 9., 5.)) * step(.05, fall) * sp);      // 방울
          float dx = vn(vec3(p.x * 95., 1., 1.)), up = fbm(vec3(p.x * 95., 4., 2.)); w = max(w, smoothstep(.74, .80, dx) * smoothstep(up * .30, up * .30 + .02, fract(p.y * 4.2 + dx * 3.)) * step(.35, fall) * sp * (1. - hair)); wet = max(wet, w); }      // 흘러내린 줄기
        vec3 bl = mix(vec3(.17, .004, .005), vec3(.070, .012, .009), dr) * (.65 + .6 * vn(vR * 55.)); diffuseColor.rgb = mix(c0, bl + c0 * mix(vec3(.10, .008, .008), vec3(.16, .05, .04), dr), wet * mix(.96, .80, dr)); roughnessFactor = mix(roughnessFactor, mix(.52, .85, dr), wet);
        float g = dot(c0, vec3(.3, .6, .1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0060, .0058, .0070) + g * vec3(.075, .072, .080), ink); roughnessFactor = mix(roughnessFactor, .62, ink); diffuseColor.rgb *= gain; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * lift; totalEmissiveRadiance += diffuseColor.rgb * face * vec3(1., .80, .58) * (.25 + .75 * pow(max(dot(normal, normalize(vViewPosition)), 0.), 1.5));');
  }; m.customProgramCacheKey = () => 'heir'; return m;
}

/* 각진 면이 드러나지 않게, 같은 자리의 꼭짓점끼리 법선을 고르게 나눈다 (꺾인 모서리는 남긴다) */
export function smooth(geo, cos = .30) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), P = g.attributes.position, n = P.count, F = [], M = new Map(), a = V3(), b = V3(), c = V3(), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); F.push(b.clone().cross(c)); }
  const key = i => `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`; for (let i = 0; i < n; i++) { const k = key(i); let l = M.get(k); if (!l) M.set(k, l = []); l.push((i / 3) | 0); }
  for (let i = 0; i < n; i++) { const f = F[(i / 3) | 0], u = f.clone().normalize(); c.set(0, 0, 0); for (const j of M.get(key(i))) if (F[j].dot(u) > cos * F[j].length()) c.add(F[j]); c.normalize().toArray(N, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
/* 표정: 얼굴은 한 장의 그림이라 움직이지 않는다. 앞머리를 뺀 얼굴만 정면에서 한 장으로 다시 뽑아, 그 그림의 눈꺼풀·눈썹·입을 밀고 당긴다 */
const FX0 = -.072, FY0 = 1.392, FW = .144, FN = 1024;
function faceMap(geo, tex) {
  const P = geo.attributes.position, T = geo.attributes.uv, n = P.count, id = new Map(), up = [], find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, V = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`; let j = id.get(k); if (j === undefined) { j = up.length; up.push(j); id.set(k, j); } V[i] = j; }
  for (let i = 0; i < n; i += 3) { up[find(V[i])] = find(V[i + 1]); up[find(V[i + 1])] = find(V[i + 2]); }
  // 코끝을 덮는 삼각형이 속한 덩어리가 얼굴이다
  let zb = -1, face = -1; const A = V3(), B = V3(), C = V3(), at = (x, y, i) => { A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); const d = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y); if (Math.abs(d) < 1e-12) return null; const u = ((x - A.x) * (C.y - A.y) - (C.x - A.x) * (y - A.y)) / d, v = ((B.x - A.x) * (y - A.y) - (x - A.x) * (B.y - A.y)) / d; return [u, v, A.z + u * (B.z - A.z) + v * (C.z - A.z)]; };
  for (let i = 0; i < n; i += 3) { const h = at(.001, 1.4605, i); if (h && h[0] >= 0 && h[1] >= 0 && h[0] + h[1] <= 1 && h[2] > zb) { zb = h[2]; face = find(V[i]); } }
  const F = new Float32Array(n); for (let i = 0; i < n; i++) F[i] = find(V[i]) === face ? 1 : 0; geo.setAttribute('fc', new THREE.BufferAttribute(F, 1));
  const im = tex.image, c0 = document.createElement('canvas'); c0.width = im.width; c0.height = im.height; const g0 = c0.getContext('2d', { willReadFrequently: true }); g0.drawImage(im, 0, 0); const S = g0.getImageData(0, 0, im.width, im.height).data, W = im.width, H = im.height, cv = document.createElement('canvas'); cv.width = cv.height = FN; const g = cv.getContext('2d'), D = g.createImageData(FN, FN), Z = new Float32Array(FN * FN).fill(-9), o = D.data, flip = tex.flipY;
  for (let i = 0; i < n; i += 3) { if (!F[i]) continue; A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); if (Math.max(A.z, B.z, C.z) < .02) continue; const X0 = Math.min(A.x, B.x, C.x), X1 = Math.max(A.x, B.x, C.x), Y0 = Math.min(A.y, B.y, C.y), Y1 = Math.max(A.y, B.y, C.y), px = x => (x - FX0) / FW * FN, py = y => (1 - (y - FY0) / FW) * FN;
    for (let y = Math.max(0, Math.floor(py(Y1))); y <= Math.min(FN - 1, Math.ceil(py(Y0))); y++) for (let x = Math.max(0, Math.floor(px(X0))); x <= Math.min(FN - 1, Math.ceil(px(X1))); x++) { const h = at(FX0 + (x + .5) / FN * FW, FY0 + (1 - (y + .5) / FN) * FW, i); if (!h || h[0] < -.002 || h[1] < -.002 || h[0] + h[1] > 1.004) continue; const k = y * FN + x; if (h[2] <= Z[k]) continue; Z[k] = h[2];
      let u = T.getX(i) + h[0] * (T.getX(i + 1) - T.getX(i)) + h[1] * (T.getX(i + 2) - T.getX(i)), v = T.getY(i) + h[0] * (T.getY(i + 1) - T.getY(i)) + h[1] * (T.getY(i + 2) - T.getY(i)); if (flip) v = 1 - v; const fx = clamp(u * W - .5, 0, W - 1.001), fy = clamp(v * H - .5, 0, H - 1.001), ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, q = (iy * W + ix) * 4, r = q + W * 4; for (let e = 0; e < 3; e++) o[k * 4 + e] = (S[q + e] * (1 - a) + S[q + 4 + e] * a) * (1 - b) + (S[r + e] * (1 - a) + S[r + 4 + e] * a) * b; o[k * 4 + 3] = 255; } }
  g.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const FACE_GLSL = `
  uniform sampler2D fmap; uniform float eLid, eSq, eBrow, eMouth, eCor; varying float vF;
  vec4 faceTex(vec2 p, vec4 base){ float ax = abs(p.x), u = (ax - .040) / .0205, au = min(abs(u), 1.);
    float yU = 1.4902 - (u < 0. ? .0114 * pow(au, 1.9) : .0046 * pow(au, 2.4)), yL = 1.4703 + (u < 0. ? .0078 * pow(au, 3.) : .0147 * pow(au, 2.6)); vec2 q = p; float ink = 0.;
    // 눈썹: 안쪽 끝이 올라가거나(+) 내려앉는다(-)
    float bw = smoothstep(1.4975, 1.5035, p.y) * smoothstep(1.526, 1.516, p.y) * smoothstep(.008, .016, ax) * smoothstep(.072, .062, ax); q.y -= bw * eBrow * (.0052 * smoothstep(.062, .018, ax) - .0018 * smoothstep(.030, .060, ax)); q.x += bw * sign(p.x) * max(0., -eBrow) * .0022 * smoothstep(.05, .02, ax);
    // 아래 눈꺼풀이 밀려 올라온다
    float lo = yL + .0034 * eSq * (1. - au * au); float in_ = step(abs(u), 1.12);
    if (p.y < lo && p.y > yL - .012) q.y = mix(yL - .012, yL - .0004, (p.y - yL + .012) / (lo - yL + .012));
    // 위 눈꺼풀: 속눈썹이 두께를 지킨 채 내려오고, 그 위로 눈두덩의 살이 늘어난다
    float e = 1. - smoothstep(.96, 1.10, abs(u)), y1 = mix(yU, min(yU, lo + .0012), clamp(eLid, 0., 1.) * e), th = .0050, top = 1.4992;
    if (eLid * e > .002 && p.y >= y1 && p.y < top) { float d = p.y - y1; if (d < th) q.y = yU + d; else q.y = mix(yU + th, top, (d - th) / max(top - y1 - th, 1e-4)); }
    // 입: 벌어지고(eMouth) 입꼬리가 처진다(eCor)
    float mx = p.x - .001, my = 1.4152, k = clamp(1. - mx * mx / (.0150 * .0150), 0., 1.), op = .0072 * eMouth * sqrt(k), mw = smoothstep(.030, .018, abs(mx)) * smoothstep(.022, .010, abs(p.y - my)); if (p.y < my && p.y > my - .020) q.y = p.y + op * smoothstep(-.020, -.004, p.y - my); q.y += mw * eCor * .0030 * mx * mx / (.018 * .018);
    if (eMouth > .01) { float t = (my + .0004 - p.y) / max(op, 1e-5); ink = smoothstep(-.05, .10, t) * smoothstep(1.05, .88, t) * smoothstep(.02, .12, k); }
    vec2 t2 = vec2((q.x - (${FX0})) / ${FW}, (q.y - ${FY0}) / ${FW}); vec4 c = texture2D(fmap, t2, -.5); float w = step(.5, vF) * smoothstep(.045, .055, vR.z) * smoothstep(.068, .064, ax) * smoothstep(1.394, 1.398, p.y) * smoothstep(1.530, 1.526, p.y) * c.a; c.rgb = mix(c.rgb, vec3(.060, .010, .010), ink); return vec4(mix(base.rgb, c.rgb, w), base.a); }
`;
export function makeHeir(glb, gunMesh) {
  const S = body(glb, n => n), U = { br: { value: 0 }, sp: { value: 0 }, dr: { value: 0 }, kr: { value: 0 }, lift: { value: 0 }, face: { value: 0 }, gain: { value: .40 }, fmap: { value: null }, eLid: { value: 0 }, eSq: { value: 0 }, eBrow: { value: 0 }, eMouth: { value: 0 }, eCor: { value: 0 } }, act = {}; S.U = U; S.t = 0; S.scale = 1;
  for (const o of S.meshes) { const line = /outline/i.test(o.material.name); if (!line) { o.material = skinMat(o.material, U); o.geometry = smooth(o.geometry); U.fmap.value = faceMap(o.geometry, o.material.map); o.castShadow = o.receiveShadow = true; } else { S.line = o; o.castShadow = false; } }
  girlHands(S);
  for (const c of glb.animations) { const a = act[c.name] = S.mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'Idle' ? 1 : 0); }
  // 걷기 동작의 실제 속도: 바닥에 붙은 발이 뒤로 밀리는 빠르기
  { act.Idle.setEffectiveWeight(0); act.Walk.setEffectiveWeight(1); let s = 0, n = 0, p = null; const a = V3(), b = V3(), N = 60, dt = act.Walk.getClip().duration / N; for (let i = 0; i <= N; i++) { S.tick(i ? dt : 0); S.wp('LeftToes', a); S.wp('RightToes', b); const q = [a.y < b.y ? 0 : 1, a.z, b.z]; if (p && p[0] === q[0]) { s += -(q[1 + q[0]] - p[1 + q[0]]) / dt; n++; } p = q; } S.walkV = clamp(s / n, .6, 2.2); act.Idle.setEffectiveWeight(1); act.Walk.setEffectiveWeight(0); }
  const g = S.g; g.visible = false; const a = V3(), b = V3(), p = V3(), q = V3(), pole = V3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4();
  S.w = (x, y, z, o = V3()) => o.set(x, y, z).applyAxisAngle(UP, g.rotation.y).add(g.position); S.d = (x, y, z, o = V3()) => o.set(x, y, z).applyAxisAngle(UP, g.rotation.y).normalize();
  /* 손에 쥔 것 */
  const gun = S.gun = gunMesh; gun.visible = false; g.add(gun); gun.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } });
  const std = o => new THREE.MeshStandardMaterial(o), mug = S.mug = new THREE.Group(); { const L = (P, n = 28) => new THREE.LatheGeometry(P.map(v => new THREE.Vector2(...v)), n), wd = std({ color: 0x5b3a20, roughness: .7 }), ir = std({ color: 0x2c2a29, roughness: .45, metalness: .7 }); const add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; mug.add(o); return o; };
    add(L([[0, 0], [.046, 0], [.048, .01], [.043, .12], [.039, .12], [.041, .02], [0, .02]]), wd); for (const y of [.018, .096]) add(new THREE.CylinderGeometry(.0462, .0472, .012, 28, 1, true), ir, y); add(new THREE.SphereGeometry(.041, 20, 10, 0, PI * 2, 0, PI / 2).scale(1, .42, 1), std({ color: 0xe9dcc0, roughness: .95 }), .108); const h = add(new THREE.TorusGeometry(.030, .0065, 8, 18, PI), wd, .062); h.rotation.z = -PI / 2; h.position.x = .044; mug.visible = false; g.add(mug); }
  const rag = S.rag = new THREE.Mesh(new THREE.PlaneGeometry(.17, .13, 10, 8).rotateX(-PI / 2), std({ color: 0xb9ad92, roughness: 1, side: THREE.DoubleSide })); { const P = rag.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, .008 + .012 * Math.abs(Math.sin(P.getX(i) * 50 + P.getZ(i) * 31))); rag.geometry.computeVertexNormals(); } rag.visible = false; g.add(rag);
  const sh = S.sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { k: { value: .55 } }, vertexShader: 'varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float k; void main(){ float r = length(u) * 2.; gl_FragColor = vec4(0., 0., 0., k * pow(max(0., 1. - r), 1.6)); }' })); sh.position.y = .012; sh.scale.setScalar(1.05); g.add(sh);
  /* 입에 문 담배 자리 */
  const mouth = S.mouth = new THREE.Object3D(); { g.updateMatrixWorld(true); for (const o of S.meshes) o.skeleton.pose(); g.updateMatrixWorld(true); mouth.position.set(.009, 1.4152, .1035); g.localToWorld(mouth.position); mouth.updateMatrixWorld(true); S.B.Head.attach(mouth); S.headRest = S.B.Head.getWorldQuaternion(new THREE.Quaternion()).invert(); S.tick(0); }
  S.eye = o => S.B.Head.localToWorld((o || V3()).copy(EYE)); const EYE = V3(); { for (const o of S.meshes) o.skeleton.pose(); g.updateMatrixWorld(true); S.B.Head.worldToLocal(EYE.set(0, 1.485, .10)); S.tick(0); }

  /* 왼쪽 눈에서 뺨을 타고 턱까지 흐르는 눈물 한 줄기. 얼굴 곡면을 따라 놓은 가는 관이고, S.tear(k) 의 k(0~1) 만큼 내려온다 */
  { const o = S.meshes.find(q => q !== S.line), P = o.geometry.attributes.position, F = o.geometry.attributes.fc, A = V3(), B = V3(), C = V3(), pts = [], n = 26, X = i => lerp(.0385, .0300, sm(i / n)) + .0011 * Math.sin(i * .55), Y = i => lerp(1.4712, 1.3985, i / n), Zs = new Float32Array(n + 1).fill(-1);
    for (let i = 0; i < P.count; i += 3) { if (F && !F.getX(i)) continue; A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); if (Math.max(A.x, B.x, C.x) < .02 || Math.min(A.x, B.x, C.x) > .05 || A.z < .01) continue; const d = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y); if (Math.abs(d) < 1e-12) continue; for (let j = 0; j <= n; j++) { const x = X(j), y = Y(j), u = ((x - A.x) * (C.y - A.y) - (C.x - A.x) * (y - A.y)) / d, v = ((B.x - A.x) * (y - A.y) - (x - A.x) * (B.y - A.y)) / d; if (u < -.001 || v < -.001 || u + v > 1.002) continue; Zs[j] = Math.max(Zs[j], A.z + u * (B.z - A.z) + v * (C.z - A.z)); } }
    for (let j = 0; j <= n; j++) if (Zs[j] > 0) pts.push(V3(X(j), Y(j), Zs[j] + .0002)); S.tearN = pts.length;
    if (pts.length > 6) { const u = { k: { value: 0 }, f: { value: 1 } }, t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, .001, 9, false), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `uniform float k; varying vec3 N, E; varying float a; void main(){ float d = k - uv.x; a = step(0., d + .012); float r = .62 + .10 * sin(uv.x * 15.) + 1.15 * exp(-pow((d - .022) / .020, 2.)) + .55 * exp(-pow(uv.x / .03, 2.)); vec4 w = modelViewMatrix * vec4(position + normal * .001 * (r - 1.), 1.); N = normalMatrix * normal; E = -w.xyz; gl_Position = projectionMatrix * w; gl_Position.z -= .00004 * gl_Position.w; }`,
      fragmentShader: `uniform float f; varying vec3 N, E; varying float a; void main(){ if (a < .5) discard; vec3 n = normalize(N), e = normalize(E); float r = pow(1. - max(dot(n, e), 0.), 1.6), s = pow(max(dot(n, normalize(e + vec3(-.5, .9, .3))), 0.), 34.); gl_FragColor = vec4(vec3(.42, .46, .46) * (.35 + r) + vec3(1.6) * s, f * (.16 + .42 * r + .85 * s));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` })); t.frustumCulled = false; t.renderOrder = 8; t.visible = false; for (const q of S.meshes) q.skeleton.pose(); g.updateMatrixWorld(true); g.add(t); t.updateMatrixWorld(true); S.B.Head.attach(t); S.tear = (k, f = 1) => { t.visible = k > .001 && f > .01; u.k.value = k; u.f.value = f; }; S.tick(0); } else S.tear = () => {}; }

  /* 바탕 동작. walk = 걷는 속도 */
  /* lid 눈꺼풀 · sq 아래 눈꺼풀 · brow 눈썹(+ 슬픔, - 분노) · mouth 벌린 입 · cor 처진 입꼬리. 가만히 두면 저절로 깜빡인다 */
  const E = S.ex = { lid: 0, sq: 0, brow: 0, mouth: 0, cor: 0, still: 0 }; let bt = 2; S.face = o => { E.lid = E.sq = E.brow = E.mouth = E.cor = E.still = 0; Object.assign(E, o); };
  const faceUp = dt => { bt -= dt; if (bt < -.20) bt = 1.8 + Math.random() * 3.4; const b = E.still || bt > 0 ? 0 : Math.sin(clamp(-bt / .20, 0, 1) * PI) ** .7; U.eLid.value = Math.max(E.lid, b); U.eSq.value = E.sq; U.eBrow.value = E.brow; U.eMouth.value = E.mouth; U.eCor.value = E.cor; };
  S.base = (dt, walk = 0) => { S.fing.Left = S.fing.Right = null; S.t += dt; faceUp(dt); const k = clamp(walk / S.walkV / .5, 0, 1); S.wk = lerp(S.wk || 0, k, 1 - Math.exp(-dt * 9)); const rk = act.Run ? clamp((walk - 2.2) / 1.2, 0, 1) : 0; S.rk = lerp(S.rk || 0, rk, 1 - Math.exp(-dt * 7)); if (act.Run) { act.Run.setEffectiveWeight(S.wk * S.rk); act.Run.setEffectiveTimeScale(Math.max(.6, walk / 4.2)); } act.Walk.setEffectiveWeight(S.wk * (1 - S.rk)); act.Idle.setEffectiveWeight(1 - S.wk); act.Walk.setEffectiveTimeScale(Math.max(.4, walk / S.walkV)); S.tick(dt); };
  /* 팔 하나: 손목 자리·팔꿈치 쪽·손끝 방향 (모두 몸 기준), 손목 돌림 */
  S.arm = (s, at, po, f, roll = 0, k = 1) => { S.wp(s + 'Hand', a); S.w(at.x, at.y, at.z, p); if (k < 1) p.lerpVectors(a, p, k); const P = p.clone(); S.wp(s + 'Hand', a); S.wp(s + 'Fingers', b); const f0 = b.sub(a).normalize().clone(); S.limb(s + 'UpperArm', s + 'LowerArm', s + 'Hand', P, S.d(po.x, po.y, po.z, pole)); const F = S.d(f.x, f.y, f.z); if (k < 1) F.lerpVectors(f0, F, k).normalize(); S.aim(s + 'Hand', s + 'Fingers', F); if (roll) S.turn(s + 'Hand', F, roll * k); };
  S.curl = (s, k) => { S.wp(s + 'Hand', a); S.wp(s + 'Fingers', b); const f = b.sub(a).normalize().clone(), n = V3().crossVectors(f, UP).normalize(); S.turn(s + 'Fingers', n, -k); };
  /* 무릎을 꿇는 정도 kn, 허리 굽힘 bend, 골반을 뒤로 뺀 정도 bk */
  S.legs = (kn, bend = 0, bk = 0, stag = 0) => {
    const X = S.d(1, 0, 0).clone(); for (const s of ['Left', 'Right']) { S.wp(s + 'Foot', a); g.worldToLocal(a); S['f' + s] = a.clone(); }
    const hy = lerp(.965, .455, kn), hz = lerp(.005, -.02, kn) - bk; S.hips(S.w(0, hy, hz, q)); S.turn('Hips', X, bend * .25);
    for (const [s, x] of [['Left', 1], ['Right', -1]]) { const st = x > 0 ? stag : -stag * .6, f0 = V3(x * .085, .09, -.014 + st), f1 = V3(x * .10, .075, hz - .085); f0.lerp(f1, sm(kn)); if (kn > 0 && kn < 1) f0.y += .03 * Math.sin(kn * PI); S.limb(s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', S.w(f0.x, f0.y, f0.z).clone(), S.d(x * .10, .1, 1, pole)); S.aim(s + 'Foot', s + 'Toes', S.d(x * .06, lerp(-.42, -.45, kn), lerp(.9, -.75, kn)).clone()); }
    S.turn('Spine', X, bend * .40); S.turn('Chest', X, bend * .35); };
  /* 바 의자에 앉는다. k = 선 자세(0) → 앉은 자세(1), ar = 포갠 두 팔을 상판에 얹은 정도, top = 상판 높이, ed = 몸에서 상판 가장자리까지, hy = 앉은 골반 높이, fy = 발을 얹는 높이 */
  S.seat = (k, ar = 0, top = 1.256, ed = .27, hy = 1.10, fy = .44) => {
    const X = S.d(1, 0, 0).clone(), e = sm(k), F = {}; for (const s of ['Left', 'Right']) { S.wp(s + 'Foot', a); F[s] = g.worldToLocal(a).clone(); } S.wp('Hips', a); const h = g.worldToLocal(a).clone(); h.lerp(V3(0, hy, -.03), e); h.y += .045 * Math.sin(e * PI); h.z -= .05 * Math.sin(e * PI); S.hips(S.w(h.x, h.y, h.z, q));
    for (const [s, x] of [['Left', 1], ['Right', -1]]) { const u = sm(clamp(k * 1.4 - (x > 0 ? 0 : .4), 0, 1)), f = F[s].lerp(V3(x * .085, fy, .165), u); f.y += .05 * Math.sin(u * PI); S.limb(s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', S.w(f.x, f.y, f.z).clone(), S.d(x * .10, .45, 1, pole)); S.aim(s + 'Foot', s + 'Toes', S.d(x * .10, lerp(-.42, -.34, u), .90).clone()); }
    const br = Math.sin(S.t * 1.5) * .008, bow = .16 * Math.sin(e * PI) + (.05 + br) * e + .20 * ar; S.turn('Spine', X, bow * .5); S.turn('Chest', X, bow * .5);
    if (ar > .01) { const u = sm(ar); S.arm('Right', V3(.035, top + .030, ed + .045), V3(-.9, -.55, .10), V3(.95, -.02, .20), -PI / 2 * .9, u); S.arm('Left', V3(-.015, top + .066, ed + .075), V3(.9, -.55, .10), V3(-.96, -.10, .16), PI / 2 * .9, u); S.curl('Right', .18 * u); S.curl('Left', .28 * u); } };
  /* 앉은 채 바 위의 잔을 오른손으로 감싸 쥔다. x·z = 잔 자리(모델 좌표), 왼팔은 상판에 얹어 둔다 */
  S.tumbler = (x, z, top, g = 1, ed = .27) => { const u = sm(g); if (u < .001) return; S.arm('Left', V3(.075, top + .030, ed + .115), V3(.95, -.35, .15), V3(-.96, -.05, .20), PI / 2 * .9, u); S.arm('Right', V3(x - .046, top + .052, z - .060), V3(-.95, -.55, -.1), V3(.16, -.02, .98), 0, u); S.turn('RightFingers', UP, 1.0 * u); };
  S.head = (pit, yaw = 0, tilt = 0) => { const X = S.d(1, 0, 0).clone(), Z = S.d(0, 0, 1).clone(); for (const [n, k] of [['Neck', .4], ['Head', .6]]) { S.turn(n, UP, yaw * k); S.turn(n, X, pit * k); S.turn(n, Z, tilt * k); } };
  /* 두 손으로 총을 겨눈다. dir = 세계 방향, up = 반동으로 들린 각도 */
  S.gunPose = (o, dir, up = 0, two = 1) => { gun.visible = true; const d = dir.clone().normalize(), x = V3().crossVectors(UP, d).normalize(), y = V3().crossVectors(d, x), dd = d.clone().applyAxisAngle(x, -up), yy = V3().crossVectors(dd, x), at = o; gun.quaternion.setFromRotationMatrix(M4.makeBasis(x, yy, dd)); Q.copy(g.getWorldQuaternion(new THREE.Quaternion())).invert(); gun.quaternion.premultiply(Q); gun.position.copy(g.worldToLocal(at.clone())); };
  S.reset = () => { S.tear(0); S.fing.Left = S.fing.Right = null; U.br.value = U.sp.value = U.dr.value = U.kr.value = U.lift.value = 0; U.gain.value = .40; S.face({}); gun.visible = mug.visible = rag.visible = false; sh.visible = true; S.wk = 0; };

  /* ================= 주점 일 ================= */
  S.shift = (cols, H) => {
    const G = .25, R = .27, nx = Math.ceil((H.x1 - H.x0) / G), nz = Math.ceil((H.z1 - H.z0) / G), X = i => H.x0 + (i + .5) * G, Z = j => H.z0 + (j + .5) * G, free = new Uint8Array(nx * nz); const hit = (x, z, r) => cols.some(c => x > c[0] - r && x < c[2] + r && z > c[1] - r && z < c[3] + r);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) free[j * nx + i] = X(i) > H.x0 + .5 && X(i) < H.x1 - .5 && Z(j) > H.z0 + .5 && Z(j) < H.z1 - .5 && !hit(X(i), Z(j), R) ? 1 : 0;
    const near = (x, z) => { let m = -1, d0 = 1e9; for (let k = 0; k < free.length; k++) if (free[k]) { const d = Math.hypot(X(k % nx) - x, Z((k / nx) | 0) - z); if (d < d0) { d0 = d; m = k; } } return m; };
    const path = (x0, z0, x1, z1) => { const A = near(x0, z0), E = near(x1, z1), prev = new Int32Array(free.length).fill(-1), cost = new Float32Array(free.length).fill(1e9), open = [A]; cost[A] = 0; prev[A] = A;
      while (open.length) { let bi = 0, bf = 1e9; for (let i = 0; i < open.length; i++) { const k = open[i], f = cost[k] + Math.hypot(k % nx - E % nx, ((k / nx) | 0) - ((E / nx) | 0)); if (f < bf) { bf = f; bi = i; } } const k = open.splice(bi, 1)[0]; if (k === E) break; const i = k % nx, j = (k / nx) | 0; for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { if (!di && !dj) continue; const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const n = J * nx + I; if (!free[n] || (di && dj && (!free[j * nx + I] || !free[J * nx + i]))) continue; const c = cost[k] + Math.hypot(di, dj); if (c < cost[n] - 1e-4) { cost[n] = c; prev[n] = k; if (!open.includes(n)) open.push(n); } } }
      if (prev[E] < 0) return null; const P = []; for (let k = E; k !== A; k = prev[k]) P.push([X(k % nx), Z((k / nx) | 0)]); P.reverse(); if (P.length) P[P.length - 1] = hit(x1, z1, .2) ? P[P.length - 1] : [x1, z1];
      const see = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]), n = Math.ceil(L / .1); for (let i = 1; i < n; i++) if (hit(lerp(u[0], v[0], i / n), lerp(u[1], v[1], i / n), R - .04)) return false; return true; }, O = []; let c = [x0, z0], i = 0; while (i < P.length) { let n = i; for (let m = P.length - 1; m > i; m--) if (see(c, P[m])) { n = m; break; } O.push(c = P[n]); i = n + 1; } return O; };
    // 일하는 자리: x, z, 바라보는 곳, 하는 일
    const J = { bar: { x: -4.86, z: -1.35, lx: -7, lz: -1.35, y: 1.256, reach: .50 }, dad: { x: -4.88, z: -.02, lx: -7, lz: -.02, y: 1.256, reach: .50 } }, tables = [];      // dad = 바에 앉은 아버지 곁
    for (const [k, [x, z, s]] of Object.entries({ t1: [-1.3, -3.6, 1], t2: [3, 1.2, .92], t3: [6.6, 4.5, .8] })) {      // 의자 사이에 빈틈이 있는 쪽을 고른다
      const c = []; for (let i = 0; i < 72; i++) { const an = i / 72 * PI * 2, r = s + .34, jx = x + Math.sin(an) * r, jz = z + Math.cos(an) * r; let q = .10; while (q < .5 && !hit(jx, jz, q)) q += .02; const n = near(jx, jz), d = Math.hypot(X(n % nx) - jx, Z((n / nx) | 0) - jz); if (q > .2 && d < .5) c.push([q, an, jx, jz]); } c.sort((u, v) => v[0] - u[0]);
      const got = []; for (const e of c) { if (got.length > 1) break; if (got.every(o => Math.cos(o[1] - e[1]) < .3)) { got.push(e); const id = k + got.length; J[id] = { x: e[2], z: e[3], lx: x, lz: z, y: .797 * s + .004, reach: .52 }; tables.push(id); } } }
    const W = S.W = { J, path, at: 't21', st: 'wipe', t: 0, P: [], x: J.t21.x, z: J.t21.z, yaw: 0, v: 0, carry: 0, d: 6, hy: 0, hp: 0, mk: 0, ph: 0, cups: [] };
    const face = j => Math.atan2(j.lx - j.x, j.lz - j.z); W.yaw = face(J.t21);
    const put = j => { let c = W.cups.find(c => c.at === j) || (W.cups.length < 4 ? null : W.cups.shift()); if (!c) { c = { m: mug.clone(true) }; g.parent.add(c.m); } c.at = j; const f = face(j); c.m.visible = true; c.m.position.set(j.x + Math.sin(f) * (j.reach + .02) - Math.cos(f) * .20, j.y + .004, j.z + Math.cos(f) * (j.reach + .02) + Math.sin(f) * .20); c.m.rotation.y = rndY(); W.cups.push(c); W.cups = [...new Set(W.cups)]; }, rndY = () => Math.random() * 6.28;
    const go = k => { const j = J[k]; W.P = path(W.x, W.z, j.x, j.z) || []; W.to = k; W.st = 'walk'; };
    /* pl = 주인공 자리 { x, z, y }, busy = 바에서 이야기 중 */
    S.work = (dt, pl, busy) => {
      dt = Math.min(dt, .05); W.t += dt; const L = (v, a, k) => v + (a - v) * (1 - Math.exp(-dt * k)); let want = W.yaw, sp = 0; const pd = pl ? Math.hypot(pl.x - W.x, pl.z - W.z) : 9, low = !pl || pl.y < 1;
      if (W.st === 'walk') { const n = W.P[0]; if (!n) { W.st = W.to === 'bar' ? 'take' : W.carry ? 'put' : 'wipe'; W.at = W.to; W.t = 0; if (W.at === 'dad' && W.st === 'wipe') { W.st = 'stay'; W.t = 0; } W.d = W.st === 'wipe' ? 5 + Math.random() * 4 : 2.6; }
        else { const dx = n[0] - W.x, dz = n[1] - W.z, l = Math.hypot(dx, dz); want = Math.atan2(dx, dz); const ah = low && pl ? ((pl.x - W.x) * dx + (pl.z - W.z) * dz) / Math.max(l, .01) : -1, stop = low && pd < .95 && ah > .2; let dy = Math.atan2(Math.sin(want - W.yaw), Math.cos(want - W.yaw)); sp = stop ? 0 : 1.05 * clamp(1.25 - Math.abs(dy) * 1.1, .08, 1) * (W.P.length < 2 ? clamp(l / .45, .35, 1) : 1); if (stop && (W.wait = (W.wait || 0) + dt) > 2.2) { W.wait = 0; go(tables[(Math.random() * tables.length) | 0]); } if (busy && W.to === 'bar') go('t11'); const s = Math.min(l, W.v * dt); if (l > .001) { W.x += dx / l * s; W.z += dz / l * s; } if (l < .07) W.P.shift(); } }
      else { const j = J[W.at]; want = W.st === 'stay' ? Math.atan2(DAD.x - j.x, DAD.z - j.z) + .35 : face(j); S.face(W.st === 'stay' ? { lid: .10 + .10 * sm(W.t), cor: -.55 * sm(W.t), brow: .15 } : {}); if (W.st === 'take' && W.t > 1.3) W.carry = 1; if (W.st === 'put' && W.t > 1.15 && W.carry) { W.carry = 0; put(j); }
        if (W.t > W.d) { if (W.st === 'put' && W.at === 'dad') { W.st = 'stay'; W.t = 0; W.d = 5 + Math.random() * 4; } else if (W.st === 'put') { W.st = 'wipe'; W.t = 0; W.d = 4 + Math.random() * 3; } else if (W.st === 'take' || busy) { const o = tables.filter(k => k !== W.at); go(W.st === 'take' && S.dad && Math.random() < .6 ? 'dad' : o[(Math.random() * o.length) | 0]); } else if (Math.random() < .55) go('bar'); else { const o = tables.filter(k => k !== W.at); go(o[(Math.random() * o.length) | 0]); } } }
      W.v = L(W.v, sp, 7); W.yaw += clamp(Math.atan2(Math.sin(want - W.yaw), Math.cos(want - W.yaw)), -3.4 * dt, 3.4 * dt);
      g.position.set(W.x, 0, W.z); g.rotation.set(0, W.yaw, 0); S.base(dt, W.v < .06 ? 0 : W.v); const j = J[W.at], act2 = W.st !== 'walk' ? 1 : 0; W.wp = L(W.wp || 0, W.st === 'wipe' ? 1 : 0, 5); W.cy = L(W.cy || 0, W.carry ? 1 : 0, 7);
      const bend = W.wp * (j.y < 1 ? .52 : .15) + (W.st === 'put' ? .40 * Math.sin(clamp(W.t / 2.2, 0, 1) * PI) : 0); if (bend > .01) { const X1 = S.d(1, 0, 0).clone(); S.turn('Spine', X1, bend * .55); S.turn('Chest', X1, bend * .45); }
      W.ph += dt * 3.6; const cx = Math.sin(W.ph) * .15 + Math.sin(W.ph * .23) * .06, cz = Math.cos(W.ph) * .07;
      if (W.wp > .02) { S.arm('Left', V3(.12 + cx, j.y + .055, j.reach + cz), V3(.8, .3, -.4), V3(-.25, -.42, .9), 0, sm(W.wp)); rag.visible = W.wp > .8; rag.position.set(.10 + cx, j.y + .004, j.reach + .06 + cz); rag.rotation.y = .4 + cx; } else rag.visible = false;
      // 오른손의 잔: 들고 걷기 → 내려놓기, 바에서는 집어 들기
      let hx = -.20, hy = 1.09, hz = .30, k = W.cy; if (W.st === 'put') { const u = sm(W.t / 1.1); hy = lerp(hy, j.y + .075, u); hz = lerp(hz, j.reach + .02, u); k = W.t < 1.15 ? 1 : 1 - sm((W.t - 1.15) / .7); if (W.t >= 1.15) { hy = j.y + .075; hz = j.reach + .02; } } if (W.st === 'take') { const u = W.t < 1.3 ? sm(W.t / 1.2) : 1, r = sm((W.t - 1.4) / .9); hy = lerp(j.y + .075, 1.09, r); hz = lerp(j.reach + .02, .30, r); k = u; }
      if (k > .01) { S.arm('Right', V3(hx, hy, hz), V3(-.7, -.8, -.3), V3(.25, .05, .97), PI / 2 * .9, k); S.curl('Right', .8 * k); } mug.visible = !!W.carry || (W.st === 'take' && W.t > .3); if (mug.visible) { if (W.carry) { S.wp('Right' + 'Hand', a); S.wp('RightFingers', b); a.lerp(b, .9); g.worldToLocal(a); mug.position.copy(a).add(b.set(.035, -.055, .02)); } else mug.position.set(-.165, j.y + .004, j.reach + .085); mug.rotation.set(0, 2.4, 0); }
      // 가까이 온 사람은 한 번 돌아본다
      let ly = 0, lp = W.wp * .12; if (pl && low && pd < 2.7) { ly = Math.atan2(pl.x - W.x, pl.z - W.z) - W.yaw; ly = Math.atan2(Math.sin(ly), Math.cos(ly)); if (Math.abs(ly) > 1.75) ly = 0; else lp = -.12 - bend * .55; ly = clamp(ly, -1.05, 1.05); } if (W.st === 'stay') { ly = Math.atan2(DAD.x - W.x, DAD.z - W.z) - W.yaw; ly = clamp(Math.atan2(Math.sin(ly), Math.cos(ly)), -1.05, 1.05); lp = .06; } W.hy = L(W.hy, ly, 4); W.hp = L(W.hp, lp, 4); S.head(W.hp, W.hy); };
    /* 주인공이 몸을 뚫고 지나가지 않게 밀어낸다 */
    S.push = r => { if (!g.visible) return; const dx = r.x - W.x, dz = r.z - W.z, l = Math.hypot(dx, dz); if (l < .52 && l > .001 && (r.h || 0) < 1) { const nx2 = W.x + dx / l * .52, nz2 = W.z + dz / l * .52; if (!hit(nx2, nz2, .28)) { r.x = nx2; r.z = nz2; } } };
  };
  return S;
}
