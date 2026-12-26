"""숲 질감 굽기 (numpy · PIL). 껍질·흙·이끼는 사방으로 이어 붙고, 잎 그림은 바탕이 투명한 2x2 모음 한 장.
사용: python make_forest_tex.py <출력 폴더>"""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
out = sys.argv[1]; S = 1024; R = np.random.default_rng(11)
def fbm(b, seed, lo=1, hi=1e9, ax=1., ay=1.):
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((S, S))); ky = np.fft.fftfreq(S)[:, None] * S * ay; kx = np.fft.rfftfreq(S)[None] * S * ax; k = np.hypot(kx, ky); k[0, 0] = 1
    g = np.fft.irfft2(f * k ** -b * (k >= lo) * (k <= hi), s=(S, S)); g -= g.mean(); return (g / g.std()).astype(np.float32)
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, k: a * (1 - k[..., None]) + b * k[..., None]
C = lambda *v: np.array(v, np.float32)[None, None]
def save(n, h, col, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k * .5; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k * .5; l = np.sqrt(dx * dx + dy * dy + 1); cav = np.clip(.5 + (h - gaussian_filter(h, 16, mode='wrap')) * 1.1, 0, 1)
    Image.fromarray((np.stack([-dx / l * .5 + .5, dy / l * .5 + .5, cav], -1) * 255).round().astype('u1')).save(f'{out}/{n}_n.jpg', quality=92, subsampling=0)
    Image.fromarray((np.clip(col, 0, 1) * 255).round().astype('u1')).save(f'{out}/{n}.jpg', quality=92, subsampling=0); print(n, col.mean((0, 1)).round(3))
# 껍질: 세로로 길게 갈라진 판
w = fbm(1.7, 1, 2, 40) * .55; a = np.abs(fbm(1.35, 2, 3, 70, 1., 4.6) + w * .5); b = np.abs(fbm(1.2, 3, 8, 160, 1., 3.4)); plate = sm(a, .04, .75) * (.55 + .45 * sm(b, .03, .55)); fine = fbm(1.0, 4, 30, 400, 1., 3.)
h = gaussian_filter(plate + fine * .045 + fbm(1.6, 5, 4) * .06, .8, mode='wrap'); tone = fbm(1.7, 6, 2, 60, 1., 2.)
col = mix(C(.085, .060, .044) * np.ones((S, S, 3)), C(.36, .285, .225) * (1 + .14 * tone + .10 * fine)[..., None], sm(h, .1, .95)); col = mix(col, C(.42, .40, .35) * np.ones((S, S, 3)), sm(fbm(1.5, 7, 5), 1.0, 2.3) * .5 * sm(h, .4, .8)); save('fr_bark', h, col, 30)
# 흙길: 다져진 흙 · 솔잎 · 잔가지 · 마른 잎
base = fbm(1.8, 21, 2); g = fbm(1.1, 22, 40); col = C(.225, .165, .115) * (1 + .20 * base + .13 * g)[..., None]; h = base * .10 + g * .045
im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); hi = Image.new('L', (S, S), 0); dh = ImageDraw.Draw(hi)
def wrap(f):
    for ox in (-S, 0, S):
        for oy in (-S, 0, S): f(ox, oy)
for i in range(2600):
    x, y, t, L = R.uniform(0, S), R.uniform(0, S), R.uniform(0, math.pi), R.uniform(10, 30); c = [(122, 84, 48), (92, 62, 38), (150, 112, 66), (66, 46, 32)][R.integers(4)]; P = (x, y, x + math.cos(t) * L, y + math.sin(t) * L); wrap(lambda a, b: (d.line([P[0] + a, P[1] + b, P[2] + a, P[3] + b], fill=c + (210,), width=2), dh.line([P[0] + a, P[1] + b, P[2] + a, P[3] + b], fill=90, width=2)))
