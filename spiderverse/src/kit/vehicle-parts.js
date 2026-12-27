// What the vehicles share: bodywork drawn through cross sections, trim that lies on it, wheels, lamps and lettering.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, SIDES } from './builder.js';

const FULL_TURN = Math.PI * 2;
const CREASE = 0.6;             // radians; folds sharper than this stay hard
const SUNK = 0.012;             // metres that trim reaches into what it lies on, so no gap can show
const LONGEST_MITRE = 2;
const TILT = 0.05;              // slope of a frame's faces. A flat ring would lose its hole when Blender merges flat faces

const same = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-7;
const mean = points => [0, 1, 2].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / points.length);

/** The value at `x` of a line through [[x, value], ...]. */
export function follow(line, x) {
  const next = line.findIndex(([key]) => key >= x);
  if (next <= 0) return line.at(next).at(1);
  const [x0, v0] = line[next - 1], [x1, v1] = line[next];
  return v0 + (v1 - v0) * (x - x0) / (x1 - x0);
}

/** Points from `from` to `to`, so that a straight line can lie on a bent surface. */
export const between = (from, to, steps) => Array.from({ length: steps + 1 }, (_, i) => from.map((v, axis) => v + (to[axis] - v) * i / steps));

/** Stretches a skin over loops of points [[x, y, z], ...] of equal length. `closed` joins the last loop to the first. */
export function loft(b, ink, loops, closed = false, at, turn) {
  const points = [];
  const face = (...corners) => {
    if (!same(corners[0], corners[1]) && !same(corners[1], corners[2]) && !same(corners[0], corners[2])) points.push(...corners);
  };
  const size = loops[0].length;
  for (let i = closed ? 0 : 1; i < loops.length; i++) {
    const before = loops.at(i - 1), here = loops[i];
    for (let k = 0; k < size; k++) {
      const l = (k + 1) % size;
      face(before[k], before[l], here[l]);
      face(before[k], here[l], here[k]);
    }
  }
  const lid = loop => {
    if (size === 4) return face(loop[0], loop[1], loop[2]), face(loop[0], loop[2], loop[3]);
    const middle = mean(loop);
    loop.forEach((p, k) => face(middle, p, loop[(k + 1) % size]));
  };
  if (!closed) {
    lid(loops[0].toReversed());
    lid(loops.at(-1));
  }
  const [p, q, r] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let volume = 0;
  for (let i = 0; i < points.length; i += 3) volume += p.set(...points[i]).dot(q.set(...points[i + 1]).cross(r.set(...points[i + 2])));
  if (volume < 0) for (let i = 0; i < points.length; i += 3) [points[i], points[i + 1]] = [points[i + 1], points[i]];
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.computeVertexNormals();
  return b.add(ink, toCreasedNormals(geometry, CREASE), at, turn);
}

/** Like Builder.turned, but without the empty triangles on the axis, and `outline` [[radius, y], ...] may be a loop off the axis. */
export function spun(b, ink, outline, at, turn, sides) {
  return loft(b, ink, Array.from({ length: sides }, (_, i) => {
    const a = i / sides * FULL_TURN;
    return outline.map(([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]);
  }), true, at, turn);
}

// A `lie` is a surface to put things on: (u, v, lift) => [x, y, z], where lift is the height above it in metres.

/** A flat surface through `at`; u runs along `right`, v along `up`. */
export function plane(at, right, up) {
  const [r, u] = [new THREE.Vector3(...right).normalize(), new THREE.Vector3(...up).normalize()], out = r.clone().cross(u);
  return (x, y, lift = 0) => at.map((v, axis) => v + r.getComponent(axis) * x + u.getComponent(axis) * y + out.getComponent(axis) * lift);
}

/** A band of trim along `line` [[u, v], ...]. `width` is a number, or one per point. */
export function strip(b, ink, lie, line, width, { closed = false, proud = 0.01, sunk = SUNK } = {}) {
  const loops = line.map(([u, v], i) => {
    const before = closed ? line.at(i - 1) : line[Math.max(0, i - 1)], after = closed ? line[(i + 1) % line.length] : line[Math.min(line.length - 1, i + 1)];
    const way = (p, q) => { const d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d); return l ? d.map(c => c / l) : null; };
    const first = way(before, [u, v]) ?? way([u, v], after), second = way([u, v], after) ?? first;
    const bent = Math.hypot(first[0] + second[0], first[1] + second[1]) / 2;       // cosine of half the turn
    const reach = (Array.isArray(width) ? width[i] : width) / 2 * Math.min(LONGEST_MITRE, 1 / bent) / (2 * bent);
    const nu = -(first[1] + second[1]) * reach, nv = (first[0] + second[0]) * reach;
    const fall = closed ? (Array.isArray(width) ? width[i] : width) * TILT : 0;
    return [lie(u + nu, v + nv, -sunk), lie(u + nu, v + nv, proud), lie(u - nu, v - nv, proud - fall), lie(u - nu, v - nv, -sunk - fall)];
  });
  return loft(b, ink, loops, closed);
}

