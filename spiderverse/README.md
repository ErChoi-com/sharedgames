# spiderverse

A real-time renderer that draws 3D scenes like the printed-comic look of the Spider-Verse films, with a demo: a courier in free fall through a neon city.

The style is recreated from scratch. The character, city and sound words are original; nothing here is taken from the films, and this is not affiliated with Sony or Marvel.

```sh
npm install
npm run dev      # then open the address it prints
npm test
```

Drag to look around, double-click to go back to the directed camera. The buttons switch each part of the style, so you can see what it does. `?at=4.6` draws one moment and stops. With "reduce motion" on in your system, there are no flashes, words or panels.

## What makes the look

| In the films | Here |
|---|---|
| Out-of-focus areas are misprinted, not blurred | The red and blue plates slip apart with distance from the figure |
| Shading in Ben-Day dots and pen hatching | Dots grow from shade to light; deep shade gets strokes |
| Drawn lines over the 3D | Lines from depth, folds and colour seams, wandering a little on every drawing |
| Characters animated "on twos" | The figure changes 12 times a second, the camera every frame |
| Impact frames, panels, sound words | On every new pose, see `src/story.js` |

## Use the style on your own scene

Give every mesh an `inkMaterial` from `src/print.js` and draw with `PrintRenderer`. The comments there list what a material can read and set. Other three.js materials will not work.

## The agents

`.claude/` is a copy of [agent-harness](https://github.com/ErChoi-com/agent-harness) at commit `20a1fcc`. **Start Claude Code in this folder**, not in the repo root, or it does not load the agents and the hook. Changes against the original:

- Paths point to this folder instead of `~/.claude`: `agents/auditor.md`, `agents/method-auditor.md`, `agents/swarm-*.md`, `hooks/method-audit-nudge.js`.
- `settings.json` is new. It turns on the reminder hook and the ponytail plugin, as step 4 of the harness README describes.

Reports still go to `~/.claude/method-audits` and `~/.claude/reviews`.
