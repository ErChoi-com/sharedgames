"""Says which 3D tools are here and whether they really work: each one has to do a tiny job, not just start.

Usage: python3 check.py          Exit code 1 if a tool that build.py needs is missing.
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import toolkit

# Each job is Python for the tools' own environment. It prints the version, or fails.
JOBS = {
    'Blender (bpy)': """
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add()
bpy.context.object.modifiers.new('bevel', 'BEVEL')
mesh = bpy.context.object.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
assert len(mesh.polygons) == 26
print(bpy.app.version_string)""",
    'build123d (Open CASCADE)': """
from importlib.metadata import version
from build123d import Box, Cylinder
assert abs((Box(2, 2, 2) - Cylinder(0.5, 2)).volume - (8 - 3.14159265 * 0.5)) < 1e-4
print(version('build123d'))""",
    'MeshLab (pymeshlab)': """
import pymeshlab
from importlib.metadata import version
scene = pymeshlab.MeshSet()
scene.create_cube()
assert abs(scene.get_geometric_measures()['mesh_volume'] - 1) < 1e-6
print(version('pymeshlab'))""",
    'trimesh': """
import trimesh
assert trimesh.creation.box().is_watertight
print(trimesh.__version__)""",
    'Manifold': """
import manifold3d
from importlib.metadata import version
box = manifold3d.Manifold.cube((1, 1, 1))
assert abs((box - box.translate((0.5, 0, 0))).volume() - 0.5) < 1e-6
print(version('manifold3d'))""",
    'OpenUSD (usd-core)': """
from pxr import Usd, UsdGeom
stage = Usd.Stage.CreateInMemory()
UsdGeom.Cube.Define(stage, '/cube')
assert 'def Cube' in stage.ExportToString()
print('.'.join(map(str, Usd.GetVersion()[1:])))""",
    'MaterialX': """
import MaterialX
document = MaterialX.createDocument()
document.addNodeGraph('g')
assert document.validate()[0]
print(MaterialX.getVersionString())""",
    'Mitsuba': """
import mitsuba as mi
mi.set_variant('scalar_rgb')
import numpy
picture = numpy.array(mi.render(mi.load_dict({'type': 'scene', 'integrator': {'type': 'direct'}, 'light': {'type': 'constant'},
  'sensor': {'type': 'perspective', 'film': {'type': 'hdrfilm', 'width': 8, 'height': 8}}}), spp=1))
assert picture.shape[:2] == (8, 8) and picture.max() > 0
print(mi.__version__)""",
}
NODE_PACKAGES = ('@gltf-transform/core', '@gltf-transform/extensions', '@gltf-transform/functions', 'meshoptimizer', 'gltf-validator', 'three')
NODE_JOB = """
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const name = process.argv[1];
await import(name);
let folder = dirname(fileURLToPath(import.meta.resolve(name)));
for (;;) {
  try {
    const found = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    if (found.name === name) { console.log(found.version); break; }
  } catch {}
  folder = dirname(folder);
}
"""


def quiet(command, **options):
    """What the program printed last, or its error as an exception."""
    done = toolkit.run(command, capture_output=True, text=True, timeout=300, **options)
    return done.stdout.strip().splitlines()[-1] if done.stdout.strip() else ''


def openscad(folder):
    (folder / 'cube.scad').write_text('cube(1);', encoding='utf-8')
    quiet([toolkit.program('openscad'), '-o', folder / 'cube.stl', folder / 'cube.scad'])
    if (folder / 'cube.stl').read_text(encoding='utf-8').count('facet normal') != 12:
        raise RuntimeError('a cube came out wrong')
    return toolkit.run([toolkit.program('openscad'), '--version'], capture_output=True, text=True).stderr.split()[-1]


def povray(folder):
    (folder / 'ball.pov').write_text('#version 3.7; camera { location -3*z } light_source { -9*z 1 } sphere { 0, 1 pigment { rgb 1 } }', encoding='utf-8')
    done = toolkit.run([toolkit.program('povray'), f'+I{folder / "ball.pov"}', f'+O{folder / "ball.png"}', '+W8', '+H8', '-D'], capture_output=True, text=True)
    if not (folder / 'ball.png').stat().st_size:
        raise RuntimeError('no picture')
    return re.search(r'POV-Ray (?:Ray Tracer )?(?:Version )?(\d[\w.]*)|Version (\d[\w.]*)', done.stderr)[0].split()[-1]


def in_python(job):
    return lambda _folder: quiet([toolkit.python(), '-c', job])


def in_node(name):
    return lambda _folder: quiet([toolkit.program('node'), '--input-type=module', '-e', NODE_JOB, name], cwd=toolkit.HERE)


def why(problem):
    if isinstance(problem, subprocess.CalledProcessError):
        lines = [line for line in (problem.stderr or '').splitlines() if line.strip() and 'NODE' not in line]
        named = [line.strip() for line in lines if 'Error' in line]
        return (named or lines or [f'stopped with code {problem.returncode}'])[-1][:160]
    return str(problem)[:160]


def main():
    tests = {name: in_python(job) for name, job in JOBS.items()}
    tests |= {'OpenSCAD': openscad, 'POV-Ray': povray}
    tests |= {name: in_node(name) for name in NODE_PACKAGES}
    missing = 0
    for name, test in tests.items():
        try:
            with tempfile.TemporaryDirectory() as folder:
                print(f'works    {name:28} {test(Path(folder))}', flush=True)
        except (toolkit.MissingTool, subprocess.SubprocessError, OSError, RuntimeError) as problem:
            missing += 1
            print(f'MISSING  {name:28} {why(problem)}', flush=True)
    print(f'{len(tests) - missing} of {len(tests)} tools work')
    sys.exit(1 if missing else 0)


if __name__ == '__main__':
    main()
