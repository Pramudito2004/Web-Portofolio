// The sums behind the phone speed test (SpeedTest.jsx). Plain functions, tested in speed.test.js.

const MISSED = 25; // ms: a frame that missed a refresh of a 60 Hz screen

function stats(gaps) {
  if (!gaps.length) return null;
  const sorted = [...gaps].sort((a, b) => a - b);
  return {
    n: gaps.length,
    avg: (1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0),
    low: 1000 / sorted[Math.floor(0.95 * (sorted.length - 1))], // the slowest 5% of frames
    worst: sorted[sorted.length - 1],
    slow: gaps.filter((g) => g > MISSED).length,
  };
}

/**
 * frames: { t, stop, dpr, quality, moved }, one per drawn frame; `stop` = index into the names given; `moved` = part of a movement of the camera or
 * the aircraft (pacer in pace.js). Only gaps inside a movement say how fast the device is. Between them the
 * canvas sleeps, or draws the fan and dust at 30 on purpose; those are counted apart.
 */
export function summarise(frames, stops) {
  const per = stops.map(() => []);
  const moving = [], waiting = [], changes = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i];
    if (b.dpr !== a.dpr || b.quality !== a.quality) changes.push(`${stops[b.stop]}: DPR ${a.dpr} -> ${b.dpr}, ${a.quality} -> ${b.quality}`);
    const gap = b.t - a.t;
    // the first frame after a sleep is not `moved`: its gap is the sleep (SpeedTest.jsx)
    if (a.moved && b.moved) {
      per[b.stop].push(gap);
      moving.push(gap);
    } else if (!a.moved && !b.moved && gap < 100) waiting.push(gap);
  }
  return { per: per.map(stats), moving: stats(moving), waiting: stats(waiting), changes };
}

const num = (v, n) => v.toFixed(0).padStart(n);
const row = (name, r) => `${name.padEnd(12)}${num(r.avg, 5)}${num(r.low, 7)}${num(r.worst, 7)}${num(r.slow, 7)}${num(r.n, 8)}`;

/** freezes: { ms, stop }, every stretch in which the whole page stood still. `what` names the first column. */
export function table(name, sum, freezes, stops, what = "stop") {
  return [
    `${name} (in motion)`,
    `${what.padEnd(12)}  fps  5%low  worst  >25ms  frames`,
    ...stops.flatMap((s, i) => (sum.per[i] ? [row(s, sum.per[i])] : [])),
    ...(sum.moving ? [row("TOTAL", sum.moving)] : []),
    `fan and dust alone (paced at 30): ${sum.waiting ? `${sum.waiting.avg.toFixed(0)} fps` : "-"}`,
    `freezes over 100 ms: ${freezes.length ? freezes.map((f) => `${f.ms.toFixed(0)} ms at ${stops[f.stop]}`).join(", ") : "none"}`,
    `changes: ${sum.changes.length ? sum.changes.join("; ") : "none"}`,
  ].join("\n");
}
