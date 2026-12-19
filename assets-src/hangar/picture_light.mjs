// The award wall's picture light, from "Wall Light" by jeffbas (Sketchfab, CC BY 4.0), downloaded
// as GLB into the git-ignored assets-src/downloads/wall_light.glb. Bakes the node transforms into
// the vertices, names the two parts (Lamp: the brass bracket, arms and hood; Bulb: the strip under
// the hood), drops the materials (Awards.jsx gives its own) and compresses with meshopt.
// Run from the project root: node assets-src/hangar/picture_light.mjs
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { clearNodeTransform, dedup, flatten, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const SRC = "assets-src/downloads/wall_light.glb", OUT = "public/models/picture-light.glb";
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(SRC);
const root = doc.getRoot();
await doc.transform(flatten());
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  clearNodeTransform(node);
  const glow = mesh.listPrimitives().some((p) => /emmisive|emissive/i.test(p.getMaterial()?.getName() ?? "") || /emmisive|emissive/i.test(mesh.getName()));
  node.setName(glow ? "Bulb" : "Lamp");
  mesh.setName(glow ? "Bulb" : "Lamp");
  for (const p of mesh.listPrimitives()) {
    p.setMaterial(null);
    for (const a of ["TEXCOORD_0", "TEXCOORD_1", "COLOR_0", "TANGENT"]) p.setAttribute(a, null);
  }
}
for (const m of root.listMaterials()) m.dispose();
for (const t of root.listTextures()) t.dispose();
for (const a of root.listAnimations()) a.dispose();
await doc.transform(prune(), dedup(), weld(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
for (const node of root.listNodes()) {
  const m = node.getMesh();
  if (m) console.log(node.getName(), m.listPrimitives().reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0), "triangles");
}
await io.write(OUT, doc);
console.log("wrote", OUT);
