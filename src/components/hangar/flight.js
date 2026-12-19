// How the quadplane moves, in metres, degrees and seconds. Pure maths: no three.js, no React.
// Axes as in layout.js: nose towards +Z (the door), up +Y, left wing +X.
//   pitch > 0  nose up          roll > 0  right wing down (a bank to the right, -X on screen)
//   yaw > 0    nose turns left  tilt      front rotors, 0 straight up .. 1 forward
import { AIRCRAFT_Y } from "./layout";

export const HOVER = 0.35; // gentle hover above the cart
export const INDOORS = { z: 7, y: 2.6, pitch: 5, roll: 3 }; // limits while under the roof
// Where the visitor may fly it in the Quadplane stop, as offsets from the hover point.
export const SAFE = { x: [-0.65, 0.65], y: [0, 0.6], z: [-0.55, 0.55] };
// One tap on the pilot pad. Holding a button flies on at HOLD speed until it is let go.
export const STEP = { move: 0.25, climb: 0.15, turn: 30 };
export const HOLD = { speed: 0.28, climb: 0.18, rate: 45 }; // m/s, m/s, degrees/s

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

// The takeoff through the door, driven by scroll in the last stop (k = 0..1).
// k, x, y, z, pitch, roll, yaw, tilt, front rpm, rear rpm (1 = hover power)
const TAKEOFF = [
  [0.0, 0, AIRCRAFT_Y, 0, 0, 0, 0, 0, 0, 0],
  [0.1, 0, AIRCRAFT_Y, 0, 0, 0, 0, 0, 1, 1], // the door opens, the rotors spin up
  [0.3, 0, 1.5, 0, 0, 0, 0, 0, 1, 1], // straight up to 1.5 m
  [0.38, 0, 1.5, 0, 0, 0, 0, 0, 1, 1], // a pause
  [0.44, 0, 1.5, 0.35, -3, 0, 0, 0.1, 1, 1], // it tilts first, then moves
  [0.62, 0, 1.55, 5.0, -2, 0, 0, 0.2, 1, 1], // slowly along the taxi line
  [0.7, 0, 1.8, 9.5, -1, 0, 0, 0.7, 0.9, 0.6], // past the door: rotors forward
  [0.8, 0, 2.8, 20, 3, 0, 0, 1, 0.75, 0], // on its wings, rear rotors stopped
  [0.9, -4, 7, 40, 6, 20, -15, 1, 0.7, 0], // climbs and banks right
  [1.0, -24, 20, 85, 6, 20, -35, 1, 0.7, 0], // gone into the haze
];
const NAMES = ["x", "y", "z", "pitch", "roll", "yaw", "tilt", "front", "rear"];

/** Monotone cubic (Fritsch–Carlson): smooth, and never overshoots a pause or a limit. */
function monotone(xs, ys) {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

const CURVES = Object.fromEntries(NAMES.map((name, c) => [name, monotone(TAKEOFF.map((r) => r[0]), TAKEOFF.map((r) => r[c + 1]))]));

/** Pose along the takeoff. `calm` (reduced motion): it stays on its cart. */
export function takeoff(k, calm = false) {
  const out = {};
  for (const name of NAMES) out[name] = calm ? CURVES[name](0) : CURVES[name](clamp(k, 0, 1));
  out.gone = !calm && k > 0.985;
  return out;
}

/** Slow wander of a hovering aircraft: about 2 cm and 1°, never quite repeating. */
export function drift(t) {
  const w = (a, b, c) => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.7) * 0.3 + Math.sin(t * c + 4.1) * 0.2;
  return {
    x: 0.02 * w(0.41, 0.93, 1.71),
    y: 0.015 * w(0.57, 1.31, 2.23),
    z: 0.02 * w(0.37, 0.83, 1.97),
    pitch: 0.8 * w(0.61, 1.43, 2.71),
    roll: 1.0 * w(0.53, 1.19, 2.39),
  };
}

/** Keeps a visitor's request inside the safe box. */
export const inside = (o) => ({
  x: clamp(o.x, ...SAFE.x),
  y: clamp(o.y, ...SAFE.y),
  z: clamp(o.z, ...SAFE.z),
  yaw: o.yaw,
});

