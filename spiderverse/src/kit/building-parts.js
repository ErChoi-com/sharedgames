// What the buildings share: walls with real openings, sash windows, ironwork, brick patches and painted letters.
import * as THREE from 'three';
import { Builder, SIDES } from './builder.js';
import { oblong, patch, plane, strip } from './vehicle-parts.js';

/** Hands its shapes on to another builder, turned about y and moved. Lets one front be drawn once and used on every side. */
class Facing extends Builder {
  constructor(target, angle, at) {
    super();
    this.target = target;
    this.place = new THREE.Matrix4().makeRotationY(angle).setPosition(...at);
  }

  add(ink, geometry, at, turn) {
    super.add(ink, geometry, at, turn);
    this.target.add(ink, this.parts.get(ink).pop().applyMatrix4(this.place));
    return this;
  }
}

/** A builder whose z points out of a wall: `angle` 0 looks along +z, HALF along +x. */
export const facing = (b, angle, at = [0, 0, 0]) => new Facing(b, angle, at);

/** The plane of a wall at depth `z`, to put trim on. */
export const wallAt = (z = 0) => plane([0, 0, z], [1, 0, 0], [0, 1, 0]);

/** A steady number from 0 to 1 for the `i`th thing, so that nothing is evenly spread and every build is the same. */
export const chance = i => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1;

/**
 * A wall with holes in it, its face at z = 0: whole piers, and between them panels above and below the openings.
 * `columns` are [{ x, width, openings: [[low, high], ...] }] from left to right. The panels lie `inset` behind the piers.
 */
export function piercedWall(b, ink, { left, right, bottom, top, depth, columns, inset = 0.05 }) {
  const block = (x0, y0, x1, y1, back) => {
    if (x1 - x0 > 0.01 && y1 - y0 > 0.01) b.box(ink, [x1 - x0, y1 - y0, depth - back], [(x0 + x1) / 2, (y0 + y1) / 2, -(depth + back) / 2]);
  };
  let edge = left;
  for (const { x, width, openings } of columns) {
    block(edge, bottom, x - width / 2, top, 0);
    let floor = bottom;
    for (const [low, high] of openings) {
      block(x - width / 2, floor, x + width / 2, low, inset);
      floor = high;
    }
    block(x - width / 2, floor, x + width / 2, top, inset);
    edge = x + width / 2;
  }
  block(edge, bottom, right, top, 0);
}

/**
 * A double-hung window set back in its opening; `low` is the top of the sill. The lower sash slides up by `open` (0..0.8).
 * `blind` is the share of the window it covers, `curtain` hangs cloth at both sides.
 */
export function sashWindow(b, { x, low, width, height, open = 0, blind = 0, curtain = false, pane = 'glass', frame = 'steel', cloth = 'parchment', back = -0.2 }) {
  const half = height / 2, bar = 0.07, right = width / 2;
  b.box('black', [width, height, 0.04], [x, low + height / 2, back - 0.1]);
  const sash = (bottom, z) => {
    const lie = wallAt(z);
    patch(b, pane, lie, oblong(x - right, bottom, x + right, bottom + half), { proud: 0, sunk: 0.03 });
    strip(b, frame, lie, oblong(x - right + bar / 2, bottom + bar / 2, x + right - bar / 2, bottom + half - bar / 2), bar, { closed: true, proud: 0.045 });
    const cover = Math.max(0, bottom + half - (low + height * (1 - blind)));
    if (cover > 0.05) patch(b, cloth, lie, oblong(x - right + bar, Math.max(bottom + bar, bottom + half - cover), x + right - bar, bottom + half - bar), { proud: 0.008 });
    if (curtain) {
      const upper = bottom > low + half * 0.9, reach = upper ? [0.34, 0.24] : [0.24, 0.13];
      for (const s of SIDES) patch(b, cloth, lie, [[0, half - bar], [reach[0], half - bar], [reach[1], bar], [0, bar]].map(([u, v]) => [x + s * (right - bar - u * width), bottom + v]), { proud: 0.006 });
    }
  };
  sash(low + half, back);
  sash(low + half * open, back - 0.05);
}

