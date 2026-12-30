# 갓 쓴 자객 모델: 설정화 치수(8등신, 429화소 = 1m)를 재서 부품별로 만들고 뼈와 그늘을 입힌다 → models/outlaw.glb
#   python tools/gat_model.py 그림폴더 출력.glb        (그림은 tools/gat_tex.py 가 만든다)
import sys, json, struct, numpy as np, cv2, trimesh
from scipy.interpolate import PchipInterpolator as Pch
from scipy.spatial import Delaunay
D, OUT = sys.argv[1:3]; K = 429.; rng = np.random.default_rng(3)
P = lambda x, y, z: np.array([x / K, (1016 - y) / K, (z - 1010) / K])      # x = 가운데에서 잰 화소(+ = 왼손 쪽), y = 앞 그림 세로, z = 옆 그림 가로
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
J = {'Hips': (0, 620, 1005), 'Spine': (0, 575, 1005), 'Spine1': (0, 510, 1005), 'Spine2': (0, 450, 1005), 'Neck': (0, 350, 1005), 'Head': (0, 322, 1010)}
for s, n in ((1, 'Left'), (-1, 'Right')):
    J |= {n + 'Arm': (90 * s, 418, 998), n + 'ForeArm': (183 * s, 500, 992), n + 'Hand': (279 * s, 584, 988), n + 'UpLeg': (46 * s, 645, 1008), n + 'Leg': (68 * s, 806, 1006), n + 'Foot': (72 * s, 968, 994)}
PAR = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for n in ('Left', 'Right'): PAR |= {n + 'Arm': 'Spine2', n + 'ForeArm': n + 'Arm', n + 'Hand': n + 'ForeArm', n + 'UpLeg': 'Hips', n + 'Leg': n + 'UpLeg', n + 'Foot': n + 'Leg'}
BN = list(J); BI = {n: i for i, n in enumerate(BN)}; JP = {n: P(*v) for n, v in J.items()}
# ── 그림 자리 (atlas 4096) ──
F = lambda x, y: ((x - 165) * 3, (y - 172) * 3)
def uF(p, k=1.): return F(500 + p[0] * K * k, 1016 - p[1] * K)
def uB(p): x, y = 1584 - p[0] * K, 1016 - p[1] * K; return (2040 + (x - 1245) * 3, (y - 172) * 3)
def uS(p): return ((p[2] * K + 1010 - 870) * 4 - 280, (1016 - p[1] * K - 172) * 4 - 2872 + 2580)
TILE = {'suit': (1160, 2580, 512, 512), 'lining': (1690, 2580, 512, 512), 'glove': (2220, 2580, 512, 512), 'hair': (3280, 2580, 512, 512), 'tal': (0, 3180, 900, 900), 'shirt': (2560, 3320, 128, 128), 'gold': (920, 3180, 512, 512), 'feather': (1450, 3180, 256, 900), 'cape': (2900, 3180, 900, 900)}
for i, n in enumerate(['brass', 'red', 'white', 'ivory', 'black', 'sole', 'chain', 'brown']): TILE[n] = (1740 + 140 * i, 3180, 128, 128)
TILE['bone'] = (2700, 3320, 128, 128)
def uT(n, u, v): x, y, w, h = TILE[n]; m = 5; return (x + m + (w - 2*m) * np.clip(u, 0, 1), y + m + (h - 2*m) * np.clip(v, 0, 1))
class Part:
    def __init__(s): s.v, s.f, s.uv, s.w, s.cr, s.mat, s.nv = [], [], [], [], [], [], 0
    def add(s, v, f, uv, w, crease=38, mat=0):      # uv = 면마다 꼭짓점별 자리, w = 꼭짓점별 {뼈: 몫}
        s.v.append(np.asarray(v, float)); s.f.append(np.asarray(f, int) + s.nv); s.uv.append(np.asarray(uv, float)); s.w += w; s.cr += [crease] * len(f); s.mat += [mat] * len(f); s.nv += len(v)
body, head, gat = Part(), Part(), Part()
# ── 뼈 몫 ──
def spineW(p):
    y = 1016 - p[1] * K; w = {}; seq = [('Hips', 700), ('Spine', 585), ('Spine1', 525), ('Spine2', 465)]
    if y >= 610: return {'Hips': 1}
    for (a, ya), (b, yb) in zip([('Hips', 610), ('Spine', 565), ('Spine1', 510)], [('Spine', 565), ('Spine1', 510), ('Spine2', 455)]):
        if yb <= y <= ya: t = float(sm(ya, yb, y)); return {a: 1 - t, b: t}
    return {'Spine2': 1}
def mix(a, b, t):
    o = {k: v * (1 - t) for k, v in a.items()}
    for k, v in b.items(): o[k] = o.get(k, 0) + v * t
    return o
def legsW(p, k):      # 엉덩이 아래 천: 다리를 조금 따라간다
    t = float(sm(-.10, .10, p[0])); return mix({'Hips': 1}, {'LeftUpLeg': t, 'RightUpLeg': 1 - t}, k)
def neckW(p): y = 1016 - p[1] * K; return mix({'Spine2': 1}, mix({'Neck': 1}, {'Head': 1}, float(sm(365, 335, y))), float(sm(405, 370, y)))
# ── 면 만들기 ──
def gridF(R, C, flip=False):
    f = []
    for i in range(R - 1):
        for j in range(C - 1):
            a, b, c, d = i*C+j, i*C+j+1, (i+1)*C+j+1, (i+1)*C+j; q = [(a, c, b), (a, d, c)] if (i + j) % 2 else [(a, d, b), (b, d, c)]; f += [t[::-1] for t in q] if flip else q
    return np.array(f)
