import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CAST } from '../src/cast.js';
import { Figure, POSES } from '../src/figure.js';

const JOINTS = Object.keys(CAST.courier.joints);
// The mechanic's glass bubble has an inner wall, which is a surface of its own.
const SURFACES = { mechanic: 2 };

function countSurfaces(index, vertexCount) {
  const root = Int32Array.from({ length: vertexCount }, (_, i) => i);
  const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) root[find(index[i])] = find(index[i + k]);
  return new Set(Array.from(root, (_, i) => find(i))).size;
}

test('a figure without a character is the courier', () => {
  const shape = figure => figure.body.mesh.geometry.attributes.position.array;
  assert.deepEqual(shape(new Figure()), shape(new Figure(CAST.courier)));
});

for (const [key, character] of Object.entries(CAST)) test(`${key}: a whole body on the shared skeleton`, () => {
  assert.ok(character.name && character.about);
  assert.equal(JOINTS.length, 16);
  assert.deepEqual(Object.keys(character.joints), JOINTS);
  const figure = new Figure(character);
  const { geometry } = figure.body.mesh;
  const position = geometry.attributes.position;
  assert.equal(countSurfaces(geometry.index.array, position.count), SURFACES[key] ?? 1, 'no part floats');

  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const [low, high] = character.box.map(corner => new THREE.Vector3(...corner));
  for (const axis of ['x', 'y', 'z']) {
    assert.ok(min[axis] > low[axis] + 0.02 && max[axis] < high[axis] - 0.02, `${axis} ${min[axis]}..${max[axis]} is cut off by the box`);
  }

  for (const pose of Object.values(POSES)) {
    figure.pose(pose, pose, 1, 0);
    figure.drawScarf(1.5);
    for (const ribbon of figure.ribbons) assert.ok(ribbon.mesh.geometry.attributes.position.array.every(Number.isFinite));
  }
  assert.ok(figure.locate('head', new THREE.Vector3()).length() > 0.1);
  assert.ok(Math.abs(figure.turnOf('head', new THREE.Quaternion()).length() - 1) < 1e-6);
});
