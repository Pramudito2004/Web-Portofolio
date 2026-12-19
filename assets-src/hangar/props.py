"""Scanned props for the hangar: Poly Haven models (CC0) and five Sketchfab models (CC-BY, credited on the site).

Used by build_hangar.py. The raw files live in the git-ignored assets-src/downloads/:
  polyhaven/models/<id>/   glTF at 1k, fetched by props-trial/dl.sh
  dell_p2314h.glb          from the Sketchfab zip (dub), source/dell_rend5.glb
  office_pc.glb, mechanical_keyboard.glb, lipo_battery_safe_bag.glb, drone_lipo_battery_4s.glb,
  pelican_case.glb, euro_container.glb, organizer.glb (the bench's lower shelf; wall_light.glb is used by
  picture_light.mjs for the award wall). Authors and licences: docs/asset-credits.md.
Coordinates are three.js (x right, y up, z towards the door); P() converts them to Blender.
"""
import glob
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DOWNLOADS = os.path.normpath(os.path.join(HERE, "..", "downloads"))
MODELS = os.path.join(DOWNLOADS, "polyhaven", "models")
scene = bpy.context.scene


def P(x, y, z):
    return Vector((x, -z, y))


def three(v):
    return (v.x, v.z, -v.y)


# ------------------------------------------------------------------ out with the home-made props
REMOVE = {  # three.js boxes: x0, x1, y0, y1, z0, z1
    "rack": (-5.32, -3.68, -0.01, 2.3, -6.40, -5.78),
    "vice": (-0.46, -0.22, 0.895, 1.1, -5.98, -5.62),
    "stool": (-4.9, -4.1, -0.01, 0.7, -0.05, 0.75),
    "notebook": (-5.33, -5.06, 0.7595, 0.8, -1.33, -1.07),
    "chest top": (-5.9, -5.28, 0.947, 1.3, 3.7, 4.75),
    "bench carton": (0.9, 1.34, 0.29, 0.52, -6.25, -5.83),
    "door crate": (-5.45, -4.35, -0.01, 0.66, 5.65, 6.55),
    "pc": (-5.75, -5.25, -0.01, 0.5, 1.0, 1.3),
}
SCREENS = [("ai-gcs", 0.9, -5.48, 105), ("akasha", 0.0, -5.58, 90), ("hris", -0.9, -5.48, 75)]   # as in build_hangar.py
for _n, _z, _x, _yaw in SCREENS:                                             # the home-made monitors, stands, leads
    REMOVE["monitor " + _n] = (-5.78, -5.25, 0.757, 1.6, _z - 0.5, _z + 0.5)
for _z in (0.62, -0.5):                                                      # home-made keyboards; mice and leads stay
    REMOVE["keyboard %.2f" % _z] = (-5.25, -5.08, 0.7585, 0.8, _z - 0.23, _z + 0.23)


def inside(c, b):
    return b[0] < c[0] < b[1] and b[2] < c[1] < b[3] and b[4] < c[2] < b[5]


def gone(c, area):
    """True where a home-made prop stood. The monitor boxes reach down to the desk top: its big face stays."""
    return any(inside(c, b) and (area < 0.5 or not k.startswith("monitor")) for k, b in REMOVE.items())


def strip(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    out = [f for f in bm.faces if gone(three(o.matrix_world @ f.calc_center_median()), f.calc_area())]
    bmesh.ops.delete(bm, geom=out, context="FACES")
    bm.to_mesh(o.data)
    bm.free()
    print("REMOVED", o.name, len(out), "faces")


def keep_late(late):
    """Bolts and keys of build_hangar.py that do not sit on a removed prop."""
    return [e for e in late if not gone(three(e[4]), 0.0)]


# ------------------------------------------------------------------ in with the scanned ones
cache = {}
made = []                      # every placed copy, tagged with its asset name
SCALE = {"steel_frame_shelves_01": 0.1}   # this one is stored ten times too big


def _settle(name, meshes, scale_to=None):
    pts = [v.co for o in meshes for v in o.data.vertices]
    lo = Vector([min(p[k] for p in pts) for k in range(3)])
    hi = Vector([max(p[k] for p in pts) for k in range(3)])
    s = scale_to / max(hi - lo) if scale_to else 1.0
    m = Matrix.Scale(s, 4) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    for o in meshes:
        o.data.transform(m)
        for c in list(o.users_collection):
            c.objects.unlink(o)
    size = (hi - lo) * s
    cache[name] = (meshes, (size.x, size.z, size.y))
    print("ASSET", name, "w %.3f h %.3f d %.3f" % cache[name][1], "tris", sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons))


