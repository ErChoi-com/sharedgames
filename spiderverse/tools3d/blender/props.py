"""Turns plain props into finished models: bevelled edges, soft shade in the corners, an ink outline, three detail levels.

  props.py --settings settings.json --out folder  model.glb | folder-of-stl ...

Each result is one .glb with three glTF scenes: near (the default), middle and far. A program that knows nothing about
levels just shows `near`; three.js finds them in `gltf.scenes`.
"""
import argparse
import json
from pathlib import Path

import bpy      # first: it makes bmesh known to Python
import bmesh

from common import (INK_LINE, SHARP, activate, add_outline, apply_modifiers, import_model, longest_side, one_clean_mesh,
                    outline_width, paint, shade, start_empty, triangles)

INK = '#120a26'
FAR_SHARE = 0.35            # triangles left of round parts in the far level
FAR_SPECK = 0.04            # parts smaller than this share of the model are left out there
SIMPLE = 24                 # parts with no more triangles than this (boxes, wedges) are never thinned: they would collapse
SHADE_SAMPLES = 24
SHADE_REACH = 0.25          # of the longest side
SHADE_FLOOR = 0.45          # corners never get darker than this; the comic look adds its own blacks
LONGEST_CORNER = 1.8        # how far a corner of the outline may stand out, in line widths (a box corner needs 1.73)
BEVEL_SHARE = 0.15          # of a part's thinnest side: a bevel must not eat the part


def pieces(shape):
    """The loose parts of a mesh, as lists of faces."""
    left = set(shape.faces)
    while left:
        part, todo = [], [left.pop()]
        while todo:
            face = todo.pop()
            part.append(face)
            for vert in face.verts:          # also parts that only touch in a corner: a bevel there changes both
                for other in vert.link_faces:
                    if other in left:
                        left.remove(other)
                        todo.append(other)
        yield part


def bevel(item, width):
    """Cuts every hard edge. Part by part, because one tiny part would otherwise limit the bevel of all others."""
    shape = bmesh.new()
    shape.from_mesh(item.data)
    for part in list(pieces(shape)):
        corners = {vert for face in part for vert in face.verts}
        thinnest = min(max(v.co[axis] for v in corners) - min(v.co[axis] for v in corners) for axis in range(3))
        cut = min(width, thinnest * BEVEL_SHARE)
        edges = {edge for face in part for edge in face.edges if edge.is_manifold and edge.calc_face_angle_signed(0) > SHARP}
        if edges and cut > 1e-4:
            bmesh.ops.bevel(shape, geom=list(edges), offset=cut, segments=1, profile=0.7, affect='EDGES', clamp_overlap=True, material=-1)
    shape.to_mesh(item.data)
    shape.free()


def copy_of(item, name):
    twin = item.copy()
    twin.data = item.data.copy()
    twin.name = twin.data.name = name
    bpy.context.scene.collection.objects.link(twin)
    return twin


def keep_faces(item, name, wanted):
    """A copy of the object with only the parts for which wanted(part) is true. None if there are none."""
    twin = copy_of(item, name)
    shape = bmesh.new()
    shape.from_mesh(twin.data)
    unwanted = [face for part in list(pieces(shape)) if not wanted(part) for face in part]
    bmesh.ops.delete(shape, geom=unwanted, context='FACES')
    empty = not shape.faces
    shape.to_mesh(twin.data)
    shape.free()
    if not empty:
        return twin
    bpy.data.objects.remove(twin)
    return None


def far_level(item, name):
    """Fewer triangles: no specks, and round parts thinned."""
    speck = longest_side(item) * FAR_SPECK
    simple = lambda part: sum(len(face.verts) - 2 for face in part) <= SIMPLE

    def seen(part):
        corners = [vert.co for face in part for vert in face.verts]
        return max(max(c[axis] for c in corners) - min(c[axis] for c in corners) for axis in range(3)) >= speck
    plain = keep_faces(item, name, lambda part: seen(part) and simple(part))
    round_ = keep_faces(item, f'{name}-round', lambda part: seen(part) and not simple(part))
    if round_:
        round_.modifiers.new('fewer triangles', 'DECIMATE').ratio = FAR_SHARE
        apply_modifiers(round_)
    if not (plain and round_):
        found = plain or round_
        found.name = name
        return found
    activate(plain)
    round_.select_set(True)
    bpy.ops.object.join()
    return plain


