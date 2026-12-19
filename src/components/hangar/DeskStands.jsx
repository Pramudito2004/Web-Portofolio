"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CatmullRomCurve3, ExtrudeGeometry, MeshStandardMaterial, Shape, TubeGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shade as printed } from "./light";

// The three monitors' stands and leads on the control desk. The scanned Dell stand came out of
// props.glb (assets-src/hangar/strip_stands.mjs): decimated, its base had loose specks and a
// broken bevel, its column had become one thin sheet (the screen seemed to float) and its lead a
// flat, kinked ribbon. Here each stand is a base flat on the desk top, a column rising from its
// back and a hinge into the screen's back, on the old footprint so the baked shade still fits.

const DESK = 0.758;        // desk top, three.js metres
const BACK = -5.93;        // the desk's back edge (x)
// As in build_hangar.py: name, z, x, yaw of each screen anchor; the stand stands behind it.
const SCREENS = [[0.9, -5.48, 105], [0, -5.58, 90], [-0.9, -5.48, 75]];
const BASE = { depth: 0.288, width: 0.368, corner: 0.035, f: -0.11, thick: 0.02, bevel: 0.004 };
// in the screen's frame: the column stands on the back of the base; the hinge reaches into the
// screen's back (at f -0.086) a little, so no seam shows
const COLUMN = { f: -0.205, depth: 0.026, width: 0.07, from: DESK + 0.016, to: 1.39 };
const HINGE = { from: -0.214, to: -0.072, width: 0.1, height: 0.07, y: 1.3 };

/** A rounded block in the screen's frame: depth along f, width across, centred on (f, y). */
function block(at, yaw, f, y, depth, height, width, r) {
  const g = new RoundedBoxGeometry(depth, height, width, 2, r).toNonIndexed().rotateY(((yaw - 90) * Math.PI) / 180);
  const c = at(f, y);
  return g.translate(c.x, c.y, c.z);
}

/** A point in the screen's own frame: f towards the viewer, y up, s across (as `at` in build_hangar.py). */
function frame([z, x, yaw]) {
  const nx = Math.sin((yaw * Math.PI) / 180), nz = Math.cos((yaw * Math.PI) / 180);
  return (f, y, s = 0) => new Vector3(x + nx * f + nz * s, y, z + nz * f - nx * s);
}

function baseGeometry() {
  const { depth: d, width: w, corner: r } = BASE;
  const s = new Shape();
  s.moveTo(-d / 2 + r, -w / 2);
  s.lineTo(d / 2 - r, -w / 2); s.quadraticCurveTo(d / 2, -w / 2, d / 2, -w / 2 + r);
  s.lineTo(d / 2, w / 2 - r); s.quadraticCurveTo(d / 2, w / 2, d / 2 - r, w / 2);
  s.lineTo(-d / 2 + r, w / 2); s.quadraticCurveTo(-d / 2, w / 2, -d / 2, w / 2 - r);
  s.lineTo(-d / 2, -w / 2 + r); s.quadraticCurveTo(-d / 2, -w / 2, -d / 2 + r, -w / 2);
  const g = new ExtrudeGeometry(s, {
    depth: BASE.thick - 2 * BASE.bevel, bevelEnabled: true, bevelThickness: BASE.bevel, bevelSize: BASE.bevel,
    bevelSegments: 2, curveSegments: 4,
  });
  // lay it flat with its underside on y = 0
  g.rotateX(-Math.PI / 2).translate(0, BASE.bevel, 0);
  return g;
}

function build() {
  const bases = [], leads = [];
  for (const screen of SCREENS) {
    const at = frame(screen);
    const [, , yaw] = screen;
    const centre = at(BASE.f, DESK);
    const g = baseGeometry().rotateY(((yaw - 90) * Math.PI) / 180); // its depth along the screen's facing
    bases.push(g.translate(centre.x, centre.y, centre.z));
    const { f, depth, width, from, to } = COLUMN;
    bases.push(block(at, yaw, f, (from + to) / 2, depth, to - from, width, 0.008));
    bases.push(block(at, yaw, (HINGE.from + HINGE.to) / 2, HINGE.y, HINGE.to - HINGE.from, HINGE.height, HINGE.width, 0.012));
    // Out of the back of the screen, down beside the column, behind the base, over the desk's back edge.
    const pts = [
      at(-0.078, 1.09, 0.08), at(-0.125, 1.045, 0.084), at(-0.2, 0.975, 0.078), at(-0.238, 0.88, 0.072),
      at(-0.262, 0.805, 0.068), at(-0.282, DESK + 0.012, 0.06), at(-0.31, DESK + 0.0036, 0.045),
    ];
    const end = pts[pts.length - 1];
    pts.push(new Vector3(BACK + 0.03, DESK + 0.0036, end.z - 0.01), new Vector3(BACK - 0.004, DESK - 0.006, end.z - 0.015),
      new Vector3(BACK - 0.012, DESK - 0.06, end.z - 0.02), new Vector3(BACK - 0.014, 0.5, end.z - 0.02));
    leads.push(new TubeGeometry(new CatmullRomCurve3(pts, false, "centripetal"), 64, 0.0036, 8, false));
  }
  const base = mergeGeometries(bases), lead = mergeGeometries(leads);
  bases.forEach((g) => g.dispose());
  leads.forEach((g) => g.dispose());
  return {
    base, lead,
    baseMat: new MeshStandardMaterial({ color: "#222327", roughness: 0.42, metalness: 0.35 }),
    leadMat: new MeshStandardMaterial({ color: "#121213", roughness: 0.62, metalness: 0 }),
  };
}

export default function DeskStands() {
  const kit = useMemo(() => build(), []);
  useEffect(() => () => { kit.base.dispose(); kit.lead.dispose(); kit.baseMat.dispose(); kit.leadMat.dispose(); }, [kit]);
  // dims and brightens with the hangar lights, like everything baked
  const shade = useRef(-1);
  useFrame(() => {
    const p = printed();
    if (p === shade.current) return;
    shade.current = p;
    kit.baseMat.color.set("#222327").multiplyScalar(p);
    kit.leadMat.color.set("#121213").multiplyScalar(p);
  });
  return (
    <group>
      <mesh geometry={kit.base} material={kit.baseMat} />
      <mesh geometry={kit.lead} material={kit.leadMat} />
    </group>
  );
}
