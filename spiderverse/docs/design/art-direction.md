# Art direction

For whoever changes the shaders. The root of everything here is the **printed comic book**; the film is what happens when a comic page moves. Judge by eye, at full size and again as a thumbnail, next to pictures from the films. No score decides.

We take reasons and techniques from the films, never their characters, emblems, suits, places or lettering. What the pictures show is described in [visual-reference.md](../../research/visual-reference.md); claim numbers such as C1.1 point into [research/slices](../../research/slices). Where a control does not exist yet, this page says **missing**.

## Where the controls are

| Part | File |
|---|---|
| Order and strength of layers in each world | `src/looks.js` |
| Paint, tone and colour layers | `src/shaders/layers-colour.js` |
| Dots, pens, brushes, cut paper | `src/shaders/layers-marks.js` |
| Outlines and paper | `src/shaders/layers-line.js` |
| Light script, air, sun, lean, plate slip, impact, lamp dots | `src/print.js` (`render(... script)`, `setLean`, `effects`) |
| What things are made of | `src/shaders/surfaces*.js` |
| Drawn effects | `src/shaders/effects*.js` |
| Staging: camera, pose, blocks, light script | `src/scenes.js` |
| Timing, words, panels | `src/story.js`, `src/panels.js` |

Every layer takes `where` (`figure`, `world`, `near`, `far`, `light`, `shade`, `things`, `lamps`) and `strength`. Reach for those two before you write a new layer: most faults are a good mark in the wrong place.

## The sensibilities

### 1. Think in pages
- **Idea:** a picture is a panel, chosen from a page. It has an edge, a crop, a moment, and room for words. Captions, sound words, gutters and solid blacks are part of the composition from the start.
- **Why it works:** a reader fills the gap between panels. A panel shows the one moment that matters and leaves the rest out.
- **Missing when:** the picture looks like a camera parked in a 3D scene. Words sit on the glass like stickers. All panels have the same crop and colours.
- **Controls:** crop and pose in `src/scenes.js`; `src/panels.js` (give each panel its own crop and one main colour); `spotBlacks` for solid blacks. `words` in a scene stands lettering in the street (`src/words.js`): let something in the scene touch it, and let the light and shade of the place fall on it.

### 2. Group the values, then protect the silhouette
- **Idea:** three big groups, dark, middle and light, each a connected shape. The figure owns the strongest contrast. A pose must read as a solid black shape.
- **Why it works:** the eye finds the figure before it reads any mark. Detail inside a group is free; detail that breaks a group costs the picture.
- **Missing when:** you squint and the figure sinks into what is behind it, or the brightest spot is a shop window. Limbs lie in front of the body.
- **Controls:** `script.sun`, `script.key`, `script.shade`; `spotBlacks` and `core` for the dark group; `posterize` levels; `steps` (`edge` moves the border of shade, a low `own` pulls shade into one colour); `uLit` on the `glass` surface for fewer lit windows; pose, `turn` and camera in `src/scenes.js`.

### 3. One light idea per picture
- **Idea:** say the light in one sentence: "low amber sun, violet shade", "red from the left, teal from the right, the rest black". One key colour, one shade colour, one air colour, and one small accent.
- **Why it works:** a colourist gives a page a mood, not a list of true colours. Shared light also holds unlike things together.
- **Missing when:** every object shows its own full colour, or you cannot say where the light stands. Everything glows a little.
- **Controls:** `script` (`strength`, `key`, `shade`, `rim`, `rimSide`, `airLow`, `airHigh`, `sun`); `mood` and `duotone` for worlds that replace colour; `hotEdge` for the burning band where sun meets shade; `bounce` for one return light. Keep `rimSide` on the side of the sun. `fill` and `lamps` add coloured second lights: keep them below the key, and never let them split a small face. `halo` on a look allows dots around lamps. A colour script is a row of these `script` objects: neighbours must differ clearly.

### 4. Marks sit where the light changes
- **Idea:** dots carry light as it fades (C1.1). Pen strokes carry shade and swell with it (C1.9). The clean light, the solid black and the middle of a face have no marks.
- **Why it works:** a mark is information about tone. Put it everywhere and it is wallpaper. Clean areas make the marks look chosen.
- **Missing when:** a road, a wall and a jacket all carry the same dots from edge to edge. You notice the pattern before the form.
- **Controls:** in `print`, `turnDots` for the turn of light and `wrap` for strokes around a form; both must get finer or go when the figure is small on the page. In other worlds, `dots`: a narrow gap between `from` and `to`, lower `most`, `where: 'near'`; `hatching` or `contour`: start late (`from` low), `where: 'things'`. Plain `dots` only grow with light; use `turnDots` where they should vanish again. Dots on a flat wall need a cause, such as a lamp or the edge of a shadow, never a cloud of noise. Keep dots and strokes clear of the head.

