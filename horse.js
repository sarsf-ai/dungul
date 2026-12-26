/* 호숫가의 말 떼. 모델에 들어 있는 31초짜리 애니메이션 한 벌을 질주·걷기·서 있기(머리 털기·앞발 구르기·둘러보기·풀 뜯기)로 나눠 쓰고,
   말마다 성격을 줘서 들판을 스스로 돌아다니게 한다. 1 = 1m, 앞쪽은 자기 좌표의 +x */
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + (b - a) * Math.random(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const S = .0102, GAL = 5.5 * S / .01, WALK = .70 * S / .01;      // 원래 빠르기에서 발이 미끄러지지 않는 속도 (m/s)
const CLIP = { gallop: [0, 2], walk: [3.1, 4.4667], stand: [14.56, 31.12], paw: [18.82, 20.58] }, T0 = 14.56;
/* 서 있는 구간 안에서 각 몸짓이 시작하고 끝나는 때 (초) */
const ACT = { idle: [29.0, 31.0], toss: [15.9, 17.5], look: [21.3, 25.2], graze: [26.0, 28.9], calm: [14.7, 16.1] };
const HOOF = ['LeftFingerBase_028', 'RightFingerBase_035', 'LeftFootHoof_041', 'RightFootHoof_053'];
/* 살아 있을 때 처음 서 있는 자리 (쓰러진 자리와 다르다) */
const LIVE = [[27.5, 14.8, .6], [24.8, 9.6, 3.6], [33.5, 12.5, 2.4], [40, 21.5, 2.2]];
/* 털빛: 회색으로 빼는 정도 · 곱하는 색 · 갈기 색 */
const COAT = [{ g: .3, c: [1.2, 1.16, 1.12], h: [1.3, 1.3, 1.3] }, { g: .92, c: [3.3, 3.2, 3.05], h: [1.6, 1.6, 1.62] }, { g: .55, c: [.62, .55, .53], h: [.9, .9, .9] }, { g: .62, c: [3.15, 2.2, 1.22], h: [3.6, 3.0, 2.2] }];

export function makeHerd({ root, tpl, slots, ground, clear, sun, onHoof, onSnort }) {
  const src = tpl.animations[0], clips = {}; L0.copy(sun).normalize();
  for (const k in CLIP) { const [a, b] = CLIP[k], c = src.clone(); c.name = k; c.duration = b - a;
    c.tracks = src.tracks.map(t => cut(t, a, b)).filter(Boolean); clips[k] = c; }
  const herd = slots.map((s, i) => makeOne(i, s)); const V = new THREE.Vector3(), N = new THREE.Vector3();
  const bits = dirt(root);

  function cut(t, a, b) {      // 트랙 하나에서 [a, b] 만 잘라 0 부터 시작하게 한다. 양 끝은 보간한 값
    const n = t.getValueSize(), it = t.createInterpolant(new Float32Array(n)), T = [0], O = [...it.evaluate(a)]; for (let i = 0; i < t.times.length; i++) if (t.times[i] > a + .004 && t.times[i] < b - .004) { T.push(t.times[i] - a); for (let k = 0; k < n; k++) O.push(t.values[i * n + k]); }
    T.push(b - a); O.push(...it.evaluate(b)); return new t.constructor(t.name, T, O);
  }
  function makeOne(i, [x, z, a]) {
    const o = new THREE.Group(), m = skClone(tpl.scene), B = {}, co = COAT[i % 4], sh = []; m.scale.setScalar(S * [1, 1.03, 1.06, .95][i % 4]); m.rotation.y = Math.PI / 2; o.add(m); const bones = []; m.traverse(q => { if (q.isBone) { B[q.name] = q; bones.push(q); } });
    const meshes = []; m.traverse(q => { if (q.isMesh) meshes.push(q); });
    for (const q of meshes) { const hair = /hair/i.test(q.material.name), mt = q.material = q.material.clone(); q.frustumCulled = false; q.castShadow = false; q.receiveShadow = true; if (hair) { mt.transparent = false; mt.alphaTest = .38; mt.depthWrite = true; mt.roughness = .75; } else mt.roughness = .62; mt.side = hair ? THREE.DoubleSide : THREE.FrontSide;
      const U = { uG: { value: co.g }, uH: { value: i % 4 === 3 ? 1 : 3.2 }, uC: { value: new THREE.Vector3(...(hair ? co.h : co.c)) } }; (o.userData.U || (o.userData.U = [])).push([U, mt]); mt.customProgramCacheKey = () => hair ? 'horseHair' : 'horseCoat';
      mt.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uG, uH; uniform vec3 uC;').replace('#include <color_fragment>', 'float hl = dot(diffuseColor.rgb, vec3(.45, .4, .15)); diffuseColor.rgb = min(mix(diffuseColor.rgb, vec3(hl), uG) * uC, vec3(.82));' + (hair ? ' diffuseColor.rgb = diffuseColor.rgb * 1.25 / (1. + diffuseColor.rgb * uH);' : '')).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.34, .38, .33);'); };      // 정점 색은 쓰지 않는다
      sh.push(shade(q)); }
    const mix = new THREE.AnimationMixer(m), A = {}; for (const k in clips) { A[k] = mix.clipAction(clips[k]); A[k].play(); A[k].setEffectiveWeight(0); } A.stand.setLoop(THREE.LoopRepeat); A.stand.setEffectiveWeight(1);
    root.add(o); o.traverse(q => q.layers.set(1));
    return { i, o, m, B, bones, meshes, sh, mix, A, w: { gallop: 0, walk: 0, stand: 1, paw: 0 }, x, z, a, home: [x, z, a], v: 0, st: 'stand', act: null, t: rnd(0, 2), goal: null, gv: 0, lap: 0, up: 0, ny: 0, hoof: HOOF.map(() => 0), look: 0, dead: false, tr: [x, z, 0], spook: 0, plane: new THREE.Vector4() };
  }
  /* 햇빛에 눕힌 그림자: 같은 몸을 해 방향으로 땅에 납작하게 눌러 그린다. 계곡 전체 그림자를 매 장면 다시 굽지 않아도 된다.
     깊이를 화면 자리만으로 계산하므로 같은 화소는 한 번만 어두워진다 */
  function shade(q) {
    const u = { map: { value: q.material.map }, L: { value: L0 }, P: { value: new THREE.Vector4() }, VP: { value: new THREE.Vector4() }, pv: { value: new THREE.Vector4() }, op: { value: .5 } };
    const mt = new THREE.ShaderMaterial({ uniforms: u, transparent: true, side: THREE.DoubleSide, blending: THREE.NormalBlending, depthFunc: THREE.LessDepth, depthWrite: true,
      vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nuniform vec3 L; uniform vec4 P; varying vec2 vU; varying float vD;
        void main(){ vU = uv; #include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>
          vec3 w = (modelMatrix * vec4(transformed, 1.)).xyz; vD = dot(P.xyz, w) - P.w; w -= L * max(0., vD / dot(P.xyz, L)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`.replace('vU = uv; #include', 'vU = uv;\n#include'),
      fragmentShader: `uniform sampler2D map; uniform vec4 VP, pv; uniform float op; uniform mat4 projectionMatrix; varying vec2 vU; varying float vD;
        void main(){ if (vD < -.03 || texture2D(map, vU).a < .38) discard; vec2 n = (gl_FragCoord.xy - VP.xy) / VP.zw * 2. - 1.; vec3 r = vec3((n.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (n.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); float t = pv.w / dot(pv.xyz, r) * .985, z = -t;
          gl_FragDepth = clamp(((projectionMatrix[2][2] * z + projectionMatrix[3][2]) / t) * .5 + .5, 0., 1.); gl_FragColor = vec4(.015, .02, .03, op * smoothstep(70., 40., t)); }` });
    const s = new THREE.SkinnedMesh(q.geometry, mt); s.bind(q.skeleton, q.bindMatrix); s.frustumCulled = false; s.renderOrder = 1; q.parent.add(s); s.position.copy(q.position); s.quaternion.copy(q.quaternion); s.scale.copy(q.scale); s.layers.set(1);
    s.onBeforeRender = (r, sc, cam) => { r.getCurrentViewport(u.VP.value); const p = u.P.value; V1.set(p.x, p.y, p.z); const d = p.w - V1.dot(cam.position); V1.transformDirection(cam.matrixWorldInverse); u.pv.value.set(V1.x, V1.y, V1.z, d); mt.uniformsNeedUpdate = true; };
    s.userData.u = u; return s;
  }
  const near = (h, x, z, r) => herd.some(q => q !== h && !q.dead && Math.hypot(q.x - x, q.z - z) < r);
  const line = (x0, z0, x1, z1, pad) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .8); for (let i = 1; i <= n; i++) if (!clear(lerp(x0, x1, i / n), lerp(z0, z1, i / n), i < 4 ? Math.min(pad, .28) : pad)) return false; return true; };
  const TRACK = [[24, 11], [30, 8.2], [37.5, 8.6], [44, 11], [46, 16], [42, 21], [37.5, 26], [36, 32], [31, 35.5], [26.3, 31], [25, 23.5], [23.6, 16.5]];
  function act(h, k, ts = 1) { h.st = 'stand'; h.act = k; h.goal = null; h.t = 0; h.ts = ts; if (k === 'paw') { h.A.paw.time = 0; h.len = rnd(3.2, 6.5); h.A.paw.timeScale = 1.75; } else { h.A.stand.time = ACT[k][0] - T0; h.A.stand.timeScale = ts; h.len = (ACT[k][1] - ACT[k][0]) / ts; } }
  function think(h, me) {      // 다음에 무엇을 할까
    const r = Math.random(), k = h.i;
    if (k === 3 || (k === 2 && r < .4)) {      // 달리기를 좋아하는 녀석들
      if (h.st === 'stand' && r < (k === 3 ? .72 : .4)) { let b = 0, bd = 1e9; TRACK.forEach((p, i) => { const d = Math.hypot(p[0] - h.x, p[1] - h.z) + 2.5 * Math.abs(wrap(Math.atan2(-(p[1] - h.z), p[0] - h.x) - h.a)); if (d < bd) { bd = d; b = i; } }); h.st = 'run'; h.tk = b; h.lap = rnd(9, 26) | 0; h.dir = 1; return; }
    }
    const roll = Math.random();
    if (k === 1 && roll < .32) return act(h, 'paw');
    if (k === 0 && roll < .5) return act(h, 'graze', .8);
    if (roll < .16) { onSnort && onSnort(h.x, h.z); return act(h, 'toss'); }
    if (roll < .30) return act(h, 'look', .9); if (roll < .42) return act(h, 'graze', .8); if (roll < .5) return act(h, 'paw'); if (roll < .58) return act(h, 'idle');
    for (let i = 0; i < 22; i++) { const a = h.a + rnd(-1.4, 1.4) * (i < 9 ? 1 : 2.2), d = rnd(4, 12), x = h.x + Math.cos(a) * d, z = h.z - Math.sin(a) * d; if (Math.hypot(x - me.x, z - me.z) < 4 || near(h, x, z, 3.4) || !line(h.x, h.z, x, z, .9)) continue; h.st = 'walk'; h.goal = [x, z]; h.t = 0; return; }
    act(h, 'calm');
  }
  function move(h, dt, me) {
    let gx, gz, want = 0;
    if (h.st === 'run') { const p = TRACK[h.tk]; gx = p[0]; gz = p[1]; want = GAL * 1.38; if (Math.hypot(gx - h.x, gz - h.z) < 3.6) { h.tk = (h.tk + 1) % TRACK.length; if (--h.lap <= 0) { h.st = 'slow'; h.t = 0; } } }
    else if (h.st === 'slow') { const p = TRACK[h.tk]; gx = p[0]; gz = p[1]; want = WALK * 1.5; if (h.v < WALK * 1.9 && h.t > 2.4) return think2(h); }
    else if (h.st === 'walk') { gx = h.goal[0]; gz = h.goal[1]; want = WALK * 1.55; if (Math.hypot(gx - h.x, gz - h.z) < .8 || h.t > 24) return think2(h); }
    else { h.v = Math.max(0, h.v - dt * 4); }
    if (h.st !== 'stand') {
      let dx = gx - h.x, dz = gz - h.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const fx = Math.cos(h.a), fz = -Math.sin(h.a), R = 2.6 + h.v * .8;      // 사람과 다른 말을 비켜 간다
      for (const q of [me, ...herd]) { if (q === h || (q !== me && q.dead)) continue; const ox = q.x - h.x, oz = q.z - h.z, D = Math.hypot(ox, oz); if (D > R || D < .01) continue; const f = (ox * fx + oz * fz) / D; if (f < -.2) continue; const side = Math.sign(fx * oz - fz * ox) || 1, k = (1 - D / R) * (1 + f) * 1.5; dx += fz * side * k; dz += -fx * side * k; if (q === me ? D < 2.3 && f > .3 : D < 1.9 && f > .55 && h.i > q.i) want *= q === me ? 0 : .25;      // 말끼리 마주치면 한쪽만 늦춘다
        if (q !== me && D < 4.5 && f > .5 && h.v > 3 && q.v > 3 && h.i < q.i) want *= .72;
        if (q !== me && D < 2.1) { const p = (2.1 - D) * dt * (2 + h.v * .9), px = h.x - ox / D * p, pz = h.z - oz / D * p; if (clear(px, pz, .25)) { h.x = px; h.z = pz; } } }
      if (!clear(h.x + fx * (1.6 + h.v * .3), h.z + fz * (1.6 + h.v * .3), .5)) { const l = clear(h.x + Math.cos(h.a + .8) * 3, h.z - Math.sin(h.a + .8) * 3, .5); h.av = l ? 1 : -1; dx += -Math.sin(h.a) * h.av * 1.6; dz += -Math.cos(h.a) * h.av * 1.6; }
      const da = wrap(Math.atan2(-dz, dx) - h.a), rate = lerp(.75, 1.35, clamp(h.v / 7, 0, 1)); h.a += clamp(da * 2.4, -rate, rate) * dt; h.bank = lerp(h.bank || 0, clamp(da, -1, 1) * h.v * .013, dt * 4);
      want *= 1 - .45 * clamp((Math.abs(da) - .5) / 1.2, 0, 1); h.v += clamp(want - h.v, -dt * 3.4, dt * 3.6);
      const nx = h.x + Math.cos(h.a) * h.v * dt, nz = h.z - Math.sin(h.a) * h.v * dt; if (clear(nx, nz, .25)) { h.x = nx; h.z = nz; h.stuck = 0; } else { h.stuck = (h.stuck || 0) + dt; h.a += (h.av || 1) * dt * 1.2; h.v *= .9; if (h.stuck > 1.5) { h.stuck = 0; think2(h); } }
      h.idle = h.v < .25 ? (h.idle || 0) + dt : 0; if (h.idle > 2.5) { h.idle = 0; think2(h); }
    } else h.bank = (h.bank || 0) * (1 - Math.min(1, dt * 4));
  }
  const think2 = h => act(h, Math.random() < .5 ? 'toss' : 'calm');
  function blend(h, dt) {
    const run = ss(1.7, 3.0, h.v), mv = ss(.05, .45, h.v), W = { gallop: run, walk: (1 - run) * mv, paw: 0, stand: 0 }; if (h.act === 'paw' && h.st === 'stand') { const k = ss(0, .35, h.t) * ss(h.len, h.len - .4, h.t); W.paw = k * (1 - mv); } W.stand = Math.max(0, 1 - W.gallop - W.walk - W.paw);
    const e = 1 - Math.exp(-dt * 9); for (const k in W) { h.w[k] += (W[k] - h.w[k]) * e; h.A[k].setEffectiveWeight(h.w[k]); }
    h.A.gallop.timeScale = clamp(h.v / GAL, .72, 1.5); h.A.walk.timeScale = clamp(h.v / WALK, .5, 2.4); h.mix.update(dt);
  }
  function place(h) {      // 비탈에 맞춰 앞뒤로 기울인다
    const f = .95, fx = Math.cos(h.a), fz = -Math.sin(h.a), a = ground(h.x + fx * f, h.z + fz * f), b = ground(h.x - fx * f, h.z - fz * f); h.o.position.set(h.x, (a + b) / 2 - .015, h.z); h.o.rotation.set(h.bank || 0, h.a, Math.atan2(a - b, 2 * f), 'YXZ');
    const gx = ground(h.x + .8, h.z) - ground(h.x - .8, h.z), gz = ground(h.x, h.z + .8) - ground(h.x, h.z - .8); N.set(-gx, 1.6, -gz).normalize(); const p = N.dot(V.set(h.x, (a + b) / 2 + .02, h.z)); for (const s of h.sh) s.userData.u.P.value.set(N.x, N.y, N.z, p);
  }
  function turnHead(h, me, dt) {      // 가까이 온 사람을 목을 돌려 바라본다
    const D = Math.hypot(me.x - h.x, me.z - h.z), da = wrap(Math.atan2(-(me.z - h.z), me.x - h.x) - h.a), on = h.st === 'stand' && !/graze|paw|toss/.test(h.act) && D < 8 && Math.abs(da) < 2.1; h.look += ((on ? clamp(da, -1.25, 1.25) : 0) - h.look) * (1 - Math.exp(-dt * 2.6)); if (Math.abs(h.look) < .004) return;
    for (const n of ['Neck_06', 'Neck1_07', 'Neck2_08', 'Neck3_09', 'Head_010']) spin(h, h.B[n], 0, 1, 0, h.look * .2);
  }
  /* 뼈를 몸 기준 축(앞 x · 위 y · 옆 z)으로 돌린다 */
  function spin(h, b, x, y, z, a) { b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(Q1).invert(); h.o.getWorldQuaternion(Q2); V1.set(x, y, z).applyQuaternion(Q2).applyQuaternion(Q1); b.quaternion.premultiply(Q2.setFromAxisAngle(V1, a)); }
  function hooves(h) { h.o.updateMatrixWorld(true); HOOF.forEach((n, i) => { h.B[n].getWorldPosition(V); const y = V.y - ground(V.x, V.z); if (y > .19) h.hoof[i] = Math.max(h.hoof[i], y); else if (y < .125 && h.hoof[i]) { const p = h.hoof[i], stomp = h.act === 'paw' && h.st === 'stand'; h.hoof[i] = 0; const k = stomp ? .8 : clamp(h.v / 7, .12, 1); onHoof && onHoof(V.x, V.z, k, stomp); if (stomp || h.v > 3) bits.add(V, k, h.a, h.v); } }); }
  function layDown(h) {      // 쓰러진 말: 옆으로 누워 목과 다리를 늘어뜨린다
    for (const k in h.A) h.A[k].setEffectiveWeight(k === 'stand' ? 1 : 0); h.A.stand.time = 15 - T0; h.mix.update(0); h.o.position.set(0, 0, 0); h.o.quaternion.identity(); h.o.updateMatrixWorld(true);
    const s = (n, z, x = 0, y = 0) => { const b = h.B[n]; if (z) spin(h, b, 0, 0, 1, z); if (x) spin(h, b, 1, 0, 0, x); if (y) spin(h, b, 0, 1, 0, y); };
    for (const [n, z, x] of DEAD) { s(n, z, x); h.o.updateMatrixWorld(true); }
    const [x, z, a] = h.home, n = new THREE.Vector3(ground(x - .8, z) - ground(x + .8, z), 1.6, ground(x, z - .8) - ground(x, z + .8)).normalize(), t = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); t.addScaledVector(n, -t.dot(n)).normalize(); const y = new THREE.Vector3().crossVectors(n, t);
    h.o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, y, n)); h.o.position.set(x, ground(x, z), z).addScaledVector(n, .26).addScaledVector(y, -1.1); h.o.updateMatrixWorld(true);
  }
  /* ---------- 태어나 처음 일어서기: 몸통은 앞뒤 높이로, 다리는 접는 정도를 풀어서 발굽을 제자리에 붙인다 ---------- */
  let born = null; const LEG = { fl: ['LeftArm_025', 'LeftForeArm_026', 'LeftHand_027', 'LeftFingerBaseTip_029'], fr: ['RightArm_032', 'RightForeArm_033', 'RightHand_034', 'RightFingerBaseTip_036'], hl: ['LeftUpLeg_037', 'LeftLeg_038', 'LeftFoot_039', 'LeftToeBase_040', 'LeftFootHoof_Tip_042'], hr: ['RightUpLeg_049', 'RightLeg_050', 'RightFoot_051', 'RightToeBase_052', 'RightFootHoof_Tip_054'] }, FOLD = { f: [0, -2.55, -.9] };
  const key = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const [a, u] = K[i - 1], [b, v] = K[i]; return lerp(u, v, ss(a, b, t)); } return K[K.length - 1][1]; };
  const rot2 = (p, o, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
  /* 누워 있을 때 꼬리가 땅속으로 내려가지 않고 뒤로 늘어지게 한다 */
  function tail(h, p) {
    const C = h.tailB || (h.tailB = h.bones.filter(b => /^Tail/.test(b.name))); for (let i = 0; i < C.length; i++) { const b = C[i], e = C[i + 1] || b.children.find(q => q.isBone); if (!e) break; b.updateWorldMatrix(true, true); b.getWorldPosition(A1); e.getWorldPosition(A2); const l = A1.distanceTo(A2), y = A1.y - ground(A1.x, A1.z) - .05, dn = clamp(y / Math.max(l, .001), -.2, 1); if (l < .001 || A1.y - A2.y <= dn * l + .002) continue; A2.applyMatrix4(A4.copy(h.o.matrixWorld).invert()); A1.applyMatrix4(A4); const now = Math.atan2(A2.y - A1.y, A2.x - A1.x), to = -Math.PI + Math.asin(dn) - p; spin(h, b, 0, 0, 1, wrap(to - now)); }
  }
  const LIE = [-.12, -3.05, -3.9], LIFT = [.52, -2.15, -3.1];      // 앞다리: 접고 엎드린 모양 → 무릎을 들어 올린 모양 (마디마다 향하는 각)
  function rise(t) {
    const h = born.h, sc = born.k * 1.03, o = h.o, P = new THREE.Vector3(), inv = new THREE.Matrix4(); for (const k in h.A) h.A[k].setEffectiveWeight(k === 'stand' ? 1 : 0); h.A.stand.time = .30 + .10 * Math.sin(t * .9); h.mix.update(0);
    /* 앞몸·뒷몸 높이 (선 자세 = 1) */
    const wob = ss(5.9, 6.6, t) * ss(10.6, 7.6, t), F = key(t, [[0, .16], [2.7, .16], [3.7, .60], [3.95, .62], [4.35, .15], [4.7, .19], [5.1, .17], [6.1, .86], [6.8, .84], [7.6, .97], [8.4, 1]]) + .03 * wob * Math.sin(t * 5.3) + .006 * Math.sin(t * 3.4), R = key(t, [[0, .36], [3.2, .36], [3.8, .42], [4.3, .355], [5.7, .37], [6.7, .88], [7.0, .82], [7.7, .97], [8.4, 1]]) + .025 * wob * Math.sin(t * 4.1 + 1) + .004 * Math.sin(t * 3.4 + .5);
    const yF = 1.01 * F, yR = 1.37 * R, p = Math.asin(clamp((yF - yR) / 1.205, -1, 1)) + .3034, roll = key(t, [[0, .16], [3, .12], [3.9, -.07], [4.4, .14], [5.3, .08], [6.2, 0]]) + .075 * wob * Math.sin(t * 3.7), sx = key(t, [[0, 0], [5.4, 0], [6.6, .06], [7.6, 0]]), sway = .07 * wob * Math.sin(t * 3.7 + .4), gy = ground(h.x, h.z);
    o.rotation.set(roll, h.a, p, 'YXZ'); const Y = (yR - (-.25 * Math.sin(p) + 1.37 * Math.cos(p))) * sc; o.position.set(h.x + (Math.cos(h.a) * sx + Math.sin(h.a) * sway) * sc, gy + Y, h.z + (-Math.sin(h.a) * sx + Math.cos(h.a) * sway) * sc); o.updateMatrixWorld(true); inv.copy(o.matrixWorld).invert();
    /* 목과 머리: 바닥에 떨구고 있다가 무게를 앞으로 던지며 일어난다 */
    const n = key(t, [[0, -1.05], [1.1, -1.05], [2.1, .10], [2.7, -.10], [3.5, .30], [4.0, .1], [4.45, -.75], [5.1, -.35], [5.7, .15], [6.4, -.45], [7.4, -.25], [8.6, -.05], [9.6, .12]]) - p * .75 + .05 * wob * Math.sin(t * 6), hd = key(t, [[0, .55], [1.1, .5], [2.1, .05], [4.0, -.1], [4.45, .4], [5.7, 0], [6.4, .2], [9, -.05]]), lk = key(t, [[0, .5], [1.4, .5], [2.3, -.15], [5, 0], [8.8, 0], [9.9, born.look || 0]]), shake = .30 * ss(8.0, 8.2, t) * ss(9.0, 8.6, t) * Math.sin(t * 27);
    for (const [b, w] of [['Neck_06', .34], ['Neck1_07', .26], ['Neck2_08', .22], ['Neck3_09', .18]]) { spin(h, h.B[b], 0, 0, 1, n * w); spin(h, h.B[b], 0, 1, 0, lk * w); } spin(h, h.B.Head_010, 0, 0, 1, hd); if (shake) spin(h, h.B.Head_010, 1, 0, 0, shake);
    for (const s of ['Left', 'Right']) { const e = h.B[s + '_Ear_015'] || h.B[s + '_Ear_013'], fl = Math.exp(-(((t - (s === 'Left' ? .75 : 6.9)) / .07) ** 2)) + Math.exp(-(((t - (s === 'Left' ? 5.0 : 1.5)) / .07) ** 2)); if (e) spin(h, e, 1, 0, 0, (s === 'Left' ? -1 : 1) * (.5 * fl + .35 * ss(2.2, .8, t))); }
    o.updateMatrixWorld(true);
    /* 발굽 자리: [시간, 앞뒤, 벌린 폭, 높이] */
    const step = (a, b) => Math.sin(clamp((t - a) / (b - a), 0, 1) * Math.PI) * .13, side = { fl: -1, fr: 1, hl: -1, hr: 1 }, T = {
      fl: [key(t, [[0, 1.42], [2.9, 1.42], [4.0, 1.40], [4.4, 1.62], [5.1, 1.36], [6.6, 1.20], [7.0, 1.20], [7.4, .92]]), key(t, [[0, .12], [2.9, .20], [6.6, .30], [7.0, .30], [7.4, .11]]), step(7.0, 7.4)],
      fr: [key(t, [[0, 1.30], [3.2, 1.30], [4.0, 1.30], [4.4, 1.52], [5.2, 1.22], [7.5, 1.12], [7.9, .87]]), key(t, [[0, .12], [3.2, .24], [6.6, .32], [7.5, .30], [7.9, .13]]), step(7.5, 7.9)],
      hl: [key(t, [[0, .16], [5.2, .16], [5.7, -.08], [7.8, -.10], [8.2, -.25]]), key(t, [[0, .30], [5.7, .34], [7.8, .30], [8.2, .16]]), step(5.2, 5.7) * .6 + step(7.8, 8.2)],
      hr: [key(t, [[0, .22], [5.4, .22], [5.9, -.22], [8.2, -.36], [8.6, -.23]]), key(t, [[0, .26], [5.9, .36], [8.2, .32], [8.6, .15]]), step(5.4, 5.9) * .6 + step(8.2, 8.6)] };
    /* 뒷발 끝마디가 땅과 이루는 각: 누웠을 때 → 발을 뗄 때 → 디뎠을 때 */
    const toe = { hl: key(t, [[0, -.35], [5.2, -.35], [5.45, -1.30], [5.7, -1.08], [7.8, -1.08], [8.0, -1.42], [8.2, -1.08]]), hr: key(t, [[0, -.35], [5.4, -.35], [5.65, -1.30], [5.9, -1.08], [8.2, -1.08], [8.4, -1.42], [8.6, -1.08]]) };
    for (const k in LEG) { const nm = LEG[k], Q = nm.map(b => { h.B[b].getWorldPosition(P); P.applyMatrix4(inv); return [P.x, P.y, P.z]; }), [tx, tz, ty] = T[k], c = Math.cos(h.a), s = Math.sin(h.a), z = side[k] * tz + .03, wx = h.x + (tx * c + z * s) * sc, wz = h.z + (-tx * s + z * c) * sc, O = Q[0], n = Q.length - 1, u = k === 'fl' ? clamp((t - 2.15) / .8, 0, 1) : k === 'fr' ? clamp((t - 2.45) / .85, 0, 1) : 1; P.set(wx, ground(wx, wz) + (ty + .015) * sc, wz).applyMatrix4(inv);
      const dz = P.z - O[2], want = Math.hypot(P.x - O[0], P.y - O[1], dz), zl = Q[n][2] - O[2]; let ang;      // ang = 마디마다 향할 각 (몸 옆면에서)
      if (k[0] === 'h') {      // 무릎과 뒷발목은 늘 함께 접히고 함께 펴진다. 접는 정도 하나로 풀리므로 자세가 튀지 않는다
        const l = [0, 1, 2, 3].map(i => Math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1])), flat = Math.sqrt(Math.max(.01, want * want - zl * zl)), g = Math.atan2(P.y - O[1], P.x - O[0]), ex = O[0] + Math.cos(g) * flat - l[3] * Math.cos(toe[k] - p), ey = O[1] + Math.sin(g) * flat - l[3] * Math.sin(toe[k] - p), D = Math.hypot(ex - O[0], ey - O[1]), G = Math.atan2(ey - O[1], ex - O[0]);
        const chain = f => { const u = lerp(-.97, -2.01, f), v = u + lerp(.86, 2.66, f); return [l[0] + l[1] * Math.cos(u) + l[2] * Math.cos(v), l[1] * Math.sin(u) + l[2] * Math.sin(v), u, v]; }; let a = -.5, b = 1.15; for (let i = 0; i < 18; i++) { const m = (a + b) / 2, e = chain(m); Math.hypot(e[0], e[1]) > D ? a = m : b = m; }
        const e = chain((a + b) / 2), A = G - Math.atan2(e[1], e[0]); ang = [A, A + e[2], A + e[3], toe[k] - p];
      } else {      // 앞다리: 가장 길게 뻗은 곳보다 더 접힌 쪽에서만 답을 찾는다
        const fold = FOLD.f, pose = f => { let e = Q.map(q => [q[0], q[1]]); for (let i = 1; i < fold.length; i++) { const pv = e[i]; e = e.map((q, j) => j > i ? rot2(q, pv, fold[i] * f) : q); } return e; }, far = f => { const e = pose(f)[n]; return Math.hypot(e[0] - O[0], e[1] - O[1], zl); }; let a = 0; for (let i = 1; i <= 24; i++) if (far(i / 48) > far(a)) a = i / 48; let b = a; for (let i = Math.ceil(a * 48); i <= 48; i++) if (far(i / 48) < far(b)) b = i / 48; const lim = far(a) * .995, q = want / lim, len = q < .93 ? want : lim * (.93 + .07 * (1 - Math.exp(-(q - .93) / .07))); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; far(m) > len ? a = m : b = m; }      // 다 뻗기 직전부터는 천천히 펴진다
       
        const e = pose((a + b) / 2), A = Math.atan2(P.y - O[1], P.x - O[0]) - Math.atan2(e[n][1] - O[1], e[n][0] - O[0]); ang = [0, 1, 2].map(i => A + Math.atan2(e[i + 1][1] - e[i][1], e[i + 1][0] - e[i][0]));
        if (u < 1) ang = ang.map((v, i) => u < .5 ? lerp(LIE[i], LIFT[i], ss(0, .5, u)) : lerp(LIFT[i], LIFT[i] + wrap(v - LIFT[i]), ss(.5, 1, u))); }
      let turn = 0; for (let i = 0; i < n; i++) { const w = ang[i] - Math.atan2(Q[i + 1][1] - Q[i][1], Q[i + 1][0] - Q[i][0]); h.B[nm[i]].parent.updateWorldMatrix(true, false); spin(h, h.B[nm[i]], 0, 0, 1, wrap(w - turn)); turn = w; }
      h.B[nm[0]].updateMatrixWorld(true); h.B[nm[n]].getWorldPosition(A1).applyMatrix4(inv); A1.x -= O[0]; A1.y -= O[1]; A1.z -= O[2]; A2.set(P.x - O[0], P.y - O[1], dz); A3.crossVectors(A1, A2); const sn = A3.length(); if (sn > 1e-6) { A3.divideScalar(sn); spin(h, h.B[nm[0]], A3.x, A3.y, A3.z, Math.atan2(sn, A1.dot(A2)) * ss(.5, 1, u)); } }      // 옆으로 벌리기: 발끝이 정한 자리에 닿게 다리 전체를 기울인다
    tail(h, p);
    o.updateMatrixWorld(true); const gx = ground(h.x + .8, h.z) - ground(h.x - .8, h.z), gz = ground(h.x, h.z + .8) - ground(h.x, h.z - .8); N.set(-gx, 1.6, -gz).normalize(); const pl = N.dot(P.set(h.x, gy + .02, h.z)); for (const q of h.sh) q.userData.u.P.value.set(N.x, N.y, N.z, pl);
  }
  const WAY = new THREE.CatmullRomCurve3([[24.6, 21], [24, 13.6], [24.2, 6.5], [27, -3], [31, -14], [33, -22], [35.5, -29], [42.5, -34.8], [48.5, -40.5], [51.8, -47], [52.6, -56]].map(p => new THREE.Vector3(p[0], 0, p[1]))), WL = WAY.getLength(), _wp = new THREE.Vector3(), _wt = new THREE.Vector3();
  const onWay = (s, off) => { const u = clamp(s / WL, 0, 1); WAY.getPointAt(u, _wp); WAY.getTangentAt(u, _wt); return [_wp.x + _wt.z * off, _wp.z - _wt.x * off, Math.atan2(-_wt.z, _wt.x)]; };
  return {
    list: herd, bits,
    /* 심장에서 풀려난 영혼이 짐승의 몸으로 태어난다: 물가에 웅크린 한 마리가 두 번 만에 일어선다 */
    birth(at) { this.set(0); born = Object.assign({ h: herd[1], sc: .84 }, at); for (const h of herd) h.o.visible = h === born.h; const h = born.h, k = born.sc / 1; h.m.scale.multiplyScalar(k); born.k = k; h.x = at.x; h.z = at.z; h.a = at.a; for (const [U, m] of h.o.userData.U) { born.keep = born.keep || []; born.keep.push([U, U.uC.value.clone(), m, m.roughness]); U.uC.value.multiplyScalar(1.05); m.roughness = /hair/i.test(m.name) ? .62 : .34; } rise(0); },
    rise: t => rise(t),
    set(n) { if (born) { born.h.m.scale.multiplyScalar(1 / born.k); for (const [U, c, m, r] of born.keep) { U.uC.value.copy(c); m.roughness = r; } for (const h of herd) h.o.visible = true; born = null; } herd.forEach((h, i) => { h.dead = i < n; for (const s of h.sh) s.visible = !h.dead; for (const q of h.meshes) q.castShadow = h.dead; const [x, z, a] = h.dead ? h.home : LIVE[i]; h.x = x; h.z = z; h.a = a; h.v = 0; h.look = 0; h.bank = 0;
      if (h.dead) { layDown(h); h.tr[2] = 1.35; } else { h.mix.stopAllAction(); for (const k in h.A) { h.A[k].reset().play(); h.w[k] = k === 'stand' ? 1 : 0; h.A[k].setEffectiveWeight(h.w[k]); } act(h, i === 1 ? 'paw' : i === 0 ? 'graze' : 'calm'); if (i === 3) { h.st = 'run'; h.tk = 6; h.lap = 34; h.v = GAL * 1.2; h.w.gallop = 1; h.w.stand = 0; } place(h); } }); },
    /* 풀려난 말들: 호숫가 길을 따라 한 줄로 천천히 반대편으로 걸어간다. s0 = 앞장선 말이 지나온 거리 */
    amble(s0) { this.set(0); herd.forEach((h, i) => { h.st = 'amble'; h.act = null; h.s = s0 - i * 3.5 - [0, .5, -.2, .7][i]; h.sv = WALK * [1.42, 1.38, 1.46, 1.40][i]; h.off = [.25, -.55, .5, -.2][i]; h.v = h.sv; h.w.walk = 1; h.w.stand = 0; h.w.gallop = 0; h.A.walk.time = i * .31; const p = onWay(h.s, h.off); h.x = p[0]; h.z = p[1]; h.a = p[2]; h.bank = 0; place(h); }); },
    update(dt, me) {
      if (born) { bits.step(dt); return; }
      dt = Math.min(dt, .05); for (const h of herd) { if (h.dead) continue; h.t += dt; const D = Math.hypot(me.x - h.x, me.z - h.z);
        if (h.st === 'stand' && h.t > h.len) think(h, me);
        h.spook = Math.max(0, h.spook - dt); if (me.fast && D < 4.6 && h.st === 'stand' && !h.spook) { h.spook = 9; h.st = 'run'; h.act = null; let b = 0, bd = -9; TRACK.forEach((p, i) => { const ux = p[0] - h.x, uz = p[1] - h.z, l = Math.hypot(ux, uz), s = -((me.x - h.x) * ux + (me.z - h.z) * uz) / (l * D) - Math.abs(l - 9) * .1; if (s > bd) { bd = s; b = i; } }); h.tk = b; h.lap = rnd(3, 6) | 0;}      // 뛰어서 다가가면 놀라 달아난다
        if (h.st === 'amble') { h.s += h.sv * dt; const p = onWay(h.s, h.off); h.x = p[0]; h.z = p[1]; h.a += wrap(p[2] - h.a) * Math.min(1, dt * 1.6); h.v = h.sv; } else move(h, dt, me); blend(h, dt); place(h); turnHead(h, me, dt); hooves(h);
        h.tr[0] = h.x; h.tr[1] = h.z; const r = h.v < .1 ? 1.0 : 0; h.tr[2] = r && D > r + .15 ? r : D > 1.2 ? r : 0; }
      bits.step(dt); }
  };
}
const A1 = new THREE.Vector3(), A2 = new THREE.Vector3(), A3 = new THREE.Vector3(), A4 = new THREE.Matrix4(), V1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), L0 = new THREE.Vector3(44, 47, 37).normalize();
/* 쓰러진 자세: 뼈, 옆축으로 돌리는 각, 앞축으로 돌리는 각 */
const DEAD = [['Neck_06', -.35, 0], ['Neck2_08', -.2, 0], ['Head_010', .3, 0], ['LeftArm_025', .35, 0], ['LeftForeArm_026', -.55, 0], ['RightArm_032', .1, 0], ['RightForeArm_033', -.25, 0], ['LeftUpLeg_037', .25, 0], ['RightUpLeg_049', -.1, 0], ['Tail_043', .25, 0]];

function dirt(root) {      // 발굽에 차인 흙과 먼지
  const n = 150, P = new Float32Array(n * 3), C = new Float32Array(n * 4), Z = new Float32Array(n), q = Array.from({ length: n }, () => ({ l: 0, m: 1, v: new THREE.Vector3(), s: 0, d: 0 })); let c = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aS', new THREE.BufferAttribute(Z, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 aC; attribute float aS; varying vec4 vC; void main(){ vC = aC; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = aS * projectionMatrix[1][1] * 540. / -p.z; }', fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1., vC.a > .8 ? .6 : 0., d)); }' })); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 7; root.add(m);
  return { m, add(p, k, a, v) { for (let i = 0; i < 9; i++) { const o = q[c], j = c; c = (c + 1) % n; const dust = i < 4; o.d = dust; o.l = o.m = dust ? rnd(.7, 1.3) : rnd(.35, .7); o.s = dust ? rnd(.16, .34) * (.5 + k * .6) : rnd(.011, .027); P[j * 3] = p.x + rnd(-.08, .08); P[j * 3 + 1] = p.y - .06; P[j * 3 + 2] = p.z + rnd(-.08, .08); o.v.set(-Math.cos(a) * v * .16 + rnd(-.4, .4), dust ? rnd(.15, .5) : rnd(.9, 2.2) * (.5 + k * .5), Math.sin(a) * v * .16 + rnd(-.4, .4)); const b = rnd(.75, 1.1); C.set(dust ? [.50 * b, .44 * b, .30 * b, 0] : [.13 * b, .10 * b, .05 * b, 1], j * 4); } },
    step(dt) { for (let i = 0; i < n; i++) { const o = q[i]; if (o.l <= 0) { Z[i] = 0; continue; } o.l -= dt; const k = 1 - o.l / o.m; if (!o.d) o.v.y -= 9.8 * dt; else o.v.multiplyScalar(1 - dt * 1.8); P[i * 3] += o.v.x * dt; P[i * 3 + 1] += o.v.y * dt; P[i * 3 + 2] += o.v.z * dt; Z[i] = o.s * (o.d ? 1 + k * 2.2 : 1); if (o.d) C[i * 4 + 3] = .24 * Math.sin(Math.min(1, k * 1.5 + .08) * Math.PI); } g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = g.attributes.aS.needsUpdate = true; } };
}
