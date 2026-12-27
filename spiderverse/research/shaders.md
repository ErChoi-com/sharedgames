# Open shaders: what exists, what we took

Read on 2026-12-27 from the source files themselves. "Licence" is what the project's licence file says; "none stated" means there
is no such file, so no code may be copied. Code was adapted only from MIT projects. Costs are texture reads per pixel, or passes.
"Ours" are the layers in `src/shaders/`. New layers are in `src/shaders/layers-borrowed.js`.

## Ranked list

### Adopt (made as layers)

| # | Layer | From | Reads | What it adds to ours |
|---|---|---|---|---|
| 1 | `stuckDots`, `stuckHatch` | idea of Dither3D and tonal art maps, own code | 6 | Marks lie on surfaces, foreshorten with them, and multiply one by one. `stick` jumps by a factor of two and ignores the slant |
| 2 | `plates` | three.js, inkwell (MIT) | 17 | Four-colour dots that are always whole and keep the average colour. `process` cuts dots at every colour edge |
| 3 | `kuwahara` | Acerola (MIT) | 41 | Real filtering of the picture into strokes along edges. `daubs` only varies the colour |
| 4 | `xdog` | Acerola (MIT) | 35 | Lines and solid blacks from tone, not only from geometry |
| 5 | `bleed` | ghostty-atelier (MIT) | 33 | Ink that starts at real lines and shade. `spill` is noise inside shade |
| 6 | `wetDots` | technique only | 18 | Whole dots that melt together; never cross the figure's edge |
| 7 | `suggested` | paper only | 8 | Folds before they become outlines |

### Learn from (not made)

1. **Jump flood outlines** (gkjohnson, bzztbomb): the right way to a wide, even contour or sticker edge. Needs extra passes.
2. **Data mosh** (niccolofanton): needs the previous picture and motion; the best route to real glitch smears.
3. **Interior mapping** (three-fenestra, Gaxil): belongs in the surface materials, not in the print step.
4. **Painted normals** (logancho): bend the normal toward a painted pattern before lighting, about 30 % own and 70 % painted.
5. **Bloom shown only inside dots** (Makra project): light spills as dots. Our halo in `print.js` already does this.
6. **Real tonal art map textures** (OskarSigvardsson): hand-drawn strokes instead of formulas; `stuckHatch` has the same order rule.
7. **Stylised water** (thaslle, danielshervheim, cozywater): for the surface materials.
8. **Four blended line thresholds** (AcerolaFX): several `xdog` layers with different `edge` give the same.

### Skip

- **rm20killer Arcane filter**: one version does nothing, the other mixes its units (see below). No licence.
- **lygia**: Prosperity licence, non-commercial. **badbadbadbadbad/shader-playground**: AGPL.
- **RaymondMcGuire**: MIT file, but several shaders are headed "by Jan Eric Kyprianidis" with no word on permission.
- **spite/sketch, code marked "from Shadertoy"**: the MIT file cannot free someone else's code.
- **Voronoi dots in screen space** (daniel-ilett, rm20killer): a costlier way to a plain grid; dots swim over things.

## Spider-Verse recreations

