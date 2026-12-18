"""Before/after preview of the hangar with Poly Haven props, rendered in Cycles.

blender -b <hangar.blend> --python preview.py -- <before|after> <outdir> <assets dir> <quadplane.blend> [cams] [samples]
Coordinates are three.js (x right, y up, z towards the door); P() converts them to Blender.
"""
import bpy, sys, os, glob, math
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index("--") + 1:]
MODE, OUT, ASSETS, QP = args[:4]
ONLY = args[4].split(",") if len(args) > 4 and args[4] != "all" else None
SAMPLES = int(args[5]) if len(args) > 5 else 160
os.makedirs(OUT, exist_ok=True)
scene = bpy.context.scene


def P(x, y, z):
    return Vector((x, -z, y))


def three(v):
    return (v.x, v.z, -v.y)


# ------------------------------------------------------------------ render setup
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "OPTIX"
scene.cycles.device = "GPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.denoiser = "OPENIMAGEDENOISE"
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 5
scene.render.resolution_x, scene.render.resolution_y = 1600, 900
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass
scene.use_nodes = False

# door shut, lamps on: the light most of the tour is seen in
bpy.data.objects["Sun"].hide_render = True
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.0
for n in ("Door_L", "Door_R"):
    bpy.data.objects[n].location.x = 0

# lamp tubes glow, screens show their dark blue page
glow = bpy.data.objects["Glow"]
glow.hide_render = False
m = glow.data.materials[0] if glow.data.materials else bpy.data.materials.new("Glow")
m.use_nodes = True
b = m.node_tree.nodes["Principled BSDF"]
b.inputs["Emission Color"].default_value = (1.0, 0.92, 0.8, 1)
b.inputs["Emission Strength"].default_value = 12
if not glow.data.materials:
    glow.data.materials.append(m)

