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
}));

export const resetPilot = () => useHangar.setState({ pilot: { x: 0, y: 0, z: 0, yaw: 0 }, tilt: 0, apart: false, limit: false });

// Changes every frame, so it lives outside React.
export const walk = { index: 0, local: 0, travel: 0, jump: null };
export const meter = { fps: 0, calls: 0, triangles: 0 };
