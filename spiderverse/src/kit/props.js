// The city kit: original street and rooftop props as plain geometry, one mesh per ink.
// Metres, y up, standing on y = 0, front facing +z. No drawing here, so it also runs in Node for the export.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { INKS } from './inks.js';

// Collects shapes by ink.
class Builder {
  constructor() {
    this.parts = new Map();
  }

  add(ink, geometry, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
    if (!INKS[ink]) throw new Error(`unknown ink: ${ink}`);
    const placed = geometry.index ? geometry.toNonIndexed() : geometry;
    placed.deleteAttribute('uv');
    placed.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    if (!this.parts.has(ink)) this.parts.set(ink, []);
    this.parts.get(ink).push(placed);
    return this;
  }

  box(ink, size, at, turn) { return this.add(ink, new THREE.BoxGeometry(...size), at, turn); }
  tube(ink, top, bottom, height, at, turn, sides = 14) {
    return this.add(ink, new THREE.CylinderGeometry(top, bottom, height, sides), at, turn);
  }
  ball(ink, radius, at) { return this.add(ink, new THREE.SphereGeometry(radius, 18, 12), at); }

  /** A flat outline [[x, y], ...] given thickness along z, centred on z = 0. */
  slab(ink, outline, depth, at, turn, holes = []) {
    const shape = new THREE.Shape(outline.map(p => new THREE.Vector2(...p)));
    shape.holes = holes.map(hole => new THREE.Path(hole.map(p => new THREE.Vector2(...p))));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.translate(0, 0, -depth / 2);
    return this.add(ink, geometry, at, turn);
  }

  /** A straight rod between two points. */
  rod(ink, radius, from, to) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const geometry = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 8);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    return this.add(ink, geometry, a.add(b).multiplyScalar(0.5).toArray());
  }

  finish() {
    return [...this.parts].map(([ink, geometries]) => ({ ink, geometry: mergeGeometries(geometries) }));
  }
}

const HALF = Math.PI / 2;
const sides = [-1, 1];

function taxi(b) {
  const body = [[-2.3, 0.42], [-2.35, 0.95], [-1.55, 1.05], [-0.95, 1.62], [0.75, 1.62], [1.35, 1.06], [2.2, 0.92], [2.32, 0.42]];
  b.slab('yellow', body, 1.76, [0, 0, 0], [0, -HALF, 0]);
  for (const s of sides) {
    b.slab('glass', [[-0.86, 1.08], [-0.78, 1.52], [-0.12, 1.52], [-0.12, 1.08]], 0.03, [s * 0.885, 0, 0], [0, -HALF, 0]);
    b.slab('glass', [[0.0, 1.08], [0.0, 1.52], [0.64, 1.52], [1.12, 1.08]], 0.03, [s * 0.885, 0, 0], [0, -HALF, 0]);
    // A checker belt, the classic cab stripe.
    for (let i = 0; i < 14; i++) b.box(i % 2 ? 'black' : 'paper', [0.03, 0.13, 0.22], [s * 0.89, 0.84, -1.43 + i * 0.22]);
    b.box('lampYellow', [0.36, 0.16, 0.06], [s * 0.62, 0.74, 2.27]);
    b.box('lampRed', [0.36, 0.14, 0.06], [s * 0.62, 0.80, -2.33]);
    for (const z of [-1.42, 1.42]) {
      b.tube('black', 0.36, 0.36, 0.24, [s * 0.82, 0.36, z], [0, 0, HALF], 20);
      b.tube('steel', 0.19, 0.19, 0.26, [s * 0.83, 0.36, z], [0, 0, HALF], 12);
    }
  }
  b.box('black', [1.0, 0.2, 0.08], [0, 0.72, 2.27]);
  for (const z of sides) b.box('steel', [1.84, 0.16, 0.16], [0, 0.45, z * 2.34]);
  b.box('black', [0.8, 0.05, 0.34], [0, 1.64, -0.1]).box('lampYellow', [0.68, 0.2, 0.24], [0, 1.76, -0.1]);
}

