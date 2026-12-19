"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STOPS } from "./layout";
import { light } from "./light";
import * as draw from "./signs";
import { useHangar } from "./store";

// The four awards in their frames on the right wall (build_hangar.py: Award_0..3, 0.9 x 0.58 m of paper
// in a 1.0 x 0.68 m wooden frame, two rows: 0 and 1 on top). Each becomes a shadow box; the top row hangs
// under picture lights.
// Words from docs/naskah-hanggar.md.
const AWARDS = [
  { over: "KRTI 2024 · Region 1", title: "2nd Place", note: "National flying robot contest", detail: "With the Bengawan UV team", kind: "medal", mark: "2", tone: "#c99a3c", ribbon: ["#a5323a", "#efe9df"] },
  { over: "Aerospace Hackathon 2025", title: "Top 10", note: "Indonesia Aerospace Hackathon finalist", kind: "medal", mark: "10", tone: "#a9adb3", ribbon: ["#1f4e8c", "#efe9df"] },
  { over: "HAKI EC002024185112", title: "Copyright", note: "Akasha Planner, a registered computer program", kind: "seal", mark: "©", tone: "#8d2a31" },
  { over: "Research · 2026", title: "Publication", note: "First-author journal paper", kind: "paper" },
];
const W = 0.9, H = 0.58;
const WALL = -0.0145; // the wall's face, in the frame's own space (+z points into the room)
const TILT = 0.035; // radians, at most, towards the pointer
const WALL_STOP = STOPS.findIndex((s) => s.id === "wall");
// "Wall Light" by jeffbas (Sketchfab, CC BY 4.0), made light by assets-src/hangar/picture_light.mjs:
// Lamp = wall plate, curved arms and hood (0.39 m long, 0.35 m out from the wall), Bulb = the strip under
// the hood. In its own space the plate's back is at z -0.352, centred on x 0.194, its foot at y 0.238.
const LAMP_MODEL = "/models/picture-light.glb";
const LAMP_AT = [-0.194, 0.37 - 0.238, WALL + 0.352]; // the plate on the wall, its foot 3 cm over the frame's top edge

const follow = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
const pointer = (on) => () => { document.body.style.cursor = on ? "pointer" : ""; };

