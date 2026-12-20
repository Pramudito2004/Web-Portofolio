import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { ImageBitmapLoader, Texture, WebGLRenderTarget } from "three";

// Work the browser would otherwise do inside the one frame that first shows something, freezing the page
// for up to a second: compiling shaders, decoding images, sending textures to the GPU.

let mirror = null;

/** Has the GPU compile what `object` needs, without drawing it. Resolves once it can be drawn at no cost. */
export async function prepare(gl, object, camera, scene) {
  await gl.compileAsync(object, camera, scene);
  // The floor's reflection draws into a texture, which takes shaders of its own (no tone mapping).
  mirror ??= new WebGLRenderTarget(1, 1);
  const was = gl.getRenderTarget();
  gl.setRenderTarget(mirror);
  const done = gl.compileAsync(object, camera, scene);
  gl.setRenderTarget(was);
  await done;
}

/** Prepares the whole scene, parts not in view yet included, each time `key` changes to something truthy. */
export function useWarm(key) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (key) prepare(gl, scene, camera, scene);
  }, [key, gl, scene, camera]);
}

const plain = new ImageBitmapLoader().setOptions({ premultiplyAlpha: "none", colorSpaceConversion: "none" });
const flipped = new ImageBitmapLoader().setOptions({ premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: "flipY" });

/** A texture decoded away from the main thread. `flip` for pictures used on three.js's own shapes. */
export async function picture(url, flip = false) {
  const t = new Texture(await (flip ? flipped : plain).loadAsync(url));
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}

/** Sends textures to the GPU one per frame, before anything draws them all at once. */
export async function upload(gl, textures) {
  for (const t of textures) {
    await new Promise(requestAnimationFrame);
    gl.initTexture(t);
  }
}
