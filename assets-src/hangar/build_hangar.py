"""Builds the hangar, bakes its light and exports a GLB plus two light maps.

Run through build.sh, or from the project root:
  blender -b --factory-startup --python assets-src/hangar/build_hangar.py -- <outdir> [samples] [size]

Coordinates below are three.js coordinates (x right, y up, z towards the door), in metres,
and must agree with src/components/hangar/layout.js. P() converts them to Blender.

Output
  hangar.raw.glb    meshes Hangar, Floor, Door_L, Door_R, Fan (flat colours + light map UVs), Glow
                    and empty anchors (Screen_*, Page_*, Label_*, Award_*, Photo_*, Print_*, Led_*)
  light-shut.exr    light with the door closed
  light-open.exr    light with the door open
  props.raw.glb     mesh Props: the scanned props of props.py, UV 0 on props-color.png; their light on the
                    vertices (COLOR_0 door shut, _OPEN door open), both stored as light / 2.5
  props-color.png

The light is a late afternoon: a low amber sun through the high windows (and the door, once open),
a dusk sky, the lamps on and warm.

The alpha of the vertex colour says what a surface is made of (LOOKS); light.js draws the
wood grain, worn paint and so on from it, so none of that has to be downloaded.
"""
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

args = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(args[0])
SAMPLES = int(args[1]) if len(args) > 1 else 64
SIZE = int(args[2]) if len(args) > 2 else 1024
os.makedirs(OUT, exist_ok=True)
random.seed(4)

X, BACK, FRONT, EAVE, RIDGE = 6.0, -6.5, 7.0, 3.8, 5.4
DOOR_W, DOOR_H = 7.0, 3.4
FRAMES = [-6.35, -2.05, 2.25, 6.55]
BAYS = [(FRAMES[i] + FRAMES[i + 1]) / 2 for i in range(3)]

# Must match the numbers in light.js. Wood is 1, 2 or 3: the grain runs along x, y or z.
LOOKS = {"plain": 0, "wood": 1, "paint": 4, "metal": 5, "card": 6, "wall": 7, "peg": 8, "concrete": 9}
COLORS = {  # colour, what it is made of
    "wall": ("#e6e3dc", "wall"), "seam": ("#bcb8b0", "wall"), "dado": ("#b9b7b0", "wall"), "kick": ("#85867f", "wall"),
    "roof": ("#e2e0da", "plain"), "steel": ("#6f4643", "paint"), "pale": ("#d6d3ca", "paint"), "floor": ("#b3afa6", "concrete"),
    "wood": ("#a5845f", "wood"), "woodlight": ("#c4ab87", "wood"), "ply": ("#bda07a", "wood"),
    "grey": ("#8b8e8d", "plain"), "dark": ("#3e4144", "plain"), "black": ("#27292b", "plain"), "rubber": ("#303132", "plain"),
    "paper": ("#f1ede2", "plain"), "board": ("#bfa67e", "peg"), "card": ("#b89970", "card"), "tape": ("#cfc09c", "plain"),
    "red": ("#9c3f33", "plain"), "casered": ("#a43a2e", "plain"), "white": ("#ebe8e1", "plain"), "green": ("#83966f", "plain"),
    "tote": ("#b4bebd", "plain"), "metal": ("#a3a6a6", "metal"), "yellow": ("#c9a146", "plain"), "leather": ("#64392f", "plain"),
    "blue": ("#506b7b", "plain"), "brass": ("#b89a55", "metal"), "coffee": ("#3a2a20", "plain"),
}


def P(x, y, z):
    return Vector((x, -z, y))


def back(v):
    return (v.x, v.z, -v.y)


def linear(code):
    v = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import props as scans  # noqa: E402  (after the reset, which would wipe its materials)
mats, order = {}, list(COLORS)
for name in order:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*linear(COLORS[name][0]), 1)
    b.inputs["Roughness"].default_value = 1
    b.inputs["Specular IOR Level"].default_value = 0
    mats[name] = m


# ------------------------------------------------------------------ mesh helpers
def spin(turn):
    rx, ry, rz = (math.radians(t) for t in turn)
    return Matrix.Rotation(ry, 4, "Z") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Rotation(-rz, 4, "Y")


