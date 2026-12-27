#!/usr/bin/env python3
"""Orrery generator for Blender (headless). Pure bpy, no external assets."""
import bpy
import math
import json
import os
import bmesh
import mathutils

# ---------------------------------------------------------------------------
# Paths / output
# ---------------------------------------------------------------------------
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BLEND_PATH = os.path.join(SCRIPT_DIR, "orrery.blend")
STILL_PATH = os.path.join(SCRIPT_DIR, "still.png")
ANIM_DIR = os.path.join(SCRIPT_DIR, "render")
os.makedirs(ANIM_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# Scene / animation settings
# ---------------------------------------------------------------------------
FRAME_START = 1
FRAME_END = 480
FPS = 24
EARTH_PERIOD = 240  # frames (exact)

MODULE = 0.4  # gear module (pitch diameter / teeth), scene units

# (name, orbital_radius, earth_years, size, base_color)
PLANETS = [
    ("Planet_Mercury", 3.0, 0.2408, 0.26, (0.82, 0.70, 0.52)),
    ("Planet_Venus",   4.7, 0.6152, 0.40, (0.92, 0.62, 0.30)),
    ("Planet_Earth",   6.5, 1.0000, 0.42, (0.28, 0.52, 0.92)),
    ("Planet_Mars",    8.8, 1.8808, 0.30, (0.86, 0.34, 0.24)),
    ("Planet_Jupiter", 13.2, 11.862, 0.72, (0.84, 0.70, 0.52)),
    ("Planet_Saturn",  17.5, 29.457, 0.60, (0.80, 0.77, 0.68)),
]

MOON_ORBITS_PER_YEAR = 13.37
MOON_RADIUS = 1.35

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in bpy.data.meshes:
        bpy.data.meshes.remove(m)
    for mat in bpy.data.materials:
        bpy.data.materials.remove(mat)
    for tex in bpy.data.textures:
        bpy.data.textures.remove(tex)
    for im in bpy.data.images:
        bpy.data.images.remove(im)

def set_scene_settings():
    sc = bpy.context.scene
    sc.frame_start = FRAME_START
    sc.frame_end = FRAME_END
    sc.render.fps = FPS
    sc.render.fps_base = 1.0
    sc.render.resolution_x = 1920
    sc.render.resolution_y = 1080
    sc.render.resolution_percentage = 100
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 24
    scene.eevee.taa_samples = 24
    sc.eevee.use_bloom = True
    sc.eevee.bloom_intensity = 0.35
    sc.eevee.use_gtao = True
    sc.eevee.gtao_radius = 1.2
    sc.eevee.gtao_factor = 0.25
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    # world dark space
    if sc.world is None:
        sc.world = bpy.data.worlds.new("World")
    sc.world.use_nodes = True
    nt = sc.world.node_tree
    bg = nt.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.02, 0.02, 0.03, 1.0)
        bg.inputs[1].default_value = 0.5

