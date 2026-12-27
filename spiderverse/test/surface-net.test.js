import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceNet } from '../src/surface-net.js';

const sphere = (x, y, z) => Math.hypot(x, y, z) - 1;
const mesh = surfaceNet(sphere, [-1.3, -1.3, -1.3], [1.3, 1.3, 1.3], 0.1);
const point = i => Array.from(mesh.positions.subarray(i * 3, i * 3 + 3));

test('vertices lie on the surface', () => {
  for (let i = 0; i < mesh.positions.length / 3; i++) assert.ok(Math.abs(sphere(...point(i))) < 0.02);
});

test('the mesh is closed: every edge is used once in each direction', () => {
  const edges = new Set();
  for (let i = 0; i < mesh.indices.length; i += 3) for (let k = 0; k < 3; k++) {
    const edge = `${mesh.indices[i + k]}>${mesh.indices[i + (k + 1) % 3]}`;
    assert.ok(!edges.has(edge));
    edges.add(edge);
  }
  for (const edge of edges) assert.ok(edges.has(edge.split('>').reverse().join('>')));
});

test('triangles face outward and enclose the volume of the sphere', () => {
  let volume = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => point(mesh.indices[i + k]));
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  assert.ok(Math.abs(volume - 4 / 3 * Math.PI) < 0.1, `volume ${volume}`);
});
