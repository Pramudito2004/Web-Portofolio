"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { CylinderGeometry, ExtrudeGeometry, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Shape } from "three";
import { STOPS } from "./layout";
import { shade as printed } from "./light";
import { LOGOS } from "./logos";
import * as draw from "./signs";
import { useHangar } from "./store";
import css from "./hangar.module.css";

// The toolbox pegboard (build_hangar.py, "pegboard with four tool groups"): its face is at z = -6.438.
// Each group has a free strip left and right of the real tools: [x of the left strip, x of the right
// strip], and the top and bottom of the space under the group's label.
const FACE = -6.438;
const GROUPS = {
  backend: { strips: [0.172, 1.195], y: [2.2, 1.72], color: "#c0434b", label: "Backend" },
  uav: { strips: [1.43, 2.455], y: [2.2, 1.72], color: "#f0b45a", label: "UAV" },
  frontend: { strips: [0.172, 1.19], y: [1.5, 1.03], color: "#4fb3a9", label: "Frontend & mobile" },
  tools: { strips: [1.405, 2.43], y: [1.5, 1.03], color: "#9aa3ad", label: "Tools" },
};
// id, group, name, logo (Simple Icons path or a glyph of signs.js), its colour, where I used it (docs/naskah-hanggar.md)
const TAGS = [
  ["laravel", "backend", "Laravel", LOGOS.laravel, "#ff2d20", "HRIS backend for 100+ employees, and the Wernasari Batik store"],
  ["node", "backend", "Node.js · Next.js", LOGOS.node, "#5fa04e", "BookIt, a team project for event tickets"],
  ["python", "backend", "Python", LOGOS.python, "#4b8bbe", "The AI GCS bridge inside MAVProxy, and my Steam review research"],
  ["rest", "backend", "REST API", "api", "#e9e4da", "The HRIS API: records, attendance, projects and reports"],
  ["mysql", "backend", "MySQL", LOGOS.mysql, "#5b9bd5", "HRIS and Wernasari Batik"],
  ["postgres", "backend", "PostgreSQL", LOGOS.postgres, "#6d8fe8", "BookIt"],
  ["ardupilot", "uav", "ArduPilot", "quad", "#f0b45a", "Flight firmware on the team's quadplane: parameters and the hover-to-cruise transition"],
  ["mavlink", "uav", "MAVLink", "link", "#f0b45a", "How Akasha Planner and the AI GCS talk to the aircraft"],
  ["mavproxy", "uav", "MAVProxy", "term", "#f0b45a", "The base the AI GCS bridge runs inside"],
  ["planner", "uav", "Mission Planner", "map", "#f0b45a", "Mission setup and tuning for the quadplane"],
  ["javascript", "frontend", "JavaScript", LOGOS.javascript, "#f7df1e", "The AI GCS web interface: map, flight display, waypoints"],
  ["typescript", "frontend", "TypeScript", LOGOS.typescript, "#4a90d9", "SuiPulse, a digital inheritance vault"],
  ["vue", "frontend", "Vue.js", LOGOS.vue, "#4fc08d", "Wernasari Batik"],
  ["inertia", "frontend", "Inertia.js", LOGOS.inertia, "#a37cf0", "HRIS"],
  ["kotlin", "frontend", "Kotlin", LOGOS.kotlin, "#9a7bff", "Akasha Planner, HealLink and ChitChat"],
  ["java", "frontend", "Java", LOGOS.java, "#f89820", "Akasha Planner"],
  ["git", "tools", "Git", LOGOS.git, "#f05032", "Every project on this page"],
  ["docker", "tools", "Docker", LOGOS.docker, "#2496ed", "Part of my everyday toolbox"],
];
const TOOLBOX = STOPS.findIndex((s) => s.id === "toolbox");
const DEPTH = 0.004;
const HOLE = 26 / 384; // hole centre below the top edge, as a share of the width (signs.tag)

