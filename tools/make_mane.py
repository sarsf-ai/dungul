"""이페리아의 머리: 원본 모양(가지런한 앞머리, 끝이 갈라진 옆머리)은 그대로 두고 떠 있는 곳을 붙인다.
   python3 -I tools/make_mane.py 원본.glb 결과.glb   (numpy, pillow, scipy)
   원본 = 옛 models/daughter.glb. 앞머리는 이마에, 옆머리는 머리통 선에 맞춰 붙이고, 귀 옆 빈 곳만 넓은 다발로 메운다.
   머리 전체를 KnightHair 로 떼어 결 좌표를 새로 준다(그림은 mane.js). 몸·갑옷·뼈·동작은 원본 그대로."""
import struct, json, sys, io
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); B = raw[20 + n + 8:]
DT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = NC[a['type']]; t = np.dtype(DT[a['componentType']]); st = v.get('byteStride') or c * t.itemsize
    if st == c * t.itemsize: return np.frombuffer(B, t, a['count'] * c, o).reshape(-1, c)
    return np.array([np.frombuffer(B, t, c, o + k * st) for k in range(a['count'])])
rng = np.random.default_rng(7); U = lambda a, b: float(rng.uniform(a, b)); lerp = lambda a, b, t: a + (b - a) * t
sm = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1)); nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---------- 붙은 조각끼리 나눠, 머리만 골라낸다 ----------
pr = J['meshes'][0]['primitives'][0]; A = {k: acc(v) for k, v in pr['attributes'].items()}; I = acc(pr['indices']).reshape(-1, 3).astype(np.int64); P = A['POSITION'].astype(float)
names = [J['nodes'][q]['name'] for q in J['skins'][0]['joints']]; ji = {k: i for i, k in enumerate(names)}
_, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); inv = inv.ravel(); par = list(range(inv.max() + 1))
def find(x):
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
for t in I: a, b, c = (find(inv[q]) for q in t); par[b] = a; par[find(c)] = find(a)
comp = np.array([find(inv[t[0]]) for t in I]); isH = np.isin(A['JOINTS_0'], [ji[k] for k in ji if 'Hair' in k]) & (A['WEIGHTS_0'] > .01); cap = None; side = []
for c in np.unique(comp):
    q = np.unique(I[comp == c])
    if isH[q].any(): (side.append(c) if (comp == c).sum() < 1000 and P[q][:, 1].min() > 1.1 else None); cap = c if (comp == c).sum() >= 1000 else cap
capT = I[comp == cap]; keep = I[~np.isin(comp, side + [cap])]

# ---------- 옛 머리의 겉면: 새 다발이 따라갈 바탕 ----------
p1 = J['meshes'][0]['primitives'][1]; P1 = acc(p1['attributes']['POSITION']).astype(float); I1 = acc(p1['indices']).reshape(-1, 3); fr = (P1[I1][..., 1] > 1.55).all(1); BG = P1[I1[fr]]      # 천에 섞여 있던 옛 앞머리
tri3 = lambda t: (t[:, 0], t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); CAP = tri3(P[capT]); BNG = tri3(BG)
def ray(o, d, S=None):
    T0, E1, E2 = S or CAP
    h = np.cross(d, E2); a = (E1 * h).sum(1); ok = abs(a) > 1e-12; f = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o - T0; u = f * (s * h).sum(1); q = np.cross(s, E1); v = f * (q @ d); t = f * (E2 * q).sum(1)
    m = ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-4); return t[m].max() if m.any() else None
O = np.array([0, 1.640, -.010])
def crown(az, el):
    d = np.array([np.sin(az) * np.cos(el), np.sin(el), np.cos(az) * np.cos(el)]); r = ray(O, d); return O + d * (r if r else .115)
