/* 일반 적(도적): 모델 손질 + 머리가 터져 나가는 처치 + 상처와 피 */
import * as THREE from 'three';
import { smooth } from './heir.js';
import { mugMark, mugMap, MUG_GLSL } from './mug.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), PI = Math.PI;
const NAME = { UpperLeg: 'UpLeg', LowerLeg: 'Leg', UpperArm: 'Arm', LowerArm: 'ForeArm' }, CUT = 1.462, NZ = -.012;      // CUT = 목이 끊기는 높이 (목도리 바로 위)

/* 뼈 이름을 게임의 것에 맞추고(허리와 가슴 사이에 마디 하나를 더한다), 머리에 속한 면을 표시해 둔다 */
export function prepBandit(glb) {
  const s = glb.scene, sk = []; s.traverse(o => { if (o.isSkinnedMesh) sk.push(o); }); for (const o of sk) o.skeleton.pose();
  const B = {}; s.traverse(o => { if (!o.isBone) return; for (const k in NAME) if (o.name.endsWith(k)) { o.name = o.name.replace(k, NAME[k]); break; } if (o.name === 'Chest') o.name = 'Spine2'; B[o.name] = o; });
  { const m = new THREE.Bone(), c = B.Spine2; m.name = 'Spine1'; m.position.copy(c.position).multiplyScalar(.9); B.Spine.add(m); m.add(c); c.position.multiplyScalar(.1); }      // 골반에서 멀어야 젖혀진 자세에서도 몸이 제대로 무너진다
  for (const o of sk) {
    const line = /outline/i.test(o.material.name), h = o.skeleton.bones.indexOf(B.Head); if (!line) { o.geometry = smooth(o.geometry); mugMark(o.geometry); }
    const g = o.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, a = new Float32Array(J.count); for (let i = 0; i < a.length; i++) for (let c = 0; c < 4; c++) if (J.getComponent(i, c) === h) a[i] += W.getComponent(i, c);
    g.setAttribute('aHead', new THREE.BufferAttribute(a, 1));
    o.material = line ? new THREE.MeshBasicMaterial({ color: 0x060404, name: 'line' }) : new THREE.MeshStandardMaterial({ map: o.material.map, color: 0xe6e6e6, roughness: .86, metalness: 0, name: 'skin' });
  }
}

