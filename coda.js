/* 일반 엔딩의 뒷부분: 주인공이 바에 두고 나간 권총과 담배 → 아침 → 다음 총잡이가 들어온다 → 5번 방
   좌표는 모두 주점 안(+x = 출입문, -x = 바, +z = 2층 5번 방 쪽) */
import * as THREE from 'three';
import { smokeWisp } from './vfx.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k), seg = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1)), rnd = (a, b) => a + Math.random() * (b - a);

export function makeCoda(C) {
  const { saloon, cam, setCam, bartender, sfx } = C, TOP = 1.256, GUN = V3(-6.56, TOP + .022, 1.30), CIG = V3(-6.40, TOP + .008, 1.02), DOOR5 = V3(-1.7, 3.55, 9.40);
  const g = new THREE.Group(); g.visible = false; saloon.add(g);

  /* 권총 · 담배 · 술잔 */
  const gun = new THREE.Group(); { const m = C.gun(); m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), s = bb.getSize(V3(0, 0, 0)), c = bb.getCenter(V3(0, 0, 0)); m.position.sub(c); const w = new THREE.Group(); w.add(m); w.rotation.z = Math.PI / 2; w.position.y = s.x / 2 - .022; w.scale.setScalar(.30 / Math.max(s.y, s.z)); w.position.y = s.x / 2 * w.scale.x - .022; gun.add(w); } g.add(gun);
  const cig = C.cig(); cig.scale.setScalar(.46); cig.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(cig);
  const ember = new THREE.Mesh(new THREE.SphereGeometry(.0042, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.1, .15) })); g.add(ember);
  const glass = C.glass(); glass.traverse(o => { if (o.isMesh) { o.material.color.set(0x5d6a66); o.material.opacity = .20; } }); g.add(glass); const drink = new THREE.Mesh(new THREE.CylinderGeometry(.0345, .032, .03, 26), new THREE.MeshStandardMaterial({ color: 0x6a2604, emissive: 0x3a1402, roughness: .3 })); drink.position.y = .028; glass.add(drink);

  /* 연기: 담배 끝에서 한 줄기, 5번 방 문틈에서 바닥을 따라 */
  const pool = Array.from({ length: 44 }, (_, i) => { const m = smokeWisp(i); m.visible = false; m.renderOrder = 12; g.add(m); return { m, t: 9, life: 1, v: V3(0, 0, 0), s0: 0, s1: 0, op: 0 }; }); let ix = 0;
  const wisp = (p, v, s0, s1, life, op) => { const e = pool[ix++ % pool.length]; e.t = 0; e.life = life; e.v.copy(v); e.s0 = s0; e.s1 = s1; e.op = op; e.m.position.copy(p); e.rz = rnd(0, 6.28); e.m.material.uniforms.seed.value = rnd(0, 90); e.m.visible = true; };
  const qc = new THREE.Quaternion(), qz = new THREE.Quaternion(), Z = V3(0, 0, 1);
  const smokeStep = (dt, T) => { saloon.getWorldQuaternion(qc).invert().multiply(cam.quaternion); for (const e of pool) { if (!e.m.visible) continue; e.t += dt; const k = e.t / e.life; if (k >= 1) { e.m.visible = false; continue; } e.m.position.addScaledVector(e.v, dt); e.m.position.x += Math.sin(T * 1.4 + e.s1 * 60 + k * 5) * dt * .012 * k; const U = e.m.material.uniforms; U.age.value = k; e.m.quaternion.copy(qc).multiply(qz.setFromAxisAngle(Z, e.rz)); U.op.value = e.op * Math.sin(Math.min(1, k * 1.5 + .06) * Math.PI) ** .8; e.m.scale.setScalar(lerp(e.s0, e.s1, k)); } };
  let acc = 0; const TIPV = V3(0, 0, 0), tip = () => { cig.updateMatrix(); return TIPV.set(.262, 0, 0).applyMatrix4(cig.matrix); };
  const cigSmoke = (dt, on = 1) => { tip(); ember.position.copy(TIPV); ember.visible = on > 0; acc -= dt; if (on && acc <= 0) { acc = .075; wisp(TIPV.clone().add(V3(0, .006, 0)), V3(rnd(-.006, .006), rnd(.10, .13), rnd(-.006, .006)), .014, .085, 2.6, .50 * on); } };

  /* 5번 방: 문 아래 틈으로 새는 불씨 빛 */
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .014), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); slit.position.set(DOOR5.x, DOOR5.y + .010, DOOR5.z - .095); slit.rotation.y = Math.PI; g.add(slit);
  const glow = new THREE.PointLight(0xff4a14, 0, 1.6, 1.8); glow.position.set(DOOR5.x, DOOR5.y + .035, DOOR5.z - .20); g.add(glow);

  const w = V3(0, 0, 0), w2 = V3(0, 0, 0), look = (p, l, f) => { saloon.updateMatrixWorld(); setCam(saloon.localToWorld(p.clone()), saloon.localToWorld(l.clone()), f); };
  const K = { g, gun, cig, glass, look, GUN, CIG, walker: null };
  K.lay = () => { g.visible = true; gun.position.copy(GUN); gun.rotation.set(0, 2.35, 0); cig.position.copy(CIG); cig.rotation.set(0, 2.2, .06); glass.position.set(-6.72, TOP, .72); glow.intensity = 0; slit.material.color.setScalar(0); pool.forEach(e => { e.m.visible = false; }); };
  K.smoke = (dt, T, on) => { cigSmoke(dt, on); smokeStep(dt, T); };

  /* 다음 총잡이: 모자 쓴 그림자. 얼굴은 끝까지 보여 주지 않는다 */
  const step = { p: 0 }; K.enter = e => { K.walker = e; e.reset(); e.style = ''; e.visible = true; saloon.add(e); e.npc = { t: 0, seed: 1, ph: 0, moving: false, talk: false, look: 0 }; e.holster.visible = false; step.p = 0; };
  K.walk = (dt, from, to, u, v) => { const e = K.walker, N = e.npc; e.position.set(lerp(from[0], to[0], u), 0, lerp(from[1], to[1], u)); e.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1]); N.moving = v > .02; if (N.moving) { N.ph += dt * v * 5.0; if (N.ph - step.p > Math.PI) { step.p = N.ph; sfx.step(.34); sfx.spur(); } } };
  K.gone = () => { const e = K.walker; if (!e) return; delete e.npc; e.visible = false; C.home.add(e); K.walker = null; g.visible = false; };

  /* 해골의 손: 권총을 덮어 바 안쪽으로 끌어간다 (index.html 의 바텐더 동작이 이 값을 읽는다) */
  K.hand = null;      // { reach, pull }
  K.grab = (a, u) => { const h = K.hand; if (!h) return; const top = lerp(.10, 0, h.reach); a.position.set(-.36 + .03 * h.pull, 1.482 + top, lerp(.74, 1.18, h.reach) - .52 * h.pull); a.rotation.set(0, 0, 0); u.h.rotation.set(.10, .12, 0); u.fa.rotation.set(1.12, .05, 0); };
  K.shove = a => { const q = K.hand.push * (1 - 0); a.position.x += -.30 * q; a.position.z += .30 * q; };
  K.gunPull = k => { gun.position.set(GUN.x - .52 * k, GUN.y, GUN.z - .03 * k); };

  K.day = done => {
    let wt = 0, knock = 0; const lampY = 1.5; let T = 0;
    const base = (t, dt) => { T += dt; };
    return [
      // 같은 자리, 아침. 총과 꽁초만 남아 있다 → 그 너머로 문이 열린다
      { d: 8.6, on() { C.toDay(); K.lay(); cig.scale.x = .20; K.enter(C.next()); K.walker.visible = false; C.fade(0, 2400); }, up(t, k, dt) { base(t, dt); K.smoke(dt, T, 1); const e = ease(k); look(V3(-7.42, 1.49, 1.50 - .06 * e), V3(0, lerp(.72, .84, e), .42 - .30 * e), lerp(38, 35, e));
          if (t > 4.7) { if (!wt) sfx.door(); wt += dt; C.doors(wt, .55, 1.5); K.walker.visible = true; const u = clamp((t - 4.8) / 4.6, 0, 1); K.walk(dt, [10.2, -.6], [5.2, -.45], u, u > 0 ? 1.1 : 0); } } },
      // 문 쪽에서: 넓은 주점, 바 안쪽의 해골
      { d: 5.0, up(t, k, dt) { base(t, dt); wt += dt; C.doors(wt, .55, 1.5); K.smoke(dt, T, 1); const u = clamp(t / 5.4, 0, 1); K.walk(dt, [6.2, -.45], [-1.2, .55], u, 1.37); look(V3(8.1 - .5 * ease(k), 1.12, -1.15), V3(-5.5, 1.62, .9), lerp(44, 40, ease(k))); } },
      // 바 위: 뼈만 남은 손이 총을 치우고 잔을 민다
      { d: 5.2, on() { K.hand = { reach: 0, pull: 0, push: 0 }; K.walker.position.set(-5.35, 0, 1.0); K.walker.npc.moving = false; K.walker.rotation.y = -Math.PI / 2; C.hands(true); }, up(t, k, dt) { base(t, dt); const h = K.hand; h.reach = seg(t, .5, 1.4); h.pull = seg(t, 1.85, 3.5); h.push = seg(t, 3.7, 4.4); K.gunPull(h.pull); K.smoke(dt, T, 1); glass.position.set(lerp(-6.72, -6.30, seg(t, 3.7, 4.4)), TOP, lerp(.72, 1.02, seg(t, 3.7, 4.4))); if (t > 1.9 && knock < 1) { knock = 1; sfx.slide(); } if (t > 3.75 && knock < 2) { knock = 2; sfx.clink(); }
          look(V3(-5.62, 2.12 - .05 * k, 1.72), V3(-6.76, 1.27, 1.10), lerp(39, 36, ease(k))); }, off() { gun.visible = false; K.hand = null; } },
      // 어깨 너머의 해골
      { d: 4.8, who: C.SKULL, txt: '솜씨가 좋더군, 일하나 맡기고 싶은데', on() { C.nod(); C.hands(false); }, up(t, k, dt) { base(t, dt); K.smoke(dt, T, 1); look(V3(-4.55 - .12 * ease(k), 1.78, 1.52), V3(-7.8, 1.74, .98), lerp(34, 31, ease(k))); } },
      // 2층 5번 방: 문 아래로 담배 연기가 샌다. 안에서 누가 담배를 빤다
      { d: 9.0, on() { C.hush(); knock = 0; K.walker.visible = false; }, up(t, k, dt) { base(t, dt); K.smoke(dt, T, 0); const e = ease(k); const e2 = seg(t, .9, 4.0); look(V3(-1.62 + .30 * e2, 5.10 - .98 * e2 , 8.02 - .30 * e2 - .02 * t), V3(-1.70, 5.12 - 1.34 * e2, 9.4), lerp(37, 41, e2));
          acc -= 0; K.acc5 = (K.acc5 || 0) - dt; if (t > 1.2 && K.acc5 <= 0) { K.acc5 = .13; wisp(V3(DOOR5.x + rnd(-.44, .44), DOOR5.y + .035, DOOR5.z - .15), V3(rnd(-.03, .03), rnd(.05, .12), -rnd(.04, .10)), .06, .46, 3.4, .46); }
          const p = seg(t, 4.5, 5.2) * (1 - seg(t, 5.8, 7.0)) * (.92 + .08 * Math.sin(t * 19)); slit.material.color.setRGB(1.05 * p, .20 * p, .03 * p); glow.intensity = .34 * p; if (t > .9 && knock < 1) { knock = 1; sfx.drag(0); } if (t > 2.5 && knock < 2) { knock = 2; sfx.drag(1); } if (t > 4.3 && knock < 3) { knock = 3; sfx.puff(); } if (t > 7.0 && knock < 4) { knock = 4; sfx.bell(); } if (t > 7.5 && knock < 5) { knock = 5; C.fade(1, 1100); } }, off: () => K.gone() }
    ];
  };
  return K;
}