# ---------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------
def new_mat(name, color=(0.8,0.8,0.8), metallic=0.4, roughness=0.5, emission=0.0, emission_strength=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    for n in list(nodes):
        nodes.remove(n)
    out = nodes.new(type='ShaderNodeOutputMaterial')
    bsdf = nodes.new(type='ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission > 0:
        emis = nodes.new(type='ShaderNodeEmission')
        emis.inputs[0].default_value = (*color, 1.0)
        emis.inputs[1].default_value = emission_strength
        mix = nodes.new(type='ShaderNodeMixShader')
        links.new(bsdf.outputs[0], mix.inputs[1])
        links.new(emis.outputs[0], mix.inputs[2])
        mix.inputs[0].default_value = 0.55
        links.new(mix.outputs[0], out.inputs[0])
    else:
        links.new(bsdf.outputs[0], out.inputs[0])
    mat.outputs[0]  # ensure output exists
    return mat

MAT_BRASS = new_mat("Mat_Brass", (0.83, 0.66, 0.32), metallic=0.9, roughness=0.25)
MAT_STEEL = new_mat("Mat_Steel", (0.62, 0.64, 0.68), metallic=0.95, roughness=0.3)
MAT_WOOD = new_mat("Mat_Wood", (0.28, 0.18, 0.10), metallic=0.0, roughness=0.85)
MAT_SUN = new_mat("Mat_Sun", (1.0, 0.55, 0.10), metallic=0.1, roughness=0.2, emission=1.0, emission_strength=18.0)

def planet_mat(name, color):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    for n in list(nodes):
        nodes.remove(n)
    out = nodes.new(type='ShaderNodeOutputMaterial')
    bsdf = nodes.new(type='ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Metallic'].default_value = 0.15
    bsdf.inputs['Roughness'].default_value = 0.55
    bsdf.inputs['Specular IOR Level'].default_value = 0.5
    # noise pattern
    tex = nodes.new(type='ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 4.0
    tex.inputs['Detail'].default_value = 5.0
    tex.inputs['Roughness'].default_value = 0.45
    mix = nodes.new(type='ShaderNodeMixRGB')
    mix.blend_type = 'MIX'
    mix.inputs[0].default_value = 0.45
    links.new(tex.outputs[0], mix.inputs[1])
    links.new(bsdf.outputs['Base Color'], mix.inputs[2])
    links.new(mix.outputs[0], bsdf.inputs['Base Color'])
    links.new(bsdf.outputs[0], out.inputs[0])
    return mat

MAT_RING = new_mat("Mat_Ring", (0.75,0.72,0.66), metallic=0.3, roughness=0.4)
# translucent ring material for saturn
MAT_SAT_RING = bpy.data.materials.new("Mat_SatRing")
MAT_SAT_RING.use_nodes = True
nt = MAT_SAT_RING.node_tree
nodes = nt.nodes; links = nt.links
for n in list(nodes):
    nodes.remove(n)
out = nodes.new(type='ShaderNodeOutputMaterial')
prin = nodes.new(type='ShaderNodeBsdfPrincipled')
prin.inputs['Base Color'].default_value = (0.78,0.74,0.68,1.0)
prin.inputs['Metallic'].default_value = 0.2
prin.inputs['Roughness'].default_value = 0.5
prin.inputs['Alpha'].default_value = 0.55
trans = nodes.new(type='ShaderNodeBsdfTransparent')
mix = nodes.new(type='ShaderNodeMixShader')
links.new(prin.outputs[0], mix.inputs[1])
links.new(trans.outputs[0], mix.inputs[2])
mix.inputs[0].default_value = 0.5
links.new(mix.outputs[0], out.inputs[0])
MAT_SAT_RING.blend_method = 'BLEND'
MAT_SAT_RING.shadow_method = 'NONE'
MAT_SAT_RING.use_backface_culling = True

# ---------------------------------------------------------------------------
# Gear geometry (flat spur gear, vertical Z axis, through-origin)
# ---------------------------------------------------------------------------
def outer_profile(theta, T, module, addendum, dedendum):
    pitch_r = module * T / 2.0
    outer_r = pitch_r + addendum
    root_r = pitch_r - dedendum
    pitch = 2.0 * math.pi / T
    tooth_half = 0.42 * pitch
    tip_half = 0.22 * pitch
    rel = ((theta + pitch / 2.0) % pitch) - pitch / 2.0
    if abs(rel) <= tip_half:
        return outer_r
    elif abs(rel) <= tooth_half:
        t = (abs(rel) - tip_half) / (tooth_half - tip_half)
        # smoothstep
        t = t * t * (3.0 - 2.0 * t)
        return root_r + (outer_r - root_r) * t
    else:
        return root_r

def make_gear(name, teeth, module, width, bore_r, hub_r, spoke_count=6):
    """Return a new object (mesh) for a flat spur gear rotating about local Z."""
    addendum = 0.55 * module
    dedendum = 1.0 * module
    pitch_r = module * teeth / 2.0
    outer_r = pitch_r + addendum
    root_r = pitch_r - dedendum
    if root_r <= bore_r:
        root_r = bore_r + 0.02
    if hub_r >= root_r:
        hub_r = root_r - 0.02

    ns = max(teeth * 6, 64)
    bm = bmesh.new()
    verts = []
    for i in range(ns + 1):
        theta = 2.0 * math.pi * i / ns
        rin = root_r
        rout = outer_profile(theta, teeth, module, addendum, dedendum)
        verts.append((rin, theta, rout))

    # top face z=+w/2, bottom z=-w/2
    vtop_in = []; vtop_out = []; vbot_in = []; vbot_out = []
    hw = width / 2.0
    for (rin, theta, rout) in verts:
        vtop_in.append(bm.verts.new((rin * math.cos(theta), rin * math.sin(theta), hw)))
        vtop_out.append(bm.verts.new((rout * math.cos(theta), rout * math.sin(theta), hw)))
        vbot_in.append(bm.verts.new((rin * math.cos(theta), rin * math.sin(theta), -hw)))
        vbot_out.append(bm.verts.new((rout * math.cos(theta), rout * math.sin(theta), -hw)))

    # top annulus faces
    for i in range(ns):
        a = vtop_in[i]; b = vtop_out[i]; c = vtop_out[i+1]; d = vtop_in[i+1]
        bm.faces.new((a, b, c, d))
    # bottom annulus faces
    for i in range(ns):
        a = vbot_in[i]; b = vbot_in[i+1]; c = vbot_out[i+1]; d = vbot_out[i]
        bm.faces.new((a, b, c, d))
    # outer side
    for i in range(ns):
        bm.faces.new((vtop_out[i], vbot_out[i], vbot_out[i+1], vtop_out[i+1]))
    # inner side (bore wall)
    for i in range(ns):
        bm.faces.new((vtop_in[i+1], vbot_in[i+1], vbot_in[i], vtop_in[i]))

    # hub annulus (bore_r .. hub_r) full circle
    nh = 32
    htop_in=[]; htop_out=[]; hbot_in=[]; hbot_out=[]
    for i in range(nh+1):
        th = 2.0*math.pi*i/nh
        htop_in.append(bm.verts.new((bore_r*math.cos(th), bore_r*math.sin(th), hw)))
        htop_out.append(bm.verts.new((hub_r*math.cos(th), hub_r*math.sin(th), hw)))
        hbot_in.append(bm.verts.new((bore_r*math.cos(th), bore_r*math.sin(th), -hw)))
        hbot_out.append(bm.verts.new((hub_r*math.cos(th), hub_r*math.sin(th), -hw)))
    for i in range(nh):
        bm.faces.new((htop_in[i], htop_out[i], htop_out[i+1], htop_in[i+1]))
        bm.faces.new((hbot_in[i+1], hbot_out[i+1], hbot_out[i], hbot_in[i]))
    for i in range(nh):
        bm.faces.new((htop_out[i], hbot_out[i], hbot_out[i+1], htop_out[i+1]))
        bm.faces.new((htop_in[i+1], hbot_in[i+1], hbot_in[i], htop_in[i]))

    # spokes: radial boxes from hub_r to root_r at spoke angles (gaps between = cut-outs)
    spoke_w = 0.14 * module * teeth  # angular width scaled
    for s in range(spoke_count):
        a0 = 2.0*math.pi*s/spoke_count - spoke_w/2
        a1 = 2.0*math.pi*s/spoke_count + spoke_w/2
        for (a) in (a0, a1):
            pass
        # spoke face top & bottom and sides
        p = [
            (hub_r*math.cos(a0), hub_r*math.sin(a0)),
            (root_r*math.cos(a0), root_r*math.sin(a0)),
            (root_r*math.cos(a1), root_r*math.sin(a1)),
            (hub_r*math.cos(a1), hub_r*math.sin(a1)),
        ]
        vt = [bm.verts.new((p[k][0], p[k][1], hw)) for k in range(4)]
        vb = [bm.verts.new((p[k][0], p[k][1], -hw)) for k in range(4)]
        bm.faces.new(tuple(vt))          # top
        bm.faces.new((vb[0], vb[1], vb[2], vb[3]))  # bottom
        # sides
        for k in range(4):
            k2 = (k+1)%4
            bm.faces.new((vt[k], vb[k], vb[k2], vt[k2]))

    bm.verts.ensure_lookup_table()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob["teeth"] = int(teeth)
    ob["module"] = float(module)
    return ob

def place_gear(ob, x, y, z):
    ob.location = (x, y, z)
    ob.rotation_mode = 'XYZ'
    ob.rotation_euler = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(ob)

def key_rot(ob, frame, value):
    ob.rotation_euler = (0.0, 0.0, value)
    ob.keyframe_insert(data_path="rotation_euler", index=2, frame=frame)

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
def build():
    sc = bpy.context.scene
    clear_scene()
    set_scene_settings()

    # ----- Crank (drives all) -----
    crank = bpy.data.objects.new("Crank", None)
    # give crank a simple mesh (a crank handle)
    me = bpy.data.meshes.new("CrankMesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.25, radius2=0.05, depth=1.6)
    bm.verts.ensure_lookup_table()
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    crank = bpy.data.objects.new("Crank", me)
    crank.location = (0.0, 0.0, 0.85)
    crank.rotation_mode = 'XYZ'
    crank.rotation_euler = (0.0,0.0,0.0)
    # crank gear (on same shaft as crank)
    crank_gear = make_gear("Gear_Crank", 16, MODULE, 0.35, 0.2, 0.5, spoke_count=5)
    crank_gear.location = (0.0, 0.0, 0.85)   # coaxial with crank
    bpy.context.collection.objects.link(crank)
    bpy.context.collection.objects.link(crank_gear)

    # crank rate: one rev per 60 frames (positive)
    omega_crank = 2.0 * math.pi / 60.0
    key_rot(crank, FRAME_START, 0.0)
    key_rot(crank, FRAME_END, omega_crank * (FRAME_END - FRAME_START))
    key_rot(crank_gear, FRAME_START, 0.0)
    key_rot(crank_gear, FRAME_END, omega_crank * (FRAME_END - FRAME_START))

    # ----- Main shaft gear (M0) driven by crank gear -----
    t_crank = 16; t_m0 = 32
    omega_main = -omega_crank * (t_crank / t_m0)   # = -2pi/120
    gear_m0 = make_gear("Gear_M0", t_m0, MODULE, 0.3, 0.4, 0.75, spoke_count=6)
    gear_m0.location = (0.0, 0.0, 1.05)
    bpy.context.collection.objects.link(gear_m0)
    key_rot(gear_m0, FRAME_START, 0.0)
    key_rot(gear_m0, FRAME_END, omega_main * (FRAME_END - FRAME_START))

    gear_pairs = [["Gear_Crank", "Gear_M0"]]
    shafts = [["Crank", "Gear_Crank"], ["Gear_M0"]]

    # central column
    col = bpy.data.objects.new("CentralColumn", None)
    me = bpy.data.meshes.new("CentralColumnMesh")
    bm = bmesh.new(); bmesh.ops.create_cylinder(bm, cap_ends=True, cap_tris=False, segments=32, radius=0.35, depth=4.5)
    bm.to_mesh(me); bm.free()
    col = bpy.data.objects.new("CentralColumn", me)
    col.location = (0.0, 0.0, 3.25)
    col.rotation_mode='XYZ'
    bpy.context.collection.objects.link(col)
    mat_steel = MAT_STEEL
    col.data.materials.append(mat_steel)

    # base
    base = bpy.data.objects.new("Base", None)
    me = bpy.data.meshes.new("BaseMesh")
    bm = bmesh.new(); bmesh.ops.create_cylinder(bm, cap_ends=True, cap_tris=False, segments=64, radius=10.5, depth=1.15)
    bm.to_mesh(me); bm.free()
    base = bpy.data.objects.new("Base", me)
    base.location = (0.0, 0.0, 0.575)
    # bevel for turned edge
    mod = base.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = 0.28; mod.segments = 6; mod.limit_method = 'ANGLE'
    base.rotation_mode='XYZ'
    bpy.context.collection.objects.link(base)
    base.data.materials.append(MAT_WOOD)

    # pillars (4 corners)
    pillar_pos = [(9,9),(9,-9),(-9,9),(-9,-9)]
    for k,(px,py) in enumerate(pillar_pos):
        p = bpy.data.objects.new(f"Pillar_{k}", None)
        me = bpy.data.meshes.new(f"PillarMesh_{k}")
        bm = bmesh.new(); bmesh.ops.create_cylinder(bm, cap_ends=True, cap_tris=False, segments=16, radius=0.22, depth=4.5)
        bm.to_mesh(me); bm.free()
        p = bpy.data.objects.new(f"Pillar_{k}", me)
        p.location = (px, py, 3.25)
        p.rotation_mode='XYZ'
        bpy.context.collection.objects.link(p)
        p.data.materials.append(MAT_STEEL)

    # top plate
    plate = bpy.data.objects.new("TopPlate", None)
    me = bpy.data.meshes.new("TopPlateMesh")
    bm = bmesh.new(); bmesh.ops.create_cylinder(bm, cap_ends=True, cap_tris=False, segments=64, radius=18.5, depth=0.45)
    bm.to_mesh(me); bm.free()
    plate = bpy.data.objects.new("TopPlate", me)
    plate.location = (0.0, 0.0, 5.45)
    plate.rotation_mode='XYZ'
    bpy.context.collection.objects.link(plate)
    plate.data.materials.append(MAT_WOOD)

    # ----- Sun -----
    sun = bpy.data.objects.new("Sun", None)
    me = bpy.data.meshes.new("SunMesh")
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, segments=48, ring_count=24, radius=1.05)
    bm.to_mesh(me); bm.free()
    sun = bpy.data.objects.new("Sun", me)
    sun.location = (0.0, 0.0, 5.5)
    sun.rotation_mode='XYZ'
    bpy.context.collection.objects.link(sun)
    sun.data.materials.append(MAT_SUN)
    # point light at sun
    lt = bpy.data.lights.new("SunLight", 'POINT')
    lt.energy = 150.0; lt.color = (1.0,0.6,0.2)
    lobj = bpy.data.objects.new("SunLight", lt)
    lobj.location = (0.0,0.0,5.5)
    bpy.context.collection.objects.link(lobj)

    # ----- Per-planet gear train + arms -----
    Z_PLANE = 5.5
    gear_width = 0.2
    bore_center = 0.4
    hub_center = 0.78

    # heights for center gears (all distinct, spacing 0.35)
    h0 = 1.0  # M0
    h_main = [1.35, 1.72, 2.09, 2.46, 2.83, 3.20]   # M_p heights
    h_out  = [1.72, 2.09, 2.46, 2.83, 3.20, 3.57]   # O_p heights  (offset +0.37 from h_main)
    # note: h_out[i] equals h_main[i+1] but on different (nested) tubes; visually distinct heights anyway,
    # ensure all center-gear heights are pairwise distinct:
    center_heights = [h0] + h_main + h_out
    assert len(set(round(x,3) for x in center_heights)) == len(center_heights), "center gear heights clash"

    # compute gear teeth per planet via search
    def find_teeth(r_target):
        best = None
        for tM in range(8, 121):
            for tI in range(8, 201):
                S_min = max(tM, 8) + 8
                for tO2 in range(8, 121):
                    tO = tM + tI - tO2
                    if tO < 8 or tO > 200:
                        continue
                    S = tM + tI
                    if tO2 + tO != S:
                        continue
                    ratio = (tM * tO2) / (tI * tO)
                    err = abs(ratio - r_target) / r_target
                    if err <= 0.01:
                        score = (err, S, max(tM,tI,tO2,tO))
                        if best is None or score < best[0]:
                            best = (score, (tM, tI, tO2, tO, S))
        return best

    for idx, (name, r_orb, earth_years, size, color) in enumerate(PLANETS):
        period_frames = earth_years * EARTH_PERIOD
        omega_p = -2.0 * math.pi / period_frames   # negative Z (anticlockwise from above)
        r_ratio = 120.0 / period_frames             # omega_p / omega_main

        if name == "Planet_Earth":
            tM, tI, tO2, tO, S = 8, 16, 12, 12, 24
        else:
            res = find_teeth(r_ratio)
            if res is None:
                # fallback: best effort
                tM, tI, tO2, tO, S = 16, 32, 16, 32, 48
            else:
                tM, tI, tO2, tO, S = res[1]

        d = MODULE * S / 2.0  # center distance (center gear <-> idler)
        phi = 2.0 * math.pi * idx / len(PLANETS)   # spread idlers around
        ix = d * math.cos(phi); iy = d * math.sin(phi)

        hm = h_main[idx]; ho = h_out[idx]

        gm = make_gear(f"Gear_M_{name}", tM, MODULE, gear_width, bore_center, hub_center, spoke_count=5)
        gi = make_gear(f"Gear_I_{name}", tI, MODULE, gear_width, 0.25, 0.6, spoke_count=5)
        go2 = make_gear(f"Gear_O2_{name}", tO2, MODULE, gear_width, 0.25, 0.6, spoke_count=5)
        go = make_gear(f"Gear_O_{name}", tO, MODULE, gear_width, bore_center, hub_center, spoke_count=5)

        # materials
        for g in (gm, gi, go2, go):
            g.data.materials.append(MAT_BRASS)

        # locations
        gm.location = (0.0, 0.0, hm)
        gi.location = (ix, iy, hm)
        go2.location = (ix, iy, ho)
        go.location = (0.0, 0.0, ho)
        for g in (gm, gi, go2, go):
            g.rotation_mode='XYZ'
            g.rotation_euler = (0.0,0.0,0.0)
            bpy.context.collection.objects.link(g)

        # idler shaft tube (vertical, at offset) carrying I and O2
        iz_low = min(hm, ho); iz_high = max(hm, ho)
        ish = bpy.data.objects.new(f"IdlerShaft_{name}", None)
        me = bpy.data.meshes.new(f"IdlerShaftMesh_{name}")
        bm = bmesh.new(); bmesh.ops.create_cylinder(bm, cap_ends=True, cap_tris=False, segments=16, radius=0.22, depth=(iz_high-iz_low))
        bm.to_mesh(me); bm.free()
        ish = bpy.data.objects.new(f"IdlerShaft_{name}", me)
        ish.location = (ix, iy, (iz_low+iz_high)/2.0)
        ish.rotation_mode='XYZ'
        bpy.context.collection.objects.link(ish)
        ish.data.materials.append(MAT_STEEL)

        # rates
        key_rot(gm, FRAME_START, 0.0)
        key_rot(gm, FRAME_END, omega_main * (FRAME_END - FRAME_START))
        ratio_gi = - (tM / tI)
        key_rot(gi, FRAME_START, 0.0)
        key_rot(gi, FRAME_END, omega_main * ratio_gi * (FRAME_END - FRAME_START))
        key_rot(go2, FRAME_START, 0.0)
        key_rot(go2, FRAME_END, omega_main * ratio_gi * (FRAME_END - FRAME_START))  # same shaft as I
        ratio_go = - (tO2 / tO)
        key_rot(go, FRAME_START, 0.0)
        key_rot(go, FRAME_END, (omega_main * ratio_gi) * ratio_go * (FRAME_END - FRAME_START))

        gear_pairs.append([f"Gear_M_{name}", f"Gear_I_{name}"])
        gear_pairs.append([f"Gear_O2_{name}", f"Gear_O_{name}"])
        shafts.append([f"Gear_M_{name}"])          # on main shaft (with M0)
        shafts.append([f"Gear_I_{name}", f"Gear_O2_{name}"])
        shafts.append([f"Gear_O_{name}", f"Arm_{name}", name])

        # ----- Planet arm (rotates about vertical line x=0,y=0) -----
        arm = bpy.data.objects.new(f"Arm_{name}", None)
        me = bpy.data.meshes.new(f"ArmMesh_{name}")
        bm = bmesh.new()
        r_in = 1.15   # clear the sun
        # thin box from r_in to r_orb at z=0 (object at Z_PLANE)
        half_w = 0.035
        pts = [
            (r_in, -half_w, -half_w), (R if False else r_orb, -half_w, -half_w),
            (r_orb, half_w, -half_w), (r_in, half_w, -half_w),
            (r_in, -half_w, half_w), (r_orb, -half_w, half_w),
            (r_orb, half_w, half_w), (r_in, half_w, half_w),
        ]
        for v in pts:
            bm.verts.new(v)
        faces = [(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        for f in faces:
            bm.faces.new(tuple(bm.verts[i] for i in f))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.to_mesh(me); bm.free()
        arm = bpy.data.objects.new(f"Arm_{name}", me)
        arm.location = (0.0, 0.0, Z_PLANE)
        arm.rotation_mode='XYZ'
        arm.rotation_euler = (0.0,0.0,0.0)
        bpy.context.collection.objects.link(arm)
        arm.data.materials.append(MAT_STEEL)

        # planet
        pl = bpy.data.objects.new(name, None)
        me = bpy.data.meshes.new(name + "Mesh")
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, segments=24, ring_count=16, radius=size)
        bm.to_mesh(me); bm.free()
        pl = bpy.data.objects.new(name, me)
        pl.location = (r_orb, 0.0, Z_PLANE)
        pl.rotation_mode='XYZ'
        pl.rotation_euler = (0.0,0.0,0.0)
        pl.parent = arm
        # local offset so planet sits at tip of arm (arm local x points outward)
        pl.location = (0.0, 0.0, 0.0)  # reset, use offset via parent inverse? simpler: set directly
        # We'll keyframe planet position per-frame? No: parent to arm handles rotation,
        # but planet local offset must be (r_orb, 0, 0). Set via matrix: easier to set
        # parent_inverse. Instead, just keyframe planet location directly each frame is heavy.
        # Use parent: set pl.location to offset in arm local space.
        pl.location = (r_orb, 0.0, 0.0)  # local offset from arm origin (arm origin at 0,0,Z_PLANE)
        bpy.context.collection.objects.link(pl)
        pl.data.materials.append(planet_mat("Mat_" + name, color))

        # animate arm + planet together (arm rotation keyframes; planet follows via parent)
        key_rot(arm, FRAME_START, 0.0)
        key_rot(arm, FRAME_END, omega_p * (FRAME_END - FRAME_START))
        # also set planet rotation (no spin) constant 0
        key_rot(pl, FRAME_START, 0.0)
        key_rot(pl, FRAME_END, 0.0)

        # store for moon
        if name == "Planet_Earth":
            earth_arm = arm
            earth_obj = pl
            earth_r = r_orb

    # ----- Moon: orbits Earth 13.37x / year -----
    moon = bpy.data.objects.new("Moon", None)
    me = bpy.data.meshes.new("MoonMesh")
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, segments=20, ring_count=12, radius=0.16)
    bm.to_mesh(me); bm.free()
    moon = bpy.data.objects.new("Moon", me)
    moon.rotation_mode='XYZ'
    bpy.context.collection.objects.link(moon)
    moon.data.materials.append(planet_mat("Mat_Moon", (0.75,0.75,0.80)))

    # keyframe moon every frame
    for f in range(FRAME_START, FRAME_END + 1):
        te = -2.0 * math.pi * (f - 1) / EARTH_PERIOD
        ex = earth_r * math.cos(te); ey = earth_r * math.sin(te)
        ma = 2.0 * math.pi * MOON_ORBITS_PER_YEAR * (f - 1) / EARTH_PERIOD
        mx = ex + MOON_RADIUS * math.cos(ma)
        my = ey + MOON_RADIUS * math.sin(ma)
        moon.location = (mx, my, Z_PLANE)
        moon.keyframe_insert(data_path="location", index=0, frame=f)
        moon.keyframe_insert(data_path="location", index=1, frame=f)
        moon.keyframe_insert(data_path="location", index=2, frame=f)

    # ----- Saturn rings -----
    sat = [o for o in bpy.data.objects if o.name == "Planet_Saturn"][0]
    ring = bpy.data.objects.new("Saturn_Rings", None)
    me = bpy.data.meshes.new("Saturn_RingsMesh")
    bm = bmesh.new()
    # annular ring, slightly above/below planet plane
    r_in = 0.85; r_out = 1.9; thick = 0.05
    ns = 64
    vin=[]; vout=[]
    for i in range(ns+1):
        th = 2*math.pi*i/ns
        vin.append(bm.verts.new((r_in*math.cos(th), r_in*math.sin(th), thick)))
        vout.append(bm.verts.new((r_out*math.cos(th), r_out*math.sin(th), thick)))
        vin.append(bm.verts.new((r_in*math.cos(th), r_in*math.sin(th), -thick)))
        vout.append(bm.verts.new((r_out*math.cos(th), r_out*math.sin(th), -thick)))
    # build top/bottom annulus + sides
    # simpler: create a torus-like flat ring via cylinder difference not available; use extruded annulus
    # We'll just make a thin flat cylinder (disc) with hole via scaling? Use a torus is round; we want flat ring.
    # Build faces: top annulus + bottom annulus + outer side + inner side
    # Rebuild cleanly:
    bm = bmesh.new()
    verts=[]
    for i in range(ns+1):
        th=2*math.pi*i/ns
        verts.append((r_in*math.cos(th), r_in*math.sin(th), thick))
        verts.append((r_out*math.cos(th), r_out*math.sin(th), thick))
        verts.append((r_out*math.cos(th), r_out*math.sin(th), -thick))
        verts.append((r_in*math.cos(th), r_in*math.sin(th), -thick))
    for v in verts: bm.verts.new(v)
    # top face (annulus) -> triangle fan between inner and outer rings
    for i in range(ns):
        i0=i*4; i1=i0+1; i2=(i+1)*4; i3=i2+1
        bm.faces.new((bm.verts[i0], bm.verts[i1], bm.verts[i3], bm.verts[i2]))  # top quad segment
        bm.faces.new((bm.verts[i0+2], bm.verts[i1+2], bm.verts[i3+2], bm.verts[i2+2]))  # bottom
        bm.faces.new((bm.verts[i1], bm.verts[i1+2], bm.verts[i3+2], bm.verts[i3]))  # outer side
        bm.faces.new((bm.verts[i0+2], bm.verts[i0], bm.verts[i2], bm.verts[i2+2]))  # inner side
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me); bm.free()
    ring = bpy.data.objects.new("Saturn_Rings", me)
    ring.location = sat.location
    ring.rotation_mode='XYZ'
    ring.rotation_euler = (math.radians(20), 0.0, 0.0)  # tilted rings
    ring.parent = sat
    ring.location = (0.0,0.0,0.0)
    bpy.context.collection.objects.link(ring)
    ring.data.materials.append(MAT_SAT_RING)

    # ----- Camera (slow move) -----
    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    sc.camera = cam
    bpy.context.collection.objects.link(cam)

    def look_at(obj, target):
        direction = target - obj.location
        rot = direction.to_track_quat('-Z', 'Y')
        obj.rotation_euler = rot.to_euler()

    targets = [
        (FRAME_START, mathutils.Vector((14.0,-14.0,9.0)), mathutils.Vector((0.0,0.0,2.2))),
        (60,          mathutils.Vector((24.0,-26.0,15.0)), mathutils.Vector((0.0,0.0,4.2))),
        (FRAME_END,   mathutils.Vector((50.0,-48.0,26.0)), mathutils.Vector((0.0,0.0,5.5))),
    ]
    for (f, loc, tgt) in targets:
        cam.location = loc
        look_at(cam, tgt)
        cam.keyframe_insert(data_path="location", frame=f)
        cam.keyframe_insert(data_path="rotation_euler", frame=f)

    # fill light
    lt2 = bpy.data.lights.new("Fill", 'SUN')
    lt2.energy = 3.0; lt2.color = (0.9,0.9,1.0)
    lo2 = bpy.data.objects.new("Fill", lt2)
    lo2.location = (20,-20,25)
    look_at(lo2, mathutils.Vector((0,0,5)))
    bpy.context.collection.objects.link(lo2)

    # ----- Scene custom properties -----
    sc["gear_pairs"] = json.dumps(gear_pairs)
    sc["shafts"] = json.dumps(shafts)
    sc["module"] = MODULE
    sc["earth_period_frames"] = EARTH_PERIOD

    bpy.context.view_layer.update()

    # save blend
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)

    # ----- Render still at frame 60 -----
    sc.frame_set(60)
    sc.render.filepath = STILL_PATH
    bpy.ops.render.render(write_still=True)

    # ----- Render full animation -----
    sc.render.filepath = os.path.join(ANIM_DIR, "frame")
    bpy.ops.render.render(animation=True)

    print("DONE. blend:", BLEND_PATH)
    print("still:", STILL_PATH)
    print("gear_pairs:", gear_pairs)
    print("shafts:", shafts)

build()