def _import(path, drop=()):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH" and not o.name.startswith("Icosphere") and not any(o.name.startswith(d) for d in drop)]
    world = {o: o.matrix_world.copy() for o in meshes}                        # read them all before any parent moves
    for o in meshes:
        o.data = o.data.copy()
        o.data.transform(world[o])
        bm = bmesh.new()                                 # glTF arrives split at every seam: whole again,
        bm.from_mesh(o.data)                             # so decimation can work across them (UVs live on corners)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bm.to_mesh(o.data)
        bm.free()
    for o in meshes:
        o.parent = None
        o.matrix_world = Matrix()
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o)
    return meshes


def load(name):
    """A Poly Haven glTF, imported once, centred on the bottom of its box."""
    if name not in cache:
        meshes = _import(glob.glob(os.path.join(MODELS, name, "*.gltf"))[0])
        if name in SCALE:
            for o in meshes:
                o.data.transform(Matrix.Scale(SCALE[name], 4))
        _settle(name, meshes)
    return cache[name]


def sketchfab(name, longest, drop=()):
    """A Sketchfab GLB without the parts named in `drop`, scaled so its longest side is `longest` metres."""
    _settle(name, _import(os.path.join(DOWNLOADS, name + ".glb"), drop), longest)


def _link(o, m, name):
    c = o.copy()
    c.matrix_world = m
    c["asset"] = name
    scene.collection.objects.link(c)
    made.append(c)


def place(name, at, yaw=0.0, tilt=(0.0, 0.0), scale=1.0, parts=None, drop=0.0):
    """Stands the asset with the middle of its base on `at` (three.js), turned by yaw degrees about up."""
    meshes, size = load(name) if name not in cache else cache[name]
    if parts:
        meshes = [o for o in meshes if any(o.name.startswith(p) for p in parts)]
    m = Matrix.Translation(P(*at) - Vector((0, 0, drop))) @ Matrix.Rotation(math.radians(yaw), 4, "Z") \
        @ Matrix.Rotation(math.radians(tilt[0]), 4, "X") @ Matrix.Rotation(math.radians(tilt[1]), 4, "Y") @ Matrix.Scale(scale, 4)
    for o in meshes:
        _link(o, m, name)
    return size


def mount(name, part, at, yaw=0.0):
    """Puts one piece of a kit flat on a wall: the middle of its back on `at` (three.js)."""
    meshes, _ = load(name)
    o = next(m for m in meshes if m.name == part or m.name.startswith(part + "."))
    xs, ys, zs = ([v.co[k] for v in o.data.vertices] for k in range(3))
    back = Vector(((min(xs) + max(xs)) / 2, max(ys), (min(zs) + max(zs)) / 2))
    _link(o, Matrix.Translation(P(*at)) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Translation(-back), name)