class Part:
    """A bag of faces that shares one light map density (1 = normal).

    Every shape is unwrapped as it is made, in metres: boxes as six rectangles, tubes and bars
    as one strip. That packs far tighter than an automatic unwrap and keeps light from leaking
    between neighbours."""
    islands = 0

    def __init__(self, density):
        self.bm, self.density = bmesh.new(), density
        self.uv = self.bm.loops.layers.uv.new("Light")
        self.look = self.bm.faces.layers.int.new("look")

    @staticmethod
    def island():
        Part.islands += 1
        return Part.islands

    def face(self, vs, uvs, color, isl, look=None, smooth=False):
        f = self.bm.faces.new(vs)
        f.material_index = order.index(color)
        f.smooth = smooth
        f[self.look] = LOOKS[COLORS[color][1]] if look is None else look
        for loop, (u, v) in zip(f.loops, uvs):
            loop[self.uv].uv = (u * self.density + isl * 50, v * self.density)
        return f

    def flat(self, vs, color, look=None):
        """One flat face as its own island, turned along its longest edge."""
        ps = [v.co for v in vs]
        n = Vector()
        for a, b in zip(ps[1:], ps[2:]):
            n += (a - ps[0]).cross(b - ps[0])
        if n.length < 1e-10:
            return
        x = max((b - a for a, b in zip(ps, ps[1:] + ps[:1])), key=lambda e: e.length).normalized()
        y = n.normalized().cross(x)
        self.face(vs, [((p - ps[0]).dot(x), (p - ps[0]).dot(y)) for p in ps], color, self.island(), look)

    def add(self, verts, faces, color, look=None):
        vs = [self.bm.verts.new(P(*v)) for v in verts]
        for f in faces:
            self.flat([vs[i] for i in f], color, look)

    def strip(self, rings, color, closed=True, caps=(False, False), smooth=True, look=None):
        """Quads between rings of points (Blender space), unrolled into one island."""
        vs = [[self.bm.verts.new(p) for p in r] for r in rings]
        n, isl, along = len(rings[0]), self.island(), 0.0
        span = n if closed else n - 1
        wide = max(sum((r[(j + 1) % n] - r[j]).length for j in range(span)) for r in rings)
        base = max(rings, key=lambda r: sum((r[(j + 1) % n] - r[j]).length for j in range(span)))
        cum = [0.0]
        for j in range(span):
            cum.append(cum[-1] + (base[(j + 1) % n] - base[j]).length)
        for i in range(len(rings) - 1):
            step = sum((a - b).length for a, b in zip(rings[i], rings[i + 1])) / n
            for j in range(span):
                k = (j + 1) % n
                self.face((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]),
                          [(cum[j], along), (cum[j + 1], along), (cum[j + 1], along + step), (cum[j], along + step)], color, isl, look, smooth)
            along += step
        if caps[0]:
            self.flat(vs[0][::-1], color, look)
        if caps[1]:
            self.flat(vs[-1], color, look)

    def box(self, at, size, color, turn=(0, 0, 0), bevel=0.0):
        """turn = rotation in degrees about x, y, z of three.js"""
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        bmesh.ops.scale(tmp, vec=(size[0], size[2], size[1]), verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
        tmp.normal_update()
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        m = Matrix.Translation(P(*at)) @ spin(turn)
        look = LOOKS[COLORS[color][1]]
        if look == 1:
            long = max(range(3), key=lambda i: size[i])
            d = m.to_3x3() @ P(*[1.0 if i == long else 0.0 for i in range(3)])
            look = 1 + max(range(3), key=lambda i: abs(back(d)[i]))
        table = {v: self.bm.verts.new(m @ v.co) for v in tmp.verts}
        sides = {}
        for f in tmp.faces:
            n = f.normal
            ax = max(range(3), key=lambda a: (round(abs(n[a]), 3), -a))
            isl = sides.setdefault((ax, n[ax] > 0), self.island())
            a, b = [(1, 2), (0, 2), (0, 1)][ax]
            self.face([table[v] for v in f.verts], [(v.co[a], v.co[b]) for v in f.verts], color, isl, look)
        tmp.free()

    def lathe(self, at, axis, profile, color, seg=16, caps=(True, True), inside=False, smooth=True):
        """Turned shape: profile = [(distance along axis, radius)], axis in three.js directions."""
        o, d = P(*at), P(*axis).normalized()
        q = d.to_track_quat("Z", "Y")
        rings = [[o + d * t + q @ Vector((r * math.cos(a), r * math.sin(a), 0))
                  for a in (math.tau * i / seg for i in range(seg))] for t, r in profile]
        if inside:
            rings = [r[::-1] for r in rings]
        self.strip(rings, color, caps=caps, smooth=smooth)

    def tube(self, a, b, r, color, seg=10, r2=None, caps=True, inside=False):
        d = Vector(b) - Vector(a)
        self.lathe(a, tuple(d), [(0, r), (d.length, r if r2 is None else r2)], color, seg, (caps, caps), inside)

    def wire(self, points, r, color, seg=5, steps=4):
        """Bent cable through the points (Catmull-Rom)."""
        ps = [P(*p) for p in points]
        path = []
        for i in range(len(ps) - 1):
            p0, p1, p2, p3 = ps[max(i - 1, 0)], ps[i], ps[i + 1], ps[min(i + 2, len(ps) - 1)]
            for k in range(steps):
                t = k / steps
                path.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
        path.append(ps[-1])
        q = (path[1] - path[0]).to_track_quat("Z", "Y")
        rings = []
        for i, p in enumerate(path):
            d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
            q = (q @ Vector((0, 0, 1))).rotation_difference(d) @ q
            rings.append([p + q @ Vector((r * math.cos(a), r * math.sin(a), 0)) for a in (math.tau * k / seg for k in range(seg))])
        self.strip(rings, color)

    def bar(self, a, b, w, h, color):
        """Rectangular section without end caps. h is measured towards world up."""
        pa, pb = P(*a), P(*b)
        d = (pb - pa).normalized()
        up = Vector((0, 0, 1)) if abs(d.z) < 0.99 else Vector((1, 0, 0))
        side = d.cross(up).normalized()
        up = side.cross(d)
        rings = [[p + side * (i * w / 2) + up * (j * h / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (pa, pb)]
        self.strip([r[::-1] for r in rings], color, smooth=False)

    def slab(self, outline, thick, color, at, turn=(0, 0, 0), chamfer=0.0):
        """Flat plate cut to an outline of (x, y) points; thickness along its own z. Counter-clockwise."""
        m = Matrix.Translation(P(*at)) @ spin(turn)
        cx, cy = (sum(p[i] for p in outline) / len(outline) for i in (0, 1))

        def ring(z, k):
            return [m @ P(x + (cx - x) * k, y + (cy - y) * k, z) for x, y in outline]
        size = max(math.hypot(x - cx, y - cy) for x, y in outline)
        k = chamfer / size
        rings = [ring(-thick / 2, 0), ring(thick / 2, 0)] if not chamfer else \
            [ring(-thick / 2, k), ring(-thick / 2 + chamfer, 0), ring(thick / 2 - chamfer, 0), ring(thick / 2, k)]
        self.strip(rings, color, caps=(True, True), smooth=False)


late = []      # tiny things (bolts, keys): added after the bake, they borrow the light of what they sit on


def bolt(at, n, r=0.011, color="metal", h=None):
    o, d = P(*at), P(*n).normalized()
    q = d.to_track_quat("Z", "Y")
    turn, h = random.uniform(0, 1), h or r * 0.8
    low = [o + q @ Vector((r * math.cos(a), r * math.sin(a), 0)) for a in (turn + math.tau * i / 6 for i in range(6))]
    late.append((low + [p + d * h for p in low], [(i, (i + 1) % 6, (i + 1) % 6 + 6, i + 6) for i in range(6)], tuple(range(6, 12)), color, o + d * 0.002))


def key(at, size, color="grey"):
    (x, y, z), (w, h, d) = at, size
    low = [P(x + a * w / 2, y, z + b * d / 2) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    top = [P(x + a * w * 0.4, y + h, z + b * d * 0.4) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    late.append((low + top, [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)], (4, 5, 6, 7), color, P(x, y + 0.003, z)))


def anchor(name, at, size, turn=(0, 0, 0)):
    """Marks a flat face the website fills in. It looks along its own +Z in three.js."""
    e = bpy.data.objects.new(name, None)
    e.matrix_world = Matrix.Translation(P(*at)) @ spin(turn)
    e["width"], e["height"] = size
    scene.collection.objects.link(e)


shell, steel, props, close = Part(0.75), Part(0.9), Part(1.6), Part(2.4)
roof, floor, fan = Part(0.4), Part(1.0), Part(1.6)
glow = Part(0)


# ------------------------------------------------------------------ building
def panelled(point, width, height, gable=False, hole=None):
    """Wall sheet: 60 cm panels split by thin seams, darker base. point(u, v) -> xyz"""
    cuts = [0.0]
    n = round(width / 0.6)
    for i in range(1, n):
        c = i * width / n
        cuts += [c - 0.005, c + 0.005]
    cuts.append(width)
    rows = [0.0, 0.1, 0.95, 0.975, height]
    if hole:
        cuts = sorted([c for c in cuts if min(abs(c - h) for h in hole[:2]) > 0.02] + list(hole[:2]))
        rows.insert(4, hole[2])
    table, isl = {}, shell.island()

    def vert(i, j):
        if (i, j) not in table:
            table[i, j] = shell.bm.verts.new(P(*point(cuts[i], rows[j])))
        return table[i, j]
    for i in range(len(cuts) - 1):
        for j in range(len(rows) - 1):
            if hole and cuts[i] >= hole[0] - 1e-4 and cuts[i + 1] <= hole[1] + 1e-4 and rows[j + 1] <= hole[2] + 1e-4:
                continue
            seam = cuts[i + 1] - cuts[i] < 0.02
            color = "kick" if j == 0 else "steel" if j == 2 else "seam" if seam else "dado" if j == 1 else "wall"
            at = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            shell.face([vert(*p) for p in at], [(cuts[a], rows[b]) for a, b in at], color, isl)
    if gable:
        top = shell.bm.verts.new(P(*point(width / 2, RIDGE)))
        # triangulated by hand from the ridge, so no long n-gon reaches the exporter
        last = len(rows) - 1
        for i in range(len(cuts) - 1):
            shell.face([vert(i, last), vert(i + 1, last), top], [(cuts[i], rows[last]), (cuts[i + 1], rows[last]), (width / 2, RIDGE)], "wall", isl)


depth = FRONT - BACK
panelled(lambda u, v: (-X, v, FRONT - u), depth, EAVE)                       # left wall, faces +x
panelled(lambda u, v: (X, v, BACK + u), depth, EAVE)                         # right wall, faces -x
panelled(lambda u, v: (-X + u, v, BACK), 2 * X, EAVE, gable=True)            # back wall
panelled(lambda u, v: (X - u, v, FRONT), 2 * X, EAVE, gable=True,
         hole=(X - DOOR_W / 2, X + DOOR_W / 2, DOOR_H))                      # front wall

for s in (-1, 1):
    roof.add([(0, RIDGE, BACK), (s * X, EAVE, BACK), (s * X, EAVE, FRONT), (0, RIDGE, FRONT)],
             [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "roof")
    for k in (0.12, 0.31, 0.5, 0.69, 0.88):                                  # purlins
        x, y = s * X * k, RIDGE - (RIDGE - EAVE) * k - 0.05
        steel.bar((x, y, BACK), (x, y, FRONT), 0.06, 0.09, "pale")

slope = (RIDGE - EAVE) / X
for z in FRAMES:
    for s in (-1, 1):
        cx = s * (X - 0.12)                                                  # H column
        steel.box((cx - s * 0.10, EAVE / 2, z), (0.014, EAVE, 0.17), "steel")
        steel.box((cx + s * 0.09, EAVE / 2, z), (0.014, EAVE, 0.17), "steel")
        steel.box((cx, EAVE / 2, z), (0.19, EAVE, 0.012), "steel")
        steel.box((cx, 0.009, z), (0.34, 0.018, 0.32), "metal")              # base plate and anchor bolts
        for dz in (-0.125, 0.125):
            bolt((cx - s * 0.135, 0.018, z + dz), (0, 1, 0), 0.014, h=0.022)
        for dz in (-0.05, 0.05):                                             # stiffeners between flange and plate
            rib = [(0, 0), (0.058, 0), (0, 0.132)]
            steel.slab(rib if s < 0 else [(-a, b) for a, b in rib][::-1], 0.01, "steel", (cx - s * 0.107, 0.018, z + dz))
        knee = [(0, 0), (-0.42, 0.32), (-0.42, 0.34), (0, 0.34)] if s > 0 else [(0, 0), (0, 0.34), (0.42, 0.34), (0.42, 0.32)]
        steel.slab(knee[::-1], 0.012, "steel", (s * (X - 0.22), EAVE - 0.5, z))          # haunch at the eave
        steel.bar((0, RIDGE - 0.16, z), (s * X, EAVE - 0.06, z), 0.11, 0.12, "steel")
        nodes = [1.5, 3.0, 4.4]
        for i, n in enumerate(nodes):
            top = RIDGE - 0.16 - slope * n
            steel.bar((s * n, EAVE - 0.1, z), (s * n, top, z), 0.05, 0.05, "steel")
            before = nodes[i - 1] if i else 0
            steel.bar((s * n, EAVE - 0.1, z), (s * before, RIDGE - 0.16 - slope * before, z), 0.05, 0.05, "steel")
            steel.slab([(-0.13, 0), (0.13, 0), (0.09, 0.15), (-0.09, 0.15)], 0.014, "steel", (s * n, EAVE - 0.07, z + 0.034))   # gusset plates
            steel.slab([(-0.1, -0.13), (0.1, -0.13), (0.12, 0), (-0.12, 0)], 0.014, "steel", (s * n, top - 0.02, z + 0.034))
    steel.bar((0, EAVE - 0.1, z), (0, RIDGE - 0.16, z), 0.05, 0.05, "steel")
    steel.slab([(-0.2, -0.16), (0.2, -0.16), (0.2, -0.04), (0, 0.02), (-0.2, -0.04)], 0.014, "steel", (0, RIDGE - 0.14, z + 0.062))
    steel.bar((-X + 0.2, EAVE - 0.12, z), (X - 0.2, EAVE - 0.12, z), 0.11, 0.11, "steel")

windows = []
for z in BAYS:                                                               # high windows
    for s in (-1, 1):
        w, h, y, x = 3.2, 0.66, 3.1, s * (X - 0.03)
        for dy in (-h / 2, h / 2):
            steel.box((x, y + dy, z), (0.07, 0.05, w + 0.05), "white")
        for i in range(5):
            steel.box((x, y, z - w / 2 + i * w / 4), (0.06, h, 0.045 if i in (0, 4) else 0.03), "white")
        px = s * (X - 0.015)
        q = [(px, y - h / 2, z + w / 2), (px, y - h / 2, z - w / 2), (px, y + h / 2, z - w / 2), (px, y + h / 2, z + w / 2)]
        glow.add(q, [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], "white")
        windows.append((s, y, z, w, h))

lamps = []
for z in BAYS:
    for x in (-2.7, 2.7):
        y = 3.52
        steel.tube((x, y, z), (x, y + 0.2, z), 0.25, "dark", 24, 0.07, caps=False)
        steel.tube((x, y + 0.003, z), (x, y + 0.197, z), 0.24, "white", 24, 0.065, caps=False, inside=True)
        steel.tube((x, y + 0.2, z), (x, y + 0.28, z), 0.045, "dark", 12)
        steel.tube((x, y + 0.2, z), (x, RIDGE - slope * abs(x), z), 0.008, "dark", 5, caps=False)
        ring = [(x + math.cos(a) * 0.15, y + 0.06, z + math.sin(a) * 0.15) for a in [i * math.tau / 16 for i in range(16)]]
        glow.add(ring, [tuple(range(16))], "white")
        lamps.append((x, y + 0.04, z))

# door frame and rail
steel.box((0, DOOR_H + 0.07, FRONT - 0.03), (DOOR_W + 0.3, 0.14, 0.12), "steel")
for s in (-1, 1):
    steel.box((s * (DOOR_W / 2 + 0.07), DOOR_H / 2, FRONT - 0.03), (0.14, DOOR_H, 0.12), "steel")

floor.add([(-X, 0, FRONT), (X, 0, FRONT), (X, 0, BACK), (-X, 0, BACK)], [(0, 1, 2, 3)], "floor")


def door(side):
    d = Part(0.6)
    w = DOOR_W / 2
    cx, z = side * w / 2, FRONT + 0.12
    d.box((cx, DOOR_H / 2, z), (w, DOOR_H, 0.05), "pale")
    for y in (0.08, DOOR_H * 0.36, DOOR_H * 0.68, DOOR_H - 0.06):
        d.box((cx, y, z - 0.04), (w, 0.1, 0.04), "steel")
    for k in (-1, 0, 1):
        d.box((cx + k * (w / 2 - 0.05), DOOR_H / 2, z - 0.04), (0.1, DOOR_H, 0.042), "steel")
    d.tube((side * 0.2, 0.95, z - 0.1), (side * 0.2, 1.35, z - 0.1), 0.016, "metal", 10)
    return d


doors = {"Door_L": door(-1), "Door_R": door(1)}


def conduit(x, z, y0, y1, flip=1):
    """Electric pipe on the flange of a column, down to a socket box."""
    props.tube((x, y0, z), (x, y1, z), 0.011, "pale", 8, caps=False)
    for i in range(int((y1 - y0) / 0.75)):
        props.box((x, y0 + 0.25 + i * 0.75, z), (0.028, 0.018, 0.05), "metal")
    props.box((x + flip * 0.006, y0 - 0.06, z), (0.045, 0.13, 0.085), "white", bevel=0.005)
    for dy in (-0.03, 0.03):
        props.lathe((x + flip * 0.0285, y0 - 0.06 + dy, z), (flip, 0, 0), [(0, 0.021), (0.003, 0.021)], "dark", 14, (False, True))


conduit(-5.755, 2.25, 1.22, EAVE - 0.18)
conduit(-5.755, -2.12, 1.75, EAVE - 0.18)
conduit(5.755, 2.25, 1.22, EAVE - 0.18, -1)
props.tube((-3.5, 1.28, BACK + 0.02), (2.85, 1.28, BACK + 0.02), 0.011, "pale", 8, caps=False)      # along the back wall
for x in (-2.9, -0.35, 2.85):
    props.box((x, 1.28, BACK + 0.025), (0.14, 0.085, 0.045), "white", bevel=0.005)
    for dx in (-0.033, 0.033):
        props.lathe((x + dx, 1.28, BACK + 0.0475), (0, 0, 1), [(0, 0.021), (0.003, 0.021)], "dark", 14, (False, True))

# wall exhaust fan; its blades are a separate object that turns
FAN = (-2.95, 2.25, BACK + 0.085)
FX, FY = FAN[:2]
for dx, dy, w, h in ((0, 0.31, 0.68, 0.06), (0, -0.31, 0.68, 0.06), (0.31, 0, 0.06, 0.56), (-0.31, 0, 0.06, 0.56)):
    props.box((FX + dx, FY + dy, BACK + 0.07), (w, h, 0.14), "grey", bevel=0.004)
props.add([(FX + a * 0.28, FY + b * 0.28, BACK + 0.012) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], "black")
props.lathe((FX, FY, BACK + 0.02), (0, 0, 1), [(0, 0.262), (0.11, 0.262)], "pale", 28, (False, False), inside=True)
for i in range(28):                                                          # square plate around the round mouth
    a, b = i * math.tau / 28, (i + 1) * math.tau / 28

    def rim(t, k):
        return (FX + math.cos(t) * k, FY + math.sin(t) * k, BACK + 0.13)

    def square(t):
        return rim(t, 0.285 / max(abs(math.cos(t)), abs(math.sin(t))))
    props.add([rim(a, 0.262), square(a), square(b), rim(b, 0.262)], [(0, 1, 2, 3)], "grey")
for r in (0.09, 0.17, 0.25):                                                 # guard
    close.wire([(FX + math.cos(i * math.tau / 20) * r, FY + math.sin(i * math.tau / 20) * r, BACK + 0.15) for i in range(21)], 0.0028, "metal", 3, 1)
for i in range(4):
    c, s = math.cos(i * math.pi / 4 + 0.4) * 0.285, math.sin(i * math.pi / 4 + 0.4) * 0.285
    close.tube((FX - c, FY - s, BACK + 0.148), (FX + c, FY + s, BACK + 0.148), 0.0032, "metal", 4, caps=False)
fan.lathe((FX, FY, BACK + 0.05), (0, 0, 1), [(0, 0.05), (0.06, 0.05), (0.075, 0.035)], "dark", 14)
for i in range(5):
    a = i * math.tau / 5
    e, t = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    pts = [(0.045, -0.03, 0.028), (0.24, -0.075, 0.018), (0.245, 0.06, -0.016), (0.045, 0.035, -0.022)]
    vs = [(FX + e[0] * r + t[0] * w, FY + e[1] * r + t[1] * w, BACK + 0.085 + d) for r, w, d in pts]
    fan.add(vs, [(0, 1, 2, 3)], "metal")
    fan.add([(a, b, c - 0.002) for a, b, c in vs], [(3, 2, 1, 0)], "metal")


# ------------------------------------------------------------------ aircraft stand: a low wheeled cart
TOP = 0.45
props.box((0, TOP - 0.009, -0.1), (0.94, 0.018, 1.56), "ply", bevel=0.003)
props.box((0, TOP - 0.029, -0.1), (0.9, 0.022, 1.52), "woodlight")


def local(x, y, z, yaw, k=1.0):
    """Turned workspace: returns at(right, up, front) -> xyz"""
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    return lambda a, up, b: (x + (a * c + b * s) * k, y + up * k, z + (b * c - a * s) * k)


def castor(x, z, yaw):
    """Swivel wheel with plate, fork, tyre, hub and brake pedal."""
    at = local(x, 0, z, yaw)
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    props.box((x, 0.142, z), (0.1, 0.006, 0.1), "metal")
    props.tube((x, 0.118, z), (x, 0.139, z), 0.026, "metal", 14)
    for a in (-0.024, 0.024):                                                # fork cheeks, drawn in (back, up)
        props.slab([(-0.045, -0.085), (-0.015, -0.085), (0.026, -0.02), (0.026, 0.0), (-0.026, 0.0)], 0.004, "metal", at(a, 0.122, 0), (0, yaw + 90, 0))
    props.lathe(at(-0.018, 0.05, 0.03), (c, 0, -s), [(0, 0.030), (0.0, 0.044), (0.005, 0.05), (0.031, 0.05), (0.036, 0.044), (0.036, 0.030)], "rubber", 24, (False, False))
    for a in (-1, 1):
        props.lathe(at(a * 0.016, 0.05, 0.03), (c * a, 0, -s * a), [(0, 0.031), (0.004, 0.012), (0.010, 0.010)], "metal", 14, (False, True))
    props.box(at(0, 0.103, 0.055), (0.034, 0.006, 0.05), "casered", (24, yaw, 0), 0.0015)


for sx in (-1, 1):
    x = sx * 0.41
    props.box((x, TOP - 0.065, -0.1), (0.04, 0.05, 1.48), "steel", bevel=0.002)
    props.box((x, 0.2, -0.1), (0.03, 0.03, 1.36), "steel")
    for z, yaw in ((-0.8, 14 if sx > 0 else -38), (0.6, -22 if sx > 0 else 51)):
        props.box((x, 0.2775, z), (0.045, 0.265, 0.045), "steel", bevel=0.002)
        e = 1 if z < 0 else -1                                               # towards the middle of the cart
        tri = [(x, TOP - 0.09, z + e * 0.0225), (x, TOP - 0.09, z + e * 0.1125), (x, TOP - 0.18, z + e * 0.0225)]
        props.add([(sx * 0.4325, b, c) for _, b, c in tri], [(0, 1, 2) if sx * e > 0 else (2, 1, 0)], "steel")     # corner plate
        for b, c in ((0.02, 0.02), (0.02, 0.06), (0.06, 0.02)):
            bolt((sx * 0.4325, TOP - 0.09 - b, z + e * (0.0225 + c)), (sx, 0, 0), 0.006)
        props.wire([(sx * 0.433, TOP - 0.092, z + e * 0.02 + e * 0.1 * k / 5) for k in range(6)], 0.004, "metal", 5, 1)     # weld bead
        castor(x, z, yaw)
    for z in (-0.5, 0.0, 0.35):
        bolt((sx * 0.43, TOP - 0.065, z), (sx, 0, 0), 0.007)
    for z in (-0.82, -0.45, -0.1, 0.25, 0.62):                               # countersunk screws in the top
        bolt((sx * 0.41, TOP, z), (0, 1, 0), 0.006, h=0.0006)
for z in (-0.8, 0.6):
    props.box((0, TOP - 0.065, z), (0.78, 0.05, 0.04), "steel", bevel=0.002)
    props.box((0, 0.2, z), (0.78, 0.03, 0.03), "steel")

# ------------------------------------------------------------------ control desk, left wall
props.box((-5.47, 0.742, 0), (0.92, 0.032, 3.2), "wood", bevel=0.005)
for z in (-1.5, 1.5):
    for x in (-5.85, -5.08):
        props.box((x, 0.365, z), (0.05, 0.71, 0.05), "dark", bevel=0.003)
        props.tube((x, 0, z), (x, 0.012, z), 0.03, "black", 12)
    props.box((-5.465, 0.69, z), (0.72, 0.05, 0.05), "dark")
props.box((-5.86, 0.4, 0), (0.025, 0.1, 2.95), "dark")
props.box((-5.8, 0.62, 0.1), (0.12, 0.015, 2.1), "dark")                     # cable tray under the top
DX, DZ = -5.42, -1.12                                                        # drawers: fronts stand clear of the case
props.box((DX - 0.008, 0.375, DZ), (0.6, 0.63, 0.46), "pale", bevel=0.004)
for y, h in ((0.17, 0.2), (0.383, 0.2), (0.585, 0.175)):
    props.box((-5.105, y, DZ), (0.018, h, 0.45), "white", bevel=0.003)
    for dz in (-0.065, 0.065):
        close.tube((-5.096, y + h / 2 - 0.05, DZ + dz), (-5.075, y + h / 2 - 0.05, DZ + dz), 0.005, "metal", 6, caps=False)
    close.tube((-5.074, y + h / 2 - 0.05, DZ - 0.08), (-5.074, y + h / 2 - 0.05, DZ + 0.08), 0.0055, "metal", 8)
close.lathe((-5.096, 0.643, DZ + 0.17), (1, 0, 0), [(0, 0.009), (0.004, 0.009)], "metal", 10, (False, True))
for dx in (-0.24, 0.24):
    for dz in (-0.17, 0.17):
        props.tube((DX + dx, 0.0, DZ + dz), (DX + dx, 0.06, DZ + dz), 0.022, "black", 10)
PX, PZ = -5.5, 1.15                                                          # computer, with a mesh front
props.box((PX, 0.265, PZ), (0.46, 0.46, 0.21), "black", bevel=0.006)
props.box((PX + 0.236, 0.27, PZ), (0.014, 0.42, 0.17), "dark", bevel=0.004)
for i in range(9):
    close.box((PX + 0.2445, 0.11 + i * 0.036, PZ), (0.003, 0.008, 0.14), "black")
for dz in (-0.07, 0.07):
    props.box((PX, 0.018, PZ + dz), (0.38, 0.036, 0.03), "rubber")
anchor("Led_pc", (PX + 0.2445, 0.452, PZ + 0.055), (0.012, 0.012), (0, 90, 0))

SCREENS = [("ai-gcs", 0.9, -5.48, 105), ("akasha", 0.0, -5.58, 90), ("hris", -0.9, -5.48, 75)]
for name, z, x, yaw in SCREENS:
    nx, nz = math.sin(math.radians(yaw)), math.cos(math.radians(yaw))

    def at(f, y, s=0.0):
        return (x + nx * f + nz * s, y, z + nz * f - nx * s)
    close.box(at(-0.012, 1.27), (0.9, 0.535, 0.022), "black", (0, yaw, 0), 0.004)
    close.box(at(-0.036, 1.25), (0.56, 0.34, 0.03), "dark", (0, yaw, 0), 0.012)
    close.box(at(-0.062, 1.2), (0.12, 0.12, 0.024), "dark", (0, yaw, 0), 0.004)
    close.box(at(-0.085, 0.98), (0.065, 0.42, 0.018), "metal", (0, yaw, 0), 0.004)
    close.box(at(-0.05, 0.764), (0.28, 0.012, 0.2), "dark", (0, yaw, 0), 0.004)
    close.box(at(-0.001, 1.011), (0.05, 0.006, 0.002), "grey", (0, yaw, 0))
    for s, c in ((-0.05, "black"), (0.045, "rubber")):                       # two leads down the stand, over the back edge
        close.wire([at(-0.055, 1.09, s), at(-0.10, 1.0, s * 0.9), at(-0.104, 0.86, s * 0.8), at(-0.15, 0.775, s), at(-0.24, 0.764, s * 2)], 0.0038, c, 5, 3)
    close.box(at(-0.096, 0.9), (0.1, 0.014, 0.018), "black", (0, yaw, 0))
    anchor(f"Screen_{name}", at(0.0015, 1.27), (0.87, 0.505), (0, yaw, 0))

KEYS = [[1] * 15, [1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.8] + [1] * 11 + [2.2], [1.3, 1.3, 1.3, 6.2, 1.3, 1.3, 1.3, 1]]
for z, turn in ((0.62, 9), (-0.5, -12)):                                     # keyboards and mice
    x0 = -5.165
    close.box((x0, 0.7655, z), (0.15, 0.015, 0.44), "dark", bevel=0.004)
    for r, row in enumerate(KEYS):
        unit, u = 0.42 / 15, 0.0
        for w in row:
            key((x0 - 0.056 + r * 0.028, 0.7725, z + 0.21 - (u + w / 2) * unit), (0.0235, 0.006, w * unit - 0.004))
            u += w
    close.slab([(-0.03, -0.045), (0.03, -0.045), (0.034, 0.01), (0.026, 0.045), (-0.026, 0.045), (-0.034, 0.01)], 0.026, "dark",
               (x0 + 0.005, 0.772, z - 0.33), (-90, 90 + turn, 0), 0.008)
    close.wire([(x0 - 0.075, 0.764, z + 0.05), (x0 - 0.14, 0.762, z + 0.06), (x0 - 0.22, 0.762, z - 0.02), (x0 - 0.34, 0.762, z + 0.03), (x0 - 0.6, 0.762, z + 0.02)], 0.0025, "black", 4, 3)

# radio transmitter, seen from the pilot's chair: grips, screen, two sticks, switches, folded antenna
tx = local(-5.13, 0.758, 0.1, 90)                                            # right, up, towards the pilot
body = [(-0.055, -0.085), (0.055, -0.085), (0.088, -0.092), (0.104, -0.06), (0.1, 0.02), (0.085, 0.072), (0.05, 0.085),
        (-0.05, 0.085), (-0.085, 0.072), (-0.1, 0.02), (-0.104, -0.06), (-0.088, -0.092)]
close.slab(body, 0.042, "dark", tx(0, 0.026, 0), (-90, 90, 0), 0.007)
close.box(tx(0, 0.0485, 0.05), (0.075, 0.003, 0.045), "black", (0, 90, 0), 0.001)
for s in (-1, 1):
    g = tx(s * 0.055, 0.046, -0.015)
    close.lathe(g, (0, 1, 0), [(0, 0.029), (0.003, 0.029), (0.003, 0.024), (0.0015, 0.022)], "grey", 18, (False, True))
    b = tx(s * 0.055 + (0.006 if s > 0 else 0), 0.076, -0.015 + (0.012 if s < 0 else 0))
    close.tube(g, b, 0.0035, "metal", 8)
    close.lathe(b, (0, 1, 0), [(-0.004, 0.006), (0.003, 0.0065), (0.005, 0.005)], "black", 8)
    for k in (0.04, 0.068, 0.086):
        close.tube(tx(s * k, 0.045, -0.072), tx(s * k, 0.066, -0.08), 0.0025, "metal", 5)
    close.box(tx(s * 0.055, 0.048, 0.028), (0.028, 0.003, 0.006), "grey", (0, 90, 0))
close.wire([tx(-0.035, 0.04, -0.085), tx(-0.035, 0.075, -0.092), tx(0.035, 0.075, -0.092), tx(0.035, 0.04, -0.085)], 0.0055, "grey", 7, 3)     # carry handle
close.tube(tx(0.06, 0.03, -0.092), tx(0.06, 0.045, -0.105), 0.006, "black", 8)
close.tube(tx(0.06, 0.045, -0.105), tx(-0.1, 0.05, -0.107), 0.0055, "black", 8)

# a flight controller on the desk, with its leads
fc = local(-5.18, 0.758, 0.29, 12)
close.box(fc(0, 0.012, 0), (0.084, 0.018, 0.046), "black", (0, 12, 0), 0.004)
close.box(fc(0, 0.0215, 0), (0.05, 0.002, 0.028), "tote", (0, 12, 0))
for k, c in enumerate(("red", "black", "yellow", "blue")):
    close.wire([fc(-0.04, 0.012, -0.012 + k * 0.008), fc(-0.085, 0.018, -0.01 + k * 0.012), fc(-0.13, 0.004, 0.03 + k * 0.006), fc(-0.19, 0.004, 0.02 + k * 0.004)],
               0.0014, c, 3, 2)

mug = local(-5.13, 0.758, 1.12, 20)
close.lathe(mug(0, 0, 0), (0, 1, 0), [(0, 0.034), (0.004, 0.038), (0.095, 0.041), (0.097, 0.0395), (0.095, 0.037), (0.07, 0.036)], "red", 32, (False, False))
close.lathe(mug(0, 0.07, 0), (0, 1, 0), [(0, 0.0365), (0.0005, 0.03)], "coffee", 24, (False, True))
close.wire([mug(0, 0.078, 0.038), mug(0, 0.078, 0.062), mug(0, 0.05, 0.071), mug(0, 0.024, 0.06), mug(0, 0.02, 0.035)], 0.0055, "red", 7, 3)
close.box((-5.2, 0.763, -1.2), (0.21, 0.01, 0.15), "blue", (0, -14, 0), 0.002)           # notebook and pen
close.tube((-5.12, 0.772, -1.25), (-5.24, 0.772, -1.13), 0.004, "black", 7)
for dx, dz, c, yaw in ((0, 0, "yellow", 6), (0.012, 0.085, "paper", -9)):                # sticky notes
    close.box((-5.4 + dx, 0.7595, -0.3 + dz), (0.074, 0.002, 0.074), c, (0, yaw, 0))

SX, SZ = -4.5, 0.35                                                          # workshop stool
props.lathe((SX, 0.43, SZ), (0, 1, 0), [(0, 0.12), (0, 0.175), (0.012, 0.19), (0.045, 0.192), (0.062, 0.18), (0.068, 0.15)], "dark", 36, (False, True))
props.lathe((SX, 0.06, SZ), (0, 1, 0), [(0, 0.032), (0.17, 0.032), (0.17, 0.018), (0.37, 0.018)], "metal", 14, (False, False))
for a in range(5):
    t = a * math.tau / 5 + 0.3
    ex, ez = SX + math.cos(t) * 0.25, SZ + math.sin(t) * 0.25
    props.bar((SX, 0.085, SZ), (ex, 0.062, ez), 0.036, 0.024, "black")
    d = (math.cos(t + 2.1), 0, math.sin(t + 2.1))
    for k in (-0.013, 0.013):
        props.lathe((ex + d[0] * (k - 0.009), 0.026, ez + d[2] * (k - 0.009)), d, [(0, 0.026), (0.018, 0.026)], "rubber", 14)

# ------------------------------------------------------------------ workbench and logbook, back wall
BZ = -6.08
props.box((-0.1, 0.875, BZ), (5.3, 0.05, 0.8), "wood", bevel=0.005)
for x in (-2.65, -0.1, 2.45):
    for z in (BZ - 0.34, BZ + 0.34):
        props.box((x, 0.425, z), (0.06, 0.85, 0.06), "steel", bevel=0.003)
        props.box((x, 0.004, z), (0.1, 0.008, 0.1), "metal")
    props.box((x, 0.82, BZ), (0.05, 0.06, 0.62), "steel")
    for dx in (-0.016, 0.016):
        bolt((x + dx, 0.79, BZ + 0.37), (0, 0, 1), 0.007)
props.box((-0.1, 0.825, BZ + 0.34), (5.04, 0.05, 0.03), "steel")
props.box((-0.1, 0.28, BZ), (5.05, 0.025, 0.66), "woodlight")


def crate(x, y, z, w, h, d, lid, yaw=0.0):
    """Plastic storage box: rim, clip-on lid with a raised middle, two clips."""
    at, t = local(x, y, z, yaw), (0, yaw, 0)
    props.box(at(0, h * 0.45, 0), (w * 0.94, h * 0.9, d * 0.94), "tote", t, 0.012)
    props.box(at(0, h * 0.82, 0), (w * 0.985, 0.014, d * 0.985), "tote", t)
    props.box(at(0, h * 0.94, 0), (w, h * 0.1, d), lid, t, 0.006)
    props.box(at(0, h + 0.004, 0), (w * 0.72, 0.014, d * 0.66), lid, t, 0.005)
    for e in (-1, 1):
        props.box(at(e * w * 0.5, h * 0.84, 0), (0.014, h * 0.26, d * 0.3), "dark", t, 0.003)


def carton(x, y, z, w, h, d, yaw=0.0, label=True):
    """Cardboard box: two flaps meeting under a strip of tape, shipping label."""
    at, t = local(x, y, z, yaw), (0, yaw, 0)
    props.box(at(0, h / 2, 0), (w, h, d), "card", t, 0.003)
    props.box(at(0, h + 0.0005, 0), (w + 0.001, 0.002, 0.052), "tape", t)
    for e in (-1, 1):
        props.box(at(e * (w / 2 + 0.0005), h - 0.04, 0), (0.002, 0.08, 0.052), "tape", t)
    if label:
        close.box(at(w * 0.18, h * 0.55, d / 2 + 0.0012), (w * 0.3, h * 0.34, 0.002), "paper", (0, yaw, 1.5))
        close.box(at(w * 0.18, h * 0.6, d / 2 + 0.0026), (w * 0.22, h * 0.07, 0.001), "dark", (0, yaw, 1.5))


# The bench's lower shelf holds real cases, totes and toolboxes from props.py now (the four home-made
# parts boxes read as plain blocks up close); the carton there was already taken out by props.REMOVE.
carton(1.12, 0.293, BZ + 0.05, 0.36, 0.2, 0.3, -6)

bx, by, bz = -1.7, 1.045, -5.98                                              # open logbook on a slope
TILT = 18
R = spin((TILT, 0, 0))


def book(x, y, z):
    v = R @ P(x, y, z)
    return (bx + v.x, by + v.z, bz - v.y)


close.box(book(0, -0.018, 0), (1.24, 0.024, 0.8), "woodlight", (TILT, 0, 0), 0.004)
close.box((bx, 0.985, bz - 0.28), (1.0, 0.17, 0.04), "woodlight", bevel=0.003)
close.box(book(0, 0.0, 0.392), (1.24, 0.03, 0.016), "woodlight", (TILT, 0, 0), 0.003)
close.box(book(0, 0.004, 0), (1.18, 0.012, 0.74), "leather", (TILT, 0, 0), 0.004)
prof = [(0.0, 0.016), (0.03, 0.036), (0.08, 0.046), (0.2, 0.046), (0.4, 0.034), (0.565, 0.018)]
for s in (-1, 1):
    rings = [[P(*book(s * qx, qy, qz)) for qz in (0.355, -0.355)] for qx, qy in prof]
    close.strip([r[::-1] for r in rings] if s > 0 else rings, "paper", closed=False)
    for qz in (-0.355, 0.355):
        vs = [book(s * qx, qy, qz) for qx, qy in prof] + [book(s * qx, 0.01, qz) for qx, _ in reversed(prof)]
        loop = tuple(range(len(vs)))
        close.add(vs, [loop if (s > 0) != (qz > 0) else loop[::-1]], "paper")
    e = [book(s * 0.565, 0.018, -0.355), book(s * 0.565, 0.018, 0.355), book(s * 0.565, 0.01, 0.355), book(s * 0.565, 0.01, -0.355)]
    close.add(e, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], "paper")
    anchor("Page_left" if s < 0 else "Page_right", book(s * 0.32, 0.0475, 0), (0.46, 0.64), (TILT - 90, 0, 0))
close.tube(book(0.6, 0.02, -0.2), book(0.605, 0.02, -0.08), 0.005, "black", 8)
close.tube(book(0.605, 0.02, -0.08), book(0.607, 0.02, -0.05), 0.005, "metal", 8, 0.0012)

# bench lamp, vice, tape, spare propellers, pliers, battery
lx = -2.45
close.lathe((lx, 0.9, -6.2), (0, 1, 0), [(0, 0.09), (0.014, 0.09), (0.022, 0.08), (0.026, 0.02)], "dark", 28, (False, True))
for d in (-0.012, 0.012):
    close.tube((lx, 0.925, -6.2 + d), (lx - 0.06, 1.28, -6.26 + d), 0.0045, "metal", 6, caps=False)
    close.tube((lx - 0.06, 1.28, -6.26 + d), (lx + 0.2, 1.5, -6.1 + d), 0.0045, "metal", 6, caps=False)
close.tube((lx - 0.06, 1.28, -6.285), (lx - 0.06, 1.28, -6.235), 0.014, "dark", 10)
close.lathe((lx + 0.185, 1.535, -6.11), (0.09, -0.12, 0.06), [(0, 0.02), (0.03, 0.034), (0.05, 0.04), (0.15, 0.1), (0.15, 0.094), (0.06, 0.036)], "dark", 28, (True, False))
close.wire([(lx + 0.18, 1.53, -6.115), (lx + 0.1, 1.46, -6.18), (lx - 0.05, 1.31, -6.28), (lx - 0.02, 1.1, -6.24), (lx - 0.03, 0.93, -6.26),
            (lx - 0.2, 0.905, -6.35), (-2.87, 1.0, -6.44), (-2.87, 1.26, -6.45)], 0.0035, "black", 5, 3)
VX, VZ = -0.35, -5.82                                                        # vice
close.box((VX, 0.912, VZ - 0.02), (0.17, 0.024, 0.2), "blue", bevel=0.005)
close.box((VX, 0.965, VZ - 0.03), (0.085, 0.085, 0.14), "blue", bevel=0.014)
close.box((VX, 1.025, VZ - 0.045), (0.16, 0.062, 0.045), "blue", bevel=0.006)
close.box((VX, 1.025, VZ + 0.062), (0.16, 0.062, 0.04), "blue", bevel=0.006)
close.box((VX, 0.985, VZ + 0.06), (0.06, 0.05, 0.07), "blue", bevel=0.006)
for z in (VZ - 0.018, VZ + 0.038):
    close.box((VX, 1.043, z), (0.15, 0.026, 0.008), "metal")
close.tube((VX, 0.985, VZ + 0.09), (VX, 0.985, VZ + 0.16), 0.011, "metal", 10)
close.tube((VX - 0.085, 0.975, VZ + 0.145), (VX + 0.075, 0.996, VZ + 0.145), 0.0055, "metal", 7)
for dx in (-0.065, 0.065):
    bolt((VX + dx, 0.924, VZ + 0.05), (0, 1, 0), 0.009)


def roll(x, y, z, r, ri, h, color):
    """Roll of tape on its cardboard core."""
    close.lathe((x, y, z), (0, 1, 0), [(0, r), (h, r), (h, ri)], color, 28, (False, False))
    close.lathe((x, y, z), (0, 1, 0), [(0, ri), (h, ri)], "card", 28, (False, False), inside=True)


roll(0.98, 0.9, -5.86, 0.052, 0.038, 0.024, "tape")
roll(1.005, 0.924, -5.85, 0.045, 0.034, 0.018, "dark")
BLADE = [(0.0, 0.010), (0.12, 0.012), (0.2, 0.020), (0.32, 0.024), (0.55, 0.021), (0.8, 0.014), (0.95, 0.008), (1.0, 0.002)]


def spare(o, e, n, r=0.19, color="black"):
    """Two-blade propeller lying across e; n faces the viewer."""
    o, e, n = Vector(o), Vector(e).normalized(), Vector(n).normalized()
    t = n.cross(e)
    for s in (1, -1):
        rings = []
        for k, c in BLADE:
            a, lift = e * (s * k * r), 0.006 * (1 - k)
            rings.append([P(*(o + a + t * (s * c) - n * lift)), P(*(o + a + n * 0.004)), P(*(o + a - t * (s * c * 0.8) + n * lift))])
        close.strip(rings, color, closed=False)
    close.lathe(tuple(o - n * 0.004), tuple(n), [(0, 0.014), (0.012, 0.014), (0.013, 0.005)], color, 12, (False, True))


spare((0.3, 0.908, -5.86), (1, 0, 0.45), (0, 1, 0))
spare((0.42, 0.916, -5.98), (1, 0, -0.2), (0, 1, 0))
for s in (-1, 1):                                                            # pliers, red handles like the team's
    close.wire([(0.66 + s * 0.005, 0.909, -5.93), (0.668 + s * 0.022, 0.909, -5.88), (0.672 + s * 0.026, 0.909, -5.82), (0.676 + s * 0.016, 0.909, -5.77)], 0.0075, "red", 6, 3)
    jaw = [(0, 0), (0.008, 0.002), (0.005, 0.052), (0, 0.054)]
    close.slab(jaw if s > 0 else [(-a, b) for a, b in jaw][::-1], 0.012, "metal", (0.66, 0.909, -5.93), (-90, 4, 0))
close.box((2.12, 0.926, -5.95), (0.15, 0.05, 0.045), "yellow", (0, 15, 0), 0.004)        # flight battery with leads
close.box((2.12, 0.926, -5.95), (0.05, 0.052, 0.047), "dark", (0, 15, 0))
for k, c in enumerate(("red", "black")):
    close.wire([(2.05, 0.93 + k * 0.012, -5.935), (2.0, 0.94 + k * 0.01, -5.92), (1.96, 0.912, -5.9 + k * 0.02), (1.92, 0.905, -5.9 + k * 0.012)], 0.003, c, 5, 3)
close.box((1.905, 0.908, -5.895), (0.024, 0.014, 0.016), "yellow", bevel=0.002)

# pegboard with four tool groups
px, py, pz = 1.3, 1.7, BACK + 0.05
props.box((px, py, pz - 0.015), (2.5, 1.36, 0.03), "board")
for s in (-1, 1):
    props.box((px, py + s * 0.7, pz), (2.58, 0.05, 0.06), "steel", bevel=0.003)
    props.box((px + s * 1.27, py, pz), (0.05, 1.35, 0.06), "steel", bevel=0.003)
props.box((px, py, pz + 0.005), (2.49, 0.02, 0.02), "steel")
props.box((px, py, pz + 0.005), (0.02, 1.35, 0.02), "steel")
face = pz + 0.012


def hook(x, y):
    close.wire([(x, y, pz), (x, y, pz + 0.022), (x, y + 0.008, pz + 0.027)], 0.0022, "metal", 4, 2)


def screwdriver(x, y, c):
    close.lathe((x, y, face + 0.006), (0, 1, 0), [(0, 0.009), (0.012, 0.013), (0.03, 0.010), (0.05, 0.0145), (0.1, 0.0145), (0.125, 0.009)], c, 10)
    close.tube((x, y - 0.13, face + 0.006), (x, y, face + 0.006), 0.0035, "metal", 6)
    close.slab([(-0.004, 0), (0.004, 0), (0.003, 0.02), (-0.003, 0.02)], 0.0016, "metal", (x, y - 0.148, face + 0.006))


def wrench(x, y, k=1.0):
    """Combination spanner: open jaw on top, ring below."""
    L = 0.115 * k
    jaw = [(0.011, -0.02), (0.027, 0.0), (0.03, 0.024), (0.02, 0.044), (0.011, 0.04), (0.012, 0.018), (0, 0.008),
           (-0.012, 0.018), (-0.011, 0.04), (-0.02, 0.044), (-0.03, 0.024), (-0.027, 0.0), (-0.011, -0.02)]
    close.slab([(a * k, b * k) for a, b in jaw], 0.009, "metal", (x, y + L, face + 0.005), (0, 0, 12))
    close.box((x, y, face + 0.005), (0.02 * k, 2 * L - 0.02 * k, 0.006), "metal", bevel=0.0015)
    close.lathe((x, y - L, face), (0, 0, 1), [(0, 0.023 * k), (0.011, 0.023 * k), (0.011, 0.013 * k), (0, 0.013 * k)], "metal", 14, (False, False))


def pliers(x, y, c):
    for s in (-1, 1):
        close.wire([(x + s * 0.004, y + 0.005, face + 0.008), (x + s * 0.020, y - 0.035, face + 0.008), (x + s * 0.026, y - 0.09, face + 0.008),
                    (x + s * 0.016, y - 0.145, face + 0.008)], 0.0075, c, 6, 3)
        q = [(0, 0), (0.013, 0.004), (0.011, 0.03), (0.004, 0.078), (0.0008, 0.078)]
        close.slab(q if s > 0 else [(-a, b) for a, b in q][::-1], 0.012, "metal", (x, y, face + 0.008))
    close.lathe((x, y + 0.012, face), (0, 0, 1), [(0, 0.012), (0.016, 0.012)], "metal", 12, (False, True))
    hook(x, y + 0.03)


def hammer(x, y):
    close.lathe((x, y - 0.19, face + 0.014), (0, 1, 0), [(0, 0.012), (0.02, 0.0135), (0.1, 0.012), (0.16, 0.008), (0.29, 0.009)], "wood", 10, (True, False))
    close.lathe((x - 0.062, y + 0.1, face + 0.014), (1, 0, 0),
                [(0, 0.013), (0.003, 0.015), (0.022, 0.015), (0.03, 0.010), (0.05, 0.012), (0.075, 0.012), (0.085, 0.010), (0.122, 0.0035)], "dark", 12)
    for s in (-0.022, 0.022):
        hook(x + s, y + 0.074)


def coil(x, y, c):
    r, n, turns = 0.075, 12, 3
    pts = [(x + math.cos(t) * (r - 0.004 * math.sin(t * 0.7)), y + math.sin(t) * (r + 0.004 * math.cos(t * 0.9)), face + 0.004 + 0.011 * t / math.tau)
           for t in (i * math.tau / n for i in range(n * turns + 1))]
    close.wire(pts, 0.0048, c, 4, 1)
    close.box((x, y + r, face + 0.018), (0.012, 0.02, 0.04), "black", bevel=0.002)
    close.wire([pts[-1], (x + r + 0.004, y - 0.05, face + 0.034), (x + r - 0.012, y - 0.13, face + 0.02)], 0.0048, c, 5, 3)
    hook(x, y + r - 0.012)


LABELS = [("backend", -0.62, 0.35), ("uav", 0.62, 0.35), ("frontend", -0.62, -0.35), ("tools", 0.62, -0.35)]
for name, dx, dy in LABELS:
    close.box((px + dx, py + dy + 0.23, face), (1.02, 0.13, 0.008), "white", bevel=0.002)
    for s in (-1, 1):
        bolt((px + dx + s * 0.49, py + dy + 0.23, face + 0.004), (0, 0, 1), 0.007)
    anchor(f"Label_{name}", (px + dx, py + dy + 0.23, face + 0.0055), (1.0, 0.115))
cx, cy = px - 0.62, py + 0.31
for i, k in enumerate((1.15, 1.0, 0.86, 0.72)):
    wrench(cx - 0.36 + i * 0.12, cy - 0.06 + i * 0.012, k)
    hook(cx - 0.36 + i * 0.12, cy - 0.06 + i * 0.012 + 0.122 * k)
hammer(cx + 0.2, cy - 0.04)
pliers(cx + 0.38, cy - 0.04, "red")
cx = px + 0.62
for i, t in enumerate((4, 62, 118)):
    spare((cx - 0.33 + i * 0.23, cy - 0.06, face + 0.006), (math.sin(math.radians(t)), math.cos(math.radians(t)), 0), (0, 0, 1), 0.15)
coil(cx + 0.36, cy - 0.04, "red")
cx, cy = px - 0.62, py - 0.39
for i, c in enumerate(("red", "yellow", "blue", "green", "dark")):
    screwdriver(cx - 0.38 + i * 0.1, cy - 0.01 + (i % 2) * 0.006, c)
pliers(cx + 0.2, cy, "blue")
pliers(cx + 0.36, cy, "yellow")
cx = px + 0.62
coil(cx - 0.34, cy - 0.02, "dark")
hammer(cx - 0.1, cy)
wrench(cx + 0.12, cy - 0.04)
hook(cx + 0.12, cy + 0.082)
screwdriver(cx + 0.26, cy - 0.01, "red")
screwdriver(cx + 0.37, cy - 0.004, "dark")

# ------------------------------------------------------------------ corner storage, back left
rx, rz = -4.5, -6.08
for x in (rx - 0.75, rx + 0.75):
    for z in (rz - 0.22, rz + 0.22):
        props.box((x, 1.05, z), (0.036, 2.1, 0.036), "steel", bevel=0.002)
        props.box((x, 0.004, z), (0.07, 0.008, 0.07), "metal")
    props.bar((x, 0.3, rz - 0.2), (x, 1.95, rz + 0.2), 0.006, 0.02, "steel")             # side brace
for y in (0.2, 0.8, 1.4, 2.0):
    props.box((rx, y, rz), (1.54, 0.022, 0.46), "ply")
    for z in (rz - 0.235, rz + 0.235):
        props.box((rx, y - 0.012, z), (1.5, 0.05, 0.012), "pale")
    for x in (rx - 0.735, rx + 0.735):
        for d in (-0.01, 0.01):
            bolt((x, y - 0.012 + d, rz + 0.2412), (0, 0, 1), 0.006)
carton(rx - 0.45, 0.211, rz + 0.02, 0.5, 0.34, 0.38, 3)
crate(rx + 0.25, 0.211, rz, 0.7, 0.28, 0.4, "grey", -2)
carton(rx - 0.42, 0.811, rz + 0.01, 0.42, 0.3, 0.36, -4)
carton(rx - 0.4, 1.111, rz, 0.34, 0.16, 0.3, 5, False)
crate(rx + 0.12, 0.811, rz + 0.02, 0.44, 0.24, 0.36, "blue", 2)
carton(rx + 0.53, 0.811, rz, 0.3, 0.36, 0.34, 1)
crate(rx - 0.22, 1.411, rz, 0.82, 0.22, 0.4, "green", 1)
carton(rx + 0.48, 1.411, rz + 0.02, 0.36, 0.28, 0.34, -5)
carton(rx - 0.4, 2.011, rz, 0.5, 0.24, 0.38, -3)
props.box((rx + 0.3, 2.085, rz + 0.01), (0.6, 0.148, 0.34), "dark", (0, 4, 0), 0.008)

# spare wing leaning on the back wall, between the rack and the bench
w0, w1 = Vector((-3.35, 0.0, -6.12)), Vector((-3.2, 1.28, -6.4))
chord, thick = 0.3, 0.035
foil = [(-0.5, 0), (-0.47, 0.42), (-0.38, 0.78), (-0.22, 1), (-0.05, 0.98), (0.2, 0.62), (0.5, 0.03), (0.2, -0.2), (-0.1, -0.36), (-0.35, -0.42), (-0.47, -0.28)]
for a, b, c in ((0, 0.8, "white"), (0.8, 1, "casered")):
    rings = []
    for t in (a, b):
        c0, k = w0.lerp(w1, t), 1 - 0.25 * t
        rings.append([P(c0.x + p * chord * k, c0.y, c0.z + q * thick + 0.02) for p, q in foil])
    props.strip(rings, c, caps=(False, c == "casered"))

# the team's flight case, from the competition photo: white sides, red lid, red corner with a curved edge
CX, CZ, CW, CH, CD = -5.62, -3.95, 1.3, 0.56, 0.5
front, base = CX + CD / 2, 0.05
props.box((CX, base + CH * 0.42, CZ), (CD, CH * 0.84, CW), "white")
props.box((CX, base + CH * 0.93, CZ), (CD, CH * 0.14, CW), "casered")
h = CH * 0.825
swoosh = [(0.0, 0.0), (0.30, 0.0), (0.275, 0.12), (0.245, 0.24), (0.225, 0.36), (0.215, h), (0.0, h)]
props.add([(front + 0.0015, base + v, CZ + CW / 2 - u) for u, v in swoosh], [tuple(range(len(swoosh)))], "casered")
tail = [(0.0, 0.0), (0.0, 0.26), (0.08, 0.14), (0.2, 0.05), (0.36, 0.0)]
props.add([(front + 0.0015, base + v, CZ - CW / 2 + u) for u, v in tail], [tuple(range(len(tail)))], "casered")
for y in (base, base + CH * 0.85, base + CH):                                # edging, corner caps
    for dx in (-CD / 2, CD / 2):
        props.box((CX + dx, y, CZ), (0.018, 0.018, CW + 0.01), "black" if y > 0.3 else "metal")
    for dz in (-CW / 2, CW / 2):
        props.box((CX, y, CZ + dz), (CD + 0.01, 0.018, 0.018), "black" if y > 0.3 else "metal")
for dx in (-CD / 2, CD / 2):
    for dz in (-CW / 2, CW / 2):
        props.box((CX + dx, base + CH / 2, CZ + dz), (0.018, CH, 0.018), "metal")
        for y in (base, base + CH):
            close.lathe((CX + dx, y - 0.016, CZ + dz), (0, 1, 0), [(0, 0.010), (0.007, 0.020), (0.025, 0.020), (0.032, 0.010)], "metal", 10)
for dz in (-0.36, 0.22):                                                     # latches
    close.box((front + 0.005, base + CH * 0.8, CZ + dz), (0.008, 0.1, 0.09), "metal", bevel=0.002)
    close.box((front + 0.012, base + CH * 0.82, CZ + dz), (0.008, 0.045, 0.05), "dark", bevel=0.002)
y = base + CH * 0.47
close.wire([(front + 0.004, y, CZ - 0.16), (front + 0.032, y - 0.003, CZ - 0.14), (front + 0.032, y - 0.003, CZ - 0.03), (front + 0.004, y, CZ - 0.01)], 0.009, "black", 7, 3)
for dz in (-CW / 2 + 0.1, CW / 2 - 0.1):
    for dx in (-0.17, 0.17):
        props.lathe((CX + dx, 0.024, CZ + dz - 0.012), (0, 0, 1), [(0, 0.024), (0.024, 0.024)], "rubber", 14)
        props.box((CX + dx, 0.042, CZ + dz), (0.05, 0.016, 0.05), "metal")
at = (base + CH * 0.58, CZ + CW / 2 - 0.115)
close.box((front + 0.003, *at), (0.003, 0.125, 0.125), "yellow")
close.box((front + 0.005, *at), (0.002, 0.113, 0.113), "paper")
anchor("Print_fragile", (front + 0.0075, *at), (0.11, 0.11), (0, 90, 0))
top = base + CH + 0.009
for name, dx, y, dz, w, h, d, yaw in (("helical", 0.02, top, -0.17, 0.44, 0.17, 0.3, 90), ("clover", -0.02, top + 0.17, -0.15, 0.34, 0.12, 0.25, 84)):
    at = local(CX + dx, y, CZ + dz, yaw)
    props.box(at(0, h / 2, 0), (w, h, d), "white", (0, yaw, 0), 0.002)
    props.box(at(0, h + 0.0005, 0), (w * 0.96, 0.002, 0.03), "tape", (0, yaw, 0))
    anchor(f"Print_{name}", at(0, h * 0.46, d / 2 + 0.002), (w * 0.88, w * 0.2), (0, yaw, 0))


def toolbox(x, y, z, yaw, k=1.0):
    """Black plastic toolbox with yellow latches and a folding handle."""
    at, t = local(x, y, z, yaw, k), (0, yaw, 0)
    props.box(at(0, 0.075, 0), (0.44 * k, 0.15 * k, 0.22 * k), "black", t, 0.01 * k)
    props.box(at(0, 0.18, 0), (0.46 * k, 0.065 * k, 0.24 * k), "dark", t, 0.014 * k)
    props.box(at(0, 0.216, 0), (0.3 * k, 0.02 * k, 0.15 * k), "grey", t, 0.005 * k)
    for a in (-0.13, 0.13):
        close.box(at(a, 0.152, 0.118), (0.055 * k, 0.07 * k, 0.014 * k), "yellow", t, 0.003 * k)
    close.wire([at(-0.11, 0.21, 0), at(-0.1, 0.262, 0), at(0.1, 0.262, 0), at(0.11, 0.21, 0)], 0.01 * k, "black", 7, 3)


toolbox(-5.2, 0, -2.95, 78, 1.05)

# left wall near the door: tool chest
TC = (-5.6, 4.2)
props.box((TC[0] - 0.005, 0.52, TC[1]), (0.59, 0.82, 1.1), "steel", bevel=0.006)
for y, h in ((0.2, 0.19), (0.385, 0.15), (0.535, 0.12), (0.66, 0.1), (0.765, 0.08), (0.86, 0.08)):
    props.box((-5.294, y, TC[1]), (0.018, h - 0.008, 1.04), "steel", bevel=0.003)
    close.box((-5.279, y + h / 2 - 0.02, TC[1]), (0.02, 0.014, 0.94), "metal", bevel=0.003)
props.box((TC[0], 0.938, TC[1]), (0.62, 0.016, 1.12), "rubber", bevel=0.004)
for z in (TC[1] - 0.45, TC[1] + 0.45):
    for x in (-5.82, -5.4):
        props.lathe((x, 0.05, z - 0.016), (0, 0, 1), [(0, 0.04), (0.004, 0.05), (0.028, 0.05), (0.032, 0.04)], "rubber", 18)
        props.box((x, 0.085, z), (0.05, 0.05, 0.05), "metal")
toolbox(-5.6, 0.946, 4.0, 96)
props.box((-5.66, 0.985, 4.52), (0.2, 0.075, 0.28), "card", (0, 7, 0), 0.002)

EX, EZ = -5.665, -2.0                                                        # extinguisher strapped to a column
props.lathe((EX, 0.5, EZ), (0, 1, 0), [(0, 0.052), (0.008, 0.064), (0.02, 0.068), (0.36, 0.068), (0.40, 0.058), (0.425, 0.036), (0.437, 0.022), (0.46, 0.02)], "casered", 28)
close.lathe((EX, 0.64, EZ), (0, 1, 0), [(0, 0.0693), (0.16, 0.0693)], "paper", 28, (False, False))
for y in (0.6, 0.83):
    close.lathe((EX, y, EZ), (0, 1, 0), [(0, 0.068), (0, 0.0715), (0.018, 0.0715), (0.018, 0.068)], "metal", 28, (False, False))
    props.box((EX - 0.09, y + 0.009, EZ), (0.07, 0.03, 0.04), "metal")
props.box((EX - 0.11, 0.72, EZ), (0.008, 0.42, 0.06), "metal")
close.tube((EX, 0.955, EZ), (EX, 0.99, EZ), 0.018, "brass", 12)
close.box((EX + 0.035, 1.0, EZ), (0.12, 0.012, 0.022), "black", (0, 0, 12), 0.002)
close.box((EX + 0.035, 0.977, EZ), (0.1, 0.01, 0.022), "black", (0, 0, -8), 0.002)
close.lathe((EX + 0.018, 0.972, EZ + 0.012), (0.3, 0, 1), [(0, 0.014), (0.008, 0.014)], "white", 14)
close.wire([(EX, 0.975, EZ + 0.018), (EX + 0.02, 0.965, EZ + 0.075), (EX + 0.03, 0.86, EZ + 0.098), (EX + 0.03, 0.72, EZ + 0.088), (EX + 0.034, 0.62, EZ + 0.084)], 0.008, "black", 7, 3)
close.lathe((EX + 0.034, 0.625, EZ + 0.084), (0.02, -1, 0), [(0, 0.009), (0.05, 0.012), (0.1, 0.022)], "black", 12, (False, True))
close.box((-5.768, 1.32, EZ - 0.05), (0.006, 0.2, 0.15), "casered", bevel=0.001)
anchor("Print_extinguisher", (-5.7635, 1.32, EZ - 0.05), (0.14, 0.19), (0, 90, 0))

# front corners: wooden crates and storage, seen when the door opens
for x, y, z, w, h, d, yaw in ((4.75, 0.0, 5.9, 0.95, 0.7, 0.9, 8), (4.62, 0.7, 5.93, 0.6, 0.45, 0.6, -12)):
    at, t, n = local(x, y, z, yaw), (0, yaw, 0), round(h / 0.15)
    props.box(at(0, h / 2, 0), (w - 0.05, h - 0.03, d - 0.05), "woodlight", t)
    for i in range(n):                                                       # boards on the sides that show
        up = h * (i + 0.5) / n
        props.box(at(0, up, -d / 2 + 0.01), (w, h / n - 0.008, 0.02), "woodlight", t)
        props.box(at(-w / 2 + 0.01, up, 0), (0.02, h / n - 0.008, d), "woodlight", t)
        props.box(at(0, h - 0.008, -d / 2 + d * (i + 0.5) / n), (w, 0.016, d / n - 0.006), "woodlight", t)
    for a in (-1, 1):
        props.box(at(a * (w / 2 - 0.05), h / 2, -d / 2 - 0.009), (0.09, h, 0.018), "wood", t)
        props.box(at(-w / 2 - 0.009, h / 2, a * (d / 2 - 0.05)), (0.018, h, 0.09), "wood", t)
crate(-4.9, 0, 6.1, 0.94, 0.62, 0.72, "green", -6)

# ------------------------------------------------------------------ right wall: awards and photos, in real frames
fx = X - 0.0175


def frame(y, z, w, h, t, color, name, size):
    for dy in (-1, 1):
        props.box((fx, y + dy * (h / 2 - t / 2), z), (0.035, t, w), color, bevel=0.004)
    for dz in (-1, 1):
        props.box((fx, y, z + dz * (w / 2 - t / 2)), (0.035, h - 2 * t + 0.002, t), color, bevel=0.004)
    px = X - 0.012
    props.add([(px, y + a * (h / 2 - t + 0.002), z + b * (w / 2 - t + 0.002)) for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))], [(0, 1, 2, 3)], "paper")
    anchor(name, (px - 0.0025, y, z), size, (0, -90, 0))


for i in range(4):
    frame(1.6 + (0.38 if i < 2 else -0.38), -4.2 + (0.52 if i % 2 else -0.52), 1.0, 0.68, 0.032, "wood", f"Award_{i}", (0.9, 0.58))
for i in range(8):
    frame(1.65 + (-0.4 if i % 2 else 0.4), 0.1 + (i // 2 - 1.5) * 1.02, 0.98, 0.75, 0.022, "black", f"Photo_{i}", (0.88, 0.66))


# ------------------------------------------------------------------ to objects; faces no camera can see leave the light map
def to_object(name, part):
    part.bm.normal_update()
    me = bpy.data.meshes.new(name)
    part.bm.to_mesh(me)
    for n in order:
        me.materials.append(mats[n])
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.radians(50)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def only(*objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


named = [("Hangar", shell), ("_steel", steel), ("_props", props), ("_close", close), ("_roof", roof), ("Floor", floor), ("Fan", fan), *doors.items()]
objs = {name: to_object(name, part) for name, part in named}
only(*[objs[n] for n in ("Hangar", "_steel", "_props", "_close", "_roof")])
bpy.ops.object.join()
hangar = objs["Hangar"]

# The home-made props make way for the scanned ones of props.py.
scans.strip(hangar)
late[:] = scans.keep_late(late)

# The high windows are open glass: their outer skin goes, so the low sun comes in.
b = bmesh.new()
b.from_mesh(hangar.data)
for s, y, z, w, h in windows:
    def skin():
        return [f for f in b.faces if s * f.calc_center_median().x > X - 0.03 and abs(f.normal.x) > 0.9]
    for co, no in ((P(0, y - h / 2, 0), (0, 0, 1)), (P(0, y + h / 2, 0), (0, 0, 1)), (P(0, 0, z - w / 2), (0, 1, 0)), (P(0, 0, z + w / 2), (0, 1, 0))):
        fs = skin()
        bmesh.ops.bisect_plane(b, geom=list({e for f in fs for e in f.edges}) + fs + list({v for f in fs for v in f.verts}), plane_co=co, plane_no=no)
    cut = [f for f in skin() if (c := back(f.calc_center_median())) and y - h / 2 < c[1] < y + h / 2 and z - w / 2 < c[2] < z + w / 2]
    bmesh.ops.delete(b, geom=cut, context="FACES")
b.to_mesh(hangar.data)
b.free()

# Cameras: everywhere the tour can go, plus the mirrored view that the floor reflects.
eyes = [P(x, y, z) for x in (-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4) for y in (0.5, 1.3, 2.2, 3.35) for z in (-5.9, -4.2, -2.4, -0.6, 1.2, 3.0, 4.8, 6.5)]
below = [P(x, -1.5, z) for x in (-4, -1.4, 1.4, 4) for z in (-4.5, -1.5, 1.5, 4.5)]
me = hangar.data
tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
gone = []
for p in me.polygons:
    n, c = p.normal, p.center
    corners = [me.vertices[i].co for i in p.vertices]
    spots = [c] + [c.lerp(v, k) for k in (0.9, 0.6, 0.3) for v in corners]
    spots += [c.lerp((a + b) / 2, 0.9) for a, b in zip(corners, corners[1:] + corners[:1])]
    if p.area > 0.05:                             # a big face can be covered at every regular spot and still show
        spots += [c.lerp(v, random.random()).lerp(random.choice(corners), random.random() * 0.5) for v in corners for _ in range(12)]
    seen = False
    for views in (eyes, below):
        for s in spots:
            o = s + n * 0.0008
            for e in views:
                d = e - o
                if d.dot(n) <= 0.001:
                    continue
                L = d.length
                if tree.ray_cast(o, d / L, L)[0] is None:
                    seen = True
                    break
            if seen:
                break
        if seen:
            break
    if not seen:
        gone.append(p.index)
print("CULLED", len(gone), "of", len(me.polygons), "faces")
# Split by hand: Blender's own "separate" also takes faces whose corners all happen to be selected.
gone = set(gone)
hidden = bpy.data.objects.new("_hidden", me.copy())
scene.collection.objects.link(hidden)                    # still blocks light, but is neither baked nor exported
for o, keep in ((hangar, False), (hidden, True)):
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.delete(b, geom=[f for f in b.faces if (f.index in gone) != keep], context="FACES")
    b.to_mesh(o.data)
    b.free()

baked = [hangar, objs["Floor"], objs["Fan"], objs["Door_L"], objs["Door_R"]]


# ------------------------------------------------------------------ light map layout
def pack(size, gap=2):
    """Lays every island on a square of size x size texels, as large as will fit.

    Every island is a plain rectangle, so a skyline packer with quarter turns beats the built-in one.
    The islands can be told apart by their u: Part.face() puts them 50 apart."""
    isles = {}
    for o in baked:
        for d in o.data.uv_layers["Light"].data:
            isles.setdefault(round(d.uv.x / 50), []).append(d)
    boxes = []
    for ds in isles.values():
        pts = [d.uv.copy() for d in ds]
        lo, hi = [min(p[k] for p in pts) for k in (0, 1)], [max(p[k] for p in pts) for k in (0, 1)]
        boxes.append((ds, pts, lo, (hi[0] - lo[0], hi[1] - lo[1])))

    def place(s):
        todo = []
        for i, (_, _, _, (w, h)) in enumerate(boxes):
            turn = h > w
            a, b = (h, w) if turn else (w, h)
            todo.append((math.ceil(b * s) + 1 + gap, math.ceil(a * s) + 1 + gap, i, turn))
        todo.sort(reverse=True)
        line, spot = [(0, 0, size)], {}                  # skyline: x, y, width
        for h, w, i, turn in todo:
            best = None
            for spin_it in ((False, True) if h * 1.5 > w or w > size else (False,)):
                bw, bh = (h, w) if spin_it else (w, h)
                for k, (x, _, _) in enumerate(line):
                    if x + bw > size:
                        break
                    y, j, left = 0, k, bw
                    while left > 0:
                        y = max(y, line[j][1])
                        left -= line[j][2]
                        j += 1
                    if y + bh <= size and (best is None or (y + bh, x) < best[:2]):
                        best = (y + bh, x, y, bw, bh, turn != spin_it)
            if best is None:
                return None
            top, x, y, bw, bh, turned = best
            spot[i] = (x, y, turned)
            new = []
            for lx, ly, lw in line:
                if lx + lw <= x or lx >= x + bw:
                    new.append((lx, ly, lw))
                    continue
                if lx < x:
                    new.append((lx, ly, x - lx))
                if lx + lw > x + bw:
                    new.append((x + bw, ly, lx + lw - x - bw))
            new.append((x, top, bw))
            new.sort()
            line = [new[0]]
            for seg in new[1:]:
                if seg[1] == line[-1][1]:
                    line[-1] = (line[-1][0], seg[1], line[-1][2] + seg[2])
                else:
                    line.append(seg)
        return spot

    lo, hi, best = 5.0, 120.0, None
    for _ in range(11):
        mid = (lo + hi) / 2
        got = place(mid)
        if got:
            lo, best = mid, (mid, got)
        else:
            hi = mid
    s, spot = best
    for i, (ds, pts, low, (w, _)) in enumerate(boxes):
        x, y, turned = spot[i]
        for d, p in zip(ds, pts):
            a, b = (p[0] - low[0]) * s, (p[1] - low[1]) * s
            if turned:
                a, b = b, w * s - a
            d.uv = ((x + a + 1 + gap / 2 - 0.5) / size, (y + b + 1 + gap / 2 - 0.5) / size)
    print(f"ATLAS {len(boxes)} islands, {s:.1f} texels per metre at density 1")


pack(SIZE)
used = 0.0
for o in baked:
    uv = o.data.uv_layers["Light"].data
    for p in o.data.polygons:
        q = [uv[i].uv for i in p.loop_indices]
        used += abs(sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))) / 2
f = objs["Floor"].data
print(f"ATLAS used {used:.0%}, floor {math.sqrt(sum(0.5 * abs((f.uv_layers[0].data[i].uv - f.uv_layers[0].data[0].uv).cross(f.uv_layers[0].data[i + 1].uv - f.uv_layers[0].data[0].uv)) for i in (1, 2)) / (12 * 13.5)) * SIZE:.0f} texels per metre")
glow_obj = to_object("Glow", glow)
glow_obj.data.uv_layers.remove(glow_obj.data.uv_layers[0])          # evenly bright: needs no light map
for o in baked + [glow_obj]:
    print("MESH", o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris")

# ------------------------------------------------------------------ light
glow_mat = bpy.data.materials.new("Glow")
glow_mat.use_nodes = True
glow_obj.data.materials.clear()
glow_obj.data.materials.append(glow_mat)
glow_obj.hide_render = True


def area_light(name, at, aim, size, power, color):
    d = bpy.data.lights.new(name, "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", size[0], size[1], power, color
    o = bpy.data.objects.new(name, d)
    o.location = P(*at)
    o.rotation_euler = P(*aim).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)


# Late afternoon: warm-cold contrast. Must agree with the sun in Scene.jsx.
SUN_ELEV, SUN_AZ = 22.0, 28.0                            # degrees above the horizon; from +x towards +z (the door)
DUSK, WARM = (0.66, 0.72, 1.0), (1.0, 0.84, 0.66)
for s, y, z, w, h in windows:                            # the cool sky through the high windows
    area_light("Window", (s * (X - 0.09), y, z), (-s, -0.45, 0), (w, h), 22, DUSK)
for x, y, z in lamps:
    area_light("Lamp", (x, y, z), (0, -1, 0), (0.28, 0.28), 20, WARM)
for z in BAYS:                                           # soft fill from the pale roof, a little cold
    area_light("Fill", (0, 4.6, z), (0, -1, 0), (4.5, 3), 5, (0.76, 0.83, 1.0))
area_light("Stage", (0, 3.6, 0), (0, -1, 0), (1.2, 1.2), 18, (1, 0.86, 0.7))     # pool of light on the aircraft

e, a = math.radians(SUN_ELEV), math.radians(SUN_AZ)
to_sun = P(math.cos(e) * math.cos(a), math.sin(e), math.cos(e) * math.sin(a))
world = bpy.data.worlds.new("World")
world.use_nodes = True
wt = world.node_tree
sky_tex = wt.nodes.new("ShaderNodeTexSky")
sky_tex.sky_type, sky_tex.sun_disc = "NISHITA", False
sky_tex.sun_elevation, sky_tex.sun_rotation = e, math.atan2(to_sun.y, to_sun.x) - math.pi / 2
sky_tex.air_density, sky_tex.dust_density, sky_tex.ozone_density = 1.0, 3.0, 1.0
wt.links.new(sky_tex.outputs[0], wt.nodes["Background"].inputs[0])
sky = wt.nodes["Background"].inputs
sky[1].default_value = 0.06
scene.world = world
sun = bpy.data.lights.new("Sun", "SUN")
sun.energy, sun.angle, sun.color = 4.2, math.radians(0.8), (1.0, 0.56, 0.28)
sun_obj = bpy.data.objects.new("Sun", sun)
sun_obj.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(sun_obj)
print("SUN to the sun (three.js)", tuple(round(v, 3) for v in back(to_sun)))
ground = Part(1)
ground.add([(-30, -0.02, 60), (30, -0.02, 60), (30, -0.02, FRONT), (-30, -0.02, FRONT)], [(0, 1, 2, 3)], "grey")
to_object("_ground", ground)

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA", "ONEAPI"):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            scene.cycles.device = "GPU"
            print("DEVICE", kind)
            break
    except TypeError:
        pass
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = False
scene.cycles.sample_clamp_indirect = 6
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 6
scene.render.bake.margin = 0                             # empty texels stay recognisable, see spread()
scene.render.bake.use_pass_color = False
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
scene.collection.objects.link(cam)
scene.camera = cam

# ------------------------------------------------------------------ scanned props: lighter, their colour in one picture
scans.add()
scans.decimate()
color = scans.bake_color(os.path.join(OUT, "props-color.png"), SIZE)
scans.desk_lamp()
props_obj = scans.join(color)


def spread(rgb):
    """Fills texels that saw no light (gaps, and spots inside other objects) from their neighbours.

    Texels on the rim of such a spot are partly dark themselves, so they are replaced too.
    This is what keeps dark slivers and light leaks off the edges of things."""
    ok = rgb.max(axis=2) > 0.006
    rim = ok.copy()
    for ax in (0, 1):
        for step in (1, -1):
            rim &= np.roll(ok, step, axis=ax)
    # Only bite into an island where something covers it, never at its plain outer edge.
    local_mean = np.zeros_like(rgb)
    weight = np.zeros(ok.shape + (1,), np.float32)
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2):
            g = np.roll(rim, (dy, dx), (0, 1)).astype(np.float32)[..., None]
            local_mean += np.roll(rgb, (dy, dx), (0, 1)) * g
            weight += g
    local_mean /= np.maximum(weight, 1)
    edge = ok & ~rim & (weight[..., 0] > 0)
    dark = edge & (rgb.max(axis=2) < 0.6 * local_mean.max(axis=2))
    rgb = np.where(dark[..., None], local_mean, rgb)
    levels = [(rgb * ok[..., None], ok.astype(np.float32)[..., None])]
    while levels[-1][0].shape[0] > 1:
        c, a = levels[-1]
        n = c.shape[0] // 2
        s = c.reshape(n, 2, n, 2, 3).sum(axis=(1, 3))
        k = a.reshape(n, 2, n, 2, 1).sum(axis=(1, 3))
        levels.append((s / np.maximum(k, 1), (k > 0).astype(np.float32)))
    out = levels[-1][0]
    for c, a in reversed(levels[:-1]):
        out = c * a + out.repeat(2, axis=0).repeat(2, axis=1) * (1 - a)
    return out, ok


def grow(rgb, ok, steps=8):
    """Extends every island outwards by whole texels, so filtering never mixes in a stranger."""
    rgb, ok = rgb.copy(), ok.copy()
    for _ in range(steps):
        total, count = np.zeros_like(rgb), np.zeros(ok.shape + (1,), np.float32)
        for shift in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            g = np.roll(ok, shift, (0, 1)).astype(np.float32)[..., None]
            total += np.roll(rgb, shift, (0, 1)) * g
            count += g
        new = ~ok & (count[..., 0] > 0)
        rgb = np.where(new[..., None], total / np.maximum(count, 1), rgb)
        ok |= new
    return rgb


def pixels(img):
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)


def denoise(path):
    scene.use_nodes = True
    t = scene.node_tree
    t.nodes.clear()
    i, d, c = t.nodes.new("CompositorNodeImage"), t.nodes.new("CompositorNodeDenoise"), t.nodes.new("CompositorNodeComposite")
    i.image = bpy.data.images.load(path, check_existing=False)
    d.use_hdr = True
    t.links.new(i.outputs[0], d.inputs[0])
    t.links.new(d.outputs[0], c.inputs[0])
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    scene.render.filepath = path
    keep, scene.cycles.samples = scene.cycles.samples, 1
    bpy.ops.render.render(write_still=True)
    scene.cycles.samples = keep
    scene.use_nodes = False


def bake(name):
    img = bpy.data.images.new(name, SIZE, SIZE, float_buffer=True, alpha=False)
    for m in mats.values():
        n = m.node_tree.nodes.get("Bake") or m.node_tree.nodes.new("ShaderNodeTexImage")
        n.name, n.image = "Bake", img
        m.node_tree.nodes.active = n
    only(*baked)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
    px = pixels(img)
    filled, ok = spread(px[..., :3])
    px[..., :3] = np.where(ok[..., None], filled, grow(filled * ok[..., None], ok))
    empty = px[..., :3].max(axis=2) <= 0.0001
    px[empty, :3] = filled[empty]
    img.pixels.foreach_set(px.ravel())
    path = os.path.join(OUT, f"{name}.exr")
    img.filepath_raw, img.file_format = path, "OPEN_EXR"
    img.save()
    denoise(path)
    print("BAKED", name)


RANGE = 2.5                                              # as in encode_light.py and light.js


def bake_props(attribute):
    """The props keep their light on their vertices: stored = light / RANGE, the bulb glowing."""
    me = props_obj.data
    me.color_attributes.active_color = me.color_attributes[attribute]
    only(props_obj)
    scene.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
    scene.render.bake.target = "IMAGE_TEXTURES"
    col = me.color_attributes[attribute].data
    lit = np.empty(len(col) * 4, np.float32)
    col.foreach_get("color", lit)
    lit = np.clip(lit.reshape(-1, 4) / RANGE, 0, 1)
    lit[:, 3] = 1
    for p in me.polygons:
        if p.material_index == 1:                        # the desk lamp bulb
            for v in p.vertices:
                lit[v, :3] = (1.0, 0.86, 0.62)
    col.foreach_set("color", lit.ravel())
    print("BAKED props", attribute, "median", np.median(lit[:, :3]).round(3))


bake("light-shut")
bake_props("Shut")
for n, s in (("Door_L", -1), ("Door_R", 1)):
    objs[n].location.x = s * DOOR_W / 2
bpy.context.view_layer.update()
bake("light-open")
bake_props("Open")
for n in doors:
    objs[n].location.x = 0
bpy.context.view_layer.update()


# ------------------------------------------------------------------ night: the same room after dark
# The sun is gone; a thin moon comes in cold through the high windows and the door, the pendant lamps
# and the pool over the aircraft carry the room, and each workstation screen throws a little blue on the
# desk. Must agree with the night lights in Scene.jsx and Aircraft.jsx.
MOON_ELEV, MOON_AZ = 30.0, 118.0                         # from -x, a little towards the door
MOON, LAMP_NIGHT = (0.60, 0.70, 1.0), (1.0, 0.80, 0.58)


def night_rig():
    for o in list(scene.objects):
        if o.type != "LIGHT":
            continue
        kind, d = o.name.split(".")[0], o.data
        if kind == "Window":
            d.energy, d.color = 2.0, (0.55, 0.65, 1.0)
        elif kind == "Lamp":
            d.energy = 0                                 # the pendants become spots below: high-bay reflectors throw down
        elif kind == "Fill":
            d.energy, d.color = 0.1, (0.74, 0.78, 0.92)
        elif kind == "Stage":
            d.energy = 0
        elif kind == "DeskLamp":
            d.energy = 120
        elif kind == "Sun":
            e, a = math.radians(MOON_ELEV), math.radians(MOON_AZ)
            to_moon = P(math.cos(e) * math.cos(a), math.sin(e), math.cos(e) * math.sin(a))
            d.energy, d.color, d.angle = 0.3, MOON, math.radians(0.6)
            o.rotation_euler = (-to_moon).to_track_quat("-Z", "Y").to_euler()
            print("MOON to the moon (three.js)", tuple(round(v, 3) for v in back(to_moon)))
    def spot(name, at, power, cone, color=LAMP_NIGHT, aim=(0, -1, 0)):
        d = bpy.data.lights.new(name, "SPOT")
        d.energy, d.color, d.spot_size, d.spot_blend, d.shadow_soft_size = power, color, math.radians(cone), 0.7, 0.12
        o = bpy.data.objects.new(name, d)
        o.location = P(*at)
        o.rotation_euler = P(*aim).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    for x, y, z in lamps:                                # the pendants: pools on the floor, the walls fall away
        spot("Bay", (x, y - 0.02, z), 80, 72)
    spot("Bay", (0, 3.6, 0), 70, 56, (1.0, 0.84, 0.64))  # the pool over the aircraft
    spot("Bay", (-4.9, 3.5, 0), 48, 70)                  # over the control desk
    spot("Bay", (0.0, 3.5, -5.4), 42, 75)                # over the workbench and the pegboard
    for name, z, x, yaw in scans.SCREENS:                # the screens' own light on the desk and the wall
        f = (math.sin(math.radians(yaw)), 0.0, math.cos(math.radians(yaw)))
        area_light("Screen", (x + f[0] * 0.04, 1.27, z + f[2] * 0.04), (f[0], -0.25, f[2]), (0.5, 0.29), 3.2, (0.62, 0.78, 1.0))
    for l in wt.links:
        if l.to_node.name == "Background":
            wt.links.remove(l)
    sky[0].default_value, sky[1].default_value = (0.010, 0.016, 0.036, 1.0), 1.0


night_rig()
bake("light-night")
bake_props("Night")
for n, s in (("Door_L", -1), ("Door_R", 1)):
    objs[n].location.x = s * DOOR_W / 2
bpy.context.view_layer.update()
bake("light-night-open")
for n in doors:
    objs[n].location.x = 0
bpy.context.view_layer.update()

# props.glb: the door-shut light as COLOR_0, the door-open light as the custom attribute _OPEN
me = props_obj.data
openl = me.attributes.new("_open", "FLOAT_VECTOR", "POINT")
src = np.empty(len(me.vertices) * 4, np.float32)
me.color_attributes["Open"].data.foreach_get("color", src)
openl.data.foreach_set("vector", src.reshape(-1, 4)[:, :3].ravel())
me.color_attributes.remove(me.color_attributes["Open"])
nightl = me.attributes.new("_night", "FLOAT_VECTOR", "POINT")          # optimize.mjs packs it into the two spare alphas
me.color_attributes["Night"].data.foreach_get("color", src)
nightl.data.foreach_set("vector", src.reshape(-1, 4)[:, :3].ravel())
me.color_attributes.remove(me.color_attributes["Night"])
me.color_attributes.active_color = me.color_attributes["Shut"]
bpy.ops.object.select_all(action="DESELECT")
props_obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "props.raw.glb"), use_selection=True, export_yup=True, export_normals=False,
                          export_materials="NONE", export_colors=True, export_attributes=True)
