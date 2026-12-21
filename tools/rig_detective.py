"""Blender(bpy) — T자세 형사 GLB에 뼈대 + 부드러운 가중치(어깨/팔꿈치)를 넣어 리깅된 GLB로 내보낸다.
사용: python rig_detective.py <입력.glb> <출력.glb>
뼈: Body(루트) · UpperArm_R/L · LowerArm_R/L   (캐릭터의 오른팔 = 모델 -x)
"""
import sys, bpy, numpy as np

src, dst = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
obj = next(o for o in sc.objects if o.type == 'MESH')
for o in sc.objects: o.select_set(False)
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(sc.objects):
    if o.type == 'EMPTY': bpy.data.objects.remove(o, do_unlink=True)

me = obj.data; n = len(me.vertices)
co = np.empty(n * 3, dtype=np.float32); me.vertices.foreach_get('co', co); co = co.reshape(n, 3)
x, z = co[:, 0], co[:, 2]            # x: 좌우, z: 높이 (Blender Z-up)
print('verts', n, 'bbox', co.min(0), co.max(0))

# ---- 뼈대 ----
SH, EL, HD, ZH = 0.21, 0.48, 0.74, 0.56          # 어깨/팔꿈치/손끝 x, 팔 높이 z
bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
rig = bpy.context.object; rig.name = 'Rig'; arm = rig.data; arm.name = 'RigData'
eb = arm.edit_bones
for b in list(eb): eb.remove(b)
def bone(name, head, tail, parent=None):
    b = eb.new(name); b.head = head; b.tail = tail
    if parent: b.parent = parent
    return b
body = bone('Body', (0, 0, -0.30), (0, 0, 0.60))
for s, sg in (('R', -1), ('L', 1)):
    up = bone(f'UpperArm_{s}', (sg * SH, 0, ZH), (sg * EL, 0, ZH), body)
    bone(f'LowerArm_{s}', (sg * EL, 0, ZH), (sg * HD, 0, ZH), up)
bpy.ops.object.mode_set(mode='OBJECT')

# ---- 가중치 (어깨·팔꿈치를 부드럽게 블렌딩: 이음새/구멍 없음) ----
def ss(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
ax = np.abs(x)
w_arm = ss(0.13, 0.27, ax) * ss(0.22, 0.36, z) * (1 - ss(0.66, 0.72, z))
w_low = w_arm * ss(0.40, 0.54, ax)
Q = 32
q_arm = np.rint(w_arm * Q).astype(int); q_low = np.rint(w_low * Q).astype(int)
q_up = np.maximum(q_arm - q_low, 0); q_body = Q - q_up - q_low
right = x < 0
groups = {'Body': q_body}
for s, mask in (('R', right), ('L', ~right)):
    groups[f'UpperArm_{s}'] = np.where(mask, q_up, 0)
    groups[f'LowerArm_{s}'] = np.where(mask, q_low, 0)
for name, q in groups.items():
    vg = obj.vertex_groups.new(name=name)
    for lv in np.unique(q):
        if lv <= 0: continue
        vg.add(np.where(q == lv)[0].tolist(), float(lv) / Q, 'REPLACE')
obj.parent = rig
mod = obj.modifiers.new('Armature', 'ARMATURE'); mod.object = rig

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_skins=True, export_animations=False,
                          export_yup=True, export_image_format='AUTO', use_selection=False)
print('EXPORTED', dst)
