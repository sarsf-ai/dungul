/* 계곡의 팔라디안 브릿지 — 기사와 계약하는 곳 (설정화: ENVIRONMENT CONCEPT SHEET // PALLADIAN BRIDGE VALLEY)
   1 = 1m, 물 표면 y = 0, 다리는 x 축을 따라 놓이고 가운데가 원점, 플레이어는 남쪽(+z) 목초지 언덕에서 내려온다 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 7; export const reseed = v => { seed = v; };
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = (seed - 1) / 2147483646; return b === undefined ? r * a : a + (b - a) * r; };
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .2;

export const DECK = 3.7, END = 18.5, LAND = 1.55;           // 다리 가운데 높이 · 경사로 끝 x · 뭍 높이
export const START = { x: 9.3, z: 47 }, SHORE = { x: 22.7, z: 13.6 };      // 처음 내려오는 언덕 · 계약한 뒤 죽으면 깨어나는 호숫가
const SUN = new THREE.Vector3(44, 47, 37);

/* ---------- 지형 ---------- */
const LAKE = [[-3, 11, 14.5, 9.5], [0, -2, 13.6, 10], [11, -28, 18, 20], [33, -56, 18, 20]];
export function lakeD(x, z) {                                // 물가까지 거리 (음수 = 물속)
  let e = 0; for (const [cx, cz, rx, rz] of LAKE) { const d = (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz); e += Math.exp(-d / 1.8); }
  return -1.8 * Math.log(e) + (fbm(x * .22, z * .22) - .5) * 1.4;
}
export function ground(x, z) {
  const d = lakeD(x, z); let h = d < 0 ? Math.max(-2.2, d * .5) : 1.15 * (1 - Math.exp(-d / 2.2)) + .03 * Math.min(d, 12);
  const north = ss(4, -16, z), west = ss(-17, -34, x), east = ss(30, 62, x), w = Math.max(west, north * ss(-60, -10, -Math.abs(x - 4) + 0) , north), gap = north * ss(6, 26, x) * ss(4, -10, z);
  const far = Math.max(0, d - lerp(5, 11, gap)); h += 62 * (1 - Math.exp(-far * lerp(.92, .74, gap) / 62)) * w;                                     // 북·서쪽 숲 언덕
  h += 21 * (1 - Math.exp(-Math.pow(Math.max(0, z - 19), 1.12) * .36 / 21)) * (1 - w) + 9 * (1 - Math.exp(-Math.max(0, x - 24) * .22 / 9)) * (1 - w) * (1 - .4 * east) + 26 * ss(62, 105, z) + 22 * east * ss(40, 90, x) ;      // 남·동쪽 목초지
  if (d > 1) h += (fbm(x * .07 + 9, z * .07) - .5) * 1.8 * ss(1, 12, d) * ss(6, 14, Math.hypot(x, z));
  const k = ss(24.5, 20, Math.abs(x)) * ss(13.8, 16.5, Math.abs(x)) * ss(7, 3.2, Math.abs(z)); return lerp(h, LAND, k);           // 다리 양 끝은 평평한 뭍
}
export const deckY = x => { const a = Math.abs(x); return a < 8.9 ? DECK : lerp(DECK, LAND, clamp((a - 8.9) / (END - 8.9), 0, 1)); };
const onBridge = (x, z) => Math.abs(x) < END + .1 && Math.abs(z) < 2.9;
export const floorY = (x, z) => onBridge(x, z) ? Math.max(deckY(x), Math.abs(x) > END - .4 ? ground(x, z) : -9) : ground(x, z);
const PATH = [[10, 54], [8.5, 46], [2, 38], [1.5, 31], [8, 26], [16.5, 21.5], [22, 14], [23.5, 6.5], [21.5, 1.6], [18, 0]], PATH2 = [[-18, 0], [-22, 1], [-27, 5], [-31, 12]], PATH4 = [[23.5, 6.5], [27, -3], [31, -14], [33, -22], [35.5, -29], [42.5, -34.8], [48.5, -40.5], [51.8, -47], [52.6, -56], [51.4, -65], [46.5, -71], [40, -75.6], [33.4, -78.4]], PATH3 = [[23.5, 6.5], [27, -3], [31, -14], [37, -24], [47, -31], [60, -36]];
const polyD = (P, x, z) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - ax - dx * u, z - az - dz * u)); } return m; };
const trailClear = (x, z) => polyD(PATH4, x, z) > 3.6 && !(z < -73 && z > -87 && x > 21 && x < 44);      // 길과 호수 끝 물가는 비워 둔다
const trunks = [], fenceSeg = [];
export function walkable(x, z, guard) {
  if (Math.hypot(x - guard.x, z - guard.z) < 1.5) return false;
  if (onBridge(x, z)) { const a = Math.abs(x); if (a > END - .5) return Math.abs(z) < 2.0; return Math.abs(z) < (a < 9.3 && a > 4 ? .95 : 1.75); }
  if (Math.abs(x) < END + .1 && Math.abs(z) < 3.6) return false;
  if (z < -13) { if (x < 16 || x > 58 || z < -86 || !(polyD(PATH4, x, z) < 6 || (z < -72 && x < 48)) || ground(x, z) > 6.5 || Math.hypot(x - 31.6, z + 81.0) < 1.15) return false; } else if (x > 44) return false;
  if (x < -30 || z > 57 || lakeD(x, z) < .7) return false; if (ground(x, z) > 17.5) return false;
  for (const t of trunks) if (Math.hypot(x - t[0], z - t[1]) < t[2]) return false;
  for (const [a, b] of fenceSeg) { const dx = b[0] - a[0], dz = b[1] - a[1], u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u) < .35) return false; }
  return true;
}

