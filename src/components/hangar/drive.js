// The controls part of the phone speed test (SpeedTest.jsx, ?fps): presses the page's own buttons and drags its
// canvas with made-up pointer events, so every control runs the same code as under a finger. Each step says
// afterwards whether the control did what it is for. Only the scroll imitates the finger: a page cannot start
// a real touch scroll, so the positions are set in the small uneven steps a phone reports.

import { light } from "./light";
import { craft, useHangar, walk } from "./store";

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const get = () => useHangar.getState();
const ID = 991; // pointer id of the made-up finger
export const off = { text: "-" };

export async function until(test, ms) {
  const end = performance.now() + ms;
  while (!test()) {
    if (performance.now() > end) return false;
    await sleep(100);
  }
  return true;
}

const stage = () => document.querySelector("canvas");
const here = () => document.querySelector("section[data-on], [data-on]") ?? document;
const named = (root, name) => [...root.querySelectorAll("button, [role=tab]")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).trim().startsWith(name));
function press(name, root = here()) {
  const b = named(root, name);
  if (!b) throw new Error(`no button "${name}"`);
  b.click();
}
/** Phones keep the controls behind Controls / Details; on a wide screen those two are not shown. */
function panel(name, open) {
  const b = named(here(), name);
  if (b?.offsetParent && (b.getAttribute("aria-expanded") === "true") !== open) b.click();
}

function finger(el, type, x, y) {
  el.setPointerCapture = () => {}; // the browser refuses to capture a pointer it has not seen
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: ID, pointerType: "mouse", isPrimary: true, button: type === "pointermove" ? -1 : 0, clientX: x, clientY: y });
  // The 3D scene reads offsetX and offsetY. For a made-up event a browser may not fill them in; the canvas starts
  // at the window's corner, so they are the same numbers. `off` keeps what the browser said, for the report.
  if (el === stage()) {
    off.text = `${Math.round(e.offsetX)},${Math.round(e.offsetY)} for ${Math.round(x)},${Math.round(y)}`;
    Object.defineProperties(e, { offsetX: { value: x }, offsetY: { value: y } });
  }
  el.dispatchEvent(e);
  delete el.setPointerCapture;
}

async function hold(name, ms) {
  const b = named(here(), name);
  if (!b) throw new Error(`no button "${name}"`);
  finger(b, "pointerdown", 0, 0);
  await sleep(ms);
  finger(b, "pointerup", 0, 0);
  await sleep(700); // it coasts to a stop
}

/** Calls `step` with 0 to 1 on every animation frame for `ms`. */
function over(ms, step) {
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      step(k);
      if (k < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  });
}

async function drag(ms) {
  const el = stage(), w = window.innerWidth, h = window.innerHeight;
  const at = (k) => [w * (0.5 + 0.35 * Math.sin(k * Math.PI * 2)), h * (0.45 + 0.04 * Math.sin(k * Math.PI * 4))];
  finger(el, "pointerdown", ...at(0));
  await over(ms, (k) => finger(el, "pointermove", ...at(k)));
  finger(el, "pointerup", ...at(1));
}

/** Passes the pointer over the scene, row by row, so whatever answers to pointing does. */
async function sweep(ms) {
  const el = stage(), w = window.innerWidth, h = window.innerHeight, rows = 5;
  await over(ms, (k) => {
    const r = Math.min(rows - 1, Math.floor(k * rows)), x = k * rows - r;
    finger(el, "pointermove", w * (0.03 + 0.94 * (r % 2 ? 1 - x : x)), h * (0.18 + 0.1 * r));
  });
  el.parentElement.dispatchEvent(new PointerEvent("pointerleave", { pointerId: ID, pointerType: "mouse" }));
}

const topOf = (id) => document.getElementById(id).getBoundingClientRect().top + window.scrollY;
const pageEnd = () => document.documentElement.scrollHeight - window.innerHeight;

/** Scrolls like a finger: new positions every 20 to 35 ms, not one per frame. */
async function scroll(to, ms) {
  const from = window.scrollY, t0 = performance.now();
  for (let i = 0, k = 0; k < 1; i++) {
    k = Math.min(1, (performance.now() - t0) / ms);
    window.scrollTo({ top: from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * k)), behavior: "instant" });
    await sleep([20, 28, 35, 22][i % 4]);
  }
  await sleep(400);
}