Yk = np.array([1.70, 1.66, 1.60, 1.54, 1.48, 1.42, 1.36, 1.30, 1.24, 1.18]); ip = lambda y, v: float(np.interp(-y, -Yk, v))
FZ = [.064, .078, .078, .078, .090, .119, .141, .155, .162, .165]; FW = [.060, .076, .080, .076, .062, .046, .040, .032, .024, .02]; FX0 = [.080, .081, .080, .079, .080, .082, .081, .078, .076, .074]; FX1 = [.103, .110, .1135, .1155, .118, .119, .118, .115, .110, .10]
BZ0 = [.004, .002, -.002, -.006, -.034, -.064, -.094, -.128, -.155, -.17]; BZ1 = [-.050, -.052, -.058, -.066, -.090, -.115, -.138, -.166, -.186, -.19]; BX = [.112, .1150, .1175, .1225, .1335, .1360, .1340, .1275, .1080, .09]
def fside(s, y):      # s = 0 얼굴 옆 → 1 귀 앞
    k = np.sin(min(s * 1.25, 1) * np.pi / 2); return np.array([lerp(ip(y, FX0), ip(y, FX1), k), y, ip(y, FZ) - s * ip(y, FW)])
def bside(s, y): return np.array([ip(y, BX) - .004 * s * s, y, lerp(ip(y, BZ0), ip(y, BZ1), s)])      # s = 0 귀 위 → 1 귀 뒤
def back(ph, y):      # ph = -1 → 1 : 뒤통수를 가로지른다
    zc = float(np.interp(-y, [-1.70, -1.54, -1.42, -1.30, -1.20], [-.01, -.06, -.115, -.165, -.182])); an = ph * np.pi * .47; d = np.array([np.sin(an), 0, -np.cos(an)]); o = np.array([0, max(y, 1.232), zc]); r = ray(o, d); p = o + d * (r if r else .1); p[1] = y; return p

# ---------- 다발 하나: 길을 매끈하게 잇고, 볼록한 단면을 끌고 간다 ----------
VP, VN, VU, VH, VJ, VW, TR = [], [], [], [], [], [], []; nv = 0
FREE = []; FT = ([1.60, 1.54, 1.48, 1.42, 1.36, 1.33], [[1, 0, 0], [.67, .33, 0], [.22, .78, 0], [0, .75, .25], [0, .19, .81], [0, 0, 1]]); BT = ([1.60, 1.57, 1.54, 1.51, 1.48, 1.42, 1.36, 1.30], [[1, 0, 0], [.95, .05, 0], [.8, .2, 0], [.55, .45, 0], [.3, .7, 0], [0, .9, .1], [0, .4, .6], [0, 0, 1]])
def weights(y, T): return np.stack([np.interp(-y, [-q for q in T[0]], [w[i] for w in T[1]]) for i in range(3)], 1)
def lock(pts, w, grp, off=0., tip=.35, blunt=0., ao=1., wave=.0025, N=30, th=.34, sx=1, nf=None, flat=False):
    global nv
    p = np.array(pts, float); 
    for _ in range(3): p[1:-1] = p[1:-1] * .5 + (p[:-2] + p[2:]) * .25
    from scipy.interpolate import CubicSpline
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; L = s[-1]; t = np.linspace(0, 1, N) ** .94; C = CubicSpline(s, p)(t * L); T = nrm(np.gradient(C, axis=0))
    ax = np.stack([np.zeros(N), np.minimum(C[:, 1], 1.640), np.interp(-C[:, 1], [-1.7, -1.5, -1.3], [-.010, -.030, -.055])], 1); Nn = nrm(C - ax) + (nf(C) if nf else 0); Nn -= (Nn * T).sum(1, keepdims=True) * T; Nn = nrm(Nn); W = nrm(np.cross(T, Nn))
    ph, fq = U(0, 6.28), U(1.2, 2.3); C = C + Nn * (off * sm(t * 5))[:, None] + W * (np.sin(ph + t * 6.28 * fq) * wave * t ** 1.3)[:, None]
    wd = w * (.30 + .70 * sm(t / .22)) * np.where(t > 1 - tip, lerp(1, blunt, np.clip((t - 1 + tip) / tip, 0, 1) ** 1.7), 1); wd = np.maximum(wd, w * .02)
    ang = np.r_[(np.array([-1, -.86, -.5, 0, .5, .86, 1]) if flat else np.linspace(-1, 1, 7)), .5, -.5]; outer = np.arange(9) < 7; u = ang * .5; lift = np.where(outer, (1 - (ang ** 4 if flat else ang ** 2)) * th, -th * .10); bend_ = np.sign(ang) * abs(ang) ** (3 if flat else 1); K = len(ang); sd = U(0, 50)
    for k in range(K):
        VP.append(C + W * (u[k] * wd)[:, None] + Nn * (lift[k] * wd)[:, None]); a = bend_[k] * .95; VN.append(nrm(Nn * np.cos(a) + W * np.sin(a)) if outer[k] else -Nn)
        VU.append(np.stack([np.full(N, u[k] * w), t * L], 1)); VH.append(np.stack([np.full(N, sd), ao * lerp(.62, 1, sm(t / .10)) * (1 - (.45 if flat else .30) * abs(ang[k]) ** 3 if outer[k] else .35)], 1))
        ww = weights(C[:, 1], FT if grp == 'F' else BT); VW.append(np.c_[ww, np.zeros(N)]); b = {'F': ('LeftHair1', 'LeftHair2') if sx > 0 else ('RightHair1', 'RightHair2'), 'B': ('Hair1', 'Hair2')}[grp]; VJ.append(np.tile([ji['Head'], ji[b[0]], ji[b[1]], 0], (N, 1)))
    L_ = []
    for k in range(K):
        a, b = nv + k * N, nv + ((k + 1) % K) * N
        for q in range(N - 1): L_.extend([(a + q, b + q + 1, a + q + 1), (a + q, b + q, b + q + 1)])
    m = N // 2; A_, B_ = VP[-K + 3], VP[-K + 4]; sg = np.cross(B_[m + 1] - A_[m], A_[m + 1] - A_[m]) @ VN[-K + 3][m]; TR.extend(L_ if sg > 0 else [(a, c, b) for a, b, c in L_])
    nv += K * N
