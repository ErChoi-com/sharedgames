import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STREET, cityPlan } from '../src/city.js';
import { PATTERN_LOOP, SHARED_UNIFORMS } from '../src/shaders/surfaces-base.js';
import { SURFACES, setSurfaceTime, surfaceMaterial } from '../src/shaders/surfaces.js';

const entries = Object.entries(SURFACES);

test('every surface is described and uses each of its uniforms', () => {
  for (const [name, { about, uniforms, glsl }] of entries) {
    assert.ok(about.length > 20, name);
    assert.match(glsl, /void surface\(inout vec3 color, inout float glow, inout float id\)/, name);
    for (const [key, value] of Object.entries(uniforms)) {
      assert.ok(typeof value === 'number' || value.isColor || value.isVector3, `${name}.${key}`);
      assert.match(glsl, new RegExp(`\\b${key}\\b`), `${name}.${key} is not used`);
    }
  }
});

test('shaders use only uniforms that are declared', () => {
  for (const [name, { uniforms, glsl }] of entries) {
    const used = new Set(glsl.replace(/\/\/.*$/gm, '').match(/\bu[A-Z]\w*/g));
    for (const key of used) assert.ok(key in uniforms || key in SHARED_UNIFORMS || key === 'uTime', `${name} uses ${key}`);
  }
});

test('no smoothstep has swapped edges, which GLSL leaves undefined', () => {
  for (const [name, { glsl }] of entries) {
    for (const [call, low, high] of glsl.matchAll(/smoothstep\((-?[\d.]+), (-?[\d.]+),/g)) assert.ok(Number(low) < Number(high), `${name}: ${call}`);
  }
});

test('materials keep their own colours, share given uniforms and refuse unknown names', () => {
  const rise = { value: 5 };
  const a = surfaceMaterial('brick', { uRise: rise, uBrick: new THREE.Color(1, 0, 0) });
  const b = surfaceMaterial('brick');
  assert.equal(a.uniforms.uRise, rise);
  assert.equal(a.uniforms.uBrick.value.r, 1);
  assert.notEqual(b.uniforms.uMortar.value, a.uniforms.uMortar.value);
  assert.notEqual(b.uniforms.uBrick.value, SURFACES.brick.uniforms.uBrick);
  setSurfaceTime(3);
  assert.equal(b.uniforms.uTime.value, 3);
  assert.throws(() => surfaceMaterial('cheese'), /unknown surface/);
  assert.throws(() => surfaceMaterial('brick', { uBrik: 1 }), /no uniform uBrik/);
});

test('pattern rows on moving walls fit the loop, so nothing jumps when it starts again', () => {
  const STOREY = 4, STOREYS_PER_CORNICE = 5, STONE_ROW = 0.5, BRICK_ROW = 0.125;
  for (const size of [STOREY * STOREYS_PER_CORNICE, STONE_ROW * 2, BRICK_ROW * 2]) assert.equal(PATTERN_LOOP % size, 0);
});

test('every tower and shed stands on the street, and towers differ', () => {
  const { towers, sheds } = cityPlan();
  for (const { at, size } of [...towers, ...sheds]) assert.ok(Math.abs(at[1] - size[1] / 2 - STREET) < 1e-9);
  assert.equal(new Set(towers.map(tower => tower.kind)).size, 4);
  assert.deepEqual(cityPlan(), cityPlan());
});

test('signs can be told apart by their place', () => {
  const places = cityPlan().signs.map(({ at: [x, , z] }) => { assert.ok(Number.isInteger(x * 2) && Number.isInteger(z * 2)); return `${x} ${z}`; });
  assert.ok(new Set(places).size > places.length * 0.9);
});
