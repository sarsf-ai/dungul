// hedĕra — 플레이어. models/hero.glb 의 뼈 43개를 움직인다
//   평소에는 모델에 든 '서 있기' 동작으로 숨 쉬고, 장면이 팔(arms)·다리·허리(BODY)를 움직이면 그 부분만 부드럽게 넘겨받는다
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), Q = () => new THREE.Quaternion();
const _p = Q(), _q = Q(), _r = Q(), _b = Q(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3();
export const heroTpl = { glb: null };
/* 겹쳐 보이는 잔상처럼 같은 몸이 더 필요할 때 */
export function heroClone() { const r = skClone(heroTpl.glb.scene), bones = {}; r.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.name === 'Eyelids') o.visible = false; }); return { rig: r, bones }; }

/* ---------- 눈: 얼굴이 한 장의 그림이라 눈가만 정면에서 다시 뽑아, 그 그림의 눈동자·눈꺼풀·눈썹을 밀고 당긴다 ---------- */
const EX0 = -.064, EY0 = 1.660, EW = .128, EH = .048, EN = 1024, EM = 384;
function eyeMap(geo, tex) {
  const P = geo.attributes.position, T = geo.attributes.uv, I = geo.index, n = I ? I.count : P.count, at = i => I ? I.getX(i) : i, im = tex.image, c0 = document.createElement('canvas'); c0.width = im.width; c0.height = im.height; const g0 = c0.getContext('2d', { willReadFrequently: true }); g0.drawImage(im, 0, 0);
  const W = im.width, H = im.height, S = g0.getImageData(0, 0, W, H).data, cv = document.createElement('canvas'); cv.width = EN; cv.height = EM; const g = cv.getContext('2d'), D = g.createImageData(EN, EM), o = D.data, Zb = new Float32Array(EN * EM).fill(-9), px = x => (x - EX0) / EW * EN, py = y => (1 - (y - EY0) / EH) * EM;
  for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), ax = px(P.getX(a)), ay = py(P.getY(a)), bx = px(P.getX(b)), by = py(P.getY(b)), cx = px(P.getX(c)), cy = py(P.getY(c)), az = P.getZ(a), bz = P.getZ(b), cz = P.getZ(c); if (Math.max(az, bz, cz) < .06) continue; const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(EN - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(EM - 1, Math.ceil(Math.max(ay, by, cy))), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (x0 > x1 || y0 > y1 || Math.abs(d) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X_ = x + .5, Y_ = y + .5, u = ((X_ - ax) * (cy - ay) - (cx - ax) * (Y_ - ay)) / d, v = ((bx - ax) * (Y_ - ay) - (X_ - ax) * (by - ay)) / d; if (u < -.002 || v < -.002 || u + v > 1.004) continue; const z = az + u * (bz - az) + v * (cz - az), k = y * EN + x; if (z <= Zb[k]) continue; Zb[k] = z; const tu = T.getX(a) + u * (T.getX(b) - T.getX(a)) + v * (T.getX(c) - T.getX(a)), tv0 = T.getY(a) + u * (T.getY(b) - T.getY(a)) + v * (T.getY(c) - T.getY(a)), tv = tex.flipY ? 1 - tv0 : tv0, fx = clamp(tu * W - .5, 0, W - 1.001), fy = clamp(tv * H - .5, 0, H - 1.001), ix = fx | 0, iy = fy | 0, p = fx - ix, q = fy - iy, m = (iy * W + ix) * 4, r = m + W * 4; for (let e = 0; e < 3; e++) o[k * 4 + e] = (S[m + e] * (1 - p) + S[m + 4 + e] * p) * (1 - q) + (S[r + e] * (1 - p) + S[r + 4 + e] * p) * q; o[k * 4 + 3] = 255; } }
  g.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* eG = 눈동자(옆, 위아래 m) · eL = 위 눈꺼풀 · eS = 아래 눈꺼풀 · eB = 눈썹(+ 찌푸림) */
