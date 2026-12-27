import test from 'node:test';
import assert from 'node:assert/strict';
import { INKS } from '../src/kit/inks.js';
import { LOOKS } from '../src/looks.js';
import { compilePageGraph } from '../src/nodes/compile.js';
import { checkLook, compileLooks, PLACES } from '../src/shaders/layers.js';
import { MADE_LAYERS, MADE_PLACES, MATERIALS, madeOf } from '../src/shaders/layers-made.js';

test('every material is a place a layer can draw on, and the main world draws each one its own way', () => {
  const drawn = new Set(LOOKS.print.layers.map(({ where }) => where));
  for (const name of MATERIALS) assert.ok(PLACES[name] && drawn.has(name), name);
  assert.equal(Object.keys(MADE_LAYERS).length, MATERIALS.length);
});

test('every ink is made of a known material, and an unknown one is refused', () => {
  for (const { made = 'paint' } of Object.values(INKS)) assert.ok(madeOf(made) >= 0);
  assert.throws(() => madeOf('cheese'), /unknown material/);
});

test('the packed number gives back the material, the head, the wall and the shadow edge', () => {
  // The same sums as the scene (inkMaterial) and the page (kindMark); half floats keep steps of 1/64 at this size.
  const half = value => Math.round(value * 64) / 64;
  MATERIALS.forEach((_, made) => {
    assert.equal(Math.floor((-half(-1 - 4 * made) - 1) / 4 + 0.5), made);
    for (const wall of [0, 1]) for (const edge of [0, 0.5, 1]) {
      const packed = half(edge + 2 * wall + 4 * made), number = Math.floor(packed / 4 + 0.02), rest = packed - 4 * number;
      assert.deepEqual([number, rest > 1.5 ? 1 : 0, rest - 2 * wall], [made, wall, edge]);
    }
  });
});

test('a layer for one material does its work only there', () => {
  const look = checkLook({ layers: [{ layer: 'chromeBands', where: 'metal' }] });
  assert.ok(compileLooks({ look }, compilePageGraph).includes(`if (${MADE_PLACES.metal} > 0.5)`));
});
