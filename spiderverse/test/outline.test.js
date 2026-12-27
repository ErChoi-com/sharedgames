import test from 'node:test';
import assert from 'node:assert/strict';
import { areaOf, simplify, traceLoops } from '../src/outline.js';

const SIZE = 20;
const picture = filled => Float32Array.from({ length: SIZE * SIZE }, (_, i) => Number(filled(i % SIZE, Math.floor(i / SIZE))));
const within = (x, y, low, high) => x >= low && x < high && y >= low && y < high;

test('a filled square with a hole gives two loops in opposite directions', () => {
  const loops = traceLoops(picture((x, y) => within(x, y, 3, 17) && !within(x, y, 7, 13)), SIZE, SIZE);
  assert.equal(loops.length, 2);
  const [large, small] = loops.map(areaOf).sort((a, b) => Math.abs(b) - Math.abs(a));
  assert.ok(large * small < 0);
  assert.ok(Math.abs(Math.abs(large) / 2 - 196) < 2 && Math.abs(Math.abs(small) / 2 - 36) < 2);
});

test('squares that touch at a corner stay two closed loops', () => {
  const loops = traceLoops(picture((x, y) => within(x, y, 3, 8) || within(x, y, 8, 13)), SIZE, SIZE);
  assert.equal(loops.length, 2);
});

test('simplifying keeps the corners and the area', () => {
  const [loop] = traceLoops(picture((x, y) => within(x, y, 4, 14)), SIZE, SIZE), less = simplify(loop, 0.3);
  assert.ok(less.length < 12 && less.length >= 4);
  assert.ok(Math.abs(areaOf(less) / areaOf(loop) - 1) < 0.05);
});
