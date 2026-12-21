"""Blender(bpy) + C++ 스키닝 — 정지 상태(T/A 자세) 사람 모델 GLB에 믹사모 이름의 뼈대를 넣고 부드러운 가중치를 계산해 내보낸다.
사용: python rig_humanoid.py <outlaw|gunslinger> <입력.glb> <출력.glb> [skinweights 실행파일]
좌표는 Blender(Z-up, 앞쪽=-Y, 캐릭터의 오른쪽=-X) 기준.
"""
import sys, subprocess, struct, tempfile, os, bpy, numpy as np
prof, src, dst = sys.argv[-4], sys.argv[-3], sys.argv[-2]; SW = sys.argv[-1]
def mirror(d):
    out = {}
    for k, (a, b, r) in d.items():
        out[k.replace('Left', 'Right')] = ((-a[0], a[1], a[2]), (-b[0], b[1], b[2]), r)
    return out
def chain(names, pts, radii):
    return {n: (pts[i], pts[i + 1], radii[i]) for i, n in enumerate(names)}
if prof == 'outlaw':
    B = {}
    B.update(chain(['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], [(0, 0, -.05), (0, 0, 0), (0, 0, .2), (0, 0, .4), (0, 0, .55), (0, 0, .62), (0, 0, .95)], [.2, .2, .22, .2, .07, .14]))
    L = {}
    L.update(chain(['LeftArm', 'LeftForeArm', 'LeftHand'], [(.2, 0, .47), (.35, 0, .17), (.35, 0, -.1), (.35, 0, -.25)], [.08, .07, .06]))
    L.update(chain(['LeftUpLeg', 'LeftLeg', 'LeftFoot'], [(.1, 0, -.05), (.1, 0, -.5), (.1, 0, -.86), (.1, -.18, -.93)], [.09, .08, .06]))
    B.update(L); B.update(mirror(L)); DROP = []
    PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'LeftArm': 'Spine2', 'LeftForeArm': 'LeftArm', 'LeftHand': 'LeftForeArm',
              'LeftUpLeg': 'Hips', 'LeftLeg': 'LeftUpLeg', 'LeftFoot': 'LeftLeg'}
else:
    B = {}
    B.update(chain(['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'], [(0, -1.5, 19), (0, -1.5, 21), (0, -2, 26), (0, -2.5, 29.5), (0, -3, 32.5), (0, -3.2, 34.5), (-.5, -3.5, 41.5)], [4, 4.5, 4.5, 4.5, 1.6, 3.2]))
    B.update(chain(['LeftArm', 'LeftForeArm', 'LeftHand'], [(4, -2.5, 32), (8, -1.5, 25), (11, -.5, 18.5), (11.5, -.3, 15.5)], [1.6, 1.4, 1.2]))
    B.update(chain(['RightArm', 'RightForeArm', 'RightHand'], [(-4, -3, 32), (-7.5, -7, 32), (-7.3, -9.8, 38), (-7.3, -10, 41)], [1.6, 1.4, 1.2]))
    B.update(chain(['LeftUpLeg', 'LeftLeg', 'LeftFoot'], [(2.3, -1.5, 19), (4.4, -2, 10.5), (4.7, -2, 4.5), (5, -4.5, 1)], [2.2, 1.8, 1.4]))
    B.update(chain(['RightUpLeg', 'RightLeg', 'RightFoot'], [(-2.3, -1.5, 19), (-2.3, -2, 10.5), (-4.4, -2, 4.5), (-4.8, -4.5, 1)], [2.2, 1.8, 1.4]))
    PARENT = {'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
    for s in ('Left', 'Right'):
        PARENT.update({s + 'Arm': 'Spine2', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg'})

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
meshes = [o for o in sc.objects if o.type == 'MESH']
if prof == 'gunslinger':      # 권총 메쉬는 게임의 리볼버로 대체
    for o in list(meshes):
        if 'revolver' in [m.name for m in o.data.materials if m] or len(o.data.vertices) < 3000: bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in sc.objects if o.type == 'MESH']
for o in sc.objects: o.select_set(False)
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(sc.objects):
    if o.type == 'EMPTY': bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.join(); obj = bpy.context.view_layer.objects.active; obj.name = 'Body'
me = obj.data; n = len(me.vertices); co = np.empty(n * 3, dtype=np.float32); me.vertices.foreach_get('co', co); co = co.reshape(n, 3)
print('verts', n, co.min(0), co.max(0))

bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0)); rig = bpy.context.object; rig.name = 'Armature'
eb = rig.data.edit_bones
for b in list(eb): eb.remove(b)
names = list(B.keys()); ebs = {}
for k in names:
    a, b, r = B[k]; e = eb.new(k); e.head = a; e.tail = b; ebs[k] = e
for k, p in PARENT.items(): ebs[k].parent = ebs[p]
bpy.ops.object.mode_set(mode='OBJECT')

tmp = tempfile.mkdtemp(); fi, fo = os.path.join(tmp, 'in.bin'), os.path.join(tmp, 'out.bin')
with open(fi, 'wb') as f:
    f.write(struct.pack('ii', n, len(names))); f.write(co.tobytes())
    f.write(np.array([[*B[k][0], *B[k][1], B[k][2]] for k in names], dtype=np.float32).tobytes())
subprocess.check_call([SW, fi, fo, '3'])
raw = open(fo, 'rb').read(); idx = np.frombuffer(raw[:n * 16], dtype=np.int32).reshape(n, 4); w = np.frombuffer(raw[n * 16:], dtype=np.float32).reshape(n, 4)
for bi, k in enumerate(names):
    vg = obj.vertex_groups.new(name=k)
    for j in range(4):
        sel = np.where((idx[:, j] == bi) & (w[:, j] > 0))[0]
        if len(sel) == 0: continue
        for wv in np.unique(np.round(w[sel, j], 2)):
            m = sel[np.round(w[sel, j], 2) == wv]; vg.add(m.tolist(), float(wv), 'ADD')
obj.parent = rig; mod = obj.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_skins=True, export_animations=False, export_yup=True, export_image_format='AUTO', use_selection=False)
print('EXPORTED', dst)
