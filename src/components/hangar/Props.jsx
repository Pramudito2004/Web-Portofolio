"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { BufferAttribute, ShaderMaterial } from "three";
import { light, propsMaterial } from "./light";
import { prepareLightMaps } from "./room";
import { useHangar } from "./store";

// Scanned props (Poly Haven CC0, Sketchfab CC-BY: see Credits). Loaded after the building,
// so the hangar shows first and the props follow a moment later.
const MODEL = "/models/props.glb";
const COLOR = "/models/props-color.avif";
// Their night light, two bytes a vertex in the file's order (assets-src/hangar/night_split.mjs).
const NIGHT = "/models/props-night.bin";

export default function Props() {
  const { nodes } = useGLTF(MODEL, false, true);
  const color = useTexture(COLOR, (t) => prepareLightMaps([t]));
  const invalidate = useThree((s) => s.invalidate);
  const material = useMemo(() => new ShaderMaterial(propsMaterial(color)), [color]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => invalidate(), [invalidate]);
  const night = useHangar((s) => s.night);
  const geometry = nodes.Props.geometry;
  useEffect(() => {
    if (!night || geometry.getAttribute("_night")) return;
    let alive = true;
    fetch(NIGHT).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((buf) => {
      if (!alive) return;
      const bytes = new Uint8Array(buf);
      if (bytes.length !== geometry.attributes.position.count * 2) throw new Error("props-night.bin does not match props.glb");
      geometry.setAttribute("_night", new BufferAttribute(bytes, 2, true));
      light.propsNight.value = 1;
      useHangar.setState((s) => ({ nightReady: { ...s.nightReady, props: true } }));
      invalidate();
    }).catch((e) => {
      console.warn("Hangar: the props' night light not loaded,", e?.message);
      useHangar.setState((s) => ({ nightReady: { ...s.nightReady, props: true } })); // the room still turns, the props keep the day's light
    });
    return () => { alive = false; };
  }, [night, geometry, invalidate]);
  return <mesh geometry={nodes.Props.geometry} material={material} position={nodes.Props.position} scale={nodes.Props.scale} />;
}
