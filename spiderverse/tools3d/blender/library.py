"""Builds comic-looks.blend: the looks of src/looks.js as Blender materials, for people who work in Blender.

  library.py --settings settings.json --model proof.glb --out comic-looks.blend [--proof folder] [--looks print noir]

Every layer is a node group with the same settings as on the web page, made from the same GLSL by glsl_nodes.py. A look is
a chain of layers. Layers that must see the finished picture around a spot (sketch lines, colour bleeding) cannot be
nodes; they are left out and listed on the material as the property `left_out`.
EEVEE only: the groups use Shader to RGB, which Cycles does not have.
"""
import argparse
import json
import math
import re
from pathlib import Path

import bpy
from mathutils import Vector

from common import add_outline, from_hex, import_model, one_clean_mesh, paint, shade, start_empty
from glsl_nodes import Graph, Library, Unsupported, Value, Writer, read_functions

PAGE_HEIGHT = 800                # design units, as in src/main.js
METRE = 1.2                      # the page's view of one metre at one metre away, in page heights
DRAWN_ON = 3                     # frames that one drawing stays
SAMPLE_INK = '#ff1a6b'
READS_PICTURE = re.compile(r'\b(inkAt|shapeAt|lineAt|outlineAt|overshootAt|texture)\(|m\.line\b|m\.edge\b')
DRAWS_LINE = {'ink', 'ownLine', 'pencil', 'scratch', 'sketch', 'dashes', 'neonLine', 'outline'}   # done by the ink outline and Freestyle instead
LINE_TINTS = ('near_', 'lead', 'ink', 'tube', 'bare')
MOOD = {'uMoodDeep': (0.10, 0.20, 0.42), 'uMoodLight': (0.98, 0.55, 0.62)}
# The web page looks at 25 strokes for every spot. As nodes that is thousands of them, which takes minutes to prepare,
# so in Blender the strokes are stretched cells: the same settings and results, a slightly simpler stroke.
SIMPLER = """
vec3 strokes(vec2 p, float size, float long_, float angle, float grain) {
  float a = angle + (noise(p / (size * 6.0)) - 0.5) * 1.6 * grain;
  vec2 d = turn(p, -a) / vec2(size * long_, size);
  vec3 c = cells(d);
  return vec3(c.z, falling(0.0, 0.25, c.y), noise(vec2(d.x * 1.3 + c.z * 30.0, d.y * 13.0)));
}
"""
MARKS = {'light': 'Light', 'tone': 'Tone', 'base': 'Base', 'far': 'Far', 'figure': 'Figure', 'normal': 'Normal', 'nook': 'Nook', 'px': 'Page', 'at': 'Place',
         'lit': 'Lamp light', 'shine': 'Shine'}
VECTORS = {'Base': 3, 'Lamp light': 3, 'Normal': 2, 'Page': 2, 'Place': 2}
COMIC_LIGHT = Vector((-0.55, -0.62, 0.62)).normalized()      # towards the sun


def scene_value(graph, path):
    """Reads a value of the scene (such as frame_current) or one of its own properties."""
    node = graph.node('ShaderNodeAttribute')
    node.attribute_type = 'VIEW_LAYER'
    node.attribute_name = path
    node.label = path
    return node


def page_size(graph):
    wide, high = (scene_value(graph, f'render.resolution_{axis}').outputs['Fac'] for axis in 'xy')
    return Value([graph.mul(graph.div(wide, high), float(PAGE_HEIGHT)), float(PAGE_HEIGHT)])


def drawing_number(graph):
    return Value([graph.math('FLOOR', graph.div(scene_value(graph, 'frame_current').outputs['Fac'], float(DRAWN_ON)))])


def random_number(graph, given):
    """hash(): Blender's own random numbers. Other numbers than on the web page, just as random, and a sixth of the nodes."""
    key = ('hash', *(part if isinstance(part, float) else (part.node.name, part.identifier) for part in given[0].parts))
    if key not in graph.known:
        place, noise = graph.node('ShaderNodeCombineXYZ'), graph.node('ShaderNodeTexWhiteNoise', noise_dimensions='2D')
        for part, socket in zip(given[0].parts, place.inputs):
            graph.link(part, socket)
        graph.tree.links.new(place.outputs[0], noise.inputs['Vector'])
        graph.known[key] = noise.outputs['Value']
    return Value([graph.known[key]])


