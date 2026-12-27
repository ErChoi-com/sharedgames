// What the street furniture shares: rounded cases, bent pipe, bolts, round surfaces and sign lettering.
import * as THREE from 'three';
import { HALF, SIDES } from './builder.js';
import { loft, spun, strip } from './vehicle-parts.js';

const FULL_TURN = Math.PI * 2;

/** Repeatable chance from 0 to 1, so that a model looks the same in every build. */
export const chance = i => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;

/** The outline [[x, y], ...] of a rectangle with round corners, anticlockwise around the middle. */
export function roundedRect(width, height, radius, steps = 3) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], corner) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = (corner + i / steps) * HALF;
    return [sx * (width / 2 - radius) + Math.cos(a) * radius, sy * (height / 2 - radius) + Math.sin(a) * radius];
  }));
}

/** A closed metal or plastic case. Its upright corners have `radius`, its other edges the smaller `edge`. `taper` widens the top. */
export function casing(b, ink, [width, height, depth], at, { radius = 0.03, edge = 0.012, turn, steps = 3, taper = 1 } = {}) {
  const levels = [[0, edge], [edge * 0.3, edge * 0.3], [edge, 0], [height - edge, 0], [height - edge * 0.3, edge * 0.3], [height, edge]];
  return loft(b, ink, levels.map(([y, inset]) => {
    const scale = 1 + (taper - 1) * y / height;
    return roundedRect((width - inset * 2) * scale, (depth - inset * 2) * scale, radius, steps).map(([x, z]) => [x, y - height / 2, z]);
  }), false, at, turn);
}

/** One bent pipe through `points`. `radius` is a number, or one per point. */
export function pipe(b, ink, radius, points, sides = 12) {
  const at = points.map(p => new THREE.Vector3(...p));
  const way = at.map((p, i) => at[Math.min(i + 1, at.length - 1)].clone().sub(at[Math.max(i - 1, 0)]).normalize());
  const across = new THREE.Vector3(Math.abs(way[0].x) < 0.8 ? 1 : 0, 0, Math.abs(way[0].x) < 0.8 ? 0 : 1);
  return loft(b, ink, at.map((p, i) => {
    across.addScaledVector(way[i], -across.dot(way[i])).normalize();
    const up = way[i].clone().cross(across), r = Array.isArray(radius) ? radius[i] : radius;
    return Array.from({ length: sides }, (_, k) => {
      const a = (k + 0.5) / sides * FULL_TURN;
      return p.clone().addScaledVector(across, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).toArray();
    });
  }));
}

/** Hexagon heads on a flange around the y axis. */
export function boltCircle(b, ink, count, radius, y, size = 0.014, height = 0.018, offset = 0) {
  for (let i = 0; i < count; i++) {
    const a = (i + offset) / count * FULL_TURN;
    b.tube(ink, size, size, height, [Math.sin(a) * radius, y, Math.cos(a) * radius], [0, a, 0], 6);
  }
  return b;
}

/** The skin of an upright pole or barrel as a surface to put things on: u is metres around it from the front, v is height. */
export function around(radiusAt, [x, z] = [0, 0]) {
  return Object.assign((u, v, lift = 0) => {
    const r = radiusAt(v);
    return [x + Math.sin(u / r) * (r + lift), v, z + Math.cos(u / r) * (r + lift)];
  }, { step: radiusAt(1) * 0.35 });
}

/** A steel strap that holds something to a round pole. */
export function strap(b, radius, y, height = 0.02, ink = 'steel') {
  spun(b, ink, [[radius - 0.01, y - height / 2], [radius + 0.007, y - height / 2], [radius + 0.007, y + height / 2], [radius - 0.01, y + height / 2]], [0, 0, 0], [0, 0, 0], 16);
  return b.box(ink, [0.022, height * 1.1, 0.03], [radius + 0.012, y, 0]);
}

