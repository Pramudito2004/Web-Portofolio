import { create } from "zustand";

export const useHangar = create(() => ({
  stop: 0, // index into STOPS, for menus and lazy parts
  wallSeen: false, // photos load only once the visitor gets near them
  tilt: 0, // 0 = hover, 1 = cruise
  apart: false,
  quality: "high", // drops to "low" when the measured frame rate stays poor
  plan: false, // review only: look at the hangar from above
  // The visitor flies the hovering aircraft in the Quadplane stop: offsets from the hover point
  // in metres (kept inside SAFE of flight.js) and heading in degrees.
  pilot: { x: 0, y: 0, z: 0, yaw: 0 },
  limit: false, // the last request hit the edge of the safe box
  mode: "check", // "3d", or "lite" for the poster without WebGL (see support.js)
  ready: { hangar: false, aircraft: false }, // the loading screen waits for both
  roam: false, // free roam: the visitor orbits the whole hangar, the text steps aside
  touring: false, // the tour replays itself, stop by stop
  turned: false, // the visitor has dragged the view away from the stop's own angle
  dragged: false, // the visitor has found the drag once: the hint about it is no longer needed
  sheet: true, // the stop's text is out (false: folded down to a small label, the whole scene shows)
  view: "peek", // portrait screens: "peek" (a short bar), "details" (the text in full) or "controls" (the flying controls)
  flying: false, // reduced motion: the aircraft lifts only once the visitor flies it
  night: false, // night mode, the visitor's choice (night.js keeps it between visits)
  nightReady: { maps: false, props: false }, // the night light maps and the props' night light, loaded on first use
  screen: null, // the control desk screen pointed at, in the hangar or in the caption ("ai-gcs", "akasha", "hris")
  probe: false, // ?fps in the address: the speed test for a real phone (SpeedTest.jsx)
  focus: null, // the Toolbox stop: one group of the pegboard to look at ("backend", "uav", "frontend", "tools"), or the whole board
}));

export const resetPilot = () => useHangar.setState({ pilot: { x: 0, y: 0, z: 0, yaw: 0 }, tilt: 0, apart: false, limit: false });

// Where the aircraft really is, written by Aircraft every frame: the pilot pad starts and stops
// its moves from here, and the camera follows it a little. Offsets from the hover point, degrees.
export const craft = { yaw: 0, yawRate: 0, pos: [0, 0, 0], vel: [0, 0, 0], flown: false, apart: 0 };

// Changes every frame, so it lives outside React.
// held: who holds the helm instead of the scroll (helm.js): "view", "pad".
export const walk = { index: 0, local: 0, travel: 0, jump: null, held: new Set() };
// drawn: frames drawn so far; live: the last one was part of a movement, not the first after a rest.
export const meter = { drawn: 0, live: false, calls: 0, triangles: 0 };
// Where the visitor has dragged the camera: turn round and tilt over the subject (radians),
// and zoom as a factor on the distance. CameraRig eases towards these.
export const look = { turn: 0, tilt: 0, zoom: 1 };
