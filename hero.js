// hedĕra — 플레이어. models/hero.glb 의 뼈 43개를 움직인다
//   평소에는 모델에 든 '서 있기' 동작으로 숨 쉬고, 장면이 팔(arms)·다리·허리(BODY)를 움직이면 그 부분만 부드럽게 넘겨받는다
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), Q = () => new THREE.Quaternion();
const _p = Q(), _q = Q(), _r = Q(), _b = Q(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3();
export const heroTpl = { glb: null };
/* 겹쳐 보이는 잔상처럼 같은 몸이 더 필요할 때 */
export function heroClone() { const r = skClone(heroTpl.glb.scene), bones = {}; r.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.name === 'Eyelids') o.visible = false; }); return { rig: r, bones }; }

export function makeHero(glb, BODY) {
  heroTpl.glb = glb; const { rig, bones: B } = heroClone(), lids = rig.getObjectByName('Eyelids'), S = { rig, bones: B, w: 1, blink: 2, t: 0, gun: false, shut: 0, nod: 0 };
  if (lids) lids.visible = true; const hip = B.Hips; rig.updateMatrixWorld(true);
  rig.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = o !== lids; o.receiveShadow = true; if (o !== lids) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; }      // 모자 속까지 보이게
     if (o.material.transparent && /hair/i.test(o.material.name)) { o.material = o.material.clone(); o.material.transparent = false; o.material.alphaTest = .4; } } });
  const names = Object.keys(B), rest = {}, restP = {}, baseQ = {}, baseP = {}, W0 = {}, P0 = {}; for (const n of names) { rest[n] = B[n].quaternion.clone(); restP[n] = B[n].position.clone(); baseQ[n] = rest[n].clone(); baseP[n] = restP[n].clone(); W0[n] = B[n].getWorldQuaternion(Q()); P0[n] = B[n].getWorldPosition(new THREE.Vector3()); }
  // 팔: 양옆으로 곧게 뻗은 자세를 0 으로 삼아 장면의 팔 회전을 그대로 받는다
  const arm = {}; for (const [sd, s] of [[-1, 'Right'], [1, 'Left']]) { const d = P0[s + 'LowerArm'].clone().sub(P0[s + 'UpperArm']).normalize(), t = Q().setFromUnitVectors(d, new THREE.Vector3(sd, 0, 0)), a = arm[sd] = { s, q: {}, rest: Q().setFromEuler(new THREE.Euler(.06, 0, -sd * 1.42)), k: 1 }; for (const n of ['UpperArm', 'LowerArm', 'Hand']) a.q[n] = t.clone().multiply(W0[s + n]); }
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
    // 총: 총집에 든 총은 모델의 것, 뽑으면 손에 든 리볼버
    const out = g.gun.parent !== g.holster; g.gun.visible = out; if (B.Gun) B.Gun.scale.setScalar(out ? 1e-4 : 1); if (out) for (const n in grip) B[n].quaternion.copy(grip[n]);
    if (lids && lids.morphTargetInfluences) { S.blink -= dt; if (S.blink < -.16) S.blink = 1.6 + Math.random() * 3.6; lids.morphTargetInfluences.fill(S.shut > 0 ? S.shut : down ? 1 : S.blink < 0 ? Math.sin(clamp(-S.blink / .16, 0, 1) * Math.PI) : 0); }
    if (dt > 0) S.shut = S.nod = 0;      // 눈 감기·고개 떨구기는 장면이 매 순간 정해 준다
  };
  /* 머리에 붙은 점 (모델 좌표) → 월드 */
  S.onHead = (g, out, x, y, z) => { S.update(g, 0); g.updateMatrixWorld(true); _p.copy(W0.Head).invert(); _w.set(x, y, z).sub(P0.Head).applyQuaternion(_p); return B.Head.localToWorld(out.copy(_w)); };
  S.pin = (o, n) => { const q = W0[n].clone().invert(); o.position.sub(P0[n]).applyQuaternion(q); o.quaternion.premultiply(q); B[n].add(o); };      // 모델 좌표에 놓인 물건을 뼈에 붙인다
  return S;
}

