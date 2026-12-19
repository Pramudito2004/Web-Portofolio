// HUD check: glass panels, orbit by drag, staged reassembly, toolbox tags, award wall, the end of the page
// and free roam. Needs `npm run dev` on port 3000.
// Run from the project root: [NIGHT=1] node assets-src/tools/hud.cjs [phone]  -> .shots/h-*.jpg, plus console errors and fps.
const fs = require("fs"); const OUT = process.cwd() + "/.shots/"; fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test"); const sharp = require(process.cwd() + "/node_modules/sharp");
const phone = process.argv[2] === "phone";
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
  const c = await b.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1500, height: 844 }, deviceScaleFactor: 1 });
  // NIGHT=1 runs the same checks after dark (the Night switch, saved before the page loads)
  if (process.env.NIGHT) await c.addInitScript(() => { try { localStorage.setItem("hangar-night", "1"); } catch {} });
  const p = await c.newPage(); const errors = [];
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  p.on("pageerror", (e) => errors.push("PAGE " + e.message.slice(0, 300)));
  await p.goto("http://localhost:3000/hangar"); await p.waitForTimeout(6500);
  const tag = phone ? "hp-" : "";
  const go = (id, k) => p.evaluate(([id, k]) => { const e = document.getElementById(id); scrollTo({ top: e.offsetTop + (e.offsetHeight - innerHeight) * k, behavior: "instant" }); }, [id, k]);
  const shot = async (name) => { await sharp(await p.screenshot()).jpeg({ quality: 82 }).toFile(OUT + "h-" + tag + name + ".jpg"); };
  const fps = () => p.evaluate(() => document.body.innerText.match(/(\S+) fps/)?.[1]);
  const drag = async (x0, y0, dx, dy, steps = 24) => {
    await p.mouse.move(x0, y0); await p.mouse.down();
    for (let i = 1; i <= steps; i++) { await p.mouse.move(x0 + (dx * i) / steps, y0 + (dy * i) / steps); await p.waitForTimeout(16); }
    await p.mouse.up();
  };
  const W = phone ? 390 : 1500, H = phone ? 844 : 844;

  await go("aircraft", 0.1); await p.waitForTimeout(2200); await shot("1-hero");
  if (!phone) {
    await drag(1100, 400, -420, 0); await p.waitForTimeout(1200); await shot("2-orbit");
    await drag(1100, 400, -620, 60); await p.waitForTimeout(1200); await shot("3-orbit-back");
    console.log("fps orbit", await fps());
    await p.click("text=Reset view"); await p.waitForTimeout(1500);
  }
  await go("quadplane", 0.1); await p.waitForTimeout(4000); await shot("4-quad");
  if (!phone) {
    await p.click('button[aria-label="Turn left"]'); await p.waitForTimeout(700); await shot("5-turning");
    await p.waitForTimeout(2500);
    await p.click('#quadplane [role=tab]:has-text("Explode")');
    await p.click('#quadplane button:has-text("Take it apart")'); await p.waitForTimeout(4500); await shot("6-apart");
    await p.click("#quadplane >> text=Next ›"); await p.waitForTimeout(250); await go("quadplane", 0.1); // the click leaves the stop; come straight back to watch
    await p.waitForTimeout(500); await shot("7-reassembling"); await p.waitForTimeout(2000); await shot("8-reassembled");
  }
  await go("toolbox", 0.1); await p.waitForTimeout(2500); await shot("9-toolbox");
  // point at the Laravel tag: find it on screen through the scene
  const at = (x, y, z) => p.evaluate(([x, y, z]) => window.__hangarProject?.(x, y, z), [x, y, z]);
  const lar = await at(0.172, 2.1, -6.43);
  if (lar) { await p.mouse.move(lar[0], lar[1]); await p.waitForTimeout(900); await shot("10-tag-hover"); }
  const mav = await at(1.43, 2.1, -6.43);
  if (mav) { await p.mouse.move(mav[0], mav[1]); await p.waitForTimeout(900); await shot("11-tag-hover-uav"); }
  await go("wall", 0.1); await p.waitForTimeout(2500); await shot("12-wall");
  const aw = await at(5.95, 2.05, -4.95);
  if (aw) { await p.mouse.move(aw[0], aw[1]); await p.waitForTimeout(900); await shot("13-wall-hover"); }
  await go("contact", 0.25); await p.waitForTimeout(3500); await shot("14-contact-snapped");
  console.log("scroll after snap", await p.evaluate(() => [Math.round(scrollY), document.documentElement.scrollHeight - innerHeight]));
  console.log("fps contact", await fps());
  await p.click("text=Free roam 360°"); await p.waitForTimeout(1800); await shot("15-roam");
  if (!phone) {
    await drag(750, 420, 500, 40); await p.mouse.wheel(0, -500); await p.waitForTimeout(1500); await shot("16-roam-drag");
  }
  console.log("fps roam", await fps());
  await p.keyboard.press("Escape"); await p.waitForTimeout(1800); await shot("17-roam-exit");
  console.log("errors", errors.length ? errors : "none");
  await b.close();
})();
