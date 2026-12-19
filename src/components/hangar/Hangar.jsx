"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ImageBitmapLoader, SRGBColorSpace, Texture } from "three";
import Ambient from "./Ambient";
import Awards from "./Awards";
import Board from "./Board";
import DeskStands from "./DeskStands";
import Diegetic from "./Diegetic";
import { PLATFORM, STOPS, ease } from "./layout";
import { light } from "./light";
import Props from "./Props";
import { createRoom, prepareLightMaps } from "./room";
import * as draw from "./signs";
import { useHangar, walk } from "./store";

const MODEL = "/models/hangar.glb";
const LIGHTS = ["/models/light-shut.avif", "/models/light-open.avif"];
const LAST = STOPS.length - 1;
// The aircraft shadow falls on the floor and on top of the cart: [height, z, size]
const SHADOWS = [[0.004, 3, [12, 20]], [PLATFORM + 0.002, -0.1, [0.93, 1.55]]];

const PHOTOS = [
  "tf quadplane tiltrotor", "testing at and voice command", "krti 2025 demos", "krti 2024 demonstration",
  "Mobile Ground Control Station Development", "Indonesia Aerospace hackathon 2025", "Exhibition – Team TD Booth", "mengisi materi magang bengawan uv",
].map((name) => `/_next/image?url=${encodeURIComponent(`/images/activities/${name}.jpg`)}&w=640&q=75`);

// anchor name in the model -> [stop it belongs to, picture, lit from within?]
const SIGNS = {
  // each project's screen carries its detail: what it is, my part, the stack (copy from docs/naskah-hanggar.md)
  "Screen_ai-gcs": ["ai-gcs", () => draw.screen("AI Ground Control", "Fly a quadplane from a browser, by voice or by text.",
    "Led the programming team; wrote the first WebSocket bridge and web interface.", ["Python", "WebSocket", "MAVLink", "MAVProxy", "OpenAI API"]), true],
  Screen_akasha: ["akasha", () => draw.screen("Akasha Planner", "A ground control station that fits on an Android device.",
    "Led development; wrote the MAVLink layer for commands and telemetry.", ["Kotlin", "Java", "MAVLink", "Android"]), true],
  Screen_hris: ["hris", () => draw.screen("HR System", "Daily HR work for more than 100 employees, in one system.",
    "Backend in a 10-person intern team: database, REST API, rules, role-based access.", ["Laravel", "Inertia.js", "MySQL", "REST API"]), true],
  Page_left: ["logbook", () => draw.page("Experience", [
    ["PT Indarchi Architect Team", "Software Engineer Intern, 2025\u00a0–\u00a02026"],
    ["Bengawan Unmanned Vehicle", "Head of Programming and GCS, 2024\u00a0–\u00a02025"],
    ["Bangkit Academy", "Mobile Development, 2024"],
  ])],
  Page_right: ["logbook", () => draw.page("Education", [["Universitas Sebelas Maret", "Bachelor of Computer Science, 2022\u00a0–\u00a02026"], ["GPA", "3.63 / 4.00"]])],
  Label_backend: ["toolbox", () => draw.label("Backend")],
  Label_uav: ["toolbox", () => draw.label("UAV")],
  Label_frontend: ["toolbox", () => draw.label("Frontend & mobile")],
  Label_tools: ["toolbox", () => draw.label("Tools")],
  Print_helical: ["aircraft", () => draw.stamp("HELICAL")],
  Print_clover: ["aircraft", () => draw.stamp("CLOVER")],
  Print_fragile: ["aircraft", draw.fragile],
  Print_extinguisher: ["aircraft", draw.extinguisher],
};
const SCREENS = Object.values(SIGNS).filter((s) => s[2]).map((s) => s[0]);

const pointer = (on) => () => { document.body.style.cursor = on ? "pointer" : ""; };

/** A picture placed on one of the model's empty markers. */
const Plate = ({ anchor, onClick, children }) => (
  <mesh
    position={anchor.position} quaternion={anchor.quaternion}
    onClick={(e) => { e.stopPropagation(); if (e.delta <= 6) onClick(); }}
    onPointerOver={pointer(true)} onPointerOut={pointer(false)}
  >
    <planeGeometry args={[anchor.userData.width, anchor.userData.height]} />
    {children}
  </mesh>
);

