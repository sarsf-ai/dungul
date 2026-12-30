/* 2번 방 너머의 들판 — 얼굴 없는 광신도들. 설정화: THE DESOLATE PLAINS // FACELESS FANATICS
   빛: 구름 한 겹이 하늘 · 땅의 볕 얼룩 · 빛줄기를 모두 정한다 (같은 그림을 해 방향으로 비춘다). 그림자는 실제로 드리운다
   바람: 한 바람장이 풀 · 옷자락 · 안개를 함께 민다. 옷자락은 다리와 땅에 부딪히는 천이다
   화면: 마지막에 밝기만 남겨 잉크 점으로 찍는다. 점은 땅과 하늘에 붙어 있어 움직여도 끓지 않는다 */
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, PI = Math.PI, TAU = PI * 2;
let seed = 77; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = (seed - 1) / 2147483646; return b === undefined ? r * a : a + (b - a) * r; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };

const SUN = V3(.40, .50, -.77).normalize(), CLOUD = 420, START = { x: 0, z: 88, yaw: 0 }, RING = { x: -2, z: -14 }, EDGE = 176, HN = 385, HR = 192;      // HR = 높이 그림이 덮는 반쪽 길이(m)
/* ---------- 땅 ---------- */
function rawH(x, z) {
  const r = Math.hypot(x, z), a = noise(x * .0085 + 3.1, z * .0085 + 9.4) - .5, b = noise(x * .021 + 11, z * .021) - .5, c = noise(x * .07, z * .07 + 4) - .5, far = ss(240, 620, r), rg = 1 - Math.abs(noise(x * .0042 + 20, z * .0042) * 2 - 1), rg2 = 1 - Math.abs(noise(x * .011 + 5, z * .011 + 8) * 2 - 1);
  let h = a * 15 + b * 5.2 + c * 1.0 + (noise(x * .3, z * .3) - .5) * .12; h += ss(18, 95, Math.abs(x - 4)) * 5.5 - 1.5; h = lerp(h, h * .35 - 2.2, ss(46, 12, Math.hypot(x - RING.x, z - RING.z))); h += 8.5 * Math.exp(-(x * x * .7 + (z - 92) ** 2) / 1150) + 3.2 * Math.exp(-((x - 30) ** 2 + (z - 32) ** 2) / 260); h += far * (12 + 62 * rg * rg + 16 * rg2 * rg); return lerp(h, -90, ss(700, 860, r));
}
const HM = new Float32Array(HN * HN); for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HM[j * HN + i] = rawH(i - HR, j - HR);
export function ground(x, z) { const u = x + HR, v = z + HR; if (u < 0 || v < 0 || u >= HN - 1 || v >= HN - 1) return rawH(x, z); const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * HN + i; return lerp(lerp(HM[k], HM[k + 1], a), lerp(HM[k + HN], HM[k + HN + 1], a), b); }