### 5. Big, middle, small
- **Idea:** many small shapes need one large quiet shape beside them. At least a third of the picture should be nearly empty: sky, wall, road or black.
- **Why it works:** contrast of density steers the eye as strongly as contrast of value.
- **Missing when:** the sky is as busy as the figure, or all strokes have one size and one direction.
- **Controls:** `daubs` and `strokes` size and `vary` (large and calm far away, smaller near the figure); `where`; the open-sky branch in `printAt`; block count and window size in `src/scenes.js` and `surfaces-building.js`.

### 6. The line defines, it does not trace
- **Idea:** an inker chooses. Heavy on the shaded side and where a form overlaps another, thin or gone toward the light. Lines stop, overshoot, and miss the colour. The first film kept ink lines mostly to faces and hands (C2.1).
- **Why it works:** the reader closes an open line. An even outline makes a sticker or a diagram.
- **Missing when:** every edge of a building has the same thin black wire, folds turn into black noise, or a distant box is outlined like a near one.
- **Controls:** `line` per world; `ink` with low `farSolid`; `ownLine` (a darker tone of the paint) for scenery; `outline` for a heavy contour around whole things only; `overshoot`, `offFill`, `sketch`, `pencil` for the hand of a world; fewer `outline(id, ...)` calls in a surface.

### 7. Brush before smoothness
- **Idea:** under the print lies a painting. Planes are laid down in strokes with firm edges that follow the form: down a wall, along a road, around an arm.
- **Why it works:** a visible decision in every plane. It gives a flat area life without detail.
- **Missing when:** a face looks like shaded plastic, or strokes ignore the form and cover sky, wall and road like one filter.
- **Controls:** the painted base in `inkMaterial` (`brushAt`, `brushSize`, the 'Paint' switch); `daubs`, `oil`, `dryBrush`, `marker`, `washes`; `stick` to fix marks to things. Stroke direction from the surface: **missing** in `daubs`, which use one `angle` for the page.

### 8. Depth by air and simplification; slip as a whisper
- **Idea:** far things lose lines, then detail, then their own colour, until only a pale silhouette is left. The colour plates may slip apart far from the focus. They are sharp and doubled, never blurred (C1.13).
- **Why it works:** three or four flat depths read like stage scenery and leave the front clear.
- **Missing when:** near and far walls share one value; the border between two towers disappears; coloured fringes are the first thing you see.
- **Controls:** `script.reach` with `airLow` and `airHigh`; `haze` with few `bands`; `farSolid`; `slipFar` and `slip`. A black-and-white world prints one plate, so slip there is 0.

### 9. Keep the human hand
- **Idea:** edges waver, blacks have a dry end, a plate sits a little off, no two repeats are equal. The error has a cause: a pen, a brush, a press, scissors.
- **Why it works:** it tells the reader that someone meant this.
- **Missing when:** the fault itself repeats: equal drips in lanes, equal squares of paper, evenly spaced specks. Random is not the same as handmade; a hand clusters and leaves gaps.
- **Controls:** `spotBlacks` `feather`; `offFill`; `sketch` `spread`; `grain`, `fibres`, `age` kept low; `splatter` and `drips` rare, large and small together, tied to an event or a wet edge.

### 10. Push perspective, pose and scale
- **Idea:** a low or high camera, a wide lens close by, a near thing that is far too large, a line of action that runs through the whole body. Towers lean with the action (C4.17).
- **Why it works:** energy comes from staging before any effect is added.
- **Missing when:** the figure stands upright in the middle, facing us, arms out, with its head at mid height and the horizon level.
- **Controls:** `camera` (`from`, `fov`, `roll`), `lean`, `STANCES`, `turn` and prop size in `src/scenes.js`. Crop limbs and buildings on purpose.

### 11. Hold, snap, hold
- **Idea:** drawings are held: normal action on twos, fast moves on ones, settled poses on threes (C3.2). An impact is a run of two to five new drawings with its own palette and blacks. Smears and ink streaks live one or two frames (C1.24). Marks change only when the drawing changes.
- **Why it works:** a held drawing can be read. A short shock is felt; a long one is noise.
- **Missing when:** texture boils on a still figure, everything moves smoothly, or a burst stays long enough to study.
- **Controls:** `drawingAt`, `BURST` and `SNAP` in `src/story.js`; `step` passed to `render`; `effects.impact`, `burst`, `smear`; `age` of a drawn effect. `impact` 1 to 5 are different palettes: play two or three in a row, with large filled blacks and the scenery reduced to a few lines.

### 12. A world is a different artist
- **Idea:** each world changes medium, line, paper, light, staging and density together. Cover the figure: you must still know the world.
- **Why it works:** a cut between worlds is a shock because everything changes, also what is left out.
- **Missing when:** two worlds are the same drawing in other colours, or a world is the full-colour picture with a pattern laid over it.
- **Controls:** the first layers in the stack decide the most: `sheet`, `mood` or `duotone` instead of `paint`. One lead medium per world, at most two helpers. Per-world staging belongs in `src/scenes.js`.

