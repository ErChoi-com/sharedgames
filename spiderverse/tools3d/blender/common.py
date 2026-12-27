"""What the Blender scripts share: importing, colours, clean meshes and the ink outline."""
import math
import sys
from pathlib import Path

import bpy      # first: it makes bmesh known to Python
import bmesh

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

WELD = 1e-5                          # metres; corners closer than this are one corner
SHARP = math.radians(35)             # edges sharper than this stay hard
FLAT = math.radians(0.4)             # faces closer than this to one plane become one face
INK_LINE = 'ink-line'                # the outline's material


def start_empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def from_hex(text):
    """'#ff1a6b' as Blender's scene-linear colour."""
    channels = [int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]


def paint(name, hex_color, glow=False):
    """A plain matt material that other programs understand too."""
    material = bpy.data.materials.new(name)
    if not material.node_tree:
        material.use_nodes = True
    shader = next(node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED')
    color = (*from_hex(hex_color), 1)
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = 1
    shader.inputs['Emission Color'].default_value = color
    shader.inputs['Emission Strength'].default_value = 1 if glow else 0
    material.use_backface_culling = True
    material.diffuse_color = color
    return material


def import_model(path, inks):
    """Loads a .glb, or a folder with one <ink>.stl per ink (metres, z up). Returns its mesh objects."""
    before = set(bpy.data.objects)
    if path.is_dir():
        for file in sorted(path.glob('*.stl')):
            if file.stem not in inks:
                raise ValueError(f'{file}: the kit has no ink called {file.stem}')
            bpy.ops.wm.stl_import(filepath=str(file))
            bpy.context.object.data.materials.append(paint(file.stem, inks[file.stem]['color'], inks[file.stem]['glow']))
    else:
        bpy.ops.import_scene.gltf(filepath=str(path))
    added = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in added if o.type == 'MESH']
    if not meshes:
        raise ValueError(f'{path} holds no mesh')
    for item in meshes:                        # flat list: keep the place, drop the parents
        place = item.matrix_world.copy()
        item.parent = None
        item.matrix_world = place
    for item in added:
        if item not in meshes:
            bpy.data.objects.remove(item)
    return meshes


def activate(item):
    bpy.ops.object.select_all(action='DESELECT')
    item.select_set(True)
    bpy.context.view_layer.objects.active = item


def one_clean_mesh(meshes, name):
    """Welds each part, merges flat triangles into whole faces, joins all parts to one object with real coordinates."""
    for item in meshes:
        mesh = item.data
        if 'custom_normal' in mesh.attributes:
            mesh.attributes.remove(mesh.attributes['custom_normal'])
        mesh.transform(item.matrix_world)
        item.matrix_world.identity()
        shape = bmesh.new()
        shape.from_mesh(mesh)
        bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=WELD)
        bmesh.ops.dissolve_degenerate(shape, edges=shape.edges, dist=WELD)
        bmesh.ops.dissolve_limit(shape, angle_limit=FLAT, verts=shape.verts, edges=shape.edges, delimit={'NORMAL'})
        shape.to_mesh(mesh)
        shape.free()
    bpy.ops.object.select_all(action='DESELECT')
    for item in meshes:
        item.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    joined = bpy.context.object
    joined.name = joined.data.name = name
    return joined


def shade(item):
    """Smooth where the form is round, hard at the edges, and flat faces truly flat."""
    item.data.shade_smooth()
    item.data.set_sharp_from_angle(angle=SHARP)
    weighted = item.modifiers.new('clean normals', 'WEIGHTED_NORMAL')
    weighted.keep_sharp = True


def longest_side(item):
    return max(item.dimensions)


def outline_width(item):
    """How thick a drawn line is on this model: thin on small things, but never lost on large ones."""
    return 0.0025 + 0.004 * longest_side(item)


def add_outline(item, width, material):
    """The inverted hull: the same shape a little larger, seen from inside, so only its rim shows as a line."""
    slots = item.data.materials
    count = len(slots)
    slots.append(material)
    hull = item.modifiers.new('ink outline', 'SOLIDIFY')
    hull.thickness = width
    hull.offset = 1
    hull.use_flip_normals = True
    hull.use_rim = False
    hull.use_even_offset = True
    hull.thickness_clamp = 0
    hull.material_offset = count         # clamped to the last slot, which is the ink
    return hull


def apply_modifiers(item):
    """Bakes all modifiers into the mesh."""
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(item.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    old = item.data
    item.modifiers.clear()
    item.data = mesh
    bpy.data.meshes.remove(old)
    mesh.name = item.name


def triangles(item):
    item.data.calc_loop_triangles()
    return len(item.data.loop_triangles)
