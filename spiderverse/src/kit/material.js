// Turns kit props into things the print step can draw.
import * as THREE from 'three';
import { inkMaterial } from '../print.js';
import { INKS } from './inks.js';
import { buildProp } from './props.js';

const materials = new Map();

/** A kit ink as an ink material. Neighbouring inks get a drawn line between them. */
export function kitMaterial(ink) {
  if (!INKS[ink]) throw new Error(`unknown ink: ${ink}`);
  if (!materials.has(ink)) {
    const { color, glow = false } = INKS[ink];
    materials.set(ink, inkMaterial(/* glsl */`
      void surface(inout vec3 color, inout float glow, inout float id) {
        color = uInk;
        glow = uGlow;
        id = uOrder;
        key = cameraKey();
        brushSize = 0.8;
      }`, {
      uInk: { value: new THREE.Color(color) }, uGlow: { value: glow ? 1 : 0 }, uOrder: { value: (Object.keys(INKS).indexOf(ink) + 1) * 0.03 },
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
