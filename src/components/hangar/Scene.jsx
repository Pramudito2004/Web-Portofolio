"use client";

import { Html, Line } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AgXToneMapping, Color, Vector3 } from "three";
import Aircraft from "./Aircraft";
import Hangar from "./Hangar";
import Outside from "./Outside";
import { ORBIT, SHEET_MODES, STOPS, ZONES, ease, isWide, mixPose, orbitPose, roamPose, stopPose, walkPose } from "./layout";
import { light } from "./light";
import { craft, look, meter, useHangar, walk } from "./store";

const PLAN_AT = { at: [0, 0, 0.25], from: [0, 1, 0.0001] };
const JUMP_SECONDS = 1.5;
const FOLLOW = 0.6; // share of the flown aircraft's offset the camera follows
const LAST = STOPS.length - 1;

function planPose(aspect) {
  const fov = 35;
  const half = Math.tan((fov * Math.PI) / 360);
  const height = Math.max(16 / (2 * half), 14 / (2 * half * aspect));
  return { pos: [PLAN_AT.at[0], height, PLAN_AT.at[2]], yaw: 0, pitch: -Math.PI / 2, fov, shift: [0, 0] };
}

const SLOW = 45; // frames per second
// Phones start with fewer pixels: their screens are dense and their graphics chips small.
const coarse = () => window.matchMedia("(pointer: coarse)").matches;
const DPR_MAX = () => (coarse() ? 1.5 : 1.75);
const TAU = Math.PI * 2;
const follow = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));

/** Can the visitor swing the camera round right now? In free roam, and while resting at an aircraft stop. */
export const canOrbit = () => useHangar.getState().roam
  || (!walk.jump && walk.travel === 0 && ORBIT.zones.includes(STOPS[walk.index].zone));

/**
 * Drag to swing the camera round; in free roam the wheel and a pinch also zoom. On a touch screen
 * outside free roam only sideways drags turn the view, so an upward swipe still scrolls the page.
 */
function Look() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const el = gl.domElement;
    const touches = new Map();
    let drag = null, pinch = 0;
    const wake = () => { invalidate(); window.dispatchEvent(new Event("hangar:move")); };
    const zoom = (k) => { look.zoom = Math.min(1.7, Math.max(0.45, look.zoom * k)); };
    const down = (e) => {
      if (!canOrbit() || (e.pointerType === "mouse" && e.button !== 0)) return;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
        drag = null;
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType === "touch" };
    };
    const moved = (e) => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2 && pinch && useHangar.getState().roam) {
        const [a, b] = [...touches.values()];
        const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoom(pinch / Math.max(gap, 1));
        pinch = gap;
        wake();
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 6) return;
        // On a touch screen an upward swipe belongs to the page, unless it is free roam.
        if (drag.touch && !useHangar.getState().roam && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        drag.on = true;
        el.setPointerCapture?.(e.pointerId);
        el.style.cursor = "grabbing";
      }
      look.turn -= dx * 0.0065;
      look.tilt = Math.min(0.9, Math.max(-0.5, look.tilt + dy * 0.004));
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (!useHangar.getState().turned) useHangar.setState({ turned: true, dragged: true });
      wake();
    };
    const up = (e) => {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = 0;
      if (drag && e.pointerId === drag.id) {
        el.style.cursor = "";
        drag = null;
      }
    };
    const wheel = (e) => {
      if (!useHangar.getState().roam) return;
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.0012));
      if (!useHangar.getState().turned) useHangar.setState({ turned: true, dragged: true });
      wake();
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", moved);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", moved);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl, invalidate]);
  return null;
}

/**
 * Measures the real frame rate while the visitor is moving. The canvas sleeps when
 * nothing changes, so its own frame times cannot tell "idle" from "struggling".
 * Each poor second first takes away a quarter of the pixel ratio; at 1 it gives up the reflection.
 */
