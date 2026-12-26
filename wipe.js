/* 잔 닦기 (1인칭): 왼손이 잔을 감아쥐고, 오른손이 행주로 잔의 오른쪽 바깥면을 닦는다. 행주는 점을 이어 만든 천이라 무게대로 늘어진다 */
import * as THREE from 'three';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), UP = V3(0, 1, 0);
const basis = (z, y) => { const Z = z.clone().normalize(), X = y.clone().cross(Z).normalize(), Y = Z.clone().cross(X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
/* 잔 (바닥 가운데가 원점, 주둥이가 +y) */
const H = .130, RO = y => lerp(.0385, .0475, clamp(y / H, 0, 1)), WALL = .0032, FLOOR = .016;
function glassMesh(env) {
  const p = [[0, 0], [.034, 0], [.0375, .0012], [RO(0), .004], [RO(H), H - .0015], [RO(H) - WALL * .5, H], [RO(H) - WALL, H - .0015], [RO(FLOOR) - WALL - .001, FLOOR + .006], [.028, FLOOR], [0, FLOOR - .001]].map(([r, y]) => new THREE.Vector2(r, y)), geo = new THREE.LatheGeometry(p, 56), g = new THREE.Group();
  const mk = (side, op, o) => { const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xdfeae6, roughness: .05, metalness: 0, transparent: true, opacity: op, side, depthWrite: false, envMap: env, envMapIntensity: 1.25, clearcoat: 1, clearcoatRoughness: .03 })); m.renderOrder = o; m.frustumCulled = false; g.add(m);
    m.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.4); diffuseColor.a = clamp(opacity + fr * .62, 0., .85); outgoingLight += vec3(1., .86, .66) * fr * .30;\n#include <opaque_fragment>'); }; m.material.customProgramCacheKey = () => 'wipeGlass'; return m; };
  mk(THREE.BackSide, .10, 2); mk(THREE.FrontSide, .10, 6); return g;
}
function linen() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#d9d2c2'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#5d6f8e'; for (const u of [36, 52, 470, 454]) { x.globalAlpha = .75; x.fillRect(u, 0, 7, 512); x.fillRect(0, u, 512, 7); } x.globalAlpha = 1;
  for (let i = 0; i < 512; i += 2) { x.fillStyle = `rgba(60,48,34,${.03 + Math.random() * .07})`; x.fillRect(i, 0, 1, 512); x.fillStyle = `rgba(60,48,34,${.03 + Math.random() * .07})`; x.fillRect(0, i, 512, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const tipOf = (h, f) => { const s = (h.side === 'Right' ? 'R_' : 'L_') + f; return h.B[s + 'Tip'] || h.getObjectByName(s + 'Tip'); };
/* 손가락을 원통에 닿을 때까지 굽힌다. c·d = 손 좌표에서 잔의 축, rad = 뼈와 축 사이 거리 */
function wrap(h, c, d, rad, thumb, goal) {
  const s = h.side === 'Right' ? 'R_' : 'L_', q = h.side === 'Right' ? 1 : -1, B = h.B, p = V3(), n = V3(), at = o => { o.updateWorldMatrix(true, false); return h.worldToLocal(o.getWorldPosition(p)); }, dist = v => { n.copy(v).sub(c); return n.addScaledVector(d, -n.dot(d)).length(); }, a = V3(), e = V3(), m = V3();
  const seg = (o, k) => { a.copy(at(o)); e.copy(at(k)); let r = 9; for (let i = 1; i <= 4; i++) r = Math.min(r, dist(m.lerpVectors(a, e, i / 4))); return r; };
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { const J = [1, 2, 3].map(i => B[s + f + i]).concat(tipOf(h, f)); for (let i = 0; i < 3; i++) { let r = i ? .06 : -.15; const mx = [1.35, 1.5, 1.05][i]; for (; r < mx; r += .02) { J[i].rotation.set(r, 0, 0); if (seg(J[i], J[i + 1]) <= rad(f)) break; } } }
  if (thumb) { const J = [1, 2, 3].map(i => B[s + 'Thumb' + i]), T = tipOf(h, 'Thumb'), v = thumb.flat(); const put = () => J.forEach((b, i) => b.rotation.set(v[i * 3], v[i * 3 + 1] * q, v[i * 3 + 2] * q)), R = rad('Thumb'), v0 = v.slice(), cost = () => { put(); let k = 0; for (const [o, w] of [[J[1], 0], [J[2], 1], [T, 1]]) if (w) { const r = dist(at(o)) - R; k += r * r * 4e4 * (r < 0 ? 4 : 1); } for (let i = 0; i < 9; i++) k += (v[i] - v0[i]) ** 2 * (i % 3 === 1 && i > 2 ? .5 : .12); return k + at(T).distanceToSquared(goal) * 3e3; };
    let best = cost(); for (let st = .24; st > .01; st *= .6) for (let it = 0; it < 6; it++) for (let i = 0; i < 9; i++) for (const g of [st, -st]) { v[i] += g; const k = cost(); if (k < best) best = k; else v[i] -= g; } put(); }
  h.updateMatrixWorld(true);
}
/* 천: NI×N 점, 이웃끼리 거리를 지킨다. 잔 벽·손가락에는 파묻히지 않는다 */
const N = 38, NI = 25, DX = .27 / (N - 1);
function makeCloth() {
  const geo = new THREE.PlaneGeometry(1, 1, NI - 1, N - 1), P = geo.attributes.position, X = new Float32Array(NI * N * 3), O = new Float32Array(NI * N * 3), C = [], id = (i, j) => j * NI + i, link = (a, b, l, k) => C.push([a * 3, b * 3, l, k]);
  for (let j = 0; j < N; j++) for (let i = 0; i < NI; i++) { if (i + 1 < NI) link(id(i, j), id(i + 1, j), DX, 1); if (j + 1 < N) link(id(i, j), id(i, j + 1), DX, 1); if (i + 1 < NI && j + 1 < N) { link(id(i, j), id(i + 1, j + 1), DX * 1.414, .45); link(id(i + 1, j), id(i, j + 1), DX * 1.414, .45); } if (i + 2 < NI) link(id(i, j), id(i + 2, j), DX * 2, .10); if (j + 2 < N) link(id(i, j), id(i, j + 2), DX * 2, .10); }
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: linen(), roughness: 1, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.renderOrder = 3;
  return { mesh, X, O, C, W: new Float32Array(NI * N).fill(1), id, show() { P.array.set(X); P.needsUpdate = true; geo.computeVertexNormals(); } };
}

export function makeWipe({ makeHand, HAND, env }) {
  const g = new THREE.Group(), gl = glassMesh(env), L = makeHand('Left', HAND.bottle), R = makeHand('Right', HAND.bottle), cl = makeCloth(); g.add(gl, L, R, cl.mesh);
  const AT = g.AT = [.02, -.092, -.47]; g.position.set(...AT);
  /* 왼손: 손 좌표에서 잔의 자리를 정하고 손가락을 감는다 */
  const cL = V3(.004, -.030 - RO(H * .32) * .98, .083), dL = V3(-1, .02, .16).normalize(); wrap(L, cL, dL, f => RO(H * .32) + (f === 'Thumb' ? .017 : .0165));
  /* 왼손 엄지: 굽히지 않고 잔 앞면을 따라 곧게 눕힌다 (d = 뻗는 쪽, roll = 손톱이 보는 이를 향하게) */
  const thumbL = g.thumbL = (d, roll, flex = .05) => { const J = [1, 2, 3].map(i => L.B['L_Thumb' + i]), T = tipOf(L, 'Thumb'), r0 = J[1].position.clone().add(J[2].position).add(T.position).normalize(); d = d.clone().normalize(); J[0].quaternion.setFromUnitVectors(r0, d).premultiply(new THREE.Quaternion().setFromAxisAngle(d, roll * .5)); for (const [i, k] of [[1, .3], [2, .2]]) { const ax = (i === 1 ? J[2] : T).position.clone().normalize(); J[i].quaternion.setFromAxisAngle(ax, roll * k).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), flex)); } L.updateMatrixWorld(true); };
  thumbL(V3(-.44, -.90, .04), 1.75);
  const holdL = new THREE.Matrix4(); { const y = dL.clone(), z = V3(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = y.clone().cross(z); holdL.makeBasis(x, y, z).setPosition(cL.clone().addScaledVector(dL, -H * .24)).invert(); }      // 잔 좌표 → 왼손 자리
  /* 오른손: 행주를 사이에 두고 잔의 오른쪽 바깥면에 손가락을 댄다 */
  const HR = H * .54, cR = V3(0, -.012 - RO(HR) - .010, .118), dR = V3(.93, .04, .36).normalize(); wrap(R, cR, dR, f => RO(HR) + (f === 'Thumb' ? .032 : .0265)); [[.26, -.04, 0], [.10, -.12, 0], [.14, -.10, 0]].forEach((v, i) => R.B['R_Thumb' + (i + 1)].rotation.set(...v)); R.updateMatrixWorld(true);
  const gR = new THREE.Matrix4(); { const y = dR.clone(), z = V3(0, 0, 1).addScaledVector(y, -y.z).normalize(), x = y.clone().cross(z); gR.makeBasis(x, y, z).setPosition(cR.clone().addScaledVector(dR, -HR)); }      // 잔 좌표 → 오른손 좌표
  const holdR = gR.clone().invert(), S = g.S = { A: V3(), out: 0 }, q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), a = V3(), b = V3(), c = V3(), n = V3(), Mi = new THREE.Matrix4(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
  const cfg = g.cfg = { A: V3(.14, .97, .20), FL: V3(.50, .34, -.80), FR: V3(-.30, .30, -.90), EL: V3(-.50, -.72, .48), ER: V3(.50, -.74, .46), roll: .15, bias: .46, slide: .022 };
  /* 앞팔은 팔꿈치 쪽으로 꺾인다 (손목이 꺾이는 한도까지만) */
  const fore = (h, e) => { const v = e.clone().normalize().applyQuaternion(q1.copy(h.quaternion).invert()), z = V3(0, 0, -1), k = z.angleTo(v), m = Math.min(1, .62 / Math.max(k, 1e-3)); h.sleeve.quaternion.slerpQuaternions(new THREE.Quaternion(), q1.setFromUnitVectors(z, v), m); };
  /* w = 닦는 박자, up = 0 닦는 중 → 1 행주를 내리고 잔을 불빛에 비춰 본다 */
  const place = (w, up) => {
    const rub = 1 - ease(clamp(up / .35, 0, 1)), tw = Math.sin(w), A = S.A.copy(cfg.A).lerp(V3(.10, .97, .20), up).normalize();
    // 왼손과 잔: 앞팔은 왼쪽 아래에서 올라온다. 닦는 손과 반대로 잔을 조금씩 돌린다
    const F = cfg.FL.clone().addScaledVector(A, -cfg.FL.dot(A)).normalize(); F.applyAxisAngle(A, -.07 * tw * rub - .25 * up); M.makeBasis(A.clone().cross(F), A, F); gl.quaternion.setFromRotationMatrix(M); gl.position.copy(A).multiplyScalar(-H * .5).add(a.set(-.050 + .008 * up, .020 + .077 * up, 0)); gl.updateMatrix(); M.multiplyMatrices(gl.matrix, holdL); M.decompose(L.position, L.quaternion, b);
    // 오른손: 잔을 따라 둥글게 오르내리며 닦고, 다 닦으면 옆으로 떼어 내린다
    const out = ease(clamp(up / .5, 0, 1)), aw = ease(clamp((up - .2) / .8, 0, 1)), G = cfg.FR.clone().addScaledVector(A, -cfg.FR.dot(A)).normalize().applyAxisAngle(A, cfg.roll * tw * rub + cfg.bias); S.out = out;
    M2.makeBasis(A.clone().cross(G), A, G).setPosition(a.copy(gl.position).addScaledVector(A, cfg.slide * Math.cos(w) * rub)); M.multiplyMatrices(M2, holdR); M.decompose(R.position, R.quaternion, b); R.position.add(b.set(.060 * out + .055 * aw, .010 * out - .33 * aw, .035 * out)); fore(L, cfg.EL); fore(R, cfg.ER); g.updateMatrixWorld(true);
  };
  /* 천이 비켜 가는 오른손: 손가락 마디 = 굵기가 있는 선 */
  const CAP = []; for (const [h, s] of [[R, 'R_']]) for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) { const J = [1, 2, 3].map(i => h.B[s + f + i]).concat(tipOf(h, f)); for (let i = 0; i < 3; i++) CAP.push({ a: J[i], b: J[i + 1], r: f === 'Thumb' ? .015 : .0135, A: V3(), B: V3() }); } for (const [h, s] of [[R, 'R_']]) for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) CAP.push({ a: h.B[s + 'Hand'], b: h.B[s + f + '1'], r: .022, A: V3(), B: V3() });
  /* 손바닥 밑의 천은 손을 따라간다. 나머지는 매달려 늘어진다 */
  const I0 = NI * .79, J0 = N * .29, ny = V3(0, 1, 0).transformDirection(holdR), nz = V3(0, 0, 1).transformDirection(holdR); ny.y = 0; ny.normalize(); nz.y = 0; nz.addScaledVector(ny, -nz.dot(ny)).normalize();
  const rest = (i, j, v) => { const arc = (i - I0) * DX, h = HR + (J0 - j) * DX, r = RO(h) + .0045, th = clamp(arc / r, -1.1, 1.5), ex = arc - th * r; return v.set(0, h, 0).addScaledVector(ny, r * Math.cos(th) - ex * Math.sin(th)).addScaledVector(nz, r * Math.sin(th) + ex * Math.cos(th)); };
  const PINS = []; for (let j = 0; j < N; j++) for (let i = 0; i < NI; i++) { const arc = (i - I0) * DX, h = (J0 - j) * DX; if (arc > -.022 && arc < .030 && h > -.030 && h < .034) { cl.W[cl.id(i, j)] = 0; PINS.push([cl.id(i, j) * 3, rest(i, j, V3()).applyMatrix4(gR)]); } }
  const step = (dt, grav = 5) => {
    const { X, O, C } = cl, inv = Mi.copy(g.matrixWorld).invert(), gi = new THREE.Matrix4().copy(gl.matrix).invert().elements, gm = gl.matrix.elements; for (const k of CAP) { k.a.getWorldPosition(k.A).applyMatrix4(inv); k.b.getWorldPosition(k.B).applyMatrix4(inv); }
    R.updateMatrix(); for (const e of PINS) { b.copy(e[1]).applyMatrix4(R.matrix); e[2] = b.x; e[3] = b.y; e[4] = b.z; }
    const gy = -grav * dt * dt; for (let i = 0; i < X.length; i += 3) for (let k = 0; k < 3; k++) { const v = X[i + k], d = clamp((v - O[i + k]) * .965, -.006, .006); O[i + k] = v; X[i + k] = v + d + (k === 1 ? gy : 0); }
    for (let it = 0; it < 7; it++) {
      for (const [p, r, l, st] of C) { const dx = X[r] - X[p], dy = X[r + 1] - X[p + 1], dz = X[r + 2] - X[p + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (st < .2 && d > l) continue; const k = (d - l) / d * .5 * st; X[p] += dx * k; X[p + 1] += dy * k; X[p + 2] += dz * k; X[r] -= dx * k; X[r + 1] -= dy * k; X[r + 2] -= dz * k; }
      for (const e of PINS) { X[e[0]] = e[2]; X[e[0] + 1] = e[3]; X[e[0] + 2] = e[4]; }
      if (it % 3 !== 0) continue;
      for (let i = 0; i < X.length; i += 3) { if (cl.W[i / 3] === 0) continue;
        let x = X[i], y = X[i + 1], z = X[i + 2];
        for (const k of CAP) { const ax = k.A.x, ay = k.A.y, az = k.A.z, ux = k.B.x - ax, uy = k.B.y - ay, uz = k.B.z - az, t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), px = x - ax - ux * t, py = y - ay - uy * t, pz = z - az - uz * t, d = px * px + py * py + pz * pz; if (d < k.r * k.r && d > 1e-10) { const s = k.r / Math.sqrt(d) - 1; x += px * s; y += py * s; z += pz * s; } }
        // 잔 벽: 가까운 쪽으로 밀어낸다
        const lx = gi[0] * x + gi[4] * y + gi[8] * z + gi[12], ly = gi[1] * x + gi[5] * y + gi[9] * z + gi[13], lz = gi[2] * x + gi[6] * y + gi[10] * z + gi[14], r = Math.sqrt(lx * lx + lz * lz) || 1e-6, ro = RO(ly) + .0025, ri = RO(ly) - WALL - .0025; let nr = r, ny = ly;
        if (ly > -.002 && ly < H + .003) { if (r < ro && r > ri - .004) { if (ly > H - .006) ny = H + .003; else nr = r > (ro + ri) * .5 - .002 ? ro : ri - .004; } else if (r <= ri && ly < FLOOR + .003) ny = FLOOR + .003; }
        if (nr !== r || ny !== ly) { const sx = lx * nr / r, sz = lz * nr / r; x = gm[0] * sx + gm[4] * ny + gm[8] * sz + gm[12]; y = gm[1] * sx + gm[5] * ny + gm[9] * sz + gm[13]; z = gm[2] * sx + gm[6] * ny + gm[10] * sz + gm[14]; O[i] = lerp(O[i], x, .5); O[i + 1] = lerp(O[i + 1], y, .5); O[i + 2] = lerp(O[i + 2], z, .5); }
        X[i] = x; X[i + 1] = y; X[i + 2] = z; } }
  };
  /* 처음 모양: 잔에 두른 천이 제 무게로 늘어질 때까지 */
  const settle = up => { place(0, 0); for (let j = 0; j < N; j++) for (let i = 0; i < NI; i++) rest(i, j, a).applyMatrix4(gR).applyMatrix4(R.matrix).toArray(cl.X, cl.id(i, j) * 3); cl.O.set(cl.X); for (let i = 0; i < 110; i++) step(.012); if (up) for (let i = 0; i < 110; i++) { place(0, up * clamp(i / 70, 0, 1)); step(.012); } return [cl.X.slice(), cl.O.slice()]; };
  let st0 = null, st1 = null, lw = 0, lu = 0; g.ready = () => { if (!st0) { g.updateWorldMatrix(true, true); st1 = settle(1); st0 = settle(0); } }; g.begin = up => { g.ready(); g.position.set(...AT); const s = up > .5 ? st1 : st0; cl.X.set(s[0]); cl.O.set(s[1]); lw = 0; lu = up; };
  g.pose = (w, up, dt) => { g.updateWorldMatrix(true, true); const n = clamp(Math.ceil(dt / .009), 1, 4); for (let i = 1; i <= n; i++) { place(lerp(lw, w, i / n), lerp(lu, up, i / n)); step(Math.min(.012, dt / n)); } lw = w; lu = up; cl.show(); };
  g.place = place; g.step = step; g.cl = cl; g.gl = gl; g.L = L; g.R = R; g.settle = settle; return g;
}
