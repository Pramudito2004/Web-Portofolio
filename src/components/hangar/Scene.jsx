"use client";

import { Html, Line } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { AgXToneMapping } from "three";
import Aircraft from "./Aircraft";
import Hangar from "./Hangar";
import Outside from "./Outside";
import { STOPS, ZONES, ease, mixPose, stopPose, walkPose } from "./layout";
import { meter, useHangar, walk } from "./store";

const PLAN_AT = { at: [0, 0, 0.25], from: [0, 1, 0.0001] };
const JUMP_SECONDS = 1.5;
const LAST = STOPS.length - 1;

function planPose(aspect) {
  const fov = 35;
  const half = Math.tan((fov * Math.PI) / 360);
  const height = Math.max(16 / (2 * half), 14 / (2 * half * aspect));
  return { pos: [PLAN_AT.at[0], height, PLAN_AT.at[2]], yaw: 0, pitch: -Math.PI / 2, fov, shift: [0, 0] };
}

const SLOW = 45; // frames per second

/**
 * Measures the real frame rate while the visitor is moving. The canvas sleeps when
 * nothing changes, so its own frame times cannot tell "idle" from "struggling".
 */
function SpeedWatch() {
  const setDpr = useThree((s) => s.setDpr);
  useEffect(() => {
    let frame = 0, last = 0, until = 0, time = 0, count = 0, slow = 0;
    const tick = (now) => {
      if (last) { time += now - last; count += 1; }
      last = now;
      if (time > 500 && count > 2) {
        meter.fps = Math.round((1000 * count) / time);
        slow = meter.fps < SLOW ? slow + 1 : 0;
        time = count = 0;
        // A second of poor frames: give up the reflection and the extra pixels.
        if (slow === 2 && useHangar.getState().quality === "high") {
          useHangar.setState({ quality: "low" });
          setDpr(1);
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

  useFrame(({ camera, size, gl }) => {
    const aspect = size.width / size.height;
    let pose = walkPose(walk, aspect);
    if (walk.jump) {
      const k = Math.min(1, (performance.now() - walk.jump.since) / 1000 / JUMP_SECONDS);
      pose = mixPose(walk.jump.pose, pose, ease(k), 1);
      if (k === 1) walk.jump = null;
      invalidate();
    }
    walk.pose = pose;

    const plan = useHangar.getState().plan;
    const view = plan ? planPose(aspect) : pose;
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
  return (
    <Canvas frameloop="demand" shadows="variance" dpr={[1, 1.75]} gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 0.6 }} camera={{ fov: 40, position: [3, 2, 4] }} onCreated={({ gl }) => { gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; }} fallback={null}>
      <color attach="background" args={["#e4e0d6"]} />
      <fog attach="fog" args={["#c4a58e", 30, 170]} />
      <CameraRig />
      <SpeedWatch />
      <Suspense fallback={null}><Hangar go={go} /></Suspense>
      <Outside />
      <Suspense fallback={null}><Aircraft /></Suspense>
      {plan && <PlanOverlay />}
    </Canvas>
  );
}
