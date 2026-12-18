// Hangar floor plan, in metres. The aircraft stands at the origin with its nose
// towards +Z, where the door is. Pure data and maths: no three.js, no React.

export const ROOM = { x: 6, back: -6.5, front: 7, eave: 3.8, ridge: 5.4 };
export const DOOR = { width: 7, height: 3.4 };
export const PLATFORM = 0.45;
export const AIRCRAFT_Y = PLATFORM + 0.25;
export const AIRCRAFT_BOX = { min: [-1.18, 0, -1.34], max: [1.18, 1.1, 0.73] };

// A stop is something to look at, not a camera position. The camera is worked
// out from it so the subject fits the free part of any screen.
//   at / to   centre of the subject when the stop begins / ends
//   from      direction from the subject to the camera
//   size      width and height to keep in view beside the text (wide screens)
//   tall      the same, above the text (portrait screens)
//   fov       lens for wide screens, when the default is too narrow
//   max       longest camera distance allowed, so it never backs into the aircraft
export const STOPS = [
  { id: "aircraft", zone: "aircraft", at: [0, 0.88, -0.1], from: [0.62, 0.24, 0.75], size: [2.45, 1.3], tall: [2.1, 1.2], max: 5.4 },
  { id: "quadplane", zone: "aircraft", at: [0, 0.85, -0.2], from: [0.86, 0.3, 0.4], size: [2.75, 1.4], tall: [2.35, 1.3], max: 5 },
  { id: "desk", zone: "desk", at: [-5.5, 1.2, 0], from: [1, 0.1, 0.06], size: [2.8, 1.3], tall: [2.7, 1.3], max: 3.5, fov: 49 },
  { id: "ai-gcs", zone: "desk", at: [-5.46, 1.27, 0.9], from: [0.96, 0.03, -0.26], size: [1.02, 0.75], tall: [0.95, 0.6], max: 3 },
  { id: "akasha", zone: "desk", at: [-5.55, 1.27, 0], from: [1, 0.03, 0], size: [1.02, 0.75], tall: [0.95, 0.6], max: 3 },
  { id: "hris", zone: "desk", at: [-5.46, 1.27, -0.9], from: [0.96, 0.03, 0.26], size: [1.02, 0.75], tall: [0.95, 0.6], max: 3 },
  { id: "logbook", zone: "logbook", at: [-1.7, 1.0, -6.0], from: [0, 0.62, 0.78], size: [1.5, 1.0], tall: [1.2, 0.9], max: 3.6 },
  { id: "toolbox", zone: "logbook", at: [1.3, 1.55, -6.4], from: [-0.08, 0.06, 1], size: [2.3, 1.5], tall: [2.0, 1.4], max: 4.4 },
  { id: "wall", zone: "wall", at: [5.9, 1.6, -4.2], from: [-1, 0.03, 0.06], size: [2.1, 1.5], tall: [2.1, 1.4], max: 4.6 },
  { id: "photos", zone: "wall", at: [5.9, 1.65, -0.85], to: [5.9, 1.65, 1.05], from: [-1, 0.02, 0], size: [2.3, 1.6], tall: [1.5, 1.5], max: 3.9 },
  { id: "contact", zone: "contact", at: [0, 1.15, 0.2], to: [0, 1.75, 0.2], from: [0.1, 0.17, -0.97], size: [2.9, 1.7], tall: [2.4, 1.6], max: 5.4 },
];

export const ZONES = [
  { id: "aircraft", label: "Aircraft" },
  { id: "desk", label: "Desk", long: "Control" },
  { id: "logbook", label: "Logbook" },
  { id: "wall", label: "Wall" },
  { id: "contact", label: "Contact" },
];

// Must match the `min-aspect-ratio` query in hangar.module.css.
export const isWide = (aspect) => aspect >= 1.05;

const FRAME_WIDE = { fov: 40, w: 0.52, h: 0.76, x: 0.44, y: 0 };
const FRAME_TALL = { fov: 50, w: 0.94, h: 0.37, x: 0, y: 0.42 };
const MARGIN = 0.45;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
// Gentle at both ends without the quintic rush in the middle.
export const ease = (k) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(k, 0, 1));

// The camera keeps this far (in plan) from the middle of the aircraft while it travels.
export const CLEAR = { x: 0, z: (AIRCRAFT_BOX.min[2] + AIRCRAFT_BOX.max[2]) / 2, radius: 1.9 };

