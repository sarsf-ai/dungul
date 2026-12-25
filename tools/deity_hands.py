# 이페림논의 두 손을 새로 조각해 붙인다: 오른손 = 사람(힘줄·손마디 주름·손톱), 왼손 = 짐승(거친 가죽·발톱)
#   python3 tools/deity_hands.py <받은 모델.glb> <나올.glb>      (이어서 tools/opt_models.py 로 그림을 줄인다)
# 손 좌표(한 칸 = U 미터): x = 엄지 쪽, y = 손끝 쪽, z = 손바닥이 보는 쪽
import json, struct, sys, io
import numpy as np
from skimage.measure import marching_cubes
from PIL import Image
U, DX, LX = .0130, .185, .33      # LX = 외곽선용 성긴 그물
v3 = lambda *a: np.array(a, float)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def cap(p, a, b, ra, rb, fl=None):      # 양 끝 굵기가 다른 막대. fl = (방향, 납작한 정도)
    d = b - a; q = p - a; t = np.clip(q @ d / (d @ d), 0, 1); q = q - t[..., None] * d
    if fl is not None: e = q @ fl[0]; q = q + e[..., None] * fl[0] * (fl[1] - 1)
    return np.sqrt((q * q).sum(-1)) - (ra + (rb - ra) * t)
def ell(p, c, r): q = (p - c) / r; l = np.sqrt((q * q).sum(-1)); return (l - 1) * min(r)
def ease(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(p, s, seed=0):
    p = p * s + seed * 17.3; i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); k = i + o; h = (k[..., 0] * 73856093 ^ k[..., 1] * 19349663 ^ k[..., 2] * 83492791) & 0xffff; h = (h * 48271 % 65521) / 65521.
        r = r + h * np.prod(np.where(o, f, 1 - f), -1)
    return r
rot = lambda v, ax, an: v * np.cos(an) + np.cross(ax, v) * np.sin(an) + ax * (ax @ v) * (1 - np.cos(an))

class Arm:      # 받은 모델의 팔뚝을 고리로 떠서 매끈하게 다시 두른 겉면. 손목이 꺾여도 이음새가 벌어지지 않는다
    Y0, Y1 = -12.5, -1.
    def __init__(s, P, T_, uv, im):
        t = P[T_]; k = (t[:, :, 1].max(1) > s.Y0 - 3) & (t[:, :, 1].min(1) < 1) & (np.hypot(t[:, :, 0], t[:, :, 2]).max(1) < 14); t = t[k]; tu = uv[T_][k]; s.y = np.arange(s.Y0 - 1, s.Y1 + .01, .5); s.n = 72; C, R = [], []
        for y in s.y:
            seg = []
            for a in t:
                e = [a[i] + (a[(i + 1) % 3] - a[i]) * (y - a[i][1]) / (a[(i + 1) % 3][1] - a[i][1]) for i in range(3) if (a[i][1] - y) * (a[(i + 1) % 3][1] - y) < 0]
                if len(e) == 2: seg.append(np.array(e)[:, [0, 2]])
            q = np.array(seg); ln = np.linalg.norm(q[:, 1] - q[:, 0], axis=1); c = (q.mean(1) * ln[:, None]).sum(0) / ln.sum(); r = np.zeros(s.n)
            for i in range(s.n):
                d = np.array([np.cos(i / s.n * 2 * np.pi), np.sin(i / s.n * 2 * np.pi)]); u = q[:, 0] - c; w = q[:, 1] - q[:, 0]; D = d[0] * -w[:, 1] + d[1] * w[:, 0]; D = np.where(abs(D) < 1e-9, 1e-9, D); l = (u[:, 0] * -w[:, 1] + u[:, 1] * w[:, 0]) / D; m = (d[0] * u[:, 1] - d[1] * u[:, 0]) / D; ok = (m > -.01) & (m < 1.01) & (l > 0); r[i] = l[ok].max() if ok.any() else np.nan
            C.append(c); r = np.where(np.isnan(r), np.nanmean(r), r); R.append(r)
        from scipy.ndimage import gaussian_filter, gaussian_filter1d; s.C = gaussian_filter1d(np.array(C), 1.5, axis=0, mode='nearest'); s.R = gaussian_filter(np.array(R), (1.4, 2.2), mode=('nearest', 'wrap'))
        from scipy.spatial import cKDTree; g = np.array([(a, b) for a in np.linspace(0, 1, 40) for b in np.linspace(0, 1, 40) if a + b <= 1]); B = np.c_[1 - g.sum(1), g]; X = np.einsum('gk,tkj->tgj', B, t).reshape(-1, 3); V = np.einsum('gk,tkj->tgj', B, tu).reshape(-1, 2) % 1
        s.tree = cKDTree(X); s.col = im[(V[:, 1] * (im.shape[0] - 1)).astype(int), (V[:, 0] * (im.shape[1] - 1)).astype(int)].astype(float)
    def sdf(s, p):
        u = np.clip((p[..., 1] - s.y[0]) / .5, 0, len(s.y) - 1.001); i = u.astype(int); f = u - i; c = s.C[i] * (1 - f[..., None]) + s.C[i + 1] * f[..., None]; x = p[..., 0] - c[..., 0]; z = p[..., 2] - c[..., 1]
        a = (np.arctan2(z, x) / 2 / np.pi % 1) * s.n; k = a.astype(int) % s.n; h = a - np.floor(a); k2 = (k + 1) % s.n; r = (s.R[i, k] * (1 - h) + s.R[i, k2] * h) * (1 - f) + (s.R[i + 1, k] * (1 - h) + s.R[i + 1, k2] * h) * f
        return np.hypot(x, z) - r - .16 + .75 * ease(p[..., 1], s.Y0 + 2.2, s.Y0)      # 끝은 팔 속으로 가라앉는다
    def color(s, v): d, i = s.tree.query(v, k=8); w = 1 / (d + .12) ** 2; return (s.col[i] * w[..., None]).sum(1) / w.sum(1, keepdims=True)

