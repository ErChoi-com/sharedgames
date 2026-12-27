// Turns kit props into things the print step can draw.
import * as THREE from 'three';
import { inkMaterial } from '../print.js';
import { madeOf } from '../shaders/layers-made.js';
import { INKS } from './inks.js';
import { buildProp } from './props.js';

const materials = new Map();
// How strongly each ink shines. Car paint, metal and glass; the rest is dull.
const GLOSS = { yellow: 0.55, pink: 0.5, teal: 0.45, navy: 0.45, orange: 0.4, steel: 0.8, brass: 0.85, glass: 1, black: 0.3 };

/** A kit ink as an ink material. Neighbouring inks get a drawn line between them. */
export function kitMaterial(ink) {
  if (!INKS[ink]) throw new Error(`unknown ink: ${ink}`);
  if (!materials.has(ink)) {
    const { color, glow = false, made = 'paint' } = INKS[ink];
    materials.set(ink, inkMaterial(/* glsl */`
      void surface(inout vec3 color, inout float glow, inout float id) {
        color = uInk;
        glow = uGlow;
        id = uOrder;
        key = cameraKey();
        brushSize = 0.8;
        gloss = uGloss;
      }`, {
      uInk: { value: new THREE.Color(color) }, uMade: { value: madeOf(made) }, uGlow: { value: glow ? 1 : 0 }, uGloss: { value: GLOSS[ink] ?? 0.12 }, uOrder: { value: (Object.keys(INKS).indexOf(ink) + 1) * 0.03 },
    }));
  }
  return materials.get(ink);
}

/** A prop as a group of meshes. */
export function propModel(name) {
  const group = new THREE.Group();
  for (const { ink, geometry } of buildProp(name)) group.add(new THREE.Mesh(geometry, kitMaterial(ink)));
  return group;
}
