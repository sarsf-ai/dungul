/* 이페림논: 반은 사람, 반은 짐승. 받은 모델의 뼈 이름을 게임의 것에 맞추고, 빛을 받는 재질을 입힌다. 두 손은 tools/deity_hands.py 로 새로 조각한 것 */
import * as THREE from 'three';
import { smooth } from './heir.js';
const NAME = { UpperLeg: 'UpLeg', LowerLeg: 'Leg', UpperArm: 'Arm', LowerArm: 'ForeArm', Toes: 'ToeBase' }, V = () => new THREE.Vector3();
const fix = n => { for (const k in NAME) if (n.endsWith(k)) return n.replace(k, NAME[k]); return n === 'Chest' ? 'Spine2' : n; };
export const isLine = m => m.name === 'line';
/* 몸 치수(1 = 1m, S 를 곱한 뒤): 발목 높이와 앞뒤 자리, 심장과 그것을 움켜쥔 손, 사슬이 감기는 굵기 */
export const DEITY = { S: .9, foot: { Left: [.35, -.10], Right: [.168, -.03] }, fx: .19, heart: [.03, .015, .205], grip: [.135, -.012, .30], chain: [.30, .30, .262] };
export function prepDeity(glb) {
  const s = glb.scene, B = {}, sk = []; s.traverse(o => { if (o.isSkinnedMesh) sk.push(o); }); for (const o of sk) o.skeleton.pose(); s.updateMatrixWorld(true);
  s.traverse(o => { if (o.isBone) { o.name = fix(o.name); B[o.name] = o; } });
  const mid = new THREE.Bone(); mid.name = 'Spine1'; mid.position.copy(B.Spine2.position).multiplyScalar(.5); B.Spine.add(mid); mid.add(B.Spine2); B.Spine2.position.multiplyScalar(.5);
  for (const a of glb.animations) a.tracks = a.tracks.filter(t => { const [n, p] = t.name.split('.'); t.name = fix(n) + '.' + p; return p === 'quaternion' || (p === 'position' && n === 'Hips'); });
  for (const o of sk) { const line = /outline/i.test(o.material.name); if (line) { o.material = new THREE.MeshBasicMaterial({ color: 0x060505, name: 'line' }); continue; } if (/hand/i.test(o.material.name)) { o.material = new THREE.MeshStandardMaterial({ name: 'hand', vertexColors: true, color: 0xe4e2dc, roughness: .86, metalness: 0 }); continue; } o.geometry = smooth(o.geometry); o.material = skin(o.material.map); }
  s.userData.deity = DEITY; return glb;
}
/* 그늘에서도 형태가 읽히도록 조금만 스스로 밝고, 해골의 푸른 눈만 빛난다 */
function skin(map) {
  map.anisotropy = 8; const im = map.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height), d = D.data;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], e = Math.min(1, Math.max(0, (b - r - 45) / 60)) * (b > g ? 1 : 0), k = .10 * (1 - e) + .95 * e; d[i] = r * k; d[i + 1] = g * k; d[i + 2] = b * k; }
  x.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); for (const k of ['flipY', 'wrapS', 'wrapT', 'colorSpace', 'minFilter', 'magFilter', 'channel']) t[k] = map[k];
  return new THREE.MeshStandardMaterial({ name: 'skin', map, color: 0xe4e2dc, roughness: .8, metalness: 0, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t });
}
