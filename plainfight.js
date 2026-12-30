/* 들판의 싸움 — 먼저 덤비는 이는 없다. 첫 총성에 웅얼거림이 끊기고, 모두가 고개를 돌린다.
   엄폐보다 파고드는 쪽이 유리하다: 가까이서 쓰러뜨리면 체력과 총알이 돌아온다 */
import * as THREE from 'three';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = Math.PI, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + (b - a) * Math.random(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const MAG = 9, HPM = 100, RELOAD = 1.62, HUSH = 2.05, CLOSE = 5.2, SPD = 1.5, DMG = { cut: 12, shot: 10, slam: 32 }, FANR = 27, FANG = .115, FANCD = 15, NEED = 7, SGT = 10, HALF = .5, DEEP = 1.0;      // 산탄: 일곱을 쓰러뜨리면 10초. 폭 1m · 관통 1m

export function makePlainFight(C, P) {
  const { cam, roam, keys, $: S } = C, { M, COL, ME, ground } = P, AC = C.AC, G = { st: 'off', on: false, t: 0, hp: HPM, ammo: MAG, rl: -1, cool: 0, want: 'walk', hand: -1, hearts: 0, K: {}, mv: 0, stp: 0, shake: 0, eye: 1.66, kills: 0, V: { probe: (x, y, z, c) => c.setRGB(.55, .55, .55) }, beat: () => 1, heartGeo: C.heartGeo };
  const a = V3(), b = V3(), c = V3(), d = V3(), e_ = V3(), B = [], TR = []; let fan = null, mk = 0, look = 0, wait = 0, hu = 0, roll = 0, dashT = 0, dashS = 0, inv = 0, quiet = 0, tip = 0, used = 0;

  /* ---------- 소리 ---------- */
  const pan = (x, z, k = 1) => { const A = AC(), p = A.createStereoPanner(), g = A.createGain(), D = Math.hypot(x - roam.x, z - roam.z), y = Math.atan2(-(x - roam.x), -(z - roam.z)) - roam.yaw; p.pan.value = clamp(-Math.sin(y) * .8, -1, 1); g.gain.value = k / (1 + D * .10); g.connect(p); p.connect(C.master()); return g; };
  let nb; const nbuf = () => { if (!nb) { const A = AC(); nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const q = nb.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; } return nb; };
  const hiss = (o, t, L, f0, f1, v, q = 1, ty = 'bandpass') => { const A = AC(), s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = nbuf(); f.type = ty; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + L); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.02, L * .2)); g.gain.exponentialRampToValueAtTime(.0005, t + L); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + L + .05); };
  const tone = (o, t, f0, f1, L, v, ty = 'sine') => { const A = AC(), s = A.createOscillator(), g = A.createGain(); s.type = ty; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + L); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0006, t + L); s.connect(g); g.connect(o); s.start(t); s.stop(t + L + .02); };
  const snd = {
    thud(x, z, v) { if (!AC()) return; const t = AC().currentTime, o = pan(x, z, Math.min(1.3, v)); tone(o, t, 105, 38, .22, .8); hiss(o, t, .20, 900, 180, .7, .6); },
    flap(x, z) { if (!AC()) return; const t = AC().currentTime, o = pan(x, z); for (let i = 0; i < 4; i++) hiss(o, t + i * rnd(.06, .10), .10, rnd(700, 1100), 300, .34 / (1 + i * .5), .8); },
    draw(m) { if (!AC()) return; const t = AC().currentTime, o = pan(m.x, m.z, 1.5); hiss(o, t, .03, 5200, 2600, .8, 2); hiss(o, t + .09, .04, 3200, 1400, .9, 2); },
    shot(m) { if (!AC()) return; const t = AC().currentTime, o = pan(m.x, m.z, 1.7); hiss(o, t, .05, 5000, 900, 1.2, .4); hiss(o, t + .01, .42, 900, 130, .9, .5, 'lowpass'); tone(o, t, 170, 44, .16, .8); },
    blade(m) { if (!AC()) return; const t = AC().currentTime, o = pan(m.x, m.z, 1.4); hiss(o, t, .22, 5200, 7800, .32, 5); tone(o, t, 3400, 4300, .20, .05, 'triangle'); },
    swish(m) { if (!AC()) return; const t = AC().currentTime; hiss(pan(m.x, m.z, 1.2), t, .16, 1200, 3800, .6, 1.2); },
    zip(x, z) { if (!AC()) return; const t = AC().currentTime; hiss(pan(x, z), t, .13, 5200, 1400, .55, 5); },
    slam(m) { if (!AC()) return; const t = AC().currentTime, o = pan(m.x, m.z, 2.2); tone(o, t, 80, 26, .55, 1.3); hiss(o, t, .45, 1400, 120, 1.1, .4); },
    grunt(m, f = 1) { if (!AC()) return; const A = AC(), t = A.currentTime, o = pan(m.x, m.z, 1.1), k = m.big ? .62 : rnd(.9, 1.25), L = rnd(.16, .30) * f, s = A.createOscillator(), g = A.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(150 * k, t); s.frequency.exponentialRampToValueAtTime(82 * k, t + L); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.34, t + .02); g.gain.exponentialRampToValueAtTime(.0005, t + L); for (const [q, v] of [[640, 1], [1080, .6]]) { const x = A.createBiquadFilter(); x.type = 'bandpass'; x.frequency.value = q * (.9 + k * .1); x.Q.value = 6; const w = A.createGain(); w.gain.value = v * 2; s.connect(x); x.connect(w); w.connect(g); } g.connect(o); s.start(t); s.stop(t + L + .02); },
    steps(n, x, z) { if (!AC()) return; const t = AC().currentTime, o = pan(x, z, 1); for (let i = 0; i < n; i++) hiss(o, t + rnd(.10), .09, rnd(420, 800), 150, .30, .7); },
    load() { if (!AC()) return; const t = AC().currentTime, o = C.master(); hiss(o, t + .02, .03, 5200, 2600, .20, 2); hiss(o, t + .09, .03, 4300, 2200, .20, 2); },
  };

  /* ---------- 맞았나 ---------- */
  /* 몸의 세 마디(발·허리·머리)를 지금 자세 그대로 */
  function joints(m) { if (m.boss) { const c = G.K.W.core, q = [c.x, c.y, c.z, 2]; return [q, q, q]; } if (m.p) return [[m.p[0], m.p[1], m.p[2], .22], [m.p[3], m.p[4], m.p[5], .26], [m.p[6], m.p[7], m.p[8], .19]].map(q => [q[0], q[1], q[2], q[3] * m.s]); const s = m.s, sy = Math.sin(m.yaw), cy = Math.cos(m.yaw), at = (y, f, r) => [m.x + m.lx * y * s + sy * f * s, m.y - (m.sink || 0) + y * s, m.z + m.lz * y * s + cy * f * s, r * s]; if (m.k === 'bow') return [at(.18, -.5, .30), at(.28, -.1, .30), at(.20, .42, .20)]; if (m.k === 'kneel') return [at(.15, -.1, .34), at(.62, 0, .28), at(1.10, .1 + (m.c || 0) * .45, .18)]; const f = m.k === 'rush' ? .22 : m.k === 'cut' || m.k === 'slam' ? .34 : .06; return [at(.22, 0, .30), at(1.0, f * .4, .25), at(1.57 - f * .1, f, .185)]; }
  function rayM(o, r, m, pad) {      // 광선과 두 마디 캡슐. 돌려주는 값 = 거리와 맞은 높이(0 발 … 1 머리)
    const J = joints(m); let best = 1e9, at = 0; for (let i = 0; i < 2; i++) for (let k = i ? 1 : 0; k <= 5; k++) { const u = k / 5, A = J[i], Q = J[i + 1], x = lerp(A[0], Q[0], u), y = lerp(A[1], Q[1], u), z = lerp(A[2], Q[2], u), R = (i && k === 5 ? Q[3] : lerp(A[3], Q[3], u) * .96) + pad, X = x - o.x, Y = y - o.y, Z = z - o.z, t = X * r.x + Y * r.y + Z * r.z; if (t < 0) continue; const w = X * X + Y * Y + Z * Z - t * t; if (w < R * R) { const h = t - Math.sqrt(R * R - w), v = (i + u) / 2; if (v > .93 ? h < best + .30 : h < best) { best = h; at = v; } } } return best < 1e8 ? [best, at] : null;
  }
  function wall(o, r, max) {      // 돌과 땅
    let T = max; for (const q of COL) { const X = q[0] - o.x, Z = q[1] - o.z, L = r.x * r.x + r.z * r.z, t = (X * r.x + Z * r.z) / L; if (t < 0 || t > T + 3) continue; const w = X * X + Z * Z - t * t * L; if (w < q[2] * q[2]) { const h = t - Math.sqrt((q[2] * q[2] - w) / L); if (h > 0 && h < T && o.y + r.y * h < ground(q[0], q[1]) + q[3]) T = h; } }
    for (let t = 1; t < T; t += t < 20 ? .7 : 2) if (o.y + r.y * t < ground(o.x + r.x * t, o.z + r.z * t)) return t; return T;
  }
  /* 피: 뚫고 나간 쪽으로 좁고 빠른 줄기, 들어온 쪽으로 짧게 튄 방울, 그 자리에 잠깐 뜨는 안개 */
  const blood = (p, r, n, v) => {
    const g = () => (rnd(-1, 1) + rnd(-1, 1) + rnd(-1, 1)) * .55; for (let i = 0; i < n; i++) { const o = i % 5 === 4, k = o ? -rnd(.1, .5) : Math.pow(rnd(), .7) * 1.35, w = .22 + .30 * rnd(), z = rnd() < .22 ? rnd(.040, .072) : rnd(.016, .036), X = r.x * v * k + g() * v * w, Y = r.y * v * k + rnd(-.12, 1) * rnd(.4, 1) * v * .85, Z = r.z * v * k + g() * v * w;
      const q = i % 2 ? 1 : 5; for (let h = 0; h < q; h++) P.dot(a.set(p.x - X * h * .0042, p.y - Y * h * .0042, p.z - Z * h * .0042), c.set(X, Y, Z), z * (1 - h * .16), 1); }      // 절반은 꼬리를 끄는 줄기
    for (let i = 0; i < n * .8; i++) { const e = rnd(.2, 1); P.dot(p, c.set(r.x * v * .7 * e + g() * v * .55, r.y * v * .4 + rnd(-.35, .8) * v * .55, r.z * v * .7 * e + g() * v * .55), rnd(.022, .058), 2, rnd(.30, .85)); } };
  /* 날아가는 몸은 피를 길게 끌고, 멈춘 자리에는 고인다 */
  const BD = []; function bleed(dt) {
    for (let i = BD.length - 1; i >= 0; i--) { const q = BD[i], m = q.m, b = m.p; if (!b || (q.t += dt) > 9) { BD.splice(i, 1); continue; } const j = q.j * 3, near = m.d2 < 2500;
      if (q.t < 1.0) { q.a += dt * (near ? 190 : 50) * (1 - q.t) * (.55 + .45 * Math.sin(q.t * 26)); while (q.a > 1) { q.a--; P.dot(a.set(b[j], b[j + 1], b[j + 2]), c.set((b[j] - m.o[j]) * 34 + rnd(-.8, .8), (b[j + 1] - m.o[j + 1]) * 34 + rnd(.2, 2.0), (b[j + 2] - m.o[j + 2]) * 34 + rnd(-.8, .8)), rnd(.018, .050), 1); } }
      else if (m.rest && near) { q.g = (q.g || 0) + dt; q.a += dt * 45; const R = (m.big ? .85 : .58) * Math.min(1, .2 + Math.sqrt(q.g / 3)); while (q.a > 1) { q.a--; const h = rnd(6.283), l = R * Math.sqrt(rnd()) * (1 + .25 * Math.sin(h * 3 + q.s)), x = b[j] + Math.cos(h) * l, z = b[j + 2] + Math.sin(h) * l; P.dot(a.set(x, ground(x, z), z), c.set(0, 0, 0), rnd(.030, .055), 1); } if (q.g > 3) BD.splice(i, 1); } } }
  const dust = (x, y, z, n, v, r = .3) => { for (let i = 0; i < n; i++) { const q = rnd(6.283), k = rnd(.4, 1); P.dot(a.set(x + Math.cos(q) * r * k, y + rnd(.02, .12), z + Math.sin(q) * r * k), c.set(Math.cos(q) * v * k, rnd(.3, 1) * v * .55, Math.sin(q) * v * k), rnd(.012, .030), 0, rnd(.5, 1.1)); } };
  P.onLand = (m, v, x, y, z) => { const D = Math.hypot(x - roam.x, z - roam.z); if (D < 55) { snd.thud(x, z, clamp(v / 6, .25, 1.2) * (m.big ? 1.6 : 1)); dust(x, y, z, m.big ? 34 : Math.min(18, v * 3 | 0), 1.6 + v * .12, .35); } if (m.big && D < 14) G.shake = Math.max(G.shake, 1.2); };

  function gauge() { const e = S('dgGz'), k = G.sg ? clamp(G.sgT / SGT, 0, 1) : clamp(G.gz / NEED, 0, 1); e.style.setProperty('--k', k); e.classList.toggle('full', !G.sg && G.gz >= NEED); e.classList.toggle('use', !!G.sg); }
  function fanHud() { const e = S('dgFan'), k = 1 - clamp((G.fc || 0) / FANCD, 0, 1); e.style.setProperty('--k', k); e.classList.toggle('full', k >= 1); }
  const mark = h => { mk = .16; const e = S('dgCross').classList; e.add('h'); e.toggle('c', h); };
  function hud() { S('dgHp').style.width = clamp(G.hp / HPM * 100, 0, 100) + '%'; S('dgAmmo').innerHTML = G.sg ? `<b>${SGV() && SGV().rl >= 0 ? '–' : G.sh}</b> / 2` : `<b>${G.rl >= 0 && !G.full ? '–' : G.ammo}</b> / ${MAG}`; gauge(); S('dgHud').classList.toggle('low', G.hp <= 25); }
  function hit(m, p, r, at, pw = 1) {
    if (m.q) { P.knock(m, r, at > .75 ? 2 : at < .3 ? 0 : 1, 3.4); blood(p, r, 16, 3.0); return; }
    const hd = at > .93, D = Math.hypot(m.x - roam.x, m.z - roam.z); mark(hd); C.sfxHit(hd ? .95 : .7); { const k = D < 45 ? 1 : .5; blood(p, r, (hd ? 150 : 100) * k * (m.big ? 1.3 : 1) | 0, hd ? 6.4 : 5.4); }
    { const y = clamp((p.y - m.y + (m.sink || 0)) / m.s, .3, 1.72), q = wrap(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw); m.bl = [Math.sin(q) * .17, y, Math.cos(q) * .15, Math.min(1.6, (m.bl[3] || 0) + (hd ? 1 : .8))]; }
    if (m.big) { m.hp -= hd ? 3 : 1; m.vx += r.x * 1.3; m.vz += r.z * 1.3; if (m.hp > 0) { if (m.hp <= 4 && !m.reel) { m.reel = 1; m.st = 'reel'; m.t = 0; snd.grunt(m, 2); } return; } } else m.hp = 0;
    /* 쓰러진다: 가까울수록, 머리일수록 멀리 날아간다 */
    const w = m.big ? .55 : 1, near = clamp(1 - D / 14, 0, 1); P.toss(m, r, hd ? 1 : at, (6.2 + near * 5.0 + rnd(1.6)) * w * pw, (3.0 + near * 1.5 + rnd(.9)) * w); if (m.k === 'lift' || m.k === 'slam') { const y = m.k === 'lift' ? 2.06 : .75; P.SLAB.push({ x: m.x + Math.sin(m.yaw) * .3, y: m.y + y * m.s, z: m.z + Math.cos(m.yaw) * .3, vx: r.x * 2.4, vy: 1.4, vz: r.z * 2.4, va: rnd(-3, 3), a: 0, b: 0, yaw: m.yaw, s: 1.6, seed: m.seed, big: 1 }); m.k = 'hang'; } else if (m.k === 'aim' || m.k === 'raiseA' || m.k === 'raiseB') m.k = 'hang';
    m.st = 'dead'; BD.push({ m, j: hd ? 2 : at < .3 ? 0 : 1, t: 0, a: 0, s: rnd(6) }); G.kills++; if (!G.sg && G.gz < NEED && ++G.gz === NEED) C.sfxCock(); snd.flap(m.x, m.z); if (Math.random() < .6 || m.big) snd.grunt(m); if (hd && D < 9) C.slow(.07); if (m.big) C.slow(.22);
    if (D < CLOSE && G.st === 'play') { const k = m.big ? 3 : D < 2.8 ? 1.4 : 1; G.hp = Math.min(HPM, G.hp + 9 * k); if (G.rl < 0 || G.full) G.ammo = Math.min(MAG, G.ammo + (m.big ? 6 : 2)); snd.load(); S('dgAmmo').classList.remove('up'); void S('dgAmmo').offsetWidth; S('dgAmmo').classList.add('up'); }      // 파고든 자에게 돌아온다
    hud();
  }
  function shoot(o, r, pad = 0) {
    const T = wall(o, r, 160); let m0 = null, H = [T, 0]; for (const m of M) { if (m.d2 > 26000) continue; const D = Math.sqrt(m.d2), h = rayM(o, r, m, m.q ? 0 : pad + .03 + D * .0028); if (h && h[0] < H[0]) { H = h; m0 = m; } } const p = b.copy(r).multiplyScalar(H[0]).add(o).clone();
    if (K) { const h = K.ray(o, r, H[0]); if (h) { const w = K.hit(h, o, r); if (w === 'core' || w === 'soul') { mark(true); C.sfxHit(.95); } else { mark(false); C.sfxHit(.35); } return null; } }
    if (m0) hit(m0, p, r, H[1]); else if (T < 150) { dust(p.x, p.y, p.z, 12, 2.2, .05); } return m0;
  }

  /* 산탄: 겨눈 줄에서 좌우 50cm 안의 몸은 모두 맞는다. 겹쳐 선 이들은 맨 앞에서 1m 뒤까지 꿰뚫는다 */
  function blast(o, r) {
    const T = wall(o, r, 160), X = V3(-r.z, 0, r.x).normalize(), Y = V3().crossVectors(X, r), L = []; for (const m of M) {
      if (m.q || m.d2 > 26000) continue; const J = joints(m); let best = 1e9, q = null; for (let i = 0; i < 2; i++) for (let k = i ? 1 : 0; k <= 5; k++) { const u = k / 5, A = J[i], Q = J[i + 1], x = lerp(A[0], Q[0], u), y = lerp(A[1], Q[1], u), z = lerp(A[2], Q[2], u), R = lerp(A[3], Q[3], u), dx = x - o.x, dy = y - o.y, dz = z - o.z, t = dx * r.x + dy * r.y + dz * r.z; if (t < .05) continue; const h = dx * X.x + dz * X.z, v = dx * Y.x + dy * Y.y + dz * Y.z, w = Math.hypot(h, v) - R; if (w < best) { best = w; q = { m, t, h, R, v: (i + u) / 2, x, y, z }; } }
      if (!q || best > HALF) continue; const D = Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z); if (wall(o, c.set(q.x - o.x, q.y - o.y, q.z - o.z).divideScalar(D).clone(), D) < D - .5) continue; q.c = best < 0; L.push(q); }
    L.sort((x, y) => x.t - y.t); const K = L.filter((q, i) => !L.slice(0, i).some(f => q.t - f.t > DEEP && Math.abs(q.h - f.h) < q.R + f.R)); for (const q of K) { const d_ = V3(q.x - o.x, q.y - o.y, q.z - o.z).normalize(), h = q.c && rayM(o, r, q.m, .03); hit(q.m, V3(q.x, q.y, q.z).addScaledVector(d_, -q.R), d_, h ? h[1] : Math.min(.85, q.v), 1.15); }
    const F = K.length ? Math.max(...K.map(q => q.t)) : T, D = Math.min(T, F + 6); for (let i = 0; i < 9; i++) { const s = i / 4 - 1, h = s * HALF, v = rnd(-.22, .22), E = V3().copy(o).addScaledVector(r, D).addScaledVector(X, h).addScaledVector(Y, v), A = V3().copy(o).addScaledVector(r, 1.0).addScaledVector(X, h * .12 + .06).addScaledVector(Y, -.10); TR.push({ a: A, b: E, w: .007, t: .05 }); if (!K.length || T < F + 6) { const g = Math.max(E.y, ground(E.x, E.z)); if (T < 90) dust(E.x, g, E.z, 7, 2.4, .10); } }
    if (BK()) { let n = 0; for (const x of [-.012, 0, .012]) { const e = V3().copy(r).addScaledVector(X, x).normalize(), h = BK().ray(o, e, T); if (h) { const w = BK().hit(h, o, e, .67); if (w === 'core' || w === 'soul') n = 2; else n = Math.max(n, 1); } } if (n) { mark(n > 1); C.sfxHit(n > 1 ? 1 : .4); } }
    if (K.length > 2) C.slow(.09); return K.length;
  }
  const BK = () => G.K && G.K.st !== 'off' ? G.K : null;
  const SGV = () => C.shotgun && C.shotgun();
  /* Q: 다 차면 산탄총을 꺼낸다. 열을 세고 나면 원래 총으로 */
  G.power = () => { const v = SGV(); if (!v || G.sg || G.gz < NEED || G.st !== 'play' || !G.on) return; if (fan) fan = null; if (G.rl >= 0) { G.rl = -1; G.ammo = MAG; } G.want = 'walk'; G.sg = true; G.sgT = SGT; G.gz = 0; G.sh = 2; G.cool = v.UP; G.sgW = v.UP; v.raise(); hud(); };
  function sgEnd() { if (!G.sg) return; G.sg = false; G.sgT = 0; const v = SGV(); if (v) v.lower(); G.cool = Math.max(G.cool, .34); G.want = 'walk'; hud(); }
  function sgFire() { const v = SGV(); if (G.cool > 0 || v.rl >= 0) return; if (G.sh <= 0) { sgLoad(); return; } const i = 2 - G.sh; G.sh--; G.cool = .24; C.boom(i); v.fire(i); roam.pitch = clamp(roam.pitch + .016, -1.2, 1.2); const o = eyeP(), r = cam.getWorldDirection(V3()); blast(o, r); ME.vx -= r.x * 1.6; ME.vz -= r.z * 1.6; G.shake = Math.max(G.shake, 1.7); hud(); }
  function sgLoad() { const v = SGV(); if (v.rl >= 0 || G.sh >= 2) return; v.load(); hud(); }
  function sgStep(dt) { if (!G.sg) return; const v = SGV(); if (G.sgW > 0) G.sgW -= dt; else G.sgT -= dt; if (!G.sh && v.rl < 0 && G.cool <= .06) sgLoad(); if (v.rl >= v.SEAT && G.sh < 2) { G.sh = 2; G.cool = v.RL - v.SEAT; hud(); } gauge(); if (G.sgT <= 0) sgEnd(); }

  /* ---------- 첫 총성 ---------- */
  function alarm() {
    G.on = true; look = 0; P.hush(true); for (const m of M) { if (m.st === 'dead') continue; m.go = undefined; m.st = 'stare'; m.t = -rnd(.05, .55); m.am0 = m.am; m.hp = m.big ? 8 : 1; m.role = m.big ? 'big' : Math.abs(m.seed * 97 % 1) < .19 ? 'gun' : 'knife'; m.y0 = m.yaw; } wait = HUSH; C.music(0); S('dgHud').classList.add('on'); hud();
  }
  const stand = m => { if (m.k === 'kneel' || m.k === 'bow') { m.up = 1; m.sink = m.k === 'bow' ? .95 : .47; m.k = 'joinB'; m.c = 0; } };
  const alive = () => M.reduce((n, m) => n + (m.st !== 'dead'), 0);

  /* ---------- 그들 ---------- */
  function think(m, dt) {
    const dx = roam.x - m.x, dz = roam.z - m.z, D = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz); m.t += dt; if (m.sink) m.sink = Math.max(0, m.sink - dt * 1.5);
    const turn = (v, k = 1) => { const q = wrap(to - m.yaw); m.yaw += clamp(q, -v * dt, v * dt) * k; return Math.abs(q); };
    if (m.st === 'stare') { m.am = Math.max(0, m.am - dt * 4); m.c *= Math.exp(-dt * 6); m.tx = m.tz = 0; if (m.t > 0) { const q = clamp(wrap(to - m.yaw), -1.35, 1.35), k = 1 - Math.exp(-dt * 7); m.hy = (m.hy || 0) + (q - (m.hy || 0)) * k; if (Math.abs(wrap(to - m.yaw)) > 1.2 || m.t > 1.1) turn(m.t > 1.1 ? 1.6 : .9); } return; }
    m.hy = (m.hy || 0) * Math.exp(-dt * 8); m.tx ??= 0; m.tz ??= 0; let sp = 0, gx = dx / D, gz = dz / D;
    const go = v => { sp = v * SPD; for (const o of B) { if (o === m) continue; const X = m.x - o.x, Z = m.z - o.z, L = X * X + Z * Z, R = m.big || o.big ? 2.2 : 1.25; if (L < R * R && L > 1e-4) { const l = Math.sqrt(L), k = (R - l) / R * 1.5; gx += X / l * k; gz += Z / l * k; } } for (const q of COL) { const X = m.x - q[0], Z = m.z - q[1], R = q[2] + 1.3, L = X * X + Z * Z; if (L < R * R) { const l = Math.sqrt(L) || 1, k = (R - l) / 1.3, s = Z * gx - X * gz > 0 ? 1 : -1; gx += X / l * k * 1.2 + Z / l * s * k; gz += Z / l * k * 1.2 - X / l * s * k; } } };      // 서로 비켜서고, 돌은 돌아간다
    if (m.role === 'knife') {
      if (m.st === 'go') { stand(m); if (!m.sink) m.k = 'rush'; const w = Math.sin(m.w + m.t * 1.3) * clamp((D - 5) / 14, 0, 1) * .55; go(m.sink ? 1.2 : D > 42 ? 8.2 : m.sp0); const q = gx; gx = gx + gz * w; gz = gz - q * w; if (D < 2.5 && !m.sink) { if (tok < 3) { m.st = 'wind'; m.t = 0; snd.blade(m); } else { gx -= dx / D * 1.1; gz -= dz / D * 1.1; sp *= .5; } } }
      else if (m.st === 'wind') { turn(9); sp = (m.t < .24 ? 1.4 : 6.5) * SPD; m.c = lerp(m.c, -.22, 1 - Math.exp(-dt * 14)); if (m.t > .36) { m.st = 'cut'; m.t = 0; m.k = 'cut'; m.c = 0; snd.swish(m); if (D < 1.95) hurt(DMG.cut, m); } }
      else if (m.st === 'cut') { sp = m.t < .12 ? 3 * SPD : 0; m.c = Math.sin(clamp(m.t / .3, 0, 1) * PI) * .25; if (m.t > .5) { m.st = 'go'; m.t = 0; m.k = 'rush'; m.c = 0; } }
    } else if (m.role === 'gun') {
      if (m.st === 'go') { stand(m); if (!m.sink) m.k = 'gun'; const near = D < m.rg; go(m.sink ? 1 : near ? 2.1 : D > 42 ? 7.6 : 4.3); if (near) { const q = gx, s = m.seed < .5 ? 1 : -1; gx = gz * s + gx * (D < 7 ? -.7 : .1); gz = -q * s + gz * (D < 7 ? -.7 : .1); } if (near && m.t > m.dl && shots < 3) { m.st = 'aim'; m.t = 0; m.k = 'aim'; snd.draw(m); } }
      else if (m.st === 'aim') { turn(5); if (m.t > .72) { m.st = 'fire'; m.t = 0; const o = V3(m.x + Math.sin(m.yaw) * 1.1 * m.s - Math.cos(m.yaw) * .1, m.y + 1.43 * m.s, m.z + Math.cos(m.yaw) * 1.1 * m.s + Math.sin(m.yaw) * .1), T = V3(roam.x + ME.vx * .10 + rnd(-.32, .32), G.eye - .30 + rnd(-.2, .2), roam.z + ME.vz * .10 + rnd(-.32, .32)); BL.push({ p: o, d: T.sub(o).normalize(), t: 0, z: 0 }); TR.push({ a: o.clone(), b: o.clone(), w: .20, star: 1, t: .06 }); snd.shot(m); m.vx -= Math.sin(m.yaw) * .9; m.vz -= Math.cos(m.yaw) * .9; } }
      else if (m.st === 'fire') { if (m.t > .35) { m.st = 'go'; m.t = 0; m.dl = rnd(1.0, 2.4); } }
    } else {
      if (m.st === 'go') { if (!m.arm) { m.st = 'pick'; m.t = 0; } else { m.k = 'lift'; go(D > 42 ? 5.5 : 2.5); if (D < 3.4) { m.st = 'heave'; m.t = 0; snd.grunt(m, 2.4); } } }
      else if (m.st === 'pick') { m.c = Math.sin(clamp(m.t / 1.1, 0, 1) * PI) * 1.15; if (m.t > .55) m.k = 'lift'; if (m.t > 1.1) { m.arm = 1; m.c = 0; m.st = 'go'; } }
      else if (m.st === 'heave') { turn(1.7); m.c = -.24 * clamp(m.t / .7, 0, 1); if (m.t > .82) { m.st = 'slam'; m.t = 0; m.k = 'slam'; m.c = 0; snd.slam(m); const x = m.x + Math.sin(m.yaw) * 1.7, z = m.z + Math.cos(m.yaw) * 1.7, L = Math.hypot(x - roam.x, z - roam.z); dust(x, ground(x, z), z, 60, 4.2, .9); G.shake = Math.max(G.shake, 2.6 / (1 + L * .15)); if (L < 2.5) { hurt(DMG.slam, m); ME.vx += dx / D * 6; ME.vz += dz / D * 6; } } }
      else if (m.st === 'slam') { m.c = .42 * (1 - clamp((m.t - .5) / .6, 0, 1)); if (m.t > 1.1) { m.st = 'go'; m.t = 0; } }
      else if (m.st === 'reel') { m.c = .55 * Math.sin(clamp(m.t / 1.3, 0, 1) * PI); if (m.t > 1.3) { m.st = 'go'; m.c = 0; } }
    }
    const L = Math.hypot(gx, gz) || 1, ac = 1 - Math.exp(-dt * (m.big ? 4 : 10)); m.wx = (m.wx || 0) + (gx / L * sp - (m.wx || 0)) * ac; m.wz = (m.wz || 0) + (gz / L * sp - (m.wz || 0)) * ac; const v = Math.hypot(m.wx, m.wz); m.x += m.wx * dt; m.z += m.wz * dt;
    if (m.d2 < 3) { const R = .62 * m.s, l = Math.hypot(m.x - roam.x, m.z - roam.z) || 1; if (l < R) { m.x = roam.x + (m.x - roam.x) / l * R; m.z = roam.z + (m.z - roam.z) / l * R; } } for (const q of COL) { const X = m.x - q[0], Z = m.z - q[1], R = q[2] + .22, l = Math.hypot(X, Z); if (l < R && l > 1e-3) { m.x = q[0] + X / l * R; m.z = q[1] + Z / l * R; } }
    const g = ground(m.x, m.z); m.y += (g - m.y) * (1 - Math.exp(-dt * 16)); m.ph += v * dt / ((v > 3 ? .98 + Math.min(.55, (v - 3) * .08) : .60) * m.s) * PI; m.am += (clamp(v / 1.6, 0, 2.3) - m.am) * (1 - Math.exp(-dt * 8)); if (v > .6 && (m.st === 'go')) m.yaw += clamp(wrap((m.role === 'gun' && D < m.rg ? to : Math.atan2(m.wx, m.wz)) - m.yaw), -9 * dt, 9 * dt); m.tx = m.wx * .020; m.tz = m.wz * .020;
  }
  const BL = []; let tok = 0, shots = 0;
  function bullets(dt) {
    for (let i = BL.length - 1; i >= 0; i--) { const q = BL[i], s = 46 * dt; q.t += dt; const X = roam.x - q.p.x, Y = G.eye - .45 - q.p.y, Z = roam.z - q.p.z, u = clamp(X * q.d.x + Y * q.d.y + Z * q.d.z, 0, s), l = Math.hypot(X - q.d.x * u, Z - q.d.z * u), h = Math.abs(Y - q.d.y * u); if (!q.z && l < 1.6 && h < 1.2) { q.z = 1; snd.zip(q.p.x, q.p.z); } if (l < .36 && h < .85 && inv <= 0) { hurt(DMG.shot, { x: q.p.x - q.d.x * 9, z: q.p.z - q.d.z * 9 }); BL.splice(i, 1); continue; } if (q.t > 2.2 || wall(q.p, q.d, s + .01) < s) { dust(q.p.x, q.p.y, q.p.z, 8, 1.6, .05); BL.splice(i, 1); continue; } q.p.addScaledVector(q.d, s); }
    for (let i = TR.length - 1; i >= 0; i--) if ((TR[i].t -= dt) <= 0) TR.splice(i, 1); P.traces([...BL.map(q => ({ a: a.copy(q.p).addScaledVector(q.d, -Math.min(2.6, q.t * 46)).clone(), b: q.p, w: .016 })), ...TR]);
  }
  function hurt(n, m) { if (inv > 0 || G.st !== 'play') return; G.hp -= n; hu = Math.min(.85, hu + .30 + n * .015); G.shake = Math.max(G.shake, 1 + n * .05); inv = .28; C.sfxHurt(); const q = wrap(Math.atan2(-(m.x - roam.x), -(m.z - roam.z)) - roam.yaw); roll += clamp(-Math.sin(q), -1, 1) * .07; hud(); if (G.hp <= 0) die(); }
  function die() { sgEnd(); G.gz = 0; G.st = 'dead'; G.dt = 0; G.want = 'off'; G.rl = -1; fan = null; P.lock = true; tip = 9; C.tip(''); C.music(-1); S('dgHud').classList.remove('on'); setTimeout(() => C.leave(true), 1900); }
  function clear() { G.on = false; G.done = true; sgEnd(); G.gz = 0; quiet = 0; tip = 9; C.tip(''); C.music(-1); C.slow(.35); }

  /* ---------- 손 ---------- */
  const eyeP = () => { cam.updateMatrixWorld(); return cam.getWorldPosition(V3()); };
  function spend(r) { G.shake = Math.max(G.shake, .9); if (!G.on && !G.done && !G.bk) alarm(); return r; }
  /* ---------- 들판의 끝 ---------- */
  let K = null; const FK = { boss: 1, big: true, q: null };
  if (C.colossus) K = C.colossus(P, {
    hurt, dust, eye: () => G.eye, safe: () => inv > 0 || G.st !== 'play', shake: v => { G.shake = Math.max(G.shake, v); }, slow: v => C.slow(v), title: s => C.title(s), orbs: v => C.sfxOrbs && C.sfxOrbs(v), music: v => C.music(v), win: () => { G.bk = false; clear(); },
    bar: v => { const e = S('dgBoss'); e.classList.toggle('on', v >= 0); if (v >= 0) e.style.setProperty('--k', clamp(v, 0, 1)); },
    soul: () => { G.hp = Math.min(HPM, G.hp + 22); if (G.rl < 0 || G.full) G.ammo = MAG; if (!G.sg && G.gz < NEED) { G.gz = Math.min(NEED, G.gz + 2); if (G.gz === NEED) C.sfxCock(); } snd.load(); mark(true); S('dgAmmo').classList.remove('up'); void S('dgAmmo').offsetWidth; S('dgAmmo').classList.add('up'); hud(); },
    burst: () => { G.hp = Math.min(HPM, G.hp + 20); G.ammo = MAG; G.rl = -1; if (!G.sg && G.gz < NEED) { G.gz = Math.min(NEED, G.gz + 3); if (G.gz === NEED) C.sfxCock(); } G.shake = 3; snd.load(); mark(true); S('dgAmmo').classList.remove('up'); void S('dgAmmo').offsetWidth; S('dgAmmo').classList.add('up'); hud(); },
    snd: { zip: snd.zip, ...((far => ({
      boom: (x, z, k) => far(x, z, 2.6 * k, (o, t) => { tone(o, t, 62, 19, 1.1, 1.5); tone(o, t, 120, 34, .35, .8); hiss(o, t, .9, 700, 60, 1.0, .4, 'lowpass'); }), swing: (x, z) => far(x, z, 1.8, (o, t) => { hiss(o, t, .9, 220, 760, .9, .7); hiss(o, t + .2, .7, 500, 160, .6, .6); }), rumble: (x, z) => far(x, z, 1.7, (o, t) => { hiss(o, t, 1.4, 90, 60, 1.6, .5, 'lowpass'); tone(o, t, 38, 27, 1.3, .7); }),
      burst: (x, z) => far(x, z, 1.4, (o, t) => { hiss(o, t, .30, 1100, 160, .8, .5); tone(o, t, 90, 40, .22, .6); }), clack: (x, z, k) => far(x, z, 1.7 * k, (o, t) => { hiss(o, t, .05, 2300, 900, 1.0, 3); hiss(o, t + .03, .12, 900, 380, .8, 2.5); tone(o, t, 210, 95, .12, .5, 'triangle'); }),
      orb: (x, z) => far(x, z, 1.1, (o, t) => { tone(o, t, 330, 120, .38, .32, 'triangle'); tone(o, t, 494, 180, .30, .14, 'sine'); hiss(o, t, .25, 1600, 500, .22, 2); }), spit: (x, z) => far(x, z, 1.5, (o, t) => { tone(o, t, 190, 60, .28, .6, 'sawtooth'); hiss(o, t, .22, 1800, 400, .6, 1); }),
      heart: (k, x = roam.x, z = roam.z) => far(x, z, 1.5 * k, (o, t) => { tone(o, t, 66, 34, .16, 1); tone(o, t + .20, 54, 30, .20, .7); }), toll: () => far(roam.x, roam.z, .9, (o, t) => { for (const [f, g, L] of [[98, .5, 5], [196.5, .22, 3.4], [277, .16, 2.6], [415, .08, 1.8]]) tone(o, t, f, f * .995, L, g, 'sine'); }),
      roar: (x, z, k) => far(x, z, 2.2 * k, (o, t) => { const L = 2.2 * Math.min(1.2, k + .2); for (const [f, g] of [[74, .5], [111, .32], [157, .18]]) { const A = AC(), s = A.createOscillator(), h = A.createGain(), v = A.createOscillator(), vg = A.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * .7, t); s.frequency.linearRampToValueAtTime(f * 1.35, t + L * .25); s.frequency.exponentialRampToValueAtTime(f * .55, t + L); v.frequency.value = 23; vg.gain.value = f * .16; v.connect(vg); vg.connect(s.frequency); h.gain.setValueAtTime(.0001, t); h.gain.linearRampToValueAtTime(g, t + .12); h.gain.exponentialRampToValueAtTime(.001, t + L); s.connect(h); h.connect(o); s.start(t); v.start(t); s.stop(t + L); v.stop(t + L); } hiss(o, t, L, 700, 220, .9, .8); hiss(o, t + .1, L * .8, 2600, 700, .3, 1.4); }) }))((x, z, k, f) => { if (!AC()) return; const D = Math.hypot(x - roam.x, z - roam.z); f(pan(x, z, k * (1 + D * .10) / (1 + D * .012)), AC().currentTime); })) } });
  G.K = K; const summon = q => { G.bk = true; G.boss = true; sgEnd(); BL.length = 0; look = 0; if (!q) C.music(0); K.summon(q); };
  G.fire = () => { if (G.st === 'play' && G.sg) return sgFire(); if (G.st !== 'play' || G.cool > 0 || fan) return; if (G.rl >= 0) return; if (G.ammo <= 0) { C.sfxEmpty(); G.cool = .3; G.reload(); return; } G.ammo--; G.cool = C.rifle() ? .40 : .25; C.shot(); roam.pitch = clamp(roam.pitch + .010, -1.2, 1.2); const o = eyeP(); shoot(o, cam.getWorldDirection(V3())); spend(); hud(); if (!G.ammo) setTimeout(() => { if (G.st === 'play' && !G.ammo) G.reload(); }, 380); };
  /* 연사: 눈앞의 여럿을 왼쪽에서 오른쪽으로(또는 거꾸로) 훑는다 */
  G.fan = () => {
    if (G.st === 'play' && G.sg) return sgFire();
    if (G.st !== 'play' || fan || G.rl >= 0 || G.cool > 0) return; if (G.fc > 0) { C.sfxEmpty(); return; } if (G.ammo <= 0) { G.fire(); return; } used |= 1; G.fc = FANCD; const o = eyeP(), L = []; for (const m of M) { if (m.q || m.d2 > FANR * FANR) continue; const J = joints(m)[1], q = wrap(Math.atan2(-(J[0] - o.x), -(J[2] - o.z)) - roam.yaw); if (Math.abs(q) > .72) continue; a.set(J[0] - o.x, J[1] + .2 - o.y, J[2] - o.z); const D = a.length(); if (wall(o, a.normalize(), D) < D - .5) continue; L.push([q, D, m]); }
    if (K && K.target()) { const c = K.target(), q = wrap(Math.atan2(-(c.x - o.x), -(c.z - o.z)) - roam.yaw); if (Math.abs(q) < .9) { L.length = 0; for (let i = 0; i < 6; i++) L.push([q, 1, FK]); } }
    L.sort((x, y) => x[1] - y[1]); const n = Math.min(G.ammo, 6), T = []; for (const l of L) { if (T.length >= n) break; T.push(l); if (l[2].big) while (T.length < n && T.filter(q => q === l).length < 4) T.push(l); } T.sort((x, y) => x[0] - y[0]); if (T.length > 1 && Math.abs(T[0][0]) > Math.abs(T[T.length - 1][0])) T.reverse(); fan = { T: T.map(l => l[2]), n: T.length || Math.min(3, n), i: 0, t: .05 }; G.want = 'hip'; if (T.length > 2) C.slow(.10);
  };
  function fanStep(dt) {
    const m = fan.T[fan.i]; if (m && !m.q) { const J = joints(m), o = G.eyeV, x = J[1][0] - o.x, y = lerp(J[1][1], J[2][1], .35) - o.y, z = J[1][2] - o.z, k = 1 - Math.exp(-dt * 34); roam.yaw += wrap(Math.atan2(-x, -z) - roam.yaw) * k; roam.pitch += (Math.atan2(y, Math.hypot(x, z)) - roam.pitch) * k; }
    if ((fan.t -= dt) > 0) return; fan.t += FANG; const o = eyeP(), r = cam.getWorldDirection(V3()); if (m && !m.q) { const J = joints(m); r.set(J[1][0], lerp(J[1][1], J[2][1], .35), J[1][2]).sub(o).normalize(); } else r.x += rnd(-.02, .02); C.fan(); G.ammo--; shoot(o, r, .06); spend(); G.shake = Math.max(G.shake, 1.3); hud(); if (++fan.i >= fan.n || G.ammo <= 0) { fan = null; G.cool = .30; setTimeout(() => { if (G.st === 'play' && !fan) G.want = 'walk'; }, 220); if (!G.ammo) setTimeout(() => { if (G.st === 'play' && !G.ammo) G.reload(); }, 420); }
  }
  G.reload = () => { if (G.sg) return sgLoad(); if (G.st !== 'play' || G.rl >= 0 || G.ammo >= MAG || fan) return; G.rl = 0; G.rs = 0; G.full = false; if (C.rifle()) C.rifleReload(); else C.sfxLeather(); hud(); };
  G.filled = () => { G.full = true; G.ammo = MAG; hud(); };
  function reloadStep(dt) { if (G.rl < 0) return; const t = G.rl += dt, rf = C.rifle(); if (!rf) { const at = (n, s, f) => { if (G.rs < n && t > s) { G.rs = n; f(); } }; at(1, .14, () => C.whoosh(.8)); at(2, .21, () => C.sfxClick(.7)); at(3, .46, () => C.sfxClick(.4)); at(4, .93, () => { C.sfxClick(.55); C.sfxCock(); }); at(5, 1.17, () => C.whoosh(1.3)); at(6, 1.25, () => { G.filled(); C.slam(); setTimeout(() => C.sfxSpin(), 90); }); } if (t >= (rf ? 1.25 : RELOAD)) { G.rl = -1; if (!G.full) G.ammo = MAG; hud(); } }
  G.space = down => { if (!down || G.st !== 'play' || dashT > 0 || !G.on) return; used |= 2; const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), s = Math.sin(roam.yaw), q = Math.cos(roam.yaw), F = f || r ? f : -1, l = Math.hypot(F, r); P.dash((-s * F + q * r) / l, (-q * F - s * r) / l, 21); dashT = .62; dashS = -r / l; inv = Math.max(inv, .30); C.whoosh(1.1); dust(roam.x, ground(roam.x, roam.z), roam.z, 16, 2.0, .3); };
  G.use = () => { }; G.key = () => { };

  /* ---------- 한 순간 ---------- */
  P.think = dt => {
    G.t += dt; if (K && G.boss) K.step(dt); if (!G.on) { if (K && G.bk && !G.boss && G.st === 'play' && G.t > 1.6) { G.on = true; look = 0; wait = 0; P.hush(true); S('dgHud').classList.add('on'); hud(); summon(true); } return; } if (wait > 0) { wait -= dt; if (wait <= 0) { C.music(1); wait = 0; look = 1; } }
    B.length = 0; tok = shots = 0; let nr = 0, fr = 0; for (const m of M) if (m.st !== 'dead' && m.st !== 'stare') { B.push(m); if (m.d2 < 1600) nr++; else fr++; if (m.st === 'wind' || m.st === 'cut') tok++; if (m.st === 'aim') shots++; }
    if (look && G.st === 'play') { const cap = Math.min(17, 8 + G.kills * .10), far = 15; G.nx = (G.nx || 0) - dt; if (G.nx <= 0) { let q = null, D = 1e9; for (const m of M) if (m.st === 'stare' && m.d2 < D) { D = m.d2; q = m; } if (q && (D < 1600 ? nr < cap : nr + fr < cap + far)) { q.st = 'go'; q.t = 0; q.sp0 = rnd(5.0, 6.5); q.rg = rnd(11, 19); q.dl = rnd(.4, 1.6); q.am = 0; G.nx = D < 1600 ? rnd(.10, .30) : .12; } } }
    for (const m of M) if (m.st !== 'dead') think(m, dt); bullets(dt);
    G.ft = (G.ft || 0) - dt; if (G.ft <= 0 && B.length) { let q = null, D = 400; for (const m of B) if (m.d2 < D && m.am > 1) { D = m.d2; q = m; } G.ft = .17; if (q) snd.steps(2, q.x, q.z); }
    if (!alive() && !G.boss) { if (K) summon(false); else clear(); }
  };
  G.update = (dt, rdt) => { bleed(dt);
    if (G.st === 'off') return; G.cool -= dt; dashT -= dt; inv -= dt; ME.fast = G.on; const x0 = roam.x, z0 = roam.z, o = P.update(dt); G.eyeV = o; G.eye = o.y; const v = Math.hypot(roam.x - x0, roam.z - z0) / Math.max(dt, 1e-4) / SPD; G.mv = lerp(G.mv, v, Math.min(1, dt * 10)); if (v > .5) { G.stp += v * dt; if (G.stp > (v > 4 ? 1.55 : 1.05)) G.stp = 0; }
    reloadStep(dt); if (fan) fanStep(dt); sgStep(dt); if (G.fc > 0) { G.fc -= dt; if (G.fc <= 0) C.sfxClick(.6); fanHud(); } G.shake = Math.max(0, G.shake - dt * 4.5); hu = Math.max(0, hu - rdt * .55); roll *= Math.exp(-dt * 7); P.stip.uniforms.hu.value = G.st === 'dead' ? Math.min(1.45, .7 + G.dt * .6) : Math.max(hu, G.on && G.hp <= 25 ? .34 + .08 * Math.sin(G.t * 5) : 0); if (mk > 0 && (mk -= rdt) <= 0) S('dgCross').classList.remove('h', 'c');
    if (G.done && quiet < 9) { quiet += rdt; if (quiet > 1.6) { S('dgHud').classList.remove('on'); G.want = G.rl >= 0 ? 'walk' : 'low'; quiet = 9; } }
    if (G.on && look && tip < 7 && G.st === 'play') { tip += rdt; if (tip >= 7 || used === 3) { tip = 9; C.tip(''); } else if (tip > .6) C.tip([used & 1 ? '' : '우클릭  —  연사', used & 2 ? '' : 'SPACE  —  피하기'].filter(Boolean).join('      ')); }
    let y = o.y, rl = roll + (dashT > .40 ? dashS * .045 * Math.sin((.62 - dashT) / .22 * PI) : 0); if (G.st === 'dead') { G.dt += dt; const k = clamp(G.dt / .8, 0, 1), q = k * k; y = lerp(o.y, ground(roam.x, roam.z) + .22, q); rl += q * .9; }
    const s = Math.min(6, G.shake * G.shake) * .010, hb = G.hb || 0; e_.set(o.x, y + hb * .5, o.z); C.setCam(e_, d.copy(e_).add(C.lookDir(roam.yaw + Math.sin(G.t * 71) * s, clamp(roam.pitch + Math.cos(G.t * 83) * s, -1.3, 1.3))), G.fov = lerp(G.fov || 70, G.on ? 76 + (ME.dash > 0 ? 7 : 0) : 70, 1 - Math.exp(-dt * 9))); G.roll = rl;
  };
  G.enter = () => { G.boss = false; if (K) { K.reset(); K.won = 0; } if (G.bk) for (const m of M) { m.st = 'dead'; m.y = -90; m.rest = 1; m.q = new THREE.Quaternion(); m.p = new Float32Array(9).fill(-90); m.o = new Float32Array(9).fill(-90); m.go = undefined; } G.st = 'play'; G.sg = false; G.gz = G.sgT = G.sh = G.fc = 0; fanHud(); G.on = G.done = false; G.hp = HPM; G.ammo = MAG; G.rl = -1; G.cool = .5; G.want = 'walk'; G.kills = 0; G.shake = G.mv = G.stp = 0; G.t = 0; G.fov = 70; G.roll = 0; fan = null; BD.length = BL.length = TR.length = 0; look = wait = hu = roll = dashT = inv = quiet = 0; tip = used === 3 ? 9 : 0; P.lock = false; S('dgHud').classList.remove('on', 'low', 'fr'); S('dgHud').classList.add('ink'); S('dgCross').classList.add('ink'); S('prompt').classList.add('ink'); S('dgCross').classList.remove('off', 'h', 'c'); hud(); };
  G.leave = () => { if (K) K.reset(); sgEnd(); G.st = 'off'; G.on = false; P.lock = false; S('dgHud').classList.remove('on', 'low', 'ink'); S('dgCross').classList.remove('ink'); S('prompt').classList.remove('ink'); C.tip(''); C.music(-1); };
  G.alive = alive; G.dbg = { blast, alarm, hit, shoot, hurt, BL, clear };
  return G;
}