OUTSIDE = {
    'uPixel': lambda graph: Value([1.0]), 'uDots': lambda graph: Value([1.0]), 'uHatch': lambda graph: Value([1.0]),
    'uLines': lambda graph: Value([1.0]), 'PI': lambda graph: Value([math.pi]), 'uCenter': lambda graph: Value([0.5, 0.5]),
    'm.sky': lambda graph: Value([0.0]),       # Blender's sky is the world, and has no material
    'uSize': page_size, 'uStep': drawing_number,
    **{name: (lambda graph, color=color: Value(color)) for name, color in MOOD.items()},
}


class Tree:
    """A node group under construction, with named sockets."""
    def __init__(self, name, about=''):
        self.tree = bpy.data.node_groups.new(name, 'ShaderNodeTree')
        self.tree.description = about
        self.graph = Graph(self.tree)
        self.start = self.graph.node('NodeGroupInput')
        self.end = None

    def socket(self, name, kind='Float', value=None, low=None, high=None, out=False, panel=None):
        item = self.tree.interface.new_socket(name, in_out='OUTPUT' if out else 'INPUT', socket_type=f'NodeSocket{kind}', parent=panel)
        if value is not None:
            item.default_value = value
        if low is not None:
            item.min_value, item.max_value = low, high
        return item

    def panel(self, name):
        return self.tree.interface.new_panel(name, default_closed=True)

    def given(self, name):
        return self.start.outputs[name]

    def finish(self, results):
        self.end = self.graph.node('NodeGroupOutput')
        for name, value in results.items():
            self.graph.link(value, self.end.inputs[name])
        return self.tree

    def split(self, socket, size=3):
        node = self.graph.node('ShaderNodeSeparateXYZ')
        self.tree.links.new(socket, node.inputs[0])
        return Value(node.outputs[i] for i in range(size))

    def join(self, value):
        node = self.graph.node('ShaderNodeCombineXYZ')
        for part, socket in zip(value.parts, node.inputs):
            self.graph.link(part, socket)
        return node.outputs[0]

    def use(self, group, **given):
        node = self.graph.node('ShaderNodeGroup', node_tree=group)
        for name, value in given.items():
            self.graph.link(value, node.inputs[name])
        return node


def curved(made, socket, power):
    node = made.graph.node('ShaderNodeGamma')
    made.tree.links.new(socket, node.inputs['Color'])
    node.inputs['Gamma'].default_value = power
    return node.outputs[0]


def printed(made, socket):
    """Blender's light values -> the page's colour values, in which src/shaders works."""
    return made.split(curved(made, socket, 1 / 2.2))


def lit(made, value):
    """The way back."""
    return curved(made, made.join(value), 2.2)


def readable(name):
    return re.sub(r'([A-Z])', r' \1', name.rstrip('_')).strip().capitalize()


