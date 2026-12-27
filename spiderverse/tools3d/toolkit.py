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

UNPACKED = LOCAL / 'apt' / 'usr'
LIBRARIES = UNPACKED / 'lib' / 'x86_64-linux-gnu'


class MissingTool(Exception):
    """A program that a step needs is not there."""


def environment():
    """The environment for programs: finds the unpacked libraries, and Mesa's software drivers if there are no others."""
    env = dict(os.environ)
    if not LIBRARIES.is_dir():
        return env
    env['LD_LIBRARY_PATH'] = os.pathsep.join(filter(None, [str(LIBRARIES), str(UNPACKED / 'lib'), env.get('LD_LIBRARY_PATH')]))
    if not Path('/usr/share/glvnd/egl_vendor.d').is_dir():
        env['__EGL_VENDOR_LIBRARY_DIRS'] = str(UNPACKED / 'share/glvnd/egl_vendor.d')
        env['LIBGL_DRIVERS_PATH'] = str(LIBRARIES / 'dri')
    if not Path('/usr/share/vulkan/icd.d').is_dir():
        env['VK_DRIVER_FILES'] = str(UNPACKED / 'share/vulkan/icd.d/lvp_icd.json')
    return env


def find_program(name):
    """The path of a program: ours first, then the system's. None if there is none."""
    ours = UNPACKED / 'bin' / name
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
    subprocess.run([str(part) for part in command], check=True, env=environment(), **options)