/** Where every tag hangs: two columns per group, beside the real tools. */
function layout() {
  const out = [];
  for (const [group, g] of Object.entries(GROUPS)) {
    const mine = TAGS.filter((t) => t[1] === group);
    const left = Math.ceil(mine.length / 2);
    mine.forEach((t, i) => {
      const col = i < left ? 0 : 1, row = col ? i - left : i, count = col ? mine.length - left : left;
      const pitch = (g.y[0] - g.y[1]) / count;
      const w = group === "tools" ? 0.175 : 0.165;
      const h = Math.min(0.135, pitch - 0.045);
      const top = g.y[0] - pitch * row - (pitch - h - 0.02) / 2;
      out.push({ id: t[0], group, name: t[2], logo: t[3], brand: t[4], note: t[5], color: g.color, label: g.label, w, h, hook: [g.strips[col], top - HOLE * w] });
    });
  }
  return out;
}

function plate(w, h) {
  const r = 0.012, s = new Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const hole = new Shape();
  hole.absarc(0, h / 2 - HOLE * w, 0.0048, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: false, curveSegments: 6 });
}

/** Plates and printed faces for every tag. `font` is only there to draw them again once it loads. */
function faces(tags, font) {
  return tags.map((t) => {
    const geometry = plate(t.w, t.h);
    const map = draw.tag(t.name, t.logo, t.brand, t.color, t.w / t.h, font);
    // The plate's front cap has UVs in metres, centred: fit the picture to it.
    map.repeat.set(1 / t.w, 1 / t.h);
    map.offset.set(0.5, 0.5);
    const face = new MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5 });
    return { geometry, face, map };
  });
}

const pointer = (on) => { document.body.style.cursor = on ? "pointer" : ""; };
const spot = new Object3D();

