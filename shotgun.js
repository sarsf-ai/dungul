/* 들판의 산탄총 — 쌍열 중절식. 설정화의 치수를 1px = 1mm로 옮겼다. 총구 -z, 위 +y, 약실 면이 원점 */
import * as THREE from 'three';
const PI = Math.PI, TAU = PI * 2, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), rnd = (a, b) => a + (b - a) * Math.random();
const BX = .0222, BL = .445;      // 총열 사이 반 폭 · 길이

/* ---------- 그림 ---------- */
let sd = 7; const R = (a = 1, b) => { sd = sd * 16807 % 2147483647; const r = sd / 2147483647; return b === undefined ? r * a : a + (b - a) * r; };
const tex = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
function brushed(x, w, h, base, lo, hi, n) {      // 붓으로 문지른 쇠
  x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const X = R(w), Y = R(h), r = R(w * .03, w * .14), g = x.createRadialGradient(X, Y, 0, X, Y, r), a = R(.02, .08); g.addColorStop(0, R() < .5 ? `rgba(${hi},${a})` : `rgba(${lo},${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.save(); x.translate(X, Y); x.scale(1, .35); x.translate(-X, -Y); x.fillRect(X - r, Y - r, r * 2, r * 2); x.restore(); }
  for (let i = 0; i < n * 5; i++) { x.strokeStyle = R() < .5 ? `rgba(${hi},${R(.04, .16)})` : `rgba(${lo},${R(.04, .16)})`; x.lineWidth = R(.4, 1.1); const X = R(w), Y = R(h), L = R(6, 60); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + L, Y + R(-3, 3)); x.stroke(); }
  for (let i = 0; i < n * 2; i++) { x.fillStyle = `rgba(${lo},${R(.15, .5)})`; x.beginPath(); x.arc(R(w), R(h), R(.6, 2.2), 0, 7); x.fill(); }
}
/* 새김: 어두운 골과 그 아래 밝은 모서리 */
function carve(x, lw, path) { x.lineCap = x.lineJoin = 'round'; x.save(); x.translate(0, lw * .75); x.strokeStyle = 'rgba(214,214,212,.75)'; x.lineWidth = lw * .7; x.beginPath(); path(x); x.stroke(); x.restore(); x.strokeStyle = 'rgba(18,18,20,.95)'; x.lineWidth = lw; x.beginPath(); path(x); x.stroke(); }
function scroll(x, X, Y, s, dx, dy, lw) {      // 덩굴 한 가닥: 뻗다가 말린다
  carve(x, lw, c => { c.moveTo(X, Y); c.bezierCurveTo(X + dx * s * .5, Y - dy * s * .1, X + dx * s * .9, Y + dy * s * .15, X + dx * s, Y + dy * s * .5); for (let i = 0; i <= 14; i++) { const a = i / 14 * 4.6, r = s * .24 * (1 - i / 17); c.lineTo(X + dx * (s * .76 + Math.cos(a) * r), Y + dy * (s * .5 + Math.sin(a) * r)); } });
  for (const [u, v, l] of [[.35, -.02, .26], [.62, .04, .24], [.9, .25, .22]]) carve(x, lw * .8, c => { const a = X + dx * s * u, b = Y + dy * s * v; c.moveTo(a, b); c.quadraticCurveTo(a + dx * s * l * .7, b - dy * s * l * .2, a + dx * s * l, b - dy * s * l); });
}
function cross(x, X, Y, h, f, lw) {      // 고딕 십자: 끝이 세 갈래. f = 위쪽 방향
  const w = h * .62; for (let k = 0; k < 2; k++) { x.beginPath(); const t = h * (k ? .055 : .10), p = [[0, -.5], [0, .5]]; x.strokeStyle = k ? 'rgba(150,150,150,1)' : 'rgba(14,14,16,.95)'; x.lineWidth = t * 2; x.lineCap = 'round'; x.moveTo(X, Y + f * h * .5); x.lineTo(X, Y - f * h * .5); x.moveTo(X - w / 2, Y - f * h * .12); x.lineTo(X + w / 2, Y - f * h * .12); x.stroke(); x.fillStyle = x.strokeStyle; for (const [a, b, c, d] of [[0, .5, 1, 0], [0, -.5, 1, 0], [-w / 2 / h, -.12, 0, 1], [w / 2 / h, -.12, 0, 1]]) for (const s of [-1, 1]) { x.beginPath(); x.arc(X + (a + c * s * .085) * h, Y + f * b * h + d * s * .085 * h, t * .95, 0, 7); x.fill(); } }
}
const barrelTex = () => tex(2048, 512, (x, w, h) => { brushed(x, w, h, '#7c7c7e', '26,26,30', '196,196,196', 260);
  for (const [y, f] of [[h * .25, -1], [h * .75, 1]]) { const X = w * .905, a = w * .80, b = w * .985; x.fillStyle = 'rgba(30,30,34,.30)'; x.fillRect(a, y - h * .20, b - a, h * .40); carve(x, 5, c => { c.rect(a, y - h * .20, b - a, h * .40); }); cross(x, X, y, h * .30, f, 5); for (const s of [-1, 1]) for (const v of [-1, 1]) { scroll(x, X + s * w * .014, y + v * h * .02, w * .062, s, v, 4.5); scroll(x, X + s * w * .030, y + v * h * .005, w * .030, s, v, 3.5); } }
  x.fillStyle = 'rgba(12,12,14,.55)'; for (const v of [.02, .985]) x.fillRect(w * v, 0, 10, h); });
const plateTex = () => tex(1024, 512, (x, w, h) => { brushed(x, w, h, '#88888a', '30,30,34', '210,210,210', 160); for (const v of [-1, 1]) { scroll(x, w * .27, h * .70, w * .13, 1, v * .55, 6); scroll(x, w * .27, h * .70, w * .15, -1, v * .55, 6); scroll(x, w * .78, h * .60, w * .10, 1, v * .8, 5); } carve(x, 4, c => { c.moveTo(w * .10, h * .70); c.lineTo(w * .46, h * .70); }); });
/* 호두나무: 길게 흐르는 결, 옹이를 돌아 나가는 무늬, 결 따라 파인 잔구멍. k=1이면 높낮이, 2면 거칠기 */
const woodTex = k => { sd = 4242; return tex(1024, 512, (x, w, h) => {
  const im = x.createImageData(w, h), D = im.data, kn = [[250, 170, 46], [700, 350, 58], [905, 90, 30]]; for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const a = X / w * TAU, b = Y / h * TAU; let v = Y / h * 15 + .60 * Math.sin(a + 1) + .30 * Math.sin(a * 2 + b) + .07 * Math.sin(a * 5 + b * 2 + 2), n = 0; for (const [p, q, r] of kn) { const e = Math.exp(-(((X - p) / (r * 2.4)) ** 2 + ((Y - q) / r) ** 2)); v += e * 1.7; n = Math.max(n, e); } const f = v - Math.floor(v), ring = f < .72 ? f / .72 : (1 - f) / .28, t = Math.pow(ring, 2.2), fi = .5 + .5 * Math.sin(Y * 1.9 + 2.4 * Math.sin(X * .011) + Math.sin(X * .043 + Y * .3) * .8), g = (Y * w + X) * 4; let c = lerp(1, .46, t) * lerp(.86, 1.08, fi) * (1 - .45 * n ** 3); if (k === 1) c = .75 - t * .22 + fi * .10; if (k === 2) c = .52 + t * .30; D[g] = c * (k ? 255 : 104); D[g + 1] = c * (k ? 255 : 74); D[g + 2] = c * (k ? 255 : 52); D[g + 3] = 255; } x.putImageData(im, 0, 0);
  for (let i = 0; i < 1500; i++) { const X = R(w), Y = R(h), L = R(5, 34); x.strokeStyle = k === 2 ? 'rgba(235,235,235,.6)' : k ? `rgba(0,0,0,${R(.35, .8)})` : `rgba(18,11,7,${R(.35, .8)})`; x.lineWidth = R(.6, 1.5); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + L, Y + R(-1, 1)); x.stroke(); } }, !k); };
const hideTex = () => tex(512, 512, (x, w, h) => { x.fillStyle = '#3b3531'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = R() < .5 ? `rgba(16,13,11,${R(.1, .4)})` : `rgba(128,116,106,${R(.05, .22)})`; x.beginPath(); x.arc(R(w), R(h), R(.8, 4), 0, 7); x.fill(); } for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(150,138,126,${R(.08, .3)})`; x.lineWidth = R(.8, 2.4); const X = R(w), Y = R(h); x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + R(-40, 40), Y + R(-40, 40), X + R(-90, 90), Y + R(-30, 30)); x.stroke(); } });

