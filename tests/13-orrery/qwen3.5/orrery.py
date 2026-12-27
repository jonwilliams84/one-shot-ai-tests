#!/usr/bin/env python3
"""
Clockwork Orrery for Blender 5.3
A brass machine of real, working gears carrying planets around the Sun.
"""

import bpy
import math
import json
import os
from mathutils import Vector, Matrix, Quaternion

# Clear the scene
bpy.ops.wm.read_factory_settings(use_empty=True)

# ============== CONFIGURATION ==============

PLANET_PERIODS = {
    'Mercury': 0.2408,
    'Venus': 0.6152,
    'Earth': 1.0,
    'Mars': 1.8808,
    'Jupiter': 11.862,
    'Saturn': 29.457
}

MOON_ORBITS_PER_YEAR = 13.37
FRAMES_TOTAL = 480
FPS = 24
EARTH_PERIOD_FRAMES = 240

PLANET_DISTANCES = {
    'Mercury': 3.0,
    'Venus': 5.0,
    'Earth': 7.0,
    'Mars': 9.0,
    'Jupiter': 14.0,
    'Saturn': 19.0,
}

PLANET_RADII = {
    'Mercury': 0.15,
    'Venus': 0.25,
    'Earth': 0.28,
    'Mars': 0.22,
    'Jupiter': 0.6,
    'Saturn': 0.5,
}

SUN_RADIUS = 0.8

# Gear teeth counts designed for proper ratios
GEARS = {
    'Gear_Crank': (24, 1.0),
    'Gear_Main1': (48, 1.0),
    'Gear_Main2': (24, 1.0),
    'Gear_Main3': (48, 1.0),
    'Gear_EarthDrive': (30, 1.0),
    'Gear_EarthOut': (48, 1.0),
    'Gear_Mercury': (20, 1.0),
    'Gear_Venus': (32, 1.0),
    'Gear_Mars': (30, 1.0),
    'Gear_Jupiter': (142, 1.0),
    'Gear_SaturnA': (80, 1.0),
    'Gear_SaturnB': (16, 1.0),
    'Gear_SaturnPlanet': (94, 1.0),
    'Gear_Moon': (7, 1.0),
}

SHAFTS = [
    ['Crank', 'Gear_Crank'],
    ['Gear_Main1', 'Gear_Main2'],
    ['Gear_Main3', 'Gear_EarthDrive', 'Gear_EarthOut'],
    ['Gear_Mercury', 'Planet_Mercury'],
    ['Gear_Venus', 'Planet_Venus'],
    ['Gear_Mars', 'Planet_Mars'],
    ['Gear_Jupiter', 'Planet_Jupiter'],
    ['Gear_SaturnA', 'Gear_SaturnB'],
    ['Gear_SaturnPlanet', 'Planet_Saturn'],
    ['Gear_Moon', 'Moon'],
]

GEAR_PAIRS = [
    ['Gear_Crank', 'Gear_Main1'],
    ['Gear_Main2', 'Gear_Main3'],
    ['Gear_EarthDrive', 'Planet_Earth'],
    ['Gear_EarthOut', 'Gear_Mercury'],
    ['Gear_EarthOut', 'Gear_Venus'],
    ['Gear_EarthOut', 'Gear_Mars'],
    ['Gear_EarthOut', 'Gear_Jupiter'],
    ['Gear_EarthOut', 'Gear_SaturnA'],
    ['Gear_SaturnB', 'Gear_SaturnPlanet'],
    ['Gear_EarthOut', 'Gear_Moon'],
]

# ============== HELPER FUNCTIONS ==============