function waterTower(b) {
  for (const x of sides) for (const z of sides) {
    b.rod('black', 0.09, [x * 1.35, 0, z * 1.35], [x * 1.05, 3, z * 1.05]);
    b.rod('black', 0.04, [x * 1.35, 0.3, z * 1.35], [-x * 1.1, 2.7, z * 1.08]);
    b.rod('black', 0.04, [x * 1.35, 0.3, z * 1.35], [x * 1.08, 2.7, -z * 1.1]);
  }
  b.box('black', [2.9, 0.16, 2.9], [0, 3.05, 0]);
  const planks = 22;
  for (let i = 0; i < planks; i++) {
    const a = i / planks * Math.PI * 2;
    b.box(i % 4 === 1 ? 'rust' : 'wood', [0.42, 2.6, 0.12], [Math.sin(a) * 1.4, 4.43, Math.cos(a) * 1.4], [0, a, 0]);
  }
  for (const y of [3.5, 4.4, 5.3]) b.tube('black', 1.5, 1.5, 0.09, [0, y, 0], [0, 0, 0], 28);
  b.tube('plum', 0.05, 1.75, 1.15, [0, 6.3, 0], [0, 0, 0], 22).ball('pink', 0.12, [0, 6.92, 0]);
  for (const x of sides) b.rod('steel', 0.03, [x * 0.2, 0, 1.75], [x * 0.2, 5.6, 1.62]);
  for (let y = 0.3; y < 5.5; y += 0.35) b.rod('steel', 0.022, [-0.2, y, 1.75 - y * 0.023], [0.2, y, 1.75 - y * 0.023]);
}

function streetLamp(b) {
  b.tube('black', 0.16, 0.24, 0.5, [0, 0.25, 0]).tube('navy', 0.07, 0.10, 5.0, [0, 2.9, 0]);
  b.tube('pink', 0.115, 0.115, 0.16, [0, 1.2, 0]);
  const arm = [[0, 5.3], [0.12, 5.75], [0.5, 6.02], [1.1, 6.08], [1.7, 6.0]];
  for (let i = 1; i < arm.length; i++) b.rod('navy', 0.06, [0, arm[i - 1][1], arm[i - 1][0]], [0, arm[i][1], arm[i][0]]);
  b.tube('black', 0.12, 0.42, 0.26, [0, 5.92, 1.75], [0, 0, 0], 18).ball('lampYellow', 0.26, [0, 5.76, 1.75]);
}

function trafficLight(b) {
  b.tube('black', 0.16, 0.22, 0.4, [0, 0.2, 0]).tube('navy', 0.07, 0.08, 4.2, [0, 2.2, 0]);
  b.box('yellow', [0.52, 1.42, 0.4], [0, 3.7, 0.28]);
  [['lampRed', 4.14], ['lampYellow', 3.7], ['lampGreen', 3.26]].forEach(([ink, y]) => {
    b.tube(ink, 0.15, 0.15, 0.06, [0, y, 0.5], [HALF, 0, 0], 18);
    b.box('black', [0.38, 0.04, 0.24], [0, y + 0.18, 0.58]);
  });
  b.box('black', [0.62, 0.62, 0.1], [0.42, 2.5, 0.1]).box('lampCyan', [0.12, 0.34, 0.06], [0.42, 2.47, 0.16]);
  b.ball('lampCyan', 0.07, [0.42, 2.7, 0.14]);
}

function hydrant(b) {
  b.tube('pink', 0.24, 0.26, 0.12, [0, 0.06, 0]).tube('pink', 0.16, 0.18, 0.56, [0, 0.38, 0]);
  b.tube('yellow', 0.21, 0.21, 0.07, [0, 0.66, 0]).ball('pink', 0.17, [0, 0.70, 0]).tube('yellow', 0.05, 0.06, 0.1, [0, 0.9, 0], [0, 0, 0], 6);
  for (const s of sides) b.tube('yellow', 0.08, 0.08, 0.12, [s * 0.21, 0.48, 0], [0, 0, HALF], 8);
  b.tube('yellow', 0.11, 0.11, 0.12, [0, 0.42, 0.2], [HALF, 0, 0], 8).tube('black', 0.05, 0.05, 0.02, [0, 0.42, 0.27], [HALF, 0, 0], 5);
}

function fireEscape(b) {
  const width = 3.4, depth = 1.1, storey = 3;
  for (let floor = 0; floor < 3; floor++) {
    const y = 1.2 + floor * storey;
    for (let i = 0; i <= 6; i++) b.box('black', [width, 0.05, 0.09], [0, y, 0.08 + i * (depth / 6.6)]);
    for (const x of sides) b.box('rust', [0.07, 0.12, depth], [x * width / 2, y, depth / 2]);
    for (const h of [0.5, 1.0]) {
      b.rod('rust', 0.03, [-width / 2, y + h, depth], [width / 2, y + h, depth]);
      for (const x of sides) b.rod('rust', 0.03, [x * width / 2, y + h, 0], [x * width / 2, y + h, depth]);
    }
    for (let i = 0; i <= 10; i++) b.rod('rust', 0.018, [-width / 2 + i * width / 10, y, depth], [-width / 2 + i * width / 10, y + 1, depth]);
    if (floor === 2) continue;
    // The stair to the next floor, turning at each landing.
    const s = floor % 2 ? -1 : 1;
    for (const z of [0.3, 0.8]) b.rod('black', 0.035, [-s * 1.3, y, z], [s * 1.1, y + storey, z]);
    for (let i = 1; i < 10; i++) b.box('rust', [0.24, 0.04, 0.5], [s * (-1.3 + i * 0.24), y + i * storey / 10, 0.55]);
  }
  for (const z of [0.42, 0.72]) b.rod('steel', 0.025, [1.3, 0, z], [1.3, 1.9, z]);
  for (let y = 0.2; y < 1.2; y += 0.28) b.rod('steel', 0.02, [1.3, y, 0.42], [1.3, y, 0.72]);
}

