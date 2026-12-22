"""정적(뼈대 없는) 도적 갑옷 모델 → 모델 비율에서 관절을 측정해 전용 뼈대(믹사모 이름)를 만들고 스키닝한다.
사용: python make_thief.py <thief_armor.glb> <출력.glb> <skinweights 실행파일>
앞(코/발끝)이 -Y 를 보도록 돌리고 키 1.88m 로 맞춘다. 망토는 다리 뼈에 끌려가지 않게 몸통(Hips)까지만 영향.
"""
import sys, subprocess, struct, tempfile, os, bpy, numpy as np
SRC, OUT, SW = sys.argv[-3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in objs:
    mw = o.matrix_world.copy(); o.parent = None; o.data.transform(mw); o.matrix_world.identity()
mat = lambda o: o.data.materials[0].name
P = lambda o: np.array([x.co[:] for x in o.data.vertices])
by = {mat(o): o for o in objs}
boots = P(by['Boots']); toe_dir = 1 if boots[:, 1].max() - np.median(boots[:, 1]) > np.median(boots[:, 1]) - boots[:, 1].min() else -1
allv = np.concatenate([P(o) for o in objs]); H0 = allv[:, 2].max() - allv[:, 2].min(); sc = 1.88 / H0
cx0 = (P(by['Jacket'])[:, 0].min() + P(by['Jacket'])[:, 0].max()) / 2; cy0 = np.median(P(by['Jacket'])[:, 1]); z0 = allv[:, 2].min()
def T(v):
    v = (v - np.array([cx0, cy0, z0])) * sc
    if toe_dir > 0: v[:, 0] *= -1; v[:, 1] *= -1          # 앞을 -Y 로
    return v
for o in objs:
    for x, p in zip(o.data.vertices, T(P(o))): x.co = p.tolist()
    o.data.update()
G = {k: P(o) for k, o in by.items()}
head = G['Araphatka']; zt = head[:, 2].max(); zFoot = G['Boots'][:, 2].min()
# 관절 위치: 사람이 직접 찍어 준 실제 관절(어깨·팔꿈치·손목·골반·무릎·머리) 기준, 키 1.88m 정면도에서 읽은 값 (x = 중심에서 좌우 거리, z = 높이)
J = dict(shoulder=(.19, 1.56), elbow=(.38, 1.37), wrist=(.60, 1.20), handtip=(.69, 1.13), hip=(.12, .95), knee=(.16, .63), neck=1.62, headtop=zt)
B = {}
def bone(n, a, b, r): B[n] = (tuple(a), tuple(b), r)
zHip = J['hip'][1]; zSh = J['shoulder'][1]
bone('Hips', (0, 0, zHip), (0, 0, zHip + (zSh - zHip) * .25), .2); bone('Spine', (0, 0, zHip + (zSh - zHip) * .25), (0, 0, zHip + (zSh - zHip) * .5), .2)
bone('Spine1', (0, 0, zHip + (zSh - zHip) * .5), (0, 0, zHip + (zSh - zHip) * .75), .2); bone('Spine2', (0, 0, zHip + (zSh - zHip) * .75), (0, 0, zSh), .2)
bone('Neck', (0, 0, zSh), (0, 0, J['neck']), .07); bone('Head', (0, 0, J['neck']), (0, 0, J['headtop']), .13)
for sd, nm in ((1, 'Left'), (-1, 'Right')):
    sh = (sd * J['shoulder'][0], 0, J['shoulder'][1]); el = (sd * J['elbow'][0], -.03, J['elbow'][1]); wr = (sd * J['wrist'][0], -.04, J['wrist'][1]); tip = (sd * J['handtip'][0], -.05, J['handtip'][1])
    bone(nm + 'Arm', sh, el, .08); bone(nm + 'ForeArm', el, wr, .07); bone(nm + 'Hand', wr, tip, .07)
    bt = G['Boots']; sb = bt[(bt[:, 0] * sd) > 0]; fx = sb[:, 0].mean(); toe = (fx, sb[:, 1].min(), zFoot + .06); an = (fx, sb[:, 1].mean(), zFoot + .16)
    hip = (sd * J['hip'][0], 0, J['hip'][1]); kn = (sd * J['knee'][0], -.02, J['knee'][1])
    bone(nm + 'UpLeg', hip, kn, .13); bone(nm + 'Leg', kn, an, .1); bone(nm + 'Foot', an, toe, .09)
start = {}; acc = 0
for o in objs: start[mat(o)] = (acc, acc + len(o.data.vertices)); acc += len(o.data.vertices)
for o in bpy.data.objects: o.select_set(False)
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active; obj.name = 'Body'; me = obj.data; co = P(obj).astype(np.float32); n = len(co)
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0)); rig = bpy.context.object; rig.name = 'Armature'
eb = rig.data.edit_bones
for b in list(eb): eb.remove(b)
names = list(B.keys()); ebs = {}
for k in names: a, b, r = B[k]; e = eb.new(k); e.head = a; e.tail = b; ebs[k] = e
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in ('Left', 'Right'): PARENT.update({s + 'Arm': 'Spine2', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg'})
for k, p in PARENT.items(): ebs[k].parent = ebs[p]
bpy.ops.object.mode_set(mode='OBJECT')
tmp = tempfile.mkdtemp(); fi, fo = os.path.join(tmp, 'in.bin'), os.path.join(tmp, 'out.bin')
with open(fi, 'wb') as f:
    f.write(struct.pack('ii', n, len(names))); f.write(co.tobytes()); f.write(np.array([[*B[k][0], *B[k][1], B[k][2]] for k in names], dtype=np.float32).tobytes())
subprocess.check_call([SW, fi, fo, '3'])
raw = open(fo, 'rb').read(); idx = np.frombuffer(raw[:n * 16], dtype=np.int32).reshape(n, 4).copy(); w = np.frombuffer(raw[n * 16:], dtype=np.float32).reshape(n, 4).copy()
legs = [names.index(k) for k in names if 'Leg' in k or 'Foot' in k]; hips = names.index('Hips')
a, b = start['Cloack']
for i in range(a, b):                                   # 망토: 다리 뼈 영향을 Hips 로 돌린다
    for j in range(4):
        if idx[i, j] in legs: idx[i, j] = hips
for bi, k in enumerate(names):
    vg = obj.vertex_groups.new(name=k)
    for j in range(4):
        sel = np.where((idx[:, j] == bi) & (w[:, j] > 0))[0]
        for wv in np.unique(np.round(w[sel, j], 2)):
            m = sel[np.round(w[sel, j], 2) == wv]; vg.add(m.tolist(), float(wv), 'ADD')
obj.parent = rig; mod = obj.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
for o in bpy.data.objects: o.select_set(False)
obj.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=False, export_yup=True, use_selection=True)
print('EXPORTED', OUT, n, 'toe_dir', toe_dir, {k: (np.round(v[0], 2).tolist(), np.round(v[1], 2).tolist()) for k, v in B.items() if k in ('LeftHand', 'LeftFoot', 'Head', 'LeftArm')})
