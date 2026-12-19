"""Turns the baked EXR light into 8-bit PNG: stored = light / RANGE, with sRGB gamma.
Run: blender -b --python assets-src/hangar/encode_light.py -- <dir> <size>
RANGE must match LIGHT_RANGE in src/components/hangar/light.js."""
import os
import sys

import bpy
import numpy as np



def fill(rgb, w, h):
    """Give empty texels the colour of their surroundings, so nothing bleeds black at a distance."""
    levels = [(rgb.reshape(h, w, 3), (rgb.max(axis=1) > 0.0001).reshape(h, w, 1).astype(np.float32))]
    while levels[-1][0].shape[0] > 1:
        c, a = levels[-1]
        n = c.shape[0] // 2
        s = (c * a).reshape(n, 2, n, 2, 3).sum(axis=(1, 3))
        k = a.reshape(n, 2, n, 2, 1).sum(axis=(1, 3))
        levels.append((s / np.maximum(k, 1), (k > 0).astype(np.float32)))
    out = levels[-1][0]
    for c, a in reversed(levels[:-1]):
        out = c * a + out.repeat(2, axis=0).repeat(2, axis=1) * (1 - a)
    return out.reshape(-1, 3)


folder, size = sys.argv[sys.argv.index("--") + 1:][:2]
RANGE = 2.5
for name in ("light-shut", "light-open", "light-night", "light-night-open"):
    img = bpy.data.images.load(os.path.abspath(os.path.join(folder, name + ".exr")))
    if img.size[0] != int(size):
        img.scale(int(size), int(size))
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    rgb = px.reshape(-1, 4)[:, :3]
    lit = rgb[rgb.max(axis=1) > 1e-4]
    print("LIGHT", name, "percentiles 5/50/95/99.5:", np.percentile(lit, [5, 50, 95, 99.5]).round(2))
    v = np.clip(fill(rgb, w, h) / RANGE, 0, 1)
    v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    out = bpy.data.images.new(name + "-8bit", w, h, alpha=False)
    out.colorspace_settings.name = "Non-Color"
    out.pixels.foreach_set(np.concatenate([v, np.ones((w * h, 1))], axis=1).astype(np.float32).ravel())
    out.filepath_raw, out.file_format = os.path.abspath(os.path.join(folder, name + ".png")), "PNG"
    out.save()
