import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CAST } from '../src/cast.js';
import { fold } from '../src/cast-shapes.js';
import { EXPRESSIONS, Figure, POSES } from '../src/figure.js';
import { growHair } from '../src/hair.js';

const JOINTS = Object.keys(CAST.courier.joints);
const SOURCES = ['cast.js', 'cast-paint.js', 'cast-shapes.js'];

function countSurfaces(index, vertexCount) {
  const root = Int32Array.from({ length: vertexCount }, (_, i) => i);
  const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) root[find(index[i])] = find(index[i + k]);
  const sizes = new Map();
  for (let i = 0; i < vertexCount; i++) sizes.set(find(i), (sizes.get(find(i)) ?? 0) + 1);
  // Locks of hair can close off a pocket of air a few cells wide. Nobody sees it; a part that floats is larger.
  return [...sizes.values()].filter(size => size > 60).length;
}

test('no smoothstep in the cast has swapped edges: GLSL leaves the result undefined', () => {
  const source = SOURCES.map(name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')).join('\n');
  const calls = [...source.matchAll(/(?:smoothstep|falling)\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)];
  assert.ok(calls.length > 0);
  for (const [call, low, high] of calls) assert.ok(Number(low) < Number(high), call);
});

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
  // Head, hands and feet may be pieces of their own, on a finer grid.
  assert.ok([1, 1 + character.fine.length].includes(countSurfaces(geometry.index.array, position.count)), 'no part floats');

  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const [low, high] = character.box.map(corner => new THREE.Vector3(...corner));
  for (const axis of ['x', 'y', 'z']) {
    assert.ok(min[axis] > low[axis] + 0.02 && max[axis] < high[axis] - 0.02, `${axis} ${min[axis]}..${max[axis]} is cut off by the box`);
  }

  // A finer grid must hold the whole of its part, or the part is cut open.
  for (const { joint, box: [near, far], cell } of character.fine) {
    assert.ok(JOINTS.includes(joint) && cell > 0);
    const shapes = character.parts.filter(part => part[0] === joint).map(([, shape]) => shape);
    for (const axis of [0, 1, 2]) for (const wall of [near[axis], far[axis]]) for (let i = 0; i <= 20; i++) for (let k = 0; k <= 20; k++) {
      const point = near.map((from, a) => from + (far[a] - from) * (a === (axis + 1) % 3 ? i : k) / 20);
      point[axis] = wall;
      assert.ok(shapes.every(shape => shape(...point) > cell), `${joint} is cut off by its fine box`);
    }
  }

  for (const pose of Object.values(POSES)) {
    figure.pose(pose, pose, 1, 0);
    figure.drawScarf(1.5);
    for (const ribbon of figure.ribbons) assert.ok(ribbon.mesh.geometry.attributes.position.array.every(Number.isFinite));
  }
  assert.ok(figure.locate('head', new THREE.Vector3()).length() > 0.1);
  assert.ok(Math.abs(figure.turnOf('head', new THREE.Quaternion()).length() - 1) < 1e-6);
});

const PEOPLE = Object.entries(CAST).filter(([, { stand }]) => stand);

test('five people stand in their own way, with both soles flat on one ground', () => {
  assert.equal(PEOPLE.length, 5);
  const stands = PEOPLE.map(([key, character]) => {
    const figure = new Figure(character), feet = ['footL', 'footR'];
    figure.pose(POSES.stand, POSES.stand, 1, 0.4);
    figure.group.updateMatrixWorld(true);
    const [left, right] = feet.map(foot => figure.locate(foot, new THREE.Vector3()).y);
    assert.ok(Math.abs(left - right) < 0.015, `${key}: one foot floats ${left - right}`);
    for (const foot of feet) {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(figure.turnOf(foot, new THREE.Quaternion()));
      assert.ok(up.y > 0.995, `${key}: ${foot} is not flat`);
    }
    return figure.turnOf('head', new THREE.Quaternion()).toArray().map(value => value.toFixed(2)).join();
  });
  assert.equal(new Set(stands).size, 5);
});