| World | It should feel like |
|---|---|
| `print` | home: warm city, comic print only where light turns |
| `watercolour` | a feeling that ran down the page; much bare paper |
| `noir` | a match struck in a black room |
| `cel` | a clean, bright morning broadcast |
| `collage` | a loud poster wall, a figure torn out and pasted on |
| `parchment` | an inventor's private notebook |
| `marker` | speed and white space on a designer's desk |
| `bazaar` | heat, crowd and a cheap press at full speed |
| `inkblot` | an unfinished drawing that knows it |
| `pulp` | a worn comic found in an attic |
| `painted` | thick paint and one warm lamp |
| `cartoon` | a gag, told in five shapes |
| `manga` | silence, then impact; white, black, one grey |
| `woodcut` | a knife in wood; no greys at all |
| `cosmic` | a splash page too large for the paper |
| `zine` | two inks, one night, no budget |
| `neon` | tubes in the dark; black does the work |
| `charcoal` | soot, rubbed and wiped |
| `arcade` | few pixels, each one placed |
| `glass` | sun through leaded colour |

### 13. Visitors keep their hand and share the light
- **Idea:** a figure from another world keeps its own line, marks and timing, and takes the light, the air colour and the cast shadow of the place it stands in (C4.13).
- **Why it works:** difference tells the story; shared light makes it one picture.
- **Missing when:** the visitor looks pasted in by mistake: no contact shadow, a light from another side, equal contrast with everything.
- **Controls:** `figure` and `world` in `render`; one `script` for both; `spotBlacks` at the feet; `cutout` only where pasting is the idea.

### 14. A quiet setting
- **Idea:** every world can whisper: fewer marks, no slip, few lines. Loud pictures need quiet ones before them.
- **Missing when:** every picture uses its whole stack at full strength.
- **Controls:** `strength` per layer; `setLayer` switches; `script.strength`. One dial from quiet to loud for a whole look: **missing**.

## The print world today

Third look, 27 December, at stills and a contact sheet of the clip. The base is good enough to build on. Protect it; change only the open points, in this order.

**Protect:** the low, tilted camera and cropped streets; the leaping silhouettes, the figure large in the frame; quiet skies in a few torn bands; one warm key against violet shade carried by strokes; the dark portrait with two coloured lights; hair as one shape with a few light strands; hands with fingers; lettering that stands in the street; the clip's arc of crouch, push, hang and fall; the second impact drawing's large blacks.

**Open:**
1. Heads get their own, simpler drawing: at action size two clean tones, eyes, brows and mouth; close up, finer and paler dots. No strokes or stray dots across a face, also in an impact drawing.
2. In the first impact drawing the figure is one dark shape on the bright field, with nothing black behind it.
3. Walls and glass beside and behind the figure have too many streaks. Nearest wall: few marks. Second row: paler, with less contrast.

## What must never appear

| Never | Instead |
|---|---|
| soft digital gradients in shade, sky or glow | flat steps, strokes, or a field of dots; wet washes only in `watercolour` |
| lens blur and motion blur | simplified distance, a little plate slip, drawn streaks |
| plastic shine and smooth round shading | one hard highlight shape, or none |
| the same texture over sky, wall, road and figure | a mark for a reason, in one place |
| a grid you can count (equal squares, lanes, specks) | uneven sizes, clusters, gaps |
| a detected edge around everything | chosen lines |
| the figure as busy as its ground | one of the two is calm |
| cast shadows that cut a small figure into stripes | one lit mass and one shade mass on a body |
| hair as a shiny lump | one dark shape with a drawn edge, and a few strands |
| scenery seen through an effect | an effect is opaque, or it has real holes |
| pure decoration on a face | clean planes and a few drawn strokes |
| anyone else's characters, emblems, suits or lettering | our own |

## One page of questions

Ask them in this order. Stop at the first "no" and fix that before you go on.

**Across the room (thumbnail)**
1. Do I see the figure first, within a second?
2. Does it read as one solid black shape? Is there an action in it?
3. Are there three clear value groups, and does the figure own the strongest contrast?
4. Is there one large quiet area?
5. Would I stop at this panel on a page?

**At arm's length**

6. Can I say the light in one sentence?
7. Is there one main colour family and one accent?
8. Can I count the depths, and does each far one hold less?
9. Which world is this if I cover the figure?
10. Do the camera and the pose exaggerate something?

**With my nose on the paper**

11. Do dots sit in fading light and strokes in shade, and does each stop somewhere?
12. Are the head and the brightest light clean?
13. Do lines swell, stop and choose? Are far lines gone?
14. Do strokes follow the form?
15. Is each fault one that a pen, brush, press or scissors could make?
16. Is anything smooth, blurred, shiny or evenly repeated?

**In motion**

17. Do the marks hold still while the drawing is held?
18. Is the shock over before I can study it?

**Last**

19. What can I take away, and is it better without it?
20. Is everything in it ours?
