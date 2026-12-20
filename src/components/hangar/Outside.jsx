"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, RepeatWrapping, SRGBColorSpace } from "three";
import { light } from "./light";
import { ROOM, STOPS } from "./layout";
import { useHangar } from "./store";
import { picture, upload, useWarm } from "./warm";

// The airfield beyond the door, as it is seen from inside: a concrete apron, a taxiway out to a runway
// that crosses the view, grass, and a real horizon. Skies and ground scans: Poly Haven, CC0
// (assets-src/outside/prepare.mjs; credits in docs/asset-credits.md). Lit by hand, not baked: the late
// sun by day; by night the moon, the hangar's apron floods and its open door, and the edge lights.
// Drawn only while the door is open, and loaded only near the end of the tour or in free roam.
const FILES = { day: "/models/sky-day.avif", night: "/models/sky-night.avif", asphalt: "/models/ground-asphalt.avif", concrete: "/models/ground-concrete.avif", grass: "/models/ground-grass.avif" };
const NEAR_END = STOPS.length - 3;
const FRONT = ROOM.front;
// prepare.mjs: the haze just above each panorama's horizon, and the band's angles.
const HAZE = { day: new Color("rgb(195, 204, 207)"), night: new Color("rgb(130, 143, 158)").multiplyScalar(0.32) };
const SKY_TOP = { day: new Color("#9fbfe0"), night: new Color("#0b1222") };
const BAND = { span: 200, low: 6, high: 34, radius: 150 };
const deg = Math.PI / 180;

function load(url, repeat) {
  return picture(url, true).then((t) => {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
    return t;
  });
}

