# Map

An arrow means "uses". A link that is not drawn is not allowed.

```mermaid
graph TD
  main[main.js] --> panels[panels.js]
  main --> figure[figure.js]
  main --> city[city.js]
  main --> story[story.js]
  main --> print[print.js]
  figure --> print
  figure --> net[surface-net.js]
  city --> print
```

- `main.js`: page, camera, buttons and the frame loop.
- `panels.js`: the inset pictures. Gets the renderer and the figure passed in.
- `figure.js`: the courier: body, clothes, poses, scarf.
- `city.js`: the street canyon that scrolls upward.
- `story.js`: what is on the page at a given time. No drawing.
- `print.js`: the art style. Knows nothing about this scene.
- `surface-net.js`: distance function to mesh.

`.claude/` is the agent harness and has its own `MAP.md`.
