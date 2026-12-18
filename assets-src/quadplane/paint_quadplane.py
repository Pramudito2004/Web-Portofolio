"""Paints the quadplane: film, 3D-printed plastic, carbon weave and light wear, baked into one atlas.

  blender -b <model.blend> --python assets-src/quadplane/paint_quadplane.py -- <workdir> [bake size]

Writes color.png, surface.png (R shade, G roughness, B metal), normal.png, quadplane.raw.glb
and quadplane.blend (the painted model, for renders). Run it through build.sh.
"""
import functools
import math
import sys
import time

import bpy

print = functools.partial(print, flush=True)
work = sys.argv[sys.argv.index("--") + 1]
size = int(sys.argv[sys.argv.index("--") + 2]) if len(sys.argv) > sys.argv.index("--") + 2 else 4096
scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == "MESH"]


# ---------------------------------------------------------------- small language for shader maths
class X:
    """A shader value that can be used in ordinary arithmetic."""
    def __init__(self, g, v):
        self.g, self.v = g, v

    def op(self, kind, *others, clamp=False):
        n = self.g.tree.nodes.new("ShaderNodeMath")
        n.operation, n.use_clamp = kind, clamp
        for i, o in enumerate((self, *others)):
            self.g.plug(o, n.inputs[i])
        return X(self.g, n.outputs[0])

    def __add__(self, o): return self.op("ADD", o)
    def __radd__(self, o): return self.op("ADD", o)
    def __sub__(self, o): return self.op("SUBTRACT", o)
    def __rsub__(self, o): return X(self.g, o).op("SUBTRACT", self)
    def __mul__(self, o): return self.op("MULTIPLY", o)
    def __rmul__(self, o): return self.op("MULTIPLY", o)
    def __truediv__(self, o): return self.op("DIVIDE", o)
    def __gt__(self, o): return self.op("GREATER_THAN", o)
    def __lt__(self, o): return self.op("LESS_THAN", o)
    def abs(self): return self.op("ABSOLUTE")
    def floor(self): return self.op("FLOOR")
    def mod(self, o): return self.op("FLOORED_MODULO", o)
    def sin(self): return self.op("SINE")
    def sqrt(self): return self.op("SQRT")
    def clip(self): return self.op("ADD", 0, clamp=True)

    def ramp(self, a, b):
        """0 at a, 1 at b, smooth in between (a may be larger than b)."""
        n = self.g.tree.nodes.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        flip = a > b
        self.g.plug(self, n.inputs["Value"])
        n.inputs["From Min"].default_value, n.inputs["From Max"].default_value = (b, a) if flip else (a, b)
        n.inputs["To Min"].default_value, n.inputs["To Max"].default_value = (1, 0) if flip else (0, 1)
        return X(self.g, n.outputs[0])

    def line(self, at, width, soft=0.0006):
        """1 on a thin line where the value equals `at`."""
        return (self - at).abs().ramp(width / 2 + soft, width / 2)


class Graph:
    def __init__(self, tree):
        self.tree = tree
        geo = tree.nodes.new("ShaderNodeNewGeometry")
        self.position, self.normal = geo.outputs["Position"], geo.outputs["Normal"]
        s, back, u = self.split(self.position)
        self.f, self.s, self.u = back * -1, s, u
        self.up = self.split(self.normal)[2]
        uv = tree.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "metric"
        self.uv = uv.outputs[0]
        self.x, self.y, _ = self.split(self.uv)

    def plug(self, v, socket):
        v = v.v if isinstance(v, X) else v
        if isinstance(v, bpy.types.NodeSocket):
            self.tree.links.new(v, socket)
        elif isinstance(v, tuple):
            socket.default_value = (*v, 1) if len(socket.default_value) == 4 else v
        else:
            socket.default_value = v

    def split(self, vec):
        n = self.tree.nodes.new("ShaderNodeSeparateXYZ")
        self.tree.links.new(vec, n.inputs[0])
        return [X(self, o) for o in n.outputs]

    def noise(self, scale, detail=2.0, seed=0.0, stretch=(1, 1, 1), uv=False):
        m = self.tree.nodes.new("ShaderNodeMapping")
        m.inputs["Location"].default_value = (seed * 3.1, seed * 1.7, seed * 2.3)
        m.inputs["Scale"].default_value = stretch
        self.tree.links.new(self.uv if uv else self.position, m.inputs["Vector"])
        n = self.tree.nodes.new("ShaderNodeTexNoise")
        self.tree.links.new(m.outputs[0], n.inputs["Vector"])
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        return X(self, n.outputs["Fac"])

    def mix(self, a, b, k):
        n = self.tree.nodes.new("ShaderNodeMix")
        n.data_type = "RGBA"
        k = k if isinstance(k, X) else X(self, k)
        self.plug(k.clip(), n.inputs[0])
        self.plug(a, n.inputs[6])
        self.plug(b, n.inputs[7])
        return X(self, n.outputs[2])

    def crevice(self, reach):
        """1 in the open, 0 deep in a corner."""
        n = self.tree.nodes.new("ShaderNodeAmbientOcclusion")
        n.samples = 8
        n.inputs["Distance"].default_value = reach
        return X(self, n.outputs["AO"])

    def edge(self, radius):
        """1 on outer edges, 0 on flat faces."""
        b = self.tree.nodes.new("ShaderNodeBevel")
        b.samples = 8
        b.inputs["Radius"].default_value = radius
        d = self.tree.nodes.new("ShaderNodeVectorMath")
        d.operation = "DOT_PRODUCT"
        self.tree.links.new(b.outputs[0], d.inputs[0])
        self.tree.links.new(self.normal, d.inputs[1])
        return X(self, d.outputs["Value"]).ramp(0.98, 0.80) * self.crevice(0.004).ramp(0.45, 0.75)

    def scratches(self, seed, density=0.70):
        """Sparse hairlines in a few directions."""
        total = None
        for i, st in enumerate(((260, 9, 60), (14, 240, 60), (180, 120, 12))):
            k = self.noise(1.0, 1.0, seed + i * 5, st).ramp(density, density + 0.035)
            k = k * self.noise(7, 1, seed + 40 + i).ramp(0.55, 0.68)
            total = k if total is None else total + k
        return total.clip()