print("EXPORTED props")

# ------------------------------------------------------------------ bolts and keys: lit like the spot they sit on
me = hangar.data
me.calc_loop_triangles()
tris = [tuple(t.vertices) for t in me.loop_triangles]
tree = BVHTree.FromPolygons([v.co for v in me.vertices], tris)
small = bmesh.new()
uvl, look = small.loops.layers.uv.new("Light"), small.faces.layers.int.new("look")
shade = small.faces.layers.float.new("shade")
for verts, sides, top, color, probe in late:
    hit, _, i, _ = tree.find_nearest(probe)
    t = me.loop_triangles[i]
    a, b, c = (me.vertices[v].co for v in t.vertices)
    ua, ub, uc = (me.uv_layers["Light"].data[k].uv.to_3d() for k in t.loops)
    spot = barycentric_transform(hit, a, b, c, ua, ub, uc).to_2d()
    vs = [small.verts.new(v) for v in verts]
    for f, dim in [(s, 0.62) for s in sides] + [(top, 1.0)]:
        nf = small.faces.new([vs[k] for k in f])
        nf.material_index, nf[look], nf[shade] = order.index(color), 0, dim
        for loop in nf.loops:
            loop[uvl].uv = spot
sm = bpy.data.meshes.new("_late")
small.to_mesh(sm)
for n in order:
    sm.materials.append(mats[n])