# ------------------------------------------------------------------ golden hour (LIGHTING=golden)
# A low amber sun from the front right, a physical sky, lamps turned down, cool fill in the shade.
GOLDEN = os.environ.get("LIGHTING") == "golden"
SUN_ELEV = float(os.environ.get("SUN_ELEV", 22))       # degrees above the horizon
SUN_AZ = float(os.environ.get("SUN_AZ", 28))           # degrees from +x (right) towards +z (the door)
EXPOSURE = float(os.environ.get("EXPOSURE", 0.2))
if GOLDEN:
    e, a = math.radians(SUN_ELEV), math.radians(SUN_AZ)
    to_sun = P(math.cos(e) * math.cos(a), math.sin(e), math.cos(e) * math.sin(a))
    sun = bpy.data.objects["Sun"]
    sun.hide_render = False
    sun.rotation_euler = (-to_sun).to_track_quat("-Z", "Y").to_euler()
    sun.data.energy, sun.data.color, sun.data.angle = 4.2, (1.0, 0.56, 0.28), math.radians(0.8)
    wt = scene.world.node_tree
    sky = wt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = False
    sky.sun_elevation = e
    sky.sun_rotation = math.atan2(to_sun.y, to_sun.x) - math.pi / 2   # Nishita measures from +y
    sky.air_density, sky.dust_density, sky.ozone_density = 1.0, 3.0, 1.0
    bg = wt.nodes["Background"]
    wt.links.new(sky.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.06
    for o in bpy.data.objects:
        if o.type != "LIGHT":
            continue
        n, l = o.name, o.data
        if n.startswith("Lamp"):
            l.energy, l.color = 20, (1.0, 0.84, 0.66)
        elif n.startswith("Stage"):
            l.energy, l.color = 18, (1.0, 0.86, 0.7)
        elif n.startswith("Fill"):
            l.energy, l.color = 5.0, (0.76, 0.83, 1.0)            # pale roof bounce, a little cold
        elif n.startswith("Window"):
            l.energy, l.color = 22, (0.66, 0.72, 1.0)             # dusk sky through the high windows
    # the high windows are lit panels in the bake; at dusk make them glass so the low sun comes through
    glass = bpy.data.materials.new("WindowGlass")
    glass.use_nodes = True
    gt = glass.node_tree
    gt.nodes.remove(gt.nodes["Principled BSDF"])
    mix = gt.nodes.new("ShaderNodeMixShader"); mix.inputs[0].default_value = 0.08
    gt.links.new(gt.nodes.new("ShaderNodeBsdfTransparent").outputs[0], mix.inputs[1])
    gl = gt.nodes.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = 0.04
    gt.links.new(gl.outputs[0], mix.inputs[2])
    gt.links.new(mix.outputs[0], gt.nodes["Material Output"].inputs["Surface"])
    gm = glow.data
    gm.materials.append(glass)
    panes = 0
    for p in gm.polygons:
        c = three(glow.matrix_world @ p.center)
        if abs(c[0]) > 5.6:                                  # on the side walls: window, not lamp
            p.material_index = len(gm.materials) - 1
            panes += 1
    print("GOLDEN window panes", panes)
    # the outer wall skin runs on behind each pane: cut it out so the sun gets in
    import bmesh
    rects = []
    for p in gm.polygons:
        if p.material_index == len(gm.materials) - 1:
            vs = [three(glow.matrix_world @ gm.vertices[i].co) for i in p.vertices]
            rects.append((1 if vs[0][0] > 0 else -1, min(v[1] for v in vs), max(v[1] for v in vs), min(v[2] for v in vs), max(v[2] for v in vs)))
    for name in ("Hangar", "_hidden"):
        ob = bpy.data.objects[name]
        bm = bmesh.new(); bm.from_mesh(ob.data)
        cut = 0
        for side, y0, y1, z0, z1 in rects:
            def skin():
                return [f for f in bm.faces if side * three(ob.matrix_world @ f.calc_center_median())[0] > 5.97 and abs(f.normal.x) > 0.9]
            for co, no in ((P(0, y0, 0), Vector((0, 0, 1))), (P(0, y1, 0), Vector((0, 0, 1))), (P(0, 0, z0), Vector((0, 1, 0))), (P(0, 0, z1), Vector((0, 1, 0)))):
                fs = skin()
                geom = list({e for f in fs for e in f.edges}) + fs + list({v for f in fs for v in f.verts})
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
            gone = [f for f in skin() if (c := three(ob.matrix_world @ f.calc_center_median())) and y0 < c[1] < y1 and z0 < c[2] < z1]
            cut += len(gone)
            bmesh.ops.delete(bm, geom=gone, context="FACES")
        bm.to_mesh(ob.data); bm.free()
        print("GOLDEN wall cut behind panes", name, cut)
    b = glow.data.materials[0].node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Strength"].default_value = 5
    b.inputs["Emission Color"].default_value = (1.0, 0.82, 0.62, 1)
    scene.view_settings.exposure = EXPOSURE
    if os.environ.get("DOOR") == "open":
        for n, s in (("Door_L", -1), ("Door_R", 1)):
            bpy.data.objects[n].location.x = s * 3.5
    print("GOLDEN sun elev", SUN_ELEV, "az", SUN_AZ, "exposure", EXPOSURE, "door", os.environ.get("DOOR", "shut"))


def emissive(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = strength
    b.inputs["Roughness"].default_value = 0.25
    return m


screen_mat = emissive("Screen", (0.009, 0.026, 0.035), 1.0)
for o in list(bpy.data.objects):
    if o.type == "EMPTY" and o.name.startswith("Screen_"):
        bpy.ops.mesh.primitive_plane_add(size=1)
        p = bpy.context.object
        p.matrix_world = o.matrix_world @ Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Translation((0, 0, 0.0005))
        p.scale = (o["width"], o["height"], 1)
        p.data.materials.append(screen_mat)

# the quadplane on its cart, with its baked paint (color, surface = AO/rough/metal, normal)
def image(path, data=False):
    i = bpy.data.images.load(path)
    if data:
        i.colorspace_settings.name = "Non-Color"
    return i


before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=os.path.join(QP, "quadplane.raw.glb"))
paint = bpy.data.materials.new("Paint")
paint.use_nodes = True
nt = paint.node_tree
b = nt.nodes["Principled BSDF"]
col = nt.nodes.new("ShaderNodeTexImage"); col.image = image(os.path.join(QP, "color.png"))
srf = nt.nodes.new("ShaderNodeTexImage"); srf.image = image(os.path.join(QP, "surface.png"), True)
shd = nt.nodes.new("ShaderNodeTexImage"); shd.image = image(os.path.join(QP, "shade.png"), True)
nrm = nt.nodes.new("ShaderNodeTexImage"); nrm.image = image(os.path.join(QP, "normal.png"), True)
sep = nt.nodes.new("ShaderNodeSeparateColor")
mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1
nm = nt.nodes.new("ShaderNodeNormalMap")
nt.links.new(srf.outputs[0], sep.inputs[0])
nt.links.new(col.outputs[0], mul.inputs[6]); nt.links.new(shd.outputs[0], mul.inputs[7])
nt.links.new(mul.outputs[2], b.inputs["Base Color"])
nt.links.new(sep.outputs[1], b.inputs["Roughness"]); nt.links.new(sep.outputs[2], b.inputs["Metallic"])
nt.links.new(nrm.outputs[0], nm.inputs["Color"]); nt.links.new(nm.outputs[0], b.inputs["Normal"])
for o in bpy.data.objects:
    if o in before:
        continue
    if o.type == "MESH":
        o.data.materials.clear()
        o.data.materials.append(paint)
    if o.parent is None:
        o.location.z += 0.70


# ------------------------------------------------------------------ out with the old props
REMOVE = {  # three.js boxes: x0, x1, y0, y1, z0, z1
    "rack": (-5.32, -3.68, -0.01, 2.3, -6.40, -5.78),
    "vice": (-0.46, -0.22, 0.895, 1.1, -5.98, -5.62),
    "stool": (-4.9, -4.1, -0.01, 0.7, -0.05, 0.75),
    "notebook": (-5.33, -5.06, 0.7595, 0.8, -1.33, -1.07),
    "chest top": (-5.9, -5.28, 0.947, 1.3, 3.7, 4.75),
    "bench carton": (0.9, 1.34, 0.29, 0.52, -6.25, -5.83),
    "door crate": (-5.45, -4.35, -0.01, 0.66, 5.65, 6.55),
}
SCREENS = [("ai-gcs", 0.9, -5.48, 105), ("akasha", 0.0, -5.58, 90), ("hris", -0.9, -5.48, 75)]   # as in build_hangar.py
for _n, _z, _x, _yaw in SCREENS:                                             # the home-made monitors, stand, leads
    REMOVE["monitor " + _n] = (-5.78, -5.25, 0.757, 1.6, _z - 0.5, _z + 0.5)
SF = os.path.join(os.path.dirname(ASSETS), "sf_in")
DOWNLOADS = r"D:/Semester 6/Web Portofolio/my-portfolio/assets-src/downloads"
REMOVE["pc"] = (-5.75, -5.25, -0.01, 0.5, 1.0, 1.3)
for _z in (0.62, -0.5):                                                      # home-made keyboards; mice and leads stay
    REMOVE["keyboard %.2f" % _z] = (-5.25, -5.08, 0.7585, 0.8, _z - 0.23, _z + 0.23)


def inside(c, b):
    return b[0] < c[0] < b[1] and b[2] < c[1] < b[3] and b[4] < c[2] < b[5]


def strip_props():
    import bmesh
    for name in ("Hangar", "_hidden", "_late"):
        o = bpy.data.objects[name]
        bm = bmesh.new()
        bm.from_mesh(o.data)
        # the monitor boxes reach down to the desk top: keep its big face
        gone = [f for f in bm.faces if any(inside(three(o.matrix_world @ f.calc_center_median()), b)
                                           and (f.calc_area() < 0.5 or not k.startswith("monitor")) for k, b in REMOVE.items())]
        bmesh.ops.delete(bm, geom=gone, context="FACES")
        bm.to_mesh(o.data)
        bm.free()
        print("REMOVED", name, len(gone))


# ------------------------------------------------------------------ in with the scanned ones
cache = {}
SCALE = {"steel_frame_shelves_01": 0.1}   # this one is stored ten times too big


def load(name):
    """Imports a Poly Haven glTF once; returns its meshes, centred on the bottom of their box."""
    if name in cache:
        return cache[name]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(ASSETS, name, "*.gltf"))[0])
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH" and not o.name.startswith("Icosphere")]
    scale = SCALE.get(name, 1.0)
    for o in meshes:
        o.data.transform(Matrix.Scale(scale, 4) @ o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix()
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o)
    pts = [v.co for o in meshes for v in o.data.vertices]
    lo = Vector([min(p[k] for p in pts) for k in range(3)])
    hi = Vector([max(p[k] for p in pts) for k in range(3)])
    shift = Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    for o in meshes:
        o.data.transform(shift)
        scene.collection.objects.unlink(o)
    size = hi - lo
    cache[name] = (meshes, (size.x, size.z, size.y))
    print("ASSET", name, "w %.3f h %.3f d %.3f" % cache[name][1], "tris", sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons))
    return cache[name]


