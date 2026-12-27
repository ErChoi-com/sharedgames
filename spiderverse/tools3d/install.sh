#!/usr/bin/env bash
# Installs the free 3D programs into tools3d/.local. Safe to run again: it only fetches what is missing or changed.
#   1. A Python 3.13 environment with the pinned, checksummed packages of requirements.txt (Blender, build123d, ...).
#   2. OpenSCAD, POV-Ray, Assimp and Mesa from Ubuntu's signed archive, unpacked into .local/apt. Nothing
#      is installed in the system; `apt-get` is only used to fetch the packages and the libraries this machine lacks.
#   3. The Node tools: these are devDependencies of the project, so `npm install` in the project brings them.
# Needs: Linux x86-64 with glibc 2.35 or newer, Python 3.13 (or `uv`, which can fetch it), about 3 GB of disk.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
local_dir="$here/.local"
venv="$local_dir/venv"
programs=(openscad povray assimp-utils)
# Mesa draws on the processor, so Blender's EEVEE also works on a machine without a graphics card or screen.
packages=("${programs[@]}" libegl1 libegl-mesa0 libgl1-mesa-dri libglx-mesa0 mesa-vulkan-drivers libvulkan1)
least_free_kb=$((8 * 1024 * 1024))   # 3 GB to install, 5 GB to leave free

say() { printf '\n== %s\n' "$*"; }

free_kb=$(df --output=avail -k "$here" | tail -1)
[ "$free_kb" -ge "$least_free_kb" ] || { echo "Too little disk: $((free_kb / 1024)) MB free, 8 GB wanted." >&2; exit 1; }
mkdir -p "$local_dir"

say "Python packages into $venv"
if command -v uv >/dev/null; then
  [ -x "$venv/bin/python" ] || uv venv --python 3.13 "$venv"
  uv pip sync --python "$venv/bin/python" --require-hashes "$here/requirements.txt"
else
  [ -x "$venv/bin/python" ] || python3.13 -m venv "$venv"
  "$venv/bin/python" -m pip install --require-hashes --only-binary :all: -r "$here/requirements.txt"
fi

say "Ubuntu programs into $local_dir/apt"
if ! command -v apt-get >/dev/null; then
  echo "No apt here. Install these yourself: ${programs[*]}"
else
  debs="$local_dir/debs"
  mkdir -p "$debs"
  # apt checks each file against Ubuntu's signed lists. Run `apt-get update` first if they are out of date.
  # --reinstall: also fetch programs the system already has, so .local is complete. NoLocking: works without root.
  apt-get install -y -qq --download-only --reinstall --no-install-recommends \
    -o Dir::Cache::archives="$debs" -o Debug::NoLocking=1 "${packages[@]}"
  rm -rf "$local_dir/apt"
  mkdir -p "$local_dir/apt"
  for deb in "$debs"/*.deb; do dpkg-deb -x "$deb" "$local_dir/apt"; done
  rm -rf "$debs"
fi

say "What works"
"$venv/bin/python" "$here/check.py"
