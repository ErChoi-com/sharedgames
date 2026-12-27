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

Based on what the crew said in interviews and talks; the sources are in `research/`.

| In the films | Here |
|---|---|
| Light, reflections and glows are dots, never soft gradients | Dots swell toward the light, and lamps get a field of dots around them |
| Shadows are pen strokes that swell from thin to thick | Hatching over one flat step of tone |
| Dots on rim light stick to the character | The rim pattern is fixed to the clothes |
| Depth is misprinted colour plates, not lens blur | Red and blue slip apart with distance from the figure |
| No motion blur: sharp, stepped repeats | Two flat echoes follow each fast move |
| Timing mixes ones, twos and threes | Fast moves on ones, action on twos, settled poses on threes; the city moves smoothly |
| Smears and ink bursts last one or two frames | The impact burst lasts 1/8 second |

Under the print lies a painted base in the manner of *Arcane*: brush daubs that stick to the surface, break up the shadow edge and shift the paint from cool to warm.

Known differences:

- The films' artists drew lines by hand, and in the first film only on faces and hands. Here lines are detected from depth, folds and colour seams, all over the figure.
- *Arcane*'s textures are painted by hand; here a formula makes the daubs.
- No source gives numbers for dots, strokes or offsets, so all sizes are tuned by eye.

## Use the style on your own scene

Give every mesh an `inkMaterial` from `src/print.js` and draw with `PrintRenderer`. The comments there list what a material can read and set. Other three.js materials will not work.

## The agents

`.claude/` is a copy of [agent-harness](https://github.com/ErChoi-com/agent-harness) at commit `20a1fcc`. **Start Claude Code in this folder**, not in the repo root, or it does not load the agents and the hook. Changes against the original:

- Paths point to this folder instead of `~/.claude`: `agents/auditor.md`, `agents/method-auditor.md`, `agents/swarm-*.md`, `hooks/method-audit-nudge.js`.
- `settings.json` is new. It turns on the reminder hook and the ponytail plugin, as step 4 of the harness README describes.

Reports still go to `~/.claude/method-audits` and `~/.claude/reviews`.
