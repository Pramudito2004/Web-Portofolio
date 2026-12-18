"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { ShaderMaterial } from "three";
import { propsMaterial } from "./light";
import { prepareLightMaps } from "./room";

// Scanned props (Poly Haven CC0, Sketchfab CC-BY: see Credits). Loaded after the building,
// so the hangar shows first and the props follow a moment later.
const MODEL = "/models/props.glb";
const COLOR = "/models/props-color.avif";

export default function Props() {
  const { nodes } = useGLTF(MODEL, false, true);
  const color = useTexture(COLOR, (t) => prepareLightMaps([t]));
  const invalidate = useThree((s) => s.invalidate);
  const material = useMemo(() => new ShaderMaterial(propsMaterial(color)), [color]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => invalidate(), [invalidate]);
  return <mesh geometry={nodes.Props.geometry} material={material} position={nodes.Props.position} scale={nodes.Props.scale} />;
}
