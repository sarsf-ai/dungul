/* 새끼 늑대: 숲에서 살려 주면 세시아를 졸졸 따라다닌다.
   models/pup.glb 만 바꾸면 된다 (동작 이름: Idle · Walk · Run). 고개 · 귀 · 꼬리 · 앉기는 뼈를 직접 움직인다 */
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function makePup(glb) {
  const g = new THREE.Group(), m = skClone(glb.scene), B = {}, act = {}, S = { g, m, B, on: false, yaw: 0, v: 0, t: 0, x: 0, z: 0, trail: [], still: 0 }, L = { p: 0, y: 0, s: 0, wag: .3, ear: 0, low: 0, tilt: 0 }, T = { p: 0, y: 0, s: 0, wag: .3, ear: 0, low: 0, tilt: 0 }; S.to = T;
  const skin = []; m.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) { o.frustumCulled = false; skin.push(o); if (!o.geometry.attributes.pc) o.geometry.setAttribute('pc', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 3).fill(-1), 3)); } });
  const tex = skin.map(o => o.material.map).find(Boolean); tex.anisotropy = 8; const body = new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }), line = new THREE.MeshBasicMaterial({ color: 0x050504 }), isLine = skin.map(o => !o.material.map);
  /* 무대에 맞는 재질. 숲은 숲의 빛을 쓰는 재질을 받는다 */
  S.dress = (a, b) => skin.forEach((o, i) => { o.material = isLine[i] ? b || line : a || body; o.castShadow = !a && !isLine[i]; }); S.map = tex; S.dress(); S.tint = k => { body.color.setRGB(k, k * .97, k * .92); body.envMapIntensity = k; }; S.tint(.55);      // 주점은 등불이 세서 낮춘다
  g.add(m); g.visible = false; const mx = new THREE.AnimationMixer(m); for (const c of glb.animations) { const a = act[c.name] = mx.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'Idle' ? 1 : 0); }
  const bones = Object.values(B), q0 = bones.map(o => o.quaternion.clone()), wq = new THREE.Quaternion(), wr = new THREE.Quaternion(), wx = V3(); let kw = 0, kr = 0;
  const bend = (n, x, y, z, an) => { const o = B[n]; if (!o || !an) return; o.parent.getWorldQuaternion(wq); wx.set(x, y, z).applyQuaternion(g.quaternion); wr.setFromAxisAngle(wx, an); wr.multiply(wq).premultiply(wq.invert()); o.quaternion.premultiply(wr); o.updateMatrixWorld(true); };
  S.wp = (n, o = V3()) => o.setFromMatrixPosition(B[n].matrixWorld);
  /* p 고개 숙임 · y 옆으로 · s 앉기 · wag 꼬리 · ear 귀 젖힘 · low 몸 낮춤 · tilt 갸웃 */
  S.tick = (dt, v = 0) => {
    S.t += dt; const e = 1 - Math.exp(-dt * 7); for (const k in L) L[k] += (T[k] - L[k]) * e; kw += (clamp(v / .25, 0, 1) - kw) * (1 - Math.exp(-dt * 10)); kr += (clamp((v - 1.3) / .6, 0, 1) - kr) * (1 - Math.exp(-dt * 8));
    act.Idle.setEffectiveWeight(1 - kw); act.Walk.setEffectiveWeight(kw * (1 - kr)); act.Run.setEffectiveWeight(kw * kr); act.Walk.setEffectiveTimeScale(clamp(v / .62, .45, 2.2)); act.Run.setEffectiveTimeScale(clamp(v / 2.1, .7, 1.6));
    bones.forEach((o, i) => o.quaternion.copy(q0[i])); mx.update(dt); bones.forEach((o, i) => q0[i].copy(o.quaternion)); const s = L.s * (1 - kw), lo = L.low; m.rotation.set(-.62 * s, 0, 0); m.position.set(0, 0, 0); g.updateMatrixWorld(true);
    if (s > .01) for (const q of ['Left', 'Right']) { bend(q + 'UpperLeg', 1, 0, 0, -.72 * s); bend(q + 'LowerLeg', 1, 0, 0, 1.25 * s); bend(q + 'Foot', 1, 0, 0, .10 * s); bend(q + 'UpperArm', 1, 0, 0, .60 * s); bend(q + 'Hand', 1, 0, 0, .02 * s); }
    if (lo > .01) for (const q of ['Left', 'Right']) { bend(q + 'UpperArm', 1, 0, 0, .5 * lo); bend(q + 'LowerArm', 1, 0, 0, -1.0 * lo); bend(q + 'Hand', 1, 0, 0, .5 * lo); bend(q + 'UpperLeg', 1, 0, 0, -.4 * lo); bend(q + 'LowerLeg', 1, 0, 0, .8 * lo); bend(q + 'Foot', 1, 0, 0, -.4 * lo); }
    /* 발이 땅에 닿게 */
    { let y = 9; for (const n of ['LeftFingers', 'RightFingers', 'LeftToes', 'RightToes', ...(s > .3 ? ['Hips'] : [])]) y = Math.min(y, S.wp(n, wx).y - g.position.y - (n === 'Hips' ? .060 : S.sole[n] || 0)); if (s > .01 || lo > .01) m.position.y -= y * Math.min(1, Math.max(s, lo) * 3); }
    g.updateMatrixWorld(true); bend('Neck', 1, 0, 0, L.p * .5 + .30 * s); bend('Head', 1, 0, 0, L.p * .5 + .22 * s); bend('Neck', 0, 1, 0, L.y * .45); bend('Head', 0, 1, 0, L.y * .55); bend('Head', 0, 0, 1, L.tilt); for (const q of ['Left', 'Right']) bend(q + 'Ear', 1, 0, 0, -.75 * L.ear);
    const w = Math.sin(S.t * lerp(4, 15, L.wag)) * .55 * L.wag; bend('Tail1', 1, 0, 0, .55 * L.ear - .35 * L.wag * (1 - L.ear)); bend('Tail1', 0, 1, 0, w * .6); bend('Tail2', 0, 1, 0, w * .5); bend('Tail3', 0, 1, 0, w * .4); g.updateMatrixWorld(true);
  };
  g.updateMatrixWorld(true); S.sole = {}; for (const n of ['LeftFingers', 'RightFingers', 'LeftToes', 'RightToes']) S.sole[n] = S.wp(n).y;
  S.put = (x, y, z, yaw) => { S.x = x; S.z = z; S.yaw = yaw; S.v = 0; S.trail.length = 0; g.position.set(x, y, z); g.rotation.set(0, yaw, 0); };
  /* 고개를 세계의 한 점으로 */
  S.look = (p, k = 1) => { const dx = p.x - g.position.x, dz = p.z - g.position.z, y = wrap(Math.atan2(dx, dz) - S.yaw), d = Math.hypot(dx, dz); T.y = Math.abs(y) > 2 ? 0 : clamp(y, -1.0, 1.0) * k; T.p = clamp(-Math.atan2(p.y - g.position.y - .36, Math.max(.2, d)), -.95, .6) * k; };
  /* 걸어간 자국을 그대로 밟으며 뒤따른다 (그래서 식탁이나 의자에 걸리지 않는다). o = 앞사람 { position, rotation } */
  S.follow = (dt, o, eye, D = .82) => {
    const p = o.position, q = S.trail, l = q[q.length - 1]; if (!l || Math.hypot(p.x - S.x, p.z - S.z) > 5) { const f = o.rotation.y; S.put(p.x - Math.sin(f) * .7, p.y, p.z - Math.cos(f) * .7, f); q.push([S.x, S.z], [p.x, p.z]); } else if (Math.hypot(p.x - l[0], p.z - l[1]) > .06) q.push([p.x, p.z]);
    const far = Math.hypot(p.x - S.x, p.z - S.z); let sp = far > D ? clamp((far - D) * 2.6 + .25, 0, 2.6) : 0; if (S.wait && far < D + .22) sp = 0; S.wait = sp < .05; S.v += (sp - S.v) * (1 - Math.exp(-dt * 8)); let left = S.v * dt; while (q.length > 1 && left > 0) { const [x, z] = q[0], d = Math.hypot(x - S.x, z - S.z); if (d <= left + 1e-4) { S.x = x; S.z = z; left -= d; q.shift(); } else { S.x += (x - S.x) / d * left; S.z += (z - S.z) / d * left; left = 0; } }
    const n = q[Math.min(2, q.length - 1)], mv = S.v > .08 && n && Math.hypot(n[0] - S.x, n[1] - S.z) > .03, want = mv ? Math.atan2(n[0] - S.x, n[1] - S.z) : S.v < .05 ? S.yaw + clamp(wrap(Math.atan2(p.x - S.x, p.z - S.z) - S.yaw) - 0, -.9, .9) * (Math.abs(wrap(Math.atan2(p.x - S.x, p.z - S.z) - S.yaw)) > .9 ? 1 : 0) : S.yaw; S.yaw += clamp(wrap(want - S.yaw), -dt * 6, dt * 6);
    S.still = S.v < .06 ? S.still + dt : 0; T.s = S.still > 1.6 ? 1 : 0; T.wag = S.still ? .45 : .7; T.ear = 0; T.low = 0; T.tilt = S.still > 3 ? .22 * Math.max(0, Math.sin(S.t * .5)) : 0; if (S.still && eye) S.look(eye); else { T.y = 0; T.p = 0; }
    g.position.set(S.x, p.y, S.z); g.rotation.set(0, S.yaw, 0); S.tick(dt, S.v);
  };
  S.home = () => { for (const k in T) T[k] = 0; T.wag = .3; };
  return S;
}