/* ---- 1인칭 팔: 주인공 모델의 오른팔·왼팔을 떼어 손목 기준(손가락 +z, 손등 +y)으로 놓고, 표면을 매끈하게 나눈 뒤 손가락 마디 뼈를 새로 넣는다 ---- */
const armGeo = {}, lerpN = (a, b, k) => a + (b - a) * k;
function buildArm(side) {
  let sk; heroTpl.glb.scene.updateMatrixWorld(true); heroTpl.glb.scene.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'Gunslinger') sk = o; });
  const g = sk.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight, I = g.index, bn = sk.skeleton.bones.map(b => b.name), q = side === 'Right' ? 1 : -1;
  const wp = n => heroTpl.glb.scene.getObjectByName(side + n).getWorldPosition(new THREE.Vector3()), H = wp('Hand'), z = H.clone().sub(wp('LowerArm')).normalize(), x = wp('Thumb').sub(H); x.addScaledVector(z, -x.dot(z)).normalize().multiplyScalar(q); const y = z.clone().cross(x), toH = v => { const a = v.dot(x), b = v.dot(y), c = v.dot(z); return v.set(a, b, c); };
  // 같은 자리의 점을 묶어 조각(손바닥·손가락·엄지·소매·소맷단)을 나눈다
  const key = new Map(), id = new Int32Array(P.count), up = [], find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(c => Math.round(c * 1e5)).join(); if (!key.has(k)) { key.set(k, up.length); up.push(up.length); } id[i] = key.get(k); }
  for (let i = 0; i < I.count; i += 3) { const a = find(id[I.getX(i)]); up[find(id[I.getX(i + 1)])] = a; up[find(id[I.getX(i + 2)])] = find(a); }
  const own = i => { let b = 0; for (let c = 1; c < 4; c++) if (W.getComponent(i, c) > W.getComponent(i, b)) b = c; return bn[J.getComponent(i, b)]; }, part = {};
  for (let i = 0; i < I.count; i += 3) { const r = find(id[I.getX(i)]), o = part[r] = part[r] || { t: [], c: {} }; const T3 = [0, 1, 2].map(e => { const n = I.getX(i + e); o.c[own(n)] = (o.c[own(n)] || 0) + 1; v.fromBufferAttribute(P, n).sub(H); nn.fromBufferAttribute(N, n); return { p: toH(v).toArray(), n: toH(nn).toArray(), u: [U.getX(n), U.getY(n)] }; }); o.t.push(T3); }
  const flat = t => t[0].u[0] === t[1].u[0] && t[0].u[1] === t[1].u[1] && t[0].u[0] === t[2].u[0] && t[0].u[1] === t[2].u[1];      // 구멍을 막아 둔 면
  const out = { hand: [], arm: [], fing: [], thumb: null };
  for (const r in part) { const o = part[r], k = Object.entries(o.c).sort((a, b) => b[1] - a[1])[0][0]; if (!k.startsWith(side)) continue; const n = k.slice(side.length); if (n === 'Hand') out.hand.push(o); else if (n === 'Thumb') out.thumb = o; else if (/^(Index|Fingers)/.test(n)) out.fing.push(o); else if (/Arm$/.test(n)) out.arm.push(o); }
  const mid = o => o.t.reduce((s, t) => s + t[0].p[0], 0) / o.t.length * q; out.fing.sort((a, b) => mid(b) - mid(a));
  // 표면 다듬기: 맞닿은 점의 법선을 고르게 하고, 볼록한 정도를 살려 네 조각으로 나눈다
  const smooth = (T, lv) => {
    const m = new Map(), kk = p => p.map(c => Math.round(c * 2e4)).join(); for (const t of T) for (const e of t) { const s = m.get(kk(e.p)) || m.set(kk(e.p), [0, 0, 0]).get(kk(e.p)); for (let c = 0; c < 3; c++) s[c] += e.n[c]; }
    for (const t of T) for (const e of t) { const s = m.get(kk(e.p)), l = Math.hypot(...s) || 1; e.n = s.map(c => c / l); }
    const half = (a, b) => { const p = [0, 1, 2].map(c => (a.p[c] + b.p[c]) / 2), da = [0, 1, 2].reduce((s, c) => s + (p[c] - a.p[c]) * a.n[c], 0), db = [0, 1, 2].reduce((s, c) => s + (p[c] - b.p[c]) * b.n[c], 0), n = [0, 1, 2].map(c => a.n[c] + b.n[c]), l = Math.hypot(...n) || 1; return { p: p.map((c, i) => c - .375 * (da * a.n[i] + db * b.n[i]) * 1.0), n: n.map(c => c / l), u: [(a.u[0] + b.u[0]) / 2, (a.u[1] + b.u[1]) / 2] }; };
    for (let i = 0; i < lv; i++) T = T.flatMap(([a, b, c]) => { const d = half(a, b), e = half(b, c), f = half(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]; }); return T; };
  const bones = [{ n: 'Hand', p: [0, 0, 0] }, { n: 'Sleeve', p: [0, 0, 0] }], pos = [], nor = [], uv = [], ji = [], jw = [], col = [], sk1 = [], push = (T, w, cl, bare) => { for (const t of T) for (const e of t) { pos.push(...e.p); sk1.push(bare ? bare(e.p) : 0); col.push(...(cl ? cl(e.p) : [.80, .74, .72])); nor.push(...e.n); uv.push(...e.u); const [a, b, k] = w(e.p); ji.push(a, b, 0, 0); jw.push(1 - k, k, 0, 0); } };
  // 걷은 소매 안의 맨손목: 손바닥 뒤끝에서 이어지는 관
  { for (const o of [...out.hand, ...out.arm]) o.t = o.t.filter(t => !flat(t)); const HT = out.hand.flatMap(o => o.t), V = HT.flat(), ext = c => { const s = V.filter(e => e.p[2] < .035).map(e => e.p[c]); return [Math.min(...s), Math.max(...s)]; }, [x0, x1] = ext(0), [y0, y1] = ext(1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const zc = t => (t[0].p[2] + t[1].p[2] + t[2].p[2]) / 3, bk = HT.filter(t => t[0].n[1] > .6 && t[1].n[1] > .6 && zc(t) > .03).sort((a, b) => zc(a) - zc(b))[0], u = [0, 1].map(c => (bk[0].u[c] + bk[1].u[c] + bk[2].u[c]) / 3), T = [], n = 20;
    const pt = (i, k) => { const a = i / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), s = [.86, 1.0, 1.0, .94, .90, 1][k], rx = (x1 - x0) / 2 * s, ry = (y1 - y0) / 2 * s, l = Math.hypot(c / rx, d / ry); return { p: [cx + c * rx, cy + d * ry, [.034, .016, -.006, -.045, -.10, -.18][k]], n: [c / rx / l, d / ry / l, 0], u }; };
    for (let k = 0; k < 5; k++) for (let i = 0; i < n; i++) { const a = pt(i, k), b = pt(i + 1, k), c = pt(i, k + 1), d = pt(i + 1, k + 1); T.push([a, c, b], [b, c, d]); } push(smooth(T, 1), p => [0, 1, clamp((-.02 - p[2]) / .05, 0, 1)], null, () => 1);
    const fit = e => { const k = 1 - ease(clamp((e.p[2] - .002) / .050, 0, 1)); if (k <= 0) return e; const dx = e.p[0] - cx, dy = e.p[1] - cy, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, m = Math.hypot(dx / rx, dy / ry) || 1, s = lerpN(1, Math.min(1, .985 / m), k), nx = dx / rx / rx, ny = dy / ry / ry, l = Math.hypot(nx, ny) || 1, n = [lerpN(e.n[0], nx / l, k), lerpN(e.n[1], ny / l, k), lerpN(e.n[2], 0, k)], L = Math.hypot(...n) || 1; return { p: [cx + dx * s, cy + dy * s, e.p[2]], n: n.map(c => c / L), u: e.u }; };      // 손바닥 끝을 손목 굵기로 모은다
    push(smooth(HT, 2).map(t => t.map(fit)), () => [0, 0, 0], null, p => 1 - ease(clamp((p[2] - .018) / .040, 0, 1))); }      // 손목 쪽에 칠해져 있던 소매 그림자는 살색으로
  for (const o of out.arm) push(smooth(o.t.filter(t => Math.min(...t.map(e => e.p[2])) > -.40), 1), () => [1, 1, 0], p => { const k = (o.t.some(t => t[0].p[2] > 0) ? 2.2 : 1.45) * (p[2] > .012 ? .62 : 1); return [k, k * .97, k * .93]; });
  const chain = (o, name, cut, up) => {             // 조각의 중심선을 따라 마디 셋
    const pts = o.t.flat().map(e => new THREE.Vector3(...e.p)), zs = pts.map(p => p.z), lo = Math.min(...zs), hi = Math.max(...zs), avg = f => { const s = new THREE.Vector3(); let n = 0; for (const p of pts) if (f(p)) { s.add(p); n++; } return s.divideScalar(n || 1); };
    const a = avg(p => p.z < lo + (hi - lo) * .22), b = avg(p => p.z > hi - (hi - lo) * .22), ax = b.clone().sub(a).normalize(), T = p => p.clone().sub(a).dot(ax), ts = pts.map(T), t0 = Math.min(...ts), L = Math.max(...ts) - t0, at = k => { const s = new THREE.Vector3(); let w = 0; pts.forEach((p, i) => { const e = Math.exp(-(((ts[i] - t0) / L - k) ** 2) / .012); s.addScaledVector(p, e); w += e; }); return s.divideScalar(w); };
    const b0 = bones.length; cut.forEach((k, i) => bones.push({ n: name + (i + 1), p: at(k).toArray(), up: i ? b0 + i - 1 : 0 })); const vv = new THREE.Vector3(), w = .085;
    const D = new THREE.Vector3(...up).addScaledVector(ax, -new THREE.Vector3(...up).dot(ax)).normalize(), S = D.clone().cross(ax), rad = Math.max(...pts.map(p => Math.abs(p.clone().sub(at(.8)).dot(S)))) || .01;
    const nail = p => { vv.fromArray(p); const k = (T(vv) - t0) / L, c = at(clamp(k, 0, 1)); vv.sub(c); const s = vv.dot(S) / rad, d = vv.dot(D) / rad, e = d < .15 ? 9 : Math.max(Math.abs(s) / .62, Math.abs(k - .865) / .095), q = Math.pow(Math.pow(Math.abs(s) / .62, 4) + Math.pow(Math.abs(k - .865) / .095, 4), .25); return e > 1.25 || q > 1.2 ? [.80, .74, .72] : q > .98 ? [.56, .42, .38] : [1.0, .90, .86]; };
    push(smooth(o.t, 3), p => { const k = (T(vv.fromArray(p)) - t0) / L; for (let i = cut.length - 1; i >= 0; i--) if (k > cut[i] - w) return [i ? b0 + i - 1 : 0, b0 + i, ease(clamp((k - cut[i] + w) / (2 * w), 0, 1))]; return [0, 0, 0]; }, nail); };
  ['Index', 'Middle', 'Ring', 'Pinky'].forEach((n, i) => out.fing[i] && chain(out.fing[i], n, [.14, .46, .74], [0, 1, 0])); if (out.thumb) chain(out.thumb, 'Thumb', [.12, .46, .74], [.75 * q, .65, 0]);
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4)); G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4));
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const mat = sk.material.clone(); mat.side = THREE.DoubleSide; mat.vertexColors = true; G.setAttribute('bare', new THREE.Float32BufferAttribute(sk1, 1));
  mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float bare; varying float vBare; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBare = bare; vR = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBare; varying vec3 vR; float hh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float hn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }').replace('#include <map_fragment>', '#include <map_fragment>\nif (vBare > .001) { float a = hn(vR * vec3(60., 60., 28.)), b = hn(vR * 420.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .315, .20) * (.88 + .26 * a + .05 * b), vBare); }').replace('#include <normal_fragment_maps>', 'if (vBare < .98) {\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, vBare)); }'); }; mat.customProgramCacheKey = () => 'arm'; return { G, bones, mat };
}
/* h.B = 마디 뼈(R_Index1 …), h.sleeve = 손목에서 꺾이는 소매 */
export function heroArm(side) {
  const A = armGeo[side] = armGeo[side] || buildArm(side), h = new THREE.Group(), s = side[0] + '_'; h.side = side; h.B = {};
  const B = A.bones.map(b => { const o = new THREE.Bone(); o.name = s + b.n; h.B[o.name] = o; return o; }); A.bones.forEach((b, i) => { B[i].position.fromArray(b.p); if (i > 1) { const u = A.bones[b.up]; B[i].position.sub(new THREE.Vector3(...u.p)); B[b.up].add(B[i]); } });
  const m = new THREE.SkinnedMesh(A.G, A.mat); m.frustumCulled = false; m.add(B[0], B[1]); m.bind(new THREE.Skeleton(B)); h.add(m); h.mesh = m; h.sleeve = B[1]; B[1].scale.set(.70, .74, 1); B[1].position.set(0, -.002, -.07); return h;      // 소매는 손이 보이도록 조금 걷어 올린다
}