def create_gear(name, teeth, module):
    """Create a realistic spur gear with proper teeth."""
    
    pitch_diameter = teeth * module
    pitch_radius = pitch_diameter / 2.0
    outer_radius = pitch_radius * 1.05
    root_radius = pitch_radius * 0.92
    thickness = module * 1.5
    
    gear_data = bpy.data.meshes.new(name)
    gear_obj = bpy.data.objects.new(name, gear_data)
    bpy.context.collection.objects.link(gear_obj)
    
    verts = []
    faces = []
    
    num_teeth = teeth
    tooth_angle = 2 * math.pi / num_teeth
    tooth_width = tooth_angle * pitch_radius * 0.42
    
    for i in range(num_teeth):
        base_angle = i * tooth_angle
        left_angle = base_angle - tooth_width / (2 * pitch_radius)
        right_angle = base_angle + tooth_width / (2 * pitch_radius)
        
        v0 = (root_radius * math.cos(base_angle - tooth_width/(4*pitch_radius)),
              root_radius * math.sin(base_angle - tooth_width/(4*pitch_radius)), thickness/2)
        v1 = (outer_radius * math.cos(left_angle), outer_radius * math.sin(left_angle), thickness/2)
        v2 = (outer_radius * math.cos(right_angle), outer_radius * math.sin(right_angle), thickness/2)
        v3 = (root_radius * math.cos(base_angle + tooth_width/(4*pitch_radius)),
              root_radius * math.sin(base_angle + tooth_width/(4*pitch_radius)), thickness/2)
        
        tooth_front = [len(verts), len(verts)+1, len(verts)+2, len(verts)+3]
        verts.extend([v0, v1, v2, v3])
        
        v0b = (v0[0], v0[1], -thickness/2)
        v1b = (v1[0], v1[1], -thickness/2)
        v2b = (v2[0], v2[1], -thickness/2)
        v3b = (v3[0], v3[1], -thickness/2)
        
        tooth_back = [len(verts), len(verts)+1, len(verts)+2, len(verts)+3]
        verts.extend([v0b, v1b, v2b, v3b])
        
        faces.append(tooth_front)
        faces.append([tooth_back[3], tooth_back[2], tooth_back[1], tooth_back[0]])
        faces.append([tooth_front[1], tooth_front[2], tooth_back[2], tooth_back[1]])
        faces.append([tooth_front[0], tooth_front[1], tooth_back[1], tooth_back[0]])
        faces.append([tooth_front[3], tooth_back[3], tooth_back[2], tooth_front[2]])
    
    hub_radius = root_radius * 0.35
    hub_verts_start = len(verts)
    
    for i in range(20):
        angle = 2 * math.pi * i / 20
        verts.append((hub_radius * math.cos(angle), hub_radius * math.sin(angle), thickness/2))
    for i in range(20):
        angle = 2 * math.pi * i / 20
        verts.append((hub_radius * math.cos(angle), hub_radius * math.sin(angle), -thickness/2))
    
    hub_front = list(range(hub_verts_start, hub_verts_start + 20))
    hub_back = list(range(hub_verts_start + 20, hub_verts_start + 40))
    faces.append(hub_front)
    faces.append(list(reversed(hub_back)))
    
    spoke_count = 4
    spoke_inner = hub_radius * 0.8
    spoke_outer = root_radius * 0.65
    
    for i in range(spoke_count):
        angle = 2 * math.pi * i / spoke_count + math.pi / spoke_count / 2
        hw = 0.15
        
        v0 = (spoke_outer * math.cos(angle - hw), spoke_outer * math.sin(angle - hw), thickness/2)
        v1 = (spoke_inner * math.cos(angle - hw), spoke_inner * math.sin(angle - hw), thickness/2)
        v2 = (spoke_inner * math.cos(angle + hw), spoke_inner * math.sin(angle + hw), thickness/2)
        v3 = (spoke_outer * math.cos(angle + hw), spoke_outer * math.sin(angle + hw), thickness/2)
        
        hole_front = [len(verts), len(verts)+1, len(verts)+2, len(verts)+3]
        verts.extend([v0, v1, v2, v3])
        
        v0b = (v0[0], v0[1], -thickness/2)
        v1b = (v1[0], v1[1], -thickness/2)
        v2b = (v2[0], v2[1], -thickness/2)
        v3b = (v3[0], v3[1], -thickness/2)
        
        hole_back = [len(verts), len(verts)+1, len(verts)+2, len(verts)+3]
        verts.extend([v0b, v1b, v2b, v3b])
        
        faces.append(hole_front)
        faces.append([hole_back[3], hole_back[2], hole_back[1], hole_back[0]])
    
    gear_data.from_pydata(verts, [], faces)
    gear_data.update()
    
    gear_obj['teeth'] = teeth
    gear_obj['module'] = module
    
    return gear_obj, outer_radius, thickness


