// Moves the props' night light out of props.glb into props-night.bin, which only a visitor who turns
// the lights down downloads (Props.jsx). optimize.mjs left it in the alphas of COLOR_0 (warm lamp share)
// and _OPEN (cold moon share); here they become two bytes per vertex, in the file's own vertex order,
// and the alphas go back to a constant, which compresses to almost nothing.
//
//   node assets-src/hangar/night_split.mjs public/models/props.glb   (build.sh runs it last)
import { writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const file = process.argv[2] || "public/models/props.glb";
const out = file.replace(/\.glb$/, "-night.bin");
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

const doc = await io.read(file);
const prim = doc.getRoot().listNodes().find((n) => n.getName() === "Props" && n.getMesh()).getMesh().listPrimitives()[0];
const warm = prim.getAttribute("COLOR_0"), cold = prim.getAttribute("_OPEN");
const n = warm.getCount(), night = new Uint8Array(n * 2);
for (const [slot, a] of [[0, warm], [1, cold]]) {
  const arr = a.getArray();
  for (let i = 0; i < n; i++) {
    night[i * 2 + slot] = arr[i * 4 + 3];
    arr[i * 4 + 3] = 255;
  }
  a.setArray(arr);
}
await io.write(file, doc);

// The web pairs the bytes with the vertices by position in the file: check the order survived the write.
const back = (await io.read(file)).getRoot().listNodes().find((n) => n.getName() === "Props" && n.getMesh()).getMesh().listPrimitives()[0];
const p0 = prim.getAttribute("POSITION").getArray(), p1 = back.getAttribute("POSITION").getArray();
if (p0.length !== p1.length || p0.some((v, i) => v !== p1[i])) throw new Error("vertex order changed on write");
writeFileSync(out, night);
console.log(`night light: ${n} vertices, ${Math.round(night.length / 1024)} KB in ${out}`);
