import { describe, expect, it } from "vitest";
import { AIRCRAFT_Y } from "./layout";
import { INDOORS, SAFE, STRIP, climbPitch, drift, inside, steer, stripped, takeoff, turn } from "./flight";

const samples = Array.from({ length: 401 }, (_, i) => i / 400);

describe("takeoff", () => {
  it("starts on the cart with the rotors still", () => {
    const p = takeoff(0);
    expect(p.y).toBeCloseTo(AIRCRAFT_Y);
    expect([p.x, p.z, p.front, p.rear, p.tilt]).toEqual([0, 0, 0, 0, 0]);
  });

  it("spins up before it leaves the cart", () => {
    expect(takeoff(0.1).y).toBeCloseTo(AIRCRAFT_Y);
    expect(takeoff(0.1).front).toBeCloseTo(1);
  });

  it("stays inside the limits while under the roof", () => {
    for (const k of samples) {
      const p = takeoff(k);
      if (p.z > INDOORS.z) continue;
      expect(p.y).toBeLessThanOrEqual(INDOORS.y);
      expect(Math.abs(p.pitch)).toBeLessThanOrEqual(INDOORS.pitch);
      expect(Math.abs(p.roll)).toBeLessThanOrEqual(INDOORS.roll);
      expect(Math.abs(p.x)).toBeLessThan(0.01); // on the taxi line
    }
  });

  it("never rolls backwards or sinks", () => {
    for (let i = 1; i < samples.length; i++) {
      expect(takeoff(samples[i]).z).toBeGreaterThanOrEqual(takeoff(samples[i - 1]).z - 1e-9);
      expect(takeoff(samples[i]).y).toBeGreaterThanOrEqual(takeoff(samples[i - 1]).y - 1e-9);
    }
  });

  it("has its rotors forward only once past the door", () => {
    for (const k of samples) {
      const p = takeoff(k);
      if (p.z < INDOORS.z - 1) expect(p.tilt).toBeLessThanOrEqual(0.3);
    }
  });

  it("banks to the right, away from the text", () => {
    const p = takeoff(1);
    expect(p.roll).toBeGreaterThan(15);
    expect(p.x).toBeLessThan(-10);
    expect(p.gone).toBe(true);
  });

  it("stays on the cart with reduced motion", () => {
    expect(takeoff(0.7, true).y).toBeCloseTo(AIRCRAFT_Y);
    expect(takeoff(0.7, true).gone).toBe(false);
  });
});

describe("hover", () => {
  it("drifts about 2 cm and 1 degree", () => {
    for (let t = 0; t < 120; t += 0.37) {
      const d = drift(t);
      expect(Math.abs(d.x)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(d.y)).toBeLessThanOrEqual(0.015);
      expect(Math.abs(d.roll)).toBeLessThanOrEqual(1);
    }
  });

  it("keeps a visitor's request inside the safe box", () => {
    expect(inside({ x: 9, y: -1, z: -9, yaw: 3 })).toEqual({ x: SAFE.x[1], y: SAFE.y[0], z: SAFE.z[0], yaw: 3 });
  });

  it("leans before it travels, and settles on the target within limits", () => {
    const s = { pos: [0, 0, 0], vel: [0, 0, 0], pitch: 0, roll: 0 };
    steer(s, [0, 0, 0.4], 0, 1 / 30);
    expect(s.pitch).toBeLessThan(0); // nose down to go forward
    expect(s.pos[2]).toBeLessThan(0.001); // has barely moved yet
    for (let i = 0; i < 30 * 12; i++) {
      steer(s, [0.3, 0.2, 0.4], 0.8, 1 / 30);
      expect(Math.abs(s.pitch)).toBeLessThanOrEqual(INDOORS.pitch);
      expect(Math.abs(s.roll)).toBeLessThanOrEqual(INDOORS.roll);
    }
    expect(s.pos[0]).toBeCloseTo(0.3, 1);
    expect(s.pos[1]).toBeCloseTo(0.2, 1);
    expect(s.pos[2]).toBeCloseTo(0.4, 1);
  });
});

describe("turning", () => {
  it("builds the turn up and lets it die away, banking into it", () => {
    const s = { yaw: 0, yawRate: 0 };
    const rates = [], banks = [];
    for (let i = 0; i < 600; i++) {
      banks.push(turn(s, 90, 1 / 60));
      rates.push(s.yawRate);
    }
    expect(rates[0]).toBeLessThan(10); // no jump at the start
    expect(Math.max(...rates)).toBeLessThanOrEqual(60);
    expect(s.yaw).toBeCloseTo(90, 1);
    expect(Math.abs(s.yawRate)).toBeLessThan(0.5);
    expect(Math.min(...banks)).toBeLessThan(-1); // turning left dips the left wing
    expect(Math.min(...banks)).toBeGreaterThanOrEqual(-INDOORS.roll);
  });

  it("stops on the heading without swinging past it, for a tap and for a whole circle", () => {
    for (const target of [30, -30, 360]) {
      const s = { yaw: 0, yawRate: 0 };
      let furthest = 0, settledAt = -1;
      for (let i = 0; i < 60 * 12; i++) {
        turn(s, target, 1 / 60);
        furthest = Math.max(furthest, s.yaw * Math.sign(target));
        if (settledAt < 0 && s.yaw === target && s.yawRate === 0) settledAt = i / 60;
      }
      expect(furthest).toBeLessThanOrEqual(Math.abs(target) + 0.5);
      expect(settledAt).toBeGreaterThan(0);
      expect(settledAt).toBeLessThan(Math.abs(target) === 360 ? 9 : 3);
    }
  });

  it("noses up a little when climbing and down when descending", () => {
    expect(climbPitch(0.3)).toBeGreaterThan(0);
    expect(climbPitch(-0.3)).toBeLessThan(0);
    expect(Math.abs(climbPitch(5))).toBeLessThanOrEqual(2.5);
  });
});

describe("taking it apart", () => {
  it("lifts the covers first and the rotors last, and puts every part back", () => {
    const n = STRIP.length;
    expect(stripped(0.2, 0, n)).toBeGreaterThan(stripped(0.2, n - 1, n));
    for (let i = 0; i < n; i++) {
      expect(stripped(0, i, n)).toBe(0);
      expect(stripped(1, i, n)).toBe(1);
    }
  });
});
