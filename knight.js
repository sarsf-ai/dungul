/* 이페림논과의 결투: 심장을 움켜쥔 채, 한 손의 손짓만으로 허공의 장검을 부린다. 칼은 플레이어 기준, 몸은 기사 기준으로 움직인다.
   뼈대는 대기 모션 위에 손·발·허리를 계산으로 덧입힌다 */
import * as THREE from 'three';
import { DEITY, isLine } from './deity.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, rnd = (a, b) => a + Math.random() * (b - a), UP = V3(0, 1, 0);

/* ---------- 장검: 물결 무늬 날, 빛나는 룬, 사슴뿔 모양 코등이 ---------- */
const BL = 1.42;
function swordTex() {
  const mk = f => { const c = document.createElement('canvas'); c.width = 128; c.height = 1024; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  const map = mk(x => { x.fillStyle = '#b9c2c0'; x.fillRect(0, 0, 128, 1024); for (let i = 0; i < 260; i++) { const y = Math.random() * 1024; x.strokeStyle = `rgba(${Math.random() < .5 ? '70,84,84' : '236,244,240'},${.05 + Math.random() * .10})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); for (let u = 0; u <= 128; u += 8) x.lineTo(u, y + Math.sin(u * .09 + i) * 7); x.stroke(); }
    const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(.12, 'rgba(255,255,255,0)'); g.addColorStop(.44, 'rgba(24,34,32,.0)'); g.addColorStop(.5, 'rgba(24,34,32,.55)'); g.addColorStop(.56, 'rgba(24,34,32,0)'); g.addColorStop(.88, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.75)'); x.fillStyle = g; x.fillRect(0, 0, 128, 1024); }); map.colorSpace = THREE.SRGBColorSpace;
  const em = mk(x => { x.fillStyle = '#000'; x.fillRect(0, 0, 128, 1024); x.strokeStyle = '#fff'; x.lineWidth = 3.4; x.lineCap = 'round'; const R = [[[0, -1, 0, 1], [0, -1, 1, -.4], [0, 0, 1, .5]], [[-.7, 1, 0, -1], [0, -1, .7, 1]], [[-.7, -1, -.7, 1], [-.7, 0, .7, -1], [-.7, 0, .7, 1]], [[0, -1, 0, 1], [-.7, -.4, .7, .4]], [[-.7, -1, .7, 0], [.7, 0, -.7, 1]], [[-.6, 1, -.6, -1], [-.6, -1, .6, .2], [.6, .2, .6, -1]]]; for (let i = 0; i < 9; i++) for (const [a, b, c, d] of R[(i * 5 + 1) % 6]) { x.beginPath(); x.moveTo(64 + a * 12, 930 - i * 78 + b * 22); x.lineTo(64 + c * 12, 930 - i * 78 + d * 22); x.stroke(); } });
  return { map, em };
}
function makeSword() {
  const g = new THREE.Group(), { map, em } = swordTex(), N = 40, P = [], U = [], I = [];      // 날: 마름모 단면
  for (let i = 0; i <= N; i++) { const v = i / N, w = v > .86 ? .044 * Math.sqrt(Math.max(0, 1 - ((v - .86) / .14) ** 1.7)) : lerp(.054, .044, v) + .004 * Math.sin(v * 9.4) * (1 - v), d = lerp(.0100, .0055, v) * (v > .97 ? .4 : 1), y = v * BL; for (const [x, z, u] of [[-w, 0, 0], [0, d, .5], [w, 0, 1], [w, 0, 1], [0, -d, .5], [-w, 0, 0]]) { P.push(x, y, z); U.push(u, v); } }
  for (let i = 0; i < N; i++) for (const k of [0, 1, 3, 4]) { const a = i * 6 + k, b = a + 1, c = a + 6, d = b + 6; I.push(a, b, d, a, d, c); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); bg.setIndex(I); const flat = bg.toNonIndexed(); flat.computeVertexNormals();
  const steel = new THREE.MeshStandardMaterial({ map, color: 0xffffff, metalness: .28, roughness: .30, emissive: 0x8dff70, emissiveMap: em, emissiveIntensity: 1.3, side: THREE.DoubleSide }), gold = new THREE.MeshStandardMaterial({ color: 0xa87a34, metalness: .35, roughness: .38, emissive: 0x1c1004 }), wood = new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: .85 }), gem = new THREE.MeshStandardMaterial({ color: 0x2f7a2a, emissive: 0x5cff48, emissiveIntensity: .7, roughness: .2 });
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.frustumCulled = false; g.add(o); return o; }, G0 = .10; add(flat, steel, 0, G0, 0);
  const tube = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), t = new THREE.TubeGeometry(c, 22, r, 9), a = t.attributes.position, q = V3(); for (let i = 0; i <= 22; i++) { const k = lerp(1, .22, (i / 22) ** 1.4); c.getPointAt(i / 22, q); for (let j = 0; j <= 9; j++) { const n = i * 10 + j; a.setXYZ(n, lerp(q.x, a.getX(n), k), lerp(q.y, a.getY(n), k), lerp(q.z, a.getZ(n), k)); } } t.computeVertexNormals(); add(t, gold); };
  for (const s of [-1, 1]) { tube([[0, G0, 0], [s * .07, G0 - .008, 0], [s * .145, G0 + .03, .004], [s * .19, G0 + .10, 0]], .0155); tube([[s * .085, G0 - .004, 0], [s * .115, G0 + .035, .006], [s * .118, G0 + .085, .002]], .0095); tube([[s * .14, G0 + .026, 0], [s * .18, G0 + .022, .004], [s * .215, G0 + .045, 0]], .008); }
  const c0 = add(new THREE.SphereGeometry(.031, 20, 14), gold, 0, G0, 0); c0.scale.set(1.25, .8, .75); for (const z of [-1, 1]) { const q = add(new THREE.SphereGeometry(.0135, 14, 10), gem, 0, G0, z * .021); q.scale.z = .5; }
  add(new THREE.CylinderGeometry(.0155, .0175, .36, 16), wood, 0, G0 - .20, 0); for (let i = 0; i < 13; i++) { const r = add(new THREE.TorusGeometry(.0172, .0028, 7, 20), i % 6 ? wood : gold, 0, G0 - .04 - i * .026, 0); r.rotation.set(Math.PI / 2 + .22, 0, 0); }
  add(new THREE.SphereGeometry(.028, 18, 14), gold, 0, G0 - .395, 0); add(new THREE.SphereGeometry(.0165, 14, 10), gem, 0, G0 - .424, 0); g.steel = steel; g.traverse(o => o.layers.set(0)); return g;
}

/* ---------- 칼자국: 날이 지나간 자리에 남는 빛 ---------- */
function makeTrail() {
  const N = 44, P = new Float32Array(N * 6), A = new Float32Array(N * 2), S = new Float32Array(N * 2), I = []; for (let i = 0; i < N; i++) { S[i * 2] = 0; S[i * 2 + 1] = 1; if (i < N - 1) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 1)); g.setAttribute('s', new THREE.BufferAttribute(S, 1)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'attribute float a, s; varying vec2 q; varying float z; void main(){ q = vec2(a, s); vec4 v = modelViewMatrix * vec4(position, 1.); z = -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 q; varying float z; uniform float k; void main(){ float e = pow(q.y, 4.2) * smoothstep(1., .93, q.y) * 1.25 * smoothstep(.05, .85, z), c = pow(max(q.x, 0.), 2.); vec3 col = mix(vec3(.16, .62, .24), vec3(1.35, 1.6, 1.25), smoothstep(.80, .99, q.y) * smoothstep(.1, .7, q.x)); gl_FragColor = vec4(col, min(.86, e * c * k)); }' })); m.frustumCulled = false; m.layers.set(1); m.visible = false; const L = [];
  return { m, clear() { L.length = 0; m.visible = false; }, push(b, t, life) { L.unshift({ b: b.clone(), t: t.clone(), l: life, m: life }); if (L.length > N) L.length = N; }, step(dt) { for (const q of L) q.l -= dt; while (L.length && L[L.length - 1].l <= 0) L.pop(); m.visible = L.length > 1; for (let i = 0; i < N; i++) { const q = L[Math.min(i, L.length - 1)]; if (!q) break; P.set([q.b.x, q.b.y, q.b.z, q.t.x, q.t.y, q.t.z], i * 6); A[i * 2] = A[i * 2 + 1] = i < L.length ? Math.max(0, q.l / q.m) : 0; } g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; } };
}

/* ---------- 나뭇잎: 쓰러진 기사가 흩어진다 ---------- */
function makeLeaves() {
  const N = 900, P = new Float32Array(N * 3), R = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * .34, y = Math.random(); P.set([Math.cos(a) * r * (1.25 - y * .5), y * 1.55 + .05, Math.sin(a) * r], i * 3); R.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('r', new THREE.BufferAttribute(R, 4)); const u = { t: { value: 0 }, px: { value: 900 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 r; uniform float t, px; varying vec4 q; varying float al;
    void main(){ q = r; float s = (1. - position.y / 1.6) * 1.0 + r.x * .9, u = max(0., t - s); vec3 p = position; p.y += u * (.16 + r.y * .42) + .10 * sin(u * 2.3 + r.z * 6.3); float w = u * u * .10 + u * .22; p.x += w * (.9 + r.z) + .20 * sin(u * 1.7 + r.w * 6.3) * min(u, 1.); p.z += .34 * sin(u * 1.2 + r.x * 6.3) * min(u, 1.) + w * (r.w - .5); al = smoothstep(0., .12, u) * (1. - smoothstep(3.0 + r.y * 2., 4.6 + r.y * 2., u)); vec4 v = modelViewMatrix * vec4(p, 1.); q.w = r.w * 6.3 + u * (1.4 + r.x * 2.); gl_Position = projectionMatrix * v; gl_PointSize = al > 0. ? px * (.030 + r.z * .026) / -v.z : 0.; }`,
    fragmentShader: `varying vec4 q; varying float al; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float c = cos(q.w), s = sin(q.w); p = mat2(c, -s, s, c) * p; p.x /= .30 + .30 * abs(sin(q.w * 1.7 + q.x * 5.)); float d = length(vec2(p.x * (1. + .55 * abs(p.y)), p.y)); if (d > .98) discard; vec3 k = mix(vec3(.16, .36, .05), vec3(.78, .60, .12), q.x * q.x); k *= .72 + .5 * smoothstep(.0, .5, p.x) + .35 * smoothstep(.10, .0, abs(p.x)); gl_FragColor = vec4(k * (1. + .7 * q.y), al * smoothstep(.98, .82, d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.visible = false; m.layers.set(1); m.u = u; return m;
}

/* ---------- 칼의 자리: w = 손잡이, d = 날 방향. 플레이어의 눈을 원점으로 [오른쪽, 위, 앞] ---------- */
const K = (w, d) => ({ w: V3(...w), d: V3(...d).normalize() });
const HOVER = K([.98, .42, 3.55], [-.10, -.97, -.20]), CHARGE = K([.80, .62, 4.0], [-.34, -.10, -1]);
const CUTS = [      // [감아올림, 지나는 곳, 끝, 숫자가 뜨는 자리]
  { a: K([.62, .02, 2.05], [.36, .80, .46]), m: K([.34, .10, 1.42], [-.05, .22, -.97]), b: K([-.62, -.42, 1.55], [-.86, -.46, -.22]), n: [1.02, -.06, 2.0] },       // 오른쪽 위 → 왼쪽 아래
  { a: K([-.80, .0, 1.9], [-.50, .22, .84]), m: K([-.10, -.06, 1.45], [.04, .05, -1]), b: K([.78, -.12, 1.6], [.95, -.04, -.26]), n: [-.70, .46, 2.0] },         // 왼쪽 → 오른쪽
  { a: K([.12, .20, 2.05], [-.14, .86, .48]), m: K([.04, .32, 1.45], [0, .34, -.94]), b: K([0, -.42, 1.55], [0, -.76, -.62]), n: [.56, .40, 2.1] },                     // 정수리
  { a: K([-.58, -.34, 1.9], [-.30, -.52, .80]), m: K([-.16, -.24, 1.45], [.02, -.04, -1]), b: K([.56, .40, 1.6], [.50, .85, -.12]), n: [-.80, .16, 2.0] },        // 왼쪽 아래 → 오른쪽 위
  { a: K([.52, .30, 3.35], [-.12, -.07, -1]), m: K([.16, .02, 2.3], [-.04, -.02, -1]), b: K([.02, -.06, 1.62], [0, .01, -1]), n: [.40, .44, 2.2], stab: true },     // 찌르기
  { a: K([-1.35, .10, 3.6], [0, .10, 1]), m: K([-.75, .0, 2.0], [0, .10, 1]), b: K([.10, -.08, 1.62], [0, .10, 1]), n: [-.60, .52, 2.2], spin: true }               // 돌며 날아온다
];
const PLAN = [['c3'], ['g', 'c4'], ['c3', 'g', 'c5']];                     // 무너뜨린 횟수마다: c = 연격(횟수) · g = 손아귀
export const GRAB = { RING: .62, WIN: .10, WAIT: 1.05 };                    // 손아귀에서 벗어나기: 원이 줄어드는 시간 · 떼는 여유 · 쥘 때까지 기다려 주는 시간

export function makeKnight(C) {
  const { root, tg, model, mixer, DECK } = C, Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), QP = new THREE.Quaternion(), a = V3(), b = V3(), c = V3(), d = V3(), e = V3(), f = V3();
  const B = {}, all = []; model.traverse(o => { if (!o.isBone) return; all.push(o); const n = o.name.replace(/^mixamorig:?/, '').replace(/_\w*$/, ''); if (!B[n]) B[n] = o; });
  const base = new Map(), sword = makeSword(), trail = makeTrail(), leaves = makeLeaves(); root.add(sword, trail.m, leaves); sword.visible = false;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, sh: { value: .045 } }, vertexShader: 'uniform float sh; varying vec2 q; void main(){ q = position.xy; vec4 v = modelViewMatrix * vec4(0., 0., 0., 1.); v.xyz -= normalize(v.xyz) * sh; v.xy += position.xy * .42; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 q; uniform float k; void main(){ float r = length(q), g = pow(max(1. - r, 0.), 3.2), h = pow(max(1. - r * 3.4, 0.), 1.6); gl_FragColor = vec4((vec3(1.1, .05, .03) * g + vec3(2.4, .7, .4) * h) * k, 1.); }' })); glow.frustumCulled = false; glow.layers.set(1); glow.visible = false; root.add(glow);
  const veil = new THREE.Mesh(glow.geometry, glow.material.clone()); veil.material.uniforms.sh.value = .24; veil.frustumCulled = false; veil.layers.set(1); glow.add(veil);      // 손가락에 어리는 옅은 빛. 속의 빛은 손에 가려 틈으로 샌다
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: .5 } }, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; uniform float k; void main(){ float r = length(q) / .95; gl_FragColor = vec4(.03, .025, .02, k * pow(max(1. - r, 0.), 1.5)); }' })); blob.rotation.x = -Math.PI / 2; blob.layers.set(1); blob.visible = false; root.add(blob);
  /* 흩어지는 몸: 잎맥처럼 뚫리며 사라진다 */
  const kd = { value: 0 }; model.traverse(o => { if (!o.isMesh || !o.visible) return; o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); for (const m of [].concat(o.material)) { const line = isLine(m), at = line ? '#include <map_fragment>' : '#include <emissivemap_fragment>'; m.onBeforeCompile = s => { s.uniforms.kd = kd; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 kW;').replace('#include <project_vertex>', '#include <project_vertex>\nkW = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float kd; varying vec3 kW; float kH(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); } float kN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(kH(i), kH(i + vec3(1,0,0)), f.x), mix(kH(i + vec3(0,1,0)), kH(i + vec3(1,1,0)), f.x), f.y), mix(mix(kH(i + vec3(0,0,1)), kH(i + vec3(1,0,1)), f.x), mix(kH(i + vec3(0,1,1)), kH(i + vec3(1,1,1)), f.x), f.y), f.z); }`).replace(at, `${at}\nif (kd > 0.) { float n = kN(kW * 13.) * .6 + kN(kW * 31.) * .4 + (1.65 - (kW.y - ${DECK.toFixed(2)})) * .42, q = n - (1.45 - kd * 1.75); if (q > 0.) discard; ${line ? 'diffuseColor.rgb' : 'totalEmissiveRadiance'} += vec3(.55, .95, .16) * smoothstep(-.10, 0., q) * 1.6; }`); }; m.customProgramCacheKey = () => 'knightDust' + line; } });
  const PX = 3.35, KX = -.35, EYE = DECK + 1.65;
  const S = { PX, st: 'off', t: 0, hp: 3, php: 4, pmax: 4, x: KX, z: 0, yaw: Math.PI / 2, want: 'off', L: [], shake: 0, tgt: V3(), drop: null, light: 0, tw: 0, ln: 0, hp2: 0, stp: .12, gR: V3(-.42, .95, .10), gF: V3(0, -1, .1), gN: V3(0, 0, 1), rk: 0, ck: .3, cl: 0, bow: 0, kn: 0, claw: 0, lk: 0, sw: 0, heart: 1 };
  const cp = (o, q) => { o.w.copy(q.w); o.d.copy(q.d); return o; }, cur = S.cur = K([0, 0, 0], [0, 1, 0]), tmp = K([0, 0, 0], [0, 1, 0]), A0 = K([0, 0, 0], [0, 1, 0]); cp(cur, HOVER);
  const toward = (q, r, dt) => { const k = 1 - Math.exp(-dt * r); cur.w.lerp(q.w, k); cur.d.lerp(q.d, k); if (cur.d.lengthSq() < 1e-3) cur.d.set(0, 1, 0); cur.d.normalize(); };
  const along = (A, M, E, u) => { const i = 1 - u, x = i * i, y = 2 * i * u, z = u * u; tmp.w.copy(A.w).multiplyScalar(x).addScaledVector(M.w, y * 1.15).addScaledVector(E.w, z).multiplyScalar(1 / (x + y * 1.15 + z)); tmp.d.copy(A.d).multiplyScalar(x).addScaledVector(M.d, y * 1.35).addScaledVector(E.d, z).normalize(); return tmp; };
  const P2W = (v, o) => o.set(PX - v.z, EYE + v.y, -v.x), D2W = (v, o) => o.set(-v.z, v.y, -v.x);
  /* ---- 뼈 계산 ---- */
  const rotW = (bn, q) => { bn.parent.getWorldQuaternion(QP); bn.quaternion.premultiply(QP).premultiply(q).premultiply(QP.invert()); bn.updateWorldMatrix(false, true); };
  const wp = (n, o) => o.setFromMatrixPosition(B[n].matrixWorld), pA = V3(), pB = V3(), pC = V3(), D1 = V3(), D2 = V3(), PO = V3();
  function limb(up, lo, en, T, pole) { wp(up, pA); wp(lo, pB); wp(en, pC); const l1 = pA.distanceTo(pB), l2 = pB.distanceTo(pC); D1.copy(T).sub(pA); let L = D1.length() || 1e-4; D1.multiplyScalar(1 / L); L = clamp(L, Math.abs(l1 - l2) + .02, (l1 + l2) * .996); const co = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), si = Math.sqrt(1 - co * co); PO.copy(pole).addScaledVector(D1, -pole.dot(D1)).normalize(); const E = D2.copy(pA).addScaledVector(D1, l1 * co).addScaledVector(PO, l1 * si), end = c.copy(pA).addScaledVector(D1, L); rotW(B[up], Q.setFromUnitVectors(a.copy(pB).sub(pA).normalize(), b.copy(E).sub(pA).normalize())); wp(lo, pB); wp(en, pC); rotW(B[lo], Q.setFromUnitVectors(a.copy(pC).sub(pB).normalize(), b.copy(end).sub(pB).normalize())); }
  const curl0 = {}; function curl(side, k) { for (const n of ['Index', 'Middle', 'Ring', 'Pinky']) { const r = side + 'Hand' + n; if (!B[r + '3']) continue; wp(r + '1', a); wp(r + '2', b); wp(r + '3', c); wp(side + 'Hand', d); wp(side + 'HandIndex1', e); wp(side + 'HandPinky1', f); const ax = D1.copy(e).sub(f).normalize(), s = curl0[side] || (curl0[side] = Math.sign(D2.copy(b).sub(a).cross(PO.copy(c).sub(b)).dot(ax)) || 1); ax.multiplyScalar(s); const g = n === 'Index' ? .80 : n === 'Middle' ? .94 : n === 'Ring' ? 1.05 : 1.16; for (const [i, v] of [['1', 1.05], ['2', 1.15], ['3', .75]]) rotW(B[r + i], Q.setFromAxisAngle(ax, v * k * g)); }
    wp(side + 'HandThumb1', a); wp(side + 'HandThumb3', b); b.sub(a).normalize(); wp(side + 'HandMiddle1', c); wp(side + 'Hand', d); c.lerp(d, .35).addScaledVector(pn, .10).sub(a).normalize(); const tx = D2.crossVectors(b, c).normalize(); for (const [i, v] of [['1', .55], ['2', .45], ['3', .55]]) rotW(B[side + 'HandThumb' + i], Q.setFromAxisAngle(tx, v * Math.min(1, k))); }      // 엄지는 손바닥을 마주 본다
  /* 손: 자리 · 손끝 방향 · 손바닥이 보는 쪽 · 쥔 정도 */
  const fd = V3(), pn = V3();
  function hand(side, T, pole, dir, nor, k, cu) {
    wp(side + 'Hand', PO); limb(side + 'Arm', side + 'ForeArm', side + 'Hand', hT.copy(PO).lerp(T, k), pole);
    wp(side + 'Hand', a); wp(side + 'HandMiddle1', b); b.sub(a).normalize(); fd.copy(dir).normalize(); fd.lerpVectors(b, fd, k).normalize(); rotW(B[side + 'Hand'], Q.setFromUnitVectors(b, fd));
    wp(side + 'HandIndex1', a); wp(side + 'HandPinky1', b); a.sub(b); b.crossVectors(a, fd).multiplyScalar(side === 'Right' ? 1 : -1); b.addScaledVector(fd, -b.dot(fd)).normalize(); pn.copy(nor).addScaledVector(fd, -nor.dot(fd)).normalize(); let an = Math.acos(clamp(b.dot(pn), -1, 1)); if (c.crossVectors(b, pn).dot(fd) < 0) an = -an; rotW(B[side + 'Hand'], Q.setFromAxisAngle(fd, an * k)); if (cu) curl(side, cu * k);
  }
  const hT = V3(), dirW = V3(0, 1, 0), nW = V3(0, 0, 1), lastD = V3(0, 1, 0), fq = {}, foot = {}, MB = new THREE.Matrix4(), g1 = V3(), g2 = V3(), g3 = V3(), g4 = V3();
  function swordPose(dt) {
    if (S.drop) return; if (S.sw <= 0) { sword.visible = false; return; }
    D2W(cur.d, dirW).normalize(); D1.crossVectors(lastD, dirW); if (D1.lengthSq() > 1e-4) nW.lerp(D1.normalize().multiplyScalar(nW.dot(D1) < 0 ? -1 : 1), .35).normalize(); nW.addScaledVector(dirW, -nW.dot(dirW)); if (nW.lengthSq() < 1e-3) nW.crossVectors(dirW, UP.x ? UP : V3(1, 0, 0)); nW.normalize(); lastD.copy(dirW);
    e.crossVectors(dirW, nW).normalize(); sword.quaternion.setFromRotationMatrix(MB.makeBasis(e, dirW, nW)); P2W(cur.w, sword.position); if (S.st === 'gap' || S.st === 'cut') sword.position.y += Math.sin(S.clk * 1.7) * .035; sword.visible = true; sword.scale.setScalar(1); sword.children[0].scale.y = S.sw;
  }
  function pose(dt) {
    S.clk = (S.clk || 0) + dt; for (const [o, q] of base) o.quaternion.copy(q.q), o.position.copy(q.p); mixer.update(dt); for (const o of all) { let q = base.get(o); if (!q) base.set(o, q = { q: new THREE.Quaternion(), p: V3() }); q.q.copy(o.quaternion); q.p.copy(o.position); }
    if (S.st === 'off') return; tg.rotation.y = S.yaw; tg.position.set(S.x, DECK, S.z); tg.updateMatrixWorld(true); tg.getWorldQuaternion(Q2); const loc = (x, y, z, o) => o.set(x, y, z).applyQuaternion(Q2).add(tg.position), dir = (v, o) => o.copy(v).applyQuaternion(Q2), X = V3(1, 0, 0).applyQuaternion(Q2), Z = V3(0, 0, 1).applyQuaternion(Q2);
    for (const s of ['Left', 'Right']) { fq[s] = B[s + 'Foot'].getWorldQuaternion(fq[s] || new THREE.Quaternion()); foot[s] = wp(s + 'Foot', foot[s] || V3()); }
    B.Hips.getWorldPosition(a); a.y -= S.hp2; a.addScaledVector(Z, S.ln * .16); B.Hips.parent.worldToLocal(a); B.Hips.position.copy(a); B.Hips.updateWorldMatrix(false, true); rotW(B.Hips, Q.setFromAxisAngle(UP, S.tw * .25));
    for (const n of ['Spine', 'Spine1', 'Spine2']) { rotW(B[n], Q.setFromAxisAngle(UP, S.tw * .25)); rotW(B[n], Q.setFromAxisAngle(X, S.ln * .33)); }
    rotW(B.Neck, Q.setFromAxisAngle(UP, -S.tw * .75)); rotW(B.Neck, Q.setFromAxisAngle(X, S.bow - S.ln * (S.bow ? .1 : .7)));
    for (const [s, x] of [['Left', 1], ['Right', -1]]) { const kn = S.kn && x < 0 ? S.kn : 0; const [fy, fz] = DEITY.foot[s]; loc(x * DEITY.fx - .04 * kn, fy - .03 * kn, fz + x * S.stp - .30 * kn, e); limb(s + 'UpLeg', s + 'Leg', s + 'Foot', f.copy(e), V3(x * .18, 0, 1).applyQuaternion(Q2)); B[s + 'Foot'].getWorldQuaternion(QP); rotW(B[s + 'Foot'], Q.copy(fq[s]).multiply(QP.clone().invert())); if (kn) rotW(B[s + 'Foot'], Q.setFromAxisAngle(X, 1.1 * kn)); }
    if (S.rk > .01) hand('Right', loc(S.gR.x, S.gR.y - S.hp2 * .8, S.gR.z, g1), V3(-.9, -.75, -.25).applyQuaternion(Q2), dir(S.gF, g2), dir(S.gN, g3), S.rk, S.ck);
    // 왼손: 심장을 움켜쥔다 (손아귀를 부를 땐 앞으로 뻗어 허공을 쥔다)
    if (S.cl > .01) { wp('Spine2', g1).add(g4.set(...DEITY.grip).applyQuaternion(Q2)); hand('Left', g1, V3(.95, -.5, .05).applyQuaternion(Q2), g2.set(-.93, .30, .05).applyQuaternion(Q2), g3.set(-.15, -.05, -1).applyQuaternion(Q2), S.cl, .42); }
    if (S.lk > .01) hand('Left', loc(.30, 1.52, .56, g1), V3(.9, -.8, -.2).applyQuaternion(Q2), g2.set(-.12, .62 + .25 * S.claw, .78 - .3 * S.claw).applyQuaternion(Q2), g3.set(-.10, -.55 + .3 * S.claw, 1).applyQuaternion(Q2), S.lk, .22 + .62 * S.claw);
    swordPose(dt);
    wp('Spine2', a).add(b.set(...DEITY.heart).applyQuaternion(Q2)); glow.position.copy(a); glow.visible = S.heart > 0; S.bp = ((S.bp || 0) + dt * 1.5) % 1; glow.material.uniforms.k.value = S.heart * (.55 + .7 * Math.exp(-((S.bp - .1) ** 2) * 160) + .4 * Math.exp(-((S.bp - .32) ** 2) * 200)) * (1 - kd.value); veil.material.uniforms.k.value = glow.material.uniforms.k.value * .16; blob.position.set(S.x, DECK + .012, S.z); blob.visible = true; blob.material.uniforms.k.value = .5 * (1 - sm(kd.value * 1.2));
  }
  /* 손짓: 칼이 가는 쪽으로 오른손이 먼저 움직이고, 몸이 따라 틀린다 */
  const gT = V3(), gV = V3(), gP = V3();
  function conduct(dt, push = 0, r = 16) {
    const w = cur.w, near = clamp((3.6 - w.z) / 2, 0, 1); gT.set(clamp(-.40 + w.x * .34, -.74, -.24), 1.44 + clamp(w.y, -.6, .8) * .46, .46 + .13 * push - .10 * Math.abs(w.x) * near); const k = 1 - Math.exp(-dt * r); gP.copy(S.gR); S.gR.lerp(gT, k); if (dt > 0) gV.lerp(gP.subVectors(S.gR, gP).multiplyScalar(1 / dt), 1 - Math.exp(-dt * 10));
    a.set(cur.d.x * .55 + clamp(gV.x * .10, -.5, .5), .55 + cur.d.y * .35, .85 + .25 * push).normalize(); S.gF.lerp(a, k).normalize(); a.set(clamp(gV.x * .35, -1, 1), clamp(gV.y * .35, -1, .6) - .15, 1).normalize(); S.gN.lerp(a, k).normalize(); S.ck += ((push > .5 ? .05 : .22) - S.ck) * k;
    S.tw += (clamp(w.x * -.34 * near, -.45, .45) - S.tw) * (1 - Math.exp(-dt * 8)); S.ln += (.05 + push * .13 - S.ln) * (1 - Math.exp(-dt * 8));
  }
  const ease1 = (k, v, r, dt) => { S[k] += (v - S[k]) * (1 - Math.exp(-dt * r)); };
  const bladeAt = (u, o) => o.copy(sword.position).addScaledVector(dirW, .10 + BL * u), pvG = V3(), pvD = V3(0, 1, 0);
  function trailStep(dt, on) { if (on) for (let i = 1; i <= 4; i++) { const u = i / 4; a.copy(pvG).lerp(sword.position, u); b.copy(pvD).lerp(dirW, u).normalize(); trail.push(c.copy(a).addScaledVector(b, .45), d.copy(a).addScaledVector(b, .10 + BL), .19 + .02 * u); } pvG.copy(sword.position); pvD.copy(dirW); trail.step(dt); }
  /* ---- 싸움 ---- */
  const go = (st, t = 0) => { S.st = st; S.t = t; };
  S.hold = () => { for (const q of S.L) { q.st = 'done'; } S.L.length = 0; C.list(S.L); };
  const plan = () => PLAN[3 - S.hp] || PLAN[2], gap = t => { go('gap'); S.gap = t; };
  function nextStep() { const p = plan()[S.pi] || 'c3'; if (p === 'g') { go('claw'); S.gs = 'rise'; S.gu = 0; S.gw = 0; S.held0 = true; C.claw(0, 0, 0, true); C.sfx.claw(); } else comboStart(+p[1]); }
  function comboStart(n) {
    const lv = 3 - S.hp, F = [.98, .86, .76][lv] ?? .76, G = [.62, .52, .45][lv] ?? .45, L = []; let pn = 0, pk = -1;
    for (let i = 0; i < n; i++) { let m, k; do m = 1 + (Math.random() * 4 | 0); while (m === pn); pn = m; do k = Math.random() * (lv ? 6 : 5) | 0; while (k === pk || (k === 5 && i === 0 && lv < 2)); pk = k; L.push({ i, num: m, k, at: .30 + i * G, F, u: 0, st: 'pre', lane: 0, bomb: false, g: null, pos: V3(), v: V3(), dt: 0 }); } S.L = L; S.got = 0; S.n = n; C.list(L); go('combo'); C.sfx.whoosh(.6);
  }
  S.key = n => {
    if (S.st !== 'combo' || S.lock > 0) return; const q = S.L.find(p => p.st === 'fly'); if (!q) return; if (q.num !== n) { C.dry(); q.st = 'done'; hitMe(); return; }
    const pf = C.rifle() || (q.u >= .76 && q.u <= .96); q.st = 'done'; S.got++; S.rec = .17; bladeAt(rnd(.45, .8), e); S.tgt.copy(e); C.fan(e); C.parry(e, pf); S.shake = Math.max(S.shake, pf ? .8 : .4); cur.d.add(b.set(rnd(-.5, .5), .75, .55)).normalize(); cur.w.add(b.set(rnd(-.12, .12), .14, .34)); S.ln -= .14; S.gR.z -= .10; S.gR.y += .06;
    if (S.L.every(p => p.st === 'done')) { S.hold(); S.pi++; if (S.pi >= plan().length) { S.hp--; S.pi = 0; C.pips(S.hp, S.php); go('hurt'); C.big(pf); wp('Spine2', a); C.wound(a.clone()); S.kick = V3(rnd(-1, 1) * 1.2, 1.5, 2.6); S.kw = 15; } else { C.big(false); gap(rnd(.35, .6)); } }
  };
  function hitMe() { S.hold(); S.php--; C.pips(Math.max(0, S.hp), S.php); C.hurt(); S.shake = 1.6; if (S.php <= 0) { go('lost'); S.want = 'off'; return true; } go('follow'); return false; }
  /* 손아귀: 스페이스바를 눌러 쥐고, 줄어드는 원이 겹칠 때 뗀다 */
  function clawEnd(ok) { S.gs = ok ? 'free' : 'crush'; S.gt = 0; C.ring(ok ? 'ok' : 'no'); if (ok) { C.escape(); S.shake = 1.1; } else { S.php--; C.pips(Math.max(0, S.hp), S.php); C.hurt(); S.shake = 2; } }
  S.release = src => {
    if (S.st === 'claw') { if (src === 'key' && S.gs === 'hold') clawEnd(Math.abs(S.gu - GRAB.RING) <= GRAB.WIN); return; }
    if (S.st !== 'aim') return; if (S.sig < 3) { C.foul(); S.want = 'ads'; go('strike'); S.miss = true; cp(A0, cur); return; } if (src === 'key' && S.gt <= S.LT) { C.sig(0); S.want = 'ads'; go('shot'); C.kill(); }
  };
  const heartP = o => { wp('Spine2', o); return o; };
  S.update = (dt, rdt, held) => {
    S.t += dt; S.lock = Math.max(0, (S.lock || 0) - dt); S.shake = Math.max(0, S.shake - rdt * 2.8); const t = S.t; let sw = false; S.lift = S.lift || 0; S.rk = Math.min(1, S.rk + dt * 5); const grabbing = S.st === 'claw' && S.gs !== 'free';
    ease1('cl', grabbing || S.st === 'wait' || S.st === 'aim' ? (grabbing ? 0 : 1) : 1, 9, dt); ease1('lk', grabbing ? 1 : 0, 10, dt); if (S.st !== 'claw') { ease1('claw', 0, 8, dt); S.lift += (0 - S.lift) * Math.min(1, dt * 6); }
    if (S.st !== 'hurt') { ease1('hp2', .03, 6, dt); ease1('stp', .16, 5, dt); ease1('bow', 0, 8, dt); }
    if (S.st === 'gap') { toward(HOVER, 5.5, dt); conduct(dt, 0, 7); S.want = 'low'; if (t > S.gap) nextStep(); }
    else if (S.st === 'combo') {
      S.want = 'duel'; let c0 = null; for (const q of S.L) { if (q.st === 'done') continue; q.u = (t - q.at) / q.F; if (q.u >= 0) q.st = 'fly'; b.set(...CUTS[q.k].n); for (let j = 0; j < 4; j++) for (const o of S.L) if (o !== q && o.i < q.i && o.st !== 'done' && o.bn && Math.hypot(o.bn.x - b.x, o.bn.y - b.y) < .40) b.x += b.x > 0 ? -.42 : .42; (q.bn = q.bn || V3()).copy(b); P2W(b, q.pos); if (!c0) c0 = q; }
      S.rec = Math.max(0, S.rec - dt); let push = 0; if (c0) { const k = CUTS[c0.k], u = c0.u; if (k.spin) S.spin = (S.spin || 0) + dt * 17;
        if (u < .74) { toward(k.a, S.rec > 0 ? 5 : 14, dt); if (k.spin) { cur.d.set(Math.cos(S.spin), .10, Math.sin(S.spin)).normalize(); sw = S.rec <= 0; } }
        else { const g = clamp((u - .74) / .32, 0, 1); push = 1; if (!c0.sw) { c0.sw = 1; C.sfx.slash(); c0.A = cp(K([0, 0, 0], [0, 1, 0]), cur); } cp(cur, along(c0.A, k.m, k.b, k.stab ? g * g * g * .3 + g * g * .7 : g * g * (2.2 - 1.2 * g))); if (k.spin) cur.d.set(Math.cos(S.spin), .10, Math.sin(S.spin)).normalize(); sw = true; }
        S.tgt.copy(c0.pos).lerp(heartP(a), .5); if (u >= 1) { c0.st = 'done'; S.fol = c0; hitMe(); } } conduct(dt, push, push ? 24 : 13); }
    else if (S.st === 'follow') { const q = S.fol; if (q && q.A && t < .10) { cp(cur, along(q.A, CUTS[q.k].m, CUTS[q.k].b, clamp(.86 + t * 1.6, 0, 1))); sw = true; } else S.fol = null; conduct(dt, .4, 10); if (t > .55) gap(rnd(.45, .8)); }
    else if (S.st === 'claw') {
      toward(HOVER, 5, dt); conduct(dt, 0, 6); S.want = S.gs === 'free' ? 'low' : 'off'; const g = S.gs;
      if (g === 'rise') { ease1('claw', .25, 6, dt); C.claw(sm(t / .55), .15 + .35 * sm((t - .34) / .26), 0); if (t > .62) { S.gs = 'wait'; S.gw = 0; C.ring('on'); C.seize(); S.shake = 1.5; S.held0 = false; } }
      else if (g === 'wait' || g === 'hold') { ease1('claw', .8, 16, dt); S.lift += (.20 + Math.sin(S.clk * 9) * .012 - S.lift) * Math.min(1, dt * 9); C.claw(1, .74 + .05 * Math.sin(S.clk * 13) + (g === 'hold' ? .06 : 0), 0); S.shake = Math.max(S.shake, .34);
        if (g === 'wait') { S.gw += dt; if (held.key) { S.gs = 'hold'; S.gu = 0; C.ring('hold'); } else if (S.gw > GRAB.WAIT) clawEnd(false); } else { S.gu += dt; C.ring('set', clamp(1 - S.gu / GRAB.RING, -.35, 1)); if (S.gu > GRAB.RING + GRAB.WIN + .02) clawEnd(false); } }
      else if (g === 'crush') { S.gt += dt; ease1('claw', 1.1, 20, dt); const k = clamp(S.gt / .5, 0, 1); C.claw(1, .98 + .12 * Math.sin(k * 3.14), 0); S.lift += (.26 - S.lift) * Math.min(1, dt * 9); if (S.gt > .5) { C.ring('off'); C.claw(0, 0, 0, false); if (S.php <= 0) { go('lost'); S.want = 'off'; } else { S.pi++; gap(.7); } } }
      else { S.gt += dt; ease1('claw', 0, 14, dt); S.ln = lerp(S.ln, -.12, Math.min(1, dt * 14)); C.claw(1, .5 * (1 - S.gt), clamp(S.gt / .55, 0, 1)); S.lift += (0 - S.lift) * Math.min(1, dt * 11); if (S.gt > .6) { C.ring('off'); C.claw(0, 0, 0, false); S.pi++; gap(.35); } } }
    else if (S.st === 'hurt') { S.want = 'low'; const k = Math.exp(-t * 2.4); cur.w.addScaledVector(S.kick, dt * k); cur.w.y -= dt * .7 * (1 - k); S.kw *= Math.exp(-dt * 1.3); a.set(1, 0, .2).normalize(); cur.d.applyAxisAngle(a, S.kw * dt).normalize(); sw = t < .5; ease1('ln', t < .3 ? -.26 : .34, t < .3 ? 14 : 5, dt); ease1('hp2', t < .3 ? .06 : .20, 6, dt); ease1('stp', -.24, 8, dt); ease1('bow', t < .3 ? -.2 : .25, 8, dt); ease1('tw', .30, 8, dt); S.gR.lerp(gT.set(-.52, 1.05 + .2 * k, .12), 1 - Math.exp(-dt * 8)); S.gF.lerp(gT.set(-.5, -.3, .8), 1 - Math.exp(-dt * 8)).normalize(); S.ck += (.4 - S.ck) * Math.min(1, dt * 6); if (t > 1.25) { if (S.hp <= 0) finalStart(); else gap(rnd(.5, .9)); } }
    else if (S.st === 'wait' || S.st === 'aim') {
      toward(CHARGE, 4.5, dt); S.light = Math.min(1, S.light + dt); S.gR.lerp(gT.set(-.34, 1.98, .06), 1 - Math.exp(-dt * 5)); S.gF.lerp(gT.set(-.05, 1, .12), 1 - Math.exp(-dt * 5)).normalize(); S.gN.lerp(gT.set(0, 0, 1), 1 - Math.exp(-dt * 5)).normalize(); ease1('ck', .08, 5, dt); ease1('ln', -.05, 5, dt); ease1('tw', -.10, 5, dt); const on = held.key && held.mouse; if (S.st === 'wait') { S.want = held.mouse ? 'low' : 'off'; C.hint(t > .7); if (!on) S.arm = true; if (on && S.arm && t > .45) { go('aim'); S.sig = 0; S.s1 = rnd(.7, 1.3); S.s2 = S.s1 + rnd(.7, 1.3); S.s3 = S.s2 + rnd(.55, 1.7); S.gt = 0; C.hint(false); C.hush(); } }
      else { S.want = 'ads'; if (S.sig < 3 && !on) { finalStart(); return; } if (S.sig === 0 && t > S.s1) { S.sig = 1; C.sig(1); } if (S.sig === 1 && t > S.s2) { S.sig = 2; C.sig(2); } if (S.sig === 2 && t > S.s3) { S.sig = 3; S.LT = .62; cp(A0, cur); C.sig(3); C.sfx.whoosh(1); C.sfx.slash(); }
        if (S.sig === 3) { S.gt += dt; const u = clamp(S.gt / S.LT, 0, 1); thrust(u, dt); sw = true; if (S.gt > S.LT) { S.miss = true; go('strike', .30); C.sig(0); } } } }
    else if (S.st === 'strike') { if (t < .30) { thrust(t / .30, dt); sw = true; } else { thrust(1, dt); if (S.miss) { S.miss = false; S.fol = null; hitMe(); if (S.st === 'follow') S.back = true; } } }
    else if (S.st === 'lost') { conduct(dt, .3, 6); if (t > .1 && !S.lg) { S.lg = 1; C.lost(); } }
    else if (S.st === 'shot') { }
    if (S.st === 'gap' && S.hp <= 0) finalStart();
    if (S.st !== 'combo' && S.st !== 'follow') heartP(S.tgt); pose(dt); trailStep(dt, sw); sword.steel.emissiveIntensity = 1.9 + S.light * 2.2 + (S.st === 'aim' ? .8 * Math.sin(t * 9) : 0);
  };
  const THRUST = { m: K([.05, .30, 3.2], [0, -.10, -1]), b: K([.02, -.04, 1.60], [0, .0, -1]) };
  function thrust(u, dt) { cp(cur, along(A0, THRUST.m, THRUST.b, u * u * (1.6 - .6 * u))); const k = 1 - Math.exp(-dt * 22); S.gR.lerp(gT.set(-.16, 1.46, .64), k); S.gF.lerp(gT.set(.05, .12, 1), k).normalize(); S.gN.lerp(gT.set(0, -1, .1), k).normalize(); ease1('ln', .22, 14, dt); ease1('tw', .28, 14, dt); }
  function finalStart() { S.hp = 0; go('wait'); S.arm = false; S.sig = 0; C.unhush(); C.sig(0); }
  /* ---- 장면용 ----  n: 'clutch' 심장을 쥐고 웅크림 · 'raise' 칼을 불러냄 · 'hover' 싸울 자세 · 'hurt' · 'kneel' */
  const SC = { rest: { ln: 0, tw: 0, hp2: 0, stp: .08 }, clutch: { ln: .40, tw: .06, hp2: .12, stp: .16, R: [-.36, .98, .16], F: [-.1, -1, .25], N: [.6, 0, -.4], c: .35, H: HOVER }, raise: { ln: -.06, tw: -.16, hp2: .02, stp: .16, R: [-.50, 1.66, .34], F: [-.10, .92, .35], N: [.2, .1, 1], c: .12, H: HOVER }, hover: { ln: .05, tw: -.06, hp2: .03, stp: .16, R: [-.42, 1.52, .42], F: [-.12, .62, .8], N: [0, -.15, 1], c: .2, H: HOVER }, hurt: { ln: -.24, tw: -.4, hp2: .10, stp: -.26, R: [-.62, 1.22, .10], F: [-.8, .2, .5], N: [0, 0, 1], c: .3 }, kneel: { ln: .42, tw: .06, hp2: .52, stp: .42, R: [-.40, .62, .34], F: [-.1, -.8, .5], N: [.4, 0, -.6], c: .35 } };
  S.poseTo = (n, r, dt, o = {}) => { const q = SC[n], k = 1 - Math.exp(-dt * r); for (const m of ['ln', 'tw', 'hp2', 'stp']) S[m] += (q[m] - S[m]) * k; if (q.R) { S.gR.lerp(gT.set(...q.R), k); S.gF.lerp(gT.set(...q.F), k).normalize(); S.gN.lerp(gT.set(...q.N), k).normalize(); S.ck += (q.c - S.ck) * k; S.rk += (1 - S.rk) * k; } if (q.H && !S.drop) toward(q.H, r, dt); S.lk = 0; Object.assign(S, o); pose(dt); trailStep(dt, false); };
  S.begin = o => { Object.assign(S, { hp: 3, php: S.pmax, x: KX, z: 0, yaw: Math.PI / 2, sw: 0, heart: 1, light: 0, drop: null, cl: 0, bow: 0, kn: 0, lg: 0, shake: 0, fol: null, rec: 0, lock: 0, want: 'off', L: [], miss: false, pi: 0, lift: 0, lk: 0, rk: 0, claw: 0, tw: 0, ln: 0, hp2: 0, stp: .08 }, o); kd.value = 0; go('cut'); cp(cur, HOVER); leaves.visible = false; trail.clear(); tg.visible = true; sword.quaternion.identity(); C.claw(0, 0, 0, false); };
  S.fight = () => { Object.assign(S, { sw: 1, cl: 1, bow: 0, x: KX, z: 0, yaw: Math.PI / 2, pi: 0, lift: 0, lk: 0, rk: 1 }); gap(1.25); C.pips(S.hp, S.php); };
  S.chest = o => heartP(o); S.head = o => wp('Head', o); S.wp = wp; S.X0 = KX;
  S.letGo = () => { S.drop = { v: V3(-1.1, 2.9, .75), w: 7.4, t: 0 }; };      // 힘을 잃은 칼은 돌며 날아가 바닥에 꽂힌다
  S.dropStep = dt => { const o = S.drop; if (!o || o.done) return; o.t += dt; o.v.y -= 9.8 * dt; sword.position.addScaledVector(o.v, dt); sword.quaternion.premultiply(Q.setFromAxisAngle(a.set(0, 0, 1), o.w * dt)); dirW.set(0, 1, 0).applyQuaternion(sword.quaternion); if (o.v.y < 0 && sword.position.y < DECK + BL * .80) { o.done = true; Q2.setFromAxisAngle(a.set(0, 0, 1), Math.PI - .16); sword.quaternion.copy(Q2).multiply(Q.setFromAxisAngle(UP, .5)); sword.position.y = DECK + BL * .80; C.sfx.clang(); C.stick && C.stick(sword.position.clone().setY(DECK)); } };
  S.dust = (t, D, px) => { kd.value = clamp(t / D, 0, 1); leaves.visible = true; leaves.u.t.value = t * 1.05; leaves.u.px.value = px; leaves.position.set(S.x + .15, DECK, S.z); if (kd.value >= 1) { tg.visible = false; glow.visible = blob.visible = false; } };
  S.end = keep => { go('off'); S.drop = null; sword.visible = glow.visible = blob.visible = leaves.visible = false; trail.clear(); kd.value = 0; tg.position.set(0, DECK, 0); for (const [o, q] of base) { o.quaternion.copy(q.q); o.position.copy(q.p); } tg.visible = !keep; };
  S.warm = on => { sword.visible = trail.m.visible = leaves.visible = glow.visible = blob.visible = on; if (on) { sword.position.set(1, DECK + 1, 0); leaves.position.set(0, DECK, 0); leaves.u.t.value = 1.5; } };
  S.sword = sword; S.kd = kd; S.go = go; return S;
}
