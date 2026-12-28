/* 세시아의 아버지 (models/father.glb). 바에 앉아 술을 마신다. 일반 엔딩에서는 이 자리에서 총에 맞는다 */
import * as THREE from 'three';
import { body } from './daughter.js';
import { smooth } from './heir.js';
import { NOISE } from './vfx.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, PI = Math.PI, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, UP = V3(0, 1, 0);
export const DAD = { x: -5.24, z: -.70, yaw: -PI / 2, top: 1.256, front: .385 };      // 의자 · 바라보는 쪽 · 바 윗면

/* bl = 뒷머리에서 번진 피 · lid = 눈꺼풀 (얼굴은 그림이라 그 위에 덧그린다) */
function skinMat(src, U) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, roughness: .86, metalness: 0 }); if (m.map) m.map.anisotropy = 8;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; uniform float bl, lid, gain, face;${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (lid > .002 && vR.z > .09) { float ax = abs(vR.x), u = (ax - .0405) / .0175, au = min(abs(u), 1.), yU = 1.6275 + .0085 * (1. - au * au) - .0015 * u, yL = 1.6275 - .0085 * (1. - au * au) - .0015 * u, y1 = mix(yU, yL, lid); if (abs(u) < 1. && vR.y < yU + .001 && vR.y > y1 - .0022) diffuseColor.rgb = vR.y < y1 ? vec3(.022, .012, .010) : mix(vec3(.60, .285, .150), vec3(.72, .37, .21), smoothstep(y1, yU, vR.y)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if (bl > .001) { vec3 d = vR - vec3(.01, 1.655, -.09); d.y *= d.y < 0. ? mix(.62, .34, vn(vec3(vR.x * 40., 1., 2.))) : 1.2; float r = length(d) + (fbm(vR * 18.) - .5) * .09, w = smoothstep(bl, bl - .025, r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.15, .004, .005) * (.6 + .7 * vn(vR * 60.)) + diffuseColor.rgb * vec3(.10, .008, .008), w * .95); roughnessFactor = mix(roughnessFactor, .45, w); }
      diffuseColor.rgb *= gain;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * face * vec3(1., .80, .58) * (.25 + .75 * pow(max(dot(normal, normalize(vViewPosition)), 0.), 1.5));');
  }; m.customProgramCacheKey = () => 'father'; return m;
}

