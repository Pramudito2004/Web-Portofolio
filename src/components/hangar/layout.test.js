import { describe, expect, it } from "vitest";
import { AIRCRAFT_BOX, CLEAR, ROOM, STOPS, ease, locate, mixPose, stopPose, walkPose } from "./layout";

const SCREENS = { phone: 390 / 844, smallPhone: 360 / 640, tablet: 768 / 1024, square: 1.05, laptop: 1440 / 900, desktop: 1920 / 1080, ultrawide: 3440 / 1440 };

const gap = (p) => Math.hypot(...p.map((v, i) => Math.max(AIRCRAFT_BOX.min[i] - v, 0, v - AIRCRAFT_BOX.max[i])));
const inside = (p) => Math.abs(p[0]) < ROOM.x && p[1] > 0.4 && p[1] < ROOM.eave && p[2] > ROOM.back && p[2] < ROOM.front;

describe.each(Object.entries(SCREENS))("camera on %s", (_, aspect) => {
  it("walks the whole tour without touching the aircraft or the walls", () => {
    for (let index = 0; index < STOPS.length; index++) {
      for (let k = 0; k <= 1; k += 0.05) {
        const poses = [walkPose({ index, local: k, travel: 0 }, aspect)];
        if (index < STOPS.length - 1) poses.push(walkPose({ index, local: 1, travel: k }, aspect));
        for (const { pos } of poses) {
          expect(inside(pos), `${STOPS[index].id} ${k} ${pos}`).toBe(true);
          expect(gap(pos), `${STOPS[index].id} ${k} ${pos}`).toBeGreaterThan(0.4);
        }
      }
    }
  });

  it("can jump straight between any two stops", () => {
    for (const a of STOPS) for (const b of STOPS) for (let k = 0; k <= 1; k += 0.05) {
      const { pos } = mixPose(stopPose(a, aspect), stopPose(b, aspect), k, 1);
      expect(inside(pos), `${a.id}>${b.id} ${k} ${pos}`).toBe(true);
      expect(gap(pos), `${a.id}>${b.id} ${k} ${pos}`).toBeGreaterThan(0.3);
    }
  });
});

it("turns to the right all the way round after the first stops", () => {
  const yaw = STOPS.slice(2).map((s) => stopPose(s, 1.6).yaw);
  for (const i of [0, 3, 5, 7]) {
    const turn = Math.atan2(Math.sin(yaw[i + 1] - yaw[i]), Math.cos(yaw[i + 1] - yaw[i]));
    expect(turn).toBeLessThan(0.35);
  }
});

it("holds while a section is pinned and travels in between", () => {
  const sections = [{ top: 0, height: 150 }, { top: 150, height: 150 }];
  expect(locate(0, 100, sections)).toEqual({ index: 0, local: 0, travel: 0 });
  expect(locate(25, 100, sections)).toEqual({ index: 0, local: 0.5, travel: 0 });
  expect(locate(100, 100, sections)).toEqual({ index: 0, local: 1, travel: 0.5 });
  expect(locate(150, 100, sections)).toEqual({ index: 1, local: 0, travel: 0 });
  expect(locate(999, 100, sections)).toEqual({ index: 1, local: 1, travel: 0 });
});

describe("travel around the aircraft", () => {
  const plan = (pos) => Math.hypot(pos[0] - CLEAR.x, pos[2] - CLEAR.z);
  for (const aspect of [1.78, 0.5]) {
    it(`goes round the nose, not over it (aspect ${aspect})`, () => {
      for (let i = 0; i < STOPS.length - 1; i++) {
        const a = stopPose(STOPS[i], aspect, 1), b = stopPose(STOPS[i + 1], aspect, 0);
        const floor = Math.min(CLEAR.radius, plan(a.pos), plan(b.pos)) - 0.25;
        for (let k = 0; k <= 1; k += 0.02) {
          const { pos } = walkPose({ index: i, local: 1, travel: k }, aspect);
          expect(plan(pos), `${STOPS[i].id}>${STOPS[i + 1].id} ${k.toFixed(2)} ${pos.map((v) => v.toFixed(2))}`).toBeGreaterThan(floor);
        }
      }
    });
  }

  it("eases gently and stays continuous", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBeCloseTo(1);
    expect(ease(0.5)).toBeCloseTo(0.5);
    let last = walkPose({ index: 1, local: 1, travel: 0 }, 1.78).pos;
    for (let k = 0.01; k <= 1; k += 0.01) {
      const { pos } = walkPose({ index: 1, local: 1, travel: k }, 1.78);
      expect(Math.hypot(...pos.map((v, i) => v - last[i]))).toBeLessThan(0.2);
      last = pos;
    }
  });
});