def dell_monitors():
    """Sketchfab Dell P2314H (CC-BY, dub), scaled so its panel fills each Screen_* anchor; the stand drops to the desk."""
    meshes = _import(os.path.join(DOWNLOADS, "dell_p2314h.glb"))

    def ext(o):
        return [(min(v.co[k] for v in o.data.vertices), max(v.co[k] for v in o.data.vertices)) for k in range(3)]
    # names change on import, so find parts by shape: the picture is a flat sheet as wide as the screen,
    # the glass is the frontmost full-size shell
    panel = next(o for o in meshes if (e := ext(o)) and e[0][1] - e[0][0] < 0.01 and e[1][1] - e[1][0] > 4.0 and e[2][1] - e[2][0] > 2.3)
    shells = [o for o in meshes if (e := ext(o)) and e[1][1] - e[1][0] > 4.3 and e[2][1] - e[2][0] > 2.5]
    ys, zs = [v.co.y for v in panel.data.vertices], [v.co.z for v in panel.data.vertices]
    front = max(v.co.x for o in shells for v in o.data.vertices)
    centre = Vector((front, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2))
    s = 0.87 / (max(ys) - min(ys))
    floor = min(v.co.z for o in meshes for v in o.data.vertices)
    for o in meshes:
        for c in list(o.users_collection):
            c.objects.unlink(o)
    cache["dell_p2314h"] = (meshes, None)
    for name, z, x, yaw in SCREENS:
        m = Matrix.Translation(P(x, 1.27, z)) @ Matrix.Rotation(math.radians(yaw - 90), 4, "Z") @ Matrix.Scale(s, 4) @ Matrix.Translation(-centre)
        drop = (1.27 + (floor - centre.z) * s) - 0.758
        for o in meshes:
            low = min(v.co.z for v in o.data.vertices) < 3.0                 # base, column, feet, lead
            _link(o, (Matrix.Translation((0, 0, -drop)) if low else Matrix()) @ m, "dell_p2314h")


def levels(name):
    """Heights of the shelf boards, read from the mesh: heights where much surface faces up."""
    meshes, _ = load(name)
    ys = {}
    for o in meshes:
        for p in o.data.polygons:
            if p.normal.z > 0.95:
                k = round(p.center.z, 2)
                ys[k] = ys.get(k, 0) + p.area
    out = []
    for k in sorted(k for k, a in ys.items() if a > 0.15):
        if out and k - out[-1] < 0.1:
            out[-1] = max(out[-1], k)
        else:
            out.append(k)
    return out


