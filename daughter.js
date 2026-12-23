/* 호숫가 기사의 딸: 대검기사 뒤 왕좌에 앉아 있다. 던전에서는 던전 불빛을, 호숫가에서는 그곳의 햇빛을 받는다.
   같은 재질과 자세 계산으로 심장 방의 사슬에 묶인 아버지도 만든다. 모델은 +z 를 본다. 1 = 1m */
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { HEART, dgFloor } from './dungeon.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const THRONE = { x: 13, y: 2.33, z: -40.6, seat: .42, arm: .74 };
const a = V3(), b = V3(), c = V3(), d = V3(), e = V3(), f = V3(), D1 = V3(), PO = V3(), Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), QB = new THREE.Quaternion(), UP = V3(0, 1, 0), RX = V3(1, 0, 0), FZ = V3(0, 0, 1);

/* 던전 불빛을 받는 재질. map = 색, em = 빛나는 곳(눈), mr = 거칠기·쇠 */
function dgMat(o) {
  return new THREE.ShaderMaterial({ side: o.cut ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(o.cut ? { CUT: 1 } : {}), ...(o.em ? { EM: 1 } : {}), ...(o.mr ? { MR: 1 } : {}) },
    uniforms: { map: { value: o.map }, em: { value: o.em || null }, mr: { value: o.mr || null }, tint: { value: new THREE.Color(...(o.tint || [1, 1, 1])) }, ro: { value: o.ro ?? .8 }, fl: o.fl, fogC: { value: o.fogC }, ...o.lit },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vP, vN; varying vec2 vU; void main(){ vU = uv;
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.); vP = w.xyz; vN = mat3(modelMatrix) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map, em, mr; uniform vec3 L, D, L2, D2, fogC, tint; uniform vec4 fl; uniform float ro, eye; varying vec3 vP, vN; varying vec2 vU;
      vec3 one(vec3 al, vec3 f0, vec3 N, vec3 V, vec3 l, vec3 c, float r, float mt){ float nl = dot(N, l), w = max(nl * .8 + .2, 0.); w *= w * .35 + .65; vec3 H = normalize(l + V); float p = mix(140., 8., r), s = pow(max(dot(N, H), 0.), p) * (p + 6.) / 26. * step(0., nl); return c * (al * (1. - mt * .72) * w + (f0 + (1. - f0) * pow(1. - max(dot(V, H), 0.), 5.)) * s); }
      void main(){ vec4 tx = texture2D(map, vU);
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
function body(glb, name) {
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
  for (const o of S.meshes) { const s = o.material, cut = /Cloth|Lining/.test(s.name); for (const t of [s.map, s.emissiveMap, s.roughnessMap]) if (t) { t.anisotropy = 8; t.needsUpdate = true; }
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
  /* 서 있기 · 걷기 */
  S.stand = (dt, x, y, z, ry, name = 'Idle', yaw = 0, pit = 0) => { S.t += dt; S.play(name); S.g.position.set(x, y, z); S.g.rotation.set(0, ry, 0); S.tick(dt); if (yaw || pit) S.look(yaw, pit, .35); };
  /* 던전 불빛을 읽는다. key = 얼굴 쪽에 더하는 빛 */
  S.light = (probe, dt, y = 1.3, key = 0) => { S.lt = (S.lt || 0) - dt; const o = S.g.position; if (S.lt <= 0) { S.lt = .15; probe(o.x, o.y + y, o.z + .3, S.Lt || (S.Lt = new THREE.Color()), S.Dt || (S.Dt = V3())); } const j = 1 - Math.exp(-dt * 6); S.U.L.value.lerp(S.Lt, j); S.U.D.value.lerp(S.Dt, j); S.U.L2.value.setRGB(1.05 * key, .80 * key, .56 * key, THREE.LinearSRGBColorSpace); };
  return S;
}
/* 사슬에 묶인 기사: 심장이 있던 자리에 무릎 꿇고, 심장을 매달던 사슬이 두 팔을 당긴다 */
export function makePrisoner(glb, base, chains, root) {
  const S = body(glb, n => n.replace(/^mixamorig:?/, '').replace(/_\w*$/, '')); S.U = lit(); S.U.eye.value = 0;
  for (const o of S.meshes) { const s = o.material, nm = o.name + ' ' + s.name; if (/ground|grass/i.test(nm)) { o.visible = false; continue; } const t = s.map; if (t) t.anisotropy = 8; o.material = dgMat({ ...base, lit: S.U, map: t, tint: /armor|Mask/i.test(nm) ? [.62, .60, .56] : /cloth|hair/i.test(nm) ? [.52, .36, .40] : [.62, .60, .60], ro: /armor|Mask/i.test(nm) ? .45 : .85 }); o.material.side = THREE.DoubleSide; }
  if (glb.animations[0]) S.mixer.clipAction(glb.animations[0]).play(); S.g.updateMatrixWorld(true);
  { let y0 = 1e9, y1 = -1e9; for (const o of S.all) { o.getWorldPosition(a); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); } const Hh = (y1 - y0) * 1.12, k = 2.95 / Hh; S.m.scale.multiplyScalar(k); S.m.position.y = -(y0 - Hh * .035) * k; }
  // 몸통을 감은 사슬
  const lg = new THREE.TorusGeometry(.036, .0125, 7, 14), im = new THREE.MeshStandardMaterial(), IM = new THREE.InstancedMesh(lg, null, 150), M = new THREE.Matrix4(), QE = new THREE.Quaternion(), QT = new THREE.Quaternion(), QF = new THREE.Quaternion(), sc = V3(1.55, .92, 1), t0 = V3(), t1 = V3(), n0 = V3(), u0 = V3(), v0 = V3(), w0 = V3(); im.dispose(); IM.frustumCulled = false;
  IM.material = new THREE.ShaderMaterial({ uniforms: { ...S.U, fogC: { value: base.fogC } }, vertexShader: 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform vec3 L, D, L2, D2, fogC; varying vec3 vP, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP), a = vec3(.030, .030, .033), l = normalize(D), c = a * (L * (max(dot(N, l), 0.) + .16) * 1.1 + L2 * max(dot(N, normalize(D2)), 0.) + vec3(.03, .05, .055)) + L * .16 * pow(max(dot(N, normalize(l + V)), 0.), 24.) + (L * .05 + vec3(.01, .025, .03)) * pow(1. - max(dot(N, V), 0.), 3.) * .5; float z = length(cameraPosition - vP); c = mix(c, fogC, 1. - exp(-z * .024 - z * z * .0006)); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const G = new THREE.Group(); G.visible = false; G.add(S.g, IM); root.add(G); S.G = G; S.t = 0;
  const p = V3(), q = V3(), pole = V3(), hx = HEART.x, hz = HEART.z, wl = V3(), wr = V3(), L0 = chains.map(g => V3(HEART.x, HEART.y, HEART.z).sub(g.position));
  const link = (i, at, tan, nor, odd) => { u0.copy(tan).normalize(); v0.copy(nor).addScaledVector(u0, -nor.dot(u0)).normalize(); if (odd) v0.applyAxisAngle(u0, Math.PI / 2); w0.crossVectors(v0, u0); M.makeBasis(u0, w0, v0); QE.setFromRotationMatrix(M); IM.setMatrixAt(i, M.compose(at, QE, sc)); };
  /* 고리를 두르는 자리: 뼈 한가운데, 축, 반지름 두 개, 기울기 */
  const wrap = (i, n, ct, ax, r1, r2, tilt, ph) => { QF.setFromUnitVectors(UP, n0.copy(ax).normalize()); for (let j = 0; j < n; j++) { const an = j / n * Math.PI * 2 + ph, an2 = an + .1, P = (A, o) => o.set(Math.cos(A) * r1, Math.sin(A) * tilt, Math.sin(A) * r2).applyQuaternion(QF).add(ct); P(an, t0); P(an2, t1).sub(t0); link(i + j, t0, t1, n0.copy(t0).sub(ct), j % 2); } return i + n; };
  S.pose = (dt, str = 0, up = 0, ha = 0) => {        // str = 몸부림 · up = 고개를 든다 · ha = 어깨를 들썩이며 웃는다
    S.t += dt; const t = S.t, hh = ha * Math.pow(Math.abs(Math.sin(t * 13.5)), .7), br = Math.sin(t * 1.5) + hh * 5, jx = str * Math.sin(t * 23) * .012, fy = dgFloor(hx, hz); S.g.position.set(hx - .1, fy, hz); S.g.rotation.set(0, -Math.PI / 2, 0); S.tick(dt * .3);
    const fw = V3(-1, 0, 0), sd = V3(0, 0, 1), X0 = hx + .06; S.wp('Hips', p); S.hips(p.set(X0 + jx, fy + .74 + hh * .014, hz)); S.turn('Hips', sd, .16);
    for (const s of ['Left', 'Right']) { const z = (s === 'Left' ? -1 : 1) * .22; S.limb(s + 'UpLeg', s + 'Leg', s + 'Foot', p.set(X0 + .52, fy + .14, hz + z), pole.set(-1, -.55, z * .8)); S.aim(s + 'Foot', s + 'ToeBase', p.set(.75, -.66, 0)); }
    for (const n of ['Spine', 'Spine1', 'Spine2']) S.turn(n, sd, .10 + br * .006 - str * .05 - up * .05); S.turn('Neck', sd, lerp(.30, -.10, up) - str * .1 - hh * .05); S.turn('Head', sd, lerp(.26, -.16, up) - str * .1 - hh * .07); S.turn('Head', FZ.clone().set(1, 0, 0), up * .10); S.turn('Head', UP, .10 * Math.sin(t * .5));
    S.wp('LeftArm', p); S.limb('LeftArm', 'LeftForeArm', 'LeftHand', p.add(q.set(-.10, .13 + br * .008, -.62)), pole.set(.2, -1, -.2)); S.wp('RightArm', p); S.limb('RightArm', 'RightForeArm', 'RightHand', p.add(q.set(-.10, .10 - br * .008, .62)), pole.set(.2, -1, .2));
    S.wp('LeftHand', wl); S.wp('RightHand', wr); S.aim('LeftHand', 'LeftHandMiddle1', p.set(-.35, -.55, -.45)); S.aim('RightHand', 'RightHandMiddle1', p.set(-.35, -.55, .45));
    // 여섯 가닥 사슬을 손목과 허리로 다시 매단다
    const sp = S.wp('Spine1', V3()); chains.forEach((g, i) => { const top = g.position.y > 2, z = g.position.z < hz; q.copy(top ? (z ? wl : wr) : sp); if (!top) q.y -= .1; q.sub(g.position); const L = q.length(), l0 = L0[i].length() - .17; g.quaternion.setFromUnitVectors(d.copy(L0[i]).normalize(), q.normalize()); g.scale.setScalar(L / l0); });
    let n = 0; S.wp('Spine2', p); S.wp('Neck', q).sub(p); n = wrap(n, 26, p.clone().addScaledVector(q, -.20), q, .27, .33, .16, 0); n = wrap(n, 26, p.clone().addScaledVector(q, .10), q, .28, .34, -.18, .3); n = wrap(n, 24, p.clone().addScaledVector(q, -.95), q, .25, .30, .08, .7);
    for (const s of ['Left', 'Right']) { S.wp(s + 'ForeArm', q); S.wp(s + 'Hand', p); q.subVectors(p, q); for (const u of [-.10, -.22]) n = wrap(n, 10, p.clone().addScaledVector(q, u), q, .075, .075, .014, u * 9); } IM.count = n; IM.instanceMatrix.needsUpdate = true;
  };
  S.free = () => { G.visible = false; for (const g of chains) { g.quaternion.identity(); g.scale.setScalar(1); } };
  S.light = (probe) => { probe(hx - .6, 1.5, hz, S.U.L.value, S.U.D.value); };
  return S;
}
