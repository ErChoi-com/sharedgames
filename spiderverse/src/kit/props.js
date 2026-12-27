// The kit's index: every prop by name and by theme. The shapes live in props-*.js, the tools in builder.js.
// No drawing here, so it also runs in Node for the export.
import { Builder } from './builder.js';
import { BUILDINGS } from './props-buildings.js';
import { GEAR } from './props-gear.js';
import { STREET } from './props-street.js';
import { VEHICLES } from './props-vehicles.js';
import { WORLDS } from './props-worlds.js';

const THEMES = { street: STREET, vehicles: VEHICLES, buildings: BUILDINGS, worlds: WORLDS, gear: GEAR };

/** Every prop: name -> function that draws it with a Builder. */
export const PROPS = Object.assign({}, ...Object.values(THEMES));

/** Theme name -> names of its props. */
export const PROP_THEMES = Object.fromEntries(Object.entries(THEMES).map(([theme, props]) => [theme, Object.keys(props)]));

/** Returns [{ ink, geometry }] for one prop. */
export function buildProp(name) {
  if (!Object.hasOwn(PROPS, name)) throw new Error(`unknown prop: ${name}`);
  const builder = new Builder();
  PROPS[name](builder);
  return builder.finish();
}