def add():
    # storage corner, back left: an industrial rack, a stack of totes beside it
    w, h, d = load("worn_metal_rack")[1]
    RX, RZ = -4.8, -6.5 + d / 2 + 0.03
    place("worn_metal_rack", (RX, 0, RZ))
    lv = [y + 0.003 for y in levels("worn_metal_rack") if y < h - 0.05] + [h + 0.003]
    goods = [
        [("plastic_container", -0.0, 0, 90, 1.0)],
        [("cardboard_box_01", -0.2, 0.02, 92, 1.0), ("plastic_crate_02", 0.22, 0, 3, 1.0)],
        [("industrial_pastic_container", -0.18, 0, 90, 0.9), ("cardboard_box_01", 0.24, -0.02, 86, 0.85)],
        [("cardboard_box_01", -0.18, 0, 95, 0.8), ("cardboard_box_01", 0.2, 0.01, 88, 0.7)],
        [("cardboard_box_01", 0.05, 0, 90, 0.9)],
    ]
    for y, row in zip(lv, goods):
        for n, dx, dz, yaw, k in row:
            place(n, (RX + dx, y, RZ + dz), yaw, scale=k)
    place("plastic_container", (-3.86, 0, -6.04), 90)                  # totes stacked by the rack
    place("plastic_container", (-3.86, 0.432, -6.04), 88)
    place("plastic_jerrycan", (-3.62, 0, -5.55), 24)
    place("power_box_01", (-2.75, 1.3, -6.5 + 0.048 + 0.154), 0)       # its door stands open: centre on the box
    place("fire_alarm", (-5.987, 1.45, 5.6), 90)

    # workbench: a real vice at the edge, and what lies around it
    place("bench_vice_01", (-0.35, 0.9, -5.85), 0, drop=0.086)          # its screw bar hangs below the base, over the edge
    place("measuring_tape_01", (0.25, 0.9, -5.85), 120, tilt=(0, 90))
    place("lubricant_spray", (-0.78, 0.9, -6.22), 20)
    place("combination_wrench", (0.08, 0.9, -5.72), 70)
    place("pliers", (0.5, 0.9, -5.8), -25, tilt=(90, 0))
    place("screwdriver", (-0.98, 0.9, -5.82), 100, tilt=(90, 0))

    # control desk: stool, clipboard, notepads, an arm lamp at the end
    place("metal_stool_02", (-4.45, 0, 0.35), 15)
    place("clipboard", (-5.2, 0.758, -1.2), -14)
    place("office_notepads", (-5.28, 0.758, -0.86), 80, parts=["office_notepads_yellow_pad", "office_notepads_sticky_stack"])
    place("desk_lamp_arm_01", (-5.5, 0.758, -1.5), -110, drop=0.088)   # shade points along +y in the file

    # left wall by the door: a real tool chest on the roller cabinet, a hand truck, red crates in the corner
    place("metal_tool_chest", (-5.6, 0.946, 4.15), 90)
    place("hand_truck", (-4.3, 0, 6.3), 160)
    for x, z, y, yaw in ((-5.6, 5.95, 0, 90), (-5.6, 6.45, 0, 87), (-5.6, 6.2, 0.266, 95)):
        place("plastic_crate_03", (x, y, z), yaw)

    # wiring that goes somewhere: a junction box on the conduit, outlets above the bench, a light switch by the door
    W = -6.5
    mount("modular_electric_cables", "cable_box_3way", (-2.2, 1.28, W), 0)
    mount("modular_electric_cables", "cable_plug_4x", (-1.0, 1.1, W), 0)
    mount("modular_electric_cables", "cable_straight_short", (-1.0, 1.215, W), 0)
    mount("modular_electric_cables", "cable_plug_covered", (0.9, 1.1, W), 0)
    mount("modular_electric_cables", "cable_straight_short", (0.9, 1.215, W), 0)
    mount("modular_electric_cables", "cable_lightswitch_double", (-6.0, 1.25, 5.25), 90)
    place("tool_cart", (3.55, 0, -6.08), 0)

    # Sketchfab, CC-BY
    dell_monitors()
    sketchfab("office_pc", 0.476)                                            # front faces +y in the file
    place("office_pc", (-5.5, 0, 1.15), -90)
    sketchfab("mechanical_keyboard", 0.44, drop=("wire_", "usb_"))           # our own leads already run to the back
    for z in (0.62, -0.5):
        place("mechanical_keyboard", (-5.165, 0.758, z), 90)
    sketchfab("lipo_battery_safe_bag", 0.21)
    place("lipo_battery_safe_bag", (1.22, 0.9, -5.86), 255)                  # print reads from the room
    sketchfab("drone_lipo_battery_4s", 0.19, drop=("Plane bg_floor",))      # body about 12 cm, leads included
    place("drone_lipo_battery_4s", (0.72, 0.9, -5.72), 30, tilt=(0, 90), drop=-0.027)   # laid on its side

    # The workbench's lower shelf (top at y 0.293, legs at x -2.65, -0.1 and 2.45, 0.56 m clear under the top).
    # Under the logbook: a hard equipment case, its latches to the room, and a blue Euro stacking tote.
    sketchfab("pelican_case", 0.53)                                          # as a Pelican 1520: 53 x 45 x 20 cm
    place("pelican_case", (-2.05, SHELF, -6.08), 182)                        # its latches face +y in the file
    sketchfab("euro_container", 0.602)                                       # 600 x 400 x 230 mm, true size
    place("euro_container", (-1.2, SHELF, -6.07), -2)
    # Under the pegboard: an open metal toolbox, a small 400 x 300 Euro tote for parts, one ammo can for batteries at the
    # front edge (in the shelf's shade a row of them read as black blocks) with a 4S LiPo lying before
    # it, and a three-drawer parts organizer.
    place("metal_toolbox", (0.35, SHELF, -6.08), 4)                          # lid open towards the wall
    place("euro_container", (0.93, SHELF, -6.1), 3, scale=0.667)             # the crate's lattice breaks up when thinned
    place("ammo_box", (1.42, SHELF, -6.0), 68)                               # handle and latch towards the room
    place("drone_lipo_battery_4s", (1.37, SHELF, -5.83), 14, tilt=(0, 90), drop=-0.027)
    sketchfab("organizer", 0.40)                                             # about 30 x 34 x 40 cm, drawers to the room
    place("organizer", (1.9, SHELF, -6.1), -3)
    return made


SHELF = 0.293


