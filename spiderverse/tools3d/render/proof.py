"""Renders models with a renderer that knows nothing of our shaders: how light and shadow really fall on the shapes.

  proof.py --with mitsuba|povray --out proof.png  model.glb ...

One picture per model in a row. Reads plain .glb files (those in tools3d/.local/build/blender); the ink line is left out.
"""
import argparse
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import toolkit  # noqa: E402

LINE = 'ink-line'
SIDE = 320                       # pixels of one picture
SAMPLES = 32
VIEW = np.array([0.55, 0.42, 1.0]) / np.linalg.norm([0.55, 0.42, 1.0])     # from the model to the camera, y up
SUN = np.array([0.75, 1.1, 0.35])
ANGLE = 32                       # degrees the camera sees


def load(path):
    """Returns [(mesh, colour)] standing on y = 0, scaled to size 1."""
    parts = [mesh for mesh in trimesh.load_scene(path).dump() if mesh.visual.material.name != LINE]
    if not parts:
        raise ValueError(f'{path} shows nothing')
    low = np.min([mesh.bounds[0] for mesh in parts], axis=0)
    high = np.max([mesh.bounds[1] for mesh in parts], axis=0)
    size = np.linalg.norm(high - low)
    if not 0 < size < 1e4:
        raise ValueError(f'{path} has an impossible size: quantised files cannot be read here')
    middle = (low + high) / 2
    for mesh in parts:
        mesh.apply_translation([-middle[0], -low[1], -middle[2]])
        mesh.apply_scale(1 / size)
    return [(mesh, mesh.visual.material.main_color[:3] / 255) for mesh in parts], (high - low)[1] / size


def with_mitsuba(parts, height, folder):
    import mitsuba as mi
    mi.set_variant('scalar_rgb')
    target = np.array([0, height / 2, 0])
    scene = {
        'type': 'scene', 'integrator': {'type': 'path', 'max_depth': 4},
        'sensor': {'type': 'perspective', 'fov': ANGLE, 'to_world': mi.ScalarTransform4f().look_at(origin=list(target + VIEW * 2.0), target=list(target), up=[0, 1, 0]),
                   'film': {'type': 'hdrfilm', 'width': SIDE, 'height': SIDE}, 'sampler': {'type': 'independent', 'sample_count': SAMPLES}},
        'sky': {'type': 'constant', 'radiance': {'type': 'rgb', 'value': [0.55, 0.5, 0.75]}},
        'sun': {'type': 'directional', 'direction': list(-SUN), 'irradiance': {'type': 'rgb', 'value': [2.4, 2.1, 1.7]}},
        'floor': {'type': 'rectangle', 'to_world': mi.ScalarTransform4f().rotate([1, 0, 0], -90).scale(8), 'bsdf': {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': [0.7, 0.62, 0.55]}}},
    }
    for i, (mesh, color) in enumerate(parts):
        file = folder / f'{i}.ply'
        mesh.export(file)
        scene[f'part{i}'] = {'type': 'ply', 'filename': str(file), 'face_normals': True,
                             'bsdf': {'type': 'twosided', 'bsdf': {'type': 'diffuse', 'reflectance': {'type': 'rgb', 'value': color.tolist()}}}}
    picture = mi.render(mi.load_dict(scene))
    return Image.fromarray(np.array(mi.util.convert_to_bitmap(picture)))


def with_povray(parts, height, folder):
    vector = lambda v: '<' + ','.join(f'{part:.6g}' for part in v) + '>'
    flip = np.array([1, 1, -1])                 # POV-Ray's z axis runs the other way
    target = np.array([0, height / 2, 0])
    text = ['#version 3.7; global_settings { assumed_gamma 1 } background { rgb <0.6,0.52,0.85> }',
            f'camera {{ location {vector((target + VIEW * 2.0) * flip)} right x up y angle {ANGLE} look_at {vector(target * flip)} }}',
            f'light_source {{ {vector(SUN * 50 * flip)} rgb 1.1 parallel point_at 0 }}',
            'plane { y, 0 pigment { rgb <0.7,0.62,0.55> } finish { ambient 0.35 diffuse 0.65 } }']
    for mesh, color in parts:
        corners = ','.join(vector(corner) for corner in mesh.vertices * flip)
        faces = ','.join('<' + ','.join(map(str, face)) + '>' for face in mesh.faces)
        text.append(f'mesh2 {{ vertex_vectors {{ {len(mesh.vertices)},{corners} }} face_indices {{ {len(mesh.faces)},{faces} }} '
                    f'pigment {{ rgb {vector(color)} }} finish {{ ambient 0.35 diffuse 0.75 }} }}')
    scene, picture = folder / 'scene.pov', folder / 'scene.png'
    scene.write_text('\n'.join(text), encoding='utf-8')
    toolkit.run([toolkit.program('povray'), f'+I{scene}', f'+O{picture}', f'+W{SIDE}', f'+H{SIDE}', '+A0.2', '-D', '-GA', '-V', '+WT2'], stderr=subprocess.DEVNULL)
    return Image.open(picture).convert('RGB').copy()


RENDERERS = {'mitsuba': with_mitsuba, 'povray': with_povray}


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument('--with', dest='renderer', choices=RENDERERS, required=True)
    options.add_argument('--out', type=Path, required=True)
    options.add_argument('models', type=Path, nargs='+')
    given = options.parse_args()
    columns = math.ceil(math.sqrt(len(given.models) * 1.8))
    rows = math.ceil(len(given.models) / columns)
    sheet = Image.new('RGB', (SIDE * columns, SIDE * rows), 'white')
    for i, path in enumerate(given.models):
        with tempfile.TemporaryDirectory() as folder:
            parts, height = load(path)
            sheet.paste(RENDERERS[given.renderer](parts, height, Path(folder)), (i % columns * SIDE, i // columns * SIDE))
    given.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(given.out)
    print(f'{given.out}: {len(given.models)} models with {given.renderer}')


if __name__ == '__main__':
    main()
