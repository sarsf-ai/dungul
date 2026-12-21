"""빈민가 GLB에서 2D 충돌 그리드 생성 (플레이어 몸 높이 0.6~1.7m 구간에 정점이 있으면 막힘).
사용: python bake_slum_collision.py <slum.glb> <출력.json>
"""
import sys, json, struct, base64
import numpy as np
SRC, DST = sys.argv[-2], sys.argv[-1]
SCALE, CELL = 25.0, 0.25          # 게임 내 확대 배율 / 셀 크기(m)
b = open(SRC, 'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); off = 20 + jl + 8
assert not j.get('extensionsUsed') or 'EXT_meshopt_compression' not in j['extensionsUsed'], 'meshopt 미지원'
prim = j['meshes'][0]['primitives'][0]; acc = j['accessors'][prim['attributes']['POSITION']]; bv = j['bufferViews'][acc['bufferView']]
start = off + bv.get('byteOffset', 0) + acc.get('byteOffset', 0); stride = bv.get('byteStride', 12)
raw = np.frombuffer(b, dtype=np.uint8, count=acc['count'] * stride, offset=start).reshape(-1, stride)[:, :12].copy().view('<f4').reshape(-1, 3)
x, y, z = raw[:, 0] * SCALE, raw[:, 1] * SCALE, raw[:, 2] * SCALE
# 바닥 높이: 맵 중앙 열린 곳의 정점 높이 중앙값
mx, mz = 0.3, -0.6
near = (np.hypot(x - mx, z - mz) < 1.5)
ground = float(np.median(y[near])); print('ground y', ground, 'verts', len(x))
half = 0.95 * SCALE; N = int(np.ceil(2 * half / CELL))
gx = np.clip(((x + half) / CELL).astype(int), 0, N - 1); gz = np.clip(((z + half) / CELL).astype(int), 0, N - 1)
band = (y > ground + 0.6) & (y < ground + 1.7)
grid = np.zeros((N, N), dtype=bool); grid[gz[band], gx[band]] = True
# 벽처럼 이어진 곳만 막고 싶다 → 팽창(몸 반경) 후 고립 점 제거
from numpy.lib.stride_tricks import sliding_window_view
def dilate(g, r=1):
    p = np.pad(g, r); w = sliding_window_view(p, (2 * r + 1, 2 * r + 1)); return w.any(axis=(2, 3))
cnt = np.zeros_like(grid, dtype=int)
p = np.pad(grid.astype(int), 1); w = sliding_window_view(p, (3, 3)); cnt = w.sum(axis=(2, 3))
grid = grid & (cnt >= 2)
grid = dilate(grid, 1)
# 스폰/비석/짐마차 주변은 열어 둔다
def carve(cx, cz, r):
    ii, jj = np.meshgrid(np.arange(N), np.arange(N)); wx = ii * CELL - half + CELL / 2; wz = jj * CELL - half + CELL / 2
    grid[(np.hypot(wx - cx, wz - cz) < r).T] = False
for c in [(-6, -2.2, 3.2), (-5.5, 0.2, 2.5), (0.3, -0.6, 3.0), (-22, -3, 3), (-14, -2.6, 2.5)]: carve(*c)
print('blocked cells', int(grid.sum()), 'of', N * N)
bits = np.packbits(grid.reshape(-1))
json.dump({'n': N, 'cell': CELL, 'half': half, 'ground': ground, 'data': base64.b64encode(bits.tobytes()).decode()}, open(DST, 'w'))
# 미리보기
try:
    import PIL.Image as I; I.fromarray((~grid * 255).astype('uint8')).resize((N * 3, N * 3), 0).save(DST.replace('.json', '_preview.png'))
except Exception as e: print('preview skip', e)
