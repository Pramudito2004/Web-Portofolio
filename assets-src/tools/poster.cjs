// The still picture behind the light version (no WebGL, no AVIF, ?lite). Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/poster.cjs [night] -> public/images/hangar-poster.jpg (or hangar-poster-night.jpg)
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test"); const sharp = require(process.cwd() + "/node_modules/sharp");
const night = process.argv[2] === "night";
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((on) => { try { localStorage.setItem("hangar-night", on ? "1" : "0"); } catch {} }, night);
  const p = await ctx.newPage();
  await p.goto("http://localhost:3000/hangar"); await p.waitForFunction(() => !document.querySelector('[role="status"]'), null, { timeout: 30000 });
  await p.addStyleTag({ content: "header, nav, section, section *, [class*=panel], [class*=review], [class*=dock], nextjs-portal { visibility: hidden !important; }" });
  await p.waitForTimeout(night ? 4000 : 2500); // the night eases in over 1.2 s, then the room is photographed again
  await sharp(await p.screenshot()).jpeg({ quality: 74, mozjpeg: true }).toFile(`public/images/hangar-poster${night ? "-night" : ""}.jpg`);
  await b.close();
})();
