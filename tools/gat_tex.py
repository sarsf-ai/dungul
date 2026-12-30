# 갓 쓴 자객: 설정화(앞·옆·뒤)에서 그림을 뽑고, 머리 쪽 재질은 새로 그린다 → atlas.png / normal.png
#   python tools/gat_tex.py 설정화.png 출력폴더
import sys, numpy as np, cv2
from scipy import ndimage as nd
src, out = sys.argv[1:3]; S = 2688 / 2000; rng = np.random.default_rng(7)
im = cv2.imread(src); N = 4096; A = np.zeros((N, N, 3), np.float32); H = np.zeros((N, N), np.float32)      # H = 높이 (요철)
def crop(x0, y0, x1, y1): return im[round(y0*S):round(y1*S), round(x0*S):round(x1*S)].copy()
def clean(c, holes=(), keep=True):
    a = c.astype(int); lum = a.mean(2); sat = a.max(2) - a.min(2); ink = (lum < 165) | (sat > 45)
    ink = nd.binary_closing(np.pad(ink, 8), iterations=3)[8:-8, 8:-8]; lab, k = nd.label(ink); m = lab == 1 + int(np.argmax(nd.sum(ink, lab, range(1, k+1)))); m = nd.binary_fill_holes(m)
    m = nd.binary_erosion(m, iterations=2); i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); return c[i[0], i[1]]
def up(c, w, h):
    b = cv2.resize(c, (w, h), interpolation=cv2.INTER_LANCZOS4).astype(np.float32); b = cv2.bilateralFilter(np.clip(b, 0, 255).astype(np.uint8), 7, 22, 3).astype(np.float32); g = cv2.GaussianBlur(b, (0, 0), 2.4); return np.clip(b + (b - g) * .9, 0, 255)
def weave(h, w, p=5): y, x = np.mgrid[:h, :w]; return .5 * np.sin(x * 2*np.pi/p) * np.sign(np.sin(y * np.pi/p)) + .5 * np.sin(y * 2*np.pi/p) * np.sign(np.sin(x * np.pi/p))
def put(t, x, y, h=None): A[y:y+t.shape[0], x:x+t.shape[1]] = t; H[y:y+t.shape[0], x:x+t.shape[1]] = 0 if h is None else h
def fab(t, k=.05): h, w = t.shape[:2]; q = weave(h, w) ; n = cv2.GaussianBlur(rng.normal(size=(h, w)).astype(np.float32), (0, 0), 1.2); n /= n.std(); return t * (1 + k * q + k * .5 * n)[..., None], q * .28 + n * .03
def inp(c, x0, y0, shapes):
    m = np.zeros(c.shape[:2], np.uint8)
    for s in shapes: cv2.fillPoly(m, [np.round((np.array(s, float) - (x0, y0)) * S).astype(np.int32)], 255)
    return cv2.inpaint(c, m, 5, cv2.INPAINT_TELEA)
