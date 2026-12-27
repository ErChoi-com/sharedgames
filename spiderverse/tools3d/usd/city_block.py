"""Writes a small original city block as an OpenUSD scene made of the prop files, for Omniverse, Houdini, Maya, Blender...

  city_block.py --props assets/props --cad <folder of stl folders> --settings settings.json --out assets/models/usd

Every prop becomes props/<name>.usdc; city-block.usda only places them, so it can be read and edited as text.
"""
import argparse
import json
import math
import random
from pathlib import Path

import numpy as np
import trimesh
from pxr import Gf, Kind, Sdf, Usd, UsdGeom, UsdLux, UsdShade, UsdValidation, Vt

PLACED = {        # prop: [(x, z, turn in degrees, height it stands on)]
    'taxi': [(-3.4, 1.2, 90, 0), (6.5, -1.6, -90, 0)],
    'street-lamp': [(-9, 4.6, 180, 0.15), (1, 4.6, 180, 0.15), (11, 4.6, 180, 0.15)],
    'traffic-light': [(-13.5, 4.8, 180, 0.15)],
    'hydrant': [(3.6, 5.2, 200, 0.15)],
    'newsstand': [(-5.6, 7.4, 180, 0.15)],
    'arrow-sign': [(13.3, 6.4, 200, 0.15)],
    'fire-escape': [(-9, 8.6, 180, 3.2)],
    'water-tower': [(8.5, 14, 25, 12.15), (-9.5, 15, 70, 15.15)],
    'rooftop-vent': [(5.6, 11.2, 0, 12.15), (-6, 12, 40, 15.15)],
    'ring-housing': [(0, 13.5, 180, 0.15)],
    'hover-engine': [(-1.6, 6.2, 30, 0.15)],
    'tower-valve': [(2.6, 9.4, 180, 0.15)],
}
BUILDINGS = [     # ink, x, z, width, depth, height
    ('brick', -9, 14, 11, 10.5, 15), ('navy', 9, 14, 10, 10.5, 12),
]
WINDOW = (0.9, 1.5, 0.12)
SHARP = math.radians(35)         # edges sharper than this stay hard, as in blender/common.py
SEED = 7


def from_hex(text):
    channels = [int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return Gf.Vec3f(*(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels))


class Paints:
    """One material per ink in a stage."""
    def __init__(self, stage, root, inks):
        self.stage, self.root, self.inks, self.made = stage, root, inks, {}

    def __getitem__(self, ink):
        if ink in self.made:
            return self.made[ink]
        path = self.root.AppendPath(f'Looks/{ink}')
        material = UsdShade.Material.Define(self.stage, path)
        shader = UsdShade.Shader.Define(self.stage, path.AppendChild('Surface'))
        shader.CreateIdAttr('UsdPreviewSurface')
        color = from_hex(self.inks[ink]['color'])
        shader.CreateInput('diffuseColor', Sdf.ValueTypeNames.Color3f).Set(color)
        shader.CreateInput('roughness', Sdf.ValueTypeNames.Float).Set(1.0)
        if self.inks[ink]['glow']:
            shader.CreateInput('emissiveColor', Sdf.ValueTypeNames.Color3f).Set(color)
        material.CreateSurfaceOutput().ConnectToSource(shader.ConnectableAPI(), 'surface')
        self.made[ink] = material
        return material


def new_stage(path, root_name):
    path.unlink(missing_ok=True)
    stage = Usd.Stage.CreateNew(str(path))
    UsdGeom.SetStageUpAxis(stage, UsdGeom.Tokens.y)
    UsdGeom.SetStageMetersPerUnit(stage, 1)
    root = UsdGeom.Xform.Define(stage, f'/{root_name}')
    stage.SetDefaultPrim(root.GetPrim())
    return stage, root


def read_prop(path):
    """Returns [(ink, corners, triangles, normal of each corner)] in metres, y up."""
    if path.is_dir():
        to_y_up = trimesh.transformations.rotation_matrix(-math.pi / 2, (1, 0, 0))
        parts = [(file.stem, trimesh.load_mesh(file)) for file in sorted(path.glob('*.stl'))]
        for _, mesh in parts:
            mesh.apply_transform(to_y_up)
    else:
        scene = trimesh.load_scene(path)
        parts = [(mesh.visual.material.name, mesh) for mesh in scene.dump()]
    found = []
    for ink, mesh in parts:
        mesh.merge_vertices(merge_norm=True, merge_tex=True, digits_vertex=5)
        mesh.update_faces(mesh.nondegenerate_faces())
        mesh.remove_unreferenced_vertices()
        mesh = trimesh.graph.smooth_shade(mesh, angle=SHARP)       # splits corners along hard edges
        found.append((ink, mesh.vertices, mesh.faces, mesh.vertex_normals))
    return found


def add_mesh(stage, path, corners, faces, normals, normals_per, material):
    mesh = UsdGeom.Mesh.Define(stage, path)
    corners = np.asarray(corners, dtype=np.float32)
    mesh.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(corners))
    mesh.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(len(faces), len(faces[0]), dtype=np.int32)))
    mesh.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(np.asarray(faces, dtype=np.int32).ravel()))
    mesh.CreateExtentAttr(Vt.Vec3fArray.FromNumpy(np.stack([corners.min(0), corners.max(0)])))
    # Without normals some programs shade a box as if it were round.
    mesh.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(np.asarray(normals, dtype=np.float32)))
    mesh.SetNormalsInterpolation(normals_per)
    mesh.CreateSubdivisionSchemeAttr(UsdGeom.Tokens.none)
    UsdShade.MaterialBindingAPI.Apply(mesh.GetPrim()).Bind(material)


