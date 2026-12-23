/* 풀려난 채무자(좀비)와 던전지기: 뼈대 자세를 식으로 계산해 움직인다. 모델은 tools/rig_tpose.py 로 뼈를 심은 것 (뼈의 기본 회전 = 0, 앞 = +z, 사람의 왼쪽 = +x) */
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { makeRagdoll } from './ragdoll.js';
const PI = Math.PI, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, rnd = (a, b) => a + Math.random() * (b - a);
/* ---------- 재질: 서 있는 자리의 횃불빛(색 + 방향)을 받는다 ---------- */
export function actorMat(o) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { ...(o.flat ? { FLAT: 1 } : {}), ...(o.gore ? { GORE: 1 } : {}) }, uniforms: { gone: { value: 0 }, neck: { value: V3(0, 9, 0) }, hb: { value: -1 }, wd: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, map: { value: o.map || null }, nor: { value: o.nor || null }, L: { value: new THREE.Color(0, 0, 0) }, D: { value: V3(0, 1, 0) }, fl: o.fl, fogC: { value: o.fogC }, tint: { value: new THREE.Color(...(o.tint || [1, 1, 1])) }, G: { value: new THREE.Vector4(o.gloss ?? .2, o.metal ?? 0, o.n ?? 1, 0) }, hurt: { value: 0 }, base: { value: 0 }, t: o.t },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vP, vN, vO; varying vec2 vU;
      #ifdef GORE
        uniform float hb; varying float vH;
      #endif
      void main(){ vU = uv; vO = position;
      #ifdef GORE
        vH = dot(skinWeight, vec4(1.) - step(vec4(.5), abs(skinIndex - vec4(hb))));
      #endif
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map, nor; uniform vec3 L, D, fogC, tint; uniform vec4 fl, G; uniform float hurt, base, t; varying vec3 vP, vN, vO; varying vec2 vU;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      #ifdef GORE
        uniform vec4 wd[8]; uniform float gone; uniform vec3 neck; varying float vH;
      #endif
      void main(){ float wet = 0.;
      #ifdef GORE
        float hy = vO.y - neck.y + (ns(vO * 34.) - .5) * .055 + (ns(vO * 90.) - .5) * .02; if (gone > .5 && vH > .25 && hy > 0.) discard;
      #endif
      vec3 Ng = normalize(vN) * (gl_FrontFacing ? 1. : -1.), N = Ng, V = normalize(cameraPosition - vP), al;
      #ifdef FLAT
        float v = ns(vO * 5.), wv = abs(ns(vO * 2.6 + 4.) - .5); al = tint * (.65 + .6 * v); al = mix(al, vec3(.30, .20, .13), smoothstep(.62, .85, ns(vO * 2.4)) * .35); al = mix(al, vec3(.05, .012, .05), 1. - smoothstep(0., .045, wv)) * vec3(1.);
      #else
        al = texture2D(map, vU).rgb * tint; vec2 nm = (texture2D(nor, vU).xy * 2. - 1.) * G.z; vec3 q0 = dFdx(vP), q1 = dFdy(vP); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 a = cross(q1, Ng), b = cross(Ng, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); N = normalize(T * im * nm.x + B * im * nm.y + Ng);
      #endif
      #ifdef GORE
        /* 맞은 자리: 가운데는 뚫린 구멍, 둘레는 찢긴 살, 바깥은 아래로 흘러내린 피 */
        float hole = 0., rim = 0.; for (int i = 0; i < 8; i++) { if (wd[i].w < .001) continue; vec3 q = vO - wd[i].xyz; float R = wd[i].w, nz = ns(vO * 38. + float(i) * 7.) - .5, n2 = ns(vec3(vO.x * 60., vO.y * 7., vO.z * 60.)) - .5, e = length(q); wet = max(wet, smoothstep(R * 3.4, R * 1.5, e + nz * R * 2.4)); if (q.y < 0.) wet = max(wet, smoothstep(R * 1.3, R * .5, length(q.xz) + n2 * R * 1.5) * smoothstep(-R * 9., -R * 3., q.y + nz * R * 4.)); rim = max(rim, smoothstep(R * .95, R * .5, e + nz * R * .8)); hole = max(hole, smoothstep(R * .48, R * .30, e + nz * R * .5)); }
        if (gone > .5) { float g = vO.y - neck.y + .17 + (ns(vec3(vO.x * 50., vO.y * 9., vO.z * 50.)) - .5) * .22; wet = max(wet, smoothstep(0., .09, g) * step(.02, vH + step(length(vO.xz - neck.xz), .16))); rim = max(rim, smoothstep(-.035, -.005, hy) * step(.2, vH)); if (!gl_FrontFacing && vH > .05) { rim = 1.; wet = 1.; } }
        al = mix(al, al * vec3(.34, .035, .03) + vec3(.040, .0016, .0014), wet * .93); al = mix(al, mix(vec3(.115, .008, .006), vec3(.26, .085, .05), ns(vO * 120.) * ns(vO * 40.)), rim); al = mix(al, vec3(.010, .001, .001), hole);
      #endif
        float dr = length(D); vec3 Dn = D / max(dr, 1e-3); float nl = dot(N, Dn), w = mix(.55, max(nl * .85 + .15, 0.), clamp(dr, 0., 1.)); vec3 li = L * (w * 1.25 + .10) + vec3(.020, .036, .039) * (.7 + .3 * N.y);
        float ft = clamp((vP.y - base) / .5, 0., 1.); li *= .55 + .45 * ft; vec3 f0 = mix(vec3(.6), al * 4., G.y); f0 = mix(f0, vec3(.55, .30, .28), wet * .8);
        #ifdef FLAT
          f0 = vec3(.10); li *= .55;
        #endif
        float sp = pow(max(dot(N, normalize(Dn + V)), 0.), mix(12., 90., max(G.x, wet * .75))) * mix(.12, 2.2, max(G.x, wet * .42)) * step(0., nl) * dr; float fr = pow(1. - max(dot(N, V), 0.), 3.5);
        vec3 col = al * li * (1. - G.y * .4) + L * f0 * sp * .5 + (L * .10 + vec3(.010, .030, .034)) * fr * (.25 + G.x);
        if (fl.w > .001) { vec3 d = fl.xyz - vP; float d2 = dot(d, d); d *= inversesqrt(d2); col += (al * max(dot(N, d), 0.) + f0 * pow(max(dot(N, normalize(d + V)), 0.), 40.) * G.x) * vec3(1., .66, .34) * fl.w / (d2 * 1.4 + 2.2); }
        col += vec3(.12, .008, .004) * hurt * (.12 + fr * .5); float z = length(cameraPosition - vP); col = mix(col, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(max(col, 0.), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/* ---------- 뼈대 계산기 ---------- */
const X = V3(1, 0, 0), QI = new THREE.Quaternion(), _a = V3(), _b = V3(), _c = V3(), _d = V3(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const PAR = { Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', LeftArm: 'Spine2', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', RightArm: 'Spine2', RightForeArm: 'RightArm', RightHand: 'RightForeArm', LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg', Cape1: 'Spine2', Cape2: 'Cape1', Cape3: 'Cape2' };
function makeRig(root) {
  const B = {}, R = { B, off: {}, Q: {}, P: {}, rest: {} }; root.traverse(o => { if (o.isBone) B[o.name] = o; }); for (const n in B) { R.off[n] = B[n].position.clone(); R.Q[n] = new THREE.Quaternion(); R.P[n] = V3(); R.rest[n] = V3(); }
  const names = ['Hips', ...Object.keys(PAR)].filter(n => B[n]); for (const n of names) { R.rest[n].copy(R.off[n]); if (PAR[n]) R.rest[n].add(R.rest[PAR[n]]); }
  R.hips = (x, y, z, rx = 0, ry = 0, rz = 0) => { R.Q.Hips.setFromEuler(_e.set(rx, ry, rz, 'YXZ')); R.P.Hips.copy(R.off.Hips).add(_a.set(x, y, z)); };
  const place = n => R.P[n].copy(R.off[n]).applyQuaternion(R.Q[PAR[n]]).add(R.P[PAR[n]]);
  R.loc = (n, x = 0, y = 0, z = 0) => { if (!B[n]) return; place(n); R.Q[n].copy(R.Q[PAR[n]]).multiply(_q.setFromEuler(_e.set(x, y, z, 'YXZ'))); };
  R.glob = (n, x = 0, y = 0, z = 0) => { place(n); R.Q[n].setFromEuler(_e.set(x, y, z, 'YXZ')); };
  const basis = (m, d, p) => { _c.copy(p).addScaledVector(d, -p.dot(d)).normalize(); _d.crossVectors(d, _c); return m.makeBasis(d, _c, _d); };
  const aim = (n, d, p, rd, rp) => R.Q[n].setFromRotationMatrix(basis(_m, d, p).multiply(basis(_m2, rd, rp).transpose()));
  const D1 = V3(), D2 = V3(), E = V3(), S1 = V3(), PO = V3();
  /* 두 마디: 끝이 T 에 닿게. pole = 무릎·팔꿈치가 나가는 쪽 */
  R.limb = (up, lo, en, T, pole, restPole) => { place(up); const a = R.off[lo].length(), b = R.off[en].length(); S1.copy(T).sub(R.P[up]); let d = S1.length() || 1e-4; S1.multiplyScalar(1 / d); d = clamp(d, Math.abs(a - b) + .02, (a + b) * .998); const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), s = Math.sqrt(1 - c * c); PO.copy(pole).addScaledVector(S1, -pole.dot(S1)).normalize();
    E.copy(R.P[up]).addScaledVector(S1, a * c).addScaledVector(PO, a * s); D1.copy(E).sub(R.P[up]).normalize(); D2.copy(R.P[up]).addScaledVector(S1, d).sub(E).normalize(); aim(up, D1, PO, _a.copy(R.off[lo]).normalize(), restPole); place(lo); aim(lo, D2, PO, _a.copy(R.off[en]).normalize(), restPole); place(en); };
  R.write = () => { B.Hips.position.copy(R.P.Hips); B.Hips.quaternion.copy(R.Q.Hips); for (const n of names) if (n !== 'Hips') B[n].quaternion.copy(R.Q[PAR[n]]).invert().multiply(R.Q[n]); };
  R.zero = () => { for (const n of names) B[n].quaternion.identity(); };
  return R;
}
const FWD = V3(0, 0, 1), BACK = V3(0, 0, -1), T1 = V3(), P1 = V3();
/* ---------- 채무자 걸음 ---------- */
export function poseDebtor(A, dt) {
  const R = A.R, k = A.k, t = A.t, ag = A.ag, sp = A.v / k, mv = clamp(A.v / .35, 0, 1), rn = clamp((A.v - 1.9) / 2.2, 0, 1), am = lerp(.15, .33, clamp(A.v / 1.9, 0, 1)) + rn * .20, duty = .62 - rn * .12; A.ph += dt * duty * sp / (2 * am) * .98; const L = A.seed, lim = A.limp, w = A.ph * 2 * PI;
  const hx = A.hit.x, hy = A.hit.y, gr = A.grab, dn = lerp(.028, .055, ag) + mv * .02, st = s => { const p = ((A.ph + (s ? .5 : 0)) % 1 + 1) % 1; return p < duty ? [lerp(am, -am, p / duty), 0, 1] : (q => [lerp(-am, am, sm(q)), Math.sin(q * PI), 0])((p - duty) / (1 - duty)); }, f = [st(0), st(1)], ls = lim > 0 ? 0 : 1, onL = f[ls][2] * mv;
  R.hips(Math.sin(w) * .028 * mv + Math.sin(t * .9 + L) * .008, -dn - onL * .035 + Math.cos(w * 2) * .010 * mv, -hx * .05 + gr * .05, .06 + ag * .05, Math.sin(w) * .10 * mv, -Math.sin(w) * .05 * mv + (ls ? -1 : 1) * onL * .05);
  const pit = lerp(.10, .17, ag) + gr * .06 + rn * .10, br = Math.sin(t * 1.7 + L) * .012; R.loc('Spine', pit * .7 - hx * .30, -Math.sin(w) * .06 * mv + hy * .25, Math.sin(w) * .05 * mv); R.loc('Spine1', pit - hx * .32 + br, hy * .3 + Math.sin(t * .6 + L) * .05, Math.sin(w + .5) * .05 * mv + Math.sin(t * .8 + L * 2) * .035); R.loc('Spine2', pit * .8 - hx * .25 + br, hy * .3 - Math.sin(w) * .06 * mv, 0);
  const tw = Math.max(0, Math.sin(t * 2.3 + L * 3) - .93) * 4, jaw = gr * Math.sin(t * 17) * .09; R.loc('Neck', -pit * .55 + hx * .15, A.look * .5, Math.sin(t * .7 + L) * .08); R.loc('Head', -pit * .75 - hx * .35 + lerp(.22, -.08, ag) + jaw - gr * .46, A.look * .5 + Math.sin(t * 13) * tw * .5, (lim > 0 ? .20 : -.20) * (1 - ag * .5) + tw * .4 + Math.sin(t * 9) * gr * .16);
  for (const s of [0, 1]) { const n = s ? 'Right' : 'Left', x = s ? -1 : 1, F = f[s], bad = s === ls, an = R.rest[n + 'Foot'], lift = F[1] * (bad ? .018 : .075) * mv, zf = lerp(s === 0 ? .05 : -.06, F[0], mv) + R.P.Hips.z - hx * .10 * (s ? 1 : .3); T1.set(an.x + x * .012 + (bad ? x * .02 : 0), an.y + lift + (F[2] ? 0 : (bad ? .012 : .02) * mv), an.z + zf); P1.set(x * (bad ? .45 : .12), 0, 1); R.limb(n + 'UpLeg', n + 'Leg', n + 'Foot', T1, P1, FWD);
    R.glob(n + 'Foot', (F[2] ? 0 : (bad ? .30 : .16) * Math.sin(F[1] * 1.5) * 1.2 * mv) + (F[2] && F[0] < -am * .5 ? .18 * mv * (-F[0] / am - .5) * 2 : 0), x * (bad ? .62 : .10), 0);
    /* 팔: 어슬렁일 때는 늘어져 흔들리고, 쫓을 때는 앞으로 뻗어 허우적댄다 */
    const S = R.P[n + 'Arm'], one = s === (L > 3 ? 0 : 1) ? 1 : 0; const sh = _b.copy(R.off[n + 'Arm']).applyQuaternion(R.Q.Spine2).add(R.P.Spine2), hang = [sh.x + x * .075, sh.y - .48, sh.z + .06 + Math.sin(w + (s ? 0 : PI)) * .10 * mv + Math.sin(t * 1.1 + s * 2 + L) * .02];
    const cl = Math.sin(t * (3.1 + one * .8) + s * 2.4 + L), reach = [sh.x - x * (.02 + gr * .03) + Math.sin(t * 2.2 + s) * .03, sh.y - lerp(.22, .02, one) + cl * .055 - gr * .02, sh.z + lerp(.36, .46, one) + Math.sin(t * 2.7 + s * 3) * .035 - gr * .10], K = clamp(ag * 1.1 - .05, 0, 1) * (1 - clamp(hx * .6, 0, .7)), fl = A.shove;
    T1.set(lerp(hang[0], reach[0], K) + x * hx * .12 + x * fl * .30, lerp(hang[1], reach[1], K) + hx * .10 + fl * .28, lerp(hang[2], reach[2], K) - fl * .05); P1.set(x * lerp(.35, .8, K), -lerp(.1, .75, K), -lerp(1, .15, K)); R.limb(n + 'Arm', n + 'ForeArm', n + 'Hand', T1, P1, BACK); R.loc(n + 'Hand', Math.sin(t * 3.7 + s) * .15 * K, x * (.1 + .15 * K), -x * lerp(.15, .42 + cl * .3, K) + x * gr * .5); }
  R.write();
}
/* ---------- 기어오는 놈: 엎드려 두 팔로 몸을 끌고, 다리는 질질 끌린다 ---------- */
export function poseCrawl(A, dt) {
  const R = A.R, t = A.t, gr = A.grab, L = A.seed, hx = A.hit.x, hy = A.hit.y, mv = clamp(A.v / .3, 0, 1), fl = A.shove; A.ph += dt * .6 * A.v / A.k / .42; const w = A.ph * 2 * PI, up = Math.max(gr, fl * .8), y0 = lerp(.135, .34, up), hz = lerp(-.52, -.34, up);
  R.hips(Math.sin(w) * .03 * mv, A.foot + y0 - R.off.Hips.y, hz, lerp(1.50, .86, up) - hx * .16, Math.sin(w) * .16 * mv, Math.sin(w) * .12 * mv); const br = Math.sin(t * 2.1 + L) * .02;
  R.loc('Spine', -.10 - hx * .15, 0, -Math.sin(w) * .12 * mv + hy * .2); R.loc('Spine1', -.17 + br - hx * .2, 0, -Math.sin(w) * .10 * mv); R.loc('Spine2', -.16 + br - hx * .15, 0, hy * .2); const tw = Math.max(0, Math.sin(t * 2.3 + L * 3) - .9) * 3;
  R.loc('Neck', -.34 + gr * .1, A.look * .4, Math.sin(t * .9 + L) * .12); R.loc('Head', -.42 + gr * Math.sin(t * 17) * .09 - gr * .12, A.look * .4 + Math.sin(t * 13) * tw * .4, .24 * A.limp + tw * .3);
  for (const s of [0, 1]) { const n = s ? 'Right' : 'Left', x = s ? -1 : 1, p = ((A.ph + s * .5) % 1 + 1) % 1, on = p < .6, u = on ? p / .6 : (p - .6) / .4, z = on ? lerp(.36, -.04, u) : lerp(-.04, .36, sm(u)), ly = on ? 0 : Math.sin(u * PI) * .13, sh = _b.copy(R.off[n + 'Arm']).applyQuaternion(R.Q.Spine2).add(R.P.Spine2), idle = Math.sin(t * 1.3 + s * 2) * .02;
    T1.set(lerp(sh.x + x * .10, sh.x - x * .03 + x * fl * .3, up), lerp(A.foot + .045 + ly * mv, sh.y + .10 + Math.sin(t * 5 + s * 2) * .03, up), lerp(sh.z + lerp(s ? .30 : .16, z, mv) + idle, sh.z + .40 - fl * .15, up)); P1.set(x * .9, lerp(.55, -.3, up), -.35); R.limb(n + 'Arm', n + 'ForeArm', n + 'Hand', T1, P1, BACK); R.loc(n + 'Hand', -.5 * (1 - up) + Math.sin(t * 6 + s) * .15, 0, 0);
    const bad = s === (A.limp > 0 ? 0 : 1), an = R.rest[n + 'Foot'], dr = Math.sin(w + s * PI) * .05 * mv; T1.set(an.x + x * (bad ? .16 : .03) - Math.sin(w) * .05 * mv, A.foot + .075, hz - (bad ? .60 : .78) + dr); P1.set(x * (bad ? 1 : .25), -.35, .1); R.limb(n + 'UpLeg', n + 'Leg', n + 'Foot', T1, P1, FWD); R.glob(n + 'Foot', 2.0, x * (bad ? .6 : .2), 0); }
  R.write();
}
/* ---------- 죽은 척: 쓰러진 자세를 외워 두었다가 누워 있고, 일어날 때 그 자세에서 선 자세로 넘어온다 ---------- */
export function keepLie(A) { A.lie = { p: A.B.Hips.position.clone(), q: {} }; for (const n in A.B) A.lie.q[n] = A.B[n].quaternion.clone(); }
export function poseLie(A, up) {
  const j = A.lie; if (up > 0) { const h = sm(up * 1.15 - .15), e = sm(up * 1.5), f = Math.sin(clamp(up, 0, 1) * PI); A.B.Hips.position.lerp(j.p, 1 - h); for (const n in A.B) { const b = A.B[n], k = n === 'Head' || n === 'Neck' ? e : n === 'Hips' ? h : sm(up * 1.3 - .1); b.quaternion.slerp(j.q[n], 1 - k); if (n === 'Head') b.rotateZ(Math.sin(A.t * 31) * .16 * f); if (n === 'Spine1') b.rotateX(f * .28); if (/Leg$/.test(n)) b.rotateX(n.includes('UpLeg') ? -f * .7 : f * 1.0); } return; }
  A.B.Hips.position.copy(j.p); for (const n in A.B) A.B[n].quaternion.copy(j.q[n]); const tw = Math.max(0, Math.sin(A.t * .9 + A.seed) - .985) * 12; A.B.RightHand.rotateX(Math.sin(A.t * 34) * tw); }
/* ---------- 던전지기: 큰 칼을 바닥에 짚고 서 있다 ---------- */
export function poseKeeper(A) {
  const R = A.R, t = A.t, b = Math.sin(t * 1.1), g = sm(A.give || 0), nod = A.nod || 0; R.hips(.012 + Math.sin(t * .4) * .004, -.012 + b * .002, 0, 0, -.05, 0); R.loc('Spine', .02 + g * .05); R.loc('Spine1', -.03 + b * .010 + g * .06, .03); R.loc('Spine2', -.02 + b * .012 + g * .05, .02); R.loc('Neck', .02 + g * .10, clamp(A.look, -.9, .9) * .45); R.loc('Head', .04 + g * .18 + nod * .30, clamp(A.look, -.9, .9) * .5);
  for (const [n, x, z, y] of [['Left', 1, .07, .22], ['Right', -1, -.03, .14]]) { const an = R.rest[n + 'Foot']; T1.set(an.x + x * .035, an.y, an.z + z); P1.set(x * .15, 0, 1); R.limb(n + 'UpLeg', n + 'Leg', n + 'Foot', T1, P1, FWD); R.glob(n + 'Foot', 0, x * y, 0); }
  const th = .275; T1.set(-.34, .445 + b * .003, .20); P1.set(-1, -.55, -.35); R.limb('RightArm', 'RightForeArm', 'RightHand', T1, P1, BACK); R.Q.RightHand.setFromEuler(_e.set(-th, .42, .02, 'XYZ'));
  const sh = _b.copy(R.off.LeftArm).applyQuaternion(R.Q.Spine2).add(R.P.Spine2); T1.set(lerp(sh.x + .13, .16, g), lerp(sh.y - .47, .20, g), lerp(sh.z + .05, .44, g)); P1.set(lerp(.5, .9, g), -.4 * g, -1); R.limb('LeftArm', 'LeftForeArm', 'LeftHand', T1, P1, BACK); R.loc('LeftHand', g * 2.6, 0, -.12 * (1 - g));
  R.loc('Cape1', .02 + Math.sin(t * .8) * .012, 0, 0); R.loc('Cape2', .03 + Math.sin(t * .8 - .7) * .025, 0, Math.sin(t * .55) * .02); R.loc('Cape3', .05 + Math.sin(t * .8 - 1.4) * .05, 0, Math.sin(t * .55 - .8) * .035); R.write();
}
/* ---------- 몸 하나 ---------- */
export function makeActor(glb, kind, mat, height) {
  const g = new THREE.Group(), inner = new THREE.Group(), src = skClone(glb.scene), A = { g, kind, mat, t: rnd(0, 50), look: 0 }; src.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; A.mesh = o; } }); inner.add(src); g.add(inner); src.updateMatrixWorld(true);
  A.mesh.geometry.computeBoundingBox(); const bb = A.mesh.geometry.boundingBox, foot = A.foot = bb.min.y, k = A.k = height / (bb.max.y - bb.min.y); inner.scale.setScalar(k); inner.position.y = -foot * k; A.R = makeRig(src); A.B = A.R.B;
  const G2 = new THREE.Quaternion(), R2 = new THREE.Quaternion(), P2 = new THREE.Quaternion(), T2 = new THREE.Quaternion(), rotQ = (b, ql) => { g.getWorldQuaternion(G2); R2.copy(G2).multiply(ql).multiply(T2.copy(G2).invert()); b.parent.getWorldQuaternion(P2); b.quaternion.premultiply(P2).premultiply(R2).premultiply(T2.copy(P2).invert()).normalize(); b.updateMatrixWorld(true); };
  A.rag = makeRagdoll({ g, B: A.B, rotQ, onThud: (w, at) => A.onThud && A.onThud(w, at) }); g.updateMatrixWorld(true); A.rag.init();
  A.fall = dt => { A.R.zero(); A.rag.restore(); g.updateMatrixWorld(true); A.rag.update(dt); A.rag.apply(); };
  return A;
}
export function texturesOf(glb, onTex) {          // 원본 재질의 그림을 그대로 쓴다
  let m = null; glb.scene.traverse(o => { if (o.isMesh && !m) m = o.material; }); for (const t of [m.map, m.normalMap]) { t.anisotropy = 8; } return { map: m.map, nor: m.normalMap };
}
/* ---------- 심장 ---------- */
export function heartGeo() {
  const g = new THREE.SphereGeometry(1, 40, 30), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const d = y < 0 ? 1 - .42 * Math.pow(-y, 1.4) : 1 - .10 * y; let r = 1 + .10 * Math.sin(x * 3.1 + y * 2) + .05 * Math.sin(z * 7 + x * 4) + .03 * Math.sin(y * 13 + x * 9); const gr = Math.abs(x * .8 + y * .35 - .12 + z * .15); if (z > -.2) r -= .10 * Math.exp(-gr * gr * 60); P.setXYZ(i, x * d * r * .80 - (y < 0 ? y * .24 : 0), y * r * 1.06, z * d * r * .72); }
  const parts = [g], tube = (pts, r) => parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), 18, r, 10)); tube([[.05, .7, 0], [.08, 1.15, -.02], [.0, 1.5, -.05], [-.35, 1.55, -.12], [-.5, 1.25, -.2]], .20); tube([[-.25, .7, .18], [-.18, 1.1, .20], [.18, 1.32, .10], [.55, 1.38, -.05]], .155); tube([[-.52, .5, -.1], [-.58, .95, -.1], [-.55, 1.42, -.08]], .135); tube([[.45, .55, -.2], [.8, .75, -.25], [1.0, .82, -.3]], .10); tube([[.42, .45, -.3], [.78, .5, -.38], [.95, .46, -.45]], .09);
  const cor = (pts, r) => tube(pts, r); cor([[.1, .72, .52], [.02, .3, .70], [-.02, -.2, .66], [.1, -.7, .42]], .035); cor([[.03, .25, .70], [.3, .0, .66], [.45, -.3, .46]], .024); cor([[0, .1, .71], [-.3, -.1, .60], [-.34, -.45, .42]], .022);
  const p = [], n = [], u = [], I = []; for (const q of parts) { q.computeVertexNormals(); const b = p.length / 3; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); u.push(...q.attributes.uv.array); for (const i of q.index.array) I.push(b + i); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); o.setIndex(I); return o;
}