# ---------------------------------------------------------------- the paint jobs
# Colours are linear. The red is the orange-red of the team's printed parts and film in daylight.
RED, RED_FILM = (0.585, 0.034, 0.016), (0.565, 0.028, 0.016)


def film(g, base, worn=1.0):
    """Covering film on foam: soft ripples, overlap seams, handling marks, dust in the corners."""
    touch = g.noise(6, 3, 2).ramp(0.50, 0.72)                        # where hands have been
    smudge = g.noise(38, 4, 9).ramp(0.46, 0.70) * touch * worn
    grime = g.crevice(0.030).ramp(0.95, 0.35) * (g.noise(60, 3, 4) * 0.7 + 0.5)
    hair = g.scratches(21) * worn
    specks = g.noise(420, 0, 6).ramp(0.79, 0.83) * g.noise(9, 1, 8).ramp(0.52, 0.66)
    base = g.mix(base, (0.50, 0.46, 0.39), smudge * 0.16)
    base = g.mix(base, (0.30, 0.27, 0.23), grime * 0.26)
    base = g.mix(base, (0.24, 0.22, 0.19), specks * 0.45)
    base = g.mix(base, (0.36, 0.35, 0.33), hair * 0.22)
    rough = 0.34 + g.noise(5, 3, 3) * 0.16 + smudge * 0.14 + grime * 0.20 + hair * 0.12
    height = (g.noise(26, 1, 5) * 0.00016 + g.noise(150, 1, 7) * 0.000018 - hair * 0.00002)
    return base, rough, height


def white(g):
    base, rough, height = film(g, (0.80, 0.795, 0.765))
    # whole panels differ slightly, like parts that were covered on different days
    base = g.mix(base, (0.74, 0.735, 0.70), g.f.ramp(0.4765, 0.4745) * 0.10 + g.f.ramp(-0.284, -0.286) * 0.14)
    body = g.s.abs().ramp(0.0905, 0.0900) * g.u.ramp(0.097, 0.094)
    joint = (g.f.line(0.475, 0.0010) + g.f.line(-0.285, 0.0010)).clip() * body     # nose and tail cone joints
    joint = joint + g.u.line(-0.020, 0.0005, 0.0005) * body * 0.22 * g.f.ramp(0.475, 0.474) * g.f.ramp(-0.285, -0.284)  # moulding line
    lead = 0.135 - (g.s.abs() - 0.10).clip() * 0.0675                                # rough leading edge position
    wing = 1 - body
    lap = (g.s.abs().line(0.1500, 0.0006) + g.s.abs().line(0.6350, 0.0006) + g.s.abs().line(0.3900, 0.0005) * 0.5).clip()
    strip = (lead - g.f).line(0.055, 0.0006) + (lead - g.f).line(0.082, 0.0006)      # edges of the carbon spar under the film
    spar = (lead - g.f).ramp(0.054, 0.057) * (lead - g.f).ramp(0.083, 0.080) * wing * g.s.abs().ramp(1.0, 0.98)
    base = g.mix(base, (0.10, 0.095, 0.085), joint * 0.85)
    base = g.mix(base, (0.42, 0.40, 0.36), lap * wing * 0.34)
    base = g.mix(base, (0.60, 0.60, 0.585), spar * 0.22)
    base = g.mix(base, (0.50, 0.49, 0.46), strip.clip() * wing * g.s.abs().ramp(1.0, 0.98) * 0.22)
    # film scheme on the wing: red tips with a slanted edge and the curved line at the root
    tip = (g.s.abs() - g.f * 0.20).ramp(1.0095, 1.0105)
    bow = (g.f + 0.037) / 0.155
    root = (g.s.abs() - 0.118 - bow * bow * 0.030)
    line = (root.abs() - 0.0052 + bow.abs() * bow.abs() * 0.0026).ramp(0.0005, -0.0005) * g.up.ramp(0.4, 0.6) * bow.abs().ramp(1.10, 1.08)
    red = g.mix(RED_FILM, (0.42, 0.030, 0.020), g.noise(7, 3, 12).ramp(0.4, 0.8) * 0.35)
    base = g.mix(base, red, (tip + line * wing).clip() * 0.97)
    step = (tip + line * wing).clip()
    height = height + step * 0.00005 - joint * 0.00035 + lap * wing * 0.00004 + spar * 0.00006
    return base, rough + joint * 0.2, 0.0, height


