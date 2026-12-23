/* 던전의 쌍둥이: 종을 잘못 울리면 나타난다. 뼈대도 색도 없는 모델이라, 뼈와 살결·머리칼·책·널판 색을 여기서 입힌다. 앞 = +z, 원래 키 1.91 */
import * as THREE from 'three';
import { VT } from './vfx.js';
const PI = Math.PI, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, ss = (a, b, v) => sm((v - a) / (b - a)), rnd = (a, b) => a + Math.random() * (b - a);
/* 뼈: [이름, 부모, 자리]. L = 모델의 왼쪽 화면(-x), R = +x */
const BONES = [['Hips', '', [0, -.08, -.04]], ['Spine', 'Hips', [0, .10, -.05]], ['Chest', 'Spine', [0, .32, -.06]],
  ['NeckL', 'Chest', [-.03, .60, -.07]], ['HeadL', 'NeckL', [-.105, .735, -.04]], ['NeckR', 'Chest', [.055, .60, -.07]], ['HeadR', 'NeckR', [.145, .725, -.03]],
  ['ArmL', 'Chest', [-.225, .545, -.06]], ['ForeL', 'ArmL', [-.285, .165, -.05]], ['HandL', 'ForeL', [-.345, -.115, .03]], ['ArmR', 'Chest', [.235, .545, -.06]], ['ForeR', 'ArmR', [.295, .155, -.05]], ['HandR', 'ForeR', [.355, -.135, .03]],
  ['LegL', 'Hips', [-.095, -.20, -.02]], ['ShinL', 'LegL', [-.10, -.445, .02]], ['FootL', 'ShinL', [-.10, -.84, -.11]], ['LegR', 'Hips', [.10, -.20, -.02]], ['ShinR', 'LegR', [.10, -.445, .02]], ['FootR', 'ShinR', [.10, -.84, -.11]]];
