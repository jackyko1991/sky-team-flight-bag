"""Painterly hero background for Flight Bag (our own scene, rendered in Blender).

Run headless:
  blender -b --factory-startup -P art/blender/hero.py -- --out art/out/hero.webp [--w 1200 --h 800] [--seed 7]

Look: Eevee render of simple shapes (sky gradient, metaball cumulus, low-poly
airliner, control tower) passed through the compositor's Kuwahara filter so it
reads as painted. Everything here is original geometry; no external assets.
"""
import argparse
import math
import random
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--out", default="art/out/hero.webp")
ap.add_argument("--w", type=int, default=1200)
ap.add_argument("--h", type=int, default=800)
ap.add_argument("--seed", type=int, default=7)
ap.add_argument("--no-plane", action="store_true")
ap.add_argument("--no-tower", action="store_true")
args = ap.parse_args(argv)
rng = random.Random(args.seed)

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        pass
scene.render.resolution_x = args.w
scene.render.resolution_y = args.h
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"


def mat(name, color, rough=0.9, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    return m


def hexc(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


# ---------------------------------------------------------------- sky (world)
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
tc = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
ramp = nt.nodes.new("ShaderNodeValToRGB")
bg = nt.nodes.new("ShaderNodeBackground")
out = nt.nodes.new("ShaderNodeOutputWorld")
nt.links.new(tc.outputs["Window"], sep.inputs[0])
nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
nt.links.new(bg.outputs[0], out.inputs[0])
cr = ramp.color_ramp
cr.elements[0].position = 0.0
cr.elements[0].color = (*hexc("#f3e2c8"), 1)  # warm horizon haze
cr.elements[1].position = 1.0
cr.elements[1].color = (*hexc("#4f86cf"), 1)  # deep sky at the top
e = cr.elements.new(0.38)
e.color = (*hexc("#b8d6f2"), 1)
e = cr.elements.new(0.7)
e.color = (*hexc("#7eaee6"), 1)
bg.inputs["Strength"].default_value = 1.0

# ---------------------------------------------------------------- light + camera
sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.energy = 3.2
sun_data.color = hexc("#fff1dc")
sun_data.angle = math.radians(8)
sun = bpy.data.objects.new("Sun", sun_data)
sun.rotation_euler = (math.radians(55), math.radians(-30), math.radians(-35))
scene.collection.objects.link(sun)

cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 32
cam = bpy.data.objects.new("Cam", cam_data)
cam.location = (0, -30, 3)
cam.rotation_euler = (math.radians(97), 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam

# ---------------------------------------------------------------- clouds (metaballs)
cloud_mat = mat("Cloud", hexc("#ffffff"), rough=1.0)
_b = cloud_mat.node_tree.nodes["Principled BSDF"]
_b.inputs["Subsurface Weight"].default_value = 0.6
_b.inputs["Subsurface Radius"].default_value = (1.0, 1.0, 1.2)
_b.inputs["Subsurface Scale"].default_value = 1.5
cloud_tex = bpy.data.textures.new("CloudNoise", "CLOUDS")
cloud_tex.noise_scale = 1.4
cloud_tex.noise_depth = 3


def cumulus(center, width, height, n, seed):
    r = random.Random(seed)
    mb = bpy.data.metaballs.new("Cumulus")
    mb.resolution = 0.35
    mb.render_resolution = 0.25
    mb.threshold = 0.6
    cx, cy, cz = center
    for i in range(n):
        t = i / max(1, n - 1)
        x = cx + (t - 0.5) * width + r.uniform(-0.6, 0.6)
        bump = math.sin(t * math.pi) * height
        el = mb.elements.new()
        el.co = (x, cy + r.uniform(-1.5, 1.5), cz + r.uniform(0, bump))
        el.radius = r.uniform(2.2, 3.8) * (0.7 + 0.6 * math.sin(t * math.pi))
    # flat-ish base
    for i in range(n // 2):
        el = mb.elements.new()
        el.type = "ELLIPSOID"
        el.co = (cx + r.uniform(-width / 2, width / 2), cy, cz - 0.4)
        el.size_x, el.size_y, el.size_z = 2.4, 1.6, 0.5
        el.radius = 2.0
    ob = bpy.data.objects.new("Cumulus", mb)
    ob.data.materials.append(cloud_mat)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.active_object
    d = ob.modifiers.new("Lumps", "DISPLACE")
    d.texture = cloud_tex
    d.strength = 0.9
    d.texture_coords = "GLOBAL"
    sm = ob.modifiers.new("Soft", "SMOOTH")
    sm.iterations = 6
    bpy.ops.object.shade_smooth()
    ob.select_set(False)
    return ob


cloud_specs = [
    ((-20, 22, -7.5), 26, 6.0, 26),
    ((16, 26, -8.0), 30, 7.0, 30),
    ((-2, 45, -6.0), 40, 5.0, 30),
    ((30, 60, 4.0), 26, 5.0, 22),
    ((-34, 66, 7.0), 26, 4.0, 20),
    ((-8, 110, 26.0), 50, 4.0, 26),
    ((34, 120, 34.0), 36, 3.0, 18),
]
for i, (c, w, h, n) in enumerate(cloud_specs):
    cumulus(c, w, h, n, args.seed * 100 + i)

# ---------------------------------------------------------------- airliner (low poly)
white = mat("Hull", hexc("#eef1f4"), rough=0.85)
blue = mat("Livery", hexc("#2f58a8"), rough=0.8)
grey = mat("Engine", hexc("#2f58a8"), rough=0.8)


def add(prim, name, m, smooth=True, **kw):
    getattr(bpy.ops.mesh, prim)(**kw)
    ob = bpy.context.active_object
    ob.name = name
    ob.data.materials.append(m)
    if smooth:
        bpy.ops.object.shade_smooth()
    return ob


def airliner():
    parts = []
    body = add("primitive_cylinder_add", "Fuselage", white, vertices=24, radius=0.55, depth=8, rotation=(0, math.radians(90), 0))
    parts.append(body)
    nose = add("primitive_uv_sphere_add", "Nose", white, segments=24, ring_count=12, radius=0.5, location=(4.0, 0, 0))
    nose.scale = (1.7, 1.1, 1.1)
    parts.append(nose)
    tailcone = add("primitive_cone_add", "Tailcone", white, vertices=24, radius1=0.55, radius2=0.12, depth=2.2, location=(-5.1, 0, 0.15), rotation=(0, math.radians(-90), 0))
    parts.append(tailcone)
    for side in (1, -1):
        wing = add("primitive_cube_add", "Wing", white, smooth=False, size=1, location=(-0.4, side * 2.8, -0.25))
        wing.scale = (1.5, 4.8, 0.14)
        wing.rotation_euler = (math.radians(side * -5), 0, math.radians(side * 24))
        parts.append(wing)
        eng = add("primitive_cylinder_add", "Engine", grey, vertices=16, radius=0.32, depth=1.2, location=(0.6, side * 1.9, -0.6), rotation=(0, math.radians(90), 0))
        parts.append(eng)
        stab = add("primitive_cube_add", "Stab", white, smooth=False, size=1, location=(-5.0, side * 1.1, 0.25))
        stab.scale = (0.7, 2.0, 0.08)
        stab.rotation_euler = (0, 0, math.radians(side * 28))
        parts.append(stab)
    fin = add("primitive_cube_add", "Fin", blue, smooth=False, size=1, location=(-5.2, 0, 1.2))
    fin.scale = (1.4, 0.1, 1.7)
    fin.rotation_euler = (0, math.radians(-30), 0)
    parts.append(fin)
    root = bpy.data.objects.new("Airliner", None)
    scene.collection.objects.link(root)
    for p in parts:
        p.parent = root
    return root


if not args.no_plane:
    plane = airliner()
    plane.location = (6.5, -6, 8.6)
    # heading left and slightly toward us, nose down, banked so the wings show
    plane.rotation_euler = (math.radians(28), math.radians(-6), math.radians(200))
    plane.scale = (0.62, 0.62, 0.62)

# ---------------------------------------------------------------- control tower
concrete = mat("Concrete", hexc("#e9e1d2"), rough=0.95)
glass = mat("Glass", hexc("#2a4a7a"), rough=0.2)
roof = mat("Roof", hexc("#c9c1ad"), rough=0.9)


def tower():
    parts = []
    shaft = add("primitive_cylinder_add", "Shaft", concrete, vertices=8, radius=1.0, depth=14, location=(0, 0, 7))
    parts.append(shaft)
    deck = add("primitive_cylinder_add", "Deck", concrete, vertices=8, radius=2.3, depth=0.6, location=(0, 0, 14.2))
    parts.append(deck)
    cab = add("primitive_cone_add", "Cab", glass, vertices=8, radius1=2.0, radius2=2.6, depth=1.8, location=(0, 0, 15.4))
    parts.append(cab)
    cap = add("primitive_cylinder_add", "Cap", roof, vertices=8, radius=2.8, depth=0.4, location=(0, 0, 16.5))
    parts.append(cap)
    mast = add("primitive_cylinder_add", "Mast", roof, vertices=6, radius=0.08, depth=2.4, location=(0, 0, 17.9))
    parts.append(mast)
    root = bpy.data.objects.new("Tower", None)
    scene.collection.objects.link(root)
    for p in parts:
        p.parent = root
    return root


if not args.no_tower:
    tw = tower()
    tw.location = (-15, 6, -18)
    tw.rotation_euler = (0, 0, math.radians(20))

# ---------------------------------------------------------------- compositor: painterly
tree = bpy.data.node_groups.new("Paint", "CompositorNodeTree")
scene.compositing_node_group = tree
tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
rl = tree.nodes.new("CompositorNodeRLayers")
kuw = tree.nodes.new("CompositorNodeKuwahara")
gout = tree.nodes.new("NodeGroupOutput")


def set_input(node, names, value):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = value
            return True
    for n in names:
        if hasattr(node, n.lower().replace(" ", "_")):
            setattr(node, n.lower().replace(" ", "_"), value)
            return True
    return False


set_input(kuw, ["Size"], max(10, args.w // 60))
try:
    if "Type" in kuw.inputs:
        kuw.inputs["Type"].default_value = "Anisotropic"
    else:
        kuw.variation = "ANISOTROPIC"
except Exception as exc:  # API differences between versions are not fatal
    print("kuwahara type:", exc)
tree.links.new(rl.outputs["Image"], kuw.inputs["Image"])

# paper grain: low-frequency blotches + fine fibre noise, made with numpy
import numpy as np
gw, gh = args.w, args.h
nrng = np.random.default_rng(args.seed)


def blur_noise(scale):
    small = nrng.random((max(2, gh // scale), max(2, gw // scale)))
    ys = np.linspace(0, small.shape[0] - 1, gh)
    xs = np.linspace(0, small.shape[1] - 1, gw)
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int)
    y1 = np.minimum(y0 + 1, small.shape[0] - 1); x1 = np.minimum(x0 + 1, small.shape[1] - 1)
    fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
    a = small[y0][:, x0]; b = small[y0][:, x1]; c = small[y1][:, x0]; d = small[y1][:, x1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


grain = 0.5 * blur_noise(90) + 0.3 * blur_noise(18) + 0.2 * nrng.random((gh, gw))
grain = 0.5 + (grain - grain.mean()) * 0.9
img = bpy.data.images.new("Paper", gw, gh, alpha=False, float_buffer=True)
px = np.empty((gh, gw, 4), dtype=np.float32)
px[..., 0] = px[..., 1] = px[..., 2] = grain
px[..., 3] = 1
img.pixels.foreach_set(px.ravel())
paper = tree.nodes.new("CompositorNodeImage")
paper.image = img
try:
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "OVERLAY"
    sock = {i.identifier: i for i in mix.inputs}
    sock["Factor_Float"].default_value = 0.22
    tree.links.new(kuw.outputs["Image"], sock["A_Color"])
    tree.links.new(paper.outputs["Image"], sock["B_Color"])
    final = {o.identifier: o for o in mix.outputs}["Result_Color"]
except Exception as exc:
    print("paper overlay skipped:", exc)
    final = kuw.outputs["Image"]
tree.links.new(final, gout.inputs[0])

# ---------------------------------------------------------------- render
fmt = "WEBP" if args.out.lower().endswith(".webp") else "PNG"
scene.render.image_settings.file_format = fmt
if fmt == "WEBP":
    scene.render.image_settings.quality = 88
scene.render.filepath = bpy.path.abspath("//") + args.out if not args.out[1:3] == ":/" and not args.out.startswith("/") else args.out
bpy.ops.render.render(write_still=True)
print("WROTE", scene.render.filepath)
