"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { AdditiveBlending } from "three";
import { STOPS } from "./layout";
import { light } from "./light";
import { again } from "./pace";
import { useHangar, walk } from "./store";

// Where each kind of movement can be seen from; elsewhere it rests and costs nothing.
const FAN_ZONES = ["aircraft", "logbook"];
const DUST_ZONES = ["aircraft", "contact"];
const MOTES = 420;
// Direction to the sun and the high windows it comes through, as baked in build_hangar.py.
const SUN = [0.819, 0.375, 0.435];
const WINDOWS = { x: 5.97, y: [2.77, 3.43], z: [[-5.8, -2.6], [-1.5, 1.7], [2.8, 6.0]] };

const dustShader = {
  vertexShader: /* glsl */ `
    attribute float seed;
    uniform float time;
    uniform float scale;
    varying float vLit;
    bool inside(float v, vec2 r) { return v > r.x && v < r.y; }
    void main() {
      vec3 p = position + vec3(
        sin(time * 0.05 + seed * 40.0) * 0.35,
        sin(time * 0.037 + seed * 17.0) * 0.25,
        cos(time * 0.043 + seed * 29.0) * 0.35);
      // Follow the ray to the sun out to the window wall: lit if it leaves through a pane.
      float t = (${WINDOWS.x.toFixed(2)} - p.x) / ${SUN[0]};
      float y = p.y + t * ${SUN[1]};
      float z = p.z + t * ${SUN[2]};
      bool pane = inside(z, vec2(${WINDOWS.z[0].map((v) => v.toFixed(2)).join(", ")}))
        || inside(z, vec2(${WINDOWS.z[1].map((v) => v.toFixed(2)).join(", ")}))
        || inside(z, vec2(${WINDOWS.z[2].map((v) => v.toFixed(2)).join(", ")}));
      vLit = (t > 0.0 && pane && inside(y, vec2(${WINDOWS.y.map((v) => v.toFixed(2)).join(", ")}))) ? 1.0 : 0.0;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (0.6 + fract(seed * 7.13)) * scale * 0.006 / -mv.z;
    }`,
  fragmentShader: /* glsl */ `
    uniform float power;
    uniform float night;
    varying float vLit;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.0, r) * mix(0.05, 0.75, vLit) * power * (1.0 - night); // no sun after dark
      gl_FragColor = vec4(vec3(1.0, 0.78, 0.55) * a, 1.0);
    }`,
};

// Motes spread over the hall, between the high windows and the floor the shafts reach.
function motes() {
  const position = new Float32Array(MOTES * 3), seed = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) {
    seed[i] = Math.random();
    position.set([-3 + Math.random() * 8.5, 0.3 + Math.random() * 3, -6 + Math.random() * 12.5], i * 3);
  }
  return { position, seed };
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Small life in the room: the wall fan turns, and dust floats in the sun from the high windows. */
export default function Ambient({ fan, blades, material }) {
  const quality = useHangar((s) => s.quality);
  const invalidate = useThree((s) => s.invalidate);
  const height = useThree((s) => s.size.height);
  const dpr = useThree((s) => s.viewport.dpr);
  const spinner = useRef(null);
  const dust = useRef(null);
  const [data] = useState(motes);
  const [uniforms] = useState(() => ({ time: { value: 0 }, scale: { value: 400 }, power: light.power, night: light.night }));

  useEffect(() => {
    if (dust.current) dust.current.uniforms.scale.value = height * dpr;
  }, [height, dpr, quality]);

  // A hidden tab gets no frames; pick up again when it comes back.
  useEffect(() => {
    const back = () => !document.hidden && invalidate();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [invalidate]);

  const showDust = quality === "high";

  useFrame((_, delta) => {
    if (reduced()) return;
    const dt = Math.min(delta, 0.1);
    const zone = STOPS[walk.index].zone;
    const near = walk.travel > 0 ? STOPS[walk.index + 1]?.zone : zone;
    const fanOn = FAN_ZONES.includes(zone) || FAN_ZONES.includes(near);
    const dustOn = !!dust.current && (DUST_ZONES.includes(zone) || DUST_ZONES.includes(near));
    if (fanOn) spinner.current.rotation.z -= dt * 1.4;
    if (dustOn) dust.current.uniforms.time.value += dt;
    if (fanOn || dustOn) again(invalidate);
  });

  return (
    <>
      <group position={fan.position}>
        <mesh ref={spinner} geometry={blades.geometry} material={material} position={blades.position} scale={blades.scale} />
      </group>
      {showDust && (
        <points frustumCulled={false} renderOrder={3}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[data.position, 3]} />
            <bufferAttribute attach="attributes-seed" args={[data.seed, 1]} />
          </bufferGeometry>
          <shaderMaterial
            ref={dust} uniforms={uniforms} vertexShader={dustShader.vertexShader} fragmentShader={dustShader.fragmentShader}
            transparent depthWrite={false} blending={AdditiveBlending}
          />
        </points>
      )}
    </>
  );
}
