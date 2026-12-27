"""Where the tools and folders are, and how to start them. Standard library only."""
import os
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
LOCAL = HERE / '.local'
BUILD = LOCAL / 'build'                 # half-finished files, never committed
MODELS = PROJECT / 'assets' / 'models'  # finished files
PROPS = PROJECT / 'assets' / 'props'    # written by `npm run assets`
PYTHON = LOCAL / 'venv' / 'bin' / 'python'

PROGRAMS = LOCAL / 'programs' / 'usr'    # OpenSCAD and others, with their libraries
GRAPHICS = LOCAL / 'graphics' / 'usr'    # Mesa: OpenGL and Vulkan on the processor
SYSTEM_DRIVERS = {'EGL': Path('/usr/share/glvnd/egl_vendor.d'), 'Vulkan': Path('/usr/share/vulkan/icd.d')}


class MissingTool(Exception):
    """A program that a step needs is not there."""


def libraries_of(folder):
    return [folder / 'lib' / 'x86_64-linux-gnu', folder / 'lib']


def environment(own_libraries=()):
    """The environment to start a tool in. Adds Mesa's software drivers where the system has no drivers of its own."""
    env = dict(os.environ)
    folders = [*own_libraries]
    if GRAPHICS.is_dir():
        folders += libraries_of(GRAPHICS)
        if not SYSTEM_DRIVERS['EGL'].is_dir():
            env['__EGL_VENDOR_LIBRARY_DIRS'] = str(GRAPHICS / 'share/glvnd/egl_vendor.d')
            env['LIBGL_DRIVERS_PATH'] = str(GRAPHICS / 'lib/x86_64-linux-gnu/dri')
        if not SYSTEM_DRIVERS['Vulkan'].is_dir():
            env['VK_DRIVER_FILES'] = str(GRAPHICS / 'share/vulkan/icd.d/lvp_icd.json')
    env['LD_LIBRARY_PATH'] = os.pathsep.join(filter(None, [*map(str, folders), env.get('LD_LIBRARY_PATH')]))
    return env


def find_program(name):
    """The path of a program: ours first, then the system's. None if there is none."""
    ours = PROGRAMS / 'bin' / name
    return str(ours) if ours.is_file() else shutil.which(name)


def program(name):
    path = find_program(name)
    if not path:
        raise MissingTool(f'{name} is missing: run tools3d/install.sh')
    return path


def python():
    if not PYTHON.is_file():
        raise MissingTool('the Python environment is missing: run tools3d/install.sh')
    return str(PYTHON)


def run(command, **options):
    """Runs a program and shows what it prints. Raises CalledProcessError if it fails."""
    command = [str(part) for part in command]
    ours = Path(command[0]).is_relative_to(PROGRAMS)
    return subprocess.run(command, check=True, env=environment(libraries_of(PROGRAMS) if ours else ()), **options)
