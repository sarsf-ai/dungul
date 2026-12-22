#!/bin/bash
# 모바일/웹용 가벼운 번들(docs/)을 만든다. 사용: tools/make_docs.sh  (gltf-transform 필요: npm i @gltf-transform/cli sharp)
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; GT="${GT:-/tmp/gt}"; OUT="$ROOT/docs"
rm -rf "$OUT"; mkdir -p "$OUT/models"
cp "$ROOT/index.html" "$OUT/"; cp -r "$ROOT/vendor" "$ROOT/fx" "$ROOT/sfx" "$OUT/"; touch "$OUT/.nojekyll"
for f in demon_hand detective_rigged outlaw revolver skull monolith elf merchant_a merchant_b; do
  (cd "$GT" && npx gltf-transform resize "$ROOT/models/$f.glb" "/tmp/_$f.glb" --width 1024 --height 1024 && npx gltf-transform webp "/tmp/_$f.glb" "/tmp/_w$f.glb" --quality 80 && npx gltf-transform quantize "/tmp/_w$f.glb" "$OUT/models/$f.glb")
done
cp "$ROOT/models/gunslinger.glb" "$ROOT/models/civilian.glb" "$ROOT/models/cigarette.glb" "$ROOT/models/bottles.glb" "$ROOT/models/knight.glb" "$ROOT/models/hand_landmarker.task" "$OUT/models/"
du -sh "$OUT"
