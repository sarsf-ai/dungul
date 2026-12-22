# 악마의 손(정적 모델)에 손가락 뼈를 심는다. 재질·텍스처는 원본 그대로 두고 뼈·가중치만 덧붙인다.
#   python3 tools/make_demon_hand.py <원본.glb> <출력.glb>
# 관절 좌표는 손가락별로 잘라 본 정면·측면도에서 실제 마디 위치를 읽은 값 (x = 손끝 방향, y = 위, z = 엄지 쪽)
import sys, struct, json, numpy as np
src, out = sys.argv[1:3]; d = open(src, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + l]); buf = bytearray(d[28 + l:])
J = {'Thumb': [(-.76, -.72, .70), (-.44, -1.30, .93), (-.356, -1.85, .87), (-.33, -2.17, .77)], 'Index': [(.25, -1.53, .38), (.775, -1.85, .45), (.99, -2.32, .52), (.995, -2.75, .55)],
     'Middle': [(.34, -1.50, .0), (.86, -1.89, .0), (1.11, -2.32, .0), (1.13, -2.79, .0)], 'Ring': [(.28, -1.50, -.33), (.33, -2.14, -.435), (.195, -2.52, -.48), (.08, -2.95, -.49)],
     'Pinky': [(.02, -1.48, -.72), (-.36, -1.84, -.76), (-.585, -2.065, -.77), (-.82, -2.29, -.77)]}
J = {k: np.array(v) for k, v in J.items()}; WR = np.array([-1.0, -.15, 0.])
def local(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
    M[:3, 3] = n.get('translation', [0, 0, 0]); return M
world = {}
def walk(i, M):
    M = M @ local(j['nodes'][i]); world[i] = M
    for c in j['nodes'][i].get('children', []): walk(c, M)
for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.array(np.ndarray((a['count'], 3), np.float32, buf, o, (v.get('byteStride') or 12, 4)), float)
def add(a, ct, ty, mm=False):
    while len(buf) % 4: buf.append(0)
    j['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes}); buf.extend(a.tobytes())
    j['accessors'].append({'bufferView': len(j['bufferViews']) - 1, 'componentType': ct, 'count': len(a), 'type': ty, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if mm else {})}); return len(j['accessors']) - 1
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); un = lambda v: v / np.linalg.norm(v)
def seg(P, a, b): ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
names = ['Hand']; par = [-1]; pos = [WR]
for f in J:
    for k in range(3): par.append(0 if k == 0 else len(names) - 1); names.append(f'{f}{k + 1}'); pos.append(J[f][k])
pos = np.array(pos)
def weights(P):
    W = np.zeros((len(P), 16)); D = np.stack([np.min([seg(P, J[f][k], J[f][k + 1]) for k in range(3)], 0) for f in J], 1); near = D.argmin(1)
    for i, f in enumerate(J):
        q = J[f]; rad = (.36, .50) if f == 'Thumb' else (.26, .36); m = (near == i) * ss(rad[1], rad[0], D[:, i]); h = [.24, .11, .09] if f == 'Thumb' else [.13, .11, .09]; a = []
        prev = WR if f != 'Thumb' else np.array([-1.0, -.4, .3])
        for k in range(3):
            ax = un(un(q[k + 1] - q[k]) + un(q[k] - (prev if k == 0 else q[k - 1]))); a.append(ss(-h[k], h[k], (P - q[k]) @ ax))
        a[1] = np.minimum(a[0], a[1]); a[2] = np.minimum(a[1], a[2]); b = 1 + i * 3; W[:, b] = m * (a[0] - a[1]); W[:, b + 1] = m * (a[1] - a[2]); W[:, b + 2] = m * a[2]
    W[:, 0] = np.clip(1 - W[:, 1:].sum(1), 0, 1); return W
b0 = len(j['nodes']); meshnodes = []
for n, pa, po in zip(names, par, pos): j['nodes'].append({'name': 'D_' + n, 'translation': (po - (pos[pa] if pa >= 0 else 0)).tolist()})
for i, pa in enumerate(par):
    if pa >= 0: j['nodes'][b0 + pa].setdefault('children', []).append(b0 + i)
for f in J: k = b0 + names.index(f + '3'); j['nodes'].append({'name': 'D_' + f + 'Tip', 'translation': (J[f][3] - J[f][2]).tolist()}); j['nodes'][k].setdefault('children', []).append(len(j['nodes']) - 1)
ib = np.tile(np.eye(4, dtype=np.float32), (len(names), 1, 1)); ib[:, 3, :3] = -pos; j['skins'] = [{'joints': list(range(b0, b0 + len(names))), 'inverseBindMatrices': add(ib.reshape(-1, 16), 5126, 'MAT4')}]
for i, M in list(world.items()):
    n = j['nodes'][i]
    if 'mesh' not in n: continue
    ms = j['meshes'][n.pop('mesh')]
    for p in ms['primitives']:
        A = p['attributes']; P = acc(A['POSITION']) @ M[:3, :3].T + M[:3, 3]; N = acc(A['NORMAL']) @ np.linalg.inv(M[:3, :3]); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        skin = j['materials'][p['material']]['name'] == 'skin'; W = weights(P) if skin else np.eye(16)[np.zeros(len(P), int)]
        t = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, t, 1); w /= w.sum(1, keepdims=True); A.pop('TANGENT', None)
        A.update(POSITION=add(P.astype(np.float32), 5126, 'VEC3', True), NORMAL=add(N.astype(np.float32), 5126, 'VEC3'), JOINTS_0=add(t.astype(np.uint16), 5123, 'VEC4'), WEIGHTS_0=add(w.astype(np.float32), 5126, 'VEC4'))
    j['nodes'].append({'name': 'DM_' + ms['name'], 'mesh': j['meshes'].index(ms), 'skin': 0}); meshnodes.append(len(j['nodes']) - 1)
j['nodes'].append({'name': 'DemonHand', 'children': [b0] + meshnodes}); j['scenes'] = [{'nodes': [len(j['nodes']) - 1]}]; j['scene'] = 0
while len(buf) % 4: buf.append(0)
j['buffers'][0]['byteLength'] = len(buf); js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)); print('OK')
