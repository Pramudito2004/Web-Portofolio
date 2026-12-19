// UI check for the paper-and-stencil chrome (DESIGN.md): screenshots, a click through every control,
// sideways overflow, touch-target sizes and console errors. Needs `npm run dev` on port 3000.
// Run from the project root: node assets-src/tools/ui.cjs [phone]  -> .shots/u-*.jpg
const fs = require("fs"); const OUT = process.cwd() + "/.shots/"; fs.mkdirSync(OUT, { recursive: true });
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test"); const sharp = require(process.cwd() + "/node_modules/sharp");
const phone = process.argv[2] === "phone";
const W = phone ? 390 : 1500, H = 844;
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu"] });
  const c = await b.newContext(phone
    ? { viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  const p = await c.newPage(); const errors = []; const fails = [];
  p.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200) + " @ " + (m.location()?.url || "")));
  p.on("pageerror", (e) => errors.push("PAGE " + e.message.slice(0, 300)));
  await p.goto("http://localhost:" + (process.env.PORT || 3000) + "/hangar"); await p.waitForTimeout(7000);
  const tag = phone ? "hp-" : "";
  const shot = async (name, clip) => {
    const img = sharp(await p.screenshot(clip ? { clip } : {}));
    await (clip ? img : img.resize(W)).jpeg({ quality: 84 }).toFile(OUT + "u-" + tag + name + ".jpg");
  };
  const go = (id, k) => p.evaluate(([id, k]) => { const e = document.getElementById(id); scrollTo({ top: e.offsetTop + (e.offsetHeight - innerHeight) * k, behavior: "instant" }); }, [id, k]);
  const check = (ok, what) => { if (!ok) fails.push(what); console.log((ok ? "PASS " : "FAIL ") + what); };
  const state = () => p.evaluate(() => ({
    current: document.querySelector('header nav [aria-current="true"]')?.textContent,
    roam: !!document.querySelector("[data-roam]"),
    folded: !!document.querySelector("[data-folded]"),
    over: document.documentElement.scrollWidth - innerWidth,
  }));
  // controls that are on screen and smaller than 44 px either way
  const small = () => p.evaluate(() => [...document.querySelectorAll("header a, header button, section a, section button, section summary, [data-tour] button")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== "hidden"; })
    .map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24), Math.round(r.width), Math.round(r.height)]; })
    .filter(([, w, h]) => w < 44 || h < 44));

  await go("aircraft", 0.1); await p.waitForTimeout(2500); await shot("1-hero");
  if (!phone) await shot("2-nav-closeup", { x: 0, y: 0, width: W, height: 64 });
  console.log("small targets (hero)", JSON.stringify(await small()));
  check((await state()).over <= 0, "no sideways overflow");
  check(!(await p.evaluate(() => document.body.innerText.includes("—"))), "no em dash in page text");

  // the menu: every place, then the 360° view and Esc
  for (const [label, zone] of [["Desk", "Desk"], ["Logbook", "Logbook"], ["Wall", "Wall"], ["Contact", "Contact"], ["Aircraft", "Aircraft"]]) {
    await p.click(`header nav a:has-text("${label}")`); await p.waitForTimeout(2600);
    const s = await state(); check(s.current?.includes(zone), `menu ${label} -> current ${s.current}`);
  }
  await p.click("header nav button"); await p.waitForTimeout(1500);
  check((await state()).roam, "360° view opens free roam"); await shot("3-roam");
  await p.keyboard.press("Escape"); await p.waitForTimeout(1500);
  check(!(await state()).roam, "Esc leaves free roam");
  await p.click("header nav button"); await p.waitForTimeout(900); await p.click("text=Back to the tour"); await p.waitForTimeout(1200);
  check(!(await state()).roam, "Back to the tour leaves free roam");

  // a stop's own controls
  await go("quadplane", 0.1); await p.waitForTimeout(3500); await shot("4-quadplane");
  {
    const y0 = await p.evaluate(() => scrollY);
    await p.click("#quadplane button[aria-expanded]"); await p.waitForTimeout(1600);
    check((await state()).folded, "text folds away"); await shot("5-folded");
    check(await p.evaluate(() => document.getElementById("quadplane").getBoundingClientRect().top <= 2 && document.getElementById("quadplane").getBoundingClientRect().bottom > innerHeight - 2), "folding keeps the visitor at the same stop");
    console.log("small targets (folded)", JSON.stringify(await small()));
    await go("ai-gcs", 0.1); await p.waitForTimeout(2600); await shot("5b-folded-project");
    await go("contact", 0); await p.waitForTimeout(3000); await shot("5c-folded-contact");
    await go("quadplane", 0); await p.waitForTimeout(2600);
    await p.click("#quadplane button[aria-expanded]"); await p.waitForTimeout(1200);
    check(!(await state()).folded, "text comes back");
    console.log("scroll moved by folding", Math.round((await p.evaluate(() => scrollY)) - y0));
  }
  await p.click('button[aria-label="Turn left"]'); await p.waitForTimeout(1500);
  await p.click("text=Take it apart"); await p.waitForTimeout(4200);
  check(await p.isVisible("text=Put it back"), "take it apart -> Put it back offered");
  await shot("4b-apart");
  await p.click("text=Put it back"); await p.waitForTimeout(3000);
  await p.click("#quadplane >> text=Next ›"); await p.waitForTimeout(2600);
  check((await state()).current?.includes("Desk"), "Next goes on to the desk");
  await p.click("#desk >> text=‹ Back"); await p.waitForTimeout(2600);
  check(await p.evaluate(() => document.getElementById("quadplane").getBoundingClientRect().top <= 2), "Back returns to the quadplane");

  await go("ai-gcs", 0.1); await p.waitForTimeout(3000); await shot("6-project");
  console.log("small targets (project)", JSON.stringify(await small()));
  await go("toolbox", 0.1); await p.waitForTimeout(3000); await shot("7-toolbox");
  await go("wall", 0.1); await p.waitForTimeout(3000); await shot("8-wall");

  // the end of the page
  await go("contact", 0); await p.waitForTimeout(3500); await shot("9-contact");
  console.log("small targets (contact)", JSON.stringify(await small()));
  await p.click("#contact summary"); await p.waitForTimeout(400);
  check(await p.evaluate(() => document.querySelector("#contact details")?.open), "3D credits open");
  await p.click("#contact summary");
  await p.click("text=Replay the tour"); await p.waitForTimeout(2500);
  check(await p.isVisible("text=Replaying the tour"), "Replay the tour starts");
  await p.click("[data-tour] >> text=Stop"); await p.waitForTimeout(600);
  check(!(await p.isVisible("text=Replaying the tour")), "Stop ends the replay");
  await go("contact", 0); await p.waitForTimeout(2000);
  await p.click("text=Back to the aircraft"); await p.waitForTimeout(3000);
  check((await state()).current?.includes("Aircraft"), "Back to the aircraft");
  await go("contact", 0); await p.waitForTimeout(1500);
  await p.click("text=Free roam 360°"); await p.waitForTimeout(1500);
  check((await state()).roam, "Free roam from the end"); await p.keyboard.press("Escape"); await p.waitForTimeout(1000);

  // keyboard: the first Tab stops land in the menu and show a focus ring
  await go("aircraft", 0.1); await p.waitForTimeout(1500);
  // Chrome starts Tab from the last click: move that point to the top of the page first
  await p.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute("tabindex"); });
  await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
  check(await p.evaluate(() => { const e = document.activeElement; return !!e.closest("header") && getComputedStyle(e).outlineStyle !== "none"; }), "Tab reaches the menu with a visible focus ring");
  await shot("10-focus", { x: 0, y: 0, width: W, height: phone ? 70 : 64 });

  console.log("fps", await p.evaluate(() => document.body.innerText.match(/(\S+) fps/)?.[1]));
  console.log("errors", errors.length ? errors : "none");
  console.log(fails.length ? `FAILED: ${fails.join(" | ")}` : "ALL PASS");
  await b.close();
})();