/* ---------- 모양 ---------- */
const flat = g => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); return g; };
/* 단면들을 이어 붙인다: S = [z, 위, 아래, 반폭, 각짐] */
function loft(S, { n = 20, cap = true, x = 0, vs = 6, grow = 0 } = {}) {
  const P = [], U = [], I = []; S.forEach(([z, t, b, w, q = 2], i) => { const c = (t + b) / 2, hh = (t - b) / 2 + grow, W = w + grow; for (let k = 0; k <= n; k++) { const a = k / n * TAU - PI / 2, C = Math.cos(a), D = Math.sin(a), e = 2 / q; P.push(x + Math.sign(C) * Math.abs(C) ** e * W, c + Math.sign(D) * Math.abs(D) ** e * hh, z); U.push(z * vs, k / n); } });
  const m = n + 1; for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; I.push(a, b, c, b, d, c); }
  if (cap) for (const e of [0, S.length - 1]) { const [z, t, b] = S[e], o = P.length / 3; P.push(x, (t + b) / 2, z); U.push(z * vs, .5); const r = o + 1; for (let k = 0; k <= n; k++) { const j = (e * m + k) * 3; P.push(P[j], P[j + 1], P[j + 2]); U.push(z * vs + (P[j] - x) * vs, P[j + 1] * vs); } for (let k = 0; k < n; k++) e ? I.push(o, r + k, r + k + 1) : I.push(o, r + k + 1, r + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const tube = (L, r, n = 8, seg = 28, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(...p)), closed), seg, r, n, closed);
