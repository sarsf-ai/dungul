"""주인공 모델의 뚫린 테두리(모자 속·코트 허리·소매·바지·장화·목)를 주변 색 그대로 막는다.
사용: python fill_hero.py <입력.glb> <출력.glb>"""
import struct, json, sys, io
from PIL import Image
import numpy as np
from collections import defaultdict
f = open(sys.argv[1], 'rb').read(); k = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + k]); b = bytearray(f[28 + k:])
T = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; C = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = C[a['type']]; d = np.dtype(T[a['componentType']])
    return np.ndarray((a['count'], n), d, bytes(b), v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or n * d.itemsize, d.itemsize)).copy()
def put(i, arr, target):
    while len(b) % 4: b.append(0)
    j['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': arr.nbytes, 'target': target}); b.extend(arr.tobytes())
    a = j['accessors'][i]; a['bufferView'] = len(j['bufferViews']) - 1; a['count'] = len(arr); a.pop('byteOffset', None)
    if 'min' in a: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
p = next(p for m in j['meshes'] for p in m['primitives'] if j['materials'][p['material']]['name'] == 'Gunslinger')
A = {n: acc(i) for n, i in p['attributes'].items()}; I = acc(p['indices']).reshape(-1, 3).astype(np.int64)
P = A['POSITION']; key, inv = np.unique(np.round(P, 5), axis=0, return_inverse=True); inv = inv.ravel(); F = inv[I]
# 소맷단 끝에 묻어 있던 살색 얼룩: 소맷단 전체를 코트 등판의 깨끗한 천으로 다시 입힌다
par = list(range(len(key)))
def find(x):
    while par[x] != x: par[x] = par[par[x]]; x = par[x]
    return x
for t in F: par[find(t[1])] = find(t[0]); par[find(t[2])] = find(t[0])
root = np.array([find(v) for v in inv]); nm = [j['nodes'][q]['name'] for q in j['skins'][0]['joints']]; own = A['JOINTS_0'][np.arange(len(P)), A['WEIGHTS_0'].argmax(1)]
for side in ('Right', 'Left'):
    ids = [r for r in set(root) if (own[root == r] == nm.index(side + 'LowerArm')).mean() > .95]
    for r in ids:
        m = root == r; Q = P[m].astype(float); c = Q.mean(0); hand = P[own == nm.index(side + 'Hand')].mean(0); z = hand - c; z /= np.linalg.norm(z)
        x = np.cross(z, [0, 0, 1.]); x /= np.linalg.norm(x); y = np.cross(z, x); h = (Q - c) @ z; th = np.abs(np.arctan2((Q - c) @ y, (Q - c) @ x)) / np.pi
        A['TEXCOORD_0'][m] = np.stack([(334 + 53 * th) / 1100, (635 + 50 * (h - h.min()) / np.ptp(h)) / 1100], 1); print(side, '소맷단', m.sum())
E = {}
for t, o in zip(F, I):
    if len(set(t)) == 3:
        for q in range(3): E[(t[q], t[(q + 1) % 3])] = o[q]
nxt = {c: (a, E[(a, c)]) for (a, c) in E if (c, a) not in E}          # 테두리를 거꾸로 돌면 막는 면이 바깥을 본다
im = j['images'][j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv = j['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
tex = np.array(Image.open(io.BytesIO(bytes(b[o:o + bv['byteLength']]))).convert('RGB')).astype(float); H, W = tex.shape[:2]
TV = A['TEXCOORD_0'][I].mean(1); TC = tex[(TV[:, 1] % 1 * H).astype(int) % H, (TV[:, 0] % 1 * W).astype(int) % W] @ [.3, .6, .1]      # 삼각형 한가운데의 색
add = {n: [] for n in A}; tri = []; base = len(P); done = set(); n = 0
for s in nxt:
    if s in done: continue
    L = []; x = s
    while x in nxt and x not in done: done.add(x); L.append(x); x = nxt[x][0]
    if x != s or len(L) < 8 or np.ptp(key[L], axis=0).max() < .06: continue      # 귀·버클처럼 작은 것은 그대로 둔다
    src = [int(np.flatnonzero(inv == v)[0]) for v in L]; Q = P[src].astype(float); c = Q.mean(0)
    nr = sum(np.cross(Q[i] - c, Q[(i + 1) % len(Q)] - c) for i in range(len(Q))); nr /= np.linalg.norm(nr) + 1e-9
    w = defaultdict(float)
    for v in src:
        for jn, wt in zip(A['JOINTS_0'][v], A['WEIGHTS_0'][v]): w[int(jn)] += float(wt)
    top = sorted(w.items(), key=lambda e: -e[1])[:4]; sm = sum(e[1] for e in top); top += [(0, 0.)] * (4 - len(top))
    near = np.flatnonzero(np.isin(F, L).any(1)); near = near[np.argsort(TC[near])]; uv = TV[near[len(near) // 4]]      # 둘레 천 가운데 어두운 색
    for i, v in enumerate(src + [None]):
        for name, arr in A.items():
            r = arr[src[0] if v is None else v].copy()
            if name == 'NORMAL': r[:] = nr
            elif name == 'TEXCOORD_0': r[:] = uv
            elif v is None and name == 'POSITION': r[:] = c
            elif v is None and name == 'JOINTS_0': r[:] = [e[0] for e in top]
            elif v is None and name == 'WEIGHTS_0': r[:] = np.array([e[1] / sm for e in top]) * (1 if arr.dtype.kind == 'f' else np.iinfo(arr.dtype).max)
            add[name].append(r)
    m = len(src); tri += [[base + i, base + (i + 1) % m, base + m] for i in range(m)]; base += m + 1; n += 1
for name, i in p['attributes'].items(): put(i, np.concatenate([A[name], np.array(add[name], A[name].dtype)]), 34962)
put(p['indices'], np.concatenate([I, np.array(tri)]).astype('<u4').reshape(-1, 1), 34963); j['accessors'][p['indices']]['componentType'] = 5125
while len(b) % 4: b.append(0)
j['buffers'][0]['byteLength'] = len(b); js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(b)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(b), 0x4E4942) + b)
print('막은 곳', n, '삼각형 +', len(tri))