circ = lambda x, y, r: [(x + r*np.cos(a), y + r*np.sin(a)) for a in np.linspace(0, 6.28, 20)]
lines = lambda t: cv2.GaussianBlur(t.mean(2), (0, 0), 1.6) * .035
# 앞
F = clean(crop(165, 172, 835, 1024)); F = inp(F, 165, 172, [circ(455, 400, 11), circ(545, 400, 11), [(462, 400), (480, 414), (500, 419), (520, 414), (538, 400), (536, 411), (518, 424), (500, 427), (482, 424), (464, 411)], [(454, 285), (467, 285), (467, 340), (477, 370), (497, 394), (503, 394), (523, 370), (533, 340), (533, 285), (546, 285), (546, 345), (534, 383), (513, 409), (507, 425), (493, 425), (487, 409), (466, 383), (454, 345)]])
F = up(F, 2010, 2556); t, h = fab(F, .035); put(t, 0, 0, h + lines(F))
# 뒤 (갓끈 자국은 지운다)
B0 = crop(1245, 172, 1925, 1024); rb = B0.copy(); B = clean(B0); B = inp(B, 1245, 172, [[(1566, 284), (1580, 284), (1571, 420), (1536, 410)], [(1588, 284), (1602, 284), (1632, 410), (1597, 420)]]); B = up(B, 2040, 2556); t, h = fab(B, .035); put(t, 2040, 0, h + lines(B))
# 옆 (구두)
Sd = up(clean(crop(870, 172, 1132, 1024)), 1048, 3408)[2872:3408, 280:920]; put(Sd, 0, 2580, lines(Sd))
r = up(rb[round(114*S):round(248*S), round(291*S):round(387*S)], 480, 670); put(r, 660, 2580, lines(r))
def base(c, w=512, h=512): return np.ones((h, w, 3), np.float32) * np.float32(c[::-1])
def folds(w, h, sx, sy, k): n = cv2.GaussianBlur(rng.normal(size=(h, w)).astype(np.float32), (0, 0), sigmaX=sx, sigmaY=sy); return 1 + k * n / n.std()
t = base((43, 44, 47)) * folds(512, 512, 26, 70, .10)[..., None]
for x in range(20, 512, 46): t[:, x:x+3] = t[:, x:x+3] * .5 + 46
t, h = fab(t); put(t, 1160, 2580, h)
t, h = fab(base((21, 21, 23)) * folds(512, 512, 30, 90, .14)[..., None]); put(t, 1690, 2580, h)
g = folds(512, 512, 2, 2, 1) - 1; g2 = folds(512, 512, 34, 34, .13); t = base((50, 42, 37)) * (g2 * (1 + .035 * g))[..., None]; hg = g * .22
for x in (128, 256, 384): cv2.line(t, (x, 150), (x, 330), (14, 17, 20), 6, cv2.LINE_AA); cv2.line(hg, (x, 150), (x, 330), -5., 6, cv2.LINE_AA)
put(t, 2220, 2580, hg)
# 갓: 말총을 가늘게 엮은 결
y, x = np.mgrid[:512, :512]; q = .5 + .5 * np.sin(x * 2*np.pi/6); q2 = .5 + .5 * np.sin(y * 2*np.pi/9 + 1.5 * np.sin(x * 2*np.pi/12)); t = base((30, 30, 32)) * (.72 + .34 * q + .22 * q2)[..., None] * folds(512, 512, 40, 6, .06)[..., None]; put(t, 3280, 2580, q + .6 * q2)
# 탈: 옻칠한 나무. 좌우 대칭으로 면을 칠한다 (설정화 좌표: x = 가운데에서, y)
n = 900; SS = 2; M = n * SS; mx = lambda x: (x + 40) / 80 * M; my_ = lambda y: (y - 284) / 94 * M
def poly(lay, pts, v, both=True):
    for s_ in ((1, -1) if both else (1,)): cv2.fillPoly(lay, [np.int32([(mx(x * s_) * 8, my_(y) * 8) for x, y in pts])], v, cv2.LINE_AA, 3)
def line(lay, pts, v, w, both=True):
    for s_ in ((1, -1) if both else (1,)): cv2.polylines(lay, [np.int32([(mx(x * s_) * 8, my_(y) * 8) for x, y in pts])], False, v, int(w * M / 80), cv2.LINE_AA, 3)