def write_prop(source, target, inks):
    name = Path(source).stem.replace('-', '_')
    stage, root = new_stage(target, name)
    Usd.ModelAPI(root).SetKind(Kind.Tokens.component)
    paints = Paints(stage, root.GetPath(), inks)
    for ink, corners, faces, normals in read_prop(source):
        add_mesh(stage, root.GetPath().AppendChild(ink), corners, faces, normals, UsdGeom.Tokens.vertex, paints[ink])
    stage.Save()


def add_box(stage, path, middle, size, material):
    x, y, z = middle
    w, h, d = (side / 2 for side in size)
    corners = [(x + sx * w, y + sy * h, z + sz * d) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    normals = [(-1, 0, 0), (1, 0, 0), (0, -1, 0), (0, 1, 0), (0, 0, -1), (0, 0, 1)]
    add_mesh(stage, path, corners, faces, normals, UsdGeom.Tokens.uniform, material)


def add_buildings(stage, parent, paints):
    """Two blocks with a roof edge and rows of windows, some of them lit."""
    dice = random.Random(SEED)
    for number, (ink, x, z, width, depth, height) in enumerate(BUILDINGS):
        home = parent.AppendChild(f'building_{number + 1}')
        UsdGeom.Xform.Define(stage, home)
        add_box(stage, home.AppendChild('walls'), (x, height / 2 + 0.075, z), (width, height, depth), paints[ink])
        add_box(stage, home.AppendChild('roof_edge'), (x, height + 0.05, z), (width + 0.5, 0.2, depth + 0.5), paints['plum'])
        columns, rows = int(width // 2), int(height // 3)
        front = z - depth / 2
        for row in range(rows):
            for column in range(columns):
                at = (x + (column - (columns - 1) / 2) * 2, 1.9 + row * 3, front)
                pane = dice.choice(['glass', 'glass', 'lampYellow', 'lampCyan', 'glass'])
                add_box(stage, home.AppendChild(f'window_{row}_{column}'), at, WINDOW, paints[pane])
                add_box(stage, home.AppendChild(f'sill_{row}_{column}'), (at[0], at[1] - 0.82, front - 0.06), (1.15, 0.13, 0.3), paints['paper'])


def looking(place, target):
    """Stands at `place` and faces `target`: for cameras and lights, which both look along -z."""
    return Gf.Matrix4d().SetLookAt(Gf.Vec3d(*place), Gf.Vec3d(*target), Gf.Vec3d(0, 1, 0)).GetInverse()


def write_block(folder, names, inks):
    path = folder / 'city-block.usda'
    stage, root = new_stage(path, 'city_block')
    Usd.ModelAPI(root).SetKind(Kind.Tokens.assembly)
    top = root.GetPath()
    paints = Paints(stage, top, inks)
    ground = top.AppendChild('ground')
    UsdGeom.Xform.Define(stage, ground)
    add_box(stage, ground.AppendChild('road'), (0, -0.05, 0), (32, 0.1, 9), paints['navy'])
    add_box(stage, ground.AppendChild('pavement'), (0, 0.025, 11.9), (32, 0.25, 15), paints['steel'])
    for i in range(8):
        add_box(stage, ground.AppendChild(f'lane_{i}'), (-14 + i * 4, 0.005, 0), (2, 0.02, 0.18), paints['paper'])
    buildings = top.AppendChild('buildings')
    UsdGeom.Scope.Define(stage, buildings)
    add_buildings(stage, buildings, paints)
    street = top.AppendChild('props')
    UsdGeom.Scope.Define(stage, street)
    for name in names:
        for number, (x, z, turn, foot) in enumerate(PLACED[name]):
            place = UsdGeom.Xform.Define(stage, street.AppendChild(f'{name.replace("-", "_")}_{number + 1}'))
            place.GetPrim().GetReferences().AddReference(f'./props/{name}.usdc')
            place.AddTranslateOp().Set(Gf.Vec3d(x, foot, z))
            place.AddRotateYOp().Set(turn)
    sun = UsdLux.DistantLight.Define(stage, top.AppendChild('sun'))
    sun.CreateIntensityAttr(3)
    sun.CreateAngleAttr(0.5)
    sun.CreateNormalizeAttr(True)            # the intensity is what arrives, however small the sun looks
    sun.AddTransformOp().Set(looking((13, 17, -15), (0, 0, 0)))
    sky = UsdLux.DomeLight.Define(stage, top.AppendChild('sky'))
    sky.CreateIntensityAttr(0.8)
    sky.CreateColorAttr(Gf.Vec3f(0.62, 0.55, 0.95))
    camera = UsdGeom.Camera.Define(stage, top.AppendChild('camera'))
    camera.CreateFocalLengthAttr(19)
    camera.AddTransformOp().Set(looking((-12, 7, -22), (0.5, 7, 9)))
    stage.Save()
    return path


def check(path):
    """USD's own rules, and a count of what a reader would see."""
    stage = Usd.Stage.Open(str(path))
    rules = UsdValidation.ValidationContext(UsdValidation.ValidationRegistry().GetOrLoadAllValidators())
    problems = [f'{error.GetName()}: {error.GetMessage()}' for error in rules.Validate(stage)]
    if problems:
        raise SystemExit('\n'.join(problems[:20]))
    meshes = [UsdGeom.Mesh(prim) for prim in stage.Traverse() if prim.IsA(UsdGeom.Mesh)]
    triangles = sum(sum(count - 2 for count in mesh.GetFaceVertexCountsAttr().Get()) for mesh in meshes)
    box = UsdGeom.BBoxCache(Usd.TimeCode.Default(), ['default']).ComputeWorldBound(stage.GetDefaultPrim()).ComputeAlignedBox()
    size = ' x '.join(f'{side:.1f}' for side in box.GetSize())
    print(f'{path.name}: {len(meshes)} meshes, {triangles} triangles, {size} m, follows the USD rules')


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    for name in ('props', 'cad', 'settings', 'out'):
        options.add_argument(f'--{name}', type=Path, required=True)
    given = options.parse_args()
    inks = json.loads(given.settings.read_text(encoding='utf-8'))['inks']
    (given.out / 'props').mkdir(parents=True, exist_ok=True)
    names = []
    for name in PLACED:
        source = next((path for path in (given.cad / name, given.props / f'{name}.glb') if path.exists()), None)
        if not source:
            print(f'left out, not found: {name}')
            continue
        write_prop(source, given.out / 'props' / f'{name}.usdc', inks)
        names.append(name)
    check(write_block(given.out, names, inks))


if __name__ == '__main__':
    main()