/* ---------- 행렬이 도는 길 ---------- */
const ROUTE = new THREE.CatmullRomCurve3([[-30, 34], [-15, 40], [0, 41], [15, 27], [31, 2], [30, -22], [16, -42], [-8, -50], [-31, -43], [-47, -24], [-50, 2], [-43, 22]].map(p => V3(p[0], 0, p[1])), true), RLEN = ROUTE.getLength(), RP = ROUTE.getSpacedPoints(400);
const onRoute = (s, o) => { const u = ((s / RLEN) % 1 + 1) % 1; ROUTE.getPointAt(u, o.p); ROUTE.getTangentAt(u, o.d); return o; };
const routeD = (x, z) => { let m = 1e9; for (let i = 0; i < 400; i += 1) { const p = RP[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };

/* ---------- 셰이더 공통 ---------- */
const NOISE = `float h1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float h1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const WORLD = `
  #ifndef CK
  #define CK(u) texture2D(ck, u)
  #endif
  uniform float t, gl; uniform vec3 sun; uniform vec2 wd; uniform sampler2D ck, hm;
  /* 구름의 두께. q = 구름 높이에서의 자리(m) */
  float tau(vec2 q){ vec2 m = wd * t * 2.2; float a = CK((q + m) / 2600.).r, b = CK((q * 1.0 + m * 1.35) / 610. + .37).r, c = CK((q + m * 1.6) / 170. + .11).r; float v = a * .46 + b * .32 + c * .22;
    vec2 g = q - vec2(${(RING.x + 14).toFixed(1)}, ${(RING.z + 8).toFixed(1)}) - sun.xz / sun.y * ${CLOUD}.; float hole = exp(-dot(g, g) / 9000.); vec2 g2 = q - vec2(20., 95.) - sun.xz / sun.y * ${CLOUD}.; hole = max(hole, .82 * exp(-dot(g2, g2) / 2600.)); return max(0., (v - .5) * 13. + 1.75 - hole * 2.75 * (1. - gl) + gl * 1.15); }
  float cookie(vec3 p){ return exp(-tau(p.xz + sun.xz / sun.y * (${CLOUD}. - p.y)) * 2.1); }
  float hg(float c, float g){ return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .25; }
  float skyL(vec3 d, vec3 o){ float y = max(d.y, .012); vec2 q = o.xz + d.xz / y * (${CLOUD}. - o.y) * mix(1., .72, smoothstep(.16, .0, y)); float T = tau(q), T2 = tau(q + sun.xz * 46.), s = max(dot(d, sun), 0.); float tr = exp(-T * 1.15), lit = clamp(.5 + (T - T2) * .55, 0., 1.);
    float th = clamp((T - .4) / 3.2, 0., 1.); float base = mix(.20, .022, th) * mix(.55, 1.25, lit); base = mix(base, .20, smoothstep(.20, .0, y) * .7); float l = base + tr * (.20 + .55 * pow(s, 7.) + 2.6 * pow(s, 60.)) + exp(-abs(T - .6) * 2.4) * pow(s, 8.) * .55; return l; }
  vec2 wind(vec2 p){ vec2 q = p - wd * t * 3.6; float g = CK(q / 95.).r, f = CK(q / 21. + .3).r; float k = .25 + 1.9 * smoothstep(.34, .72, g) + (f - .5) * .9; return wd * max(k, .05); }`;
const LIGHT = `uniform sampler2D sm; uniform mat4 sM; uniform vec4 sP;
  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  /* 그림자: 가린 것까지의 거리로 가장자리가 번진다 */
  float shade(vec3 p, vec3 n){ vec3 q = (sM * vec4(p + n * .035, 1.)).xyz * .5 + .5; vec2 e = abs(q.xy - .5); float ed = smoothstep(.5, .44, max(e.x, e.y)); if (ed <= 0.) return 1.; float a = ign(gl_FragCoord.xy) * 6.2832, b = 0., w = 0.;
    for (int i = 0; i < 8; i++) { float f = (float(i) + .5) / 8., r = sqrt(f) * sP.x * 6.5, k = a + f * 15.; float z = texture2D(sm, q.xy + vec2(cos(k), sin(k)) * r).r; if (z < q.z - sP.w) { b += z; w += 1.; } } if (w < .5) return 1.;
    float pen = clamp((q.z - b / w) * sP.y * .055, .018, .42) * sP.z, s = 0.; for (int i = 0; i < 16; i++) { float f = (float(i) + .5) / 16., r = sqrt(f) * pen, k = a + f * 23.; s += step(q.z - sP.w - r * .02, texture2D(sm, q.xy + vec2(cos(k), sin(k)) * r).r); } return mix(1., s / 16., ed); }
  float amb(vec3 n){ return .150 + .110 * n.y + .10 * max(dot(n, normalize(vec3(sun.x, .25, sun.z))), 0.); }      // 흐린 하늘에서 고루 오는 빛 + 땅에서 되비치는 빛
  const float SI = 3.7;
  vec3 bumpN(vec3 P, vec3 n, float h, float k){ vec3 a = dFdx(P), b = dFdy(P), r1 = cross(b, n), r2 = cross(n, a); float d = dot(a, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g * k); }`;
const END = `L = L > 0. ? min(L, 8.) : 0.; gl_FragColor = vec4(vec3(L), 0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;

/* ---------- 구름 그림 (이어 붙는 덩어리) ---------- */
function cloudTex() {
  const S = 512, D = new Uint8Array(S * S * 4), G = []; for (let o = 0; o < 7; o++) { const n = 4 << o, a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd(); G.push([n, a]); }
  const at = ([n, a], u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, p = f * f * (3 - 2 * f), q = g * g * (3 - 2 * g), A = (i, j) => a[((j % n + n) % n) * n + (i % n + n) % n]; return lerp(lerp(A(i, j), A(i + 1, j), p), lerp(A(i, j + 1), A(i + 1, j + 1), p), q); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, wx = (at(G[1], u, v) - .5) * .11, wy = (at(G[1], u + .5, v + .3) - .5) * .11; let s = 0, w = .5, W = 0; for (const g of G) { s += at(g, u + wx, v + wy) * w; W += w; w *= .56; } D.fill(clamp((s / W - .5) * 1.75 + .5, 0, 1) * 255, (y * S + x) * 4, (y * S + x) * 4 + 4); }
  const t = new THREE.DataTexture(D, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* ---------- 구운 모델 ---------- */
function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const h of H) { let o = base + h.o; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('pos', new THREE.BufferAttribute(new Uint16Array(buf.slice(o, o += h.n * 8)), 4, true)); g.setAttribute('nor', new THREE.BufferAttribute(new Int8Array(buf.slice(o, o += h.n * 4)), 4, true)); g.setIndex(new THREE.BufferAttribute(h.w === 4 ? new Uint32Array(buf.slice(o, o + h.m * 4)) : new Uint16Array(buf.slice(o, o + h.m * 2)), 1)); g.userData = { lo: V3(...h.lo), sc: h.s }; (out[h.k] || (out[h.k] = []))[h.l] = g; }
  return out;
}
function boxes(L) {      // [가로, 세로, 깊이, x, y, z, 돌림]
  const P = [], N = [], m = new THREE.Matrix4(), v = V3(), nm = new THREE.Matrix3(); for (const [w, h, d, x, y, z, ry = 0, rz = 0] of L) { const g = new THREE.BoxGeometry(w, h, d, 1, 6, 1).toNonIndexed(); m.makeRotationFromEuler(new THREE.Euler(0, ry, rz)).setPosition(x, y, z); nm.getNormalMatrix(m); for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z, 255 / 65535); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm); N.push(v.x, v.y, v.z, 0); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('pos', new THREE.Float32BufferAttribute(P, 4)); g.setAttribute('nor', new THREE.Float32BufferAttribute(N, 4)); g.setIndex(Array.from({ length: P.length / 4 }, (_, i) => i)); g.userData = { lo: V3(), sc: 1 }; return g;
}

const SEC = 16, ROWS = 20, KEEP = 236;      // 천: 옷자락을 둘러 열여섯 갈래, 한 갈래에 무릎·밑단 두 점. 가까운 스무 명까지. KEEP = 쓰러져 굳은 옷자락의 자리
export function makePlain(D) {
  const { cam, roam, keys } = D, root = new THREE.Group(), G = unpack(D.bin); root.visible = false;
  const hmT = new THREE.DataTexture(new Float32Array(HN * HN * 4), HN, HN, THREE.RGBAFormat, THREE.FloatType), HD = hmT.image.data;
  const U = { t: { value: 0 }, gl: { value: 0 }, sun: { value: SUN }, wd: { value: new THREE.Vector2(-.86, .51) }, ck: { value: cloudTex() }, hm: { value: hmT }, sm: { value: null }, sM: { value: new THREE.Matrix4() }, sP: { value: new THREE.Vector4() }, simT: { value: null }, me: { value: V3() }, tr: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) } };

  /* ===== 땅 ===== */
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const x = i - HR, z = j - HR, k = (j * HN + i) * 4, r = Math.hypot(x - RING.x, z - RING.z), w = (noise(x * .35, z * .35) - .5); HD[k] = HM[j * HN + i]; HD[k + 1] = clamp(Math.max(r > 75 ? 0 : ss(2.3, .9, routeD(x, z) + w * 1.4), ss(12.6, 8.5, r + w * 3), ss(3.2, 1, Math.hypot(x - START.x, z - START.z - 1) + w * 2) * .7), 0, 1); }
  hmT.minFilter = hmT.magFilter = THREE.NearestFilter; hmT.needsUpdate = true;
  const HGL = `vec2 hAt(vec2 p){ vec2 u = clamp(p + ${HR}., 0., ${HN - 1.001}), i = floor(u), f = u - i; ivec2 k = ivec2(i); vec2 a = texelFetch(hm, k, 0).rg, b = texelFetch(hm, k + ivec2(1, 0), 0).rg, c = texelFetch(hm, k + ivec2(0, 1), 0).rg, d = texelFetch(hm, k + ivec2(1, 1), 0).rg; return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`;
  {
    const A = []; for (let v = 0; v <= HR - 4; v++) A.push(v); let s = 1; while (A[A.length - 1] < 1100) { s *= 1.085; A.push(A[A.length - 1] + s); } const X = [...A.slice(1).reverse().map(v => -v), ...A], n = X.length, P = new Float32Array(n * n * 3), N = new Float32Array(n * n * 3), I = new Uint32Array((n - 1) * (n - 1) * 6); let q = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; P[k] = X[i]; P[k + 1] = ground(X[i], X[j]); P[k + 2] = X[j]; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(n - 1, j + 1), sx = (P[(j * n + b) * 3 + 1] - P[(j * n + a) * 3 + 1]) / (X[b] - X[a]), sz = (P[(d * n + i) * 3 + 1] - P[(c * n + i) * 3 + 1]) / (X[d] - X[c]), l = Math.hypot(sx, 1, sz); N[k] = -sx / l; N[k + 1] = 1 / l; N[k + 2] = -sz / l; if (i < n - 1 && j < n - 1) { const e = j * n + i; I[q++] = e; I[q++] = e + n; I[q++] = e + 1; I[q++] = e + 1; I[q++] = e + n; I[q++] = e + n + 1; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 P, N; void main(){ P = position; N = normal; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, fragmentShader: `${NOISE}${WORLD}${LIGHT}${HGL} varying vec3 P, N;
      void main(){ float dist = distance(P, cameraPosition), nr = smoothstep(60., 8., dist), md = smoothstep(260., 40., dist); vec3 n = normalize(N); float tm = max(abs(P.x), abs(P.z)) < ${HR - 2}. ? hAt(P.xz).y : 0.;
        float a = vn(P.xz * .05), b = vn(P.xz * .23 + 7.), c = vn(P.xz * 1.1), d = vn(P.xz * 4.7), e = vn(P.xz * 17.), st = smoothstep(.70, .80, vn(P.xz * 21. + 40.)) * smoothstep(.45, .7, vn(P.xz * 1.3 + 3.)), e2 = vn(P.xz * 58.), sx = vn(P.xz * mat2(.8, .6, -.6, .8) * vec2(9., 60.)), sy = vn(P.xz * mat2(.3, .95, -.95, .3) * vec2(8., 55.));
        float bare = smoothstep(.40, .62, tm + (c - .5) * .5 + (d - .5) * .3) , rk = smoothstep(.86, .72, n.y + (b - .5) * .10);
        float al = mix(.20, .34, a * .5 + b * .5) * mix(1., .78 + .44 * c, md) * mix(1., (.80 + .4 * d) * (.75 + .28 * sx + .22 * sy), nr); al = mix(al, .235 * (.82 + .36 * d) * (.72 + .3 * e + .26 * e2), bare); al = mix(al, .33 * (.7 + .6 * d), max(rk, st * .28 * nr));
        float h = c * .07 * md + d * .028 * nr + (e * .012 + e2 * .004 + (sx + sy) * .006 * (1. - bare)) * nr; n = bumpN(P, n, h, .9);
        float ao = mix(1., .55 + .30 * d + .3 * sx, nr * (1. - bare * .7)); float s = cookie(P) * shade(P, normalize(N));
        float nl = max(dot(n, sun), 0.); vec3 V = normalize(cameraPosition - P); float bk = pow(max(dot(-V, sun), 0.), 3.) * .35 * (1. - bare);      // 마른 풀밭은 해를 마주 보면 뒤에서 비쳐 환하다
        float L = al * (amb(n) * ao + SI * s * (nl + bk) * mix(1., ao, .5)); ${END} }` })); m.frustumCulled = false; root.add(m);
  }

  /* ===== 하늘 ===== */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 D; void main(){ D = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = vec4(p.xy, p.w * .999999, p.w); }', fragmentShader: `${WORLD} varying vec3 D; void main(){ float L = skyL(normalize(D), cameraPosition); ${END} }` })); sky.frustumCulled = false; sky.renderOrder = -10; root.add(sky);

  /* ===== 인스턴스 재질: 사람 · 돌 · 나무 ===== */
  const VERT = `attribute vec4 pos, nor, iA, iB, iC, iD, iE, iF; uniform vec3 lo; uniform float sc; varying vec3 P, N, O; varying float vA, vV, vS, vM; varying vec4 vB; uniform float t; uniform sampler2D simT; vec3 qr(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    vec3 ry(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
    vec3 cl(int row, int i, int k){ return texelFetch(simT, ivec2((i & ${SEC - 1}) + k * ${SEC}, row), 0).xyz; }
    void main(){ vec3 p = lo + pos.xyz * sc, n = normalize(nor.xyz); float w = floor(pos.w * 65535. + .5); vV = floor(w / 256.); vA = (w - vV * 256.) / 255.; vM = vV > 200. ? 0. : vV > 90. ? 1. : vV > 30. ? .5 : 0.; vV = vV > 200. ? 1. : 0.; O = p; vS = iB.y; vB = iE;
    #ifdef MAN
      { float y0 = p.y; int row = int(iB.w); if (row >= 0) { float a = atan(p.x, p.z) / 6.2831853 * ${SEC}.; a = a < 0. ? a + ${SEC}. : a; int i = int(floor(a)); float f = fract(a); f = f * f * (3. - 2. * f); vec3 m = mix(cl(row, i, 0), cl(row, i + 1, 0), f), h = mix(cl(row, i, 1), cl(row, i + 1, 1), f);
          float u = clamp((.93 - y0) / .88, 0., 1.), r = smoothstep(.02, .16, length(p.xz)); vec3 b = m * 4. - h, c = h * 2. - m * 4.;      // 허리 0 · 무릎 m · 밑단 h 를 지나는 곡선
          vec3 o = (b * u + c * u * u) * r, dy = -(b + 2. * c * u) / .88 * r * step(y0, .93); p += o; n = normalize(vec3(n.x, n.y - dot(n.xz, dy.xz), n.z)); }
        { float k = smoothstep(iD.w - .07, iD.w + .07, y0) * step(length(p.xz - vec2(0., .04)), .32); float a = iD.z * k; p.z -= .02; p = ry(p, a); p.z += .02; n = ry(n, a); }      // 고개만 돌린다
        float ph = iC.x, am = iC.y;      // 걸음
        float bx = iC.z * smoothstep(iC.w, iC.w + .42, y0) + .010 * sin(t * 1.15 + iB.y * 40.) * smoothstep(.9, 1.3, y0), pv = iC.w + .05; if (iC.z != 0. || am >= 0.) { float c = cos(bx), s = sin(bx); vec2 q = vec2(p.y - pv, p.z); if (y0 > iC.w) { p.y = pv + c * q.x - s * q.y; p.z = s * q.x + c * q.y; n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); } }
        float up = smoothstep(0., 1.3, p.y); p.x += am * sin(ph) * .020 * up; p.y += am * (cos(ph * 2.) * .014 - .010); { float a = am * sin(ph) * .055 * smoothstep(.7, 1.3, y0); p = ry(p, a); n = ry(n, a); }
        if (iB.z > .5) { float k = smoothstep(1.32, 1.9, y0); p.x += k * (sin(t * .62 + iB.y * 9.) * .055 + sin(t * 1.7 + iB.y * 30.) * .012); p.z += k * sin(t * .47 + iB.y * 21.) * .05; }      // 치켜든 팔은 오래 버티지 못하고 흔들린다
        p.xz += 0.; }
    #endif
      p *= iB.x; p = ry(p, iA.w); n = ry(n, iA.w);
    #ifdef MAN
      { float k = max(p.y, 0.); p.xz += iD.xy * k; p.y -= dot(iD.xy, iD.xy) * k * .5; n.y -= dot(n.xz, iD.xy); n = normalize(n); vec3 c = vec3(0., .95 * iB.x, 0.); p = qr(iF, p - c) + c; n = qr(iF, n); }      // 온몸의 기울기 · 내던져진 몸의 자세(허리를 축으로)
    #else
      { float cx = cos(iC.x), sx = sin(iC.x), cz = cos(iC.y), sz = sin(iC.y); p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z); n = vec3(n.x, cx * n.y - sx * n.z, sx * n.y + cx * n.z); p = vec3(cz * p.x - sz * p.y, sz * p.x + cz * p.y, p.z); n = vec3(cz * n.x - sz * n.y, sz * n.x + cz * n.y, n.z); }
    #endif
      P = p + iA.xyz; N = n; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
  const FRAG = `${NOISE}${WORLD}${LIGHT} varying vec3 P, N, O; varying float vA, vV, vS, vM; varying vec4 vB; uniform float gy;
    void main(){ vec3 n = normalize(N), V = normalize(cameraPosition - P); float dist = distance(P, cameraPosition), nr = smoothstep(16., 3., dist), md = smoothstep(70., 12., dist), al, L, s = cookie(P) * shade(P, n), ao = clamp(vA, 0., 1.);
    #ifdef MAN
      vec3 q = O + vS * 7.; float wv = sin(O.y * 900.) * sin((atan(O.x, O.z) * .25 + O.x * .3) * 900.), f = vn(q * 22.), g = vn(q * vec3(7., 2.2, 7.)); al = mix(.085, .140, fract(vS * 7.7)) * (.72 + .56 * g) * mix(1., .82 + .36 * f, md); n = bumpN(P, n, (f * .004 + vn(q * 70.) * .0012 + wv * .00035 * smoothstep(5., 1.2, dist)) * md, 1.);
      float dst = smoothstep(.34, .02, O.y + (g - .5) * .25); al = mix(al, .135, dst * .75); if (vV > .5) al = 0.; else if (vM > .75) al = .30; else if (vM > .25) al = .20 * (.6 + .8 * vn(q * 9.));      /* 얼굴 자리 · 쇠 · 돌판 */ ao *= mix(1., .55 + .45 * smoothstep(0., .5, O.y), .8);
      float nl = dot(n, sun), wr = max(nl, 0.) * .92 + max((nl + .35) / 1.35, 0.) * .08, fz = pow(1. - max(dot(n, V), 0.), 4.); L = al * (amb(n) * ao * ao + SI * s * wr) + (1. - vV) * fz * (amb(n) * ao * .055 + SI * s * .075 * pow(max(dot(-V, sun), 0.), 2.));      // 모직의 보풀에 빛이 걸린다
      if (vM > .75) L += pow(max(dot(reflect(-V, n), sun), 0.), 24.) * SI * s * .8 + .10 * pow(1. - abs(dot(n, V)), 2.);
      if (vB.w > .01) { vec3 g3 = O * 58., c = floor(g3), h = vec3(h1(c), h1(c + 7.7), h1(c + 19.1)), e = c + .5 + (h - .5) * .5; float k = distance(e / 58., vB.xyz), dn = exp(-k * k / (.0065 * vB.w)) * mix(.12, .72, smoothstep(26., 5., dist)); if (h1(c + 3.3) < dn && distance(g3, e) < .36) { gl_FragColor = vec4(1.6, 0., 0., 0.); return; } }      // 옷에 밴 피도 점으로
    #elif defined(WOOD)
      float g = vn(vec3(O.x * 34., O.y * 2.4, O.z * 34.) + vS), f = vn(O * 9.); al = .115 * (.55 + .75 * g) * (.8 + .4 * f); n = bumpN(P, n, g * .010 * md, 1.); L = al * (amb(n) * ao + SI * s * max(dot(n, sun), 0.));
    #else
      vec3 q = O + vS * 13.; float f = vn(q * 3.1), g = vn(q * 11.), e = vn(q * 37.), li = smoothstep(.56, .70, vn(q * 1.7 + 5.) * .6 + vn(q * 8. + 2.) * .4) * smoothstep(-.2, .6, n.y); al = .25 * (.70 + .6 * f) * mix(1., .72 + .56 * g, md) * mix(1., .75 + .5 * e, nr); al = mix(al, .27 * (.8 + .4 * e), li * .65);
      n = bumpN(P, n, (g * .030 + e * .007 * nr) * md, 1.); ao *= mix(.45, 1., smoothstep(-.05, .45, P.y - gy + vS * 0.)); L = al * (amb(n) * ao + SI * s * max(dot(n, sun), 0.) * mix(1., ao, .4));
    #endif
      ${END} }`;
  const smT = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) }), sC = new THREE.OrthographicCamera(-46, 46, 46, -46, 1, 190), sS = new THREE.Scene(); smT.depthTexture.minFilter = smT.depthTexture.magFilter = THREE.NearestFilter; U.sm.value = smT.depthTexture; U.sP.value.set(1 / 2048, 189, 1 / 92, .0006);
  const KIND = {};      // 이름 → 두 단계(가까이·멀리) 메시
  function kind(name, geos, def, cap) {
    const L = geos.map((g0, l) => { const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k of ['pos', 'nor']) g.setAttribute(k, g0.attributes[k]); const at = {}; for (const k of ['iA', 'iB', 'iC', 'iD', 'iE', 'iF']) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); at[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at[k]); } g.instanceCount = 0;
      const uni = { ...U, lo: { value: g0.userData.lo }, sc: { value: g0.userData.sc }, gy: { value: -1e3 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni, defines: { [def]: 1 }, vertexShader: VERT, fragmentShader: FRAG })), d = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uni, defines: { [def]: 1, DEPTH: 1 }, vertexShader: VERT, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', side: THREE.DoubleSide })); m.frustumCulled = d.frustumCulled = false; root.add(m); sS.add(d); return { g, at, n: 0, m, d }; });
    return KIND[name] = L;
  }
  const put = (e, o) => { const i = e.n++ * 4; e.at.iA.array.set([o.x, o.y, o.z, o.yaw], i); e.at.iB.array.set([o.s, o.seed, o.f || 0, o.row ?? -1], i); e.at.iC.array.set([o.a || 0, o.b || 0, o.c || 0, o.d || 0], i); e.at.iD.array.set([o.lx || 0, o.lz || 0, o.hy || 0, o.nk || 9], i); const b = o.bl, q = o.q; if (b) e.at.iE.array.set(b, i); else e.at.iE.array.fill(0, i, i + 4); if (q) e.at.iF.array.set([q.x, q.y, q.z, q.w], i); else e.at.iF.array.set([0, 0, 0, 1], i); }, flush = e => { e.g.instanceCount = e.n; if (e.n) for (const k in e.at) { const a = e.at[k]; a.clearUpdateRanges(); a.addUpdateRange(0, e.n * 4); a.needsUpdate = true; } e.m.visible = e.d.visible = e.n > 0; };

  /* ===== 돌 · 나무 · 돌탑 ===== */
  const COL = [], ST = [], stone = (k, x, z, s, yaw, tx = 0, tz = 0, sink = .15, r = 0, def = 'STONE') => { ST.push({ k, x, z, y: ground(x, z) - sink, s, yaw, a: tx, b: tz, seed: rnd(), def }); if (r) COL.push([x, z, r, k === 'mono1' ? 2.6 * s : k === 'mono2' ? 1.5 * s : k === 'mono3' ? 1.0 * s : def === 'WOOD' ? 2.4 : k === 'rock3' ? .38 * s : .55 * s]); };
  /* 선돌: 오른쪽 언덕의 큰 것 셋이 해를 등지고 선다 */
  stone('mono1', 30, 30, 1, .5, 0, .03, -2.35, 1.0); stone('mono2', 26.6, 32.5, 1, 1.3, 0, 0, -1.2, .8); stone('mono3', 34.2, 33.4, 1, 2.4, 0, .1, -.7, .9);
  stone('mono1', -46, -8 - 26, 1.05, 2.2, .04, -.05, -2.4, 1.0); stone('mono2', -42, -37, 1.1, .2, 0, 0, -1.2, .8); stone('mono3', -52, -31, 1, 1.0, 0, 0, -.7, .9);
  for (const [k, x, z, s, y] of [['mono1', 74, -40, 1.25, .9], ['mono2', 79, -36, 1.2, 0], ['mono1', -92, 24, 1.2, 1.5], ['mono3', -88, 29, 1.2, 0], ['mono2', 58, 66, 1, 2], ['mono1', 20, -118, 1.5, .3], ['mono2', 26, -122, 1.4, 1.2], ['mono1', -70, -120, 1.5, 2.6], ['mono1', 120, -90, 1.6, 1.1], ['mono1', -140, -60, 1.6, .2]]) stone(k, x, z, s, y, rnd(-.05, .05), rnd(-.05, .05), k === 'mono1' ? -2.3 * s : k === 'mono2' ? -1.15 * s : -.65 * s, k === 'mono1' ? 1.1 : .8);
  function cairn(cx, cz, n, w, h) {      // 네모로 쌓아 올린 돌탑. 위로 갈수록 좁고, 군데군데 빠져 있다
    const gy = ground(cx, cz); COL.push([cx, cz, w * .62, n * h * .8]); for (let j = 0; j < n; j++) { const hw = lerp(w, w * .20, j / (n - 1)) / 2, m = Math.max(1, Math.round(hw * 2 / .56)), y = gy + j * h - .02; if (m > 1) for (const t of [0, PI / 2]) ST.push({ k: 'blk1', x: cx, y: y + h * .5, z: cz, s: hw * 2 * .60 / .7, yaw: t, a: 0, b: 0, seed: rnd(), def: 'STONE' }); for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) { if (m > 2 && a > 0 && b > 0 && a < m - 1 && b < m - 1 && j < n - 1) continue; if (j > 1 && rnd() < .08) continue; const q = m > 1 ? .56 : 0; ST.push({ k: 'blk' + (1 + (rnd(3) | 0)), x: cx + (a - (m - 1) / 2) * q + rnd(-.05, .05), y: y + h * .5, z: cz + (b - (m - 1) / 2) * q * .92 + rnd(-.05, .05), s: h / .345 * rnd(.96, 1.10), yaw: (rnd() < .5 ? 0 : PI / 2) + rnd(-.16, .16) + (j % 2) * .2, a: rnd(-.05, .05), b: rnd(-.05, .05), seed: rnd(), def: 'STONE' }); } }
    for (let i = 0; i < n * 1.6; i++) { const a = rnd(TAU), r = w * .62 + rnd(.1, .8), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; ST.push({ k: 'blk' + (1 + (rnd(3) | 0)), x, y: ground(x, z) + .04, z, s: rnd(.55, 1.05), yaw: rnd(TAU), a: rnd(-.4, .4), b: rnd(-.4, .4), seed: rnd(), def: 'STONE' }); }
  }
  cairn(RING.x, RING.z, 11, 3.9, .30); cairn(-9.5, 73, 9, 2.7, .27); cairn(17, 44, 6, 1.9, .26); cairn(-5.5, 66, 3, 1.7, .25); cairn(44, 12, 7, 2.4, .27); cairn(-60, 44, 7, 2.6, .28); cairn(52, -62, 9, 3, .30);
  stone('tree1', -15.5, 72, 1.35, .4, 0, 0, .1, .45, 'WOOD'); stone('tree2', 24, 24, 1.3, 1.9, 0, 0, .1, .4, 'WOOD'); stone('tree1', 45, 40, 1.2, 3.3, 0, .05, .1, .4, 'WOOD'); stone('tree2', -57, 18, 1.4, .8, 0, 0, .1, .4, 'WOOD'); stone('tree1', -34, -58, 1.3, 5, 0, 0, .1, .4, 'WOOD'); stone('tree2', 66, -14, 1.4, 4, 0, 0, .1, .4, 'WOOD'); stone('tree1', 84, 40, 1.4, 2, 0, 0, .1, .4, 'WOOD');
  stone('rock1', 8.2, 82.5, 1.7, .3, 0, .06, .25, 2.0); stone('rock2', 10.8, 80.4, 1.2, 1.4, 0, 0, .1, 1.3); stone('rock3', 6.0, 81.0, .9, 2.2, 0, 0, .05, .9); stone('rock1', -4.4, 79.5, 1.25, 2.6, 0, 0, .3, 1.5); stone('rock3', -6.6, 78.0, 1.3, .8, 0, 0, .05, 1.2); stone('rock2', -5.2, 76.4, .8, .1, 0, 0, .1, .9);
  for (let i = 0; i < 95; i++) { const a = rnd(TAU), r = 16 + 105 * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r, s = .18 + rnd() ** 3 * 1.1; if (routeD(x, z) < 2.6 + s || Math.hypot(x - START.x, z - START.z) < 6 || Math.hypot(x - RING.x, z - RING.z) < 14) continue; stone('rock' + (1 + (rnd(3) | 0)), x, z, s, rnd(TAU), rnd(-.2, .2), rnd(-.2, .2), s * .22, s > .45 ? s * 1.05 : 0); }
  /* 먼 무리들까지 가는 길에도 바위가 드문드문. 제 난수를 써서 앞쪽 풍경은 그대로다 */
  for (let i = 0; i < 110; i++) { const h = k => hash(i * 1.7 + k * 9.1, k * 3.3 + 5), a = h(1) * TAU, r = Math.sqrt(lerp(112 * 112, 186 * 186, h(2))), x = Math.cos(a) * r, z = Math.sin(a) * r, s = .2 + h(3) ** 3 * 1.5; if ([[20, -118], [-70, -120], [120, -90], [-140, -60]].some(q => Math.hypot(x - q[0], z - q[1]) < 10)) continue; stone('rock' + (1 + Math.floor(h(4) * 3)), x, z, s, h(5) * TAU, (h(6) - .5) * .4, (h(7) - .5) * .4, s * .22, s > .45 ? s * 1.05 : 0); }
  { const by = {}; for (const o of ST) (by[o.k] || (by[o.k] = [])).push(o); for (const k in by) kind(k, G[k], by[k][0].def, by[k].length); }
  /* 되돌아가는 문: 벌판에 문만 서 있다 */
  const DOOR = { x: START.x + .2, z: START.z + 2.6 }; { const g = boxes([[.14, 2.34, .16, -.58, 1.17, 0], [.14, 2.34, .16, .58, 1.17, 0], [1.44, .17, .20, 0, 2.38, 0], [1.34, .07, .30, 0, .02, 0], [1.0, 2.2, .05, .02, 1.14, .03, .0], [.12, 2.0, .03, -.38, 1.14, -.015], [.12, 2.0, .03, .42, 1.14, -.015], [.70, .14, .03, .02, .22, -.015], [.70, .14, .03, .02, 1.10, -.015], [.70, .12, .03, .02, 2.10, -.015], [.05, .05, .09, -.40, 1.06, -.05]]); const e = kind('door', [g], 'WOOD', 1); put(e[0], { x: DOOR.x, y: ground(DOOR.x, DOOR.z), z: DOOR.z, yaw: 0, s: 1, seed: .3 }); flush(e[0]); COL.push([DOOR.x - .35, DOOR.z, .32, 2.3], [DOOR.x + .35, DOOR.z, .32, 2.3]); }
  let stAt = V3(1e9, 0, 0); function stones() { if (Math.hypot(stAt.x - roam.x, stAt.z - roam.z) < 4) return; stAt.set(roam.x, 0, roam.z); for (const k in KIND) if (k !== 'door' && !KIND[k].man && !KIND[k].free) for (const e of KIND[k]) e.n = 0; for (const o of ST) { const e = KIND[o.k], d = Math.hypot(o.x - roam.x, o.z - roam.z); put(e[d < (o.k.startsWith('blk') ? 20 : 45) ? 0 : 1], o); } for (const k in KIND) if (k !== 'door' && !KIND[k].man && !KIND[k].free) KIND[k].forEach(flush); }

  /* ===== 광신도 ===== */
  const M = [], man = (k, x, z, yaw, o = {}) => { const m = { k, x, z, yaw, s: rnd(.95, 1.07), seed: rnd(), st: k, c: 0, lx: 0, lz: 0, vx: 0, vz: 0, ph: rnd(TAU), am: 0, row: -1, w: rnd(TAU), ...o }; m.y = ground(x, z); M.push(m); return m; }, face = (x, z, X, Z) => Math.atan2(X - x, Z - z);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + rnd(-.03, .03), r = 9.2 + rnd(-.25, .25), x = RING.x + Math.cos(a) * r, z = RING.z + Math.sin(a) * r; man(['joinA', 'joinB', 'hang', 'joinB'][i % 4], x, z, face(x, z, RING.x, RING.z) + rnd(-.06, .06)); }
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + .2, r = 5.4 + rnd(-.2, .2), x = RING.x + Math.cos(a) * r, z = RING.z + Math.sin(a) * r; man(i % 3 ? 'kneel' : 'bow', x, z, face(x, z, RING.x, RING.z) + rnd(-.08, .08), { wave: a }); }
  const gang = (cx, cz, X, Z, L) => { const f = face(cx, cz, X, Z), c = Math.cos(f), s = Math.sin(f); for (const [k, u, v] of L) { const x = cx + u * c + v * s, z = cz - u * s + v * c; man(k, x, z, face(x, z, X, Z) + rnd(-.12, .12)); } };
  gang(9.5, 74, 14, 50, [['raiseA', -1.9, .3], ['raiseB', -.3, .9], ['joinB', 1.3, .2], ['hang', 2.5, 1.5], ['bow', .4, 2.9], ['bow', 2.6, 3.6], ['joinA', 4.9, .8]]);
  gang(20.5, 38, 30, 30, [['raiseA', -1.7, .6], ['raiseB', 0, 1.5], ['joinB', 1.6, .7], ['hang', 2.8, 1.7], ['kneel', -.9, 3.0], ['bow', 1.0, 3.6], ['joinA', -3.4, 1.6], ['bow', -2.6, 3.4]]);
  gang(16, 49, 17, 44, [['raiseB', -1.5, 1.2], ['raiseA', 1.4, .9], ['joinA', -2.8, .4], ['joinB', 2.9, .1], ['bow', .1, 1.4], ['hang', -4, -.7]]);
  gang(-40, -25, -46, -34, [['joinA', -2, 0], ['raiseA', -.6, .7], ['joinB', .9, .2], ['raiseB', 2.4, .8], ['kneel', 0, 3], ['kneel', 1.6, 3.1], ['bow', -1.6, 3.2]]);
  man('hang', -11.5, 57, face(-11.5, 57, START.x, 40)); man('joinB', 27, 52, 2.9); man('joinA', -33, 50, 1.9);
  for (const [x, z, X, Z, n] of [[44, 17, 44, 12, 11], [-60, 38, -60, 44, 9], [52, -55, 52, -62, 14], [74, -33, 74, -40, 8], [18, -106, 20, -118, 16], [-66, -108, -70, -120, 12], [-84, 20, -92, 24, 7], [110, -82, 120, -90, 12]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 5 + n * .14 + rnd(-.4, .4), x2 = X + Math.cos(a) * r, z2 = Z + Math.sin(a) * r; man(['joinA', 'raiseA', 'joinB', 'hang', 'raiseB', 'joinA', 'kneel'][(rnd(7)) | 0], x2, z2, face(x2, z2, X, Z)); }
  for (let f = 0; f < 3; f++) for (let i = 0; i < [18, 14, 12][f]; i++) man(i % 5 === 2 ? 'joinB' : 'walk', 0, 0, 0, { go: f * RLEN / 3 + 6 - (i >> 1) * 1.75 - (i % 2) * .5, side: i % 2 ? .62 : -.62, sp: .62 });
  for (const k of ['joinA', 'joinB', 'hang', 'walk', 'raiseA', 'raiseB', 'kneel', 'bow', 'rush', 'cut', 'aim', 'gun', 'lift', 'slam']) kind(k, G[k], 'MAN', M.length).man = 1; kind('slab', G.blk1, 'STONE', 24).free = 1;
  /* 거구: 처음부터 무리 속에 말없이 섞여 서 있다 */
  { const big = (x, z) => { let b = null, d = 1e9; for (const m of M) { const q = (m.x - x) ** 2 + (m.z - z) ** 2; if (!m.big && m.go === undefined && ['joinA', 'joinB', 'hang'].includes(m.k) && q < d) { d = q; b = m; } } if (b) { b.big = 1; b.k = 'hang'; b.s = 1.44; } }; for (const [x, z] of [[14, 75], [23, 40], [7, -14], [-11, -14], [-2, -23], [-40, -25], [44, 17], [-60, 38], [52, -50], [18, -106], [110, -82], [-66, -108]]) big(x, z); }
  const M0 = M.map(m => ({ ...m })), reset = () => { M.forEach((m, i) => { for (const k in m) delete m[k]; Object.assign(m, M0[i], { bl: [0, 0, 0, 0] }); }); dead = 0; SLAB.length = 0; }; let dead = 0; const SLAB = [];
  const PIV = { kneel: .40, bow: 9 }, NECK = { kneel: .94, bow: 9 };
  /* 천: 허리에 매달린 두 마디 끈 열여섯을 옆끼리 이었다. 다리 · 땅 · 바람 · 제 무게 */
  const simD = new Float32Array(SEC * 2 * (ROWS + KEEP) * 4), simT = new THREE.DataTexture(simD, SEC * 2, ROWS + KEEP, THREE.RGBAFormat, THREE.FloatType); simT.needsUpdate = true; U.simT.value = simT;
  const CL = Array.from({ length: ROWS }, () => ({ m: null, p: new Float32Array(SEC * 6), q: new Float32Array(SEC * 6) })), REST = [.262, .315], YS = [.49, .05], RZ = .93, sinT = [], cosT = []; for (let i = 0; i < SEC; i++) { const a = i / SEC * TAU; sinT.push(Math.sin(a)); cosT.push(Math.cos(a)); }
  const CK = U.ck.value.image.data, ckAt = (u, v) => { u = (u - Math.floor(u)) * 512; v = (v - Math.floor(v)) * 512; const i = u | 0, j = v | 0, a = u - i, b = v - j, A = (i, j) => CK[((j & 511) * 512 + (i & 511)) * 4]; return lerp(lerp(A(i, j), A(i + 1, j), a), lerp(A(i, j + 1), A(i + 1, j + 1), a), b) / 255; };
  const gust = (x, z) => { const T = U.t.value, w = U.wd.value, u = x - w.x * T * 3.6, v = z - w.y * T * 3.6; return Math.max(.05, .25 + 1.9 * ss(.34, .72, ckAt(u / 95, v / 95)) + (ckAt(u / 21 + .3, v / 21 + .3) - .5) * .9); };      // 풀이 읽는 것과 같은 바람
  const _v = V3(), _qi = new THREE.Quaternion();
  function restAt(m, i, k, o) { if (m.q) { _v.set(sinT[i] * REST[k] * m.s, (YS[k] - .95) * m.s, cosT[i] * REST[k] * .95 * m.s).applyQuaternion(m.q); o[0] = m.x + _v.x; o[1] = m.y + .95 * m.s + _v.y; o[2] = m.z + _v.z; return o; } const x = sinT[i] * REST[k] * m.s, z = cosT[i] * REST[k] * .95 * m.s, c = Math.cos(m.yaw), s = Math.sin(m.yaw), y = YS[k] * m.s; o[0] = m.x + c * x + s * z + m.lx * y; o[1] = m.y + y; o[2] = m.z - s * x + c * z + m.lz * y; return o; }
  const _o = [0, 0, 0], _w = [0, 0, 0], LEG = [0, 0, 0, 0];
  function cloth(c, dt) {
    const m = c.m, p = c.p, q = c.q, W = U.wd.value, g = gust(m.x, m.z) * 2.0, wx = W.x * g, wz = W.y * g, cy = Math.cos(m.yaw), sy = Math.sin(m.yaw), n = 2, h = dt / n, B_ = m.q, SG = .29 * Math.min(m.am, 1.7), L1 = .445 * m.s, L2 = .445 * m.s;
    for (let e = 0; e < n; e++) {
      if (B_) for (let s = 0; s < 2; s++) { _v.set((s ? .10 : -.10) * m.s, -.86 * m.s, 0).applyQuaternion(B_); LEG[s * 2] = m.x + _v.x; LEG[s * 2 + 1] = m.z + _v.z; } else if (m.am > .1) for (let s = 0; s < 2; s++) { const f = Math.sin(m.ph + s * PI) * SG, x = (s ? .10 : -.10) * m.s; LEG[s * 2] = m.x + cy * x + sy * f; LEG[s * 2 + 1] = m.z - sy * x + cy * f; }
      for (let i = 0; i < SEC; i++) for (let k = 0; k < 2; k++) { const j = (i * 2 + k) * 3; restAt(m, i, k, _o); let nx = (_o[0] - m.x), nz = (_o[2] - m.z), ny = 0; if (B_) { _v.set(sinT[i], 0, cosT[i]).applyQuaternion(B_); nx = _v.x; ny = _v.y; nz = _v.z; } const l = Math.hypot(nx, ny, nz) || 1, vx = (p[j] - q[j]) / h, vz = (p[j + 2] - q[j + 2]) / h, vy = (p[j + 1] - q[j + 1]) / h, rel = ((wx - vx) * nx - vy * ny + (wz - vz) * nz) / l, f = rel * Math.abs(rel) * (k ? .55 : .30) + (noise(U.t.value * 3.1 + i * .9, m.seed * 50) - .5) * g * .9;      // 바람은 천의 면을 민다
        const st = B_ ? (k ? 13 : 30) : k ? 34 : 62, ax = f * nx / l + (wx - vx) * .35 + (_o[0] - p[j]) * st, az = f * nz / l + (wz - vz) * .35 + (_o[2] - p[j + 2]) * st, ay = -2.2 - (B_ ? 3.5 : 0) + f * ny / l - vy * .9 + (_o[1] - p[j + 1]) * st, dm = Math.exp(-h * 3.2);
        for (const [d, a] of [[0, ax], [1, ay], [2, az]]) { const v = p[j + d]; p[j + d] += (v - q[j + d]) * dm + a * h * h; q[j + d] = v; } }
      for (let it = 0; it < 3; it++) for (let i = 0; i < SEC; i++) {
        const a = i * 6, b = a + 3, x = sinT[i] * .172 * m.s, z = cosT[i] * .146 * m.s; if (B_) { _v.set(x, -.02 * m.s, z).applyQuaternion(B_); _w[0] = m.x + _v.x; _w[1] = m.y + .95 * m.s + _v.y; _w[2] = m.z + _v.z; } else { _w[0] = m.x + cy * x + sy * z + m.lx * RZ; _w[1] = m.y + RZ * m.s; _w[2] = m.z - sy * x + cy * z + m.lz * RZ; }
        let dx = p[a] - _w[0], dy = p[a + 1] - _w[1], dz = p[a + 2] - _w[2], l = Math.hypot(dx, dy, dz), k = (l - L1) / l; if (l > L1) { p[a] -= dx * k; p[a + 1] -= dy * k; p[a + 2] -= dz * k; }
        dx = p[b] - p[a]; dy = p[b + 1] - p[a + 1]; dz = p[b + 2] - p[a + 2]; l = Math.hypot(dx, dy, dz) || 1e-4; k = (l - L2) / l * .5; if (l > L2) { p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k; p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k; }
        const nb = ((i + 1) % SEC) * 6; for (let r = 0; r < 2; r++) { const u = a + r * 3, v = nb + r * 3, mx = 2 * REST[r] * m.s * Math.sin(PI / SEC) * 1.32; dx = p[v] - p[u]; dy = p[v + 1] - p[u + 1]; dz = p[v + 2] - p[u + 2]; l = Math.hypot(dx, dy, dz) || 1e-4; if (l > mx) { k = (l - mx) / l * .5; p[u] += dx * k; p[u + 1] += dy * k; p[u + 2] += dz * k; p[v] -= dx * k; p[v + 1] -= dy * k; p[v + 2] -= dz * k; } }
        if (!B_ && m.am > .1) for (let r = 0; r < 2; r++) { const u = a + r * 3, f = r ? 1 : .52; for (let s = 0; s < 2; s++) { const X = lerp(m.x, LEG[s * 2], f), Z = lerp(m.z, LEG[s * 2 + 1], f), R = (r ? .135 : .155) * m.s; dx = p[u] - X; dz = p[u + 2] - Z; const ox = sinT[i] * cy + cosT[i] * sy, oz = -sinT[i] * sy + cosT[i] * cy, d = dx * ox + dz * oz, t2 = Math.abs(dx * oz - dz * ox); if (t2 < R && d < R) { const g2 = (Math.sqrt(R * R - t2 * t2) - d); if (g2 > 0) { p[u] += ox * g2; p[u + 2] += oz * g2; } } } }      // 내딛는 다리가 천을 밀어낸다
        for (const g of B_ ? [a, b] : [b]) { const gy = ground(p[g], p[g + 2]) + .025; if (p[g + 1] < gy) { p[g + 1] = gy; q[g] = lerp(q[g], p[g], .5); q[g + 2] = lerp(q[g + 2], p[g + 2], .5); } } if (0) { const gy = 0; p[b + 1] = gy; q[b] = lerp(q[b], p[b], .35); q[b + 2] = lerp(q[b + 2], p[b + 2], .35); } }
    }
  }
  function clothStart(c, m) { c.m = m; for (let i = 0; i < SEC; i++) for (let k = 0; k < 2; k++) { restAt(m, i, k, _o); c.p.set(_o, (i * 2 + k) * 3); c.q.set(_o, (i * 2 + k) * 3); } }
  function clothOut(c, r) { const m = c.m; if (m.q) { _qi.copy(m.q).invert(); for (let i = 0; i < SEC; i++) for (let k = 0; k < 2; k++) { restAt(m, i, k, _o); const j = (i * 2 + k) * 3, o = (r * SEC * 2 + i + k * SEC) * 4; _v.set(c.p[j] - _o[0], c.p[j + 1] - _o[1], c.p[j + 2] - _o[2]).applyQuaternion(_qi); simD[o] = _v.x / m.s; simD[o + 1] = _v.y / m.s; simD[o + 2] = _v.z / m.s; } return; } const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw); for (let i = 0; i < SEC; i++) for (let k = 0; k < 2; k++) { restAt(m, i, k, _o); const j = (i * 2 + k) * 3, dx = c.p[j] - _o[0], dy = c.p[j + 1] - _o[1], dz = c.p[j + 2] - _o[2], o = (r * SEC * 2 + i + k * SEC) * 4; simD[o] = (cy * dx - sy * dz) / m.s; simD[o + 1] = dy / m.s; simD[o + 2] = (sy * dx + cy * dz) / m.s; } }
  const RT = { p: V3(), d: V3() }, near = [];
  function people(dt) {
    const T = U.t.value; for (const m of M) {
      m.d2 = (m.x - roam.x) ** 2 + (m.z - roam.z) ** 2; if (m.q) { if (!m.rest) fly(m, dt); continue; }
      if (m.go !== undefined) { m.go += m.sp * dt; onRoute(m.go, RT); const wb = Math.sin(m.go * .35 + m.seed * 20) * .10; m.x = RT.p.x + RT.d.z * (m.side + wb); m.z = RT.p.z - RT.d.x * (m.side + wb); m.yaw = Math.atan2(RT.d.x, RT.d.z); m.y = ground(m.x, m.z); m.ph = m.go / (.58 * m.s) * PI + (m.side > 0 ? 0 : .5) + m.seed * .6; m.am = 1; }
      else if (m.k === 'kneel' && !m.up) { const u = (T * .115 + (m.wave ?? m.seed * 6) / TAU) % 1, e = u < .5 ? ss(.06, .30, u) : 1 - ss(.56, .90, u); m.c = e * .82; }      // 무릎 꿇은 이들은 차례로 물결치듯 숙인다
      if (m.d2 < 3600) { const g = gust(m.x, m.z), W = U.wd.value, K = m.tx !== undefined ? 90 : 34, Dm = m.tx !== undefined ? 13 : 4.6, fx = W.x * g * .28 + Math.sin(T * .7 + m.w) * .10 + (m.tx || 0) * K, fz = W.y * g * .28 + Math.cos(T * .53 + m.w * 2) * .10 + (m.tz || 0) * K; m.vx += (fx - m.lx * K - m.vx * Dm) * dt; m.vz += (fz - m.lz * K - m.vz * Dm) * dt; m.lx += m.vx * dt; m.lz += m.vz * dt; }
    }
    /* 가까운 이들에게만 천을 푼다 */
    near.length = 0; for (const m of M) if (m.d2 < (m.q ? 2000 : 900) && !m.rest && m.k !== 'bow' && m.k !== 'kneel') near.push(m); near.sort((a, b) => a.d2 * (a.q ? .3 : 1) - b.d2 * (b.q ? .3 : 1)); if (near.length > ROWS) near.length = ROWS; for (let r = 0; r < ROWS; r++) { const c = CL[r]; if (c.m && !near.includes(c.m)) { const m = c.m; if (m.q) { m.row = ROWS + dead++ % KEEP; simD.copyWithin(m.row * SEC * 8, r * SEC * 8, (r + 1) * SEC * 8); m.rest = m.rest || 2; } else m.row = -1; c.m = null; } }      // 쓰러진 몸의 옷자락은 마지막 모양 그대로 남는다 for (const m of near) if (m.row < 0) { const r = CL.findIndex(c => !c.m); if (r >= 0) { m.row = r; clothStart(CL[r], m); } }
    if (dt > 0) for (let r = 0; r < ROWS; r++) if (CL[r].m) { cloth(CL[r], Math.min(dt, .033)); clothOut(CL[r], r); } simT.needsUpdate = true;
    for (const k in KIND) if (KIND[k].man) for (const e of KIND[k]) e.n = 0;
    for (const m of M) { const nr = m.d2 < (m.rest ? 170 : m.q ? 500 : 780); put(KIND[m.k][nr ? 0 : 1], { x: m.x, y: m.y - .01 - (m.sink || 0), z: m.z, yaw: m.q ? 0 : m.yaw, s: m.s, seed: m.seed, f: m.k.startsWith('raise') && !m.q ? 1 : 0, row: m.d2 < 780 || m.q ? m.row : -1, a: m.ph, b: m.am, c: m.c, d: PIV[m.k] ?? .93, lx: m.lx, lz: m.lz, hy: m.hy, nk: NECK[m.k] ?? 1.43, bl: m.bl, q: m.q }); } { const e = KIND.slab[0]; e.n = 0; KIND.slab[1].n = 0; for (const o of SLAB) put(e, o); flush(e); flush(KIND.slab[1]); } for (const k in KIND) if (KIND[k].man) KIND[k].forEach(flush);
  }

  /* ===== 내던져지는 몸: 머리 · 허리 · 발 세 점을 이어 던진다. 자세는 그 세 점에서 나온다 ===== */
  const PH = [[.12, .20], [.95, .165], [1.52, .13]], _a = V3(), _b = V3(), _c = V3(), _qd = new THREE.Quaternion();
  function toss(m, dir, at, pw, up) {      // at: 0 발 … 1 머리
    const h = 1 / 60, yb = m.k === 'bow' ? .30 : m.k === 'kneel' ? .62 : 1; m.q = new THREE.Quaternion().setFromAxisAngle(_a.set(0, 1, 0), m.yaw); m.p = new Float32Array(9); m.o = new Float32Array(9); m.ft = 0; m.still = 0; m.hit = 0; m.rl = (Math.random() - .5) * 5; m.go = undefined; m.sink = m.sink || 0;
    for (let i = 0; i < 3; i++) { const y = PH[i][0] * m.s, j = i * 3, g = at > .8 ? [.35, .75, 1.35][i] : at < .3 ? [1.35, .8, .5][i] : [.62, 1.12, .92][i], w = .9 + Math.random() * .2; m.p[j] = m.x + m.lx * y; m.p[j + 1] = m.y + y * yb - m.sink; m.p[j + 2] = m.z + m.lz * y; const v = [dir.x * pw * g * w + (m.wx || 0) * .55, up * [1.05, 1, .85][i] * w, dir.z * pw * g * w + (m.wz || 0) * .55]; for (let d = 0; d < 3; d++) m.o[j + d] = m.p[j + d] - v[d] * h; }
    if (m.k === 'bow') m.k = 'joinB'; if (m.k === 'kneel') m.k = 'joinA'; m.am = 0; m.lx = m.lz = 0; m.hy = 0; m.ph = 0; m.tx = undefined; m.fold = m.c;
  }
  const knock = (m, d, i, v) => { if (!m.p) return; m.rest = 0; m.still = 0; m.ft = Math.min(m.ft, 2); for (let k = 0; k < 3; k++) { const g = (k === i ? 1 : .45) * v / 60; m.o[k * 3] -= d.x * g; m.o[k * 3 + 1] -= g * .5; m.o[k * 3 + 2] -= d.z * g; } };      // 이미 쓰러진 몸도 맞으면 튄다
  function fly(m, dt) {
    const p = m.p, o = m.o, s = m.s; m.ft += dt; m.acc = Math.min(.06, (m.acc || 0) + dt); const h = 1 / 60;
    while (m.acc >= h) { m.acc -= h; let mv = 0;
      for (let i = 0; i < 9; i += 3) for (let d = 0; d < 3; d++) { const v = (p[i + d] - o[i + d]) * .996; o[i + d] = p[i + d]; p[i + d] += v - (d === 1 ? 11.5 * h * h : 0); mv = Math.max(mv, Math.abs(v)); }
      for (let it = 0; it < 6; it++) {
        const link = (a, b, L0, L1) => { const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dy, dz) || 1e-4, L = l < L0 ? L0 : l > L1 ? L1 : 0; if (!L) return; const k = (l - L) / l * .5; p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k; p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k; };
        link(0, 3, .83 * s, .83 * s); link(3, 6, .57 * s, .57 * s); link(0, 6, 1.16 * s, 1.40 * s);
        for (let i = 0; i < 3; i++) { const j = i * 3, r = PH[i][1] * s, g = ground(p[j], p[j + 2]) + r; if (p[j + 1] < g) { const vy = o[j + 1] - p[j + 1]; if (!it && i < 2 && vy > .035 && m.hit < 3) { m.hit++; self.onLand && self.onLand(m, vy * 60, p[j], g - r, p[j + 2]); } p[j + 1] = g; if (!it) { o[j + 1] = g + Math.min(.05, vy * .16) * -1; o[j] = lerp(o[j], p[j], .20); o[j + 2] = lerp(o[j + 2], p[j + 2], .20); } } for (const c of COL) { const dx = p[j] - c[0], dz = p[j + 2] - c[1], R = c[2] + r * .7; if (dx * dx + dz * dz < R * R && p[j + 1] - ground(c[0], c[1]) < c[3]) { const l = Math.hypot(dx, dz) || 1; p[j] = c[0] + dx / l * R; p[j + 2] = c[1] + dz / l * R; } } } }
      _a.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]).normalize(); _b.set(0, 1, 0).applyQuaternion(m.q); _qd.setFromUnitVectors(_b, _a); m.q.premultiply(_qd); if (m.hit) m.rl *= .9; if (Math.abs(m.rl) > .02) m.q.premultiply(_qd.setFromAxisAngle(_a, m.rl * h)); m.q.normalize();
      _c.set(0, 0, 1).applyQuaternion(m.q); _b.set(p[6] - p[3], p[7] - p[4], p[8] - p[5]).normalize(); const f = clamp(Math.atan2(_b.dot(_c), _b.dot(_a)), -.8, 1.1); m.fold += (f - m.fold) * .4; m.c = Math.abs(m.fold) < .002 ? .002 : m.fold;
      m.still = mv < .0035 ? m.still + h : 0; }
    m.x = p[3]; m.y = p[4] - .95 * s; m.z = p[5]; if ((m.still > .5 && m.ft > 1.4) || m.ft > 7) m.rest = 1; }
  function slabs(dt) { for (const b of SLAB) { if (b.rest) continue; b.vy -= 10 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.a += b.va * dt; const g = ground(b.x, b.z) + .13; if (b.y < g) { b.y = g; if (b.vy < -2 && self.onLand) self.onLand(b, -b.vy * 1.4, b.x, g - .13, b.z); b.vy *= -.15; b.vx *= .4; b.vz *= .4; b.va *= .3; if (Math.abs(b.vy) < .3) { b.rest = 1; b.a *= .3; } } } }

  /* ===== 점으로 튀는 것: 피(붉은 점) · 흙먼지. 땅에 떨어진 피는 점으로 남는다 ===== */
  const ND = 22000, DP = new Float32Array(ND * 4), DC = new Float32Array(ND), DV_ = Array.from({ length: ND }, () => null), dg = new THREE.BufferGeometry(), dA = new THREE.BufferAttribute(DP, 4), dB = new THREE.BufferAttribute(DC, 1); let di = 0; const live = new Set(); dA.setUsage(THREE.DynamicDrawUsage); dB.setUsage(THREE.DynamicDrawUsage); dg.setAttribute('pos', dA); dg.setAttribute('kd', dB); dg.setDrawRange(0, ND);
  const dots = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { ...U, px: { value: 800 } }, vertexShader: 'attribute vec4 pos; attribute float kd; uniform float px; varying float K; void main(){ K = kd; vec4 v = viewMatrix * vec4(pos.xyz, 1.); gl_Position = projectionMatrix * v; gl_PointSize = pos.w <= 0. ? 0. : clamp(pos.w * px / max(.1, -v.z), kd > .5 ? px * .0030 : 1.2, px * .03); if (pos.w <= 0. || (kd > .5 && fract(float(gl_VertexID) * .61803) > pow(13. / max(13., -v.z), 1.6))) gl_Position = vec4(0., 0., -9., 1.); else gl_Position.z -= .0025 * gl_Position.w; }', fragmentShader: `varying float K; void main(){ if (length(gl_PointCoord - .5) > .48) discard; if (K > .5) { gl_FragColor = vec4(1.6, 0., 0., 0.); } else { float L = .42; ${END} } }` })); dots.frustumCulled = false; root.add(dots);
  function dot(p, v, s, kd, life) { const i = di++ % ND; DP[i * 4] = p.x; DP[i * 4 + 1] = p.y; DP[i * 4 + 2] = p.z; DP[i * 4 + 3] = s; DC[i] = kd; DV_[i] = { x: v.x, y: v.y, z: v.z, h: Math.random() ** 2 * .20, t: life || 9, s, l: life || 0 }; live.add(i); }
  function dotsStep(dt) { if (!live.size && !dots.userData.w) return; dots.userData.w = live.size > 0; for (const i of live) { const v = DV_[i], j = i * 4; v.t -= dt; if (DC[i] === 1) { v.y -= 9.8 * dt; } else { const k = Math.exp(-dt * 3.5); v.x = v.x * k + U.wd.value.x * dt * 1.4; v.y = v.y * k; v.z = v.z * k + U.wd.value.y * dt * 1.4; DP[j + 3] = v.s * clamp(v.t / v.l * 1.6, 0, 1); } DP[j] += v.x * dt; DP[j + 1] += v.y * dt; DP[j + 2] += v.z * dt; const g = ground(DP[j], DP[j + 2]) + .012 + (v.h || 0); if (DC[i] === 1 && DP[j + 1] < g) { DP[j + 1] = g; if (v.y < -1.5) DP[j + 3] *= 1.55; DP[j] += v.x * .02 * Math.random(); DP[j + 2] += v.z * .02 * Math.random(); live.delete(i); } if (v.t <= 0) { DP[j + 3] = 0; live.delete(i); } } dA.needsUpdate = dB.needsUpdate = true; }
  const dotsClear = () => { DP.fill(0); live.clear(); dA.needsUpdate = dB.needsUpdate = true; di = 0; };
  /* 총알 자국: 날아가는 흰 획 */
  const NT = 24, tg = new THREE.InstancedBufferGeometry(), tA = new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4), tB = new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4); tg.setAttribute('pos', new THREE.Float32BufferAttribute([0, -1, 0, 1, 1, -1, 1, 1], 2)); tg.setIndex([0, 1, 2, 2, 1, 3]); tg.setAttribute('ta', tA); tg.setAttribute('tb', tB); tg.instanceCount = 0;
  const trace = new THREE.Mesh(tg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute vec2 pos; attribute vec4 ta, tb; varying float u; varying float w; void main(){ u = pos.x; w = pos.y; vec3 p = mix(ta.xyz, tb.xyz, pos.x), d = normalize(tb.xyz - ta.xyz + 1e-5), v = normalize(cameraPosition - p); vec3 s = normalize(cross(d, v)); float D = distance(p, cameraPosition); if (tb.w > .5) { vec3 X = normalize(cross(v, vec3(0., 1., 0.))), Y = cross(X, v); p = ta.xyz + (X * (pos.x * 2. - 1.) + Y * pos.y) * ta.w; } else p += s * pos.y * max(ta.w, D * .0011) * (.15 + .85 * pos.x); w = tb.w > .5 ? 9. + pos.y : pos.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: `varying float u, w; void main(){ if (w > 5.) { vec2 q = vec2(u * 2. - 1., w - 9.); float r = length(q), a = atan(q.y, q.x); if (r > .32 + .66 * pow(abs(cos(a * 2.5 + 1.)), 5.)) discard; } float L = 7.; ${END} }` })); trace.frustumCulled = false; root.add(trace);
  const traces = L => { const n = Math.min(NT, L.length); for (let i = 0; i < n; i++) { const t = L[i]; tA.array.set([t.a.x, t.a.y, t.a.z, t.w], i * 4); tB.array.set([t.b.x, t.b.y, t.b.z, t.star ? 1 : 0], i * 4); } tg.instanceCount = n; tA.needsUpdate = tB.needsUpdate = true; };

  /* ===== 풀 ===== */
  function grass(n, cell, blades, rad, far) {
    const Q3 = far ? 2 : 3;
    const P = [], I = [], Q = []; for (let b = 0; b < blades; b++) { const a = rnd(TAU), r = rad * Math.sqrt(rnd()), f = rnd(TAU), h = rnd(.35, 1.2), l = rnd(.12, 1.05), k = P.length / 4, w = rnd(.7, 1.2); for (let i = 0; i <= Q3; i++) for (const s of i < Q3 ? [-1, 1] : [0]) { P.push(Math.cos(a) * r, i / Q3, Math.sin(a) * r, s * w); Q.push(f, h, l, rnd()); } for (let i = 0; i < Q3 - 1; i++) { const u = k + i * 2; I.push(u, u + 1, u + 3, u, u + 3, u + 2); } I.push(k + Q3 * 2 - 2, k + Q3 * 2 - 1, k + Q3 * 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('pos', new THREE.Float32BufferAttribute(P, 4)); g.setAttribute('q', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); const C = far ? 4 : 8, nc = n / C, id = new Float32Array(n * n * 2), buf = new Float32Array(n * n * 2), at = new THREE.InstancedBufferAttribute(buf, 2); at.setUsage(THREE.DynamicDrawUsage); { let q = 0; for (let v = 0; v < nc; v++) for (let u = 0; u < nc; u++) { const L = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) L.push([u * C + i, v * C + j]); for (let i = L.length - 1; i > 0; i--) { const j = rnd(i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } for (const e of L) { id[q++] = e[0]; id[q++] = e[1]; } } } g.setAttribute('id', at); g.instanceCount = n * n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: `${NOISE}${WORLD}${HGL} attribute vec4 pos, q; attribute vec2 id; uniform vec3 me; uniform vec4 tr[14]; varying vec3 P, N; varying float vY, vR;
      void main(){ float S = ${(n * cell).toFixed(2)}; vec2 c = id * ${cell.toFixed(3)}, o = me.xz - S * .5; vec2 b = c + S * floor((o - c) / S + 1.); vec2 k = floor(b / ${cell.toFixed(3)} + .5); float r1 = h1(k + .5), r2 = h1(k + 71.3), r3 = h1(k + 13.7); b += (vec2(r1, r2) - .5) * ${(cell * .95).toFixed(3)}; float d = distance(b, me.xz); if (dot(b - me.xz, vec2(-viewMatrix[0][2], -viewMatrix[2][2])) < -1.2 - 3. * abs(viewMatrix[1][2]) * step(.4, abs(viewMatrix[1][2]))) { gl_Position = vec4(0., 0., -9., 1.); return; }      // 등 뒤
        float a = r3 * 6.2832, ca = cos(a), sa = sin(a); vec2 l = vec2(ca * pos.x - sa * pos.z, sa * pos.x + ca * pos.z), w = b + l; vec2 hh = hAt(w); float cl = vn(b * .16) * .6 + vn(b * .55 + 9.) * .4, dens = max(smoothstep(.40, .66, cl + (r1 - .5) * .30), .55 * step(.80, r2) * smoothstep(.25, .4, cl)); float fade = smoothstep(S * .5, S * .38, d)${far ? ` * smoothstep(${far.toFixed(1)}, ${(far + 6).toFixed(1)}, d)` : ''};
        float H = ${far ? '.52' : '.40'} * q.y * mix(.24, 1.35, dens) * fade * (1. - smoothstep(.12, .45, hh.y)) * (.75 + .6 * r2); if (H < .03) { gl_Position = vec4(0., 0., -9., 1.); return; }
        vec2 dir = vec2(cos(q.x + a), sin(q.x + a)), W = wind(b) ; float y = pos.y, ph = t * 7. + b.x * 1.7 + b.y * 1.3 + q.w * 6.; vec2 lean = dir * q.z * .75 + W * (.30 + .10 * sin(ph) + .05 * sin(ph * 2.3)) * (.6 + H);
        if (d < 9.) for (int i = 0; i < 14; i++) { vec2 e = w - tr[i].xy; float z = length(e); lean += e / max(z, .08) * tr[i].z * smoothstep(.55, .05, z) * 1.9; }      // 밟힌 풀은 눕고, 천천히 일어선다
        float ln = length(lean), an = min(ln, 1.45), s = an * y; vec2 u = lean / max(ln, 1e-3); float hx = an < .02 ? y * y * .5 * an : (1. - cos(s)) / an, hy = an < .02 ? y : sin(s) / an;      // 길이를 지키며 휜다
        P = vec3(w.x + u.x * hx * H, hh.x + hy * H - .015, w.y + u.y * hx * H); vec3 T = vec3(u.x * sin(s), cos(s), u.y * sin(s)); vec3 vw = normalize(cameraPosition - P), sd = normalize(vec3(-dir.y, 0., dir.x)); sd = normalize(mix(sd, normalize(cross(T, vw)), .55)); float wd_ = max(.0019 * ${far ? '2.' : '1.'}, d * .00062) * (1. - y * .75); P += sd * pos.w * wd_; N = normalize(cross(sd, T)); if (dot(N, vw) < 0.) N = -N; vY = y; vR = q.w * .5 + r3 * .5; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
      fragmentShader: `${WORLD}${LIGHT} varying vec3 P, N; varying float vY, vR; void main(){ float y_ = clamp(vY, 0., 1.), r_ = clamp(vR, 0., 1.); vec3 V = normalize(cameraPosition - P), n = normalize(mix(N, vec3(0., 1., 0.), .45)); float al = mix(.17, .46, r_ * r_) * mix(.55, 1.15, y_), ao = mix(.28, 1., y_), s = cookie(P) * mix(1., shade(P, vec3(0., 1., 0.)), 1.); float th = pow(max(dot(-V, sun), 0.), 2.) * 1.0 + .22; float L = al * (amb(n) * ao + SI * s * (max(dot(n, sun), 0.) * .55 + max(-dot(N, sun), 0.) * .5 * th + th * .30 * y_) * ao); ${END} }` })); m.frustumCulled = false; root.add(m); m.userData.k = 1;
    /* 풀은 묶음으로 나눠, 눈에 들어오는 묶음만 그래픽 장치로 보낸다 */
    const S = n * cell, W = C * cell, R = W * .71 + rad + 1.6, near = far ? far - R : -1;
    m.userData.cull = (cx, cz, mx, mz, fx, fz, tn, all) => {
      const per = Math.round(C * C * m.userData.k), se = Math.sqrt(1 + tn * tn), ox = mx - S / 2, oz = mz - S / 2; let q = 0;
      const see = (x, z) => { const e = Math.hypot(x - mx, z - mz); if (e - R > S / 2 || e + R < near + R) return false; if (all) return true; const dx = x - cx, dz = z - cz, f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); return f > -R && l < f * tn + R * se; };
      for (let v = 0, p = 0; v < nc; v++) { const z0 = v * W, z = z0 + S * Math.floor((oz - z0) / S + 1) + W / 2 - cell / 2, zz = z + W / 2 > oz + S; for (let u = 0; u < nc; u++, p += C * C * 2) { const x0 = u * W, x = x0 + S * Math.floor((ox - x0) / S + 1) + W / 2 - cell / 2, xx = x + W / 2 > ox + S;
        if (!(see(x, z) || xx && see(x - S, z) || zz && see(x, z - S) || xx && zz && see(x - S, z - S))) continue; buf.set(id.subarray(p, p + per * 2), q); q += per * 2; } }
      g.instanceCount = q / 2; m.visible = q > 0; at.clearUpdateRanges(); at.addUpdateRange(0, q); at.needsUpdate = true; };
    return m;
  }
  const GR = [grass(176, .31, 12, .15, 0), grass(124, 1.0, 12, .50, 22)];

  /* ===== 화면 ===== */
  const QV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', ray = { iV: { value: new THREE.Matrix4() }, cp: { value: V3() }, tf: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(1920, 1080) } };
  const atmo = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { ...U, ...ray, tDiffuse: { value: null }, tDepth: { value: null }, nr: { value: .1 }, fr: { value: 900 } }, vertexShader: QV, fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tDepth; uniform vec2 res; uniform float nr, fr; float dzAt(vec2 u){ return nr * fr / (fr - texture2D(tDepth, u).r * (fr - nr)); } uniform mat4 iV; uniform vec3 cp; uniform vec2 tf;
    #define CK(u) textureLod(ck, u, 0.)
    ${NOISE}${WORLD}
    float dens(vec3 p){ float y = p.y + 1.5; float g = exp(-max(y, 0.) / 26.) * .0052 + .00085; return g * (.65 + .7 * CK((p.xz - wd * t * 3.6) / 210. + p.y * .004).r); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float z = texture2D(tDepth, vUv).r; vec3 v = vec3((vUv * 2. - 1.) * tf, -1.); float vl = length(v); vec3 d = normalize(mat3(iV) * v); float dz = nr * fr / (fr - z * (fr - nr)), l = z > .99999 ? 1e5 : dz * vl; { vec2 e = vec2(0.), q = 1. / res; for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(0., -q.y) : i == 1 ? vec2(0., q.y) : i == 2 ? vec2(-q.x, 0.) : vec2(q.x, 0.); float k = dzAt(vUv + o); if (k > 45. && k < dz * .97) e -= o; } if (dot(e, e) > 0.) { c = texture2D(tDiffuse, vUv + e * 1.5); dz = dzAt(vUv + e * 1.5); l = dz * vl; } }      /* 먼 능선의 한 화소: 뒤쪽 빛깔만 쓴다 */
      bool sk = dz > 872.; float far = sk ? min(d.y > .01 ? (${CLOUD}. - cp.y) / d.y : 1400., 1400.) : l;
      /* 빛줄기: 눈에서 그 자리까지 걸으며, 구름 틈으로 볕이 드는 곳만 밝힌다 */
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), Tr = 1., S = 0., a = 0., ph = hg(dot(d, sun), .62) * .85 + hg(dot(d, sun), .0) * .75; const int N = 16; float m = min(far, 900.);
      for (int i = 0; i < N; i++) { float b = m * pow((float(i) + 1.) / float(N), 2.), h = b - a, x = a + h * j; vec3 p = cp + d * x; float s = dens(p) * h, k = exp(-s); float sc = .105 + SI_ * ph * cookie(p) * smoothstep(${CLOUD}., ${CLOUD - 120}., p.y); S += Tr * (1. - k) * sc; Tr *= k; a = b; }
      if (far > m) { float k = exp(-.0010 * (far - m)); S += Tr * (1. - k) * .15; Tr *= k; } if (sk) Tr = mix(Tr, 1., smoothstep(.02, .30, d.y) * .55);
      float rd = step(.4, c.r) * step(c.g * 6., c.r); gl_FragColor = vec4(mix(c.rgb * Tr + S, c.rgb, rd), 0.); }`      /* 알파는 비워 둔다: 이 뒤에 그려지는 손과 총만 채운다 */.replace('SI_', '3.1') }), 'tDiffuse');
  { const rd = atmo.render; atmo.render = function (r, w, b, ...a) { this.uniforms.tDepth.value = b.depthTexture; rd.call(this, r, w, b, ...a); this.uniforms.tDepth.value = null; }; }
  /* 점묘: 종이에 잉크 점만 찍는다. 점의 자리는 땅(가까운 아래쪽)과 하늘 방향(그 밖)에 못 박혀 있고, 화면에서의 크기는 늘 같다.
     점 하나하나가 제 한가운데의 밝기를 읽어 크기를 정하므로, 찍힌 만큼 정확히 어두워진다 */
  const stip = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { ...ray, tDiffuse: { value: null }, gh: { value: 1.65 }, k: { value: 1 }, dot_: { value: 2.1 }, soft: { value: .30 }, hu: { value: 0 } }, vertexShader: QV, fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform mat4 iV; uniform vec3 cp; uniform vec2 tf, res; uniform float gh, k, dot_, soft, hu; ${NOISE}
    float red(vec3 c){ return smoothstep(.10, .34, c.r - max(c.g, c.b) * 1.9); }
    float lin(vec3 c){ if (red(c) > .3) return .150; float l = dot(c, vec3(.2126, .7152, .0722)); return pow(l, 2.2); }
    const float PAPER = .86, INK = .006, MID = .150;
    /* q = 자리표, J = 화면 한 칸에 자리표가 움직이는 양, wx = 한 바퀴의 칸 수(0 = 돌지 않는다), sel = 이 층이 맡는 몫의 구간 */
    void layer(vec2 q, mat2 J, float lv, float wx, vec2 sel, float sd, inout vec2 ink){
      float s = exp2(-lv); vec2 g = q / s; mat2 Ji = inverse(J / s); vec2 c0 = floor(g);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = c0 + vec2(x, y), id = c; if (wx > 0.) id.x = mod(id.x, wx / s); vec2 h = vec2(h1(id + sd), h1(id.yx + sd + 17.3)), a = c + .5 + (h - .5) * .86, px = Ji * (a - g); float r0 = h1(id + sd + 41.7), pr = min(smoothstep(sel.x - .06, sel.x + .06, r0), 1. - smoothstep(sel.y - .06, sel.y + .06, r0)); if (pr <= 0. || dot(px, px) > 40.) continue;
        vec2 u = vUv + px / res; float T = lin(texture2D(tDiffuse, clamp(u, .001, .999)).rgb); bool wh = h1(id + sd + 77.) < .5; float cv = wh ? (T - MID * .80) / (PAPER - MID * .80) : (MID * 1.22 - T) / (MID * 1.22 - INK); cv = clamp(cv, 0., 1.); float A = abs(determinant(Ji));      // A = 점 하나가 맡은 넓이(화소)
        float need = -log(1. - min(cv, .985)) * A * 1.45, r = sqrt(need / 3.1416) * (.80 + .4 * h1(id + sd + 5.1)), mn = .62 * res.y / 1080.; float on = 1.; if (r < mn) { on = step(h1(id + sd + 63.), r * r / (mn * mn)); r = mn; }
        r *= sqrt(pr); float k = on * smoothstep(r + .55, r - .55, length(px)) * min(1., r * 1.6); if (wh) ink.y = max(ink.y, k); else ink.x = max(ink.x, k); } }
    void main(){ vec2 n = vUv * 2. - 1.; vec3 v = mat3(iV) * vec3(n * tf, -1.); vec3 d = normalize(v); vec2 px = 2. / res; vec3 vx = mat3(iV) * vec3(tf.x * px.x, 0., 0.), vy = mat3(iV) * vec3(0., tf.y * px.y, 0.); float S = dot_ * res.y / 1080.; vec2 ink = vec2(0.);
      vec4 src = texture2D(tDiffuse, vUv); float vm = src.a; if (vm > .5) { vec2 q = vUv * res / S; layer(q, mat2(1. / S, 0., 0., 1. / S), 0., 0., vec2(-1., 2.), 51., ink); }
      float el = -d.y, gw = vm > .5 ? 2. : smoothstep(.10, .24, el);      // 땅에 붙일 몫
      if (gw < .999) { float r2 = dot(v.xz, v.xz), r = sqrt(max(r2, 1e-6)), m = v.y / r; vec2 q = vec2(atan(v.x, -v.z) / 6.2831853 * 512., asinh(m) / 6.2831853 * 512.); /* 메르카토르: 어디서나 점 간격이 고르다 */
        vec2 da = vec2(-v.z, v.x) / r2, e = v.xz / r; float ch = 1. / sqrt(1. + m * m); mat2 J; for (int i = 0; i < 2; i++) { vec3 w = i == 0 ? vx : vy; float dq = dot(w.xz, da), dr = dot(w.xz, e), dm = (w.y - m * dr) / r; vec2 c = vec2(dq, dm * ch) / 6.2831853 * 512.; if (i == 0) J[0] = c; else J[1] = c; }
        float lv = -log2(S * sqrt(abs(determinant(J)))), L = floor(lv), f = lv - L; float top = 1. - gw; layer(q, J, L, 512., vec2(f * 1.12 - .06, 2.), 3., ink); layer(q, J, L + 1., 512., vec2(-1., f * 1.12 - .06), 9., ink); if (gw > 0.) ink *= smoothstep(0., .35, top); }
      if (gw > .001 && gw < 1.5) { vec2 q = cp.xz + v.xz * (gh / max(-v.y, 1e-4)); mat2 J; for (int i = 0; i < 2; i++) { vec3 w = i == 0 ? vx : vy; vec2 c = gh * (w.xz * -v.y + v.xz * w.y) / (v.y * v.y); if (i == 0) J[0] = c; else J[1] = c; } float lv = -log2(S * sqrt(abs(determinant(J)))), L = floor(lv), f = lv - L; vec2 i2 = vec2(0.); layer(q, J, L, 0., vec2(f * 1.12 - .06, 2.), 23., i2); layer(q, J, L + 1., 0., vec2(-1., f * 1.12 - .06), 31., i2); ink = max(ink, i2 * smoothstep(0., .65, gw)); }
      vec3 c0 = src.rgb; float T0 = lin(c0), l = mix(mix(mix(MID, T0, .55), T0 * .22, ink.x), min(T0 * 1.55 + .010, 1.), ink.y * (1. - ink.x * .5)); l = mix(l, T0, soft); float o = pow(l, 1. / 2.2); vec3 R = vec3(.80, .045, .035); float rd = red(c0); if (hu > .003) { float z = max(2., floor(S * 1.55 + .5)); vec2 g = vUv * res / z, c = floor(g); vec2 h = vec2(h1(c + 5.), h1(c.yx + 9.)), a = c + .5 + (h - .5) * .7, q = (a * z / res - .5) * 2.; float e = pow(max(abs(q.x), abs(q.y)), 2.) * .5 + dot(q, q) * .33, v = clamp((e - 1.02 + hu * .62) * 1.5, 0., 1.); if (length(g - a) < .62 * sqrt(v) && h1(c + 31.) < v * 1.3) rd = 1.; }      /* 맞으면 화면 가장자리에서 붉은 점이 번진다 */
      gl_FragColor = vec4(mix(mix(c0, o * vec3(1.), k), R, rd), 1.); }` }), 'tDiffuse');
  atmo.enabled = stip.enabled = false;

  /* ===== 소리: 바람 · 풀 스치는 소리 · 돌탑 쪽에서 들려오는 낮은 웅얼거림 ===== */
  let SN = null; function sound(on) {
    const AC = D.AC && D.AC(); if (!AC) return; const t = AC.currentTime; if (!on) { if (SN) { const s = SN; SN = null; s.out.gain.setTargetAtTime(0, t, .25); setTimeout(() => { for (const n of s.src) n.stop(); s.out.disconnect(); }, 1600); } return; } if (SN) return;
    const G = v => { const g = AC.createGain(); g.gain.value = v; return g; }, F = (ty, f, q) => { const b = AC.createBiquadFilter(); b.type = ty; b.frequency.value = f; b.Q.value = q; return b; }, src = [], out = G(0); out.connect(D.master()); out.gain.setTargetAtTime(1, t, 1.2);
    const nb = AC.createBuffer(1, AC.sampleRate * 5, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ns = AC.createBufferSource(); ns.buffer = nb; ns.loop = true; ns.start(); src.push(ns);
    const lf = F('bandpass', 260, .7), lg = G(.05), hf = F('bandpass', 2600, .5), hg = G(.0); ns.connect(lf); lf.connect(lg); lg.connect(out); ns.connect(hf); hf.connect(hg); hg.connect(out);
    const vg = G(0), pan = AC.createStereoPanner(), dl = AC.createDelay(1), fb = G(.46), lp = F('lowpass', 1100, .3); dl.delayTime.value = .29; vg.connect(lp); lp.connect(pan); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(pan); pan.connect(out);
    const f1 = F('bandpass', 330, 4), f2 = F('bandpass', 720, 6), m2 = G(.45), pre = G(.2); pre.connect(f1); pre.connect(f2); f1.connect(vg); f2.connect(m2); m2.connect(vg);
    for (const [f, n] of [[73.4, 4], [110, 3], [77.8, 2]]) for (let i = 0; i < n; i++) { const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * (1 + (Math.random() - .5) * .014); const v = AC.createOscillator(), vd = G(f * .006); v.frequency.value = 3.6 + Math.random() * 1.6; v.connect(vd); vd.connect(o.frequency); const g = G(f === 77.8 ? .05 : .16), b = AC.createOscillator(), bg = G(f === 77.8 ? .05 : .08); b.frequency.value = .045 + Math.random() * .06; b.connect(bg); bg.connect(g.gain); o.connect(g); g.connect(pre); o.start(); v.start(); b.start(); src.push(o, v, b); }
    SN = { out, src, lf, lg, hg, vg, pan, f1 };
  }
  function hear() { const AC = D.AC && D.AC(); if (!SN || !AC) return; const t = AC.currentTime, g = clamp(gust(roam.x, roam.z), 0, 2.4), dx = RING.x - roam.x, dz = RING.z - roam.z, d = Math.hypot(dx, dz), T = (p, v, k) => p.setTargetAtTime(v, t, k); T(SN.lg.gain, .05 + g * .10, .35); T(SN.lf.frequency, 210 + g * 110, .4); T(SN.hg.gain, g * g * .010, .25); T(SN.vg.gain, self.mute ? 0 : .9 / (1 + (d / 13) ** 1.6), self.mute ? .03 : .4); T(SN.f1.frequency, 300 + 60 * Math.sin(U.t.value * .21), .5); T(SN.pan.pan, clamp((dx * Math.cos(roam.yaw) - dz * Math.sin(roam.yaw)) / (d + 6), -.8, .8), .1); }

  /* ===== 걷기: 무게가 있다 ===== */
  const ME = { vx: 0, vz: 0, y: 0, vy: 0, st: 0, ph: 0, bob: 0, n: 0 };
  function walk(dt) {
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), l = Math.hypot(f, r) || 1, run = keys.ShiftLeft || keys.ShiftRight, sp = ME.fast ? (run ? 11.7 : 7.95) : run ? 7.05 : 3.0, s = Math.sin(roam.yaw), c = Math.cos(roam.yaw); let wx = (-s * f + c * r) / l * sp, wz = (-c * f - s * r) / l * sp;
    if (f || r) { const h = .6, sl = (ground(roam.x + wx / sp * h, roam.z + wz / sp * h) - ground(roam.x, roam.z)) / h, k = clamp(1 - sl * 1.1, .45, 1.12); wx *= k; wz *= k; }      // 오르막에서는 느려진다
    const a = 1 - Math.exp(-dt * (ME.dash > 0 ? 0 : ME.fast ? 13 : f || r ? 5.5 : 8)); ME.dash = Math.max(0, (ME.dash || 0) - dt); ME.vx += (wx - ME.vx) * a; ME.vz += (wz - ME.vz) * a; let x = roam.x + ME.vx * dt, z = roam.z + ME.vz * dt;
    const push = (X, Z, R, m) => { const dx = x - X, dz = z - Z, d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { const nx = dx / d, nz = dz / d, vn = ME.vx * nx + ME.vz * nz; x = X + nx * R; z = Z + nz * R; if (vn < 0) { ME.vx -= nx * vn; ME.vz -= nz * vn; if (m) { m.vx += nx * vn * .16; m.vz += nz * vn * .16; } } } };      // 부딪히면 그쪽이 휘청이고, 돌아보지는 않는다
    for (const q of COL) push(q[0], q[1], q[2] + .28); for (const m of M) if (m.d2 < 16 && !m.q) push(m.x, m.z, m.k === 'bow' ? .72 : .56 * m.s, m); const e = Math.hypot(x, z); if (e > EDGE) { x *= EDGE / e; z *= EDGE / e; } roam.x = x; roam.z = z;
    const v = Math.hypot(ME.vx, ME.vz), g = ground(x, z); ME.vy += ((g - ME.y) * 190 - ME.vy * 24) * dt; ME.y += ME.vy * dt; if (Math.abs(g - ME.y) > .5) { ME.y = g; ME.vy = 0; } const L = lerp(.74, 1.15, clamp((v - 1.5) / 3, 0, 1)) + clamp((v - 4.7) * .16, 0, 1.15); ME.ph += v * dt / L; ME.bob += ((v > .25 ? clamp(v / 2.2, .3, 1.5) : 0) - ME.bob) * (1 - Math.exp(-dt * 7));
    if (Math.floor(ME.ph) !== ME.st) { ME.st = Math.floor(ME.ph); D.step && D.step(clamp(v / 4.5, .25, 1)); const q = U.tr.value[ME.n++ % 14], sd = ME.st % 2 ? .12 : -.12; q.set(x + c * sd, z - s * sd, 1, 0); }
    const T = U.tr.value; for (let i = 0; i < 14; i++) T[i].z *= Math.exp(-dt * .28);
  }
  const dash = (x, z, v) => { ME.vx = x * v; ME.vz = z * v; ME.dash = .20; };
  const eye = V3(), fw = V3(), up = V3(), rt = V3(), sTmp = V3(); let door = false;
  function shadow() {      // 그림자를 드리우는 카메라는 앞쪽을 넉넉히 덮으며 따라간다
    const f = 24; sTmp.set(roam.x - Math.sin(roam.yaw) * f, ME.y, roam.z - Math.cos(roam.yaw) * f); fw.copy(SUN).negate(); rt.crossVectors(fw, up.set(0, 1, 0)).normalize(); up.crossVectors(rt, fw); const px = 92 / 2048, a = Math.round(sTmp.dot(rt) / px) * px, b = Math.round(sTmp.dot(up) / px) * px, c = sTmp.dot(fw); sTmp.set(0, 0, 0).addScaledVector(rt, a).addScaledVector(up, b).addScaledVector(fw, c); sC.position.copy(sTmp).addScaledVector(SUN, 95); sC.up.copy(up); sC.lookAt(sTmp); sC.updateMatrixWorld(true); U.sM.value.multiplyMatrices(sC.projectionMatrix, sC.matrixWorldInverse.copy(sC.matrixWorld).invert());
    const R = D.renderer, o = R.getRenderTarget(); R.setRenderTarget(smT); R.clear(); R.render(sS, sC); R.setRenderTarget(o);
  }
  const size = new THREE.Vector2();
  const self = { RING, roam, gfx: { NOISE, WORLD, LIGHT, END, sS, sC }, KIND, SLAB, COL, toss, knock, dot, traces, dash, gust, reset, eye, sound: () => SN, hush(v) { self.mute = v; }, think: null, onLand: null, root, atmo, stip, M, U, DOOR, ME, ground, get near() { return door; },
    enter() { U.t.value = 40; roam.x = START.x; roam.z = START.z; roam.yaw = START.yaw; roam.pitch = -.03; ME.y = ground(roam.x, roam.z); ME.vx = ME.vz = ME.vy = ME.bob = ME.dash = 0; ME.fast = self.mute = false; reset(); dotsClear(); traces([]); stip.uniforms.hu.value = 0; for (const c of CL) { if (c.m) c.m.row = -1; c.m = null; } for (const q of U.tr.value) q.z = 0; atmo.enabled = stip.enabled = true; door = false; root.visible = true; stAt.x = 1e9; sound(true); },
    leave() { atmo.enabled = stip.enabled = false; root.visible = false; sound(false); }, quality(q) { GR.forEach(m => { m.userData.k = [1, .6, .3][q]; }); },
    update(dt) { dt = Math.min(dt, .05); U.t.value += dt; if (!self.lock) walk(dt); self.think && self.think(dt); people(dt); slabs(dt); dotsStep(dt); stones(); hear(); door = Math.hypot(roam.x - DOOR.x, roam.z - DOOR.z) < 1.7; const p = ME.ph * PI, b = ME.bob; eye.set(roam.x + Math.cos(roam.yaw) * Math.sin(p) * .014 * b, ME.y + 1.66 - Math.abs(Math.sin(p)) * .030 * b + .015 * b, roam.z - Math.sin(roam.yaw) * Math.sin(p) * .014 * b); return eye; },
    /* 카메라가 정해진 뒤, 그리기 직전에 */
    draw() { U.me.value.set(roam.x, ME.y, roam.z); shadow(); { const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]), th = Math.tan(cam.fov * PI / 360), dn = Math.abs(e[9]); GR.forEach(m => m.userData.cull(cam.position.x, cam.position.z, roam.x, roam.z, -e[8] / l, -e[10] / l, th * (cam.aspect + .15) / Math.max(.05, l - dn * th), l - dn * th < .35)); } D.renderer.getDrawingBufferSize(size); dots.material.uniforms.px.value = size.y / (2 * Math.tan(cam.fov * PI / 360)); ray.res.value.copy(size); ray.iV.value.copy(cam.matrixWorld); ray.cp.value.copy(cam.position); const k = Math.tan(cam.fov * PI / 360); ray.tf.value.set(k * cam.aspect, k); stip.uniforms.gh.value = Math.max(.4, cam.position.y - ME.y); atmo.uniforms.nr.value = cam.near; atmo.uniforms.fr.value = cam.far; } };
  return self;
}
