"""MakeHuman(CC0) 기본 몸 메쉬(base.obj)로 민간인 모델을 만든다: 믹사모 이름 뼈대 + C++ 스키닝 + 부위별 재질(skin/shirt/pants/boots/hair/eye).
사용: python make_civilian.py <base.obj> <출력.glb> <skinweights 실행파일>
"""
import sys, subprocess, struct, tempfile, os, bpy, numpy as np
src, dst, SW = sys.argv[-3], sys.argv[-2], sys.argv[-1]
V = []; faces = []; cur = None; KEEP = ('body', 'helper-l-eye', 'helper-r-eye')
for l in open(src):
    if l.startswith('v '): V.append(list(map(float, l.split()[1:4])))
    elif l.startswith('g '): cur = l.split()[1]
    elif l.startswith('f ') and cur in KEEP: faces.append((cur, [int(t.split('/')[0]) - 1 for t in l.split()[1:]]))
V = np.array(V)
used = sorted({i for _, f in faces for i in f}); remap = {o: n for n, o in enumerate(used)}
P = V[used]; S = 1.74 / (P[:, 1].max() - P[:, 1].min()) ; y0 = P[:, 1].min()
co = np.stack([P[:, 0] * S, -P[:, 2] * S, (P[:, 1] - y0) * S], 1).astype(np.float32)   # Blender: Z-up, 앞=-Y
def pt(x, y, z): return ((x) * S, -z * S, (y - y0) * S)
B = {}
def bone(n, a, b, r): B[n] = (pt(*a), pt(*b), r * S)
bone('Hips', (0, .7, .1), (0, 1.6, .1), 2.2); bone('Spine', (0, 1.6, .1), (0, 2.8, .1), 2.0); bone('Spine1', (0, 2.8, .1), (0, 4.3, .1), 2.2); bone('Spine2', (0, 4.3, .1), (0, 5.6, .1), 2.2)
bone('Neck', (0, 5.6, .1), (0, 6.8, .12), .8); bone('Head', (0, 6.8, .12), (0, 8.4, .1), 1.5)
for sd, k in ((1, 'Left'), (-1, 'Right')):
    bone(k + 'Arm', (sd * 1.7, 5.25, .15), (sd * 3.2, 3.4, .2), 1.0); bone(k + 'ForeArm', (sd * 3.2, 3.4, .2), (sd * 4.4, 2.35, 1.8), .8); bone(k + 'Hand', (sd * 4.4, 2.35, 1.8), (sd * 4.8, 1.3, 3.0), .8)
    bone(k + 'UpLeg', (sd * 1.0, .5, .15), (sd * 1.5, -3.7, .25), 1.3); bone(k + 'Leg', (sd * 1.5, -3.7, .25), (sd * 1.8, -7.4, .1), 1.0); bone(k + 'Foot', (sd * 1.8, -7.4, .1), (sd * 1.8, -8.2, 2.0), .9)
PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in ('Left', 'Right'): PARENT.update({s + 'Arm': 'Spine2', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg'})
bpy.ops.wm.read_factory_settings(use_empty=True)
me = bpy.data.meshes.new('Body'); me.from_pydata(co.tolist(), [], [[remap[i] for i in f] for _, f in faces]); me.update()
obj = bpy.data.objects.new('Body', me); bpy.context.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
for p in me.polygons: p.use_smooth = True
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
# 부위별 재질: 가장 영향이 큰 뼈 기준
dom = [names[idx[i, int(np.argmax(w[i]))]] for i in range(n)]; hz = co[:, 2]; ZN = pt(0, 5.75, 0)[2]   # 목 아래부터만 셔츠
def region(i):
    d = dom[i]
    if d in ('Spine', 'Spine1', 'Spine2', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'): return 'shirt' if hz[i] < ZN else 'skin'
    if d in ('LeftLeg', 'RightLeg') and hz[i] < .42: return 'boots'
    if d in ('Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'): return 'pants'
    if d in ('LeftFoot', 'RightFoot'): return 'boots'
    return 'skin'
MATS = ['skin', 'shirt', 'pants', 'boots', 'hair', 'eye']
COL = {'skin': (.85, .62, .48), 'shirt': (.5, .4, .32), 'pants': (.2, .2, .24), 'boots': (.1, .07, .05), 'hair': (.1, .07, .05), 'eye': (.03, .02, .02)}
for m in MATS:
    mt = bpy.data.materials.new(m); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*COL[m], 1); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .85; me.materials.append(mt)
for p, (g, f) in zip(me.polygons, faces):
    if g == 'helper-hair': p.material_index = 4
    elif g.startswith('helper-') : p.material_index = 5
    else:
        r = [region(remap[i]) for i in f]; p.material_index = MATS.index(max(set(r), key=r.count))
# 옷: 셔츠/바지/부츠 면을 법선 방향으로 살짝 부풀린 겉껍질로 복제 → 맨몸 위에 옷을 입은 것처럼 보인다 (아래 몸은 피부색)
import bmesh
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table(); bm.normal_update()
OFF = {1: .016, 2: .013, 3: .022}
cloth = [f for f in bm.faces if f.material_index in OFF]
vmat = {}
for f in cloth:
    for v in f.verts: vmat.setdefault(v.index, f.material_index)
res = bmesh.ops.duplicate(bm, geom=cloth); vm = res['vert_map']
for v, nv in vm.items():
    if isinstance(v, bmesh.types.BMVert) and v.index in vmat: nv.co = v.co + v.normal * OFF[vmat[v.index]]
for f in cloth: f.material_index = 0
bm.to_mesh(me); bm.free(); me.update()
obj.parent = rig; mod = obj.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_skins=True, export_animations=False, export_yup=True, export_image_format='AUTO', use_selection=False)
print('EXPORTED', dst, n)
