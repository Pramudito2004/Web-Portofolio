// node compose-golden.cjs <pv dir> <out dir>
// Side-by-side sheets: current bright lighting (after-*) vs golden hour (golden-*), with brightness numbers.
const path = require("path");
const fs = require("fs");
const sharp = require("D:/Semester 6/Web Portofolio/my-portfolio/node_modules/sharp");
const [pv, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });

const CAMS = {
  hall: "Seluruh hanggar",
  out: "Pintu terbuka: langit sore di luar",
  wide: "Pojok gudang dan meja kerja",
  desk: "Meja kontrol",
  bench: "Meja kerja",
  storage: "Rak gudang",
  door: "Dekat pintu",
  vice: "Close-up ragum",
  lipo: "Close-up baterai LiPo",
};
const W = 960, H = 540, BAR = 56;

const label = (w, h, text, size = 26) =>
  Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#16181c"/>
  <text x="20" y="${h / 2 + size / 3}" font-family="Segoe UI, Arial" font-size="${size}" fill="#f2f2f2">${text}</text></svg>`);
const tag = (text) =>
  Buffer.from(`<svg width="420" height="44" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" rx="6" fill="rgba(0,0,0,0.62)"/>
  <text x="14" y="30" font-family="Segoe UI, Arial" font-size="21" font-weight="600" fill="#fff">${text}</text></svg>`);

async function stats(file) {
  const { data } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0, clip = 0;
  const n = data.length / 3;
  for (let i = 0; i < data.length; i += 3) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    if (Math.max(data[i], data[i + 1], data[i + 2]) >= 254) clip++;
  }
  return { mean: sum / n, clip: (100 * clip) / n };
}

(async () => {
  const rows = [];
  for (const [cam, title] of Object.entries(CAMS)) {
    const a = path.join(pv, `after-${cam}.png`), g = path.join(pv, `golden-${cam}.png`);
    if (!fs.existsSync(a) || !fs.existsSync(g)) { console.log("skip", cam); continue; }
    const sa = await stats(a), sg = await stats(g);
    rows.push([cam, sa, sg]);
    const img = async (f, t) => sharp(f).resize(W, H).composite([{ input: tag(t), left: 14, top: 14 }]).toBuffer();
    await sharp({ create: { width: W * 2 + 8, height: H + BAR, channels: 3, background: "#16181c" } })
      .composite([
        { input: label(W * 2 + 8, BAR, title), left: 0, top: 0 },
        { input: await img(a, `SEBELUM (terang) · ${sa.mean.toFixed(0)} · clip ${sa.clip.toFixed(1)}%`), left: 0, top: BAR },
        { input: await img(g, `SESUDAH (sore) · ${sg.mean.toFixed(0)} · clip ${sg.clip.toFixed(1)}%`), left: W + 8, top: BAR },
      ])
      .jpeg({ quality: 88 })
      .toFile(path.join(out, `sore-${cam}.jpg`));
  }
  for (const [cam, sa, sg] of rows)
    console.log(cam.padEnd(8), "terang", sa.mean.toFixed(1), "clip", sa.clip.toFixed(2), "| sore", sg.mean.toFixed(1), "clip", sg.clip.toFixed(2));
})();