/** A plate in the form of `outline` [[u, v], ...], which must be seen whole from its middle. */
export function patch(b, ink, lie, outline, { proud = 0.01, sunk = SUNK } = {}) {
  return loft(b, ink, [-sunk, proud].map(lift => outline.map(([u, v]) => lie(u, v, lift))));
}

export const oblong = (left, low, right, high) => [[left, low], [right, low], [right, high], [left, high]];

/** Slanted streaks of light: all that is drawn of a pane, so that one can look through it. `cut` is [[left, right] at the foot, lean] per streak. */
export function glare(b, lie, low, high, streaks) {
  for (const [left, right, lean] of streaks) patch(b, 'sky', lie, [[left, low], [right, low], [right + lean, high], [left + lean, high]], { proud: 0.003, sunk: 0.003 });
}

// Letters as pen strokes in a box 2 wide and 4 high.
const LETTERS = {
  A: [[[0, 0], [0.7, 4], [1.3, 4], [2, 0]], [[0.35, 1.3], [1.65, 1.3]]], C: [[[2, 4], [0, 4], [0, 0], [2, 0]]], I: [[[1, 0], [1, 4]]], K: [[[0, 0], [0, 4]], [[2, 4], [0.2, 1.9], [2, 0]]],
  T: [[[0, 4], [2, 4]], [[1, 3.8], [1, 0]]], X: [[[0, 0], [2, 4]], [[0, 4], [2, 0]]], Z: [[[0, 4], [2, 4], [0, 0], [2, 0]]],
  2: [[[0, 4], [2, 4], [2, 2.2], [0, 1.8], [0, 0], [2, 0]]], 4: [[[1.5, 0], [1.5, 4], [0, 1.2], [2.2, 1.2]]], 7: [[[0, 4], [2, 4], [0.7, 0]]], '-': [[[0.3, 2], [1.7, 2]]],
};

/** Letters centred on [u, v]. */
export function lettering(b, ink, lie, text, [u, v], height, pen = height * 0.17) {
  const unit = height / 4, step = 3 * unit;
  [...text].forEach((letter, i) => {
    if (!LETTERS[letter]) throw new Error(`no strokes for the letter: ${letter}`);
    const left = u + (i - (text.length - 1) / 2) * step - unit;
    for (const stroke of LETTERS[letter]) strip(b, ink, lie, stroke.map(([x, y]) => [left + x * unit, v + (y - 2) * unit]), pen, { proud: 0.006 });
  });
}

/** A number plate with an invented number. */
export function numberPlate(b, lie, [u, v], text) {
  patch(b, 'black', lie, oblong(u - 0.25, v - 0.085, u + 0.25, v + 0.085), { proud: 0.012 });
  patch(b, 'paper', lie, oblong(u - 0.235, v - 0.07, u + 0.235, v + 0.07), { proud: 0.018 });
  lettering(b, 'violet', (x, y, lift) => lie(x, y, lift + 0.018), text, [u, v], 0.085);
}

/** A round lamp in a metal ring, looking along +z, or -z when `way` is -1. */
export function roundLamp(b, ink, radius, at, way = 1, sides = 12) {
  const turn = [way * HALF, 0, 0], r = radius;
  spun(b, 'steel', [[0, -0.03], [r * 1.24, -0.03], [r * 1.24, 0.02], [r * 1.12, 0.045], [r, 0.02], [0, 0.02]], at, turn, sides);
  return spun(b, ink, [[0, 0], [r * 0.97, 0.01], [r * 0.8, 0.045], [0, 0.065]], at, turn, sides);
}

/** A rounded lip along the edge of a wheel arch, lying on the side of the body. `line` runs [[z, y], ...]. */
export const archLip = (b, ink, lie, line) => strip(b, ink, lie, line, 0.05, { proud: 0.022, sunk: 0.05 });