def create_sun():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=SUN_RADIUS, location=(0, 0, 0))
    sun_obj = bpy.context.active_object
    sun_obj.name = 'Sun'
    return sun_obj


def create_planet(name, radius, distance):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=radius, location=(distance, 0, 0))
    planet_obj = bpy.context.active_object
    planet_obj.name = f'Planet_{name}'
    return planet_obj


def create_moon(radius=0.08, distance_from_earth=0.8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=radius, location=(distance_from_earth, 0, 0))
    moon_obj = bpy.context.active_object
    moon_obj.name = 'Moon'
    return moon_obj


def create_arm(planet_name, length, width=0.12, height=0.06):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(length/2, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = f'Arm_{planet_name}'
    arm_obj.scale = (length, width, height)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


def create_crank():
    bpy.ops.mesh.primitive_cylinder_add(radius=0.1, vertices=16, location=(10, 0, 2))
    crank_obj = bpy.context.active_object
    crank_obj.name = 'Crank'
    return crank_obj


def create_base():
    bpy.ops.mesh.primitive_cylinder_add(radius=12, vertices=32, location=(0, 0, -1.5))
    base_obj = bpy.context.active_object
    base_obj.name = 'Base'
    return base_obj


def setup_materials():
    # Brass material
    brass = bpy.data.materials.new('Brass')
    brass.use_nodes = True
    bsdf = brass.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.7, 0.55, 0.2, 1.0)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.25
    
    # Aged brass
    aged_brass = bpy.data.materials.new('AgedBrass')
    aged_brass.use_nodes = True
    bsdf = aged_brass.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.5, 0.35, 0.15, 1.0)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.4
    
    # Steel material
    steel = bpy.data.materials.new('Steel')
    steel.use_nodes = True
    bsdf = steel.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.7, 0.7, 0.75, 1.0)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.15
    
    # Wood material
    wood = bpy.data.materials.new('DarkWood')
    wood.use_nodes = True
    bsdf = wood.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.25, 0.15, 0.1, 1.0)
    wood.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.0
    wood.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.6
    
    # Glowing Sun material
    sun_mat = bpy.data.materials.new('SunGlow')
    sun_mat.use_nodes = True
    emission_node = sun_mat.node_tree.nodes.new('ShaderNodeEmission')
    emission_node.inputs['Color'].default_value = (1.0, 0.9, 0.7, 1.0)
    emission_node.inputs['Strength'].default_value = 5.0
    output = sun_mat.node_tree.nodes['Material Output']
    sun_mat.node_tree.links.new(emission_node.outputs['Emission'], output.inputs['Surface'])
    
    # Earth material
    earth_mat = bpy.data.materials.new('Earth')
    earth_mat.use_nodes = True
    bsdf = earth_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.1, 0.3, 0.6, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.7
    
    # Venus material
    venus_mat = bpy.data.materials.new('Venus')
    venus_mat.use_nodes = True
    bsdf = venus_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.85, 0.75, 0.5, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    
    # Mars material
    mars_mat = bpy.data.materials.new('Mars')
    mars_mat.use_nodes = True
    bsdf = mars_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.7, 0.3, 0.2, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.7
    
    # Jupiter material
    jupiter_mat = bpy.data.materials.new('Jupiter')
    jupiter_mat.use_nodes = True
    bsdf = jupiter_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.7, 0.5, 0.35, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    
    # Saturn material
    saturn_mat = bpy.data.materials.new('Saturn')
    saturn_mat.use_nodes = True
    bsdf = saturn_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.8, 0.7, 0.5, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.4
    
    # Ring material
    ring_mat = bpy.data.materials.new('SaturnRings')
    ring_mat.use_nodes = True
    bsdf = ring_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.75, 0.65, 0.5, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.3
    bsdf.inputs['Transmission Weight'].default_value = 0.3
    
    # Mercury material
    mercury_mat = bpy.data.materials.new('Mercury')
    mercury_mat.use_nodes = True
    bsdf = mercury_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.5, 0.5, 0.55, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.6
    
    # Moon material
    moon_mat = bpy.data.materials.new('Moon')
    moon_mat.use_nodes = True
    bsdf = moon_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.6, 0.6, 0.65, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.8
    
    # Arm material
    arm_mat = bpy.data.materials.new('ArmBrass')
    arm_mat.use_nodes = True
    bsdf = arm_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.75, 0.6, 0.3, 1.0)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.3
    
    # Shaft material
    shaft_mat = bpy.data.materials.new('ShaftSteel')
    shaft_mat.use_nodes = True
    bsdf = shaft_mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (0.65, 0.65, 0.7, 1.0)
    bsdf.inputs['Metallic'].default_value = 1.0
    bsdf.inputs['Roughness'].default_value = 0.1
    
    return {
        'brass': brass, 'aged_brass': aged_brass, 'steel': steel, 'wood': wood,
        'sun': sun_mat, 'earth': earth_mat, 'venus': venus_mat, 'mars': mars_mat,
        'jupiter': jupiter_mat, 'saturn': saturn_mat, 'mercury': mercury_mat,
        'moon': moon_mat, 'ring': ring_mat, 'arm': arm_mat, 'shaft': shaft_mat,
    }


