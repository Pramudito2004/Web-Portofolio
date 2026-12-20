import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { again, giveUp, measureRefresh, pace, pacer, steps } from "./pace";

// A screen with a fixed refresh and a canvas that behaves like React Three Fiber's: draw() asks for an
// animation frame, and the picture is drawn in it. `onDrawn(ask)` runs after each drawn frame.
function screen(refresh, onDrawn, seconds = 1, live = []) {
  let queue = [], t = 0, pending = false;
  const drawn = [];
  pace.refresh = refresh;
  vi.stubGlobal("document", { hidden: false, timeline: { get currentTime() { return t; } } });
  vi.stubGlobal("requestAnimationFrame", (f) => queue.push(f));
  const p = pacer(() => {
    if (pending) return;
    pending = true;
    queue.push(() => { pending = false; drawn.push(t); live.push(p.drew(t)); onDrawn(p.ask, t); });
  });
  p.ask();
  for (let i = 0; i < (seconds * 1000) / refresh; i++) {
    t = i * refresh;
    const now = queue;
    queue = [];
    now.forEach((f) => f(t));
    vi.advanceTimersByTime(refresh);
  }
  return drawn;
}
const gaps = (d) => d.slice(1).map((t, i) => t - d[i]);

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); pace.refresh = 1000 / 60; pace.relaxed = false; });

describe("frames in motion", () => {
  it.each([[60, 60], [90, 90], [120, 60], [144, 72], [165, 82.5], [240, 80], [30, 30]])("on a %i Hz screen draws an even %f a second", (hz, want) => {
    const g = gaps(screen(1000 / hz, (ask) => ask()));
    expect(1000 / g[0]).toBeCloseTo(want, 0);
    expect(Math.max(...g) - Math.min(...g)).toBeLessThan(0.01); // even, not 6 and 18 ms by turns
  });
  it("answers at once after a rest", () => {
    pace.refresh = 1000 / 165;
    const draw = vi.fn();
    vi.stubGlobal("document", { timeline: { currentTime: 5000 } });
    const p = pacer(draw);
    p.drew(1000);
    p.ask();
    expect(draw).toHaveBeenCalledTimes(1);
    expect(steps()).toBe(2);
  });
});

it("reads a fast screen right even while the device is busy loading", () => {
  const read = (gaps) => {
    let queue = [], t = 0;
    vi.stubGlobal("requestAnimationFrame", (f) => queue.push(f));
    measureRefresh();
    for (let i = 0; queue.length; i++) { const now = queue; queue = []; now.forEach((f) => f(t)); t += gaps[i % gaps.length]; }
  };
  read([25, 33.3, 16.7, 50, 25]); // loading: never on time
  read([8.3, 16.7, 8.3]);
  expect(pace.refresh).toBeCloseTo(8.3);
  read([50, 33.3]); // busy again: the reading stands
  expect(pace.refresh).toBeCloseTo(8.3);
});

describe("ambient frames", () => {
  it.each([60, 30])("draws 30 a second on a %i Hz screen", (hz) => {
    const n = screen(1000 / hz, (ask) => setTimeout(() => again(ask), 3), 2).length / 2;
    expect(n).toBeGreaterThanOrEqual(29);
    expect(n).toBeLessThanOrEqual(31);
  });
});

it.each([[60, 60], [120, 60], [165, 82.5]])("keeps up with a mover that asks just before each drawing, on %i Hz", (hz, want) => {
  // The camera's glide after the finger runs in an animation frame of its own, ahead of the canvas's: its ask
  // was used up by the frame about to be drawn, none was left for the next, and every second one went missing.
  let queue = [], t = 0, pending = false;
  const drawn = [];
  pace.refresh = 1000 / hz;
  vi.stubGlobal("document", { timeline: { get currentTime() { return t; } } });
  vi.stubGlobal("requestAnimationFrame", (f) => queue.push(f));
  const p = pacer(() => {
    if (pending) return;
    pending = true;
    queue.push(() => { pending = false; drawn.push(t); p.drew(t); });
  });
  let gliding = true;
  const glide = () => { if (gliding) { queue.push(glide); p.ask(); } };
  glide();
  const run = (n) => { for (let i = 0; i < n; i++) { t += pace.refresh; const now = queue; queue = []; now.forEach((f) => f(t)); } };
  run(hz);
  const g = gaps(drawn.slice(2));
  expect(1000 / Math.max(...g)).toBeCloseTo(want, 0);
  gliding = false;
  run(10);
  const n = drawn.length;
  run(30);
  expect(drawn.length).toBe(n); // and the canvas rests again
});

it("does not take the fan and dust for a movement that comes late", () => {
  // Safari's timeline clock stands still between frames, as it does in screen(): their frames, 33 ms apart on a
  // 60 Hz phone, once counted as late ones and cost the visitor the reflection while reading.
  const live = [];
  screen(1000 / 60, (ask) => setTimeout(() => again(ask), 3), 2, live);
  expect(live.length).toBeGreaterThan(30);
  expect(live.filter(Boolean)).toHaveLength(0);
  const moving = [];
  screen(1000 / 60, (ask) => { again(ask); ask(); }, 1, moving); // the camera moves past the fan
  expect(moving.slice(1).every(Boolean)).toBe(true);
});

describe("a device that falls behind", () => {
  const late = { late: 0.4, fps: 60, dpr: 1.75, high: true };
  it("on a fast screen lowers the rate first, and evenly", () => {
    pace.refresh = 1000 / 165;
    expect(giveUp(late)).toBe("rate");
    pace.relaxed = true;
    const g = gaps(screen(1000 / 165, (ask) => ask()));
    expect(1000 / g[0]).toBeCloseTo(55, 0);
    expect(Math.max(...g) - Math.min(...g)).toBeLessThan(0.01);
  });
  it("never drops a 60 or 120 Hz screen to 30 or 40", () => {
    pace.relaxed = true;
    for (const hz of [60, 120]) { pace.refresh = 1000 / hz; expect(1000 / pace.refresh / steps()).toBeCloseTo(60); }
  });
  it("keeps the picture sharp and the reflection on while it still moves well", () => {
    expect(giveUp(late)).toBe("pixels"); // 60 Hz: from 1.75 to 1.5
    expect(giveUp({ ...late, dpr: 1.5 })).toBe(null);
    expect(giveUp({ ...late, late: 0.1 })).toBe(null);
  });
  it("gives up the reflection, then the pixels, only when truly slow", () => {
    expect(giveUp({ ...late, dpr: 1.5, fps: 30 })).toBe("quality");
    expect(giveUp({ ...late, dpr: 1.5, fps: 30, high: false })).toBe("pixels");
    expect(giveUp({ ...late, dpr: 1, fps: 30, high: false })).toBe(null);
  });
});