| Project | Licence | Method and values | Compared with ours |
|---|---|---|---|
| [aniketrajnish/SpiderVersePostProcess-Unreal-Unity](https://github.com/aniketrajnish/SpiderVersePostProcess-Unreal-Unity) ("Makra"), Aniket Rajnish | MIT 2023 | 6-level bloom (threshold .9, scatter .7), shown only inside screen dots (Voronoi with no angle offset, density 5 to 10, cutoff .4). SSAO below .5 selects shade, where a hatch texture (tiling 2, turned by depth) multiplies the picture. The README says the Unity shadow hatching is unfinished | Screen space only. Ours has light, shade, line and misprint separately |
| [smoothslerp/spiderverse-shader](https://github.com/smoothslerp/spiderverse-shader), terabhai | MIT 2020 | Surface shader: dot radius = N·L, lines `step(fract(x), -N·L)` in shade, both on a turned screen grid; strength .5 each | Same rule as our `print` world |
| [logancho/Spiderverse-Rendering](https://github.com/logancho/Spiderverse-Rendering), Logan Cho | MIT 2024 | Triplanar dots fixed to the world (tile .6, blend power 4, radius .5, `fwidth` edges); normals bent to a painted map (.3 own, .7 painted); instanced strokes | Dots stick but change size with distance; `stuckDots` keeps their size |
| [vlad-korovin/spiderverse-shader](https://github.com/vlad-korovin/spiderverse-shader) | none stated | three.js. Dots at 45 degrees with .1 jitter, radius (light - .5) * .9; Bezier strokes with bristles at two scales; glitch boxes | Ours covers all of it |
| [adamb70/Spiderverse-Shader-Unity](https://github.com/adamb70/Spiderverse-Shader-Unity) | none stated | The halftone node of gilescoope in an image effect | Nothing new |
| [gilescoope/shader-graph-nodes](https://github.com/gilescoope/shader-graph-nodes) | MIT 2018 | One vector sets scale and angle; round, square, or "smooth" (black dots turning to white dots past half tone); `fwidth` edges | The black-to-white swap is a good idea for a future screen |
| [daniel-ilett/shaders-halftone](https://github.com/daniel-ilett/shaders-halftone) | MIT | Light against a turned screen Voronoi: density 5, falloff 2.5, shading multiplier .1 | Simpler than `dots` |
| [hqu35/Spider-Verse-Inspired-...](https://github.com/hqu35/Spider-Verse-Inspired-Real-Time-Rendering-System) | none stated | three.js scene; listed only, not studied | - |

## Arcane and paint

| Project | Licence | Method and values | Compared with ours |
|---|---|---|---|
| [GarrettGunnell/Post-Processing](https://github.com/GarrettGunnell/Post-Processing) | MIT 2022 | Anisotropic Kuwahara: 1. Sobel structure tensor. 2. Gaussian, sigma 2. 3. Direction and A = (l1-l2)/(l1+l2). 4. Ellipse stretched by (alpha+A)/alpha. 5. 8 overlapping sectors. 6. Weight 1/(1+(hardness * 1000 * variance)^(q/2)). Kernel 2, q 8, hardness 8, alpha 1. 4 passes | Source of `kuwahara`: one pass, 4 reads per sector. Rougher at sizes above 12; four passes would be smoother |
| [rm20killer/Final-Year-Project](https://github.com/rm20killer/Final-Year-Project) | none stated | Full-screen Kuwahara, radius 5. `Kuwahara_float` tests variance < 0, so it never writes a result; `Kuwahara2_float` adds pixel counts to 0..1 coordinates. Older file is a plain box Kuwahara. Its Spider-Verse graph: Sobel on depth and normals, colour split .01, Voronoi dots size 25 | Do not follow |
| [Databazator/Arcane-like-Stylized-Character-Shader](https://github.com/Databazator/Arcane-like-Stylized-Character-Shader) | none stated | Two-colour stepped light, plus a stepped rim from a pretend light placed relative to the camera (0, 2, 2) | `steps` and `rim` do this |
| [RaymondMcGuire/GPU-Based-Image-Processing-Tools](https://github.com/RaymondMcGuire/GPU-Based-Image-Processing-Tools) | MIT 2018, doubtful origin | Kuwahara radius 6 with 169 taps, XDoG, flow-based XDoG, line integral smoothing | Read only |
| [MaximeHeckel/blog.maximeheckel.com](https://github.com/MaximeHeckel/blog.maximeheckel.com) | code MIT, articles CC BY-NC 4.0 | Painterly Kuwahara: 8 sectors, alpha 25, eta .1, lambda .5, then 16 levels and saturation 1.5. Halftone: 3x3 neighbour cells joined with a smooth minimum | Technique only, in `wetDots` |
| [badbadbadbadbad/shader-playground](https://github.com/badbadbadbadbad/shader-playground) | AGPL-3 | Anisotropic Kuwahara in three.js | Not used |

## Dots and printing

| Project | Licence | Method and values | Compared with ours |
|---|---|---|---|
| [three.js HalftoneShader](https://github.com/mrdoob/three.js) | MIT | For each ink: 4 nearest nodes of a turned grid, each the mean of 9 samples; radius^1.125; dot, ellipse, line, square, diamond; scatter. 108 reads | Source of `plates`, which uses 1 sample per node |
| [VelkinaStudio/inkwell](https://github.com/VelkinaStudio/inkwell) | MIT 2026 | Radius = sqrt(cover); 15/75/0/45 degrees; ink strengths .92/.92/.92/.95; radial misregister 1.6 px; depth outline weight .6 plus brightness .35 | Source of `plates` angles and radii. Its cover is per pixel, so dots get cut |
| [glslify/glsl-halftone](https://github.com/glslify/glsl-halftone), after Stefan Gustavson | MIT 2015 | Three sizes of noise on threshold and paper; radius sqrt(cmyk) | `plates` has uneven dots and paper |
| [YooPita/Halftone-Dots-CMYK-Shader](https://github.com/YooPita/Halftone-Dots-CMYK-Shader) | Unlicense | Reads an unturned centre, so dots break | Skip |
| [libretro cmyk-halftone-dot](https://github.com/libretro/glsl-shaders) | public domain by its header | Gustavson's demo, 225 dots across | Nothing new |
| [evanw/glfx.js](https://github.com/evanw/glfx.js) | MIT 2011 | sin * sin * 4 screens, cmy * 10 - 3, k * 10 - 5. `ink`: 5x5 mean minus 3x3 mean, 25 reads | Cheap; dots less round |
| [runevision/Dither3D](https://github.com/runevision/Dither3D), Rune Skovbo Johansen | **MPL-2.0** | 1. Largest and smallest change of uv per pixel. 2. Spacing from the smallest. 3. Take its power of two; the rest selects a slice of a 3D texture where each slice has one dot more. 4. Threshold by brightness, less contrast when slanted. 2 lookups | `stuckDots` and `stuckHatch` follow the idea with a formula instead of the texture |

## Hatching

| Project | Licence | Method and values | Compared with ours |
|---|---|---|---|
| [OskarSigvardsson/tonal-art-map](https://github.com/OskarSigvardsson/tonal-art-map) | MIT 2017 | Builds textures: strokes .25 to .75 long at blue-noise places, each added to all darker tones and finer mip levels; shader mixes two of 8 tones | Strokes really start and end; ours are pressed lines |
| [spite/cross-hatching](https://github.com/spite/cross-hatching) | MIT 2012-2016 | 6 textures, mixes the two nearest | As above |
| [spite/sketch](https://github.com/spite/sketch) | MIT 2020, parts from Shadertoy | World-fixed triplanar strokes, 10 nested layers, light range .4 to 1 | `stuckHatch` keeps stroke size; this does not |
| [nkihrk/HatchingShader](https://github.com/nkihrk/HatchingShader) | MIT 2018 | 6 textures in mesh uv, N·L and N·V mixed .6, inverted-hull outline | - |

## Lines

| Project | Licence | Method and values | Compared with ours |
|---|---|---|---|
| [GarrettGunnell/AcerolaFX](https://github.com/GarrettGunnell/AcerolaFX) | MIT 2022 | XDoG: sigma 2, k 1.6; D = (1+p) * G1 - p * G2; white above epsilon, else 1 + tanh(phi * (D - epsilon)); blur across the flow, then along it; up to 4 thresholds. Many passes | Source of `xdog`: 9 reads across, 3 rows |
| [alexpeattie/xdog-sketch](https://github.com/alexpeattie/xdog-sketch) | MIT 2018 | XDoG in the browser; only its README was read | - |
| [OmarShehata/webgl-outlines](https://github.com/OmarShehata/webgl-outlines) | MIT 2021 | Depth and normals, later surface numbers | `lineAt` uses all three |
| [gkjohnson/three-jumpflood-demo](https://github.com/gkjohnson/three-jumpflood-demo) | MIT | Mask, then 9 reads per pass while the step halves from the line width to 1, then a threshold on distance | Needs log2(width) passes |
| [bzztbomb/three_js_outline](https://github.com/bzztbomb/three_js_outline) | Unlicense | The same, seeded from a Sobel edge | As above |
| [Forceflow/gpu_suggestive_contours](https://github.com/Forceflow/gpu_suggestive_contours) | none stated | Dark if the brightest neighbour is more than .01 * radius brighter and few neighbours are darker | `suggested` is written from the paper of DeCarlo and others, 2003 |
| [keijiro/KinoContour](https://github.com/keijiro/KinoContour), [keijiro/Kino](https://github.com/keijiro/Kino) | MIT / Unlicense | Edge filters on colour, depth and normals | Nothing new |
| [dcharlot65-voyage/ink-cel-shaders](https://github.com/dcharlot65-voyage/ink-cel-shaders) | MIT or Apache-2 | Brightness Sobel * 1.35, step .28 to .58; plates 1.5 px apart; dots only in shade, size 9, 30 degrees | Useful starting values |

## Ink, water, windows, broken pictures

| Project | Licence | Method and values | Compared with ours |
|---|---|---|---|
| [youjzz-git/ghostty-atelier](https://github.com/youjzz-git/ghostty-atelier) | MIT 2026 | Ink bleed: blur how much ink is near (reach 36), push it about with two noises (.030), cut at .008 to .040, dark line where it dried. Watercolour: rim, grains, light absorbed as -log(pigment) | Source of `bleed`. The absorption rule would improve `washes` where they overlap |
| [LordAlbior/UE4-Watercolor](https://github.com/LordAlbior/UE4-Watercolor) | MIT 2017 | After Bousseau 2006: flat tone, wobble, dark edges, paper | `washes` has these |
| [codedgar/three-fenestra](https://github.com/codedgar/three-fenestra) | MIT 2026 | Move the eye into window space; ray against a box of x, y = -.5 to .5; nearest far wall; draw that wall from an atlas. No geometry, 1 read | For step 1 materials |
| [Gaxil/Unity-InteriorMapping](https://github.com/Gaxil/Unity-InteriorMapping) | MIT 2018 | Rooms several windows wide, corridor, random blinds (3 kinds) | Room variation is worth copying |
| [mohsenheydari/three-interior-mapping](https://github.com/mohsenheydari/three-interior-mapping) | MIT 2022 | Interior mapping for three.js; listed, not studied | - |
| [thaslle/stylized-water](https://github.com/thaslle/stylized-water) | MIT, Codrops | Foam where simplex noise is below .08; thin bands at .6 +- .01 | Flat shapes: suits comic water |
| [danielshervheim/unity-stylized-water](https://github.com/danielshervheim/unity-stylized-water) | BSD-3 2019 | Two sine waves, shallow/deep/far colours, foam where water is thin, sparkles from a normal map | Shape rules only |
| [LeanEntropy/cozywater](https://github.com/LeanEntropy/cozywater) | MIT 2026 | One `calm` number drives ripples, glitter and mirror | Good control idea |
| [EmmaPrats/Toon-Fire-Shaders](https://github.com/EmmaPrats/Toon-Fire-Shaders) | none stated | Unity graphs; not studied | `effects-fire.js` is ours |
| [niccolofanton/data-mosh](https://github.com/niccolofanton/data-mosh) | MIT 2026 | Keeps the last picture and moves its blocks by motion | Needs a kept picture and a motion image |
| [keijiro/KinoGlitch](https://github.com/keijiro/KinoGlitch) | MIT (in README) 2015 | Line jitter, vertical jump, colour drift; block noise at pow 2.5 and 3.5 | `tear` and the page glitch cover it |
| [pixijs/filters](https://github.com/pixijs/filters) | MIT | Glitch strips with separate colour offsets; hatch at brightness 1, .75, .5, .3 | Same |
| [felixturner/bad-tv-shader](https://github.com/felixturner/bad-tv-shader) | MIT | Two sizes of noise bend rows; rolling picture | Same |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) | zlib 2015 | Many effect passes for three.js | Useful if we ever add passes |
| [stegu/webgl-noise](https://github.com/stegu/webgl-noise) | MIT | Simplex noise | Our value noise is cheaper |

No open smoke shader with a drawn look was found. Also downloaded but not studied: colesloow/moebius_shaders and
prashantrahul141/kuwahara-filter (none stated), OmarMonge/Dither3D (a fork, MPL), Softdrink117/unity-watercolor-shader (MIT),
daniel-ilett/image-ultra (MIT), and lettier/3d-game-shaders-for-beginners (licence covers its software part only).

## Could not be opened

The network here refused shadertoy.com, bgolus.medium.com (the well-known jump flood article), alexanderameye.github.io and
docs.google.com (the write-up of rm20killer). Nothing in this file rests on them.

## How the surface marks work

`outPlace` in `print.js` holds the place on the object, repeating every 4 m. The layers read it at the pixel and at 4 neighbours,
which gives its change per pixel, so any scale or slant is handled. Mark spacing is 4 / sqrt(2) / 2^n metres at 45 degrees: only
that lattice meets itself at the 4 m repeat, so the angle is fixed. Between two powers of two, the extra dots grow from nothing one
after the other. Checked by eye in still pictures at four camera distances, not in motion: the marks kept their size and followed the surfaces. Half-float and full-float `outPlace` looked the same.

Known limits: a small step in stroke width can show at each 4 m repeat of `stuckHatch`; instanced boxes that are stretched
unevenly (`city.js`) stretch the marks too, because `vRest` is measured before scaling.
