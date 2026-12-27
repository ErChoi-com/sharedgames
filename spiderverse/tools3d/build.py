"""Runs the whole asset workflow: exact solids -> finished models -> Blender library -> USD scene -> pictures.

  python3 tools3d/build.py                      everything
  python3 tools3d/build.py models --only taxi   one step, for some models
  python3 tools3d/build.py --list               the steps

A step whose tool is missing is skipped with a message, and the exit code is then 1. Half-finished files go to
tools3d/.local/build, finished ones to assets/models.
"""
import argparse
import re
import shutil
import subprocess
import sys

import toolkit
from toolkit import BUILD, HERE, MODELS, PROPS, program, python, run

SETTINGS = BUILD / 'settings.json'
CAD = BUILD / 'cad'
ROUGH = BUILD / 'blender'
PICTURES = BUILD / 'pictures'
LIBRARY_MODEL = 'hydrant'


def settings(_only):
    """Reads the inks and looks out of src/"""
    run([program('node'), HERE / 'settings.mjs', SETTINGS])


def solids(_only):
    """Makes the CAD props with OpenSCAD and build123d, and checks that they are closed"""
    shutil.rmtree(CAD, ignore_errors=True)
    for drawing in sorted((HERE / 'cad').glob('*.scad')):
        folder = CAD / drawing.stem
        folder.mkdir(parents=True)
        for ink in re.findall(r'painted\("(\w+)"\)', drawing.read_text(encoding='utf-8')):
            run([program('openscad'), '--quiet', '--export-format', 'binstl', '-o', folder / f'{ink}.stl', '-D', f'ink="{ink}"', drawing])
    run([python(), HERE / 'cad/solids.py', CAD])
    run([python(), HERE / 'cad/inspect_parts.py', *sorted(CAD.iterdir())])


def sources(only):
    """The models to finish: the kit's exported props and the CAD props."""
    found = [*sorted(PROPS.glob('*.glb')), *sorted(path for path in CAD.glob('*') if path.is_dir())]
    if not found:
        raise FileNotFoundError('no props yet: run `npm run assets` first')
    unknown = set(only) - {path.stem for path in found}
    if unknown:
        raise FileNotFoundError(f'no such prop: {", ".join(sorted(unknown))}')
    return [path for path in found if not only or path.stem in only]


def models(only):
    """Finishes the models in Blender, shrinks them with glTF Transform and meshoptimizer, and checks them in three.js"""
    chosen = sources(only)
    if not only:
        shutil.rmtree(ROUGH, ignore_errors=True)
        for old in MODELS.glob('*.glb'):
            if old.stem not in {path.stem for path in chosen}:
                old.unlink()
                print(f'removed {old.name}: its prop is gone')
    with (BUILD / 'blender.log').open('w', encoding='utf-8') as log:       # Blender writes hundreds of lines
        run([python(), HERE / 'blender/props.py', '--settings', SETTINGS, '--out', ROUGH, *chosen], stdout=log, stderr=log)
    run([program('node'), HERE / 'gltf/optimise.mjs', MODELS, *(ROUGH / f'{path.stem}.glb' for path in chosen)])
    run([program('node'), HERE / 'gltf/check.mjs', *(MODELS / f'{path.stem}.glb' for path in chosen)])


def looks(_only):
    """Writes the Blender file with all comic looks as node groups, and a picture of each (takes minutes)"""
    log_file = BUILD / 'looks.log'
    with log_file.open('w', encoding='utf-8') as log:
        run([python(), HERE / 'blender/library.py', '--settings', SETTINGS, '--model', PROPS / f'{LIBRARY_MODEL}.glb',
             '--out', MODELS / 'comic-looks.blend', '--proof', PICTURES / 'looks'], stdout=log, stderr=log)
    text = log_file.read_text(encoding='utf-8')
    print(text[text.rindex('layers as node groups') - 20:].partition('\n')[2])


def scene(_only):
    """Writes the city block as an OpenUSD scene, and one ink as a MaterialX surface"""
    run([python(), HERE / 'usd/city_block.py', '--props', PROPS, '--cad', CAD, '--settings', SETTINGS, '--out', MODELS / 'usd'])
    run([python(), HERE / 'usd/ink_surface.py', '--settings', SETTINGS, '--out', MODELS / 'usd/comic-ink.mtlx'])


def pictures(only):
    """Renders the finished shapes with Mitsuba and POV-Ray, as a second opinion on form and shadow"""
    chosen = [ROUGH / f'{path.stem}.glb' for path in sources(only)]
    for renderer in ('mitsuba', 'povray'):
        run([python(), HERE / 'render/proof.py', '--with', renderer, '--out', PICTURES / f'{renderer}.png', *chosen])


STEPS = {step.__name__: step for step in (settings, solids, models, looks, scene, pictures)}


def main():
    options = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    options.add_argument('steps', nargs='*', help=f'from: {", ".join(STEPS)}. None means all')
    options.add_argument('--only', nargs='+', default=[], metavar='PROP', help='only these props')
    options.add_argument('--list', action='store_true', help='show the steps')
    given = options.parse_args()
    if given.list:
        for name, step in STEPS.items():
            print(f'{name:10} {step.__doc__}')
        return
    unknown = set(given.steps) - set(STEPS)
    if unknown:
        options.error(f'unknown step: {", ".join(sorted(unknown))}')
    BUILD.mkdir(parents=True, exist_ok=True)
    failed = []
    for name in given.steps or STEPS:
        print(f'\n== {name}: {STEPS[name].__doc__}', flush=True)
        try:
            STEPS[name](given.only)
        except (toolkit.MissingTool, FileNotFoundError) as reason:
            failed.append(name)
            print(f'SKIPPED: {reason}')
        except subprocess.CalledProcessError as problem:
            failed.append(name)
            print(f'FAILED: {problem.cmd[1] if len(problem.cmd) > 1 else problem.cmd[0]} stopped with code {problem.returncode}. Logs: {BUILD}')
    if failed:
        sys.exit(f'\nNot done: {", ".join(failed)}')
    print(f'\nAll done. Finished files: {MODELS}')


if __name__ == '__main__':
    main()