/** The toolbox tags: one per technology, hung on the pegboard. Point at one to swing it out and read it. */
export default function Board({ go }) {
  const invalidate = useThree((s) => s.invalidate);
  const tags = useMemo(() => layout(), []);
  const [font, setFont] = useState(draw.fontReady);
  const [hover, setHover] = useState(null);
  const [pinned, setPinned] = useState(null);
  const active = hover ?? pinned;
  const nodes = useRef([]);
  const motion = useRef(tags.map(() => ({ swing: (Math.sin(tags.length) * 0.02), spin: 0, lift: 0 })));

  useEffect(() => {
    let alive = true;
    if (!font) draw.loadFont().then(() => alive && setFont(true));
    return () => { alive = false; };
  }, [font]);

  // Shared by every tag: the plate's edge, the hooks and the shadows on the board.
  const kit = useMemo(() => {
    const edge = new MeshStandardMaterial({ color: "#121417", roughness: 0.45, metalness: 0.1 });
    const peg = new CylinderGeometry(0.0022, 0.0022, 0.03, 6).rotateX(Math.PI / 2).translate(0, 0, 0.015);
    const hooks = new InstancedMesh(peg, new MeshStandardMaterial({ color: "#9aa0a6", roughness: 0.35, metalness: 0.9 }), tags.length);
    const blot = draw.blot();
    const shadows = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: blot, color: "#000", transparent: true, opacity: 0.42, depthWrite: false }), tags.length);
    tags.forEach((t, i) => {
      spot.position.set(t.hook[0], t.hook[1], FACE);
      spot.scale.set(1, 1, 1);
      spot.updateMatrix();
      hooks.setMatrixAt(i, spot.matrix);
    });
    hooks.frustumCulled = shadows.frustumCulled = false;
    return { edge, peg, hooks, blot, shadows };
  }, [tags]);
  useEffect(() => () => {
    kit.edge.dispose(); kit.peg.dispose(); kit.hooks.material.dispose(); kit.hooks.dispose();
    kit.blot.dispose(); kit.shadows.geometry.dispose(); kit.shadows.material.dispose(); kit.shadows.dispose();
  }, [kit]);

  // Each tag: its plate and its own printed face (drawn again once the web font is in).
  const plates = useMemo(() => faces(tags, font), [tags, font]);
  useEffect(() => () => plates.forEach((p) => { p.geometry.dispose(); p.face.dispose(); p.map.dispose(); }), [plates]);
  // The frame loop changes these every frame, so it reaches them through a ref.
  const live = useRef(null);
  useEffect(() => { live.current = { kit, plates }; }, [kit, plates]);

  useFrame((_, delta) => {
    if (!live.current) return;
    const { kit, plates } = live.current;
    const dt = Math.min(delta, 0.05);
    const shade = printed();
    let busy = false;
    tags.forEach((t, i) => {
      const node = nodes.current[i];
      if (!node) return;
      const m = motion.current[i];
      plates[i].face.color.setScalar(0.95 * shade);
      // a damped pendulum on its hook, and a slide out along the peg while it is looked at
      m.spin += (-38 * m.swing - 2.4 * m.spin) * dt;
      m.swing += m.spin * dt;
      const want = active === t.id ? 1 : 0;
      m.lift += (want - m.lift) * (1 - Math.exp(-9 * dt));
      if (Math.abs(m.spin) > 0.002 || Math.abs(m.swing) > 0.002 || Math.abs(want - m.lift) > 0.002) busy = true;
      node.rotation.z = m.swing;
      node.rotation.x = -0.12 * m.lift;
      node.position.z = FACE + 0.004 + 0.018 * m.lift;
      node.scale.setScalar(1 + 0.3 * m.lift);
      // its shadow on the board: below the plate, softer and wider as it comes away
      const drop = t.h / 2 - HOLE * t.w;
      spot.position.set(t.hook[0] + Math.sin(m.swing) * drop + 0.006 + 0.01 * m.lift, t.hook[1] - Math.cos(m.swing) * drop - 0.012 - 0.012 * m.lift, FACE + 0.0015);
      spot.rotation.set(0, 0, m.swing);
      spot.scale.set((t.w + 0.05) * (1 + 0.35 * m.lift), (t.h + 0.05) * (1 + 0.35 * m.lift), 1);
      spot.updateMatrix();
      kit.shadows.setMatrixAt(i, spot.matrix);
    });
    kit.shadows.material.setValues({ opacity: 0.42 * shade });
    kit.shadows.instanceMatrix.needsUpdate = true;
    if (busy) invalidate();
  });

  const kick = (i) => { motion.current[i].spin += (i % 2 ? 1 : -1) * 1.5; invalidate(); };
  const tip = tags.find((t) => t.id === active);

  return (
    <group>
      <primitive object={kit.hooks} />
      <primitive object={kit.shadows} />
      {tags.map((t, i) => (
        <group key={t.id} ref={(el) => { nodes.current[i] = el; }} position={[t.hook[0], t.hook[1], FACE + 0.004]}>
          <mesh
            geometry={plates[i].geometry}
            material={[plates[i].face, kit.edge]}
            position={[0, -(t.h / 2 - HOLE * t.w), 0]}
            onPointerOver={(e) => { e.stopPropagation(); setHover(t.id); kick(i); pointer(true); }}
            onPointerOut={() => { setHover((h) => (h === t.id ? null : h)); pointer(false); }}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta > 6) return;
              if (useHangar.getState().stop !== TOOLBOX) go("toolbox");
              setPinned((p) => (p === t.id ? null : t.id));
              kick(i);
            }}
          />
          {tip?.id === t.id && (
            <Html position={[0, -(t.h - HOLE * t.w) - 0.006, DEPTH]} zIndexRange={[25, 0]} style={{ pointerEvents: "none" }}>
              <div className={css.tip} role="status">
                <small>{t.label}</small>
                <strong>{t.name}</strong>
                {t.note}
              </div>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}
