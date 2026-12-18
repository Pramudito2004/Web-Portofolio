#!/bin/sh
# Rebuilds public/models/hangar.glb and its light maps. Run from the project root (Git Bash):
#   sh assets-src/hangar/build.sh <workdir> [samples] [size]
set -e
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 4.0/blender.exe}"
WORK="$1"; SAMPLES="${2:-1500}"; SIZE="${3:-2048}"
"$BLENDER" -b --factory-startup --python assets-src/hangar/build_hangar.py -- "$WORK" "$SAMPLES" "$SIZE" | grep -E "MESH|CULLED|ATLAS|DEVICE|BAKED|EXPORTED|Error|line " || true
"$BLENDER" -b --python assets-src/hangar/encode_light.py -- "$WORK" "$SIZE" | grep -E "LIGHT|Error|line " || true
node assets-src/optimize.mjs "$WORK/hangar.raw.glb" public/models/hangar.glb
node -e '
const sharp = require("sharp"), [dir, size] = process.argv.slice(1);
// AVIF, because WebP leaves pink and green blocks in the soft light on the walls.
// The open-door map only fades in at the end, so half the resolution is enough.
for (const [name, px, quality] of [["light-shut", +size, 62], ["light-open", size / 2, 62]])
  sharp(`${dir}/${name}.png`).resize(px).avif({ quality, effort: 7, chromaSubsampling: "4:4:4" }).toFile(`public/models/${name}.avif`)
    .then((i) => console.log(name, px, Math.round(i.size / 1024) + " KB"));
' "$WORK" "$SIZE"
