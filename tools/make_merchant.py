"""정적(뼈대 없는) 상인 NPC 모델 → 모델 자체의 몸 비율에서 관절 위치를 측정해 전용 뼈대(믹사모 이름)를 새로 만들고 스키닝한다.
사용: python make_merchant.py <상인.glb> <출력접두사> <skinweights 실행파일>   -> 접두사_a.glb, 접두사_b.glb
원본 텍스처/재질 유지, 키 1.74m 로 맞춤. (손·머리 = 스킨 메쉬, 발 = 신발 메쉬 위치로 관절을 잡는다)
"""
import sys, subprocess, struct, tempfile, os, bpy, numpy as np
MER, OUT, SW = sys.argv[-3:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MER)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.data.transform(mw); o.matrix_world.identity()
P = lambda o: np.array([x.co[:] for x in o.data.vertices])
cxs = np.array([P(o)[:, 0].mean() for o in meshes]); srt = np.sort(cxs); g = np.argmax(np.diff(srt)); cut = (srt[g] + srt[g + 1]) / 2
groups = {'a': [o for o, c in zip(meshes, cxs) if c < cut], 'b': [o for o, c in zip(meshes, cxs) if c >= cut]}
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in ('Left', 'Right'): PARENT.update({s + 'Arm': 'Spine2', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg'})
for key, objs in groups.items():
    allv = np.concatenate([P(o) for o in objs]); sc = 1.74 / (allv[:, 2].max() - allv[:, 2].min())
    c0 = np.array([(allv[:, 0].min() + allv[:, 0].max()) / 2, (allv[:, 1].min() + allv[:, 1].max()) / 2, allv[:, 2].min()])
    for o in objs:
        for x in o.data.vertices: x.co = ((np.array(x.co[:]) - c0) * sc).tolist()
    skin = [o for o in objs if 'skin' in o.name][0]; shoes = [o for o in objs if 'shoes' in o.name][0]
    S, Sh = P(skin), P(shoes); head = S[S[:, 2] > 1.2]; hands = S[S[:, 2] <= 1.2]; zt = head[:, 2].max(); zh = head[:, 2].min()
    # 몸 관절 (모델 비율에서 측정)
    zHip = hands[:, 2].mean() * 1.02; zSh = zh - .02; zNeck = zh + .01; shx = .17 * 1.74 / 1.9 * 1.0
    B = {}
    def bone(n, a, b, r): B[n] = (tuple(a), tuple(b), r)
    bone('Hips', (0, 0, zHip), (0, 0, zHip + (zSh - zHip) * .25), .2); bone('Spine', (0, 0, zHip + (zSh - zHip) * .25), (0, 0, zHip + (zSh - zHip) * .5), .2)
    bone('Spine1', (0, 0, zHip + (zSh - zHip) * .5), (0, 0, zHip + (zSh - zHip) * .75), .2); bone('Spine2', (0, 0, zHip + (zSh - zHip) * .75), (0, 0, zSh), .2)
    bone('Neck', (0, 0, zSh), (0, 0, zNeck + .05), .07); bone('Head', (0, 0, zNeck + .05), (0, 0, zt), .13)
    for sd, nm in ((1, 'Left'), (-1, 'Right')):      # 모델 +x 쪽 손 = 캐릭터 기준 한쪽 (좌우는 이름만 다름, 대칭 모델)
        hd = hands[(hands[:, 0] * sd) > 0] if True else None
        hc = hd.mean(0); sh = np.array([sd * shx, 0, zSh - .03]); wr = hc + (sh - hc) / np.linalg.norm(sh - hc) * .06; tip = hc + (hc - sh) / np.linalg.norm(hc - sh) * .09
        el = (sh + wr) / 2 + np.array([0, .01, 0])
        bone(nm + 'Arm', sh, el, .07); bone(nm + 'ForeArm', el, wr, .06); bone(nm + 'Hand', wr, tip, .06)
        sho = Sh[(Sh[:, 0] * sd) > 0]; fx, fy = sho[:, 0].mean(), sho[:, 1].min()
        hip = np.array([sd * .09, 0, zHip - .03]); kn = np.array([(sd * .09 + fx) / 2, 0, (zHip + .09) / 2]); an = np.array([fx, sho[:, 1].mean(), .09]); toe = np.array([fx, fy, .03])
        bone(nm + 'UpLeg', hip, kn, .11); bone(nm + 'Leg', kn, an, .09); bone(nm + 'Foot', an, toe, .08)
    for sd_, nm in ((1, 'Left'), (-1, 'Right')): pass
    for o in bpy.data.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active; obj.name = 'Body_' + key; me = obj.data; co = P(obj).astype(np.float32)
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0)); rig = bpy.context.object; rig.name = 'Armature'
    eb = rig.data.edit_bones
    for b in list(eb): eb.remove(b)
    names = list(B.keys()); ebs = {}
    for k in names: a, b, r = B[k]; e = eb.new(k); e.head = a; e.tail = b; ebs[k] = e
    for k, p in PARENT.items(): ebs[k].parent = ebs[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    n = len(co); tmp = tempfile.mkdtemp(); fi, fo = os.path.join(tmp, 'in.bin'), os.path.join(tmp, 'out.bin')
    with open(fi, 'wb') as f:
        f.write(struct.pack('ii', n, len(names))); f.write(co.tobytes()); f.write(np.array([[*B[k][0], *B[k][1], B[k][2]] for k in names], dtype=np.float32).tobytes())
    subprocess.check_call([SW, fi, fo, '3'])
    raw = open(fo, 'rb').read(); idx = np.frombuffer(raw[:n * 16], dtype=np.int32).reshape(n, 4); w = np.frombuffer(raw[n * 16:], dtype=np.float32).reshape(n, 4)
    for bi, k in enumerate(names):
        vg = obj.vertex_groups.new(name=k)
        for j in range(4):
            sel = np.where((idx[:, j] == bi) & (w[:, j] > 0))[0]
            for wv in np.unique(np.round(w[sel, j], 2)):
                m = sel[np.round(w[sel, j], 2) == wv]; vg.add(m.tolist(), float(wv), 'ADD')
    obj.parent = rig; mod = obj.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
    for o in bpy.data.objects: o.select_set(False)
    obj.select_set(True); rig.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT + '_' + key + '.glb', export_format='GLB', export_skins=True, export_animations=False, export_yup=True, use_selection=True)
    print('EXPORTED', key, n, {k: (np.round(v[0], 2).tolist(), np.round(v[1], 2).tolist()) for k, v in B.items() if k in ('LeftArm', 'LeftHand', 'RightHand', 'LeftFoot', 'Head')})
    bpy.data.objects.remove(obj); bpy.data.objects.remove(rig)