t = np.ones((M, M, 3), np.float32) * np.float32([44, 49, 53]); C = lambda r, g, b: (float(b), float(g), float(r)); lit, mid, dk, ink = C(126, 111, 93), C(88, 77, 65), C(33, 31, 30), C(9, 9, 10)
poly(t, [(41, 284), (30, 284), (31, 312), (27, 340), (20, 360), (8, 376), (41, 378)], dk)      # 옆면
poly(t, [(30, 296), (36, 300), (34, 322), (28, 334), (26, 318)], C(44, 41, 38))
poly(t, [(5, 293), (10, 290), (17, 290), (27, 296), (28, 299), (14, 297), (6, 301)], mid); poly(t, [(7, 299), (11, 295.5), (16, 294), (24, 297), (15, 296.6), (10, 298.5)], lit)      # 눈썹
poly(t, [(3, 302), (7, 300), (15, 297.5), (28, 300), (29, 308), (24, 313), (12, 313.5), (6, 310)], C(27, 25, 25))      # 눈두덩 그늘
poly(t, [(6.5, 311), (12, 314), (24, 313), (31, 312), (31, 321), (22, 326), (12, 320)], mid); poly(t, [(8, 312), (13, 315), (23, 315.5), (27, 321), (22, 324), (15, 321)], lit)      # 광대
poly(t, [(0, 298), (2, 303), (4.5, 318), (12, 326), (12.5, 332), (5, 335), (0, 337)], C(40, 37, 35)); poly(t, [(0, 300), (1.4, 304), (2.2, 322), (3.6, 331), (0, 334.5)], lit); poly(t, [(8.8, 323), (11.6, 328), (10.6, 331.6), (6, 330)], mid)      # 코
poly(t, [(13, 334), (19, 340), (23, 350), (15, 356), (21, 344)], C(66, 59, 52)); poly(t, [(0, 337), (6, 336.4), (12, 335), (15, 339), (6, 339.6), (0, 340.6)], C(64, 57, 51))
poly(t, [(0, 354), (4, 354.5), (8, 361.5), (5.8, 370), (0, 371)], mid); poly(t, [(0, 358.6), (2.4, 358.8), (4.6, 369), (0, 369.6)], lit)      # 턱
t = cv2.GaussianBlur(t, (0, 0), 7); eye = [(7, 308.2), (10, 304.6), (13.5, 303), (18, 303.4), (27, 306.2), (24.5, 309), (18.5, 310.6), (12, 310.2)]; mouth = [(0, 342), (5, 341), (12, 340.2), (16.5, 341), (18.8, 345), (17.8, 350), (14, 352.4), (6, 353), (0, 353.2)]
line(t, [(3, 303), (8, 301.6), (15, 299.4), (23, 300.6), (30, 304)], ink, .9); line(t, eye + eye[:1], C(92, 98, 100), 1.0); poly(t, eye, ink)
line(t, [(9, 322.6), (12.2, 328), (11.6, 331.6), (6, 333.6), (0, 337.6)], ink, .8); line(t, [(2.6, 330), (5.6, 326), (6.6, 330.6)], C(26, 24, 23), .4); line(t, mouth, C(20, 18, 17), 1.6); poly(t, mouth, ink); line(t, [(14, 334), (20, 341), (22.6, 350), (20, 357)], C(22, 21, 20), .5); line(t, [(4, 356), (9, 355.4), (14, 355.2)], C(84, 70, 58), .4)
t = cv2.GaussianBlur(t, (0, 0), 1.5); t = cv2.resize(t, (n, n), interpolation=cv2.INTER_AREA); g = folds(n, n, 3, 60, .5) - 1; g3 = folds(n, n, 16, 16, 1) - 1; sc = np.zeros((n, n), np.float32)
for _ in range(150): a = rng.uniform(0, n, 2); b = a + rng.normal(0, 1, 2) * (9, 34); cv2.line(sc, tuple(np.int32(a)), tuple(np.int32(b)), float(rng.uniform(.3, 1)), 1, cv2.LINE_AA)
t = t * (1 + .05 * g + .045 * g3)[..., None]; t = t + sc[..., None] * np.float32([20, 28, 34]) * (t.mean(2, keepdims=True) > 24); put(t, 0, 3180, g * .5 + cv2.GaussianBlur(np.round(g3 * 1.5) / 1.5, (0, 0), 3) * 1.6 - sc * .8)
# 셔츠 · 이
t, h = fab(base((196, 193, 184), 128, 128), .03); put(t, 2560, 3320, h); put(base((92, 86, 75), 128, 128), 2700, 3320)
# 금장식
n = 512; h = np.zeros((n, n), np.float32); c = (256, 256); L = lambda f: f(h)
cv2.circle(h, c, 250, 1.0, -1); cv2.circle(h, c, 226, .35, -1); cv2.circle(h, c, 206, .8, 9, cv2.LINE_AA)
for i in range(8):
    a = i * np.pi / 4; u = np.array([np.cos(a), np.sin(a)]); v = np.array([-u[1], u[0]]); w = 30 if i % 2 == 0 else 15; pts = [u * 96 + v * w * .6, u * 196 + v * w, u * 196 - v * w, u * 96 - v * w * .6]; cv2.polylines(h, [np.int32(np.array(pts) + 256)], True, .95, 8, cv2.LINE_AA)
