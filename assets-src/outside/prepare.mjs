// The airfield beyond the hangar door, from Poly Haven (CC0): two skies and three ground scans.
// Downloads go to the git-ignored assets-src/downloads/polyhaven/outside/ (see README there or
// docs/asset-credits.md for the links); this writes the web files into public/models/.
//
//   node assets-src/outside/prepare.mjs
//
// Skies: a 200° band of each panorama, centred on the view out of the door (+z in three.js), from 6°
// below the horizon to 34° above. The panorama is turned so its sun (or moon) stands where the baked
// light has it: the late sun 62° to the left of the door's axis (build_hangar.py: azimuth 28° from +x),
// the moon 28° to the right (night_rig: azimuth 118°). Outside.jsx draws the band on a sphere segment
// with the same angles, and uses the colour of the haze just above the horizon as its fog.
import sharp from "sharp";

const IN = "assets-src/downloads/polyhaven/outside";
const OUT = "public/models";
const SPAN = 200, LOW = 6, HIGH = 34;

async function sky(file, name, { aim, left, scan, quality = 56, soften = 0 }) {
  const full = sharp(`${IN}/${file}`, { limitInputPixels: false });
  const { width: W, height: H } = await full.metadata();
  // find the bright spot (the sun, or the moon's glow) on a small copy, a few degrees above the horizon
  const sw = 1024, sh = 512;
  const small = await sharp(`${IN}/${file}`, { limitInputPixels: false }).resize(sw, sh).removeAlpha().raw().toBuffer();
  const rows = [Math.round(sh / 2 - (scan[1] / 180) * sh), Math.round(sh / 2 - (scan[0] / 180) * sh)];
  let best = -1, col = 0;
  for (let x = 0; x < sw; x++) {
    let sum = 0;
    for (let y = rows[0]; y <= rows[1]; y++) { const o = (y * sw + x) * 3; sum += small[o] + small[o + 1] + small[o + 2]; }
    if (sum > best) { best = sum; col = x; }
  }
  const spot = (col + 0.5) / sw; // 0..1 across the panorama
  // the image's columns grow to the right as seen from inside: left of the door's axis is smaller
  const forward = (spot + (left ? aim : -aim) / 360 + 1) % 1;
  const x0 = Math.round(((forward - SPAN / 720 + 1) % 1) * W), w = Math.round((SPAN / 360) * W);
  const y0 = Math.round(H / 2 - (HIGH / 180) * H), h = Math.round(((HIGH + LOW) / 180) * H);
  // the band may wrap round the panorama's seam: take it in two pieces
  const first = Math.min(w, W - x0);
  const parts = [await sharp(`${IN}/${file}`, { limitInputPixels: false }).extract({ left: x0, top: y0, width: first, height: h }).toBuffer()];
  if (first < w) parts.push(await sharp(`${IN}/${file}`, { limitInputPixels: false }).extract({ left: 0, top: y0, width: w - first, height: h }).toBuffer());
  const band = await sharp({ create: { width: w, height: h, channels: 3, background: "#000" } })
    .composite(parts.map((input, i) => ({ input, left: i ? first : 0, top: 0 }))).png().toBuffer();
  const px = 4096;
  let pic = sharp(band).resize(px, Math.round((px * h) / w));
  if (soften) pic = pic.blur(soften); // the long exposure's star grain costs bytes and reads as noise through a door
  const info = await pic.avif({ quality, effort: 7, chromaSubsampling: "4:4:4" }).toFile(`${OUT}/${name}.avif`);
  // the haze colour: the band just above the horizon, over the door's view (±35°)
  const hz = await sharp(band).extract({ left: Math.round(w * (0.5 - 35 / SPAN)), top: Math.round(h * (HIGH - 1.5) / (HIGH + LOW)), width: Math.round(w * (70 / SPAN)), height: Math.max(2, Math.round(h * (1.5 / (HIGH + LOW)))) }).stats();
  const haze = hz.channels.slice(0, 3).map((c) => Math.round(c.mean));
  console.log(name, `${px}x${Math.round((px * h) / w)}`, Math.round(info.size / 1024) + " KB", "bright spot at", spot.toFixed(3), "haze", `rgb(${haze.join(" ")})`);
}

await sky("bloem_field_sunrise.jpg", "sky-day", { aim: 62, left: true, scan: [1, 8] });
await sky("kloppenheim_02.jpg", "sky-night", { aim: 28, left: false, scan: [1, 10], quality: 50, soften: 0.6 });

// Ground scans: seen at a distance and tiled, so 512 px is plenty.
for (const [file, name] of [["aerial_asphalt_01_diff_2k.jpg", "ground-asphalt"], ["concrete_floor_02_diff_2k.jpg", "ground-concrete"], ["aerial_grass_rock_diff_2k.jpg", "ground-grass"]]) {
  const info = await sharp(`${IN}/${file}`).resize(512).avif({ quality: 50, effort: 7 }).toFile(`${OUT}/${name}.avif`);
  const s = await sharp(`${IN}/${file}`).stats();
  console.log(name, Math.round(info.size / 1024) + " KB", "mean", s.channels.slice(0, 3).map((c) => Math.round(c.mean)).join(" "));
}