def redfilm(g):
    base, rough, height = film(g, RED_FILM, 0.7)
    base = g.mix(base, (0.70, 0.075, 0.035), g.noise(4, 2, 31).ramp(0.45, 0.8) * 0.20)
    return base, rough + 0.02, 0.0, height


def printed(g):
    """3D-printed PETG: layer lines, matt, edges rubbed lighter, dust in the corners."""
    layer = (g.u * (2 * math.pi / 0.0019) + g.noise(40, 1, 2) * 1.2).sin()
    band = g.noise(1, 2, 3, (3, 3, 260))
    worn = g.edge(0.0016) * g.noise(90, 3, 5).ramp(0.38, 0.62)
    dirt = g.crevice(0.012).ramp(0.85, 0.25)
    base = g.mix(RED, (0.43, 0.020, 0.012), band.ramp(0.35, 0.75) * 0.55)
    base = g.mix(base, (0.80, 0.16, 0.10), worn * 0.45)
    base = g.mix(base, (0.085, 0.018, 0.014), dirt * 0.62)
    return base, 0.52 + band * 0.14 - worn * 0.08 + dirt * 0.15, 0.0, layer * 0.000030 + band * 0.00003


def carbon(g):
    """2x2 twill under clear resin."""
    tow = 0.0023
    i, j = (g.x / tow).floor(), (g.y / tow).floor()
    warp = (i + j).mod(4.0) < 2.0
    a, b = (g.x / tow).mod(1.0) - 0.5, (g.y / tow).mod(1.0) - 0.5
    gap = 1 - (a * a).op("MAXIMUM", b * b) * 2.2
    rub = g.noise(30, 4, 14).ramp(0.50, 0.74)
    base = g.mix((0.0100, 0.0103, 0.0110), (0.033, 0.034, 0.036), warp * (gap * 0.75 + 0.25))
    base = g.mix(base, (0.10, 0.098, 0.092), (rub * 0.14 + g.scratches(51, 0.68) * 0.35 + g.crevice(0.012).ramp(0.8, 0.2) * 0.12))
    return base, 0.30 + rub * 0.16 + (1 - warp) * 0.08, 0.0, (warp * a * a - (1 - warp) * b * b) * 0.00007


def plain(rgb, rough, metal=0.0, worn=None, wear=0.0, dust=0.12):
    def paint(g):
        n = g.noise(70, 3, 17)
        base = g.mix(rgb, tuple(c * 0.72 for c in rgb), n.ramp(0.42, 0.7) * 0.5)
        if worn:
            base = g.mix(base, worn, g.edge(0.0011) * g.noise(160, 2, 23).ramp(0.36, 0.6) * wear)
        base = g.mix(base, (0.24, 0.22, 0.19), g.crevice(0.010).ramp(0.8, 0.2) * dust)
        return base, rough + (n - 0.5) * 0.18, metal, n * 0.00001
    return paint


def screw(g):
    r = (g.x * g.x + g.y * g.y).sqrt()
    top = g.crevice(0.0004) * 0 + r.ramp(0.00135, 0.00120)
    cap = g.up * 0 + 1
    n = g.noise(300, 2, 9)
    base = g.mix((0.30, 0.30, 0.31), (0.17, 0.165, 0.16), n.ramp(0.4, 0.7))
    return g.mix(base, (0.012, 0.012, 0.012), top * cap), 0.34 + n * 0.15 + top * 0.3, 1 - top, r * 0


