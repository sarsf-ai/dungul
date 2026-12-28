// hedĕra — 결투가 벌어지는 큰길. 비늘판벽·허위 전면·현관 마루·처마·간판을 실제 형태로 짓고, 흙길에는 바퀴 자국과 발굽 자국을 새긴다
import * as THREE from 'three';
import { wood, beam, rod } from './saloon.js';
import { VT } from './vfx.js';
import { Bag, box, lathe, extr, tex, grain, rnd, reseed } from './vale.js';

const PI = Math.PI, FX = 11.2, D = 9, DECK = .34, std = o => new THREE.MeshStandardMaterial(o);      // FX: 가게 앞벽의 x · 현관은 그 앞 3.4m
const pick = a => a[(rnd() * a.length) | 0];

export const WETR = { k: { value: 0 }, fl: { value: 0 } };      // 비에 젖은 정도 · 번개
/* ---------- 흙길 ---------- */
const TW = 24, TL = 48;      // 자국 그림 한 장이 덮는 넓이 (m)
function tracks() {          // R 높이 · G 다져지고 젖은 자리 · B 마른 먼지
  return tex(1024, 2048, (x, w, h) => {
    const S = w / TW, X = m => (m + TW / 2) * S; x.fillStyle = 'rgb(128,40,60)'; x.fillRect(0, 0, w, h);
    const blob = (px, py, rx, ry, c, a) => { for (const oy of [-h, 0, h]) { if (py + oy < -ry || py + oy > h + ry) continue; x.save(); x.translate(px, py + oy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); } };
    for (let i = 0; i < 90; i++) { const u = rnd() < .5; blob(rnd(w), rnd(h), rnd(30, 150), rnd(60, 260), u ? '150,20,120' : '108,120,20', rnd(.10, .30)); }
    // 가운데로 다져진 길, 처마 밑으로 쌓인 먼지
    { const g = x.createLinearGradient(X(-5), 0, X(5), 0); g.addColorStop(0, 'rgba(112,96,30,0)'); g.addColorStop(.5, 'rgba(112,96,30,.42)'); g.addColorStop(1, 'rgba(112,96,30,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    // 마차 바퀴 자국: 두 줄씩. 끝과 끝이 이어지도록 세로로 한 바퀴 도는 물결
    const rut = (c, a, k, ph, wd, d) => { for (const s of [-.72, .72]) for (const [dx, lw, col] of [[-.10, .07, `rgba(196,24,130,${.5 * d})`], [.10, .07, `rgba(196,24,130,${.5 * d})`], [0, .13, `rgba(44,150,16,${.8 * d})`], [0, .05, `rgba(18,170,10,${.7 * d})`]]) { x.strokeStyle = col; x.lineWidth = lw * wd * S; x.beginPath(); for (let y = -10; y <= h + 10; y += 10) { const t = y / h * 2 * PI, q = c + s + dx * wd + a * Math.sin(t * k + ph) + .022 * Math.sin(t * 9 + ph * 3) + .007 * Math.sin(t * 31 + s); x.lineTo(X(q), y); } x.stroke(); } };
    rut(-1.9, .5, 1, .4, 1, .62); rut(1.3, .7, 1, 2.2, 1.05, .74); rut(2.6, .9, 2, 4.4, .9, .4); rut(-3.6, .6, 1, 5.2, 1, .45);
    // 발굽 자국: 말이 걸어간 줄
    const hoof = (px, py, a, r) => { for (const oy of [0, -h, h]) { x.save(); x.translate(px, py + oy); x.rotate(a); x.strokeStyle = 'rgba(180,24,120,.4)'; x.lineWidth = r * .5; x.beginPath(); x.arc(0, 0, r * 1.25, 0, 7); x.stroke(); x.strokeStyle = 'rgba(30,140,20,.85)'; x.lineWidth = r * .55; x.beginPath(); x.arc(0, 0, r * .75, PI * .72, PI * 2.28); x.stroke(); x.restore(); } };
    for (let k = 0; k < 7; k++) { let q = rnd(-6, 6), a = rnd(-.06, .06); for (let y = 0; y < h; y += rnd(26, 40)) { q += a; hoof(X(q + (((y / 33) | 0) % 2 ? .17 : -.17)), y, a + rnd(-.2, .2), S * .075); } }
    // 장화 자국: 현관에서 길로
    for (let k = 0; k < 26; k++) { let q = rnd(-9, 9), y = rnd(h), a = rnd(0, 6.28); for (let i = 0; i < 16; i++) { q += Math.sin(a) * .36; y -= Math.cos(a) * .36 * S; a += rnd(-.12, .12); const s = i % 2 ? .11 : -.11; x.save(); x.translate(X(q + Math.cos(a) * s), ((y + Math.sin(a) * s * S) % h + h) % h); x.rotate(a); x.fillStyle = 'rgba(58,110,30,.6)'; x.beginPath(); x.ellipse(0, -S * .05, S * .048, S * .085, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(0, S * .085, S * .036, S * .04, 0, 0, 7); x.fill(); x.restore(); } }
    grain(x, w, h, 5200, ['rgb(190,30,110)', 'rgb(70,90,30)'], .6, 2.2, .3);
  }, 1, 1, false);
}
function soil() {
  return tex(1024, 1024, (x, w, h) => { x.fillStyle = '#8f7558'; x.fillRect(0, 0, w, h);
    grain(x, w, h, 240, ['#7c634a', '#a38a6a', '#6d573f', '#b09a7c'], 20, 110, .16); grain(x, w, h, 11000, ['#5b4733', '#b8a183', '#7a624a', '#c9b699', '#4a3827'], .6, 2.4, .42);
    for (let i = 0; i < 420; i++) { const px = rnd(w), py = rnd(h), r = rnd(1.6, 6.5) * (rnd() < .06 ? 1.8 : 1), c = rnd(92, 168) | 0, a = rnd(3); for (const [dx, dy, col] of [[r * .35, r * .5, 'rgba(34,22,12,.6)'], [0, 0, `rgb(${c + 8},${c - 6},${c - 26})`], [-r * .2, -r * .28, `rgba(${c + 52},${c + 40},${c + 14},.7)`]]) { x.fillStyle = col; x.beginPath(); x.ellipse(px + dx, py + dy, dx < 0 ? r * .5 : r, (dx < 0 ? r * .5 : r) * .76, a, 0, 7); x.fill(); } }
    for (let i = 0; i < 34; i++) { let px = rnd(w), py = rnd(h), a = rnd(6.28); x.strokeStyle = 'rgba(48,32,18,.5)'; x.lineWidth = rnd(.8, 1.8); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 14; k++) { a += rnd(-.8, .8); px += Math.cos(a) * 12; py += Math.sin(a) * 12; x.lineTo(px, py); } x.stroke(); } });
}
function road(root) {
  const map = soil(), mac = tracks(); mac.anisotropy = map.anisotropy = 16;
  const m = std({ map, roughness: 1 }); m.onBeforeCompile = s => { s.uniforms.mac = { value: mac }; s.uniforms.wetK = WETR.k; s.uniforms.wetF = WETR.fl; s.uniforms.wetT = VT;
    s.vertexShader = 'varying vec3 vGp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      varying vec3 vGp; uniform sampler2D mac; uniform float wetK, wetF, wetT; float pud = 0.;
      vec4 mc(vec2 p){ return texture2D(mac, vec2(p.x / ${TW}. + .5, p.y / ${TL}.)); }
      vec3 so(vec2 p){ vec2 q = vec2(p.x * .81 - p.y * .59, p.x * .59 + p.y * .81); return mix(texture2D(map, p / 2.9).rgb, texture2D(map, q / 6.7).rgb, .42); }
      float hg(vec2 p){ return mc(p).r * .085 * (1. - .62 * wetK) + dot(so(p), vec3(.34)) * .030; }`)
      .replace('#include <map_fragment>', `vec4 mk = mc(vGp.xz); vec3 sb = so(vGp.xz);
        float big = texture2D(mac, vGp.xz / 131. + .37).r; sb *= .72 + big * .56;
        sb = mix(sb, sb * vec3(.60, .54, .50), clamp((mk.g - .16) * 1.5, 0., 1.)); sb = mix(sb, sb * vec3(1.20, 1.17, 1.12) + .015, clamp((mk.b - .24) * 1.7, 0., 1.)); sb *= .74 + mk.r * .52;
        if (wetK > .001) { float lowr = texture2D(mac, vec2(vGp.x / ${TW}. + .5, vGp.z / ${TL}.), 5.).r; pud = smoothstep(.505, .435, lowr * .8 + mk.r * .2 + (big - .5) * .62 + (sb.r - .3) * .06) * smoothstep(.15, 1., wetK); sb *= mix(vec3(1.), mix(vec3(.21, .185, .170), vec3(.085, .085, .095), pud) * mix(1., 1. / (.74 + mk.r * .52), .75) * (1. - .30 * clamp((mk.b - .24) * 1.7, 0., 1.)), wetK); }
        diffuseColor.rgb *= sb;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(.86, .16, pud), wetK);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (wetK > .001) { float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.); totalEmissiveRadiance += (vec3(.115, .135, .17) + wetF * vec3(.55, .65, .85)) * (fr * mix(.16, .95, pud) + .10 * pud) * wetK; }`)
      .replace('#include <opaque_fragment>', 'if (wetK > .001) { float lw = dot(outgoingLight, vec3(.3, .6, .1)); outgoingLight /= 1. + max(lw - .16, 0.) * 2.4 * wetK * (1. - wetF * .5); }\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', `{ float e = max(.016, length(fwidth(vGp.xz)) * .7), h0 = hg(vGp.xz); vec2 g = vec2(hg(vGp.xz + vec2(e, 0.)) - h0, hg(vGp.xz + vec2(0., e)) - h0) / e; if (wetK > .001) { vec2 q = vGp.xz; q += vec2(sin(q.y * 3.1 + wetT * 1.7), cos(q.x * 2.7 - wetT * 1.4)) * .16; vec2 w = vec2(0.); for (int i = 0; i < 5; i++) { float n = float(i), an = n * 2.4 + .5; vec2 d = vec2(cos(an), sin(an)); w += d * cos(dot(q, d) * (7. + n * 6.3) + wetT * (5. + n * 1.7)); } g = mix(g, w * .022 / (1. + e * 26.), pud * wetK); } normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1., -g.y)), 0.)).xyz); }`); };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(860, 860), m); g.rotation.x = -PI / 2; g.position.set(0, 0, -20); g.receiveShadow = true; root.add(g);
}

/* ---------- 가게 ---------- */
function sign(txt, k) {
  return tex(1024, 192, (x, w, h) => { const [bg, fg, ln] = [['#3b2a1d', '#d9c08c', '#a98a52'], ['#26302f', '#d8cdb0', '#8f8a6c'], ['#c0af8a', '#3a241a', '#5a3a28'], ['#4b201a', '#dcc394', '#a8814e']][k % 4];
    x.fillStyle = bg; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 48) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, y, w, 3); }
    x.strokeStyle = ln; x.lineWidth = 5; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 2; x.strokeRect(24, 24, w - 48, h - 48);
    x.font = `bold ${txt.length > 11 ? 88 : 106}px Georgia, 'Noto Serif KR', serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; try { x.letterSpacing = '10px'; } catch (e) {} x.fillStyle = 'rgba(0,0,0,.5)'; x.fillText(txt, w / 2 + 5, h / 2 + 8); x.fillStyle = fg; x.fillText(txt, w / 2, h / 2 + 4);
    grain(x, w, h, 420, [bg, '#1a110a'], 1, 5, .55); grain(x, w, h, 40, ['#d2bd94', '#140c06'], 12, 60, .10); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(20,12,6,${rnd(.1, .4)})`; x.fillRect(rnd(w), rnd(h), rnd(20, 140), rnd(.6, 2)); } });
}
const paneTex = on => tex(256, 320, (x, w, h) => { const g = x.createRadialGradient(w * .5, h * .55, 8, w / 2, h / 2, h * .7); on ? (g.addColorStop(0, '#ffcf86'), g.addColorStop(.5, '#b87430'), g.addColorStop(1, '#3e2210')) : (g.addColorStop(0, '#2c3334'), g.addColorStop(1, '#10100f')); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (const s of [0, 1]) { x.fillStyle = on ? 'rgba(120,70,34,.72)' : 'rgba(112,98,78,.62)'; x.beginPath(); const X = q => s ? w - q : q; x.moveTo(X(0), 0); x.lineTo(X(w * .52), 0); x.quadraticCurveTo(X(w * .42), h * .5, X(w * .12), h * .78); x.lineTo(X(w * .14), h); x.lineTo(X(0), h); x.fill(); for (let i = 1; i < 6; i++) { x.strokeStyle = 'rgba(20,10,4,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(X(w * .09 * i), 0); x.quadraticCurveTo(X(w * .07 * i), h * .5, X(w * .022 * i), h * .78); x.stroke(); } }
  grain(x, w, h, 200, ['#120b06', '#cdbb98'], 1, 9, .12); });

function shop(B, M, s, z, len, h, k, near, name) {
  const n = -s, at = (m, g, u, y, v = 0, ry = 0, rz = 0, rx = 0) => B.add(m, g, s * u, y, z + v, ry, rz, rx), paint = M.paint[k % M.paint.length], trim = M.trim[(k >> 1) % M.trim.length];
  // 문과 창 자리
  const dz = (k % 3 - 1) * len * .24, dw = k % 4 === 1 ? 1.7 : 1.15, open = [[dz - dw / 2, dz + dw / 2, 0, 2.55]], wins = [];
  for (let i = 0, c = Math.max(2, Math.floor(len / 2.5)); i < c; i++) { const v = -len / 2 + len * (i + .5) / c, w = 1.12; if (Math.abs(v - dz) > dw / 2 + w / 2 + .3) wins.push([v, 1.15, w, 1.55]); if (h > 4.7) wins.push([v, 3.95 + .35, .92, Math.min(1.35, h - 4.75)]); }
  for (const [v, y, w, q] of wins) open.push([v - w / 2, v + w / 2, y, y + q]);
  // 몸체와 비늘판벽
  at(near ? M.inner : paint, box(D, h, len, 1.6), FX + .06 + D / 2, h / 2);
  const top = h + 1.55;
  if (near) for (let y = DECK + .08; y < top - .1; y += .2) { const cut = open.filter(o => y > o[2] - .06 && y < o[3] + .06).sort((a, b) => a[0] - b[0]); let a = -len / 2; for (const [p, q] of [...cut.map(o => [o[0], o[1]]), [len / 2, 0]]) { if (p - a > .05) at(paint, beam(.045, .215, p - a, 1.5), FX, y, (a + p) / 2, 0, n * .13); a = q; } }
  at(near ? M.inner : paint, box(.16, top - h + .1, len, 1.6), FX + .14, (top + h) / 2);
  for (const e of [-1, 1]) at(trim, beam(.12, top - DECK, .2), FX - .03, (top + DECK) / 2, e * (len / 2 - .1));
  // 허위 전면의 마무리: 계단식 · 박공 · 처마돌림
  const kind = k % 3, cw = kind === 0 ? len : len * .5; at(trim, beam(.34, .12, len + .28), FX - .08, top + .02); at(trim, beam(.2, .22, len + .1), FX - .04, top - .16);
  if (kind === 1) { at(paint, box(.16, .62, cw, 1.5), FX + .04, top + .36); at(trim, beam(.34, .12, cw + .26), FX - .06, top + .7); at(trim, beam(.14, .6, .16), FX - .02, top + .36, cw / 2 - .08); at(trim, beam(.14, .6, .16), FX - .02, top + .36, -cw / 2 + .08); }
  if (kind === 2) { const g = new THREE.Shape(); g.moveTo(-cw / 2, 0); g.lineTo(cw / 2, 0); g.lineTo(0, .95); g.closePath(); at(paint, extr(g, .14, 1.5), FX + .04, top + .07, 0, PI / 2); for (const e of [-1, 1]) at(trim, beam(.3, .1, Math.hypot(cw / 2, .95) + .16), FX - .04, top + .57, e * cw / 4, 0, 0, e * Math.atan2(.95, cw / 2)); }
  if (near) for (let i = 0, c = Math.round(len / .62); i <= c; i++) { const v = (i / c - .5) * (len - .24); at(trim, box(.2, .2, .07), FX - .13, top - .13, v); at(trim, box(.1, .12, .07), FX - .09, top - .28, v); }
  // 간판
  const sw = Math.min(len - 1, 6.6), sm = std({ map: sign(name, k), roughness: .88 }), sp = new THREE.PlaneGeometry(sw, .98); at(M.dark, box(.07, 1.12, sw + .14), FX - .10, h + .86); at(sm, sp, FX - .142, h + .86, 0, n * PI / 2);
  for (const e of [-1, 1]) { at(trim, beam(.11, .09, sw + .2), FX - .12, h + .86 + e * .55); at(trim, beam(.11, 1.16, .09), FX - .12, h + .86, e * (sw / 2 + .06)); }
  // 창
  for (const [v, y, w, q] of wins) { const c = y + q / 2, on = rnd() < .34; at(on ? M.lit : M.pane, new THREE.PlaneGeometry(w, q), FX + .015, c, v, n * PI / 2);
    for (const e of [-1, 1]) { at(trim, beam(.09, q + .1, .12), FX - .05, c, v + e * (w / 2 + .04)); } at(trim, beam(.15, .07, w + .36), FX - .08, y - .05, v); at(trim, beam(.10, .16, w + .24), FX - .05, y + q + .08, v); at(trim, beam(.2, .05, w + .4), FX - .09, y + q + .185, v);
    at(trim, beam(.05, q, .035), FX - .01, c, v); at(trim, beam(.06, .05, w), FX - .012, c, v);
    if (near && y > 3 && k % 2) for (const e of [-1, 1]) { at(paint, beam(.05, q, .4), FX - .06, c, v + e * (w / 2 + .3)); for (let j = 0; j < 7; j++) at(paint, beam(.03, .05, .32), FX - .092, y + .12 + j * (q - .2) / 6.5, v + e * (w / 2 + .3), 0, n * .5); } }
  // 문
  { const y = DECK + 1.1, hf = dw > 1.4 ? [-1, 1] : [0]; for (const e of hf) { const w = hf.length > 1 ? dw / 2 : dw, v = dz + e * dw / 4; at(M.door, beam(.06, 2.2, w - .02), FX + .03, y, v); for (const [yy, q] of [[-.62, .72], [.36, .9]]) { at(yy > 0 ? M.pane : M.dark, box(.02, q, w - .34), FX - .005, y + yy, v); at(M.door, beam(.05, .06, w - .3), FX - .01, y + yy + q / 2, v); at(M.door, beam(.05, .06, w - .3), FX - .01, y + yy - q / 2, v); } at(M.brass, new THREE.SphereGeometry(.035, 10, 8), FX - .06, y - .12, v + (e || 1) * (w / 2 - .12) * (e ? -1 : 1)); }
    for (const e of [-1, 1]) at(trim, beam(.1, 2.3, .15), FX - .05, y + .05, dz + e * (dw / 2 + .06)); at(trim, beam(.14, .2, dw + .44), FX - .06, y + 1.22, dz); at(trim, beam(.2, .05, dw + .56), FX - .09, y + 1.34, dz); }
  // 현관: 널마루 · 옆판 · 디딤판
  const PU = FX - 3.35; if (near) for (let v = -len / 2; v < len / 2 - .1; v += .24) at(M.deck, beam(3.4, .05, .228, 1.5), FX - 1.68 + rnd(-.015, .015), DECK - .02 - rnd(0, .008), v + .12); else at(M.deck, box(3.4, .06, len, 1.5), FX - 1.68, DECK - .02);
  at(M.post, beam(.06, .26, len), PU + .04, DECK - .18); at(M.dark, box(3.2, .1, len - .1), FX - 1.6, .1); for (const [o, y] of [[.16, .22], [.44, .1]]) at(M.deck, beam(.32, .06, 2.1), PU - o, y, dz);
  // 기둥 · 가새 · 난간
  const c = Math.max(2, Math.round(len / 2.9)), P = [...Array(c)].map((_, i) => -len / 2 + .16 + i * (len - .32) / (c - 1)), U = PU + .14; for (const v of P) { at(M.post, beam(.15, 2.95, .15), U, DECK + 1.46, v); at(M.post, box(.21, .16, .21), U, DECK + .08, v); at(M.post, box(.2, .07, .2), U, DECK + 2.62, v); for (const e of [-1, 1]) if (Math.abs(v + e * .4) < len / 2) at(M.post, beam(.07, .62, .08), U, DECK + 2.62, v + e * .23, 0, 0, e * PI / 4); }
  for (let i = 0; i < c - 1; i++) { const a = P[i] + .08, b = P[i + 1] - .08; if (dz > a - .7 && dz < b + .7) continue; at(M.post, beam(.09, .06, b - a), U, DECK + .92, (a + b) / 2); at(M.post, beam(.05, .06, b - a), U, DECK + .16, (a + b) / 2); if (near) for (let v = a + .1; v < b - .04; v += .17) at(M.post, beam(.035, .74, .035), U, DECK + .54, v); }
  // 처마: 서까래와 널지붕
  const AY = 3.42, sl = .13; at(M.post, beam(.13, .17, len), U, 3.22); if (near) for (let v = -len / 2 + .2; v < len / 2; v += .72) at(M.post, beam(3.6, .11, .07), FX - 1.72, AY - .1, v, 0, s * sl);
  at(M.under, box(3.72, .035, len + .24, 1.5), FX - 1.74, AY - .02, 0, 0, s * sl); if (near) for (let r = 0; r < 9; r++) { const u = FX - 3.52 + r * .43, y = AY + .035 + (r * .43 - 1.78) * Math.tan(sl); for (let v = -len / 2 - .12; v < len / 2 + .05; ) { const w = rnd(.14, .3); at(M.shake, beam(.52, .024, w - .012, 1.2), u + rnd(-.02, .02), y + rnd(0, .012), v + w / 2, rnd(-.02, .02), s * (sl - .045)); v += w; } } else at(M.shake, box(3.74, .05, len + .26, 1.2), FX - 1.74, AY + .03, 0, 0, s * sl);
  // 뒤쪽 지붕
  at(M.shake, box(D + .4, .12, len + .4, 2), FX + D / 2 + .3, h + .32, 0, 0, s * -.06);
  // 걸린 등
  if (near) { const lz = dz + (dz > 0 ? -1 : 1) * (dw / 2 + .55); at(M.iron, rod([0, 0, 0], [0, .42, 0], .008), FX - .5, 2.72, lz); at(M.iron, box(.5, .025, .025), FX - .25, 3.13, lz); at(M.glow, new THREE.CylinderGeometry(.055, .07, .17, 10), FX - .5, 2.55, lz); at(M.iron, lathe([[.001, .13], [.03, .12], [.10, .02], [.10, 0]], 12), FX - .5, 2.64, lz); at(M.iron, new THREE.CylinderGeometry(.085, .095, .05, 12), FX - .5, 2.45, lz); }
}
const barrel = (B, M, x, y, z, r = .32, h = .86) => { B.add(M.cask, lathe([[.001, 0], [r * .84, 0], [r * .97, h * .25], [r, h * .5], [r * .97, h * .75], [r * .84, h], [r * .8, h - .03], [.001, h - .03]], 20), x, y, z); for (const [q, k] of [[.1, .92], [.27, 1], [.73, 1], [.9, .92]]) B.add(M.iron, new THREE.CylinderGeometry(r * k * 1.006, r * k * 1.006, .045, 20, 1, true), x, y + h * q, z); };
const crate = (B, M, x, y, z, a, ry) => { const g = new THREE.Vector3(0, 0, 0), q = new THREE.Euler(0, ry, 0), put = (m, o, dx, dy, dz) => { g.set(dx, 0, dz).applyEuler(q); B.add(m, o, x + g.x, y + dy, z + g.z, ry); }; put(M.dark, box(a * .92, a * .92, a * .92), 0, a / 2, 0); for (let i = 0; i < 4; i++) { const t = a * (i + .5) / 4; for (const e of [-1, 1]) { put(M.raw, beam(a, a / 4 - .012, .022), 0, t, e * a * .475); put(M.raw, beam(.022, a / 4 - .012, a), e * a * .475, t, 0); } put(M.raw, beam(a, .022, a / 4 - .01), 0, a, t - a / 2); } for (const e of [-1, 1]) for (const f of [-1, 1]) { put(M.raw, beam(.05, a, .05), e * a * .5, a / 2, f * a * .5); } };

export function buildTown(root) {
  reseed(1887); const g = new THREE.Group(); root.add(g); const B = new Bag();
  const W = (o, a) => { const f = wood(...a); return std({ map: f(false), bumpMap: f(true), roughness: .9, ...o }); }, pw = wood([178, 168, 150], '58,46,34', '222,212,192', 1, { wear: 1, knots: 3, vary: 0, grain: 2100 }), pm = pw(false), pb = pw(true);
  const rw = wood([118, 97, 74], '34,24,15', '176,150,116', 1, { wear: 1, knots: 5, vary: 0 }), rm = rw(false), rb = rw(true), P = (c, r = .92) => std({ map: pm, bumpMap: pb, bumpScale: 2.2, roughness: r, color: c }), Q = (c, r = .9) => std({ map: rm, bumpMap: rb, bumpScale: 2.2, roughness: r, color: c });
  const M = { paint: [P(0x8a6a50), P(0x7e8a84), P(0xb09468), P(0x7c4236), P(0xa39c8c), P(0x6c6250), P(0x5e6f70)], trim: [P(0xb8ab92), P(0x6e5a44), P(0x8d8672)], deck: Q(0xd8c8b0), post: Q(0xc0ad94), raw: Q(0xffeed2), shake: Q(0x9c9284), under: Q(0x7c6a56), cask: Q(0xb88a60), door: Q(0x8a5c40, .7), inner: std({ color: 0x1a120c, roughness: 1 }), dark: std({ color: 0x120c08, roughness: 1 }), iron: std({ color: 0x2a2826, roughness: .55, metalness: .6 }), brass: std({ color: 0xb08a48, roughness: .35, metalness: .8 }), sack: std({ color: 0x6e5c40, roughness: 1 }), stone: std({ color: 0x86796a, roughness: 1 }), grass: std({ color: 0x8c7d4c, roughness: 1, side: THREE.DoubleSide }), water: std({ color: 0x1c2624, roughness: .12, metalness: .2 }),
    lit: new THREE.MeshBasicMaterial({ map: paneTex(true), color: 0xd8d8d8 }), pane: std({ map: paneTex(false), roughness: .22, metalness: .1 }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.05, .45) }) };
  road(g);
  const L = [['LIVERY', 9.5, 4.4], ['SALOON', 11, 5.6], ['BARBER', 7.4, 4.4], ['HOTEL', 10.5, 5.7], 5.2, ['UNDERTAKER', 8.4, 4.5], ['BAKERY', 7.6, 4.6], ['SMITH', 9, 4.4], ['BANK', 9.4, 5.6], ['SUPPLY CO.', 9, 4.6], 8], R = [['GENERAL STORE', 11.5, 5.4], ['SHERIFF', 8, 4.5], ['ASSAY OFFICE', 9.6, 5.6], 4.4, ['GUNSMITH', 8.2, 4.4], ['TELEGRAPH', 7.6, 4.6], ['HOTEL', 10.4, 5.7], ['LAUNDRY', 7.8, 4.4], ['LAND OFFICE', 9.2, 5.5], 9], nm = ['SUPPLY CO.', 'LIVERY', 'BANK', 'SMITH', 'BAKERY', 'HOTEL', 'BARBER'];
  let k = 0; for (const [s, S] of [[-1, L], [1, R]]) { let z = s < 0 ? 13 : 15, i = 0; k += 2; while (z > -196) { const e = S[i] ?? (rnd() < .25 ? rnd(4, 9) : [nm[k % nm.length], rnd(7.5, 11), pick([4.4, 5.5, 4.7])]); i++; if (typeof e === 'number') { z -= e; continue; } const c = z - e[1] / 2; shop(B, M, s, c, e[1], e[2], k++, c > -78, e[0]); z -= e[1] + rnd(.35, .9); } }
  // 현관 위 살림: 통 · 궤짝 · 자루 · 긴 의자
  for (const [x, z, t] of [[-9.0, 4.4, 'b'], [-9.7, 3.7, 'b'], [9.2, 1.6, 'c'], [9.9, .4, 'b'], [-8.9, -8.2, 's'], [9.4, -9.4, 'n'], [-9.9, -17.2, 'n'], [9.0, -15.6, 'b'], [-9.2, -28.6, 'c'], [-9.9, -29.5, 'b'], [9.7, -26.4, 'c'], [8.9, -31.2, 'b'], [-9.4, -47, 'c'], [9.3, -45, 'b'], [-9.0, -56, 'b'], [9.6, -58, 'c']]) {
    if (t === 'b') barrel(B, M, x, DECK, z); if (t === 'c') { crate(B, M, x, DECK, z, .62, rnd(-.3, .3)); crate(B, M, x + .1, DECK, z - .78, .5, rnd(-.4, .4)); if (rnd() < .6) crate(B, M, x + .04, DECK + .62, z + .02, .44, rnd(-.5, .5)); }
    if (t === 's') for (let i = 0; i < 4; i++) B.add(M.sack, lathe([[.001, 0], [.2, .01], [.27, .12], [.27, .34], [.18, .52], [.06, .58], [.09, .66], [.001, .64]], 14), x + rnd(-.3, .3), DECK, z + i * .46 - .7, rnd(6), rnd(-.12, .12), rnd(-.1, .1));
    if (t === 'n') { const o = Math.sign(x) * 10.7; B.add(M.raw, beam(.4, .05, 1.8), o, DECK + .46, z).add(M.raw, beam(.05, .34, 1.8), o + Math.sign(x) * .2, DECK + .78, z); for (const e of [-.75, .75]) B.add(M.raw, beam(.38, .44, .06), o, DECK + .22, z + e); } }
  // 말 매는 가로대와 물통
  for (const [x, z] of [[-7.0, 1], [7.0, -5.5], [-7.0, -13], [7.0, -20.5], [-7.0, -34], [7.0, -40], [-7.0, -58]]) { for (const e of [-1.5, 0, 1.5]) B.add(M.post, beam(.12, 1.12, .12), x + rnd(-.02, .02), .5, z + e, 0, rnd(-.03, .03), rnd(-.03, .03)); B.add(M.post, new THREE.CylinderGeometry(.055, .06, 3.5, 10), x, 1.0, z, 0, 0, PI / 2); for (const v of [-.7, .5]) B.add(M.sack, new THREE.TorusGeometry(.075, .016, 6, 14), x, .99, z + v); }
  for (const [x, z] of [[7.0, -1.4], [-7.05, -9.6], [-7.05, -38]]) { for (const e of [-1, 1]) B.add(M.raw, beam(.06, .5, 1.9), x + e * .32, .3, z, 0, e * -.1); for (const e of [-1, 1]) B.add(M.raw, beam(.64, .5, .06), x, .3, z + e * .92); B.add(M.water, box(.6, .02, 1.8), x, .45, z); for (const e of [-.6, .6]) B.add(M.iron, beam(.72, .035, .05), x, .5, z + e); }
  // 돌부스러기와 마른 풀
  for (let i = 0; i < 620; i++) { const a = rnd() < .55, x = a ? (rnd() < .5 ? -1 : 1) * rnd(5.6, 7.7) : rnd(-7, 7), z = rnd(-74, 8), r = rnd(.012, .038) * (rnd() < .07 ? 2.4 : 1), q = new THREE.IcosahedronGeometry(r, 0); q.scale(1, rnd(.5, .8), rnd(.7, 1.3)); B.add(M.stone, q, x, r * .22, z, rnd(6)); }
  { const v = []; const tuft = (x, z, n, H) => { for (let i = 0; i < n; i++) { const a = rnd(6.28), r = rnd(0, .09), l = H * rnd(.5, 1.15), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, dx = Math.cos(a), dz = Math.sin(a), w = rnd(.004, .009), lx = rnd(.15, .7) * l; v.push(px - dz * w, 0, pz + dx * w, px + dz * w, 0, pz - dx * w, px + dx * lx * .45, l * .7, pz + dz * lx * .45, px + dz * w * .6 + dx * lx * .45, l * .68, pz - dx * w * .6 + dz * lx * .45, px - dz * w * .6 + dx * lx * .45, l * .7, pz + dx * w * .6 + dz * lx * .45, px + dx * lx, l, pz + dz * lx); } };
    for (let i = 0; i < 190; i++) { const s = rnd() < .5 ? -1 : 1; tuft(s * rnd(7.25, 7.8), rnd(-70, 8), 9 + rnd(14) | 0, rnd(.10, .30)); } for (let i = 0; i < 26; i++) tuft((rnd() < .5 ? -1 : 1) * rnd(4.4, 7), rnd(-60, 4), 8, rnd(.07, .16));
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); t.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); B.add(M.grass, t); }
  B.flush(g); return g;
}
/* 풍차 탑: 네 다리와 가새 */
export function millTower(g, mat, H = 12.5) {
  const B = new Bag(), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], R = y => 1.35 - 1.12 * y / H, at = (i, y) => [c[i % 4][0] * R(y), y, c[i % 4][1] * R(y)];
  for (let i = 0; i < 4; i++) { B.add(mat, rod(at(i, 0), at(i, H), .085, .06, 6)); for (let k = 0; k < 5; k++) { const a = k * H / 5, b = a + H / 5; B.add(mat, rod(at(i, b), at(i + 1, b), .035, .035, 5)); B.add(mat, rod(at(i, a), at(i + 1, b), .022, .022, 4)); B.add(mat, rod(at(i + 1, a), at(i, b), .022, .022, 4)); } } B.add(mat, box(1.1, .06, 1.1), 0, H - .7, 0); B.flush(g);
}