mir = lambda p, sx: np.array(p) * [sx, 1, 1]
def path(f, end, top=1.69):      # 정수리에서 겉면을 타고 내려와 f(y) 로 이어진다
    a = f(1.66); az = np.arctan2(a[0], a[2] - O[2]); pts = [crown(az, np.radians(e)) for e in (84, 72, 60, 49, 39, 31)]; pts = [q for q in pts if q[1] > top]
    return pts + [f(y) for y in np.arange(1.66, end + .012, -.03)] + [f(end)]

FC = [c for c in np.unique(comp) if c != cap and c not in side and P[I[comp == c]][..., 1].max() > 1.67][0]; FACE = tri3(P[I[comp == FC]])
def rad(az, y, S): return ray(np.array([0, y, O[2]]), np.array([np.sin(az), 0, np.cos(az)]), S)
def bR(az, y):      # 이마를 타고 내려온다: 끝으로 갈수록 살에 붙는다
    f = lambda q: np.mean([rad(az + d, q, FACE) or .10 for d in (-.05, 0, .05)]); K = [1.735, 1.720, 1.700, 1.683, 1.665, 1.650, 1.636, 1.62]; a = f(1.672); g = .0040 * float(sm((abs(az) - .50) / .40))
    v = [rad(az, 1.735, CAP), rad(az, 1.720, CAP), min(rad(az, 1.700, CAP), a + .0062 + g), a + .0062 + g, f(1.665) + .0050 + g * .8, f(1.650) + .0036 + g * .4, f(1.638) + .0024, f(1.634) + .0024]; return float(np.interp(-y, [-q for q in K], v))

