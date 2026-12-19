"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { shade as printed } from "./light";
import * as draw from "./signs";

const pointer = (on) => () => { document.body.style.cursor = on ? "pointer" : ""; };

/**
 * A printed or lit surface in the hangar drawn on a canvas: drawn again once the web fonts are in.
 * Printed things follow the room's light; displays (`lit`) glow on their own.
 */
function Surface({ make, size, lit = false, decal = false, onClick, ...place }) {
  const material = useRef(null);
  const [map, setMap] = useState(make);
  useEffect(() => {
    let alive = true;
    if (!draw.fontReady()) draw.loadFont().then(() => alive && setMap(make()));
    return () => { alive = false; };
  }, [make]);
  useEffect(() => () => map.dispose(), [map]);
  useFrame(() => { material.current.color.setScalar(lit ? 1.05 : printed() * (decal ? 0.8 : 0.95)); });
  const click = onClick && {
    onClick: (e) => { e.stopPropagation(); if (e.delta <= 6) onClick(); },
    onPointerOver: pointer(true), onPointerOut: pointer(false),
  };
  return (
    <mesh {...place} {...click}>
      <planeGeometry args={size} />
      <meshBasicMaterial
        ref={material} map={map} transparent={decal} depthWrite={!decal}
        polygonOffset={decal} polygonOffsetFactor={-2} polygonOffsetUnits={-2}
      />
    </mesh>
  );
}

// What the aircraft is, on the cart's plate and on the floor of its bay (facts from docs/naskah-hanggar.md).
const plate = () => draw.placard("QUADPLANE TILTROTOR", ["Bengawan UV team aircraft", "ArduPilot \u00b7 Pixhawk \u00b7 MAVLink"]);
const mark = () => draw.bay("01", "Quadplane bay");
// What I am open to, from the Contact stop.
const board = () => draw.departures([["Backend roles", "OPEN"], ["UAV software roles", "OPEN"], ["Freelance projects", "OPEN"], ["Collaborations", "OPEN"]]);

/** The stops' details told by the hangar itself: the aircraft's plate and bay, and the departures board by the door. */
export default function Diegetic({ go }) {
  return (
    <group>
      {/* hung from the cart's front rail, between the castors */}
      <Surface make={plate} size={[0.62, 0.182]} position={[0, 0.3, 0.645]} onClick={() => go("quadplane")} />
      {/* stencilled on the floor ahead of the cart, read from the door */}
      <Surface make={mark} size={[1.5, 0.75]} position={[0, 0.004, 1.6]} rotation={[-Math.PI / 2, 0, 0]} decal />
      {/* on the front wall beside the door, above the hand truck */}
      <group position={[-4.3, 2.05, 6.93]} rotation={[0, Math.PI, 0]} scale={0.82}>
        <mesh position={[0, 0, -0.025]}>
          <boxGeometry args={[1.5, 0.96, 0.04]} />
          <meshBasicMaterial color="#1a1c1d" />
        </mesh>
        <Surface make={board} size={[1.4, 0.875]} position={[0, 0, 0.0]} lit onClick={() => go("contact")} />
      </group>
    </group>
  );
}
