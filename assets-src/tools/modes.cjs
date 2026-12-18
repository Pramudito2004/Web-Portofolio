// Loading screen, 3D and light version. Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/modes.cjs -> .shots/m-*.jpg, console errors.
const fs = require("fs"); const OUT = process.cwd() + "/.shots/"; fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test"); const sharp = require(process.cwd() + "/node_modules/sharp");
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
  for (const [name, url, view] of [["load", "/hangar", { width: 1500, height: 844 }], ["lite", "/hangar?lite", { width: 1500, height: 844 }], ["phone", "/hangar", { width: 390, height: 844 }]]) {
    const c = await b.newContext({ viewport: view, deviceScaleFactor: 1 }); const p = await c.newPage(); const errors = [], warns = [];
    p.on("console", (m) => (m.type() === "error" ? errors : m.type() === "warning" ? warns : []).push(m.text().slice(0, 200)));
    p.on("pageerror", (e) => errors.push("PAGE " + e.message.slice(0, 200)));
    const t0 = Date.now(); await p.goto("http://localhost:3000" + url);
    await p.waitForTimeout(700); await sharp(await p.screenshot()).jpeg({ quality: 80 }).toFile(OUT + `m-${name}-0.jpg`);
    const done = await p.waitForFunction(() => !document.querySelector('[role="status"]') , null, { timeout: 30000 }).then(() => Date.now() - t0).catch(() => "timeout");
    await p.waitForTimeout(1500); await sharp(await p.screenshot()).jpeg({ quality: 80 }).toFile(OUT + `m-${name}-1.jpg`);
    if (name === "phone") { await p.evaluate(() => { const e = document.getElementById("quadplane"); scrollTo({ top: e.offsetTop + 10, behavior: "instant" }); }); await p.waitForTimeout(3500); await sharp(await p.screenshot()).jpeg({ quality: 80 }).toFile(OUT + `m-${name}-2.jpg`); }
    console.log(name, "ready after", done, "ms; errors", errors.length ? errors : "none", "warnings", warns.filter((w) => !/Download the React DevTools|HMR/.test(w)).slice(0, 5));
    await c.close();
  }
  await b.close();
})();