def loft(part, rings, N, uvf, wf, caps=(0, 0), capuv=('black', 'black'), crease=38, mat=0, n=2.3):
    """rings: (중심, 가로축벡터, 앞축벡터, 뒤축벡터) · uvf(점, 각, 고리번호, 앞쪽인가)"""
    V, ang = [], np.linspace(-np.pi/2, 1.5 * np.pi, N + 1)      # -90° = 가로 -, 0° = 앞, 90° = 가로 +
    for c, ax, fr, bk in rings:
        for a in ang: s, k = np.sin(a), np.cos(a); V.append(c + ax * np.sign(s) * abs(s) ** (2/n) + (fr if k >= 0 else bk) * abs(k) ** (2/n))
    V = np.array(V); f = gridF(len(rings), N + 1); uv = []
    for t in f:
        j = [i % (N + 1) for i in t]; front = np.mean(j) < N / 2; uv.append([uvf(V[i], ang[i % (N + 1)], i // (N + 1), front) for i in t])
    nrm = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); cen = V[f].mean(1); mid = np.array([r[0] for r in rings]); 
    o = cen - mid[np.clip(np.array(f).mean(1) // (N + 1), 0, len(rings) - 1).astype(int)]
    if (nrm * o).sum() < 0: f = f[:, ::-1]; uv = [u[::-1] for u in uv]
    part.add(V, f, uv, [wf(p) for p in V], crease, mat)
    for e, on in enumerate(caps):
        if not on: continue
        b = 0 if e == 0 else (len(rings) - 1) * (N + 1); rv = V[b:b + N]; c = rv.mean(0); d = c - rings[1 if e == 0 else -2][0]; c = c + d / (np.linalg.norm(d) + 1e-9) * on * .01; vv = np.vstack([rv, c]); ff = [(i, (i + 1) % N, N) for i in range(N)]
        if np.dot(np.cross(vv[ff[0][1]] - vv[ff[0][0]], c - vv[ff[0][0]]), d) < 0: ff = [t[::-1] for t in ff]
        q = capuv[e]; part.add(vv, ff, [[(uvf(vv[i], ang[i], b // (N + 1), i < N / 2) if q is None else uT(q, .5 + .4 * np.cos(i), .5 + .4 * np.sin(i))) if i < N else (uvf(rv[0] * 0 + c, 0, b // (N + 1), True) if q is None else uT(q, .5, .5)) for i in t] for t in ff], [wf(p) for p in vv], crease, mat)
X, Y, Z = np.eye(3)
def shell(part, G, th, uvo, uvi, wf, flip=False, crease=30, mat=0):      # G[행][열] 겉면 → 두께 있는 천
    R, C = G.shape[:2]; V = G.reshape(-1, 3); f = gridF(R, C, flip); n = np.zeros_like(V); fn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], fn)
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; I = V - n * th; W = [wf(p) for p in V]
    idx = lambda i: (i // C, i % C); part.add(V, f, [[uvo(V[i], *idx(i), (idx(t[0]), fn[k] / (np.linalg.norm(fn[k]) + 1e-12))) for i in t] for k, t in enumerate(f)], W, crease, mat); part.add(I, f[:, ::-1], [[uvi(I[i], *idx(i)) for i in t[::-1]] for t in f], W, crease, mat)
    rim = [j for j in range(C)] + [i * C + C - 1 for i in range(1, R)] + [(R - 1) * C + j for j in range(C - 2, -1, -1)] + [i * C for i in range(R - 2, 0, -1)]; m = len(rim); vv = np.vstack([V[rim], I[rim]]); ff = []
    for a in range(m): b = (a + 1) % m; ff += [(a, m + a, b), (b, m + a, m + b)]
    ff = np.array(ff) if flip else np.array(ff)[:, ::-1]; part.add(vv, ff, [[uvi(vv[i], 0, 0) for i in t] for t in ff], [W[rim[i % m]] for i in range(2 * m)], 20, mat)
def spl(pts, n):      # 점들을 지나는 매끄러운 줄
    pts = np.array(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; return Pch(t, pts, axis=0)(np.linspace(0, t[-1], n))
def tube(part, pts, r, N, uvf, wf, caps=(1, 1), crease=60, mat=1, flat=1.):
    pts = np.asarray(pts); m = len(pts); r = np.broadcast_to(r, m); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], X if abs(T[0][0]) < .8 else Z); u /= np.linalg.norm(u); R = []
    for i in range(m): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); R.append((pts[i], u * r[i], w * r[i] * flat, -w * r[i] * flat))
    loft(part, R, N, uvf, wf, caps, (None, None), crease, mat, 2.)
sol = lambda n: (lambda p, a, i, f: uT(n, .5 + .4 * np.sin(a), .5 + .4 * np.cos(a * 1.7 + i)))
wK = lambda **k: (lambda p: dict(k))
# ── 몸통 ──
TB = np.array([(372, -45, 45, 1048, 965), (395, -75, 75, 1066, 952), (420, -95, 95, 1076, 947), (450, -98, 98, 1083, 945), (480, -92, 92, 1086, 947), (510, -84, 84, 1085, 951), (545, -76, 76, 1083, 957), (585, -76, 76, 1083, 957), (602, -84, 87, 1086, 954), (625, -88, 96, 1088, 950), (650, -92, 96, 1090, 948), (674, -96, 98, 1092, 946)], float)
tb = Pch(TB[:, 0], TB[:, 1:], axis=0); fold = lambda a: np.sin(a) * .6 + a / (np.pi/2) * .4
def ring(y, g=0): l, r, zf, zb = tb(y); c = (l + r) / 2; zc = 1012; return (P(c, y, zc), X * ((r - l) / 2 + g) / K, Z * (zf + g - zc) / K, Z * -(zc - zb + g) / K)
def zsurf(x, y, g=0): l, r, zf, zb = tb(np.clip(y, 372, 674)); u = np.clip(abs(x - (l + r) / 2) / ((r - l) / 2), 0, .985); return 1012 + (zf + g - 1012) * (1 - u ** 2.3) ** (1 / 2.3)
ys = np.r_[np.linspace(372, 540, 22), np.linspace(552, 674, 15)]
def uvBody(p, a, i, front):
    y = 1016 - p[1] * K
    if front and y > 588 and a < -.10 * (1 if y < 592 else .6): return uT('suit', .5 + a / np.pi * .9 + .2, (y - 480) / 300)
    if front: l, r = tb(y)[:2]; return F(500 + (l + r) / 2 + (r - l) / 2 * fold(a) * .965, min(y, 672))
    return uT('suit', .5 + (a - np.pi) / np.pi * .95, (y - 360) / 330)
def wBody(p): y = 1016 - p[1] * K; return spineW(p) if y < 615 else legsW(p, .30 * float(sm(615, 674, y)))
rs = [ring(y) for y in ys]; l, r, zf, zb = tb(674); rs += [ring(674, -5), ring(655, -7)]; loft(body, rs, 48, uvBody, wBody, crease=42)
# 허리띠
def uvBelt(p, a, i, front): y = np.clip(1016 - p[1] * K, 543, 584); a2 = a if front else np.pi - a; return F(500 + 74 * fold(a2) * .96, y) if front else F(500 + abs(74 * fold(a2) * .9) * .55 + 20, y)
loft(body, [ring(541, 0), ring(541, 5), ring(549, 6.5), ring(562, 6), ring(565, 5), ring(567, 6.5), ring(580, 6.5), ring(586, 5), ring(586, 0)], 48, uvBelt, spineW, crease=32)
# ── 앞에 붙는 조각: 설정화 모양 그대로 오려 두께를 준다 ──
def plate(part, poly, z0, th, wf, uv=uF, step=7, bulge=0., mat=0, crease=35):
    poly = np.array(poly, float); E = []
    for a, b in zip(poly, np.roll(poly, -1, 0)): n = max(1, int(np.ceil(np.linalg.norm(b - a) / step))); E += [a + (b - a) * t / n for t in range(n)]
    E = np.array(E); m = len(E); c = E.astype(np.float32).reshape(-1, 1, 2); G = [(x, y) for x in np.arange(poly[:, 0].min(), poly[:, 0].max(), step) for y in np.arange(poly[:, 1].min(), poly[:, 1].max(), step) if cv2.pointPolygonTest(c, (float(x), float(y)), True) > step * .55]; Q = np.vstack([E] + ([G] if G else []))
    f = [t for t in Delaunay(Q).simplices if cv2.pointPolygonTest(c, tuple(map(float, Q[t].mean(0))), False) > 0]; f = np.array([t if np.cross(np.r_[Q[t[1]] - Q[t[0]], 0], np.r_[Q[t[2]] - Q[t[0]], 0])[2] < 0 else t[::-1] for t in f])
    dist = np.array([max(0, cv2.pointPolygonTest(c, (float(x), float(y)), True)) for x, y in Q]); md = dist.max() + 1e-6; Fv = np.array([P(x - 500, y, z0(x - 500, y) + th + bulge * np.sqrt(np.clip(1 - (1 - d / md) ** 2, 0, 1))) for (x, y), d in zip(Q, dist)]); Bv = np.array([P(x - 500, y, z0(x - 500, y) - 1.5) for x, y in E]); cen = E.mean(0)
    iu = lambda i: uv(P(*(cen + (Q[i] - cen) * .94 - (500, 0)), 0)); part.add(Fv, f, [[iu(i) for i in t] for t in f], [wf(p) for p in Fv], crease, mat); vv = np.vstack([Fv[:m], Bv]); s = [q for a in range(m) for q in ((a, m + a, (a + 1) % m), ((a + 1) % m, m + a, m + (a + 1) % m))]
    ar = .5 * sum(E[i][0] * E[(i+1) % m][1] - E[(i+1) % m][0] * E[i][1] for i in range(m)); s = [t[::-1] for t in s] if ar < 0 else s; part.add(vv, s, [[iu(i % m) for i in t] for t in s], [wf(p) for p in vv], 25, mat)
on = lambda g: (lambda x, y: zsurf(x, y, g)); wS = spineW
for sg in (1, -1):
    q = lambda L: [(500 + sg * (x - 500), y) for x, y in L]
    plate(body, q([(567, 412), (586, 412), (592, 440), (594, 462), (595, 486), (583, 487), (580, 460), (571, 432)]), on(1), 2.5, wS)
    plate(body, q([(582, 500), (587, 487), (595, 482), (606, 494), (603, 512), (597, 554), (582, 554)]), on(3), 10, wS, bulge=3)
hz = lambda b: (lambda x, y: zsurf(x, min(y, 672), b) + 0 * y)
wT = lambda p: legsW(p, .25 * float(sm(620, 730, 1016 - p[1] * K)))
plate(body, [(444, 572), (458, 572), (443, 706), (424, 699)], hz(3), 3, wT, bulge=1.5); plate(body, [(453, 572), (465, 572), (466, 736), (444, 731)], hz(7), 3, wT, bulge=1.5)
plate(body, [(452, 557), (462, 552), (476, 553), (480, 562), (488, 580), (474, 577), (468, 580), (456, 577), (450, 566)], on(6), 4, wS, step=5, bulge=9)
plate(body, [(449, 502), (493, 495), (495, 514), (451, 517)], on(1), 3, wS); plate(body, [(545, 452), (561, 437), (573, 450)], on(0), 2, wS, step=5)
# 오른쪽 허리의 천 매듭
c = P(-94, 568, 985); loft(body, [(c + Y * h * 27 / K, X * r * 20 / K, Z * r * 26 / K, -Z * r * 26 / K) for h, r in ((1, .35), (.8, .82), (.45, 1), (.12, .86), (-.15, 1.0), (-.5, 1.02), (-.82, .72), (-1, .3))], 14, lambda p, a, i, fr: F(np.clip(405 + np.sin(a) * 11, 393, 417), np.clip(1016 - p[1] * K, 549, 588)), wS, (1, 1), (None, None), crease=24)
# ── 팔 ──
for s, n in ((1, 'Left'), (-1, 'Right')):
    d = np.array([.775 * s, -.632, 0]); pp = np.array([.632 * s, .775, 0]); C = Pch([-28, 0, 30, 60, 90, 104, 128, 140, 158, 176, 190], [(66, 398, 34), (90, 418, 36), (125, 455, 33.5), (155, 476, 31), (183, 500, 29), (195, 510, 28), (214, 527, 26.5), (229, 539, 24), (244, 553, 21), (266, 573, 17.5), (277, 583, 16)], axis=0)
    def wA(p, n=n, d=d):
        t = (p - JP[n + 'Arm']) @ d; e = np.linalg.norm(JP[n + 'ForeArm'] - JP[n + 'Arm']); return mix(mix({'Spine2': 1}, {n + 'Arm': 1}, float(sm(-.06, .055, t))), {n + 'ForeArm': 1}, float(sm(e - .055, e + .055, t)))
    def uvA(p, a, i, front, s=s, pp=pp, C=C, us=None):
        c = cen[min(i, len(cen) - 1)]; h = half[min(i, len(half) - 1)]; q = c + pp * h * fold(a if front else np.pi - a) * .86; return uF(q) if front else uB(q)
    us = np.r_[np.linspace(-28, 104, 17), 116, 128, 139]; cen = [P(C(u)[0] * s, C(u)[1], 992) for u in us]; half = [C(u)[2] / K for u in us]
    loft(body, [(c, pp * h, Z * h * 1.0, -Z * h * 1.0) for c, h in zip(cen, half)] + [(cen[-1], pp * half[-1] * .8, Z * half[-1] * .8, -Z * half[-1] * .8)], 24, uvA, wA, crease=40, n=2.1)
    us = np.array([134, 138, 146, 147.5, 155, 156.5, 164, 165.5, 173, 174.5, 181, 183]); cen = [P(C(u)[0] * s, C(u)[1], 990) for u in us]; half = [(C(u)[2] + (1.6 if i % 2 else 0) - .4) / K for i, u in enumerate(us)]; loft(body, [(c, pp * h, Z * h * .98, -Z * h * .98) for c, h in zip(cen, half)], 24, uvA, wA, crease=26, n=2.1)
    us = np.array([180, 181, 188, 189]); cen = [P(C(u)[0] * s, C(u)[1], 989) for u in us]; loft(body, [(c, pp * h / K, Z * h / K, -Z * h / K) for c, h in zip(cen, (15, 17.6, 17.2, 13))], 24, lambda p, a, i, f: uT('white', .5 + .4 * np.sin(a), i / 4), wA, crease=26)
    # ── 다리 ──
    LG = Pch([628, 655, 680, 705, 760, 780, 830, 868, 882, 893, 909, 913], [(44, 46, 1064, 958), (47, 47, 1063, 962), (50, 46.5, 1061, 967), (53, 45, 1059, 972), (60, 39.5, 1055, 977), (63, 38, 1051, 976), (64.5, 32, 1040, 968), (68, 35.5, 1033, 961), (69.5, 36.5, 1031, 958), (69, 33, 1029, 961), (69.5, 25, 1019, 967), (70, 21, 1015, 969)], axis=0)
    ly = np.r_[np.linspace(628, 868, 18), 876, 882, 888, 893, 900, 906, 910]
    def wL(p, n=n): y = 1016 - p[1] * K; return mix(mix({'Hips': 1}, {n + 'UpLeg': 1}, float(sm(622, 668, y))), {n + 'Leg': 1}, float(sm(780, 832, y)))
    def uvL(p, a, i, front, s=s):
        y = 1016 - p[1] * K; cx, hw_ = LG(np.clip(y, 628, 913))[:2]; x = cx + hw_ * fold(a if front else np.pi - a) * s * .86; y = max(y, 690 if front else 700)
        if front: return F(500 + x, y)
        return (2040 + (1584 + (x if y > 760 else x) - 1245) * 3, (y - 172) * 3) if y > 835 else uT('suit', .5 + (a - np.pi) / np.pi * .9, (y - 640) / 250)
    zc = 1006; loft(body, [(P(c * s, y, zc), X * h / K, Z * (zf - zc) / K, Z * (zb - zc) / K) for y in ly for c, h, zf, zb in [LG(y)]], 26, uvL, wL, crease=40, n=2.2)
    WR = [(906, 70, 22, 1018, 967), (909, 70, 23.5, 1019.5, 966)]
    for y in (920, 932, 944, 956): t = (y - 909) / 60; WR += [(y - .7, 70 + 2.5 * t, 23 - 2.5 * t, 1019 - t, 966.5 + 1.5 * t), (y + .7, 70 + 2.5 * t, 21.8 - 2.5 * t, 1017.8 - t, 967.8 + 1.5 * t), (y + 2.2, 70 + 2.5 * t, 23.4 - 2.5 * t, 1019.4 - t, 966.2 + 1.5 * t)]
    WR += [(968, 72.5, 21, 1018.5, 967), (971, 72.5, 19, 1017, 969)]; wC = lambda p, n=n: mix({n + 'Leg': 1}, {n + 'Foot': 1}, .6 * float(sm(950, 975, 1016 - p[1] * K)))
    def uvW(p, a, i, front, s=s): y = np.clip(1016 - p[1] * K, 911, 966); x = 71 + 20 * fold(a if front else np.pi - a) * s * .93; return F(500 + x, y) if front else (2040 + (1584 + x - 1245) * 3, (y - 172) * 3)
    loft(body, [(P(c * s, y, 994), X * h / K, Z * (zf - 994) / K, Z * (zb - 994) / K) for y, c, h, zf, zb in WR], 24, uvW, wC, crease=28, n=2.2)
    # 신발: 옆 그림
    tw = np.radians(11) * s; O = P(72 * s, 1016, 992); rx = np.array([np.cos(tw), 0, -np.sin(tw)]); rz = np.array([np.sin(tw), 0, np.cos(tw)]); fw = lambda p, n=n: mix({n + 'Foot': 1}, {n + 'Leg': 1}, .35 * float(sm(985, 965, 1016 - p[1] * K)) * float((p - O) @ rz < .08))
    def uvS(p, a, i, f): z = (p - O) @ rz * K + 992; y = 1016 - p[1] * K; return ((np.clip(z, 966, 1083) - 870) * 4 - 280, (np.clip(y, 968, 1013) - 172) * 4 - 2872 + 2580)
    SH = [(964, 11, 990), (967, 16, 974), (975, 19.5, 966), (990, 21, 964), (1005, 21, 965), (1017, 20.5, 969), (1028, 20.5, 980), (1040, 21.5, 987), (1055, 23, 991), (1068, 22, 995), (1077, 18, 999), (1084, 11, 1005)]
    R = [];
    for z, h, t in SH: b = 1012.5; c = (t + b) / 2; R.append((P(0, c, 1010) * [0, 1, 0] + [O[0], 0, O[2]] + rz * (z - 992) / K, rx * h / K, Y * (c - t) / K, -Y * (b - c) / K))
    loft(body, R, 20, uvS, fw, (1, 1), (None, None), crease=42, n=2.5)
    R = []
    for z, h, y1 in [(963, 11, 1016), (965.5, 16, 1016), (975, 19.8, 1016), (995, 21.2, 1016), (998, 21, 1014.5), (1015, 20.4, 1014.3), (1035, 21.6, 1015.6), (1055, 23.4, 1016), (1070, 22.4, 1016), (1079, 18, 1015.2), (1085.5, 11, 1014)]: h *= .88; z = 1023 + (z - 1023) * .965; c = (1010.5 + y1) / 2; R.append((P(0, c, 1010) * [0, 1, 0] + [O[0], 0, O[2]] + rz * (z - 992) / K, rx * h / K, Y * (c - 1010.5) / K, -Y * (y1 - c) / K))
    loft(body, R, 16, sol('sole'), fw, (1, 1), (None, None), crease=30, n=3)
# ── 망토 윗자락 (양쪽 대칭) ──
RB = [[(43, 392, 1053), (45, 396, 1057), (47, 400, 1060), (49, 404, 1062), (51, 409, 1063)], [(41, 370, 1040), (53, 382, 1056), (68, 396, 1068), (80, 409, 1072), (92, 423, 1072)], [(38, 350, 1018), (60, 361, 1036), (86, 379, 1050), (112, 405, 1052), (131, 434, 1046)],
      [(36, 336, 994), (62, 352, 1008), (102, 366, 1018), (136, 394, 1022), (161, 446, 1018)], [(32, 330, 974), (62, 351, 978), (114, 371, 980), (144, 401, 980), (167, 450, 980)], [(26, 328, 964), (58, 355, 950), (106, 380, 942), (146, 424, 944), (157, 480, 952)],
      [(18, 327, 959), (48, 360, 942), (88, 410, 930), (122, 470, 932), (124, 537, 950)], [(9, 327, 957), (28, 364, 938), (52, 430, 924), (74, 502, 928), (82, 568, 950)], [(0, 327, 956), (0, 364, 936), (0, 430, 921), (0, 502, 926), (0, 568, 944)]]
RB = np.array(RB, float); nr, nc = 17, 49; tt = np.linspace(0, 1, nr); A1 = np.array([spl(r, nr) for r in RB]); G = Pch(np.arange(9.), A1, axis=0)(np.linspace(0, 8, nc))      # [열][행]
uu = np.linspace(0, 8, nc); amp = np.sin(np.pi * tt)[None, :] ** .8 * sm(0, .9, uu)[:, None]; w1 = np.sin(uu * 5.6)[:, None] + .5 * np.sin(uu * 11 + 1)[:, None]; half = G.copy(); up_ = np.linalg.norm(G[:, :, :1] / 100, axis=2)
half[:, :, 1] += -1.4 * amp * w1 * sm(6, 3, uu)[:, None]; half[:, :, 2] += -2.6 * amp * w1 * sm(3.5, 5.5, uu)[:, None]
SP = 4.35      # 앞 그림에서 뒤 그림으로 넘어가는 자리
def wM(p):
    x, y = p[0] * K, 1016 - p[1] * K; n = 'Left' if x > 0 else 'Right'; k = .5 * float(sm(62, 160, abs(x))) * float(sm(545, 470, y)); w = spineW(p) if y > 455 else mix({'Spine2': 1}, {'Neck': 1}, .5 * float(sm(350, 330, y))); return mix(w, {n + 'Arm': 1}, k)
def clampF(x, y): return F(500 + x, y)
for s in (1, -1):
    g = np.array([[P(x * s, y, z) for x, y, z in half[c]] for c in range(nc)]).transpose(1, 0, 2)
    def uvM(p, i, j, b, s=s):
        x, y = abs(p[0]) * K, 1016 - p[1] * K; nz = b[1][2]; c = b[0][1] / (nc - 1) * 8
        if nz > .42 and c < 4: x = np.clip(x, 43, 156); return F(500 + x * s, np.clip(y + 3, np.interp(x, [36, 60, 80, 100, 125, 140, 150, 161], [345, 362, 368, 373, 384, 408, 422, 440]) + 7, np.interp(x, [45, 85, 125, 161], [404, 416, 427, 440]) if x > 47 else 404))
        if nz < -.38: x = min(x, 151); return (2040 + (1584 - x * s - 1245) * 3, (max(y + 2, np.interp(x, [0, 35, 60, 75, 100, 135, 150, 157], [338, 338, 354, 359, 368, 380, 412, 432]) + 7) - 172) * 3)
        return uT('cape', .5 + p[2] * 2.1 * s, .05 + (y - 325) / 300)
    shell(body, g, .007, uvM, lambda p, i, j: uT('lining', .5 + p[0] * 1.2, (1.6 - p[1]) * 1.5), wM, flip=s < 0, crease=33)
# ── 뒷자락 두 폭 ──
def drape(cols, nr, nc, wk, th=.007, ph=0., amp=3.):
    A1 = np.array([spl([(1584 - x, y, z) for x, y, z in c], nr) for c in cols]); u = np.linspace(0, len(cols) - 1, nc); G = Pch(np.arange(float(len(cols))), A1, axis=0)(u); v = np.linspace(0, 1, nr); G[:, :, 2] += amp * (np.sin(u * 3.1 + ph)[:, None] + .5 * np.sin(u * 6.7 + ph * 2)[:, None]) * (v ** 1.1)[None]
    g = np.array([[P(*p) for p in c] for c in G]).transpose(1, 0, 2); cx, cy = g[..., 0].mean(), g[..., 1].mean()
    def uvo(p, i, j, b):
        q = p.copy(); q[0] = cx + (p[0] - cx) * .985; u_, v_ = uB(q); return (u_, min(v_, 3e9) - (8 if i > nr - 2 else 0))
    shell(body, g, th, uvo, lambda p, i, j: uT('lining', .5 + p[0] * 1.2, (1.0 - p[1]) * 1.4), lambda p: legsW(p, wk * float(sm(.95, .45, p[1]))), flip=False, crease=30)
drape([[(1508, 556, 988), (1484, 640, 975), (1466, 730, 955), (1410, 851, 928)], [(1525, 558, 973), (1508, 650, 953), (1490, 750, 932), (1432, 873, 916)], [(1545, 560, 960), (1528, 660, 934), (1503, 755, 915), (1446, 838, 899)], [(1570, 562, 950), (1558, 660, 923), (1532, 760, 906), (1498, 836, 894)], [(1600, 566, 946), (1590, 650, 921), (1572, 740, 905), (1552, 819, 895)], [(1630, 570, 948), (1622, 640, 926), (1608, 715, 912), (1594, 796, 901)], [(1655, 574, 954), (1650, 630, 932), (1640, 690, 920), (1629, 762, 909)], [(1686, 580, 970), (1680, 630, 944), (1668, 685, 931), (1650, 743, 921)]], 17, 40, .34)
drape([[(1640, 580, 962), (1648, 650, 950), (1658, 725, 942), (1677, 800, 938)], [(1662, 582, 972), (1676, 650, 956), (1694, 730, 942), (1721, 814, 924)], [(1680, 584, 984), (1694, 660, 970), (1716, 745, 955), (1728, 868, 938)], [(1690, 588, 994), (1704, 680, 984), (1733, 760, 968), (1756, 839, 950)]], 15, 20, .34, ph=1.7, amp=2.2)
# ── 목과 머리: 빛을 받지 않는 완전한 검정 (재질 4) ──
VOID = lambda *a: uT('black', .5, .5)
NK = [(312, 29, 1034, 984), (330, 29.5, 1036, 983), (348, 30.5, 1038, 984), (362, 32, 1046, 985), (374, 33, 1060, 988), (392, 33, 1071, 994), (410, 26, 1077, 1002)]; nk = Pch([n[0] for n in NK], [n[1:] for n in NK], axis=0)
loft(head, [(P(0, y, 1010), X * h / K, Z * (zf - 1010) / K, Z * (zb - 1010) / K) for y in np.linspace(312, 410, 14) for h, zf, zb in [nk(y)]], 32, VOID, neckW, crease=60, mat=4, n=2.1)
wH = wK(Head=1); HD = Pch([262, 285, 303, 315, 325, 334, 342], [(29, 1040, 987), (35, 1045, 980), (35.5, 1046, 979.5), (34.5, 1045, 981.5), (32, 1042, 984.5), (27, 1036, 990), (15, 1026, 1000)], axis=0)
loft(head, [(P(0, y, 1012), X * h / K, Z * (zf - 1012) / K, Z * (zb - 1012) / K) for y in np.linspace(262, 342, 16) for h, zf, zb in [HD(y)]], 32, VOID, wH, crease=60, mat=4, n=2.15)
# ── 탈: 정면 그림(x, y)마다 앞으로 나온 깊이 z 를 준 돋을새김 ──
from matplotlib.path import Path as MP
hwM = Pch([284, 300, 320, 332, 341, 350, 360, 367, 371, 374, 375], [36.6, 36.7, 36.2, 35.4, 33.6, 29.2, 22.2, 15.6, 10.6, 4.6, .3]); zr = Pch([284, 326, 340, 352, 364, 375], [1036.5, 1037, 1040, 1046, 1054, 1062])
zc = Pch([284, 290, 296, 300, 304, 312, 326, 333, 338, 341, 344, 348, 352, 356, 361, 367, 371, 373.5, 375], [1069, 1071.5, 1075, 1075.6, 1073.4, 1070.5, 1069.5, 1071, 1073.6, 1073.8, 1071, 1070.4, 1073.2, 1070.8, 1072, 1073, 1071, 1067, 1062])
nzR = Pch([301, 304, 312, 320, 328, 331, 332.6, 334.4, 336.4, 338], [1075.6, 1075.6, 1079, 1082.4, 1086, 1086.8, 1086, 1080, 1074.4, 1073.6]); nzW = Pch([301, 306, 316, 324, 330, 334, 338], [2.6, 2.6, 4.0, 5.4, 6.4, 6, 5])
dn = lambda q: np.vstack([np.linspace(a, b, 12, endpoint=False) for a, b in zip(q, np.roll(q, -1, 0))])
EY = np.array([(7, 308.2), (10, 304.6), (13.5, 303), (18, 303.4), (27, 306.2), (24.5, 309), (18.5, 310.6), (12, 310.2)], float); MO = [(0, 342), (5, 341), (12, 340.2), (16.5, 341), (18.8, 345), (17.8, 350), (14, 352.4), (6, 353), (0, 353.2)]; MO = np.array(MO + [(-x, y) for x, y in MO[::-1]][1:-1], float)
def sdf(pt, q): d = np.sqrt(((pt[:, None] - dn(q)[None]) ** 2).sum(2)).min(1); return np.where(MP(q).contains_points(pt), -d, d)
def sg(x, y, L, w):      # 꺾은선까지의 거리로 만든 두둑
    d = np.full(x.shape, 1e9)
    for (ax_, ay), (bx, by) in zip(L[:-1], L[1:]): t = np.clip(((x - ax_) * (bx - ax_) + (y - ay) * (by - ay)) / ((bx - ax_) ** 2 + (by - ay) ** 2), 0, 1); d = np.minimum(d, np.hypot(x - ax_ - t * (bx - ax_), y - ay - t * (by - ay)))
    return np.exp(-(d / w) ** 2)
def talZ(x, y):
    X_, s_ = np.abs(x), x.shape; hw = hwM(y); z = zr(y) + (zc(y) - zr(y)) * np.clip(1 - np.clip(X_ / hw, 0, 1) ** 2.5, 0, 1) ** .58; pt = np.c_[X_.ravel(), y.ravel()]
    z = z + 2.6 * sg(X_, y, [(5, 300.6), (10, 296.4), (16, 294.8), (27, 298)], 2.9) - 3.2 * sg(X_, y, [(9, 306), (17, 304.5), (25, 306)], 4.6) + 3.0 * sg(X_, y, [(13, 317), (24, 318.5)], 4.4) - 1.6 * sg(X_, y, [(9, 336 - 14), (14, 333), (20.5, 341), (22.6, 350)], 1.7) - 2.0 * sg(X_, y, [(24, 330), (22, 344)], 5) + 1.8 * sg(X_, y, [(0, 361), (0, 368)], 5.5) - 1.2 * sg(X_, y, [(0, 355.6), (9, 355.8)], 1.8)
    on = (y > 301) & (y < 338); q = np.clip(y, 301, 338); z = z + np.where(on, np.maximum(nzR(q) - zc(y), 0) * np.exp(-(X_ / nzW(q)) ** 2.4), 0); wg = np.exp(-(((X_ - 9.2) / 3.3) ** 2 + ((y - 328.6) / 3.7) ** 2) ** 1.4); z = z + 5.4 * wg - 2.4 * np.exp(-((X_ - 5.4) / 1.9) ** 2 - ((y - 334) / 1.0) ** 2)
    e = sdf(pt, EY).reshape(s_); m = sdf(pt, MO).reshape(s_); z = z + 1.3 * np.exp(-((e - .9) / .8) ** 2) - 6.5 * sm(.25, -1.3, e) + 1.7 * np.exp(-((m - 1.3) / 1.3) ** 2) - 7.5 * sm(.3, -1.5, m); return z
yy_ = np.r_[np.linspace(284, 301, 20), np.linspace(301.6, 312, 24), np.linspace(312.9, 328, 17), np.linspace(328.6, 342.5, 27), np.linspace(343.2, 355, 20), np.linspace(355.9, 372, 18), 373, 374, 374.7, 375]; aa = np.linspace(-1, 1, 105); a2 = np.sin(aa * np.pi / 2) * .55 + aa * .45
XX, YY = hwM(yy_)[:, None] * a2[None], np.repeat(yy_[:, None], 105, 1); ZZ = talZ(XX, YY); V = np.stack([XX / K, (1016 - YY) / K, (ZZ - 1010) / K], 2).reshape(-1, 3); f = gridF(len(yy_), 105); uq = np.c_[XX.ravel(), YY.ravel()]; T_ = lambda i: uT('tal', (uq[i][0] + 40) / 80, (uq[i][1] - 284) / 94); fn = np.cross(V[f[2000][1]] - V[f[2000][0]], V[f[2000][2]] - V[f[2000][0]]); f = f if fn[2] > 0 else f[:, ::-1]
hole = np.minimum(sdf(np.abs(uq) , EY), sdf(np.abs(uq), MO)) < -.9; hf = hole[f].all(1); W1 = [{'Head': 1}] * len(V)
head.add(V, f[~hf], [[T_(i) for i in t] for t in f[~hf]], W1, 48, 3); head.add(V, f[hf], [[VOID()] * 3] * int(hf.sum()), W1, 60, 4); head.add(V * [.985, 1, 1] - [0, 0, 5.5 / K], f[:, ::-1], [[VOID()] * 3] * len(f), W1, 60, 4)      # 구멍 속과 탈의 안쪽도 검정
E_ = V.reshape(len(yy_), 105, 3); ol = np.vstack([E_[:, 0], E_[::-1, -1]]); tube(head, ol[::2], 1.0 / K, 6, sol('black'), wH, (0, 0), 60, 3); bk = np.vstack([ol, ol * [.93, 1, 1] - [0, 0, 5 / K]]); m_ = len(ol); f = [q for i in range(m_ - 1) for q in ((i, i + 1, i + m_), (i + 1, i + m_ + 1, i + m_))]; f = np.array(f + [t[::-1] for t in f]); head.add(bk, f, [[uT('black', .5, .5)] * 3] * len(f), [{'Head': 1}] * len(bk), 40, 3)      # 테두리와 두께
for y0, dy, row in ((341.0, 1, ((3.2, 4.6, 1.5), (6.9, 4.0, 1.25), (10.1, 3.9, 1.2), (13.1, 3.3, 1.1), (15.8, 2.8, .95))), (353.0, -1, ((1.7, 4.0, 1.35), (5.1, 4.2, 1.35), (8.3, 3.7, 1.2), (11.3, 3.6, 1.15), (14.2, 3.0, 1.0), (16.6, 2.6, .85)))):      # 이
    for x, L_, w_ in row:
        for s in (1, -1): zt = float(talZ(np.array([x * s]), np.array([y0 - dy * 1.6]))[0]) - 3.3 - .02 * x; tube(head, [P((x + j_) * s, y0 + dy * L_ * .82 * k, zt + .5 * k) for k, j_ in ((-.25, 0), (.3, .05), (.72, .1), (1.0, .15))], np.array([w_, w_, w_ * .92, w_ * .66]) / K, 7, sol('bone'), wH, (0, 0), 60, 3)
# ── 셔츠 깃 두 폭 (여며진다) ──
bm = trimesh.Trimesh(np.vstack(body.v + head.v[:1]), np.vstack(body.f + [head.f[0] + body.nv]), process=False); chest = lambda x, y: max([q[2] for q in bm.ray.intersects_location([[x / K, (1016 - y) / K, 1.]], [[0, 0, -1.]])[0]] + [-9.]) * K + 1010
IN = [(0, 326, 980), (17, 327, 983), (30, 333, 996), (33.5, 342, 1013), (32, 353, 1031), (25, 366, 1046), (13, 381, 1056), (0, 393, 1062), (-9, 402, 1066)]; OUT_ = [(0, 335, 975), (20, 337, 979), (36.5, 344, 994), (41.5, 354, 1012), (42.5, 368, 1032), (40, 386, 1048), (31, 404, 1060), (17, 416, 1068), (4, 420, 1070)]
for s, up__ in ((1, 1.6), (-1, 0)):
    a_, b_ = spl(IN, 34), spl(OUT_, 34); g = np.zeros((5, 34, 3))
    for i in range(34):
        for k in range(5):
            q = a_[i] + (b_[i] - a_[i]) * k / 4; bulge = 1.6 * np.sin(np.pi * k / 4)
            if i > 19 and q[1] > 372: q[2] = max(q[2], min(chest(q[0] * s, q[1]), 1084) + .8)
            g[k, i] = P(q[0] * s, q[1], q[2] + (bulge if i > 14 else -bulge) + up__ * float(sm(18, 28, i)))
    shell(body, g, .0035, lambda p, i, j, b, s=s: uT('shirt', (p[2] * 3) % 1 * .9, (p[1] * 5) % 1 * .9), lambda p, i, j: uT('shirt', .5, .5), lambda p: mix({'Spine2': 1}, {'Neck': 1}, .6 * float(sm(372, 338, 1016 - p[1] * K))), flip=s < 0, crease=60)
# ── 갓 ──
gc = 1024; ax = lambda y, r, k=1.06: (P(0, y, gc), X * r / K, Z * r * k / K, -Z * r * k / K)
uvH = lambda p, a, i, f: uT('hair', .5 + a / 7, .1 + .1 * i); GN = 40
loft(gat, [ax(277, 39.5), ax(268, 38.4), ax(258, 36.8), ax(247, 34.7), ax(237, 32.6), ax(230.5, 31), ax(228, 29)] , GN, uvH, wH, (0, .6), ('black', None), 24, 1, 2.)
loft(gat, [ax(277, 40.5), ax(276, 41), ax(268, 40), ax(267, 38)], GN, sol('black'), wH, crease=24, mat=1, n=2.)
loft(gat, [ax(276, 38), ax(277.5, 50), ax(280, 64), ax(283, 78), ax(285.2, 87), ax(287, 88.4), ax(288.6, 87), ax(287.6, 78), ax(285.5, 62), ax(283.5, 46), ax(282.5, 30)], 56, lambda p, a, i, f: uT('hair', .5 + p[0] * 2.2, .5 + p[2] * 2.2), wH, crease=34, mat=1, n=2.)
loft(gat, [ax(281, 37, 1.02), ax(303, 37, 1.02), ax(303, 34, 1.02)], 32, VOID, wH, crease=30, mat=4, n=2.)      # 탕건
loft(gat, [ax(y, r, 1) for y, r in ((229, 7.5), (226.6, 7.8), (225, 6), (223.5, 3.2), (221, 3.6), (219.5, 5), (218, 3), (214, 2.4), (212, 3.4), (208, 4.9), (205, 4.2), (201, 1.6), (199.5, .3))], 18, sol('brass'), wH, crease=45, mat=2, n=2.)
# 금장식 (운두 앞면에 붙인다)
mc = P(0, 257.5, 1064); tn = np.array([0, .24, .97]); tn /= np.linalg.norm(tn); uy = np.cross(tn, X); 
q = np.linspace(0, 2*np.pi, 41)[:-1]; ringV = lambda r, z: [mc + (X * np.sin(a) + uy * np.cos(a)) * r / K + tn * z / K for a in q]; V = ringV(13.6, -4) + ringV(13.6, .8) + ringV(12.8, 1.8) + [mc + tn * 2.4 / K]; f, uv = [], []; mu = lambda i, r: uT('gold', .5 + .49 * r * np.sin(q[i % 40]), .5 - .49 * r * np.cos(q[i % 40]))
for i in range(40):
    k = (i + 1) % 40
    for a, b, ra, rb in ((0, 40, 1, 1), (40, 80, 1, .94)): f += [(a+i, a+k, b+i), (a+k, b+k, b+i)]; uv += [[mu(i, ra), mu(k, ra), mu(i, rb)], [mu(k, ra), mu(k, rb), mu(i, rb)]]
    f.append((80+i, 80+k, 120)); uv.append([mu(i, .94), mu(k, .94), uT('gold', .5, .5)])
f = np.array(f); fn = np.cross(np.array(V)[f[-1][1]] - np.array(V)[f[-1][0]], np.array(V)[f[-1][2]] - np.array(V)[f[-1][0]]); 
if fn @ tn < 0: f = f[:, ::-1]; uv = [u[::-1] for u in uv]
gat.add(V, f, uv, [{'Head': 1}] * len(V), 40, 2)
for s in (1, -1):      # 깃털 두 가닥씩
    b = P(39.5 * s, 264, 1010); hx = trimesh.creation.box(extents=(7 / K, 16 / K, 9 / K)); hx.apply_translation(b); gat.add(hx.vertices, hx.faces, [[uT('black', .3 + .2 * i, .5) for i in range(3)]] * len(hx.faces), [{'Head': 1}] * 8, 20, 1)
    for tip, mid, wd in (((29, 181, 972), (38.5, 222, 996), 7.2), ((33, 188, 990), (40, 226, 1004), 6), ((44, 228, 984), (42, 247, 1000), 4)):
        c = spl([(38.5, 266, 1010), mid, tip], 15); V = []; f = []; uv = []; T = np.gradient(c, axis=0)
        for i, (p, t) in enumerate(zip(c, T)):
            t = t / np.linalg.norm(t); sd = np.cross(t, [s * .92, .1, .38]); sd /= np.linalg.norm(sd); k = i / 14; w = wd * (np.sin(np.pi * min(1, .12 + k * .9) ** .8) ** .7 if k < 1 else 0) + .15; jag = 1 + .12 * (-1) ** i * (k < .6)
            for e in (-1, 0, 1): q3 = np.array(p) + sd * e * w * jag + np.array([s * (1.2 if e == 0 else 0), 0, 0]); V.append(P(q3[0] * s, q3[1], q3[2])); uv.append(uT('feather', .5 + .48 * e, 1 - k))
        for i in range(14):
            for e in (0, 1): a = 3*i + e; f += [(a, a+1, a+3), (a+1, a+4, a+3)]
        f = np.array(f); f = np.vstack([f, f[:, ::-1]]); gat.add(V, f, [[uv[i] for i in t] for t in f], [{'Head': 1}] * len(V), 60, 0)
    # 뒤로 늘어진 댕기
    cs = spl([(11 * s, 286, 985), (13 * s, 302, 968), (17 * s, 330, 948), (24 * s, 365, 925), (28 * s, 415, 904)], 20); ws = np.linspace(4.2, 9.8, 20); g = np.array([[P(c[0] + e * w, c[1] + (0 if i < 19 else -8 * (e * s < 0) + 0), c[2]) for e in (-1, 0, 1)] for i, (c, w) in enumerate(zip(cs, ws))])
    cb = lambda y: np.interp(y, [286, 330, 365, 392, 415], [11, 17, 22, 27, 29])
    def uvR(p, i, j, b, s=s): y = 1016 - p[1] * K; e = j - 1; x = 1584 - s * cb(y) - e * np.interp(y, [286, 365, 415], [4.5, 7.5, 8.5]) ; return (660 + (x - 1536) * 5, 2580 + (y - 286) * 5)
    shell(gat, g, .0025, uvR, lambda p, i, j: uT('black', .5, .5), lambda p: mix({'Head': 1}, {'Spine2': 1}, .65 * float(sm(318, 415, 1016 - p[1] * K))), flip=True, crease=50)
    # 구슬 갓끈
    pt = spl([(42 * s, 286, 1027), (42 * s, 312, 1031), (40.5 * s, 336, 1039), (37 * s, 358, 1050), (31 * s, 374, 1062), (19 * s, 390, 1080), (4 * s, 403, 1092)], 200); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pt, axis=0), axis=1))]; nb = 21; bl = L[-1] / nb; at = lambda q_: np.array([np.interp(q_, L, pt[:, i]) for i in range(3)])
    wBd = lambda p: mix({'Head': 1}, {'Spine2': 1}, .85 * float(sm(318, 395, 1016 - p[1] * K)))
    for i in range(nb):
        a, b = at(i * bl), at((i + 1) * bl); r = 3.5 if i % 2 == 0 else 2.9; ks = (.06, .16, .5, .84, .94); tube(gat, [P(*(a + (b - a) * k)) for k in ks], np.array([.55, .92, 1, .92, .55]) * r / K, 10, sol('white' if i % 2 else 'red'), wBd, (.2, .2), 50, 1)
    for i in range(nb + 1): p = at(min(i * bl, L[-1])); tube(gat, [P(*(p + (at(min(i * bl + .3, L[-1])) - at(max(0, i * bl - .3))) / .6 * k)) for k in (-.7, .7)], 2.2 / K, 8, sol('black'), wBd, (.1, .1), 50, 1)
wC2 = wK(Spine2=1)
for y, r, n in ((403, 4.2, 'ivory'), (410.5, 3.6, 'red'), (416.5, 2.9, 'white')): loft(gat, [(P(0, y - r * t, 1093.5 - (y - 403) * .1), *(v * np.sqrt(max(0, 1 - t * t)) * r / K for v in (X, Z, -Z))) for t in np.linspace(-.98, .98, 7)], 12, sol(n), wC2, crease=60, mat=1, n=2.)
# 망토 단추와 사슬
for s in (1, -1): c = P(46 * s, 400, 1062); q0 = np.array([.25 * s, .15, .95]); q0 /= np.linalg.norm(q0); a1 = np.cross(Y, q0); a1 /= np.linalg.norm(a1); a2 = np.cross(q0, a1); loft(body, [(c + q0 * t * 6.5 / K, *(v * np.sqrt(max(0, 1 - t * t)) * 8.6 / K for v in (a1, a2, -a2))) for t in np.sin(np.linspace(-.2, 1.5, 9))], 22, sol('ivory'), wC2, (0, .02), (None, None), crease=60, mat=2, n=2.)
ch = spl([(46, 403, 1066), (33, 411, 1078), (17, 417.5, 1086), (0, 420, 1089), (-17, 417.5, 1086), (-33, 411, 1078), (-46, 403, 1066)], 17); 
for i in range(16):
    a, b = ch[i], ch[i+1]; T = (b - a) / np.linalg.norm(b - a); c = (a + b) / 2; o = np.cross(T, [0, 0, 1.]); o /= np.linalg.norm(o); o2 = np.cross(T, o); e = o if i % 2 else o2; q = np.linspace(0, 2*np.pi, 13); tube(body, [P(*(c + T * np.cos(t) * 4.6 + e * np.sin(t) * 2.7)) for t in q], 1.05 / K, 6, sol('chain'), wC2, (0, 0), 60, 2)
# ── 합치기: 꺾인 곳은 각을 세우고 나머지는 부드럽게, 그늘은 광선으로 굽는다 ──
def finish(p):
    V = np.vstack(p.v); Fc = np.vstack(p.f); uv = np.concatenate(p.uv); cr = np.cos(np.radians(np.array(p.cr))); mt = np.array(p.mat); fn = np.cross(V[Fc[:, 1]] - V[Fc[:, 0]], V[Fc[:, 2]] - V[Fc[:, 0]]); ar = np.linalg.norm(fn, axis=1); ok = ar > 1e-10; Fc, uv, cr, mt, fn, ar = Fc[ok], uv[ok], cr[ok], mt[ok], fn[ok], ar[ok]; un = fn / ar[:, None]
    _, key = np.unique(np.round(V * 2e4).astype(int), axis=0, return_inverse=True); key = key.ravel(); inc = {}
    for i, t in enumerate(Fc):
        for v in t: inc.setdefault(key[v], []).append(i)
    N = np.zeros((len(Fc), 3, 3))
    for i, t in enumerate(Fc):
        for c, v in enumerate(t): I = np.array(inc[key[v]]); s = I[(un[I] @ un[i]) > cr[i]]; q = fn[s].sum(0); N[i, c] = q / (np.linalg.norm(q) + 1e-12)
    return V, Fc, uv, N, mt, p.w
parts = {'Body': finish(body), 'Mask': finish(head), 'Gat': finish(gat)}
allV, allF, o = [], [], 0
for V, Fc, *_ in parts.values(): allV.append(V); allF.append(Fc + o); o += len(V)
scene = trimesh.Trimesh(np.vstack(allV), np.vstack(allF), process=False); from trimesh.ray.ray_pyembree import RayMeshIntersector as RI; ray = RI(scene); nd_ = 72; i = np.arange(nd_) + .5; ph = np.arccos(1 - 2 * i / nd_); th = np.pi * (1 + 5 ** .5) * i; DIR = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]
def ao(P_, N_):
    r = np.zeros(len(P_)); w = np.zeros(len(P_))
    for d in DIR: c = N_ @ d; m = c > .08; hit = ray.intersects_first(P_[m] + N_[m] * .004 + d * .003, np.repeat(d[None], m.sum(), 0)); loc = np.zeros(m.sum()); h = hit >= 0; tri = scene.triangles[hit[h]]; o_ = P_[m][h]; nn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); t = ((tri[:, 0] - o_) * nn).sum(1) / ((nn @ d) + 1e-12); loc[h] = np.clip(1 - np.abs(t) / .32, 0, 1); k = c[m] * (1.25 if d[1] > 0 else .75); r[m] += k * loc; w[m] += k
    return 1 - r / np.maximum(w, 1e-6)
