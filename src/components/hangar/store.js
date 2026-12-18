import { create } from "zustand";

export const useHangar = create(() => ({
  stop: 0, // index into STOPS, for menus and lazy parts
  wallSeen: false, // photos load only once the visitor gets near them
  tilt: 0, // 0 = hover, 1 = cruise
  apart: false,
  quality: "high", // drops to "low" when the measured frame rate stays poor
  plan: false, // review only: look at the hangar from above
}));

// Changes every frame, so it lives outside React.
export const walk = { index: 0, local: 0, travel: 0, jump: null };
export const meter = { fps: 0, calls: 0, triangles: 0 };