def copper(g):
    """Windings seen from the side: wire bundles with dark slots between the teeth."""
    t = (g.x / 0.01126).mod(1.0)
    tooth = t.ramp(0.10, 0.22) * t.ramp(0.90, 0.78)
    turn = (g.y * (2 * math.pi / 0.0011)).sin() * 0.5 + 0.5
    base = g.mix((0.006, 0.006, 0.006), g.mix((0.30, 0.095, 0.030), (0.56, 0.205, 0.075), turn), tooth)
    return base, 0.42 - tooth * 0.10, tooth * 0.85, tooth * 0.0004 + turn * tooth * 0.00008


def winding(g):
    """The same windings seen end-on through the cooling slots."""
    a = g.y.op("ARCTAN2", g.x)
    r = (g.x * g.x + g.y * g.y).sqrt()
    t = (a * (12 / (2 * math.pi))).mod(1.0)
    tooth = t.ramp(0.12, 0.26) * t.ramp(0.88, 0.74) * r.ramp(0.0085, 0.0100)
    base = g.mix((0.006, 0.006, 0.006), g.mix((0.26, 0.080, 0.026), (0.50, 0.185, 0.070), (r * 4200).sin() * 0.5 + 0.5), tooth)
    return base, 0.45, tooth * 0.8, tooth * 0.0004


def label(g):
    """Servo sticker: silver foil with a dark bar and two lines of small print (not legible)."""
    bar = g.y.ramp(0.0030, 0.0034) * g.y.ramp(0.0085, 0.0081)
    word = (g.x * 900).sin().ramp(-0.5, -0.2) * g.x.abs().ramp(0.0082, 0.0078)
    text = (g.y.line(-0.0010, 0.0016, 0.0002) + g.y.line(-0.0050, 0.0012, 0.0002)).clip() * word
    base = g.mix((0.60, 0.60, 0.60), (0.035, 0.05, 0.10), bar)
    return g.mix(base, (0.06, 0.06, 0.065), text * 0.8), 0.36 + g.noise(90, 2, 3) * 0.12, 0.0, g.x * 0


def tape(g):
    edge = g.noise(240, 2, 4, (1, 40, 1))
    base = g.mix((0.62, 0.54, 0.38), (0.45, 0.38, 0.26), edge.ramp(0.4, 0.8) * 0.5)
    base = g.mix(base, (0.22, 0.18, 0.13), g.crevice(0.008).ramp(0.85, 0.3) * 0.35)
    return base, 0.72 + edge * 0.1, 0.0, g.noise(120, 2, 8) * 0.00008


PAINT = {
    "White": white, "Film": redfilm, "Print": printed, "Carbon": carbon, "Screw": screw, "Copper": copper,
    "Winding": winding, "Label": label, "Tape": tape,
    "Rubber": plain((0.022, 0.022, 0.023), 0.82, dust=0.30),
    "Plastic": plain((0.020, 0.020, 0.022), 0.50, worn=(0.10, 0.10, 0.10), wear=0.5),
    "Black": plain((0.016, 0.016, 0.018), 0.30, 0.0, worn=(0.36, 0.36, 0.37), wear=0.75),
    "Steel": plain((0.50, 0.50, 0.505), 0.32, 1.0, dust=0.3),
    "WireBlack": plain((0.016, 0.016, 0.017), 0.46), "WireRed": plain((0.50, 0.020, 0.016), 0.42),
    "WireBlue": plain((0.020, 0.10, 0.42), 0.42), "Brass": plain((0.72, 0.46, 0.06), 0.45),
    "LensRed": plain((0.60, 0.020, 0.014), 0.14, dust=0), "LensGreen": plain((0.016, 0.42, 0.10), 0.14, dust=0),
    "LensClear": plain((0.72, 0.74, 0.76), 0.12, dust=0),
}

# ---------------------------------------------------------------- pack every island into one atlas
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
    o.data.uv_layers["atlas"].active = True
    o.data.uv_layers["atlas"].active_render = True
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=False, scale=True, margin_method="ADD", margin=0.0016, shape_method="AABB")
bpy.ops.object.mode_set(mode="OBJECT")
used = 0.0
for o in meshes:
    uv = o.data.uv_layers["atlas"].data
    for p in o.data.polygons:
        q = [uv[i].uv for i in p.loop_indices]
        used += abs(sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))) / 2
print(f"ATLAS used {used:.0%}")

