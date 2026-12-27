import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS } from '../src/looks.js';
import { compilePageGraph, graphFromLook } from '../src/nodes/compile.js';
import { LAYERS, PLACES, checkLook, compileLooks, layerSettings } from '../src/shaders/layers.js';

test('every layer fits its settings and says what it does', () => {
  for (const [name, { group, about, params, tints = {}, glsl }] of Object.entries(LAYERS)) {
    assert.ok(group && about && glsl, name);
    assert.ok(Object.keys(params).length <= 8 && Object.keys(tints).length <= 2, name);
    for (const [usual, low, high] of Object.values(params)) assert.ok(low <= usual && usual <= high, name);
  }
});

test('a stack and the same stack as nodes give settings for every layer', () => {
  const looks = { stack: LOOKS.print, nodes: checkLook({ graph: graphFromLook(LOOKS.print) }) };
  const { data, width, height } = layerSettings(looks, compilePageGraph);
  assert.ok(width > LOOKS.print.layers.length);   // nodes pack their settings closer than layers do
  assert.equal(data.length, width * height * 4);
  assert.ok(data.every(Number.isFinite));
  assert.match(compileLooks(looks, compilePageGraph), /LOOK_COUNT = 2/);
});

test('a bad look is refused with a reason', () => {
  assert.throws(() => checkLook({ layers: [] }), /list of layers/);
  assert.throws(() => checkLook({ layers: [{ layer: 'nothing' }] }), /unknown layer/);
  assert.throws(() => checkLook({ layers: [{ layer: 'dots', params: { wrong: 1 } }] }), /no setting/);
  assert.throws(() => checkLook({ layers: [{ layer: 'dots', tints: { ink: 'red' } }] }), /colour like/);
  assert.throws(() => checkLook({ layers: [{ layer: 'dots', where: 'constructor' }] }), /unknown place/);
  assert.ok(Object.hasOwn(PLACES, 'figure'));
});
