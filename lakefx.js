/* 호숫가 결투의 이펙트: 플레이어를 움켜쥐는 손아귀 · 이페리아가 걸어 나오는 푸른 불길 · 이페림논을 묶는 사슬 */
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, UP = V3(0, 1, 0);
const NOISE = `float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); } float fb(vec3 p){ return n3(p) * .55 + n3(p * 2.1 + 7.) * .29 + n3(p * 4.3 + 3.) * .16; }`;

/* ---------- 손아귀: 악마의 손과 같은 뼈대에, 안이 비치는 푸른 녹색 혼령의 살 ----------
   k = 드러난 정도 · curl = 움켜쥔 정도 · die = 흩어짐. 손가락 +Y, 손바닥 +Z 로 맞춰 둔다 */
export function makeClaws(root, src) {
  const U = { t: { value: 0 }, k: { value: 0 }, die: { value: 0 } }, hands = [];
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.FrontSide, uniforms: U,
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vP, vN, vM; uniform float die, t; void main(){
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 w = modelMatrix * vec4(transformed, 1.); vN = normalize(mat3(modelMatrix) * objectNormal); w.xyz += vN * die * .10; w.y += die * die * .35; vP = w.xyz; vM = position; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP, vN, vM; uniform float t, k, die; ${NOISE}
      void main(){ vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float f = 1. - abs(dot(N, V)), n = fb(vec3(vP * 7. - vec3(0., t * .9, 0.))), vein = pow(smoothstep(.055, .0, abs(fb(vP * 6. + vec3(0., -t * .25, 2.)) - .5)), 1.5);
        float di = n3(vP * 11. + 4.) * .9 + .12; if (di < die) discard;
        vec3 deep = vec3(.0015, .010, .007), mid = vec3(.006, .075, .042), hot = vec3(.45, 1.7, .85); float lit = max(0., dot(N, normalize(vec3(-.3, .8, .2)))); vec3 c = mix(deep, mid, pow(f, 1.8) * .9 + n * .35) * (.7 + lit) + vec3(.05, .75, .34) * pow(f, 4.5) * .62 + vec3(.10, 1.0, .42) * vein * (.30 + .25 * sin(t * 5. + vP.y * 9.)); c += hot * smoothstep(.16, .0, di - die) * step(.001, die) * 1.4;
        float a = clamp(.84 + n * .12 + vein * .2, 0., 1.) * k; gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  for (const side of [1, -1]) {
    const g = new THREE.Group(), w = skClone(src), B = {}, m = new THREE.Group(); w.position.set(0, 0, 0); w.quaternion.identity(); w.scale.setScalar(1); m.add(w); g.add(m); w.traverse(o => { if (/^D_/.test(o.name)) { B[o.name.slice(2)] = o; o.rotation.set(0, 0, 0); } if (o.isMesh) { o.frustumCulled = false; if (/eye/i.test(o.name + ' ' + (o.material && o.material.name))) o.visible = false; o.material = mat; o.renderOrder = 40; o.castShadow = o.receiveShadow = false; o.layers.set(1); } });
    g.updateMatrixWorld(true); const p = n => B[n].getWorldPosition(V3()), wrist = V3(-1, -.2, 0), tip = p('Middle3'), f = tip.clone().sub(wrist), L = f.length(); f.normalize(); const v = p('Index1').sub(p('Pinky1')), n = V3().crossVectors(v, f).normalize(); v.crossVectors(f, n).normalize();
    // 어느 쪽이 손바닥인지: 손가락을 굽혀 보고 끝이 가는 쪽
    B.Middle1.rotation.z = -1; g.updateMatrixWorld(true); if (p('Middle3').sub(tip).dot(n) < 0) { n.negate(); v.negate(); } B.Middle1.rotation.z = 0;
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v, f, n)).invert(), mir = new THREE.Group(); w.position.copy(wrist).negate().applyQuaternion(q); w.quaternion.copy(q); m.scale.setScalar(1 / L); mir.add(m); g.add(mir); mir.scale.x = side; g.visible = false; root.add(g); hands.push({ g, B, side });
  }
  mat.side = THREE.DoubleSide;
  const M = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3(); let T = 0;
  return { hands, U,
    pose(i, at, fd, pn, size, curl) { const h = hands[i]; Y.copy(fd).normalize(); Z.copy(pn).addScaledVector(Y, -pn.dot(Y)).normalize(); X.crossVectors(Y, Z); h.g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); h.g.position.copy(at); h.g.scale.setScalar(size);
      for (const [n, d] of [['Index', 0], ['Middle', .1], ['Ring', .2], ['Pinky', .3]]) for (const [j, a] of [[1, .75], [2, 1.05], [3, .8]]) if (h.B[n + j]) h.B[n + j].rotation.z = -a * clamp(curl * (1.12 - d * .3), -.25, 1.3) + .05 * Math.sin(T * 3 + j + d * 20); for (const [j, a] of [[1, .35], [2, .55], [3, .5]]) if (h.B['Thumb' + j]) h.B['Thumb' + j].rotation.z = a * curl; },
    show(on) { for (const h of hands) h.g.visible = on; }, step(dt) { T += dt; U.t.value = T; } };
}

