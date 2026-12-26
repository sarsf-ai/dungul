/* 도적의 얼굴: 정면에서 본 그림 한 장(fx/mug.webp, tools/mug_paint.js 로 그림)을 얼굴 면에 덧입힌다 */
import * as THREE from 'three';
export const MUG = [-.09, 1.42, .18, .20];      // 그림이 덮는 자리 (처음 자세의 x, y, 너비, 높이)
/* 얼굴 면만 가려낸다: 코끝을 덮는 삼각형과 이어진 덩어리 */
export function mugMark(geo) {
  const P = geo.attributes.position, n = P.count, id = new Map(), up = [], V = new Int32Array(n), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`; let j = id.get(k); if (j === undefined) { j = up.length; up.push(j); id.set(k, j); } V[i] = j; } for (let i = 0; i < n; i += 3) { up[find(V[i])] = find(V[i + 1]); up[find(V[i + 1])] = find(V[i + 2]); }
  let zb = -9, face = -1; for (let i = 0; i < n; i++) if (Math.abs(P.getX(i)) < .02 && Math.abs(P.getY(i) - 1.525) < .02 && P.getZ(i) > zb) { zb = P.getZ(i); face = find(V[i]); }
  const F = new Float32Array(n), bb = new THREE.Box3(), a = new THREE.Vector3(); let c = 0; for (let i = 0; i < n; i++) if (find(V[i]) === face) { F[i] = 1; c++; bb.expandByPoint(a.fromBufferAttribute(P, i)); } geo.setAttribute('aMug', new THREE.BufferAttribute(F, 1));
  { const N = geo.attributes.normal; for (let i = 0; i < n; i++) if (F[i] && Math.abs(P.getX(i)) < .0015) { a.fromBufferAttribute(N, i); a.x *= .3; a.normalize(); N.setXYZ(i, a.x, a.y, a.z); } }      // 콧날에서 빛이 칼로 자른 듯 갈라지지 않게
  return { c, bb };
}
let map = null;
export function mugMap() { if (!map) { map = new THREE.TextureLoader().load('./fx/mug.webp'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; } return map; }
export const MUG_GLSL = `uniform sampler2D mug; varying float vMg; varying vec3 vMn;
vec2 mugUv(vec3 P){ return (P.xy - vec2(${MUG[0]}, ${MUG[1]})) / vec2(${MUG[2].toFixed(3)}, ${MUG[3].toFixed(3)}); }
vec4 mugAt(vec3 P){ vec4 c = texture2D(mug, mugUv(P), -.6); c.a *= smoothstep(.5, .9, vMg) * smoothstep(.10, .32, vMn.z) * step(0., P.z); return c; }
/* 그림의 어두운 골을 실제 골처럼 빛을 받게 한다. 눈 위로는 그늘이라 두지 않는다 */
vec3 mugBump(vec3 P, vec3 vp, vec3 N, float fd, float k){ vec2 q = mugUv(P), dx = dFdx(q), dy = dFdy(q); float h = dot(texture2D(mug, q).rgb, vec3(.33)), hx = dot(texture2D(mug, q + dx).rgb, vec3(.33)) - h, hy = dot(texture2D(mug, q + dy).rgb, vec3(.33)) - h; k *= .0032 * (1. - smoothstep(1.535, 1.55, P.y));
  vec3 sx = normalize(dFdx(vp)) * length(dFdx(vp)), sy = dFdy(vp), r1 = cross(sy, N), r2 = cross(N, sx); float d = dot(sx, r1) * fd; vec3 g = sign(d) * (clamp(hx * k, -.002, .002) * r1 + clamp(hy * k, -.002, .002) * r2); return normalize(abs(d) * N - g); }`;