for r_, th in ((112, 10), (74, 8), (38, 8)): cv2.polylines(h, [np.int32([(256, 256 - r_), (256 + r_, 256), (256, 256 + r_), (256 - r_, 256)])], True, 1.0, th, cv2.LINE_AA)
cv2.circle(h, c, 15, 1.0, -1, cv2.LINE_AA); h = cv2.GaussianBlur(h, (0, 0), 2.2); occ = h - cv2.GaussianBlur(h, (0, 0), 14); t = base((178, 128, 58)) * np.clip(.62 + .42 * h + .9 * occ, .16, 1.35)[..., None]; put(t, 920, 3180, h * 9)
# 깃털
w, hh = 256, 900; y, x = np.mgrid[:hh, :w]; X = (x - 128) / 128; barb = np.sin((y + np.abs(X) * 150) * 2*np.pi/9); band = .5 + .5 * np.sin((y + np.abs(X) * 120) * 2*np.pi/105); lum = (.62 + .55 * band ** 2) * (1 + .13 * barb) * (1.05 - .2 * np.abs(X)); t = base((112, 82, 58), w, hh) * lum[..., None]; sh = np.abs(X) < .05; t[sh] = np.float32((150, 176, 196)); put(t, 1450, 3180, barb * .8)
for i, c in enumerate([(182, 132, 58), (150, 24, 32), (222, 218, 208), (188, 176, 142), (16, 16, 18), (34, 27, 23), (205, 160, 88), (58, 46, 38)]): t = base(c, 128, 128); g = cv2.GaussianBlur(rng.normal(size=(128, 128)).astype(np.float32), (0, 0), 3); put(t * (1 + .05 * g / g.std())[..., None], 1740 + 140 * i, 3180)
w = 900; pts = np.random.default_rng(11).uniform(0, w, (46, 2)); y, x = np.mgrid[:w, :w]; d = np.stack([np.hypot((x - a) * 1.6, (y - b) * .7) for a, b in pts]); i = d.argmin(0); tone = np.random.default_rng(5).uniform(.80, 1.22, 46)[i]; tone = cv2.GaussianBlur(tone.astype(np.float32), (0, 0), 1.2); t, h = fab(base((53, 54, 51), w, w) * tone[..., None], .035); put(t, 2900, 3180, h)
# 복장은 탈과 같은 검정으로: 채도를 빼고 어둡게 (흰 깃·소매는 잿빛으로 남긴다)
for x, y, w, h, sat, k in ((0, 0, 4096, 2556, .22, 1), (0, 2580, 640, 536, .22, 1), (660, 2580, 480, 600, .6, .9), (1160, 2580, 1100, 512, .22, 1), (2900, 3180, 900, 900, .22, 1), (2720, 3180, 128, 128, .22, 1), (2560, 3320, 128, 128, .5, 1), (920, 3180, 512, 512, .72, 1.5), (1450, 3180, 256, 900, .45, 1.2)):
    a = A[y:y+h, x:x+w]; g = (a * np.float32([.114, .587, .299])).sum(2, keepdims=True); A[y:y+h, x:x+w] = (g + (a - g) * sat) * np.interp(g, [0, 40, 100, 170, 255], [.46, .46, .44, .66, .72]) * k
cv2.imwrite(out + '/atlas.png', np.clip(A, 0, 255).astype(np.uint8))
Hs = cv2.GaussianBlur(H, (0, 0), .7); gx = cv2.Sobel(Hs, cv2.CV_32F, 1, 0) / 8; gy = cv2.Sobel(Hs, cv2.CV_32F, 0, 1) / 8; k = 1.6; nx, ny = -gx * k, gy * k; l = np.sqrt(nx**2 + ny**2 + 1); cv2.imwrite(out + '/normal.png', np.clip(np.dstack([1/l, ny/l, nx/l]) * 127.5 + 127.5, 0, 255).astype(np.uint8))