/** A stone sill and a lintel for the opening of a sashWindow. */
export function dressing(b, ink, { x, low, width, height }, { hood = false } = {}) {
  b.box(ink, [width + 0.34, 0.15, 0.42], [x, low - 0.07, -0.1]);
  const y = low + height;
  if (!hood) return b.box(ink, [width + 0.4, 0.3, 0.3], [x, y + 0.14, -0.09]);
  // A small cornice on two corbels.
  b.box(ink, [width + 0.3, 0.26, 0.28], [x, y + 0.12, -0.09]);
  b.profile(ink, [[0, y + 0.25], [0.1, y + 0.25], [0.26, y + 0.36], [0.26, y + 0.43], [0, y + 0.48]], width + 0.56, [x, 0, 0]);
  for (const s of SIDES) b.profile(ink, [[0, y - 0.12], [0.07, y - 0.06], [0.15, y + 0.26], [0, y + 0.26]], 0.13, [x + s * (width / 2 + 0.13), 0, 0]);
  return b;
}

/** An air conditioner standing in the lower half of a window, on a bracket, with its grille and filler panels. */
export function airConditioner(b, { x, low, width }, { box = 'parchment' } = {}) {
  const w = 0.68, h = 0.44, y = low + 0.03;
  b.box('steel', [width - 0.06, h, 0.04], [x, y + h / 2, -0.17]);
  b.box(box, [w, h, 0.66], [x, y + h / 2, 0.08], [0.05, 0, 0]);
  const lie = wallAt(0.41);
  for (let i = 0; i < 4; i++) strip(b, 'black', lie, [[x - w / 2 + 0.07, y + 0.07 + i * 0.085], [x + w / 2 - 0.07, y + 0.07 + i * 0.085]], 0.03, { proud: 0.012, sunk: 0.06 });
  for (const s of SIDES) b.rod('black', 0.018, [x + s * 0.24, low - 0.42, 0], [x + s * 0.24, y, 0.32], 4);
}

/** Clusters of bricks that stand a little proud. `spots` are [u, v, rows, seed]; the cluster grows up and to the right. */
export function oddBricks(b, lie, spots, ink = 'brick') {
  const long = 0.34, tall = 0.12;
  for (const [u, v, rows, seed] of spots) {
    for (let row = 0; row < rows; row++) {
      const left = u + (row % 2 ? long / 2 : 0) + Math.floor(chance(seed + row * 3) * 2) * long, low = v + row * tall;
      patch(b, ink, lie, oblong(left, low, left + long - 0.03, low + tall - 0.025), { proud: 0.02 });
    }
  }
}

