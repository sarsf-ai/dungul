/* 도적의 얼굴 그림(fx/mug.webp)을 그리는 도구. 브라우저에서 mugPaint(9) 를 불러 나온 캔버스를 저장한다.
   정면에서 본 한 장. 단위 mm, 가로 -90~90, 세로 -80~120 (0 = 처음 자세의 높이 1.5 m) */
const PI = Math.PI;
/* 그릴 때마다 같은 얼굴이 나오도록 정해진 난수를 쓴다 */
let sd = 7; const R = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (sd - 1) / 2147483646 * (b - a); }, lerp = (a, b, k) => a + (b - a) * k, rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

export function mugPaint(K = 9) {
  const W = 180 * K, H = 200 * K; sd = 7; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.setTransform(K, 0, 0, -K, 90 * K, 120 * K); g.lineCap = g.lineJoin = 'round';
  const INK = [22, 12, 9], soft = (px, fn) => { g.save(); g.filter = px ? `blur(${px * K}px)` : 'none'; fn(); g.restore(); };
  const path = p => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) g.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); }, both = fn => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); fn(s); g.restore(); } };
  const blob = (x, y, rx, ry, c, a, r = 0) => { g.fillStyle = rgba(c, a); g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 2 * PI); g.fill(); };
  /* 굵기가 변하는 붓 선: 가운데가 굵고 양 끝이 가늘다 */
  const brush = (p, w, c, a = 1, t0 = .0) => { const B = (i, t) => { const u = 1 - t; return u * u * u * p[i] + 3 * u * u * t * p[i + 2] + 3 * u * t * t * p[i + 4] + t * t * t * p[i + 6]; }, L = [], Q = [], n = 22; for (let i = 0; i <= n; i++) { const t = i / n, x = B(0, t), y = B(1, t), X = B(0, Math.min(1, t + .01)) - B(0, Math.max(0, t - .01)), Y = B(1, Math.min(1, t + .01)) - B(1, Math.max(0, t - .01)), l = Math.hypot(X, Y) || 1, k = w * .5 * Math.max(t0, Math.sin(PI * Math.min(1, Math.max(0, t))) ** .75) * (1 + .12 * Math.sin(t * 17 + x)); L.push(x - Y / l * k, y + X / l * k); Q.unshift(x + Y / l * k, y - X / l * k); } g.fillStyle = rgba(c, a); g.beginPath(); g.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) g.lineTo(L[i], L[i + 1]); for (let i = 0; i < Q.length; i += 2) g.lineTo(Q[i], Q[i + 1]); g.closePath(); g.fill(); };
  /* 주름 하나 = 짙은 골 + 아래쪽의 밝은 살 */
  const crease = (p, w, a = .8) => { soft(.9, () => brush(p, w * 2.6, [58, 30, 20], a * .5)); const q = p.map((v, i) => i % 2 ? v - w * .8 : v); soft(.35, () => brush(q, w * 1.0, [214, 156, 116], a * .38)); brush(p, w, INK, a); };

  /* ---- 살갗: 두건 그늘에서 뺨으로 갈수록 밝다 ---- */
  { const G = g.createLinearGradient(0, 116, 0, -60); for (const [t, c] of [[0, [30, 19, 15]], [.14, [58, 36, 27]], [.27, [104, 66, 47]], [.36, [134, 86, 61]], [.50, [164, 108, 77]], [.66, [150, 97, 70]], [1, [112, 72, 54]]]) G.addColorStop(t, rgba(c)); g.fillStyle = G; g.fillRect(-90, -80, 180, 200); }
  soft(5, () => both(() => { blob(70, 50, 17, 60, [44, 26, 20], .85); blob(33, 60, 23, 12, [44, 22, 15], .82); blob(58, 4, 12, 22, [74, 40, 28], .6, -.3); blob(14, 38, 5, 20, [78, 42, 29], .75, -.12); }));
  soft(3.2, () => { both(() => { blob(47, 36, 15, 6.5, [214, 150, 108], .62, .35); blob(40, 78, 14, 4, [146, 96, 68], .55, .1); blob(34, 41, 14, 3.6, [128, 78, 62], .5); }); blob(0, 40, 4.2, 20, [206, 144, 104], .72); blob(0, 25, 7.5, 6, [214, 146, 112], .70); blob(0, 84, 20, 6, [128, 82, 58], .5); });
  soft(1.3, () => { blob(0, 27.5, 2.6, 3.0, [246, 196, 158], .55); blob(-.4, 44, 1.2, 9, [238, 184, 144], .42); both(() => blob(50, 38, 7, 1.8, [242, 190, 148], .34, .32)); });
  /* 볕에 탄 자국 · 얼룩 · 모공 */
  soft(1.1, () => { for (let i = 0; i < 330; i++) { const x = R(-72, 72), y = R(0, 104); blob(x, y, R(.8, 3.4), R(.6, 2.6), R() < .55 ? [92, 46, 30] : [196, 134, 98], R(.04, .13), R(0, 3)); } blob(0, 32, 22, 6, [168, 66, 44], .16); both(() => blob(42, 28, 15, 9, [172, 70, 46], .15)); });
  for (let i = 0; i < 5200; i++) { const x = R(-74, 74), y = R(-4, 106), r = R(.10, .30); g.fillStyle = rgba([48, 24, 16], R(.10, .34)); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = rgba([232, 178, 138], R(.05, .18)); g.beginPath(); g.arc(x + .12, y - r * 1.3, r * .8, 0, 7); g.fill(); }
  for (let i = 0; i < 70; i++) { const x = R(-60, 60), y = R(20, 62); if (Math.abs(x) < 6) continue; blob(x, y, R(.3, .8), R(.3, .7), [96, 48, 30], R(.25, .5)); }

  /* ---- 이마와 미간 ---- */
  for (const [y, w, l] of [[84, 1.0, 36], [90.5, 1.2, 42], [97, 1.0, 38]]) { crease([-l, y - 3, -l * .5, y + R(1, 3), -10, y - R(0, 2), -1, y - 1.5], w, .62); crease([1, y - 1.5, 10, y - R(0, 2), l * .5, y + R(1, 3), l, y - 3], w, .62); }
  crease([-5.5, 60, -7.5, 66, -6, 72, -8, 79], 1.5, .9); crease([5.0, 61, 7.2, 66, 5.2, 71, 6.4, 77], 1.4, .9); crease([-1, 63, -.2, 66, -1.4, 69, -.6, 73], .8, .55); crease([-9, 57.5, -4, 55, 4, 55, 9, 57.5], 1.0, .55);

  /* ---- 눈은 그리지 않는다: 두건 그림자에 묻혀 보이지 않아야 한다. 그늘 가장자리로 비치는 눈썹과 눈밑 주름만 ---- */
  both(s => {
    const X = 31.5, Y = 55;
    // 눈밑과 눈가
    crease([X - 13.5, Y - 7.0, X - 6, Y - 11.4, X + 5, Y - 11.4, X + 13, Y - 6.8], 1.1, .72); crease([X - 11, Y - 10.6, X - 4, Y - 15.6, X + 5, Y - 15.6, X + 12, Y - 11.4], .8, .46);
    for (const [y0, y1, l, w] of [[-.4, 5.2, 11.5, 1.0], [-2.0, -.2, 13.5, 1.15], [-3.6, -6.4, 12, 1.0], [-5.4, -12, 9.5, .7]]) crease([X + 17, Y + y0, X + 20, Y + lerp(y0, y1, .2), X + 23, Y + lerp(y0, y1, .6), X + 17 + l, Y + y1], w, .62);
    // 눈썹: 안쪽이 내려앉는다
    soft(1.3, () => brush([8.0, 61.0, 18, 67.5, 36, 77, 54, 68], 9.4, [30, 17, 12], .85, .3)); for (let i = 0; i < 520; i++) { const t = R() ** .9, x = lerp(8, 52, t), y = 60.8 + 12.6 * Math.sin(Math.min(1, t * 1.02) * 1.9) + R(-3.8, 3.2) * (1 - t * .55), a = lerp(1.15, -.42, Math.min(1, t * 1.2)) + R(-.25, .25), l = R(3.2, 6.4) * (1 - t * .3); g.strokeStyle = rgba(R() < .16 ? [122, 88, 62] : R() < .5 ? [44, 26, 18] : INK, R(.7, 1)); g.lineWidth = R(.20, .50); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5 + .3, x + Math.cos(a - .3) * l, y + Math.sin(a - .3) * l); g.stroke(); }
  });

  /* ---- 코 ---- */
  both(() => { soft(1.6, () => { blob(15.5, 23, 4.2, 5.2, [120, 68, 48], .55); brush([9, 58, 12, 46, 11, 36, 17, 29], 4.4, [70, 35, 23], .62); }); soft(.7, () => blob(15.2, 25.0, 3.0, 2.8, [206, 142, 106], .5)); crease([17, 30.5, 23.5, 28.5, 24.4, 20.5, 18.5, 16.6], 1.7, .95); blob(8.8, 17.6, 4.3, 2.3, INK, .96, -.22); soft(.5, () => brush([3.6, 20.4, 6, 23.0, 11, 22.6, 14.6, 18.6], 1.2, [70, 34, 24], .8)); });
  soft(1.0, () => brush([-13, 15.6, -5, 11.6, 5, 11.6, 13, 15.6], 4.6, [52, 25, 17], .85)); crease([-4.0, 17.8, -1.5, 15.2, 1.5, 15.2, 4.0, 17.8], 1.0, .85); soft(.4, () => brush([-1, 58, -1.6, 50, 1.2, 42, .2, 33], .8, [250, 206, 168], .34));

  /* ---- 뺨의 골 · 흉터 ---- */
  both(() => { crease([24, 24, 34, 17, 41, 7, 45.5, -7], 1.9, .9); crease([51, 27, 57, 18, 58, 8, 55, -2], 1.1, .5); crease([57, 38, 63, 30, 65, 20, 63, 10], .8, .4); });
  soft(.8, () => brush([-57, 47, -48, 38, -43, 28, -38, 12], 3.8, [150, 78, 62], .75)); soft(.2, () => brush([-56.4, 46, -48, 37.6, -43.2, 28, -38.4, 13], 1.7, [226, 170, 142], .92)); brush([-57.2, 46.4, -49, 38, -44.2, 28, -39.2, 12.6], .55, [92, 40, 30], .85); for (let i = 0; i < 6; i++) { const t = (i + .6) / 6.6, x = lerp(-55, -39.4, t), y = lerp(44.5, 15.5, t) - 1.6 * Math.sin(t * PI); brush([x - 2.6, y - 1.5, x - 1, y - .6, x + 1, y + .5, x + 2.7, y + 1.4], .7, [104, 50, 38], .8, .3); }

  /* ---- 입 ---- */
  soft(.9, () => { brush([-24, -14.5, -10, -9.6, 10, -9.6, 24, -14.5], 5.0, [118, 56, 44], .95); brush([-21, -20, -8, -25.4, 8, -25.4, 21, -20], 7.4, [158, 88, 68], .95); }); soft(.8, () => blob(0, -23.2, 10, 1.4, [226, 156, 128], .55)); for (let i = 0; i < 46; i++) { const x = R(-19, 19); brush([x, -18.4, x + R(-.4, .4), -20, x + R(-.5, .5), -22, x * 1.03, -24.6 + Math.abs(x) * .12], R(.18, .42), [84, 36, 28], R(.25, .6)); }
  brush([-27, -18.4, -12, -14.4, -5, -18.4, 0, -16.8], 2.0, INK, 1, .2); brush([0, -16.8, 5, -18.4, 12, -14.4, 27, -18.0], 2.0, INK, 1, .2); both(() => { soft(1.2, () => blob(27, -18.6, 3.4, 3.0, [52, 24, 18], .8)); });

  /* ---- 수염: 바탕 그늘 위에 가닥을 하나씩 ---- */
  const inB = (x, y) => { const a = Math.abs(x), n = 1.6 * Math.sin(x * .9) + 1.1 * Math.sin(x * 2.3 + 1); if (y > -13.5 && a < 30) { const t = 9.6 - a * .10 + n * .5; return y < t && y > -11.4 - a * .10 && (a > 1.6 || y < 5) ? 1 : 0; }      // 콧수염
    const cheek = a < 30 ? -30 : a < 46 ? lerp(2, -8, (a - 30) / 16) : lerp(-8, 34, (a - 46) / 24); if (a >= 28 && a < 76) return y < cheek + n && !(a < 33 && y > -9) ? 1 : 0; if (a < 7.5) return y < -28.5 + n * .3 ? 1 : 0; return y < -33 - n * .4 + Math.max(0, a - 18) * 1.5 ? 1 : 0; };
  soft(2.0, () => { g.fillStyle = rgba([30, 20, 17], .80); for (let y = -78; y < 40; y += 1.5) for (let x = -76; x < 76; x += 1.5) if (inB(x, y)) g.fillRect(x, y, 1.7, 1.7); });
  for (let i = 0; i < 2600; i++) { const x = R(-74, 74), y = R(-46, 36), a = Math.abs(x); if (inB(x, y) || (a < 27 && y < -8 && y > -28) || (a < 24 && y > 9) || (y > 14 && a < 52)) continue; g.fillStyle = rgba(INK, R(.25, .6)); g.beginPath(); g.arc(x, y, R(.14, .32), 0, 7); g.fill(); }
  const strand = (x, y, k) => { const a = Math.abs(x), s = x < 0 ? -1 : 1, mus = y > -13.5 && a < 32; const d = mus ? lerp(-1.35, -.28, Math.min(1, a / 22)) + (y < 0 ? -.18 : 0) : lerp(-1.57, -1.05, Math.min(1, a / 60)), an = d + R(-.24, .24), l = mus ? R(5, 10) : R(6, 14), c = Math.cos(an) * s, q = Math.sin(an), b = R(-1.2, 1.2), f = R(), col = f < .06 ? [128, 108, 92] : f < .26 ? [82, 58, 43] : f < .60 ? [48, 32, 25] : [16, 10, 8]; g.strokeStyle = rgba(col, k * R(.55, 1)); g.lineWidth = R(.22, .62); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + c * l * .5 + b, y + q * l * .5, x + c * l * .92 - (mus ? 0 : s * 1.2), y + q * l - (mus ? 1.2 : 0)); g.stroke(); };
  for (let i = 0; i < 9500; i++) { const x = R(-75, 75), y = 36 - i / 9500 * 112 * 0 - R(0, 112); if (inB(x, y)) strand(x, y, .9); }
  /* 두건이 드리운 그림자: 이마와 눈은 완전히 잠기고, 콧등과 광대부터 볕을 받는다 */
  const shade = (dy, px, a) => soft(px, () => { g.fillStyle = rgba([11, 7, 6], a); g.beginPath(); g.moveTo(-96, 140); g.lineTo(-96, 30 + dy); g.bezierCurveTo(-74, 33 + dy, -62, 41 + dy, -46, 43 + dy); g.bezierCurveTo(-34, 44.5 + dy, -22, 44 + dy, -13, 47 + dy); g.bezierCurveTo(-8, 50 + dy, -5, 45.5 + dy, 0, 44.5 + dy); g.bezierCurveTo(5, 45.5 + dy, 8, 50 + dy, 13, 47 + dy); g.bezierCurveTo(22, 44 + dy, 34, 44.5 + dy, 46, 43 + dy); g.bezierCurveTo(62, 41 + dy, 74, 33 + dy, 96, 30 + dy); g.lineTo(96, 140); g.closePath(); g.fill(); });
  shade(-3, 7, .55); shade(1, 2.6, .80); shade(3.5, 1.2, .93);

  /* 가장자리로 갈수록 원래 그림(얼굴을 감싼 천)에 넘겨준다 */
  { const m = document.createElement('canvas'); m.width = W; m.height = H; const q = m.getContext('2d', { willReadFrequently: true }); q.setTransform(K, 0, 0, -K, 90 * K, 120 * K); q.filter = `blur(${1.6 * K}px)`; q.fillStyle = '#fff'; q.beginPath(); q.moveTo(-81, 128); for (const [x, y] of [[-81.5, 60], [-79, 30], [-74, 0], [-66, -28], [-52, -50], [-20, -76], [0, -90], [20, -76], [52, -50], [66, -28], [74, 0], [79, 30], [81.5, 60], [81, 128]]) q.lineTo(x, y); q.fill(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); }
  return cv;
}