/* 옆모습(z, y)을 두께만큼 */
function slab(pts, w, bev = .0014, curve = false) { const s = new THREE.Shape(); if (curve) { s.moveTo(-pts[0][0], pts[0][1]); s.splineThru(pts.slice(1).concat([pts[0]]).map(p => new THREE.Vector2(-p[0], p[1]))); } else pts.forEach((p, i) => i ? s.lineTo(-p[0], p[1]) : s.moveTo(-p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -(w / 2 - bev)); g.rotateY(PI / 2); g.scale(1, 1, 1); return g; }
const lathe = (L, n) => { const g = new THREE.LatheGeometry(L.map(p => new THREE.Vector2(...p)), n); g.rotateX(PI / 2); return g; };      // [반지름, z]
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); return g; };

export function makeShotgun(env = null) {
  const std = (o) => new THREE.MeshStandardMaterial(o), T = { b: barrelTex(), p: plateTex(), w: woodTex(0), wb: woodTex(1), wr: woodTex(2), l: hideTex() }, ir = tex(512, 512, (x, w, h) => brushed(x, w, h, '#9a9a9c', '40,40,44', '226,226,226', 120)); sd = 99;
  const rm = tex(1024, 512, (x, w, h) => { x.fillStyle = '#6c6c6c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const X = R(w), Y = R(h), r = R(20, 90), g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, R() < .6 ? `rgba(190,190,190,${R(.1, .4)})` : `rgba(40,40,40,${R(.1, .4)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); } for (let i = 0; i < 1400; i++) { x.strokeStyle = R() < .5 ? `rgba(210,210,210,${R(.05, .3)})` : `rgba(30,30,30,${R(.05, .3)})`; x.lineWidth = R(.4, 1.2); const X = R(w), Y = R(h); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + R(10, 120), Y + R(-1.5, 1.5)); x.stroke(); } }, false);      // 쇠의 거칠기: 손때와 문지른 결
  const metal = o => std({ metalness: 1, roughness: 1, roughnessMap: rm, envMap: env, envMapIntensity: 1.25, ...o }), M = { bar: metal({ map: T.b, bumpMap: T.b, bumpScale: 2.2, color: 0xdfe5ee, flatShading: true }), iron: metal({ map: ir, color: 0xeaf0f8, roughness: .85 }), dark: metal({ map: ir, color: 0x6e747e, roughness: 1.1 }), plate: metal({ map: T.p, bumpMap: T.p, bumpScale: 2.4, color: 0xe6edf6 }), brass: metal({ map: ir, color: 0xe2bd74, roughness: .8 }),
    wood: new THREE.MeshPhysicalMaterial({ map: T.w, bumpMap: T.wb, bumpScale: 1.6, roughnessMap: T.wr, metalness: 0, roughness: 1, envMap: env, envMapIntensity: .45, clearcoat: .28, clearcoatRoughness: .38 }), hide: std({ map: T.l, bumpMap: T.l, bumpScale: 1.2, metalness: 0, roughness: .82 }), bore: new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide }), hull: std({ color: 0x6a625a, metalness: 0, roughness: .6 }) };
  /* 먹선: 바깥으로 살짝 부푼 검은 껍질 */
  const ink = new THREE.MeshBasicMaterial({ color: 0x040404, side: THREE.BackSide }); ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec3 sn;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += sn * .00062;'); };
  const bags = new Map();
  const add = (o, mat, g) => { if (!bags.has(o)) bags.set(o, {}); const b = bags.get(o); (b[mat] ??= []).push(g.index ? g.toNonIndexed() : g); return g; };
  const bake = o => { const B = bags.get(o); for (const k in B) { let n = 0; for (const g of B[k]) n += g.attributes.position.count; const p = new Float32Array(n * 3), m = new Float32Array(n * 3), u = new Float32Array(n * 2), s = new Float32Array(n * 3); let i = 0; for (const g of B[k]) { p.set(g.attributes.position.array, i * 3); m.set(g.attributes.normal.array, i * 3); u.set(g.attributes.uv.array, i * 2); i += g.attributes.position.count; }
      const H = new Map(), key = j => `${Math.round(p[j * 3] * 2e4)},${Math.round(p[j * 3 + 1] * 2e4)},${Math.round(p[j * 3 + 2] * 2e4)}`; for (let j = 0; j < n; j++) { const q = key(j), v = H.get(q) || [0, 0, 0]; for (let c = 0; c < 3; c++) v[c] += m[j * 3 + c]; H.set(q, v); } for (let j = 0; j < n; j++) { const v = H.get(key(j)), l = Math.hypot(...v) || 1; for (let c = 0; c < 3; c++) s[j * 3 + c] = v[c] / l; }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(m, 3)); G.setAttribute('uv', new THREE.BufferAttribute(u, 2)); G.setAttribute('sn', new THREE.BufferAttribute(s, 3)); const e = new THREE.Mesh(G, M[k]); e.frustumCulled = false; o.add(e); if (k !== 'bore') { const f = new THREE.Mesh(G, ink); f.frustumCulled = false; o.add(f); } } };
  const screw = (o, x, y, z, r, mat = 'iron') => { const s = Math.sign(x) || 1; add(o, mat, at(new THREE.CylinderGeometry(r, r * 1.12, .003, 14), x, y, z, 0, 0, -s * PI / 2)); add(o, 'bore', at(new THREE.BoxGeometry(.0004, r * .34, r * 1.7), x + s * .0016, y, z, .6)); };

  const gun = new THREE.Group(), bar = new THREE.Group(), piv = new THREE.Vector3(0, -.036, -.046); gun.add(bar); bar.position.copy(piv); const bi = new THREE.Group(); bi.position.copy(piv).negate(); bar.add(bi);
  /* 총열: 여덟 모, 끝으로 갈수록 가늘고 총구에서 나팔처럼 벌어진다 */
  const br = z => lerp(.0219, .0184, clamp(-z / BL)); for (const s of [-1, 1]) {
    const x = s * BX, L = [[0, 1], [-.004, 1.04], [-.012, 1.04], [-.0125, 1], [-.12, 1], [-.24, 1], [-BL + .062, 1]].reverse().map(([z, k]) => [z, br(z) * k * 1.045, -br(z) * k * 1.045, br(z) * k * 1.045]); const g = loft(L, { n: 8, x, vs: 1 / BL, cap: false }); { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) { U.setXY(i, 1 + U.getX(i), 1 - U.getY(i)); } } add(bi, 'bar', flat(g));
    add(bi, 'iron', at(lathe([[.0160, -BL + .064], [.0192, -BL + .063], [.0196, -BL + .056], [.0180, -BL + .053], [.0170, -BL + .050], [.0172, -BL + .034], [.0190, -BL + .017], [.0226, -BL + .004], [.0236, -BL], [.0236, -BL - .0035], [.0220, -BL - .0055], [.0168, -BL - .0050], [.0148, -BL + .006]].reverse(), 22).scale(1.16, 1.16, 1), x, 0, 0));
    add(bi, 'bore', at(lathe([[.0149, -BL + .005], [.0128, -BL + .03], [.0128, -BL + .10], [.0001, -BL + .101]], 16).scale(1.16, 1.16, 1), x, 0, 0)); add(bi, 'bore', at(lathe([[.0001, -.05], [.0118, -.0499], [.0124, .0006]], 16).scale(1.14, 1.14, 1), x, 0, 0)); add(bi, 'iron', at(lathe([[.0124, .0008], [.0196, .0008], [.0196, -.003]].reverse(), 20).scale(1.14, 1.14, 1), x, 0, 0));
    for (const z of [-.118, -.250]) { const r = br(z) * 1.045 + .0016; add(bi, 'dark', at(lathe([[r - .002, z - .0066], [r, z - .0066], [r + .0010, z - .0054], [r + .0010, z + .0054], [r, z + .0066], [r - .002, z + .0066]], 18), x, 0, 0)); screw(bi, s * (BX + r + .0014), 0, z, .0030); }
  }
  add(bi, 'iron', loft([[-BL + .050, .0190, .004, .0040, 5], [-.20, .0205, .004, .0044, 5], [0, .0232, .004, .0050, 5]], { n: 12 }));      // 가늠 갈비
  add(bi, 'iron', slab([[-BL + .044, .0170], [-BL + .010, .0190], [-BL + .012, .0315], [-BL + .017, .0320], [-BL + .038, .0205]], .0042, .0008));
  add(bi, 'iron', at(new THREE.BoxGeometry(.0076, .0075, .05), 0, -.012, -.025)); 
  const FO = [[-.318, -.012, -.023, .007], [-.312, -.010, -.029, .0145], [-.29, -.008, -.0355, .021], [-.25, -.006, -.042, .0265], [-.18, -.004, -.0465, .0290], [-.10, -.004, -.0480, .0300], [-.062, -.004, -.0480, .0295]]; add(bi, 'wood', loft(FO, { n: 24 }));
  for (const [z, b, w] of [[-.118, -.0477, .0298], [-.250, -.042, .0265]]) add(bi, 'dark', loft([[z - .0066, -.004, b, w], [z - .0054, -.004, b, w + .0008], [z + .0054, -.004, b, w + .0008], [z + .0066, -.004, b, w]], { n: 24, grow: .0014 }));

  /* 몸통 */
  add(gun, 'dark', slab([[-.062, -.0255], [-.001, -.0255], [-.001, .0200], [.018, .0235], [.045, .0205], [.090, .0125], [.112, .0060], [.112, -.0330], [.092, -.0420], [.050, -.0490], [-.02, -.0505], [-.052, -.0475], [-.062, -.0385]], .0500, .003));
  for (const s of [-1, 1]) {
    add(gun, 'iron', at(lathe([[.0196, .0012], [.0202, .0022], [.0202, .010], [.0186, .017], [.0140, .024], [.0070, .028], [.0001, .029]], 22).scale(1.14, 1.14, 1), s * BX, 0, 0));      // 약실 뒤를 받치는 둥근 어깨
    { const g = slab([[-.040, -.0250], [-.010, -.0215], [.020, -.0135], [.048, .0120], [.066, .0130], [.082, .0030], [.104, -.0080], [.107, -.0190], [.092, -.0300], [.060, -.0400], [.020, -.0440], [-.030, -.0420], [-.045, -.0340]], .0042, .0010, true); const U = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, (P.getZ(i) + .048) / .158, (P.getY(i) + .058) / .080); g.translate(s * .0262, 0, 0); add(gun, 'plate', g); }
    screw(gun, s * .0292, piv.y + .002, piv.z + .010, .0056); screw(gun, s * .0290, -.0165, .096, .0030); screw(gun, s * .0290, -.0365, .030, .0026);
    add(gun, 'iron', at(new THREE.CylinderGeometry(.0024, .0024, .010, 10), s * .0222, .0252, .0205, .9));
  }
  /* 공이치기: S자로 말린 긴 뿔 */
  const ham = []; for (const s of [-1, 1]) { const h = new THREE.Group(); h.position.set(s * .0315, -.0080, .0500); gun.add(h); ham.push(h);
    add(h, 'iron', at(new THREE.CylinderGeometry(.0128, .0134, .0068, 20), 0, 0, 0, 0, 0, PI / 2)); add(h, 'dark', at(new THREE.CylinderGeometry(.0072, .0080, .0032, 16), s * .0044, 0, 0, 0, 0, -s * PI / 2)); screw(h, s * .0062, 0, 0, .0042);
    add(h, 'iron', slab([[-.0090, .0040], [-.0105, .0150], [-.0140, .0250], [-.0225, .0300], [-.0285, .0350], [-.0275, .0405], [-.0215, .0425], [-.0150, .0400], [-.0095, .0420], [-.0070, .0500], [-.0050, .0590], [.0020, .0675], [.0120, .0715], [.0215, .0700], [.0260, .0640], [.0240, .0600], [.0195, .0635], [.0120, .0650], [.0050, .0610], [.0015, .0530], [.0002, .0430], [.0002, .0330], [.0030, .0210], [.0085, .0080], [.0060, -.0060]], .0082, .0016, true).translate(-s * .0008, 0, 0));
    for (let i = 0; i < 4; i++) add(h, 'dark', at(new THREE.BoxGeometry(.0084, .0008, .0016), -s * .0008, .0712 - i * .0002, .0100 + i * .0026, .05)); bake(h); }
  /* 여는 지렛대 */
  const lev = new THREE.Group(); lev.position.set(0, .0235, .030); gun.add(lev); add(lev, 'iron', at(new THREE.CylinderGeometry(.0074, .0080, .0050, 18), 0, .0010, 0)); add(lev, 'iron', loft([[0, .0040, -.0010, .0042, 4], [.020, .0020, -.0040, .0034, 4], [.040, -.0005, -.0072, .0036, 4], [.052, -.0010, -.0085, .0062, 3], [.060, -.0030, -.0090, .0050, 3]], { n: 14 })); bake(lev);
  add(gun, 'iron', loft([[.060, .0190, .006, .0085, 4], [.100, .0118, 0, .0078, 4], [.138, .0030, -.006, .0060, 4], [.146, .0002, -.008, .0030, 3]], { n: 14 }));
  /* 방아쇠와 울 */
  add(gun, 'iron', tube([[0, -.0480, .0060], [0, -.0560, .0040], [0, -.0720, .0120], [0, -.0830, .0340], [0, -.0820, .0600], [0, -.0720, .0810], [0, -.0600, .0920], [0, -.0520, .1080], [0, -.0440, .1160]], .0030, 8, 40).scale(1.7, 1, 1));
  for (const [x, z] of [[-.005, .036], [.005, .056]]) add(gun, 'iron', tube([[x, -.044, z + .004], [x, -.055, z + .0015], [x, -.065, z - .0035], [x, -.0715, z - .010]], .0021, 7, 12));
  /* 개머리 */
  const ST = [[.096, .0080, -.0335, .0205, 2.5], [.115, .0030, -.0375, .0190], [.140, -.0060, -.0450, .0178], [.170, -.0150, -.0580, .0176], [.192, -.0190, -.0760, .0186], [.206, -.0200, -.0940, .0198], [.216, -.0200, -.1090, .0206], [.226, -.0198, -.1180, .0212], [.240, -.0195, -.1210, .0218], [.270, -.0195, -.1200, .0226, 2.3], [.320, -.0225, -.1260, .0236, 2.4], [.374, -.0275, -.1370, .0242, 2.5]]; add(gun, 'wood', loft(ST, { n: 26, vs: 5 }));
  const sec = z => { let i = 0; while (i < ST.length - 2 && ST[i + 1][0] < z) i++; const a = ST[i], b = ST[i + 1], k = clamp((z - a[0]) / (b[0] - a[0])); return [z, lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k), lerp(a[4] || 2, b[4] || 2, k)]; }, zs = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => sec(lerp(a, b, i / n)));
  for (let i = 0; i < 6; i++) { const z = .1215 + i * .0122; add(gun, 'hide', loft(zs(z - .0072, z + .0072, 5).map((s, k) => { const g = Math.sin(k / 5 * PI) * .0016 + .0014; return [s[0] + (k - 2.5) * 0, s[1] + g, s[2] - g, s[3] + g, s[4]]; }), { n: 24, vs: 9 })); if (i % 2 === 0) for (const s of [-1, 1]) { const q = sec(z); add(gun, 'brass', at(new THREE.SphereGeometry(.0024, 10, 7), s * (q[3] + .0026), (q[1] + q[2]) / 2 + .003, z)); } }      // 가죽 감개와 징
  add(gun, 'hide', loft(zs(.246, .362, 8), { n: 26, vs: 7, grow: .0024 })); for (const z of [.2475, .3605]) add(gun, 'hide', loft(zs(z - .0024, z + .0024, 2), { n: 26, vs: 7, grow: .0036 }));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (const e of [0, 1]) { const z = .254 + i * .0125, q = sec(z); add(gun, 'dark', at(new THREE.SphereGeometry(.0011, 6, 5), s * (q[3] * .86 + .0022), e ? q[1] - .0115 : q[2] + .0165, z)); }
  /* 탄 다섯 발 */
  const shell = (o, mk) => { mk('hull', lathe([[.0001, -.024], [.0074, -.0238], [.0082, -.0225], [.0082, .012]], 14)); mk('brass', lathe([[.0082, .010], [.0086, .0105], [.0086, .0225], [.0098, .0230], [.0098, .0250], [.0030, .0251], [.0028, .0244], [.0001, .0244]], 16)); };
  for (let i = 0; i < 5; i++) { const z = .2665 + i * .0188, q = sec(z), y = -.070 - i * .0012; shell(0, (m, g) => add(gun, m, at(g, -(q[3] + .0076), y, z, -PI / 2))); add(gun, 'hide', at(new THREE.TorusGeometry(.0092, .0026, 7, 18).scale(1, 1, 3.4), -(q[3] + .0076), y - .004, z, PI / 2)); }
  /* 개머리판: 쇠 십자 */
  add(gun, 'iron', loft([[.3735, -.0265, -.1385, .0252, 2.5], [.3755, -.0255, -.1395, .0262, 2.5], [.3800, -.0258, -.1392, .0260, 2.5], [.3825, -.0285, -.1365, .0236, 2.5]], { n: 28 })); for (const [w, h, y] of [[.0070, .066, -.0830], [.0290, .0070, -.0700]]) add(gun, 'dark', at(new THREE.BoxGeometry(w, h, .004), 0, y, .3835)); for (const [x, y] of [[0, -.0480], [0, -.1180], [-.0155, -.0700], [.0155, -.0700]]) add(gun, 'dark', at(new THREE.CylinderGeometry(.0058, .0062, .004, 10), x, y, .3835, PI / 2)); for (const y of [-.0370, -.1290]) add(gun, 'brass', at(new THREE.SphereGeometry(.0030, 10, 6), 0, y, .3825));
  /* 고리들 */
  add(gun, 'iron', at(new THREE.CylinderGeometry(.0038, .0050, .012, 12), -.0205, .0075, .108, 0, 0, .75)); add(gun, 'iron', at(new THREE.TorusGeometry(.0046, .0019, 8, 16), -.0262, .0128, .108, 0, PI / 2, 0)); const ring = new THREE.Group(); ring.position.set(-.0262, .0118, .108); gun.add(ring); add(ring, 'iron', at(new THREE.TorusGeometry(.0125, .0021, 9, 28), 0, -.0125, 0, 0, .25, 0)); bake(ring);
  add(gun, 'iron', tube([[-.012, -.128, .330], [-.013, -.143, .331], [0, -.147, .332], [.013, -.143, .331], [.012, -.128, .330]], .0021, 8, 20)); add(gun, 'iron', at(new THREE.CylinderGeometry(.0030, .0030, .030, 10), 0, -.1285, .330, 0, 0, PI / 2));
  bake(gun); bake(bi);
  /* 약실의 탄 · 튀어나온 탄피 */
  const round = () => { const g = new THREE.Group(); shell(0, (m, q) => add(g, m, q.scale(1.32, 1.32, 1.0))); bake(g); return g; }, sh = [-1, 1].map(s => { const g = round(); g.position.set(s * BX, 0, -.0225); bi.add(g); return g; }), tip = new THREE.Object3D(); tip.position.set(0, 0, -BL - .006); bi.add(tip); gun.scale.setScalar(1);
  return { gun, bar, bi, ham, lev, ring, sh, tip, round, M, BX };
}