/**
 * One step of a hovering multirotor towards a target offset: it tilts towards where it wants to
 * go, and the tilt is what moves it, so the body leans first and the travel follows.
 * `s` = { pos, vel, pitch, roll } in the aircraft's heading frame is turned into world by `yaw`.
 */
export function steer(s, target, yaw, dt) {
  const MAX_SPEED = 0.35, ACCEL_PER_DEG = 0.09, LEAN = 6;
  const c = Math.cos(yaw), n = Math.sin(yaw);
  const want = [0, 1, 2].map((i) => clamp((target[i] - s.pos[i]) * 1.4, -MAX_SPEED, MAX_SPEED));
  const accel = want.map((v, i) => (v - s.vel[i]) * 2.2);
  // in the aircraft's frame: forward = +z rotated by yaw, left = +x rotated by yaw
  const fwd = accel[2] * c + accel[0] * n;
  const side = accel[0] * c - accel[2] * n;
  const pitchWant = clamp(-fwd / ACCEL_PER_DEG, -INDOORS.pitch, INDOORS.pitch); // nose down to go forward
  const rollWant = clamp(-side / ACCEL_PER_DEG, -INDOORS.roll, INDOORS.roll); // right wing down to go right
  const k = 1 - Math.exp(-dt * LEAN);
  s.pitch += (pitchWant - s.pitch) * k;
  s.roll += (rollWant - s.roll) * k;
  // the lean makes the push
  const f = -s.pitch * ACCEL_PER_DEG, sd = -s.roll * ACCEL_PER_DEG;
  const push = [sd * c + f * n, accel[1], f * c - sd * n];
  for (let i = 0; i < 3; i++) {
    s.vel[i] += push[i] * dt;
    s.vel[i] *= Math.exp(-dt * 0.8); // air drag
    s.pos[i] += s.vel[i] * dt;
  }
  return s;
}

/**
 * Heading of a hovering aircraft towards `target` (degrees): the turn rate builds up and dies
 * away instead of starting and stopping at once, and never passes 60°/s or swings past the heading.
 * `s` = { yaw, yawRate }. Returns the bank (degrees, roll convention above) that goes with the turn.
 */
export function turn(s, target, dt) {
  // RESPONSE = 4 x GAIN: critically damped, so it eases into the new heading and stops without swinging past.
  const MAX_RATE = 60, GAIN = 1.6, RESPONSE = 6.4;
  const wantRate = clamp((target - s.yaw) * GAIN, -MAX_RATE, MAX_RATE);
  s.yawRate += (wantRate - s.yawRate) * (1 - Math.exp(-dt * RESPONSE));
  s.yaw += s.yawRate * dt;
  if (Math.abs(target - s.yaw) < 0.3 && Math.abs(s.yawRate) < 1) { // too small to see: settle on it
    s.yaw = target;
    s.yawRate = 0;
  }
  // turning left (yaw rate > 0) dips the left wing: a negative roll
  return clamp(-s.yawRate * 0.05, -INDOORS.roll, INDOORS.roll);
}

/** Nose up a little while climbing, down while descending (degrees), from the vertical speed in m/s. */
export const climbPitch = (vy) => clamp(vy * 8, -2.5, 2.5);

// Order the parts come off when the aircraft is taken apart: covers first, rotors last.
// They go back on in the reverse order.
export const STRIP = ["Hatches", "Avionics", "Wing", "Aileron_L", "Aileron_R", "Tail", "Ruddervator_L", "Ruddervator_R",
  "Boom_L", "Boom_R", "Tilt_L", "Tilt_R", "Rotor_FL", "Rotor_FR", "Rotor_RL", "Rotor_RR"];

/** How far part number `i` of `n` is off (0..1) when the whole job is `k` done (0..1). */
export function stripped(k, i, n, span = 0.42) {
  const start = n > 1 ? (i * (1 - span)) / (n - 1) : 0;
  return smooth(0, 1, (k - start) / span);
}