def sketchfab(name, longest, drop=()):
    """Imports a Sketchfab GLB from the downloads folder, without the parts named in `drop`,
    scaled so its longest side is `longest` metres, centred on the bottom of its box like load()."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(DOWNLOADS, name + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH" and not any(o.name.startswith(d) for d in drop)]
    world = {o: o.matrix_world.copy() for o in meshes}
    for o in meshes:
        o.data = o.data.copy()
        o.data.transform(world[o])
    for o in meshes:
        o.parent = None
        o.matrix_world = Matrix()
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o)
    pts = [v.co for o in meshes for v in o.data.vertices]
    lo = Vector([min(p[k] for p in pts) for k in range(3)])
    hi = Vector([max(p[k] for p in pts) for k in range(3)])
    s = longest / max(hi - lo)
    m = Matrix.Scale(s, 4) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    for o in meshes:
        o.data.transform(m)
        scene.collection.objects.unlink(o)
    size = (hi - lo) * s
    cache[name] = (meshes, (size.x, size.z, size.y))
    print("SKETCHFAB", name, "w %.3f h %.3f d %.3f" % cache[name][1], "tris", sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons))


def place(name, at, yaw=0.0, tilt=(0.0, 0.0), scale=1.0, parts=None, drop=0.0):
    """Stands the asset with the middle of its base on `at` (three.js), turned by yaw degrees about up."""
    meshes, _ = load(name)
    if parts:
        meshes = [o for o in meshes if any(o.name.startswith(p) for p in parts)]
    m = Matrix.Translation(P(*at) - Vector((0, 0, drop))) @ Matrix.Rotation(math.radians(yaw), 4, "Z") \
        @ Matrix.Rotation(math.radians(tilt[0]), 4, "X") @ Matrix.Rotation(math.radians(tilt[1]), 4, "Y") @ Matrix.Scale(scale, 4)
    for o in meshes:
        c = o.copy()
        c.matrix_world = m
        scene.collection.objects.link(c)
    return cache[name][1]


def mount(name, part, at, yaw=0.0):
    """Puts one piece of a kit flat on a wall: the middle of its back on `at` (three.js)."""
    meshes, _ = load(name)
    o = next(m for m in meshes if m.name == part or m.name.startswith(part + "."))
    xs, ys, zs = ([v.co[k] for v in o.data.vertices] for k in range(3))
    back = Vector(((min(xs) + max(xs)) / 2, max(ys), (min(zs) + max(zs)) / 2))
    c = o.copy()
    c.matrix_world = Matrix.Translation(P(*at)) @ Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Translation(-back)
    scene.collection.objects.link(c)


def dell_monitors():
    """Sketchfab Dell P2314H (CC-BY, dub), scaled so its panel fills each Screen_* anchor; the stand drops to the desk."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SF, "monitor", "source", "dell_rend5.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    world = {o: o.matrix_world.copy() for o in meshes}                        # read them all before any parent moves
    for o in meshes:
        o.data = o.data.copy()
        o.data.transform(world[o])
    for o in meshes:
        o.parent = None
        o.matrix_world = Matrix()
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o)
    def ext(o):
        return [(min(v.co[k] for v in o.data.vertices), max(v.co[k] for v in o.data.vertices)) for k in range(3)]
    # names change on import (the hangar file has its own Plane.004), so find parts by shape:
    # the picture is a flat sheet as wide as the screen; the glass is the frontmost full-size shell
    panel = next(o for o in meshes if (e := ext(o)) and e[0][1] - e[0][0] < 0.01 and e[1][1] - e[1][0] > 4.0 and e[2][1] - e[2][0] > 2.3)
    shells = [o for o in meshes if (e := ext(o)) and e[1][1] - e[1][0] > 4.3 and e[2][1] - e[2][0] > 2.5]
    xs, ys, zs = ([v.co[k] for v in panel.data.vertices] for k in range(3))
    front = max(v.co.x for o in shells for v in o.data.vertices)
    centre = Vector((front, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2))   # anchor lies 1.5 mm in front of the glass
    s = 0.87 / (max(ys) - min(ys))
    low = lambda o: min((v.co.z for v in o.data.vertices), default=9) < 3.0      # base, column, feet, lead
    floor = min(v.co.z for o in meshes for v in o.data.vertices)
    for o in meshes:
        scene.collection.objects.unlink(o)
    for name, z, x, yaw in SCREENS:
        nx, nz = math.sin(math.radians(yaw)), math.cos(math.radians(yaw))
        m = Matrix.Translation(P(x, 1.27, z)) @ Matrix.Rotation(math.radians(yaw - 90), 4, "Z") @ Matrix.Scale(s, 4) @ Matrix.Translation(-centre)
        drop = (1.27 + (floor - centre.z) * s) - 0.758
        print("DELL", name, "scale %.4f" % s, "stand drop %.3f" % drop, "centre", tuple(round(v, 3) for v in centre), "floor %.3f" % floor, "panel z", round(min(zs), 3), round(max(zs), 3), "y", round(min(ys), 3), round(max(ys), 3))
        for o in meshes:
            c = o.copy()
            c.matrix_world = (Matrix.Translation((0, 0, -drop)) if low(o) else Matrix()) @ m
            scene.collection.objects.link(c)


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


