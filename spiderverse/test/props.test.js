import test from 'node:test';
import assert from 'node:assert/strict';
import { INKS } from '../src/kit/inks.js';
import { PROPS, PROP_THEMES, buildProp } from '../src/kit/props.js';

const LOWEST = -0.03;
const MOST_TRIANGLES = 6000;
// Vehicles stand large in the foreground, so their circles must stay round.
const LARGE = ['taxi', 'city-bus', 'delivery-van', 'scooter', 'subway-car', 'auto-rickshaw', 'hover-car'], MOST_IN_LARGE = 16000;
// Whole buildings with real windows, stairs and stock on their shelves; a scene shows one or two of them.
const BUILDINGS = ['brick-walk-up', 'corner-deli'], MOST_IN_BUILDINGS = 20000;

test('every prop belongs to exactly one theme', () => {
  assert.deepEqual(Object.values(PROP_THEMES).flat().sort(), Object.keys(PROPS).sort());
});

test('an unknown prop is an error', () => {
  assert.throws(() => buildProp('no-such-prop'), /unknown prop/);
});

/** Volume of a mesh of closed shapes: positive when the faces look outwards. */
function signedVolume(corner, faces) {
  return faces.reduce((sum, face) => {
    const [a, b, c] = [0, 1, 2].map(i => corner(face * 3 + i));
    return sum + (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }, 0);
}

/** Groups triangles that share a corner; each group is one shape, or some that touch. */
function shapesOf(key, count) {
  const parent = Array.from({ length: count }, (_, i) => i);
  const root = i => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const first = new Map();
  for (let i = 0; i < count * 3; i++) {
    const face = Math.floor(i / 3);
    if (first.has(key(i))) parent[root(face)] = root(first.get(key(i)));
    else first.set(key(i), face);
  }
  return Object.values(Object.groupBy(parent.keys(), face => root(face)));
}

for (const name of Object.keys(PROPS)) {
  test(`${name}: known inks, on the ground, clean closed geometry`, () => {
    let triangles = 0, lowest = Infinity;
    for (const { ink, geometry } of buildProp(name)) {
      assert.ok(INKS[ink], `ink ${ink}`);
      const { position, normal } = geometry.attributes;
      const count = position.count / 3;
      triangles += count;
      assert.ok(position.array.every(Number.isFinite), `${ink}: positions are finite`);
      for (let i = 0; i < position.count; i++) {
        lowest = Math.min(lowest, position.getY(i));
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        assert.ok(Math.abs(length - 1) < 1e-3, `${ink}: normal ${i} has length ${length}`);
      }
      const corner = i => [position.getX(i), position.getY(i), position.getZ(i)];
      const key = i => corner(i).map(v => Math.round(v * 2e4)).join();
      // In a closed shape every edge is walked once in each direction.
      const edges = new Map();
      for (let i = 0; i < position.count; i++) {
        const from = key(i), to = key(i - i % 3 + (i + 1) % 3);
        const [edge, step] = from < to ? [`${from}|${to}`, 1] : [`${to}|${from}`, -1];
        if (from !== to) edges.set(edge, (edges.get(edge) ?? 0) + step);
      }
      assert.ok([...edges.values()].every(sum => sum === 0), `${ink}: every shape is closed`);
      for (const faces of shapesOf(key, count)) assert.ok(signedVolume(corner, faces) > 0, `${ink}: a shape is inside out near ${corner(faces[0] * 3)}`);
    }
    assert.ok(Math.abs(lowest) <= -LOWEST, `lowest point is ${lowest}`);
    assert.ok(triangles >= 300 && triangles <= (BUILDINGS.includes(name) ? MOST_IN_BUILDINGS : LARGE.includes(name) ? MOST_IN_LARGE : MOST_TRIANGLES), `${triangles} triangles`);
  });
}