export const EYES_GLSL = `
  uniform sampler2D eMap; uniform vec2 eG; uniform float eL, eS, eB;
  vec3 heroEyes(vec3 P, vec3 base){ float ax = abs(P.x), s = sign(P.x), y = P.y, w = step(.07, P.z) * smoothstep(.060, .056, ax) * smoothstep(1.6625, 1.6635, y) * smoothstep(1.7040, 1.7030, y); if (w < .001) return base;
    float u = (ax - .0358) / .0158, au = abs(u), yU = 1.6806 - (u < -.2 ? .0062 * pow(min((-.2 - u) / .8, 1.3), 1.5) : .0074 * pow(min((u + .2) / 1.2, 1.3), 1.5)), yL = min(1.6724 + .0022 * pow(abs(u + .05), 1.6), yU - .0002);
    float in_ = 1. - smoothstep(.90, 1.12, au), lo = yL + .0024 * eS * in_ * max(0., 1. - au * au), dl = max(0., yU - max(lo + .0010, yU - (yU - yL) * eL)) * in_, th = .0022, y1 = yU - dl; vec2 q = vec2(ax, y);
    if (y < lo && y > yL - .010) q.y = mix(yL - .010, yL, (y - yL + .010) / (lo - yL + .010));
    float bx = clamp((ax - .012) / .040, 0., 1.), yb = mix(1.6850, 1.6925, clamp((ax - .012) / .038, 0., 1.)), wb = smoothstep(.006, .014, ax) * smoothstep(.060, .050, ax), db = eB * wb * mix(.0040, .0014, bx);
    if (y >= y1) q.y = y + (y < y1 + th ? dl : mix(dl, db, clamp((y - y1 - th) / max(yb - db - y1 - th, 1e-4), 0., 1.))) * (1. - smoothstep(yb + .0025, 1.7030, y));
    q.x += eB * wb * .0028 * smoothstep(.034, .016, ax) * smoothstep(yb - .0055, yb - .001, y) * (1. - smoothstep(yb + .004, 1.7030, y));
    float op = smoothstep(yL - .0009, yL - .0004, q.y) * smoothstep(yU + .0014, yU + .0008, q.y) * step(au, 1.02);
    if (op > 0. && q.x > .0205 && q.x < .0515) { float g = eG.x * s * op, C = .0342, r = .0067, v = q.y - 1.6770 - eG.y, h = sqrt(max(r * r - v * v, 1e-9)), n = C + g;
      q.x = q.x < n - h ? .0205 + (q.x - .0205) * (C - h - .0205) / max(n - h - .0205, 1e-4) : q.x > n + h ? .0515 - (.0515 - q.x) * (.0515 - C - h) / max(.0515 - n - h, 1e-4) : q.x - g;
      q.y = clamp(q.y - eG.y * op * smoothstep(r * 1.25, r * .8, length(vec2(q.x - C, v))), min(yL + .0002, q.y), max(yU - .0002, q.y)); }
    return mix(base, texture2D(eMap, (vec2(q.x * s, q.y) - vec2(${EX0}, ${EY0.toFixed(4)})) / vec2(${EW}, ${EH}), -.5).rgb, w * smoothstep(.00002, .00010, length(q - vec2(ax, y)))); }
`;