export function makeFather(glb, mugMesh) {
  const S = body(glb, n => n), U = S.U = { bl: { value: 0 }, lid: { value: 0 }, gain: { value: .40 }, face: { value: 0 } }, g = S.g; g.visible = false; S.scale = 1;
  for (const o of S.meshes) { if (/outline/i.test(o.material.name)) { S.line = o; o.castShadow = false; } else { o.material = skinMat(o.material, U); o.geometry = smooth(o.geometry, .12); o.castShadow = o.receiveShadow = true; } }
  { const a = S.mixer.clipAction(glb.animations.find(a => a.name === 'Idle')); a.play(); }
  const a = V3(), b = V3(), p = V3(), q = V3(), pole = V3(), Q = new THREE.Quaternion(), Z0 = V3(0, 0, 1), mouth = new THREE.Object3D(), mug = S.mug = mugMesh; mug.visible = true; g.add(mug); S.hold = 1;
  { for (const o of S.meshes) o.skeleton.pose(); g.updateMatrixWorld(true); mouth.position.set(0, 1.556, .172); mouth.updateMatrixWorld(true); S.B.Head.attach(mouth); S.tick(0); }
  S.w = (x, y, z, o = V3()) => o.set(x, y, z).applyAxisAngle(UP, g.rotation.y).add(g.position); S.d = (x, y, z, o = V3()) => o.set(x, y, z).applyAxisAngle(UP, g.rotation.y).normalize();
  const arm = (s, at, po, f, roll = 0) => { S.limb(s + 'UpperArm', s + 'LowerArm', s + 'Hand', S.w(at.x, at.y, at.z).clone(), S.d(po.x, po.y, po.z, pole)); const F = S.d(f.x, f.y, f.z).clone(); S.aim(s + 'Hand', s + 'Fingers', F); if (roll) S.turn(s + 'Hand', F, roll); };
  const curl = (s, k) => { S.wp(s + 'Hand', a); S.wp(s + 'Fingers', b); const f = b.sub(a).normalize().clone(); S.turn(s + 'Fingers', V3().crossVectors(f, UP).normalize(), -k); };
  S.reset = () => { U.bl.value = 0; U.lid.value = 0; S.hold = 1; S.t = 0; S.vel = null; if (S.L) S.L.c = 0; S.h1 = S.h2 = S.h3 = 0; S.stain(0, 0); g.position.set(DAD.x, 0, DAD.z); g.rotation.set(0, DAD.yaw, 0); };
  let bt = 2;
  /* 바에 남는 핏자국: 부딪힌 자리(윗면)와 앞판을 타고 흐르는 줄기 */
  const smU = { k: { value: 0 }, d: { value: 0 } }, smear = (w, h, v) => { const m = new THREE.MeshStandardMaterial({ color: 0x3a0406, roughness: .34, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, smU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ; uniform float k, d;${NOISE}`).replace('#include <map_fragment>', v ? `{ float g = 1. - vQ.y, x = vQ.x * ${w.toFixed(2)} + (vn(vec3(g * 9., vQ.x * 5., 3.)) - .5) * .030, n = vn(vec3(x * 74., 1., 1.)), l = vn(vec3(floor(x * 74.) * 1.7, 3., 5.)); diffuseColor.a = smoothstep(.66 + .16 * g, .72 + .16 * g, n) * smoothstep(.02, 0., g - d * (.15 + .85 * l * l)) * smoothstep(0., .14, vQ.x) * smoothstep(1., .80, vQ.x); }` : `{ vec2 p = (vQ - vec2(.62, .52)) * vec2(${w.toFixed(2)}, ${h.toFixed(2)}); float a = fbm(vec3(p * 13., 2.)), r = length(p * vec2(1., 1.25)) + (a - .5) * .16; float w = smoothstep(.115 * k, .115 * k - .012, r); float dr = smoothstep(.0, .02, -p.x) * smoothstep(-.44 * d - .001, -.44 * d + .03, p.x) * smoothstep(.40, .52, fbm(vec3(p.x * 3., p.y * 46., 7.)) + .10 - abs(p.y) * 1.6); vec2 c = p * 34., i = floor(c); float q = vn(vec3(i * 3.7, 4.)), sp = step(length(fract(c) - .5 - (vec2(vn(vec3(i * 5.1, 1.)), vn(vec3(i * 2.3, 9.))) - .5) * .5), .34 * (q - .45)) * step(length(p), .26 * k); diffuseColor.a = max(max(w, dr * .92), sp); }`); }; m.customProgramCacheKey = () => 'dadsmear' + (v ? 1 : 0); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.visible = false; o.receiveShadow = true; g.add(o); return o; };
  const sTop = smear(1.0, .52, 0), sFront = smear(.62, .9, 1); sTop.rotation.set(-PI / 2, 0, 0); sTop.position.set(.02, DAD.top + .004, .62); sTop.scale.x = -1; sTop.material.side = sFront.material.side = THREE.DoubleSide; sFront.rotation.y = PI; sFront.position.set(-.16, DAD.top - .50, DAD.front);
  S.stain = (k, d) => { sTop.visible = sFront.visible = k > 0; smU.k.value = k; smU.d.value = d; };
  /* 죽음: 얼굴이 바에 부딪히고 → 튕겼다 다시 떨어지고 → 뺨으로 피를 끌며 의자에서 미끄러져 바닥에 구겨진다. t = 맞은 뒤의 시간 */
  const HIT = .15; S.die = (t, dt, on = {}) => {
    S.tick(0); const seg = (x, y) => sm((t - x) / (y - x)), f1 = clamp(t / HIT, 0, 1) ** 2, bo = t > HIT ? Math.sin(clamp((t - HIT) / .24, 0, 1) * PI) * .30 + Math.sin(clamp((t - HIT - .24) / .14, 0, 1) * PI) * .07 : 0, sl = clamp((t - .56) / .74, 0, 1), s = sl * sl * (1.35 - .35 * sl), fall = clamp((t - .80) / .46, 0, 1) ** 2, X = S.d(1, 0, 0).clone(), Zf = S.d(0, 0, 1).clone(), land = t > 1.26 ? Math.exp(-(t - 1.26) * 9) * Math.sin((t - 1.26) * 30) * .03 : 0;
    U.lid.value = lerp(1, .45, seg(.1, .3)); U.bl.value = .03 + .14 * seg(0, .6); S.stain(t > HIT ? 1 : 0, s);
    if (S.hold && t > .03) { S.hold = 0; S.vel = V3(-1.3, 1.5, .5); } if (t >= HIT && !S.h1) { S.h1 = 1; on.slam && on.slam(1); } if (t >= HIT + .24 && !S.h2) { S.h2 = 1; on.slam && on.slam(.4); } if (t >= 1.26 && !S.h3) { S.h3 = 1; on.floor && on.floor(); }
    const tw = Math.sin(t * 41) * .035 * seg(.16, .3) * (1 - seg(.6, 1.0));      // 손끝의 경련
    S.hips(S.w(lerp(0, -.44, s), lerp(.915, .175, fall) + land + .02 * bo, lerp(-.02, -.06, s), q)); S.turn('Hips', X, .05 + .10 * s - .25 * fall); S.turn('Hips', Zf, .30 * s * (1 - fall) + .10 * fall); S.turn('Hips', UP, -.35 * fall);
    for (const [n, x] of [['Left', 1], ['Right', -1]]) { const hx = lerp(0, -.44, s), F = V3(x * .17, .385, .17).lerp(V3(hx + (x > 0 ? .42 : -.30), .09, x > 0 ? .10 : -.50), sm(fall)); S.limb(n + 'UpperLeg', n + 'LowerLeg', n + 'Foot', S.w(F.x, F.y, F.z).clone(), S.d(lerp(x * .30, x * .9, fall), lerp(.45, .9, fall), lerp(1, .25, fall), pole)); S.aim(n + 'Foot', n + 'Toes', S.d(x * .5, -.30, lerp(.95, .4, fall)).clone()); }
    const lean = lerp(lerp(.20, 1.02, f1) - bo, .62, fall); S.turn('Spine', X, lean * .5); S.turn('Chest', X, lean * .5); S.turn('Spine', Zf, .22 * s); S.turn('Chest', Zf, .30 * s); S.turn('Chest', UP, .30 * s);
    for (const [n, w] of [['Neck', .45], ['Head', .55]]) { S.turn(n, X, (lerp(.10, .30, f1) - bo * 1.1 + .35 * fall) * w); S.turn(n, UP, .75 * seg(.30, .62) * (1 - .5 * fall) * w); S.turn(n, Zf, (-.45 * s + .75 * fall) * w); }
    const hx = lerp(0, -.44, s); arm('Left', V3(lerp(.13, .36, f1), DAD.top + .035 + bo * .15 + tw, lerp(.40, .60, f1)).lerp(V3(hx + .30, .62, .22), s * s).lerp(V3(hx + .42, .07, .18), fall), V3(.9, .1 - s, -.35), V3(lerp(.35, .1, s), lerp(-.05, .75, s) * (1 - fall), .8), -PI / 2 * .9); curl('Left', .35 + tw * 6);
    arm('Right', V3(-.24, DAD.top + .05, .46).lerp(V3(-.34, .86, .20), seg(.05, .42)).lerp(V3(hx - .34, .07, .10), fall), V3(-.9, .1, -.4), V3(-.15, lerp(0, -1, seg(.05, .4)) * (1 - fall), lerp(1, .2, f1)), PI / 2 * .5 * (1 - f1)); curl('Right', .5 + tw * 5); fly(dt, on.drop); };
  const fly = (dt, onDrop) => { if (!S.vel) return; S.vel.y -= 9.8 * dt; mug.position.addScaledVector(S.vel, dt); mug.rotateX(dt * 8); mug.rotateZ(dt * 5); if (mug.position.y < .05) { mug.position.y = .05; if (S.vel.y < -1.5 && onDrop) onDrop(); S.vel.multiplyScalar(-.2); S.vel.x = S.vel.z = 0; if (Math.abs(S.vel.y) < .3) S.vel = null; } };
  S.reset();
  /* u = 잔을 든 정도(1 = 입에 댄다), look = 고개를 돌린 각도, nod = 숙인 정도 */
  S.sit = (dt, { u = 0, look = 0, nod = 0, c = 0, turn = 0, wave = 0, wt = 0 } = {}) => {      // c = 의자를 돌려 손님을 향한 정도, wave = 손짓
    S.t += dt; S.tick(dt); bt -= dt; if (bt < -.2) bt = 2 + Math.random() * 3.6; U.lid.value = Math.max(.12, bt > 0 ? 0 : Math.sin(clamp(-bt / .2, 0, 1) * PI)); const X = S.d(1, 0, 0).clone(), br = Math.sin(S.t * 1.5) * .012, dr = sm(u);
    S.hips(S.w(0, .915, -.02, q)); S.turn('Hips', X, .05);
    for (const [s, x] of [['Left', 1], ['Right', -1]]) { S.limb(s + 'UpperLeg', s + 'LowerLeg', s + 'Foot', S.w(x * .17, .385, .17).clone(), S.d(x * .30, .45, 1, pole)); S.aim(s + 'Foot', s + 'Toes', S.d(x * .20, -.30, .95).clone()); }
    const lean = .20 - .12 * dr; S.turn('Spine', X, lean * .5 + br); S.turn('Chest', X, lean * .5 - br * .5); if (look) S.turn('Chest', UP, look * .18);
    for (const [n, w] of [['Neck', .4], ['Head', .6]]) { S.turn(n, UP, look * .82 * w); S.turn(n, X, (.10 - .20 * dr + nod) * w); }
    // 왼팔은 바에 얹어 두고, 오른손으로 잔을 든다
    arm('Left', V3(.13, DAD.top + .035, .40).lerp(V3(.17, 1.02, .34), c), V3(.9, -.25, -.35), V3(lerp(-.80, -.25, c), lerp(-.05, -.42, c), lerp(.55, .85, c)), -PI / 2 * .9); curl('Left', .35);
    { mouth.getWorldPosition(p); g.worldToLocal(p); const th = dr * 1.05, h0 = V3(-.20, DAD.top + .004, .50); Q.setFromAxisAngle(V3(1, 0, 0), -th); const top = V3(0, .120, -.040).applyQuaternion(Q), lift = Math.sin(dr * PI) * .03; mug.position.lerpVectors(h0, p.sub(top), dr); mug.position.y += lift; mug.quaternion.setFromAxisAngle(UP, PI * .5).premultiply(Q);
      if (c > 0) {      // 잔은 바에 두고 돌아앉아 손끝으로 부른다
        mug.position.applyAxisAngle(UP, -turn); mug.quaternion.premultiply(Q.setFromAxisAngle(UP, -turn)); const f = Math.sin(wt * 6.2), h = V3(-.17, 1.02, .34).lerp(V3(-.27, 1.34 + .012 * f, .40), wave), at0 = V3(-.245, DAD.top + .066, .405).lerp(h, c);
        arm('Right', at0, V3(-.9, lerp(-.25, -.75, wave), -.35), V3(lerp(.20, .10, wave), lerp(-.42, .80 + .22 * f, wave), lerp(.85, .52 - .42 * f, wave)), PI / 2 * lerp(.9, 1.75, wave)); curl('Right', lerp(.40, .55 + .45 * f, wave)); return; }
      arm('Right', q.set(-.045, .062, -.095).applyQuaternion(Q).add(mug.position).clone(), V3(-.9, lerp(-.30, -.55, dr), -.30), V3(.22, lerp(-.05, .20, dr), .97), PI / 2 * .9); curl('Right', .85); }
  };
  /* 평소: 가끔 한 모금, 곁에 온 딸과 주인공을 본다 */
  const L = S.L = { u: 0, t: 0, d: 4, st: 'rest', y: 0, n: 0 };
  S.live = (dt, pl, girl, call) => { dt = Math.min(dt, .05); L.t += dt; L.c = clamp((L.c || 0) + (call && L.u < .02 ? dt / 1.15 : -dt / 1.3), 0, 1); const c = sm(L.c); if (call || L.c > 0) { if (L.st === 'rest') L.t = 0; }
    if (L.st === 'rest' && L.t > L.d) { L.st = 'sip'; L.t = 0; } else if (L.st === 'sip' && L.t > 3.6) { L.st = 'rest'; L.t = 0; L.d = 5 + Math.random() * 7; } L.u = L.st === 'sip' ? sm(L.t / 1.1) * (1 - sm((L.t - 2.4) / 1.1)) : 0;
    const at = (x, z) => { const y = Math.atan2(x - DAD.x, z - DAD.z) - DAD.yaw; return Math.atan2(Math.sin(y), Math.cos(y)); }; let y = 0, n = .06; if (c > 0 && pl) { if (call) { const w = clamp(Math.atan2(Math.sin(Math.atan2(pl.x - DAD.x, pl.z - DAD.z) - DAD.yaw), Math.cos(Math.atan2(pl.x - DAD.x, pl.z - DAD.z) - DAD.yaw)), -2.7, 2.7); L.w = L.w === undefined ? w : L.w + (w - L.w) * (1 - Math.exp(-dt * 3)); } const d = Math.hypot(pl.x - DAD.x, pl.z - DAD.z); L.k = call && call.wave && L.c > .8 && d > 2.0 ? (L.k || 0) + dt : 0; const q = L.k % 4.6; L.v = (L.v || 0) + ((L.k > 0 && q < 2.5 ? 1 : 0) - (L.v || 0)) * (1 - Math.exp(-dt * 7)); } else { L.w = undefined; L.v = 0; }
    const turn = (L.w || 0) * c; g.rotation.y = DAD.yaw + turn; if (c > 0) n = -.02; else if (girl) { y = clamp(at(girl.x, girl.z), -1.1, 1.1); n = -.06; } else if (pl && (pl.y || 0) < 1 && Math.hypot(pl.x - DAD.x, pl.z - DAD.z) < 1.9) { const w = at(pl.x, pl.z); if (Math.abs(w) < 2) { y = clamp(w, -1.0, 1.0); n = -.04; } }
    y *= 1 - L.u; const e = 1 - Math.exp(-dt * 3.2); L.y += (y - L.y) * e; L.n += (n - L.n) * e; S.sit(dt, { u: L.u, look: L.y, nod: L.n, c, turn, wave: L.v || 0, wt: L.k || 0 }); };
  return S;
}
