"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { AdditiveBlending, CanvasTexture, CircleGeometry, Color, Mesh, MeshBasicMaterial, Object3D, Quaternion, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from "three";
import { HOVER, STRIP, climbPitch, drift, inside, smooth, steer, stripped, takeoff, turn } from "./flight";
import { AIRCRAFT_Y, STOPS } from "./layout";
import { light } from "./light";
import { calm } from "./calm";
import { craft, useHangar, walk } from "./store";

const MODEL = "/models/quadplane.glb";
const LAST = STOPS.length - 1;
const QUAD = STOPS.findIndex((s) => s.id === "quadplane");
const DEG = Math.PI / 180;
const X = new Vector3(1, 0, 0);

// How far each part moves when the aircraft is taken apart, in metres.
const APART = {
  Wing: [0, 0.34, 0], Avionics: [0, 0.62, 0], Hatches: [0, 0.48, 0],
  Aileron_L: [0.12, 0.34, -0.12], Aileron_R: [-0.12, 0.34, -0.12],
  Tail: [0, 0.12, -0.3], Ruddervator_L: [0.06, 0.16, -0.46], Ruddervator_R: [-0.06, 0.16, -0.46],
  Tilt_L: [0.1, 0.05, 0.26], Tilt_R: [-0.1, 0.05, 0.26], Rotor_FL: [0, 0.16, 0], Rotor_FR: [0, 0.16, 0],
  Rotor_RL: [0, -0.14, 0], Rotor_RR: [0, -0.14, 0], Boom_L: [0.1, 0, 0], Boom_R: [-0.1, 0, 0],
};
// name, turning direction, which pair (the rear pair stops in cruise)
const ROTORS = [["Rotor_FL", 1, "front"], ["Rotor_FR", -1, "front"], ["Rotor_RL", -1, "rear"], ["Rotor_RR", 1, "rear"]];
// red on the left (+X) wing tip, green on the right, a white strobe on top
// The aircraft's own lamps, matched to the baked room: the low sun by day, the lamp over the stage and the
// moon by night (build_hangar.py, night_rig).
const DAY_KEY = new Color("#ffdcb4"), NIGHT_KEY = new Color("#ffc98f");
const DAY_RIM = new Color("#ff9e5c"), NIGHT_RIM = new Color("#9db3ff");
const LIGHTS = [["Light_L", new Color(3, 0.25, 0.2), 0.11], ["Light_R", new Color(0.25, 3, 0.6), 0.11], ["Strobe", new Color(3, 3, 3), 0.16]];

function radial(size, stops) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) r.addColorStop(at, color);
  g.fillStyle = r;
  g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const approach = (v, to, rate, dt) => v + Math.sign(to - v) * Math.min(Math.abs(to - v), rate * dt);