function Sign({ anchor, stop, make, lit, go }) {
  const at = useHangar((s) => STOPS[s.stop].id);
  const material = useRef(null);
  const [map, setMap] = useState(make);
  useEffect(() => {
    // Draw again once the web font is there.
    let alive = true;
    if (!draw.fontReady()) draw.loadFont().then(() => alive && setMap(make()));
    return () => { alive = false; };
  }, [make]);
  useEffect(() => () => map.dispose(), [map]);
  const dim = lit && SCREENS.includes(at) && at !== stop; // one project open: dim the other screens
  useFrame(() => { material.current.color.setScalar(lit ? (dim ? 0.15 : 1.25) : light.power.value); });
  return (
    <Plate anchor={anchor} onClick={() => go(stop)}>
      <meshBasicMaterial ref={material} map={map} transparent={!lit} depthWrite={!!lit} />
    </Plate>
  );
}

const loader = new ImageBitmapLoader().setOptions({ imageOrientation: "flipY" });

/** Photos arrive one after another: uploading all eight in one frame stalls slower phones. */
function Photo({ src, anchor, wait, go }) {
  const [map, setMap] = useState(null);
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => loader.load(src, (image) => {
      if (!alive) return;
      const t = new Texture(image);
      const shape = 4 / 3; // crop, never stretch
      if (image.width / image.height > shape) t.repeat.x = (shape * image.height) / image.width;
      else t.repeat.y = image.width / image.height / shape;
      t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2);
      t.flipY = false;
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
      setMap(t);
    }), wait);
    return () => { alive = false; clearTimeout(timer); };
  }, [src, wait]);
  useEffect(() => () => map?.dispose(), [map]);
  return map && <Plate anchor={anchor} onClick={() => go("photos")}><meshBasicMaterial color="#f2f2f2" map={map} /></Plate>;
}

export default function Hangar({ go }) {
  const { nodes } = useGLTF(MODEL, false, true);
  const maps = useTexture(LIGHTS, prepareLightMaps);
  const wallSeen = useHangar((s) => s.wallSeen);
  const quality = useHangar((s) => s.quality);
  const started = useRef(0);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const room = useMemo(() => createRoom(nodes, maps), [nodes, maps]);

  useEffect(() => {
    room.setMirror(quality === "high");
    invalidate();
  }, [quality, room, invalidate]);

  useEffect(() => {
    const forget = room.photograph(gl, scene);
    started.current = performance.now();
    // includes the hidden airfield, so the door opens without a stall
    gl.compileAsync(scene, camera).finally(() => useHangar.setState((s) => ({ ready: { ...s.ready, hangar: true } })));
    invalidate();
    return forget;
  }, [gl, scene, camera, room, invalidate]);

  useFrame(() => {
    // The lights warm up once, on arrival.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const k = calm ? 1 : Math.min(1, (performance.now() - started.current) / 1400);
    room.setPower(scene, 0.18 + 0.82 * ease(k));
    if (k < 1) invalidate();
    // The door opens on the way to the runway.
    room.setDoor(walk.index === LAST ? 1 : walk.index === LAST - 1 ? ease(Math.min(1, walk.travel * 1.3)) : 0);
  });

  return (
    <group>
      <mesh geometry={nodes.Hangar.geometry} material={room.wall} position={nodes.Hangar.position} scale={nodes.Hangar.scale} />
      <mesh geometry={nodes.Glow.geometry} material={room.panes} position={nodes.Glow.position} scale={nodes.Glow.scale} />
      <Ambient fan={nodes.Fan} blades={nodes.Fan_mesh} material={room.wall} />
      <primitive object={nodes.Door_L} />
      <primitive object={nodes.Door_R} />
      <primitive object={room.floor} />
      <Suspense fallback={null}><Props /></Suspense>
      {SHADOWS.map(([y, z, size]) => (
        <mesh key={y} rotation-x={-Math.PI / 2} position={[0, y, z]} receiveShadow>
          <planeGeometry args={size} />
          <shadowMaterial transparent opacity={0.34} depthWrite={false} />
        </mesh>
      ))}
      {Object.entries(SIGNS).map(([name, [stop, make, lit]]) => (
        <Sign key={name} anchor={nodes[name]} stop={stop} make={make} lit={lit} go={go} />
      ))}
      <Board go={go} />
      <Diegetic go={go} />
      <DeskStands />
      <Awards nodes={nodes} go={go} />
      {wallSeen && PHOTOS.map((src, i) => <Photo key={src} src={src} anchor={nodes[`Photo_${i}`]} wait={i * 180} go={go} />)}
    </group>
  );
}

useGLTF.preload(MODEL, false, true);
useTexture.preload(LIGHTS);