def apply_material(obj, material):
    if obj.data.materials:
        obj.data.materials[0] = material
    else:
        obj.data.materials.append(material)


def create_shaft(location, height, radius=0.04):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, vertices=16, location=location)
    shaft_obj = bpy.context.active_object
    shaft_obj.name = f'Shaft_{int(location[0])}_{int(location[1])}'
    shaft_obj.scale = (1, 1, height / 2)
    return shaft_obj


def add_saturn_rings(saturn_obj):
    bpy.ops.mesh.primitive_torus_add(major_radius=1.2, minor_radius=0.12, location=saturn_obj.location)
    ring_obj = bpy.context.active_object
    ring_obj.name = 'SaturnRings'
    ring_obj.rotation_euler = (math.radians(25), 0, 0)
    return ring_obj


def setup_animation(gears, planets, moon, arms, camera_obj, camera_target):
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = FRAMES_TOTAL
    bpy.context.scene.render.fps = FPS
    
    earth_angular_speed = 2 * math.pi / EARTH_PERIOD_FRAMES
    
    planet_angular_speeds = {}
    for name, period in PLANET_PERIODS.items():
        period_in_frames = EARTH_PERIOD_FRAMES * period
        planet_angular_speeds[name] = 2 * math.pi / period_in_frames
    
    moon_period_frames = EARTH_PERIOD_FRAMES / MOON_ORBITS_PER_YEAR
    moon_angular_speed = 2 * math.pi / moon_period_frames
    
    # Animate planets
    for name, speed in planet_angular_speeds.items():
        planet_obj = bpy.data.objects.get(f'Planet_{name}')
        if planet_obj:
            for frame in range(1, FRAMES_TOTAL + 1):
                angle = speed * (frame - 1)
                planet_obj.rotation_euler = (0, 0, angle)
                planet_obj.keyframe_insert(data_path='rotation_euler', frame=frame)
    
    # Animate Moon around Earth
    moon_obj = bpy.data.objects.get('Moon')
    if moon_obj:
        earth_obj = bpy.data.objects.get('Planet_Earth')
        moon_distance = 0.8
        
        for frame in range(1, FRAMES_TOTAL + 1):
            earth_pos = earth_obj.location
            moon_angle = moon_angular_speed * (frame - 1)
            
            moon_obj.location = (
                earth_pos[0] + moon_distance * math.cos(moon_angle),
                earth_pos[1] + moon_distance * math.sin(moon_angle),
                earth_pos[2]
            )
            moon_obj.keyframe_insert(data_path='location', frame=frame)
            moon_obj.rotation_euler = (0, 0, moon_angle)
            moon_obj.keyframe_insert(data_path='rotation_euler', frame=frame)
    
    # Calculate gear speeds from gear train
    gear_speeds = {}
    gear_speeds['Gear_Crank'] = earth_angular_speed
    
    gear_adj = {}
    for pair in GEAR_PAIRS:
        g1, g2 = pair
        if g1 not in gear_adj:
            gear_adj[g1] = []
        if g2 not in gear_adj:
            gear_adj[g2] = []
        gear_adj[g1].append(g2)
        gear_adj[g2].append(g1)
    
    visited = {'Gear_Crank'}
    queue = ['Gear_Crank']
    
    while queue:
        current = queue.pop(0)
        current_speed = gear_speeds[current]
        current_teeth = GEARS.get(current, (24, 1.0))[0]
        
        for neighbor in gear_adj.get(current, []):
            if neighbor not in visited:
                neighbor_teeth = GEARS.get(neighbor, (24, 1.0))[0]
                neighbor_speed = -current_speed * (current_teeth / neighbor_teeth)
                gear_speeds[neighbor] = neighbor_speed
                visited.add(neighbor)
                queue.append(neighbor)
    
    # Animate each gear
    for gear_name, speed in gear_speeds.items():
        gear_obj = bpy.data.objects.get(gear_name)
        if gear_obj:
            for frame in range(1, FRAMES_TOTAL + 1):
                angle = speed * (frame - 1)
                gear_obj.rotation_euler = (0, 0, angle)
                gear_obj.keyframe_insert(data_path='rotation_euler', frame=frame)
    
    # Animate arms
    for name in PLANET_PERIODS.keys():
        arm_obj = bpy.data.objects.get(f'Arm_{name}')
        planet_obj = bpy.data.objects.get(f'Planet_{name}')
        if arm_obj and planet_obj:
            for frame in range(1, FRAMES_TOTAL + 1):
                arm_obj.rotation_euler = planet_obj.rotation_euler
                arm_obj.keyframe_insert(data_path='rotation_euler', frame=frame)
    
    # Animate camera - smooth movement with constraint tracking
    camera_obj = bpy.data.objects.get('Camera')
    target_obj = bpy.data.objects.get('CameraTarget')
    if camera_obj and target_obj:
        for frame in range(1, FRAMES_TOTAL + 1):
            t = (frame - 1) / (FRAMES_TOTAL - 1)
            
            start_dist = 25
            end_dist = 35
            dist = start_dist + (end_dist - start_dist) * t
            
            start_height = 18
            end_height = 22
            height = start_height + (end_height - start_height) * t
            
            angle = math.radians(35) + t * math.radians(20)
            
            cam_x = dist * math.cos(angle)
            cam_y = dist * math.sin(angle)
            camera_obj.location = (cam_x, cam_y, height)
            
            # Calculate rotation to look at target
            # Camera looks down -Z, we want -Z to point at target
            direction = (target_obj.location - camera_obj.location).normalized()
            quat = direction.to_track_quat('-X', 'Z')
            camera_obj.rotation_mode = 'QUATERNION'
            camera_obj.rotation_quaternion = quat
            
            camera_obj.keyframe_insert(data_path='location', frame=frame)
            camera_obj.keyframe_insert(data_path='rotation_quaternion', frame=frame)


