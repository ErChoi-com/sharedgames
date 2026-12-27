# Research brief

**Question:** How does the art style of *Spider-Man: Into the Spider-Verse* (2018) and *Across the Spider-Verse* (2023) work, visually and technically, in enough detail to recreate it in a real-time renderer?

**Date:** 2026-12-27

**Scope:** the two released films. Best sources: people who made them (Sony Pictures Imageworks, directors, supervisors, artists), SIGGRAPH/GDC talks and papers, interviews in fxguide, befores & afters, Cartoon Brew, Animation World Network, Art of VFX. Fan breakdowns only where nothing better exists, marked low or medium. Want concrete, buildable facts: what is drawn, where, when, how large, how often. Not wanted: plot, box office, awards, opinions.

| Slice | Sub-question | Boundary |
|---|---|---|
| 1 | Print look: halftone dots, hatching, colour misregistration, what replaces depth of field and motion blur | Not lines, not lighting |
| 2 | Drawn lines on characters: where, how made, tools, machine learning, how they move | Not dots or hatching |
| 3 | Animation: on ones/twos, mixed frame rates, smears, multiples, poses, simulation of cloth/hair, camera | Not rendering |
| 4 | Light, colour and backgrounds: shading model, colour choices, atmosphere, bokeh, how the city is simplified | Not dots; Into the Spider-Verse first |
| 5 | Across the Spider-Verse: how each world's style differs and was built (Gwen's world, Mumbattan, Nueva York, Spider-Punk, the Spot) | Only what is new in the second film |
| 6 | Comic page devices: panels, sound words, captions, action lines, Kirby dots, impact frames, glitches | Not character linework |
| 7 | Real-time recreations: shader techniques that developers published for this look (Unity, Unreal, Blender, WebGL) and their problems | Not how the films did it |
| 8 | Crew on video: talks, breakdowns and interviews on YouTube and similar (SIGGRAPH, Sony, Houdini/SideFX, Foundry, press) | What crew members say or show on video |
| 9 | How the crew worked: development tests, rules they set, review process, tools and team structure, from written and podcast interviews | Method, not the finished look |
| 10 | Recreations on YouTube: how people rebuilt the Spider-Verse look (Blender, Unreal, Unity) and the node or shader recipe they share | Only video makers; other recreations are slice 7 |
| 11 | The Arcane look: how Fortiche made it, and the shader setup that recreations use as a base | Only what can serve as a base under a comic print layer |

**Output format:** each slice file has CLAIMS, GAPS, CONFLICTS, HANDOFFS.