function arrowSign(b) {
  b.box('black', [0.24, 0.3, 0.5], [0, 2.6, -0.4]).rod('black', 0.06, [0, 0, -0.4], [0, 6.2, -0.4]);
  const arrow = [[-0.75, 6.4], [0.75, 6.4], [0.75, 2.6], [1.45, 2.6], [0, 0.9], [-1.45, 2.6], [-0.75, 2.6]];
  b.slab('pink', arrow, 0.34);
  b.slab('lampYellow', arrow.map(([x, y]) => [x * 0.86, (y - 3.6) * 0.92 + 3.65]), 0.06, [0, 0, 0.19], [0, 0, 0],
    [arrow.map(([x, y]) => [x * 0.72, (y - 3.6) * 0.85 + 3.66]).reverse()]);
  // Bulbs run down to the point.
  for (let i = 0; i < 6; i++) b.ball(i % 2 ? 'lampCyan' : 'paper', 0.17, [0, 5.75 - i * 0.62, 0.22]);
}

function dinerSign(b) {
  for (const x of sides) b.rod('navy', 0.08, [x * 1.5, 0, 0], [x * 1.5, 2.2, 0]);
  b.box('navy', [4.2, 1.7, 0.4], [0, 3, 0]);
  for (const y of sides) b.box('lampPink', [4.0, 0.07, 0.08], [0, 3 + y * 0.74, 0.22]);
  for (const x of sides) b.box('lampPink', [0.07, 1.5, 0.08], [x * 1.97, 3, 0.22]);
  // A cup with three curls of steam reads in any language.
  b.slab('lampCyan', [[-0.62, 3.05], [0.42, 3.05], [0.28, 2.48], [-0.48, 2.48]], 0.08, [0, 0, 0.24]);
  b.add('lampCyan', new THREE.TorusGeometry(0.17, 0.045, 8, 16), [0.47, 2.8, 0.24]);
  b.box('lampCyan', [1.3, 0.07, 0.08], [-0.1, 2.38, 0.24]);
  for (const x of [-0.42, -0.1, 0.22]) [0, 1, 2].forEach(i => b.rod('lampYellow', 0.032,
    [x + (i % 2 ? 0.08 : -0.03), 3.15 + i * 0.14, 0.24], [x + (i % 2 ? -0.03 : 0.08), 3.29 + i * 0.14, 0.24]));
  for (const x of sides) b.slab('lampYellow', star(0.32, 0.14), 0.08, [x * 1.35, 3, 0.24]);
}

function star(outer, inner, points = 5) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = i / points * Math.PI, r = i % 2 ? inner : outer;
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
}

function subwayCar(b) {
  const length = 9;
  b.box('steel', [2.6, 2.3, length], [0, 1.95, 0]);
  b.add('violet', new THREE.CylinderGeometry(1.3, 1.3, length, 20, 1, false, -HALF, Math.PI).scale(1, 1, 0.42), [0, 3.1, 0], [-HALF, 0, 0]);
  for (const s of sides) {
    b.box('pink', [0.04, 0.24, length], [s * 1.31, 1.2, 0]).box('yellow', [0.04, 0.09, length], [s * 1.31, 1.42, 0]);
    for (const z of [-3.6, -1.2, 1.2, 3.6]) b.box('lampYellow', [0.05, 0.75, 1.15], [s * 1.31, 2.35, z]);
    for (const z of [-2.4, 0, 2.4]) {
      b.box('navy', [0.06, 1.95, 0.95], [s * 1.31, 1.9, z]);
      for (const half of sides) b.box('lampCyan', [0.08, 0.7, 0.3], [s * 1.31, 2.3, z + half * 0.22]);
    }
    for (const z of [-3.5, -2.5, 2.5, 3.5]) b.tube('black', 0.38, 0.38, 0.16, [s * 0.85, 0.38, z], [0, 0, HALF], 18);
  }
  b.box('black', [2.1, 0.4, length - 1], [0, 0.65, 0]);
  for (const end of sides) {
    const z = end * (length / 2 + 0.02);
    b.box('navy', [0.8, 1.9, 0.06], [0, 1.9, z]).box('lampCyan', [0.5, 0.7, 0.1], [0, 2.3, z]);
    for (const s of sides) {
      b.box('glass', [0.6, 0.75, 0.06], [s * 0.85, 2.35, z]);
      b.tube(end > 0 ? 'lampYellow' : 'lampRed', 0.14, 0.14, 0.08, [s * 0.9, 1.15, z], [HALF, 0, 0], 16);
    }
    b.box('lampPink', [1.1, 0.24, 0.1], [0, 3.02, z]);
  }
}

