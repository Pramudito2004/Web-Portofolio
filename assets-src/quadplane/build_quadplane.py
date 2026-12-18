"""Models the Bengawan UV style quadplane tiltrotor. paint_quadplane.py then paints and exports it.

Use build.sh to run the whole chain. On its own:
  blender -b --factory-startup --python assets-src/quadplane/build_quadplane.py -- <out.blend>

Units are metres. Helper coordinates are (f, s, u): forward, side (+ = pilot's left), up.
They map to Blender as (s, -f, u), so the nose points at +Z in glTF / three.js.

Moving parts keep their own pivots:
  Tilt_L / Tilt_R      rotate X: 0 = hover, +90 deg = cruise (rotors face forward)
  Rotor_FL/FR/RL/RR    propeller, nut and motor bell; spin around local up axis (Y in three.js)
  Aileron_*, Ruddervator_*  hinge along their own local X axis
Empties Light_L, Light_R and Strobe mark where the lamps are.

Every surface gets two UV maps: "metric" in metres (weave, windings and other patterns
follow it) and "atlas", packed into one texture for the web.
"""
import itertools
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

# ---------------------------------------------------------------- dimensions
BOOM_S = 0.34          # boom distance from centreline
BOOM_U = 0.024
BOOM_R = 0.011
TILT_F = 0.30          # front tilt pivot
REAR_F = -0.50         # rear motor, just behind the wing
TAIL_F = -1.16         # quarter chord of the tail
PROP_R = 0.20
HALF_SPAN = 1.18
DIHEDRAL = math.radians(2.2)
TAIL_APEX_U = 0.335
GROUND = -0.247        # soles of the landing legs

MATERIALS = ["White", "Film", "Print", "Carbon", "Rubber", "Plastic", "Black", "Steel", "Screw",
             "Copper", "Winding", "Tape", "Label", "WireBlack", "WireRed", "WireBlue", "Brass",
             "LensRed", "LensGreen", "LensClear"]
M = {name: i for i, name in enumerate(MATERIALS)}


def V(f, s, u):
    return Vector((s, -f, u))


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
for name in MATERIALS:
    bpy.data.materials.new(name)
root = bpy.data.objects.new("Quadplane", None)
scene.collection.objects.link(root)
island = itertools.count(1)


# ---------------------------------------------------------------- mesh helpers
def new_mesh():
    bm = bmesh.new()
    bm.loops.layers.uv.new("atlas")
    bm.loops.layers.uv.new("metric")
    return bm


def lay(bm, face, uvs, dens, isl):
    """Writes both UV maps. Each island sits far from the others, so it stays separate when packed."""
    atlas, metric = bm.loops.layers.uv["atlas"], bm.loops.layers.uv["metric"]
    for loop, (x, y) in zip(face.loops, uvs):
        loop[metric].uv = (x, y)
        loop[atlas].uv = (x * dens + isl * 10.0, y * dens)