function SpeedWatch() {
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useThree((s) => s.viewport.dpr);
  const level = useRef(0);
  useEffect(() => { level.current = dpr; }, [dpr]);
  useEffect(() => {
    let frame = 0, last = 0, until = 0, time = 0, count = 0, slow = 0;
    const tick = (now) => {
      if (last) { time += now - last; count += 1; }
      last = now;
      if (time > 500 && count > 2) {
        meter.fps = Math.round((1000 * count) / time);
        slow = meter.fps < SLOW ? slow + 1 : 0;
        time = count = 0;
        if (slow === 2) {
          slow = 0;
          if (level.current > 1) setDpr(Math.max(1, level.current - 0.25));
          else if (useHangar.getState().quality === "high") useHangar.setState({ quality: "low" });
        }
      }
      frame = now < until ? requestAnimationFrame(tick) : 0;
      if (!frame) last = 0;
    };
    const moved = () => {
      until = performance.now() + 250;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    window.addEventListener("hangar:move", moved);
    return () => { window.removeEventListener("hangar:move", moved); cancelAnimationFrame(frame); };
  }, [setDpr]);
  return null;
}

function CameraRig() {
  const marker = useRef(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const wake = () => invalidate();
    window.addEventListener("hangar:move", wake);
    return () => window.removeEventListener("hangar:move", wake);
  }, [invalidate]);

  // Checks only (assets-src/tools/hud.cjs): where a point of the hangar is on screen.
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    window.__hangarLight = light;
    window.__hangarProject = (x, y, z) => {
      const v = new Vector3(x, y, z).project(camera);
      return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height];
    };
    return () => { delete window.__hangarProject; };
  }, [camera, size]);

  const eye = useRef({ turn: 0, tilt: 0, zoom: 1, roam: 0, sheet: { open: 1, peek: 0, controls: 0, fold: 0 } });

  useFrame(({ camera, size, gl }, delta) => {
    const dt = Math.min(delta, 0.05);
    const aspect = size.width / size.height;
    // When the text folds away or opens, the subject moves into the space it leaves (eased per state).
    const e0 = eye.current;
    const state = useHangar.getState();
    const mode = !state.sheet ? "fold" : isWide(aspect) || state.view === "details" ? "open" : state.view;
    let easing = false;
    for (const m of SHEET_MODES) {
      const want = m === mode ? 1 : 0;
      e0.sheet[m] = follow(e0.sheet[m], want, 6, dt);
      if (Math.abs(e0.sheet[m] - want) < 1e-4) e0.sheet[m] = want;
      else easing = true;
    }
    let pose = null, weight = 0;
    for (const m of SHEET_MODES) {
      const w = e0.sheet[m];
      if (w <= 0) continue;
      const p = walkPose(walk, aspect, m, craft.apart, state.focus);
      weight += w;
      pose = pose ? mixPose(pose, p, w / weight) : p;
    }
    if (easing) invalidate();
    if (walk.jump) {
      const k = Math.min(1, (performance.now() - walk.jump.since) / 1000 / JUMP_SECONDS);
      pose = mixPose(walk.jump.pose, pose, ease(k), walk.jump.lift ?? 1);
      if (k === 1) walk.jump = null;
      invalidate();
    }
    // A flown aircraft is followed a little, so it stays in frame wherever the visitor takes it.
    if (craft.pos.some((v) => v !== 0)) {
      const by = (v, i) => v + craft.pos[i] * FOLLOW;
      pose = { ...pose, pos: pose.pos.map(by), at: pose.at?.map(by) };
    }
    walk.pose = pose;

    // The visitor's own angle: eased, and given back (the short way round) once the stop no longer allows it.
    const { plan, roam, turned } = useHangar.getState();
    const e = eye.current;
    if (!canOrbit()) {
      look.turn = Math.round(look.turn / TAU) * TAU;
      look.tilt = 0;
      look.zoom = 1;
      if (turned) useHangar.setState({ turned: false });
    }
    e.turn = follow(e.turn, look.turn, 7, dt);
    e.tilt = follow(e.tilt, look.tilt, 7, dt);
    e.zoom = follow(e.zoom, look.zoom, 7, dt);
    e.roam = Math.min(1, Math.max(0, e.roam + (roam ? dt : -dt) / 1.2));
    const settled = Math.abs(e.turn - look.turn) + Math.abs(e.tilt - look.tilt) + Math.abs(e.zoom - look.zoom) < 1e-4;
    if (settled && look.turn !== 0 && Math.abs(look.turn - Math.round(look.turn / TAU) * TAU) < 1e-9) e.turn = look.turn = 0; // a whole turn is no turn
    let seen = pose;
    if (pose.at && (Math.abs(e.turn) + Math.abs(e.tilt) + Math.abs(e.zoom - 1) > 1e-4)) seen = orbitPose(pose, e);
    if (e.roam > 0) seen = mixPose(seen, roamPose(pose, e), ease(e.roam));
    if (!settled || (e.roam > 0 && e.roam < 1)) invalidate();

    const view = plan ? planPose(aspect) : seen;
    camera.position.set(...view.pos);
    camera.rotation.set(view.pitch, view.yaw, 0, "YXZ");
    camera.fov = view.fov;
    camera.near = plan ? view.pos[1] - 2.6 : 0.1; // slice the roof off in plan view
    camera.far = 240;
    camera.setViewOffset(
      size.width, size.height,
      (-view.shift[0] * size.width) / 2, (view.shift[1] * size.height) / 2,
      size.width, size.height,
    );
    // Checks only (.shots/desk.cjs): a close look at one spot, set from the test as window.__hangarClose.
    const close = process.env.NODE_ENV !== "production" && window.__hangarClose;
    if (close) {
      camera.position.set(...close.pos);
      camera.lookAt(...close.at);
      camera.fov = close.fov || 35;
      camera.clearViewOffset();
    }
    if (marker.current) {
      marker.current.visible = plan;
      marker.current.position.set(pose.pos[0], 2.2, pose.pos[2]);
      marker.current.rotation.y = pose.yaw;
    }

    meter.calls = gl.info.render.calls;
    meter.triangles = gl.info.render.triangles;
  });

  return (
    <group ref={marker} visible={false}>
      <group rotation-x={-Math.PI / 2}>
        <mesh>
          <coneGeometry args={[0.28, 0.7, 3]} />
          <meshBasicMaterial color="#1565c0" />
        </mesh>
      </group>
    </group>
  );
}

