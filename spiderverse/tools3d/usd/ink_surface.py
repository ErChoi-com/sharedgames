"""Writes one surface of the kit as MaterialX: paint with a hard shadow edge and printed dots, for any program that reads .mtlx.

  ink_surface.py --settings settings.json --ink pink --look print --out assets/models/comic-ink.mtlx

MaterialX has no way to read the lamps' result, so the light comes from a fixed direction that is a setting of the material.
The dots lie on the object (measured in metres), not on the page.
"""
import argparse
import json
from pathlib import Path

import MaterialX as mx
import MaterialX.PyMaterialXGenGlsl as glsl
import MaterialX.PyMaterialXGenShader as gen

SUN = (0.55, 0.62, 0.56)         # towards the light, y up
METRES_PER_UNIT = 0.003          # one design unit of the page, on the object


def from_hex(text):
    channels = [int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return mx.Color3(*(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels))


class Graph:
    """Adds nodes to a MaterialX node graph."""
    def __init__(self, document, name):
        self.graph = document.addNodeGraph(name)

    def setting(self, name, kind, value, label):
        entry = self.graph.addInput(name, kind)
        entry.setValue(value)
        entry.setAttribute('uiname', label)
        return ('setting', name)

    def node(self, category, kind, **inputs):
        node = self.graph.addNode(category, self.graph.createValidChildName(category), kind)
        for name, (type_, value) in inputs.items():
            entry = node.addInput(name, type_)
            if isinstance(value, mx.Node):
                entry.setNodeName(value.getName())
            elif isinstance(value, tuple) and value[0] == 'setting':
                entry.setInterfaceName(value[1])
            else:
                entry.setValue(value)
        return node

    def math(self, category, a, b):
        return self.node(category, 'float', in1=('float', a), in2=('float', b))

    def choose(self, kind, value, edge, above, below):
        """`above` where value >= edge, else `below`."""
        return self.node('ifgreatereq', kind, value1=('float', value), value2=('float', edge), in1=(kind, above), in2=(kind, below))


def settings_of(settings, look, name):
    """The settings of a layer in a look, or its usual ones."""
    for item in settings['looks'][look]['layers']:
        if item['layer'] == name:
            return item['params'], item['tints']
    layer = settings['layers'][name]
    return {param: usual[0] for param, usual in layer['params'].items()}, layer.get('tints') or {}


def build(settings, ink, look):
    steps, steps_tints = settings_of(settings, look, 'steps')
    dots, dots_tints = settings_of(settings, look, 'dots')
    document = mx.createDocument()
    g = Graph(document, 'NG_comic_ink')
    paint = g.setting('paint', 'color3', from_hex(settings['inks'][ink]['color']), 'Paint')
    shadow = g.setting('shadow', 'color3', from_hex(steps_tints['shadow']), 'Shadow colour')
    dot_ink = g.setting('dot_ink', 'color3', from_hex(dots_tints['ink']), 'Dot colour')
    sun = g.setting('sun', 'vector3', mx.Vector3(*SUN), 'Direction to the light')
    edge = g.setting('edge', 'float', float(steps['edge']), 'Shadow edge')
    size = g.setting('dot_size', 'float', dots['size'] * METRES_PER_UNIT, 'Dot spacing in metres')
    # Light 0 shade .. 1 lit, as in src/print.js.
    normal = g.node('normal', 'vector3', space=('string', 'world'))
    facing = g.node('dotproduct', 'float', in1=('vector3', normal), in2=('vector3', g.node('normalize', 'vector3', **{'in': ('vector3', sun)})))
    light = g.math('add', g.math('multiply', facing, 0.5), 0.5)
    # Dots: the page's grid, laid on the side of the object that faces most this way.
    place = g.node('position', 'vector3', space=('string', 'object'))
    across, up, deep = (g.node('extract', 'float', **{'in': ('vector3', place), 'index': ('integer', i)}) for i in range(3))
    own = g.node('normal', 'vector3', space=('string', 'object'))
    x, y, z = (g.node('absval', 'float', **{'in': ('float', g.node('extract', 'float', **{'in': ('vector3', own), 'index': ('integer', i)}))}) for i in range(3))
    top, side = g.math('max', x, z), g.math('max', y, z)
    u = g.choose('float', x, side, deep, across)
    v = g.choose('float', y, top, deep, up)
    flat = g.node('combine2', 'vector2', in1=('float', u), in2=('float', v))
    turned = g.node('rotate2d', 'vector2', **{'in': ('vector2', flat), 'amount': ('float', float(dots['angle']) * 57.29578)})
    cell = g.node('divide', 'vector2', in1=('vector2', turned), in2=('float', size))
    local = g.node('subtract', 'vector2', in1=('vector2', cell), in2=('vector2', g.node('floor', 'vector2', **{'in': ('vector2', cell)})))
    middle = g.node('subtract', 'vector2', in1=('vector2', local), in2=('float', 0.5))
    distance = g.node('magnitude', 'float', **{'in': ('vector2', middle)})
    amount = g.node('smoothstep', 'float', **{'in': ('float', light), 'low': ('float', float(dots['from'])), 'high': ('float', float(dots['to']))})
    radius = g.math('multiply', g.node('sqrt', 'float', **{'in': ('float', g.math('multiply', amount, float(dots['most'])))}), 0.72)
    # Flat paint, shadow in one step, dots in the light.
    dark = g.node('multiply', 'color3', in1=('color3', paint), in2=('color3', shadow))
    painted = g.choose('color3', light, edge, paint, dark)
    pale = g.node('mix', 'color3', fg=('color3', paint), bg=('color3', dot_ink), mix=('float', float(dots['own'])))
    printed = g.choose('color3', distance, radius, painted, pale)
    out = g.graph.addOutput('out', 'color3')
    out.setNodeName(printed.getName())
    surface = document.addNode('surface_unlit', 'SR_comic_ink', 'surfaceshader')
    color = surface.addInput('emission_color', 'color3')
    color.setNodeGraphString(g.graph.getName())
    color.setOutputString('out')
    document.addMaterialNode(f'comic_{ink}', surface)
    return document


def check(document):
    """MaterialX's own rules, and a real shader made from the file."""
    standard = mx.createDocument()
    search = mx.getDefaultDataSearchPath()
    mx.loadLibraries(mx.getDefaultDataLibraryFolders(), search, standard)
    whole = mx.createDocument()
    whole.setDataLibrary(standard)
    whole.importLibrary(document)
    valid, message = whole.validate()
    if not valid:
        raise SystemExit(f'not valid MaterialX: {message}')
    maker = glsl.GlslShaderGenerator.create()
    context = gen.GenContext(maker)
    context.registerSourceCodeSearchPath(search)
    material = whole.getMaterialNodes()[0]
    shader = maker.generate('comic_ink', material, context)
    return shader.getSourceCode(gen.PIXEL_STAGE)


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument('--settings', type=Path, required=True)
    options.add_argument('--ink', default='pink')
    options.add_argument('--look', default='print')
    options.add_argument('--out', type=Path, required=True)
    given = options.parse_args()
    document = build(json.loads(given.settings.read_text(encoding='utf-8')), given.ink, given.look)
    source = check(document)
    given.out.parent.mkdir(parents=True, exist_ok=True)
    mx.writeToXmlFile(document, str(given.out))
    print(f'{given.out.name}: valid, gives a GLSL shader of {len(source.splitlines())} lines')


if __name__ == '__main__':
    main()
