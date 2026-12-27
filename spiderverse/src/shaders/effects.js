// The effects library: short drawn cycles made entirely in the shader, one GLSL function for each.
// Needs common.js before it, and: struct Drawn { vec3 base; float light; float line; float cover; };
import { effectTools } from './effects-tools.js';
import { FIRE_EFFECTS } from './effects-fire.js';
import { ENERGY_EFFECTS } from './effects-energy.js';
import { MATTER_EFFECTS } from './effects-matter.js';
import { COMIC_EFFECTS } from './effects-comic.js';

/** Effects by name: whether the cycle loops, how long one life lasts, and its GLSL. */
export const EFFECTS = { ...FIRE_EFFECTS, ...ENERGY_EFFECTS, ...MATTER_EFFECTS, ...COMIC_EFFECTS };

/** The index of a name is its number in the shader. */
export const effectNames = Object.keys(EFFECTS);

const dispatcher = /* glsl */`
Drawn drawEffect(int kind, vec2 p, float age, float drawing, float seed) {
  switch (kind) {
${effectNames.map((name, i) => `    case ${i}: return fx_${name}(p, age, drawing, seed);`).join('\n')}
  }
  return drawNone();
}
`;

export const effectShader = [effectTools, ...effectNames.map(name => EFFECTS[name].glsl), dispatcher].join('\n');
