import { Vector2 } from "three";

// Must match RANGE in assets-src/hangar/encode_light.py.
const LIGHT_RANGE = "2.5";

// three.js has plain AgX only; the renders used AgX "Medium High Contrast" with a warm late sun.
// This brings the baked light closer: a little more contrast, a little warmer. At night the warmth comes
// from the lamps themselves, so the grade turns neutral and the moon keeps its blue.
const GRADE = /* glsl */ `
  vec3 grade(vec3 l) { return pow(max(l, 0.0), vec3(1.18)) * mix(vec3(1.07, 1.0, 0.88), vec3(1.0), night); }
`;
// Night light against the day's: the room reads as after dark, the lamps' pools stay bright.
const NIGHT_GAIN = "0.64";
// After dark the deepest shade keeps a little cold light (the sky through the door and the windows, bouncing),
// so nothing goes dead black; in units of LIGHT_RANGE.
const NIGHT_LIFT = "vec3(0.010, 0.013, 0.021)";
// The two colours the props' night light is split into (assets-src/optimize.mjs): pendant lamps and moon.
const LAMP = "vec3(1.0, 0.8, 0.58)";
const MOON = "vec3(0.55, 0.66, 1.0)";

// Shared by every baked surface, so one write updates the whole building.
export const light = {
  shut: { value: null }, // light map, door closed
  open: { value: null }, // light map, door open and sun coming in
  door: { value: 0 }, // 0 closed .. 1 open
  power: { value: 1 }, // the lights warming up on arrival
  grain: { value: null }, // surface patterns, see grain.js
  // Night (Hangar.jsx loads these maps the first time the visitor turns the lights down): 0 day .. 1 night.
  nightShut: { value: null },
  nightOpen: { value: null },
  night: { value: 0 },
  propsNight: { value: 0 }, // 1 once props-night.bin is on the props (Props.jsx); until then they keep the day's light
};

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vLook;
  varying vec3 vWorld;
  varying vec3 vPlace;
  #ifdef MIRROR
    uniform mat4 textureMatrix;
    varying vec4 vMirror;
  #endif
  void main() {
    vUv = uv;
    vTint = color.rgb;
    vLook = color.a * 16.0;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    // Where the surface pattern is anchored: it must not swim when a part moves.
    vPlace = (modelMatrix * vec4(position, 0.0)).xyz;
    #ifdef MIRROR
      vMirror = textureMatrix * vec4(position, 1.0);
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const baked = /* glsl */ `
  uniform sampler2D shut;
  uniform sampler2D open;
  uniform sampler2D grain;
  uniform sampler2D nightShut;
  uniform sampler2D nightOpen;
  uniform float door;
  uniform float power;
  uniform float night;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vLook;
  varying vec3 vWorld;
  varying vec3 vPlace;
  ${GRADE}
  vec3 bakedLight() {
    vec3 l = mix(texture2D(shut, vUv).rgb, texture2D(open, vUv).rgb, door);
    if (night > 0.0) l = mix(l, mix(texture2D(nightShut, vUv).rgb, texture2D(nightOpen, vUv).rgb, door) * ${NIGHT_GAIN} + ${NIGHT_LIFT}, night);
    return grade(l * ${LIGHT_RANGE} * power);
  }
  // Half a step of noise hides the 8-bit steps in the soft light on the walls.
  float dither() { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }
`;

// What each surface is made of. The numbers are LOOKS in build_hangar.py.
const wall = /* glsl */ `
  ${baked}

  vec3 surface(vec3 tint) {
    float look = floor(vLook + 0.5);
    if (look < 0.5) return tint;
    vec3 n = abs(normalize(cross(dFdx(vWorld), dFdy(vWorld))));
    vec2 q = n.y > max(n.x, n.z) ? vPlace.xz : n.x > n.z ? vPlace.zy : vPlace.xy;

    if (look < 3.5) { // wood, grain along x, y or z
      vec2 g = look < 1.5 ? vec2(vPlace.x, n.y > n.z ? vPlace.z : vPlace.y)
             : look < 2.5 ? vec2(vPlace.y, n.x > n.z ? vPlace.z : vPlace.x)
             : vec2(vPlace.z, n.y > n.x ? vPlace.x : vPlace.y);
      float wide = texture2D(grain, g * vec2(0.55, 1.3) + 0.17).r;
      float fine = texture2D(grain, g * vec2(1.7, 5.0)).r;
      float used = texture2D(grain, q * 0.9 + 0.4).g;
      tint *= mix(vec3(0.74, 0.68, 0.60), vec3(1.14, 1.13, 1.10), wide * 0.55 + fine * 0.45);
      return tint * (0.90 + 0.2 * used);
    }
    if (look < 4.5) { // painted steel: uneven coat, a few small chips near the floor
      vec3 s = texture2D(grain, q * 1.9).rgb;
      float chip = smoothstep(0.73, 0.76, s.g * 0.45 + texture2D(grain, q * 7.0).g * 0.55 + 0.07 * (1.0 - smoothstep(0.0, 0.9, vWorld.y)));
      chip *= 1.0 - smoothstep(0.25, 0.45, tint.g); // on white cabinets a chip reads as dirt
      tint *= 0.90 + 0.20 * s.g;
      return mix(tint, vec3(0.30, 0.285, 0.27), chip * 0.75);
    }
    if (look < 5.5) { // bare metal
      float s = texture2D(grain, q * vec2(3.0, 9.0)).r * 0.6 + texture2D(grain, q * 2.3).g * 0.4;
      return tint * (0.78 + 0.44 * s);
    }
    if (look < 6.5) { // cardboard
      float s = texture2D(grain, q * vec2(1.0, 4.0)).r, c = texture2D(grain, q * 1.4).g;
      return tint * (0.86 + 0.16 * s + 0.12 * c);
    }
    if (look < 7.5) { // wall sheets: faint clouds, scuffs and dust low down
      float c = texture2D(grain, q * 0.31).g, d = texture2D(grain, q * vec2(0.8, 2.6)).g;
      float low = 1.0 - smoothstep(0.05, 0.75, vWorld.y);
      tint *= 0.965 + 0.07 * c;
      return tint * mix(vec3(1.0), vec3(0.80, 0.77, 0.72), low * smoothstep(0.36, 0.72, d) * 0.75);
    }
    // pegboard: pressed wood with a hole every 4 cm
    vec2 cell = abs(fract(vPlace.xy / 0.04) - 0.5) * 0.04;
    float w = fwidth(vPlace.x) + fwidth(vPlace.y);
    float hole = (1.0 - smoothstep(0.0032 - w * 0.5, 0.0032 + w * 0.5, length(cell))) * clamp(1.0 - w * 60.0, 0.0, 1.0);
    tint *= 0.92 + 0.16 * texture2D(grain, q * 2.0).g;
    return tint * (1.0 - 0.62 * hole);
  }

  void main() {
    // The tone curve expects the faint sheen every real surface has; without it dark colours turn black.
    gl_FragColor = vec4((surface(vTint) + 0.03) * bakedLight(), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += dither();
  }
`;

// Polished concrete, the painted circle and the taxi line. Lines are drawn with
// fwidth(), so they stay clean at a distance.
const floor = /* glsl */ `
  ${baked}
  uniform vec3 paint;
  uniform sampler2D tDiffuse;
  uniform float mirror;
  uniform vec2 texel;
  varying vec4 vMirror;

  float line(float d, float halfWidth, float w) {
    return (1.0 - smoothstep(halfWidth - w, halfWidth + w, abs(d))) * min(1.0, halfWidth * 2.0 / w);
  }

  float line(float d, float halfWidth) { return line(d, halfWidth, fwidth(d)); }

  void main() {
    vec2 p = vWorld.xz;
    vec2 px = fwidth(p); // taken from p itself: folded coordinates have jumps that show as dots
    float broad = texture2D(grain, p * 0.085 + 0.31).g;
    float cloud = texture2D(grain, p * 0.37).g;
    vec3 fine = texture2D(grain, p * 1.9).rgb;
    float speck = texture2D(grain, p * 4.3).b;

    vec3 base = vTint * (0.80 + 0.22 * broad + 0.14 * cloud + 0.07 * fine.g + 0.05 * speck);
    base *= mix(vec3(1.0), vec3(1.02, 1.0, 0.965), cloud);
    // old oil and water marks
    float stain = smoothstep(0.60, 0.72, broad * 0.6 + cloud * 0.4);
    base *= 1.0 - 0.16 * stain;
    // where the cart is rolled out to the door, and where it was swung round
    float worn = smoothstep(0.30, 0.60, fine.g) * smoothstep(0.25, 0.6, texture2D(grain, p * vec2(1.1, 0.14)).g);
    float track = (line(abs(p.x - 0.03 * sin(p.y * 0.8)) - 0.41, 0.016) + 0.6 * line(abs(p.x + 0.10 + 0.05 * sin(p.y * 0.5 + 1.0)) - 0.41, 0.013)) * smoothstep(0.7, 1.4, p.y);
    track += 0.8 * line(length(p - vec2(-1.1, 1.5)) - 1.35, 0.014) * step(p.y, 1.9) * step(0.2, p.y);
    base *= 1.0 - 0.17 * min(track, 1.0) * worn;
    // saw-cut joints: the slab was poured in 3 m bays
    vec2 bay = vec2(abs(abs(p.x) - 3.0), abs(mod(p.y + 2.05 + 1.5, 3.0) - 1.5));
    float joint = max(line(bay.x, 0.003, px.x), line(bay.y, 0.003, px.y));
    float lip = max(line(bay.x, 0.012, px.x), line(bay.y, 0.012, px.y)) * 0.35;
    base *= 1.0 - 0.55 * joint - 0.14 * lip * (1.0 - joint);

    float ring = line(length(p - vec2(0.0, -0.2)) - 1.86, 0.035);
    float dash = step(0.5, fract(p.y / 0.9));
    float taxi = line(p.x, 0.03) * step(2.1, p.y) * dash;
    float coat = max(ring, taxi) * (1.0 - 0.75 * smoothstep(0.54, 0.66, fine.g * 0.65 + cloud * 0.35)) * 0.86;
    base = mix(base, paint * (0.85 + 0.3 * cloud), coat);

    vec3 tone = (base + 0.02) * bakedLight();
    if (mirror > 0.0) {
      vec2 m = vMirror.xy / vMirror.w + (vec2(cloud, fine.g) - 0.5) * 0.012; // not perfectly flat
      vec3 r = texture2D(tDiffuse, m, 2.4).rgb * 0.36;
      r += texture2D(tDiffuse, m + texel * vec2(4.5, 1.5), 3.0).rgb * 0.16;
      r += texture2D(tDiffuse, m + texel * vec2(-4.5, -1.5), 3.0).rgb * 0.16;
      r += texture2D(tDiffuse, m + texel * vec2(-1.5, 6.5), 3.0).rgb * 0.16;
      r += texture2D(tDiffuse, m + texel * vec2(1.5, -6.5), 3.0).rgb * 0.16;
      float facing = normalize(cameraPosition - vWorld).y;
      float polish = 0.55 + 0.6 * cloud - 0.25 * stain - 0.5 * joint - 0.35 * coat;
      float k = mirror * (0.05 + 0.36 * pow(1.0 - facing, 3.0)) * polish;
      tone = mix(tone, r, k);
    }
    gl_FragColor = vec4(tone, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += dither();
  }
`;

// The scanned props (props.glb): colour from one picture (uv), light baked on the vertices,
// stored as sqrt(light / LIGHT_RANGE) in 8 bits: COLOR_0 with the door shut, _open with it open; the night
// light comes later from props-night.bin as _night (lamp share, moon share), and is zero until then.
const propsVertex = /* glsl */ `
  attribute vec4 _open;
  attribute vec2 _night;
  varying vec2 vUv;
  varying vec3 vShut;
  varying vec3 vOpen;
  varying vec3 vNight;
  void main() {
    vUv = uv;
    vShut = color.rgb * color.rgb;
    vOpen = _open.rgb * _open.rgb;
    vNight = _night.x * _night.x * ${LAMP} + _night.y * _night.y * ${MOON};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const propsFragment = /* glsl */ `
  uniform sampler2D map;
  uniform float door;
  uniform float power;
  uniform float night;
  uniform float propsNight;
  varying vec2 vUv;
  varying vec3 vShut;
  varying vec3 vOpen;
  varying vec3 vNight;
  float dither() { return (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }
  ${GRADE}
  void main() {
    vec3 lit = grade(mix(mix(vShut, vOpen, door), vNight * ${NIGHT_GAIN} + ${NIGHT_LIFT}, night * propsNight) * ${LIGHT_RANGE} * power);
    gl_FragColor = vec4((texture2D(map, vUv).rgb + 0.02) * lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += dither();
  }
`;

/** Shares door and power with the building, so the props dim and brighten with it. */
/** How bright a printed thing in the room shows (a page, a label, a sticker, a tag): the lamps' warm-up, and less at night. */
export const shade = () => light.power.value * (1 - 0.42 * light.night.value);

export const propsMaterial = (map) => ({
  vertexShader: propsVertex,
  fragmentShader: propsFragment,
  vertexColors: true,
  uniforms: { map: { value: map }, door: light.door, power: light.power, night: light.night, propsNight: light.propsNight },
});

// The high windows and the lamp rings, both in the Glow mesh: by day evenly bright; at night the panes
// show the dark sky (a little moonlit low down) and the lamps burn warmer.
export const glowShader = {
  uniforms: { night: light.night, power: light.power },
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float night;
    uniform float power;
    varying vec3 vWorld;
    void main() {
      float pane = step(5.6, abs(vWorld.x));
      float h = clamp((vWorld.y - 2.77) / 0.66, 0.0, 1.0);
      vec3 dark = mix(vec3(0.13, 0.17, 0.28), vec3(0.05, 0.07, 0.13), h);
      vec3 lamp = mix(vec3(1.5, 1.55, 1.6), vec3(2.1, 1.75, 1.32), night) * mix(1.0, power, 1.0 - pane);
      gl_FragColor = vec4(mix(lamp, mix(vec3(1.5, 1.55, 1.6), dark, night), pane), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export const wallShader = { vertexShader: vertex, fragmentShader: wall, vertexColors: true };
export const floorShader = {
  name: "HangarFloor",
  vertexShader: vertex,
  fragmentShader: floor,
  // Reflector clones these, so shared values are attached after it is created.
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, paint: { value: null }, mirror: { value: 1 }, texel: { value: new Vector2(1 / 512, 1 / 512) } },
};