// The air beyond the door: warm late-afternoon haze by day, a blue-black one after dark.
const AIR = { day: [new Color("#e4e0d6"), new Color("#c4a58e")], night: [new Color("#0b0f17"), new Color("#141c2a")] };
const EXPOSURE = { day: 0.6, night: 0.66 };

/** Background, haze and exposure follow the night (light.night, eased by Hangar). */
function NightAir() {
  const seen = useRef(-1);
  useFrame(({ scene, gl }) => {
    const n = light.night.value;
    if (n === seen.current) return;
    seen.current = n;
    scene.background?.lerpColors(AIR.day[0], AIR.night[0], n);
    scene.fog?.color.lerpColors(AIR.day[1], AIR.night[1], n);
    gl.toneMappingExposure = EXPOSURE.day + (EXPOSURE.night - EXPOSURE.day) * n;
  });
  return null;
}

function PlanOverlay() {
  const aspect = useThree((s) => s.size.width / s.size.height);
  const points = useMemo(() => {
    const list = [];
    for (let index = 0; index < STOPS.length; index++) {
      for (let k = 0; k <= 1; k += 0.1) list.push(walkPose({ index, local: k, travel: 0 }, aspect));
      if (index < LAST) for (let k = 0; k <= 1; k += 0.05) list.push(walkPose({ index, local: 1, travel: k }, aspect));
    }
    return list.map(({ pos }) => [pos[0], 2.1, pos[2]]);
  }, [aspect]);
  const labels = { aircraft: [0, 2.2], desk: [-4.6, -2.2], logbook: [0, -5.1], wall: [4.7, 2.9], contact: [0, 6.2] };
  return (
    <>
      <Line points={points} color="#1565c0" lineWidth={2} />
      {ZONES.map((z, i) => (
        <Html key={z.id} center position={[labels[z.id][0], 3, labels[z.id][1]]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <span style={{ background: "#fff", color: "#1d1b1a", padding: "4px 10px", borderRadius: 6, font: "600 13px system-ui", whiteSpace: "nowrap" }}>
            {i + 1}. {z.long} {z.label}
          </span>
        </Html>
      ))}
      {STOPS.map((s) => {
        const [x, , z] = stopPose(s, aspect).pos;
        return (
          <mesh key={s.id} position={[x, 2.1, z]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.1, 16]} />
            <meshBasicMaterial color="#1565c0" />
          </mesh>
        );
      })}
    </>
  );
}

export default function Scene({ go }) {
  const plan = useHangar((s) => s.plan);
  const [dprMax] = useState(DPR_MAX);
  return (
    <Canvas frameloop="demand" shadows="variance" dpr={[1, dprMax]} gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 0.6 }} camera={{ fov: 40, position: [3, 2, 4] }} onCreated={({ gl }) => { gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; }} fallback={null}>
      <color attach="background" args={["#e4e0d6"]} />
      <fog attach="fog" args={["#c4a58e", 30, 170]} />
      <CameraRig />
      <NightAir />
      <Look />
      <SpeedWatch />
      <Suspense fallback={null}><Hangar go={go} /></Suspense>
      <Outside />
      <Suspense fallback={null}><Aircraft /></Suspense>
      {plan && <PlanOverlay />}
    </Canvas>
  );
}