for i in range(150):
    x, y, t, L = R.uniform(0, S), R.uniform(0, S), R.uniform(0, 6.28), R.uniform(12, 30); c = [(146, 88, 42), (112, 70, 38), (168, 116, 58), (92, 74, 40)][R.integers(4)]; pts = [(math.cos(q) * L, math.sin(q) * L * .42 * (1 + .25 * math.cos(q))) for q in np.linspace(0, 6.28, 15)]; Q = [(x + p * math.cos(t) - q * math.sin(t), y + p * math.sin(t) + q * math.cos(t)) for p, q in pts]; e = [(x - math.cos(t) * L, y - math.sin(t) * L), (x + math.cos(t) * L, y + math.sin(t) * L)]
    wrap(lambda a, b: (d.polygon([(p + a, q + b) for p, q in Q], fill=c + (255,)), d.line([(p + a, q + b) for p, q in e], fill=(70, 44, 26, 255), width=2), dh.polygon([(p + a, q + b) for p, q in Q], fill=150)))
A = np.asarray(im, np.float32) / 255; al = A[..., 3]; col = mix(col, A[..., :3] * (.75 + .1 * g[..., None]), al); h = gaussian_filter(h + np.asarray(hi, np.float32) / 255 * .55, .8, mode='wrap'); save('fr_floor', h, col, 9)
# 이끼와 잔풀
b0 = fbm(1.7, 31, 2); b1 = fbm(1.1, 32, 24); b2 = fbm(.6, 33, 90); h = gaussian_filter(b0 * .16 + b1 * .20 + b2 * .12, .9, mode='wrap'); col = C(.150, .190, .058) * (1 + .22 * b0 + .20 * b1 + .16 * b2)[..., None]; col = mix(col, C(.27, .29, .085) * np.ones((S, S, 3)), sm(b1 + b0 * .5, .6, 2.) * .6); col = mix(col, C(.16, .115, .07) * np.ones((S, S, 3)), sm(-b0 + b2 * .3, 1.1, 2.1) * .7); save('fr_moss', h, col, 9)
# 잎 모음: 고사리 · 넓은잎 가지 · 가문비 가지 · 풀
N = 1024; K = 2; atlas = Image.new('RGBA', (N * 2, N * 2), (0, 0, 0, 0))
def leaf(d, x, y, t, L, W, c, vein=None, tip=1.):
    q = np.linspace(0, 1, 9); prof = np.sin(np.pi * q ** .8) * (1 - .25 * q) ** tip; up = [(L * a, W * b) for a, b in zip(q, prof)]; P = up + [(a, -b) for a, b in reversed(up)]; co, si = math.cos(t), math.sin(t); d.polygon([(x + a * co - b * si, y + a * si + b * co) for a, b in P], fill=c + (255,))
    if vein: d.line([(x, y), (x + L * .92 * co, y + L * .92 * si)], fill=vein + (255,), width=3)
def tint(c, k=.18): f = 1 + R.uniform(-k, k); return tuple(int(min(255, v * f * (1 + R.uniform(-.06, .06)))) for v in c)
def cell(f, ix, iy):
    im = Image.new('RGBA', (N * K, N * K), (0, 0, 0, 0)); f(ImageDraw.Draw(im), N * K); im = im.resize((N, N), Image.LANCZOS); a = np.asarray(im, np.float32); m = a[..., 3:] / 255; rgb = a[..., :3]; acc, wt = rgb * m, m.copy()      # 잎 가장자리에 검은 테가 안 생기게 색을 바깥으로 번지게 한다
    for s in (3, 9, 27, 80): acc = acc + gaussian_filter(rgb * m, (s, s, 0)) * 1e-2 ** (1 + math.log(s, 80)); wt = wt + gaussian_filter(m, (s, s, 0)) * 1e-2 ** (1 + math.log(s, 80))
    rgb = acc / np.maximum(wt, 1e-7); atlas.paste(Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), a[..., 3:]], -1).astype('u1'), 'RGBA'), (ix * N, iy * N))
