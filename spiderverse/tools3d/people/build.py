"""python build.py courier [--clay folder]: builds people into assets/models/people/, and pictures of them as clay."""
import argparse
import importlib
import math
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
import numpy as np

import cloth
import export
from dressing import MODELS, Person


def clay(me, folder, name, views=((0, 1.05, 5.7, 72, 420), (40, 1.05, 5.7, 72, 420), (180, 1.05, 5.7, 72, 420), (30, None, 1.6, 95, 620))):
    """Pictures straight from Blender, to judge the shape without the comic drawing."""
    from mathutils import Vector
    me.body.hide_render = True
    for part in me.parts:
        item, colour = part['item'], np.asarray(part['colour'], float)
        material = bpy.data.materials.new(part['name'])
        material.use_nodes = True
        shader = material.node_tree.nodes['Principled BSDF']
        shader.inputs['Roughness'].default_value = 0.65
        if colour.ndim == 2:
            if part['name'] == 'skin':
                for full, tone in me.stubble:
                    colour = np.where(full[:, None], tone, colour)
                colour = colour[[d.value for d in item.data.attributes['row'].data]]
            layer = item.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
            layer.data.foreach_set('color', np.c_[colour ** 2.2, np.ones(len(colour))].ravel())
            node = material.node_tree.nodes.new('ShaderNodeVertexColor')
            node.layer_name = 'paint'
            material.node_tree.links.new(node.outputs[0], shader.inputs['Base Color'])
        else:
            shader.inputs['Base Color'].default_value = (*(colour ** 2.2), 1)
        item.data.materials.clear()
        item.data.materials.append(material)
    scene = bpy.context.scene
    scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = 'CYCLES', 10, True
    scene.view_settings.view_transform = 'Standard'
    world = scene.world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.38, 0.45, 1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = 3, (math.radians(50), 0, math.radians(50))
    camera = scene.camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    for item in (sun, camera):
        bpy.context.collection.objects.link(item)
    for i, (turn, height, away, lens, width) in enumerate(views):
        a, height = math.radians(turn), height or me.eye[1] - 0.02
        camera.location, camera.data.lens = (math.sin(a) * away, -math.cos(a) * away, height), lens
        camera.rotation_euler = (Vector((0, 0, height)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.resolution_x, scene.render.resolution_y, scene.render.filepath = width, 720, str(Path(folder) / f'{name}-{i}.png')
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('names', nargs='+')
    parser.add_argument('--clay')
    asked = parser.parse_args()
    (MODELS / 'people').mkdir(exist_ok=True)
    for name in asked.names:
        start = time.time()
        me = importlib.import_module(name).dress()
        bones = export.skeleton(me.points)
        count = export.write(MODELS / 'people' / f'{name}.glb', me.pack(), bones, {'sole': round(float(bones[0]['footL'][1]) + me.sole, 4)})
        print(f'{name}: {count} triangles, {time.time() - start:.0f} s', flush=True)
        if asked.clay:
            clay(me, asked.clay, name)


main()