export function makeHero(glb, BODY) {
  heroTpl.glb = glb; const { rig, bones: B } = heroClone(), lids = rig.getObjectByName('Eyelids'), S = { rig, bones: B, w: 1, blink: 2, t: 0, gun: false, shut: 0, nod: 0, look: null, focus: -1, f: 0, gx: 0, gy: 0, sx: 0, sy: 0, st: 0 };
  { let head = null; rig.traverse(o => { if (o.isMesh && o !== lids && o.material.name === 'GunslingerHead') head = o; }); if (head) { head.userData.eyes = S.eyes = { eMap: { value: eyeMap(head.geometry, head.material.map) }, eG: { value: new THREE.Vector2() }, eL: { value: 0 }, eS: { value: 0 }, eB: { value: 0 } }; } }
  if (lids) lids.visible = true; const hip = B.Hips; rig.updateMatrixWorld(true);
  rig.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o !== lids; o.receiveShadow = true; if (o !== lids) { o.material = o.material.clone(); if (!/Head/.test(o.material.name)) o.material.side = THREE.DoubleSide; }      // 코트 안쪽은 보이게, 겹쳐 놓은 머리카락은 앞면만
     if (o.material.transparent && /hair/i.test(o.material.name)) { o.material = o.material.clone(); o.material.transparent = false; o.material.alphaTest = .4; } } });
  const names = Object.keys(B), rest = {}, restP = {}, baseQ = {}, baseP = {}, W0 = {}, P0 = {}; for (const n of names) { rest[n] = B[n].quaternion.clone(); restP[n] = B[n].position.clone(); baseQ[n] = rest[n].clone(); baseP[n] = restP[n].clone(); W0[n] = B[n].getWorldQuaternion(Q()); P0[n] = B[n].getWorldPosition(new THREE.Vector3()); }
  // 팔: 양옆으로 곧게 뻗은 자세를 0 으로 삼아 장면의 팔 회전을 그대로 받는다
  const arm = {}; for (const [sd, s] of [[-1, 'Right'], [1, 'Left']]) { const d = P0[s + 'LowerArm'].clone().sub(P0[s + 'UpperArm']).normalize(), t = Q().setFromUnitVectors(d, new THREE.Vector3(sd, 0, 0)), a = arm[sd] = { s, q: {}, rest: Q().setFromEuler(new THREE.Euler(.06, 0, -sd * 1.42)), k: 1 }; for (const n of ['UpperArm', 'LowerArm', 'Hand']) a.q[n] = t.clone().multiply(W0[s + n]); }
  S.rest = { W: W0, P: P0 }; S.hook = null; S.turn = (n, ax, a) => turn(n, _q.setFromAxisAngle(ax, a));
  S.shoulder = sd => P0[arm[sd].s + 'UpperArm'];
  const mx = new THREE.AnimationMixer(rig), clip = n => THREE.AnimationClip.findByName(glb.animations, n); if (clip('Idle')) mx.clipAction(clip('Idle')).play();
  const grip = {}; { const c = clip('Attack'); if (c) for (const tr of c.tracks) { const m = tr.name.match(/^(Right(?:Fingers|Index|Thumb)\w*)\.quaternion$/); if (m) grip[m[1]] = Q().fromArray(tr.createInterpolant().evaluate(Math.min(1.2, c.duration * .4))); } }

  /* 모델 기준 회전: 부모를 거슬러 올라가며 곱한다 */
  const wq = (o, out) => { out.identity(); for (; o && o !== rig; o = o.parent) out.premultiply(o.quaternion); return out; };
  const turn = (n, q) => { const o = B[n]; if (!o) return; wq(o.parent, _p); _r.copy(_p).invert().multiply(q).multiply(_p); o.quaternion.premultiply(_r); }, aim = (n, q, k) => { const o = B[n]; wq(o.parent, _p); _r.copy(_p).invert().multiply(q); if (k >= 1) o.quaternion.copy(_r); else o.quaternion.slerp(_r, k); };
  const rx = a => _q.setFromAxisAngle(X, a);

  S.update = (g, dt) => {
    S.t += dt; const L = BODY.leg.value, bend = BODY.bend.value; g.getWorldQuaternion(_b); _up.set(0, 1, 0).applyQuaternion(_b); const down = _up.y < .97, busy = down || Math.abs(L.x) + Math.abs(L.y) + Math.abs(L.z) + Math.abs(L.w) > .001 || Math.abs(bend) > .001 || BODY.dz.value > 0;
    S.w = _up.y < .7 ? 0 : busy ? Math.max(0, S.w - dt * 3.2) : Math.min(1, S.w + dt * 2.2); const w = ease(S.w); for (const n of names) { B[n].quaternion.copy(baseQ[n]); B[n].position.copy(baseP[n]); } mx.update(dt); for (const n of names) { baseQ[n].copy(B[n].quaternion); baseP[n].copy(B[n].position); }      // 믹서는 값이 바뀐 뼈만 쓰므로, 장면이 돌려 놓은 뼈를 먼저 되돌린다
    if (w < 1) for (const n of names) { B[n].quaternion.slerp(rest[n], 1 - w); B[n].position.lerp(restP[n], 1 - w); }
    // 허리
    if (Math.abs(bend) > .0005) { turn('Spine', rx(bend * .55)); turn('Chest', rx(bend * .45)); }
    if (S.nod > .001) { turn('Neck', rx(S.nod * .45)); turn('Head', rx(S.nod * .55)); }
    // 다리·코트 자락
    if (w < 1) for (const [s, hp, kn, sd] of [['Left', L.x, L.y, 1], ['Right', L.z, L.w, -1]]) { turn(s + 'UpperLeg', _q.setFromAxisAngle(Z, -sd * .055 * (1 - w))); turn(s + 'UpperLeg', rx(-hp)); turn(s + 'LowerLeg', rx(kn)); { const a = kn - hp, f = a < .55 ? -a : -.55 + 1.1 * clamp((a - .55) / .7, 0, 1), pr = clamp((.9 - _up.y) / .6, 0, 1); turn(s + 'Foot', rx(f + (.95 - f) * pr)); }      // 디딜 땐 바닥에 붙고, 꿇거나 엎드리면 발등이 펴진다
      const f = clamp(hp, 0, 1.4), bk = clamp(-hp + kn * .25, 0, .8); turn(s + 'CoatFront1', rx(-f * .72)); turn(s + 'CoatFront2', rx(f * .22)); turn(s + 'CoatBack1', rx(bk * .55)); }
    // 팔
    for (const sd of [-1, 1]) { const a = arm[sd], R = g.arms[sd].quaternion, an = R.angleTo(a.rest), k = 1 - w * (1 - ease(clamp((an - .02) / .30, 0, 1))); if (k > .001) { _b.setFromAxisAngle(X, bend).multiply(R); const H = _b.clone(); for (const n of ['UpperArm', 'LowerArm', 'Hand']) aim(a.s + n, _q.copy(H).multiply(a.q[n]), k); } }
    if (S.gl) for (const sd of [1, -1]) S.gl[sd].pose(sd < 0 && g.gun.parent !== g.holster ? S.gripPose : S.easy);
    if (S.hook) S.hook();
    // 총: 총집에 든 총은 모델의 것, 뽑으면 손에 든 리볼버
    const out = g.gun.parent !== g.holster; g.gun.visible = out; if (B.Gun) B.Gun.scale.setScalar(out ? 1e-4 : 1); if (out) for (const n in grip) B[n].quaternion.copy(grip[n]);
    if (lids && lids.morphTargetInfluences) { S.blink -= dt; if (S.blink < -.16) S.blink = (1.6 + Math.random() * 3.6) * (1 + S.f * .8); lids.morphTargetInfluences.fill(S.shut > 0 ? S.shut : down ? 1 : S.blink < 0 ? Math.sin(clamp(-S.blink / .16, 0, 1) * Math.PI) : 0); }
    if (S.eyes && dt > 0) gaze(g, dt, out, down);
    if (dt > 0) S.shut = S.nod = 0;      // 눈 감기·고개 떨구기는 장면이 매 순간 정해 준다
  };
  /* 시선과 집중: 볼 곳(look, 월드 좌표)이 있으면 그쪽으로 눈을 돌리고, 없으면 이따금 눈길을 옮긴다. 총을 뽑았거나 focus 가 높으면 눈을 가늘게 뜬다 */
  const gaze = (g, dt, out, down) => {
    const U = S.eyes; let x = 0, y = 0, hit = false; S.st -= dt; if (S.st < 0) { S.st = .5 + Math.random() * (S.f > .4 ? 2.4 : 1.7); const q = Math.random() < .45 ? 0 : 1; S.sx = q * (Math.random() * 2 - 1); S.sy = q * (Math.random() * 1.3 - 1); }
    if (S.look && !down) { B.Head.updateWorldMatrix(true, false); _w.copy(S.look); B.Head.worldToLocal(_w).applyQuaternion(W0.Head).add(P0.Head); _w.y -= 1.677; _w.z -= .09; const D = _w.length(), yaw = Math.atan2(_w.x, _w.z), pt = Math.asin(clamp(_w.y / (D || 1), -1, 1)); if (Math.abs(yaw) < .80 && D > .02) { hit = true; x = clamp(yaw / .60, -1, 1) + S.sx * .07; y = clamp(pt / .50, -1, 1) + S.sy * .06; } }
    if (!hit) { x = S.sx * .34; y = S.sy * .22; } const e = 1 - Math.exp(-dt * 22), far = Math.abs(x - S.gx) + Math.abs(y - S.gy) > .05; if (far || hit) { S.gx += (x - S.gx) * e; S.gy += (y - S.gy) * e; }
    const f = S.focus >= 0 ? S.focus : out ? .8 : 0; S.f += (f - S.f) * (1 - Math.exp(-dt * (f > S.f ? 5 : 2.2))); const k = down ? 0 : S.f, dn = Math.max(0, -S.gy);
    U.eG.value.set(S.gx * .0036 * (S.wide || 1), S.gy < 0 ? S.gy * .0019 : S.gy * .0005); U.eL.value = down ? 0 : .13 * k + .30 * dn; U.eS.value = .68 * k * (1 - .6 * dn); U.eB.value = .9 * k; S.look = null; S.focus = -1;
  };
  /* 머리에 붙은 점 (모델 좌표) → 월드 */
  S.onHead = (g, out, x, y, z) => { S.update(g, 0); g.updateMatrixWorld(true); _p.copy(W0.Head).invert(); _w.set(x, y, z).sub(P0.Head).applyQuaternion(_p); return B.Head.localToWorld(out.copy(_w)); };
  /* 가죽 장갑: 마디마다 뼈가 있는 손을 손목에 끼우고, 모델에 붙어 있던 뭉툭한 손은 걷어낸다 */
  S.easy = { Index: [.30, .38, .22], Middle: [.38, .46, .28], Ring: [.46, .52, .30], Pinky: [.52, .55, .32], Thumb: [[.25, 0, 0], [.08, -.15, 0], [0, -.15, 0]] };
  S.glove = (hs, set, gripPose) => { S.gripPose = gripPose; S.gl = {}; const M4 = new THREE.Matrix4();
    for (const [sd, s] of [[1, 'Left'], [-1, 'Right']]) { const h = hs[s], f = P0[s + 'Fingers1'].clone().sub(P0[s + 'Hand']).normalize(), n = new THREE.Vector3(0, 0, 1).cross(f).multiplyScalar(-sd).normalize(), x = new THREE.Vector3().crossVectors(n.clone().negate(), f).normalize(), q = Q().setFromRotationMatrix(M4.makeBasis(x, n.clone().negate(), f)); h.position.copy(P0[s + 'Hand']).addScaledVector(f, -.004); h.quaternion.copy(q); S.pin(h, s + 'Hand'); h.pose = p => set(h, p); S.gl[sd] = h; }
    rig.traverse(o => { if (!o.isSkinnedMesh || !/^Gunslinger$/.test(o.material.name)) return; const ids = new Set(o.skeleton.bones.map((b, i) => /^(Left|Right)(Hand|Fingers|Index|Thumb)/.test(b.name) ? i : -1).filter(i => i >= 0)), A = o.geometry.attributes, I = o.geometry.index, w = i => { let v = 0; for (let k = 0; k < 4; k++) if (ids.has(A.skinIndex.getComponent(i, k))) v += A.skinWeight.getComponent(i, k); return v; }, out = [], W = Float32Array.from({ length: A.position.count }, (_, i) => w(i)); for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2); if (W[a] + W[b] + W[c] < 1.5) out.push(a, b, c); } const ng = new THREE.BufferGeometry(); for (const k in A) ng.setAttribute(k, A[k]); ng.setIndex(out); o.geometry = ng; }); };
  S.pin = (o, n) => { const q = W0[n].clone().invert(); o.position.sub(P0[n]).applyQuaternion(q); o.quaternion.premultiply(q); B[n].add(o); };      // 모델 좌표에 놓인 물건을 뼈에 붙인다
  return S;
}