def fern(d, W):                                                   # 아래에서 위로 자란 한 줄기: 밑이 넓고 끝이 뾰족한 세모꼴
    x0 = W / 2; d.line([(x0, W * .995), (x0, W * .03)], fill=(104, 104, 50, 255), width=16); M = 21
    for i in range(M):
        u = i / (M - 1); y = W * (.90 - .86 * u); L = W * .40 * (1 - u) ** .82 * min(1, .62 + u * 2.4) + 26
        for s in (-1, 1):
            t = -math.pi / 2 + s * (1.16 - .30 * u); ex, ey = x0 + math.cos(t) * L, y + math.sin(t) * L; sh = .84 + .16 * (s > 0); d.line([(x0, y), (ex, ey)], fill=(92, 112, 46, 255), width=7); n = max(4, int(L / 25))
            for j in range(n):
                v = (j + .4) / n; px, py = x0 + (ex - x0) * v, y + (ey - y) * v; l = W * .030 * (1 - .74 * v) * (1 - .35 * u) + 9
                for q in (-1, 1): leaf(d, px, py, t + q * .95, l, l * .27, tint(tuple(int(c * sh) for c in (100, 138, 52)), .12))
            leaf(d, ex, ey, t, 24, 7, (120, 154, 62))
def spray(d, W):                                                  # 넓은잎 가지: 잎이 겹겹이 달려 덩어리를 이룬다
    T, V = [], []
    def br(x, y, t, L, dep):
        n = [9, 7, 4][dep]; w = [14, 7, 4][dep]
        for i in range(n):
            nx, ny = x + math.cos(t) * L / n, y + math.sin(t) * L / n; T.append((x, y, nx, ny, w)); x, y = nx, ny; t += R.uniform(-.15, .15)
            if dep < 2 and i > 0:
                for s in ((1, -1) if dep == 0 else (1 if i % 2 else -1,)): br(x, y, t + s * R.uniform(.55, 1.0), L * (.44 - .018 * i if dep == 0 else .40), dep + 1)
            if dep or i > 6:
                for s in (-1, 1): V.append((x, y, t + s * R.uniform(.5, 1.2), R.uniform(66, 112)))
        V.append((x, y, t, 104))
    br(W * .5, W * .99, -math.pi / 2, W * .80, 0)
    for x, y, nx, ny, w in T: d.line([(x, y), (nx, ny)], fill=(78, 62, 40, 255), width=w)
    R.shuffle(V)
    for i, (x, y, t, l) in enumerate(V): k = .55 + .5 * i / len(V); leaf(d, x, y, t, l, l * .30, tint(tuple(int(c * k) for c in (118, 150, 52)), .16), tuple(int(c * k) for c in (150, 174, 84)))
def spruce(d, W):                                                 # 처진 가문비 가지
    def tw(x, y, t, L, dep):
        n = 13 if dep == 0 else 8
        for i in range(n):
            nx, ny = x + math.cos(t) * L / n, y + math.sin(t) * L / n
            for j in range(9 if dep else 7):
                v = j / 9; px, py = x + (nx - x) * v, y + (ny - y) * v
                for s in (-1, 1): q = t + s * R.uniform(.45, .85); l = R.uniform(26, 40); d.line([(px, py), (px + math.cos(q) * l, py + math.sin(q) * l)], fill=tint((62, 88, 42), .25) + (255,), width=5)
            d.line([(x, y), (nx, ny)], fill=(76, 56, 38, 255), width=10 if dep == 0 else 5); x, y = nx, ny; t += R.uniform(-.05, .05)
            if dep == 0 and i < n - 1:
                for s in (-1, 1): tw(x, y, t + s * R.uniform(.62, .86), L * .48 * (1 - i / n * .8), 1)
    tw(W * .5, W * .99, -math.pi / 2, W * .92, 0)
def grass(d, W):
    for i in range(120):
        x = W * (.5 + R.normal(0, .15)); L = W * R.uniform(.35, .94); b = R.normal(0, .26) + (x / W - .5) * .9; c = tint((106, 132, 44), .30) if R.random() < .85 else tint((160, 146, 76)); w0 = R.uniform(5, 11); P, Q = [], []
        for k in range(9): u = k / 8; px = x + b * W * .42 * u * u; py = W * .995 - L * u * (1 - .16 * abs(b) * u); w = w0 * (1 - u) + .6; P.append((px - w, py)); Q.append((px + w, py))
        d.polygon(P + Q[::-1], fill=c + (255,))
cell(fern, 0, 0); cell(spray, 1, 0); cell(spruce, 0, 1); cell(grass, 1, 1); atlas.save(f'{out}/fr_leaf.webp', quality=90, method=6)
