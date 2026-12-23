// hedĕra — 해골 주점 주인과의 마지막 내기. 세 막으로 나뉜다
//   1막 술병       : 바 뒤에서 던지는 술병을 마우스로 겨눠 떨어뜨린다. 하나도 놓치지 않으면 해골이 드러난다
//   2막 불 꺼진 주점 : 푸른 불이 붙은 머리 셋. 이를 달그락거리는 하나만 진짜다
//   3막 마지막 결투  : 등 하나가 켜지고, 종소리 한 번에 끝난다
// 다른 보스(거리의 두목·호숫가 기사)와는 규칙을 나누어 쓰지 않는다
import * as THREE from 'three';
import { headFire } from './vfx.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a);
export const SK_MAX = 7, SK_DARK = 4;                 // 체력 7 → 4 (술병) → 1 (어둠) → 0 (결투)
const SLOT = [[-1.95, 1.66], [0, 1.9], [1.95, 1.66]], HZ = 4.9;

/* 아래턱이 따로 움직이는 해골: 원본은 한 덩어리지만 뼈와 이가 서로 떨어져 있어, 이어진 조각끼리 묶어 턱과 아랫니만 떼어 낸다 */
function splitSkull(tpl) {
  let src = null; tpl.scene.traverse(o => { if (o.isMesh && !src) src = o; }); const G = src.geometry, P = G.attributes.position, I = G.index, n = P.count, par = new Int32Array(n).map((_, i) => i), key = new Map();
  const f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  for (let i = 0; i < n; i++) { const k = P.getX(i).toFixed(3) + P.getY(i).toFixed(3) + P.getZ(i).toFixed(3); if (key.has(k)) par[f(i)] = f(key.get(k)); else key.set(k, i); }
  for (let i = 0; i < I.count; i += 3) { par[f(I.getX(i + 1))] = f(I.getX(i)); par[f(I.getX(i + 2))] = f(I.getX(i)); }
  const lo = new Float64Array(n), hi = new Float64Array(n).fill(-1e9), c = new Float64Array(n); lo.fill(1e9); for (let i = 0; i < n; i++) { const r = f(i), z = P.getZ(i); lo[r] = Math.min(lo[r], z); hi[r] = Math.max(hi[r], z); c[r]++; }
  const jaw = i => { const r = f(i); return (lo[r] + hi[r]) / 2 < -18.9 && hi[r] < 0; }, a = [], b = []; for (let i = 0; i < I.count; i += 3) (jaw(I.getX(i)) ? b : a).push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
  const mk = ix => { const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(ix); return g; };
  return { up: mk(a), jaw: mk(b), hinge: new THREE.Vector3(31, 0, -4) };
}