/* ---------- 텍스처 (직접 그린다) ---------- */
export function tex(w, h, f, rx = 1, ry = 1, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function grain(x, w, h, n, cols, r0, r1, a) { for (let i = 0; i < n; i++) { x.globalAlpha = a * rnd(.4, 1); x.fillStyle = cols[(rnd() * cols.length) | 0]; const r = rnd(r0, r1), px = rnd(w), py = rnd(h); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (px + ox < -r || px + ox > w + r || py + oy < -r || py + oy > h + r) continue; x.beginPath(); x.ellipse(px + ox, py + oy, r, r * rnd(.5, 1), rnd(3), 0, 7); x.fill(); } } x.globalAlpha = 1; }
const stoneCanvas = (bump, joints) => (x, w, h) => {          // 비바람 맞은 석회암: 돌 이음매 + 얼룩 + 이끼
  x.fillStyle = bump ? '#a8a8a8' : '#ddd2ba'; x.fillRect(0, 0, w, h);
  const rows = 8, bh = h / rows;
  if (joints) for (let j = 0; j < rows; j++) { const n = 4, bw = w / n, off = (j % 2) * bw / 2; for (let i = -1; i < n; i++) { const v = rnd(-14, 14); x.fillStyle = bump ? `rgb(${168 + v},${168 + v},${168 + v})` : `rgb(${224 + v},${213 + v},${190 + v * .9})`; x.fillRect(i * bw + off + 1.5, j * bh + 1.5, bw - 3, bh - 3); } }
  if (joints) { x.strokeStyle = bump ? '#3a3a3a' : '#a8966f'; x.lineWidth = bump ? 4 : 2; for (let j = 0; j < rows; j++) { x.beginPath(); x.moveTo(0, j * bh); x.lineTo(w, j * bh); x.stroke(); const n = 4, bw = w / n, off = (j % 2) * bw / 2; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(i * bw + off, j * bh); x.lineTo(i * bw + off, (j + 1) * bh); x.stroke(); } } }
  if (bump) { grain(x, w, h, 900, ['#707070', '#d8d8d8', '#888'], 1, 6, .35); return; }
  grain(x, w, h, 240, ['#ebe2cc', '#b9ab90', '#cbbd9f'], 8, 46, .16); grain(x, w, h, 1500, ['#a08e6a', '#f4e9cf', '#b5a581', '#8d8568'], .6, 3.2, .3); grain(x, w, h, 60, ['#6f7350', '#5d5b48', '#83805f'], 6, 26, .17);
  for (let i = 0; i < 26; i++) { const px = rnd(w), g = x.createLinearGradient(0, 0, 0, h * .7); g.addColorStop(0, 'rgba(70,64,52,.13)'); g.addColorStop(1, 'rgba(70,62,46,0)'); x.fillStyle = g; x.fillRect(px, 0, rnd(2, 12), h * rnd(.3, .9)); }
};
const slateDraw = bump => (x, w, h) => { x.fillStyle = bump ? '#222' : '#3a3f4c'; x.fillRect(0, 0, w, h); const rows = 16, bh = h / rows, n = 10, bw = w / n; for (let j = 0; j < rows; j++) for (let i = -1; i < n + 1; i++) { const v = rnd(-14, 16), px = i * bw + (j % 2) * bw / 2; if (bump) { const g = x.createLinearGradient(0, j * bh, 0, (j + 1) * bh); g.addColorStop(0, '#444'); g.addColorStop(1, '#ddd'); x.fillStyle = g; } else x.fillStyle = `rgb(${84 + v},${92 + v},${112 + v * 1.1})`; x.fillRect(px + 1, j * bh, bw - 2, bh - 1.5); } if (!bump) grain(x, w, h, 80, ['#8d95a6', '#5f6a58', '#3d4454'], 3, 16, .2); };
const grassDraw = (x, w, h) => { x.fillStyle = '#66803a'; x.fillRect(0, 0, w, h); grain(x, w, h, 300, ['#55702d', '#7f9448', '#6f8740', '#4b6428', '#8c8a4c'], 8, 50, .24); for (let i = 0; i < 9000; i++) { const v = rnd(); x.strokeStyle = v < .4 ? 'rgba(72,102,36,.5)' : v < .8 ? 'rgba(150,178,84,.45)' : 'rgba(186,192,112,.35)'; x.lineWidth = 1; const px = rnd(w), py = rnd(h); x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-3, 3), py - rnd(3, 9)); x.stroke(); } };
const dirtDraw = (x, w, h) => { x.fillStyle = '#9c8460'; x.fillRect(0, 0, w, h); grain(x, w, h, 200, ['#8f7650', '#b39c74', '#7c6644'], 6, 30, .25); grain(x, w, h, 1600, ['#7f6843', '#d9c7a2', '#8d774f'], .6, 3, .5); };
function leafTex(cols, bg) {                                   // 잎사귀 한 다발 (바탕 투명)
  return tex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 330; i++) { const a = rnd(6.283), r = Math.pow(rnd(), .62) * (84 + 30 * Math.sin(a * 5 + 1) * Math.sin(a * 3)), px = w / 2 + Math.cos(a) * r, py = h / 2 + Math.sin(a) * r, l = rnd(8, 17), k = i / 330; x.save(); x.translate(px, py); x.rotate(rnd(6.283)); x.fillStyle = cols[Math.min(cols.length - 1, (k * cols.length + rnd(-.7, .7)) | 0) < 0 ? 0 : Math.max(0, Math.min(cols.length - 1, (k * cols.length + rnd(-.7, .7)) | 0))]; x.beginPath(); x.moveTo(0, -l * .6); x.quadraticCurveTo(l * .42, 0, 0, l * .6); x.quadraticCurveTo(-l * .42, 0, 0, -l * .6); x.fill(); x.restore(); } });
}

/* ---------- 도형 모으기 ---------- */
export class Bag {                                                    // 같은 재질끼리 한 덩어리로 합친다
  constructor() { this.m = new Map(); }
  add(mat, g, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this; }
  flush(par, shadow = true, lay = 0) { for (const [mat, l] of this.m) { const m = new THREE.Mesh(mergeGeometries(l), mat); m.castShadow = shadow; m.receiveShadow = true; m.layers.set(lay); par.add(m); } this.m.clear(); }
}
export function box(w, h, d, ts = 2.4) { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * D[f][0] / ts, uv.getY(i) * D[f][1] / ts); } return g; }
export function extr(shape, depth, ts = 2.4, cs = 18) { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: cs }); g.translate(0, 0, -depth / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / ts, uv.getY(i) / ts); return g; }
export const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
function archPath(sh, cx, w, spring, bottom, rise) { const p = new THREE.Path(), a = w / 2, R = (a * a + rise * rise) / (2 * rise), cy = spring + rise - R, t0 = Math.asin(clamp((spring - cy) / R, -1, 1)); p.moveTo(cx - a, bottom); p.lineTo(cx - a, spring); p.absarc(cx, cy, R, Math.PI - t0, t0, true); p.lineTo(cx + a, bottom); p.closePath(); sh.holes.push(p); return { cx, a, R, cy, t0, spring }; }