class Hand:
    arm = None
    def __init__(s, beast):
        s.b = beast; g = 1.17 if beast else 1.0; s.F = {}
        for n, base, L, R, sp, be in (('Index', v3(2.95, 9.5, -.25), (4.7, 2.7, 2.2), (1.10, .94, .82, .66), 6, (8, 15, 9)), ('Middle', v3(.95, 9.95, -.45), (5.2, 3.1, 2.3), (1.14, .97, .84, .68), 1, (11, 18, 10)), ('Ring', v3(-1.05, 9.55, -.3), (4.8, 2.9, 2.3), (1.07, .92, .80, .65), -4, (13, 20, 11)), ('Pinky', v3(-2.85, 8.6, .05), (3.8, 2.2, 2.0), (.93, .79, .69, .57), -12, (15, 21, 12))):
            d = v3(np.sin(np.radians(sp)), np.cos(np.radians(sp)), 0); ax = np.cross(d, v3(0, 0, 1)); ax /= np.linalg.norm(ax); J = [base]; D = []; a = 0
            for l, q in zip(L, be): a += np.radians(q); e = rot(d, ax, a); D.append(e); J.append(J[-1] + e * l * (1.0 if not beast else .97))
            s.F[n] = dict(J=J, D=D, R=[r * g for r in R], B=[np.cross(e, ax) * -1 if np.cross(e, ax)[2] > 0 else np.cross(e, ax) for e in D])
        J = [v3(2.0, 2.3, .55), v3(4.55, 5.3, 1.75), v3(6.0, 8.3, 2.35), v3(6.75, 10.9, 2.45)]; D = [(J[i + 1] - J[i]) / np.linalg.norm(J[i + 1] - J[i]) for i in range(3)]; out = v3(.62, -.12, -.78); B = []
        for e in D: q = out - e * (out @ e); B.append(q / np.linalg.norm(q))
        s.F['Thumb'] = dict(J=J, D=D, R=[1.45 * g, 1.10 * g, .98 * g, .74 * g], B=B)
    def finger(s, p, n):
        f = s.F[n]; J, R, B = f['J'], f['R'], f['B']; d = 9
        for i in range(3):
            q = cap(p, J[i], J[i + 1] - f['D'][i] * (R[3] * .75 if i == 2 else 0), R[i], R[i + 1], (B[i], 1.08)); d = q if i == 0 else smin(d, q, .22)
            if i or n != 'Thumb':      # 손바닥 쪽 살: 마디마다 도톰하다
                m = (J[i] + J[i + 1]) / 2 - B[i] * R[i] * .34; l = np.linalg.norm(J[i + 1] - J[i]); d = smin(d, cap(p, m - f['D'][i] * l * .20, m + f['D'][i] * l * .20, R[i] * .74, R[i + 1] * .76), .42)
        for i in (1, 2): d = smin(d, ell(p, J[i] + B[i] * R[i] * .30, v3(1, 1, 1) * R[i] * (.80 if s.b else .76)), .5)      # 손마디
        return d
    def sdf(s, p):
        F, b = s.F, s.b; g = 1.1 if b else 1; W = 9
        w = cap(p, v3(.85, -4.6, 0), v3(.1, .6, 0), 3.62, 2.72, (v3(0, 0, 1), 1.10)); d = w
        d = smin(d, cap(p, v3(0, .2, 0), v3(.1, 2.2, 0), 2.6, 2.2, (v3(0, 0, 1), 1.28)), 1.2)
        for n, a, r in (('Index', v3(1.35, 1.6, -.1), 1.45), ('Middle', v3(.5, 1.6, -.25), 1.5), ('Ring', v3(-.5, 1.6, -.15), 1.45), ('Pinky', v3(-1.35, 1.5, .1), 1.35)): d = smin(d, cap(p, a, F[n]['J'][0] - v3(0, .15, 0), r * g, F[n]['R'][0] * 1.10), .95)
        d = smin(d, ell(p, v3(2.35, 4.1, 1.05), v3(1.75, 2.9, 1.45) * g), 1.0); d = smin(d, ell(p, v3(-2.15, 4.0, .85), v3(1.45, 3.2, 1.35) * g), .9)      # 엄지 두덩 · 새끼 두덩
        d = smin(d, cap(p, v3(3.3, 8.6, .55), v3(-2.7, 7.9, .75), 1.05 * g, .95 * g), .8)                                                              # 손가락 밑 살
        d = smin(d, cap(p, v3(1.9, 6.4, .2), v3(4.2, 6.1, 1.0), .85, .55), 1.3)                                                                      # 엄지와 검지 사이 막
        t = s.finger(p, 'Thumb'); d = smin(d, t, .75); fg = np.full(p.shape[:-1], 9.)
        for n in ('Index', 'Middle', 'Ring', 'Pinky'): fg = np.minimum(fg, s.finger(p, n))      # 손가락끼리는 붙지 않는다
        d = smin(d, fg, .55); k = 1.35 if b else 1
        for n in ('Index', 'Middle', 'Ring', 'Pinky'):
            f = F[n]; j = f['J'][0]; d = smin(d, ell(p, j + v3(0, -.1, -.62 * g), v3(.72, .85, .62) * g), .55)                                                  # 주먹 뼈
            a = v3(j[0] * .32 + .1, 1.6, -1.55 * g); d = smin(d, cap(p, a, j + v3(0, -.9, -1.12 * g), .16 * k, .22 * k), .42)                                          # 힘줄
        d = smin(d, cap(p, v3(1.6, 1.6, -1.2 * g), F['Thumb']['J'][1] + F['Thumb']['B'][0] * 1.02 * g, .16 * k, .2 * k), .45); d = smin(d, ell(p, v3(-2.2, .2, -1.35), v3(.75, .85, .8)), .6)      # 엄지 힘줄 · 손목 뼈
        if not b:      # 손등 핏줄
            for q in ([v3(-1.9, 2.4, -1.66), v3(-1.6, 4.6, -1.72), v3(-2.1, 6.9, -1.45)], [v3(-1.6, 4.6, -1.74), v3(-.2, 6.2, -1.74), v3(.0, 8.2, -1.7)], [v3(1.6, 3.2, -1.62), v3(1.9, 5.4, -1.68), v3(1.9, 7.8, -1.55)]):
                for i in (0, 1): d = smin(d, cap(p, q[i] + v3(0, 0, .10), q[i + 1] + v3(0, 0, .10), .13, .11), .5)
        if s.arm: t = ease(p[..., 1], -5.2, -.6); d = np.where(t <= 0, s.arm.sdf(p), np.where(t >= 1, d, s.arm.sdf(p) * (1 - t) + d * t))
        return d
    def carve(s, p, d):      # 주름 · 손금 · 손톱 자리
        F, b = s.F, s.b; near = np.abs(d) < .6; e = np.zeros_like(d); q = p[near]; o = np.zeros(len(q)); s_ = lambda x, w: np.exp(-(x / w) ** 2)
        for n, f in F.items():
            J, R, D, B = f['J'], f['R'], f['D'], f['B']
            for i in (0, 1, 2):
                if n == 'Thumb' and i == 0: continue
                r = q - J[i]; bis = D[i] + (D[i - 1] if i else D[i]); bis = bis / np.linalg.norm(bis); y = r @ bis; z = r @ B[i]; l = np.sqrt((r * r).sum(-1)); m = ease(l, R[i] * 1.75, R[i] * 1.25); y0 = R[i] * .75 if i == 0 else 0
                o += .13 * s_(y - y0, .12) * m * ease(z, .15, -.45); o += .055 * s_(y - y0 - .42, .09) * m * ease(z, .1, -.5)
                if i: 
                    for c, a in ((-.42, .055), (-.14, .085), (.14, .085), (.40, .055)): o += a * (1.4 if b else .6) * s_(y - c * R[i] / .9 - .07 * np.sin(q @ np.cross(D[i], B[i]) * 5 + c * 9), .065) * ease(l, R[i] * 1.5, R[i] * 1.1) * ease(z, .35, .85)
            if not b:      # 손톱: 테두리를 파고 판은 살짝 든다
                X = np.cross(D[2], B[2]); r = q - J[3]; x = r @ X; y = r @ D[2]; z = r @ B[2]; h = R[3] * .80; y1 = -.10; y0 = -1.52 * R[3] / .66; k = np.maximum(np.abs(x) / h, np.abs((y - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 1.6); k = np.where(z > .05, k, 9); o += .11 * s_(k - 1.02, .13) - .035 * ease(k, .95, .8)
        for a in ([(3.3, 7.4), (1.6, 7.2), (-.6, 6.4), (-2.2, 5.0)], [(-3.2, 7.3), (-1.2, 7.9), (.6, 8.4), (1.7, 9.0)], [(3.4, 7.2), (1.5, 6.4), (.3, 4.6), (.25, 2.2)]):
            m = np.full(len(q), 9.); 
            for u, v in zip(a, a[1:]): u, v = np.array(u), np.array(v); w = q[:, :2] - u; t = np.clip(w @ (v - u) / ((v - u) @ (v - u)), 0, 1); m = np.minimum(m, np.linalg.norm(w - t[:, None] * (v - u), axis=1))
            o += (.16 if b else .13) * s_(m, .13) * ease(q[:, 2], .3, .9)
        for c, a in ((-.15, .10), (.45, .06)): o += a * s_(q[:, 1] - c - .10 * q[:, 0] ** 2 * .3, .10) * ease(q[:, 2], .5, 1.3) * ease(np.abs(q[:, 0]), 3, 2)
        if b: o += .10 * ease(np.abs(noise(q * v3(1, .55, 1), 1.0, 3) - .5), .07, .0) + .05 * (noise(q, 1.6, 9) - .5)
        e[near] = o; return d + e
    def claw(s, p, n):      # 굽은 발톱
        f = s.F[n]; r = f['R'][3]; t = f['D'][2]; B = f['B'][2]; q = f['J'][3] - t * r * 1.35 + B * r * .28; d = 9; N = 7; ra = r * .80
        for i in range(N): u, w = i / N, (i + 1) / N; e = rot(t, np.cross(B, t), .12 + .15 * i) if (rot(t, np.cross(B, t), .1) - t) @ B < 0 else rot(t, np.cross(B, t), -.12 - .15 * i); z = q + e * .78; c = cap(p, q, z, ra * (1 - u ** 1.5) + .07, ra * (1 - w ** 1.5) + .07, (np.cross(t, B), 1.28)); d = c if i == 0 else smin(d, c, .06); q = z
        return d
    def build(s, line=False):      # line = 주름을 파지 않은 매끈한 겉면(외곽선)
        DX = LX if line else globals()['DX']; body = (lambda q: s.sdf(q)) if line else (lambda q: s.carve(q, s.sdf(q)))
        lo, hi = (v3(-8, s.arm.Y0 - .3, -8) if s.arm else v3(-6, -4.3, -5.2)), v3(9.4, 24.5, 9.8 if s.b else 8.6); ax = [np.arange(a, b, DX) for a, b in zip(lo, hi)]; p = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = np.empty(p.shape[:-1])
        for i in range(0, len(ax[0]), 12): d[i:i + 12] = body(p[i:i + 12])
        out = [d]
        if s.b: c = np.full(d.shape, 9.); [np.minimum(c, s.claw(p, n), out=c) for n in s.F]; out.append(c)
        R = []
        for k, D in enumerate(out):
            v, f, _, _ = marching_cubes(D, 0, spacing=(DX,) * 3); v = v + lo; fn = body if k == 0 else (lambda q: np.min([s.claw(q, n) for n in s.F], 0))
            h = .05; n = np.stack([fn(v + e) - fn(v - e) for e in np.eye(3) * h], -1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; v = v - n * np.clip(fn(v), -.1, .1)[:, None]
            t = v[f]; g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); bad = (g * n[f].sum(1)).sum(1) < 0; f = f.copy(); 
            if bad.mean() > .5: f = f[:, ::-1]
            R.append((v, n, f, k))
        return R
    def weights(s, v, claw):      # 뼈: 0 손바닥, 그 뒤로 손가락마다 셋
        names = list(s.F); D = np.stack([s.finger(v, n) for n in names], 1); w = np.zeros((len(v), 16)); a = D.argmin(1)
        for i, n in enumerate(names):
            f = s.F[n]; th = n == 'Thumb'; m = a == i; q = v[m]; S = []
            for k in range(3): r = q - f['J'][k]; e = f['D'][k] + (f['D'][k - 1] if k else (v3(0, 1, 0) if not th else f['D'][0])); e /= np.linalg.norm(e); b = f['R'][k] * (1.5 if th and k == 0 else .62); S.append(ease(r @ e, -b, b))
            S[0] = S[0] * ease(D[m, i], 1.3 if th else .8, .25); S[1] = S[1] * S[0]; S[2] = S[2] * S[1]
            w[m, 0] = 1 - S[0]; w[m, 1 + i * 3] = S[0] - S[1]; w[m, 2 + i * 3] = S[1] - S[2]; w[m, 3 + i * 3] = S[2]
        if claw: w[:] = 0; w[np.arange(len(v)), 3 + 3 * np.stack([s.claw(v, n) for n in names], 1).argmin(1)] = 1
        j = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, j, 1); return j, q / q.sum(1, keepdims=True)
    def paint(s, v, n, k, arm, near):      # 원래 그림의 붓질에 맞춘 색: 틈은 어둡고 붉게, 튀어나온 곳은 밝게
        F, b = s.F, s.b; full = lambda q: s.carve(q, s.sdf(q))
        if k: tip = np.min([np.linalg.norm(v - f['J'][3], axis=1) for f in F.values()], 0); t = ease(tip, .5, 3.6); st = noise(v * v3(3, .6, 3), 1.5, 2); c = np.outer(1 - t, (62, 48, 38)) + np.outer(t, (24, 19, 17)); return c * (.72 + .55 * st)[:, None] * (.85 + .4 * np.clip(-n[:, 2], 0, 1))[:, None]
        ao = np.clip(full(v + n * .9) / .9, 0, 1) * .55 + np.clip(full(v + n * .28) / .28, 0, 1.2) * .45; palm = ease(n[:, 2], -.1, .7); m1 = noise(v, .55, 1); m2 = noise(v, 1.7, 4); kn = np.zeros(len(v)); tp = np.zeros(len(v)); nl = np.zeros(len(v))
        for q, f in F.items():
            for i in (0, 1, 2):
                if q == 'Thumb' and i == 0: continue
                kn = np.maximum(kn, ease(np.linalg.norm(v - f['J'][i] - f['B'][i] * f['R'][i] * .8, axis=1), 1.25, .3))
            tp = np.maximum(tp, ease(np.linalg.norm(v - f['J'][3] + f['D'][2] * .3, axis=1), 1.7, .5))
            if not b: r = v - f['J'][3]; R = f['R'][3]; y1 = -.10; y0 = -1.52 * R / .66; e = np.maximum(np.abs(r @ np.cross(f['D'][2], f['B'][2])) / (R * .8), np.abs((r @ f['D'][2] - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 1.6); nl = np.maximum(nl, ease(np.where(r @ f['B'][2] > .05, e, 9), 1.0, .86))
        mix = lambda c, t, k: c + (np.array(t, float) - c) * k[:, None]; c = np.tile(np.array(arm, float), (len(v), 1))
        if b: c = mix(c, (70, 52, 38), ease(v[:, 1], -2.5, 1.5)); c = mix(c, (92, 72, 55), kn * .6 * (1 - palm)); c = mix(c, (58, 40, 33), palm * .75); c = mix(c, (36, 27, 22), tp * .7); c *= (.80 + .28 * m1 + .22 * m2)[:, None]
        else: c = mix(c, (228, 178, 145), ease(v[:, 1], -2, 2) * .8); c = mix(c, (214, 138, 112), kn * .55); c = mix(c, (226, 160, 132), palm * .55); c = mix(c, (218, 132, 108), tp * .55); c = mix(c, (236, 190, 172), nl * .9); c *= (.93 + .10 * m1 + .05 * m2)[:, None]
        tone = ease(-(v[:, 2]) + n @ v3(.1, -.25, -.7) * 2.2, -2.5, 2.8); dark = (.36, .27, .24) if b else (.62, .44, .38); c *= ((.84 if b else .92) + (.22 if b else .13) * tone)[:, None]; k2 = 1 - ease(ao, .05, .80); c = c * (1 - k2[:, None] * (1 - np.array(dark))); 
        if s.arm: t = ease(v[:, 1], 1.6, -3.4)[:, None]; return c * (1 - t) + s.arm.color(v) * t
        d = np.linalg.norm(v[:, None] - near[0][None], axis=2); j = np.argsort(d, 1)[:, :5]; w = 1 / (np.take_along_axis(d, j, 1) + .25) ** 2; a = (near[1][j] * w[..., None]).sum(1) / w.sum(1, keepdims=True); t = ease(v[:, 1], 1.2, -2.6)[:, None]; return c * (1 - t) + a * t      # 손목은 팔의 색으로 이어진다

def wrist(J, w, v, h, hi, la):      # 손목 위쪽은 팔뼈를 따라 부드럽게 휜다
    if not h.arm: return J, w
    J = J * 1; w = w * 1; m = v[:, 1] < 1.8; t = ease(v[m, 1], -4.2, 1.8); J[m] = [hi, la, hi, hi]; w[m] = np.c_[t, 1 - t, 0 * t, 0 * t]; return J, w

# ---------- glb 읽고 쓰기 ----------
T = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4'}; CN = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def main(src, dst):
    b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = bytearray(b[28 + n:]); A, BV, N = j['accessors'], j['bufferViews'], j['nodes']
    def get(i): a = A[i]; o = BV[a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(bytes(bin_[o:o + a['count'] * CN[a['type']] * np.dtype(T[a['componentType']]).itemsize]), T[a['componentType']]).reshape(-1, CN[a['type']]).copy()
    def add(x, ct, ty, **k):
        while len(bin_) % 4: bin_.append(0)
        x = x.astype(T[ct]); BV.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': x.nbytes}); bin_.extend(x.tobytes()); A.append({'bufferView': len(BV) - 1, 'componentType': ct, 'count': len(x), 'type': ty, **k}); return len(A) - 1
    sk = j['skins'][0]; JN = sk['joints']; nm = [N[k]['name'] for k in JN]; ib = get(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); bind = np.linalg.inv(ib.astype(float)); pr0 = j['meshes'][0]['primitives'][0]['attributes']; col0 = get(pr0['TEXCOORD_0'])
    v = BV[j['images'][0]['bufferView']]; im = np.asarray(Image.open(io.BytesIO(bytes(bin_[v.get('byteOffset', 0):][:v['byteLength']]))).convert('RGB')); FR = {}
    for s in ('Left', 'Right'):
        x = 1 if s == 'Left' else -1; H, Fg = bind[nm.index(s + 'Hand')][:3, 3], bind[nm.index(s + 'Fingers')][:3, 3]; fd = (Fg - H) / np.linalg.norm(Fg - H); lat = v3(-x * .41, -.38, .83); lat -= fd * (lat @ fd); lat /= np.linalg.norm(lat); FR[s] = (H, np.stack([lat, fd, np.cross(lat, fd) * -x]))
    ap = j['meshes'][0]['primitives'][0]; H, M = FR['Right']; J0 = get(ap['attributes']['JOINTS_0']); W0 = get(ap['attributes']['WEIGHTS_0']); ar = np.isin(J0[np.arange(len(J0)), W0.argmax(1)], [nm.index('Right' + k) for k in ('LowerArm', 'Hand', 'Fingers')]); T0 = get(ap['indices']).reshape(-1, 3); ARM = Arm((get(ap['attributes']['POSITION']) - H) @ M.T / U, T0[ar[T0].all(1)], get(ap['attributes']['TEXCOORD_0']), im)
    # 옛 손을 떼고, 팔 끝은 새 손목 안으로 오므린다
    for me in j['meshes']:
        p = me['primitives'][0]; a = p['attributes']; P = get(a['POSITION']); J = get(a['JOINTS_0']); W = get(a['WEIGHTS_0']); I = get(p['indices']).reshape(-1, 3); d = J[np.arange(len(J)), W.argmax(1)]; cut = np.zeros(len(P), bool)
        for s in FR:
            H, M = FR[s]; hd = np.isin(d, [nm.index(s + 'Hand'), nm.index(s + 'Fingers')]); cut |= hd; L = (P - H) @ M.T / U; fa = (d == nm.index(s + 'LowerArm')) & (L[:, 1] > -5) & (np.hypot(L[:, 0], L[:, 2]) < 9); y = np.minimum(L[:, 1], .8); c = np.stack([.85 - .145 * (y + 4.6), y, 0 * y], 1); r = L * 1.; r[:, 1] = y; q = c + (r - c) * np.where(L[:, 1] > -3.2, .52, .93)[:, None] * v3(1, 1, 1); P[fa] = ((q * U) @ M + H)[fa]
            if s == 'Right': fa = (d == nm.index(s + 'LowerArm')) & (L[:, 1] > -9.5) & (np.hypot(L[:, 0], L[:, 2]) < 12); q = L * 1.; q[:, 1] = np.minimum(q[:, 1], -4); c = np.c_[np.interp(q[:, 1], ARM.y, ARM.C[:, 0]), q[:, 1], np.interp(q[:, 1], ARM.y, ARM.C[:, 1])]; P[fa] = (((c + (q - c) * .62) * U) @ M + H)[fa]
        I = I[cut[I].sum(1) < 1]; a['POSITION'] = add(P, 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()); p['indices'] = add(I.reshape(-1, 1), 5125, 'SCALAR')
    IB = [m for m in ib]; Q = {k: [] for k in 'PNCJWI'}; O = {k: [] for k in 'PNJWI'}; nv = no = 0
    for s in ('Left', 'Right'):
        h = Hand(s == 'Left'); h.arm = ARM if s == 'Right' else None; la = nm.index(s + 'LowerArm'); H, M = FR[s]; hi = nm.index(s + 'Hand'); flip = np.linalg.det(M) < 0; hb = bind[hi]; hr = np.linalg.inv(hb); bones = [hi]; par = JN[hi]
        for f, q in h.F.items():
            up, ub = par, hb
            for i in range(3):
                m = hb.copy(); m[:3, 3] = q['J'][i] * U @ M + H; l = np.linalg.inv(ub) @ m; N.append({'name': f'{s}Hand{f}{i + 1}', 'translation': l[:3, 3].tolist()}); N[up].setdefault('children', []).append(len(N) - 1); up, ub = len(N) - 1, m; JN.append(up); bones.append(len(JN) - 1); IB.append(np.linalg.inv(m))
        L = (get(pr0['POSITION']) - H) @ M.T / U; near = (np.abs(L[:, 1] + 3.5) < 2.2) & (np.hypot(L[:, 0], L[:, 2]) < 6); uv = col0[near] % 1; pc = im[(uv[:, 1] * (im.shape[0] - 1)).astype(int), (uv[:, 0] * (im.shape[1] - 1)).astype(int)].astype(float); arm = np.median(pc, 0); pc = arm + (pc - arm) * .75; armv = (L[near], pc)
        for v, n, f, k in h.build():
            ji, w = h.weights(v, k); c = np.clip(h.paint(v, n, k, arm, armv) / 255, 0, 1); c = np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); keep = v[f][:, :, 1].min(1) > (ARM.Y0 if h.arm else -4.05); f = f[keep]
            if flip: f = f[:, ::-1]
            jj = np.array(bones)[ji]; jj, w = wrist(jj, w, v, h, hi, la); wp = lambda q: q * U @ M + H; Q['P'].append(wp(v)); Q['N'].append(n @ M); Q['C'].append(c); Q['J'].append(jj); Q['W'].append(w); Q['I'].append(f + nv); nv += len(v)
            print(s, k, len(v), len(f), arm)
        for v, n, f, k in h.build(True):
            ji, w = h.weights(v, k); f = f[v[f][:, :, 1].min(1) > (ARM.Y0 + 1.6 if h.arm else -2.4)]; jo, w = wrist(np.array(bones)[ji], w, v, h, hi, la); f = f if flip else f[:, ::-1]; O['P'].append((v + n * (.15 if k == 0 else .11)) * U @ M + H); O['N'].append(n @ M); O['J'].append(jo); O['W'].append(w); O['I'].append(f + no); no += len(v)
    sk['inverseBindMatrices'] = add(np.array(IB).transpose(0, 2, 1).reshape(-1, 16), 5126, 'MAT4'); MT = j['materials']; MT.append({'name': 'Hand_Mat', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .7}}); line = next(i for i, m in enumerate(MT) if 'utline' in m['name']); par = next(q for q in N if any(N[c].get('mesh') == 0 for c in q.get('children', [])))
    for name, S, mat in (('Deity_Hands', Q, len(MT) - 1), ('Deity_Hands_Outline', O, line)):
        P = np.concatenate(S['P']); a = {'POSITION': add(P, 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': add(np.concatenate(S['N']), 5126, 'VEC3'), 'JOINTS_0': add(np.concatenate(S['J']), 5121, 'VEC4'), 'WEIGHTS_0': add(np.concatenate(S['W']), 5126, 'VEC4')}
        if 'C' in S: C = np.concatenate(S['C']); a['COLOR_0'] = add(np.c_[C, np.ones(len(C))] * 65535, 5123, 'VEC4', normalized=True)
        j['meshes'].append({'name': name, 'primitives': [{'attributes': a, 'indices': add(np.concatenate(S['I']).reshape(-1, 1), 5125, 'SCALAR'), 'material': mat}]}); N.append({'name': name, 'mesh': len(j['meshes']) - 1, 'skin': 0}); par['children'].append(len(N) - 1)
    j['buffers'] = [{'byteLength': len(bin_)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    open(dst, 'wb').write(b'glTF' + struct.pack('<III', 2, 28 + len(js) + len(bin_), len(js)) + struct.pack('<I', 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
main(*sys.argv[1:3])
