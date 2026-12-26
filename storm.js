// hedĕra — 얼굴 없는 외투의 마지막 페이즈: 비. 하늘·빛·젖은 땅·빗줄기·번개·빗소리와 천둥을 한곳에서 다룬다
import * as THREE from 'three';
import { VT } from './vfx.js';
import { WETR } from './town.js';

const rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

/* 빗줄기: 카메라 둘레의 상자 안에서 끝없이 되풀이된다. 멀어도 한 픽셀보다 가늘어지지 않게 하고, 그만큼 옅게 그린다 */
function streaks(U, n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = Math.random(); a[i * 4 + 1] = Math.random(); a[i * 4 + 2] = Math.random() ** 1.5; a[i * 4 + 3] = Math.random(); } g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec4 a; uniform float t, amt, fl, ph; uniform vec3 eye, dir; varying float k; varying vec2 u;
    void main(){ u = position.xy; vec3 B = vec3(11., 9., 34.); float v = mix(.85, 1.2, a.w); vec3 fall = vec3(.10, -1., .05) * v;
      vec3 c = vec3(eye.x, 4.4, eye.z) + dir * 14.; vec3 p = a.xyz * B + fall * t * 11.; p = c + mod(p - c + B * .5, B) - B * .5;
      vec3 q = p - fall * position.y * mix(.30, .62, a.w); vec4 v0 = viewMatrix * vec4(p, 1.), v1 = viewMatrix * vec4(p - fall, 1.), mv = viewMatrix * vec4(q, 1.);
      vec2 d = normalize(v1.xy / max(.1, -v1.z) - v0.xy / max(.1, -v0.z) + 1e-5); float px = -mv.z / (ph * projectionMatrix[1][1] * .5), w = .0021, W = max(w, px * .62);
      mv.xy += vec2(-d.y, d.x) * position.x * W; k = step(a.w, amt) * (w / W) * smoothstep(.45, 1.6, -mv.z) * smoothstep(34., 20., -mv.z) * step(.0, p.y); k = max(k, 0.) * mix(1., 2.4, fl); gl_Position = projectionMatrix * mv; if (k < .002) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying float k; varying vec2 u; uniform float fl; void main(){ float e = (1. - u.x * u.x) * smoothstep(0., .25, u.y) * smoothstep(1., .45, u.y); gl_FragColor = vec4(mix(vec3(.50, .57, .68), vec3(1.1, 1.25, 1.5), fl), min(.62, k * e * .85));${END}` }));
  m.frustumCulled = false; m.renderOrder = 30; return m;
}
/* 땅에 부딪혀 퍼지는 물결과 튀는 물방울 */
function splashes(U, n) {
  const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (const s of [0, 1]) { const b = P.length / 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(x, y, 0, s); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.filter((_, i) => i % 4 < 3), 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(P.filter((_, i) => i % 4 === 3), 1)); g.setIndex(I);
  const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); for (let i = 0; i < n; i++) a[i * 4 + 2] = a[i * 4 + 2] ** 2; g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec4 a; attribute float s; uniform float t, amt, fl; uniform vec3 eye, dir; varying vec2 u; varying float q, k, z;
    float h(float x){ return fract(sin(x * 127.1) * 43758.5453); }
    void main(){ u = position.xy; z = s; float T = t * mix(2.2, 3.4, a.w) + a.w * 17., i = floor(T); q = fract(T); vec3 B = vec3(11., 0., 32.); vec2 r = vec2(h(i * 1.7 + a.x * 91.), h(i * 2.3 + a.y * 53.)); r.y = r.y * r.y;
      vec3 c = vec3(eye.x + dir.x * 9. + (r.x - .5) * B.x, .022, eye.z + (dir.z < 0. ? -1. : 1.) * (r.y * B.z - 1.2)); float R = mix(.025, .075, a.z) * (.25 + q); vec4 mv;
      if (s < .5) mv = viewMatrix * vec4(c + vec3(position.x, 0., position.y) * R, 1.); else { mv = viewMatrix * vec4(c + vec3(0., .045 * mix(.6, 1.5, a.z) * sin(min(1., q * 1.7) * 3.1416), 0.), 1.); mv.xy += position.xy * vec2(.026, .034) * mix(.7, 1.4, a.z); }
      k = step(a.w, amt) * (1. - q) * smoothstep(30., 10., -mv.z) * mix(1., 2.6, fl); gl_Position = projectionMatrix * mv; if (k < .003) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec2 u; varying float q, k, z; uniform float fl; void main(){ float r = length(u), e; if (z < .5) e = smoothstep(.62, .84, r) * smoothstep(1., .88, r) * .30; else { float an = atan(u.x, u.y + .9), dr = pow(abs(sin(an * 4. + z)), 14.); e = smoothstep(.95, .1, r) * dr * smoothstep(.5, .1, q) * .55; }
      gl_FragColor = vec4(mix(vec3(.46, .53, .63), vec3(1.2, 1.35, 1.6), fl), e * k * .8);${END}` }));
  m.frustumCulled = false; m.renderOrder = 12; return m;
}
/* 번개 줄기: 꺾이며 갈라지는 띠 */
function boltMesh() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 4 * 260), 3)); g.setAttribute('e', new THREE.BufferAttribute(new Float32Array(4 * 260), 1));
  const ix = []; for (let i = 0; i < 260; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'attribute float e; varying float v; void main(){ v = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying float v; uniform float a; void main(){ float c = 1. - abs(v); gl_FragColor = vec4(vec3(2.6, 3.1, 4.6) * (pow(c, 1.2) + smoothstep(.45, .8, c) * 2.), a);${END}` }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = -5;
  m.make = (x0, z) => { const p = g.attributes.position.array, e = g.attributes.e.array; p.fill(0); let n = 0;
    const seg = (ax, ay, bx, by, w) => { if (n >= 260) return; const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; [[ax - nx, ay - ny, -1], [ax + nx, ay + ny, 1], [bx + nx, by + ny, 1], [bx - nx, by - ny, -1]].forEach((q, i) => { p.set([q[0], q[1], z], (n * 4 + i) * 3); e[n * 4 + i] = q[2]; }); n++; };
    const run = (x, y, y1, lean, w, dep) => { while (y > y1) { const ny = y - rnd(2.5, 8), nx = x + rnd(-5.5, 5.5) + lean; seg(x, y, nx, ny, w); if (dep && Math.random() < .17) run(nx, ny, ny - rnd(18, 48), rnd(1.5, 4) * (Math.random() < .5 ? -1 : 1), w * .45, 0); x = nx; y = ny; } }; run(x0, 175, 0, rnd(-.8, .8), 1.05, 1);
    g.setDrawRange(0, n * 6); g.attributes.position.needsUpdate = g.attributes.e.needsUpdate = true; };
  return m;
}

