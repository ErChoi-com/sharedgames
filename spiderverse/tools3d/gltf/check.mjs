// Opens finished models with three.js, as the web page does, and measures them. Fails if one is broken.
// Usage: node check.mjs <file.glb> ...
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const LEVELS = ['near', 'middle', 'far'];
const LINE = 'ink-line';
const LEAST_AGREEING = 0.98;        // share of triangles whose normals must point to their outer side

/** Counts triangles, measures the enclosed volume (negative when inside out) and compares normals with the winding. */
function measure(meshes) {
  const bounds = new THREE.Box3(), corners = [0, 1, 2].map(() => new THREE.Vector3()), normal = new THREE.Vector3(), sum = new THREE.Vector3();
  let triangles = 0, volume = 0, agreeing = 0, solid = 0;
  for (const mesh of meshes) {
    const { index, attributes: { position, normal: normals } } = mesh.geometry;
    const turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    bounds.expandByObject(mesh, true);
    for (let i = 0; i < index.count; i += 3) {
      const places = [0, 1, 2].map(k => index.getX(i + k));
      corners.forEach((corner, k) => corner.fromBufferAttribute(position, places[k]).applyMatrix4(mesh.matrixWorld));
      if (!corners.every(corner => [corner.x, corner.y, corner.z].every(Number.isFinite))) throw new Error('a corner is not a number');
      triangles++;
      volume += corners[0].dot(normal.crossVectors(corners[1], corners[2])) / 6;
      if (!normals) continue;
      const face = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0]));
      if (face.length() < 1e-10) continue;
      sum.set(0, 0, 0);
      places.forEach(place => sum.add(normal.fromBufferAttribute(normals, place).applyMatrix3(turn)));
      solid++;
      if (face.dot(sum) > 0) agreeing++;
    }
  }
  return { bounds, triangles, volume, agreeing: agreeing / solid };
}

const files = process.argv.slice(2);
if (!files.length) throw new Error('usage: node check.mjs <file.glb> ...');
let failed = 0;
for (const file of files) {
  const bytes = await readFile(file);
  const { scenes, scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const problems = [], levels = [];
  if (scene.name !== LEVELS[0]) problems.push('near is not the default scene');
  for (const level of LEVELS) {
    const found = scenes.find(({ name }) => name === level);
    if (!found) { problems.push(`no level ${level}`); continue; }
    found.updateMatrixWorld(true);
    const meshes = [];
    found.traverse(node => { if (node.isMesh) meshes.push(node); });
    const shape = measure(meshes.filter(mesh => mesh.material.name !== LINE)), line = measure(meshes.filter(mesh => mesh.material.name === LINE));
    if (!(shape.volume > 0)) problems.push(`${level}: the shape is inside out`);
    if (!(line.volume < 0)) problems.push(`${level}: the ink line is not turned inward`);
    if (!(shape.agreeing >= LEAST_AGREEING)) problems.push(`${level}: only ${(shape.agreeing * 100).toFixed(1)}% of the normals fit`);
    if (!meshes.some(mesh => mesh.material.name === LINE && mesh.material.isMeshBasicMaterial)) problems.push(`${level}: light would change the ink line`);
    if (meshes.some(mesh => mesh.material.side !== THREE.FrontSide)) problems.push(`${level}: a two-sided material hides the shape behind its line`);
    levels.push({ size: shape.bounds.getSize(new THREE.Vector3()).toArray(), foot: shape.bounds.min.y, count: `${shape.triangles}+${line.triangles}` });
  }
  const largest = Math.max(...levels[0]?.size ?? [0]);
  for (const { size } of levels) if (size.some((side, i) => Math.abs(side - levels[0].size[i]) > largest * 0.03)) problems.push('a level has another size');
  failed += problems.length > 0;
  console.log(`${problems.length ? 'BAD ' : 'ok  '}${basename(file).padEnd(24)} ${(bytes.length / 1024).toFixed(0).padStart(4)} kB  ${levels.map(({ count }) => count).join(' / ').padEnd(34)} ${levels[0]?.size.map(n => n.toFixed(2)).join(' x ')} m, foot at ${levels[0]?.foot.toFixed(2)}`);
  for (const problem of problems) console.log(`      ${problem}`);
}
console.log(`${files.length - failed} of ${files.length} models are sound (triangles: shape+line for near / middle / far)`);
process.exitCode = failed ? 1 : 0;
