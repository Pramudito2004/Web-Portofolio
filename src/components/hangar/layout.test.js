import { describe, expect, it } from "vitest";
import { AIRCRAFT_BOX, CLEAR, ROAM, ROOM, STOPS, ease, latch, locate, mixPose, orbitPose, resting, roamPose, stopPose, walkPose } from "./layout";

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
  expect(locate(149, 100, sections)).toEqual({ index: 1, local: 0, travel: 0 }); // a phone rounds the jump a pixel short
  expect(locate(999, 100, sections)).toEqual({ index: 1, local: 1, travel: 0 });
});

it("holds on to a stop until the visitor is well on the way to the next", () => {
  expect([1.3, 1.59].map((at) => latch(at, 1))).toEqual([1, 1]);
  expect(latch(1.61, 1)).toBe(2);
  expect(latch(1.45, 2)).toBe(2);
  expect(latch(1.39, 2)).toBe(1);
  expect(latch(6, 1)).toBe(6); // a jump is a jump
});

it("rests a page left partway inside its stop, and leaves one that rests there alone", () => {
  const sections = [{ top: 0, height: 160 }, { top: 160, height: 160 }, { top: 320, height: 210 }];
  expect(resting(130, 1, 100, sections)).toBe(164);
  expect(resting(290, 1, 100, sections)).toBe(216);
  expect(resting(190, 1, 100, sections)).toBe(190);
  expect(resting(400, 2, 100, sections)).toBe(324);
  for (const [y, i] of [[130, 1], [290, 1], [90, 0], [300, 2]]) {
    const place = locate(resting(y, i, 100, sections), 100, sections);
    expect([place.index, place.travel]).toEqual([i, 0]);
    expect(resting(resting(y, i, 100, sections), i, 100, sections)).toBe(resting(y, i, 100, sections)); // settled once, settled for good
  }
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

describe("orbiting by hand", () => {
  const turns = Array.from({ length: 73 }, (_, i) => (i / 72) * Math.PI * 2);
  const looksAt = (pose, at) => {
    const d = at.map((v, i) => v - pose.pos[i]);
    const yaw = Math.atan2(-d[0], -d[2]);
    expect(Math.abs(Math.atan2(Math.sin(yaw - pose.yaw), Math.cos(yaw - pose.yaw)))).toBeLessThan(1e-9);
  };

  it.each([1.78, 0.5])("goes all the way round the aircraft inside the room (aspect %s)", (aspect) => {
    for (const id of ["aircraft", "quadplane"]) {
      const base = stopPose(STOPS.find((s) => s.id === id), aspect);
      for (const turn of turns) {
        for (const tilt of [-0.5, 0, 0.9]) {
          const p = orbitPose(base, { turn, tilt, zoom: 1 });
          expect(inside(p.pos)).toBe(true);
          expect(Math.hypot(p.pos[0] - CLEAR.x, p.pos[2] - CLEAR.z)).toBeGreaterThanOrEqual(CLEAR.radius - 1e-9);
          looksAt(p, base.at);
        }
      }
    }
  });

  it("changes nothing without a turn, and a whole turn comes back to the start", () => {
    const base = stopPose(STOPS[1], 1.78);
    const still = orbitPose(base, { turn: 0, tilt: 0, zoom: 1 });
    const round = orbitPose(base, { turn: Math.PI * 2, tilt: 0, zoom: 1 });
    still.pos.forEach((v, i) => expect(v).toBeCloseTo(base.pos[i], 9));
    round.pos.forEach((v, i) => expect(v).toBeCloseTo(base.pos[i], 9));
  });

  it("free roam stays in the room at any angle and zoom", () => {
    const from = stopPose(STOPS.at(-1), 1.78);
    for (const turn of turns) {
      for (const zoom of [0.45, 1, 1.7]) {
        const p = roamPose(from, { turn, tilt: 0.3, zoom });
        expect(inside(p.pos)).toBe(true);
        looksAt(p, ROAM.at);
        expect(p.shift).toEqual([0, 0]);
      }
    }
  });
});
