import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping } from "three";

const SIZE = 256;

const hash = (x, y, seed) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth noise with nx by ny cells that repeats without a seam. */
function noise(u, v, nx, ny, seed) {
  const x = u * nx, y = v * ny;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x1 = (x0 + 1) % nx, y1 = (y0 + 1) % ny;
  const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
  return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
}

/**
 * The only surface texture in the hangar, made in the browser instead of downloaded.
 *   red    wood grain running along u
 *   green  soft clouds: stains, uneven paint
 *   blue   fine speckle
 */
export function makeGrain() {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const u = i / SIZE, v = j / SIZE;
      const bend = noise(u, v, 3, 4, 1) * 0.05;
      const w = (v + bend) % 1;
      const wood = noise(u, w, 2, 22, 2) * 0.45 + noise(u, w, 4, 60, 3) * 0.35 + noise(u, w, 10, 128, 4) * 0.2;
      const cloud = noise(u, v, 4, 4, 5) * 0.45 + noise(u, v, 9, 9, 6) * 0.28 + noise(u, v, 21, 21, 7) * 0.17 + noise(u, v, 48, 48, 8) * 0.1;
      const speck = hash(i, j, 9) * 0.6 + noise(u, v, 128, 128, 10) * 0.4;
      const k = (j * SIZE + i) * 4;
      data[k] = wood * 255;
      data[k + 1] = cloud * 255;
      data[k + 2] = speck * 255;
      data[k + 3] = 255;
    }
  }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
