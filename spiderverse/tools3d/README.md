# tools3d

Free 3D programs in the asset workflow: exact solids from CAD, finishing in Blender, shrinking for the web, and scenes for other programs.

```sh
npm install                          # in the project: three, glTF Transform, meshoptimizer
npm run assets                       # writes the plain props
tools3d/install.sh                   # Blender and the others, into tools3d/.local (2.5 GB)
python3 tools3d/check.py             # gives each tool a tiny job
python3 tools3d/build.py             # everything; --list shows the steps
```

`python3 tools3d/build.py models --only taxi` does one step for one prop. A missing tool is named, and its step is skipped.

The installer runs on Linux x86-64 with glibc 2.35 or newer; it is tested on Ubuntu 24.04 only. OpenSCAD, POV-Ray and Mesa need `apt-get` to fetch them. No graphics card or screen is needed.

## What comes out

| File in `assets/models/` | What it is |
|---|---|
| `<prop>.glb` | A finished prop: bevelled, soft shade in the corners as vertex colours, ink outline, three detail levels |
| `comic-looks.blend` | The looks of `src/looks.js` as Blender materials |
| `usd/city-block.usda` | A small city block for any program that reads OpenUSD; places the files in `usd/props/` |
| `usd/comic-ink.mtlx` | One ink with shadow edge and dots, as MaterialX |

**Detail levels** are three glTF scenes. In three.js: `gltf.scenes.find(scene => scene.name === 'far')`; `gltf.scene` is `near`. In Blender they are three collections.

**The outline** is the mesh with the material `ink-line`: the shape a little larger and turned inside out. Set `castShadow = false` on it. `PrintRenderer` draws its own lines, so leave the outline out there.

The files use `KHR_mesh_quantization`. three.js and Blender read that; Assimp 5.3 and trimesh do not and show wrong sizes. For such programs take the files in `tools3d/.local/build/blender/`.

## The looks in Blender

Open `comic-looks.blend`, or add its folder as an asset library and drag `Comic print`, `Comic noir` and so on to an object.

- **Renderer:** EEVEE only, because the groups use Shader to RGB. Set the view transform to Standard.
- **Light:** one white sun, and coloured lamps if you like. Shade needs its direction: the scene property `comic_sun` is a vector towards the sun. Without it, everything in shade is equally dark.
- **Main figure:** give it object index 1. Layers that only apply to the figure look for that.
- **Settings:** open the look's group with Tab. Every layer is a group with the same settings as on the web page.
- **Line:** a Solidify modifier with flipped normals, plus Freestyle with a pen that swells.
- **Misprint:** the compositor group `Comic Misprint`.

`blender/glsl_nodes.py` makes the groups from the GLSL in `src/shaders`, so a changed or new layer comes along with the next build. Differences from the web page:

- Layers that look at the finished picture around a spot, or move it, cannot be nodes. The material's property `left_out` lists them. Line layers are replaced by the outline and Freestyle.
- Random numbers differ, and brush strokes have a simpler form.
- Sun shadows and light come from Blender, so shade does not fall exactly the same.

## The tools

Size is the installed size. "Tested" means: did its job in this workflow, without a screen, on Ubuntu 24.04.

| Tool | Version | Licence | Used for | Tested | Size |
|---|---|---|---|---|---|
| Blender (`bpy`) | 5.3.1 | GPL-3.0 | Bevels, outline, detail levels, corner shade; the look library; EEVEE and Cycles | yes | 947 MB |
| build123d, on Open CASCADE | 0.15.0 | Apache-2.0; LGPL-2.1 with exception | Ring housing and tower valve as exact solids | yes | 203 MB |
| OpenSCAD | 2021.01 | GPL-2.0 or later | Hover engine from a drawing in code | yes | 70 MB with POV-Ray |
| MeshLab (`pymeshlab`) | 2025.7.post1 | GPL-3.0 | Finds triangles that cut through each other | yes | 292 MB |
| Manifold | 4.0.0 | Apache-2.0 | Proves that a part is a closed solid | yes | 4 MB |
| trimesh | 5.2.6 | MIT | Reads and splits meshes for checks and USD | yes | 2 MB |
| OpenUSD (`usd-core`) | 26.11 | TOST-1.0 | The city block, checked with USD's own rules | yes | 216 MB |
| MaterialX | 1.39.6 | Apache-2.0 | The ink surface, checked by making a shader from it | yes, but no picture made of it | 28 MB |
| Mitsuba | 3.10.0 | BSD-3-Clause | Pictures with physically right light, to judge form and shadow | yes | 204 MB |
| POV-Ray | 3.7.0.10 | AGPL-3.0 or later | A second, unrelated renderer for the same pictures | yes | with OpenSCAD |
| Mesa | Ubuntu 24.04 | MIT | OpenGL and Vulkan on the processor, for EEVEE | yes | 96 MB |
| glTF Transform | 4.5.1 | MIT | Merges, quantises and cleans `.glb` files | yes | 7 MB |
| meshoptimizer | 1.3.0 | MIT | Sorts triangles for quick drawing | yes | 0.4 MB |
| glTF Validator | 2.0.0-dev.3.10 | Apache-2.0 | Every model must pass without warnings | yes | 0.4 MB |

`requirements.txt` fixes every Python package with its checksum; `requirements.in` is the short list it is made from. Ubuntu's packages are checked against Ubuntu's signed lists, but follow its updates, so their versions are not fixed here.

### Left out

| Program | Why |
|---|---|
| [SolveSpace](https://solvespace.com) 3.1 | `solvespace-cli` starts without a screen, but only exports drawings made in its window |
| [Goxel](https://goxel.xyz) 0.11 | Tried: its export stops with an error when there is no screen |
| [Assimp](https://assimp.org) 5.3 | Tried: runs without a screen, but misreads quantised files, and Blender converts the same formats |
| [CadQuery](https://cadquery.readthedocs.io) | Runs without a screen, but has the same kernel as build123d |
| [LuxCoreRender](https://luxcorerender.org) | On PyPI as `pyluxcore`; not tried, because Cycles, Mitsuba and POV-Ray are enough |
| [FreeCAD](https://www.freecad.org) | Has a command line, but is not in Ubuntu 24.04's archive; the same kernel as build123d |
| [Wings 3D](http://www.wings3d.com), [Blockbench](https://www.blockbench.net), [MakeHuman](http://www.makehumancommunity.org), [Dust3D](https://dust3d.org), [Material Maker](https://www.materialmaker.org) | Made for work by hand in a window; not tried. Save as `.glb` and put the file in `assets/props/` |

`build.py` finishes every `.glb` in `assets/props/`, also those made by hand. `npm run assets` deletes files there that are not in the kit, so run it first.

## Licences

The programs are used as separate programs. None of their source is copied here, and they are not in git.

Blender's makers regard scripts that use its Python interface as covered by the GPL. If you pass on `blender/*.py`, do so under a licence that fits GPL-3.0, such as MIT. What the programs produce belongs to you: the models, the `.blend` file and the pictures are not under the GPL.