def add(pos, nor, u, h, J0, W0):      # 원본 조각을 그대로 옮겨 담는다 (삼각형 순서대로 푼 정점)
    global nv
    m = len(pos); VP.append(pos); VN.append(nor); VU.append(u); VH.append(h); VJ.append(J0); VW.append(W0); FREE.append((len(TR), len(TR) + m // 3)); TR.extend((nv + np.arange(m)).reshape(-1, 3).tolist()); nv += m
az_ = lambda p: np.arctan2(p[..., 0], p[..., 2] - O[2]); rr_ = lambda p: np.hypot(p[..., 0], p[..., 2] - O[2])
def setr(p, r): a = az_(p); return np.array([np.sin(a) * r, p[1], O[2] + np.cos(a) * r])
along = lambda y: np.where(y > 1.64, .115 * np.arccos(np.clip((y - 1.64) / .13, 0, 1)), .18 + 1.64 - y)
def wrap(cp):
    a = az_(cp).reshape(-1, 3).copy()
    for k in (1, 2): a[:, k] -= np.round((a[:, k] - a[:, 0]) / (2 * np.pi)) * 2 * np.pi
    return a.ravel()

# 머리통: 앞쪽 아랫단만 이마 쪽으로 들인다
q = capT.ravel(); cp = P[q]; cp2 = cp.copy()
for k in np.where((cp[:, 2] > .035) & (cp[:, 1] < 1.735) & (cp[:, 1] > 1.655))[0]:
    a = az_(cp[k]); w = float(sm((1.0 - abs(a)) / .28)); h = rr_(cp[k])
    if w > 0: cp2[k] = setr(cp[k], lerp(h, min(h, bR(a, cp[k, 1]) + .0013), w))
a = abs(az_(cp)); w = sm((a - .60) / .30) * sm((2.35 - a) / .5) * sm((1.768 - cp[:, 1]) / .025) * .0052; cp2 = np.array([setr(p, rr_(p) - k) if k > 0 else p for p, k in zip(cp2, w)])      # 옆은 다발이 덮으므로 조금 눌러 둔다
cn = A['NORMAL'][q].astype(float); w = (sm((1.735 - cp[:, 1]) / .03) * (cp[:, 1] > 1.66) * sm((1.3 - abs(az_(cp))) / .3))[:, None]; cn = nrm(lerp(cn, nrm(nrm(np.c_[cp[:, 0], np.zeros(len(cp)), cp[:, 2] - O[2]]) + [0, .12, 0]), w))
add(cp2, cn, np.stack([wrap(cp) * .115, along(cp[:, 1])], 1), np.stack([np.zeros(len(q)), np.ones(len(q))], 1), A['JOINTS_0'][q], A['WEIGHTS_0'][q])

# 앞머리: 원본 조각을 두께째 이마로 밀어 붙인다
G1 = I1[fr].ravel(); gp = P1[G1]; yk = np.array([1.684, 1.675, 1.665, 1.655, 1.645, 1.638]); ak = np.linspace(-.80, .80, 17); D = np.full((len(ak), len(yk)), np.nan)
for m, a in enumerate(ak):
    for k, y in enumerate(yk): v = [rad(a + d, min(y, 1.6825), BNG) for d in (-.10, -.06, -.03, 0, .03, .06, .10)]; v = [t for t in v if t]; D[m, k] = (np.mean(v) - bR(a, y)) if v else np.nan
for m in range(len(ak)): ok = ~np.isnan(D[m]); D[m] = np.interp(np.arange(len(yk)), np.where(ok)[0], D[m][ok]) if ok.any() else np.nan
ok = ~np.isnan(D[:, 0]); D = np.stack([np.interp(ak, ak[ok], D[ok, k]) for k in range(len(yk))], 1); from scipy.ndimage import gaussian_filter as GF; D = GF(D, (1.2, .6), mode='nearest'); from scipy.interpolate import RegularGridInterpolator as RG; DF = RG((ak, yk[::-1]), D[:, ::-1], bounds_error=False, fill_value=None)
sh = DF(np.stack([np.clip(az_(gp), -.8, .8), np.clip(gp[:, 1], 1.638, 1.684)], 1)); print('앞머리를 이마로 당긴 거리(mm)', round(float(sh.min()) * 1e3, 1), '~', round(float(sh.max()) * 1e3, 1)); gq = np.array([setr(p, rr_(p) - d + .0016) for p, d in zip(gp, sh)])
ga = {k: acc(v)[G1] for k, v in p1['attributes'].items()}; ed = np.clip((ga['NORMAL'].astype(float) * nrm(np.c_[gp[:, 0], np.zeros(len(gp)), gp[:, 2] - O[2]])).sum(1), 0, 1)
ed = sm(ed * 1.9); gn = ga['NORMAL'].astype(float); radial = nrm(np.c_[gp[:, 0], np.zeros(len(gp)), gp[:, 2] - O[2]]); gn = nrm(lerp(gn, nrm(radial + [0, .12, 0]), (sm((gp[:, 1] - 1.655) / .025) * ed)[:, None]))
a = sm((abs(az_(gp)) - .66) / .16) * .0075; gq = np.array([setr(p, rr_(p) - k) if k > 0 else p for p, k in zip(gq, a)])      # 양 끝은 옆머리 밑으로
add(gq, gn, np.stack([az_(gp) * .115, along(gp[:, 1])], 1), np.stack([np.zeros(len(G1)), lerp(.35, 1, ed)], 1), ga['JOINTS_0'], ga['WEIGHTS_0'])

# 옆머리: 원본처럼 넓적한 다발 셋이 가슴까지 내려와 세 갈래로 뾰족하게 끝난다. 정수리에서부터 한 덩어리로 이어 턱이 지지 않는다
for sx in (1, -1):
    M = lambda f, s, e, s1=None: [mir(q, sx) for q in path(lambda y: f(lerp(s if s1 is None else s1, s, float(sm((y - 1.36) / .20))), y), e)]; fwd = lambda C: np.array([0, 0, .55]) * sm((1.60 - C[:, 1:2]) / .16)      # 가슴께에서는 앞을 보고 눕는다
    for s in (.10, .38, .66, .95): lock(M(fside, s, 1.385), .034, 'F', -.0072, .25, .1, .55, .0004, 30, .07, sx, fwd, True)
    for s in (.05, .35, .65, .95): lock(M(bside, s, 1.315), .038, 'B', -.0066, .25, .1, .55, .0004, 30, .07, sx, None, True)
    for s, s1, e, w, o in ((.86, .66, 1.306, .034, .0010), (.49, .20, 1.284, .035, .0030), (.13, -.10, 1.316, .028, .0050)): lock(M(fside, s, e, s1), w, 'F', o, .27, 0, 1, .0004, 30, .085, sx, fwd, True)
    for s, e, w, o in ((.02, 1.318, .036, .0004), (.62, 1.262, .040, .0008), (.98, 1.225, .040, .0002), (.32, 1.288, .038, .0026)): lock(M(bside, s, e), w, 'B', o, .27, 0, 1, .0004, 30, .085, sx, None, True)

vp, vn, vu, vh, vj, vw = (np.concatenate(v) for v in (VP, VN, VU, VH, VJ, VW)); tr = np.array(TR, np.uint32)
fn = np.cross(vp[tr[:, 1]] - vp[tr[:, 0]], vp[tr[:, 2]] - vp[tr[:, 0]]); flip = (fn * (vn[tr[:, 0]] + vn[tr[:, 1]] + vn[tr[:, 2]])).sum(1) < 0; own = np.zeros(len(tr), bool); [own.__setitem__(slice(a, b), True) for a, b in FREE]; print('다발 안쪽 뒤집힘', int((flip & ~own).sum())); flip &= own; tr[flip] = tr[flip][:, [0, 2, 1]]
print('머리 정점', len(vp), '삼각형', len(tr))

# ---------- 얼굴 그림: 머리카락 그늘만 얹는다 ----------
def view(i): v = J['bufferViews'][J['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']]))
NEW = {}
def shade(a):      # 머리카락이 이마와 관자놀이에 드리우는 그늘
    H, W, uv = a.shape[0], a.shape[1], A['TEXCOORD_0']; m = np.ones((H, W), np.float32); hit = np.zeros((H, W), np.float32)
    for t in I[comp == FC]:
        q = uv[t] * [W, H] - .5; p = P[t]; x0, y0 = np.floor(q.min(0)).astype(int) - 1; x1, y1 = np.ceil(q.max(0)).astype(int) + 2; X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9: continue
        u = ((q[1, 1] - q[2, 1]) * (X - q[2, 0]) + (q[2, 0] - q[1, 0]) * (Y - q[2, 1])) / d; v = ((q[2, 1] - q[0, 1]) * (X - q[2, 0]) + (q[0, 0] - q[2, 0]) * (Y - q[2, 1])) / d; w = 1 - u - v; k = (u > -.02) & (v > -.02) & (w > -.02); pt = u[..., None] * p[0] + v[..., None] * p[1] + w[..., None] * p[2]
        f = lerp(.50, 1, sm((1.641 - pt[..., 1]) / .019)); f = np.where(pt[..., 2] > .03, f, 1) * lerp(1, .55, sm((abs(pt[..., 0]) - .060) / .016)); m[Y[k], X[k]] = f[k]; hit[Y[k], X[k]] = 1
    from scipy.ndimage import gaussian_filter as G; b = G(hit, 2.2); m = np.where(b > .02, G(m * hit, 2.2) / np.maximum(b, 1e-6), 1)
    return a * np.dstack([m ** .92, m ** 1.06, m ** 1.10])