function slide(value) {
  const el = here().querySelector('input[type="range"]');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Is the page at rest in the Quadplane stop, and does it stay there? */
async function stays() {
  const y = window.scrollY;
  await sleep(900);
  return get().stop === 1 && walk.index === 1 && walk.travel === 0 && Math.abs(window.scrollY - y) < 2;
}

/** Stops the scroll at `part` of a screen before (-) or after (+) the Quadplane stop's start, then flies from there. */
async function flyFrom(part) {
  await scroll(topOf("quadplane") + part * window.innerHeight, 1200);
  panel("Controls", true);
  await sleep(400);
  const y0 = craft.yaw;
  await hold("Turn left", 2500);
  return craft.yaw - y0 > 15 && stays();
}

const nightIs = (v) => () => Math.abs(light.night.value - v) < 0.01;

/**
 * at: the stop it happens at; run: what is measured, answering false if the control did not do its work.
 * `go` is HangarStage's own jump to a stop.
 */
export const steps = (go) => [
  { name: "scroll", at: "aircraft", run: async () => {
    await scroll(topOf("quadplane"), 2000);
    const there = walk.index + walk.travel;
    await scroll(topOf("aircraft"), 2000);
    return there > 0.9 && walk.index + walk.travel < 0.1;
  } },
  { name: "menu jumps", at: "aircraft", run: async () => {
    for (const id of ["wall", "logbook", "quadplane"]) { go(id); await sleep(1800); }
    return get().stop === 1;
  } },
  { name: "half in", at: "aircraft", run: () => flyFrom(-0.3) },
  { name: "half out", at: "quadplane", run: () => flyFrom(1) },
  { name: "half, view", at: "aircraft", run: async () => {
    await scroll(topOf("quadplane") - 0.3 * window.innerHeight, 1200);
    await drag(1500);
    return get().turned && stays();
  } },
  { name: "Next, fly", at: "aircraft", run: async () => {
    here().querySelector('a[href="#quadplane"]').click();
    await sleep(1700);
    panel("Controls", true);
    const y0 = craft.yaw;
    await hold("Turn left", 2500);
    return craft.yaw - y0 > 15 && stays();
  } },
  { name: "fly: turn", at: "quadplane", before: async () => {
    panel("Controls", true);
    await until(() => craft.flown, 12000); // it lifts off first; on its cart it does not answer
  }, run: async () => {
    const y0 = craft.yaw;
    await hold("Turn left", 1200);
    const left = craft.yaw - y0;
    await hold("Turn right", 1200);
    return left > 15 && craft.yaw < y0 + left - 15;
  } },
  { name: "fly: move", at: "quadplane", run: async () => {
    const seen = [];
    for (const b of ["Forward", "Back", "Left", "Right"]) { const p = [...craft.pos]; await hold(b, 700); seen.push(Math.hypot(...craft.pos.map((v, i) => v - p[i]))); }
    return seen.every((d) => d > 0.03);
  } },
  { name: "fly: height", at: "quadplane", run: async () => {
    const y0 = craft.pos[1];
    await hold("Climb", 900);
    const up = craft.pos[1] - y0;
    await hold("Descend", 900);
    return up > 0.03 && craft.pos[1] < y0 + up - 0.03;
  } },
  { name: "turn 360", at: "quadplane", run: async () => {
    const y0 = craft.yaw;
    press("Turn 360");
    return until(() => craft.yaw - y0 > 355, 12000);
  } },
  { name: "reset", at: "quadplane", before: () => hold("Forward", 500), run: async () => {
    press("Reset");
    return until(() => Math.hypot(...craft.pos) < 0.02 && Math.abs(craft.yaw - Math.round(craft.yaw / 360) * 360) < 1, 8000);
  } },
  { name: "rotor tilt", at: "quadplane", before: () => press("Explode"), run: async () => {
    await over(1500, (k) => slide(k));
    const full = get().tilt;
    await over(1500, (k) => slide(1 - k));
    return full === 1 && get().tilt === 0;
  } },
  { name: "take apart", at: "quadplane", run: async () => { press("Take it apart"); return (await until(() => craft.apart > 0.98, 12000)) && (await sleep(500), true); } },
  { name: "put back", at: "quadplane", run: async () => { press("Put it back"); return (await until(() => craft.apart < 0.02, 12000)) && (await sleep(1200), true); } },
  { name: "drag view", at: "quadplane", before: () => { press("Flight"); panel("Controls", false); }, run: async () => {
    await drag(3000);
    const was = get().turned;
    const b = named(document, "Reset view");
    b?.click();
    await sleep(1000);
    return was && !!b && !get().turned;
  } },
  { name: "text panel", at: "quadplane", run: async () => {
    panel("Details", true); await sleep(900);
    panel("Details", false); await sleep(700);
    press("Hide text"); await sleep(1000);
    const hidden = !get().sheet;
    press("Show text"); await sleep(1000);
    return hidden && get().sheet;
  } },
  { name: "night on", at: "quadplane", run: async () => { named(document, "Night").click(); return (await until(nightIs(1), 30000)) && (await sleep(500), true); } },
  { name: "night off", at: "quadplane", run: async () => { named(document, "Night").click(); return (await until(nightIs(0), 30000)) && (await sleep(500), true); } },
  { name: "screens", at: "desk", run: async () => {
    let lit = false;
    const off = useHangar.subscribe((s) => { lit ||= !!s.screen; });
    await sweep(3000);
    off();
    return lit;
  } },
  { name: "case tabs", at: "ai-gcs", before: () => panel("Details", true), run: async () => {
    const tabs = [...here().querySelectorAll("[role=tab]")];
    for (const t of tabs) { t.click(); await sleep(500); }
    const last = tabs.at(-1)?.getAttribute("aria-selected") === "true";
    panel("Details", false); await sleep(700);
    return last;
  } },
  { name: "tool groups", at: "toolbox", before: () => panel("Details", true), run: async () => {
    const chips = [...here().querySelectorAll('[role="group"] button[aria-pressed]')];
    let worked = chips.length > 0;
    for (const c of chips) { c.click(); await sleep(1700); worked &&= !!get().focus; }
    chips.at(-1)?.click();
    await sleep(1600);
    return worked && !get().focus;
  } },
  { name: "tool tags", at: "toolbox", before: () => panel("Details", false), run: async () => {
    let met = false;
    await Promise.all([sweep(3000), until(() => (met ||= document.body.style.cursor === "pointer"), 2900)]);
    return met;
  } },
  { name: "takeoff", at: "contact", run: async () => {
    await scroll(pageEnd(), 3000);
    const out = walk.local;
    await scroll(topOf("contact"), 3000);
    return out > 0.9 && walk.local < 0.1;
  } },
  { name: "free roam", at: "quadplane", run: async () => {
    named(document, "360°").click();
    await sleep(1400);
    const on = get().roam;
    await drag(2500);
    await over(1500, (k) => stage().dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: k < 0.5 ? -14 : 14 })));
    press("Back to the tour", document);
    await sleep(1500);
    return on && !get().roam;
  } },
];
