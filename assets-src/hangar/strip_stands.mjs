// Takes the Dell monitors' stands out of props.glb: the base plate, its feet, the loose bits left
// on it by the decimation (the white specks), the lead (flattened into a broken ribbon) and the
// column with its cap and hinge (reduced to one thin sheet, so the screen seemed to float). Only
// the monitor stays. DeskStands.jsx draws a clean stand and a round lead in their place, on the
// same footprint, so the baked shade still fits.
//
//   node assets-src/hangar/strip_stands.mjs public/models/props.glb   (build.sh runs it after optimize)
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compactPrimitive } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const file = process.argv[2] || "public/models/props.glb";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(file);
const node = doc.getRoot().listNodes().find((n) => n.getName() === "Props" && n.getMesh());
const [tx, ty, tz] = node.getTranslation(), [sx, sy, sz] = node.getScale();
const prim = node.getMesh().listPrimitives()[0];
const pos = prim.getAttribute("POSITION"), idx = prim.getIndices();
const at = (i) => { const v = pos.getElement(i, []); return [v[0] * sx + tx, v[1] * sy + ty, v[2] * sz + tz]; };

// Pieces are triangles joined through shared corners (by position, so split seams still join).
const key = (i) => at(i).map((v) => Math.round(v * 2000)).join(",");
const up = new Map();
const root = (a) => { while (up.get(a) !== a) { up.set(a, up.get(up.get(a))); a = up.get(a); } return a; };
const tris = idx.getCount() / 3;
const keys = [];
for (let t = 0; t < tris; t++) {
  const k = [0, 1, 2].map((j) => key(idx.getScalar(t * 3 + j)));
  keys.push(k);
  k.forEach((a) => up.has(a) || up.set(a, a));
  up.set(root(k[1]), root(k[0]));
  up.set(root(k[2]), root(k[0]));
}
const box = new Map();
for (let t = 0; t < tris; t++) {
  const r = root(keys[t][0]);
  let b = box.get(r);
  if (!b) box.set(r, (b = { tris: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }));
  b.tris++;
  for (let j = 0; j < 3; j++) {
    const p = at(idx.getScalar(t * 3 + j));
    for (let a = 0; a < 3; a++) { b.min[a] = Math.min(b.min[a], p[a]); b.max[a] = Math.max(b.max[a], p[a]); }
  }
}

// A stand part starts on the desk top (y 0.758) under one of the three screens (z 0.9, 0, -0.9),
// behind the keyboards (x < -5.38) and ends below the screen's bottom edge (y < 1.06).
const SCREENS_Z = [0.9, 0, -0.9];
const desk = (b) => b.min[1] > 0.74 && b.min[1] < 0.8 && b.max[1] < 1.06 && b.min[0] > -6 && b.max[0] < -5.38
  && SCREENS_Z.some((z) => Math.abs((b.min[2] + b.max[2]) / 2 - z) < 0.4);
// The column, its cap and the hinge arms: behind the screen's back (f < -0.09 in the screen's own
// frame, as in build_hangar.py), on its middle line (|s| < 0.075), below its top edge.
const SCREENS = [[0.9, -5.48, 105], [0, -5.58, 90], [-0.9, -5.48, 75]];
const column = (b) => b.min[1] > 0.77 && b.max[1] < 1.45 && SCREENS.some(([z, x, yaw]) => {
  const nx = Math.sin((yaw * Math.PI) / 180), nz = Math.cos((yaw * Math.PI) / 180);
  const dx = (b.min[0] + b.max[0]) / 2 - x, dz = (b.min[2] + b.max[2]) / 2 - z;
  const f = dx * nx + dz * nz, s = dx * nz - dz * nx;
  return f < -0.09 && f > -0.28 && Math.abs(s) < 0.075;
});
const stand = (b) => desk(b) || column(b);
const drop = new Set([...box].filter(([, b]) => stand(b)).map(([r]) => r));
const kept = [];
let removed = 0;
for (let t = 0; t < tris; t++) {
  if (drop.has(root(keys[t][0]))) { removed++; continue; }
  for (let j = 0; j < 3; j++) kept.push(idx.getScalar(t * 3 + j));
}
console.log(`stand pieces ${drop.size}, triangles removed ${removed} of ${tris}`);
if (!removed) process.exit(0);
idx.setArray(new (kept.length > 65535 ? Uint32Array : Uint16Array)(kept));
compactPrimitive(prim);
await io.write(file, doc);
