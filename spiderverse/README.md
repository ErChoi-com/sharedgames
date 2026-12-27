# spiderverse

A real-time renderer that draws 3D scenes as printed comic pages, in the manner of the Spider-Verse films: painted light, dots where light turns, pen strokes that wrap around the form, misprinted distance, ink effects and impact frames.

Only the technique is recreated. Characters, props, city and words are original; nothing here is taken from the films, and this is not affiliated with Sony or Marvel.

```sh
npm install
npm run dev      # then open one of the pages below
npm test
```

| Page | What it is for |
|---|---|
| `bench.html?scene=prop:taxi` | One model alone; also `cast:courier`, and `prop:taxi:180` to turn it. |
| `bench.html?scene=corner` | One still scene to judge by eye. Scenes are in `src/scenes.js`: corner, rooftop, neonAlley, portrait, street, impact, effects, word, chase. Add `&world=noir` for another world, `&frame=30` for a moment of `chase` |
| `assets.html` | Shader lab: every character, prop, material and effect; take a world apart layer by layer |
| `nodes.html` | Node editor in the manner of Blender. A graph can be used as a world |
| `index.html` | An older moving demo: a fall through the city |

## How a picture is made

1. The scene is drawn into four data images: paint and light; shape; place on the object; coloured light and shine.
2. The scene is drawn once from the sun, for hard cast shadows.
3. One page pass prints it. A **world** is a stack of layers (`src/looks.js`), or a node graph. Settings live in a small texture, so tuning does not compile anything.

A scene also has a **light script**: sun, second light, up to eight coloured lamps, shade, edge light, and the colour of the air. See `render` in `src/print.js`.

## What makes the look

Based on what the crew said in interviews and talks (`research/`), and on comparing with film stills by eye (`docs/design/art-direction.md`).

| In the films | Here |
|---|---|
| Light fades in dots, never in soft gradients | `turnDots`: fine dots only where light turns; lamps throw a field of dots |
| Shade is drawn with strokes that follow the form | `wrap`: strokes run around each limb and keep their spacing on the page as things come closer |
| Few outlines on bodies | Lines are a darker tone of the paint itself |
| Depth is misprinted colour plates, not lens blur | Red and blue slip apart with distance |
| Coloured light in broad strokes | `form`, `lampLight`, `shine` |
| Impacts are a few drawings in other inks | Five palettes; two drawings, at most once per beat, because faster flashing can harm people with photosensitive epilepsy |
| Sound words belong to the scene | `solidWord`: lettering as solid blocks that take the scene's light and shadow |
| Faces change like new drawings | `Figure.express`: six expressions, glances and blinks, with no in-between |
| Action on twos | The figure moves on twos, the camera on ones |

Known differences:

- The films' artists drew many lines by hand. Here lines come from depth, folds and colour seams.
- No source gives numbers for dots, strokes or offsets, so all sizes are tuned by eye.
- Speed on a real graphics card has not been measured.
- `index.html` flashes at every change of world. It was measured by a rough script, not by a certified flash test, so do not treat it as safe for people with photosensitive epilepsy. "Reduce motion" in the system settings turns the flashes off.
- `index.html` builds all 20 worlds at the start, which can take half a minute on a slow machine.

## Use the style on your own scene

Give every mesh an `inkMaterial` from `src/print.js`, a `surfaceMaterial` from `src/shaders/surfaces.js` or a `kitMaterial`, and draw with `PrintRenderer`. Other three.js materials will not work.

## Free 3D software

`npm run tools3d:install` sets up Blender, OpenUSD, MaterialX, Mitsuba, OpenSCAD and more in `tools3d/.local` (about 2.5 GB, not in git). `npm run models` finishes the props in Blender and writes `assets/models/`. See `tools3d/README.md`; note the licence remark about the Blender scripts there. Borrowed shader code is listed in `THIRD-PARTY.md`.

## The agents

`.claude/` is a copy of [agent-harness](https://github.com/ErChoi-com/agent-harness) at commit `20a1fcc`. **Start Claude Code in this folder**, not in the repo root, or it does not load the agents and the hook. Changes against the original:

- Paths point to this folder instead of `~/.claude`: `agents/auditor.md`, `agents/method-auditor.md`, `agents/swarm-*.md`, `hooks/method-audit-nudge.js`.
- `skills/package.json` is new. This project uses ES modules, and without it the harness's CommonJS scripts stop with "require is not defined".
- `settings.json` is new. It turns on the reminder hook and the ponytail plugin, as step 4 of the harness README describes.

Reports still go to `~/.claude/method-audits` and `~/.claude/reviews`.
