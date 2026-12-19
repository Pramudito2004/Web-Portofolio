// Compress the Blender export for the web without losing the hinge points.
// Run: node assets-src/optimize.mjs <raw.glb> <out.glb>
import { dirname, join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, joinPrimitives, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const [src, out] = process.argv.slice(2);
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});
const doc = await io.read(src);

// The aircraft: one painted material (baked by paint_quadplane.py next to the model), and
// whatever always moves together merged, so each part is a single draw call.
const MERGE = { Legs: "Fuselage" };
const root = doc.getRoot();
const named = (name) => root.listNodes().find((n) => n.getName() === name);
if (named("Fuselage")) {
  const dir = dirname(src);
  const [color, surface, normal, shade] = ["color", "surface", "normal", "shade"].map((n) => join(dir, `${n}.png`));
  const PX = 1024;
  // glTF keeps shade, roughness and metal in the red, green and blue of one picture.
  const [gloss, dark] = await Promise.all([surface, shade].map((f) => sharp(f).resize(PX, PX).removeAlpha().toColourspace("srgb").raw().toBuffer()));
  for (let i = 0; i < gloss.length; i += 3) gloss[i] = dark[i];
  const pictures = {
    color: sharp(color).resize(2048, 2048).webp({ quality: 74, effort: 6, smartSubsample: true }),
    surface: sharp(gloss, { raw: { width: PX, height: PX, channels: 3 } }).webp({ quality: 66, effort: 6, smartSubsample: true }),
    normal: sharp(normal).resize(PX, PX).webp({ quality: 90, effort: 6, smartSubsample: true }),
  };
  doc.createExtension(EXTTextureWebP).setRequired(true);
  const texture = async (name) => {
    const image = await pictures[name].toBuffer();
    console.log(name, Math.round(image.length / 1024) + " KB");
    return doc.createTexture(name).setImage(image).setMimeType("image/webp");
  };
  const packed = await texture("surface");
  const paint = doc.createMaterial("Paint")
    .setBaseColorTexture(await texture("color")).setNormalTexture(await texture("normal"))
    .setOcclusionTexture(packed).setMetallicRoughnessTexture(packed).setRoughnessFactor(1).setMetallicFactor(1);
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) prim.setMaterial(paint);
  for (const [from, to] of Object.entries(MERGE)) {
    const prims = [...named(to).getMesh().listPrimitives(), ...named(from).getMesh().listPrimitives()];
    named(to).setMesh(doc.createMesh(to).addPrimitive(joinPrimitives(prims)));
    named(from).dispose();
  }
}

// The props: light on the vertices (COLOR_0 door shut, _OPEN door open, both light / 2.5) as 8 bits
// per channel, square-rooted so the shadows keep their steps fine. light.js squares it back.
// The night light (_NIGHT) costs no extra bytes: it is split into a warm lamp share and a cold moon share,
// light = warm * LAMP + cold * MOON, stored in the alphas of COLOR_0 and _OPEN (LAMP and MOON as in light.js).
const LAMP = [1.0, 0.8, 0.58], MOON = [0.55, 0.66, 1.0];
function split(v) {
  const aa = LAMP.reduce((s, x) => s + x * x, 0), bb = MOON.reduce((s, x) => s + x * x, 0), ab = LAMP.reduce((s, x, k) => s + x * MOON[k], 0);
  const av = LAMP.reduce((s, x, k) => s + x * v[k], 0), bv = MOON.reduce((s, x, k) => s + x * v[k], 0);
  const det = aa * bb - ab * ab;
  let w = (av * bb - bv * ab) / det, c = (bv * aa - av * ab) / det;
  if (w < 0) { w = 0; c = Math.max(0, bv / bb); }
  if (c < 0) { c = 0; w = Math.max(0, av / aa); }
  return [Math.min(1, w), Math.min(1, c)];
}
if (named("Props")) {
  for (const prim of named("Props").getMesh().listPrimitives()) {
    const night = prim.getAttribute("_NIGHT"), shares = [];
    if (night) for (let i = 0, v = []; i < night.getCount(); i++) shares.push(split(night.getElement(i, v)));
    ["COLOR_0", "_OPEN"].forEach((name, slot) => {
      const a = prim.getAttribute(name);
      if (!a) return;
      const n = a.getCount(), size = a.getElementSize(), out = new Uint8Array(n * 4), v = [];
      for (let i = 0; i < n; i++) {
        a.getElement(i, v);
        for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, v[k] ?? 0))) * 255);
        out[i * 4 + 3] = night ? Math.round(Math.sqrt(shares[i][slot]) * 255) : 255;
      }
      a.setType("VEC4").setArray(out).setNormalized(true);
      if (size !== 4) console.log(name, "widened to VEC4");
    });
    if (night) {
      prim.setAttribute("_NIGHT", null);
      night.dispose();
      console.log("_NIGHT packed into the alphas of", shares.length, "vertices");
    }
  }
}

// Quantisation re-centres every node that holds a mesh, which would move the
// hinges. Moving parts therefore keep an untouched pivot node, mesh one level down.
const MOVING = /^(Rotor|Tilt|Aileron|Ruddervator|Door)_|^Fan$/;
for (const node of doc.getRoot().listNodes()) {
  if (!MOVING.test(node.getName()) || !node.getMesh()) continue;
  node.addChild(doc.createNode(`${node.getName()}_mesh`).setMesh(node.getMesh()));
  node.setMesh(null);
}

// keepLeaves: the hangar marks screens, photos and labels with empty nodes.
await doc.transform(
  dedup(),
  weld(),
  prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }),
  meshopt({ encoder: MeshoptEncoder, level: "high", quantizeTexcoord: 14, quantizeColor: 12 }),
);
await io.write(out, doc);
