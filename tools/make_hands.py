# 장갑 모델(정적) → 1인칭용 양손: 손가락 마디마다 뼈를 심어 models/hands.glb 로 저장
#   python3 tools/make_hands.py <gloves.glb> <out.glb>
# 관절 높이(y)와 좌우(z)는 모델 정면도에서 실제 마디(너클 보호대 = 손가락 뿌리, 주름 = 가운데 마디)를 재서 적은 값. 앞뒤(x)는 그 높이의 단면 중심을 잰다.
import sys, struct, json, numpy as np
src, out = sys.argv[1:3]; K = .235                       # 모델 단위 → m
d = open(src, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + l]); b = d[28 + l:]
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; t = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or n * t().itemsize
    return np.array(np.ndarray((a['count'], n), t, b, o, (st, t().itemsize)))
p = j['meshes'][0]['primitives'][0]; V = acc(p['attributes']['POSITION']); N = acc(p['attributes']['NORMAL']); U = acc(p['attributes']['TEXCOORD_0']); I = acc(p['indices']).reshape(-1, 3).astype(np.int64)
JY = {  # 이름: [(y, z) 뿌리, 가운데, 끝마디, 손끝]
 'Index': [(.03, .290), (-.26, .278), (-.365, .275), (-.47, .270)], 'Middle': [(.035, .400), (-.26, .412), (-.385, .405), (-.50, .395)],
 'Ring': [(.02, .505), (-.255, .530), (-.365, .522), (-.475, .500)], 'Pinky': [(-.02, .600), (-.225, .635), (-.305, .625), (-.385, .600)],
 'Thumb': [(.25, .245), (.11, .175), (-.055, .135), (-.255, .125)] }
ss = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
def seg(P, a, b):
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
def poly(P, J): return np.min([seg(P, J[i], J[i + 1]) for i in range(len(J) - 1)], axis=0)
hands = []
for side in ('Right', 'Left'):
    sel = V[:, 2] > 0 if side == 'Right' else V[:, 2] <= 0
    tri = I[sel[I[:, 0]]]; ids, tri2 = np.unique(tri, return_inverse=True); tri2 = tri2.reshape(-1, 3); P, Nn, Uv = V[ids].astype(float), N[ids].astype(float), U[ids]
    if side == 'Left': P = P * [-1, 1, 1] + [.0559, 0, .8250]; Nn = Nn * [-1, 1, 1]          # 오른손과 거울상 → 같은 관절표를 쓴다
    J = {}
    for f, js in JY.items():
        L = []
        for k, (y, z) in enumerate(js):
            yy = y + (.03 if k == 3 else 0); w = .04 if f != 'Thumb' else .05; m = (abs(P[:, 1] - yy) < .025) & (abs(P[:, 2] - z) < w)
            if f == 'Thumb' and k == 0: x = -.10
            else: x = (P[m, 0].min() + P[m, 0].max()) / 2 if m.sum() > 3 else L[-1][0]
            if f != 'Thumb' and k == 0: x = P[m, 0].max() - .10                                 # 손가락 뿌리 관절은 손등(너클) 바로 아래
            L.append(np.array([x, y, z]))
        J[f] = L
    names = ['Hand']; par = [-1]; pos = [np.array([.0, .36, .40])]; W = np.zeros((len(P), 16)); palm = np.ones(len(P))
    F = ['Index', 'Middle', 'Ring', 'Pinky']; dz = np.stack([abs(P[:, 2] - np.interp(-P[:, 1], [-q[1] for q in J[f]], [q[2] for q in J[f]])) for f in F], 1)
    mem = np.exp(-(dz / .034) ** 2 * 1.6); below = ss(-.04, -.13, P[:, 1])[:, None]; hard = (dz == dz.min(1, keepdims=True)).astype(float); mem = mem / (mem.sum(1, keepdims=True) + 1e-9) * (1 - below) + hard * below
    dT = poly(P, J['Thumb']) ; dI = np.minimum(poly(P, [np.array([.02, .36, .33])] + J['Index']), poly(P, [np.array([.0, .36, .42]), J['Middle'][0]])); th = ss(-.035, .035, dI - dT) * ss(.30, .16, P[:, 1])
    th = np.where((P[:, 1] < -.12), (P[:, 2] < .215).astype(float), th)
    for f in ['Thumb'] + F:
        js = J[f]; base = len(names)
        for k in range(3): names.append(f'{f}{k + 1}'); par.append(0 if k == 0 else base + k - 1); pos.append(js[k])
        m = th if f == 'Thumb' else mem[:, F.index(f)] * (1 - th); h = [.07, .045, .035] if f != 'Thumb' else [.10, .05, .04]
        a = []                                                                                  # 마디마다 관절면을 지난 정도(0→1)
        for k in range(3):
            ax = js[k + 1] - js[k]; ax = ax / np.linalg.norm(ax)
            if k: q = js[k] - js[k - 1]; ax = ax + q / np.linalg.norm(q); ax /= np.linalg.norm(ax)
            a.append(ss(-h[k], h[k], (P - js[k]) @ ax))
        a[1] = np.minimum(a[1], a[0]); a[2] = np.minimum(a[2], a[1]); W[:, base] = m * (a[0] - a[1]); W[:, base + 1] = m * (a[1] - a[2]); W[:, base + 2] = m * a[2]
    W[:, 0] = np.clip(1 - W[:, 1:].sum(1), 0, 1)
    top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1); w4 /= w4.sum(1, keepdims=True)
    # 새 축: 손가락 +z, 손등 +y, (오른손 엄지 +x / 왼손 엄지 −x). 원점 = 손목
    sx = -1 if side == 'Right' else 1; T = lambda A: np.stack([A[:, 2] * sx, A[:, 0], -A[:, 1]], 1); o = T(pos[0][None])[0]
    tr = tri2 # 거울을 두 번 뒤집어 원래 감김 방향이 유지된다
    hands.append(dict(side=side, P=((T(P) - o) * K).astype(np.float32), N=T(Nn).astype(np.float32), U=Uv, I=tr.astype(np.uint32), J=top.astype(np.uint16), W=w4.astype(np.float32), names=names, par=par, pos=(T(np.array(pos)) - o) * K,
        tips={f: (T(J[f][3][None])[0] - o) * K for f in J}))
    print(side, len(P), len(tri2), {f: [np.round(q, 3).tolist() for q in J[f]] for f in J} if side == 'Right' else '')