/** Light pool of a picture lamp: brightest just under the lamp, fading down and out. */
function pool() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(128, 30, 6, 128, 70, 190);
  r.addColorStop(0, "rgba(255,226,180,1)");
  r.addColorStop(0.35, "rgba(255,200,140,0.45)");
  r.addColorStop(1, "rgba(255,190,120,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Shared pieces: the gilt fillet inside the frame, the lamp, emblems and the light. */
function makeKit() {
  const strips = [];
  const inset = 0.03, t = 0.012, d = 0.012;
  for (const s of [-1, 1]) {
    strips.push(new BoxGeometry(W - 2 * inset, t, d).translate(0, s * (H / 2 - inset), d / 2));
    strips.push(new BoxGeometry(t, H - 2 * inset - t, d).translate(s * (W / 2 - inset), 0, d / 2));
  }
  const fillet = mergeGeometries(strips);
  strips.forEach((g) => g.dispose());
  return {
    fillet,
    plaque: new PlaneGeometry(W - 0.02, H - 0.02),
    coin: new CylinderGeometry(0.088, 0.088, 0.012, 48).rotateX(Math.PI / 2),
    seal: new CylinderGeometry(0.082, 0.09, 0.016, 20).rotateX(Math.PI / 2),
    sheet: new BoxGeometry(0.16, 0.205, 0.003),
    band: new PlaneGeometry(0.05, 0.16),
    glow: new PlaneGeometry(1.5, 1.25),
    gold: new MeshStandardMaterial({ color: "#c99a3c", metalness: 1, roughness: 0.32 }),
    brass: new MeshStandardMaterial({ color: "#a07a43", metalness: 1, roughness: 0.34 }),
    bulb: new MeshBasicMaterial({ color: "#fff1d6" }),
    light: new MeshBasicMaterial({ map: pool(), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.42, color: "#ffcf96" }),
    paper: new MeshStandardMaterial({ color: "#f2eee6", roughness: 0.8 }),
  };
}

function Award({ anchor, award, kit, lamp, lit, font, go }) {
  const group = useRef(null);
  const tilt = useRef({ x: 0, y: 0, lift: 0, want: [0, 0, 0] });
  const invalidate = useThree((s) => s.invalidate);

  const own = useMemo(() => {
    const face = new MeshBasicMaterial({ map: draw.award(award, font) });
    const parts = { face };
    if (award.kind !== "paper") {
      const map = draw.medal(award.mark, award.tone);
      parts.cap = new MeshStandardMaterial({ map, metalness: award.kind === "seal" ? 0.1 : 1, roughness: award.kind === "seal" ? 0.35 : 0.3 });
      parts.rim = new MeshStandardMaterial({ color: award.tone, metalness: award.kind === "seal" ? 0.1 : 1, roughness: 0.35 });
    } else {
      parts.top = new MeshStandardMaterial({ map: draw.paper(), roughness: 0.85 });
    }
    if (award.ribbon) parts.ribbon = award.ribbon.map((color) => new MeshStandardMaterial({ color, roughness: 0.6, side: DoubleSide }));
    return parts;
  }, [award, font]);
  useEffect(() => () => {
    for (const m of [own.face, own.cap, own.rim, own.top, ...(own.ribbon ?? [])]) {
      if (!m) continue;
      m.map?.dispose();
      m.dispose();
    }
  }, [own]);

  // The frame loop reaches the materials through a ref (they change every frame).
  const live = useRef(null);
  useEffect(() => { live.current = own; }, [own]);

  useFrame((_, delta) => {
    const g = group.current, o = live.current;
    if (!g || !o) return;
    const dt = Math.min(delta, 0.05);
    const s = tilt.current;
    s.x = follow(s.x, s.want[0], 8, dt);
    s.y = follow(s.y, s.want[1], 8, dt);
    s.lift = follow(s.lift, s.want[2], 8, dt);
    g.rotation.set(s.x, s.y, 0);
    g.position.z = 0.004 + 0.014 * s.lift;
    o.face.color.setScalar(light.power.value * (0.92 + 0.22 * s.lift));
    if (Math.abs(s.x - s.want[0]) + Math.abs(s.y - s.want[1]) + Math.abs(s.lift - s.want[2]) > 1e-4) invalidate();
  });

  const aim = (e) => {
    e.stopPropagation();
    const u = e.uv?.x ?? 0.5, v = e.uv?.y ?? 0.5;
    tilt.current.want = [-(v - 0.5) * 2 * TILT * 0.7, (u - 0.5) * 2 * TILT, 1];
    invalidate();
  };
  const rest = () => {
    tilt.current.want = [0, 0, 0];
    pointer(false)();
    invalidate();
  };

  const emblem = [-W / 2 + 0.2 * W, 0.017, 0.016]; // where signs.award leaves room for it
  return (
    <group position={anchor.position} quaternion={anchor.quaternion}>
      {/* the picture light on its wall plate, and its pool on the wall and over the frame: the top row
          only, as the rows are 8 cm apart and a lamp there would hang in front of the frame above */}
      {lit && (
        <>
          <group position={LAMP_AT}>
            <mesh geometry={lamp.body} material={kit.brass} />
            <mesh geometry={lamp.bulb} material={kit.bulb} />
          </group>
          <mesh geometry={kit.glow} material={kit.light} position={[0, -0.06, WALL + 0.001]} />
        </>
      )}
      <group ref={group}>
        <mesh
          geometry={kit.plaque} material={own.face}
          onPointerOver={(e) => { aim(e); pointer(true)(); }} onPointerMove={aim} onPointerOut={rest}
          onClick={(e) => { e.stopPropagation(); if (e.delta <= 6 && useHangar.getState().stop !== WALL_STOP) go("wall"); }}
        />
        <mesh geometry={kit.fillet} material={kit.gold} />
        {award.ribbon && (
          // a V of ribbon from behind the medal up towards the frame
          <group position={[emblem[0], emblem[1] + 0.085, 0.008]}>
            <mesh geometry={kit.band} material={own.ribbon[0]} position={[-0.024, 0, 0]} rotation-z={0.3} />
            <mesh geometry={kit.band} material={own.ribbon[1]} position={[0.024, 0, 0.001]} rotation-z={-0.3} />
          </group>
        )}
        {award.kind === "medal" && <mesh geometry={kit.coin} material={[own.rim, own.cap, own.rim]} position={[emblem[0], emblem[1], emblem[2]]} />}
        {award.kind === "seal" && <mesh geometry={kit.seal} material={[own.rim, own.cap, own.rim]} position={[emblem[0], emblem[1], emblem[2]]} />}
        {award.kind === "paper" && (
          <group position={[emblem[0], emblem[1], 0.006]}>
            <mesh geometry={kit.sheet} material={kit.paper} position={[0.012, -0.01, 0]} rotation-z={-0.08} />
            <mesh geometry={kit.sheet} material={kit.paper} position={[0.005, -0.004, 0.004]} rotation-z={0.05} />
            <mesh geometry={kit.sheet} material={[kit.paper, kit.paper, kit.paper, kit.paper, own.top, kit.paper]} position={[0, 0, 0.008]} rotation-z={-0.02} />
          </group>
        )}
      </group>
    </group>
  );
}

/** The award wall: four shadow boxes, each under a picture light; point at one and it leans towards you. */
export default function Awards({ nodes, go }) {
  const kit = useMemo(() => makeKit(), []);
  // The lamp's two parts as plain geometry in the model's own space (the compressed file keeps a scale
  // and an offset on each node), shared by all four frames.
  const { scene } = useGLTF(LAMP_MODEL, false, true);
  const lamp = useMemo(() => {
    scene.updateMatrixWorld(true);
    const part = (name) => {
      const o = scene.getObjectByName(name);
      return o.geometry.clone().applyMatrix4(o.matrixWorld);
    };
    return { body: part("Lamp"), bulb: part("Bulb") };
  }, [scene]);
  useEffect(() => () => { lamp.body.dispose(); lamp.bulb.dispose(); }, [lamp]);
  // The bulbs and their pools follow the hangar's own lights as they warm up (reached through a ref:
  // the frame loop changes them).
  const glow = useRef(null);
  useEffect(() => { glow.current = kit; }, [kit]);
  useFrame(() => {
    const g = glow.current, k = light.power.value, n = light.night.value;
    if (!g) return;
    // after dark the picture lights are what the wall is seen by: the bulb a little warmer, the pool stronger
    g.bulb.color.setRGB(k * (1 + 0.25 * n), 0.945 * k * (1 + 0.15 * n), 0.84 * k);
    g.light.opacity = (0.42 + 0.26 * n) * k;
  });
  const [font, setFont] = useState(draw.fontReady);
  useEffect(() => {
    let alive = true;
    if (!font) draw.loadFont().then(() => alive && setFont(true));
    return () => { alive = false; };
  }, [font]);
  useEffect(() => () => {
    for (const v of Object.values(kit)) {
      v.map?.dispose();
      v.dispose?.();
    }
  }, [kit]);
  return AWARDS.map((award, i) => <Award key={award.title} anchor={nodes[`Award_${i}`]} award={award} kit={kit} lamp={lamp} lit={i < 2} font={font} go={go} />);
}

useGLTF.preload(LAMP_MODEL, false, true);
