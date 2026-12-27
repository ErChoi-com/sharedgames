# Map

An arrow means "uses". A link that is not drawn is not allowed.

```mermaid
graph TD
  bench[bench.js] --> scenes[scenes.js]
  bench --> figure[figure.js]
  bench --> kit[kit/]
  bench --> surfaces[shaders/surfaces]
  bench --> print[print.js]
  bench --> words[words.js]
  words --> outline[outline.js]
  words --> print
  gallery[gallery.js] --> figure
  gallery --> kit
  gallery --> surfaces
  gallery --> print
  editor[nodes/ editor] --> print
  editor --> compile[nodes/compile.js]
  main[main.js] --> story[story.js]
  main --> panels[panels.js]
  main --> city[city.js]
  main --> figure
  main --> print
  figure --> cast[cast.js]
  figure --> people[people.js]
  cast --> shapes[cast-shapes.js]
  cast --> clothes[cast-paint.js]
  clothes --> shapes
  figure --> net[surface-net.js]
  figure --> print
  figure --> hairs[hair.js]
  kit --> print
  surfaces --> print
  city --> print
  print --> looks[looks.js]
  print --> layers[shaders/layers]
  print --> compile
  compile --> layers
  layers --> made[shaders/layers-made.js]
  print --> made
  surfaces --> made
  kit --> made
  figure --> made
  gallery --> made
  editor --> made
```

- `print.js`: the renderer. Knows nothing about any scene. Drawn effects are passed in.
- `looks.js`: the 20 worlds, as stacks of layers with settings.
- `shaders/layers*.js`: the layer library and its compiler. Must not import the nodes: the node library reads the layers.
- `shaders/layers-made.js`: the 13 materials a thing can be made of, their numbers, and one drawing layer for each. Imports nothing.
- `shaders/surfaces*.js`: what things are made of. `shaders/effects*.js`: drawn effects. `shaders/common.js`: shared GLSL.
- `nodes/`: node library, compiler, editor page and examples.
- `cast.js`: the six characters as shapes and paint, each with a stand of their own. `cast-shapes.js`: skeleton, lofted garments, hands, shoes, ribbons. `cast-paint.js`: cloth, faces and hair. `figure.js`: turns one into a posed body. `people.js`: loads the people that were built in Blender, which replace the sculpted ones.
- `hair.js`: single hairs and curls grown along the sculpted locks, plain numbers.
- `kit/`: props. `builder.js` has the basic shapes. Each kind of thing gathers its own files: `props-street.js` from `props-street-*.js`, `props-buildings.js` from `props-buildings-*.js`, `props-gear.js` and `props-vehicles.js` from `props-<thing>.js`. What several share is in `street-parts.js`, `building-parts.js`, `gear-parts.js` and `vehicle-parts.js`. `material.js` gives them ink, `finished.js` loads the versions finished in Blender.
- `words.js`: sound words as solid lettering. `outline.js`: picture of a letter to its outline, plain numbers.
- `skyline.js`: the hundreds of small buildings behind a bench scene, plain data (`city.js` is the towers of the moving story).
- `scenes.js`: staging and light of the bench scenes, plain data. `bench.js` draws them.
- `gallery.js`: the shader lab.
- `main.js`, `story.js`, `panels.js`, `city.js`: the older moving demo.
- `tools3d/`: free 3D software. Reads `src/looks.js`, `src/kit/inks.js`, `src/shaders/` and `src/print.js`; writes `assets/models/`. Nothing in `src/` runs it. `tools3d/people/` builds the cast: bodies, draped clothes, hair and faces.

`.claude/` is the agent harness and has its own `MAP.md`.
