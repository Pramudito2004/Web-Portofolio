import bpy, sys, os, glob
from mathutils import Vector
root = sys.argv[sys.argv.index("--") + 1]
for d in sorted(glob.glob(os.path.join(root, "*"))):
    g = glob.glob(os.path.join(d, "*.gltf"))
    if not g: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.import_scene.gltf(filepath=g[0])
    except Exception as e:
        print("DIM", os.path.basename(d), "FAILED", str(e)[:80]); continue
    ms = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    def box(objs):
        pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
        lo = [min(p[k] for p in pts) for k in range(3)]; hi = [max(p[k] for p in pts) for k in range(3)]
        return lo, hi
    lo, hi = box(ms)
    tris = sum(len(p.vertices) - 2 for o in ms for p in o.data.polygons)
    print("DIM", os.path.basename(d), "w(x)=%.3f h(up)=%.3f d=%.3f" % (hi[0]-lo[0], hi[2]-lo[2], hi[1]-lo[1]), "bottom=%.3f" % lo[2], "tris", tris, "objs", len(ms))
    if len(ms) > 1:
        for o in ms:
            l, h = box([o]); print("   ", o.name, "w=%.3f h=%.3f d=%.3f" % (h[0]-l[0], h[2]-l[2], h[1]-l[1]), "at", [round((l[k]+h[k])/2, 3) for k in range(3)], "tris", sum(len(p.vertices)-2 for p in o.data.polygons))
