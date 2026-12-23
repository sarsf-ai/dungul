// hedĕra — 쓰러지는 몸. 관절마다 무게가 있는 점을 두고 뼈 길이·관절 한계·바닥 충돌을 지키며 실제로 무너지게 계산한다 (베를레 적분)
// 좌표는 모두 사람 기준: +x = 왼쪽, +y = 위, +z = 바라보는 쪽(상대), 바닥 y = 0
import * as THREE from 'three';
const V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), c01 = x => Math.min(1, Math.max(0, x)), sm = x => { x = c01(x); return x * x * (3 - 2 * x); };
const hL = 0, hR = 1, S = 2, sL = 3, sR = 4, N = 5, H = 6, eL = 7, eR = 8, wL = 9, wR = 10, kL = 11, kR = 12, aL = 13, aR = 14, tL = 15, tR = 16, CNT = 17;
const RAD = [.115, .115, .12, .10, .10, .075, .115, .05, .05, .045, .045, .065, .065, .07, .07, .03, .03];
const INV = [.5, .5, .5, .65, .65, .65, .9, 1.5, 1.5, 2.2, 2.2, 1, 1, .7, .7, 1.6, 1.6];
const STEP = 1 / 120;
export function makeRagdoll({ g, B, rotQ, onThud }) {
  const p = [], q = [], r0 = [], out = [], rad = RAD.slice(), ST = []; for (let i = 0; i < CNT; i++) { p.push(V()); q.push(V()); r0.push(V()); out.push(V()); }
  const a = V(), b = V(), c = V(), d = V(), e = V(), m4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), Qg = new THREE.Quaternion(), QI = new THREE.Quaternion(), P0 = new THREE.Quaternion(), C0 = new THREE.Quaternion();
  const J = { [hL]: 'LeftUpLeg', [hR]: 'RightUpLeg', [S]: 'Spine1', [sL]: 'LeftArm', [sR]: 'RightArm', [N]: 'Neck', [eL]: 'LeftForeArm', [eR]: 'RightForeArm', [wL]: 'LeftHand', [wR]: 'RightHand', [kL]: 'LeftLeg', [kR]: 'RightLeg', [aL]: 'LeftFoot', [aR]: 'RightFoot' }, hipP = B.Hips.position.clone(), toeL = [V(), V()], headL = V();
  const R = { on: false, t: 0, acc: 0, kind: '', rest: null, p, r0, out, land: 0 };
  const jl = (n, o) => g.worldToLocal(B[n].getWorldPosition(o));
  const boneDir = (n, l, o) => { B[n].getWorldQuaternion(Q1); g.getWorldQuaternion(Qg).invert(); return o.copy(l).applyQuaternion(Q1).applyQuaternion(Qg); };
  function grab(P) {                                   // 지금 자세의 관절 위치
    g.updateMatrixWorld(true); for (const i in J) jl(J[i], P[i]);
    jl('Head', P[H]); boneDir('Head', headL, a); P[H].add(a); jl('LeftFoot', P[tL]).add(boneDir('LeftFoot', toeL[0], a)); jl('RightFoot', P[tR]).add(boneDir('RightFoot', toeL[1], a));
  }
  const frame = (P, l, r, lo, up, o) => { a.copy(P[l]).sub(P[r]).normalize(); b.copy(up).sub(lo); b.addScaledVector(a, -b.dot(a)).normalize(); c.crossVectors(a, b); return o.setFromRotationMatrix(m4.makeBasis(a, b, c)); };
  const pelvis = (P, o) => frame(P, hL, hR, d.copy(P[hL]).add(P[hR]).multiplyScalar(.5), P[S], o), chest = (P, o) => frame(P, sL, sR, P[S], P[N], o);
  R.init = () => {                                     // 기본 자세(뼈 처음 상태)에서 길이와 방향을 잰다
    g.updateMatrixWorld(true); g.getWorldQuaternion(Qg); const loc = (n, x, y, z, o) => { B[n].getWorldQuaternion(Q1).invert(); return o.set(x, y, z).applyQuaternion(Qg).applyQuaternion(Q1); };
    loc('Head', 0, .10, .02, headL); const ft = i => { jl(i ? 'RightFoot' : 'LeftFoot', e); rad[i ? aR : aL] = Math.min(.09, Math.max(.05, e.y)); loc(i ? 'RightFoot' : 'LeftFoot', (i ? -1 : 1) * .03, .03 - e.y, .15, toeL[i]); }; ft(0); ft(1);
    grab(r0); pelvis(r0, P0); chest(r0, C0); ST.length = 0; const L = (i, j) => r0[i].distanceTo(r0[j]), rod = (i, j, lo = 1, hi = 1, k = 1) => ST.push([i, j, L(i, j) * lo, L(i, j) * hi, k]), far = (i, j, v) => ST.push([i, j, v, 99, .5]);
    rod(hL, hR); rod(hL, S); rod(hR, S); rod(S, sL); rod(S, sR); rod(S, N); rod(sL, sR); rod(N, sL); rod(N, sR); rod(N, H);
    rod(hL, sL, .72, 1.03); rod(hR, sR, .72, 1.03); rod(hL, sR, .8, 1.05); rod(hR, sL, .8, 1.05); rod(H, sL, .80, 1.2); rod(H, sR, .80, 1.2); rod(H, S, .92, 1.02);
    for (const [s, l, w, h, k, n, t] of [[sL, eL, wL, hL, kL, aL, tL], [sR, eR, wR, hR, kR, aR, tR]]) { rod(s, l); rod(l, w); rod(h, k); rod(k, n); rod(n, t); far(s, w, .24); rod(k, t, .86, 1.12); far(w, S, .19); far(w, h, .15); far(l, S, .19); far(k, S, .34); far(k, s, .30); }
    far(kL, kR, .13); far(aL, aR, .13); far(wL, wR, .10); far(kL, aR, .12); far(kR, aL, .12); far(wL, H, .16); far(wR, H, .16);
    R.leg = [L(hL, aL), L(hR, aR)]; R.rest = true;
  };
  /* kind = 'head' 즉사: 온몸의 힘이 한꺼번에 풀린다 / 'chest': 버티다가 무릎이 꺾인다 */
  R.start = (kind, eny, back) => {
    grab(out); for (let i = 0; i < CNT; i++) g.localToWorld(out[i]); g.rotation.set(0, eny, 0); g.position.y = 0; g.updateMatrixWorld(true);
    for (let i = 0; i < CNT; i++) { p[i].copy(g.worldToLocal(out[i])); q[i].copy(p[i]); out[i].copy(p[i]); }
    R.on = true; R.t = R.acc = 0; R.land = 0; R.kind = kind; R.kn = 0; R.str = [rnd(.55, .95), rnd(.55, .95)]; const sd = R.sd = Math.random() < .5 ? -1 : 1, v = (i, x, y, z) => q[i].addScaledVector(a.set(x, y, back ? -z : z), -STEP), sx = sd * rnd(.2, .7);
    if (kind === 'head') {
      R.fold = 0; R.t0 = [rnd(.02, .07), rnd(.02, .07)]; if (sd > 0) R.t0[0] += .05; else R.t0[1] += .05; R.T = .26;
      v(H, sx * 1.4, .7, -4.6); v(N, sx, .1, -2.1); v(sL, sx * .7, 0, -1.3 - sd * .35); v(sR, sx * .7, 0, -1.3 + sd * .35); v(S, sx * .3, 0, -.55); for (const i of [wL, wR]) v(i, rnd(-.3, .3), rnd(.6, 1.3), rnd(.2, .8));
    } else {
      R.fold = Math.random() < .55 ? 1 : 0; const z = R.fold ? .32 : .62; R.t0 = R.fold ? [.34, .34] : [.16, .16]; R.t0[sd > 0 ? 1 : 0] += rnd(.06, .16); R.T = .36;
      v(S, sx * .4, 0, -1.5 * z); v(N, sx * .4, 0, -1.7 * z); v(H, 0, 0, -.5 * z); v(sL, sx * .5, 0, (-1.9 - sd * .9) * z); v(sR, sx * .5, 0, (-1.9 + sd * .9) * z); v(hL, sx * .2, 0, -.6 * z); v(hR, sx * .2, 0, -.6 * z); for (const i of [wL, wR]) v(i, 0, rnd(.4, .9), rnd(.2, .6));
    }
  };
  /* 안쪽 힘: 축을 따라 한쪽 점들을 밀면 다른 쪽 점들은 무게만큼 반대로 밀린다 → 몸 전체를 밀어 올리는 가짜 힘이 생기지 않는다 */
  const couple = (dir, w, A, Z) => { let ma = 0, mz = 0; for (const i of A) ma += 1 / INV[i]; for (const i of Z) mz += 1 / INV[i]; const fa = mz / (ma + mz), fz = ma / (ma + mz); for (const i of A) p[i].addScaledVector(dir, w * fa); for (const i of Z) p[i].addScaledVector(dir, -w * fz); };
  const mid = V(), pre = []; for (let i = 0; i < CNT; i++) pre.push(V());
  function step() {
    const t = R.t += STEP, late = c01((t - 2.2) / 1.6), dmp = 1 - .006 - late * .22;
    for (let i = 0; i < CNT; i++) { a.copy(p[i]).sub(q[i]).multiplyScalar(dmp); if (a.length() > .09) a.setLength(.09); q[i].copy(p[i]); p[i].add(a); p[i].y -= 9.8 * STEP * STEP; }
    const tone = [0, 1].map(s => 1 - sm((t - R.t0[s]) / R.T)), tn = (tone[0] + tone[1]) / 2;
    if (R.kind !== 'head') {                            // 맞은 곳을 움켜쥐고, 앞으로 접히거나 뒤로 넘어간다
      const k = sm((t - .10) / .25) * (1 - sm((t - .95) / .5)) * .05; pelvis(p, Q3); d.set(.02, .12, .17).applyQuaternion(Q3).add(p[S]); p[wL].lerp(d, k); d.x -= .07; p[wR].lerp(d, k * .6);
      if (R.fold && !(R.land && p[S].y < .3)) { const f = sm((t - .20) / .25) * (1 - sm((t - 1.0) / .4)) * .00082; for (const i of [sL, sR, N]) p[i].z += f; p[H].z += f * 1.3; for (const i of [hL, hR]) p[i].z += f * .25; }
      if (tn > .3) for (const i of [hL, hR]) p[i].z += (((p[aL].z + p[aR].z) / 2) - p[i].z) * .004;                                                          // 쓰러지지 않으려고 버틴다
    }
    for (const i of [kL, kR]) if (t < .5) p[i].z += .00009 * sm(1 - tone[i - kL] + .25);                                                               // 힘이 풀리는 무릎은 앞으로 꺾인다
    if (R.land && p[N].y > p[S].y + .10 && p[S].y < .34) { const w = (p[N].z - p[S].z > .16 && R.fold ? 1 : -1) * .00055; for (const i of [N, sL, sR, H]) p[i].z += w; if (w < 0) p[S].z += w * .4; }        // 주저앉은 채로 버티지 않고 넘어간다
    const down = R.land ? sm((t - R.land - .05) / .7) : 0;              // 땅에 닿은 뒤: 접혔던 허리와 다리가 힘없이 펴진다
    for (let i = 0; i < CNT; i++) pre[i].copy(p[i]);
    for (let it = 0; it < 14; it++) {
      for (const [i, j, lo, hi, k] of ST) { a.copy(p[j]).sub(p[i]); const l = a.length() || 1e-5, w = l < lo ? lo : l > hi ? hi : 0; if (!w) continue; const s = (l - w) / l / (INV[i] + INV[j]) * k; p[i].addScaledVector(a, s * INV[i]); p[j].addScaledVector(a, -s * INV[j]); }
      pelvis(p, Q3); const fw = e.set(0, 0, 1).applyQuaternion(Q3);
      for (let s = 0; s < 2; s++) {
        const h = hL + s, k = kL + s, n = aL + s; a.copy(p[n]).sub(p[h]); const l = a.length() || 1e-5; a.multiplyScalar(1 / l); const need = R.leg[s] * (.36 + .62 * tone[s]), lay = R.leg[s] * R.str[s] * down;
        if (l < need) couple(a, (need - l) * .5, [n], [h]); else if (l < lay) couple(a, (lay - l) * .004, [n, k], [h]);
        b.copy(fw).addScaledVector(a, -fw.dot(a)); if (b.lengthSq() > .05) { b.normalize(); c.copy(p[k]).sub(p[h]); c.addScaledVector(a, -c.dot(a)); const o = c.dot(b), mn = .012 + .03 * (1 - tone[s]); if (o < mn) couple(b, (mn - o) * .4, [k], [h, n]); }      // 무릎은 앞으로만 굽는다
        c.copy(p[k]).sub(p[h]); const cl = c.length() || 1, bk = c.dot(fw) / cl; if (bk < -.35) couple(fw, (-.35 - bk) * cl * .3, [k, n], [h, S]);                       // 허벅지는 뒤로 조금밖에 안 젖혀진다
      }
      mid.copy(p[hL]).add(p[hR]).multiplyScalar(.5); c.copy(p[N]).sub(p[S]); const bl = c.length(), bb = c.dot(fw) / bl; if (bb < -.22) couple(fw, (-.22 - bb) * bl * .3, [N, sL, sR], [S]);          // 허리는 뒤로 조금만
      if (down > 0) { c.copy(p[N]).sub(mid); d.copy(p[S]).sub(mid); const u = d.dot(c) / c.lengthSq(); d.addScaledVector(c, -u); const o = d.length(); if (o > .02) { d.multiplyScalar(1 / o); couple(d, -(o - .02) * .02 * down, [S], [N, hL, hR]); } }
      for (let i = 0; i < CNT; i++) if (p[i].y < rad[i]) p[i].y = rad[i];
    }
    /* 살과 근육의 마찰: 이어진 관절끼리는 따로 놀지 않는다 */
    for (const [i, j, lo, hi] of ST) { if (hi > 90) continue; a.copy(p[j]).sub(q[j]).sub(b.copy(p[i]).sub(q[i])).multiplyScalar(.035 / (INV[i] + INV[j])); q[i].addScaledVector(a, -INV[i]); q[j].addScaledVector(a, INV[j]); }
    { let m = 0, vy = 0; for (let i = 0; i < CNT; i++) { const w = 1 / INV[i]; m += w; vy += (p[i].y - q[i].y) * w; } vy /= m; if (vy > 0) for (let i = 0; i < CNT; i++) q[i].y += vy; }      // 무게중심은 다시 떠오르지 않는다
    for (let i = 0; i < CNT; i++) if (p[i].y <= rad[i] + .004) {                        // 바닥: 튀지 않고 끌린다
      const vy = (p[i].y - q[i].y) / STEP; const f = i >= aL ? .6 : i === H ? .2 : t < R.land + .9 ? .18 : .4; q[i].x += (p[i].x - q[i].x) * f; q[i].z += (p[i].z - q[i].z) * f; q[i].y = p[i].y + Math.min(0, vy * STEP * .12) ;
      if (i >= kL && i <= kR && !(R.kn & 1)) { R.kn |= 1; onThud && onThud('knee', p[i], t); }
      if (i <= H && i !== S && !(R.kn & 2)) { R.kn |= 2; R.land = t; onThud && onThud('body', p[i], t); }
      if ((i === H || i === sL || i === sR) && t > R.land + .12 && !(R.kn & 4) && R.kn & 2) { R.kn |= 4; onThud && onThud('head', p[i], t); }
    }
  }
  R.update = dt => { if (!R.on) return; if (R.t > 5) return; R.acc += Math.min(dt, .1); while (R.acc >= STEP) { R.acc -= STEP; step(); } const u = R.acc / STEP; for (let i = 0; i < CNT; i++) out[i].lerpVectors(q[i], p[i], u); };
  R.restore = () => { B.Hips.position.copy(hipP); };
  const turn = (n, from, to, k = 1) => { Q1.setFromUnitVectors(from.normalize(), to.normalize()); if (k < 1) Q1.slerp(QI, 1 - k); rotQ(B[n], Q1.clone()); };
  /* 계산한 점들에 뼈대를 맞춘다 (뼈는 기본 자세로 되돌려져 있어야 한다) */
  R.apply = () => {
    const P = out, qp = pelvis(P, new THREE.Quaternion()).multiply(P0.clone().invert()), qc = chest(P, new THREE.Quaternion()).multiply(C0.clone().invert());
    rotQ(B.Hips, qp); jl('LeftUpLeg', a); jl('RightUpLeg', b); a.add(b).multiplyScalar(.5); d.copy(P[hL]).add(P[hR]).multiplyScalar(.5).sub(a); B.Hips.getWorldPosition(e); g.worldToLocal(e).add(d); g.localToWorld(e); B.Hips.position.copy(B.Hips.parent.worldToLocal(e)); B.Hips.updateMatrixWorld(true);
    const rel = qc.multiply(qp.invert()), th = QI.clone().slerp(rel, 1 / 3); if (rel.w < 0) { rel.set(-rel.x, -rel.y, -rel.z, -rel.w); th.copy(QI).slerp(rel, 1 / 3); } for (const n of ['Spine', 'Spine1', 'Spine2']) rotQ(B[n], th);
    const nd = () => { jl('Head', a); boneDir('Head', headL, b); a.add(b); jl('Neck', b); return a.sub(b).clone(); }; turn('Neck', nd(), d.copy(P[H]).sub(P[N]).clone(), .5); turn('Head', nd(), d.copy(P[H]).sub(P[N]).clone());
    for (const [n, m, i, j] of [['LeftArm', 'LeftForeArm', sL, eL], ['LeftForeArm', 'LeftHand', eL, wL], ['RightArm', 'RightForeArm', sR, eR], ['RightForeArm', 'RightHand', eR, wR], ['LeftUpLeg', 'LeftLeg', hL, kL], ['LeftLeg', 'LeftFoot', kL, aL], ['RightUpLeg', 'RightLeg', hR, kR], ['RightLeg', 'RightFoot', kR, aR]]) { jl(m, a); jl(n, b); turn(n, a.sub(b).clone(), d.copy(P[j]).sub(P[i]).clone()); }
    for (const s of [0, 1]) { const n = s ? 'RightFoot' : 'LeftFoot'; turn(n, boneDir(n, toeL[s], a).clone(), d.copy(P[tL + s]).sub(P[aL + s]).clone()); }
  };
  R.stop = () => { R.on = false; B.Hips.position.copy(hipP); };
  return R;
}
