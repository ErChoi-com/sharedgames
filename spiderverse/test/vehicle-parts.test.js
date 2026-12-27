import test from 'node:test';
import assert from 'node:assert/strict';
import { Builder } from '../src/kit/builder.js';
import { follow, lettering, oblong, plane, strip } from '../src/kit/vehicle-parts.js';

const wall = plane([0, 0, 0], [1, 0, 0], [0, 1, 0]);

test('follow reads values between and beyond the points of a line', () => {
  const line = [[0, 1], [2, 5], [4, 5]];
  assert.deepEqual([-1, 0, 1, 2, 3, 9].map(x => follow(line, x)), [1, 1, 3, 5, 5, 5]);
});

test('a surface puts things to the right, up and in front', () => {
  assert.deepEqual(wall(2, 3, 4), [2, 3, 4]);
});

test('no face of a closed frame lies in one plane with its neighbours, or Blender would fill the hole', () => {
  const b = new Builder();
  strip(b, 'black', wall, oblong(0, 0, 2, 1), 0.05, { closed: true });
  const { normal } = b.finish()[0].geometry.attributes;
  const front = new Set();
  for (let i = 0; i < normal.count; i++) if (normal.getZ(i) > 0.9) front.add([normal.getX(i), normal.getY(i)].map(v => Math.round(v * 1e3)).join());
  assert.ok(front.size >= 4, `${front.size} directions`);
});

test('a letter without strokes is an error', () => {
  assert.throws(() => lettering(new Builder(), 'black', wall, 'Q', [0, 0], 1), /no strokes/);
});