/* ---------- 다리 ---------- */
function bridge(root, M) {
  const B = new Bag(), W = 5.6, hw = W / 2;
  // 몸통: 옆모습을 통째로 그리고 아치 다섯 개를 뚫는다
  const s = new THREE.Shape(); s.moveTo(-END, -2.4); s.lineTo(END, -2.4); s.lineTo(END, LAND - .1); s.lineTo(8.9, DECK - .1); s.lineTo(-8.9, DECK - .1); s.lineTo(-END, LAND - .1); s.closePath();
  const A = [archPath(s, 0, 5.6, .75, -2.2, 1.75), archPath(s, 5.65, 2.0, .75, -2.2, 1.0), archPath(s, -5.65, 2.0, .75, -2.2, 1.0), archPath(s, 11.1, 3.7, .35, -2.2, 1.35), archPath(s, -11.1, 3.7, .35, -2.2, 1.35)];
  B.add(M.stone, extr(s, W));
  for (const q of A) for (const f of [-1, 1]) {                 // 아치 둘레의 쐐기돌
    const n = Math.max(9, Math.round(q.R * (Math.PI - 2 * q.t0) / .42) | 1), dt = (Math.PI - 2 * q.t0) / n; for (let i = 0; i < n; i++) { const t = q.t0 + dt * (i + .5), key = i === (n - 1) / 2, h = key ? .62 : .46; B.add(M.plain, box(q.R * dt * .94, h, key ? .34 : .2), q.cx + Math.cos(t) * (q.R + h / 2 - .02), q.cy + Math.sin(t) * (q.R + h / 2 - .02), f * (hw + (key ? .1 : .04)), 0, t - Math.PI / 2); }
  }
  for (const x of [-8, -3.75, 3.75, 8]) for (const f of [-1, 1]) {  // 물가르개 교각 (앞뒤로 튀어나온다)
    B.add(M.stone, box(1.5, 3.4, 1.1), x, -.5, f * (hw + .3)); B.add(M.plain, box(1.66, .2, 1.26), x, 1.28, f * (hw + .3)); B.add(M.plain, box(1.1, .22, .7), x, 1.48, f * (hw + .16)); }
  B.add(M.plain, box(18.4, .24, W + .5), 0, DECK - .2, 0); B.add(M.plain, box(18.1, .16, W + .3), 0, DECK - .42, 0);                        // 상판 돌림띠
  const slope = Math.atan2(DECK - LAND, END - 8.9), sl = Math.hypot(DECK - LAND, END - 8.9);
  for (const d of [-1, 1]) { B.add(M.plain, box(sl + .2, .22, W + .4), d * (END + 8.9) / 2, (DECK + LAND) / 2 - .17, 0, 0, -d * slope); }
  // 바닥 판석
  B.add(M.floor, box(17.8, .06, W - .3, 2), 0, DECK - .03, 0); for (const d of [-1, 1]) B.add(M.floor, box(sl, .06, W - .3, 2), d * (END + 8.9) / 2, (DECK + LAND) / 2 - .03, 0, 0, -d * slope);
  // 난간 (항아리꼴 난간동자)
  const bal = lathe([[.001, 0], [.085, 0], [.085, .07], [.05, .1], [.055, .15], [.1, .27], [.092, .36], [.05, .5], [.042, .56], [.07, .6], [.085, .64], [.085, .7], [.001, .7]], 10), spots = [];
  const urn = lathe([[.001, 0], [.17, 0], [.17, .06], [.07, .1], [.06, .17], [.2, .3], [.25, .44], [.21, .56], [.1, .62], [.12, .68], [.05, .76], [.04, .84], [.001, .9]], 16);
  const post = (x, y, z, top) => { B.add(M.plain, box(.52, 1.12, .52), x, y + .56, z); B.add(M.plain, box(.64, .1, .64), x, y + .06, z); B.add(M.plain, box(.66, .12, .66), x, y + 1.14, z); if (top) B.add(M.plain, urn.clone(), x, y + 1.2, z); };
  const run = (x0, x1, z) => { const y0 = deckY(x0), y1 = deckY(x1), L = Math.hypot(x1 - x0, y1 - y0), an = Math.atan2(y1 - y0, x1 - x0), n = Math.max(2, Math.round(Math.abs(x1 - x0) / .27)); B.add(M.plain, box(L, .14, .34), (x0 + x1) / 2, (y0 + y1) / 2 + .1, z, 0, an); B.add(M.plain, box(L, .13, .38), (x0 + x1) / 2, (y0 + y1) / 2 + .98, z, 0, an); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + .5) / n); spots.push([x, deckY(x) + .2, z]); } };
  for (const f of [-1, 1]) { const z = f * (hw - .28);
    for (const d of [-1, 1]) { run(d * 9.3, d * 13.4, z); run(d * 13.9, d * 17.9, z); post(d * 13.65, deckY(13.65) - .06, z, false); post(d * 18.15, LAND - .1, z, true); // 끝에서 바깥으로 벌어지는 날개 난간
      for (let i = 0; i < 6; i++) { const u = (i + .5) / 6; spots.push([d * (18.4 + u * 1.5), LAND + .16, z + f * u * 1.0]); } B.add(M.plain, box(1.95, .13, .38), d * 19.2, LAND + .94, z + f * .5, -d * f * .588); B.add(M.plain, box(1.95, .34, .36), d * 19.2, LAND, z + f * .5, -d * f * .588); post(d * 20.1, LAND - .12, z + f * 1.05, true); }
    for (const [a, b] of [[-3.95, -2.55], [-2.15, -.95], [-.55, .55], [.95, 2.15], [2.55, 3.95]]) run(a, b, f * (hw - .38)); }
  const im = new THREE.InstancedMesh(bal, M.plain, spots.length), m4 = new THREE.Matrix4(); spots.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(...p))); im.castShadow = im.receiveShadow = true; root.add(im);

  // 기둥: 배흘림 + 이오니아식 머리
  const colH = 3.55, Y0 = DECK, r = .25, prof = [[.001, 0], [r * 1.5, 0], [r * 1.5, .08], [r * 1.35, .14], [r * 1.42, .2], [r * 1.15, .25], [r * 1.04, .3]]; for (let i = 0; i <= 10; i++) { const u = i / 10; prof.push([r * (1 - .16 * Math.pow(u, 1.8)), .3 + u * (colH - .62)]); } prof.push([r * 1.02, colH - .3], [r * 1.18, colH - .22], [r * 1.18, colH - .16], [.001, colH - .16]);
  const col = lathe(prof, 20), column = (x, z) => { B.add(M.plain, col.clone(), x, Y0, z); B.add(M.plain, box(r * 3.1, .1, r * 3.1), x, Y0 + .02, z); B.add(M.plain, box(r * 2.9, .1, r * 2.7), x, Y0 + colH - .05, z); for (const sx of [-1, 1]) { const v = new THREE.CylinderGeometry(.115, .115, r * 2.5, 14); v.rotateX(Math.PI / 2); B.add(M.plain, v, x + sx * r * 1.12, Y0 + colH - .2, z); const e = new THREE.TorusGeometry(.075, .022, 6, 14); for (const f of [-1, 1]) B.add(M.plain, e.clone(), x + sx * r * 1.12, Y0 + colH - .2, z + f * r * 1.27); } };
  const cz = hw - .38; for (const f of [-1, 1]) for (const x of [-2.35, -.75, .75, 2.35]) column(x, f * cz);
  // 양쪽 정자: 네 면이 아치로 뚫린 네모 건물
  const top = Y0 + colH, P0 = 4.05, P1 = 8.75, pw = P1 - P0, pc = (P0 + P1) / 2, wallH = colH;
  for (const d of [-1, 1]) { const X = d * pc;
    for (const f of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(-pw / 2, 0); w.lineTo(pw / 2, 0); w.lineTo(pw / 2, wallH); w.lineTo(-pw / 2, wallH); w.closePath(); const h = archPath(w, 0, 1.95, 2.1, .001, .975); B.add(M.stone, extr(w, .5), X, Y0, f * (hw - .27));
      for (let i = 0; i < 11; i++) { const t = Math.PI * (i + .5) / 11, k = i === 5 ? .36 : .24; B.add(M.plain, box(.27, k, .14), X + Math.cos(t) * (h.R + k / 2), Y0 + h.cy + Math.sin(t) * (h.R + k / 2), f * (hw + .0), 0, t - Math.PI / 2); }
      for (const e of [-1, 1]) { B.add(M.plain, box(.42, .16, .7), X + e * 1.12, Y0 + 2.08, f * (hw - .22)); B.add(M.plain, col.clone().scale(.86, 1, .86), X + e * (pw / 2 - .34), Y0, f * (hw + .06)); B.add(M.plain, box(.74, .1, .74), X + e * (pw / 2 - .34), Y0 + .04, f * (hw + .02)); B.add(M.plain, box(.7, .12, .7), X + e * (pw / 2 - .34), top - .06, f * (hw + .02)); for (const sx of [-1, 1]) { const v = new THREE.CylinderGeometry(.105, .105, .5, 12); v.rotateX(Math.PI / 2); B.add(M.plain, v, X + e * (pw / 2 - .34) + sx * .25, top - .2, f * (hw + .06)); } }
      run(X - .9, X + .9, f * (hw - .27)); }
    for (const e of [P0 + .24, P1 - .24]) { const w = new THREE.Shape(); w.moveTo(-hw + .5, 0); w.lineTo(hw - .5, 0); w.lineTo(hw - .5, wallH); w.lineTo(-hw + .5, wallH); w.closePath(); archPath(w, 0, 2.5, 1.95, .001, 1.2); B.add(M.stone, extr(w, .48), d * e, Y0, 0, Math.PI / 2); }
    // 박공지붕
    const pe = new THREE.Shape(); pe.moveTo(-pw / 2 - .3, 0); pe.lineTo(pw / 2 + .3, 0); pe.lineTo(0, 1.22); pe.closePath(); B.add(M.plain, extr(pe, W + .1), X, top + .78, 0);
    for (const f of [-1, 1]) for (const e of [-1, 1]) { const L = Math.hypot(pw / 2 + .42, 1.32), an = Math.atan2(1.32, pw / 2 + .42); B.add(M.plain, box(L, .17, .36), X + e * (pw / 4 + .19), top + .78 + .69, f * (hw + .16), 0, -e * an); }
    for (const e of [-1, 1]) { const L = Math.hypot(pw / 2 + .45, 1.35), an = Math.atan2(1.35, pw / 2 + .45); B.add(M.slate, box(L, .1, W + .62, 3), X + e * (pw / 4 + .2), top + .78 + .8, 0, 0, -e * an); } B.add(M.lead, box(.2, .12, W + .66), X, top + 2.23, 0); }
  // 들보: 세 단으로 쌓고 처마 아래 치아 장식
  const L = 2 * P1 + .1; B.add(M.plain, box(L, .3, W + .12), 0, top + .15, 0); B.add(M.stone, box(L - .06, .26, W + .02), 0, top + .43, 0); B.add(M.plain, box(L + .34, .12, W + .5), 0, top + .62, 0); B.add(M.plain, box(L + .56, .13, W + .74), 0, top + .74, 0);
  for (const f of [-1, 1]) for (let x = -L / 2; x <= L / 2; x += .3) B.add(M.plain, box(.14, .1, .12), x, top + .53, f * (hw + .1)); for (const e of [-1, 1]) for (let z = -hw; z <= hw; z += .3) B.add(M.plain, box(.12, .1, .14), e * (L / 2 + .04), top + .53, z);
  // 가운데 지붕 (낮은 슬레이트 맞배)
  for (const f of [-1, 1]) { const w = hw + .42, an = Math.atan2(1.05, w), l = Math.hypot(1.05, w); const g = box(2 * P0 + 1.4, .1, l, 3); B.add(M.slate, g, 0, top + .8 + .52, f * w / 2, 0, 0, f * an); } B.add(M.lead, box(2 * P0 + 1.2, .12, .2), 0, top + 1.88, 0);
  B.add(M.plain, box(2 * P1 - .3, .08, W - .6), 0, top - .0, 0);                                                                  // 천장
  for (const x of [-2.35, -.75, .75, 2.35]) B.add(M.plain, box(.34, .2, W - .5), x, top - .1, 0);
  B.flush(root);
  // 다리 밑 물때
  const wl = new THREE.Mesh(new THREE.BoxGeometry(2 * END - 6, .55, W + .03), M.silt); wl.visible = false; root.add(wl);
}