const follow = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default function Aircraft() {
  const { scene } = useGLTF(MODEL, false, true);
  const group = useRef(null);
  const lamp = useRef(null);
  const key = useRef(null); // the pool of light from above
  const rim = useRef(null); // the low sun's edge by day, the moon's by night
  const [target] = useState(() => new Object3D());
  const rig = useRef(null);
  const now = useRef({ rpmF: 0, rpmR: 0, lift: 0, tilt: 0, apart: 0, t: 0, check: -1, checked: false, yaw: 0, yawRate: 0, bank: 0, pitch: 0, roll: 0, pos: [0, 0, 0], vel: [0, 0, 0], angles: [0, 0, 0, 0] });
  const invalidate = useThree((s) => s.invalidate);
  // Low quality (phones that struggle, or little memory): a smaller, cheaper shadow.
  const low = useHangar((s) => s.quality === "low");

  // Development only: lets the check scripts in assets-src/tools read the flight state.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    window.__aircraft = () => ({ ...now.current, pos: [...now.current.pos], vel: [...now.current.vel], at: group.current?.position.toArray() });
    return () => { delete window.__aircraft; };
  }, []);

  useEffect(() => {
    const parts = {}, surfaces = {}, rotors = [], lights = [], materials = [], added = [];
    scene.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (o.material.aoMap && !materials.some((m) => m.material === o.material)) materials.push({ material: o.material, base: o.material.aoMapIntensity });
      }
      if (o.name in APART) parts[o.name] = { node: o, home: o.position.clone() };
    });
    for (const name of ["Aileron_L", "Aileron_R", "Ruddervator_L", "Ruddervator_R"]) {
      const node = scene.getObjectByName(name);
      surfaces[name] = { node, base: node.quaternion.clone() };
    }
    // At speed the blades smear into a faint disc.
    const discMap = radial(128, [[0, "rgba(255,255,255,0)"], [0.12, "rgba(255,255,255,0)"], [0.2, "rgba(255,255,255,0.55)"], [0.85, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]);
    for (const [name, way, pair] of ROTORS) {
      const node = scene.getObjectByName(name);
      const blades = node.children.find((c) => c.isMesh) ?? node.getObjectByName(`${name}_mesh`);
      const disc = new Mesh(new CircleGeometry(0.2, 48), new MeshBasicMaterial({ map: discMap, color: "#3a3c40", transparent: true, opacity: 0, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = blades ? blades.position.y : 0;
      disc.renderOrder = 2;
      node.add(disc);
      added.push(disc);
      rotors.push({ node, way, pair, disc });
    }
    const glow = radial(64, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.65)"], [1, "rgba(255,255,255,0)"]]);
    for (const [name, color, size] of LIGHTS) {
      const node = scene.getObjectByName(name);
      if (!node) continue;
      const sprite = new Sprite(new SpriteMaterial({ map: glow, color, blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
      sprite.scale.setScalar(size);
      node.add(sprite);
      added.push(sprite);
      lights.push({ name, sprite });
    }
    rig.current = { parts, surfaces, rotors, lights, materials };
    useHangar.setState((s) => ({ ready: { ...s.ready, aircraft: true } }));
    invalidate();
    const stop = useHangar.subscribe(() => invalidate());
    return () => {
      stop();
      for (const o of added) {
        o.removeFromParent();
        o.geometry?.dispose();
        o.material.dispose();
      }
      discMap.dispose();
      glow.dispose();
      rig.current = null;
    };
  }, [invalidate, scene]);

  useFrame((_, delta) => {
    // Day to night (light.night, eased by Hangar): the key turns to the lamp over the stage, the rim to the moon.
    const n = light.night.value;
    if (key.current) { key.current.intensity = 1.2 - 0.25 * n; key.current.color.lerpColors(DAY_KEY, NIGHT_KEY, n); }
    if (rim.current) {
      rim.current.intensity = 0.9 - 0.6 * n;
      rim.current.color.lerpColors(DAY_RIM, NIGHT_RIM, n);
      rim.current.position.set(6.5 - 9.4 * n, 3 + 0.4 * n, 3.5 + 1.3 * n); // the moon stands at the -x side, towards the door
    }
    const r = rig.current;
    if (!r) return;
    const dt = Math.min(delta, 0.05);
    const s = now.current;
    s.t += dt;
    const want = useHangar.getState();
    const still = calm();
    const final = walk.index === LAST && !walk.jump && !want.roam;
    // At its stop it answers the pad, wherever in that stop the page rests; a press brings a page left partway
    // to rest first (helm.js). Arriving from across the hangar, it waits till the camera is on its last stretch.
    const passing = !!walk.jump && !walk.jump.near && (walk.jump.k ?? 0) < 0.45;
    const atQuad = walk.index === QUAD && walk.travel === 0 && !passing;

    // Hover in the Aircraft and Quadplane stops: it rises as the visitor arrives at the Quadplane
    // stop and lands when they leave, or when they take it apart.
    let air = 0;
    // It flies only in one piece: after "Put it back" the parts go home first.
    // With reduced motion it waits on its cart until the visitor flies it from the pad.
    if (!passing && !want.apart && s.apart < 0.001) {
      if (still) air = want.flying && walk.index === QUAD ? 1 : 0;
      else if (walk.index === QUAD - 1) air = smooth(0.15, 0.85, walk.travel);
      else if (walk.index === QUAD) air = 1 - smooth(0.1, 0.7, walk.travel);
    }
    // Rotors first, then lift; on the way down it lands first, then they stop.
    const powered = air > 0 || s.lift > 0.02;
    const rpmHover = approach(Math.max(s.rpmF, 0), powered ? 1 : 0, powered ? 1.3 : 0.7, dt);
    s.lift = follow(s.lift, s.rpmF > 0.85 || !powered ? air : s.lift, 1.8, dt);
    if (Math.abs(s.lift - air) < 0.0005) s.lift = air;

    // It obeys once it is clear of its cart, half way up, and until it is told to land.
    const obeys = atQuad && air === 1 && s.lift > 0.5;
    let x, y, z, pitch, roll, yaw, tilt, rpmF, rpmR, gone = false, wander;
    if (final) {
      const p = takeoff(walk.local, still);
      ({ x, y, z, pitch, roll, yaw, tilt } = p);
      rpmF = follow(s.rpmF, p.front, 10, dt);
      rpmR = follow(s.rpmR, p.rear, 10, dt);
      gone = p.gone;
      wander = still ? 0 : smooth(0.12, 0.3, walk.local) * (1 - smooth(0.38, 0.5, walk.local));
      s.lift = 0;
      s.pos = [0, 0, 0];
      s.vel = [0, 0, 0];
    } else {
      // The visitor's moves, kept inside the safe box, only while it hovers in its own stop.
      // Away from its stop it goes home, finishing any turn on the nearest whole circle.
      const p = obeys ? inside(want.pilot) : { x: 0, y: 0, z: 0, yaw: Math.round(s.yaw / 360) * 360 };
      // The turn builds up and dies away, and the aircraft banks into it; climbing lifts the nose a little.
      const bank = turn(s, p.yaw, dt);
      s.bank = follow(s.bank, bank * s.lift, 4, dt);
      steer(s, [p.x, p.y, p.z], s.yaw * DEG, dt);
      x = s.pos[0];
      y = AIRCRAFT_Y + (HOVER + s.pos[1]) * s.lift;
      z = s.pos[2];
      pitch = clamp(s.pitch + climbPitch(s.vel[1]) * s.lift, -6, 6);
      roll = clamp(s.roll + s.bank, -4, 4);
      yaw = s.yaw;
      tilt = s.tilt = follow(s.tilt, want.tilt, 6, dt);
      rpmF = rpmR = rpmHover;
      wander = still ? 0 : smooth(0.3, 1, s.lift);
    }
    craft.yaw = s.yaw;
    craft.apart = s.apart; // the camera backs off while it is taken apart
    craft.yawRate = s.yawRate;
    craft.pos = s.pos;
    craft.vel = s.vel;
    craft.flown = !final && obeys;
    s.rpmF = rpmF;
    s.rpmR = rpmR;
    if (wander > 0) {
      const d = drift(s.t);
      x += d.x * wander;
      y += d.y * wander;
      z += d.z * wander;
      pitch += d.pitch * wander;
      roll += d.roll * wander;
    }

    const g = group.current;
    g.visible = !gone;
    g.position.set(x, y, z);
    g.rotation.set(-pitch * DEG, yaw * DEG, roll * DEG, "YXZ");
    lamp.current.position.set(x, 0, z);

    // Taking it apart: only once it stands on its cart.
    // Part by part, covers first; putting it back runs the same steps backwards.
    const apart = want.apart && !final && s.lift < 0.01 ? 1 : 0;
    s.apart = approach(s.apart, apart, 1 / 1.6, dt);
    STRIP.forEach((name, i) => {
      const { node, home } = r.parts[name];
      const [ax, ay, az] = APART[name];
      const k = stripped(s.apart, i, STRIP.length);
      node.position.set(home.x + ax * k, home.y + ay * k, home.z + az * k);
    });
    // The covers' baked shade would stay painted on the wing and body: let it go as they lift off.
    const bare = stripped(s.apart, 0, STRIP.length);
    for (const m of r.materials) m.material.setValues({ aoMapIntensity: m.base * (1 - 0.9 * bare) });
    r.parts.Tilt_L.node.rotation.x = r.parts.Tilt_R.node.rotation.x = (tilt * Math.PI) / 2;

    // Rotors: blades at low speed, a blur disc at high speed.
    r.rotors.forEach((rotor, i) => {
      const rpm = rotor.pair === "front" ? rpmF : rpmR;
      if (rpm > 0.001) s.angles[i] += dt * (4 + 64 * rpm) * rotor.way;
      rotor.node.rotation.y = s.angles[i];
      rotor.disc.material.opacity = 0.55 * smooth(0.45, 0.95, rpm);
      rotor.disc.visible = rotor.disc.material.opacity > 0.01;
    });

    // Control surfaces: a check before the first hover in the Quadplane stop, then they follow the bank.
    if (!atQuad) s.checked = false;
    else if (!s.checked && rpmF > 0.95 && !still) {
      s.checked = true;
      s.check = 0;
    }
    let ailL, ailR, rudL, rudR;
    if (s.check >= 0) {
      s.check += dt;
      const t = s.check;
      const a = t < 1.6 ? 18 * Math.sin((2 * Math.PI * t) / 0.8) : 0;
      const b = t >= 1.6 && t < 2.8 ? 15 * Math.sin((2 * Math.PI * (t - 1.6)) / 0.6) : 0;
      [ailL, ailR, rudL, rudR] = [a, -a, -b, b];
      if (t > 2.8) s.check = -1;
    } else {
      const bank = clamp(roll * 2.5, -20, 20);
      const elev = clamp(pitch * 2, -15, 15);
      [ailL, ailR, rudL, rudR] = [-bank, bank, -elev, elev];
    }
    const q = new Quaternion();
    for (const [name, angle] of [["Aileron_L", ailL], ["Aileron_R", ailR], ["Ruddervator_L", rudL], ["Ruddervator_R", rudR]]) {
      const { node, base } = r.surfaces[name];
      node.quaternion.copy(base).multiply(q.setFromAxisAngle(X, angle * DEG));
    }

    // Navigation lights when powered; the strobe flashes twice every 1.3 s.
    const on = rpmF > 0.02 || rpmR > 0.02;
    const phase = s.t % 1.3;
    const flash = phase < 0.05 || (phase > 0.16 && phase < 0.21) ? 1 : 0;
    r.lights.forEach((l) => l.sprite.material.setValues({ opacity: !on ? 0 : l.name === "Strobe" ? flash : 0.9 }));

    const moving = on || s.check >= 0 || Math.abs(apart - s.apart) > 0.001 || Math.abs(want.tilt - s.tilt) > 0.001
      || Math.abs(s.lift - air) > 0.001 || Math.abs(s.yawRate) > 0.01 || Math.abs(s.bank) > 0.01 || Math.abs(s.vel[0]) + Math.abs(s.vel[1]) + Math.abs(s.vel[2]) > 0.0005;
    if (moving) invalidate(); // everyone is looking at it: full rate, evenly (pace.js)
  });

  return (
    <>
      <group ref={group} name="Aircraft" position-y={AIRCRAFT_Y}>
        <primitive object={scene} />
      </group>
      {/* The room's light is baked. This lamp follows the aircraft and only gives it an edge and a shadow. */}
      <group ref={lamp}>
        <directionalLight
          key={low ? "low" : "high"}
          ref={key} position={[0.9, 7, 1.6]} intensity={1.2} color="#ffdcb4" castShadow target={target}
          shadow-mapSize={low ? [256, 256] : [512, 512]} shadow-radius={low ? 3 : 4} shadow-blurSamples={low ? 6 : 12} shadow-bias={-0.0005}
          shadow-camera-left={-2.1} shadow-camera-right={2.1} shadow-camera-top={2.1} shadow-camera-bottom={-2.1} shadow-camera-near={2} shadow-camera-far={12}
        />
        {/* warm edge from the low sun, as in the baked room (build_hangar.py: elevation 22°, azimuth 28°) */}
        <directionalLight ref={rim} position={[6.5, 3, 3.5]} intensity={0.9} color="#ff9e5c" target={target} />
        <primitive object={target} />
      </group>
    </>
  );
}

useGLTF.preload(MODEL, false, true);