/**
 * A road wheel on the side `s` with a proper tyre: tread, bulging sidewall, and a dished rim with slots.
 * `trim` is the ink of the ring on the sidewall, or null.
 */
export function roadWheel(b, [x, y, z], radius, width, s, { rim = 'steel', trim = 'paper', slots = 6, cap = 'steel', sides = 18, turn = 0 } = {}) {
  const r = radius, h = width / 2, at = [x, y, z], outward = [0, 0, -s * HALF];
  // Tyre and rim end in plain cones inside, where nobody looks.
  spun(b, 'black', [[0, -h], [r * 0.95, -h], [r, h * 0.55], [r * 0.95, h * 0.92], [r * 0.82, h * 1.05], [0, -h * 0.9]], at, outward, sides);
  if (trim) spun(b, trim, [[r * 0.73, h * 0.7], [r * 0.79, h * 1.13], [r * 0.87, h * 0.9]], at, outward, sides);
  spun(b, rim, [[0, -h * 2], [r * 0.68, h * 1.05], [r * 0.6, h * 0.98], [r * 0.52, h * 0.55], [0, h * 0.9]], at, outward, 14);
  spun(b, cap, [[0, h * 0.7], [r * 0.23, h * 0.72], [r * 0.2, h * 1.12], [0, h * 1.25]], at, outward, 8);
  const face = (u, v, lift) => [x + s * (h * 0.68 + lift), y + v, z - s * u];
  for (let i = 0; i < slots; i++) {
    const a = turn + i / slots * FULL_TURN, w = Math.PI / slots * 0.55, spot = (radiusShare, angle) => [Math.cos(angle) * r * radiusShare, Math.sin(angle) * r * radiusShare];
    patch(b, 'black', face, [spot(0.33, a - w * 0.8), spot(0.5, a - w), spot(0.5, a + w), spot(0.33, a + w * 0.8)], { proud: h * 0.12, sunk: h * 0.25 });
  }
  return b;
}

/** A seat with its back to -z: cushion back and headrest, seen above the window sill. */
export function seat(b, ink, [x, y, z], width, height, headrest = true) {
  b.box(ink, [width, height, 0.13], [x, y + height / 2, z], [-0.16, 0, 0]);
  if (headrest) b.box(ink, [width * 0.5, 0.13, 0.09], [x, y + height + 0.09, z - 0.07], [-0.16, 0, 0]);
  return b;
}

/** A steering wheel with its column, leaning towards the driver. */
export function steeringWheel(b, [x, y, z], radius, lean = 0.5) {
  b.ring('black', radius, 0.016, [x, y, z], [lean, 0, 0], 12, 4);
  b.box('black', [radius * 1.9, 0.035, 0.02], [x, y, z], [lean, 0, 0]);
  return b.rod('black', 0.025, [x, y, z], [x, y - 0.12, z + 0.2], 6);
}

/** Points on the edge of a wheel arch from the front sill to the rear one, `low` being the height where it is cut off. */
export function archEdge([z, y], radius, low, steps = 8) {
  const start = Math.asin((low - y) / radius);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = start + (Math.PI - 2 * start) * i / steps;
    return [z + Math.cos(a) * radius, y + Math.sin(a) * radius];
  });
}

/**
 * The side of a body as a surface to put trim on. `section(z)` gives half a cross section [[x, y], ...] from the sill up.
 * u is z, v is height.
 */
export const sideOf = (section, s) => (z, y, lift = 0) => {
  const points = section(z, s), top = points.findIndex(([, height]) => height >= y);
  const [x1, y1] = points[top < 0 ? points.length - 1 : top], [x0, y0] = points[Math.max(0, (top < 0 ? points.length : top) - 1)];
  const x = y1 - y0 > 1e-6 ? x0 + (x1 - x0) * (y - y0) / (y1 - y0) : x1;
  return [s * (x + lift), y, z];
};

/**
 * A body through half cross sections, mirrored. `crown(z)` is the height of its middle line. A station is a z, or
 * [z, note] where the section steps in: the note is handed to `section`, so two stations can share one z.
 */
export function body(b, ink, stations, section, crown) {
  return loft(b, ink, stations.map(station => {
    const [z, note] = [station].flat();
    const [left, right] = SIDES.map(s => section(z, s, note).map(([x, y]) => [s * x, y, z]));
    return [...right, [0, crown(z), z], ...left.reverse()];
  }));
}