/** How far a straight move from a to b must bow out, in plan, to pass around the aircraft. */
function around(a, b) {
  const ax = a[0] - CLEAR.x, az = a[2] - CLEAR.z, dx = b[0] - a[0], dz = b[2] - a[2];
  const length2 = dx * dx + dz * dz;
  const t = length2 > 1e-9 ? clamp(-(ax * dx + az * dz) / length2, 0, 1) : 0;
  const cx = ax + dx * t, cz = az + dz * t;
  const gap = Math.hypot(cx, cz);
  if (gap >= CLEAR.radius || t <= 0 || t >= 1) return null;
  // out through the side the move already passes; straight through the middle goes left of the move
  const [ox, oz] = gap > 1e-3 ? [cx / gap, cz / gap] : [-dz / Math.sqrt(length2), dx / Math.sqrt(length2)];
  return { x: ox * (CLEAR.radius - gap), z: oz * (CLEAR.radius - gap), at: t };
}

/** Camera pose for one stop. `local` runs 0..1 while the visitor is at the stop. */
export function stopPose(stop, aspect, local = 0) {
  const wide = isWide(aspect);
  const frame = wide ? FRAME_WIDE : FRAME_TALL;
  const [w, h] = wide ? stop.size : stop.tall;
  const fov = (wide && stop.fov) || frame.fov;
  const half = Math.tan((fov * Math.PI) / 360);
  const distance = Math.min(
    Math.max(h / (2 * half * frame.h), w / (2 * half * aspect * frame.w)),
    stop.max,
  );
  const end = stop.to ?? stop.at;
  const at = stop.at.map((v, i) => mix(v, end[i], local));
  const length = Math.hypot(...stop.from);
  const pos = at.map((v, i) => v + (stop.from[i] / length) * distance);
  pos[0] = clamp(pos[0], -ROOM.x + MARGIN, ROOM.x - MARGIN);
  pos[1] = clamp(pos[1], 0.5, ROOM.eave - MARGIN);
  pos[2] = clamp(pos[2], ROOM.back + MARGIN, ROOM.front - MARGIN);
  const d = at.map((v, i) => v - pos[i]);
  return {
    pos,
    yaw: Math.atan2(-d[0], -d[2]),
    pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])),
    fov,
    shift: [frame.x, frame.y],
  };
}

/** Blend two poses, turning the short way round. `lift` raises the middle of the move. */
export function mixPose(a, b, k, lift = 0) {
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  const pos = a.pos.map((v, i) => mix(v, b.pos[i], k));
  const headroom = ROOM.eave - MARGIN - Math.max(a.pos[1], b.pos[1]);
  pos[1] += Math.sin(Math.PI * k) * Math.min(lift, Math.max(0, headroom));
  const bow = around(a.pos, b.pos);
  if (bow) {
    // a smooth bump that peaks where the straight move comes closest
    const u = k < bow.at ? (0.5 * k) / bow.at : 0.5 + (0.5 * (k - bow.at)) / (1 - bow.at);
    const s = Math.sin(Math.PI * u);
    pos[0] = clamp(pos[0] + bow.x * s, -ROOM.x + MARGIN, ROOM.x - MARGIN);
    pos[2] = clamp(pos[2] + bow.z * s, ROOM.back + MARGIN, ROOM.front - MARGIN);
  }
  return {
    pos,
    yaw: a.yaw + turn * k,
    pitch: mix(a.pitch, b.pitch, k),
    fov: mix(a.fov, b.fov, k),
    shift: a.shift.map((v, i) => mix(v, b.shift[i], k)),
  };
}

/** Pose along the walk. `walk` = { index, local, travel }, see locate(). */
export function walkPose({ index, local, travel }, aspect) {
  if (travel === 0) return stopPose(STOPS[index], aspect, local);
  return mixPose(
    stopPose(STOPS[index], aspect, 1),
    stopPose(STOPS[index + 1], aspect, 0),
    ease(travel),
  );
}

/**
 * Turn a scroll position into a place on the walk. Each section holds the camera
 * while it is pinned; the camera travels during the one screen between sections.
 * `sections` = [{ top, height }], in page pixels.
 */
export function locate(scroll, viewport, sections) {
  for (let i = 0; i < sections.length; i++) {
    const start = sections[i].top;
    const end = Math.max(start, start + sections[i].height - viewport);
    if (scroll <= end || i === sections.length - 1) {
      const local = end > start ? clamp((scroll - start) / (end - start), 0, 1) : 0;
      return { index: i, local, travel: 0 };
    }
    const next = sections[i + 1].top;
    if (scroll < next) return { index: i, local: 1, travel: (scroll - end) / (next - end) };
  }
  return { index: 0, local: 0, travel: 0 };
}