const NOISE = `float h3(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export function patch(m, U, kind) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHead; varying float vHd; varying vec3 vRs;' + (kind === 'skin' ? '\nattribute float aMug; varying float vMg; varying vec3 vMn;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRs = position; vHd = aHead;' + (kind === 'skin' ? '\nvMg = aMug; vMn = normal;' : ''));
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vHd; varying vec3 vRs; uniform float gone, soak; uniform vec4 wd[6]; float gWet;\n${NOISE}\n${kind === 'skin' ? MUG_GLSL : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (gone > .5 && vHd > .3 && vRs.y > ${CUT.toFixed(3)} + (ns(vRs * 40.) - .5) * .05) discard; gWet = 0.;`);
    if (kind === 'skin') s.uniforms.mug = { value: mugMap() };
    if (kind === 'skin') f = f.replace('#include <map_fragment>', `#include <map_fragment>
      vec4 mg = mugAt(vRs); { float cl = step(.5, vMg) * smoothstep(1.41, 1.43, vRs.y); vec3 soft = diffuse * texture2D(map, vMapUv, 2.2).rgb * (.72 + .5 * ns(vec3(vRs.x * 60., vRs.y * 13., vRs.z * 60.))) * (.90 + .10 * sin(vRs.y * 5200.) * sin((vRs.x + vRs.z) * 5200.)); diffuseColor.rgb = mix(mix(diffuseColor.rgb, soft, cl), mg.rgb * vec3(.92), mg.a); diffuseColor.rgb *= mix(1., mix(.06, .88, smoothstep(1.552, 1.462, vRs.y + (ns(vRs * 30.) - .5) * .006)), step(.5, vMg) * step(0., vRs.z)); }      // 두건 그늘이 눈에서 콧등·뺨으로 차츰 옅어진다
      { float st = ns(vec3(vRs.x * 42., vRs.y * 5., vRs.z * 42.)), n2 = ns(vRs * 26.), d = ${(CUT + .03).toFixed(3)} - vRs.y, r = length(vRs.xz - vec2(0., ${NZ.toFixed(3)}));
        gWet = smoothstep(0., .05, soak * (.09 + .30 * st * st) - d + (n2 - .5) * .05) * smoothstep(.30, .17, r + (n2 - .5) * .1) * step(.001, soak);
        for (int i = 0; i < 6; i++) { float R = wd[i].w; if (R < .001) continue; vec3 q = vRs - wd[i].xyz; float e = length(q) + (n2 - .5) * R * 1.1; gWet = max(gWet, smoothstep(R * 1.5, R * 1.05, e)); if (q.y < 0.) gWet = max(gWet, smoothstep(R * 1.0, R * .55, length(q.xz) + (st - .5) * R * 1.5) * smoothstep(-R * 6., -R * 2., q.y + (st - .5) * R * 3.)); gWet = max(gWet, step(e, R * .28) * 2.); }
        if (!gl_FrontFacing && gone > .5 && vHd > .3) gWet = 1.; vec3 bl = mix(vec3(.17, .006, .006), vec3(.055, .001, .002), n2); diffuseColor.rgb = mix(diffuseColor.rgb, bl * (gWet > 1.5 ? .12 : 1.), min(1., gWet) * .96); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (mg.a > .01) normal = mugBump(vRs, -vViewPosition, normal, faceDirection, mg.a * (1. - min(1., gWet)));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .22, min(1., gWet));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(.10, 1., min(1., gWet));');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'bandit' + kind;
}
function lump(r, a, seed) { const g = new THREE.IcosahedronGeometry(r, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / r, y = P.getY(i) / r, z = P.getZ(i) / r, n = 1 + a * (Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 2) + .5 * Math.sin(z * 6.3 + x * 5 + seed)); P.setXYZ(i, P.getX(i) * n, P.getY(i) * n, P.getZ(i) * n); } g.computeVertexNormals(); return g; }

/* C = { root, blood(p, dir, n), drip(p), smoke(p, size, col, life, op), sfx: { burst, plop } } */
export function goreRig(e, C) {
  const U = { gone: { value: 0 }, soak: { value: 0 }, wd: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) } }, G = { on: false, t: 0, U }, inv = {}; let body = null;
  e.traverse(o => { if (!o.isSkinnedMesh) return; const line = o.material.name === 'line'; if (line) o.castShadow = false; else { body = o; o.material.side = THREE.DoubleSide; const d = o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); patch(d, U, 'depth'); } patch(o.material, U, line ? 'line' : 'skin'); });
  body.skeleton.bones.forEach((b, i) => inv[b.name] = body.skeleton.boneInverses[i]); const head = e.B.Head;
  const fl = new THREE.MeshStandardMaterial({ color: 0x5e0708, roughness: .26 }), dk = new THREE.MeshStandardMaterial({ color: 0x250203, roughness: .22 }), bn = new THREE.MeshStandardMaterial({ color: 0xc4ab84, roughness: .5 });
  const st = G.stump = new THREE.Group(), add = (g, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = true; st.add(q); return q; };
  add(lump(.062, .16, 2), fl, 0, -.014, 0).scale.set(1.04, .55, 1.04); add(new THREE.CylinderGeometry(.015, .019, .062, 10), bn, 0, .026, -.018, -.16); add(new THREE.TorusGeometry(.017, .006, 8, 14), bn, 0, .034, -.021, PI / 2 - .16); add(new THREE.CylinderGeometry(.011, .012, .036, 10, 1, true), dk, .004, .022, .022, .2); dk.side = THREE.DoubleSide;
  for (const x of [-1, 1]) add(new THREE.CylinderGeometry(.005, .006, .04, 7), fl, x * .032, .022, .008, .1, -x * .35);
  for (let i = 0; i < 11; i++) { const q = i / 11 * PI * 2 + rnd(-.2, .2), k = rnd(.7, 1.5); add(lump(.015, .3, i * 3), i % 4 ? fl : dk, Math.cos(q) * .05, rnd(-.004, .016), Math.sin(q) * .05, Math.sin(q) * .5, -Math.cos(q) * .5).scale.set(.7, k, .7); }
  const M = new THREE.Matrix4().copy(inv.Head).multiply(new THREE.Matrix4().makeTranslation(0, CUT, NZ)); M.decompose(st.position, st.quaternion, st.scale); head.add(st); st.visible = false;

  /* 날아가는 조각: 이 적의 얼굴과 모자를 실제로 쪼갠 것 + 살점과 뼛조각 */
  const bits = [], P = body.geometry.attributes, n = P.position.count, part = {}, mat = new THREE.MeshStandardMaterial({ map: body.material.map, roughness: .7, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.13, .004, .005);'); }; mat.customProgramCacheKey = () => 'banditbit';
  for (let i = 0; i < n; i += 3) { if (P.aHead.getX(i) < .9 || P.aHead.getX(i + 1) < .9 || P.aHead.getX(i + 2) < .9) continue; let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.position.getX(i + k) / 3; y += P.position.getY(i + k) / 3; z += P.position.getZ(i + k) / 3; }
    const r = Math.hypot(x, z - .01), k = y > 1.655 || (y > 1.585 && r > .118) ? 'cap' : (x > .012 ? 'L' : 'R') + (z > .02 ? 'F' : 'B') + (y > 1.55 ? 'u' : 'd'); (part[k] = part[k] || []).push(i); }
  const mk = (m, r) => { m.visible = false; m.castShadow = true; C.root.add(m); bits.push({ m, r, v: V3(), w: V3(), rest: true, home: null }); return bits[bits.length - 1]; };
  for (const k in part) { const T = part[k], g = new THREE.BufferGeometry(), a = [], b = [], c = []; for (const i of T) for (let q = 0; q < 3; q++) { a.push(P.position.getX(i + q), P.position.getY(i + q), P.position.getZ(i + q)); b.push(P.normal.getX(i + q), P.normal.getY(i + q), P.normal.getZ(i + q)); c.push(P.uv.getX(i + q), P.uv.getY(i + q)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(c, 2)); g.computeBoundingBox(); const o = g.boundingBox.getCenter(V3()); g.translate(-o.x, -o.y, -o.z);
    const m = new THREE.Mesh(g, mat), it = mk(m, k === 'cap' ? .055 : .03); it.home = o; it.cap = k === 'cap'; if (!it.cap) { const f = new THREE.Mesh(lump(.034, .32, T.length), fl); f.position.copy(o).setY(o.y - 1.55).multiplyScalar(-.35); f.castShadow = true; m.add(f); } }
  const F = [lump(.026, .34, 1), lump(.018, .4, 5), lump(.032, .28, 9)], S = new THREE.SphereGeometry(.07, 10, 6, 0, 1.2, .7, .7); S.center(); const bs = bn.clone(); bs.side = THREE.DoubleSide;
  for (let i = 0; i < 8; i++) mk(new THREE.Mesh(i % 4 ? F[i % 3] : S, i % 4 ? (i % 3 ? fl : dk) : bs), .014);

  const _a = V3(), _d = V3(), _m = new THREE.Matrix4();
  G.burst = dir => {      // dir = 총알이 날아간 방향
    if (G.on) return; G.on = true; G.t = 0; G.sp = 0; U.gone.value = 1; st.visible = true; e.updateMatrixWorld(true); _m.multiplyMatrices(head.matrixWorld, inv.Head); const c = V3(0, 1.57, .01).applyMatrix4(_m);
    for (const m of e.marks) if (m.parent === head) m.visible = false;
    for (const b of bits) { const m = b.m; m.visible = true; b.rest = false; b.n = 0;
      if (b.home) { m.position.copy(b.home); _m.decompose(_a, m.quaternion, m.scale); m.position.applyMatrix4(_m); _d.copy(m.position).sub(c).normalize(); b.v.copy(_d).multiplyScalar(rnd(1.0, 2.3)).addScaledVector(dir, rnd(.8, 3.0)); b.v.y += rnd(.7, 2.2); if (b.cap) { b.v.copy(dir).multiplyScalar(1.5).add(_a.set(rnd(-.5, .5), 3.3, 0)); b.w.set(rnd(-9, -6), rnd(-3, 3), rnd(-3, 3)); } else b.w.set(rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)); }
      else { m.position.copy(c).add(_a.set(rnd(-.05, .05), rnd(-.05, .05), rnd(-.05, .05))); m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); m.scale.setScalar(rnd(.5, 1.05)); b.v.copy(dir).multiplyScalar(rnd(.2, 3.8)).add(_a.set(rnd(-1.8, 1.8), rnd(.5, 3.2), rnd(-1.8, 1.8))); b.w.set(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)); } }
    C.blood(c, _d.copy(dir).setY(.25), 22); C.blood(c, _d.set(0, .7, 0), 7); C.blood(c, _d.copy(dir).multiplyScalar(-.7).setY(.2), 4);
    for (let i = 0; i < 2; i++) C.smoke(_a.copy(c).add(_d.set(rnd(-.12, .12), rnd(-.08, .12), rnd(-.12, .12))).addScaledVector(dir, i * .07).clone(), rnd(.20, .32), 0x6a0506, rnd(.35, .55), .5); C.sfx.burst();
  };
  G.wound = (p, bone) => { const w = U.wd.value, i = G.wn = ((G.wn ?? -1) + 1) % 6; if (!inv[bone.name]) return; bone.updateWorldMatrix(true, false); _a.copy(p); bone.worldToLocal(_a).applyMatrix4(_m.copy(inv[bone.name]).invert()); w[i].set(_a.x, _a.y, _a.z, .018); };
  G.update = dt => {
    for (const w of U.wd.value) if (w.w > 0) w.w = Math.min(e.dead ? .055 : .035, w.w + dt * (e.dead ? .02 : .01));
    for (const b of bits) { if (b.rest) continue; const p = b.m.position; b.v.y -= 9.8 * dt; p.addScaledVector(b.v, dt); b.m.rotateOnAxis(_a.copy(b.w).normalize(), b.w.length() * dt); if (Math.random() < dt * 2.5) C.drip(p);
      if (p.y < b.r) { p.y = b.r; if (!b.n++ && b.home) C.sfx.plop(b.cap ? .5 : 1); b.v.y *= -.26; b.v.x *= .55; b.v.z *= .55; b.w.multiplyScalar(.45); if (b.v.lengthSq() < .05) b.rest = true; } }
    if (!G.on) return; const t = G.t += dt; U.soak.value = Math.min(1, t * .75);
    if (t < 1.5 && (G.sp -= dt) <= 0) { G.sp = .06; const k = (.35 + .65 * Math.max(0, Math.sin(t * 9.5)) ** 1.5) * (1 - t / 1.6); st.updateWorldMatrix(true, false); _a.set(0, .03, .01).applyMatrix4(st.matrixWorld); _d.set(0, 1, 0).transformDirection(st.matrixWorld).multiplyScalar(.6 * k); C.blood(_a, _d, k > .55 ? 2 : 1, .3); }
  };
  G.clear = () => { G.on = false; G.wn = -1; U.gone.value = 0; U.soak.value = 0; st.visible = false; for (const w of U.wd.value) w.w = 0; for (const b of bits) { b.m.visible = false; b.rest = true; } };
  const r0 = e.reset; e.reset = () => { r0(); G.clear(); }; return e.gore = G;
}