const groundShader = {
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D asphalt;
    uniform sampler2D concrete;
    uniform sampler2D grass;
    uniform float night;
    uniform float door;
    uniform vec3 haze;
    varying vec3 vWorld;

    float line(float d, float halfWidth) {
      float w = fwidth(d);
      return (1.0 - smoothstep(halfWidth - w, halfWidth + w, abs(d))) * min(1.0, halfWidth * 2.0 / w);
    }
    // soft inside test for a box, with a ragged edge so paving never meets grass on a ruled line
    float inside(vec2 p, vec2 lo, vec2 hi, float soft) {
      vec2 d = min(p - lo, hi - p);
      return smoothstep(-soft, soft, min(d.x, d.y));
    }

    void main() {
      vec2 p = vWorld.xz;
      float big = texture2D(grass, p * 0.0047 + 0.37).g;  // the grass scan, far out of scale, as slow noise
      float mid = texture2D(concrete, p * 0.031).g;

      vec3 g = texture2D(grass, p / 9.0).rgb * mix(0.78, 1.12, big) * mix(vec3(1.0), vec3(1.08, 1.0, 0.82), smoothstep(0.35, 0.7, mid));
      vec3 a = texture2D(asphalt, p / 6.5).rgb * (0.86 + 0.18 * texture2D(asphalt, p / 61.0).g) * vec3(0.92, 0.93, 0.97);
      // the scan is a stained, brownish floor: kept for its grain only, as the pale grey of a swept apron
      vec3 c = texture2D(concrete, p / 5.0).rgb;
      float cl = dot(c, vec3(0.3, 0.55, 0.15));
      c = vec3(0.47 + (cl - 0.42) * 0.55) * (0.93 + 0.1 * mid) * vec3(0.99, 1.0, 1.02);

      float rag = (big - 0.5) * 1.4;
      float apron = inside(p, vec2(-24.0, ${FRONT.toFixed(2)} - 1.0), vec2(24.0, 36.0), 0.25 + 0.2 * rag * rag);
      float taxi = inside(p, vec2(-7.5, 30.0), vec2(7.5, 70.0), 0.2) * (1.0 - apron);
      float runway = inside(vec2(0.0, p.y), vec2(-1.0, 66.0), vec2(1.0, 96.0), 0.2);
      float paved = max(taxi, runway);
      vec3 base = mix(g, a, paved);
      // the grass is worn and darker along the edge of anything paved
      float shoulder = (1.0 - max(paved, apron)) * (1.0 - smoothstep(0.0, 2.5 + 2.0 * big,
        min(min(abs(abs(p.x) - 7.5), abs(p.y - 66.0)), min(abs(p.y - 96.0), abs(abs(p.x) - 24.0) + step(36.0, p.y) * 99.0))));
      base *= 1.0 - 0.22 * shoulder;
      base = mix(base, c, apron);

      // the apron's slabs: saw-cut joints every 5 m
      vec2 slab = abs(fract(vec2(p.x, p.y - ${FRONT.toFixed(2)}) / 5.0) - 0.5) * 5.0;
      base *= 1.0 - 0.32 * apron * max(line(slab.x - 2.5, 0.012), line(slab.y - 2.5, 0.012));

      // paint: yellow on the apron and taxiway, white on the runway, a little worn
      vec3 yellow = vec3(0.86, 0.66, 0.16), white = vec3(0.9, 0.9, 0.86);
      float wear = 0.82 + 0.18 * mid;
      float lead = line(p.x, 0.08) * step(${FRONT.toFixed(2)} + 0.6, p.y) * step(p.y, 66.0);
      float edge = (line(abs(p.x) - 7.05, 0.08) + line(abs(p.x) - 7.35, 0.08)) * step(36.0, p.y) * step(p.y, 65.6);
      float hold = (line(p.y - 62.0, 0.08) + line(p.y - 62.35, 0.08)
        + (line(p.y - 62.95, 0.08) + line(p.y - 63.3, 0.08)) * step(0.5, fract(p.x / 1.8))) * step(abs(p.x), 7.0);
      float stand = line(p.y - (${FRONT.toFixed(2)} + 9.0), 0.08) * step(abs(p.x), 2.2);
      base = mix(base, yellow * wear, clamp(lead + edge + hold + stand, 0.0, 1.0) * 0.9);
      float sides = line(p.y - 66.75, 0.45) + line(p.y - 95.25, 0.45);
      float centre = line(p.y - 81.0, 0.45) * step(0.4, fract(p.x / 50.0));
      float keys = step(abs(fract(p.y / 2.8) - 0.5), 0.3) * step(abs(p.x + 96.0), 15.0) * step(68.5, p.y) * step(p.y, 93.5);
      base = mix(base, white * wear, clamp(sides + centre + keys, 0.0, 1.0) * 0.88);

      // light: the low warm sun by day; at night the moon, two floods on the hangar's front, and the door
      vec3 sun = vec3(1.05, 0.93, 0.78);
      vec3 moon = vec3(0.06, 0.075, 0.12);
      float out_ = p.y - ${FRONT.toFixed(2)};
      vec2 fl = vec2(abs(p.x) - 6.0, out_ - 7.0);
      float flood = 1.0 / (1.0 + dot(fl, fl) / 45.0) * smoothstep(-1.0, 3.0, out_);
      float spill = door * exp(-max(out_, 0.0) / 4.5) * (1.0 - smoothstep(2.6 + 0.4 * out_, 3.6 + 0.55 * out_, abs(p.x)));
      vec3 lamp = vec3(1.0, 0.78, 0.52);
      vec3 lit = mix(sun + lamp * spill * 0.25, moon + lamp * (flood * 0.42 + spill * 0.7), night);
      vec3 col = base * lit;

      float dist = length(vWorld - cameraPosition);
      col = mix(col, haze, smoothstep(25.0, 150.0, dist) * mix(0.85, 0.95, night));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
};

const skyShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying float vUp;
    void main() {
      vUv = uv;
      vUp = normalize(position).y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D day;
    uniform sampler2D dark;
    uniform float night;
    uniform float ready;
    uniform vec3 top;
    uniform vec3 haze;
    varying vec2 vUv;
    varying float vUp;
    void main() {
      vec2 uv = vec2(1.0 - vUv.x, vUv.y); // seen from inside
      vec3 d = texture2D(day, uv).rgb;
      // the night panorama is a long exposure: brought down to what the eye sees, its green glow turned to moonlight
      vec3 n = texture2D(dark, uv).rgb;
      n = mix(vec3(dot(n, vec3(0.3, 0.5, 0.2))), n, 0.4) * vec3(0.9, 0.97, 1.14) * 0.3;
      vec3 c = mix(d, n, night);
      // into the plain sky above the band, and the haze below it where the ground takes over
      float k = smoothstep(0.82, 1.0, vUv.y);
      c = mix(c, top, k);
      gl_FragColor = vec4(mix(mix(haze, top, smoothstep(0.0, 0.35, vUp)), c, ready), 1.0);
      #include <colorspace_fragment>
    }`,
};

// The plain sky round the band and above it: haze at the horizon into the band's own top colour.
const domeShader = {
  vertexShader: skyShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform vec3 top;
    uniform vec3 haze;
    varying float vUp;
    void main() {
      gl_FragColor = vec4(mix(haze, top, smoothstep(0.0, 0.35, vUp)), 1.0);
      #include <colorspace_fragment>
    }`,
};

// Edge lights, lit at night only: white along both sides of the runway, blue along the taxiway.
const lampShader = {
  vertexShader: /* glsl */ `
    attribute vec3 tint;
    uniform float scale;
    varying vec3 vTint;
    varying float vFar;
    void main() {
      vTint = tint;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vFar = smoothstep(40.0, 260.0, -mv.z);
      gl_PointSize = clamp(scale * 0.35 / -mv.z, 2.0, 7.0);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform float night;
    varying vec3 vTint;
    varying float vFar;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float a = exp(-r * r * 9.0) + 0.18 * exp(-r * r * 2.5); // a small bright core and a faint ring, no bloom
      gl_FragColor = vec4(vTint * a * night * (1.0 - 0.6 * vFar), 1.0);
      #include <colorspace_fragment>
    }`,
};

function edgeLights() {
  const pos = [], tint = [];
  const add = (x, z, c) => { pos.push(x, 0.25, z); tint.push(...c); };
  for (let x = -330; x <= 330; x += 30) { add(x, 66.2, [1.0, 0.93, 0.8]); add(x, 95.8, [1.0, 0.93, 0.8]); }
  for (let z = 37.5; z <= 62; z += 7.5) for (const s of [-1, 1]) add(s * 7.9, z, [0.35, 0.55, 1.0]);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("tint", new BufferAttribute(new Float32Array(tint), 3));
  return g;
}

export default function Outside() {
  const group = useRef(null);
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const height = useThree((s) => s.size.height);
  const dpr = useThree((s) => s.viewport.dpr);
  const near = useHangar((s) => s.stop >= NEAR_END || s.roam);
  const night = useHangar((s) => s.night);
  const [maps, setMaps] = useState(null);
  const [dark, setDark] = useState(null);

  useEffect(() => {
    if (!near || maps) return;
    let alive = true;
    Promise.all([load(FILES.day), load(FILES.asphalt, true), load(FILES.concrete, true), load(FILES.grass, true)])
      .then(async ([day, asphalt, concrete, grass]) => { await upload(gl, [day, asphalt, concrete, grass]); if (alive) { setMaps({ day, asphalt, concrete, grass }); invalidate(); } })
      .catch((e) => console.warn("Hangar: airfield not loaded,", e?.message));
    return () => { alive = false; };
  }, [near, maps, gl, invalidate]);
  useEffect(() => {
    if (!near || !night || dark) return;
    let alive = true;
    load(FILES.night).then(async (t) => { await upload(gl, [t]); if (alive) { setDark(t); invalidate(); } }).catch(() => {});
    return () => { alive = false; };
  }, [near, night, dark, gl, invalidate]);
  useWarm(maps); // the door opens a stop later
  useEffect(() => () => { for (const t of Object.values(maps ?? {})) t.dispose(); }, [maps]);
  useEffect(() => () => dark?.dispose(), [dark]);

  const [ground] = useState(() => ({ ...groundShader, uniforms: { asphalt: { value: null }, concrete: { value: null }, grass: { value: null }, night: light.night, door: light.door, haze: { value: new Color() } } }));
  const [sky] = useState(() => ({ ...skyShader, uniforms: { day: { value: null }, dark: { value: null }, night: { value: 0 }, ready: { value: 0 }, top: { value: new Color() }, haze: { value: new Color() } } }));
  const [dome] = useState(() => ({ ...domeShader, uniforms: { top: sky.uniforms.top, haze: sky.uniforms.haze } }));
  const [lamps] = useState(() => ({ ...lampShader, uniforms: { night: light.night, scale: { value: 800 } } }));
  const points = useMemo(() => edgeLights(), []);
  useEffect(() => () => points.dispose(), [points]);

  // Through the frame loop (the materials' values change with the night): a ref on the live objects.
  const live = useRef(null);
  useEffect(() => { live.current = { ground, sky, lamps, maps, dark }; }, [ground, sky, lamps, maps, dark]);
  useFrame(() => {
    const open = light.door.value > 0.001;
    group.current.visible = open;
    const l = live.current;
    if (!open || !l) return;
    const n = light.night.value;
    if (l.maps) {
      l.ground.uniforms.asphalt.value = l.maps.asphalt;
      l.ground.uniforms.concrete.value = l.maps.concrete;
      l.ground.uniforms.grass.value = l.maps.grass;
      l.sky.uniforms.day.value = l.maps.day;
    }
    // without its own night panorama yet, the night sky is the day's, darkened
    l.sky.uniforms.dark.value = l.dark ?? l.maps?.day ?? null;
    l.sky.uniforms.ready.value = l.maps ? 1 : 0;
    l.sky.uniforms.night.value = n;
    l.ground.uniforms.haze.value.lerpColors(HAZE.day, HAZE.night, n);
    l.sky.uniforms.haze.value.copy(l.ground.uniforms.haze.value);
    l.sky.uniforms.top.value.lerpColors(SKY_TOP.day, SKY_TOP.night, n);
    l.lamps.uniforms.scale.value = height * dpr;
  });

  return (
    <group ref={group} visible={false}>
      {/* the plain sky above and round the band */}
      <mesh position={[0, 0, FRONT]} renderOrder={-2}>
        <sphereGeometry args={[160, 24, 12]} />
        <shaderMaterial args={[dome]} side={BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, FRONT]} renderOrder={-1}>
        <sphereGeometry args={[BAND.radius, 64, 12, (90 - BAND.span / 2) * deg, BAND.span * deg, (90 - BAND.high) * deg, (BAND.high + BAND.low) * deg]} />
        <shaderMaterial args={[sky]} side={BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {maps && (
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, FRONT + 60]}>
          <circleGeometry args={[140, 48]} />
          <shaderMaterial args={[ground]} toneMapped={false} />
        </mesh>
      )}
      <points geometry={points} frustumCulled={false}>
        <shaderMaterial args={[lamps]} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}
