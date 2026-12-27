// Writes the project's inks and looks as JSON, so that the Python tools read the same settings as the web page.
// Usage: node settings.mjs <file.json>
import { readFile, writeFile } from 'node:fs/promises';
import { INKS } from '../src/kit/inks.js';
import { LOOKS, LAYERS } from '../src/looks.js';
import { PLACES } from '../src/shaders/layers.js';
import { commonShader } from '../src/shaders/common.js';

/** The text of one GLSL function, cut out of a longer shader. */
function cutFunction(source, name) {
  const start = source.search(new RegExp(`^(float|vec[234]) ${name}\\(`, 'm'));
  if (start < 0) throw new Error(`src/print.js has no function ${name} any more`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`${name} has no end`);
}

const print = await readFile(new URL('../src/print.js', import.meta.url), 'utf8');
const functions = [commonShader, ...['dots', 'hatching'].map(name => cutFunction(print, name))].join('\n');
const inks = Object.fromEntries(Object.entries(INKS).map(([name, { color, glow = false }]) =>
  [name, { color: `#${color.toString(16).padStart(6, '0')}`, glow }]));
await writeFile(process.argv[2], JSON.stringify({ inks, looks: LOOKS, layers: LAYERS, places: PLACES, functions }, null, 1), 'utf8');
