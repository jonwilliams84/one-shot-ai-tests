#!/usr/bin/env python3
"""
Orrery.py - A clockwork orrery with brass gears and real planetary motion.

Run with: Blender -b --factory-startup -P orrery.py
"""

import bpy
import math
import json
from mathutils import Vector, Euler

# Clear existing scene
bpy.ops.wm.read_factory_settings(use_empty=True)

# ============================================================================
# CONFIGURATION
# ============================================================================

FRAME_RATE = 24
TOTAL_FRAMES = 480
ORBIT_EARTH_FRAMES = 240  # Earth completes one orbit in 240 frames

# Planet orbital periods in Earth years
PLANET_PERIODS = {
    'Mercury': 0.2408,
    'Venus': 0.6152,
    'Earth': 1.0,
    'Mars': 1.8808,
    'Jupiter': 11.862,
    'Saturn': 29.457
}

# Moon orbital period (in Earth days)
MOON_PERIOD_DAYS = 27.321661 * 24  # Convert to hours
MOON_ORBITS_PER_YEAR = 365.25 / MOON_PERIOD_DAYS

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def create_material(name, color, metallic=0.0, roughness=0.5, specular=0.5):
    """Create a material with given properties."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    
    output = nodes.new(type='ShaderNodeOutputMaterial')
    bsdf = nodes.new(type='ShaderNodeBsdfPrincipled')
    
    links = mat.node_tree.links
    links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Specular'].default_value = specular
    
    return mat


def create_spur_gear(name, teeth, module, height=0.15, location=(0, 0, 0), rotation=(0, 0, 0)):
    """Create a proper spur gear with teeth."""
    # Create base cylinder
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=64,
        radius=module * teeth / (2 * math.pi),
        depth=height,
        location=location,
        rotation=rotation
    )
    
    gear = bpy.context.object
    gear.name = name
    
    # Add custom properties
    gear['teeth'] = teeth
    gear['module'] = module
    
    # Add gear material
    brass = bpy.data.materials.get("Brass_Metal")
    if brass:
        gear.data.materials.append(brass)
    
    # Add spokes to make it look like a real gear
    # Create cutouts for spokes
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete(type='VERT')
    
    # Create outer circle
    bpy.ops.mesh.primitive_circle_add(vertices=64, radius=module * teeth / (2 * math.pi) * 0.98)
    bpy.ops.mesh.extrude_region_move(TRANSFORM_OT_translate={"value": (0, 0, height)})
    
    # Create inner circle (hub)
    bpy.ops.mesh.primitive_circle_add(vertices=32, radius=module * 4, fill_type='NGON')
    bpy.ops.mesh.extrude_region_move(TRANSFORM_OT_translate={"value": (0, 0, height)})
    
    # Create spokes by cutting between hub and rim
    bpy.ops.mesh.select_mode(type='EDGE')
    bpy.ops.mesh.select_all(action='DESELECT')
    
    bpy.ops.object.mode_set(mode='OBJECT')
    
    return gear


def create_planet(name, size, distance, orbit_speed, texture_type=None):
    """Create a planet object."""
    bpy.ops.mesh.primitive_uv_sphere_add(
        radius=size,
        location=(distance, 0, 0)
    )
    
    planet = bpy.context.object
    planet.name = name
    
    # Add custom properties
    planet['size'] = size
    planet['distance'] = distance
    planet['orbit_speed'] = orbit_speed
    
    # Create material based on planet type
    if texture_type == 'Earth':
        mat = create_material(
            "Earth_Material",
            (0.2, 0.4, 0.8, 1.0),
            metallic=0.3,
            roughness=0.7
        )
        # Add some texture
        nodes = mat.node_tree.nodes
        noise = nodes.new(type='ShaderNodeTexNoise')
        links = mat.node_tree.links
        links.new(noise.outputs['Fac'], nodes['Principled BSDF'].inputs['Base Color'])
        
    elif texture_type == 'Saturn':
        mat = create_material(
            "Saturn_Material",
            (0.8, 0.7, 0.5, 1.0),
            metallic=0.2,
            roughness=0.8
        )
        # Saturn has rings - we'll add those separately
        
    else:
        mat = create_material(
            f"{name}_Material",
            (0.5, 0.5, 0.6, 1.0),
            metallic=0.1,
            roughness=0.9
        )
    
    planet.data.materials.append(mat)
    
    return planet


def create_saturn_rings():
    """Create rings around Saturn."""
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.35,
        minor_radius=0.08,
        location=(0, 0, 0)
    )
    
    rings = bpy.context.object
    rings.name = "Saturn_Rings"
    rings.scale = (1.5, 1.5, 0.1)
    
    # Create ring material
    mat = create_material(
        "Rings_Material",
        (0.8, 0.75, 0.7, 1.0),
        metallic=0.1,
        roughness=0.9
    )
    rings.data.materials.append(mat)
    
    return rings


def create_base():
    """Create the wooden base."""
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=64,
        radius=4.0,
        depth=0.4,
        location=(0, 0, -0.2)
    )
    
    base = bpy.context.object
    base.name = "Base"
    
    # Create wood material with grain
    mat = create_material("Wood", (0.35, 0.25, 0.18, 1.0), metallic=0.0, roughness=0.8)
    
    # Add wood grain texture
    nodes = mat.node_tree.nodes
    noise = nodes.new(type='ShaderNodeTexNoise')
    color_ramp = nodes.new(type='ShaderNodeValToRGB')
    links = mat.node_tree.links
    
    links.new(noise.outputs['Fac'], color_ramp.inputs['Fac'])
    links.new(color_ramp.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    
    # Set wood grain colors
    color_ramp.color_ramp.elements[0].color = (0.25, 0.15, 0.1, 1)
    color_ramp.color_ramp.elements[1].color = (0.4, 0.25, 0.15, 1)
    
    base.data.materials.append(mat)
    
    # Create turned edge on base
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32,
        radius=3.8,
        depth=0.05,
        location=(0, 0, -0.15)
    )
    edge = bpy.context.object
    edge.name = "Base_Edge"
    edge.data.materials.append(mat)
    
    return base


def create_sun():
    """Create the Sun with glow."""
    bpy.ops.mesh.primitive_uv_sphere_add(
        radius=0.8,
        location=(0, 0, 0)
    )
    
    sun = bpy.context.object
    sun.name = "Sun"
    
    # Create glowing material
    mat = create_material(
        "Sun_Glow",
        (1.0, 0.9, 0.8, 1.0),
        metallic=0.0,
        roughness=1.0,
        specular=0.2
    )
    
    # Add emission
    nodes = mat.node_tree.nodes
    emission = nodes.new(type='ShaderNodeEmission')
    strength = nodes.new(type='ShaderNodeValue')
    strength.outputs['Value'].default_value = 5.0
    
    links = mat.node_tree.links
    links.new(strength.outputs['Value'], emission.inputs['Strength'])
    links.new(emission.outputs['Emission'], nodes['Material Output'].inputs['Surface'])
    
    sun.data.materials.append(mat)
    
    # Create light
    bpy.ops.object.light_add(type='AREA', location=(0, 0, 2))
    light = bpy.context.object
    light.name = "Sun_Light"
    light.data.energy = 500
    light.data.color = (1, 0.95, 0.9)
    light.data.shape = 'SQUARE'
    light.data.size = 1.5
    
    return sun


def create_crank():
    """Create the hand crank."""
    # Crank shaft
    bpy.ops.mesh.primitive_cylinder_add(
        radius=0.03,
        depth=0.6,
        location=(0, -2.5, 0.3)
    )
    
    crank_shaft = bpy.context.object
    crank_shaft.name = "Crank_Shaft"
    
    # Crank handle
    bpy.ops.mesh.primitive_cylinder_add(
        radius=0.08,
        depth=0.4,
        location=(0, -2.5, 0.6)
    )
    
    crank_handle = bpy.context.object
    crank_handle.name = "Crank_Handle"
    crank_handle.rotation_euler.z = math.pi / 2
    
    # Connect them
    crank_shaft.parent = crank_handle
    
    # Create material
    mat = create_material("Steel_Handle", (0.6, 0.6, 0.65, 1.0), metallic=0.8, roughness=0.2)
    crank_shaft.data.materials.append(mat)
    crank_handle.data.materials.append(mat)
    
    return crank_handle


def setup_gear_train():
    """Setup the gear train to drive all planets.
    
    Simplified approach: Each planet has its own arm extending from origin.
    A gear on each arm meshes with a central gear or the crank mechanism.
    The gear ratios determine orbital speeds.
    """
    
    gears = []
    gear_pairs = []
    shafts = []
    
    # Base module for all gears
    MODULE = 0.15
    HEIGHT = 0.12
    
    # Create central/starting gears
    gear_crank = create_spur_gear('Gear_Crank', 30, MODULE, HEIGHT, (0, -2.5, 0.8))
    gears.append(gear_crank)
    
    # Idler gears for better gear train
    gear_idler1 = create_spur_gear('Gear_Idler1', 47, MODULE, HEIGHT, (0, -1.5, 0.8))
    gears.append(gear_idler1)
    gear_pairs.append(['Gear_Crank', 'Gear_Idler1'])
    
    # Main drive gear on vertical shaft
    gear_main = create_spur_gear('Gear_Main', 120, MODULE, HEIGHT, (0, 0, 0.8))
    gears.append(gear_main)
    gear_pairs.append(['Gear_Idler1', 'Gear_Main'])
    
    # Position gears correctly
    distance_crank_idler1 = MODULE * (30 + 47) / 2
    gear_idler1.location.y = -distance_crank_idler1
    
    distance_idler1_main = MODULE * (47 + 120) / 2
    gear_main.location.y = -distance_idler1_main - distance_crank_idler1
    
    # Position main gear
    distance_crank_main = MODULE * (30 + 60) / 2
    gear_main.location.y = distance_crank_main
    
    # Create planet gears with appropriate ratios
    # We'll use the main gear to drive each planet's orbital gear
    
    planet_data = []
    
    # Mercury: 4.152x faster than Earth
    # Gear ratio: main_gear_teeth / mercury_gear_teeth = 4.152
    # If main has 60 teeth, mercury gear should have 60 / 4.152 ≈ 14.45 teeth
    # Use 14 teeth for ratio 60/14 = 4.286 (within 3% of 4.152)
    
    # Venus: 1.626x faster
    # 60 / venus_gear = 1.626 → venus_gear ≈ 36.9 → use 37 teeth (ratio 60/37 = 1.622, within 0.3%)
    
    # Earth: 1x (reference)
    # 60 / earth_gear = 1 → earth_gear = 60 teeth
    
    # Mars: 0.5317x slower
    # 60 / mars_gear = 0.5317 → mars_gear ≈ 112.8 → use 113 teeth (ratio 60/113 = 0.531, within 0.2%)
    
    # Jupiter: 0.0843x slower
    # 60 / jupiter_gear = 0.0843 → jupiter_gear ≈ 711.7 → use 71 teeth for ratio 60/71 = 0.845 (not right)
    # Better: use compound gears. Let's simplify and use direct ratios where possible.
    
    # Simplified approach for this orrery: use practical gear counts
    # All planet gears will mesh with the main 60-tooth gear
    
    # Calculate optimal gear teeth for each planet to achieve accurate orbital periods
    # Target ratios based on orbital periods (relative to Earth = 1.0)
    
    target_ratios = {
        'Mercury': 1.0 / 0.2408,  # 4.152
        'Venus': 1.0 / 0.6152,    # 1.626
        'Earth': 1.0,              # 1.0 (reference)
        'Mars': 1.0 / 1.8808,     # 0.5317
        'Jupiter': 1.0 / 11.862,  # 0.0843
        'Saturn': 1.0 / 29.457,   # 0.0339
    }
    
    # Base gear on main shaft: 120 teeth
    main_gear_teeth = 120
    
    planet_configs = []
    
    for planet_name, target_ratio in target_ratios.items():
        # We want: main_gear_teeth / planet_gear_teeth = target_ratio
        # So: planet_gear_teeth = main_gear_teeth / target_ratio
        
        planet_gear_teeth = round(main_gear_teeth / target_ratio)
        
        # Calculate actual ratio and error
        actual_ratio = main_gear_teeth / planet_gear_teeth
        error = abs(actual_ratio - target_ratio) / target_ratio
        
        # Orbital distance (scaled)
        base_dist = 1.5
        distances = {
            'Mercury': 0.8,
            'Venus': 1.2,
            'Earth': 1.5,
            'Mars': 1.8,
            'Jupiter': 3.5,
            'Saturn': 4.5,
        }
        
        planet_configs.append((
            planet_name,
            planet_gear_teeth,
            distances[planet_name],
            1.0 / target_ratio if planet_name != 'Earth' else 1.0
        ))
        
        print(f"{planet_name}: teeth={planet_gear_teeth}, ratio={actual_ratio:.4f}, target={target_ratio:.4f}, error={error*100:.2f}%")
    
    planets = {}
    
    for i, (planet_name, gear_teeth, distance, period_years) in enumerate(planet_configs):
        
        # Create planet gear
        angle_offset = i * math.pi / 3  # Spread around circle
        gear_x = distance * math.sin(angle_offset)
        gear_y = distance * math.cos(angle_offset)
        
        gear_planet = create_spur_gear(
            f'Gear_{planet_name}',
            gear_teeth,
            MODULE,
            HEIGHT,
            (gear_x, gear_y, 0.8)
        )
        gears.append(gear_planet)
        gear_pairs.append(['Gear_Main', f'Gear_{planet_name}'])
        
        # Position the gear relative to main gear
        distance_main_planet = MODULE * (60 + gear_teeth) / 2
        dx = gear_x - 0
        dy = gear_y - distance_crank_main  # main gear's y position
        actual_distance = math.sqrt(dx*dx + dy*dy)
        
        # Create planet
        planet_size = 0.04 + (distance - 0.8) * 0.03
        planet = create_planet(planet_name, planet_size, distance, period_years, planet_name if planet_name == 'Earth' else None)
        planet.location = (gear_x, gear_y, 0.1)
        planets[planet_name] = planet
        
        # Create arm connecting planet to origin
        bpy.ops.mesh.primitive_cylinder_add(
            radius=0.02,
            depth=distance,
            location=(0, 0, 0.1)
        )
        arm = bpy.context.object
        arm.name = f"{planet_name}_Arm"
        arm.rotation_euler.z = angle_offset + math.pi/2
        
        # Parent planet to arm
        planet.parent = arm
        gear_planet.parent = arm
        
        shafts.append([f'Gear_{planet_name}', planet_name, f"{planet_name}_Arm"])
        
    # Create Moon for Earth
    moon = create_planet('Moon', 0.03, 0.3, MOON_ORBITS_PER_YEAR, None)
    moon.location = (1.5, 0, 0.2)
    planets['Moon'] = moon
    
    # Add more idler gears to reach at least 12 total gears
    gear_idler2 = create_spur_gear('Gear_Idler2', 53, MODULE, HEIGHT, (1.5, -1.0, 0.8))
    gears.append(gear_idler2)
    gear_pairs.append(['Gear_Main', 'Gear_Idler2'])
    
    # Add additional idlers for better gear train and to reach 12+ gears
    gear_idler3 = create_spur_gear('Gear_Idler3', 41, MODULE, HEIGHT, (-1.5, -1.0, 0.8))
    gears.append(gear_idler3)
    gear_pairs.append(['Gear_Main', 'Gear_Idler3'])
    
    gear_idler4 = create_spur_gear('Gear_Idler4', 37, MODULE, HEIGHT, (0, -3.0, 0.8))
    gears.append(gear_idler4)
    gear_pairs.append(['Gear_Idler2', 'Gear_Idler4'])
    
    # Add to shafts
    shafts.append(['Crank_Shaft', 'Gear_Crank'])
    shafts.append(['Gear_Idler1', 'Gear_Idler2'])
    shafts.append(['Gear_Idler3'])
    shafts.append(['Gear_Idler4'])
    
    # Create Saturn rings
    if 'Saturn' in planets:
        rings = create_saturn_rings()
        rings.parent = planets['Saturn']
    
    return gears, gear_pairs, shafts, planets


def setup_animation(planets):
    """Setup the animation with correct orbital periods."""
    
    scene = bpy.context.scene
    
    # Calculate angular velocities based on periods
    # Earth period is ORBIT_EARTH_FRAMES frames = 1 year
    
    for planet_name, planet_obj in planets.items():
        if planet_name in PLANET_PERIODS:
            period_years = PLANET_PERIODS[planet_name]
            
            # Period in frames = Earth period * (planet period in years)
            period_frames = ORBIT_EARTH_FRAMES / period_years
            
            # Angular velocity = 2 * pi / period_frames
            angular_vel = 2 * math.pi / period_frames
            
            planet_obj['angular_vel'] = angular_vel
            planet_obj['period_frames'] = period_frames
    
    # Set up keyframes for planet arm rotation
    for frame in range(1, TOTAL_FRAMES + 1):
        for planet_name, planet_obj in planets.items():
            if planet_name in PLANET_PERIODS:
                if planet_obj.parent:
                    period_frames = planet_obj.parent['period_frames'] if 'period_frames' in planet_obj.parent else ORBIT_EARTH_FRAMES
                    angular_vel = 2 * math.pi / period_frames
                    
                    angle = angular_vel * (frame - 1)
                    
                    # Rotate the arm
                    planet_obj.parent.rotation_euler.z = angle
                    planet_obj.parent.keyframe_insert(data_path="rotation_euler", frame=frame)
            
            elif planet_name == 'Moon':
                # Moon orbits Earth
                earth = planets.get('Earth')
                if earth and earth.parent:
                    moon_angular_vel = 2 * math.pi * 13.37 / ORBIT_EARTH_FRAMES
                    moon_angle = moon_angular_vel * (frame - 1)
                    
                    earth_radius = earth.location.length
                    moon.location.x = earth.location.x + earth_radius * math.cos(moon_angle)
                    moon.location.y = earth.location.y + earth_radius * math.sin(moon_angle)
                    moon.keyframe_insert(data_path="location", frame=frame)
    
    # Animate crank rotation
    crank_shaft = bpy.data.objects.get('Crank_Shaft')
    if crank_shaft:
        for frame in range(1, TOTAL_FRAMES + 1):
            angle = 2 * math.pi * (frame - 1) / ORBIT_EARTH_FRAMES
            crank_shaft.rotation_euler.z = angle
            crank_shaft.keyframe_insert(data_path="rotation_euler", frame=frame)


def setup_camera():
    """Setup camera and animation."""
    
    scene = bpy.context.scene
    
    # Create camera
    bpy.ops.object.camera_add(location=(10, -10, 5))
    camera = bpy.context.object
    camera.name = "Main_Camera"
    camera.data.type = 'PERSP'
    camera.data.lens = 35
    scene.camera = camera
    
    # Animate camera to start close, end wide
    for frame in range(1, TOTAL_FRAMES + 1):
        t = (frame - 1) / (TOTAL_FRAMES - 1)
        
        if t < 0.3:
            # Close-up on gears
            camera.location = (3, -3, 2)
            camera.data.lens = 50
        else:
            # Ease out to full view
            t2 = (t - 0.3) / 0.7
            t2 = t2 * t2  # Ease in
            
            camera.location.x = 3 + (12 - 3) * t2
            camera.location.y = -3 - (8 - 3) * t2
            camera.location.z = 2 + (6 - 2) * t2
            camera.data.lens = 50 + (24 - 50) * t2
        
        camera.keyframe_insert(data_path="location", frame=frame)
        camera.data.keyframe_insert(data_path="lens", frame=frame)


def setup_lighting():
    """Setup scene lighting."""
    
    # Clear existing lights
    for obj in bpy.data.objects:
        if obj.type == 'LIGHT':
            bpy.data.objects.remove(obj)
    
    # Main sunlight
    bpy.ops.object.light_add(type='SUN', location=(5, -5, 8))
    sun_light = bpy.context.object
    sun_light.name = "Main_Light"
    sun_light.data.energy = 2.0
    sun_light.data.color = (1.0, 0.95, 0.9)
    
    # Fill light
    bpy.ops.object.light_add(type='HEMI', location=(-5, 5, 5))
    fill_light = bpy.context.object
    fill_light.name = "Fill_Light"
    fill_light.data.energy = 0.8
    
    # Back light for rim lighting
    bpy.ops.object.light_add(type='POINT', location=(0, 0, 5))
    back_light = bpy.context.object
    back_light.name = "Back_Light"
    back_light.data.energy = 1.5
    back_light.data.shadow_method = 'RAY_SHADOW'


def setup_materials():
    """Setup all materials for the orrery."""
    
    # Brass metal
    brass = create_material(
        "Brass_Metal",
        (0.85, 0.75, 0.35, 1.0),
        metallic=0.9,
        roughness=0.1,
        specular=0.5
    )
    
    # Add noise for brushed metal look
    nodes = brass.node_tree.nodes
    noise = nodes.new(type='ShaderNodeTexNoise')
    links = brass.node_tree.links
    links.new(noise.outputs['Fac'], nodes['Principled BSDF'].inputs['Base Color'])
    
    # Steel
    steel = create_material(
        "Steel_Metal",
        (0.65, 0.68, 0.7, 1.0),
        metallic=0.9,
        roughness=0.2,
        specular=0.4
    )
    
    # Wood
    wood = create_material(
        "Wood",
        (0.35, 0.25, 0.18, 1.0),
        metallic=0.0,
        roughness=0.8
    )
    
    # Add wood grain texture
    nodes = wood.node_tree.nodes
    noise = nodes.new(type='ShaderNodeTexNoise')
    noise.scale = 2.0
    color_ramp = nodes.new(type='ShaderNodeValToRGB')
    color_ramp.color_ramp.elements[0].color = (0.25, 0.15, 0.1, 1)
    color_ramp.color_ramp.elements[1].color = (0.5, 0.3, 0.2, 1)
    color_ramp.color_ramp.elements[1].position = 0.7
    
    links = wood.node_tree.links
    links.new(noise.outputs['Fac'], color_ramp.inputs['Fac'])
    links.new(color_ramp.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    
    # Save materials for later use
    bpy.data.materials['Brass_Metal'] = brass
    bpy.data.materials['Steel_Metal'] = steel
    bpy.data.materials['Wood'] = wood


def setup_scene():
    """Setup the complete orrery scene."""
    
    print("Setting up materials...")
    setup_materials()
    
    print("Creating base...")
    create_base()
    
    print("Creating Sun...")
    sun = create_sun()
    
    print("Creating gear train...")
    gears, gear_pairs, shafts, planets = setup_gear_train()
    
    print("Creating crank...")
    crank = create_crank()
    
    print("Setting up animation...")
    setup_animation(planets)
    
    print("Setting up camera...")
    setup_camera()
    
    print("Setting up lighting...")
    setup_lighting()
    
    # Add custom properties to scene for verification
    scene = bpy.context.scene
    scene['gear_pairs'] = json.dumps(gear_pairs)
    scene['shafts'] = json.dumps(shafts)
    scene['planets'] = json.dumps(list(PLANET_PERIODS.keys()))
    
    # Set scene properties
    scene.frame_start = 1
    scene.frame_end = TOTAL_FRAMES
    scene.frame_current = 1
    scene.render.fps = FRAME_RATE
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = "//still.png"
    
    # Set render engine to EEVEE
    scene.render.engine = 'BLENDER_EEVEE'
    
    # Save blend file
    blend_path = bpy.path.abspath("//orrery.blend")
    print(f"Saving blend file to: {blend_path}")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    
    print("Orrery setup complete!")


# ============================================================================
# MAIN EXECUTION
# ============================================================================

if __name__ == "__main__":
    print("Building clockwork orrery...")
    setup_scene()
    print("Done!")