function rooftopVent(b) {
  b.box('steel', [1.9, 1.25, 1.4], [0, 0.85, 0]).box('black', [2.1, 0.12, 1.6], [0, 0.16, 0]).box('black', [2.0, 0.08, 1.5], [0, 1.5, 0]);
  b.add('black', new THREE.TorusGeometry(0.46, 0.05, 8, 24), [-0.35, 0.85, 0.71]);
  for (let i = 0; i < 4; i++) b.box('navy', [0.84, 0.13, 0.04], [-0.35, 0.85, 0.72], [0, 0, i * Math.PI / 4]);
  for (let i = 0; i < 6; i++) b.box('navy', [0.5, 0.06, 0.05], [0.6, 0.5 + i * 0.14, 0.71]);
  b.tube('rust', 0.2, 0.2, 0.9, [0.55, 1.95, -0.25]).tube('rust', 0.02, 0.34, 0.24, [0.55, 2.55, -0.25]);
  b.ball('lampRed', 0.07, [-0.8, 1.6, 0.55]);
}

function newsstand(b) {
  b.box('teal', [3.0, 2.3, 1.5], [0, 1.15, -0.2]).box('black', [2.6, 1.15, 0.1], [0, 1.6, 0.53]).box('lampYellow', [2.4, 0.95, 0.06], [0, 1.6, 0.58]);
  for (let i = 0; i < 8; i++) b.box(i % 2 ? 'paper' : 'pink', [0.42, 0.06, 1.1], [-1.47 + i * 0.42, 2.45, 0.95], [0.42, 0, 0]);
  b.box('wood', [3.0, 0.1, 0.6], [0, 1.0, 0.8]);
  const covers = ['pink', 'yellow', 'violet', 'paper', 'rust', 'teal'];
  covers.forEach((ink, i) => b.box(ink, [0.36, 0.5, 0.05], [-1.12 + i * 0.45, 1.26, 0.86], [-0.3, 0, 0]));
  covers.forEach((ink, i) => b.box(covers[5 - i], [0.4, 0.1 + (i % 3) * 0.07, 0.34], [-1.15 + i * 0.46, 0.06 + (i % 3) * 0.035, 0.85]));
  b.box('navy', [3.1, 0.42, 0.16], [0, 2.75, 0.4]);
  for (let i = 0; i < 9; i++) b.ball('lampCyan', 0.06, [-1.36 + i * 0.34, 2.75, 0.5]);
}

function billboard(b) {
  for (const x of sides) {
    b.rod('black', 0.1, [x * 2, 0, 0], [x * 2, 2, 0]).rod('black', 0.06, [x * 2, 0, -1.4], [x * 2, 4.4, -0.1]);
  }
  b.box('black', [6.4, 3.4, 0.24], [0, 3.7, 0]).box('pink', [6.0, 3.0, 0.06], [0, 3.7, 0.14]);
  b.slab('lampYellow', star(1.35, 0.78, 12), 0.05, [-1.45, 3.75, 0.2]);
  b.slab('black', star(0.72, 0.32, 5), 0.05, [-1.45, 3.75, 0.25]);
  for (const [w, y, ink] of [[2.5, 4.55, 'paper'], [2.0, 4.0, 'paper'], [2.5, 3.45, 'lampCyan']]) b.box(ink, [w, 0.34, 0.05], [0.15 + w / 2, y, 0.2]);
  b.box('black', [6.2, 0.06, 0.7], [0, 1.95, 0.45]);
  for (const x of [-2, 0, 2]) b.rod('black', 0.03, [x, 2.0, 0.2], [x, 2.15, 0.95]).ball('lampYellow', 0.12, [x, 2.2, 0.95]);
}

/** Every prop by name. */
export const PROPS = {
  taxi, 'water-tower': waterTower, 'street-lamp': streetLamp, 'traffic-light': trafficLight, hydrant, 'fire-escape': fireEscape,
  'arrow-sign': arrowSign, 'diner-sign': dinerSign, 'subway-car': subwayCar, 'rooftop-vent': rooftopVent, newsstand, billboard,
};

/** Returns [{ ink, geometry }] for one prop. */
export function buildProp(name) {
  if (!Object.hasOwn(PROPS, name)) throw new Error(`unknown prop: ${name}`);
  const builder = new Builder();
  PROPS[name](builder);
  return builder.finish();
}