# ---- GLB 쓰기
buf = bytearray(); bv = []; ac = []
def add(a, ct, ty, tgt=None, mm=False):
    while len(buf) % 4: buf.append(0)
    raw = a.tobytes(); bv.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(raw), **({'target': tgt} if tgt else {})}); buf.extend(raw)
    ac.append({'bufferView': len(bv) - 1, 'componentType': ct, 'count': len(a), 'type': ty, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(ac) - 1
nodes = []; skins = []; meshes = []; roots = []
for h in hands:
    s0 = h['side'][0] + '_'; b0 = len(nodes)
    for n, pa, po in zip(h['names'], h['par'], h['pos']): nodes.append({'name': s0 + n, 'translation': (po - (h['pos'][pa] if pa >= 0 else 0)).tolist(), 'children': []})
    for i, pa in enumerate(h['par']):
        if pa >= 0: nodes[b0 + pa]['children'].append(b0 + i)
    for f, t in h['tips'].items(): k = b0 + h['names'].index(f + '3'); nodes.append({'name': s0 + f + 'Tip', 'translation': (t - h['pos'][h['names'].index(f + '3')]).tolist()}); nodes[k]['children'].append(len(nodes) - 1)
    ib = np.tile(np.eye(4, dtype=np.float32), (len(h['names']), 1, 1)); ib[:, 3, :3] = -h['pos']
    skins.append({'joints': list(range(b0, b0 + len(h['names']))), 'inverseBindMatrices': add(ib.reshape(-1, 16), 5126, 'MAT4')})
    meshes.append({'name': h['side'], 'primitives': [{'attributes': {'POSITION': add(h['P'], 5126, 'VEC3', 34962, True), 'NORMAL': add(h['N'], 5126, 'VEC3', 34962), 'TEXCOORD_0': add(h['U'], 5126, 'VEC2', 34962), 'JOINTS_0': add(h['J'], 5123, 'VEC4', 34962), 'WEIGHTS_0': add(h['W'], 5126, 'VEC4', 34962)}, 'indices': add(h['I'].reshape(-1, 1), 5125, 'SCALAR', 34963), 'material': 0}]})
    nodes.append({'name': h['side'] + 'Mesh', 'mesh': len(meshes) - 1, 'skin': len(skins) - 1}); nodes.append({'name': h['side'], 'children': [b0, len(nodes) - 1]}); roots.append(len(nodes) - 1)
for n in nodes:
    if n.get('children') == []: del n['children']
im = j['images'][0]; v = j['bufferViews'][im['bufferView']]
while len(buf) % 4: buf.append(0)
raw = b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; bv.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(raw)}); buf.extend(raw)
while len(buf) % 4: buf.append(0)
g = {'asset': {'version': '2.0', 'extras': j['asset'].get('extras', {})}, 'scene': 0, 'scenes': [{'nodes': roots}], 'nodes': nodes, 'meshes': meshes, 'skins': skins, 'accessors': ac, 'bufferViews': bv, 'buffers': [{'byteLength': len(buf)}],
     'materials': j['materials'], 'textures': j['textures'], 'samplers': j.get('samplers', [{}]), 'images': [{'mimeType': im['mimeType'], 'bufferView': len(bv) - 1}]}
js = json.dumps(g).encode(); js += b' ' * (-len(js) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)); print('OK', out)
