"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { Object3D } from "three";
import { AIRCRAFT_Y, STOPS, ease } from "./layout";
import { useHangar, walk } from "./store";

const MODEL = "/models/quadplane.glb";
const LAST = STOPS.length - 1;

// How far each part moves when the aircraft is taken apart, in metres.
const APART = {
  Wing: [0, 0.34, 0], Avionics: [0, 0.62, 0], Hatches: [0, 0.48, 0],
  Aileron_L: [0.12, 0.34, -0.12], Aileron_R: [-0.12, 0.34, -0.12],
  Tail: [0, 0.12, -0.3], Ruddervator_L: [0.06, 0.16, -0.46], Ruddervator_R: [-0.06, 0.16, -0.46],
  Tilt_L: [0.1, 0.05, 0.26], Tilt_R: [-0.1, 0.05, 0.26], Rotor_FL: [0, 0.16, 0], Rotor_FR: [0, 0.16, 0],
  Rotor_RL: [0, -0.14, 0], Rotor_RR: [0, -0.14, 0], Boom_L: [0.1, 0, 0], Boom_R: [-0.1, 0, 0],
};
const span = (v, a, b) => ease(Math.min(1, Math.max(0, (v - a) / (b - a))));

export default function Aircraft() {
  const { scene } = useGLTF(MODEL, false, true);
  const group = useRef(null);
  const [target] = useState(() => new Object3D());
  const lamp = useRef(null);
  const parts = useRef(null);
  const now = useRef({ tilt: 0, apart: 0, spin: 0 });
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const found = {};
    group.current.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
      if (o.name in APART) found[o.name] = { node: o, home: o.position.clone() };
    });
    parts.current = found;
    invalidate();
    return useHangar.subscribe(() => invalidate());
  }, [invalidate, scene]);

  useFrame((_, delta) => {
    if (!parts.current) return;
    const dt = Math.min(delta, 0.05);
    const want = useHangar.getState();
    const s = now.current;
    const flight = walk.index === LAST && !walk.jump ? walk.local : 0;

    const tilt = Math.max(want.tilt, span(flight, 0.35, 0.62));
    const apart = want.apart && flight === 0 ? 1 : 0;
    s.tilt += (tilt - s.tilt) * (1 - Math.exp(-dt * 8));
    s.apart += (apart - s.apart) * (1 - Math.exp(-dt * 5));

    for (const name in parts.current) {
      const { node, home } = parts.current[name];
      const [x, y, z] = APART[name];
      node.position.set(home.x + x * s.apart, home.y + y * s.apart, home.z + z * s.apart);
    }
    parts.current.Tilt_L.node.rotation.x = parts.current.Tilt_R.node.rotation.x = (s.tilt * Math.PI) / 2;

    // Takeoff: straight up, tilt the rotors, then out through the door.
    const away = span(flight, 0.45, 1);
    const g = group.current;
    g.position.set(0, AIRCRAFT_Y + span(flight, 0.12, 0.45) * 0.75 + away * away * 2.4, away * away * 34);
    lamp.current.position.z = g.position.z;
    g.rotation.x = -0.1 * span(flight, 0.6, 0.85);

    const flying = flight > 0.02 && flight < 1;
    if (flying) {
      s.spin += dt * 38;
      for (const [name, way] of [["Rotor_FL", 1], ["Rotor_FR", -1], ["Rotor_RL", -1], ["Rotor_RR", 1]])
        parts.current[name].node.rotation.y = s.spin * way;
    }
    if (flying || Math.abs(tilt - s.tilt) > 0.001 || Math.abs(apart - s.apart) > 0.001) invalidate();
  });

  return (
    <>
      <group ref={group} name="Aircraft" position-y={AIRCRAFT_Y}>
        <primitive object={scene} />
      </group>
      {/* The room's light is baked. This lamp follows the aircraft and only gives it an edge and a shadow. */}
      <group ref={lamp}>
        <directionalLight
          position={[0.9, 7, 1.6]} intensity={1.5} color="#fffaf2" castShadow target={target}
          shadow-mapSize={[512, 512]} shadow-radius={4} shadow-blurSamples={12} shadow-bias={-0.0005}
          shadow-camera-left={-2.1} shadow-camera-right={2.1} shadow-camera-top={2.1} shadow-camera-bottom={-2.1} shadow-camera-near={2} shadow-camera-far={12}
        />
        <primitive object={target} />
      </group>
    </>
  );
}

useGLTF.preload(MODEL, false, true);
