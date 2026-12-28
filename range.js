// hedĕra — 마을 둘레의 먼 땅: 켜켜이 겹친 메사 능선과, 길 끝 너머로 이어지는 벌판
import * as THREE from 'three';
import { NOISE } from './vfx.js';

const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

/* 능선은 원통 한 장에 그린다. 능선 높이 = 넓은 물결 + 꼭대기가 평평한 메사 + 무너져 내린 비탈 */
export function makeRange({ root, sun, fog, sky, renderer }) {
  const R = 430, Y0 = -34, Y1 = 86, W = Math.min(8192, renderer.capabilities.maxTextureSize), H = 512;
  const TURN = 2.512;      // 길 끝에 메사가 고르게 놓이는 방향
  const RIDGE = `${NOISE}
      float ridge(vec2 d, float s, float f, out float cap){ vec3 q = vec3(d * f, s); float w = fbm(q * .9 + 3.), b = fbm(q * 1.7 + 11.), t = smoothstep(.50, .575, b); cap = t;
        return w * .42 + t * (.42 + .26 * vn(q * 1.1 + 5.)) + smoothstep(.40, .50, b) * .16 + (vn(q * 9.) - .5) * .05 * (1. - t * .6) + (vn(q * 31.) - .5) * .018; }`;
  // 모양은 한 번만 구워 둔다. 색 그림: rgb = 산빛, a = 먼지에 묻힌 정도 · 덮개 그림: r = 산이 있는 자리
  const bake = cover => { const rt = new THREE.WebGLRenderTarget(W, H, { type: cover ? THREE.UnsignedByteType : THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { sd: { value: sun } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform vec3 sd; const float A0 = ${TURN.toFixed(3)}; ${RIDGE} vec2 tw(vec2 d){ return vec2(d.x * cos(A0) - d.y * sin(A0), d.x * sin(A0) + d.y * cos(A0)); }
      void main(){ float an = u.x * 6.2831853, y = mix(${Y0}., ${Y1}., u.y), aa = .16; vec2 d = vec2(sin(an), cos(an)); vec4 o = vec4(0.); float cv = 0.;
        for (int i = 0; i < 3; i++) { float k = float(i), c, c2, H = mix(74., 26., k * .5), f = mix(2.1, 3.6, k * .5), s0 = k * 17. + 2., lo = mix(.52, 1., smoothstep(.25, .95, length(d - vec2(0., -1.)))), h = ridge(tw(d), s0, f, c) * H * lo - 3. - k * 2.; if (y > h + aa) continue;
          vec2 e = vec2(-d.y, d.x) * .012; float hr = ridge(tw(normalize(d + e)), s0, f, c2) * H * lo - 3. - k * 2., sl = clamp((hr - h) * .10, -1., 1.), v = clamp(y / max(h, 1.), 0., 1.);
          float gul = fbm(vec3(d * f * 26., y * .05 + k)), band = vn(vec3(y * .55 + gul * 1.6, k * 3., vn(vec3(d * 9., 1.)) * 2.)), cliff = c * smoothstep(.50, .62, v);
          vec3 al = mix(vec3(.42, .275, .18), vec3(.50, .32, .205), band) * mix(1., .78 + .34 * band, cliff); al = mix(al, vec3(.36, .27, .19), (1. - v) * .6);
          float side = dot(vec2(-d.y, d.x), sd.xz) * sl, li = .42 + .50 * clamp(side * 1.4 + .25, 0., 1.) + (gul - .5) * mix(.55, 1., cliff) - .20 * smoothstep(.62, .50, v) * smoothstep(.42, .50, v) * c;
          vec3 col = al * mix(vec3(.62, .58, .62), vec3(1.45, 1.15, .82), clamp(li, 0., 1.)); float z = clamp(mix(.70, .32, k * .5) + (1. - v) * .22 * (1. - k * .15), 0., 1.), a = smoothstep(h + aa, h - aa, y);
          z = mix(z, 1., smoothstep(5., -2., y)); o = mix(o, vec4(col * (1. - z), z), a); cv = max(cv, a); }
        gl_FragColor = ${cover ? 'vec4(cv)' : 'o'}; }` })), old = renderer.getRenderTarget(), c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q); renderer.setRenderTarget(rt); renderer.render(sc, c); renderer.setRenderTarget(old); q.geometry.dispose(); q.material.dispose(); return rt.texture; };
  const g = new THREE.CylinderGeometry(R, R, Y1 - Y0, 96, 1, true); g.translate(0, (Y0 + Y1) / 2, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { tc: { value: bake(0) }, tv: { value: bake(1) }, sd: { value: sun }, fc: { value: fog.color }, st: sky.st, fl: sky.fl },
    vertexShader: 'varying vec3 P; varying vec2 u; void main(){ P = position; u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 P; varying vec2 u; uniform sampler2D tc, tv; uniform vec3 sd, fc; uniform float st, fl;
      void main(){ float cv = texture2D(tv, u).r; if (cv < .004) discard; vec4 q = texture2D(tc, u) / max(cv, .05); vec2 d = normalize(P.xz); float s = max(dot(normalize(vec3(d.x, .10, d.y)), sd), 0.);
        vec3 hz = fc * (1. + .10 * (1. - st)) + vec3(.55, .36, .18) * pow(s, 7.) * .30 * (1. - st) + fl * vec3(.20, .25, .36);
        vec3 wet = dot(q.rgb, vec3(.3, .5, .2)) * vec3(.17, .21, .27); gl_FragColor = vec4(mix(q.rgb, wet, st) * (1. + fl * 5.) + hz * q.a, cv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.renderOrder = -8; m.frustumCulled = false; root.add(m);

  /* 길 끝 너머: 마른 덤불과 돌. 마을 앞뒤로 흩어진다 */
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), spots = (n, r0) => { const o = []; while (o.length < n) { const back = Math.random() < .62, x = rnd(-70, 70), z = back ? rnd(11, 90) : rnd(-150, 12); if (!back && Math.abs(x) < 24) continue; if (back && Math.hypot(x, z - 4) < r0) continue; o.push([x, z]); } return o; };
  const bush = () => { const v = [], c = []; for (let i = 0; i < 120; i++) { const a = rnd(6.283), e = rnd(.12, 1.35), l = rnd(.55, 1) * (.75 + .25 * Math.sin(e * 2)), dx = Math.cos(a) * Math.cos(e), dz = Math.sin(a) * Math.cos(e), dy = Math.sin(e), w = .012, k = .62 + rnd(.5); for (let j = 0; j < 3; j++) { const l0 = l * j / 3.2, l1 = l * (j + 1) / 3, s = (j ? .16 : 0), rx = rnd(-s, s), ry = rnd(-s, s) * .6, rz = rnd(-s, s); v.push(dx * l0 - dz * w, dy * l0, dz * l0 + dx * w, dx * l0 + dz * w, dy * l0, dz * l0 - dx * w, dx * l1 + rx, Math.max(.02, dy * l1 + ry), dz * l1 + rz); for (let q = 0; q < 3; q++) { const t = k * (.45 + .55 * (j + (q > 1 ? 1 : 0)) / 3); c.push(.40 * t, .34 * t, .20 * t); } } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? .9 : v[i] * .4), 3)); return b; };
  const rock = () => { const b = new THREE.IcosahedronGeometry(1, 2), p = b.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n = Math.sin(V.x * 3.1 + V.y * 2.3) * .12 + Math.sin(V.z * 4.7 - V.x * 2.2) * .10 + Math.sin(V.y * 7.1 + V.z * 5.3) * .05; V.multiplyScalar(1 + n); V.y = V.y * .62 + .18; p.setXYZ(i, V.x, V.y, V.z); } b.computeVertexNormals(); return b; };
  const put = (geo, mat, list, sz) => { const I = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, z], i) => { const s = sz(); I.setMatrixAt(i, M4.compose(V.set(x, 0, z), Q.setFromAxisAngle(U, rnd(6.283)), S.set(s * rnd(.85, 1.2), s * rnd(.8, 1.1), s * rnd(.85, 1.2)))); }); I.castShadow = true; I.receiveShadow = true; I.frustumCulled = false; root.add(I); return I; };
  put(bush(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), spots(150, 13), () => rnd(.35, .95));
  put(rock(), new THREE.MeshStandardMaterial({ color: 0x8a6b4e, roughness: 1 }), spots(110, 11), () => rnd() < .12 ? rnd(.5, 1.3) : rnd(.08, .34));
  return m;
}
