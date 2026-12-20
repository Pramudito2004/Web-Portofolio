"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AdditiveBlending, CanvasTexture, ImageBitmapLoader, SRGBColorSpace, Texture, Vector3 } from "three";
import Ambient from "./Ambient";
import Awards from "./Awards";
import Board from "./Board";
import DeskStands from "./DeskStands";
import Diegetic from "./Diegetic";
import { calm } from "./calm";
import { PLATFORM, STOPS, ease } from "./layout";
import { light, shade } from "./light";
import Props from "./Props";
import { createRoom, prepareLightMaps } from "./room";
import * as draw from "./signs";
import { useHangar, walk } from "./store";
import { picture, upload, useWarm } from "./warm";

const MODEL = "/models/hangar.glb";
const LIGHTS = ["/models/light-shut.avif", "/models/light-open.avif"];
// After dark (build_hangar.py, night_rig): fetched the first time the visitor turns the lights down.
const NIGHT_LIGHTS = ["/models/light-night.avif", "/models/light-night-open.avif"];
const NIGHT_SECONDS = 1.2;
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
const Plate = ({ anchor, onClick, onOver, children }) => (
  <mesh
    position={anchor.position} quaternion={anchor.quaternion}
    onClick={(e) => { e.stopPropagation(); if (e.delta <= 6) onClick(); }}
    onPointerOver={() => { pointer(true)(); onOver?.(true); }} onPointerOut={() => { pointer(false)(); onOver?.(false); }}
  >
    <planeGeometry args={[anchor.userData.width, anchor.userData.height]} />
    {children}
  </mesh>
);

// A screen's own light: brighter when pointed at (here or in the caption) or open; it falls on the desk and edges the monitor.
const SCREEN = { rest: 1.2, hot: 1.85, dim: 0.15 };
const DESK_TOP = 0.762;
const SCREEN_LIGHT = [0.62, 0.78, 1];
let soft = null; // one soft round spot, shared by every screen's spill and halo
const softSpot = () => {
  if (soft) return soft;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#fff"); r.addColorStop(0.45, "rgba(255,255,255,0.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  soft = new CanvasTexture(c);
  return soft;
};