late_obj = bpy.data.objects.new("_late", sm)
scene.collection.objects.link(late_obj)
print("MESH bolts and keys", sum(len(p.vertices) - 2 for p in sm.polygons), "tris")

# the fan turns around its own centre
objs["Fan"].data.transform(Matrix.Translation(-P(*FAN)))
objs["Fan"].location = P(*FAN)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "hangar.blend"), compress=True)

# ------------------------------------------------------------------ export: one material, colours on the vertices
plain = bpy.data.materials.new("Baked")
plain.use_nodes = True
for o in baked + [late_obj]:
    looks = o.data.attributes["look"].data
    dims = o.data.attributes.get("shade")
    col = o.data.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    for p in o.data.polygons:
        k = dims.data[p.index].value if dims else 1
        c = (*[v * k for v in linear(COLORS[order[p.material_index]][0])], looks[p.index].value / 16)
        for i in p.loop_indices:
            col.data[i].color = c
    o.data.color_attributes.active_color = col
    o.data.materials.clear()
    o.data.materials.append(plain)
only(hangar, late_obj)
bpy.ops.object.join()
bpy.ops.object.select_all(action="DESELECT")
glow_obj.hide_render = False
for o in scene.objects:
    if o in baked or o is glow_obj or o.type == "EMPTY":
        o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "hangar.raw.glb"), use_selection=True, export_yup=True, export_normals=False,
                          export_extras=True, export_colors=True)
print("EXPORTED")
