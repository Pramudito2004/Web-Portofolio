#!/bin/sh
# Rebuilds public/models/quadplane.glb. Run from the project root (Git Bash):
#   sh assets-src/quadplane/build.sh <workdir> [bake size]
set -e
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 4.0/blender.exe}"
WORK="$1"; SIZE="${2:-4096}"
"$BLENDER" -b --factory-startup --python assets-src/quadplane/build_quadplane.py -- "$WORK/model.blend" | grep -E "TOTAL|Error|line " || true
"$BLENDER" -b "$WORK/model.blend" --python assets-src/quadplane/paint_quadplane.py -- "$WORK" "$SIZE" | grep -E "ATLAS|BAKED|EXPORTED|Error|line " || true
node assets-src/optimize.mjs "$WORK/quadplane.raw.glb" public/models/quadplane.glb
