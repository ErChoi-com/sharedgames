// The people built in tools3d/people must fit the skeleton and stay small enough to load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CAST } from '../src/cast.js';
import { Figure, POSES } from '../src/figure.js';
import { addPerson } from '../src/people.js';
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
    for (const { name, extras } of model.meshes) assert.ok(MATERIALS.includes(extras.made), `${name}: ${extras.made}`);
    const triangles = model.meshes.reduce((sum, { primitives: [part] }) => sum + model.accessors[part.indices].count / 3, 0);
    assert.ok(triangles < 260000, `${triangles} triangles`);
    assert.ok(bytes.length < 8e6, `${bytes.length} bytes`);
  });
}

// Hands that hold something need nothing else to do.
const HOLDS = { mechanic: 'handR', lamplighter: 'handL', billposter: 'handR' };
const ARMS = /^(arm|fore|hand)/;
const NEAR = 0.02;       // points lie about a centimetre apart, so hands that touch can still measure this much

/** Points of a posed figure in the world, in two heaps: those of one hand, and those of everything that is not an arm. */
function pointsOf(figure, hand) {
  const names = JOINT_ORDER(figure), hands = [], body = [], point = new THREE.Vector3();
  for (const { mesh } of figure.body.pieces) {
    const { position, skinIndex } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const joint = names[skinIndex.getX(i)];
      const heap = joint === hand && mesh.geometry === figure.skin ? hands : ARMS.test(joint) || joint === 'head' ? null : body;
      if (heap) heap.push(mesh.applyBoneTransform(i, point.fromBufferAttribute(position, i)).toArray());
    }
  }
  return { hands, body };
}
const JOINT_ORDER = figure => figure.body.mesh.skeleton.bones.map(bone => Object.keys(figure.joints).find(name => figure.joints[name] === bone));

test('at ease every hand touches the body or holds a thing', async () => {
  for (const [key, character] of Object.entries(CAST).filter(([, { model }]) => model)) {
    const bytes = readFileSync(new URL(`${character.model}.glb`, FOLDER));
    const file = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
    file.scene.traverse(node => { if (node.name === 'skin') file.skin = node.geometry; });
    addPerson(character.model, file);
    const figure = new Figure(character);
    figure.skin = file.skin;
    figure.pose(POSES.stand, POSES.stand, 1, 0.4);
    figure.group.updateMatrixWorld(true);
    for (const hand of ['handL', 'handR'].filter(name => name !== HOLDS[key])) {
      const { hands, body } = pointsOf(figure, hand);
      assert.ok(hands.length > 100, `${key}: ${hand} has no skin`);
      let gap = Infinity;
      for (const [x, y, z] of hands) for (const [a, b, c] of body) gap = Math.min(gap, (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2);
      assert.ok(Math.sqrt(gap) < NEAR, `${key}: ${hand} hovers ${Math.sqrt(gap).toFixed(3)} m away`);
    }
  }
});
