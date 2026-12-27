import test from 'node:test';
import assert from 'node:assert/strict';
import { cityBlocks } from '../src/skyline.js';

const boxesOf = settings => cityBlocks(settings).flatMap(({ boxes }) => boxes);

test('a city is the same every time for one seed, and another for the next', () => {
  assert.deepEqual(cityBlocks({ seed: 4 }), cityBlocks({ seed: 4 }));
  assert.notDeepEqual(cityBlocks({ seed: 4 }), cityBlocks({ seed: 5 }));
});

test('a city leaves the street open, stays behind the scene and stands on its ground', () => {
  const boxes = boxesOf({ seed: 2, near: 40, keep: [-6, 9], ground: -20 });
  assert.ok(boxes.length > 200);
  for (const { size, at } of boxes) {
    assert.ok(size.every(side => side > 0));
    assert.ok(at[0] + size[0] / 2 <= -6 || at[0] - size[0] / 2 >= 9, `box at ${at} stands in the street`);
    assert.ok(at[1] >= -20 && at[2] <= -38);
  }
});
