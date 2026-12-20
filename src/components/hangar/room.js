import { BufferAttribute, BufferGeometry, Color, LinearMipmapLinearFilter, Matrix4, PMREMGenerator, ShaderMaterial, SRGBColorSpace, Vector3 } from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { AIRCRAFT_Y, DOOR } from "./layout";
import { makeGrain } from "./grain";
import { floorShader, glowShader, light, wallShader } from "./light";

const MIRROR = 512; // reflection size in pixels; it is blurred anyway
const nothing = () => {};

export function prepareLightMaps(maps) {
  for (const t of maps) {
    t.flipY = false;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
  }
}

/** Reflector expects a surface facing +Z, so stand the floor up; the mesh is laid down again. */
function standing(node) {
  node.updateMatrix();
  const { position, uv, color } = node.geometry.attributes;
  const p = new Vector3();
  const out = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(node.matrix);
    out.set([p.x, -p.z, p.y], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(out, 3));
  g.setAttribute("uv", uv);
  g.setAttribute("color", color);
  g.setIndex(node.geometry.index);
  return g;
}

function makeFloor(node) {
  const floor = new Reflector(standing(node), { textureWidth: MIRROR, textureHeight: MIRROR, multisample: 0, shader: floorShader });
  floor.rotation.x = -Math.PI / 2;
  const { material } = floor;
  Object.assign(material.uniforms, light, { paint: { value: new Color("#8a3a2c") } });
  material.defines = { MIRROR: 1 };
  material.vertexColors = true;
  material.needsUpdate = true;
  const { texture } = floor.getRenderTarget();
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  return floor;
}

/** Everything about the building that is three.js work rather than React work. */
export function createRoom(nodes, [shut, open]) {
  light.shut.value = shut;
  light.open.value = open;
  light.nightShut.value ??= shut; // stand-ins until the night maps arrive (setNight)
  light.nightOpen.value ??= open;
  light.grain.value ??= makeGrain();
  const wall = new ShaderMaterial({ ...wallShader, uniforms: light });
  const panes = new ShaderMaterial(glowShader);
  for (const door of [nodes.Door_L, nodes.Door_R]) door.traverse((o) => { if (o.isMesh) o.material = wall; });
  const floor = makeFloor(nodes.Floor);
  // The reflection draws the whole hangar a second time. The floor is dull and blurs it, so it can be a
  // moment old: every second frame while the camera moves, about ten times a second while it rests.
  const draw = floor.onBeforeRender;
  const eye = new Matrix4();
  let skipped = 0, at = -Infinity;
  const reflect = function (gl, scene, camera) {
    const t = performance.now();
    const fresh = eye.equals(camera.matrixWorld) ? t - at < 90 : t - at < 90 && skipped < 1;
    if (fresh) { skipped += 1; return; }
    skipped = 0;
    at = t;
    eye.copy(camera.matrixWorld);
    draw.call(floor, gl, scene, camera);
  };

  let pmrem = null; // kept: a new one compiles its shaders again, which froze every switch to night and back

  const room = {
    wall,
    panes,
    floor,
    setMirror(on) {
      floor.onBeforeRender = on ? reflect : nothing;
      floor.material.uniforms.mirror.value = on ? 1 : 0;
    },
    setPower(scene, value) {
      light.power.value = value;
      scene.environmentIntensity = value * 0.85;
    },
    /** The night maps, once loaded; `k` is how far into the night the room is (0 day .. 1 night). */
    setNight(maps, k) {
      if (maps) [light.nightShut.value, light.nightOpen.value] = maps;
      light.night.value = k;
    },
    setDoor(k) {
      light.door.value = k;
      nodes.Door_L.position.x = (-k * DOOR.width) / 2;
      nodes.Door_R.position.x = (k * DOOR.width) / 2;
    },
    /** Light the aircraft with the hangar itself: photograph the room from where it stands. */
    photograph(gl, scene) {
      const mirrored = floor.onBeforeRender === reflect;
      const aircraft = scene.getObjectByName("Aircraft");
      pmrem ??= new PMREMGenerator(gl);
      room.setMirror(false);
      room.setPower(scene, 1);
      if (aircraft) aircraft.visible = false;
      const target = pmrem.fromScene(scene, 0.03, 0.1, 60, { position: new Vector3(0, AIRCRAFT_Y + 0.5, 0) });
      if (aircraft) aircraft.visible = true;
      room.setMirror(mirrored);
      scene.environment = target.texture;
      return () => {
        if (scene.environment === target.texture) scene.environment = null;
        target.dispose();
      };
    },
  };
  return room;
}
