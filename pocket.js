/* 심장 거두기(1인칭): 왼손이 아래로 뻗어 심장을 움켜쥐고, 끌어올려 왼쪽 주머니에 넣는다 */
import * as THREE from 'three';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
export const POCKET = { grab: .44, stow: 1.22, len: 1.62 };
const OPEN = { Index: [.10, .30, .22], Middle: [.06, .32, .24], Ring: [.12, .36, .26], Pinky: [.20, .40, .28], Thumb: [[.20, .30, .15], [.05, .10, 0], [.05, .05, 0]] };
const HOLD = { Index: [.62, .78, .52], Middle: [.66, .84, .55], Ring: [.72, .86, .56], Pinky: [.80, .88, .56], Thumb: [[.62, -.05, 0], [.28, -.20, 0], [.25, -.20, 0]] };
/* [시각, 손목 x y z, 손끝 방향, 손등 방향] — 앞팔은 늘 왼쪽 아래에서 나온다 */
const K = [
  [0.00, -.30, -.40, -.22, .30, -.10, -.95, -.35, .92, -.20],
  [0.28, -.135, -.075, -.42, .46, -.40, -.79, -.30, .84, -.45],
  [0.44, -.095, -.112, -.445, .42, -.56, -.71, -.30, .72, -.62],
  [0.60, -.098, -.104, -.440, .44, -.50, -.74, -.36, .74, -.56],
  [0.92, -.135, -.052, -.390, .66, -.10, -.74, -.58, .62, -.52],
  [1.22, -.235, -.170, -.300, .52, -.46, -.72, -.74, .50, -.44],
  [1.62, -.330, -.440, -.200, .28, -.88, -.38, -.86, .10, -.50]];
export function makePocket({ makeHand, handPose, heart }) {
  const g = new THREE.Group(), h = makeHand('Left', OPEN), m = g.heart = heart; g.add(h, m); g.visible = false; const F = V3(), U = V3(), X = V3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = V3(), z0 = V3(0, 0, -1), mix = {}; h.sleeve.rotation.y = 0;
  g.pose = t => {
    g.visible = t >= 0 && t < POCKET.len; if (!g.visible) return; let i = 1; while (i < K.length - 1 && K[i][0] < t) i++; const A = K[i - 1], B = K[i], P = K[Math.max(0, i - 2)], N = K[Math.min(K.length - 1, i + 1)], u = clamp((t - A[0]) / (B[0] - A[0]), 0, 1), d = B[0] - A[0];
    const v = n => { const a = (B[n] - P[n]) / (B[0] - P[0]) * d, b = (N[n] - A[n]) / (N[0] - A[0]) * d, s = u * u, c = s * u; return (2 * c - 3 * s + 1) * A[n] + (c - 2 * s + u) * a + (3 * s - 2 * c) * B[n] + (c - s) * b; };      // 끊기지 않게 잇는다
    h.position.set(v(1), v(2), v(3)); F.set(v(4), v(5), v(6)).normalize(); U.set(v(7), v(8), v(9)); X.crossVectors(U, F).normalize(); U.crossVectors(F, X); h.quaternion.setFromRotationMatrix(M.makeBasis(X, U, F));
    const c = ease(clamp((t - POCKET.grab + .10) / .20, 0, 1)); for (const f in OPEN) mix[f] = OPEN[f].map((a, n) => Array.isArray(a) ? a.map((w, j) => lerp(w, HOLD[f][n][j], c)) : lerp(a, HOLD[f][n], c)); handPose(h, mix);
    // 앞팔은 팔꿈치(왼쪽 아래) 쪽으로, 손목이 꺾이는 한도까지만
    e.set(-.30, -.52, .10).sub(h.position).normalize().applyQuaternion(q.copy(h.quaternion).invert()); const k = z0.angleTo(e), w = Math.min(1, .95 / Math.max(k, 1e-3)); h.sleeve.quaternion.identity().slerp(q.setFromUnitVectors(z0, e), w);
    // 심장: 쥐기 전에는 바닥에 놓여 있고, 쥔 뒤로는 손을 따라간다
    h.updateMatrixWorld(true); m.visible = t > POCKET.grab - .02; m.position.copy(g.at).applyQuaternion(h.quaternion).add(h.position); m.quaternion.copy(h.quaternion).multiply(g.rot);
  };
  g.at = V3(0, -.056, .066); g.rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, .3, 3.5)); g.h = h; return g;
}
