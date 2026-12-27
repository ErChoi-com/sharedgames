"""Checks CAD parts before they go on: closed, not inside out, no parts that cut through themselves.

Usage: inspect_parts.py <folder with .stl files> ...   Reads with trimesh, tests with Manifold and MeshLab.
"""
import sys
from pathlib import Path

import manifold3d
import pymeshlab
import trimesh

WELD_DIGITS = 5


def problems_of(file):
    mesh = trimesh.load_mesh(file)
    mesh.merge_vertices(digits_vertex=WELD_DIGITS)
    mesh.update_faces(mesh.nondegenerate_faces())
    parts = mesh.split(only_watertight=False)
    found = []
    for i, part in enumerate(parts):
        if not part.is_watertight:
            found.append(f'part {i} is not closed')
        elif part.volume <= 0:
            found.append(f'part {i} is inside out')
        else:
            solid = manifold3d.Manifold(manifold3d.Mesh(part.vertices.astype('float32'), part.faces.astype('uint32')))
            if solid.status() != manifold3d.Error.NoError:
                found.append(f'part {i}: Manifold says {solid.status().name}')
            scene = pymeshlab.MeshSet()
            scene.add_mesh(pymeshlab.Mesh(part.vertices, part.faces))
            scene.compute_selection_by_self_intersections_per_face()
            crossing = scene.current_mesh().selected_face_number()
            if crossing:
                found.append(f'part {i}: {crossing} triangles cut through others')
    return len(parts), len(mesh.faces), found


def main():
    bad = 0
    for folder in map(Path, sys.argv[1:]):
        files = sorted(folder.glob('*.stl'))
        if not files:
            raise SystemExit(f'{folder} holds no .stl files')
        for file in files:
            parts, faces, found = problems_of(file)
            bad += bool(found)
            print(f'{"BAD " if found else "ok  "}{folder.name}/{file.stem}: {parts} parts, {faces} triangles')
            for problem in found[:4]:
                print(f'      {problem}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