def mark_group():
    """Everything a layer may ask about a spot: the counterpart of `Mark` in src/print.js."""
    made = Tree('Comic Mark', 'What the layers need to know about a spot: light, tone, page place and more. Works in EEVEE.')
    made.socket('Color', 'Color', (*from_hex(SAMPLE_INK), 1))
    made.socket('Glow', value=0.0, low=0.0, high=1.0)
    made.socket('Focus', value=8.0, low=0.1, high=1000.0)
    made.socket('Stick', value=1.0, low=0.0, high=1.0)
    for name in MARKS.values():
        made.socket(name, 'Vector' if name in VECTORS else 'Float', out=True)
    g, tree = made.graph, made.tree
    # Light: what the lamps really do (with their shadows), then turned into 0..1 like the web page's `light`.
    white = g.node('ShaderNodeBsdfDiffuse')
    white.inputs['Color'].default_value = (1, 1, 1, 1)
    seen = g.node('ShaderNodeShaderToRGB')
    tree.links.new(white.outputs[0], seen.inputs[0])
    gray = g.node('ShaderNodeRGBToBW')
    tree.links.new(seen.outputs[0], gray.inputs[0])
    strength = g.math('MINIMUM', gray.outputs[0], 1.0)
    # Lamps of another colour than white show as the coloured part of the light.
    red, green, blue = made.split(seen.outputs[0]).parts
    pale = g.math('MINIMUM', red, g.math('MINIMUM', green, blue))
    lamps = Value([g.sub(part, pale) for part in (red, green, blue)])
    gloss = g.node('ShaderNodeBsdfAnisotropic')
    gloss.inputs['Roughness'].default_value = 0.35
    mirrored, bright = g.node('ShaderNodeShaderToRGB'), g.node('ShaderNodeRGBToBW')
    tree.links.new(gloss.outputs[0], mirrored.inputs[0])
    tree.links.new(mirrored.outputs[0], bright.inputs[0])
    place = g.node('ShaderNodeNewGeometry')
    to_sun = made.split(scene_value(g, 'comic_sun').outputs['Vector'])
    facing = Writer(None, g, {}).dot(made.split(place.outputs['Normal']), to_sun)
    away = g.math('MINIMUM', g.add(g.mul(facing, 0.5), 0.5), 0.26)
    shaded = g.mix(away, g.add(g.mul(strength, 0.5), 0.5), g.at_least(strength, 0.04))
    light = g.mix(shaded, 2.0, g.at_least(made.given('Glow'), 0.5))
    base = printed(made, made.given('Color'))
    camera = g.node('ShaderNodeCameraData')
    depth, focus = camera.outputs['View Z Depth'], made.given('Focus')
    far = g.smooth(g.mul(focus, 1.5), g.mul(focus, 7.0), depth)
    info = g.node('ShaderNodeObjectInfo')
    figure = g.at_least(info.outputs['Object Index'], 0.5)
    turned = g.node('ShaderNodeVectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='CAMERA')
    tree.links.new(place.outputs['Normal'], turned.inputs[0])
    corners = g.node('ShaderNodeAmbientOcclusion')
    corners.inputs['Distance'].default_value = 0.4
    nook = g.sub(1.0, g.math('MINIMUM', corners.outputs['AO'], 1.0))
    where = g.node('ShaderNodeTexCoord')
    window, size = made.split(where.outputs['Window'], 2), page_size(g)
    page = Value([g.mul(a, b) for a, b in zip(window.parts, size.parts)])
    # Marks that stick: measured on the object, and doubled or halved with distance so that they keep their size on the page.
    own, side = made.split(where.outputs['Object']), made.split(where.outputs['Normal'])
    x, y, z = (g.math('ABSOLUTE', part) for part in side.parts)
    up = g.math('GREATER_THAN', z, g.math('MAXIMUM', x, y))
    sideways = g.math('GREATER_THAN', x, y)
    ox, oy, oz = own.parts
    stuck = [g.mix(g.mix(ox, oy, sideways), ox, up), g.mix(oz, oy, up)]
    scale = g.math('POWER', 2.0, g.math('ROUND', g.math('LOGARITHM', g.div(METRE * PAGE_HEIGHT, depth), 2.0)))
    placed = Value([g.mix(a, g.mul(b, scale), made.given('Stick')) for a, b in zip(page.parts, stuck)])
    tone = g.math('ADD', g.add(g.mul(g.math('MINIMUM', light, 1.0), 0.6), g.mul(Writer(None, g, {}).dot(base, Value([0.299, 0.587, 0.114])), 0.45)),
                  g.mul(g.at_least(light, 1.9), 0.3), clamp=True)
    return made.finish({'Light': light, 'Tone': tone, 'Base': made.join(base), 'Far': far, 'Figure': figure, 'Nook': nook,
                        'Normal': made.join(made.split(turned.outputs[0], 2)), 'Page': made.join(page), 'Place': made.join(placed),
                        'Lamp light': made.join(lamps), 'Shine': g.math('MINIMUM', bright.outputs[0], 1.0)})


def mark_names(made, code, panel):
    """Gives the group a socket for each part of the mark that the code reads. Returns GLSL name -> value."""
    asked = {part for part in MARKS if re.search(rf'\bm\.{part}\b', code)}
    asked |= {part for part, name in {'px': 'p', 'at': 'q', 'tone': 'tone'}.items() if re.search(rf'(?<![\w.]){name}\b', code)}
    names = {}
    for part in sorted(asked):
        name = MARKS[part]
        made.socket(name, 'Vector' if name in VECTORS else 'Float', panel=panel)
        names[f'm.{part}'] = made.split(made.given(name), VECTORS[name]) if name in VECTORS else Value([made.given(name)])
    for short, part in {'p': 'px', 'q': 'at', 'tone': 'tone'}.items():
        if f'm.{part}' in names:
            names[short] = names[f'm.{part}']
    return names


def layer_group(name, layer, library):
    """One layer of src/shaders as a node group with the same settings."""
    code = layer['glsl']
    if layer['group'] == 'warp':
        raise Unsupported('it moves the finished picture')
    if READS_PICTURE.search(code):
        raise Unsupported('it reads the finished picture around the spot')
    made = Tree(f'Comic · {readable(name)}', layer['about'])
    try:
        made.socket('Color', 'Color', (1, 1, 1, 1))
        made.socket('Strength', value=1.0, low=0.0, high=1.0)
        for param, (usual, low, high) in layer['params'].items():
            made.socket(readable(param), value=float(usual), low=float(low), high=float(high))
        for tint, usual in (layer.get('tints') or {}).items():
            made.socket(f'{readable(tint)} color', 'Color', (*from_hex(usual), 1))
        names = mark_names(made, code, made.panel('From Comic Mark'))
        g = made.graph
        before = printed(made, made.given('Color'))
        names['color'] = before
        names |= {param: Value([made.given(readable(param))]) for param in layer['params']}
        names |= {tint: printed(made, made.given(f'{readable(tint)} color')) for tint in layer.get('tints') or {}}
        writer = Writer(library, g, names)
        writer.run(code)
        after = [g.mix(a, b, made.given('Strength')) for a, b in zip(before.parts, writer.names['color'].parts)]
        made.socket('Color', 'Color', out=True)
        return made.finish({'Color': lit(made, Value(after))})
    except Unsupported:
        bpy.data.node_groups.remove(made.tree)
        raise


def place_group(name, code, library):
    """Where a layer applies: the counterpart of PLACES in src/shaders/layers.js."""
    made = Tree(f'Comic Where · {name}')
    made.socket('Strength', value=1.0, low=0.0, high=1.0)
    names = mark_names(made, code, None)
    made.socket('Strength', out=True)
    try:
        where = Writer(library, made.graph, names).run(f'return {code};')
    except Unsupported:
        bpy.data.node_groups.remove(made.tree)
        raise
    return made.finish({'Strength': made.graph.mul(made.given('Strength'), where.parts[0])})


class Looks:
    """Makes the looks, sharing one group per layer."""
    def __init__(self, settings):
        self.settings = settings
        self.library = Library(settings['functions'], OUTSIDE, {'hash': random_number})
        self.library.functions |= read_functions(SIMPLER)
        self.mark = mark_group()
        self.groups, self.places, self.refused = {}, {}, {}

    def layer(self, name):
        if name in self.refused:
            raise Unsupported(self.refused[name])
        if name not in self.groups:
            try:
                self.groups[name] = layer_group(name, self.settings['layers'][name], self.library)
            except Unsupported as reason:
                self.refused[name] = str(reason)
                raise
        return self.groups[name]

    def place(self, name):
        if name not in self.places:
            self.places[name] = place_group(name, self.settings['places'][name], self.library)
        return self.places[name]

    def look(self, name):
        """Returns (group, names of the layers left out)."""
        look, left_out = self.settings['looks'][name], []
        made = Tree(f'Comic Look · {name}', f'The look "{name}" of the comic shader.')
        made.socket('Color', 'Color', (*from_hex(SAMPLE_INK), 1))
        made.socket('Glow', value=0.0, low=0.0, high=1.0)
        made.socket('Focus', value=8.0, low=0.1, high=1000.0)
        made.socket('Shader', 'Shader', out=True)
        made.socket('Color', 'Color', out=True)
        links = made.tree.links
        mark = made.use(self.mark, Color=made.given('Color'), Glow=made.given('Glow'), Focus=made.given('Focus'), Stick=float(look['stick']))
        color, column = made.given('Color'), 1
        for item in look['layers']:
            try:
                group = self.layer(item['layer'])
                place = None if item['where'] == 'all' else self.place(item['where'])
            except Unsupported as reason:
                if item['layer'] not in DRAWS_LINE:
                    left_out.append(f'{item["layer"]}: {reason}')
                continue
            node = made.use(group)
            node.label = readable(item['layer'])
            node.location, node.hide = (column * 260, 0), False
            links.new(color, node.inputs['Color'])
            for param, value in item['params'].items():
                node.inputs[readable(param)].default_value = value
            for tint, value in item['tints'].items():
                node.inputs[f'{readable(tint)} color'].default_value = (*from_hex(value), 1)
            for socket in MARKS.values():
                if socket in node.inputs:
                    links.new(mark.outputs[socket], node.inputs[socket])
            node.inputs['Strength'].default_value = item['strength']
            if place:
                where = made.use(place, Strength=item['strength'])
                where.label, where.location = f'only: {item["where"]}', (column * 260, 260)
                for socket in MARKS.values():
                    if socket in where.inputs:
                        links.new(mark.outputs[socket], where.inputs[socket])
                links.new(where.outputs[0], node.inputs['Strength'])
            color, column = node.outputs[0], column + 1
        shine = made.graph.node('ShaderNodeEmission')
        shine.location = (column * 260, 0)
        links.new(color, shine.inputs['Color'])
        tree = made.finish({'Shader': shine.outputs[0], 'Color': color})
        made.end.location = (column * 260 + 220, 0)
        made.start.location, mark.location = (-260, 0), (0, 300)
        return tree, left_out


def look_material(name, group, hex_color, glow=False):
    material = bpy.data.materials.new(name)
    if not material.node_tree:
        material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    node, end = tree.nodes.new('ShaderNodeGroup'), tree.nodes.new('ShaderNodeOutputMaterial')
    node.node_tree, node.width = group, 240
    node.inputs['Color'].default_value = (*from_hex(hex_color), 1)
    node.inputs['Glow'].default_value = float(glow)
    end.location = (300, 0)
    tree.links.new(node.outputs['Shader'], end.inputs['Surface'])
    material.diffuse_color = (*from_hex(hex_color), 1)
    return material


def line_color(look):
    """The colour the look draws its lines in."""
    for item in look['layers']:
        if item['layer'] in DRAWS_LINE:
            for tint in LINE_TINTS:
                if tint in item['tints']:
                    return item['tints'][tint]
    return '#120a26'


def line_material(name, hex_color):
    """Flat ink for the hull of add_outline: invisible from its back side, and it throws no shadow."""
    material = paint(name, hex_color)
    tree = material.node_tree
    tree.nodes.clear()
    shine, end = tree.nodes.new('ShaderNodeEmission'), tree.nodes.new('ShaderNodeOutputMaterial')
    shine.inputs['Color'].default_value = (*from_hex(hex_color), 1)
    tree.links.new(shine.outputs[0], end.inputs['Surface'])
    material.use_backface_culling = True
    material.use_backface_culling_shadow = True
    return material


def set_up_freestyle(scene, hex_color, width):
    """Blender's own line drawing, on top of the hull: creases and borders, with a line that swells like a pen's."""
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = 'RELATIVE'
    layer = scene.view_layers[0]
    layer.use_freestyle = True
    drawing = layer.freestyle_settings
    drawing.crease_angle = math.radians(140)
    lines = drawing.linesets[0] if drawing.linesets else drawing.linesets.new('Comic ink')
    lines.name = 'Comic ink'
    lines.select_silhouette = lines.select_border = lines.select_crease = lines.select_material_boundary = True
    style = lines.linestyle or bpy.data.linestyles.new('Comic pen')
    lines.linestyle = style
    style.name = 'Comic pen'
    style.color = from_hex(hex_color)
    style.thickness = 2.2 * width
    swell = style.thickness_modifiers.new('Swell', 'ALONG_STROKE')
    swell.value_min, swell.value_max = 0.6 * width, 3.0 * width
    swell.mapping = 'CURVE'
    points = swell.curve.curves[0].points
    points[0].location, points[1].location = (0, 0.1), (1, 0.1)
    points.new(0.45, 1.0)


def misprint_group(slip):
    """A compositor group: the red and blue plates slip apart, more with distance. The counterpart of `slip` in src/print.js."""
    tree = bpy.data.node_groups.new('Comic Misprint', 'CompositorNodeTree')
    tree.description = 'Red and blue slip apart, everywhere by Slip and more with distance from the focus'
    face = tree.interface
    face.new_socket('Image', in_out='INPUT', socket_type='NodeSocketColor')
    face.new_socket('Depth', in_out='INPUT', socket_type='NodeSocketFloat').default_value = 8
    for name, value in (('Slip', slip), ('Focus', 8.0), ('Page scale', 1.0)):
        face.new_socket(name, in_out='INPUT', socket_type='NodeSocketFloat').default_value = value
    face.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    new, link = tree.nodes.new, tree.links.new
    start, end = new('NodeGroupInput'), new('NodeGroupOutput')

    def math_node(operation, *given, clamp=False):
        node = new('ShaderNodeMath')
        node.operation, node.use_clamp = operation, clamp
        for value, socket in zip(given, node.inputs):
            if isinstance(value, (int, float)):
                socket.default_value = value
            else:
                link(value, socket)
        return node.outputs[0]
    away = math_node('ABSOLUTE', math_node('SUBTRACT', start.outputs['Depth'], start.outputs['Focus']))
    blur = math_node('SUBTRACT', math_node('DIVIDE', away, math_node('MULTIPLY', start.outputs['Focus'], 5.0)), 0.12, clamp=True)
    plain = new('CompositorNodeSeparateColor')
    link(start.outputs['Image'], plain.inputs[0])
    whole = new('CompositorNodeCombineColor')

    def plate(way, channel):
        """One colour plate, moved. Two strengths are mixed by distance, because a plate can only move as a whole."""
        def moved(amount):
            node = new('CompositorNodeTranslate')
            link(start.outputs['Image'], node.inputs['Image'])
            step = math_node('MULTIPLY', start.outputs['Page scale'], amount)
            link(math_node('MULTIPLY', step, way * 5.2), node.inputs['X'])
            link(math_node('MULTIPLY', step, way * 1.7), node.inputs['Y'])
            parts = new('CompositorNodeSeparateColor')
            link(node.outputs[0], parts.inputs[0])
            return parts.outputs[channel]
        near, far = moved(start.outputs['Slip']), moved(1.0)
        return math_node('ADD', near, math_node('MULTIPLY', math_node('SUBTRACT', far, near), blur))
    link(plate(-1, 0), whole.inputs[0])
    link(plain.outputs[1], whole.inputs[1])
    link(plate(1, 2), whole.inputs[2])
    link(plain.outputs[3], whole.inputs[3])
    link(whole.outputs[0], end.inputs[0])
    for i, node in enumerate(tree.nodes):
        node.location = (i // 5 * 200, -(i % 5) * 180)
    return tree


def set_up_misprint(scene, slip):
    """Puts the misprint behind the render."""
    group = misprint_group(slip)
    tree = bpy.data.node_groups.new('Comic page', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    scene.compositing_node_group = tree
    scene.view_layers[0].use_pass_z = True
    picture, node, end = tree.nodes.new('CompositorNodeRLayers'), tree.nodes.new('CompositorNodeGroup'), tree.nodes.new('NodeGroupOutput')
    picture.scene, node.node_tree = scene, group
    node.location, end.location = (320, 0), (600, 0)
    node.inputs['Page scale'].default_value = scene.render.resolution_y / PAGE_HEIGHT
    tree.links.new(picture.outputs['Image'], node.inputs['Image'])
    tree.links.new(picture.outputs['Depth'], node.inputs['Depth'])
    tree.links.new(node.outputs[0], end.inputs[0])


def set_up_scene(model, inks):
    """A small stage: the model, a floor, one sun, a camera."""
    scene = bpy.context.scene
    scene.name = 'Comic proof'
    scene['comic_sun'] = COMIC_LIGHT[:]
    scene.render.engine = 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = 640, 640
    scene.eevee.taa_render_samples = 4
    world = bpy.data.worlds.new('Page')
    scene.world = world
    scene.render.film_transparent = False
    world.use_nodes = True
    # The page behind the scene is bright for the camera only, so that it does not light the things.
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    back = next(node for node in nodes if node.type == 'BACKGROUND')
    back.inputs['Color'].default_value = (*from_hex('#ffe2b0'), 1)
    link(nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray'], back.inputs['Strength'])
    item = one_clean_mesh(import_model(model, inks), model.stem)
    item.pass_index = 1             # the figure of the picture
    size = max(item.dimensions)
    bpy.ops.mesh.primitive_plane_add(size=size * 12)
    bpy.context.object.name = 'floor'
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = math.pi, 0.0
    sun.rotation_euler = COMIC_LIGHT.to_track_quat('Z', 'Y').to_euler()
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    middle = Vector((0, 0, item.dimensions.z * 0.5))
    away = Vector((0.75, -1.5, 0.7)).normalized()
    camera.location = middle + away * size * 2.1
    camera.rotation_euler = away.to_track_quat('Z', 'Y').to_euler()
    camera.data.lens = 50
    for thing in (sun, camera):
        scene.collection.objects.link(thing)
    scene.camera = camera
    return scene, item, (camera.location - middle).length


def dress(items, name, looks, focus):
    """Paints the scene's things in one look. Returns what had to be left out."""
    group, left_out = looks.look(name)
    look = looks.settings['looks'][name]
    ink = line_material(f'{name} · line', line_color(look))
    for item, colors in items.items():
        slots = item.data.materials
        while len(slots) > len(colors):         # an older look's line; clearing all would forget which face has which ink
            slots.pop()
        while len(slots) < len(colors):
            slots.append(None)
        for i, ink_name in enumerate(colors):
            known = looks.settings['inks'][ink_name]
            material = look_material(f'{name} · {ink_name}', group, known['color'], known['glow'])
            next(node for node in material.node_tree.nodes if node.type == 'GROUP').inputs['Focus'].default_value = focus
            slots[i] = material
        for old in [m for m in item.modifiers if m.type == 'SOLIDIFY']:
            item.modifiers.remove(old)
        if item.pass_index:
            add_outline(item, 0.0045 * max(item.dimensions) * look['line'], ink)
    return left_out


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument('--settings', type=Path, required=True)
    options.add_argument('--model', type=Path, required=True)
    options.add_argument('--out', type=Path, required=True)
    options.add_argument('--proof', type=Path, help='folder for one small picture per look')
    options.add_argument('--looks', nargs='*', help='only these looks')
    given = options.parse_args()
    settings = json.loads(given.settings.read_text(encoding='utf-8'))
    start_empty()
    scene, item, focus = set_up_scene(given.model, settings['inks'])
    items = {item: [material.name for material in item.data.materials], bpy.data.objects['floor']: ['violet']}
    shade(item)
    looks = Looks(settings)
    names = given.looks or list(settings['looks'])
    notes = []
    for name in reversed(names):                 # the first look is dressed last and stays in the scene
        left_out = dress(items, name, looks, focus)
        look = settings['looks'][name]
        sample = look_material(f'Comic {name}', bpy.data.node_groups[f'Comic Look · {name}'], SAMPLE_INK)
        sample['left_out'] = left_out
        sample.use_fake_user = True
        sample.asset_mark()
        sample.asset_data.description = f'Comic look "{name}"' + (f'. Left out: {"; ".join(left_out)}' if left_out else '')
        notes.append((name, len(look['layers']), left_out))
        if given.proof:
            scene.render.filepath = str(given.proof.resolve() / f'{name}.png')
            bpy.ops.render.render(write_still=True)
    for name, layer in settings['layers'].items():       # the rest of the library, for people who mix their own looks
        try:
            looks.layer(name)
        except Unsupported:
            pass
    for group in [*looks.groups.values(), looks.mark]:
        group.use_fake_user = True
        group.asset_mark()
    look = settings['looks'][names[0]]
    set_up_freestyle(scene, line_color(look), look['line'])
    set_up_misprint(scene, look['slip'])
    scene.view_layers[0].update()
    for material in [m for m in bpy.data.materials if not m.users]:
        bpy.data.materials.remove(material)
    given.out.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(given.out.resolve()), compress=True)
    if given.proof:
        scene.render.filepath = str(given.proof.resolve() / 'page.png')
        bpy.ops.render.render(write_still=True)
    print(f'\n{len(names)} looks, {len(looks.groups)} of {len(settings["layers"])} layers as node groups')
    for name, count, left_out in reversed(notes):
        print(f'  {name}: ' + (f'{len(left_out)} of {count} layers left out: {", ".join(text.split(":")[0] for text in left_out)}' if left_out else 'complete, line by outline'))
    for name, reason in looks.refused.items():
        print(f'  not a node group: {name}, because {reason}')


if __name__ == '__main__':
    main()
