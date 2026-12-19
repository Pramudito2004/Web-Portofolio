#!/bin/sh
# Rebuilds public/models/hangar.glb, props.glb and their light maps. Run from the project root (Git Bash):
#   sh assets-src/hangar/build.sh <workdir> [samples] [size]
# The scanned props come from the git-ignored assets-src/downloads/ (see props.py).
set -e
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 4.0/blender.exe}"
WORK="$1"; SAMPLES="${2:-1500}"; SIZE="${3:-2048}"
"$BLENDER" -b --factory-startup --python assets-src/hangar/build_hangar.py -- "$WORK" "$SAMPLES" "$SIZE" | grep -E "MESH|CULLED|ATLAS|DEVICE|BAKED|EXPORTED|REMOVED|TRIS total|LAMP|SUN|Error|line " || true
"$BLENDER" -b --python assets-src/hangar/encode_light.py -- "$WORK" "$SIZE" | grep -E "LIGHT|Error|line " || true
node assets-src/optimize.mjs "$WORK/hangar.raw.glb" public/models/hangar.glb
node assets-src/optimize.mjs "$WORK/props.raw.glb" public/models/props.glb
node assets-src/hangar/strip_stands.mjs public/models/props.glb     # the Dell bases and leads: DeskStands.jsx draws them
node assets-src/hangar/night_split.mjs public/models/props.glb      # the night light: its own file, loaded on demand
node -e '
const sharp = require("sharp"), [dir, size] = process.argv.slice(1);
// AVIF, because WebP leaves pink and green blocks in the soft light on the walls.
// The open-door maps only fade in at the end, so half the resolution is enough.
// Night: loaded only when the visitor turns the lights down (Hangar.jsx); its door-open map at half size too.
for (const [name, px, quality] of [["light-shut", +size, 62], ["light-open", size / 2, 62], ["light-night", +size, 62], ["light-night-open", size / 2, 62]])
  sharp(`${dir}/${name}.png`).resize(px).avif({ quality, effort: 7, chromaSubsampling: "4:4:4" }).toFile(`public/models/${name}.avif`)
    .then((i) => console.log(name, px, Math.round(i.size / 1024) + " KB"));
// The colour of the props: scanned detail, so it keeps more of its quality.
sharp(`${dir}/props-color.png`).avif({ quality: 58, effort: 7, chromaSubsampling: "4:4:4" }).toFile("public/models/props-color.avif")
  .then((i) => console.log("props-color", Math.round(i.size / 1024) + " KB"));
' "$WORK" "$SIZE"