/* ---------- 1인칭 ---------- */
const GP = { R: { Index: [.55, .55, .25], Middle: [1.0, 1.15, .6], Ring: [1.05, 1.2, .6], Pinky: [1.1, 1.2, .6], Thumb: [[.45, -.15, 0], [.15, -.30, 0], [0, -.30, 0]] }, L: { Index: [.62, .72, .40], Middle: [.62, .76, .42], Ring: [.64, .78, .42], Pinky: [.68, .78, .42], Thumb: [[.25, .25, 0], [.10, -.10, 0], [0, -.15, 0]] }, P: { Index: [.75, .9, .5], Middle: [.8, .95, .5], Ring: [.95, 1.0, .5], Pinky: [1.05, 1.0, .5], Thumb: [[.55, .1, 0], [.2, -.2, 0], [0, -.2, 0]] } };
/* 자세 = [x, y, z, 들림, 좌우, 비틂]. 카메라 앞이 -z, 뿌리의 +z가 총구 쪽 */
const POSE = { off: [.10, -.52, -.34, -.95, .35, .5], show: [.085, -.150, -.50, .20, .78, .26], on: [.098, -.158, -.395, .035, .055, -.03], open: [.055, -.108, -.47, .24, .34, .40] };
const RH = [-.004, -.075, -.262, -.36, -.06, PI / 2 + .10], LH = [.052, -.092, .118, .10, -.62, PI - .20], LB = [.112, -.082, -.112, -.72, -.95, -.35], LO = [.20, -.34, -.10, -.5, -.7, -.3];      // 오른손 · 받친 왼손 · 약실 위로 탄을 넣는 왼손 · 탄을 꺼내러 내려간 왼손
export const SG_UP = .60, SG_RL = .98, RT = { open: .10, eject: .17, take: .30, put: .56, shut: .74 };
export function makeShotgunVM({ makeHand, handPose, flareMesh, scene, sfx, env }) {
  const S = makeShotgun(env), root = new THREE.Group(); S.gun.rotation.y = PI; root.add(S.gun); root.visible = false; scene.add(root); const A = [0, 0, 0, 0, 0], V = [0, 0, 0, 0, 0], P = POSE.off.slice(), U = { root, S, k: 0, t: 9, on: false, rl: -1, n: 2 };
  const set = (h, p) => { h.position.set(p[0], p[1], p[2]); h.rotation.order = 'YXZ'; h.rotation.set(p[3], p[4], p[5]); }, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const hr = makeHand('Right', GP.R), hl = makeHand('Left', GP.L); root.add(hr, hl); set(hr, RH); set(hl, LH);
  const fl = flareMesh(.36, [3.6, 3.0, 2.4], .9); fl.visible = false; S.tip.add(fl); fl.rotation.y = -PI / 2; let f = 0, hs = [1, 1];
  const out = Array.from({ length: 4 }, () => { const m = S.round(); m.visible = false; m.traverse(o => { o.frustumCulled = false; }); scene.add(m); return { m, v: new THREE.Vector3(), r: new THREE.Vector3(), t: 9 }; }); let oi = 0, ev = 0; const q = new THREE.Quaternion();
  U.raise = () => { U.on = true; U.t = 0; U.rl = -1; ev = 0; hs = [1, 1]; P.splice(0, 6, ...POSE.off); A.fill(0); V.fill(0); sfx.leather(); };
  U.lower = () => { U.on = false; U.t = 0; U.rl = -1; };
  U.fire = i => { f = 1; hs[i] = 0; V[0] += 7.4; V[1] += 3.1; V[2] += i ? -1.7 : 1.7; V[3] += i ? -.7 : .7; fl.position.x = (i ? 1 : -1) * BX; };
  U.load = () => { U.rl = 0; ev = 0; };
  U.step = (dt, dir, W) => {
    U.t += dt; const L = !U.on; root.visible = U.on || U.t < .30; if (root.visible) {
      const T0 = L ? POSE.off : U.t < .30 ? POSE.show : POSE.on, k = 1 - Math.exp(-dt * (L ? 13 : U.t < .30 ? 15 : 13)); for (let i = 0; i < 6; i++) P[i] += (T0[i] - P[i]) * k; for (let n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; n--;) for (let i = 0; i < 5; i++) { V[i] += (-165 * A[i] - 15.5 * V[i]) * h; A[i] += V[i] * h; }
      /* 꺾고 · 탄피가 튀고 · 두 발을 밀어 넣고 · 손목으로 채어 닫는다 */
      let op = 0, ld = 0, lh = LH, pk = 0, t = U.rl; if (t >= 0) {
        t = U.rl += dt; const at = (n, s, g) => { if (ev < n && t >= s) { ev = n; g(); } }; op = t < RT.open ? 0 : t < RT.shut ? 1 - Math.exp(-(t - RT.open) * 20) * Math.cos((t - RT.open) * 22) : clamp(1 - (t - RT.shut) / .07); ld = ease(clamp(t / .16)) * (1 - ease(clamp((t - RT.shut - .02) / .20)));
        at(1, RT.open - .04, () => { sfx.click(.7); }); at(2, RT.eject, () => { root.updateMatrixWorld(true); S.sh.forEach((c, i) => { const o = out[oi++ % 4]; c.getWorldPosition(o.m.position); c.getWorldQuaternion(o.m.quaternion); o.v.set(0, 0, 1).applyQuaternion(o.m.quaternion).multiplyScalar(rnd(1.2, 1.6)); o.v.y += rnd(.5, .9); o.v.x += (i ? .5 : -.25) + rnd(-.1, .1); o.r.set(rnd(6, 15), rnd(-6, 6), rnd(-8, 8)); o.t = 0; o.m.visible = true; }); sfx.eject(); V[0] -= 1.2; }); at(3, RT.put, () => { sfx.click(.95); hs = [1, 1]; }); at(4, RT.shut + .055, () => { sfx.shut(); V[0] += 3.0; V[1] -= 1.0; V[2] += 1.0; });
        const a = ease(clamp((t - .06) / (RT.take - .08))), b = ease(clamp((t - RT.take + .04) / .14)), pu = 1 - ease(clamp((t - RT.take - .15) / (RT.put - RT.take - .15))), c = ease(clamp((t - RT.put - .03) / (RT.shut - RT.put + .04))); lh = mix(mix(mix(LH, LO, a), LB, b), LH, c); lh[2] -= pu * b * .040; lh[1] += pu * b * .030; pk = a * (1 - c); if (t >= SG_RL) U.rl = -1;
      }
      const b1 = RT.take + .10, hv = t >= b1 && t < RT.put ? 1 - ease(clamp((t - b1 - .05) / (RT.put - b1 - .05))) : 0; S.sh.forEach((g, i) => { g.visible = op > .02 && (t < RT.eject || t >= b1); g.position.set((i ? 1 : -1) * BX * (1 - hv * .35), 0, -.0225 + hv * .062); });
      S.bar.rotation.x = -.66 * op; S.lev.rotation.y = -.55 * Math.max(op, t >= 0 && t < RT.open ? clamp(t / .08) : 0); for (let i = 0; i < 2; i++) { S.ham[i].rotation.x += ((hs[i] ? .42 : -.02) - S.ham[i].rotation.x) * (hs[i] ? 1 - Math.exp(-dt * 20) : 1); } S.ring.rotation.x = -A[0] * 1.4 + W[3] * 2 - op * .4;
      set(hl, lh); handPose(hl, pk > .5 ? GP.P : GP.L); const v = mix(P, POSE.open, ld); root.position.set(v[0] + W[0] + A[3] * .04, v[1] + W[1] + A[0] * .030, v[2] + W[2] + A[1] * .8); root.lookAt(dir); root.rotateY(v[4] + W[4] + A[3]); root.rotateX(-v[3] - W[3] - A[0]); root.rotateZ(v[5] + W[5] + A[2]);
      f = Math.max(0, f - dt * 13); fl.visible = f > 0; if (f > 0) { const u = fl.material.uniforms; if (f > .7) u.seed.value = Math.random() * 90; u.u.value = 1 - f; }
    }
    for (const o of out) if (o.m.visible) { if ((o.t += dt) > .9) { o.m.visible = false; continue; } o.v.y -= 6 * dt; o.m.position.addScaledVector(o.v, dt); o.m.rotateX(o.r.x * dt); o.m.rotateY(o.r.y * dt); o.m.rotateZ(o.r.z * dt); }
  };
  /* 흑백 점묘로 옮겨도 쇠의 광과 나뭇결이 남도록 밝기를 맞춘다 */
  U.light = (m, w, h) => { for (const k of ['bar', 'iron', 'dark', 'plate', 'brass']) S.M[k].envMapIntensity = m; S.M.dark.color.setScalar(.34); S.M.wood.color.setScalar(w); S.M.wood.envMapIntensity = m * .4; S.M.hide.color.setScalar(h); S.M.hull.color.setScalar(.30); };
  U.warm = v => { root.visible = v; fl.visible = v; for (const o of out) o.m.visible = v; };
  return U;
}