def build_full_orrery(materials):
    # Create world background (dark gray for contrast)
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.1, 0.1, 0.12, 1.0)
    bg.inputs['Strength'].default_value = 1.0
    bpy.context.scene.world = world
    
    # Create base
    base = create_base()
    apply_material(base, materials['wood'])
    
    # Create Sun
    sun = create_sun()
    apply_material(sun, materials['sun'])
    
    # Create planets
    planets = {}
    for name, distance in PLANET_DISTANCES.items():
        radius = PLANET_RADII[name]
        planet = create_planet(name, radius, distance)
        apply_material(planet, materials[name.lower()])
        planets[name] = planet
    
    # Create Moon
    moon = create_moon()
    apply_material(moon, materials['moon'])
    
    # Create arms
    arms = {}
    for name, distance in PLANET_DISTANCES.items():
        arm = create_arm(name, distance)
        apply_material(arm, materials['arm'])
        arms[name] = arm
    
    # Create crank
    crank = create_crank()
    apply_material(crank, materials['brass'])
    
    # Create all gears with proper positions
    gears = {}
    gear_positions = {
        'Gear_Crank': (0, -8, 1),
        'Gear_Main1': (0, -5, 1),
        'Gear_Main2': (0, -5, 1),
        'Gear_Main3': (0, -2, 1),
        'Gear_EarthDrive': (0, -2, 1),
        'Gear_EarthOut': (0, 0, 1),
        'Gear_Mercury': (5, 2, 1),
        'Gear_Venus': (-4, 4, 1),
        'Gear_Mars': (4, -3, 1),
        'Gear_Jupiter': (-5, -2, 1),
        'Gear_SaturnA': (3, 5, 1),
        'Gear_SaturnB': (3, 5, 1),
        'Gear_SaturnPlanet': (6, 7, 1),
        'Gear_Moon': (8, 0, 1),
    }
    
    for name, (teeth, module) in GEARS.items():
        gear, radius, thickness = create_gear(name, teeth, module)
        pos = gear_positions.get(name, (0, 0, 1))
        gear.location = pos
        apply_material(gear, materials['brass'])
        gears[name] = gear
    
    # Create shafts
    shaft_positions = [(0, -8, 0), (0, -5, 0), (0, -2, 0), (0, 0, 0),
                       (5, 2, 0), (-4, 4, 0), (4, -3, 0), (-5, -2, 0),
                       (3, 5, 0), (6, 7, 0), (8, 0, 0)]
    for pos in shaft_positions:
        shaft = create_shaft(pos, 4)
        apply_material(shaft, materials['steel'])
    
    # Add Saturn rings
    saturn_rings = add_saturn_rings(planets['Saturn'])
    apply_material(saturn_rings, materials['ring'])
    
    # Create camera - positioned to view the orrery
    camera_data = bpy.data.cameras.new('Camera')
    camera_obj = bpy.data.objects.new('Camera', camera_data)
    bpy.context.collection.objects.link(camera_obj)
    # Position camera to view the orrery from above and to the side
    camera_obj.location = (25, 20, 18)
    
    # Create an empty at origin for camera to track
    empty_data = bpy.data.objects.new('CameraTarget', None)
    empty_data.location = (0, 0, 0)
    bpy.context.collection.objects.link(empty_data)
    
    # Use to_track_quat to orient camera
    # Camera in Blender: looks down -Z, Y is "up" in camera space
    # We want camera's -Z to point at target, and camera's Y to align with world Z
    direction = (empty_data.location - camera_obj.location).normalized()
    # Track -Z to direction, with Y as the up axis
    quat = direction.to_track_quat('Z', 'Y')
    # This tracks +Z to direction; we want -Z, so invert
    from mathutils import Quaternion
    quat = Quaternion((0, 0, 1), math.pi) @ quat  # Rotate 180 around Z
    
    camera_obj.rotation_mode = 'QUATERNION'
    camera_obj.rotation_quaternion = quat
    
    camera_obj.data.lens = 28  # Wider angle to see more
    camera_obj.data.sensor_width = 36
    bpy.context.scene.camera = camera_obj
    
    # Create lighting
    # Sun light at center
    light_data = bpy.data.lights.new('SunLight', type='POINT')
    light_data.energy = 1500
    light_data.color = (1.0, 0.95, 0.8)
    light_obj = bpy.data.objects.new('SunLight', light_data)
    light_obj.location = (0, 0, 0)
    bpy.context.collection.objects.link(light_obj)
    
    # Key light
    key_light_data = bpy.data.lights.new('KeyLight', type='SPOT')
    key_light_data.energy = 1000
    key_light_data.spot_size = math.radians(50)
    key_light_data.color = (1.0, 0.98, 0.95)
    key_obj = bpy.data.objects.new('KeyLight', key_light_data)
    key_obj.location = (25, 18, 25)
    key_obj.rotation_euler = (math.radians(60), 0, math.radians(225))
    bpy.context.collection.objects.link(key_obj)
    
    # Rim light
    rim_light_data = bpy.data.lights.new('RimLight', type='SPOT')
    rim_light_data.energy = 400
    rim_light_data.spot_size = math.radians(60)
    rim_light_data.color = (0.8, 0.85, 1.0)
    rim_obj = bpy.data.objects.new('RimLight', rim_light_data)
    rim_obj.location = (-20, -15, 20)
    rim_obj.rotation_euler = (math.radians(50), 0, math.radians(45))
    bpy.context.collection.objects.link(rim_obj)
    
    # Fill light
    fill_light_data = bpy.data.lights.new('FillLight', type='AREA')
    fill_light_data.energy = 300
    fill_light_data.size = 15
    fill_light_data.color = (0.9, 0.92, 0.95)
    fill_obj = bpy.data.objects.new('FillLight', fill_light_data)
    fill_obj.location = (10, -20, 12)
    fill_obj.rotation_euler = (math.radians(70), 0, math.radians(0))
    bpy.context.collection.objects.link(fill_obj)
    
    return gears, planets, moon, arms, crank, base, camera_obj, empty_data


