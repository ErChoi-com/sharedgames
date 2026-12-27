// People as built in Blender (tools3d/people): bodies, simulated clothes and hair, with a skeleton and faces that move.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { inkMaterial } from './print.js';
import { madeOf } from './shaders/layers-made.js';

// Vite fills in the list; plain Node, which runs the tests, has none.
const FILES = import.meta.env ? import.meta.glob('../assets/models/people/*.glb', { query: '?url', import: 'default', eager: true }) : {};
const loaded = new Map();

/** Loads built people, so that builtPerson can hand them out at once. Names without a file are skipped. */
export async function loadPeople(names) {
  const loader = new GLTFLoader();
  await Promise.all([...new Set(names)].map(async name => {
    const url = FILES[`../assets/models/people/${name}.glb`];
    if (url && !loaded.has(name)) addPerson(name, await loader.loadAsync(url));
  }));
}

/** Takes in a person whose file was read some other way. */
export const addPerson = (name, file) => loaded.set(name, readPerson(file));

/** { joints, sole, parts } of a loaded person, or undefined. */
export const builtPerson = name => loaded.get(name);

function readPerson({ scene }) {
  const joints = {}, parts = [];
  scene.updateMatrixWorld(true);
  scene.traverse(node => {
    if (node.isBone) joints[node.name] = [node.parent.isBone ? node.parent.name : null, ...node.getWorldPosition(new THREE.Vector3())];
    if (node.isSkinnedMesh) parts.push({ name: node.name, geometry: node.geometry, look: node.userData, faces: node.morphTargetDictionary });
  });
  for (const { geometry } of parts) {
    geometry.setAttribute('paint', geometry.getAttribute('color'));
    geometry.deleteAttribute('color');
  }
  return { joints, sole: scene.userData.sole, parts };
}

const SURFACE = /* glsl */`
in vec3 vPaint;
void surface(inout vec3 color, inout float glow, inout float id) {
  color = vPaint; glow = uShine; id = uNumber; head = uHead; helped = uHelped; gloss = uGloss;
  brushAt = vRest; brushSize = 0.09;
  if (uIris.w > 0.0) {
    // An eye: a dark ring, the iris lighter below, the pupil and one white spark. uEyes.zw turn it.
    vec3 d = normalize(vRest - uEyeAt.xyz);
    vec2 to = d.xy - uEyes.zw * 0.55 * vec2(1.0, 0.8);
    float r = d.z > 0.0 ? length(to) : 2.0;
    color = mix(vec3(0.70, 0.72, 0.80), vec3(0.98, 0.97, 0.95), smoothstep(0.30, -0.05, d.y));
    if (r < 0.58) color = uIris.rgb * 0.22;
    if (r < 0.51) color = uIris.rgb * mix(1.35, 0.55, smoothstep(-0.30, 0.25, to.y));
    if (r < 0.25) color = vec3(0.03, 0.02, 0.05);
    if (length(to - vec2(-0.16, 0.18)) < 0.10) { color = vec3(1.0); glow = 0.6; }
  }
}`;

/** The material of one part. `face` holds uniforms all parts share. */
export function partMaterial({ look, geometry }, face) {
  const eye = look.eye, iris = new THREE.Color(eye?.iris ?? '#000000');
  const material = inkMaterial(SURFACE, {
    uRagged: { value: 0.3 }, uOwnShadow: { value: look.head ? 1.3 : 0.05 }, uMade: { value: madeOf(look.made) }, uNumber: { value: look.id }, uHead: { value: look.head ?? 0 },
    uHelped: { value: look.helped ?? 0 }, uGloss: { value: look.made === 'leather' ? 0.35 : 0.04 }, uEyes: face.uEyes,
    uShine: { value: look.glow ?? 0 },
    uEyeAt: { value: new THREE.Vector3(...(eye?.at ?? [0, 0, 0])) }, uIris: { value: new THREE.Vector4(iris.r, iris.g, iris.b, eye ? 1 : 0) },
  }, THREE.DoubleSide);
  material.vertexShader = material.vertexShader.replace('void main() {', 'in vec4 paint;\nout vec3 vPaint;\nvoid main() {\n  vPaint = paint.rgb;').replace('vCorner = corner', 'vCorner = 1.0 - paint.a');
  return material;
}

// Which built faces, and how much of each, make an expression of the page.
const FACES = { calm: { grin: 0.3, blink: 0.14 }, determined: { determined: 1 }, shout: { shout: 1 }, grin: { grin: 1 }, worried: { worried: 1 }, startled: { startled: 1 } };

/** Moves the faces of a person's meshes. */
export function moveFace(meshes, name, blink) {
  const mix = { ...FACES[name] };
  mix.blink = Math.max(mix.blink ?? 0, blink);
  for (const { mesh, faces } of meshes) {
    if (!faces) continue;
    for (const [face, index] of Object.entries(faces)) mesh.morphTargetInfluences[index] = mix[face] ?? 0;
  }
}
