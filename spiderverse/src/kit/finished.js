// The kit's props as finished in Blender (tools3d/): bevelled edges that catch the light, and soft shade in the corners.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { kitMaterial, propModel } from './material.js';

const FILES = import.meta.glob('../../assets/models/*.glb', { query: '?url', import: 'default', eager: true });
const OUTLINE = 'ink-line';   // the print step draws its own lines
const loaded = new Map();

// Files store small whole numbers and a scale. Patterns are measured in metres on the model, so undo that.
function inMetres(geometry, matrix) {
  const result = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const from = geometry.getAttribute(name), values = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++) values.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
    result.setAttribute(name, new THREE.BufferAttribute(values, 3));
  }
  const color = geometry.getAttribute('color');
  if (color) result.setAttribute('corner', new THREE.BufferAttribute(Float32Array.from({ length: color.count }, (_, i) => 1 - color.getX(i)), 1));
  const along = geometry.getAttribute('_along');      // metres that steer the pen, and 1 where there are any
  if (along) result.setAttribute('along', new THREE.BufferAttribute(Float32Array.from({ length: along.count * 2 }, (_, i) => (i % 2 ? along.getY(i >> 1) : along.getX(i >> 1))), 2));
  result.setIndex(geometry.getIndex());
  return result.applyMatrix4(matrix);
}

/** Loads finished props, so that finishedProp can hand them out at once. Names without a file are skipped. */
export async function loadFinished(names) {
  const loader = new GLTFLoader();
  await Promise.all([...new Set(names)].map(async name => {
    const url = FILES[`../../assets/models/${name}.glb`];
    if (!url || loaded.has(name)) return;
    const { scene } = await loader.loadAsync(url);
    scene.updateMatrixWorld(true);
    const parts = [];
    scene.traverse(({ isMesh, material, geometry, matrixWorld }) => {
      if (isMesh && material.name !== OUTLINE) parts.push({ ink: material.name, geometry: inMetres(geometry, matrixWorld) });
    });
    loaded.set(name, parts);
  }));
}

/** A finished prop, or the plain kit prop when it was not loaded. */
export function finishedProp(name) {
  const parts = loaded.get(name);
  if (!parts) return propModel(name);
  const group = new THREE.Group();
  for (const { ink, geometry } of parts) group.add(new THREE.Mesh(geometry, kitMaterial(ink)));
  return group;
}