// Capitals and figures as pen strokes in a box 2 wide and 4 high.
const O = [[0.5, 0], [1.5, 0], [2, 0.7], [2, 3.3], [1.5, 4], [0.5, 4], [0, 3.3], [0, 0.7], [0.5, 0], [0.9, 0]];
const LETTERS = {
  A: [[[0, 0], [0.9, 4], [1.1, 4], [2, 0]], [[0.4, 1.3], [1.6, 1.3]]], B: [[[0, 2.1], [1.5, 2.1], [2, 1.6], [2, 0.5], [1.5, 0], [0, 0], [0, 4], [1.4, 4], [1.8, 3.6], [1.8, 2.5], [1.4, 2.1]]],
  C: [[[2, 3], [2, 3.4], [1.5, 4], [0.5, 4], [0, 3.4], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.6], [2, 1]]], D: [[[0, 0], [0, 4], [1.3, 4], [2, 3.2], [2, 0.8], [1.3, 0], [0, 0], [0, 0.4]]],
  E: [[[2, 4], [0, 4], [0, 0], [2, 0]], [[0, 2.1], [1.5, 2.1]]], F: [[[2, 4], [0, 4], [0, 0]], [[0, 2.1], [1.5, 2.1]]],
  G: [[[2, 3.3], [1.5, 4], [0.5, 4], [0, 3.4], [0, 0.6], [0.5, 0], [1.5, 0], [2, 0.6], [2, 1.8], [1.1, 1.8]]], H: [[[0, 0], [0, 4]], [[2, 0], [2, 4]], [[0, 2.1], [2, 2.1]]],
  I: [[[1, 0], [1, 4]]], J: [[[2, 4], [2, 0.7], [1.5, 0], [0.5, 0], [0, 0.7], [0, 1.2]]], K: [[[0, 0], [0, 4]], [[2, 4], [0.2, 1.9], [2, 0]]], L: [[[0, 4], [0, 0], [2, 0]]],
  M: [[[0, 0], [0, 4]], [[0.1, 3.9], [1, 1.4], [1.9, 3.9]], [[2, 4], [2, 0]]], N: [[[0, 0], [0, 4]], [[0.1, 3.9], [1.9, 0.1]], [[2, 0], [2, 4]]], O: [O],
  P: [[[0, 0], [0, 4], [1.5, 4], [2, 3.5], [2, 2.3], [1.5, 1.8], [0, 1.8]]], R: [[[0, 0], [0, 4], [1.5, 4], [2, 3.5], [2, 2.4], [1.5, 1.9], [0, 1.9]], [[1.1, 1.9], [2, 0]]],
  S: [[[2, 3.3], [1.5, 4], [0.5, 4], [0, 3.4], [0, 2.7], [0.4, 2.2], [1.6, 1.8], [2, 1.3], [2, 0.6], [1.5, 0], [0.5, 0], [0, 0.7]]], T: [[[0, 4], [2, 4]], [[1, 3.9], [1, 0]]],
  U: [[[0, 4], [0, 0.7], [0.5, 0], [1.5, 0], [2, 0.7], [2, 4]]], V: [[[0, 4], [1, 0], [2, 4]]], W: [[[0, 4], [0.45, 0], [1, 2.8], [1.55, 0], [2, 4]]], Y: [[[0, 4], [1, 1.9], [2, 4]], [[1, 2], [1, 0]]],
  2: [[[0, 3.3], [0.5, 4], [1.5, 4], [2, 3.4], [2, 2.6], [0, 0], [2, 0]]], 4: [[[1.5, 0], [1.5, 4], [0, 1.2], [2.1, 1.2]]], 7: [[[0, 4], [2, 4], [0.7, 0]]],
  9: [[[2, 2], [0.5, 2], [0, 2.5], [0, 3.5], [0.5, 4], [1.5, 4], [2, 3.5], [2, 0.6], [1.5, 0], [0.3, 0]]], '-': [[[0.4, 2], [1.6, 2]]], '&': [[[2, 0], [0.4, 2.9], [0.4, 3.5], [0.8, 4], [1.2, 4], [1.5, 3.5], [1.4, 2.8], [0.1, 1.4], [0, 0.7], [0.4, 0], [1.2, 0], [2, 1.4]]], ' ': [],
};

/** Painted or mounted capitals centred on [u, v]. `wide` stretches them, `gap` is the space between two in letter widths. */
export function capitals(b, ink, lie, text, [u, v], height, { pen = height * 0.17, wide = 1, gap = 0.5, proud = 0.008, sunk = 0.012 } = {}) {
  const unit = height / 4 * wide, space = 2 * unit * gap;
  const widthOf = letter => (letter === 'I' ? 0.4 : 2) * unit;
  let left = u - ([...text].reduce((sum, letter) => sum + widthOf(letter) + space, -space)) / 2;
  for (const letter of text) {
    if (!LETTERS[letter]) throw new Error(`no strokes for the letter: ${letter}`);
    const shift = letter === 'I' ? 0.8 * unit : 0;
    for (const stroke of LETTERS[letter]) strip(b, ink, lie, stroke.map(([x, y]) => [left + x * unit - shift, v + (y - 2) * height / 4]), pen, { proud, sunk });
    left += widthOf(letter) + space;
  }
}

// Ironwork of a fire escape. The wall is at z = 0; thin bars have four sides, for nobody sees more.
const BAR = 4;