def desk_lamp():
    """The arm lamp is switched on at dusk: a warm spot along its shade, and the bulb glows."""
    for o in made:
        mats = [i for i, mt in enumerate(o.data.materials) if mt and mt.name.startswith("desk_lamp_arm_01_light")]
        if not mats:
            continue
        mw = o.matrix_world
        pts = [mw @ o.data.vertices[v].co for p in o.data.polygons if p.material_index == mats[0] for v in p.vertices]
        c = sum(pts, Vector()) / len(pts)
        aim = (mw.to_3x3() @ Vector((0, 1, 0))).normalized() + Vector((0, 0, -1.6))
        ld = bpy.data.lights.new("DeskLamp", "SPOT")
        ld.energy, ld.color, ld.spot_size, ld.spot_blend, ld.shadow_soft_size = 100, (1.0, 0.78, 0.52), math.radians(95), 0.6, 0.03
        lo = bpy.data.objects.new("DeskLamp", ld)
        lo.location = c - aim.normalized() * 0.01
        lo.rotation_euler = aim.to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
        m = o.data.materials[mats[0]].copy()
        o.data.materials[mats[0]] = m
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Emission Color"].default_value = (1.0, 0.8, 0.55, 1.0)
        b.inputs["Emission Strength"].default_value = 18
        print("LAMP desk lamp on at", tuple(round(v, 2) for v in three(c)))
        return three(c)


# ------------------------------------------------------------------ made light enough for the web
# Share of the triangles each asset keeps; the scans carry far more than a phone needs at this distance.
# About 45k triangles in all, so props.glb stays near half a megabyte.
RATIO = {
    "cardboard_box_01": 0.02, "plastic_crate_03": 0.096, "dell_p2314h": 0.12, "tool_cart": 0.102, "desk_lamp_arm_01": 0.072,
    "power_box_01": 0.072, "lipo_battery_safe_bag": 0.054, "mechanical_keyboard": 0.18, "metal_tool_chest": 0.132,
    "hand_truck": 0.114, "ammo_box": 0.3, "plastic_container": 0.15, "modular_electric_cables": 0.18,
    "drone_lipo_battery_4s": 0.12, "plastic_jerrycan": 0.12, "industrial_pastic_container": 0.12, "metal_stool_02": 0.132,
    "worn_metal_rack": 0.36, "clipboard": 0.09, "plastic_crate_02": 0.12, "lubricant_spray": 0.12, "pliers": 0.15,
    "screwdriver": 0.18, "measuring_tape_01": 0.21, "bench_vice_01": 0.36, "fire_alarm": 0.21, "combination_wrench": 0.24,
    "pelican_case": 0.7, "euro_container": 0.7, "organizer": 1.0, "metal_toolbox": 0.16,
}


def decimate():
    """Collapses every asset's own mesh once; all its copies share that mesh, so they follow."""
    for name, (meshes, _) in cache.items():
        r = RATIO.get(name, 1.0)
        if r >= 1.0:
            continue
        for o in meshes:
            if len(o.data.polygons) < 40:
                continue
            scene.collection.objects.link(o)
            mod = o.modifiers.new("lighter", "DECIMATE")
            mod.ratio, mod.use_collapse_triangulate = r, True
            low = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            o.modifiers.remove(mod)
            old = o.data
            old.user_remap(low)
            scene.collection.objects.unlink(o)
    report()


def _textured(m):
    return any(n.type == "TEX_IMAGE" and n.image is not None for n in m.node_tree.nodes)