for i, im in enumerate(J['images']):
    if 'basecolor' in im['name']: a = np.asarray(view(i)).astype(np.float32); a = np.dstack([shade(a[..., :3]), a[..., 3:]]) if a.shape[2] == 4 else shade(a); bio = io.BytesIO(); Image.fromarray(np.uint8(a + .5)).save(bio, 'WEBP', quality=96, method=4, exact=True); NEW[im['bufferView']] = bio.getvalue(); print(im['name'], len(bio.getvalue()))

# ---------- 다시 묶는다 ----------
out = bytearray()
for i, v in enumerate(J['bufferViews']):
    while len(out) % 4: out.append(0)
    o = v.get('byteOffset', 0); d = NEW.get(i, B[o:o + v['byteLength']]); v['byteOffset'] = len(out); v['byteLength'] = len(d); v['buffer'] = 0; out += d
def put(arr, typ, tgt, mm=False):
    while len(out) % 4: out.append(0)
    arr = np.ascontiguousarray(arr); J['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': arr.nbytes, 'target': tgt}); out.extend(arr.tobytes()); a = {'bufferView': len(J['bufferViews']) - 1, 'componentType': {np.dtype(np.float32): 5126, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121, np.dtype(np.uint32): 5125}[arr.dtype], 'count': len(arr) if typ != 'SCALAR' else arr.size, 'type': typ}
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    J['accessors'].append(a); return len(J['accessors']) - 1
pr['indices'] = put(keep.astype(np.uint16).ravel(), 'SCALAR', 34963); p1['indices'] = put(I1[~fr].astype(np.uint16).ravel(), 'SCALAR', 34963)
F = lambda a: a.astype(np.float32); vw = vw / vw.sum(1, keepdims=True)
J['materials'].append({'name': 'KnightHair', 'pbrMetallicRoughness': {'baseColorFactor': [.02, .019, .022, 1], 'metallicFactor': 0, 'roughnessFactor': .5}})
J['meshes'][0]['primitives'].append({'attributes': {'POSITION': put(F(vp), 'VEC3', 34962, True), 'NORMAL': put(F(nrm(vn)), 'VEC3', 34962), 'TEXCOORD_0': put(F(vu), 'VEC2', 34962), '_HAIR': put(F(vh), 'VEC2', 34962), 'JOINTS_0': put(vj.astype(np.uint8), 'VEC4', 34962), 'WEIGHTS_0': put(F(vw), 'VEC4', 34962)}, 'indices': put(tr.ravel(), 'SCALAR', 34963), 'material': len(J['materials']) - 1})
while len(out) % 4: out.append(0)
J['buffers'] = [{'byteLength': len(out)}]; js = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); print('쓴 크기', 28 + len(js) + len(out))
