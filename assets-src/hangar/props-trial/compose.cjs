// node compose.cjs <pv dir> <out dir>
// Before/after sheets per camera, plus crops for PBR close-up and contact shadows.
const path = require("path");
const sharp = require("D:/Semester 6/Web Portofolio/my-portfolio/node_modules/sharp");
const [pv, out] = process.argv.slice(2);

const CAMS = {
  hall: "Sudut lebar ala game: seluruh hanggar",
  wide: "Sudut lebar: pojok gudang dan meja kerja",
  storage: "Rak gudang",
  bench: "Meja kerja",
  vice: "Close-up material PBR: ragum dan kunci pas",
  desk: "Meja kontrol",
  door: "Dekat pintu: peti perkakas dan alarm kebakaran",
};
const W = 960, H = 540, BAR = 56;

const label = (w, h, text, size = 26, bg = "#16181c") =>
  Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="${bg}"/>
  <text x="20" y="${h / 2 + size / 3}" font-family="Segoe UI, Arial" font-size="${size}" fill="#f2f2f2">${text}</text></svg>`);
const tag = (text) =>
  Buffer.from(`<svg width="190" height="44" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" rx="6" fill="rgba(0,0,0,0.62)"/>
  <text x="14" y="30" font-family="Segoe UI, Arial" font-size="22" font-weight="600" fill="#fff">${text}</text></svg>`);

async function sheet(cam, title) {
  const img = async (mode) =>
    sharp(path.join(pv, `${mode}-${cam}.png`)).resize(W, H).composite([{ input: tag(mode === "before" ? "SEBELUM" : "SESUDAH"), left: 14, top: 14 }]).toBuffer();
  await sharp({ create: { width: W * 2 + 8, height: H + BAR, channels: 3, background: "#16181c" } })
    .composite([
      { input: label(W * 2 + 8, BAR, title), left: 0, top: 0 },
      { input: await img("before"), left: 0, top: BAR },
      { input: await img("after"), left: W + 8, top: BAR },
    ])
    .jpeg({ quality: 88 })
    .toFile(path.join(out, `banding-${cam}.jpg`));
}

async function crops(name, title, parts) {
  // parts: [file, left, top, width, height, caption]; each shown at 800×450
  const tiles = await Promise.all(parts.map(async ([f, left, top, width, height, cap]) =>
    sharp(path.join(pv, f)).extract({ left, top, width, height }).resize(800, 450)
      .composite([{ input: label(800, 40, cap, 20, "rgba(0,0,0,0.6)"), left: 0, top: 410 }]).toBuffer()));
  const cols = 2, rows = Math.ceil(tiles.length / cols);
  await sharp({ create: { width: cols * 800 + 8, height: BAR + rows * 458, channels: 3, background: "#16181c" } })
    .composite([
      { input: label(cols * 800 + 8, BAR, title), left: 0, top: 0 },
      ...tiles.map((t, i) => ({ input: t, left: (i % cols) * 808, top: BAR + Math.floor(i / cols) * 458 })),
    ])
    .jpeg({ quality: 90 })
    .toFile(path.join(out, `${name}.jpg`));
}

(async () => {
  for (const [cam, title] of Object.entries(CAMS)) await sheet(cam, title);
  await crops("closeup-pbr", "Close-up material PBR (sesudah): karat, cat terkelupas, kardus, plastik", [
    ["after-vice.png", 300, 100, 960, 540, "Ragum: besi tuang berkarat, cat biru terkelupas"],
    ["after-lipo.png", 500, 280, 1100, 619, "Baterai LiPo dan tas pengamannya (Sketchfab)"],
    ["after-storage.png", 480, 60, 480, 270, "Kardus lusuh dan keranjang plastik"],
    ["after-door.png", 800, 80, 480, 270, "Peti perkakas merah: cat tergores"],
  ]);
  await crops("contact-shadow", "Bayangan kontak (sesudah): benda menapak, tidak melayang", [
    ["after-bench.png", 800, 420, 800, 450, "Perkakas di atas meja kerja"],
    ["after-storage.png", 0, 450, 800, 450, "Kaki rak dan kotak plastik di lantai"],
    ["after-wide.png", 540, 440, 400, 225, "Jeriken dan kotak plastik di lantai"],
    ["after-desk.png", 500, 330, 800, 450, "Remote, keyboard dan kertas di meja"],
  ]);
  console.log("SHEETS OK");
})();
