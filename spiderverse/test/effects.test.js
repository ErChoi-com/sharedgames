import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commonShader } from '../src/shaders/common.js';
import { effectTools } from '../src/shaders/effects-tools.js';
import { EFFECTS, effectNames, effectShader } from '../src/shaders/effects.js';

const definitions = source => [...source.matchAll(/^(?:float|int|bool|void|vec[234]|Drawn) (\w+)\s*\([^)]*\)\s*\{/gm)].map(m => m[1]);

test('each effect has a life, one entry function, and helpers under its own name', () => {
  assert.ok(effectNames.length >= 30);
  for (const name of effectNames) {
    const { loop, seconds, glsl } = EFFECTS[name];
    assert.equal(typeof loop, 'boolean', name);
    assert.ok(seconds > 0 && seconds < 5, name);
    assert.equal(glsl.split(`Drawn fx_${name}(vec2 p, float age, float drawing, float seed) {`).length, 2, `${name}: entry function`);
    const helpers = definitions(glsl).filter(f => f !== `fx_${name}`);
    assert.deepEqual(helpers.filter(f => !f.startsWith(`${name}_`)), [], name);
  }
});

test('the dispatcher reaches every effect under its number', () => {
  effectNames.forEach((name, i) => assert.ok(effectShader.includes(`case ${i}: return fx_${name}(p, age, drawing, seed);`), name));
});

test('no function is defined twice, here or in the common shader', () => {
  const all = [...definitions(commonShader), ...definitions(effectShader)];
  assert.deepEqual(all.filter((f, i) => all.indexOf(f) !== i), []);
});

test('every shared drawing tool is used by an effect or by another tool', () => {
  const uses = name => effectShader.match(new RegExp(`\\b${name}\\(`, 'g')).length;
  assert.deepEqual(definitions(effectTools).filter(name => uses(name) < 2), []);
});

test('no smoothstep or falling has swapped literal edges', () => {
  const calls = [...effectShader.matchAll(/(?:smoothstep|falling)\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)];
  assert.ok(calls.length > 0);
  for (const [call, low, high] of calls) assert.ok(Number(low) < Number(high), call);
});

test('loops are short with fixed bounds, and nothing reads a texture or a derivative', () => {
  const loops = [...effectShader.matchAll(/for \(([^)]*)\)/g)].map(m => m[1]);
  for (const head of loops) {
    const parts = head.match(/^int \w+ = (-?\d+); \w+ (<=?) (\d+); \w+\+\+$/);
    assert.ok(parts, head);
    assert.ok(Number(parts[3]) - Number(parts[1]) <= 16, head);
  }
  assert.doesNotMatch(effectShader, /\b(texture|texelFetch|dFdx|dFdy|fwidth|discard|uniform)\b/);
});