/* ---------- 나무 ---------- */
function treeGeo(n, blobs, size) {                              // 잎 다발 카드 n장을 둥근 덩어리들 겉면에 붙인다. 법선은 덩어리 바깥쪽 → 부드러운 명암
  const P = [], N = [], U = [], C = [], v = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(); const tot = blobs.reduce((a, b) => a + b[3] * b[3], 0);
  for (const [bx, by, bz, br, sy = .85] of blobs) { const m = Math.round(n * br * br / tot); for (let i = 0; i < m; i++) { const u = rnd(-1, 1), a = rnd(6.283), s = Math.sqrt(1 - u * u), d = new THREE.Vector3(Math.cos(a) * s, u, Math.sin(a) * s), rr = br * rnd(.72, 1.04); c.set(bx + d.x * rr, by + d.y * rr * sy, bz + d.z * rr);
      e.set(rnd(-.9, .9), rnd(6.283), rnd(6.283)); q.setFromEuler(e); const z = size * rnd(.75, 1.3), nn = d.clone().lerp(new THREE.Vector3(bx + d.x, by * .15 + d.y + .5, bz + d.z).normalize(), .35).normalize(), sh = clamp(.56 + d.y * .36 + (rr / br - .86) * 1.5, .2, 1.1);
      const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => v.set(x * z / 2, y * z / 2, 0).applyQuaternion(q).add(c).toArray()); for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...k[j]); N.push(nn.x, nn.y, nn.z); U.push(j === 1 || j === 2 ? 1 : 0, j >= 2 ? 1 : 0); C.push(sh, sh, sh); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
function trunkGeo(h, r, limbs) { const l = [new THREE.CylinderGeometry(r * .55, r, h, 9, 3).translate(0, h / 2, 0), new THREE.CylinderGeometry(r, r * 1.7, h * .1, 9).translate(0, h * .05, 0)]; for (let i = 0; i < limbs; i++) { const a = i / limbs * 6.283 + rnd(.5), len = h * rnd(.45, .7), g = new THREE.CylinderGeometry(r * .16, r * .42, len, 6).translate(0, len / 2, 0); g.rotateZ(rnd(.5, .95)); g.rotateY(a); g.translate(0, h * rnd(.62, .95), 0); l.push(g); } return mergeGeometries(l.map(g => g.toNonIndexed())); }
const cloudBlobs = (R, H, n) => { const b = [[0, H, 0, R * .72], [rnd(-.3, .3) * R, H + R * .85, rnd(-.3, .3) * R, R * .46]]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(.6), k = rnd(.45, .75), y = rnd(-.75, .7); b.push([Math.cos(a) * R * k * (1 - Math.max(0, y) * .5), H + y * R, Math.sin(a) * R * k * (1 - Math.max(0, y) * .5), R * rnd(.26, .52), rnd(.6, .95)]); } return b; };

