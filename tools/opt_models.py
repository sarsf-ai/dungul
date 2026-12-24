# 모델 파일 다이어트 (그림의 화소는 그대로): PNG를 무손실 WebP로 바꿔 담고, 아무도 가리키지 않는 데이터를 버린다
#   python3 tools/opt_models.py <들어갈.glb> <나올.glb> [최대 그림 크기]
import json, struct, io, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
def read(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20+n]), b[28+n:]
def write(p, j, views):
    out = bytearray(); j['bufferViews'] = []
    for v, d in views:
        while len(out) % 4: out.append(0)
        v = dict(v); v['buffer'] = 0; v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d; j['bufferViews'].append(v)
    while len(out) % 4: out.append(0)
    j['buffers'] = [{'byteLength': len(out)}]; s = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); s += b' ' * (-len(s) % 4)
    open(p, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(s) + len(out)) + struct.pack('<II', len(s), 0x4E4F534A) + s + struct.pack('<II', len(out), 0x004E4942) + bytes(out))
def webp(d, cap=0):
    m = Image.open(io.BytesIO(d)); f = m.format
    if m.mode not in ('RGB', 'RGBA', 'L', 'P', 'LA') or (f != 'PNG' and not cap): return None
    q = m.convert('RGBA' if m.mode in ('RGBA', 'LA') or 'transparency' in m.info else 'RGB')
    if cap and max(q.size) > cap: q = q.resize((q.size[0] * cap // max(q.size), q.size[1] * cap // max(q.size)), Image.LANCZOS)
    o = io.BytesIO(); q.save(o, 'WEBP', lossless=True, exact=True, quality=70, method=4); o = o.getvalue()
    if not (cap and max(m.size) > cap): assert Image.open(io.BytesIO(o)).convert(q.mode).tobytes() == q.tobytes()
    return o if len(o) < len(d) else None
def run(a, b, cap=0):
    j, B = read(a); V = j['bufferViews']; data = [B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in V]; w = set()
    for k, i in enumerate(j.get('images', [])):
        r = webp(data[i['bufferView']], cap)
        if r: data[i['bufferView']] = r; i['mimeType'] = 'image/webp'; w.add(k)
    for t in j.get('textures', []):
        if t.get('source') in w: t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t.pop('source')}
    if w:
        for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, [])) | {'EXT_texture_webp'})
    write(b, j, list(zip(V, data)))
if __name__ == '__main__': run(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0)