// Letters as pen strokes in a box 2 wide and 4 high.
const O = [[0.5, 0], [0, 0.6], [0, 3.4], [0.5, 4], [1.5, 4], [2, 3.4], [2, 0.6], [1.5, 0], [0.5, 0]];
const STROKES = {
  A: [[[0, 0], [1, 4], [2, 0]], [[0.4, 1.3], [1.6, 1.3]]], C: [[[2, 3.3], [1.5, 4], [0.5, 4], [0, 3.4], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.7]]],
  D: [[[0, 0], [0, 4], [1.3, 4], [2, 3.2], [2, 0.8], [1.3, 0], [0, 0]]], E: [[[2, 4], [0, 4], [0, 0], [2, 0]], [[0, 2.05], [1.6, 2.05]]],
  F: [[[2, 4], [0, 4], [0, 0]], [[0, 2.05], [1.6, 2.05]]], G: [[[2, 3.3], [1.5, 4], [0.5, 4], [0, 3.4], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.6], [2, 1.9], [1.1, 1.9]]],
  H: [[[0, 0], [0, 4]], [[2, 0], [2, 4]], [[0, 2.05], [2, 2.05]]], I: [[[1, 0], [1, 4]]], K: [[[0, 0], [0, 4]], [[2, 4], [0.1, 1.8]], [[0.7, 2.3], [2, 0]]],
  L: [[[0, 4], [0, 0], [1.9, 0]]], M: [[[0, 0], [0, 4], [1, 1.6], [2, 4], [2, 0]]], N: [[[0, 0], [0, 4], [2, 0], [2, 4]]], O: [O],
  P: [[[0, 0], [0, 4], [1.5, 4], [2, 3.4], [2, 2.4], [1.5, 1.8], [0, 1.8]]], R: [[[0, 0], [0, 4], [1.5, 4], [2, 3.4], [2, 2.5], [1.5, 1.9], [0, 1.9]], [[1.1, 1.9], [2, 0]]],
  S: [[[2, 3.4], [1.5, 4], [0.5, 4], [0, 3.4], [0, 2.6], [2, 1.5], [2, 0.6], [1.5, 0], [0.5, 0], [0, 0.6]]], T: [[[0, 4], [2, 4]], [[1, 4], [1, 0]]],
  U: [[[0, 4], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.6], [2, 4]]], W: [[[0, 4], [0.45, 0], [1, 2.6], [1.55, 0], [2, 4]]], Y: [[[0, 4], [1, 2], [2, 4]], [[1, 2], [1, 0]]],
  Z: [[[0, 4], [2, 4], [0, 0], [2, 0]]], 0: [O], 1: [[[0.4, 3.2], [1.1, 4], [1.1, 0]]], 2: [[[0, 3.3], [0.5, 4], [1.5, 4], [2, 3.3], [2, 2.5], [0, 0], [2, 0]]],
  3: [[[0, 4], [2, 4], [1, 2.3], [2, 1.5], [2, 0.6], [1.5, 0], [0.5, 0], [0, 0.6]]], 7: [[[0, 4], [2, 4], [0.7, 0]]], 5: [[[2, 4], [0.1, 4], [0, 2.2], [1.5, 2.3], [2, 1.6], [2, 0.6], [1.4, 0], [0, 0.2]]],
  ' ': [],
};

/** Words in plain sign-painter's capitals, centred on [u, v]. */
export function wording(b, ink, lie, text, [u, v], height, { pen = height * 0.17, gap = 0.95, proud = 0.003 } = {}) {
  const unit = height / 4, step = (2 + gap) * unit;
  [...text].forEach((letter, i) => {
    if (!STROKES[letter]) throw new Error(`no strokes for the letter: ${letter}`);
    const left = u + (i - (text.length - 1) / 2) * step - unit;
    for (const stroke of STROKES[letter]) strip(b, ink, lie, stroke.map(([x, y]) => [left + x * unit, v + (y - 2) * unit]), pen, { proud, sunk: 0.004 });
  });
  return b;
}

/** Small print: rows of short dashes from `top` down, that read as text from two steps away. */
export function smallPrint(b, ink, lie, [left, right], top, rows, pitch = 0.022, proud = 0.003) {
  for (let row = 0; row < rows; row++) {
    const end = left + (right - left) * (0.6 + 0.4 * chance(row + left * 31));
    strip(b, ink, lie, [[left, top - row * pitch], [end, top - row * pitch]], pitch * 0.34, { proud, sunk: 0.004 });
  }
  return b;
}

/** Chips in the paint, [u, v, size] each: a ragged spot where what lies below shows. */
export function chips(b, ink, lie, spots) {
  for (const [u, v, size] of spots) {
    const outline = Array.from({ length: 7 }, (_, k) => {
      const a = k / 7 * FULL_TURN, r = size * (0.55 + 0.6 * chance(k + u * 57 + v * 91));
      return [u + Math.cos(a) * r, v + Math.sin(a) * r * 0.75];
    });
    loft(b, ink, [-0.006, 0.0016].map(lift => outline.map(([x, y]) => lie(x, y, lift))));
  }
  return b;
}

/** Four corner bolts on a plate. */
export function cornerBolts(b, ink, lie, [u, v], [width, height], size = 0.012) {
  for (const x of SIDES) for (const y of SIDES) {
    const outline = Array.from({ length: 6 }, (_, k) => [u + x * width / 2 + Math.cos(k * Math.PI / 3) * size, v + y * height / 2 + Math.sin(k * Math.PI / 3) * size]);
    loft(b, ink, [-0.005, size * 0.7].map(lift => outline.map(([p, q]) => lie(p, q, lift))));
  }
  return b;
}