def setup_custom_properties():
    bpy.context.scene['gear_pairs'] = json.dumps(GEAR_PAIRS)
    bpy.context.scene['shafts'] = json.dumps(SHAFTS)


def render_scene():
    output_dir = os.path.dirname(os.path.abspath(__file__))
    
    # Set render settings to Cycles
    bpy.context.scene.render.engine = 'CYCLES'
    bpy.context.scene.render.resolution_x = 1920
    bpy.context.scene.render.resolution_y = 1080
    bpy.context.scene.render.resolution_percentage = 100
    bpy.context.scene.cycles.samples = 32
    
    # Set output path
    bpy.context.scene.render.filepath = os.path.join(output_dir, 'still.png')
    
    # Render frame 60
    bpy.context.scene.frame_set(60)
    bpy.ops.render.render(write_still=True)
    
    # Save blend file
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(output_dir, 'orrery.blend'))


def main():
    print("Building Clockwork Orrery...")
    
    bpy.context.scene.unit_settings.system = 'METRIC'
    
    materials = setup_materials()
    
    gears, planets, moon, arms, crank, base, camera, camera_target = build_full_orrery(materials)
    
    # Debug: print object count
    print(f"Objects in scene: {len(bpy.data.objects)}")
    for obj in bpy.data.objects:
        print(f"  - {obj.name} at {obj.location}")
    
    setup_custom_properties()
    
    setup_animation(gears, planets, moon, arms, camera, camera_target)
    
    render_scene()
    
    print("Orrery complete! Files saved: orrery.blend, still.png")


if __name__ == '__main__':
    main()