def add_props():
    # storage corner, back left: an industrial rack, a stack of totes beside it
    w, h, d = load("worn_metal_rack")[1]
    RX, RZ = -4.8, -6.5 + d / 2 + 0.03
    place("worn_metal_rack", (RX, 0, RZ))
    lv = levels("worn_metal_rack")
    print("LEVELS", lv)
    lv = [y + 0.003 for y in lv if y < h - 0.05] + [h + 0.003]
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

    # control desk: stool, clipboard, notepads
    place("metal_stool_02", (-4.45, 0, 0.35), 15)
    place("clipboard", (-5.2, 0.758, -1.2), -14)
    place("office_notepads", (-5.28, 0.758, -0.86), 80, parts=["office_notepads_yellow_pad", "office_notepads_sticky_stack"])

    # left wall by the door: a real tool chest on the roller cabinet, a hand truck by the door
    place("metal_tool_chest", (-5.6, 0.946, 4.15), 90)
    place("hand_truck", (-4.3, 0, 6.3), 160)
    for x, z, y, yaw in ((-5.6, 5.95, 0, 90), (-5.6, 6.45, 0, 87), (-5.6, 6.2, 0.266, 95)):   # red crates in the door corner
        place("plastic_crate_03", (x, y, z), yaw)

    # wiring that goes somewhere: an isolator beside the breaker box, a junction box on the conduit,
    # outlets above the bench, a light switch by the door
    W = -6.5
    mount("modular_electric_cables", "cable_box_3way", (-2.2, 1.28, W), 0)
    mount("modular_electric_cables", "cable_plug_4x", (-1.0, 1.1, W), 0)
    mount("modular_electric_cables", "cable_straight_short", (-1.0, 1.215, W), 0)
    mount("modular_electric_cables", "cable_plug_covered", (0.9, 1.1, W), 0)
    mount("modular_electric_cables", "cable_straight_short", (0.9, 1.215, W), 0)
    mount("modular_electric_cables", "cable_lightswitch_double", (-6.0, 1.25, 5.25), 90)
    place("desk_lamp_arm_01", (-5.5, 0.758, -1.5), -110, drop=0.088)   # shade points along +y in the file
    place("tool_cart", (3.55, 0, -6.08), 0)
    dell_monitors()
    sketchfab("office_pc", 0.476)                                            # front faces +y in the file
    place("office_pc", (-5.5, 0, 1.15), -90)
    sketchfab("mechanical_keyboard", 0.44, drop=("wire_", "usb_"))           # our own leads already run to the back
    for z in (0.62, -0.5):
        place("mechanical_keyboard", (-5.165, 0.758, z), 90)
    sketchfab("lipo_battery_safe_bag", 0.21)
    place("lipo_battery_safe_bag", (1.22, 0.9, -5.86), 255)   # print reads from the room
    sketchfab("drone_lipo_battery_4s", 0.19, drop=("Plane bg_floor",))      # body about 12 cm, leads included
    place("drone_lipo_battery_4s", (0.72, 0.9, -5.72), 30, tilt=(0, 90), drop=-0.027)   # laid on its side

    # under the workbench: ammo cans for batteries and small parts, where the carton was
    for x, yaw in ((0.98, 0), (1.09, 3), (1.2, -4)):
        place("ammo_box", (x, 0.293, -6.0), yaw)