def _atlas(reps, size, pad=6):
    """Gives every material one tile of the atlas and maps the meshes' own UVs into it.

    The scans come with clean UV layouts; unwrapping the lighter meshes again shatters them into
    thousands of slivers. A tile's size follows the surface it covers; plain colours get a speck."""
    info = {}
    for o in reps:
        me = o.data
        src = next((l for l in me.uv_layers if l.active_render), None)
        k = o.matrix_world.to_scale()
        k = (abs(k.x) + abs(k.y) + abs(k.z)) / 3
        for p in me.polygons:
            m = me.materials[p.material_index]
            d = info.setdefault(m.name, {"area": 0.0, "lo": [9e9, 9e9], "hi": [-9e9, -9e9], "tex": _textured(m) and src is not None})
            d["area"] += p.area * k * k
            if src is not None:
                for li in p.loop_indices:
                    u, v = src.data[li].uv
                    d["lo"] = [min(d["lo"][0], u), min(d["lo"][1], v)]
                    d["hi"] = [max(d["hi"][0], u), max(d["hi"][1], v)]

    def dims(d, density):
        if not d["tex"] or d["area"] <= 0:
            return 8, 8
        wu, wv = max(d["hi"][0] - d["lo"][0], 1e-3), max(d["hi"][1] - d["lo"][1], 1e-3)
        side = density * math.sqrt(d["area"])
        a = math.sqrt(max(0.125, min(8.0, wu / wv)))
        return max(8, min(size // 2, int(side * a))), max(8, min(size // 2, int(side / a)))

    def shelf(density):
        tiles = sorted(((dims(d, density), name) for name, d in info.items()), key=lambda t: -t[0][1])
        x = y = row = 0
        spot = {}
        for (w, h), name in tiles:
            if x + w > size:
                x, y, row = 0, y + row + pad, 0
            spot[name] = (x, y, w, h)
            x += w + pad
            row = max(row, h)
        return spot if y + row <= size else None

    lo, hi, best = 1.0, 4096.0, None
    for _ in range(18):
        mid = (lo + hi) / 2
        got = shelf(mid)
        lo, hi, best = (mid, hi, got) if got else (lo, mid, best)
    print("ATLAS props", len(info), "tiles at", round(lo), "texels per metre")
    for o in reps:
        me = o.data
        src = next((l for l in me.uv_layers if l.active_render), None)
        dst = me.uv_layers.new(name="Atlas", do_init=False)
        if src is not None:
            src.active_render = True
        for p in me.polygons:
            name = me.materials[p.material_index].name
            d, (x, y, w, h) = info[name], best[name]
            for li in p.loop_indices:
                if d["tex"]:
                    u, v = src.data[li].uv
                    fu = (u - d["lo"][0]) / max(d["hi"][0] - d["lo"][0], 1e-6)
                    fv = (v - d["lo"][1]) / max(d["hi"][1] - d["lo"][1], 1e-6)
                else:
                    fu = fv = 0.5
                dst.data[li].uv = ((x + 0.5 + fu * (w - 1)) / size, (y + 0.5 + fv * (h - 1)) / size)
        me.uv_layers.active = dst
    return {name: best[name] for name, d in info.items() if not d["tex"]}


def _srgb(c):
    return c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def _specks(img, specks, colours, size):
    """Paints each plain colour's tile by hand. Its faces all sit on one point of the tile, so they
    cover no pixel and the bake leaves the tile to the margin of whatever lies next to it."""
    px = list(img.pixels)
    for name, (x, y, w, h) in specks.items():
        rgb = [_srgb(max(0.0, min(1.0, v))) for v in colours.get(name, (0.3, 0.3, 0.3))]
        for j in range(y, y + h):
            for i in range(x, x + w):
                o = (j * size + i) * 4
                px[o:o + 3] = rgb
    img.pixels = px


def bake_color(path, size):
    """The colour of every asset, its scanned textures included, into one picture. Copies share their spot in it."""
    reps = {}
    for o in made:
        reps.setdefault(o.data.name, o)
    reps = list(reps.values())
    img = bpy.data.images.new("props-color", size, size, alpha=False)
    spare = None
    for o in reps:                                     # a part without a material bakes as plain grey
        me = o.data
        if not me.materials or any(m is None or not m.use_nodes for m in me.materials):
            if spare is None:
                spare = bpy.data.materials.new("PropsSpare")
                spare.use_nodes = True
                spare.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.3, 0.3, 0.3, 1)
            if not me.materials:
                me.materials.append(spare)
            for i, m in enumerate(me.materials):
                if m is None or not m.use_nodes:
                    me.materials[i] = spare
    specks = _atlas(reps, size)
    mats = {m for o in reps for m in o.data.materials if m}
    plain = {}                                                        # read before the emission nodes go in
    for m in mats:
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if b is not None:
            plain[m.name] = tuple(b.inputs["Base Color"].default_value)[:3]
    for m in mats:
        nt = m.node_tree
        b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        em = nt.nodes.new("ShaderNodeEmission")
        if b is not None and b.inputs["Base Color"].links:
            nt.links.new(b.inputs["Base Color"].links[0].from_socket, em.inputs["Color"])
        elif b is not None:
            em.inputs["Color"].default_value = b.inputs["Base Color"].default_value
        nt.links.new(em.outputs[0], out.inputs["Surface"])
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        nt.nodes.active = t
    # Cycles bakes one object at a time and reloads every picture for each, so bake one joined stand-in.
    # Each part's own UV is renamed "Src" first, so the join keeps it.
    stand = []
    for o in reps:
        c = o.copy()
        c.data = o.data.copy()
        me = c.data
        render = next((l for l in me.uv_layers if l.active_render), None)
        if render is not None and render.name != "Atlas":
            render.name = "Src"
        scene.collection.objects.link(c)
        stand.append(c)
    for m in mats:
        for n in m.node_tree.nodes:
            if n.type in ("UVMAP", "NORMAL_MAP") and getattr(n, "uv_map", "") not in ("", "Atlas"):
                n.uv_map = "Src"
    bpy.ops.object.select_all(action="DESELECT")
    for c in stand:
        c.select_set(True)
    bpy.context.view_layer.objects.active = stand[0]
    bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active
    one.data.uv_layers.active = one.data.uv_layers["Atlas"]
    one.data.uv_layers["Src"].active_render = True
    keep = (scene.cycles.samples, scene.render.bake.margin)
    scene.cycles.samples, scene.render.bake.margin = 8, 8
    bpy.ops.object.bake(type="EMIT", use_clear=True)
    scene.cycles.samples, scene.render.bake.margin = keep
    bpy.data.objects.remove(one)
    _specks(img, specks, plain, size)
    print("SPECKS painted", len(specks))
    img.filepath_raw, img.file_format = path, "PNG"
    img.save()
    print("BAKED props colour", size, "from", len(reps), "meshes")
    return img


def join(color):
    """All copies into one object Props in world space, UV Atlas on the colour picture.

    Their light is baked into the corners later (colour attributes Shut and Open): the props are
    small, so their own vertices carry it well, and no second UV or light picture is needed."""
    for o in made:
        o.data = o.data.copy()
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
        me = o.data
        bulb = {i for i, mt in enumerate(me.materials) if mt and mt.name.startswith("desk_lamp_arm_01_light")}
        flags = [p.material_index in bulb for p in me.polygons]
        me.materials.clear()
        me.materials.append(BAKED)
        me.materials.append(BULB)
        for p, on in zip(me.polygons, flags):
            p.material_index = 1 if on else 0
    bpy.ops.object.select_all(action="DESELECT")
    for o in made:
        o.select_set(True)
    bpy.context.view_layer.objects.active = made[0]
    bpy.ops.object.join()
    props = bpy.context.view_layer.objects.active
    props.name = props.data.name = "Props"
    for k in list(props.keys()):
        del props[k]
    me = props.data
    for name in [l.name for l in me.uv_layers if l.name != "Atlas"]:   # by name: removing shifts the others
        me.uv_layers.remove(me.uv_layers[name])
    me.uv_layers["Atlas"].active_render = True
    for name in ("Shut", "Open", "Night"):
        me.color_attributes.new(name, "FLOAT_COLOR", "POINT")
    for m in (BAKED, BULB):
        m.node_tree.nodes["Color"].image = color
    print("MESH Props", sum(len(p.vertices) - 2 for p in me.polygons), "tris", len(me.vertices), "vertices")
    return props


def _material(name, glow=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage")
    t.name = "Color"
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "Atlas"
    nt.links.new(uv.outputs[0], t.inputs[0])
    nt.links.new(t.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.8
    if glow:
        b.inputs["Emission Color"].default_value = (1.0, 0.8, 0.55, 1.0)
        b.inputs["Emission Strength"].default_value = glow
    return m


BAKED = _material("PropsBaked")
BULB = _material("PropsBulb", 18.0)


def report():
    by = {}
    for o in made:
        by[o["asset"]] = by.get(o["asset"], 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    for k, v in sorted(by.items(), key=lambda kv: -kv[1]):
        print("TRIS %-30s %7d" % (k, v))
    print("TRIS total", sum(by.values()))
