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
  figure --> net[surface-net.js]
  figure --> print
  kit --> print
  surfaces --> print
  city --> print
  print --> looks[looks.js]
  print --> layers[shaders/layers]
  print --> compile
  compile --> layers
```

- `print.js`: the renderer. Knows nothing about any scene. Drawn effects are passed in.
- `looks.js`: the 20 worlds, as stacks of layers with settings.
- `shaders/layers*.js`: the layer library and its compiler. Must not import the nodes: the node library reads the layers.
- `shaders/surfaces*.js`: what things are made of. `shaders/effects*.js`: drawn effects. `shaders/common.js`: shared GLSL.
- `nodes/`: node library, compiler, editor page and examples.
- `cast.js`: the six characters as shapes and paint. `figure.js`: turns one into a posed body.
- `kit/`: props. `material.js` gives them ink, `finished.js` loads the versions finished in Blender.
  `props-street.js` gathers the street things from `props-street-*.js` (kerb, poles, trade, low, trash); `street-parts.js` is what they share, `vehicle-parts.js` what they share with the vehicles.
- `words.js`: sound words as solid lettering. `outline.js`: picture of a letter to its outline, plain numbers.
- `scenes.js`: staging and light of the bench scenes, plain data. `bench.js` draws them.
- `gallery.js`: the shader lab.
- `main.js`, `story.js`, `panels.js`, `city.js`: the older moving demo.
- `tools3d/`: free 3D software. Reads `src/looks.js`, `src/kit/inks.js`, `src/shaders/` and `src/print.js`; writes `assets/models/`. Nothing in `src/` runs it.

`.claude/` is the agent harness and has its own `MAP.md`.