# ------------------------------------------------------------------ materials that tell paint, bare metal, rubber, wood and concrete apart
TEX = os.path.join(os.path.dirname(ASSETS), "tex")


def textured(m, folder, tile, rough=(0.0, 1.0), bump=1.0, vary=1.0, own=False):
    """Keeps the material's colour, takes its variation, roughness and relief from a scanned surface."""
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    base = tuple(b.inputs["Base Color"].default_value)
    co = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / tile,) * 3
    nt.links.new(co.outputs["Object"], mp.inputs[0])

    def img(f, data):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images.load(os.path.join(TEX, folder, f))
        if data:
            n.image.colorspace_settings.name = "Non-Color"
        n.projection, n.projection_blend = "BOX", 0.25
        nt.links.new(mp.outputs[0], n.inputs[0])
        return n
    dif, rgh, nor = img("Diffuse.jpg", False), img("Rough.jpg", True), img("nor_gl.jpg", True)
    # the scan's own colour, normalised so its average is 1, times ours
    px = dif.image.pixels[:]
    # pixels hold the stored sRGB values; the shader sees them in linear light, so average them there
    mean = [sum(v ** 2.2 for v in px[k::4 * 97]) / len(px[k::4 * 97]) for k in range(3)]
    if own:   # keep the scan's hue, match only its brightness to ours
        lum = lambda c: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
        mean, base = (lum(mean),) * 3, (lum(base),) * 3 + (1.0,)
    norm = nt.nodes.new("ShaderNodeMix"); norm.data_type = "RGBA"; norm.blend_type = "DIVIDE"; norm.inputs[0].default_value = 1
    norm.inputs[7].default_value = (*mean, 1)
    nt.links.new(dif.outputs[0], norm.inputs[6])
    mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1
    mul.inputs[6].default_value = base
    soft = nt.nodes.new("ShaderNodeMix"); soft.data_type = "RGBA"; soft.inputs[0].default_value = vary
    soft.inputs[6].default_value = (1, 1, 1, 1)
    if own:
        hs = nt.nodes.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = 0.78
        nt.links.new(norm.outputs[2], hs.inputs["Color"]); nt.links.new(hs.outputs[0], soft.inputs[7])
    else:
        nt.links.new(norm.outputs[2], soft.inputs[7])
    nt.links.new(soft.outputs[2], mul.inputs[7])
    nt.links.new(mul.outputs[2], b.inputs["Base Color"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[3].default_value, mr.inputs[4].default_value = rough
    nt.links.new(rgh.outputs[0], mr.inputs[0])
    nt.links.new(mr.outputs[0], b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = bump
    nt.links.new(nor.outputs[0], nm.inputs["Color"])
    nt.links.new(nm.outputs[0], b.inputs["Normal"])


WORN = {  # what each flat colour is made of underneath
    "steel": "paint", "pale": "paint", "casered": "plastic", "white": "plastic", "tote": "plastic",
    "green": "plastic", "blue": "plastic", "grey": "plastic", "black": "plastic", "dark": "plastic",
    "yellow": "plastic", "red": "plastic", "rubber": "plastic",
}


def worn(m, kind):
    """Use, not age: grime in the corners, rubbed edges, uneven gloss, faint smudges."""
    if not m:
        return
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    base = tuple(b.inputs["Base Color"].default_value)
    r0 = b.inputs["Roughness"].default_value
    N = nt.nodes.new
    L = nt.links.new

    def math(op, a, c=None):
        n = N("ShaderNodeMath"); n.operation = op; n.use_clamp = op in ("MULTIPLY_ADD",)
        for i, v in enumerate((a, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L(v, n.inputs[i])
        return n.outputs[0]

    def ramp(v, lo, hi, to=(0.0, 1.0)):
        n = N("ShaderNodeMapRange"); n.clamp = True
        L(v, n.inputs[0]); n.inputs[1].default_value, n.inputs[2].default_value = lo, hi
        n.inputs[3].default_value, n.inputs[4].default_value = to
        return n.outputs[0]

    ao = N("ShaderNodeAmbientOcclusion"); ao.only_local = True; ao.samples = 8; ao.inputs["Distance"].default_value = 0.06
    grime = ramp(ao.outputs["AO"], 0.2, 1.0, (0.55, 1.0))                     # darker where parts meet
    bev = N("ShaderNodeBevel"); bev.samples = 8; bev.inputs["Radius"].default_value = 0.012
    geo = N("ShaderNodeNewGeometry")
    dot = N("ShaderNodeVectorMath"); dot.operation = "DOT_PRODUCT"
    L(bev.outputs[0], dot.inputs[0]); L(geo.outputs["Normal"], dot.inputs[1])
    co = N("ShaderNodeTexCoord")
    nz = N("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 45; nz.inputs["Detail"].default_value = 6
    L(co.outputs["Object"], nz.inputs["Vector"])
    edge = math("MULTIPLY", ramp(dot.outputs["Value"], 0.999, 0.93), ramp(nz.outputs["Fac"], 0.47, 0.6))
    sm = N("ShaderNodeTexImage"); sm.image = bpy.data.images.load(os.path.join(TEX, "worn_concrete_floor", "Rough.jpg"), check_existing=True)
    sm.image.colorspace_settings.name = "Non-Color"; sm.projection, sm.projection_blend = "BOX", 0.3
    mp = N("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (2.2,) * 3
    L(co.outputs["Object"], mp.inputs[0]); L(mp.outputs[0], sm.inputs[0])
    smudge = ramp(sm.outputs[0], 0.3, 0.8)

    col = N("ShaderNodeMix"); col.data_type = "RGBA"; col.blend_type = "MULTIPLY"; col.inputs[0].default_value = 1
    col.inputs[6].default_value = base
    shade = N("ShaderNodeCombineColor")
    sep = N("ShaderNodeSeparateXYZ"); L(geo.outputs["Position"], sep.inputs[0])
    dust = ramp(sep.outputs["Z"], 0.0, 0.3, (0.8, 1.0))                     # scuffed and dusty near the floor
    dim = math("MULTIPLY", math("MULTIPLY", grime, dust), ramp(smudge, 0, 1, (1.0, 0.8)))
    for i in range(3):
        L(dim, shade.inputs[i])
    L(shade.outputs[0], col.inputs[7])
    out = N("ShaderNodeMix"); out.data_type = "RGBA"; L(edge, out.inputs[0]); L(col.outputs[2], out.inputs[6])
    if kind == "paint":   # chipped paint shows grey steel
        out.inputs[7].default_value = (0.42, 0.42, 0.41, 1)
        L(edge, b.inputs["Metallic"])
    else:                 # rubbed plastic goes paler and duller
        out.inputs[7].default_value = tuple(min(1, c * 1.25 + 0.06) for c in base[:3]) + (1,)
    L(out.outputs[2], b.inputs["Base Color"])
    rough = math("ADD", ramp(smudge, 0, 1, (r0 - 0.12, r0 + 0.22)), math("MULTIPLY", edge, 0.12 if kind == "plastic" else -0.1))
    L(rough, b.inputs["Roughness"])
    bump = N("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.04
    fine = N("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 900
    L(co.outputs["Object"], fine.inputs["Vector"]); L(fine.outputs["Fac"], bump.inputs["Height"])
    L(bump.outputs[0], b.inputs["Normal"])


def surfaces():
    plain = {  # roughness, metallic
        "steel": (0.42, 0.0), "pale": (0.48, 0.0), "metal": (0.32, 1.0), "brass": (0.3, 1.0),
        "black": (0.5, 0.0), "dark": (0.45, 0.0), "rubber": (0.85, 0.0), "grey": (0.55, 0.0),
        "white": (0.38, 0.0), "casered": (0.38, 0.0), "red": (0.4, 0.0), "blue": (0.45, 0.0), "green": (0.5, 0.0),
        "yellow": (0.45, 0.0), "tote": (0.4, 0.0), "card": (0.9, 0.0), "paper": (0.8, 0.0), "tape": (0.35, 0.0),
        "wall": (0.8, 0.0), "seam": (0.7, 0.0), "dado": (0.7, 0.0), "kick": (0.7, 0.0), "roof": (0.85, 0.0),
        "leather": (0.55, 0.0), "coffee": (0.1, 0.0),
    }
    for name, (r, metal) in plain.items():
        m = bpy.data.materials.get(name)
        if not m:
            continue
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Roughness"].default_value = r
        b.inputs["Metallic"].default_value = metal
        b.inputs["Specular IOR Level"].default_value = 0.5
    textured(bpy.data.materials["floor"], "smooth_concrete_floor", 2.5, (0.2, 0.45), 0.4, vary=0.45)    # polished, lightly worn
    textured(bpy.data.materials["ply"], "plywood", 1.2, (0.35, 0.75), 0.5, vary=0.55)
    for n in ("wood", "woodlight"):
        textured(bpy.data.materials[n], "oak_veneer_01", 1.0, (0.3, 0.6), 0.4, own=True)
    for n in ("wall", "dado"):
        textured(bpy.data.materials[n], "painted_plaster_wall", 2.0, (0.6, 0.9), 0.15, vary=0.3)
    for n, kind in WORN.items():
        worn(bpy.data.materials.get(n), kind)
    for n in ("floor", "wood", "woodlight", "ply"):
        bpy.data.materials[n].node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.5


if MODE == "after":
    strip_props()
    add_props()
    surfaces()
    if GOLDEN:
        # dusk: the arm lamp at the end of the control desk is switched on
        lamps = [o for o in scene.collection.objects if o.type == "MESH" and any(mt and mt.name.startswith("desk_lamp_arm_01_light") for mt in o.data.materials)]
        for o in lamps:
            mw = o.matrix_world
            bulb = [i for i, mt in enumerate(o.data.materials) if mt and mt.name.startswith("desk_lamp_arm_01_light")][0]
            pts = [mw @ o.data.vertices[v].co for p in o.data.polygons if p.material_index == bulb for v in p.vertices]
            c = sum(pts, Vector()) / len(pts)
            aim = (mw.to_3x3() @ Vector((0, 1, 0))).normalized() + Vector((0, 0, -1.6))
            ld = bpy.data.lights.new("DeskLamp", "SPOT")
            ld.energy, ld.color, ld.spot_size, ld.spot_blend, ld.shadow_soft_size = 100, (1.0, 0.78, 0.52), math.radians(95), 0.6, 0.03
            lo = bpy.data.objects.new("DeskLamp", ld)
            lo.location = c - aim.normalized() * 0.01
            lo.rotation_euler = aim.to_track_quat("-Z", "Y").to_euler()
            scene.collection.objects.link(lo)
            m = o.data.materials[bulb].copy()
            o.data = o.data.copy(); o.data.materials[bulb] = m
            bs = m.node_tree.nodes["Principled BSDF"]
            bs.inputs["Emission Color"].default_value = (1.0, 0.8, 0.55, 1.0)
            bs.inputs["Emission Strength"].default_value = 18
            print("GOLDEN desk lamp on at", tuple(round(v, 2) for v in three(c)))

# ------------------------------------------------------------------ cameras
CAMS = {
    "wide": ((0.6, 1.7, -2.3), (-3.4, 0.95, -6.2), 24),
    "storage": ((-2.6, 1.3, -3.9), (-4.6, 0.95, -6.3), 30),
    "bench": ((1.4, 1.25, -4.3), (-0.6, 0.95, -6.1), 30),
    "vice": ((0.15, 1.25, -5.05), (-0.35, 0.95, -5.9), 50),
    "desk": ((-3.0, 1.45, 1.6), (-5.3, 0.75, -0.2), 30),
    "door": ((-3.4, 1.45, 2.7), (-5.5, 0.9, 4.6), 32),
    "hall": ((3.2, 1.65, 5.4), (-1.6, 1.0, -3.5), 26),
    "lipo": ((1.75, 1.3, -4.95), (0.95, 0.92, -5.8), 40),
    "out": ((-1.6, 1.25, -3.2), (0.6, 1.1, 7.0), 26),           # from the back towards the door and the sky
}
cam = scene.camera
for name, (eye, look, lens_mm) in CAMS.items():
    if (ONLY and name not in ONLY) or (not ONLY and name == "out"):
        continue
    cam.location = P(*eye)
    cam.rotation_euler = (P(*look) - P(*eye)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens_mm
    cam.data.sensor_width = 36
    scene.render.filepath = os.path.join(OUT, f"{os.environ.get('PREFIX', MODE)}-{name}.png")
    bpy.ops.render.render(write_still=True)
    print("RENDERED", name)
