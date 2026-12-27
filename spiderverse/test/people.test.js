// The people built in tools3d/people must fit the skeleton and stay small enough to load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CAST } from '../src/cast.js';
import { MATERIALS } from '../src/shaders/layers-made.js';

const FOLDER = new URL('../assets/models/people/', import.meta.url);
const JOINTS = ['hips', 'spine', 'chest', 'head', ...['L', 'R'].flatMap(s => ['arm', 'fore', 'hand', 'leg', 'shin', 'foot'].map(j => j + s))];
const FACES = ['determined', 'shout', 'grin', 'worried', 'startled', 'blink'];

for (const file of readdirSync(FOLDER)) {
  const bytes = readFileSync(new URL(file, FOLDER));
  const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));

  test(`${file} belongs to someone in the cast`, () => {
    assert.ok(Object.values(CAST).some(person => `${person.model}.glb` === file));
  });

  test(`${file} has every joint and a face that can move`, () => {
    const names = model.nodes.map(node => node.name);
    for (const joint of JOINTS) assert.ok(names.includes(joint), joint);
    assert.deepEqual(model.meshes.find(mesh => mesh.name === 'skin').extras.targetNames, FACES);
  });

  test(`${file} is made of known materials and is not too heavy`, () => {
    const names = Object.keys(MATERIALS).length ? MATERIALS : [];
    for (const { name, extras } of model.meshes) assert.ok(JSON.stringify(names).includes(`"${extras.made}"`), `${name}: ${extras.made}`);
    const triangles = model.meshes.reduce((sum, { primitives: [part] }) => sum + model.accessors[part.indices].count / 3, 0);
    assert.ok(triangles < 260000, `${triangles} triangles`);
    assert.ok(bytes.length < 8e6, `${bytes.length} bytes`);
  });
}
