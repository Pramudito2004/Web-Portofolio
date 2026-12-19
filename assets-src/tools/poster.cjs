// The still picture behind the light version (no WebGL, no AVIF, ?lite). Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/poster.cjs -> public/images/hangar-poster.jpg
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test"); const sharp = require(process.cwd() + "/node_modules/sharp");
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
  await p.goto("http://localhost:3000/hangar"); await p.waitForFunction(() => !document.querySelector('[role="status"]'), null, { timeout: 30000 });
  await p.addStyleTag({ content: "header, nav, section, [class*=review], [class*=dock], nextjs-portal { visibility: hidden !important; }" });
  await p.waitForTimeout(2500);
  await sharp(await p.screenshot()).jpeg({ quality: 74, mozjpeg: true }).toFile("public/images/hangar-poster.jpg");
  await b.close();
})();