def add_object(name, bm, pivot=Vector(), parent=None, smooth=38, basis=None):
    """Turns a bmesh in aircraft space into an object whose origin is the pivot."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for e in bm.edges:              # explicit creases, so they survive joining for the bake
        e.smooth = e.is_manifold and e.calc_face_angle(0) < math.radians(smooth)
    frame = Matrix.Translation(pivot) @ (basis.to_4x4() if basis else Matrix())
    bm.transform(frame.inverted())
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in MATERIALS:
        me.materials.append(bpy.data.materials[m])
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.pi
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    ob.parent = parent or root
    parent_world = parent.matrix_world if parent else Matrix()
    ob.matrix_local = parent_world.inverted() @ frame
    bpy.context.view_layer.update()
    return ob


def mark(name, p):
    ob = bpy.data.objects.new(name, None)
    ob.location = p
    ob.parent = root
    scene.collection.objects.link(ob)


def cap(bm, vs, ps, mat, dens):
    """Flat end face, unwrapped around its own centre."""
    c = sum(ps, Vector()) / len(ps)
    n = Vector()
    for a, b in zip(ps, ps[1:] + ps[:1]):
        n += (a - c).cross(b - c)
    if n.length < 1e-12:
        return
    n.normalize()
    x = (Vector((0, 0, 1)).cross(n) if abs(n.z) < 0.9 else Vector((0, 1, 0)).cross(n)).normalized()
    y = n.cross(x)
    f = bm.faces.new(vs)
    f.material_index = mat
    lay(bm, f, [((p - c).dot(x), (p - c).dot(y)) for p in ps], dens, next(island))


def loft(bm, rings, mat="White", caps=(True, True), dens=1.0, cap_mat=None, cap_dens=None):
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    isl, m = next(island), M[mat]
    along, across = [0.0], []
    for a, b in zip(rings, rings[1:]):
        along.append(along[-1] + sum((p - q).length for p, q in zip(a, b)) / n)
    for r in rings:
        cum = [0.0]
        for j in range(n):
            cum.append(cum[-1] + (r[(j + 1) % n] - r[j]).length)
        across.append([c - cum[-1] / 2 for c in cum])
    for i in range(len(vs) - 1):
        for j in range(n):
            k = (j + 1) % n
            f = bm.faces.new((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]))
            f.material_index = m
            lay(bm, f, [(across[i][j], along[i]), (across[i][j + 1], along[i]),
                        (across[i + 1][j + 1], along[i + 1]), (across[i + 1][j], along[i + 1])], dens, isl)
    for end, i in ((0, 0), (1, -1)):
        if caps[end]:
            cap(bm, vs[i], rings[i], M[cap_mat or mat], cap_dens or dens)


def ring(p, q, r, seg, turn=0.0):
    return [p + q @ Vector((r * math.cos(t), r * math.sin(t), 0))
            for t in (2 * math.pi * i / seg + turn for i in range(seg))]


def lathe(bm, base, axis, profile, seg=16, mat="Black", dens=2.0, caps=(True, True), cap_mat=None, turn=0.0):
    """Turned part: profile is a list of (distance along axis, radius)."""
    q = axis.normalized().to_track_quat("Z", "Y")
    loft(bm, [ring(base + axis.normalized() * z, q, r, seg, turn) for z, r in profile], mat, caps, dens, cap_mat)


def tube(bm, a, b, r0, r1=None, seg=12, mat="Black", bevel=0.0, dens=2.0, caps=(True, True), cap_mat=None):
    r1 = r0 if r1 is None else r1
    L = (b - a).length
    prof = [(0, r0), (L, r1)]
    if bevel:
        prof = [(0, r0 - bevel), (bevel, r0), (L - bevel, r1), (L, r1 - bevel)]
    lathe(bm, a, b - a, prof, seg, mat, dens, caps, cap_mat)


def wire(bm, pts, r, seg=5, mat="WireBlack", steps=3, dens=1.5):
    """Bent cable through the given points."""
    path = []
    for i in range(len(pts) - 1):
        p0, p1 = pts[max(i - 1, 0)], pts[i]
        p2, p3 = pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(steps):
            t = k / steps
            path.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2
                               + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
    path.append(pts[-1])
    q = (path[1] - path[0]).to_track_quat("Z", "Y")
    rings = []
    for i, p in enumerate(path):
        d = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        q = (q @ Vector((0, 0, 1))).rotation_difference(d) @ q
        rings.append(ring(p, q, r, seg))
    loft(bm, rings, mat, dens=dens)


def box(bm, centre, size, mat="Print", bevel=0.002, dens=2.0, rot=None):
    """Box with size (f, s, u) and bevelled edges. rot: optional 3x3 applied around the centre."""
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1)
    tmp.transform(Matrix.Diagonal((size[1], size[0], size[2], 1)))
    if bevel:
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=bevel, segments=1, affect="EDGES")
    tmp.normal_update()
    rot = rot or Matrix.Identity(3)
    vs = {v: bm.verts.new(rot @ v.co + centre) for v in tmp.verts}
    isl = {}
    for f in tmp.faces:
        n = f.normal
        ax = max(range(3), key=lambda a: (round(abs(n[a]), 3), -a))
        side = isl.setdefault((ax, n[ax] > 0), next(island))
        nf = bm.faces.new([vs[v] for v in f.verts])
        nf.material_index = M[mat]
        x, y = [(1, 2), (0, 2), (0, 1)][ax]
        lay(bm, nf, [(v.co[x], v.co[y]) for v in f.verts], dens, side)
    tmp.free()


def plate(bm, outline, n, thick, mat="Print", chamfer=0.0006, dens=2.0):
    """Flat plate cut to an outline (points on its middle plane), n = its normal."""
    n = n.normalized()
    c = sum(outline, Vector()) / len(outline)
    small = [p + (c - p).normalized() * chamfer for p in outline]
    h = thick / 2
    loft(bm, [[p - n * h for p in small], [p - n * (h - chamfer) for p in outline],
              [p + n * (h - chamfer) for p in outline], [p + n * h for p in small]], mat, dens=dens)


def screw(bm, p, n, r=0.0025, mat="Screw", sink=0.001, seg=8):
    """Cap screw; its hex socket is painted on."""
    n = n.normalized()
    tube(bm, p - n * sink, p + n * r * 0.75, r, r * 0.9, seg, mat, dens=4.0, caps=(False, True))


def foil(a, b, n, thick=0.12, camber=0.025):
    """Closed airfoil outline between chord fractions a and b. x=0 is the leading edge."""
    def yt(x):
        return 5 * thick * (0.2969 * math.sqrt(max(x, 0)) - 0.126 * x - 0.3516 * x**2
                            + 0.2843 * x**3 - 0.1036 * x**4)

    def yc(x):
        p = 0.4
        return camber / p**2 * (2 * p * x - x * x) if x < p else \
            camber / (1 - p)**2 * ((1 - 2 * p) + 2 * p * x - x * x)
    xs = [a + (b - a) * (1 - math.cos(math.pi * i / (n - 1))) / 2 for i in range(n)]
    up = [(x, yc(x) + yt(x)) for x in reversed(xs)]
    lo = [(x, yc(x) - yt(x)) for x in xs]
    return up + lo


# ---------------------------------------------------------------- fuselage
FUS = [  # f, half width, half height, centre height
    (0.725, 0.004, 0.004, -0.010), (0.718, 0.026, 0.027, -0.010), (0.700, 0.046, 0.048, -0.009),
    (0.668, 0.064, 0.067, -0.007), (0.620, 0.078, 0.082, -0.005), (0.550, 0.089, 0.094, -0.002),
    (0.450, 0.095, 0.101, 0.000), (0.200, 0.097, 0.103, 0.000), (-0.050, 0.097, 0.103, 0.000),
    (-0.220, 0.095, 0.101, 0.002), (-0.350, 0.087, 0.093, 0.007), (-0.440, 0.073, 0.079, 0.013),
    (-0.490, 0.056, 0.061, 0.017), (-0.512, 0.037, 0.041, 0.019), (-0.520, 0.008, 0.010, 0.020),
]


def smooth_stations(rows, sub):
    """Catmull-Rom through the control stations, so the silhouette has no corners."""
    out = []
    for i in range(len(rows) - 1):
        p0, p1 = rows[max(i - 1, 0)], rows[i]
        p2, p3 = rows[i + 1], rows[min(i + 2, len(rows) - 1)]
        for k in range(sub):
            t = k / sub
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2
                                    + (3 * b - a - 3 * c + d) * t**3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [rows[-1]]


FUS = [(f, w * 0.86, h * 0.77, c * 0.8) for f, w, h, c in smooth_stations(FUS, 2)]


def superellipse(hw, hh, n=36, e=2.5):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n - math.pi / 2          # the unwrapping seam runs along the belly
        c, s = math.cos(t), math.sin(t)
        pts.append((hw * math.copysign(abs(c) ** (2 / e), c), hh * math.copysign(abs(s) ** (2 / e), s)))
    return pts


def fus_at(f):
    for (f0, w0, h0, c0), (f1, w1, h1, c1) in zip(FUS, FUS[1:]):
        if f1 <= f <= f0:
            t = (f0 - f) / (f0 - f1)
            return w0 + (w1 - w0) * t, h0 + (h1 - h0) * t, c0 + (c1 - c0) * t
    raise ValueError(f)


def fus_top(f, s, way=1):
    w, h, c = fus_at(f)
    return c + way * h * (1 - min(abs(s) / w, 1) ** 2.5) ** (1 / 2.5)


bm = new_mesh()
loft(bm, [[V(f, s, c + u) for s, u in superellipse(w, h)] for f, w, h, c in FUS], "White")
add_object("Fuselage", bm, smooth=60)


# ---------------------------------------------------------------- wing
CHORD = [(0.0, 0.345, 0.135), (0.10, 0.345, 0.135), (0.64, 0.292, 0.098), (1.00, 0.262, 0.074),
         (1.09, 0.250, 0.066)]
for _k in range(1, 8):      # rounded tip
    _a = math.pi / 2 * _k / 7
    CHORD.append((1.09 + (HALF_SPAN - 1.09) * math.sin(_a), 0.250 * (0.42 + 0.58 * math.cos(_a)),
                  0.066 - 0.080 * (1 - math.cos(_a))))
WING_U = 0.074
HINGE = 0.74
AIL = (0.64, 1.00)
NF = 14


def wing_at(s):
    s = abs(s)
    for (s0, c0, l0), (s1, c1, l1) in zip(CHORD, CHORD[1:]):
        if s0 <= s <= s1:
            t = (s - s0) / (s1 - s0)
            return c0 + (c1 - c0) * t, l0 + (l1 - l0) * t, WING_U + max(s - 0.10, 0) * math.tan(DIHEDRAL)
    raise ValueError(s)


def wing_ring(s, a, b, n):
    c, le, u = wing_at(s)
    return [V(le - x * c, s, u + y * c) for x, y in foil(a, b, n)]


def wing_skin(f, s, way=1):
    """Height of the upper (way 1) or lower (way -1) wing surface, None outside the wing."""
    c, le, u = wing_at(s)
    x = (le - f) / c
    if not 0 <= x <= 1:
        return None
    pts = foil(0, 1, 24)
    pts = pts[:24][::-1] if way > 0 else pts[24:]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x0 <= x <= x1:
            return u + c * (y0 + (y1 - y0) * ((x - x0) / (x1 - x0)))
    return u


def deck(f, s):
    top = wing_skin(f, s)
    return fus_top(f, s) if top is None else max(fus_top(f, s), top)


def under(s, x, off=0.0):
    """Point below the wing: span s, chord fraction x, distance from the skin."""
    c, le, _ = wing_at(s)
    f = le - x * c
    return V(f, s, wing_skin(f, s, -1) - off)


bm = new_mesh()
tips = [s for s, _, _ in CHORD if s >= AIL[1]]
for sg in (1, -1):
    loft(bm, [wing_ring(sg * s, 0, 1, NF) for s in (0, 0.10, 0.36, AIL[0])], caps=(False, True), cap_dens=0.4)
    loft(bm, [wing_ring(sg * s, 0, HINGE, NF) for s in (AIL[0], 0.82, AIL[1])], caps=(False, False))
    loft(bm, [wing_ring(sg * s, 0, 1, NF) for s in tips], cap_dens=0.4)
    # the aileron servo: cover plate let into the lower skin, arm, pushrod
    c, le, _ = wing_at(0.80)
    flat = math.atan2((under(0.80, 0.62) - under(0.80, 0.42)).z, 0.2 * c)
    tilt = Matrix.Rotation(flat, 3, "X")
    box(bm, under(sg * 0.80, 0.50, 0.0006), (0.052, 0.040, 0.0030), "Plastic", 0.0008, rot=tilt)
    for df in (-0.021, 0.021):
        for ds in (-0.015, 0.015):
            screw(bm, under(sg * 0.80 + ds, 0.50 - df / c, 0.0018), V(0, 0, -1), 0.0018, seg=6)
    box(bm, under(sg * 0.80, 0.55, 0.0070), (0.006, 0.0030, 0.0150), "Plastic", 0.0006)
    tube(bm, under(sg * 0.80 - sg * 0.003, 0.545, 0.0120), under(sg * 0.80 - sg * 0.003, HINGE + 0.075, 0.0135),
         0.0010, seg=5, mat="Steel", caps=(False, False))
    tube(bm, under(sg * 0.80 - sg * 0.003, HINGE + 0.040, 0.0133), under(sg * 0.80 - sg * 0.003, HINGE + 0.085, 0.0136),
         0.0021, seg=6, mat="Plastic")
    # navigation light on the leading edge of the tip: red on the left, green on the right
    s = 1.135
    c, le, u = wing_at(s)
    nose = V(le - 0.006, sg * s, u + 0.002)
    out = V(0.80, sg * 0.60, 0)
    lathe(bm, nose - out * 0.006, out, [(0, 0.0075), (0.0085, 0.0075), (0.0095, 0.0066)], 10, "Plastic")
    lathe(bm, nose, out, [(0.0030, 0.0060), (0.0090, 0.0058), (0.0130, 0.0040), (0.0146, 0.0016)], 10,
          "LensRed" if sg > 0 else "LensGreen", caps=(False, True))
    mark("Light_" + ("L" if sg > 0 else "R"), nose + out * 0.012)
add_object("Wing", bm, smooth=50)

for sg, tag in ((1, "L"), (-1, "R")):
    gap = 0.003
    s0, s1 = AIL[0] + gap, AIL[1] - gap
    bm = new_mesh()
    loft(bm, [wing_ring(sg * s, HINGE + 0.012, 1, 6) for s in (s0, (s0 + s1) / 2, s1)])
    ends = []
    for s in (s0, s1):
        c, le, u = wing_at(s)
        ends.append(V(le - HINGE * c, sg * s, u + 0.035 * c))
    x = (ends[1] - ends[0]).normalized() * sg
    y = Vector((0, 0, 1)).cross(x).normalized()
    sh = sg * 0.80
    plate(bm, [under(sh, HINGE + 0.030, -0.003), under(sh, HINGE + 0.130, -0.003), under(sh, HINGE + 0.085, 0.0160),
               under(sh, HINGE + 0.060, 0.0160)], x, 0.0022, "Plastic", 0.0004)
    basis = Matrix((x, y, x.cross(y))).transposed()
    add_object("Aileron_" + tag, bm, pivot=ends[0], basis=basis, smooth=50)


# ---------------------------------------------------------------- covers, GPS puck, antenna
def pad(bm, f0, f1, hw, lift, mat, base, ns=8, corner=0.030, dens=1.6, sides=True):
    """Rounded cover that follows the surface below it."""
    arc = [corner * (1 - math.cos(math.pi / 2 * i / 6)) for i in range(7)]
    mid = [f0 + corner + (f1 - f0 - 2 * corner) * i / 5 for i in range(1, 5, 2)]
    fs = [f0 + a for a in arc] + mid + [f1 - a for a in reversed(arc)]
    nf, isl = len(fs) - 1, next(island)
    grid = []
    for f in fs:
        edge = min(f - f0, f1 - f)
        w = hw if edge >= corner else hw - corner + math.sqrt(max(corner**2 - (corner - edge) ** 2, 0))
        grid.append([(f, w * (2 * j / ns - 1)) for j in range(ns + 1)])
    top = [[bm.verts.new(V(f, s, base(f, s) + lift)) for f, s in r] for r in grid]
    for i in range(nf):
        for j in range(ns):
            at = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            f = bm.faces.new([top[a][b] for a, b in at])
            f.material_index = M[mat]
            lay(bm, f, [grid[a][b] for a, b in at], dens, isl)
    if not sides:
        return
    loop = [(0, j) for j in range(ns)] + [(i, ns) for i in range(nf)] + \
           [(nf, j) for j in range(ns, 0, -1)] + [(i, 0) for i in range(nf, 0, -1)]
    isl, run = next(island), 0.0
    bot = {(a, b): bm.verts.new(top[a][b].co - Vector((0, 0, lift + 0.002))) for a, b in loop}
    for p, q in zip(loop, loop[1:] + loop[:1]):
        step = (top[p[0]][p[1]].co - top[q[0]][q[1]].co).length
        f = bm.faces.new((top[p[0]][p[1]], top[q[0]][q[1]], bot[q], bot[p]))
        f.material_index = M[mat]
        lay(bm, f, [(run, 0), (run + step, 0), (run + step, -0.004), (run, -0.004)], dens, isl)
        run += step


bm = new_mesh()
for f0, f1, hw, base in ((0.172, 0.368, 0.052, fus_top), (-0.205, -0.018, 0.050, deck)):
    pad(bm, f0 - 0.0035, f1 + 0.0035, hw + 0.0035, 0.0010, "Rubber", base, corner=0.0335, sides=False)
    pad(bm, f0, f1, hw, 0.0030, "Print", base)
    for f in (f0 + 0.013, (f0 + f1) / 2, f1 - 0.013):
        for sg in (1, -1):
            s = sg * (hw - (0.010 if abs(f - (f0 + f1) / 2) < 0.01 else 0.021))
            screw(bm, V(f, s, base(f, s) + 0.0030), V(0, s * 2, 1), 0.0027)
for f, s in ((0.245, 0), (0.262, 0)):                       # finger hole and key switch in the front cover
    lathe(bm, V(f, s, fus_top(f, s) + 0.0026), V(0, 0, 1), [(0, 0.0045), (0.0022, 0.0045), (0.0026, 0.0036)], 10, "Plastic")
add_object("Hatches", bm, smooth=40)

bm = new_mesh()
gz = deck(0.055, 0)
lathe(bm, V(0.055, 0, gz - 0.004), V(0, 0, 1), [(0, 0.038), (0.0058, 0.038), (0.0064, 0.0372)], 28, "Rubber")
lathe(bm, V(0.055, 0, gz - 0.002), V(0, 0, 1),
      [(0, 0.0325), (0.011, 0.0325), (0.0150, 0.0300), (0.0166, 0.0250)], 28, "Plastic")
az = deck(-0.222, 0.018)
lathe(bm, V(-0.222, 0.018, az - 0.002), V(0, 0, 1), [(0, 0.0105), (0.004, 0.0105), (0.0045, 0.0070), (0.016, 0.0062), (0.018, 0.0045)], 10, "Plastic")
wire(bm, [V(-0.222, 0.018, az + 0.014), V(-0.228, 0.018, az + 0.055), V(-0.240, 0.020, az + 0.100), V(-0.258, 0.023, az + 0.140)],
     0.0022, 6, "WireBlack", 2)
tube(bm, V(-0.2572, 0.0229, az + 0.138), V(-0.2600, 0.0234, az + 0.144), 0.0034, seg=6, mat="Plastic")
sz = fus_top(-0.335, 0)                                     # white strobe behind the wing
lathe(bm, V(-0.335, 0, sz - 0.002), V(0, 0, 1), [(0, 0.011), (0.0040, 0.011), (0.0048, 0.0100)], 14, "Plastic")
lathe(bm, V(-0.335, 0, sz + 0.0020), V(0, 0, 1), [(0, 0.0078), (0.0050, 0.0074), (0.0085, 0.0050), (0.0098, 0.0020)], 12,
      "LensClear", caps=(False, True))
mark("Strobe", V(-0.335, 0, sz + 0.010))
add_object("Avionics", bm, smooth=45)


# ---------------------------------------------------------------- motor: fixed base and turning bell
STAND, FOOT, GAP, BELL = 0.0110, 0.0050, 0.0040, 0.0420
PROP_UP = STAND + FOOT + GAP + BELL + 0.0175     # propeller plane above the mount


def motor_base(bm, p, up):
    """Standoffs, foot and the copper windings that show below the bell."""
    side = V(1, 0, 0)
    q = side.cross(up)
    for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
        d = (side * a + q * b).normalized() * 0.0195
        tube(bm, p + d, p + d + up * STAND, 0.0026, seg=6, mat="Steel", dens=3, caps=(False, False))
        plate(bm, [p + d * k + w * 0.0052 * t + up * (STAND + FOOT / 2)
                   for w in [up.cross(d).normalized()] for k, t in ((0.2, -1), (1.16, -1), (1.30, -0.4), (1.30, 0.4), (1.16, 1), (0.2, 1))],
              up, FOOT, "Black", 0.0005)
        screw(bm, p + d + up * (STAND + FOOT), up, 0.0024, seg=6)
    lathe(bm, p, up, [(STAND + 0.0005, 0.0160), (STAND + FOOT, 0.0160), (STAND + FOOT + 0.0004, 0.0145)], 14, "Black", 3)
    lathe(bm, p, up, [(STAND + FOOT, 0.0215), (STAND + FOOT + GAP + 0.004, 0.0215)], 18, "Copper", 4, caps=(True, False), cap_mat="Winding")


def rotor(name, mount, parent, hand, up=1):
    """Propeller, nut and motor bell. mount = where the motor stands."""
    z = Vector((0, 0, up))
    pivot = mount + z * PROP_UP
    bm = new_mesh()
    foot = mount + z * (STAND + FOOT + GAP)
    lathe(bm, foot, z, [(0.0030, 0.0225), (0, 0.0235), (0, 0.0258), (0.0010, 0.0265), (0.0330, 0.0265), (0.0395, 0.0240),
                        (BELL, 0.0222), (BELL, 0.0205), (0.0365, 0.0200)], 24, "Black", 3, caps=(False, False))
    lathe(bm, foot, z, [(0.0362, 0.0203), (0.0366, 0.0203)], 18, "Winding", 3, caps=(False, True))
    lathe(bm, foot, z, [(0.0366, 0.0092), (BELL, 0.0092), (BELL + 0.0012, 0.0080), (BELL + 0.0115, 0.0072)], 14, "Black", 3)
    for i in range(6):
        d = Matrix.Rotation(math.pi / 3 * i, 3, "Z") @ Vector((1, 0, 0))
        w = z.cross(d) * 0.0021
        lo, hi = foot + z * 0.0370, foot + z * (BELL - 0.0004)
        a, b = d * 0.0085, d * 0.0208
        loft(bm, [[lo + a - w, lo + a + w, hi + a + w, hi + a - w], [lo + b - w * 1.5, lo + b + w * 1.5, hi + b + w * 1.5, hi + b - w * 1.5]],
             "Black", (False, False), 3)
    # 15 x 5.5 carbon propeller: radius fraction, chord, twist (from its pitch), thickness, sweep
    stations = []
    for x, c, th in ((0.055, 0.0135, 0.52), (0.11, 0.0165, 0.34), (0.17, 0.0222, 0.22), (0.23, 0.0268, 0.17), (0.31, 0.0293, 0.135), (0.40, 0.0293, 0.12), (0.50, 0.0274, 0.11),
                     (0.62, 0.0245, 0.10), (0.78, 0.0200, 0.09), (0.90, 0.0155, 0.085), (0.97, 0.0100, 0.08), (1.0, 0.0040, 0.08)):
        tw = math.degrees(math.atan(5.5 * 0.0254 / (2 * math.pi * max(x, 0.2) * PROP_R)))
        stations.append((x, c, tw * min(1, 0.25 + x * 3.2), th, 0.0055 * math.sin(math.pi * min(x / 0.75, 1)) - 0.010 * max(x - 0.75, 0) ** 2 * 16))
    for side in (0, math.pi):
        rot = Matrix.Rotation(side, 3, "Z")
        rings = []
        for x, c, tw, th, sweep in stations:
            a = math.radians(tw) * hand
            pts = []
            for px, pz in foil(0, 1, 5, thick=th, camber=0.045 if x > 0.1 else 0):
                px, pz = ((px - 0.38) * c - sweep) * hand, pz * c
                pts.append(rot @ Vector((x * PROP_R, px * math.cos(a) + pz * math.sin(a),
                                         -px * math.sin(a) + pz * math.cos(a) + 0.004 * x * x)) + pivot)
            rings.append(pts)
        loft(bm, rings, "Carbon", dens=1.8)
    lathe(bm, pivot - z * 0.0050, z, [(0, 0.0105), (0.0008, 0.0113), (0.0092, 0.0113), (0.0100, 0.0105)], 16, "Carbon", 2.5)
    lathe(bm, pivot + z * 0.0050, z, [(0, 0.0086), (0.0014, 0.0086)], 14, "Steel", 3)
    lathe(bm, pivot + z * 0.0064, z, [(0, 0.0068), (0.0062, 0.0068), (0.0070, 0.0058)], 6, "Steel", 3)
    lathe(bm, pivot + z * 0.0130, z, [(0, 0.0048), (0.0070, 0.0046), (0.0160, 0.0024), (0.0205, 0.0008)], 10, "Black", 3)
    return add_object(name, bm, pivot=pivot, parent=parent, smooth=42)


# ---------------------------------------------------------------- booms with fixed mounts
def collar(bm, f0, f1, s, r, mat="Print", seg=16, ears=0, bev=0.0012):
    """Printed sleeve around the boom; ears = side on which its two halves are bolted together."""
    tube(bm, V(f0, s, BOOM_U), V(f1, s, BOOM_U), r, seg=seg, mat=mat, bevel=bev)
    if ears:
        for f in (f0 + (f1 - f0) * 0.25, f0 + (f1 - f0) * 0.75):
            p = V(f, s, BOOM_U - r - 0.0015)
            for d in (-0.0032, 0.0032):
                box(bm, p + V(0, d, 0), (0.009, 0.0045, 0.008), mat, 0)
            screw(bm, p + V(0, ears * 0.0054, -0.0005), V(0, ears, 0), 0.0021, seg=6)


for sg, tag in ((1, "L"), (-1, "R")):
    s = sg * BOOM_S
    bm = new_mesh()
    cuts = [TILT_F - 0.040, 0.035, -0.140, REAR_F, -0.80, TAIL_F - 0.085]      # unwrapped in pieces, joints hidden in clamps
    for a, b in zip(cuts, cuts[1:]):
        tube(bm, V(a, s, BOOM_U), V(b, s, BOOM_U), BOOM_R, seg=14, mat="Carbon", dens=1.5, caps=(False, b == cuts[-1]))

    # front: two-part collar with a cream tape band, then the fork that carries the tilt head
    collar(bm, 0.270, 0.241, s, 0.0172, ears=sg)
    collar(bm, 0.241, 0.222, s, 0.0160, "Tape", bev=0)
    collar(bm, 0.222, 0.194, s, 0.0172, ears=sg)
    collar(bm, 0.194, 0.182, s, 0.0136, "Rubber")
    box(bm, V(0.2665, s, BOOM_U), (0.013, 0.050, 0.036), bevel=0.0025)
    for d in (1, -1):
        arm = [V(TILT_F - 0.036, 0, -0.0165), V(TILT_F - 0.036, 0, 0.0165)] + \
              [V(TILT_F + 0.0165 * math.sin(t), 0, 0.0165 * math.cos(t)) for t in (math.pi * k / 7 for k in range(8))]
        plate(bm, [p + V(0, s + d * 0.0220, BOOM_U) for p in arm], V(0, 1, 0), 0.0060, chamfer=0.0008)
        screw(bm, V(0.2665, s + d * 0.025, BOOM_U + 0.010), V(0, d, 0), 0.0025, seg=6)
        screw(bm, V(0.2665, s + d * 0.025, BOOM_U - 0.010), V(0, d, 0), 0.0025, seg=6)

    # wing saddles: upper half glued to the wing, lower half bolted up to it
    for f in (0.035, -0.140):
        top = wing_skin(f, s, -1)
        box(bm, V(f, s, (BOOM_U + 0.0012 + top + 0.004) / 2), (0.056, 0.036, top + 0.004 - BOOM_U - 0.0012), bevel=0.0022)
        box(bm, V(f, s, BOOM_U - 0.0095), (0.050, 0.040, 0.0175), bevel=0.0030)
        box(bm, V(f, s, BOOM_U + 0.0002), (0.046, 0.034, 0.003), "Rubber", 0)
        for df in (-0.016, 0.016):
            for ds in (-0.0152, 0.0152):
                screw(bm, V(f + df, s + ds, BOOM_U - 0.0180), V(0, 0, -1), 0.0023, seg=6)

    # rear: printed clamp with two ribs, motor hanging between them
    p = V(REAR_F, s, BOOM_U)
    box(bm, p + V(0, 0, 0.0090), (0.058, 0.046, 0.0190), bevel=0.0030)
    box(bm, p + V(0, 0, -0.0105), (0.054, 0.046, 0.0170), bevel=0.0020)
    box(bm, p + V(0, 0, -0.0010), (0.050, 0.040, 0.004), "Rubber", 0)
    for d in (-0.0165, 0.0165):
        box(bm, p + V(0, d, 0.0190), (0.050, 0.0075, 0.006), bevel=0.0015)
        box(bm, p + V(0, d, -0.0250), (0.044, 0.0085, 0.0150), bevel=0.0015)
        for df in (-0.0195, 0.0195):
            screw(bm, p + V(df, d, 0.0220), V(0, 0, 1), 0.0025, seg=6)
    box(bm, p + V(0, 0, -0.0335), (0.052, 0.050, 0.0050), bevel=0.0015)
    motor_base(bm, p + V(0, 0, -0.0360), V(0, 0, -1))
    collar(bm, REAR_F - 0.046, REAR_F - 0.064, s, 0.0122, "Tape", bev=0)

    # three motor leads, hanging in a loop in front and tied to the boom behind
    inb = -sg
    for k, d in enumerate((-0.0042, 0.0, 0.0046)):
        wire(bm, [V(TILT_F + d * 0.3, s + inb * (0.0335 + 0.0012 * k), BOOM_U - 0.001), V(0.283, s + inb * 0.036, BOOM_U - 0.012 + d),
                  V(0.255, s + inb * (0.027 + d), BOOM_U - 0.036 - k * 0.004), V(0.212 - d, s + inb * (0.012 + d), BOOM_U - 0.042 + k * 0.005),
                  V(0.172, s + inb * d, BOOM_U - 0.026 + k * 0.002), V(0.138, s + d * 1.1, BOOM_U - 0.0135), V(0.055, s + d * 1.1, BOOM_U - 0.0128)],
             0.0019, 5, "WireBlack", 2)
        wire(bm, [V(REAR_F + 0.014, s + inb * (0.006 + d), BOOM_U - 0.050), V(REAR_F + 0.033, s + inb * (0.007 + d), BOOM_U - 0.046),
                  V(REAR_F + 0.052, s + inb * 0.006 + d, BOOM_U - 0.026), V(REAR_F + 0.080, s + d * 1.1, BOOM_U - 0.0135),
                  V(-0.165, s + d * 1.1, BOOM_U - 0.0128)], 0.0019, 5, "WireBlack", 2)
    tube(bm, V(TILT_F, s + inb * 0.0315, BOOM_U), V(TILT_F, s + inb * 0.0395, BOOM_U), 0.0062, seg=10, mat="Rubber", bevel=0.001)
    for f in (0.128, -0.225, -0.395):
        tube(bm, V(f, s, BOOM_U - 0.002), V(f - 0.0035, s, BOOM_U - 0.002), 0.0148, seg=8, mat="Plastic")
    # servo leads along the boom to the tail
    for mat, d in (("WireRed", 0.0030), ("WireBlue", -0.0006)):
        wire(bm, [V(-0.190, s + inb * 0.010, BOOM_U + 0.008 + d), V(-0.44, s + inb * 0.0112, BOOM_U + 0.0035 + d), V(-0.47, s + inb * 0.0125, BOOM_U + d)], 0.0012, 3, mat, 2)
        wire(bm, [V(-0.530, s + inb * 0.0125, BOOM_U + d), V(-0.60, s + inb * 0.0112, BOOM_U + 0.003 + d), V(-0.82, s + inb * 0.0105, BOOM_U + 0.006 + d),
                  V(-1.00, s + inb * 0.0118, BOOM_U + 0.004 + d), V(-1.052, s + inb * 0.016, BOOM_U + 0.010 + d),
                  V(-1.115, s + inb * 0.021, BOOM_U + 0.018 + d)], 0.0012, 3, mat, 2)
    for f in (-0.66, -0.83, -0.985):
        tube(bm, V(f, s, BOOM_U), V(f - 0.0030, s, BOOM_U), 0.0130, seg=8, mat="Plastic")

    # middle leg, straight down from the front saddle
    tube(bm, V(0.052, s, BOOM_U - 0.016), V(0.052, s, BOOM_U - 0.036), 0.0078, 0.0062, 10, "Print", 0.0008)
    tube(bm, V(0.052, s, BOOM_U - 0.030), V(0.052, s, GROUND + 0.006), 0.0038, seg=8, mat="Black", caps=(False, False))
    lathe(bm, V(0.052, s, GROUND), V(0, 0, 1), [(0, 0.0150), (0.0045, 0.0150), (0.0250, 0.0062), (0.0280, 0.0050)], 10, "Rubber")
    add_object("Boom_" + tag, bm, smooth=40)


# ---------------------------------------------------------------- tilting front heads and rotors
for sg, tag in ((1, "L"), (-1, "R")):
    s, inb = sg * BOOM_S, -sg
    p = V(TILT_F, s, BOOM_U)
    bm = new_mesh()
    for d in (1, -1):           # cradle cheeks, running inside the fork
        cheek = [V(-0.0150 * math.cos(t), 0, -0.0150 * math.sin(t)) for t in (math.pi * k / 6 for k in range(7))] + \
                [V(0.0150, 0, 0.030), V(0.0205, 0, 0.0480), V(-0.0205, 0, 0.0480), V(-0.0150, 0, 0.030)]
        plate(bm, [p + q + V(0, d * 0.0163, 0) for q in cheek], V(0, 1, 0), 0.0042, chamfer=0.0007)
        tube(bm, p + V(0, d * 0.0185, 0), p + V(0, d * 0.0195, 0), 0.0085, seg=12, mat="Steel")
    # the tilt servo sits inside the cradle and turns it directly through the fork
    box(bm, p + V(0, 0, 0.0130), (0.0210, 0.0270, 0.0400), "Plastic", 0.0012, 2.5)
    box(bm, p + V(0.0106, 0, 0.0150), (0.0006, 0.0220, 0.0240), "Label", 0, 4)
    box(bm, p + V(-0.0106, 0, 0.0150), (0.0006, 0.0220, 0.0240), "Label", 0, 4)
    box(bm, p + V(0, 0, 0.0352), (0.0120, 0.0284, 0.0060), "Plastic", 0.0006, 2.5)
    box(bm, p + V(0, 0, 0.0505), (0.0500, 0.0500, 0.0055), bevel=0.0022)
    for a in (1, -1):
        box(bm, p + V(a * 0.0150, 0, 0.0445), (0.0060, 0.0300, 0.0080), bevel=0.0012)
    lathe(bm, p + V(0, inb * 0.0248, 0), V(0, inb, 0), [(0, 0.0085), (0.0025, 0.0085), (0.0032, 0.0078)], 14, "Steel", 3)
    screw(bm, p + V(0, inb * 0.0280, 0), V(0, inb, 0), 0.0032)
    lathe(bm, p + V(0, sg * 0.0248, 0), V(0, sg, 0), [(0, 0.0068), (0.0012, 0.0068)], 14, "Steel", 3)
    screw(bm, p + V(0, sg * 0.0260, 0), V(0, sg, 0), 0.0042)
    motor_base(bm, p + V(0, 0, 0.0532), V(0, 0, 1))
    for k, d in enumerate((-0.0042, 0.0, 0.0046)):
        wire(bm, [p + V(-0.006 + d, inb * 0.0150, 0.0665), p + V(-0.008 + d, inb * 0.0290, 0.0640), p + V(-0.007 + d, inb * 0.0345, 0.0440),
                  p + V(-0.004 + d, inb * (0.0335 + 0.0012 * k), 0.0180), p + V(d * 0.3, inb * (0.0335 + 0.0012 * k), 0.0000)], 0.0019, 5, "WireBlack", 2)
    box(bm, p + V(-0.0055, inb * 0.0340, 0.0320), (0.0150, 0.0062, 0.0040), "Plastic", 0.0008)
    tilt = add_object("Tilt_" + tag, bm, pivot=p, smooth=40)
    rotor("Rotor_F" + tag, p + V(0, 0, 0.0532), tilt, hand=sg)
    rotor("Rotor_R" + tag, V(REAR_F, s, BOOM_U - 0.0360), None, hand=-sg, up=-1)

# ---------------------------------------------------------------- inverted V tail
T_HINGE = 0.68


def tail_ring(sg, t, a, b, n):
    """t = 0 at the boom, 1 at the apex."""
    c = 0.265 + (0.205 - 0.265) * t
    le = TAIL_F + 0.085 - 0.035 * t
    s = sg * BOOM_S * (1 - t)
    u = BOOM_U + 0.018 + (TAIL_APEX_U - BOOM_U - 0.018) * t
    nrm = Vector((TAIL_APEX_U - BOOM_U, BOOM_S)).normalized()   # outward normal in (s, u)
    return [V(le - x * c, s + sg * nrm.x * y * c, u + nrm.y * y * c) for x, y in foil(a, b, n, 0.09, 0.0)]


def tail_point(sg, t, x, off):
    """Point beside the inner face of a tail panel; off = distance from the skin."""
    r = tail_ring(sg, t, x, 1, 2)
    return r[2] - tail_normal(sg) * off


def tail_normal(sg):
    n = Vector((TAIL_APEX_U - BOOM_U, BOOM_S)).normalized()
    return V(0, sg * n.x, n.y)


bm = new_mesh()
for sg in (1, -1):
    s, inb = sg * BOOM_S, -sg
    loft(bm, [tail_ring(sg, t, 0, T_HINGE, 10) for t in (0.0, 0.5, 0.985)], "Film")
    loft(bm, [tail_ring(sg, t, T_HINGE, 1, 5) for t in (0.0, 0.045)], "Film")
    loft(bm, [tail_ring(sg, t, T_HINGE, 1, 5) for t in (0.93, 0.985)], "Film")
    box(bm, V(TAIL_F - 0.045, s, BOOM_U + 0.004), (0.270, 0.031, 0.036), "Print", 0.0065, 1.6)
    collar(bm, TAIL_F + 0.150, TAIL_F + 0.088, s, 0.0158, ears=sg)
    for f in (0.060, -0.020, -0.100, -0.160):
        screw(bm, V(TAIL_F + f, s + sg * 0.0155, BOOM_U + 0.003), V(0, sg, 0), 0.0026, seg=6)
    # ruddervator servo on the inner face
    n, t0 = tail_normal(sg), 0.30
    span = (tail_point(sg, 0.6, 0.4, 0) - tail_point(sg, 0.1, 0.4, 0)).normalized()
    fwd = n.cross(span).normalized()
    R = Matrix((span, -fwd * (1 if fwd.y < 0 else -1), -n)).transposed()
    box(bm, tail_point(sg, t0, 0.40, 0.0040), (0.030, 0.0150, 0.0130), "Plastic", 0.0010, rot=R)
    box(bm, tail_point(sg, t0, 0.40, 0.0106), (0.024, 0.0110, 0.0006), "Label", 0, rot=R)
    for x in (0.325, 0.475):
        box(bm, tail_point(sg, t0, x, 0.0015), (0.008, 0.0150, 0.0030), "Plastic", 0.0006, rot=R)
        screw(bm, tail_point(sg, t0, x, 0.0028), -n, 0.0018, seg=6)
    arm = span * 0.0105
    box(bm, tail_point(sg, t0, 0.45, 0.0110) + arm, (0.005, 0.0026, 0.0150), "Plastic", 0.0005, rot=R)
    tube(bm, tail_point(sg, t0, 0.45, 0.0160) + arm * 1.25, tail_point(sg, t0, T_HINGE + 0.085, 0.0160) + arm * 1.25, 0.0010, seg=5, mat="Steel", caps=(False, False))
    tube(bm, tail_point(sg, t0, T_HINGE + 0.045, 0.0160) + arm * 1.25, tail_point(sg, t0, T_HINGE + 0.095, 0.0160) + arm * 1.25, 0.0021, seg=6, mat="Plastic")
    # its lead, with the brass coloured connector seen in the team photos
    a, b = V(-1.115, s + inb * 0.021, BOOM_U + 0.018), tail_point(sg, t0, 0.33, 0.006) - span * 0.004
    for mat, d in (("WireRed", 0.0030), ("WireBlue", -0.0006)):
        wire(bm, [a + V(0, 0, d), tail_point(sg, 0.10, 0.20, 0.006) + V(0, 0, d), tail_point(sg, 0.20, 0.255, 0.004) + V(0, 0, d), b + V(d, 0, 0)], 0.0012, 3, mat, 2)
    box(bm, tail_point(sg, 0.145, 0.225, 0.0055), (0.008, 0.016, 0.0065), "Brass", 0.0008, rot=R)
lathe(bm, V(TAIL_F + 0.049, 0, TAIL_APEX_U - 0.0060), V(-1, 0, 0), [(0, 0.0030), (0.005, 0.0075), (0.020, 0.0098), (0.085, 0.0098), (0.150, 0.0062), (0.201, 0.0022)], 12, "Film", 1.0)
add_object("Tail", bm, smooth=45)

for sg, tag in ((1, "L"), (-1, "R")):
    bm = new_mesh()
    loft(bm, [tail_ring(sg, t, T_HINGE + 0.014, 1, 5) for t in (0.051, 0.49, 0.927)], "Film")

    def hinge(t):
        r = tail_ring(sg, t, T_HINGE, 1, 5)
        return (r[4] + r[5]) / 2
    x = (hinge(0.923) - hinge(0.052)).normalized()
    y = Vector((0, 1, 0))
    y = (y - x * y.dot(x)).normalized()
    off = x * 0.0105
    plate(bm, [tail_point(sg, 0.30, T_HINGE + 0.030, -0.002) + off, tail_point(sg, 0.30, T_HINGE + 0.150, -0.002) + off,
               tail_point(sg, 0.30, T_HINGE + 0.095, 0.0185) + off, tail_point(sg, 0.30, T_HINGE + 0.065, 0.0185) + off], x, 0.0022, "Plastic", 0.0004)
    add_object("Ruddervator_" + tag, bm, pivot=hinge(0.052), basis=Matrix((x, y, x.cross(y))).transposed(), smooth=45)

# ---------------------------------------------------------------- landing legs on the body
bm = new_mesh()
for f, s in ((0.285, 0.044), (-0.385, 0.036)):
    for sg in (1, -1):
        a = V(f, sg * s, fus_top(f, s, -1) + 0.006)
        b = V(f - 0.004, sg * (s + 0.016), GROUND + 0.010)
        d = (b - a).normalized()
        lathe(bm, a, d, [(0, 0.0150), (0.0110, 0.0145), (0.0130, 0.0108), (0.0600, 0.0082), (0.0615, 0.0070)], 12, "White")
        tube(bm, a + d * 0.058, b, 0.0037, seg=8, mat="Steel", caps=(False, False))
        lathe(bm, V(f - 0.004, sg * (s + 0.016), GROUND), V(0, 0, 1),
              [(0, 0.0150), (0.0045, 0.0150), (0.0250, 0.0062), (0.0280, 0.0050)], 10, "Rubber")
        screw(bm, a + d * 0.030 + V(0, sg * 0.0094, 0), V(0, sg, 0), 0.0020, seg=6)
add_object("Legs", bm, smooth=40)

# ---------------------------------------------------------------- report and save
tris = 0
for o in scene.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        print(f"PART {o.name:15s} tris {len(o.data.loop_triangles):5d}")
print("TOTAL TRIS", tris)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index("--") + 1])