/* ---------- 소 ---------- */
function cow(tx, horn) {
  const g = new THREE.Group(), hide = new THREE.MeshStandardMaterial({ map: tx, roughness: .9 }), pink = new THREE.MeshStandardMaterial({ color: 0xc99a86, roughness: .8 }), dark = new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: .8 }), bone = new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: .6 }), B = new Bag();
  const ell = (mat, x, y, z, a, b, c, rz = 0) => B.add(mat, new THREE.SphereGeometry(1, 20, 14).scale(a, b, c), x, y, z, 0, rz), limb = (mat, p, q, r0, r1) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), d = b.clone().sub(a), l = d.length(), c = new THREE.CylinderGeometry(r0, r1, l, 10); c.translate(0, -l / 2, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize())); B.add(mat, c, ...p); };
  ell(hide, 0, 1.08, 0, .82, .40, .34); ell(hide, .52, 1.12, 0, .36, .40, .30); ell(hide, -.58, 1.14, 0, .34, .37, .32); ell(hide, -.05, .96, 0, .62, .36, .36); ell(hide, .1, 1.4, 0, .66, .1, .09);
  for (const s of [-1, 1]) { limb(hide, [.56, .95, s * .17], [.55, .5, s * .17], .12, .065); limb(hide, [.55, .52, s * .17], [.55, .08, s * .17], .058, .045); limb(hide, [-.66, 1.02, s * .2], [-.62, .56, s * .19], .16, .075); limb(hide, [-.62, .58, s * .19], [-.68, .08, s * .19], .062, .046); for (const x of [.55, -.68]) B.add(dark, new THREE.CylinderGeometry(.06, .072, .1, 10), x, .05, s * (x > 0 ? .17 : .19)); }
  limb(hide, [.74, 1.2, 0], [1.12, .62, 0], .23, .13); ell(hide, 1.2, .44, 0, .12, .24, .115, .35); ell(pink, 1.27, .235, 0, .085, .09, .085, .3); for (const s of [-1, 1]) { ell(hide, 1.08, .6, s * .17, .05, .035, .11); ell(dark, 1.24, .5, s * .1, .02, .025, .012); if (horn) limb(bone, [1.08, .67, s * .07], [1.16, .76, s * .17], .026, .008); }
  ell(pink, -.42, .7, 0, .17, .12, .14); limb(hide, [-.9, 1.3, 0], [-.97, .62, 0], .028, .016); ell(dark, -.975, .54, 0, .035, .11, .035); B.flush(g, true, 1); return g;
}
const holstein = () => tex(256, 128, (x, w, h) => { x.fillStyle = '#ece6da'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1a19'; for (let i = 0; i < 9; i++) { const px = rnd(w), py = rnd(h); x.beginPath(); for (let k = 0; k <= 14; k++) { const t = k / 14 * 6.283, r = rnd(13, 27); x.lineTo(px + Math.cos(t) * r * 1.2, py + Math.sin(t) * r); } x.fill(); } });
const brownHide = () => tex(128, 128, (x, w, h) => { x.fillStyle = '#7d5032'; x.fillRect(0, 0, w, h); grain(x, w, h, 120, ['#6b4229', '#8f6242', '#553420'], 4, 20, .3); x.fillStyle = 'rgba(236,224,204,.8)'; x.fillRect(0, h * .86, w, h * .14); });

/* ---------- 물 ---------- */
function water(root, R) {
  const g = new THREE.PlaneGeometry(130, 150), sh = { name: 'ValeWater', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, sun: { value: SUN.clone().normalize() }, fogC: { value: new THREE.Color(0xc3d0b4) }, dm: { value: R.depth } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 wp; void main(){ vUv = textureMatrix * vec4(position,1.0); wp = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse, dm; uniform float time; uniform vec3 sun, fogC; varying vec4 vUv; varying vec3 wp;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float w(vec2 p){ return n(p*vec2(.45,1.1)+time*vec2(.06,.16))*.7 + n(p*vec2(1.3,2.6)-time*vec2(.12,.12))*.24 + n(p*4.+time*.3)*.06; }
      void main(){ vec3 v = cameraPosition - wp; float dist = length(v); v /= dist; vec2 p = wp.xz; float e=.12, a=w(p); vec2 g = vec2(w(p+vec2(e,0.))-a, w(p+vec2(0.,e))-a)/e; float calm = .35 + .65*n(p*.07+3.);
        float far = 1./(1.+dist*.035); vec3 nn = normalize(vec3(-g.x*.055*calm*far, 1., -g.y*.055*calm*far)); vec4 uv = vUv; uv.xy += nn.xz * vec2(.35,1.1) * uv.w * .5; vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        float fr = .22 + .78*pow(1.-max(dot(vec3(0,1,0),v),0.),2.6); float dep = texture2D(dm, vec2((p.x+65.)/130., (p.y+100.)/150.)).r;
        vec3 body = mix(vec3(.20,.19,.085), vec3(.035,.065,.040), smoothstep(.05,.75,dep)); vec3 c = mix(body, refl*vec3(.90,.95,.88), clamp(fr*1.15+.18,0.,.94));
        float s = pow(max(dot(normalize(v+sun),normalize(vec3(-g.x*.16,1.,-g.y*.16))),0.),900.); c += vec3(1.,.93,.75)*s*1.6; c = mix(c, fogC*.62, (1.-exp(-dist*.0042))*.75); gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` };
  const m = new Reflector(g, { textureWidth: 768, textureHeight: 768, clipBias: .002, shader: sh, multisample: 0 }); m.camera.layers.enable(2); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, -25); root.add(m); return m;
}

/* ---------- 조립 ---------- */
export function buildVale(root) {
  seed = 7; const V = { t: 0, sway: { value: 0 } };
  const stoneT = tex(1024, 1024, stoneCanvas(false, true)), stoneB = tex(1024, 1024, stoneCanvas(true, true), 1, 1, false), plainT = tex(512, 512, stoneCanvas(false, false)), plainB = tex(512, 512, stoneCanvas(true, false), 1, 1, false), slT = tex(512, 512, slateDraw(false)), slB = tex(512, 512, slateDraw(true), 1, 1, false);
  const silt = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq = vec4(position,1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWp = (modelMatrix * wq).xyz;');      // 물에 닿는 곳은 이끼와 물때로 어둡게, 큰 얼룩
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; float vh(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.7)))*43758.5); } float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z); }').replace('#include <map_fragment>', '#include <map_fragment>\nfloat nn1 = vn(vWp*.9)*.6+vn(vWp*3.1)*.4; float wl = 1.-smoothstep(.12,1.15,vWp.y - nn1*.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13,.135,.07), wl*.78); diffuseColor.rgb *= mix(.80,1.10,nn1); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.80,.88,.66), smoothstep(.56,.8,vn(vWp*1.7+7.))*.6);'); }; return m; };
  const std = o => new THREE.MeshStandardMaterial(o), M = { stone: silt(std({ map: stoneT, bumpMap: stoneB, bumpScale: 2.2, roughness: .93 })), plain: silt(std({ map: plainT, bumpMap: plainB, bumpScale: .9, roughness: .9, color: 0xfffaf0 })), floor: silt(std({ map: stoneT, bumpMap: stoneB, bumpScale: 1, roughness: .95, color: 0xcfc3ac })), slate: std({ map: slT, bumpMap: slB, bumpScale: 2.4, roughness: .62, metalness: .05 }), lead: std({ color: 0x7d8490, roughness: .6, metalness: .3 }), silt: std({ color: 0x4a4a30 }) };
  bridge(root, M);

  // 땅
  { const S = 250, n = 250, g = new THREE.PlaneGeometry(S, S, n, n); g.rotateX(-Math.PI / 2); g.translate(4, 0, -20); const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = ground(x, z), d = lakeD(x, z); p.setY(i, h); uv.setXY(i, x / 5, z / 5); const w = Math.max(ss(-19, -32, x), ss(0, -18, z)), f = fbm(x * .09, z * .09);
      a.setRGB(.88, .90, .62); b.setRGB(.60, .70, .42); c.copy(a).lerp(b, f); if (f > .56) c.lerp(new THREE.Color(1.10, .98, .62), (f - .56) * 2.2); c.lerp(new THREE.Color(.30, .34, .17), w * ss(6, 17, d) * .85); if (d < 1.5) c.lerp(new THREE.Color(.62, .50, .32), ss(1.5, .1, d) * .8); if (d < 0) c.multiplyScalar(.45); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex(512, 512, grassDraw), vertexColors: true })); m.receiveShadow = true; root.add(m); V.land = m; }
  // 오솔길
  { const mat = std({ map: tex(512, 512, dirtDraw), alphaMap: tex(256, 256, (x, w, h) => { const im = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = Math.min(i, w - 1 - i) / w, q = noise(i * .06, (j % h) * .06) * .16 + noise(i * .2, j * .2) * .07, v = clamp((e - q - .02) * 9, 0, 1) * 255; im.data.set([v, v, v, 255], (j * w + i) * 4); } x.putImageData(im, 0, 0); }, 1, 1, false), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
    for (const [pts, wid] of [[PATH, 1.9], [PATH2, 1.9], [PATH4, 1.7]]) { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))), L = cv.getLength(), n = Math.ceil(L / .5), P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const c = cv.getPointAt(i / n), t = cv.getTangentAt(i / n); const tp = pts === PATH4 ? Math.sqrt(clamp((n - i) / 7, 0, 1)) : 1; for (let k = 0; k <= 6; k++) { const o = (k / 6 - .5) * wid * tp, x = c.x - t.z * o, z = c.z + t.x * o; P.push(x, ground(x, z) + .045, z); U.push(k / 6, i / n * L / 2.6); if (i < n && k < 6) { const q = i * 7 + k; I.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.setIndex(I.reverse()); g.computeVertexNormals(); } const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; root.add(m); } }
  const pathD = (x, z) => { let m = 1e9; for (const P of [PATH, PATH2, PATH3]) for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, Math.hypot(x - ax - dx * u, z - az - dz * u)); } return m; };

  // 나무와 덤불
  const wind = (m, amp) => { m.onBeforeCompile = s => { s.uniforms.uT = V.sway; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat ph = position.x*1.3+position.z*1.7;\n#ifdef USE_INSTANCING\nph += instanceMatrix[3][0]+instanceMatrix[3][2]*.7;\n#endif\ntransformed.x += sin(uT*1.1+ph)*${amp}*uv.y; transformed.z += cos(uT*.9+ph*1.2)*${amp}*uv.y;`).replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); '); }; return m; };
  const leafM = (cols, col = 0xffffff) => wind(new THREE.MeshLambertMaterial({ map: leafTex(cols), alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, color: col, emissive: 0x2c3a10, emissiveIntensity: .10 }), .035);
  const L1 = leafM(['#1f3413', '#33501e', '#4b6b29', '#72883a']), L2 = leafM(['#172b15', '#28431d', '#3b5a26', '#55732f']), LD = leafM(['#141c0b', '#212b10', '#303b16', '#48501f']), bark = std({ map: tex(128, 256, (x, w, h) => { x.fillStyle = '#5b4a38'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.strokeStyle = rnd() < .5 ? 'rgba(38,29,20,.6)' : 'rgba(130,112,88,.4)'; x.lineWidth = rnd(1, 3.5); const px = rnd(w), py = rnd(h); x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd(-5, 5), py + rnd(14, 60)); x.stroke(); } }), roughness: 1 });
  const keep = f => { const s = seed, r = f(); seed = s; return r; };      // 난수 순서를 건드리지 않고 만든다 (나무 배치가 바뀌지 않게)
  // 넓은 땅에 흩어진 것들은 칸(cell)으로 나눠 화면 밖 칸은 통째로 건너뛴다. lay: 0 화면+반사, 1 화면만, 2 물 반사에만. far: 이 거리보다 먼 칸은 숨긴다
  V.cells = [];
  const inst = (geo, mat, list, shadow, tint, o = {}) => { const C = new Map(), sz = o.cell || 1e9; for (const p of list) { const k = Math.floor(p[0] / sz) + ',' + Math.floor(p[2] / sz); if (!C.has(k)) C.set(k, []); C.get(k).push(p); }
    for (const l of C.values()) { const m = inst1(geo, mat, l, shadow, tint); m.layers.set(o.lay || 0); if (o.far) V.cells.push({ m, c: m.boundingSphere.center, r: m.boundingSphere.radius, far: o.far }); } };
  const inst1 = (geo, mat, list, shadow, tint) => { const m = new THREE.InstancedMesh(geo, mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); list.forEach((p, i) => { M4.compose(new THREE.Vector3(p[0], p[1], p[2]), q.setFromEuler(new THREE.Euler(p[6] || 0, p[4] || 0, 0)), new THREE.Vector3(p[3], p[3] * (p[5] || 1), p[3])); m.setMatrixAt(i, M4); if (tint) m.setColorAt(i, c.setRGB(...(p[7] || [1, 1, 1]))); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); root.add(m); return m; };
  { const kinds = [0, 1, 2].map(k => ({ leaf: treeGeo(540, cloudBlobs(3.4, 6.6, 11 + k * 2), 1.5), wood: trunkGeo(5.2, .26, 4), l: [], near: [] })), kindsN = [0, 1].map(() => ({ leaf: treeGeo(2100, cloudBlobs(3.4, 6.2, 17), .92), wood: trunkGeo(5, .28, 6), l: [] }));
    let made = 0; for (let i = 0; i < 9000 && made < 1450; i++) { const x = rnd(-88, 100), z = rnd(-120, 74), d = lakeD(x, z), w = Math.max(ss(-19, -30, x), ss(-4, -16, z)); if (d < 7 || pathD(x, z) < 4) continue; if (x > 3 && z > -46 && z < 2 && d < 14 && x < 62) continue; if (w < .6 && !(x > 58 || z > 62)) continue; if (Math.hypot(x, z + 0) < 26 && z > -10) continue;
      const s = rnd(1.05, 2.0) * (d < 12 ? .75 : 1), v = rnd(.55, 1.2), k = kinds[(rnd() * 3) | 0], warm = rnd(); k.l.push([x, ground(x, z) - .3, z, s, rnd(6.28), rnd(.95, 1.35), 0, [v * lerp(.86, 1.12, warm), v, v * lerp(.95, .7, warm)]]); made++; }
    // 가까운 나무만 세밀하게, 멀리 있는 나무와 물에 비친 나무는 큰 잎 다발 몇 장으로 (겉모습은 거의 같다)
    for (const k of kinds) { k.l = k.l.filter(p => trailClear(p[0], p[2])); for (const p of k.l) if (p[2] < -13 && polyD(PATH4, p[0], p[2]) < 8 || p[2] < -70) trunks.push([p[0], p[2], .5 * p[3]]); }
    const lod = keep(() => [0, 1].map(k => ({ leaf: treeGeo(150, cloudBlobs(3.4, 6.6, 9 + k), 2.75), wood: new THREE.CylinderGeometry(.16, .34, 6, 4, 1, true).translate(0, 3, 0) }))), HUB = [...PATH, [-18, 34], [-26, 14], [32, 22], [36, 46], [-12, 50], [0, 0]], isNear = p => HUB.some(([x, z]) => Math.hypot(p[0] - x, p[2] - z) < 30) || p[2] < -20 && (polyD(PATH4, p[0], p[2]) < 12 || Math.hypot(p[0] - 31, p[2] + 80) < 19);
    kinds.forEach((k, i) => { const M = rnd() < .5 ? L1 : L2, a = k.l.filter(isNear), b = k.l.filter(p => !isNear(p)), g = lod[i % 2]; inst(k.leaf, M, a, true, true, { cell: 40, lay: 1 }); inst(k.wood, bark, a, false, false, { cell: 40, lay: 1 }); inst(g.leaf, M, a, false, true, { cell: 60, lay: 2 }); inst(g.leaf, M, b, true, true, { cell: 60 }); inst(g.wood, bark, b, false, false, { cell: 60 }); });
    // 물가·언덕 기슭의 밝은 나무 몇 그루 (가까이에서 본다)
    const near = [[-23, -9, 1.0], [-25.5, 12, .95], [-29, 4, 1.25], [-22, 20.5, .8], [27, -9, .8], [35, 3, .95], [-14, -13, .85], [-20, -15, 1.15], [39, 17, 1.1]]; for (const [x, z, s] of near) { const k = kindsN[(rnd() * 2) | 0], v = rnd(.95, 1.2); k.l.push([x, ground(x, z) - .15, z, s, rnd(6.28), 1.05, 0, [v * 1.05, v, v * .8]]); trunks.push([x, z, .8 * s]); }
    for (const k of kindsN) { inst(k.leaf, L1, k.l, true, true, { cell: 24, lay: 1 }); inst(k.wood, bark, k.l, true, false, { cell: 24, lay: 1 }); inst(lod[0].leaf, L1, k.l, false, true, { lay: 2 }); }
    // 화면 양옆을 감싸는 크고 어두운 앞나무
    const big = { leaf: treeGeo(6200, [...cloudBlobs(4.8, 8.8, 20), [0, 5.2, 2.2, 2.4], [2.6, 4.8, 0, 2.3], [-2.6, 5, -.6, 2.3]], .95), wood: trunkGeo(7.4, .52, 9), l: [] }; for (const [x, z, s] of [[-14.5, 32, 1.2], [-19.5, 25, 1.05], [21.5, 36.5, 1.3], [30, 27, 1.35], [-24, 48, 1.3], [35, 52, 1.3]]) { big.l.push([x, ground(x, z) - .2, z, s, rnd(6.28), 1, 0, [.9, .92, .8]]); trunks.push([x, z, 1.15 * s]); }
    inst(big.leaf, LD, big.l, true, true, { cell: 8, lay: 1 }); inst(big.wood, bark, big.l, true, false, { cell: 8, lay: 1 }); }
  { const bush = treeGeo(150, [[0, .55, 0, .85], [.6, .4, .3, .6], [-.55, .42, -.2, .62]], .62), l = [], fl = []; for (let i = 0; i < 5200 && l.length < 520; i++) { const x = rnd(-46, 60), z = rnd(-66, 30), d = lakeD(x, z), w = Math.max(ss(-17, -28, x), ss(2, -12, z)); if (d < 1.1 || d > 20 || w < .5 || pathD(x, z) < 2 || (Math.abs(z) < 5 && Math.abs(x) < 24)) continue; if (x > 8 && d < 11 && rnd() < .88) continue; const v = rnd(.8, 1.25); l.push([x, ground(x, z) - .1, z, rnd(.7, 1.9), rnd(6.28), rnd(.8, 1.2), 0, [v, v, v * .75]]); }
    for (let i = 0; i < 44; i++) { const u = rnd(), x = lerp(-6, 34, u) + rnd(-5, 5), z = lerp(-52, -78, u) + rnd(-7, 7); fl.push([x, ground(x, z) + .2, z, rnd(.7, 1.6), rnd(6.28), .8]); }
    const cut = a => a.filter(p => polyD(PATH4, p[0], p[2]) > 1.9 && Math.hypot(p[0] - 31.5, p[2] + 79) > 6);
    inst(bush, L1, cut(l), true, true, { cell: 30, lay: 1 }); inst(bush, leafM(['#4c6a2c', '#6d8440', '#a9b27c', '#dcd8bc']), cut(fl), false, false, { lay: 1 }); }

  // 풀과 들꽃
  { const card = (w, h) => { const a = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), l = [a, a.clone().rotateY(1.05), a.clone().rotateY(2.1)], g = mergeGeometries(l), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
    const blade = fl => tex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const px = rnd(8, w - 8), hh = rnd(40, 112), dx = rnd(-20, 20); x.fillStyle = ['#4d6627', '#647f35', '#7d9446', '#98a35a'][(rnd() * 4) | 0]; x.beginPath(); x.moveTo(px - 2.4, h); x.quadraticCurveTo(px + dx * .3, h - hh * .6, px + dx, h - hh); x.quadraticCurveTo(px + dx * .3 + 2, h - hh * .6, px + 2.4, h); x.fill(); } if (fl) for (let i = 0; i < 9; i++) { const px = rnd(16, w - 16), py = rnd(20, 84); x.strokeStyle = '#7c9c42'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, h); x.lineTo(px, py); x.stroke(); x.fillStyle = i % 3 ? '#f4d03c' : '#fbf6e6'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(px + Math.cos(k * 1.256) * 2.1, py + Math.sin(k * 1.256) * 2.1, 1.8, 0, 7); x.fill(); } x.fillStyle = '#c98a1a'; x.beginPath(); x.arc(px, py, 1.2, 0, 7); x.fill(); } });
    const gm = fl => wind(new THREE.MeshLambertMaterial({ map: blade(fl), alphaTest: .35, side: THREE.DoubleSide, color: 0xe2e6c0 }), .06), A = [], F = []; for (let i = 0; i < 60000 && A.length < 17000; i++) { const x = rnd(-24, 42), z = rnd(-13, 60), d = lakeD(x, z); if (d < .7 || pathD(x, z) < 1.15 || (Math.abs(z) < 3.4 && Math.abs(x) < 20.6) || x < -21 && z < -4) continue; const f = fbm(x * .16 + 4, z * .16); if (rnd() > f * 1.5) continue; const v = rnd(.72, 1.1), e = [x, ground(x, z) - .03, z, rnd(.55, 1.05) * (d < 2.5 ? 1.55 : 1), rnd(6.28), 1, 0, [v, v, v * .85]]; (rnd() < .07 && f > .42 ? F : A).push(e); }
    keep(() => { seed = 4242; for (let i = 0; i < 40000 && i >= 0; i++) { const x = rnd(17, 60), z = rnd(-88, -13), d = lakeD(x, z), pd = polyD(PATH4, x, z); if (d < .6 || pd < 1.05 || (pd > 9 && !(z < -72 && x < 48))) continue; if (rnd() > fbm(x * .16 + 4, z * .16) * 1.25) continue; const v = rnd(.72, 1.1), e = [x, ground(x, z) - .03, z, rnd(.6, 1.1), rnd(6.28), 1, 0, [v, v, v * .85]]; (rnd() < .07 ? F : A).push(e); } });      // 호수 뒤편 길가의 풀
    inst(card(.62, .34), gm(false), A, false, true, { cell: 11, lay: 1, far: 46 }); inst(card(.6, .46), gm(true), F, false, true, { cell: 22, lay: 1, far: 40 });
    const reed = []; for (let i = 0; i < 9000 && reed.length < 420; i++) { const x = rnd(-24, 32), z = rnd(-46, 24), d = lakeD(x, z); if (d < -.5 || d > .35 || (Math.abs(z) < 4.5 && Math.abs(x) < 22) || fbm(x * .3, z * .3 + 5) < .5) continue; const v = rnd(.7, 1); reed.push([x, Math.max(-.2, ground(x, z)) - .05, z, rnd(1.6, 2.6), rnd(6.28), 1.4, 0, [v, v, v * .7]]); } inst(card(.5, .42), gm(false), reed, false, true, { cell: 26, lay: 1 }); }

  // 울타리
  { const line = (pts) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))), n = Math.round(cv.getLength() / 1.9); let q = null; for (let i = 0; i <= n; i++) { const c = cv.getPointAt(i / n), y = ground(c.x, c.z); posts.push([c.x, y - .1, c.z, 1, rnd(6)]); if (q) { fenceSeg.push([[q.x, q.z], [c.x, c.z]]); const y0 = ground(q.x, q.z), L = Math.hypot(c.x - q.x, c.z - q.z); for (const h of [.42, .72, 1.0]) { const g = new THREE.BoxGeometry(Math.hypot(L, y - y0), .045, .035), a = Math.atan2(-(c.z - q.z), c.x - q.x); B.add(iron, g, (q.x + c.x) / 2, (y + y0) / 2 + h, (q.z + c.z) / 2, a, Math.atan2(y - y0, L)); } } q = c.clone(); } }, posts = [], B = new Bag(), iron = std({ color: 0x3b3630, roughness: .8, metalness: .2 });
    line([[-19.5, 13], [-16.5, 20], [-9, 23.5], [-1, 24.2], [5.2, 23.6]]); line([[10.8, 21.2], [14.5, 17], [18, 11.5], [19.8, 6]]); line([[27, 5], [33, 1], [40, -7], [50, -14]]);
    inst(new THREE.CylinderGeometry(.045, .055, 1.25, 7).translate(0, .62, 0), iron, posts, true, false, { lay: 1 }); B.flush(root, true, 1); }
  // 소 떼
  { const H = [holstein(), holstein()], N = brownHide(); V.cows = []; V.mkCow = k => cow(k ? N : H[0], !!k);
    V.dead = []; V.flies = null; }

  // 하늘: 연한 파랑 + 뭉게구름, 해 쪽은 노랗게
  { const c = tex(1024, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4f86b8'); g.addColorStop(.30, '#8fb6d2'); g.addColorStop(.50, '#efe8c8'); g.addColorStop(1, '#cfd9bd'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 34; i++) { const cx = rnd(w), cy = rnd(h * .1, h * .44), s = rnd(18, 60); for (let k = 0; k < 16; k++) { const px = cx + rnd(-s * 1.9, s * 1.9), py = cy + rnd(-s * .35, s * .3), r = s * rnd(.3, .8), rg = x.createRadialGradient(px, py - r * .2, 0, px, py, r); rg.addColorStop(0, 'rgba(255,252,240,.30)'); rg.addColorStop(1, 'rgba(255,250,235,0)'); x.fillStyle = rg; for (const o of [-w, 0, w]) { x.setTransform(1, 0, 0, 1, o, 0); x.fillRect(px - r, py - r, 2 * r, 2 * r); } x.setTransform(1, 0, 0, 1, 0, 0); } } }); const d = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), new THREE.MeshBasicMaterial({ map: c, side: THREE.BackSide, fog: false, depthWrite: false })); d.renderOrder = -5; root.add(d); V.dome = d; }
  // 빛: 오른쪽 위에서 쏟아지는 해 + 하늘빛 + 풀밭에서 되비치는 빛
  { const s = new THREE.DirectionalLight(0xffebc8, 6.6); s.position.copy(SUN); s.target.position.set(4, 0, 12); s.castShadow = true; s.shadow.mapSize.set(4096, 4096); const c = s.shadow.camera; c.left = -62; c.right = 62; c.top = 58; c.bottom = -58; c.near = 1; c.far = 190; s.shadow.bias = -.0004; s.shadow.normalBias = .05; s.shadow.radius = 2.2; root.add(s, s.target); V.sun = s; root.add(new THREE.HemisphereLight(0xb9d2e6, 0x57602c, .78)); const b = new THREE.DirectionalLight(0xa9c0d8, .34); b.position.set(-30, 25, 40); root.add(b, b.target);
    const gob = tex(512, 512, (x, w, h) => { const im = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / w, v = j / h, q = fbm(u * 7 + 3, v * 7 + 11) * .75 + noise(u * 46, v * 46) * .25, dx = (u - .5) * 130, dy = (v - .5) * 130, open = ss(27, 13, Math.hypot(dx * .75, dy + 6)); im.data.set([255, 255, 255, q - open * .5 > .50 ? 255 : 0], (j * w + i) * 4); } x.putImageData(im, 0, 0); });
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), new THREE.MeshBasicMaterial({ map: gob, alphaTest: .5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); gm.castShadow = true; gm.position.copy(s.target.position).addScaledVector(SUN.clone().sub(s.target.position).normalize(), 58); gm.lookAt(s.target.position); root.add(gm); V.gobo = gm; }
  // 숲 사이로 비껴드는 햇살 기둥
  { const t = tex(128, 256, (x, w, h) => { const im = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = i / w * 2 - 1, k = Math.pow(1 - Math.abs(u), 1.7) * Math.pow(Math.sin(Math.PI * Math.min(1, (j / h) * .96 + .04)), 1.1) * (.8 + .2 * noise(i * .12, 2)); const v = 255 * k; im.data.set([v, v, v, 255], (j * w + i) * 4); } x.putImageData(im, 0, 0); }); V.rays = []; const dir = SUN.clone().normalize();
    for (let i = 0; i < 15; i++) { const w = rnd(2.2, 7), l = rnd(42, 62), m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: t, color: 0xffe9ae, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); const bx = rnd(-10, 40), bz = rnd(-48, -8); m.position.set(bx, 0, bz).addScaledVector(dir, l * .42); m.userData = { o: rnd(.07, .2), s: rnd(6), dir }; m.renderOrder = 6; m.layers.set(1); root.add(m); V.rays.push(m); } }
  // 빛 속에 떠다니는 꽃가루
  { const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = rnd(-24, 38); p[i * 3 + 1] = rnd(1, 12); p[i * 3 + 2] = rnd(-12, 52); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: tex(32, 32, x => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }), color: 0xfff3c8, size: .06, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; m.layers.set(1); root.add(m); V.motes = m; }
  { const n = 128, dd = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = clamp(-ground(-65 + (i + .5) / n * 130, -100 + (j + .5) / n * 150) / 2.2, 0, 1) * 255; dd.set([v, v, v, 255], (j * n + i) * 4); } const t = new THREE.DataTexture(dd, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; V.water = water(root, { depth: t }); }
  // 기사와의 계약: 호숫가의 짐승 네 마리가 주인공 대신 목숨을 내놓는다. n = 이미 쓰러진 마리 수
  const lay = (o, x, z, a, s, thick, mid) => {      // 옆으로 눕힌다: 몸 길이는 비탈을 따라, 옆구리가 땅에 닿게
    const n = new THREE.Vector3(ground(x - .6, z) - ground(x + .6, z), 1.2, ground(x, z - .6) - ground(x, z + .6)).normalize(), t = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); t.addScaledVector(n, -t.dot(n)).normalize(); const y = new THREE.Vector3().crossVectors(n, t);
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, y, n)); o.position.set(x, ground(x, z), z).addScaledVector(n, thick * s).addScaledVector(y, -mid * s); };
  const SLOT = [[19.9, 12.6, 2.0], [20.9, 9.1, 4.4], [26.2, 10.6, .7], [30.2, 9.0, 1.7]];
  V.setDead = (n, horse) => {
    if (!V.herd) V.herd = SLOT.map(([x, z, a], i) => { const h = !!(i & 1), o = h ? horse(i) : V.mkCow(i >> 1), s = h ? 1 : 1.1, f = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); root.add(o); trunks.push([x, z, 1.35]); o.traverse(m => m.layers.set(1)); return { o, h, x, z, a, s, up: Math.atan2(ground(x + f.x * .6, z + f.z * .6) - ground(x - f.x * .6, z - f.z * .6), 1.2), dead: false }; });
    const heads = []; V.herd.forEach((q, i) => { q.dead = i < n; if (q.o.stand) q.o.stand(!q.dead); q.o.scale.setScalar(q.s); if (q.dead) { lay(q.o, q.x, q.z, q.a, q.s, .3, q.h ? 1.25 : 1.02); heads.push(new THREE.Vector3(q.x, ground(q.x, q.z), q.z)); } else { q.o.position.set(q.x, ground(q.x, q.z) - .02 + (q.o.lift || 0) * q.s, q.z); q.o.rotation.set(0, q.a, q.up, 'YXZ'); } });
    if (V.flies) { V.flies.removeFromParent(); V.flies = null; } if (!heads.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(heads.length * 36), 3)); V.flies = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x0b0a08, size: .028, transparent: true, opacity: .85 })); V.flies.frustumCulled = false; V.flies.layers.set(1); V.flies.userData.h = heads; root.add(V.flies); };
  V.shadowOnce = () => { V.sun.shadow.autoUpdate = false; V.sun.shadow.needsUpdate = true; };
  const right = new THREE.Vector3(), nrm = new THREE.Vector3();
  V.update = (dt, cam) => { V.t += dt; V.sway.value = V.t; V.water.material.uniforms.time.value = V.t; V.dome.position.copy(cam.position); for (const q of V.cells) q.m.visible = Math.hypot(q.c.x - cam.position.x, q.c.z - cam.position.z) - q.r < q.far; V.dome.rotation.y += dt * .0016;
    for (const r of V.rays) { const u = r.userData; nrm.copy(cam.position).sub(r.position); right.crossVectors(u.dir, nrm).normalize(); nrm.crossVectors(right, u.dir).normalize(); r.matrixAutoUpdate = false; r.matrix.makeBasis(right, u.dir, nrm).setPosition(r.position); r.material.opacity = u.o * (.75 + .25 * Math.sin(V.t * .35 + u.s)); }
    const a = V.motes.geometry.attributes.position; for (let i = 0; i < a.count; i++) { a.array[i * 3] += Math.sin(V.t * .3 + i) * dt * .12; a.array[i * 3 + 1] += Math.sin(V.t * .22 + i * 2.3) * dt * .08; } a.needsUpdate = true;
    if (V.flies) { const a = V.flies.geometry.attributes.position, h = V.flies.userData.h; for (let i = 0; i < a.count; i++) { const q = h[(i / 12) | 0], w = V.t * (2.2 + (i % 5) * .5) + i * 1.7; a.setXYZ(i, q.x + Math.sin(w) * .55 + Math.sin(w * 2.7) * .15, q.y + .55 + Math.sin(w * 1.6 + i) * .28, q.z + Math.cos(w * 1.2) * .5); } a.needsUpdate = true; }
    if (V.herd) V.herd.forEach((q, i) => { if (!q.dead) q.o.scale.y = q.s * (1 + Math.sin(V.t * 1.1 + i) * .006); }); };
  return V;
}
