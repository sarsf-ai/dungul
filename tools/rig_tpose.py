"""T자세 사람 모델(GLB)에 뼈대를 심는다. Blender 없이 numpy 만 쓴다. 원본 메쉬·텍스처는 한 바이트도 건드리지 않고 뒤에 뼈·가중치만 덧붙인다.
사용: python -I rig_tpose.py <debtor|keeper> 입력.glb 출력.glb
모든 뼈의 기본 회전은 0 이라, 게임에서 '사람 기준 회전'을 그대로 넣을 수 있다. 앞 = +z, 위 = +y, 사람의 왼쪽 = +x
"""
import sys, json, struct, io, numpy as np
from PIL import Image
kind, src, dst = sys.argv[1:4]
raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); BIN = raw[28 + n:28 + n + struct.unpack('<I', raw[20 + n:24 + n])[0]]
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(BIN, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
pr = J['meshes'][0]['primitives'][0]; P = acc(pr['attributes']['POSITION']).astype(float); UV = acc(pr['attributes']['TEXCOORD_0']); I = acc(pr['indices']).ravel().astype(int)
key, W = np.unique(np.round(P, 4), axis=0, return_inverse=True); W = W.ravel(); V = np.zeros((len(key), 3)); V[W] = P; N = len(V)      # 이음매에서 갈라진 점을 하나로
def cz(y0, y1, x=.16): m = (V[:, 1] > y0) & (V[:, 1] < y1) & (np.abs(V[:, 0]) < x); q = V[m, 2]; return float((q.min() + q.max()) / 2)
C = dict(debtor=dict(sh=(.185, .535), el=.46, wr=.74, tip=.94, hip=(.095, -.01), kn=-.38, an=-.73, neck=.64, head=.70, top=.9, sp=(.10, .24, .40)),
         keeper=dict(sh=(.20, .465), el=.46, wr=.70, tip=.94, hip=(.115, -.03), kn=-.37, an=-.82, neck=.56, head=.63, top=.95, sp=(.10, .22, .36)))[kind]
red = np.zeros(N, bool)
if kind == 'keeper':
    im = J['images'][J['textures'][J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = J['bufferViews'][im['bufferView']]
    T = np.asarray(Image.open(io.BytesIO(BIN[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB').resize((1024, 1024), Image.BOX)).astype(float)
    uv = np.clip((UV % 1) * 1023, 0, 1023).astype(int); col = T[uv[:, 1], uv[:, 0]]; r = (col[:, 0] > 1.75 * col[:, 1] + 8) & (col[:, 0] > 45); cnt = np.zeros(N); tot = np.zeros(N); np.add.at(cnt, W, r); np.add.at(tot, W, 1); red = cnt / tot >= .5
zt = cz(.1, .4, .1) if kind == 'debtor' else float(V[(~red) & (np.abs(V[:, 0]) < .12) & (V[:, 1] > .1) & (V[:, 1] < .4), 2].mean())
def limb(x, y, r=.06): m = (np.abs(np.abs(V[:, 0]) - x) < r) & (np.abs(V[:, 1] - y) < r) & ~red; q = V[m]; return float(q[:, 2].mean()) if len(q) else zt
sx, sy = C['sh']; hx, hy = C['hip']; zk = limb(hx + .02, C['kn']); za = limb(hx + .02, C['an'], .05); zh = zt
B = {'Hips': ((0, hy + .04, zh), None), 'Spine': ((0, C['sp'][0], zt), 'Hips'), 'Spine1': ((0, C['sp'][1], zt), 'Spine'), 'Spine2': ((0, C['sp'][2], zt), 'Spine1'), 'Neck': ((0, C['neck'], zt), 'Spine2'), 'Head': ((0, C['head'], zt + .01), 'Neck')}
for S, s in (('Left', 1), ('Right', -1)):
    ya = lambda x: float(np.median(V[(np.abs(V[:, 0] * s - x) < .05) & (V[:, 1] > .2) & ~red & (np.abs(V[:, 1] - sy) < .1), 1])); zA = lambda x: float(np.median(V[(np.abs(V[:, 0] * s - x) < .05) & ~red & (np.abs(V[:, 1] - sy) < .1), 2]))
    B[S + 'Arm'] = ((s * sx, sy, zt), 'Spine2'); B[S + 'ForeArm'] = ((s * C['el'], ya(C['el']), zA(C['el'])), S + 'Arm'); B[S + 'Hand'] = ((s * C['wr'], ya(C['wr']), zA(C['wr'])), S + 'ForeArm')
    B[S + 'UpLeg'] = ((s * hx, hy, zh), 'Hips'); B[S + 'Leg'] = ((s * (hx + .02), C['kn'], zk), S + 'UpLeg'); B[S + 'Foot'] = ((s * (hx + .03), C['an'], za), S + 'Leg')
if kind == 'keeper': B['Cape1'] = ((0, .50, -.04), 'Spine2'); B['Cape2'] = ((0, .10, -.10), 'Cape1'); B['Cape3'] = ((0, -.28, -.18), 'Cape2')
names = list(B); ix = {k: i for i, k in enumerate(names)}; H = np.array([B[k][0] for k in names])
tail = {'Head': (0, C['top'], zt), 'LeftHand': (C['tip'], sy, B['LeftHand'][0][2]), 'RightHand': (-C['tip'], sy, B['RightHand'][0][2]), 'LeftFoot': (hx + .04, V[:, 1].min() + .04, za + .16), 'RightFoot': (-hx - .04, V[:, 1].min() + .04, za + .16), 'Spine2': (0, C['neck'], zt), 'Cape3': (0, -.72, -.24)}
child = {'Hips': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Neck': 'Head', 'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'RightArm': 'RightForeArm', 'RightForeArm': 'RightHand', 'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'RightUpLeg': 'RightLeg', 'RightLeg': 'RightFoot', 'Cape1': 'Cape2', 'Cape2': 'Cape3'}
def dseg(p, a, b): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((p - a) @ d) / (d @ d + 1e-9), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1)
x, y, z = V.T; ax = np.abs(x); w = np.zeros((N, len(names)))
def put(m, a, b=None, k=None):
    if b is None: w[m, ix[a]] = 1
    else: k = np.clip(k, 0, 1); k = k * k * (3 - 2 * k); w[m, ix[a]] = (1 - k)[m]; w[m, ix[b]] = k[m]
ss = lambda v, a, b: (v - a) / (b - a)
# 몸통: 높이로 나눈다
for a, b, h, r in (('Hips', 'Spine', C['sp'][0], .06), ('Spine', 'Spine1', C['sp'][1], .06), ('Spine1', 'Spine2', C['sp'][2], .06), ('Spine2', 'Neck', C['neck'], .025), ('Neck', 'Head', C['head'], .025)):
    m = y >= h - r; w[m] = 0; put(m, a, b, ss(y, h - r, h + r))
m = y < C['sp'][0] - .06; w[m] = 0; w[m, 0] = 1
cape = red & (z < zt - .05) if kind == 'keeper' else np.zeros(N, bool)
if kind == 'keeper': cape |= red & (ax > .15) & (y < .42); cape &= x > -.55; red &= x > -.55; tab = red & ~cape & (y < .16)
for S, s in (('Left', 1), ('Right', -1)):
    X = x * s
    m = (X > sx - .06) & (y > sy - .17) & (y < sy + .2) & ~cape & (np.abs(y - sy) < .10 + np.clip((X - sx) * .8, 0, .25)) & (y > .22) if kind == 'debtor' else (X > sx - .07) & (y > sy - .15) & ~cape
    if kind == 'keeper' and s < 0: m |= X > .50      # 오른손의 대검
    old = w[m].copy(); w[m] = 0; put(m, S + 'Arm', S + 'ForeArm', ss(X, C['el'] - .05, C['el'] + .05)); q = m & (X > C['el'] + .06); w[q] = 0; put(q, S + 'ForeArm', S + 'Hand', ss(X, C['wr'] - .03, C['wr'] + .03))
    if kind == 'keeper' and s < 0: q = m & (X > .50) & (np.abs(y - sy) > .085); w[q] = 0; put(q, S + 'Hand')
    k = np.clip(ss(X[m], sx - .06, sx + .05), 0, 1)[:, None]; k = k * k * (3 - 2 * k); w[m] = w[m] * k + old * (1 - k) if kind == 'debtor' or s > 0 else np.where(X[m][:, None] > .4, w[m], w[m] * k + old * (1 - k))
    m = (y < hy + .05) & (X > -.012) & ~cape
    if kind == 'keeper': m &= ~tab & (X < .5)
    w[m] = 0; put(m, 'Hips', S + 'UpLeg', ss(-y, -(hy + .05), -(hy - .07))); q = m & (y < C['kn'] + .055); w[q] = 0; put(q, S + 'UpLeg', S + 'Leg', ss(-y, -(C['kn'] + .055), -(C['kn'] - .055))); q = m & (y < C['an'] + .03); w[q] = 0; put(q, S + 'Leg', S + 'Foot', ss(-y, -(C['an'] + .03), -(C['an'] - .03)))
if kind == 'keeper':
    w[cape] = 0; m = cape; put(m, 'Spine2', 'Cape1', ss(-y, -.50, -.38)); q = m & (y < .20); w[q] = 0; put(q, 'Cape1', 'Cape2', ss(-y, -.20, .02)); q = m & (y < -.16); w[q] = 0; put(q, 'Cape2', 'Cape3', ss(-y, .16, .40)); w[tab] = 0; w[tab, 0] = 1
# 메쉬를 따라 가중치를 번지게 해서 경계가 접히지 않게 한다
E = W[I].reshape(-1, 3); e = np.concatenate([E[:, [0, 1]], E[:, [1, 2]], E[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]; dg = np.zeros(N); np.add.at(dg, e.ravel(), 1); rigid = (x < -.60) & (kind == 'keeper')
for it in range(3 if kind == 'debtor' else 4):
    a = np.zeros_like(w); np.add.at(a, e[:, 0], w[e[:, 1]]); np.add.at(a, e[:, 1], w[e[:, 0]]); nw = w * .55 + .45 * a / np.maximum(dg, 1)[:, None]; nw[rigid] = w[rigid]; w = nw
o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww[ww < .02] = 0; ww /= ww.sum(1, keepdims=True); o[ww == 0] = 0
buf = bytearray(BIN)
def add(arr, ct, ty, tgt=None):
    while len(buf) % 4: buf.append(0)
    v = dict(buffer=0, byteOffset=len(buf), byteLength=arr.nbytes); buf.extend(arr.tobytes()); J['bufferViews'].append(v); J['accessors'].append(dict(bufferView=len(J['bufferViews']) - 1, componentType=ct, count=len(arr), type=ty)); return len(J['accessors']) - 1
pr['attributes']['JOINTS_0'] = add(o[W].astype('u1'), 5121, 'VEC4'); pr['attributes']['WEIGHTS_0'] = add(ww[W].astype('<f4'), 5126, 'VEC4')
ibm = np.tile(np.eye(4), (len(names), 1, 1)); ibm[:, 3, :3] = -H; i = add(ibm.reshape(-1, 16).astype('<f4'), 5126, 'MAT4')
nodes = [{'mesh': 0, 'skin': 0, 'name': 'Body'}] + [{'name': k, 'translation': [float(t) for t in (H[ix[k]] - (H[ix[B[k][1]]] if B[k][1] else 0))]} for k in names]
for k in names:
    if B[k][1]: nodes[ix[B[k][1]] + 1].setdefault('children', []).append(ix[k] + 1)
nodes.append({'name': 'Armature', 'children': [0, 1]}); J['nodes'] = nodes; J['scenes'] = [{'nodes': [len(nodes) - 1]}]; J['scene'] = 0; J['skins'] = [{'joints': list(range(1, len(names) + 1)), 'inverseBindMatrices': i, 'skeleton': 1}]
while len(buf) % 4: buf.append(0)
J['buffers'][0]['byteLength'] = len(buf); js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
print(dst, N, {k: tuple(np.round(B[k][0], 3)) for k in names}, 'cape', int(cape.sum()))