# ---------------------------------------------------------------- bake
scene.render.engine = "CYCLES"
scene.view_settings.view_transform = "Standard"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as e:
    print("DEVICE cpu", e)
if not scene.world:
    scene.world = bpy.data.worlds.new("World")


def image(name, px, colour):
    im = bpy.data.images.new(name, px, px, alpha=False, float_buffer=not colour)
    im.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    return im


rigs = {}
for name, paint in PAINT.items():
    m = bpy.data.materials[name]
    m.use_nodes = True
    m.node_tree.nodes.clear()
    g = Graph(m.node_tree)
    base, rough, metal, height = paint(g)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    surface = nodes.new("ShaderNodeCombineColor")
    for v, i in ((0.0, 0), (rough, 1), (metal, 2)):
        g.plug(v, surface.inputs[i])
    glow = nodes.new("ShaderNodeEmission")
    body = nodes.new("ShaderNodeBsdfPrincipled")
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 1.0
    g.plug(height, bump.inputs["Height"])
    links.new(bump.outputs[0], body.inputs["Normal"])
    tex = nodes.new("ShaderNodeTexImage")
    nodes.active = tex
    rigs[name] = dict(out=nodes.new("ShaderNodeOutputMaterial"), glow=glow, body=body, tex=tex, base=base, surface=surface, g=g)


def bake(kind, what, px, samples, colour=False, **kw):
    im, began = image(what, px, colour), time.time()
    for r in rigs.values():
        r["tex"].image = im
        links = r["g"].tree.links
        if what == "color":
            r["g"].plug(r["base"], r["glow"].inputs[0])
        elif what == "surface":
            links.new(r["surface"].outputs[0], r["glow"].inputs[0])
        links.new((r["glow"] if kind == "EMIT" else r["body"]).outputs[0], r["out"].inputs[0])
    scene.cycles.samples = samples
    bpy.ops.object.bake(type=kind, margin=max(4, px // 256), use_clear=True, **kw)
    im.filepath_raw, im.file_format = f"{work}/{what}.png", "PNG"
    im.save()
    print("BAKED", what, px, f"{time.time() - began:.0f}s")
    return im


# One joined copy: Cycles works through the whole image again for every object it bakes.
bpy.ops.object.select_all(action="DESELECT")
copies = []
for o in meshes:
    c = o.copy()
    c.data = o.data.copy()
    scene.collection.objects.link(c)
    c.parent = None
    c.matrix_world = o.matrix_world
    c.select_set(True)
    o.hide_render = True
    copies.append(c)
bpy.context.view_layer.objects.active = copies[0]
bpy.ops.object.join()
bake("EMIT", "color", size, 8, colour=True)
bake("EMIT", "surface", size, 8)
bake("NORMAL", "normal", size, 8, normal_space="TANGENT")
scene.world.light_settings.distance = 0.22
bake("AO", "shade", size // 2, 96)
bpy.data.objects.remove(bpy.context.view_layer.objects.active)
for o in meshes:
    o.hide_render = False

# ---------------------------------------------------------------- one painted material, then export
paint = bpy.data.materials.new("Paint")
paint.use_nodes = True
tree = paint.node_tree
bsdf = tree.nodes["Principled BSDF"]


def picture(name, colour):
    n = tree.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(f"{work}/{name}.png", check_existing=False)
    n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    return n


tree.links.new(picture("color", True).outputs[0], bsdf.inputs["Base Color"])
sep = tree.nodes.new("ShaderNodeSeparateColor")
tree.links.new(picture("surface", False).outputs[0], sep.inputs[0])
tree.links.new(sep.outputs[1], bsdf.inputs["Roughness"])
tree.links.new(sep.outputs[2], bsdf.inputs["Metallic"])
nm = tree.nodes.new("ShaderNodeNormalMap")
tree.links.new(picture("normal", False).outputs[0], nm.inputs["Color"])
tree.links.new(nm.outputs[0], bsdf.inputs["Normal"])
flat = bpy.data.materials.new("PaintFlat")      # the web model: textures are attached by optimize.mjs
for o in meshes:
    o.data.uv_layers.remove(o.data.uv_layers["metric"])
    for p in o.data.polygons:
        p.material_index = 0
    o.data.materials.clear()
    o.data.materials.append(flat)
bpy.ops.export_scene.gltf(filepath=f"{work}/quadplane.raw.glb", export_format="GLB", export_apply=True,
                          export_yup=True, export_animations=False)
for o in meshes:
    o.data.materials[0] = paint
bpy.ops.wm.save_as_mainfile(filepath=f"{work}/quadplane.blend")
print("EXPORTED")
