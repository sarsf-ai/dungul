/* 갓 쓴 자객 (models/outlaw.glb): 손에 관절 있는 장갑을 끼우고, 총을 쥔 손목을 돌려 손잡이가 늘 주먹 안에 오게 한다.
   모델은 tools/gat_tex.py + tools/gat_model.py 가 설정화에서 만든다. 뼈의 기본 회전은 모두 0 이다. */
import * as THREE from 'three';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), ease = t => t * t * (3 - 2 * t), clamp = THREE.MathUtils.clamp;
const EASY = { Index: [.34, .42, .24], Middle: [.44, .52, .30], Ring: [.54, .58, .32], Pinky: [.60, .60, .34], Thumb: [[.25, 0, 0], [.08, -.15, 0], [0, -.15, 0]] };
const mixP = (a, b, k) => { const o = {}; for (const f in a) o[f] = a[f].map((v, i) => f === 'Thumb' ? v.map((q, j) => q + (b[f][i][j] - q) * k) : v + (b[f][i] - v) * k); return o; };
export const GRIP = { at: V3(.027, .040, .036), k: .92 };      // 손목에서 총까지 (x = 손바닥 쪽, y = 위, z = 손끝 쪽) · 총 크기
export function dressGat(e, { makeHand, handPose, HAND }) {
  const B = e.B, H = {}, PAL = {}, M4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V3(0, 0, 0), b = V3(0, 0, 0), c = V3(0, 0, 0), d = V3(0, 0, 0), p = V3(0, 0, 0), t = V3(0, 0, 0); let k = 0, last = -1;
  for (const [n, s] of [['Left', 1], ['Right', -1]]) {
    const f = V3(.775 * s, -.632, 0).normalize(), back = V3(.632 * s, .775, 0).normalize(), h = H[n] = makeHand(n, HAND.fan); h.remove(h.sleeve); PAL[n] = back.clone().negate();
    h.quaternion.setFromRotationMatrix(M4.makeBasis(V3(0, 0, 0).crossVectors(back, f), back, f)); h.position.copy(f).multiplyScalar(.004); B[n + 'Hand'].add(h); handPose(h, EASY);
    h.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.glove = true; o.material.color.setRGB(.17, .155, .145); o.material.roughness = .62; } });
  }
  // 검은 천: 되비치는 빛을 줄여 한낮에도 검게 남는다
  const dull = (m, k) => { const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.roughness = 1; m.onBeforeCompile = (sh, r) => { if (f) f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularColor *= ' + k.toFixed(3) + ';'); }; m.customProgramCacheKey = () => key + 'dull' + k; m.needsUpdate = true; };
  e.traverse(o => { if (!o.isMesh || !o.material) return; const n = o.material.name; if (n === 'cloth') dull(o.material, .22); else if (n === 'hard') dull(o.material, .35); else if (o.userData.glove) dull(o.material, .35); });
  const loc = (o, out) => e.worldToLocal(o.getWorldPosition(out)), roll = (o, ax, an) => { e.getWorldQuaternion(q0); q1.setFromAxisAngle(ax, an); q2.copy(q0).multiply(q1).multiply(q0.invert()); o.parent.getWorldQuaternion(q0); o.quaternion.premultiply(q0).premultiply(q2).premultiply(q0.invert()); o.updateWorldMatrix(false, true); };
  e.gripHand = dt => {
    const out = e.gun.parent === e.gunMount; k = clamp(k + (out ? 9 : -6) * dt, 0, 1); if (k !== last) { handPose(H.Right, mixP(EASY, HAND.grip, ease(k))); last = k; }
    B.RightArm.updateWorldMatrix(true, true); loc(B.RightForeArm, a); loc(B.RightHand, b); d.copy(b).sub(a).normalize(); const w = ease(clamp((Math.hypot(d.x, d.z) - .35) / .45, 0, 1));
    const palm = () => { B.RightHand.getWorldQuaternion(q0); p.copy(PAL.Right).applyQuaternion(q0); e.getWorldQuaternion(q0); p.applyQuaternion(q0.invert()); return p.addScaledVector(d, -p.dot(d)).normalize(); };
    if (w > .001) { palm(); t.crossVectors(UP, d).normalize(); const an = Math.atan2(c.crossVectors(p, t).dot(d), p.dot(t)) * w; roll(B.RightForeArm, d, an * .5); roll(B.RightHand, d, an * .5); }
    if (!out) return; palm(); c.crossVectors(d, p); loc(B.RightHand, b); const m = e.gunMount; m.quaternion.setFromRotationMatrix(M4.makeBasis(p, c, d)); m.scale.setScalar(GRIP.k); m.position.copy(b).add(t.copy(GRIP.at).add(V3(0, 0, -.08 * GRIP.k)).applyQuaternion(m.quaternion));
  };
}
