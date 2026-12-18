"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { BackSide, Color, Object3D } from "three";
import { light } from "./light";
import { ROOM } from "./layout";

const TREES = 120;

/** The airfield. Only drawn while the door is open. */
export default function Outside() {
  const group = useRef(null);
  const trees = useRef(null);

  useLayoutEffect(() => {
    const o = new Object3D();
    const tint = new Color();
    for (let i = 0; i < TREES; i++) {
      const r = (n) => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
      const size = 2.2 + r(1) * 3.4;
      o.position.set((i % 2 ? 1 : -1) * (26 + r(2) * 46), size * 0.45, 24 + r(3) * 120);
      o.scale.set(size, size * (0.7 + r(4) * 0.5), size);
      o.rotation.y = r(5) * 6;
      o.updateMatrix();
      trees.current.setMatrixAt(i, o.matrix);
      trees.current.setColorAt(i, tint.setHSL(0.2 + r(6) * 0.05, 0.3, 0.2 + r(7) * 0.08));
    }
  }, []);
  useFrame(() => { group.current.visible = light.door.value > 0.001; });

  return (
    <group ref={group} visible={false}>
      <mesh position={[0, 0, 30]} renderOrder={-1}>
        <sphereGeometry args={[160, 24, 16]} />
        <shaderMaterial
          side={BackSide} depthWrite={false}
          vertexShader="varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader={`varying float h; void main(){
            // late afternoon: amber at the horizon, blue-grey above
            vec3 c = mix(vec3(0.98, 0.64, 0.40), vec3(0.30, 0.38, 0.54), smoothstep(0.0, 0.45, h));
            gl_FragColor = vec4(c * 1.15, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
      <group position-z={ROOM.front + 0.01}>
        {[
          ["#6c6f47", [300, 170], [0, -0.06, 85]],
          ["#9c9184", [16, 12], [0, -0.04, 6]],
          ["#5d5a58", [10, 158], [0, -0.03, 91]],
        ].map(([color, size, at]) => (
          <mesh key={color} rotation-x={-Math.PI / 2} position={at}>
            <planeGeometry args={size} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
        {Array.from({ length: 12 }, (_, i) => <Paint key={i} at={[0, 22 + i * 9]} size={[0.3, 4.5]} />)}
        {[-1, 1].map((s) => <Paint key={s} at={[s * 4.6, 91]} size={[0.18, 156]} />)}
        {[-3.6, -2.6, -1.6, 1.6, 2.6, 3.6].map((x) => <Paint key={x} at={[x, 15.5]} size={[0.55, 4]} />)}
      </group>
      <instancedMesh ref={trees} args={[null, null, TREES]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}

const Paint = ({ at, size }) => (
  <mesh rotation-x={-Math.PI / 2} position={[at[0], -0.015, at[1]]}>
    <planeGeometry args={size} />
    <meshBasicMaterial color="#d9cdb9" />
  </mesh>
);
