// The surface library: what things are made of. Each entry paints one material for inkMaterial.
// Dots, hatching and paper belong to the drawing style of the world and are added later by the print.
import * as THREE from 'three';
import { inkMaterial } from '../print.js';
import { commonShader } from './common.js';
import { madeOf } from './layers-made.js';
import { SHARED_UNIFORMS, baseShader } from './surfaces-base.js';
import { BUILDING_SURFACES } from './surfaces-building.js';
import { NATURE_SURFACES } from './surfaces-nature.js';
import { WORN_SURFACES } from './surfaces-worn.js';
import { LIGHT_SURFACES } from './surfaces-light.js';

/** name: { about, uniforms: { name: default number, Color or Vector3 }, glsl: the `surface` function and its helpers } */
export const SURFACES = { ...BUILDING_SURFACES, ...NATURE_SURFACES, ...WORN_SURFACES, ...LIGHT_SURFACES };

// What each surface is made of, for the page's material layers. The others are paint.
const MADE = {
  cityWall: 'stone', brick: 'stone', concrete: 'stone', asphalt: 'stone', stone: 'stone', roofTiles: 'stone', marble: 'stone',
  corrugated: 'metal', riveted: 'metal', chrome: 'metal', planks: 'wood', bark: 'wood', foliage: 'leaf', grass: 'leaf', wetStreet: 'wet', water: 'wet',
  wool: 'cloth', denim: 'cloth', nylon: 'cloth', leather: 'leather', skin: 'skin', hair: 'hair', parchment: 'paper', posters: 'paper',
};

const time = { value: 0 };

/** Moves water, neon, screens and all other living surfaces at once, in seconds. */
export function setSurfaceTime(seconds) {
  time.value = seconds;
}

// inkMaterial brings its own hash(); the shared one gets another name, so that both fit in one shader.
const LIBRARY = `#define hash commonHash\n${commonShader}\n#undef hash\n${baseShader}`;

const asUniform = value => value?.value === undefined ? { value: value?.clone?.() ?? value } : value;

/**
 * The material for a surface. `overrides` changes its uniforms, or those in SHARED_UNIFORMS; pass { value } to share one.
 * `side`: which sides are drawn. `finish`: GLSL for scenery that repaints a surface; it defines
 *   void finish(inout vec3 color, inout float glow, inout float id)
 */
export function surfaceMaterial(name, overrides = {}, { side = THREE.FrontSide, finish = '' } = {}) {
  const entry = SURFACES[name];
  if (!entry) throw new Error(`unknown surface: ${name}`);
  const values = { ...SHARED_UNIFORMS, ...entry.uniforms };
  const extra = finish ? Object.keys(overrides).filter(key => finish.includes(key)) : [];
  for (const key of Object.keys(overrides)) {
    if (!(key in values) && !extra.includes(key)) throw new Error(`surface ${name} has no uniform ${key}`);
  }
  const uniforms = Object.fromEntries(Object.entries({ ...values, ...overrides }).map(([key, value]) => [key, asUniform(value)]));
  const paint = finish ? `
#define surface unfinished
${entry.glsl}
#undef surface
${finish}
void surface(inout vec3 color, inout float glow, inout float id) {
  unfinished(color, glow, id);
  finish(color, glow, id);
}` : entry.glsl;
  return inkMaterial(`${LIBRARY}${paint}`, { uMade: { value: madeOf(MADE[name] ?? 'paint') }, ...uniforms, uTime: time }, side);
}