export function makeSkullFight(X) {
  const { BF, QD, VFX, scene, bfScene, cam, $ } = X, V3 = (x, y, z) => new THREE.Vector3(x, y, z), _a = V3(), _b = V3(), _c = V3();
  const S = { on: false, heads: null, bottles: [], cool: 0, mx: 0, my: 0, side: '', lamp: 1, lampTo: 1, flick: 0, wave: 0, ex: 0, cs: new THREE.Vector2(), seen: false, stat: { shot: 0, hit: 0, real: 0, fake: 0, bite: 0, open: 0 } };
  const G = new THREE.Group(); G.visible = false; scene.add(G); let sconce = null;
  const hall = X.hall, EN = X.EN, eyeZ = () => X.PL.z;

  /* ---- 소리 ---- */
  const at = (pan, v) => { const AC = X.AC(), p = AC.createStereoPanner ? AC.createStereoPanner() : null, g = AC.createGain(); g.gain.value = v; if (p) { p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(X.master()); } else g.connect(X.master()); return g; };
  function hiss(out, t, d, f, q, v, type = 'highpass') { const AC = X.AC(), b = AC.createBuffer(1, Math.max(1, AC.sampleRate * d), AC.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 2.4); const s = AC.createBufferSource(), k = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = v; s.connect(k); k.connect(g); g.connect(out); s.start(t); }
  function ping(out, t, f, d, v, type = 'sine') { const AC = X.AC(), o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .97, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02); }
  const sfxGlass = pan => { if (!X.AC()) return; const t = X.AC().currentTime + .01, o = at(pan * .7, 1); hiss(o, t, .05, 2500, .7, .9); hiss(o, t + .01, .38, 5200, .8, .5); hiss(o, t, .22, 900, .8, .4, 'bandpass'); for (let i = 0; i < 9; i++) ping(o, t + .012 + i * i * .006 + rnd(0, .02), rnd(2600, 7400), rnd(.12, .5), rnd(.03, .11), i % 2 ? 'sine' : 'triangle'); };
  const sfxClack = pan => { if (!X.AC()) return; const t = X.AC().currentTime, o = at(pan, 1); hiss(o, t, .03, 2300, 2.5, 1.5, 'bandpass'); ping(o, t, rnd(1050, 1250), .045, .5, 'triangle'); ping(o, t, 520, .06, .28, 'triangle'); };      // 이가 맞부딪히는 소리
  const sfxFlame = (pan, v = .5) => { if (!X.AC()) return; const t = X.AC().currentTime, o = at(pan, v); hiss(o, t, .7, 420, .7, 1, 'bandpass'); hiss(o, t, .25, 1500, .6, .45, 'bandpass'); };
  const sfxLampOff = () => { if (!X.AC()) return; const t = X.AC().currentTime, o = at(rnd(-.7, .7), .5); hiss(o, t, .22, 700, .8, 1, 'bandpass'); };
  const panOf = p => clamp(_c.copy(p).project(cam).x, -1, 1);

  /* ---- 만들기 ---- */
  function build() {
    if (S.heads) return;
    const sp = X.skullTpl() && splitSkull(X.skullTpl()); S.heads = [];
    for (let i = 0; i < 3; i++) {
      const g = X.headModel(), h = { g, jaw: null, fire: headFire(i * 7.3), real: false, p: V3(0, 1.8, 0), q: V3(), to: 0, from: 0, u: 1, arc: 0, open: 0, k: 0, st: 'off', v: V3(), spin: 0, r: .3 };
      if (sp) g.traverse(o => { if (o.isMesh && o.name.startsWith('skull_low') && !h.jaw) { const c = new THREE.Mesh(sp.jaw, o.material); o.geometry = sp.up; const pv = new THREE.Group(); pv.position.copy(sp.hinge); c.position.copy(sp.hinge).negate(); pv.add(c); o.add(pv); h.jaw = pv; } });
      g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
      const w = new THREE.Group(); g.scale.multiplyScalar(1.24); g.position.y = -.31; w.add(g); h.w = w; h.fire.position.set(0, .0, 0); w.add(h.fire); w.visible = false; G.add(w); S.heads.push(h);
    }
    { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,236,190,1)'); q.addColorStop(.16, 'rgba(255,196,110,.42)'); q.addColorStop(.5, 'rgba(255,160,70,.10)'); q.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sconce = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sconce.scale.setScalar(1.35); sconce.visible = false; G.add(sconce); }
    for (let i = 0; i < 6; i++) { const g = X.bottleModel(i); g.visible = false; g.busy = false; bfScene.add(g); S.bottles.push(g); }
  }

  /* ---- 무대: 1막은 바, 2·3막은 문 앞 ---- */
  function side(s) { S.side = s; X.hallSide(s); const e = X.enemy(); e.position.set(EN.x, s === 'bar' ? X.BART_Y : 0, EN.z); S.ex = 0; e.visible = true; hall().shadowOnce(); }
  function lamps(k) { S.lamp = S.lampTo = k; hall().dim(k); if (k >= 1) { if (sconce) sconce.visible = false; } }
  function hideHeads() { if (S.heads) for (const h of S.heads) { h.st = 'off'; h.w.visible = false; h.k = 0; } }
  function clear() { hideHeads(); G.visible = false; $('skX').classList.remove('on'); for (const b of S.bottles) { b.visible = false; b.busy = false; } }
  S.scene = s => { side(s); lamps(1); clear(); };                       // 결투 전 장면·컷신·엔딩에 들어갈 때 주점을 원래대로
  S.reset = () => { if (S.side) { lamps(1); clear(); S.lampOne = 0; S.side = ''; } };
  S.start = () => { build(); S.on = true; S.wave = 0; S.cool = 0; S.mx = innerWidth / 2; S.my = innerHeight * .46; S.cs.set(0, 0); G.visible = true; S.skip = !document.pointerLockElement; $('skX').classList.add('on'); document.body.classList.add('skl'); lock(); };
  S.stop = () => { if (!S.on) return; S.on = false; $('skX').classList.remove('on'); document.body.classList.remove('skl'); hideHeads(); for (const b of S.bottles) { b.visible = false; b.busy = false; } unlock(); };
  const lock = () => { const c = $('c'); if (!document.pointerLockElement && c.requestPointerLock) try { const p = c.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch (e) {} }, unlock = () => { document.exitPointerLock && document.pointerLockElement && document.exitPointerLock(); };
  S.aiming = () => S.on && BF.st !== 'trans' && BF.st !== 'duel' && BF.st !== 'fin' && !(BF.st === 'clear' && BF.hp <= 1);
  S.calm = () => S.on && (BF.st === 'intro' || BF.st === 'clear');       // 술 한 잔 할 틈
  S.move = e => { if (!S.aiming()) return; if (document.pointerLockElement) { if (S.skip) { S.skip = false; return; } if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; const k = X.ms() / 100 * 1.15; S.mx = clamp(S.mx + e.movementX * k, 0, innerWidth); S.my = clamp(S.my + e.movementY * k, 0, innerHeight); } else { S.skip = true; S.mx = e.clientX; S.my = e.clientY; } };

  /* ---- 진행 ---- */
  S.next = () => {
    X.qdReset(); QD.st = 'wait'; $('qdTxt').classList.remove('on'); X.clearShots(); hideHeads();
    if (!BF.p2) { if (BF.hp <= SK_DARK) { BF.p2 = true; return go('out'); } return throwStart(); }
    if (S.lampTo > .5) return go('out'); if (BF.hp <= 1) return go('fin'); darkStart();
  };
  const go = st => { X.go(st); S.f = {}; $('skX').classList.toggle('on', S.aiming()); }, once = (k, t, fn) => { if (BF.t >= t && !S.f[k]) { S.f[k] = 1; fn(); } };

  function throwStart() {
    S.wave++; const w = Math.min(3, S.wave), n = [2, 4, 5][w - 1], gap = [.95, .78, .66][w - 1]; BF.flight = [2.05, 1.85, 1.65][w - 1]; S.miss = 0; let prev = 9;
    for (let i = 0; i < n; i++) { let l; do l = rnd(-1, 1); while (Math.abs(l - prev) < .55); prev = l;
      BF.list.push({ i, sk: true, at: .55 + i * gap, st: 'wait', u: 0, lane: l, up: rnd(.35, 1.25), pos: V3(), from: V3(), g: null, side: i % 2 ? 'Left' : 'Right', spin: rnd(5, 8) * (i % 2 ? 1 : -1), tilt: rnd(-.5, .5), sx: rnd(-1.5, 1.5) }); }
    S.gap = gap; go('throw');
  }
  function bottlePath(p) {                                                // 손 → 크게 휘어 올랐다가 → 눈앞
    const e = X.camBase, s = Math.sin(p.u * Math.PI); p.pos.lerpVectors(p.from, _a.set(e.x + p.lane * .42, e.y - .12, e.z - .95), p.u); p.pos.x += p.lane * 1.9 * s; p.pos.y += p.up * s;
  }
  const freeB = (p, off = true) => { if (p.g) { if (off) p.g.visible = false; p.g.busy = false; p.g = null; } };
  function shatter(p, big) {
    const d = p.pos.distanceTo(X.camBase), k = clamp(d / 7, .3, 1.5); X.sparks(p.pos, big ? 44 : 38, 1.25 * k, 0xcfe6d2); X.sparks(p.pos, 30, .85 * k, 0xc98a34); VFX.flare(p.pos, d * .085, [.9, .7, .4], .10, .1); X.puff(p.pos, 0xb07a34, .1, .55 * k, .45, .35); sfxGlass(panOf(p.pos));
  }
  function throwStep(dt) {
    const e = X.enemy(); let left = 0, thr = null, goal = null;
    for (const p of BF.list) {
      if (p.st === 'wait' && BF.t >= p.at - .42) { p.st = 'pre'; p.g = S.bottles.find(g => !g.busy) || null; if (p.g) { p.g.busy = true; p.g.visible = true; } }
      if (p.st === 'pre') { X.hand(p.side, p.pos); goal = p; if (BF.t >= p.at) { p.st = 'fly'; p.from.copy(p.pos); X.sfxThrow(); } }
      else if (p.st === 'fly') { p.u += dt / BF.flight; bottlePath(p); if (p.u >= 1) { p.st = 'done'; S.miss++; shatter(p, true); freeB(p); if (!X.playerHit('bottle')) return; } }
      if (p.st === 'wait' && !goal) goal = p;
      if (p.st !== 'done') left++;
      const a = BF.t - (p.at - .42); if (a >= 0 && a < .75) thr = { side: p.side, u: a / .75 };
      if (p.g) { p.g.position.copy(p.pos); const sp = p.st === 'fly' ? p.u * p.spin * 1.7 : 0; p.g.rotation.set(sp, p.tilt, p.tilt + (p.st === 'fly' ? sp * .22 : 0)); }
    }
    if (goal) S.ex += (goal.sx - S.ex) * clamp(dt * 3.4, 0, 1);          // 바 뒤에서 옆걸음을 치며 던진다
    e.throwU = thr;
    if (!left) { e.throwU = null; if (S.miss) { BF.after = .7; go('clear'); X.laugh(.5); } else { S.stat.open++; e.hurt = 1; X.sfxLeather(); go('open'); } }
  }
  function openStep() {                                                   // 다 떨어뜨렸다: 해골이 빈손으로 멈춘 틈
    const e = X.enemy(); e.hurt = Math.max(e.hurt || 0, .55); once('b', .12, () => X.laugh(.35));
    if (BF.t > 2.0) { BF.after = .4; go('clear'); }
  }
  function shootBoss() {                                                  // 화면에서 머리·가슴과의 거리로 가린다
    const e = X.enemy(), H = innerHeight, sc = o => { _a.copy(o).project(cam); return [(_a.x * .5 + .5) * innerWidth, (-_a.y * .5 + .5) * H]; }, px = m => m / (e.position.distanceTo(X.camBase) * Math.tan(cam.fov * Math.PI / 360)) * H * .5;
    e.B.Head.getWorldPosition(_b); _b.y += .16; const [hx, hy] = sc(_b), hr = px(.21), tol = X.rifle() ? 1.35 : 1; if (Math.hypot(S.mx - hx, S.my - hy) < hr * tol) return 'head';
    const [cx, cy] = sc(e.B.Spine2.getWorldPosition(_b)); return Math.abs(S.mx - cx) < px(.34) * tol && S.my > hy && S.my < cy + px(.62) ? 'chest' : null;
  }

  /* ---- 2막 ---- */
  const base = () => _b.set(EN.x, 0, eyeZ() - HZ);
  function darkStart() {
    const lv = SK_DARK - BF.hp; S.lv = lv; S.real = (Math.random() * 3) | 0; S.mix = 2 + lv; S.mixD = [.52, .42, .35][Math.min(2, lv)]; S.win = [3.6, 3.0, 2.5][Math.min(2, lv)]; S.mixN = 0; S.mixT = 0; S.rush = 0; S.cl = 0; S.clN = 0;
    S.heads.forEach((h, i) => { h.real = i === S.real; h.slot = h.from = h.to = i; h.u = 1; h.st = 'live'; h.k = 0; h.open = 0; h.w.visible = true; h.p.set(EN.x, 1.7, eyeZ() - HZ - 1.6); h.ph = rnd(0, 6); });
    go('dark'); sfxFlame(0, .6);
  }
  const slotPos = (h, out) => { const b = base(), a = SLOT[h.from], c = SLOT[h.to], k = ease(clamp(h.u, 0, 1)), s = Math.sin(k * Math.PI); return out.set(b.x + lerp(a[0], c[0], k), lerp(a[1], c[1], k) + h.arc * .5 * s, b.z + h.arc * 1.0 * s); };
  function darkStep(dt) {
    const T = BF.t, IN = .85, mixEnd = IN + S.mix * S.mixD;
    if (T > IN && S.mixN < S.mix && T >= IN + S.mixN * S.mixD) {           // 두 머리가 서로 자리를 바꾼다
      S.mixN++; const i = (Math.random() * 3) | 0, j = (i + 1 + ((Math.random() * 2) | 0)) % 3, a = S.heads[i], b = S.heads[j]; for (const h of S.heads) { h.from = h.to = h.slot; h.u = 1; }
      a.to = b.slot; b.to = a.slot; a.slot = a.to; b.slot = b.to; a.u = b.u = 0; a.arc = 1; b.arc = -1; sfxFlame(panOf(a.p), .25);
    }
    const live = T - mixEnd - .15, r = S.heads[S.real];
    if (live > 0 && live < S.win) {                                       // 진짜만 이를 부딪친다: 짧게 다섯 번, 쉬고, 다시
      S.cl -= dt; if (S.cl <= 0) { S.clN++; r.open = 1; sfxClack(panOf(r.p)); S.cl = S.clN % 5 ? .105 : [.42, .5, .58][Math.min(2, S.lv)]; }
    }
    if (live >= S.win && !S.rush) { S.rush = .001; sfxFlame(panOf(r.p), .9); X.laugh(.7); }
    if (S.rush) { S.rush += dt / .55; r.open = 1; if (S.rush >= 1) { S.stat.bite++; burst(r, false); hideHeads(); S.rush = 0; BF.after = 1.1; go('clear'); X.playerHit('bite'); return; } }      // 못 맞히면 달려들어 문다
    for (const h of S.heads) {
      h.u += dt / S.mixD; h.k += (1 - h.k) * clamp(dt * 3.5, 0, 1); slotPos(h, h.q); h.q.y += Math.sin(X.T() * 2.1 + h.ph) * .055; h.q.x += Math.sin(X.T() * 1.3 + h.ph * 2) * .06;
      if (T < IN) h.p.lerp(h.q, clamp(dt * 5.5, 0, 1)); else h.p.lerp(h.q, clamp(dt * 22, 0, 1));
      if (S.rush && h === r) h.p.lerpVectors(h.q, _a.copy(X.camBase).add(_c.set(0, -.12, -.75)), Math.pow(S.rush, 2.2));
      const cl = h === r && live > 0; h.open = Math.max(0, h.open - dt * 11); pose(h, cl);
    }
  }
  function pose(h, cl) { h.w.position.copy(h.p); h.w.lookAt(X.camBase); h.w.rotateZ(Math.sin(X.T() * 1.7 + h.ph) * .07); if (cl) { h.w.rotateX(-h.open * .09); h.w.position.y += h.open * .025; }; if (h.jaw) h.jaw.rotation.y = .2 - h.open * .5; h.fire.u.k.value = h.k; h.fire.u.a.value = 1; }
  function burst(h, good) { const d = h.p.distanceTo(X.camBase); VFX.spark(h.p, 1.1, true); VFX.flare(h.p, d * .4, [.4, 1.3, 3.4], .3, .8); X.sparks(h.p, 40, 1.2, 0x6fb4ff); if (good) { X.shock(h.p, .04, .5); X.sparks(h.p, 26, 1.0, 0xe8dcc0); } h.st = 'off'; h.w.visible = false; sfxFlame(panOf(h.p), 1); }
  function shootHead() {
    const H = innerHeight; let best = null, bd = 1e9;
    for (const h of S.heads) { if (h.st !== 'live') continue; _a.copy(h.p); _a.y += .04; const d = _a.distanceTo(X.camBase); _a.project(cam); const r = .31 / (d * Math.tan(cam.fov * Math.PI / 360)) * H * .5 * (X.rifle() ? 1.25 : 1.08), q = Math.hypot((_a.x * .5 + .5) * innerWidth - S.mx, (-_a.y * .5 + .5) * H - S.my); if (q < r && q < bd) { bd = q; best = h; } }
    return best;
  }
  function headHit(h) {
    if (h.real) { S.stat.real++; burst(h, true); X.crack(); BF.hp = Math.max(1, BF.hp - 1); X.hud(); BF.shake = Math.max(BF.shake, .5); X.flash(.35, 200); for (const q of S.heads) if (q.st === 'live') q.st = 'fade'; BF.after = 1.35; go('dres'); X.laugh(.4); }
    else { S.stat.fake++; burst(h, false); X.laugh(.9); for (const q of S.heads) if (q.st === 'live') q.st = 'fade'; BF.after = 1.35; go('dres'); X.playerHit('fake'); }
  }

  /* ---- 방아쇠 ---- */
  S.fire = () => {
    if (!S.on || !['throw', 'open', 'dark'].includes(BF.st) || S.cool > 0 || X.drinking()) return; if (!document.pointerLockElement) lock();
    S.stat.shot++; const rf = X.rifle(); S.cool = rf ? .5 : .27; X.shoot(rf);
    const dir = _c.set(S.mx / innerWidth * 2 - 1, 1 - S.my / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize().clone(), far = V3().copy(cam.position).addScaledVector(dir, 13.5 / Math.max(.2, -dir.z)); let end = far;
    if (BF.st === 'throw') {
      let got = null, gd = 1e9; const H = innerHeight;
      for (const p of BF.list) { if (p.st !== 'fly') continue; const d = p.pos.distanceTo(cam.position); _a.copy(p.pos).project(cam); const r = Math.max(.24 / (d * Math.tan(cam.fov * Math.PI / 360)) * H * .5, H * .034) * (rf ? 1.4 : 1.12), q = Math.hypot((_a.x * .5 + .5) * innerWidth - S.mx, (-_a.y * .5 + .5) * H - S.my); if (q < r && q < gd) { gd = q; got = p; } }
      if (got) { S.stat.hit++; end = got.pos.clone(); got.st = 'done'; shatter(got); freeB(got); BF.shake = Math.max(BF.shake, .16); } else thud(far);
    } else if (BF.st === 'open') {
      const k = shootBoss(); if (k) { const e = X.enemy(), dmg = k === 'head' || rf ? 2 : 1; e.B[k === 'head' ? 'Head' : 'Spine2'].getWorldPosition(far); if (k === 'head') far.y += .12; BF.hp = Math.max(SK_DARK, BF.hp - dmg); X.hud(); X.crack(); X.sparks(far, 44, 1.3, 0xe8dcc0); VFX.flare(far, 1.1, [1.5, 1.1, .6], .14, .4); X.shock(far, .03, .45); X.flash(.4, 220); e.hurt = 1; e.kick = 1; BF.shake = Math.max(BF.shake, .5); if (dmg > 1) QD.slowT = .5; BF.after = 1.35; go('clear'); } else thud(far);
    } else { const h = shootHead(); if (h) { end = h.p.clone(); X.tracer(end); headHit(h); return; } thud(far); }
    X.tracer(end);
  };
  const thud = p => { X.sparks(p, 8, .6, 0xc09060); X.puff(p, 0x9a7a54, .08, .4, .6, .3); };

  /* ---- 매 프레임 ---- */
  S.step = dt => {                                                        // true = 이 막이 처리했다
    S.cool = Math.max(0, S.cool - dt); const st = BF.st, e = X.enemy();
    if (X.drinking()) { BF.t -= dt; }
    else if (st === 'intro') { if (BF.t > (BF.p2 ? .5 : 1.7)) S.next(); }
    else if (st === 'throw') throwStep(dt);
    else if (st === 'open') openStep();
    else if (st === 'dark') darkStep(dt);
    else if (st === 'dres') { for (const h of S.heads) if (h.st === 'fade') { h.k = Math.max(0, h.k - dt * 2.4); h.p.y += dt * .5; pose(h, false); h.w.scale.setScalar(clamp(h.k * 1.6, .01, 1)); if (h.k <= .02) { h.st = 'off'; h.w.visible = false; } } if (BF.t > BF.after) S.next(); }
    else if (st === 'out') {                                              // 등불이 하나씩 죽고, 어둠 속에서 자리가 바뀐다
      once('l', .1, () => { X.aura(true); X.laugh(1); X.boom(); X.shock(_a.copy(e.position).setY(e.position.y + 1.1), .05, .9); }); S.lampTo = 0;
      const k = clamp((BF.t - .5) / 1.5, 0, 1), n = Math.floor(k * 5); if (n !== S.f.n) { S.f.n = n; if (n) { sfxLampOff(); S.flick = 1; } } S.flick = Math.max(0, S.flick - dt * 6);
      S.lamp = Math.max(0, 1 - n / 5 - S.flick * .12 * (n < 5 ? Math.random() : 0)); hall().dim(S.lamp);
      once('d', 2.35, () => { X.aura(false); if (S.side !== 'door') side('door'); hall().dim(0); e.visible = false; sfxFlame(0, .4); }); if (BF.t > 3.0) S.next();
    } else if (st === 'fin') {                                            // 등 하나가 켜진다
      once('q', .02, () => { e.visible = false; }); once('m', .75, () => { e.visible = true; X.aura(true); X.lampOn(); S.lampOne = 1; }); if (BF.t > 2.0) { X.clearShots(); X.qdReset(); X.toDuel(); go('duel'); document.body.classList.remove('skl'); unlock(); }
    } else if (st === 'clear') { if (BF.t > BF.after) S.next(); }
    else return false;
    if (st !== 'duel') { const nx = S.mx / innerWidth * 2 - 1, ny = 1 - S.my / innerHeight * 2; S.cs.x += (nx - S.cs.x) * clamp(dt * 5, 0, 1); S.cs.y += (ny - S.cs.y) * clamp(dt * 5, 0, 1); }
    return true;
  };
  S.frame = dt => {                                                       // 자세·불빛·조준점 (결투 중에도)
    const e = X.enemy(), bar = S.side === 'bar'; e.position.x = EN.x + S.ex; e.position.y += bar ? X.BART_Y + Math.abs(Math.sin(X.T() * 7)) * .015 * clamp(Math.abs(S.ex), 0, 1) : 0; if (!bar) S.ex = 0;
    const L = hall().lights, dark = S.lamp < .02;
    if (dark && S.heads) {
      const fin = BF.p2 && BF.hp <= 1 && S.lampOne && e.visible; sconce.visible = !!fin;
      if (fin) { const p = sconce.position.set(EN.x - 1.95, 2.24, -27.62); hall().put(0, p.x + .25, p.y + .15, p.z + .7, 0xffb468, 21 + Math.sin(X.T() * 13) * 1.2, 14); hall().put(1, EN.x + 1.3, 2.7, EN.z + 2.6, 0xffc48a, 21, 9); hall().put(2, EN.x, 1, EN.z, 0, 0, 1); }
      else S.heads.forEach((h, i) => hall().put(i, h.p.x, h.p.y + .22, h.p.z + .42, 0x4a92ff, h.w.visible ? 3.6 * h.k * (.88 + .12 * Math.sin(X.T() * 17 + i * 2)) : 0, 9));
    }
    if (S.aiming()) { const x = $('skX'); x.style.transform = `translate(${S.mx}px,${S.my}px) scale(${1 + S.cool * 1.6})`; x.classList.toggle('on', BF.st !== 'out'); }
  };
  S.fov = () => S.side === 'bar' ? 17 : 24;
  S.look = c => { const a = S.aiming() || S.lampTo < .5; if (!a) return c; c.x = EN.x + S.cs.x * 1.1; c.y = (S.side === 'bar' ? 2.0 : 1.62) + S.cs.y * .45; c.z = EN.z; return c; };
  S.finOff = () => { S.lampOne = 0; };
  S.warm = on => { build(); S.warmOn = on; G.visible = on; S.heads.forEach((h, i) => { h.w.visible = on; h.p.set(i - 1, 1.7, -17); h.ph = 0; if (on) { h.k = 1; h.w.position.copy(h.p); h.fire.u.k.value = 1; } }); sconce.visible = on; if (on) sconce.position.set(0, 2, -18); S.bottles.forEach((b, i) => { b.visible = on; b.position.set(i * .3 - .8, 1.4, -15); }); };
  S.build = build; S.shootHead = shootHead; S.shootBoss = shootBoss; S.G = G; return S;
}
