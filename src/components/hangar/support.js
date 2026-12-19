// Can this browser show the 3D hangar well? Pure browser checks, no three.js.

// 1×1 AVIF made with sharp: the light maps are AVIF, so a browser that cannot decode it gets the poster.
const AVIF = "data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAABsAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAjbWRhdBIACgc4AAaQENBpMg4ZQmMEwAA0AACQQMkcFA==";

function avif() {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image.width === 1);
    image.onerror = () => resolve(false);
    image.src = AVIF;
  });
}

function webgl() {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * "3d", or "lite" with the reason. Asked for with ?lite, no WebGL, or no AVIF.
 * `low` starts the 3D in low quality on devices that report little memory: 2 GB or less,
 * or a touch screen with 4 GB or less (a mid-range phone).
 */
export async function support() {
  if (new URLSearchParams(window.location.search).has("lite")) return { mode: "lite", why: "asked" };
  if (!webgl()) return { mode: "lite", why: "webgl" };
  if (!(await avif())) return { mode: "lite", why: "avif" };
  const memory = navigator.deviceMemory;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return { mode: "3d", low: typeof memory === "number" && (memory <= 2 || (touch && memory <= 4)) };
}