// Hands that hold something need nothing else to do.
const HOLDS = { mechanic: 'handR', lamplighter: 'handL', billposter: 'handR' };

test('at ease every hand touches the body or holds a thing', () => {
  for (const [key, character] of PEOPLE) {
    const figure = new Figure(character), { mesh } = figure.body, { position, skinIndex } = mesh.geometry.attributes;
    figure.pose(POSES.stand, POSES.stand, 1, 0.4);
    figure.group.updateMatrixWorld(true);
    const body = character.parts.filter(([joint]) => /^(hips|spine|chest|leg)/.test(joint))
      .map(([joint, shape]) => [figure.joints[joint].matrixWorld.clone().invert(), character.joints[joint].slice(1), shape]);
    for (const hand of ['handL', 'handR'].filter(name => name !== HOLDS[key])) {
      const wrist = JOINTS.indexOf(hand), rest = new THREE.Vector3(...character.joints[hand].slice(1)), point = new THREE.Vector3(), local = new THREE.Vector3();
      let gap = Infinity;
      for (let i = 0; i < position.count; i += 3) {
        if (skinIndex.getX(i) !== wrist) continue;
        point.fromBufferAttribute(position, i).sub(rest).applyMatrix4(figure.joints[hand].matrixWorld);
        for (const [inverse, [x, y, z], shape] of body) {
          local.copy(point).applyMatrix4(inverse);
          gap = Math.min(gap, shape(local.x + x, local.y + y, local.z + z));
        }
      }
      assert.ok(gap < 0.008, `${key}: ${hand} hovers ${gap.toFixed(3)} m away`);
    }
  }
});

test('people stay light enough: at most 72 thousand triangles', () => {
  for (const [key, character] of PEOPLE) {
    const triangles = new Figure(character).body.mesh.geometry.index.count / 3;
    assert.ok(triangles <= 72000, `${key}: ${triangles}`);
  }
});

test('a fold rises only where the cloth is squeezed', () => {
  const crease = fold(0.2, 0, 0.02, { width: 0.03, reach: 1.5, slant: 0 });
  assert.ok(Math.abs(crease(0.2, 0) - 0.02) < 0.002);
  assert.equal(crease(0.2, 2), 0);
  assert.equal(crease(0.5, 0), 0);
  assert.ok(Math.abs(crease(0.2, 2 * Math.PI) - crease(0.2, 0)) < 1e-9, 'it closes around a limb');
});

test('a pose with bent legs is left as it is', () => {
  const plain = new Figure({ ...CAST.courier, stand: undefined }), own = new Figure();
  for (const figure of [plain, own]) figure.pose(POSES.tuck, POSES.tuck, 1, 0);
  assert.deepEqual(own.joints.legL.quaternion.toArray(), plain.joints.legL.quaternion.toArray());
});

test('expressions change the face, a blink closes the eyes, and unknown names are refused', () => {
  const figure = new Figure(), { uEyes } = figure.face;
  for (const name of Object.keys(EXPRESSIONS)) {
    figure.express(name);
    assert.ok(uEyes.value.x > 0.5, name);
    figure.express(name, { blink: 1 });
    assert.equal(uEyes.value.x, 0, name);
  }
  assert.throws(() => figure.express('nobody'), /unknown expression/);
});

test('single hairs stay near their lock and are the same every time', () => {
  const lock = [[0, 0, 0, 0.01], [0, -0.05, 0.01, 0.012], [0, -0.1, 0.01, 0.001]], style = { count: 12, curl: { size: 0.004, turns: 2 } };
  const { positions, normals, tints, indices } = growHair([lock], style);
  assert.deepEqual(positions, growHair([lock], style).positions);
  assert.ok(positions.every(Number.isFinite) && normals.every(Number.isFinite));
  assert.equal(tints.length, positions.length / 3);
  assert.ok(indices.every(i => i < tints.length));
  assert.ok(positions.every((value, i) => i % 3 === 1 || Math.abs(value) < 0.05));
});