def bake_corner_shade(item):
    """Ambient shade per corner, stored as the colour `Shade` that glTF multiplies with the paint."""
    scene = bpy.context.scene
    layer = item.data.color_attributes.new('Shade', 'BYTE_COLOR', 'CORNER')
    item.data.color_attributes.active_color = layer
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = SHADE_SAMPLES
    scene.world.light_settings.distance = longest_side(item) * SHADE_REACH
    activate(item)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for corner in item.data.color_attributes['Shade'].data:
        value = SHADE_FLOOR + (1 - SHADE_FLOOR) * corner.color[0]
        corner.color = (value, value, value, 1)


def outline_of(item, name, ink):
    """Only the hull, as its own object, so that a program can leave it out."""
    hull = copy_of(item, name)
    solid_slots, corners, width = len(hull.data.materials), len(hull.data.vertices), outline_width(item)
    add_outline(hull, width, ink)
    apply_modifiers(hull)
    shape = bmesh.new()
    shape.from_mesh(hull.data)
    # Solidify lists the shape's corners first and then the hull's, in the same order. On very sharp corners it shoots
    # far out; such spikes are pulled back.
    shape.verts.ensure_lookup_table()
    for corner, moved in zip(shape.verts[:corners], shape.verts[corners:]):
        step = moved.co - corner.co
        if step.length > width * LONGEST_CORNER:
            moved.co = corner.co + step.normalized() * width * LONGEST_CORNER
    bmesh.ops.delete(shape, geom=[face for face in shape.faces if face.material_index < solid_slots], context='FACES')
    for face in shape.faces:
        face.material_index = 0
        face.smooth = True
    shape.to_mesh(hull.data)
    shape.free()
    hull.data.materials.clear()
    hull.data.materials.append(ink)
    for color in list(hull.data.color_attributes):
        hull.data.color_attributes.remove(color)
    return hull


def make_levels(source, name):
    """Returns {level: [objects]}. All of them are in the current scene."""
    ink = paint(INK_LINE, INK)
    near = copy_of(source, f'{name}-near')
    bevel(near, 0.0015 + 0.003 * longest_side(source))
    far = far_level(source, f'{name}-far')
    source.name = source.data.name = f'{name}-middle'
    levels = {'near': near, 'middle': source, 'far': far}
    result = {}
    for level, item in levels.items():
        shape_line = outline_of(source if level == 'near' else item, f'{name}-{level}-line', ink)
        result[level] = [item, shape_line]
    for level, item in levels.items():
        shade(item)
        apply_modifiers(item)
        for other in bpy.context.scene.objects:
            other.hide_render = other is not item
        bake_corner_shade(item)
    for other in bpy.context.scene.objects:
        other.hide_render = False
    return result


def export(levels, path):
    """Writes one glTF scene per level."""
    first = bpy.context.scene
    first.name = 'near'
    for level, items in levels.items():
        if level == 'near':
            continue
        scene = bpy.data.scenes.new(level)
        for item in items:
            first.collection.objects.unlink(item)
            scene.collection.objects.link(item)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_active_scene=False, export_yup=True, export_apply=False,
                              export_texcoords=False, export_animations=False, export_vertex_color='ACTIVE', export_attributes=True,
                              export_all_vertex_colors=False, export_active_vertex_color_when_no_material=False)


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument('--settings', type=Path, required=True)
    options.add_argument('--out', type=Path, required=True)
    options.add_argument('models', type=Path, nargs='+')
    given = options.parse_args()
    inks = json.loads(given.settings.read_text(encoding='utf-8'))['inks']
    for path in given.models:
        name = path.stem
        start_empty()
        bpy.context.scene.world = bpy.data.worlds.new('World')
        levels = make_levels(one_clean_mesh(import_model(path, inks), name), name)
        counts = ', '.join(f'{level} {triangles(items[0])}+{triangles(items[1])}' for level, items in levels.items())
        export(levels, given.out / f'{name}.glb')
        print(f'{name}: {counts} triangles (shape+line)', flush=True)


if __name__ == '__main__':
    main()
