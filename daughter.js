/* 호숫가 기사의 딸: 대검기사 뒤 왕좌에 앉아 있다. 던전에서는 던전 불빛을, 호숫가에서는 그곳의 햇빛을 받는다.
   같은 재질과 자세 계산으로 심장 방의 사슬에 묶인 아버지도 만든다. 모델은 +z 를 본다. 1 = 1m */
import * as THREE from 'three';
import { DEITY, isLine } from './deity.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { HEART, OFF, DEEP, dgFloor } from './dungeon.js';
import { maneStd, maneDg } from './mane.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const THRONE = { x: 13 + OFF.r08[0], y: 2.33 - DEEP, z: -40.6 + OFF.r08[1], seat: .42, arm: .74 };
const a = V3(), b = V3(), c = V3(), d = V3(), e = V3(), f = V3(), D1 = V3(), PO = V3(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), QB = new THREE.Quaternion(), UP = V3(0, 1, 0), RX = V3(1, 0, 0), FZ = V3(0, 0, 1);

/* 던전 불빛을 받는 재질. map = 색, em = 빛나는 곳(눈), mr = 거칠기·쇠 */
function dgMat(o) {
  return new THREE.ShaderMaterial({ side: o.cut ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(o.cut ? { CUT: 1 } : {}), ...(o.em ? { EM: 1 } : {}), ...(o.mr ? { MR: 1 } : {}), ...(o.vc ? { VC: 1 } : {}) }, vertexColors: !!o.vc,
    uniforms: { map: { value: o.map }, em: { value: o.em || null }, mr: { value: o.mr || null }, tint: { value: new THREE.Color(...(o.tint || [1, 1, 1])) }, ro: { value: o.ro ?? .8 }, fl: o.fl, fogC: { value: o.fogC }, ...o.lit },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vP, vN; varying vec2 vU;
      #ifdef VC
        varying vec3 vC;
      #endif
      void main(){ vU = uv;
      #ifdef VC
        vC = color.rgb;
      #endif
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map, em, mr; uniform vec3 L, D, L2, D2, fogC, tint; uniform vec4 fl; uniform float ro, eye; varying vec3 vP, vN; varying vec2 vU;
      #ifdef VC
        varying vec3 vC;
      #endif
      vec3 one(vec3 al, vec3 f0, vec3 N, vec3 V, vec3 l, vec3 c, float r, float mt){ float nl = dot(N, l), w = max(nl * .8 + .2, 0.); w *= w * .35 + .65; vec3 H = normalize(l + V); float p = mix(140., 8., r), s = pow(max(dot(N, H), 0.), p) * (p + 6.) / 26. * step(0., nl); return c * (al * (1. - mt * .72) * w + (f0 + (1. - f0) * pow(1. - max(dot(V, H), 0.), 5.)) * s); }
      void main(){
      #ifdef VC
        vec4 tx = vec4(vC, 1.);
      #else
        vec4 tx = texture2D(map, vU);
      #endif
      #ifdef CUT
        if (tx.a < .5) discard;
      #endif
        vec3 al = tx.rgb * tint, N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP); float r = ro, mt = 0.;
      #ifdef MR
        vec4 q = texture2D(mr, vU); r = clamp(q.g, .18, 1.); mt = q.b;
      #endif
        vec3 f0 = mix(vec3(.04), al, mt); float dr = length(D);
        vec3 col = one(al, f0, N, V, D / max(dr, 1e-3), L * 1.15 * mix(.6, 1., clamp(dr, 0., 1.)), r, mt) + one(al, f0, N, V, normalize(D2), L2, r, mt);
        vec3 amb = vec3(.026, .042, .046) * (.75 + .35 * N.y) + L * .12; col += al * amb + f0 * mt * (L * .5 + vec3(.05, .09, .10)) * (.5 + .5 * reflect(-V, N).y) * (1. - r * .7);
        col += (L * .10 + vec3(.012, .034, .040)) * pow(1. - max(dot(N, V), 0.), 4.) * .8;
        if (fl.w > .001) { vec3 k = fl.xyz - vP; float d2 = dot(k, k); col += one(al, f0, N, V, k * inversesqrt(d2), vec3(1., .66, .34) * fl.w / (d2 * 1.4 + 2.2), r, mt); }
      #ifdef EM
        col += texture2D(em, vU).rgb * vec3(1., 1.04, 1.08) * eye;
      #endif
        float z = length(cameraPosition - vP); col = mix(col, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(max(col, 0.), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/* 몸 하나: 뼈를 이름으로 찾고, 세계 좌표에서 돌리고, 손발을 자리에 갖다 댄다 */
const MIX = { Hips: 'Hips', Spine: 'Spine', Chest: 'Chest', Neck: 'Neck', Head: 'Head' };
export function body(glb, name) {
  const g = new THREE.Group(), m = skClone(glb.scene), B = {}, all = [], meshes = []; g.add(m);
  m.traverse(o => { if (o.isBone) { all.push(o); const n = name(o.name); if (n && !B[n]) B[n] = o; } if (o.isMesh) { o.frustumCulled = false; meshes.push(o); } });
  const base = new Map(); const S = { g, m, B, meshes, all };
  S.mixer = new THREE.AnimationMixer(m); S.wp = (n, o) => o.setFromMatrixPosition(B[n].matrixWorld);
  S.tick = dt => { for (const [o, q] of base) o.quaternion.copy(q.q), o.position.copy(q.p); S.mixer.update(dt); for (const o of all) { let q = base.get(o); if (!q) base.set(o, q = { q: new THREE.Quaternion(), p: V3() }); q.q.copy(o.quaternion); q.p.copy(o.position); } g.updateMatrixWorld(true); };
  S.rot = (bn, q) => { const o = B[bn]; if (!o) return; o.parent.getWorldQuaternion(QP); o.getWorldQuaternion(QB); o.quaternion.copy(QP.invert().multiply(QB.premultiply(q))).normalize(); o.updateWorldMatrix(false, true); };
  S.turn = (bn, ax, an) => S.rot(bn, Q.setFromAxisAngle(ax, an));
  S.aim = (bn, ch, dir) => { S.wp(bn, a); S.wp(ch, b); S.rot(bn, Q.setFromUnitVectors(b.sub(a).normalize(), c.copy(dir).normalize())); };
  S.limb = (up, lo, en, T, pole) => { S.wp(up, a); S.wp(lo, b); S.wp(en, c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c); D1.copy(T).sub(a); let L = D1.length() || 1e-4; D1.multiplyScalar(1 / L); L = clamp(L, Math.abs(l1 - l2) + .02, (l1 + l2) * .995); const co = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), si = Math.sqrt(1 - co * co); PO.copy(pole).addScaledVector(D1, -pole.dot(D1)).normalize(); const E = d.copy(a).addScaledVector(D1, l1 * co).addScaledVector(PO, l1 * si), end = e.copy(a).addScaledVector(D1, L); S.rot(up, Q.setFromUnitVectors(f.copy(b).sub(a).normalize(), b.copy(E).sub(a).normalize())); S.wp(lo, a); S.wp(en, b); S.rot(lo, Q.setFromUnitVectors(b.sub(a).normalize(), c.copy(end).sub(a).normalize())); };
  S.hips = p => { const o = B.Hips; o.parent.worldToLocal(a.copy(p)); o.position.copy(a); o.updateWorldMatrix(false, true); };
  S.look = (yaw, pit, k = .5) => { for (const n of ['Neck', 'Head']) { S.turn(n, UP, yaw * (n === 'Head' ? 1 - k : k)); d.copy(RX).applyAxisAngle(UP, g.rotation.y + yaw); S.turn(n, d, pit * .5); } };
  return S;
}
const lit = () => ({ L: { value: new THREE.Color(0, 0, 0) }, D: { value: V3(0, 1, 0) }, L2: { value: new THREE.Color(0, 0, 0) }, D2: { value: V3(0, .4, 1) }, eye: { value: 1 } });

/* world = 'dungeon' 이면 던전 재질, 아니면 원래 재질 그대로 */
export function makeDaughter(glb, base) {
  const S = body(glb, n => n), H = 1.80, k = H / 1.769; S.m.scale.setScalar(k); S.U = lit(); S.t = 0; S.lk = 0; S.lp = 0; S.vk = 0; S.vp = 0; S.act = {};
  for (const n of glb.animations) S.act[n.name] = S.mixer.clipAction(n);
  for (const o of S.meshes) { const s = o.material, cut = /Cloth|Lining/.test(s.name); if (/Hair/.test(s.name)) { o.material = base ? maneDg(base, S.U) : maneStd(); o.castShadow = o.receiveShadow = !base; continue; } for (const t of [s.map, s.emissiveMap, s.roughnessMap]) if (t) { t.anisotropy = 8; t.needsUpdate = true; }
    if (base) o.material = dgMat({ ...base, lit: S.U, cut, map: s.map, em: cut ? null : s.emissiveMap, mr: cut ? null : s.roughnessMap, tint: cut ? [1.25, 1.12, 1.12] : [1, 1, 1], ro: .85 }); else { const q = o.material = s.clone(); o.castShadow = true; o.receiveShadow = true; if (cut) { q.alphaTest = .5; q.side = THREE.DoubleSide; q.color.setScalar(cut && /Cloth/.test(s.name) ? 2.2 : 1.6); } else { q.envMapIntensity = .6; q.emissiveIntensity = 1.1; q.metalness = .22; q.color.setScalar(2.1); q.onBeforeCompile = h => { h.fragmentShader = h.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .10 * (.4 + .6 * max(dot(normal, normalize(vViewPosition)), 0.));'); }; } } }
  S.play = (n, fd = .3) => { if (S.cur === n) return; const p = S.act[S.cur], q = S.act[n]; q.reset().play(); if (p) { q.crossFadeFrom(p, fd); } S.cur = n; }; S.play('Idle', 0);
  /* 왕좌: 한쪽으로 기대앉아 다리를 꼬고 턱을 괸 채 내려다본다 */
  const T = THRONE, p = V3(), q = V3(), pole = V3(), H0 = new THREE.Quaternion(), HQ = new THREE.Quaternion(); S.g.updateMatrixWorld(true); S.B.Head.getWorldQuaternion(H0).invert();
  const face = o => { S.B.Head.getWorldQuaternion(HQ).multiply(H0); return o.set(0, 0, 1).applyQuaternion(HQ); };      // 얼굴이 지금 보는 방향
  S.face = face;
  S.sit = (dt, eye, talk = 0) => {
    S.t += dt; S.g.position.set(T.x, T.y, T.z); S.g.rotation.set(0, 0, 0); S.tick(dt); const br = Math.sin(S.t * 1.25), X = T.x, sy = T.y + T.seat;
    S.hips(p.set(X + .045, sy + .135, T.z + .26)); S.turn('Hips', RX, -.20); S.turn('Hips', UP, -.07); S.turn('Spine', FZ, .10); S.turn('Spine', RX, .05); S.turn('Chest', FZ, .07); S.turn('Chest', RX, .09 + br * .006); S.turn('Chest', UP, .06);
    // 디딘 다리(왼쪽) · 꼰 다리(오른쪽)
    S.limb('LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', p.set(X + .17, T.y + .10, T.z + .86), pole.set(.10, .8, 1)); S.foot('Left', .10, 0);
    S.aim('RightUpperLeg', 'RightLowerLeg', p.set(.36, .19, .92)); S.aim('RightLowerLeg', 'RightFoot', p.set(.30, -.86, .42 + Math.sin(S.t * .9) * .025)); S.foot('Right', .28, -.42);
    // 팔걸이에 괸 팔 (오른손이 턱으로) · 늘어뜨린 팔
    S.aim('Head', 'Head', UP); S.wp('Head', p); p.y += .07; const dx = eye ? eye.x - p.x : 0, dz = eye ? eye.z - p.z : 5, dy = eye ? eye.y - p.y : 0, yw = clamp(Math.atan2(dx, dz), -.85, .85), pt = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -.25, .45); { const w = lerp(1.35, 3.2, talk), h = Math.min(dt, .05); S.vk += ((yw - S.lk) * w * w - S.vk * 2 * w) * h; S.vp += ((pt - S.lp) * w * w - S.vp * 2 * w) * h; S.lk += S.vk * h; S.lp += S.vp * h; }      // 천천히 따라온다
    S.turn('Neck', FZ, -.05); S.turn('Head', FZ, -.02 - .03 * talk); S.look(S.lk, S.lp, .4);
    // 눈이 정확히 상대를 향하도록 남은 차이를 고개로 맞춘다
    face(p); q.set(Math.sin(S.lk) * Math.cos(S.lp), -Math.sin(S.lp), Math.cos(S.lk) * Math.cos(S.lp)); S.rot('Head', Q.setFromUnitVectors(p, q));
    S.wp('Head', p); q.set(-.150, -.115, .040).applyAxisAngle(UP, S.lk).add(p); S.limb('RightUpperArm', 'RightLowerArm', 'RightHand', q, pole.set(-.75, -1, .1)); S.wp('RightHand', a); S.aim('RightHand', 'RightFingers1', p.set(.10, .98, .12).applyAxisAngle(UP, S.lk)); for (const n of ['RightFingers1', 'RightFingers2']) S.curl(n, 'Right', .95);
    S.limb('LeftUpperArm', 'LeftLowerArm', 'LeftHand', p.set(X + .50, T.y + T.arm + .07, T.z + .47), pole.set(.9, -.35, -.5)); S.aim('LeftHand', 'LeftFingers1', p.set(.05, -.34, .94)); S.aim('LeftFingers1', 'LeftFingers2', p.set(0, -.85, .5));
    // 망토는 등 뒤로 떨어져 왕좌 옆으로 흐른다
    for (const [s, x] of [['C', 0], ['L', .16], ['R', -.16]]) for (let i = 1; i < 4; i++) if (S.B['Cape' + s + i]) S.aim('Cape' + s + i, 'Cape' + s + (i + 1), p.set(x * (i < 2 ? .6 : 1.6), -1, i < 2 ? -.02 : .05));
  };
  S.foot = (s, pit, yaw) => { S.aim(s + 'Foot', s + 'Toes', p.set(Math.sin(yaw) * -1, -.32 - pit, Math.cos(yaw)).applyAxisAngle(UP, S.g.rotation.y)); };
  S.curl = (n, s, k) => { S.wp(s + 'Hand', a); d.set(1, 0, 0).applyAxisAngle(UP, S.lk); S.turn(n, d, -k * .7); };
  /* 서 있기 · 걷기. 걸음은 클립을 쓰지 않고 움직인 거리로 만든다: 두 발을 한 줄 위에 놓고, 앞다리를 곧게 뻗어 뒤꿈치부터 딛고,
     디딘 쪽으로 골반을 실었다가 뒤꿈치를 높이 들며 민다. 등은 곧고 머리는 흔들리지 않으며, 팔은 몸 가까이서 가볍게 흔들린다 */
  const W = { ph: 0, v: 0, on: false, x: 0, z: 0, n: 0, rest: null }, hp = V3(), fz = V3(), rx = V3(), A0 = V3(), A1 = V3(), c0 = V3(), TAU = Math.PI * 2;
  S.gait = W; S.onStep = null;
  const L2W = (o, x, y, z) => o.set(0, 0, 0).addScaledVector(rx, x).addScaledVector(fz, z).setY(y).add(S.g.position);
  S.stand = (dt, x, y, z, ry, name = 'Idle', yaw = 0, pit = 0) => {
    S.t += dt; S.play('Idle', 0); const jump = Math.hypot(x - W.x, z - W.z); if (dt > 0) { const v = jump > .5 ? 0 : jump / dt; W.v += (v - W.v) * (jump > .5 ? 1 : 1 - Math.exp(-dt * 9)); } W.x = x; W.z = z;
    S.g.position.set(x, y, z); S.g.rotation.set(0, ry, 0); S.tick(dt); const w = sm(W.v / .55); if (w < .004) { W.on = false; if (yaw || pit) S.look(yaw, pit, .35); return; }
    fz.set(Math.sin(ry), 0, Math.cos(ry)); rx.set(Math.cos(ry), 0, -Math.sin(ry));
    if (!W.rest) { W.rest = {}; for (const s of ['Left', 'Right']) { S.wp(s + 'Foot', a); S.wp(s + 'Toes', b); const q = W.rest[s] = { h: a.y - y, l: Math.hypot(b.x - a.x, b.z - a.z), d: a.y - b.y }; q.r = Math.hypot(q.l, q.d); q.a = Math.atan2(q.d, q.l); S.wp(s + 'UpperLeg', A0); S.wp(s + 'LowerLeg', A1); q.L = A0.distanceTo(A1) + A1.distanceTo(a); q.hy = A0.y; } W.up = W.rest.Left.h + W.rest.Left.L * .990 - (W.rest.Left.hy - y); }
    if (!W.on) { W.on = true; W.ph = .5; }      // 왼발부터 내딛는다
    const st = .67 * Math.sqrt(clamp(W.v / 1.05, .25, 1.6)), p0 = W.ph; W.ph += (jump > .5 ? 0 : jump) / (2 * st); if (Math.floor(W.ph * 2) !== Math.floor(p0 * 2)) { W.n++; S.onStep && S.onStep(w); }
    const c = TAU * W.ph, side = Math.cos(c - TAU * .30), tw = Math.cos(c);      // side: +1 = 왼발에 온몸을 실음 · tw: +1 = 왼발이 맨 앞
    // 골반: 디딘 쪽으로 실리고, 뜬 쪽이 살짝 내려가고, 앞발 쪽이 앞으로 나간다
    S.wp('Hips', hp); hp.addScaledVector(rx, (.030 * side) * w).addScaledVector(fz, .012 * w); hp.y += (W.up - .012 + .016 * Math.cos(2 * (c - TAU * .30))) * w;      // 디딘 다리가 곧게 펴지는 높이
    S.hips(hp);
    S.turn('Hips', UP, -.17 * tw * w); S.turn('Hips', fz, -.105 * side * w);
    S.turn('Spine', fz, .085 * side * w); S.turn('Spine', UP, .15 * tw * w); S.turn('Spine', rx, -.035 * w); S.turn('Chest', fz, .055 * side * w); S.turn('Chest', UP, .13 * tw * w); S.turn('Chest', rx, -.045 * w);
    S.turn('Neck', UP, -.07 * tw * w); S.turn('Neck', fz, -.022 * side * w); S.turn('Head', UP, -.04 * tw * w); S.turn('Head', fz, -.013 * side * w); S.turn('Neck', rx, .05 * w); S.turn('Head', rx, .03 * w);
    for (const [s, k] of [['Left', 1], ['Right', -1]]) {
      const R = W.rest[s], u = ((W.ph + (k > 0 ? 0 : .5)) % 1 + 1) % 1, ST = .60; let zf, pt, lift = 0, out = 0;      // zf = 발볼 자리(골반 기준 앞뒤) · pt = 발끝을 내린 각
      if (u < ST) { const q = u / ST; zf = lerp(.60, -.60, q) * st * 2 * ST / 1.2; pt = u < .11 ? lerp(-.36, 0, sm(u / .11)) : u > .33 ? .98 * Math.pow((u - .33) / (ST - .33), 1.55) : 0; }
      else { const q = (u - ST) / (1 - ST), e = q * q * (3 - 2 * q) * .75 + q * .25; zf = lerp(-.60, .60, e) * st * 2 * ST / 1.2; pt = q < .55 ? lerp(.98, .10, sm(q / .55)) : lerp(.10, -.36, sm((q - .55) / .45)); lift = .055 * Math.sin(Math.PI * Math.min(1, q * 1.12)); out = .022 * Math.sin(Math.PI * q); }
      // 뒤꿈치로 딛을 땐 뒤꿈치가, 밀 땐 발끝이 바닥에 붙어 있다
      const an = R.a + pt, toeY = R.h - R.d + lift + Math.max(0, -pt) * R.l * .92, xb = k * (.030 + out), zb = zf + R.l * .5 + .055, az = zb - Math.cos(an) * R.r, ay = toeY + Math.sin(an) * R.r;
      S.wp(s + 'Foot', A0); L2W(A1, xb, ay, az); A0.lerp(A1, w); S.limb(s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', A0, pole.set(0, 0, 0).addScaledVector(fz, 1).addScaledVector(rx, k * .04)); p.set(0, -Math.sin(an), 0).addScaledVector(fz, Math.cos(an)).addScaledVector(rx, k * .07 * Math.cos(an)); S.wp(s + 'Foot', a); S.wp(s + 'Toes', b); b.sub(a).normalize(); p.lerp(b, 1 - w); S.aim(s + 'Foot', s + 'Toes', q.copy(p));
      // 팔: 반대쪽 다리와 엇갈려 가볍게. 앞으로 나올 때만 팔꿈치가 굽고, 손목은 힘을 뺀다
      const sw = -k * Math.cos(c - .25), fw = sw * .30 - .07, el = .16 + .34 * Math.max(0, sw); S.wp(s + 'UpperArm', a); S.wp(s + 'LowerArm', b); b.sub(a).normalize(); p.set(0, -Math.cos(fw), 0).addScaledVector(fz, Math.sin(fw)).addScaledVector(rx, k * .17); p.normalize().lerp(b, 1 - w); S.aim(s + 'UpperArm', s + 'LowerArm', q.copy(p));
      S.wp(s + 'LowerArm', a); S.wp(s + 'Hand', b); b.sub(a).normalize(); p.set(0, -Math.cos(fw + el), 0).addScaledVector(fz, Math.sin(fw + el)).addScaledVector(rx, k * .05); p.normalize().lerp(b, 1 - w); S.aim(s + 'LowerArm', s + 'Hand', q.copy(p));
      const wr = fw + el - .10 - .16 * Math.sin(c + (k > 0 ? 0 : Math.PI)); S.wp(s + 'Hand', a); S.wp(s + 'Fingers1', b); b.sub(a).normalize(); p.set(0, -Math.cos(wr), 0).addScaledVector(fz, Math.sin(wr)).addScaledVector(rx, k * .14); p.normalize().lerp(b, 1 - w); S.aim(s + 'Hand', s + 'Fingers1', q.copy(p));
    }
    // 망토와 허리띠는 뒤로 흘러 한 박자 늦게 흔들린다
    for (const [s, x0] of [['C', 0], ['L', .10], ['R', -.10]]) for (let i = 1; i < 4; i++) if (S.B['Cape' + s + i]) { const l = c - .5 - i * .55; S.wp('Cape' + s + i, a); S.wp('Cape' + s + (i + 1), b); b.sub(a).normalize(); p.set(0, -1, 0).addScaledVector(fz, -(.10 + .05 * i + .035 * Math.cos(2 * l)) * Math.min(1.3, W.v)).addScaledVector(rx, x0 + .055 * i * Math.cos(l)); p.normalize().lerp(b, 1 - w); S.aim('Cape' + s + i, 'Cape' + s + (i + 1), q.copy(p)); }
    if (yaw || pit) S.look(yaw, pit, .35);
  };
  /* 손짓: 오른손을 천천히 들어 → 손끝을 튕기듯 내리긋고(fl) → 움켜쥐어 당긴다(pull). stand 다음에 부른다 */
  S.gesture = (up, fl = 0, pull = 0) => {
    const ry = S.g.rotation.y; fz.set(Math.sin(ry), 0, Math.cos(ry)); rx.set(Math.cos(ry), 0, -Math.sin(ry)); const at = (x, y, z, o) => o.set(0, S.g.position.y + y, 0).addScaledVector(rx, x).addScaledVector(fz, z).add(A1.set(S.g.position.x, 0, S.g.position.z)), k = sm(up);
    S.turn('Chest', UP, .16 * k); S.turn('Neck', UP, -.10 * k); S.wp('RightHand', A0); at(lerp(lerp(-.26, -.16, fl), -.24, pull), lerp(lerp(1.58, 1.36, fl), 1.30, pull), lerp(lerp(.34, .52, fl), .36, pull), hp); hp.lerpVectors(A0, hp, k); S.limb('RightUpperArm', 'RightLowerArm', 'RightHand', hp, pole.set(0, -1, 0).addScaledVector(rx, -.55).addScaledVector(fz, -.1));
    S.wp('RightHand', a); S.wp('RightFingers1', b); b.sub(a).normalize(); p.set(0, lerp(lerp(.86, -.10, fl), .35, pull), 0).addScaledVector(fz, lerp(lerp(.42, 1, fl), .9, pull)).addScaledVector(rx, .12); p.normalize().lerp(b, 1 - k); S.aim('RightHand', 'RightFingers1', q.copy(p));
    // 손가락: 편 채로 들었다가 마지막에 쥔다 (대기 자세가 주먹이라 풀어 준다)
    for (const [n, m] of [['RightFingers1', 'RightFingers2']]) { S.wp('RightHand', a); S.wp(n, b); b.sub(a).normalize(); S.wp(n, a); S.wp(m, c0); c0.sub(a).normalize(); c0.lerp(b, k * (1 - pull)); S.aim(n, m, q.copy(c0)); }
  };
  /* 던전 불빛을 읽는다. key = 얼굴 쪽에 더하는 빛 */
  S.light = (probe, dt, y = 1.3, key = 0) => { S.lt = (S.lt || 0) - dt; const o = S.g.position; if (S.lt <= 0) { S.lt = .15; probe(o.x, o.y + y, o.z + .3, S.Lt || (S.Lt = new THREE.Color()), S.Dt || (S.Dt = V3())); } const j = 1 - Math.exp(-dt * 6); S.U.L.value.lerp(S.Lt, j); S.U.D.value.lerp(S.Dt, j); S.U.L2.value.setRGB(1.05 * key, .80 * key, .56 * key, THREE.LinearSRGBColorSpace); };
  return S;
}
/* 사슬에 묶인 기사: 심장이 있던 자리에 무릎 꿇고, 심장을 매달던 사슬이 두 팔을 당긴다 */
export function makePrisoner(glb, base, chains, root) {
  const S = body(glb, n => n.replace(/^mixamorig:?/, '').replace(/_\w*$/, '')); S.U = lit(); S.U.eye.value = 0;
  for (const o of S.meshes) { const s = o.material; if (isLine(s)) { o.material = new THREE.MeshBasicMaterial({ color: 0x020202 }); continue; } o.material = dgMat({ ...base, lit: S.U, map: s.map, vc: s.vertexColors, tint: [.62, .60, .58], ro: .8 }); o.material.side = THREE.DoubleSide; }
  S.mixer.clipAction(glb.animations[0]).play(); S.m.scale.multiplyScalar(DEITY.S * 1.31); S.g.updateMatrixWorld(true);
  // 몸통을 감은 사슬
  const lg = new THREE.TorusGeometry(.036, .0125, 7, 14), im = new THREE.MeshStandardMaterial(), IM = new THREE.InstancedMesh(lg, null, 180), M = new THREE.Matrix4(), QE = new THREE.Quaternion(), QT = new THREE.Quaternion(), QF = new THREE.Quaternion(), sc = V3(1.55, .92, 1), t0 = V3(), t1 = V3(), n0 = V3(), u0 = V3(), v0 = V3(), w0 = V3(); im.dispose(); IM.frustumCulled = false;
  IM.material = new THREE.ShaderMaterial({ uniforms: { ...S.U, fogC: { value: base.fogC } }, vertexShader: 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform vec3 L, D, L2, D2, fogC; varying vec3 vP, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP), a = vec3(.030, .030, .033), l = normalize(D), c = a * (L * (max(dot(N, l), 0.) + .16) * 1.1 + L2 * max(dot(N, normalize(D2)), 0.) + vec3(.03, .05, .055)) + L * .16 * pow(max(dot(N, normalize(l + V)), 0.), 24.) + (L * .05 + vec3(.01, .025, .03)) * pow(1. - max(dot(N, V), 0.), 3.) * .5; float z = length(cameraPosition - vP); c = mix(c, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const G = new THREE.Group(); G.visible = false; G.add(S.g, IM); root.add(G); S.G = G; S.t = 0;
  const p = V3(), q = V3(), pole = V3(), hx = HEART.x, hz = HEART.z, wl = V3(), wr = V3(), L0 = chains.map(g => V3(HEART.x, HEART.y, HEART.z).sub(g.position));
  const link = (i, at, tan, nor, odd) => { u0.copy(tan).normalize(); v0.copy(nor).addScaledVector(u0, -nor.dot(u0)).normalize(); if (odd) v0.applyAxisAngle(u0, Math.PI / 2); w0.crossVectors(v0, u0); M.makeBasis(u0, w0, v0); QE.setFromRotationMatrix(M); IM.setMatrixAt(i, M.compose(at, QE, sc)); };
  /* 고리를 두르는 자리: 뼈 한가운데, 축, 반지름 두 개, 기울기 */
  const wrap = (i, n, ct, ax, r1, r2, tilt, ph) => { QF.setFromUnitVectors(UP, n0.copy(ax).normalize()); for (let j = 0; j < n; j++) { const an = j / n * Math.PI * 2 + ph, an2 = an + .1, P = (A, o) => o.set(Math.cos(A) * r1, Math.sin(A) * tilt, Math.sin(A) * r2).applyQuaternion(QF).add(ct); P(an, t0); P(an2, t1).sub(t0); link(i + j, t0, t1, n0.copy(t0).sub(ct), j % 2); } return i + n; };
  /* 힘이 빠진 손가락은 손바닥 쪽으로 조금 말린다 */
  const droop = () => { for (const s of ['Left', 'Right']) { S.wp(s + 'HandIndex1', p); S.wp(s + 'HandPinky1', q); const ax = p.clone().sub(q).normalize(); S.wp(s + 'HandMiddle1', p); S.wp(s + 'HandMiddle2', q); q.sub(p); S.wp(s + 'HandMiddle3', p); const m = S.wp(s + 'HandMiddle2', V3()); p.sub(m); if (q.cross(p).dot(ax) < 0) ax.negate(); for (const [n, g] of [['Index', .7], ['Middle', .9], ['Ring', 1.05], ['Pinky', 1.2]]) for (const [i, v] of [[1, .28], [2, .42], [3, .30]]) S.turn(s + 'Hand' + n + i, ax, v * g); } };
  S.pose = (dt, str = 0, up = 0, ha = 0) => {        // str = 몸부림 · up = 고개를 든다 · ha = 어깨를 들썩이며 웃는다
    S.t += dt; const t = S.t, hh = ha * Math.pow(Math.abs(Math.sin(t * 13.5)), .7), br = Math.sin(t * 1.5) + hh * 5, jx = str * Math.sin(t * 23) * .012, fy = dgFloor(hx, hz) + .20; S.g.position.set(hx - .1, fy, hz); S.g.rotation.set(0, -Math.PI / 2, 0); S.tick(dt * .3);
    const fw = V3(-1, 0, 0), sd = V3(0, 0, 1), X0 = hx + .06; S.wp('Hips', p); S.hips(p.set(X0 + jx, fy + .74 + hh * .014, hz)); S.turn('Hips', sd, .16);
    for (const s of ['Left', 'Right']) { const z = (s === 'Left' ? 1 : -1) * .27; S.limb(s + 'UpLeg', s + 'Leg', s + 'Foot', p.set(X0 + .50, fy + (s === 'Left' ? .33 : .27), hz + z), pole.set(-1, -.55, z * .8)); S.aim(s + 'Foot', s + 'ToeBase', p.set(.75, -.66, 0)); }
    for (const n of ['Spine', 'Spine1', 'Spine2']) S.turn(n, sd, .10 + br * .006 - str * .05 - up * .05); S.turn('Neck', sd, lerp(.30, -.10, up) - str * .1 - hh * .05); S.turn('Head', sd, lerp(.26, -.16, up) - str * .1 - hh * .07); S.turn('Head', FZ.clone().set(1, 0, 0), up * .10); S.turn('Head', UP, .10 * Math.sin(t * .5));
    S.wp('LeftArm', p); S.limb('LeftArm', 'LeftForeArm', 'LeftHand', p.add(q.set(-.02, .34 + br * .008, .50)), pole.set(.25, -1, .35)); S.wp('RightArm', p); S.limb('RightArm', 'RightForeArm', 'RightHand', p.add(q.set(-.02, .29 - br * .008, -.52)), pole.set(.25, -1, -.35));
    S.wp('LeftHand', wl); S.wp('RightHand', wr); S.aim('LeftHand', 'LeftHandMiddle1', p.set(-.45, -.35, .55)); S.aim('RightHand', 'RightHandMiddle1', p.set(-.45, -.35, -.55)); droop();
    // 여섯 가닥 사슬을 손목과 허리로 다시 매단다
    const sp = S.wp('Spine1', V3()); chains.forEach((g, i) => { const top = g.position.y > 2, z = g.position.z < hz; q.copy(top ? (z ? wr : wl) : sp); if (!top) q.y -= .1; q.sub(g.position); const L = q.length(), l0 = L0[i].length() - .17; g.quaternion.setFromUnitVectors(d.copy(L0[i]).normalize(), q.normalize()); g.scale.setScalar(L / l0); });
    let n = 0; S.wp('Spine2', p); S.wp('Neck', q).sub(p); n = wrap(n, 34, p.clone().addScaledVector(q, -.20), q, .36, .375, .16, 0); n = wrap(n, 34, p.clone().addScaledVector(q, .10), q, .36, .375, -.18, .3); n = wrap(n, 30, p.clone().addScaledVector(q, -.72), q, .37, .33, .08, .7);
    for (const s of ['Left', 'Right']) { S.wp(s + 'ForeArm', q); S.wp(s + 'Hand', p); q.subVectors(p, q); for (const u of [-.10, -.22]) n = wrap(n, 10, p.clone().addScaledVector(q, u), q, .082, .082, .014, u * 9); } IM.count = n; IM.instanceMatrix.needsUpdate = true;
  };
  S.free = () => { G.visible = false; for (const g of chains) { g.quaternion.identity(); g.scale.setScalar(1); } };
  S.light = (probe) => { probe(hx - .6, 1.5, hz, S.U.L.value, S.U.D.value); };
  return S;
}