/** The light a desk screen throws: a pool on the desk in front of it and a faint edge round the monitor. */
function ScreenGlow({ anchor, spill, halo, rule }) {
  const map = useMemo(() => softSpot(), []);
  const { width, height } = anchor.userData;
  const ahead = new Vector3(0, 0, 1).applyQuaternion(anchor.quaternion);
  const yaw = Math.atan2(ahead.x, ahead.z);
  const glow = { map, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, color: SCREEN_LIGHT, opacity: 0 };
  return (
    <>
      <group position={[anchor.position.x + ahead.x * 0.2, DESK_TOP, anchor.position.z + ahead.z * 0.2]} rotation-y={yaw}>
        <mesh rotation-x={-Math.PI / 2} renderOrder={2}>
          <planeGeometry args={[width * 1.25, 0.5]} />
          <meshBasicMaterial ref={spill} {...glow} />
        </mesh>
      </group>
      <mesh position={anchor.position} quaternion={anchor.quaternion} renderOrder={1}>
        <planeGeometry args={[width * 1.3, height * 1.45]} />
        <meshBasicMaterial ref={halo} {...glow} polygonOffset polygonOffsetFactor={4} />
      </mesh>
      {/* the page's "you are here" mark (the menu bar, the caption's top rule) on the screen pointed at */}
      <group position={anchor.position} quaternion={anchor.quaternion}>
        <mesh position={[0, height / 2 - 0.004, 0.002]}>
          <planeGeometry args={[width, 0.008]} />
          <meshBasicMaterial ref={rule} color="#d0505a" transparent opacity={0} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

function Sign({ anchor, stop, make, lit, go }) {
  const at = useHangar((s) => STOPS[s.stop].id);
  const pointed = useHangar((s) => lit && s.screen === stop);
  const material = useRef(null);
  const spill = useRef(null);
  const halo = useRef(null);
  const rule = useRef(null);
  const level = useRef(SCREEN.rest);
  const invalidate = useThree((s) => s.invalidate);
  const [map, setMap] = useState(make);
  useEffect(() => {
    // Draw again once the web font is there.
    let alive = true;
    if (!draw.fontReady()) draw.loadFont().then(() => alive && setMap(make()));
    return () => { alive = false; };
  }, [make]);
  useEffect(() => () => map.dispose(), [map]);
  const dim = lit && SCREENS.includes(at) && at !== stop && !pointed; // one project open: dim the other screens
  const hot = pointed || at === stop;
  useFrame((_, delta) => {
    if (!lit) { material.current.color.setScalar(shade()); return; }
    const want = dim ? SCREEN.dim : hot ? SCREEN.hot : SCREEN.rest;
    const was = level.current;
    // the first frame after a rest comes with the whole rest as its delta
    const now = calm() || Math.abs(want - was) < 0.004 ? want : was + (want - was) * Math.min(delta, 0.05) * 9;
    level.current = now;
    if (now !== was) invalidate();
    const p = light.power.value;
    material.current.color.setScalar(now * (0.25 + 0.75 * p));
    // the share of the screen's light the room shows: little by day, plain at night
    const share = (now - SCREEN.dim) / (SCREEN.hot - SCREEN.dim);
    const n = light.night.value;
    spill.current.opacity = share * share * (0.08 + 0.3 * n) * p;
    halo.current.opacity = share * share * (0.03 + 0.1 * n) * p;
    rule.current.opacity = Math.max(0, (now - SCREEN.rest) / (SCREEN.hot - SCREEN.rest));
  });
  const over = (on) => {
    if (on) useHangar.setState({ screen: stop });
    else if (useHangar.getState().screen === stop) useHangar.setState({ screen: null });
  };
  return (
    <>
      <Plate anchor={anchor} onClick={() => go(stop)} onOver={lit ? over : undefined}>
        <meshBasicMaterial ref={material} map={map} transparent={!lit} depthWrite={!!lit} />
      </Plate>
      {lit && <ScreenGlow anchor={anchor} spill={spill} halo={halo} rule={rule} />}
    </>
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
  const night = useHangar((s) => s.night);
  const nightMaps = useRef(null);
  const env = useRef(null); // forgets the room photograph the aircraft is lit by
  const shown = useRef(0); // the night share the room was last photographed at

  useEffect(() => {
    if (!night || nightMaps.current) return;
    let alive = true;
    Promise.all(NIGHT_LIGHTS.map((url) => picture(url))).then(async (loaded) => {
      prepareLightMaps(loaded);
      await upload(gl, loaded);
      if (!alive) return;
      nightMaps.current = loaded;
      room.setNight(loaded, light.night.value);
      useHangar.setState((s) => ({ nightReady: { ...s.nightReady, maps: true } }));
      invalidate();
    }).catch((e) => console.warn("Hangar: night light not loaded,", e?.message));
    return () => { alive = false; };
  }, [night, gl, room, invalidate]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    window.__hangarScreen = (id) => useHangar.setState({ screen: id ?? null }); // point at a desk screen in checks
    return () => { delete window.__hangarScreen; };
  }, []);

  useEffect(() => {
    room.setMirror(quality === "high");
    invalidate();
  }, [quality, room, invalidate]);

  useEffect(() => {
    env.current = room.photograph(gl, scene);
    shown.current = light.night.value;
    started.current = performance.now();
    gl.compileAsync(scene, camera).finally(() => useHangar.setState((s) => ({ ready: { ...s.ready, hangar: true } })));
    invalidate();
    return () => env.current?.();
  }, [gl, scene, camera, room, invalidate]);

  useWarm(useHangar((s) => s.ready.hangar && s.ready.aircraft)); // the parts and reflections not in view yet
  useFrame((_, delta) => {
    // The lights warm up once, on arrival.
    const still = calm();
    const k = still ? 1 : Math.min(1, (performance.now() - started.current) / 1400);
    // Day to night and back, once its light is here; with reduced motion in one step.
    const s = useHangar.getState();
    const want = s.night && s.nightReady.maps && s.nightReady.props ? 1 : 0;
    const was = light.night.value;
    const now = still ? want : was + Math.sign(want - was) * Math.min(Math.abs(want - was), Math.min(delta, 0.05) / NIGHT_SECONDS);
    if (now !== was) {
      room.setNight(null, now);
      invalidate();
    } else if (now !== shown.current && k === 1) {
      // settled: photograph the room again, so the aircraft's reflections and shade match it
      const old = env.current;
      env.current = room.photograph(gl, scene);
      old?.();
      shown.current = now;
      invalidate();
    }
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
