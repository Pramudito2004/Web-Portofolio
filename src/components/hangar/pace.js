// When the canvas draws. It sleeps until something asks (frameloop "demand"); this file decides how soon
// an asked frame comes, so that movement is even.

// On a fast screen, drawing at every refresh is more than most laptops can keep up with, and frames that
// take 6 ms, then 18, then 12 look worse than a lower rate that holds. So every nth refresh is drawn:
// 60 a second on a 60 or 120 Hz screen, 72 at 144 Hz, 82 at 165 Hz.
const AIM = 75; // frames per second to come near to
// refresh: ms between two refreshes of this screen (measureRefresh). relaxed: the device could not hold the
// rate above, so one more refresh is skipped each time: 55 at 165 Hz, 48 at 144 Hz.
export const pace = { refresh: 1000 / 60, relaxed: false };
const RELAXED = 47; // frames per second the relaxed rate must still reach; at 60, 90 and 120 Hz it cannot
const base = () => Math.max(1, Math.round(1000 / pace.refresh / AIM));
const canRelax = () => 1000 / pace.refresh / (base() + 1) >= RELAXED;
export const steps = () => base() + (pace.relaxed && canRelax() ? 1 : 0);
/** The time a frame in motion should take on this screen, in ms. */
export const goal = () => steps() * pace.refresh;

export const SHARP = 1.5; // pixel ratio that is kept as long as the picture moves well enough
const LATE = 0.15; // share of late frames that shows as unevenness
const SLOW = 40; // frames per second: only below this is a plainer picture the better bargain

/**
 * What a device that falls behind gives up next, or null. The visitor sees a blurred picture all the time
 * and a lower, even frame rate hardly at all, so the rate goes first and sharpness stays at SHARP or more.
 * Only a device that is truly slow then loses the reflection, and the rest of its sharpness last.
 */
export function giveUp({ late, fps, dpr, high }) {
  if (late <= LATE) return null;
  if (!pace.relaxed && canRelax()) return "rate";
  if (dpr > SHARP) return "pixels";
  if (fps >= SLOW) return null;
  if (high) return "quality";
  return dpr > 1 ? "pixels" : null;
}

/** The start of the current animation frame. */
export const frameTime = () => document.timeline?.currentTime ?? performance.now();

let ambient = false; // the frame being asked for is for the fan and dust only (again)

/**
 * Wraps the canvas's own "draw on the next animation frame". `ask` may be called as often as needed;
 * `drew` is told about every drawn frame and answers whether it belonged to a running movement
 * (asked for right after the frame before), and not to a canvas that had been resting or that only turns the fan.
 */
export function pacer(draw) {
  let last = -Infinity, first = null, waiting = false, asked = -1;
  const due = (t) => t - last >= (steps() - 0.5) * pace.refresh;
  const tick = (t) => {
    if (!due(t + pace.refresh)) { requestAnimationFrame(tick); return; }
    waiting = false;
    draw();
  };
  const plan = (t) => {
    if (waiting) return;
    if (steps() === 1 || due(t)) { draw(); return; }
    waiting = true;
    requestAnimationFrame(tick);
  };
  return {
    ask() {
      const t = frameTime();
      if (!ambient) { first ??= t; asked = t; }
      plan(t);
    },
    drew(t) {
      const live = first !== null && first - last <= pace.refresh * 1.5;
      last = t;
      first = null;
      // Something that moves in an animation frame of its own asked just ahead of this drawing, which used that
      // ask up. It will move again, so the next frame is kept going; one more than needed at the very end.
      if (asked === t) plan(t);
      return live;
    },
  };
}

let measured = false;

/**
 * Reads the screen's refresh from a run of animation frames. A busy device only ever makes them late, so the
 * quick ones tell, and of several readings the quickest: `afresh` forgets the earlier ones.
 */
export function measureRefresh(afresh = false, frames = 40) {
  const times = [];
  const tick = (t) => {
    times.push(t);
    if (times.length <= frames) { requestAnimationFrame(tick); return; }
    const gaps = times.slice(1).map((v, i) => v - times[i]).sort((a, b) => a - b);
    const now = Math.min(50, Math.max(4, gaps[Math.floor(frames * 0.1)]));
    pace.refresh = afresh || !measured ? now : Math.min(pace.refresh, now);
    measured = true;
  };
  requestAnimationFrame(tick);
}

// Small life in the room that nobody follows with their eyes (the fan, the dust) asks for its frames here:
// about 30 a second, and none while the tab is hidden.
let timer = 0;
// The asked frame is drawn at the screen's next refresh, so the timer has to end before that refresh.
// A full 1/30 s always ended just after it, and a 60 Hz phone drew 20 frames a second.
const LEAD = 12; // ms

export function again(invalidate, fps = 30) {
  if (timer || (typeof document !== "undefined" && document.hidden)) return;
  timer = setTimeout(() => {
    timer = 0;
    ambient = true;
    invalidate();
    ambient = false;
  }, 1000 / fps - LEAD);
}