buf = bytearray(); acc, views = [], []
def push(a, typ, comp, target=None, mm=False):
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes} | ({'target': target} if target else {})); buf.extend(a.tobytes()); d = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': typ}
    if mm: d |= {'min': a.min(0).tolist(), 'max': a.max(0).tolist()}
    acc.append(d); return len(acc) - 1
meshes, total = [], 0
for name, (V, Fc, uv, N, mt, W) in parts.items():
    prims = []; C = V[Fc].reshape(-1, 3); n_ = N.reshape(-1, 3); shade = ao(C, n_); shade = np.clip(.30 + .70 * shade ** 1.15, 0, 1); shade = shade.reshape(-1, 3)
    for m in sorted(set(mt)):
        s = mt == m; idx = Fc[s].ravel(); p = V[idx].astype('f4'); n = N[s].reshape(-1, 3).astype('f4'); t = (uv[s].reshape(-1, 2) / 4096).astype('f4'); col = shade[s].ravel(); jw = np.zeros((len(idx), 4), 'f4'); ji = np.zeros((len(idx), 4), 'u1')
        for i, v in enumerate(idx):
            w = [x for x in sorted(W[v].items(), key=lambda x: -x[1])[:4] if x[1] > .004]; z = sum(x[1] for x in w)
            for k, (b, q) in enumerate(w): ji[i, k] = BI[b]; jw[i, k] = q / z
        q = np.round(np.c_[p * 1e5, n * 200, t * 65536, ji, jw * 500, col[:, None] * 100]).astype(np.int64); _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); c4 = np.round(np.c_[np.repeat(col[first][:, None], 3, 1), np.ones(len(first))] * 65535).astype('u2'); total += len(inv) // 3
        prims.append({'attributes': {'POSITION': push(p[first], 'VEC3', 5126, 34962, True), 'NORMAL': push(n[first], 'VEC3', 5126, 34962), 'TEXCOORD_0': push(t[first], 'VEC2', 5126, 34962), 'JOINTS_0': push(ji[first], 'VEC4', 5121, 34962), 'WEIGHTS_0': push(jw[first], 'VEC4', 5126, 34962), 'COLOR_0': push(c4, 'VEC4', 5123, 34962)}, 'indices': push(inv.astype('u4'), 'SCALAR', 5125, 34963), 'material': int(m)}); acc[prims[-1]['attributes']['COLOR_0']]['normalized'] = True
    meshes.append({'name': name, 'primitives': prims})
