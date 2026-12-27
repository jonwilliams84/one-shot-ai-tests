import bpy
import math
import json

# --- Configuration ---
FPS = 24
TOTAL_FRAMES = 480
EARTH_PERIOD = 240.0 # frames

# Planet periods (Earth years)
PERIODS = {
    "Mercury": 0.2408,
    "Venus": 0.6152,
    "Earth": 1.0,
    "Mars": 1.8808,
    "Jupiter": 11.862,
    "Saturn": 29.457
}
M_MOON = 1 / 13.37

# Gear Ratios and Teeth (approximate)
# Ratio = omega_planet / omega_crank
# Crank rotates once in 240 frames (ACW)
GEAR_DATA = {
    "Mercury": {"ratio": 1/0.2408, "teeth": [104, 25], "module": 0.2, "z": 2.0},
    "Venus": {"ratio": 1/0.6152, "teeth": [130, 80], "module": 0.2, "z": 4.0},
    "Earth": {"ratio": 1.0, "teeth": [20, 20], "module": 0.2, "z": 0.0},
    "Mars": {"ratio": 1/1.8808, "teeth": [17, 32], "module": 0.2, "z": 6.0},
    "Jupiter": {"ratio": 1/11.862, "teeth": [[20, 80], [34, 101]], "module": [0.2, 0.1481], "z": 8.0},
    "Saturn": {"ratio": 1/29.457, "teeth": [[20, 100], [20, 118]], "module": [0.2, 0.1739], "z": 10.0},
}

# --- Helpers ---