export function makeStorm(X) {
  const U = { t: { value: 0 }, amt: { value: 0 }, fl: { value: 0 }, ph: { value: 1080 }, eye: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3(0, 0, -1) } };
  const rain = streaks(U, 7000), spl = splashes(U, 2600), bolt = boltMesh(); rain.visible = spl.visible = false; X.root.add(rain, spl, bolt);
  const S = { on: false, k: 0, to: 0, rain: 0, rainTo: 0, fl: 0, ft: 9, near: 1, next: 5, seen: false, calm: false }, C = (h) => new THREE.Color(h); let keep = null, A = null;
  const D = { fog: C(0x252b34), sun: C(0xa9c0ff), sky: C(0x7d8ca6), gnd: C(0x34343a), key: C(0xbccbe6) };
  const pulse = t => t < .05 ? 1 : t < .10 ? .15 : t < .16 ? .85 : t < .21 ? .25 : .55 * Math.exp(-(t - .21) * 6);

  /* 소리 */
  function audio() {
    const ac = X.AC(); if (!ac) return null; if (A) return A; const mk = (sec, fn) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); fn(d, ac.sampleRate); return b; };
    A = { hiss: mk(4, d => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .015 ? 1 : .4); }), rum: mk(5, (d, r) => { let l = 0, e = 1, to = 1; for (let i = 0; i < d.length; i++) { if (i % (r / 14 | 0) === 0) to = rnd(.25, 1.1); e += (to - e) * .0007; l += (Math.random() * 2 - 1 - l) * .045; d[i] = l * e * 5.5 * Math.pow(1 - i / d.length, 1.5); } }) };
    A.g = ac.createGain(); A.g.gain.value = 0; A.lp = ac.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.frequency.value = 7000; A.g.connect(X.master()); A.lp.connect(A.g);
    for (const [f, q, v, rt] of [[2700, .4, .85, 1], [620, .6, .8, .62]]) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = A.hiss; s.loop = true; s.playbackRate.value = rt; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b); b.connect(g); g.connect(A.lp); s.start(); }
    A.tg = ac.createGain(); A.tg.gain.value = 1; A.tg.connect(X.master()); return A;
  }
  S.thunder = (v = 1, near = true, wait = 0) => {      // near = 바로 머리 위에서 쩍 갈라지는 소리
    const a = audio(); if (!a) return; const ac = X.AC(), t = ac.currentTime + wait; a.tg.gain.cancelScheduledValues(ac.currentTime); a.tg.gain.setValueAtTime(1, ac.currentTime);
    const pl = (buf, at, off, dur, vol, type, f0, f1, rate = 1) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; f.type = type; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + .006); g.gain.exponentialRampToValueAtTime(.0008, at + dur); s.connect(f); f.connect(g); g.connect(a.tg); s.start(at, off); s.stop(at + dur + .05); };
    if (near) for (let i = 0, q = 0; i < 6; i++) { pl(a.hiss, t + q, rnd(0, 3), rnd(.06, .16), v * rnd(.7, 1.3), 'highpass', 900, 380); q += rnd(.015, .07); }
    pl(a.rum, t + (near ? .05 : 0), 0, near ? 3.4 : 4.4, v * (near ? 1.5 : .9), 'lowpass', near ? 900 : 260, 70, rnd(.85, 1.1));
  };
  S.hush = () => { if (A) { const t = X.AC().currentTime; A.tg.gain.cancelScheduledValues(t); A.tg.gain.setTargetAtTime(.06, t, .02); } };      // 천둥이 종소리를 덮지 않게
  S.muffle = k => { if (A && S.mf !== k) { S.mf = k; A.lp.frequency.setTargetAtTime(k ? 900 : 7000, X.AC().currentTime, .15); } };      // 눈을 가리고 귀를 기울이면 빗소리가 멀어진다

  /* 번개 */
  S.strike = (v = 1, wait = .12, o = {}) => { S.ft = 0; S.near = v; if (o.bolt !== false) bolt.make(o.x ?? rnd(-46, 46), -250); bolt.show = o.bolt !== false; S.thunder(v, v > .7, wait); };

  S.start = () => { if (S.on) return; S.on = true; const { sun, hemi, fog, key } = X; S.k = S.rain = 0; S.next = 6; S.ft = 9; audio();
    keep = { sun: sun.intensity, sc: sun.color.clone(), h: hemi.intensity, hc: hemi.color.clone(), hg: hemi.groundColor.clone(), f: fog.color.clone(), n: fog.near, r: fog.far, kc: key[0].color.clone(), op: X.fade.map(m => m.opacity) }; };
  S.off = () => { if (!S.on) return; S.on = false; S.k = S.to = S.rain = S.rainTo = 0; apply(0); rain.visible = spl.visible = bolt.visible = false; if (A) { A.g.gain.cancelScheduledValues(0); A.g.gain.setTargetAtTime(0, X.AC().currentTime, .25); } S.muffle(0); keep = null; };
  function apply(f) { const k = S.k, { sun, hemi, fog, key } = X, q = keep; if (!q) return; WETR.k.value = clamp(k * 1.25 - .25, 0, 1); WETR.fl.value = f; X.sky.st.value = k; X.sky.fl.value = f;
    sun.intensity = lerp(q.sun, .55, k) + f * 8.5; sun.color.copy(q.sc).lerp(D.sun, k); hemi.intensity = lerp(q.h, .95, k) + f * 1.7; hemi.color.copy(q.hc).lerp(D.sky, k); hemi.groundColor.copy(q.hg).lerp(D.gnd, k); fog.color.copy(q.f).lerp(D.fog, k); if (f > 0) fog.color.lerp(D.key, f * .30); fog.near = lerp(q.n, 14, k); fog.far = lerp(q.r, 150, k);
    key.forEach((l, i) => { l.intensity = l.userData.i * lerp(1, [.30, 1.5, .25][i], k); }); key[0].color.copy(q.kc).lerp(D.key, k); X.fade.forEach((m, i) => { m.opacity = q.op[i] * (1 - k); }); }
  S.step = (dt, rdt, cam, h) => { if (!S.on) return; S.k += clamp(S.to - S.k, -rdt * .8, rdt * .8); S.rain += clamp(S.rainTo - S.rain, -rdt * 1.6, rdt * 1.6); S.ft += rdt; const f = S.ft < 1.2 ? pulse(S.ft) * S.near : 0; S.fl = f; apply(f);
    U.t.value = (U.t.value + dt) % 600; U.amt.value = S.rain; U.fl.value = f; U.ph.value = h; U.eye.value.copy(cam.position); cam.getWorldDirection(U.dir.value); U.dir.value.y = 0; if (U.dir.value.lengthSq() < .05) U.dir.value.set(0, 0, -1); U.dir.value.normalize();
    rain.visible = spl.visible = S.rain > .005; bolt.visible = bolt.show && f > .12; bolt.material.uniforms.a.value = Math.min(1, f * 1.3);
    if (A) { const w = S.rain * .30 * (S.mf ? .55 : 1); if (Math.abs((S.gv || 0) - w) > .004) { S.gv = w; A.g.gain.setTargetAtTime(w, X.AC().currentTime, .12); } }
    if (S.calm) { S.next -= rdt; if (S.next < 0) { S.next = rnd(5, 9); S.strike(rnd(.35, .6), rnd(.5, 1.1)); } } };
  S.warm = v => { rain.visible = spl.visible = bolt.visible = v; if (v) bolt.make(0, -250); };
  return S;
}
