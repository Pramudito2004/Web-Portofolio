import { expect, it } from "vitest";
import { summarise, table } from "./speed";

const run = (t0, gap, n, moved, stop = 0) => Array.from({ length: n }, (_, i) => ({ t: t0 + i * gap, stop, dpr: 1.5, quality: "high", moved }));

it("does not count the paced frames of a still camera against the device", () => {
  const s = summarise([...run(0, 16.67, 60, true), ...run(1100, 50, 40, false), ...run(3200, 16.67, 60, true, 1)], ["a", "b"]);
  expect(s.moving.avg).toBeCloseTo(60, 0);
  expect(s.moving.worst).toBeLessThan(17);
  expect(s.waiting.avg).toBeCloseTo(20, 0);
});

it("keeps a long frame inside a movement", () => {
  const frames = run(0, 16.67, 30, true);
  frames.push({ ...frames[29], t: frames[29].t + 500 });
  const s = summarise(frames, ["a"]);
  expect(s.moving.worst).toBeCloseTo(500);
  expect(table("DAY", s, [{ ms: 500, stop: 0 }], ["a"])).toContain("500 ms at a");
});