const IX = Object.fromEntries(BONES.map((b, i) => [b[0], i])), MIDX = .015, h1 = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
/* 팔과 몸통이 갈리는 x (높이마다) */
const AXY = [-.46, -.1, .0, .06, .10, .14, .18, .24, .38, .42, .58], AXL = [.235, .245, .25, .247, .237, .215, .198, .185, .19, .19, .20], AXR = [.235, .26, .262, .25, .245, .232, .226, .226, .22, .224, .225];
const armX = (y, r) => { const T = r ? AXR : AXL; let i = 0; while (i < 9 && y > AXY[i + 1]) i++; return lerp(T[i], T[i + 1], clamp((y - AXY[i]) / (AXY[i + 1] - AXY[i]), 0, 1)); };
const COL = { skin: [.30, .285, .25], hair: [.035, .028, .026], wood: [.105, .062, .036], paper: [.33, .27, .175], cloth: [.10, .072, .055] }, BOOK = [[.115, .020, .016], [.030, .048, .036], [.030, .032, .058], [.105, .066, .026], [.075, .036, .024], [.052, .020, .030]];
export function twinGeo(src) {
  const g = src.clone(), P = g.attributes.position, N = g.attributes.normal, n = P.count, I = g.index.array, par = new Int32Array(n).map((_, i) => i), f = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let i = 0; i < I.length; i += 3) { par[f(I[i])] = f(I[i + 1]); par[f(I[i + 1])] = f(I[i + 2]); }
  const isl = new Map(); for (let i = 0; i < n; i++) { const k = f(i); let q = isl.get(k); if (!q) isl.set(k, q = { n: 0, x: 0, y: 0, z: 0, nz: 0, ny: 0 }); q.n++; q.x += P.getX(i); q.y += P.getY(i); q.z += P.getZ(i); q.nz += N.getZ(i); q.ny += N.getY(i); } { const a = V3(), b = V3(), c = V3(); for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]); c.fromBufferAttribute(P, I[i + 2]); const e = Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)), q = isl.get(f(I[i])); q.ar = (q.ar || 0) + b.sub(a).cross(c.sub(a)).length() / 2; q.le = Math.max(q.le || 0, e); } }
  for (const q of isl.values()) for (const k of ['x', 'y', 'z', 'nz', 'ny']) q[k] /= q.n;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), C = new Float32Array(n * 3), M = new Float32Array(n);      // M: 0 = 살 · 1 = 머리칼 · 2 = 나무 · 3 = 책 · 음수 = 오른쪽 머리(부서질 때 숨긴다)
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x), s = x > MIDX ? 'R' : 'L', q = isl.get(f(i)), W = [], add = (b, w) => { if (w > .001) W.push([IX[b], w]); };
    const arm = y > -.46 && ax > armX(y, x > 0) && y < .60, hair = y > .585 && ax > .165;
    if (hair || y > .60) { const h = hair ? 1 : ss(.655, .755, y), nk = ss(.575, .68, y); add('Head' + s, h); add('Neck' + s, (1 - h) * nk); add('Chest', (1 - h) * (1 - nk)); }
    else if (arm) { const a = y > .43 ? ss(armX(y, x > 0) - .01, armX(y, x > 0) + .035, ax) : 1, fo = ss(.215, .10, y), hd = ss(-.07, -.15, y); add('Chest', 1 - a); add('Arm' + s, a * (1 - fo)); add('Fore' + s, a * fo * (1 - hd)); add('Hand' + s, a * fo * hd); }
    else if (y > -.12) { const c = ss(.12, .34, y), h = ss(.06, -.10, y); add('Chest', c); add('Hips', (1 - c) * h); add('Spine', (1 - c) * (1 - h)); }
    else { const l = ss(-.14, -.40, y) * ss(.0, .06, ax), sh = ss(-.40, -.49, y), ft = ss(-.80, -.87, y); add('Hips', 1 - l); add('Leg' + s, l * (1 - sh)); add('Shin' + s, l * sh * (1 - ft)); add('Foot' + s, l * sh * ft); }
    let t = 0; W.sort((a, b) => b[1] - a[1]); W.length = Math.min(4, W.length); for (const w of W) t += w[1]; W.forEach((w, k) => { si[i * 4 + k] = w[0]; sw[i * 4 + k] = w[1] / t; });
    /* 색 */
    const r = h1(q.x, q.y, q.z), qx = Math.abs(q.x); let c = COL.skin, m = 0, k = 1;
    if (q.y > .625 || q.y > .57 && qx > .235 && q.ar / q.le < .1) { const [fx, fy] = q.x > MIDX ? [.168, .765] : [-.160, .785], d = ((q.x - fx) / .078) ** 2 + ((q.y - fy) / .108) ** 2, face = d < 1 && q.z > -.045 && q.ar / q.le > .13, neck = q.y < .735 && Math.abs(q.x - (q.x > MIDX ? lerp(.06, .125, ss(.6, .72, q.y)) : lerp(-.03, -.09, ss(.6, .72, q.y)))) < .062; if (!face && !neck) { c = COL.hair; m = 1; k = .6 + r; } }
    else if (qx > armX(q.y, q.x > 0) - .004 && q.y > -.46) { }
    else if (q.y < -.40 && !(q.z > .06 && q.y > -.44)) { }
    else if (q.z < -.02 || qx > .148 || q.y > .515 || Math.abs(q.x - .012) < .030 && q.y > .15 && q.z > .07) { c = COL.wood; m = 2; k = .55 + .8 * r; if (q.y < -.2) { c = COL.cloth; k = .6 + .7 * r; } if (q.y > .53 && Math.abs(q.x) < .13 && q.z > -.12) { c = COL.skin; m = 0; k = 1; } }
    else { m = 3; const cx = Math.floor(q.x / (q.y > .17 ? .027 : .075)), cy = Math.floor(q.y / (q.y > .17 ? .16 : .062)); c = BOOK[(h1(cx, cy, 3) * 6) | 0]; k = .75 + .6 * r; if (r > .80) { c = COL.paper; k = .55 + .5 * h1(q.y, q.x, 1); } }
    for (let e = 0; e < 3; e++) C[i * 3 + e] = c[e] * k; M[i] = m;
  }
  const J = []; for (let i = 0; i < I.length; i += 3) { const v = [I[i], I[i + 1], I[i + 2]], q = isl.get(f(v[0])), yy = v.map(k => P.getY(k)), mx = Math.max(...yy), av = w => v.map(k => { let t = 0; for (let e = 0; e < 4; e++) if (w.includes(si[k * 4 + e])) t += sw[k * 4 + e]; return t; });
    const hd = av([IX.HeadL, IX.HeadR]); if (v.some(k => M[k] === 1) || Math.max(...hd) > .75) { continue; }
    if (v.some(k => M[k] >= 2) && mx > .64) continue;
    if (v.every(k => M[k] === 0) && Math.max(...av([IX.NeckL, IX.NeckR])) > .55 && mx > .60) continue;
    if (mx < .40) { const ar = av([IX.ArmL, IX.ForeL, IX.HandL, IX.ArmR, IX.ForeR, IX.HandR]); if (Math.max(...ar) > .5 && Math.min(...ar) < .5) continue; }
    J.push(...v); }
  g.setIndex(J);
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('col', new THREE.BufferAttribute(C, 3)); g.setAttribute('kind', new THREE.BufferAttribute(M, 1)); g.deleteAttribute('tangent'); return g;
}
/* 얼굴: 게임 속 사람 모델의 머리를 목에서 잘라 쓴다 (원래 자리 그대로, 목 아래로 갈수록 오므려 가는 목에 꽂는다) */
export function headGeo(src) {
  const P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv, I = src.index.array, mp = new Map(), p = [], n = [], u = [], J = [], ok = i => { const x = Math.abs(P.getX(i)), y = P.getY(i), z = P.getZ(i); return y > .695 && y < .846 && x < .088 && (y < .745 || z > -.035) && !(y < .745 && (x > .060 || z < -.085)); };
  for (const mir of [1, -1]) { mp.clear(); for (let i = 0; i < I.length; i += 3) if (ok(I[i]) && ok(I[i + 1]) && ok(I[i + 2]) && Math.min(P.getX(I[i]), P.getX(I[i + 1]), P.getX(I[i + 2])) < 0) for (let e = 0; e < 3; e++) { const k = I[i + (mir > 0 ? e : 2 - e)]; let q = mp.get(k); if (q === undefined) { q = p.length / 3; mp.set(k, q); let x = Math.min(0, P.getX(k)) * mir, y = P.getY(k), z = P.getZ(k); const s = lerp(1, .70, ss(.735, .695, y)); if (z < .035) { x *= s; z = -.03 + (z + .03) * s; } p.push(x, y, z); n.push((P.getX(k) > -.0004 ? 0 : N.getX(k)) * mir, N.getY(k), N.getZ(k)); u.push(U.getX(k), U.getY(k)); } J.push(q); } }
  const face = p.length / 3, base = face, NU = 48, NV = 18, se = v => Math.sign(v) * Math.pow(Math.abs(v), .86); for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const a = i / NU * 2 * PI, t = j / NV, r = Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), .5), f = Math.cos(a); p.push(se(Math.sin(a)) * .070 * r, .836 + t * .086, (f > 0 ? se(f) * .0805 : se(f) * .098) * r - .002); n.push(0, 0, 0); u.push(-1, t); if (i < NU && j < NV) { const k = base + j * (NU + 1) + i; J.push(k, k + 1, k + NU + 2, k, k + NU + 2, k + NU + 1); } }
  { const a = V3(), b = V3(), c = V3(), A = p, S = new Float32Array(p.length); for (let i = 0; i < J.length; i += 3) if (J[i] >= base) { a.fromArray(A, J[i] * 3); b.fromArray(A, J[i + 1] * 3).sub(a); c.fromArray(A, J[i + 2] * 3).sub(a); b.cross(c); for (let e = 0; e < 3; e++) { const k = J[i + e] * 3; S[k] += b.x; S[k + 1] += b.y; S[k + 2] += b.z; } } for (let k = base * 3; k < p.length; k += 3) { a.fromArray(S, k).normalize(); if (a.dot(b.set(p[k], p[k + 1] - .84, p[k + 2])) < 0) a.negate(); n[k] = a.x; n[k + 1] = a.y; n[k + 2] = a.z; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(J); return g;
}
/* 어깨까지 내려오는 곱슬머리: 가르마에서 갈라져 얼굴 옆으로 흘러내리는 머리 다발들 */
export function hairGeo() {
  let sd = 77; const R = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * (sd / 2147483647); }, p = [], n = [], u = [], c = [], J = [], T = 26, W = 4;
  for (let i = 0; i < 420; i++) { const s = i % 2 ? 1 : -1, lay = (i / 420) < .4 ? 0 : 1, f = Math.pow(R(0, 1), .85), front = f < .13, ph = lerp(.70, PI - .02, f), ox = lay * .006 + R(0, .005), len = front ? R(.16, .24) : R(.20, .29), wv = R(.006, .0125) * (1 + lay * .3), fr = R(6.5, 9.5), p0 = R(0, 6.28), w0 = R(.0045, .0095), tone = R(.72, 1.18), out = R(.0, .022), zP = lerp(.066, -.075, Math.min(1, f * 1.15)) + R(-.008, .008), P = [];
    const sx = Math.sin(ph), cz = Math.cos(ph), rx = .082 + ox, rf = .070 + ox, rb = .104 + ox;
    for (let k = 0; k <= T; k++) { const t = k / T, a = Math.min(1, t / .34), d = Math.max(0, (t - .34) / .66); let x, y, z; const q = a * PI / 2, hx = s * sx * rx, hz = cz > 0 ? cz * rf * 1.05 : cz * rb; x = lerp(.006, hx, Math.sin(q)); z = lerp(zP, hz, Math.sin(q)); y = lerp(.848, .929 + ox * .8, Math.pow(Math.cos(q), .72)); if (d > 0) { y = .848 - d * len; const g = d * (1 - d * .35); x = hx * (1 + .10 * g) + s * out * g; z = hz + (cz > 0 ? -.012 : -.006) * g; }
      const am = wv * sm((t - .30) / .4) * (1 + d * .9), th = p0 + t * fr * 2.1; x += Math.sin(th) * am * (Math.abs(cz) > .7 ? 1 : .55); z += Math.cos(th) * am; y += Math.sin(th * 1.3) * am * .25; P.push(V3(x, y, z)); }
    const b0 = p.length / 3; for (let k = 0; k <= T; k++) { const t = k / T, D = P[Math.min(T, k + 1)].clone().sub(P[Math.max(0, k - 1)]).normalize(), O = V3(P[k].x, (P[k].y - .85) * (P[k].y > .85 ? 1 : 0), P[k].z + .012).normalize(), S = D.clone().cross(O).normalize(), M = S.clone().cross(D).normalize(), w = w0 * (.55 + .45 * sm(t / .15)) * (1 - .72 * sm((t - .72) / .28)); for (let e = 0; e <= W; e++) { const q = e / W * 2 - 1, v = P[k].clone().addScaledVector(S, q * w).addScaledVector(M, (1 - q * q) * w * .55), N = M.clone().addScaledVector(S, q * .85).normalize(); p.push(v.x, v.y, v.z); n.push(N.x, N.y, N.z); u.push(e / W + i * 3, t); c.push(tone, lay, D.y); if (e < W && k < T) { const g = b0 + k * (W + 1) + e; J.push(g, g + 1, g + W + 2, g, g + W + 2, g + W + 1); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('col', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(J); return g;
}
/* 재질: 던전의 횃불빛을 받는 몸 + 얼굴에 그려지는 눈구멍과 찢어진 웃음 */
export function twinMat(o) {
  const U = { L: { value: new THREE.Color(0, 0, 0) }, D: { value: V3(0, 1, 0) }, fl: o.fl, fogC: { value: o.fogC }, hurt: { value: 0 }, base: { value: 0 }, grin: { value: 0 }, eye: { value: 0 }, gone: { value: new THREE.Vector2(0, 0) }, op: { value: 1 }, t: VT };
  const NO = `float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
  const LIT = `vec2 nm = texture2D(nor, vU).xy * 2. - 1.; vec3 q0 = dFdx(vP), q1 = dFdy(vP); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 a = cross(q1, Ng), b = cross(Ng, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); vec3 N = normalize(T * im * nm.x + B * im * nm.y + Ng);
        float dr = length(D); vec3 Dn = D / max(dr, 1e-3); float nl = dot(N, Dn), w = mix(.55, max(nl * .85 + .15, 0.), clamp(dr, 0., 1.)); vec3 li = L * (w * 1.9 + .20) + vec3(.060, .082, .088) * (.7 + .3 * N.y); li *= .6 + .4 * clamp((vP.y - base) / .5, 0., 1.);
        float fr = pow(1. - max(dot(N, V), 0.), 3.5), sp = pow(max(dot(N, normalize(Dn + V)), 0.), mix(12., 70., gl)) * gl * step(0., nl) * dr; vec3 cl = al * li + L * (.35 * sp + .10 * fr) + vec3(.040, .080, .095) * fr;
        if (fl.w > .001) { vec3 d = fl.xyz - vP; float d2 = dot(d, d); d *= inversesqrt(d2); cl += al * max(dot(N, d), 0.) * vec3(1., .66, .34) * fl.w / (d2 * 1.4 + 2.2); }
        cl += emi + vec3(.16, .010, .004) * hurt * (.3 + fr); float z = length(cameraPosition - vP); cl = mix(cl, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(max(cl, 0.), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;
  const body = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, nor: { value: o.nor }, wood: { value: o.wood || null } }, defines: o.wood ? { WOOD: 1 } : {},
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute vec3 col; attribute float kind; varying vec3 vP, vN, vO, vC; varying vec2 vU; varying float vK; void main(){ vU = uv; vO = position; vC = col; vK = kind;
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D nor, wood; uniform vec3 L, D, fogC; uniform vec4 fl; uniform vec2 gone; uniform float hurt, base, t, grin, eye, op; varying vec3 vP, vN, vO, vC; varying vec2 vU; varying float vK; ${NO}
      void main(){
        float sd = vO.x > .015 ? 1. : 0., up = vO.y, gn = mix(gone.x, gone.y, sd); vec3 emi = vec3(0.); float n1 = ns(vO * 38.), n2 = ns(vO * 9.);
        if (vK > .5 && vK < 1.5 && gn > .5) discard; if (op < 1. && ns(vO * 24. + 7.) > op * 1.1) discard;
        vec3 Ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), al = vC; float gl = .15;
        if (vK < .5) { al *= .84 + .28 * n2; float ve = abs(ns(vO * vec3(22., 9., 22.) + 4.) - .5); al = mix(al, al * vec3(.62, .60, .78), (1. - smoothstep(0., .045, ve)) * .45); al *= mix(1., .16, smoothstep(-.16, -.40, up) * step(.2, abs(vO.x))); al *= mix(1., .35, smoothstep(-.80, -.95, up)); al = mix(al, vec3(.10, .008, .007), smoothstep(.668, .690, up + (n1 - .5) * .012) * gn); gl = .30; }
        else if (vK < 1.5) { al *= .8 + .5 * ns(vO * vec3(120., 8., 120.)); gl = .5; }
        else if (vK < 2.5) {
          #ifdef WOOD
            vec3 bn = abs(normalize(cross(dFdx(vO), dFdy(vO)))); vec2 wu = bn.z > .5 ? vO.xy : bn.x > .5 ? vO.zy : vO.xz; al = texture2D(wood, wu.yx * vec2(1.6, 1.6)).rgb * dot(vC, vec3(5.2)) * vec3(1., .86, .74);
          #else
            al *= .7 + .6 * ns(vO * vec3(16., 90., 16.));
          #endif
          gl = .22; }
        else { float pg = step(.35, dot(vC, vec3(.40))); al *= mix(.9 + .2 * n1, 1. - .30 * step(.6, fract(vO.y * 210.)), pg); gl = mix(.24, .06, pg); }
        ${LIT}
      }` });
  /* 얼굴: 평소에는 말끔하고, 웃으면 턱이 떨어지며 귀까지 찢어진다 */
  const head = sd => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, nor: { value: o.fnor }, map: { value: o.fmap } },
    vertexShader: `uniform float grin; varying vec3 vP, vN, vO; varying vec2 vU; void main(){ vU = uv; vO = position; vec3 p = position; float g = smoothstep(.2, 1., grin), f = smoothstep(.02, .06, p.z) * smoothstep(.068, .040, abs(p.x)), my = .7535 + p.x * p.x * 7. * g; float j = smoothstep(my + .002, my - .010, p.y); p.y -= g * f * (j * .026 * (1. - smoothstep(.0, .062, abs(p.x)) * .7)); p.z -= g * f * j * .006; p.y += g * f * smoothstep(my + .002, my + .02, p.y) * smoothstep(.80, .775, p.y) * .004;
      vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; float fb = smoothstep(.832, .843, position.y) * smoothstep(.0, .03, position.z); vec3 nn = mix(normal, normalize(vec3(position.x / .0052, max(0., position.y - .84) / .0074, position.z / .0062)), fb); vN = normalize(mat3(modelMatrix) * nn); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D nor, map; uniform vec3 L, D, fogC; uniform vec4 fl; uniform float hurt, base, t, grin, eye, op; varying vec3 vP, vN, vO; varying vec2 vU; ${NO}
      void main(){ if (op < 1. && ns(vO * 24. + 7.) > op * 1.1) discard; vec3 emi = vec3(0.), Ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), tx = vU.x < -.5 ? vec3(.80, .66, .47) : texture2D(map, vU).rgb; tx = mix(tx, vec3(.80, .66, .47), smoothstep(.8405, .8445, vO.y) * step(.0, vO.z)); tx = mix(tx, vec3(.045, .028, .016), smoothstep(.878, .906, vO.y + vO.x * vO.x * 6. + (ns(vec3(vO.x * 900., vO.y * 60., 2.)) - .5) * .016) * step(vU.x, -.5)); float g = smoothstep(.2, 1., grin), front = smoothstep(.03, .05, vO.z), lum = dot(tx, vec3(.35, .5, .15)), sk = smoothstep(.10, .28, lum), n1 = ns(vO * 60.);
        vec3 al = mix(tx * .75, vec3(lum) * vec3(.52, .50, .455) + tx * vec3(.06, .04, .03), sk); float gl = mix(.40, .30, sk);      // 핏기 없는 살결
        for (int k = 0; k < 2; k++) { vec2 e = vO.xy - vec2(k == 0 ? -.0308 : .0308, .8180); float r = length(e * vec2(.8, 1.3)); al *= 1. - .75 * g * smoothstep(.019, .006, r) * front; emi += (vec3(6., .55, .2) * smoothstep(.0042, .0020, length(e)) * eye + vec3(26., 1.6, .5) * smoothstep(.0085, .0015, length(e)) * smoothstep(.6, 1., eye)) * front; }
        for (int k = 0; k < 2; k++) { vec2 e = vO.xy - vec2(k == 0 ? -.0308 : .0308, .8180); float r = length(e), ir = smoothstep(.0052, .0044, r) * front * step(-.0036, e.y) * step(e.y, .0040), pu = smoothstep(.0021, .0016, r); al = mix(al, mix(vec3(.20, .33, .46) * (.55 + .6 * smoothstep(.0018, .0045, r)) * (.8 + .4 * ns(vec3(atan(e.y, e.x) * 9., r * 300., 1.))), vec3(.008), pu), ir * .92 * (1. - g * .7)); gl = mix(gl, .9, ir); }
        al = mix(al, vec3(.30, .15, .135), (1. - g) * .5 * front * smoothstep(1., .7, length((vO.xy - vec2(0., .7525)) / vec2(.0235, .0075))));
        float mw = .050, q = vO.x / mw, my = .7535 + vO.x * vO.x * 7. * g, d = vO.y - my, op2 = .0085 * sqrt(max(0., 1. - q * q)) * g, m = smoothstep(.0008, -.0008, abs(d) - op2) * step(abs(q), 1.) * front * step(.01, g);
        al = mix(al, vec3(.16, .014, .012), smoothstep(.006, 0., abs(d) - op2) * step(abs(q), 1.03) * front * g * .75);
        if (m > 0.) { float x = q * 13. + sign(d) * .25, tf = abs(fract(x) - .5) * 2., v = abs(d) / max(op2, 1e-4), len = .52 + .16 * h3(vec3(floor(x), sign(d), 3.)), tooth = smoothstep(1. - len - .05, 1. - len + .05, v - pow(tf, 4.) * .35); al = mix(al, mix(vec3(.035, .003, .003), vec3(.62, .55, .42) * (.55 + .45 * (1. - pow(tf, 3.))), tooth), m); gl = mix(gl, .6, m); }
        ${LIT.replace('.xy * 2. - 1.;', '.xy * 2. - 1.; nm *= 1. - smoothstep(.832, .842, vO.y);')}
      }` });
  /* 뿌리는 어둡고 끝으로 갈수록 밝은 금발 */
  const hair = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U },
    vertexShader: `attribute vec3 col; varying vec3 vP, vN, vO, vC, vD; varying vec2 vU; uniform float t; void main(){ vU = uv; vO = position; vC = col; vec3 p = position; float h = smoothstep(.3, 1., uv.y); p.x += sin(t * 1.7 + position.y * 22. + position.z * 9.) * .0028 * h; p.z += sin(t * 1.3 + position.y * 17.) * .0024 * h; vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vD = normalize(mat3(modelMatrix) * vec3(position.x * .4, -1., 0.)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 L, D, fogC; uniform vec4 fl; uniform float hurt, op; varying vec3 vP, vN, vO, vC, vD; varying vec2 vU; ${NO}
      void main(){ float x = fract(vU.x), id = floor(vU.x), s1 = ns(vec3(vU.x * 26., vU.y * 2.2, 3.)), s2 = ns(vec3(vU.x * 70., vU.y * 3.5, 9.)); float edge = min(x, 1. - x) * 2.; if (edge < s1 * (.18 + .75 * smoothstep(.70, 1., vU.y)) - .10) discard; if (op < 1. && ns(vO * 24. + 7.) > op * 1.1) discard;
        vec3 al = mix(vec3(.030, .018, .011), vec3(.225, .150, .080), smoothstep(.10, .62, vU.y + (s1 - .5) * .22)); al = mix(al, vec3(.40, .325, .215), smoothstep(.50, 1., vU.y) * .8); al *= vC.x * (.55 + .75 * s2) * mix(.45, 1., smoothstep(.0, .5, edge)) * mix(.62, 1., vC.y);
        vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP); float dr = length(D); vec3 Dn = D / max(dr, 1e-3); float w = mix(.55, max(dot(N, Dn) * .75 + .25, 0.), clamp(dr, 0., 1.)); vec3 H = normalize(Dn + V), Tn = normalize(vD + N * (s1 - .5) * .5); float th = dot(Tn, H), sp = pow(max(0., 1. - th * th), 34.) * dr;
        vec3 cl = al * (L * (w * 1.9 + .2) + vec3(.060, .080, .086)) + L * sp * (.03 + al * .45) + vec3(.012, .030, .036) * pow(1. - abs(dot(N, V)), 4.) * .5; if (fl.w > .001) { vec3 d = fl.xyz - vP; float d2 = dot(d, d); d *= inversesqrt(d2); cl += al * max(dot(N, d), 0.) * vec3(1., .66, .34) * fl.w / (d2 * 1.4 + 2.2); }
        cl += vec3(.10, .006, .003) * hurt; float z = length(cameraPosition - vP); cl = mix(cl, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(max(cl, 0.), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  body.heads = [head(0), head(1)]; body.hair = hair(); return body;
}
/* 매끈한 목 두 개 */
function neckGeo(rest) {
  const p = [], u = [], c = [], kd = [], si = [], sw = [], J = [], NU = 28, NV = 16;
  for (const n of ['L', 'R']) { const h = rest['Head' + n], a = V3(h.x * .62 + .004, .545, -.068), b = V3(h.x, h.y + .012, h.z - .003), o = p.length / 3;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const t = j / NV, q = i / NU * 2 * PI, e = sm(t), rr = lerp(.084, .0425, Math.pow(t, .55)), f = Math.cos(q), l = Math.sin(q), cord = Math.exp(-Math.pow((Math.abs(l) - lerp(.12, .72, t)) / .16, 2)) * (f > 0 ? .0055 : 0) * Math.sin(PI * Math.min(1, t * 1.1)), adam = Math.exp(-Math.pow((t - .62) / .10, 2) - Math.pow(l / .22, 2)) * (f > 0 ? .006 : 0), r = rr + cord + adam;
      p.push(lerp(a.x, b.x, e) + l * r * lerp(1.12, 1, t), lerp(a.y, b.y, t), lerp(a.z, b.z, e) + f * r * lerp(.80, 1, t)); u.push(.5, .5); c.push(.30, .285, .25); kd.push(0); const wh = ss(.62, 1, t), wc = 1 - ss(0, .45, t); si.push(IX.Chest, IX['Neck' + n], IX['Head' + n], 0); sw.push(wc, Math.max(0, 1 - wc - wh), wh, 0); if (i < NU && j < NV) { const k = o + j * (NU + 1) + i; J.push(k, k + 1, k + NU + 2, k, k + NU + 2, k + NU + 1); } } }
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', p, 3); F('uv', u, 2); F('col', c, 3); F('kind', kd, 1); F('skinWeight', sw, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setIndex(J); g.computeVertexNormals(); return g;
}
export function makeTwin(src, mat, height, fg, hg) {
  const geo = src.isTwin || (src.isTwin = twinGeo(src)), B = {}, rest = {}, list = BONES.map(([n, p, at]) => { const b = new THREE.Bone(); b.name = n; B[n] = b; rest[n] = V3(...at); b.position.copy(rest[n]); if (p) { b.position.sub(rest[p]); B[p].add(b); } return b; });
  const m = new THREE.SkinnedMesh(geo, mat), g = new THREE.Group(), k = height / 1.91; m.frustumCulled = false; m.add(B.Hips); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list), new THREE.Matrix4()); m.scale.setScalar(k); m.position.y = .958 * k; g.add(m); g.visible = false;
  const nk = new THREE.SkinnedMesh(src.neck || (src.neck = neckGeo(rest)), mat); nk.frustumCulled = false; m.add(nk); nk.bind(m.skeleton, new THREE.Matrix4());
  const heads = ['HeadL', 'HeadR'].map((n, i) => { const h = new THREE.Mesh(fg, mat.heads[i]); h.frustumCulled = false; h.scale.setScalar(1.06); h.position.set(0, -.722, .025).multiplyScalar(1.06); const l = new THREE.Mesh(hg, mat.hair); l.frustumCulled = false; h.add(l); if (i) l.scale.x = -1; B[n].add(h); return h; });
  return { g, m, B, heads, k, mat, rest, hip0: B.Hips.position.clone(), t: 0, ph: 0, laugh: 0, face: 0, thr: 0, side: 1, look: 0, pit: 0, hx: 0, hv: 0, grog: 0, dead: 0, gone: [0, 0], mv: 0 };
}
/* 자세: laugh 웃음 · face 서로 마주 봄 · thr 던지기(0→1) · grog 비틀 · dead 무너짐 · hx 맞은 반동 */
export function poseTwin(A, dt) {
  const { B } = A, t = A.t += dt, L = A.laugh, sh = Math.sin(t * 34) * L, sl = Math.sin(t * 1.3), F = sm(A.face), G = A.grog, D = sm(A.dead), R = (b, x, y, z) => B[b].rotation.set(x, y, z, 'YXZ'), w = A.ph * 2 * PI, mv = A.mv, tw = Math.max(0, Math.sin(t * 2.1 + Math.sin(t * 5)) - .9) * 6;
  A.hv += (-120 * A.hx - 13 * A.hv) * dt; A.hx += A.hv * dt; const hx = clamp(A.hx, -.5, .9), thr = A.thr, wind = thr > 0 ? sm(thr / .55) * (1 - sm((thr - .55) / .16)) : 0, rel = thr > .5 ? sm((thr - .55) / .16) * (1 - sm((thr - .74) / .26)) : 0;
  B.Hips.position.copy(A.hip0); B.Hips.position.y += -Math.abs(Math.sin(w)) * .015 * mv - G * .05 - D * .56 + sh * .004; B.Hips.position.x += Math.sin(w) * .018 * mv + Math.sin(t * 3.1) * .02 * G; R('Hips', D * .35 + G * .10, 0, Math.sin(w) * .05 * mv + Math.sin(t * 3.1) * .08 * G);
  R('Spine', .06 + L * -.10 - hx * .3 + G * .28 + D * .55 - wind * .10 + rel * .18 + Math.sin(t * 1.1) * .015, (wind * .35 - rel * .45) * A.side, sl * .03 + sh * .02); R('Chest', .05 + L * -.14 - hx * .35 + G * .25 + D * .5 - wind * .12 + rel * .22 + sh * .03, (wind * .35 - rel * .45) * A.side + sl * .03, sl * .035);
  for (const s of [-1, 1]) { const n = s < 0 ? 'L' : 'R', q = s * 1.7, idle = 1 - Math.max(F, L * .5), lk = clamp(A.look, -.9, .9);
    /* 고개: 평소에는 따로 까딱거리고, 웃을 때는 뒤로 꺾이고, 마주 볼 때는 서로에게 돌아간다 */
    R('Neck' + n, lerp(Math.sin(t * .9 + q) * .08 + .04 - L * .22, .02, F) - hx * .2 + G * (.35 + Math.sin(t * 4 + q) * .12) + D * .5, lerp(lk * .45, -s * .46, F), lerp(Math.sin(t * .7 + q) * .10 - s * L * .12, -s * .16, F) + sh * .05 * s);
    R('Head' + n, lerp(-A.pit * .8 + .10 + Math.sin(t * 1.3 + q) * .07 - L * .30, .06, F) + Math.sin(t * 31 + q) * .10 * L + G * (.3 + Math.sin(t * 5 + q) * .2) + D * .4, lerp(lk * .55 - s * .22 + Math.sin(t * .8 + q) * .12, -s * .86, F), lerp(Math.sin(t * .55 + q * 2) * .22 + tw * .10 * s, 0, F) + Math.sin(t * 27 + q) * .10 * L + Math.sin(t * 40) * .02 * F);
    const me = A.side === s ? 1 : 0, wd = wind * me, rl = rel * me, up = L * .35 + F * .55;
    R('Arm' + n, -.12 - Math.sin(w + (s > 0 ? PI : 0)) * .18 * mv + wd * .9 - rl * 2.0 - up * .5 + Math.sin(t * .9 + q) * .05 - G * .3 + D * .2 + sh * .05, s * rl * -.3, s * (.03 + wd * 1.0 + rl * .35 + up * .55 + Math.sin(t * 1.1 + q) * .03 + hx * .2));
    R('Fore' + n, -.25 - wd * 1.7 - rl * .15 - up * 1.0 - Math.sin(t * 1.4 + q) * .06 - G * .1, 0, s * up * .35); R('Hand' + n, -.1 + wd * .7 - rl * .5 + Math.sin(t * 2.2 + q) * .12 - up * .5, 0, 0);
    const st = Math.sin(w + (s > 0 ? PI : 0)), li = Math.max(0, Math.cos(w + (s > 0 ? PI : 0))); R('Leg' + n, -st * .32 * mv - li * .25 * mv - D * 1.25 - G * .12, 0, s * .02); R('Shin' + n, li * .55 * mv + D * 1.75 + G * .20, 0, 0); R('Foot' + n, -li * .15 * mv - D * .3 - G * .1, 0, 0); }
  const U = A.mat.uniforms; U.grin.value += (clamp(L * 1.2 + F * .75 + .12, 0, 1) - U.grin.value) * Math.min(1, dt * 10); U.eye.value += ((F > .1 ? 1 : L > .2 ? .5 : 0) * (1 - G * .9) * (1 - D) - U.eye.value) * Math.min(1, dt * 8); U.hurt.value = Math.max(0, U.hurt.value - dt * 5); U.gone.value.set(A.gone[0], A.gone[1]); A.heads.forEach((h, i) => { h.visible = !A.gone[i]; });
}
