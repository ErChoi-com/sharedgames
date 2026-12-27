// Turns a character from the cast into a body: smooth, grown from simple shapes, posed drawing by drawing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAST } from './cast.js';
import { growHair } from './hair.js';
import { inkMaterial } from './print.js';
import { builtPerson, moveFace, partMaterial } from './people.js';
import { madeOf } from './shaders/layers-made.js';
import { surfaceNet } from './surface-net.js';

const RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const JOINT_NAMES = Object.keys(CAST.courier.joints);   // the same 16 for everyone
const CELL = 0.0144;

function smoothMin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

// Finds the few parts that can matter at a point. Space is cut into blocks, and each block remembers its own.
function partFinder(parts) {
  const BLOCK = 0.07;
  const REACH = BLOCK * Math.sqrt(3) / 2;   // block centre to corner
  const MARGIN = 0.16;                      // melting distance, plus the error of the stretched shapes
  const blocks = new Map();
  const near = (bx, by, bz) => {
    const all = parts.map(([, shape]) => shape((bx + 0.5) * BLOCK, (by + 0.5) * BLOCK, (bz + 0.5) * BLOCK));
    const closest = Math.min(...all);
    return closest > REACH + MARGIN ? [] : parts.filter((_, i) => all[i] < closest + 2 * REACH + MARGIN);
  };
  return (x, y, z) => {
    const bx = Math.floor(x / BLOCK), by = Math.floor(y / BLOCK), bz = Math.floor(z / BLOCK);
    const at = (bx + 64) * 16384 + (by + 64) * 128 + bz + 64;
    if (!blocks.has(at)) blocks.set(at, near(bx, by, bz));
    return blocks.get(at);
  };
}

// How far each point lies along its limb, in metres. Pen strokes of equal distance wrap around the limb.
// Arms rest straight out to the side, everything else upright.
function alongLimbs(positions, skinIndex, skinWeight) {
  const along = new Float32Array(skinIndex.length / 2);
  for (let i = 0; i < skinIndex.length / 4; i++) {
    let arm = 0;
    for (let k = 0; k < 4; k++) if (/^(arm|fore|hand)/.test(JOINT_NAMES[skinIndex[i * 4 + k]])) arm += skinWeight[i * 4 + k];
    along[i * 2] = arm * Math.abs(positions[i * 3]) + (1 - arm) * positions[i * 3 + 1];
    along[i * 2 + 1] = 1;
  }
  return along;
}

// A character's head, hands and feet can have a finer grid than the rest: pieces of their own that end inside a sleeve or collar.
function bodyGeometry({ parts, box, fine = [] }) {
  const own = new Set(fine.map(({ joint }) => joint));
  return mergeGeometries([
    pieceGeometry(parts.filter(([joint]) => !own.has(joint)), box, CELL),
    ...fine.map(({ joint, box: corners, cell }) => pieceGeometry(parts.filter(part => part[0] === joint), corners, cell)),
  ]);
}

