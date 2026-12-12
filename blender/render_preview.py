"""Render a turntable preview of an exported GLB so we get visual feedback.

Usage: python blender/run_headless.py blender/render_preview.py -- --glb assets/models/ai_core.glb --out previews/ai_core
Anything after '--' is passed to the script inside Blender.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

argv = sys.argv
extra = argv[argv.index("--") + 1:] if "--" in argv else []
glb = ""
out_prefix = "preview"
engine = None
for i, a in enumerate(extra):
    if a == "--glb":
        glb = extra[i + 1]
    elif a == "--out":
        out_prefix = extra[i + 1]
    elif a == "--engine":
        engine = extra[i + 1]

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
glb = glb if os.path.isabs(glb) else os.path.join(ROOT, glb)
out_prefix = out_prefix if os.path.isabs(out_prefix) else os.path.join(ROOT, out_prefix)
os.makedirs(os.path.dirname(out_prefix), exist_ok=True)


def clear():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)


def setup_engine(scene):
    for cand in ([engine] if engine else []) + ["BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "CYCLES"]:
        if not cand:
            continue
        try:
            scene.render.engine = cand
            return cand
        except Exception:
            continue
    return scene.render.engine


def add_lighting(target, radius):
    # Key, fill, rim, plus a soft world.
    world = bpy.data.worlds.new("W")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.02, 0.03, 0.05, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.4

    def light(name, kind, loc, energy, size=2.0, color=(1, 1, 1)):
        d = bpy.data.lights.new(name, kind)
        d.energy = energy * radius**2 * 0.055
        d.color = color
        if kind == "AREA":
            d.size = size
        o = bpy.data.objects.new(name, d)
        o.location = loc
        bpy.context.collection.objects.link(o)
        return o

    key = light("Key", "AREA", (radius * 2.2, -radius * 2.0, radius * 2.2), 2200, radius * 1.5, (1.0, 0.96, 0.9))
    fill = light("Fill", "AREA", (-radius * 2.4, -radius * 1.4, radius * 1.2), 700, radius * 1.8, (0.6, 0.8, 1.0))
    rim = light("Rim", "AREA", (-radius * 1.0, radius * 2.4, radius * 1.6), 1400, radius * 1.5, (0.7, 0.85, 1.0))
    for o in (key, fill, rim):
        track = o.constraints.new("TRACK_TO")
        track.target = target
        track.track_axis = "TRACK_NEGATIVE_Z"
        track.up_axis = "UP_Y"


def frame_all(cam, target, radius, angle_deg, elev_deg):
    a = math.radians(angle_deg)
    e = math.radians(elev_deg)
    dist = radius * 2.75
    c = target.location
    cam.location = (
        c.x + math.cos(a) * math.cos(e) * dist,
        c.y - math.sin(a) * math.cos(e) * dist,
        c.z + math.sin(e) * dist,
    )
    track = cam.constraints.new("TRACK_TO")
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"


def main():
    clear()
    bpy.ops.import_scene.gltf(filepath=glb)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    # Bounding sphere of everything.
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mins = Vector((min(mins[i], w[i]) for i in range(3)))
            maxs = Vector((max(maxs[i], w[i]) for i in range(3)))
    center = (mins + maxs) * 0.5
    radius = max((maxs - mins).length * 0.5, 0.4)

    # Empty to aim at.
    tgt = bpy.data.objects.new("Target", None)
    tgt.location = center
    bpy.context.collection.objects.link(tgt)

    scene = bpy.context.scene
    eng = setup_engine(scene)
    scene.render.resolution_x = 900
    scene.render.resolution_y = 900
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        pass

    add_lighting(tgt, radius)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 55
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    results = []
    for idx, ang in enumerate((35, 125, 215, 305)):
        for c in list(cam.constraints):
            cam.constraints.remove(c)
        frame_all(cam, tgt, radius, ang, 18)
        path = "%s_%d.png" % (out_prefix, idx)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        results.append(path)
    print("RENDER_ENGINE", eng)
    print("RENDER_RESULT", results)


if __name__ == "__main__":
    main()


