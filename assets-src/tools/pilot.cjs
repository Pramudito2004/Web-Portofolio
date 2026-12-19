// Pilot pad check at the Quadplane stop: taps, holds, the 360° turn, Reset, and reduced motion.
// Needs `npm run dev` on port 3000 (reads window.__aircraft, which only development builds expose).
// Run from the project root: node assets-src/tools/pilot.cjs [calm]
const { chromium } = require(process.cwd() + "/node_modules/@playwright/test");
const calm = process.argv[2] === "calm";
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11"] });
  const c = await b.newContext({ viewport: { width: 1500, height: 844 }, reducedMotion: calm ? "reduce" : "no-preference" });
  const p = await c.newPage(); const errs = []; const fails = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://localhost:3000/hangar"); await p.waitForTimeout(6000);
  await p.evaluate(() => { const e = document.getElementById("quadplane"); scrollTo({ top: e.getBoundingClientRect().top + scrollY, behavior: "instant" }); });
  await p.waitForTimeout(4000);
  const st = () => p.evaluate(() => { const a = window.__aircraft(); return { lift: a.lift, yaw: a.yaw, rate: a.yawRate, pos: a.pos, bank: a.bank, pitch: a.pitch, roll: a.roll }; });
  const check = (ok, what) => { if (!ok) fails.push(what); console.log((ok ? "PASS " : "FAIL ") + what); };
  const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
  const btn = (label) => p.locator(`button[aria-label="${label}"]`);
  const hold = async (label, ms) => {
    const box = await btn(label).boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down();
    const during = []; const t0 = Date.now();
    while (Date.now() - t0 < ms) { await p.waitForTimeout(100); during.push(await st()); }
    await p.mouse.up();
    return during;
  };
  // follows the aircraft for `ms` after a release: furthest point and where it settles
  const after = async (ms, pick) => {
    const xs = []; const t0 = Date.now();
    while (Date.now() - t0 < ms) { await p.waitForTimeout(80); xs.push(pick(await st())); }
    return xs;
  };

  const s0 = await st();
  console.log("start: lift", r1(s0.lift));
  if (calm) {
    check(s0.lift < 0.01, "reduced motion: it waits on its cart");
    check(await p.isVisible("text=Reduced motion is on"), "reduced motion: the pad says why");
    await btn("Forward").click(); await p.waitForTimeout(4500);
    const s1 = await st();
    check(s1.lift > 0.95, `reduced motion: flying it lifts it (lift ${r1(s1.lift)})`);
    check(s1.pos[2] > 0.15, `reduced motion: the tap moved it forward (z ${r3(s1.pos[2])})`);
  }

  // tap: one step of 30°, no swing past
  let y0 = (await st()).yaw;
  await btn("Turn left").click();
  let ys = await after(2600, (s) => s.yaw);
  check(Math.max(...ys) <= y0 + 30.5 && Math.abs(ys.at(-1) - (y0 + 30)) < 0.3, `tap turn: ${r1(y0)} -> ${r1(ys.at(-1))}, furthest ${r1(Math.max(...ys))}`);
  check((await st()).rate === 0, "tap turn: stops dead (rate 0)");

  // hold: turns steadily while held, banks, and stops a little after letting go without swinging back
  y0 = (await st()).yaw;
  const during = await hold("Turn right", 1600);
  const rates = during.map((s) => s.rate);
  const banks = during.map((s) => s.bank);
  ys = await after(2500, (s) => s.yaw);
  const release = during.at(-1).yaw;
  console.log(`hold turn: rate ${r1(Math.min(...rates))}..${r1(Math.max(...rates))} deg/s, bank ${r1(Math.min(...banks))}..${r1(Math.max(...banks))}, released at ${r1(release)}, stopped at ${r1(ys.at(-1))}`);
  check(Math.min(...rates) < -30, "hold turn: keeps turning while held");
  check(Math.max(...banks) > 1, "hold turn: banks into the turn");
  check(Math.min(...ys) >= ys.at(-1) - 0.5 && release - ys.at(-1) < 25, "hold turn: coasts a little and stops, no swing back");
  check((await st()).rate === 0, "hold turn: stops dead");

  // tap and hold forward
  let z0 = (await st()).pos;
  await btn("Forward").click(); await p.waitForTimeout(2500);
  let z1 = (await st()).pos;
  const stepLen = Math.hypot(z1[0] - z0[0], z1[2] - z0[2]);
  check(Math.abs(stepLen - 0.25) < 0.03, `tap forward: moved ${r3(stepLen)} m`);
  z0 = z1;
  const fwd = await hold("Back", 1200);
  const pitches = fwd.map((s) => s.pitch);
  const zs = await after(2500, (s) => s.pos);
  const moved = Math.hypot(zs.at(-1)[0] - z0[0], zs.at(-1)[2] - z0[2]);
  console.log(`hold back: moved ${r3(moved)} m, pitch ${r1(Math.min(...pitches))}..${r1(Math.max(...pitches))}`);
  check(moved > 0.2, "hold back: flies back while held");
  check(Math.max(...pitches.map(Math.abs)) > 1, "hold back: leans to move");

  // climb by holding
  const h0 = (await st()).pos[1];
  await hold("Climb", 900); await p.waitForTimeout(2000);
  check((await st()).pos[1] - h0 > 0.08, `hold climb: rose ${r3((await st()).pos[1] - h0)} m`);

  // 360: a whole turn that ends where it began, and Reset brings it home
  y0 = (await st()).yaw;
  await p.click("text=Turn 360°");
  ys = await after(9000, (s) => s.yaw);
  check(Math.abs(ys.at(-1) - (y0 + 360)) < 0.3 && Math.max(...ys) <= y0 + 360.5, `turn 360: ${r1(y0)} -> ${r1(ys.at(-1))}, furthest ${r1(Math.max(...ys))}`);
  await p.click("text=Reset"); await p.waitForTimeout(5000);
  const home = await st();
  check(Math.abs(home.yaw - Math.round(home.yaw / 360) * 360) < 0.1 && Math.hypot(...home.pos) < 0.01 && home.rate === 0,
    `Reset: home (yaw ${r1(home.yaw)}, pos ${home.pos.map(r3)})`);

  // leaving the stop sends it home, coming back does not turn it again
  await btn("Turn left").click(); await p.waitForTimeout(300);
  await p.click("#quadplane >> text=Next ›"); await p.waitForTimeout(3500);
  await p.evaluate(() => { const e = document.getElementById("quadplane"); scrollTo({ top: e.getBoundingClientRect().top + scrollY, behavior: "instant" }); });
  await p.waitForTimeout(5000);
  const back = await st();
  check(Math.abs(back.yaw - Math.round(back.yaw / 360) * 360) < 0.1 && back.rate === 0, `back at the stop: nose to the door (yaw ${r1(back.yaw)})`);

  console.log("errors", errs.length ? errs : "none");
  console.log(fails.length ? `FAILED: ${fails.join(" | ")}` : "ALL PASS");
  await b.close();
})();
