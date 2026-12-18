// Flight check: hover and pilot pad in the Quadplane stop, then the takeoff at Contact. Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/fly.cjs  -> .shots/f-*.jpg, plus console errors and fps.
const fs = require("fs"); const OUT = process.cwd() + "/.shots/"; fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test"); const sharp = require(process.cwd() + "/node_modules/sharp");
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
  const c = await b.newContext({ viewport: { width: 1500, height: 844 }, deviceScaleFactor: 1 });
  const p = await c.newPage(); const errors = [];
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  p.on("pageerror", (e) => errors.push("PAGE " + e.message.slice(0, 300)));
  await p.goto("http://localhost:3000/hangar"); await p.waitForTimeout(6000);
  const go = (id, k) => p.evaluate(([id, k]) => { const e = document.getElementById(id); scrollTo({ top: e.offsetTop + (e.offsetHeight - innerHeight) * k, behavior: "instant" }); }, [id, k]);
  const shot = async (name) => { await sharp(await p.screenshot()).jpeg({ quality: 82 }).toFile(OUT + "f-" + name + ".jpg"); };
  const fps = () => p.evaluate(() => document.body.innerText.match(/(\S+) fps/)?.[1]);
  await go("aircraft", 0.1); await p.waitForTimeout(1500); await shot("0-cart");
  await go("quadplane", 0.1); await p.waitForTimeout(800); await shot("1-spinup");
  await p.waitForTimeout(3500); await shot("2-hover"); console.log("fps hover", await fps());
  for (const l of ["Forward", "Forward", "Forward", "Forward", "Left", "Climb", "Climb"]) await p.click(`button[aria-label="${l}"]`);
  await p.waitForTimeout(600); await shot("3-leaning"); await p.waitForTimeout(3000); await shot("4-moved");
  console.log("hint", await p.evaluate(() => document.querySelector('[aria-live="polite"]')?.textContent));
  await p.click('button[aria-label="Turn left"]'); await p.waitForTimeout(1500); await shot("5-turn");
  await p.click("text=Reset"); await p.waitForTimeout(3000); await shot("6-reset");
  for (const k of [0.05, 0.2, 0.35, 0.5, 0.62, 0.7, 0.8, 0.9]) { await go("contact", k); await p.waitForTimeout(1800); await shot("c-" + k); }
  console.log("fps contact", await fps());
  await go("contact", 0.35); await p.waitForTimeout(2000); await shot("c-back-0.35");
  console.log("errors", errors.length ? errors : "none");
  await b.close();
})();
