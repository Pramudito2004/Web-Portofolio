"use client";

import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { BufferAttribute, ShaderMaterial } from "three";
import { light, propsMaterial } from "./light";
import { prepareLightMaps } from "./room";
import { useHangar } from "./store";
import { picture, prepare, upload } from "./warm";

// Scanned props (Poly Haven CC0, Sketchfab CC-BY: see Credits). Loaded after the building,
// so the hangar shows first and the props follow a moment later.
const MODEL = "/models/props.glb";
const COLOR = "/models/props-color.avif";
// Their night light, two bytes a vertex in the file's order (assets-src/hangar/night_split.mjs).
const NIGHT = "/models/props-night.bin";

export default function Props() {
  const { nodes } = useGLTF(MODEL, false, true);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const [material, setMaterial] = useState(null);
  const [shown, setShown] = useState(false);
  const mesh = useRef(null);
  // The loading screen has gone by the time these arrive, so they come in fully prepared or not yet.
  useEffect(() => {
    let alive = true, made = null, color = null;
    picture(COLOR).then(async (t) => {
      color = t;
      prepareLightMaps([t]);
      await upload(gl, [t]);
      if (!alive) { t.dispose(); return; }
      made = new ShaderMaterial(propsMaterial(t));
      setMaterial(made);
    }).catch((e) => console.warn("Hangar: props not loaded,", e?.message));
    return () => { alive = false; made?.dispose(); color?.dispose(); };
  }, [gl]);
  useEffect(() => {
    if (!material) return;
    let alive = true;
    prepare(gl, mesh.current, camera, scene).then(() => { if (alive) { setShown(true); invalidate(); } });
    return () => { alive = false; };
  }, [material, gl, scene, camera, invalidate]);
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
  if (!material) return null;
  return <mesh ref={mesh} visible={shown} geometry={nodes.Props.geometry} material={material} position={nodes.Props.position} scale={nodes.Props.scale} />;
}