function pieceGeometry(parts, box, cell) {
  const partsNear = partFinder(parts);
  const distance = (x, y, z) => {
    let d = 1;
    for (const [, shape, soft] of partsNear(x, y, z)) d = smoothMin(d, shape(x, y, z), soft);
    return d;
  };
  const { positions, indices } = surfaceNet(distance, ...box, cell);
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const e = 0.004;
  // The slope from four corners of a small cube: as good as six samples, and a third cheaper.
  const slope = (x, y, z, out) => {
    const a = distance(x + e, y + e, z + e), b = distance(x + e, y - e, z - e), c = distance(x - e, y + e, z - e), d = distance(x - e, y - e, z + e);
    return out.set(a + b - c - d, a - b + c - d, a - b - c + d).normalize();
  };
  const gradient = new THREE.Vector3(), closest = new Float64Array(JOINT_NAMES.length);
  const owners = new Map(parts.map(part => [part, JOINT_NAMES.indexOf(part[0])]));
  const joints = new Set(owners.values()), single = joints.size === 1 ? [...joints][0] : -1;   // a head follows only the head
  for (let i = 0; i < count; i++) {
    const [x, y, z] = positions.subarray(i * 3, i * 3 + 3);
    slope(x, y, z, gradient).toArray(normals, i * 3);

    // A point follows the joints whose parts are closest to it.
    if (single >= 0) { skinIndex[i * 4] = single; skinWeight[i * 4] = 1; continue; }
    closest.fill(1);
    for (const part of partsNear(x, y, z)) closest[owners.get(part)] = Math.min(closest[owners.get(part)], part[1](x, y, z));
    const top = [];
    closest.forEach((d, joint) => { if (d < 1) top.push([joint, (Math.max(d, 0) + 0.02) ** -4]); });
    top.sort((a, b) => b[1] - a[1]).splice(4);
    const total = top.reduce((sum, [, w]) => sum + w, 0);
    top.forEach(([joint, w], k) => { skinIndex[i * 4 + k] = joint; skinWeight[i * 4 + k] = w / total; });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('along', new THREE.BufferAttribute(alongLimbs(positions, skinIndex, skinWeight), 2));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

// Poses in degrees per joint [x, y, z]. `root` turns the whole body.
export const POSES = {
  stand: {
    root: [0, 0, 0], spine: [-3, 0, 0], chest: [2, 0, 0], head: [2, 0, 0],
    armL: [0, -10, -58], foreL: [0, -26, 0], armR: [0, 10, 58], foreR: [0, 26, 0],
    legL: [-4, 0, 7], shinL: [6, 0, 0], footL: [-2, 0, 0], legR: [2, 0, -7], shinR: [4, 0, 0], footR: [-6, 0, 0],
  },
  spread: {
    root: [62, 0, 8], spine: [-14, 0, 0], chest: [-14, 6, 0], head: [-34, 8, 0],
    armL: [0, 18, 22], foreL: [0, -28, 18], armR: [0, -10, -30], foreR: [0, 34, -8],
    legL: [22, 0, 24], shinL: [52, 0, 0], footL: [38, 0, 0], legR: [-34, 0, -20], shinR: [78, 0, 0], footR: [28, 0, 0],
  },
  dive: {
    root: [142, 18, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-40, -10, 0],
    armL: [0, 38, -58], foreL: [0, -14, 0], armR: [0, -38, 58], foreR: [0, 14, 0],
    legL: [10, 0, 5], shinL: [14, 0, 0], footL: [52, 0, 0], legR: [-22, 0, -5], shinR: [64, 0, 0], footR: [48, 0, 0],
  },
  tuck: {
    root: [18, -34, -16], spine: [24, 0, 0], chest: [16, 0, 0], head: [-26, 24, 0],
    armL: [0, -52, -34], foreL: [0, -62, 0], armR: [0, -22, -46], foreR: [0, 30, 0],
    legL: [-112, 0, 10], shinL: [112, 0, 0], footL: [18, 0, 0], legR: [-52, 0, -18], shinR: [104, 0, 0], footR: [34, 0, 0],
  },
  reach: {
    root: [34, 26, 12], spine: [-6, 12, 0], chest: [-8, 20, 0], head: [-26, -14, 0],
    armL: [0, -74, 14], foreL: [0, -10, 0], handL: [0, 0, 24], armR: [0, -44, 8], foreR: [0, 74, 0],
    legL: [34, 0, 8], shinL: [70, 0, 0], footL: [40, 0, 0], legR: [-78, 0, -10], shinR: [92, 0, 0], footR: [20, 0, 0],
  },
};

// Faces, as changes to each character's own: eyes [open, lower lid raised, look right, look up], brows [raised in metres,
// outer end up], mouth [open, smile, width]. Glowing or cut-out faces have none of these and stay as they are.
export const EXPRESSIONS = {
  calm: { eyes: [1, 0, 0, 0], brows: [0, 0], mouth: [0, 0, 1] },
  determined: { eyes: [0.78, 0.35, 0, 0], brows: [-0.006, 0.34], mouth: [0, -9, 0.95] },
  shout: { eyes: [0.92, 0.35, 0, 0], brows: [-0.004, 0.40], mouth: [2.1, -10, 1.0] },
  grin: { eyes: [0.86, 0.45, 0, 0], brows: [0.005, 0.05], mouth: [0.75, 14, 1.3] },
  worried: { eyes: [1.08, 0, 0, 0.05], brows: [0.007, -0.38], mouth: [0.25, -16, 0.85] },
  startled: { eyes: [1.25, -0.15, 0, 0], brows: [0.013, -0.05], mouth: [1.7, -6, 0.55] },
};

// Echoes are flat cut-outs of the body in one ink.
const ECHO = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  n = normalize(cameraPosition - vWorld);   // no folds, so only the outline is drawn
  color = uColor;
  glow = 1.0;
  id = 0.5;
}`;
const ECHO_COLORS = [new THREE.Color(1.0, 0.10, 0.42), new THREE.Color(0.05, 0.80, 0.95)];

// Everybody stands in their own way: a pose with nearly straight legs is only a cue to do so.
const QUIET = 25;   // degrees
const isQuiet = pose => ['root', 'legL', 'legR', 'shinL', 'shinR'].every(name => (pose[name] ?? []).every(angle => Math.abs(angle) <= QUIET));

// One body: a skeleton of its own around the shared mesh.
class Body {
  // pieces: [{ geometry, material, faces }], all moved by the same skeleton.
  constructor({ joints: rest, stand }, pieces) {
    this.stand = stand;
    this.joints = {};
    for (const [name, [parent, x, y, z]] of Object.entries(rest)) {
      const joint = this.joints[name] = new THREE.Bone();
      const from = parent ? rest[parent].slice(1) : [0, 0, 0];
      joint.position.set(x - from[0], y - from[1], z - from[2]);
      if (parent) this.joints[parent].add(joint);
    }
    this.pieces = pieces.map(({ geometry, material, faces }) => ({ mesh: new THREE.SkinnedMesh(geometry, material), faces }));
    this.mesh = this.pieces[0].mesh;
    this.mesh.add(this.joints.hips);
    this.mesh.updateMatrixWorld(true);
    const bones = new THREE.Skeleton(JOINT_NAMES.map(name => this.joints[name]));
    for (const { mesh } of this.pieces) {
      mesh.bind(bones, new THREE.Matrix4());
      mesh.frustumCulled = false;
      if (mesh !== this.mesh) this.mesh.add(mesh);
    }
  }

  pose(from, to, amount, sway) {
    const fromStand = this.stand && isQuiet(from), toStand = this.stand && isQuiet(to);
    if (fromStand) from = this.stand;
    if (toStand) to = this.stand;
    const still = (fromStand ? 1 - amount : 0) + (toStand ? amount : 0);   // feet that carry weight do not swing
    const a = new THREE.Quaternion(), b = new THREE.Quaternion(), euler = new THREE.Euler();
    const turn = (out, angles = [0, 0, 0]) => out.setFromEuler(euler.set(angles[0] * RAD, angles[1] * RAD, angles[2] * RAD));
    for (const name of ['root', ...JOINT_NAMES.slice(1)]) {
      const target = name === 'root' ? this.joints.hips : this.joints[name];
      turn(a, from[name]);
      turn(b, to[name]);
      target.quaternion.slerpQuaternions(a, b, amount);
      const planted = /^(root|leg|shin|foot)/.test(name) ? still : still * 0.8;
      const swing = (/^(arm|leg|shin)/.test(name) ? 6 : 2) * (1 - planted);
      const phase = sway + JOINT_NAMES.indexOf(name) * 1.7;
      target.quaternion.multiply(turn(a, [Math.sin(phase) * swing, 0, Math.cos(phase * 0.8) * swing * 0.6]));
    }
    this.mesh.updateMatrixWorld(true);
  }
}

// A flat band never shows less than this share of its width: edge-on it would shrink to a thread.
const LEAST_WIDTH = 0.5;
const RINGS = 16;
const SMOOTH = 0.3;   // people are painted in larger, calmer shapes than the city around them

// Cloth or hair in the wind. It is a formula of time, so any moment can be drawn on its own.
class Ribbon {
  constructor(spec) {
    this.spec = spec;
    const { sides, length } = spec;
    const geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(RINGS * sides * 3), 3));
    }
    // A ribbon has no rest pose, so its length and width coordinates stand in for vRest.
    const rest = new Float32Array(RINGS * sides * 3);
    const indices = [];
    const quads = sides === 2 ? 1 : sides;   // a flat band, or a tube all the way round
    for (let i = 0; i < RINGS; i++) for (let k = 0; k < sides; k++) {
      rest[(i * sides + k) * 3] = i / (RINGS - 1) * length;
      rest[(i * sides + k) * 3 + 1] = this.#around(k)[0];
      if (!i || k >= quads) continue;
      const a = (i - 1) * sides + k, b = (i - 1) * sides + (k + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
    // Pen strokes run across the ribbon and stay on the cloth.
    geometry.setAttribute('along', new THREE.BufferAttribute(new Float32Array(RINGS * sides * 2).map((_, i) => i % 2 ? 1 : rest[(i >> 1) * 3]), 2));
    geometry.setAttribute('rest', new THREE.BufferAttribute(rest, 3));
    geometry.setIndex(indices);
    const material = inkMaterial(spec.surface, { uRagged: { value: SMOOTH }, uMade: { value: madeOf(spec.made ?? 'cloth') } }, THREE.DoubleSide);
    material.vertexShader = material.vertexShader
      .replace('void main() {', 'in vec3 rest;\nvoid main() {')
      .replace('vRest = position', 'vRest = rest');
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  // Where point k of a ring lies: [across, out of the band], -1..1.
  #around(k) {
    const { sides } = this.spec;
    if (sides === 2) return [k * 2 - 1, 0];
    return [-Math.cos(k / sides * 2 * Math.PI), Math.sin(k / sides * 2 * Math.PI)];
  }

  draw(joints, time, wind, eye) {
    const { joint, at, away, awayOf, pull, length, width, depth, belly, taper, sides, drift, wave, phase, turns, follow } = this.spec;
    const start = joints[joint].localToWorld(new THREE.Vector3(...at));
    const off = new THREE.Vector3(...away).transformDirection(joints[awayOf].matrixWorld);
    const toWind = new THREE.Quaternion().setFromUnitVectors(UP, wind);
    const bodySide = new THREE.Vector3(1, 0, 0).transformDirection(joints[joint].matrixWorld);
    const { position, normal } = this.mesh.geometry.attributes;
    const point = i => {
      const t = i / (RINGS - 1);
      const swing = t * 9 - time * 9 + phase;
      return new THREE.Vector3(Math.sin(swing) * 0.16 * wave * t + drift * t * t, t * length * 0.9, Math.cos(swing * 0.8) * 0.13 * wave * t)
        .applyQuaternion(toWind).add(start).addScaledVector(off, pull * (1 - Math.exp(-5 * t)));
    };
    const vertex = new THREE.Vector3();
    for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1);
      const center = point(i);
      const along = point(i + 0.5).sub(point(i - 0.5)).normalize();
      const twist = t * turns + Math.sin(time * 5 - t * 5 + phase) * 0.5 * Math.min(1, turns);
      const across = new THREE.Vector3(Math.cos(twist), 0, Math.sin(twist)).applyQuaternion(toWind);
      if (follow) across.copy(bodySide).addScaledVector(along, -bodySide.dot(along)).normalize().applyAxisAngle(along, twist);
      if (eye && sides === 2) {
        const facing = new THREE.Vector3().subVectors(eye, center).cross(along).normalize(), seen = across.dot(facing);
        if (Math.abs(seen) < LEAST_WIDTH) across.addScaledVector(facing, (seen < 0 ? -1 : 1) * LEAST_WIDTH - seen).normalize();
      }
      const face = new THREE.Vector3().crossVectors(across, along).normalize();
      const grow = belly * Math.sin(Math.PI * Math.sqrt(t));
      const close = taper ? Math.sqrt(1 - t ** taper) : 1;
      const halfWidth = (width[0] + (width[1] - width[0]) * t + grow) * close, halfDepth = (depth[0] + (depth[1] - depth[0]) * t + grow) * close;
      for (let k = 0; k < sides; k++) {
        const [a, b] = this.#around(k);
        vertex.copy(center).addScaledVector(across, a * halfWidth).addScaledVector(face, b * halfDepth);
        position.setXYZ(i * sides + k, vertex.x, vertex.y, vertex.z);
        if (sides === 2) vertex.copy(face);
        else vertex.copy(across).multiplyScalar(a * halfDepth).addScaledVector(face, b * halfWidth).normalize();
        normal.setXYZ(i * sides + k, vertex.x, vertex.y, vertex.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
}

// Single hairs on the head: a mesh of their own that hangs on the head's joint.
const HAIRS = /* glsl */`
in float vTint;
void surface(inout vec3 color, inout float glow, inout float id) {
  color = mix(uHair, uLight, step(0.80, vTint) * 0.75) * mix(0.78, 1.18, fract(vTint * 7.0));
  id = 0.60; head = 1.0; gloss = 0.0; brushSize = 0.07;
}`;
function hairMesh({ locks, color, light, ...style }, [, ...headAt]) {
  const { positions, normals, tints, indices } = growHair(locks, style), geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tints, 1));
  geometry.setIndex(indices);
  const material = inkMaterial(HAIRS, {
    uHair: { value: new THREE.Color(...color) }, uLight: { value: new THREE.Color(...light) },
    uRagged: { value: SMOOTH }, uOwnShadow: { value: 1.3 }, uMade: { value: madeOf('hair') },
  }, THREE.DoubleSide);
  material.vertexShader = material.vertexShader.replace('void main() {', 'in float tint;\nout float vTint;\nvoid main() {\n  vTint = tint;');
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...headAt.map(x => -x));   // hairs are measured on the standing body, like its skin
  mesh.frustumCulled = false;
  return mesh;
}

export class Figure {
  /** `character` is an entry of CAST. Building the body takes up to a second, so keep a figure you will show again. */
  constructor(character = CAST.courier) {
    this.group = new THREE.Group();
    const built = builtPerson(character.model);   // made in Blender, when its file was loaded; otherwise sculpted here
    if (built) character = { ...character, joints: built.joints, strands: null };
    this.sole = built?.sole ?? character.sole ?? 0.10;
    this.face = { uRagged: { value: SMOOTH }, uMade: { value: madeOf('cloth') }, uOwnShadow: { value: 1.3 }, uEyes: { value: new THREE.Vector4() }, uBrows: { value: new THREE.Vector2() }, uMouth: { value: new THREE.Vector3() } };
    const pieces = built?.parts.map(part => ({ ...part, material: partMaterial(part, this.face) }))
      ?? [{ geometry: bodyGeometry(character), material: inkMaterial(character.clothes, this.face) }];
    this.body = new Body(character, pieces);
    this.express('calm');
    this.joints = this.body.joints;
    this.echoes = ECHO_COLORS.map(color => {
      const material = inkMaterial(ECHO, { uColor: { value: color } });
      return new Body(character, pieces.map(piece => ({ ...piece, material })));
    });
    this.hairs = character.strands ? hairMesh(character.strands, character.joints.head) : null;
    if (this.hairs) { this.hairs.renderOrder = 2; this.joints.head.add(this.hairs); }
    this.ribbons = (character.ribbons ?? []).map(spec => new Ribbon(spec));
    // Echoes go over the city and under the body and its ribbons, whatever is nearer.
    for (const { mesh } of [...this.body.pieces, ...this.ribbons]) mesh.renderOrder = 2;
    for (const { mesh } of this.echoes.flatMap(echo => echo.pieces)) {
      mesh.renderOrder = 1;
      mesh.material.depthWrite = false;
    }
    this.group.add(...[this.body, ...this.echoes, ...this.ribbons].map(({ mesh }) => mesh));
  }

  /**
   * Moves the body part of the way (0..1) from one pose to another. `sway` is a phase that keeps limbs alive.
   * `echoes` lists earlier amounts of the same move: sharp repeats left behind, where a camera would show blur.
   */
  pose(from, to, amount, sway, echoes = []) {
    this.body.pose(from, to, amount, sway);
    this.echoes.forEach((echo, i) => {
      echo.mesh.visible = i < echoes.length;
      if (!echo.mesh.visible) return;
      echo.mesh.position.y = 0.16 * (i + 1);
      echo.pose(from, to, echoes[i], sway);
    });
  }

  /** Changes the face at once, like a new drawing. `blink` 0..1 closes the eyes; `look` [right, up] moves them, about -0.4..0.4. */
  express(name, { blink = 0, look = [0, 0] } = {}) {
    const expression = EXPRESSIONS[name];
    if (!expression) throw new Error(`unknown expression: ${name}`);
    const [open, raised, right, up] = expression.eyes;
    this.face.uEyes.value.set(open * (1 - blink), raised, right + look[0], up + look[1]);
    this.face.uBrows.value.set(...expression.brows);
    this.face.uMouth.value.set(...expression.mouth);
    moveFace(this.body.pieces, name, blink);
  }

  /** World position of a joint, for aiming a camera. */
  locate(joint, out) {
    return this.joints[joint].getWorldPosition(out);
  }

  /** World rotation of a joint, for a camera that turns along with it. */
  turnOf(joint, out) {
    return this.joints[joint].getWorldQuaternion(out);
  }

  /** Lays the scarf, coat tails or hair along the wind (a unit vector; up, because the figure falls). Call after `pose`. `eye` is where the camera stands. */
  drawScarf(time, wind = UP, eye) {
    for (const ribbon of this.ribbons) {
      ribbon.draw(this.joints, time, wind, eye);
      // Ribbons are laid out in the world, so undo wherever the figure itself was moved to.
      ribbon.mesh.matrixAutoUpdate = false;
      ribbon.mesh.matrix.copy(this.group.matrixWorld).invert();
      ribbon.mesh.matrixWorldNeedsUpdate = true;
    }
  }
}