/* ---------- 푸른 불길: 바닥에서 솟아 둥글게 타오르고, 앞쪽이 갈라져 길을 연다 ---------- */
export function makeBlueFire(root) {
  const N = 46, P = [], I = [], A = [], C = []; for (let i = 0; i < N; i++) { const ring = i < 30, an = i / 30 * Math.PI * 2 + (i % 3) * .07, r = ring ? .92 + (i % 4) * .07 : Math.sqrt(Math.random()) * .75, a2 = ring ? an : Math.random() * 6.28, s = Math.random(), b = i * 4; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x, y, 0); A.push(a2, r, s, ring ? 1 : .62); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const U = { t: { value: 0 }, k: { value: 0 }, open: { value: 0 }, R: { value: 1.05 }, H: { value: 2.7 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 a; uniform float t, k, open, R, H; varying vec3 q; varying float al; void main(){ float gap = 1. - open * smoothstep(-.1, .75, -cos(a.x)) * step(.8, a.w); float h = H * a.w * (.55 + .75 * a.z) * k * mix(.22, 1., gap), wd = .34 + .20 * a.z;
      vec3 c = vec3(cos(a.x) * a.y * R, 0., sin(a.x) * a.y * R * .9); vec4 v = modelViewMatrix * vec4(c + vec3(0., position.y * h, 0.), 1.); v.x += position.x * wd; q = vec3(position.x, position.y, a.z * 37.); al = smoothstep(0., .12, k) * (.55 + .45 * gap); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec3 q; varying float al; uniform float t; ${NOISE}
      void main(){ float y = q.y, s = q.z; vec2 p = vec2(q.x, y); float w1 = fb(vec3(p.x * 1.7 + s, y * 1.9 - t * 1.9, s + t * .3)) - .5; p.x += w1 * 1.15 * (.15 + y); float n = fb(vec3(p.x * 2.6 + s, y * 2.2 - t * 2.9, s * 1.7)); float body = 1. - abs(p.x) / (.80 * pow(1. - y, .62) * smoothstep(-.10, .13, y) + .015); float d = body * 1.05 + (n - .55) * 1.35 - y * .28; float a = smoothstep(.0, .34, d); if (a < .01) discard; float core = smoothstep(.50, 1.25, d + (.28 - y) * .45);
        vec3 c = mix(vec3(.003, .018, .30), vec3(.010, .13, 1.05), smoothstep(.0, .55, d)); c = mix(c, vec3(.16, .74, 1.9), core * .72); a *= al * smoothstep(0., .05, y); gl_FragColor = vec4(c * a, a * mix(.72, .50, core));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 42; m.layers.set(1); m.visible = false; root.add(m);
  // 바닥에 번지는 빛 + 떠오르는 불티
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 q; uniform float t, k; ${NOISE} void main(){ float r = length(q) / 3.2, g = pow(max(1. - r, 0.), 2.2) * (.75 + .5 * n3(vec3(q * 1.4, t * 3.))); gl_FragColor = vec4(vec3(.04, .22, .95) * g * k * .8, 1.); }` })); fl.rotation.x = -Math.PI / 2; fl.position.y = .015; fl.layers.set(1); fl.renderOrder = 38; m.add(fl);
  const EN = 260, EP = new Float32Array(EN * 3), ER = new Float32Array(EN * 4); for (let i = 0; i < EN; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 1.2; EP.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3); ER.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(EP, 3)); eg.setAttribute('r', new THREE.BufferAttribute(ER, 4)); U.px = { value: 900 };
  const em = new THREE.Points(eg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 r; uniform float t, k, px; varying float al; void main(){ float u = fract(t * (.22 + r.x * .30) + r.y); vec3 p = position; p.y += u * (1.6 + r.z * 2.4); p.x += .30 * sin(u * 5. + r.w * 6.3); p.z += .30 * cos(u * 4. + r.x * 6.3); al = k * smoothstep(0., .1, u) * (1. - u); vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = px * (.012 + .018 * r.z) / -v.z; }`, fragmentShader: 'varying float al; void main(){ float d = length(gl_PointCoord - .5) * 2.; float g = pow(max(1. - d, 0.), 2.); gl_FragColor = vec4(vec3(.35, .85, 2.2) * g * al * 1.5, 1.); }' })); em.frustumCulled = false; em.layers.set(1); em.renderOrder = 43; m.add(em);
  const L = new THREE.PointLight(0x4a8cff, 0, 9, 1.6); L.position.y = 1.1; m.add(L); let T = 0;
  return { m, U, set(x, y, z, k, open = 0) { m.visible = k > .002; m.position.set(x, y, z); U.k.value = k; U.open.value = open; L.intensity = 16 * k * (.85 + .15 * Math.sin(T * 17) * Math.sin(T * 7.3)); }, step(dt, px) { T += dt; U.t.value = T; if (px) U.px.value = px; }, off() { m.visible = false; L.intensity = 0; } };
}

/* ---------- 사슬: 바닥에서 솟구쳐 몸을 감고 팽팽히 당긴다 ---------- */
export function makeChains(root, N = 900) {
  const geo = new THREE.TorusGeometry(.040, .0135, 7, 14); geo.scale(1.5, .92, 1); const mat = new THREE.MeshStandardMaterial({ color: 0x54585f, metalness: .55, roughness: .38, emissive: 0x2a78ff, emissiveIntensity: 0 }), IM = new THREE.InstancedMesh(geo, mat, N); IM.frustumCulled = false; IM.visible = false; root.add(IM);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(1, 1, 1), u = V3(), v = V3(), w = V3(), p = V3(), q = V3(), a = V3(), b = V3(), mid = V3(); let n = 0;
  const link = (at, tan, nor, odd) => { if (n >= N) return; u.copy(tan).normalize(); v.copy(nor).addScaledVector(u, -nor.dot(u)); if (v.lengthSq() < 1e-6) v.set(1, 0, 0); v.normalize(); if (odd) v.applyAxisAngle(u, Math.PI / 2); w.crossVectors(v, u); IM.setMatrixAt(n++, M.compose(at, Q.setFromRotationMatrix(M.makeBasis(u, w, v)), S)); };
  return { IM, mat, begin() { n = 0; },
    /* A → B 로 k 만큼 뻗은 줄. bow = 휘는 방향과 크기, wave = 출렁임 */
    line(A, B, k, bow, wave = 0, t = 0) { if (k <= .01) return; mid.copy(A).add(B).multiplyScalar(.5).add(bow); const at = (s, o) => { const i = 1 - s; return o.copy(A).multiplyScalar(i * i).addScaledVector(mid, 2 * i * s).addScaledVector(B, s * s).add(p.set(Math.sin(s * 15 - t * 22) * wave, Math.cos(s * 12 - t * 19) * wave * .6, Math.sin(s * 11 + t * 21) * wave).multiplyScalar(s * (1 - s) * 4)); }; const L = A.distanceTo(B) + bow.length() * .8, c = Math.ceil(L / .088); for (let i = 0; i < c; i++) { const s = i / c; if (s > k) break; at(s, a); at(Math.min(1, s + .012), b); link(a, q.copy(b).sub(a), UP, i % 2); } },
    /* 축 ax 둘레를 도는 고리. k = 감긴 정도 */
    wrap(C, ax, r1, r2, tilt, ph, k, c) { const f = new THREE.Quaternion().setFromUnitVectors(UP, ax.clone().normalize()), P = (x, o) => o.set(Math.cos(x) * r1, Math.sin(x + ph) * tilt, Math.sin(x) * r2).applyQuaternion(f).add(C); for (let j = 0; j < c * k; j++) { const x = j / c * Math.PI * 2 + ph; P(x, a); P(x + .08, b); link(a, b.sub(a), q.copy(a).sub(C), j % 2); } },
    end(glow) { IM.count = n; IM.instanceMatrix.needsUpdate = true; IM.visible = n > 0; mat.emissiveIntensity = glow; }, off() { IM.visible = false; } };
}