def create_material(name, color, metallic=0.0, roughness=0.5, emission=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    
    node_principled = nodes.new(type='ShaderNodeBsdfPrincipled')
    node_principled.inputs['Base Color'].default_value = (*color, 1.0)
    node_principled.inputs['Metallic'].default_value = metallic
    node_principled.inputs['Roughness'].default_value = roughness
    if emission > 0:
        if 'Emission Color' in node_principled.inputs:
            node_principled.inputs['Emission Color'].default_value = (*color, 1.0)
            node_principled.inputs['Emission Strength'].default_value = emission
        elif 'Emission' in node_principled.inputs:
            node_principled.inputs['Emission'].default_value = (*color, 1.0)
            
    node_output = nodes.new(type='ShaderNodeOutputMaterial')
    mat.node_tree.links.new(node_principled.outputs['BSDF'], node_output.inputs['Surface'])
    return mat

def create_gear_mesh(teeth, module, height=0.2, hub_radius=0.1):
    pitch_radius = (teeth * module) / 2
    outer_radius = pitch_radius * 1.1
    inner_radius = pitch_radius * 0.9
    
    verts = []
    faces = []
    
    # Bottom and top rings
    for z in [0, height]:
        z_offset = len(verts) if z == height else 0
        for i in range(teeth):
            angle_base = 2 * math.pi * i / teeth
            # Tooth profile: 4 points per tooth
            for r, a in [(inner_radius, angle_base), 
                         (outer_radius, angle_base + 0.02), 
                         (outer_radius, angle_base + 0.04), 
                         (inner_radius, angle_base + 0.06)]:
                verts.append((r * math.cos(a), r * math.sin(a), z))
            # Gap
            for a in [angle_base + 0.08, angle_base + 0.10, angle_base + 0.12, angle_base + 0.14]:
                verts.append((inner_radius * math.cos(a), inner_radius * math.sin(a), z))
    
    # Hubs
    hub_start = len(verts)
    for z in [0, height]:
        z_offset = hub_start + 16 if z == height else hub_start
        for i in range(16):
            angle = 2 * math.pi * i / 16
            verts.append((hub_radius * math.cos(angle), hub_radius * math.sin(angle), z))
            
    # Faces: Rim sides
    for i in range(teeth * 8):
        next_i = (i + 1) % (teeth * 8)
        v1, v2 = i, next_i
        v3, v4 = i + (teeth * 8), next_i + (teeth * 8)
        faces.append((v1, v2, v4, v3))
        
    # Faces: Hub sides
    for i in range(16):
        next_i = (i + 1) % 16
        v1, v2 = hub_start + i, hub_start + next_i
        v3, v4 = hub_start + 16 + i, hub_start + 16 + next_i
        faces.append((v1, v2, v4, v3))
        
    # Top and bottom caps
    for i in range(teeth * 8):
        next_i = (i + 1) % (teeth * 8)
        faces.append((i, hub_start + (i % 16), next_i))
        faces.append((i + teeth * 8, next_i + teeth * 8, hub_start + 16 + (i % 16)))

    mesh = bpy.data.meshes.new("GearMesh")
    mesh.from_pydata(verts, [], faces)
    return mesh

def create_gear_obj(name, teeth, module, position=(0,0,0), rotation=(0,0,0), height=0.2):
    mesh = create_gear_mesh(teeth, module, height)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = position
    obj.rotation_euler = rotation
    bpy.context.collection.objects.link(obj)
    obj["teeth"] = teeth
    obj["module"] = module
    return obj

def setup_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    
    mat_brass = create_material("Brass", (0.8, 0.6, 0.2), metallic=1.0, roughness=0.2)
    mat_steel = create_material("Steel", (0.7, 0.7, 0.8), metallic=1.0, roughness=0.1)
    mat_wood = create_material("Wood", (0.2, 0.1, 0.05), metallic=0.0, roughness=0.8)
    mat_sun = create_material("Sun", (1.0, 0.9, 0.5), metallic=0.0, roughness=0.5, emission=5.0)
    
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1.0, location=(0,0,0))
    sun = bpy.context.active_object
    sun.name = "Sun"
    sun.data.materials.append(mat_sun)
    
    bpy.ops.mesh.primitive_cylinder_add(radius=25, depth=1, location=(0,0,-1))
    base = bpy.context.active_object
    base.name = "Base"
    base.data.materials.append(mat_wood)
    
    bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=2, location=(0,0,0))
    crank = bpy.context.active_object
    crank.name = "Crank"
    crank.data.materials.append(mat_steel)
    
    bpy.ops.mesh.primitive_cylinder_add(radius=0.1, depth=4, location=(-2,0,0))
    handle = bpy.context.active_object
    handle.data.materials.append(mat_steel)
    handle.parent = crank
    
    gear_pairs = []
    shafts = []
    crank_shaft = [crank.name]
    planets = {}
    
    for p_name, p_data in GEAR_DATA.items():
        z = p_data["z"]
        if p_name in ["Jupiter", "Saturn"]:
            n_c1, n_i1 = p_data["teeth"][0]
            m1 = p_data["module"][0]
            dist1 = m1 * (n_c1 + n_i1) / 2
            g_c1 = create_gear_obj(f"Gear_C_{p_name}1", n_c1, m1, (0,0,z))
            g_i1 = create_gear_obj(f"Gear_{p_name}1", n_i1, m1, (dist1, 0, z))
            n_i2, n_f = p_data["teeth"][1]
            m2_adj = dist1 / ((n_i2 + n_f) / 2)
            g_i2 = create_gear_obj(f"Gear_{p_name}2", n_i2, m2_adj, (dist1, 0, z + 0.5))
            g_f = create_gear_obj(f"Gear_{p_name}Final", n_f, m2_adj, (0, 0, z + 0.5))
            crank_shaft.append(g_c1.name)
            shafts.append([g_i1.name, g_i2.name])
            arm_len = 15 if p_name == "Saturn" else 12
            bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=arm_len, location=(arm_len/2, 0, z + 0.5))
            arm = bpy.context.active_object
            arm.rotation_euler[1] = math.pi / 2
            arm.parent = g_f
            arm.data.materials.append(mat_brass)
            p_rad = 1.5 if p_name == "Jupiter" else 1.3
            bpy.ops.mesh.primitive_uv_sphere_add(radius=p_rad, location=(arm_len, 0, z + 0.5))
            planet = bpy.context.active_object
            planet.name = f"Planet_{p_name}"
            planet.parent = arm
            planet.data.materials.append(create_material(f"Mat_{p_name}", (0.5, 0.5, 0.8)))
            if p_name == "Saturn":
                bpy.ops.mesh.primitive_torus_add(major_radius=2.0, minor_radius=0.05, location=(arm_len, 0, z + 0.5))
                rings = bpy.context.active_object
                rings.name = "Saturn_Rings"
                rings.parent = planet
                rings.data.materials.append(create_material("SaturnRings", (0.7, 0.6, 0.4), roughness=0.5))
            planets[p_name] = planet
            gear_pairs.append([g_c1.name, g_i1.name])
            gear_pairs.append([g_i2.name, g_f.name])
            shafts.append([g_f.name, planet.name])
        else:
            n_c, n_f = p_data["teeth"]
            m = p_data["module"]
            dist = m * (n_c + n_f) / 2
            g_c = create_gear_obj(f"Gear_C_{p_name}", n_c, m, (0,0,z))
            g_f = create_gear_obj(f"Gear_{p_name}", n_f, m, (dist, 0, z))
            crank_shaft.append(g_c.name)
            arm_len = 7 if p_name == "Earth" else 5 if p_name == "Venus" else 3 if p_name == "Mercury" else 9
            bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=arm_len, location=(arm_len/2, 0, z))
            arm = bpy.context.active_object
            arm.rotation_euler[1] = math.pi / 2
            arm.parent = g_f
            arm.data.materials.append(mat_brass)
            p_rad = 0.6 if p_name in ["Earth", "Venus"] else 0.3 if p_name == "Mercury" else 0.5
            bpy.ops.mesh.primitive_uv_sphere_add(radius=p_rad, location=(arm_len, 0, z))
            planet = bpy.context.active_object
            planet.name = f"Planet_{p_name}"
            planet.parent = arm
            planet.data.materials.append(create_material(f"Mat_{p_name}", (0.6, 0.4, 0.2)))
            planets[p_name] = planet
            gear_pairs.append([g_c.name, g_f.name])
            shafts.append([g_f.name, planet.name])
            
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(planets["Earth"].location.x + 1, 0, planets["Earth"].location.z))
    moon = bpy.context.active_object
    moon.name = "Moon"
    moon.parent = planets["Earth"]
    moon.data.materials.append(mat_steel)
    
    bpy.context.scene["gear_pairs"] = json.dumps(gear_pairs)
    bpy.context.scene["shafts"] = json.dumps(shafts + [crank_shaft])
    
    for obj in bpy.data.objects:
        if "Gear" in obj.name:
            obj.data.materials.append(mat_brass)
        elif "Crank" in obj.name:
            obj.data.materials.append(mat_steel)
            
    crank.rotation_mode = 'XYZ'
    crank.keyframe_insert(data_path="rotation_euler", frame=1)
    crank.rotation_euler[2] = math.pi * 2 * (TOTAL_FRAMES / EARTH_PERIOD)
    crank.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)
    
    for p_name, p_data in GEAR_DATA.items():
        gear_name = f"Gear_{p_name}Final" if p_name in ["Jupiter", "Saturn"] else f"Gear_{p_name}"
        g_obj = bpy.data.objects.get(gear_name)
        if g_obj:
            g_obj.rotation_mode = 'XYZ'
            g_obj.keyframe_insert(data_path="rotation_euler", frame=1)
            rot_final = (2 * math.pi / EARTH_PERIOD) * p_data["ratio"] * TOTAL_FRAMES
            g_obj.rotation_euler[2] = rot_final
            g_obj.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)
                
    moon.rotation_mode = 'XYZ'
    moon.keyframe_insert(data_path="rotation_euler", frame=1)
    moon.rotation_euler[2] = (2 * math.pi / EARTH_PERIOD) * (1 / M_MOON) * TOTAL_FRAMES
    moon.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)
    
    bpy.ops.object.camera_add()
    cam = bpy.context.active_object
    bpy.context.scene.camera = cam
    cam.location = (10, -20, 10)
    cam.rotation_euler = (math.radians(60), 0, math.radians(-30))
    cam.keyframe_insert(data_path="location", frame=1)
    cam.keyframe_insert(data_path="rotation_euler", frame=1)
    cam.location = (0, -40, 20)
    cam.rotation_euler = (math.radians(45), 0, 0)
    cam.keyframe_insert(data_path="location", frame=TOTAL_FRAMES)
    cam.keyframe_insert(data_path="rotation_euler", frame=TOTAL_FRAMES)
    
    bpy.context.scene.render.engine = 'BLENDER_EEVEE'
    bpy.context.scene.render.resolution_x = 1920
    bpy.context.scene.render.resolution_y = 1080
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = TOTAL_FRAMES
    
    return cam

if __name__ == "__main__":
    setup_scene()
    bpy.ops.wm.save_as_mainfile(filepath="orrery.blend")
    bpy.context.scene.frame_set(60)
    bpy.context.scene.render.filepath = "still.png"
    bpy.ops.render.render(write_still=True)