imgs = []
for f, q in (('atlas.png', 93), ('normal.png', 90)):
    b = cv2.imencode('.webp', cv2.imread(D + '/' + f), [cv2.IMWRITE_WEBP_QUALITY, q])[1]; imgs.append({'bufferView': len(views), 'mimeType': 'image/webp', 'name': f})
    while len(buf) % 4: buf.append(0)
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': b.nbytes}); buf.extend(b.tobytes())
nodes = [{'name': n, 'translation': (JP[n] - (JP[PAR[n]] if n in PAR else 0)).tolist(), 'children': [BI[c] for c in BN if PAR.get(c) == n]} for n in BN]
for n in nodes:
    if not n['children']: del n['children']
ibm = np.array([np.r_[np.eye(4)[:3].ravel(), 0, 0, 0, 1] for _ in BN], 'f4').reshape(-1, 4, 4); ibm[:, :3, 3] = -np.array([JP[n] for n in BN]); ib = push(ibm.transpose(0, 2, 1).reshape(-1, 16).copy(), 'MAT4', 5126)
nb = len(BN); nodes += [{'name': m['name'], 'mesh': i, 'skin': 0} for i, m in enumerate(meshes)]; nodes.append({'name': 'Armature', 'children': [0] + [nb + i for i in range(len(meshes))]})
tx = lambda i: {'index': i, 'texCoord': 0}; mats = [{'name': nm, 'doubleSided': False, 'pbrMetallicRoughness': {'baseColorTexture': tx(0), 'metallicFactor': me, 'roughnessFactor': ro}, 'normalTexture': tx(1) | {'scale': ns}} for nm, me, ro, ns in (('cloth', 0, .88, .55), ('hard', .05, .72, .8), ('metal', .25, .32, .9), ('tal', .06, .60, .7), ('void', 0, 1, 0))]; mats[4] = {'name': 'void', 'pbrMetallicRoughness': {'baseColorFactor': [0, 0, 0, 1], 'metallicFactor': 0, 'roughnessFactor': 1}, 'extensions': {'KHR_materials_unlit': {}}}
while len(buf) % 4: buf.append(0)
js = {'asset': {'version': '2.0', 'generator': 'gat_model'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'skins': [{'joints': list(range(nb)), 'inverseBindMatrices': ib, 'skeleton': 0}], 'materials': mats, 'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(2)], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'images': imgs, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}], 'extensionsUsed': ['EXT_texture_webp', 'KHR_materials_unlit'], 'extensionsRequired': ['EXT_texture_webp']}
j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + buf); print('면', total, '크기', len(buf) // 1024, 'KB')