/** A balcony of iron slats on brackets. `hole` [from, to] is where the stair from below comes up, within `lane` [z, z]. */
export function ironBalcony(b, { left, right, y, depth, hole = null, lane = [0, 0], ink = 'black', bars = 0.26 }) {
  const slats = 8, width = right - left, middle = (left + right) / 2;
  for (let i = 0; i < slats; i++) {
    const z = 0.1 + i * (depth - 0.16) / (slats - 1);
    const runs = hole && z > lane[0] && z < lane[1] ? [[left, hole[0]], [hole[1], right]] : [[left, right]];
    for (const [from, to] of runs) if (to - from > 0.05) b.box(ink, [to - from, 0.03, 0.075], [(from + to) / 2, y, z]);
  }
  b.box(ink, [width, 0.13, 0.04], [middle, y - 0.03, depth]);
  for (const x of [left, right]) b.box(ink, [0.04, 0.13, depth], [x, y - 0.03, depth / 2]);
  // Rails, posts and bars.
  for (const [h, r] of [[0.14, 0.014], [0.94, 0.026]]) b.path(ink, r, [[left, y + h, 0], [left, y + h, depth], [right, y + h, depth], [right, y + h, 0]], BAR);
  const upright = (x, z, r) => b.rod(ink, r, [x, y, z], [x, y + 0.94, z], BAR);
  const count = Math.round(width / bars);
  for (let i = 0; i <= count; i++) upright(left + i * width / count, depth, i % count ? 0.011 : 0.024);
  for (const x of [left, right]) for (const t of [0.25, 0.5, 0.75]) upright(x, depth * t, 0.011);
  // Struts back to plates on the wall.
  for (const x of [left + 0.12, right - 0.12]) {
    b.rod(ink, 0.03, [x, y - 0.08, depth - 0.06], [x, y - 0.95, 0.02], BAR).box(ink, [0.14, 0.24, 0.03], [x, y - 0.95, 0.012]);
    b.rod(ink, 0.018, [x, y - 0.5, 0], [x, y - 0.08, 0.45], BAR);
  }
}

/** A steep stair along the wall from [x, y] to [x, y], between the depths `lane`. */
export function ironStair(b, from, to, lane, { ink = 'black', steps = 13 } = {}) {
  const [near, far] = lane, along = Math.atan2(to[1] - from[1], to[0] - from[0]), long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  for (const z of [near, far]) {
    b.box(ink, [long, 0.13, 0.03], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z], [0, 0, along]);
    const rail = [[...from, z], [...to, z]].map(([x, y, depth]) => [x, y + 0.8, depth]);
    b.rod(ink, 0.02, ...rail, BAR);
    for (const t of [0, 1 / 3, 2 / 3, 1]) {
      const x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t;
      b.rod(ink, 0.014, [x, y, z], [x, y + 0.8, z], BAR);
    }
  }
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    b.box(ink, [0.2, 0.025, far - near], [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, (near + far) / 2]);
  }
}

/** A straight ladder between two heights, its rungs along x. */
export function ladder(b, ink, x, z, low, high, { width = 0.4, lean = 0, step = 0.3, thick = 0.022 } = {}) {
  const depth = y => z + lean * (y - low) / (high - low);
  for (const s of SIDES) b.rod(ink, thick, [x + s * width / 2, low, depth(low)], [x + s * width / 2, high, depth(high)], 5);
  for (let y = low + step / 2; y < high; y += step) b.rod(ink, thick * 0.65, [x - width / 2, y, depth(y)], [x + width / 2, y, depth(y)], BAR);
}

/** A tube bent through `points`, with joints covered by collars at the numbered points. */
export function pipe(b, ink, radius, points, { collars = [], sides = 10 } = {}) {
  b.path(ink, radius, points, sides);
  for (const at of points.slice(1, -1)) b.ball(ink, radius, at, sides);
  for (const i of collars) b.tube(ink, radius * 1.35, radius * 1.35, radius * 1.4, points[i], [0, 0, 0], sides);
}
