"""던전 돌·쇠·나무 질감 굽기 (numpy). 높이를 먼저 만들고 거기서 색과 요철(법선 xy + 패인 정도 b)을 뽑는다. 사방으로 이어 붙는다.
사용: python make_dungeon_tex.py <출력 폴더> [wall floor rock iron wood]"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
out = sys.argv[1]; want = sys.argv[2:] or ['wall', 'floor', 'rock', 'slab', 'iron', 'wood']
def fbm(S, b, seed, lo=1, hi=1e9, ax=1.):      # 주파수 1/f^b 잡음: 저절로 이어 붙는다
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((S, S))); ky = np.fft.fftfreq(S)[:, None] * S * ax; kx = np.fft.rfftfreq(S)[None] * S; k = np.hypot(kx, ky); k[0, 0] = 1
    g = np.fft.irfft2(f * k ** -b * (k >= lo) * (k <= hi), s=(S, S)); g -= g.mean(); return (g / g.std()).astype(np.float32)
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def edt(mask, S, p):                            # 이어 붙는 거리
    m = np.pad(mask, p, mode='wrap'); return distance_transform_edt(m)[p:-p, p:-p].astype(np.float32)
def save(name, h, col, k):                      # k = 높이 1 이 몇 화소만큼 솟나
    h = gaussian_filter(h, 1.1, mode='wrap')
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k * .5; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k * .5; l = np.sqrt(dx * dx + dy * dy + 1)
    cav = np.clip(.5 + (h - gaussian_filter(h, 14, mode='wrap')) * 1.5, 0, 1)
    Image.fromarray((np.stack([-dx / l * .5 + .5, dy / l * .5 + .5, cav], -1) * 255).round().astype('u1')).save(f'{out}/dg_{name}_n.jpg', quality=94, subsampling=0)
    Image.fromarray((np.clip(col, 0, 1) * 255).round().astype('u1')).save(f'{out}/dg_{name}.jpg', quality=93, subsampling=0); print(name, col.mean((0, 1)).round(3))
def stones(S, lab, d, seed, bev, base, vary, tilt=.10):  # 돌 하나하나: 둥근 모서리 · 기울기 · 이 나간 자리 · 색 차이
    r = np.random.default_rng(seed); n = lab.max() + 1; yy, xx = np.mgrid[0:S, 0:S] / S; e = d + fbm(S, 2.1, seed + 1, 7) * bev * .22 - sm(fbm(S, 1.9, seed + 9, 9), 1.1, 2.2) * bev * .7
    body = sm(e, 0, bev) ; h = body * (.78 + r.uniform(-.12, .12, n)[lab]) + (xx * 7 % 1 - .5) * 0
    big = fbm(S, 1.9, seed + 2, 5); fine = fbm(S, 1.1, seed + 3, 40); chis = fbm(S, 1.4, seed + 4, 14, ax=.45); pit = fbm(S, 1.2, seed + 5, 60)
    h += body * (big * .05 + chis * .026 + fine * .006 - sm(pit, 1.5, 2.6) * .09); ridge = np.abs(fbm(S, 1.7, seed + 6, 4)); crack = sm(ridge, .035, .0) * sm(fbm(S, 2, seed + 7, 2), .5, 1.2); h -= crack * .22 * body
    g = 1 + r.normal(0, vary, n)[lab] + big * .05 + chis * .05 + fine * .045 - crack * .35 - sm(pit, 1.4, 2.6) * .22; hue = r.normal(0, 1, n)[lab]; st = fbm(S, 1.8, seed + 8, 3)
    col = np.array(base, np.float32)[None, None] * g[..., None]; col[..., 0] *= 1 + .022 * hue + .05 * sm(st, .3, 1.6); col[..., 2] *= 1 - .045 * hue - .07 * sm(st, .3, 1.6)
    dirt = sm(e, bev * .52, -bev * .05); col = col * (1 - .72 * dirt[..., None]) + np.array([.085, .078, .062]) * dirt[..., None] * (1 + .3 * fine[..., None]); hi = sm(e, bev * .35, bev * .75) * sm(e, bev * 1.6, bev * .9); col *= 1 + .13 * hi[..., None]
    mos = sm(st + dirt * 1.3 - big * .3 + fine * .12, 1.0, 1.9); col = col * (1 - .6 * mos[..., None]) + np.array([.17, .20, .085]) * mos[..., None] * .6
    return h, col
if 'wall' in want:
    S = 2048; r = np.random.default_rng(5); lab = np.zeros((S, S), int); mort = np.ones((S, S), bool); rows = r.uniform(.8, 1.3, 9); rows = np.round(np.cumsum(rows / rows.sum()) * S).astype(int); y0 = 0; n = 0; wob = fbm(S, 2, 77, 2, 12) * 3.2
    yy, xx = np.mgrid[0:S, 0:S]; Y = (yy + wob).round().astype(int) % S; X = (xx + np.roll(wob, 300, 0)).round().astype(int) % S; L0 = np.zeros((S, S), int); E0 = np.ones((S, S), bool)
    for y1 in rows:
        c = 0; ws = r.uniform(.7, 1.6, 7 if (y1 - y0) < 225 else 6); xs = np.round(np.cumsum(ws / ws.sum()) * S).astype(int); off = r.integers(0, S)
        for x1 in xs:
            idx = (np.arange(c, x1) + off) % S; L0[y0:y1, idx] = n; q = 2 + int(r.integers(0, 3)); E0[y0:y0 + q, idx] = 0; E0[y1 - q:y1, idx] = 0; E0[y0:y1, idx[:q]] = 0; E0[y0:y1, idx[-q:]] = 0; n += 1; c = x1
        y0 = y1
    lab = L0[Y, X]; d = edt(E0[Y, X], S, 100); h, col = stones(S, lab, d, 21, 30, (.335, .325, .297), .13); save('wall', h, col, 22)
if 'floor' in want:
    S = 2048; r = np.random.default_rng(8); g = 7; p = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + r.uniform(-.36, .36, (g * g, 2))) / g * S; p[(np.arange(g * g) // g) % 2 == 1, 0] += S / g / 2; p %= S
    P9 = np.concatenate([p + [a * S, b * S] for a in (-1, 0, 1) for b in (-1, 0, 1)]); w1, w2 = fbm(S, 2, 3, 3, 30) * 9, fbm(S, 2, 4, 3, 30) * 9; yy, xx = np.mgrid[0:S, 0:S]; q = np.stack([xx + w1, yy + w2], -1).reshape(-1, 2); dd, ii = cKDTree(P9).query(q, k=2, workers=-1)
    A, Bb = P9[ii[:, 0]], P9[ii[:, 1]]; e = ((Bb - A) / np.linalg.norm(Bb - A, axis=1, keepdims=True) * ((A + Bb) / 2 - q)).sum(1).reshape(S, S); d = edt(e > 5, S, 160); h, col = stones(S, (ii[:, 0] % (g * g)).reshape(S, S), d, 51, 26, (.300, .296, .278), .12); save('floor', h, col, 11)
if 'rock' in want:
    S = 2048; a = fbm(S, 1.9, 60, 2); b = -np.abs(fbm(S, 1.7, 61, 3)); c = -np.abs(fbm(S, 1.4, 62, 9)); f = fbm(S, 1.0, 63, 40); st = fbm(S, 1.7, 64, 3, ax=.22); h = a * .22 + b * .30 + c * .12 + f * .02 + st * .10
    n = (h - h.min()) / (h.max() - h.min()); g = .72 + (h - h.mean()) * .42 + f * .05 + c * .05; col = np.array([.33, .315, .29])[None, None] * g[..., None]; m = sm(fbm(S, 1.8, 66, 3) + a * .3, .9, 2.0)[..., None]; col = col * (1 - m * .5) + np.array([.15, .18, .085]) * m * .5; save('rock', h, np.clip(col, .03, 1), 30)
if 'slab' in want:                              # 다듬은 통돌: 계단 · 기둥 · 갈빗대 · 석관
    S = 2048; a = fbm(S, 1.9, 120, 2); b = fbm(S, 1.5, 121, 12); f = fbm(S, 1.0, 122, 50); c = fbm(S, 1.3, 123, 16, ax=.4); pit = fbm(S, 1.3, 124, 40); ck = sm(np.abs(fbm(S, 1.8, 125, 3)), .03, 0) * sm(fbm(S, 2, 126, 2), .3, 1.1); st = fbm(S, 1.8, 127, 3)
    h = a * .10 + b * .05 + c * .035 + f * .007 - sm(pit, 1.4, 2.6) * .10 - ck * .24; g = 1 + a * .09 + b * .05 + c * .04 + f * .035 - ck * .45 - sm(pit, 1.4, 2.6) * .25; col = np.array([.325, .318, .294])[None, None] * g[..., None]; col[..., 0] *= 1 + .05 * sm(st, .3, 1.6); col[..., 2] *= 1 - .07 * sm(st, .3, 1.6); m = sm(st + f * .15 - b * .2, 1.3, 2.3)[..., None]; col = col * (1 - m * .5) + np.array([.16, .19, .085]) * m * .5; save('slab', h, np.clip(col, .03, 1), 26)
if 'iron' in want:
    S = 1024; a = fbm(S, 1.5, 70, 3); f = fbm(S, .8, 71, 30); p = sm(fbm(S, 1.3, 72, 10), .3, 1.5); r = sm(a + f * .35, -.5, .9)[..., None]; h = p * .3 + f * .05 + r[..., 0] * .15; col = np.array([.13, .128, .13]) * (1 - r) + np.array([.215, .118, .066]) * r; col = col * (1 + .16 * f[..., None]) * (1 - .45 * p[..., None]) ; save('iron', h, np.clip(col, .02, 1), 16)
if 'wood' in want:
    S = 1024; yy, xx = np.mgrid[0:S, 0:S]; k = 6; r = np.random.default_rng(4); lb = (xx * k // S); e = np.minimum(xx * k / S % 1, 1 - xx * k / S % 1) * S / k; g = np.zeros((S, S), np.float32)
    for i in range(k): q = np.roll(fbm(S, 1.25, 80 + i, 3, ax=9.), i * 137, 0); g += q * (lb == i)
    f = fbm(S, 1, 90, 40); h = sm(e, 1, 7) * (.7 + r.uniform(-.1, .1, k)[lb]) + g * .09 + f * .01; col = np.array([.215, .145, .088])[None, None] * (1 + r.normal(0, .14, k)[lb] + g * .20 + f * .05)[..., None] * (.25 + .75 * sm(e, 0, 6))[..., None]; save('wood', h, np.clip(col, .02, 1), 14)
