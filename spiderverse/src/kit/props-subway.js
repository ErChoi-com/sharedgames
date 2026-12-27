// City kit: the subway car. Ribbed steel, three double doors a side, and a face with a door in the middle.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc } from './builder.js';
import { body, follow, glare, lettering, loft, mud, oblong, patch, plane, roundLamp, sideOf, softened, spun, sticker, strip } from './vehicle-parts.js';

const END = 4.52, SILL = 0.92, BELT = 1.85, EAVES = 2.9, ROOF = 3.62;
const DOORS = [-2.45, 0, 2.45].map(middle => [middle - 0.56, middle + 0.56]), RECESS = 0.07;
const WIDTH = [[-END, 1.1], [-4.5, 1.165], [-4.45, 1.225], [-4.37, 1.275], [-4.25, 1.3], [4.25, 1.3], [4.37, 1.275], [4.45, 1.225], [4.5, 1.165], [END, 1.1]];
const PANES = [[-4.1, -3.2], [-1.72, -0.73], [0.73, 1.72], [3.2, 4.1]];

function section(z, s, inDoor = false) {
  const w = follow(WIDTH, z) - (inDoor ? RECESS : 0);
  return [[w - 0.06, SILL + (inDoor ? 0.05 : 0)], [w, SILL + 0.09], [w, BELT - (inDoor ? 0.01 : 0)]];
}

function shell(b) {
  const steps = DOORS.flatMap(([back, front]) => [[back, false], [back, true], [front, true], [front, false]]);
  body(b, 'steel', [...WIDTH.map(([z]) => [z]), ...steps].sort((p, q) => p[0] - q[0]), section, () => BELT);
  b.box('plum', [2.2, 0.03, 8.8], [0, BELT + 0.005, 0]);
  const ends = [1, -1].flatMap(way => [[END, 1.1, -0.2], [4.49, 1.17, -0.14], [4.43, 1.235, -0.075], [4.33, 1.285, -0.025], [4.18, 1.3, 0]].map(([z, w, drop]) => [-way * z, w, drop]).sort((p, q) => p[0] - q[0]));
  loft(b, 'violet', ends.map(([z, w, drop]) => {
    const half = softened([[w - 0.06, EAVES], [w, EAVES + 0.06], [w - 0.06, 3.2 + drop * 0.4], [w - 0.32, 3.45 + drop], [w - 0.75, 3.58 + drop], [0, ROOF + drop]]);
    return [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  }));
  for (const s of SIDES) {
    b.box('lampYellow', [0.2, 0.03, 8.2], [s * 0.6, EAVES - 0.01, 0]);
    strip(b, 'steel', (z, y, lift) => [s * (1.3 + lift), y, z], [[-4.2, 2.99], [4.2, 2.99]], 0.05, { proud: 0.03 });
  }
  for (const z of [-2.8, 0, 2.8]) {
    b.profile('steel', [[z - 0.8, 3.5], [z - 0.7, 3.76], [z + 0.7, 3.76], [z + 0.8, 3.5]], 0.9);
    for (const slot of [-0.25, 0.25]) b.box('black', [0.7, 0.03, 0.12], [0, 3.765, z + slot]);
  }
}

function door(b, s, [back, front]) {
  const leaf = (z, y, lift = 0) => [s * (1.3 - RECESS + lift), y, z], outer = (z, y, lift = 0) => [s * (1.3 + lift), y, z], middle = (back + front) / 2;
  for (const way of SIDES) {
    const [from, to] = way < 0 ? [back, middle] : [middle, front];
    patch(b, 'navy', leaf, oblong(from + 0.02, 1.02, to - 0.015, BELT + 0.12), { proud: 0.018 });
    strip(b, 'navy', leaf, oblong(from + 0.07, BELT + 0.12, to - 0.065, EAVES - 0.06), 0.1, { closed: true, proud: 0.018, sunk: 0.04 });
    glare(b, leaf, BELT + 0.16, EAVES - 0.1, [[from + 0.13, from + 0.2, 0.16]]);
    strip(b, 'yellow', leaf, [[from + 0.06, 1.32], [to - 0.06, 1.32]], 0.09, { proud: 0.024 });
  }
  strip(b, 'black', outer, [[back - 0.02, 1.0], [back - 0.02, EAVES + 0.02], [front + 0.02, EAVES + 0.02], [front + 0.02, 1.0]], 0.05, { proud: 0.014, sunk: 0.05 });
  b.box('lampOrange', [0.05, 0.07, 0.16], [s * 1.31, 3.06, middle]);
}

function sides(b) {
  for (const s of SIDES) {
    const low = sideOf((z, way) => section(z, way), s), high = (z, y, lift = 0) => [s * (follow(WIDTH, z) + lift), y, z];
    for (const opening of DOORS) door(b, s, opening);
    // Between the doors: posts, a window with a sliding top, ribs and the coloured bands.
    const walls = [[-4.28, DOORS[0][0]], [DOORS[0][1], DOORS[1][0]], [DOORS[1][1], DOORS[2][0]], [DOORS[2][1], 4.28]];
    walls.forEach(([from, to], i) => {
      const [back, front] = PANES[i];
      for (const [p, q] of [[from + 0.02, back], [front, to - 0.02]]) patch(b, 'steel', high, oblong(p, BELT - 0.02, q, EAVES + 0.03), { proud: 0, sunk: 0.06 });
      strip(b, 'black', high, oblong(back + 0.02, BELT + 0.05, front - 0.02, EAVES - 0.02), 0.06, { closed: true, proud: 0.016, sunk: 0.04 });
      b.box('black', [0.03, 0.03, front - back], [s * 1.285, 2.55, (back + front) / 2]);
      glare(b, high, BELT + 0.08, EAVES - 0.05, [[back + 0.15, back + 0.32, 0.3], [back + 0.4, back + 0.44, 0.3]]);
      strip(b, 'pink', low, [[from + 0.03, 1.36], [to - 0.03, 1.36]], 0.2, { proud: 0.01 });
      strip(b, 'yellow', low, [[from + 0.03, 1.5], [to - 0.03, 1.5]], 0.05, { proud: 0.016 });
      for (const y of [1.1, 1.19, 1.68]) strip(b, 'steel', low, [[from + 0.03, y], [to - 0.03, y]], 0.03, { proud: 0.02 });
    });
    // Rust runs down from a door sill; someone scratched the end panel.
    patch(b, 'rust', low, [[0.62, 1.02], [0.98, 1.02], [0.93, 1.1], [0.84, 1.07], [0.76, 1.22], [0.66, 1.13]], { proud: 0.024 });
    // Grime off the track, stickers, and a kicked-in crease.
    for (const [from, to] of [[-4.2, -3.05], [-1.85, -0.6], [0.6, 1.85], [3.05, 4.2]]) mud(b, low, [from, to], 0.935, 0.12, from * s, 'plum');
    const overRibs = (z, y, lift) => low(z, y, lift + 0.02);
    sticker(b, overRibs, [s * 3.75, 1.22], 0.1, 'eye', { flip: -s, tilt: 0.15 });
    sticker(b, overRibs, [s * -1.3, 1.24], 0.09, 'sun', { flip: -s });
    sticker(b, overRibs, [s * 1.45, 1.36], 0.07, 'fish', { flip: -s, tilt: -0.2 });
    strip(b, 'black', low, [[-3.9, 1.25], [-3.6, 1.2], [-3.3, 1.24]], [0.004, 0.022, 0.004], { proud: 0.024 });
    // A bench along each wall, seen as a row of backs.
    for (const z of [-3.65, -1.22, 1.22, 3.65]) b.box('orange', [0.12, 0.28, 0.9], [s * 1.08, BELT + 0.12, z]);
  }
  for (const z of [-2.45, -1.2, 0, 1.2, 2.45]) b.box('steel', [0.04, EAVES - BELT, 0.04], [0, (BELT + EAVES) / 2, z]);
}

function face(b, way) {
  const front = plane([0, 0, way * END], [way, 0, 0], [0, 1, 0]);
  for (const s of SIDES) {
    // Posts at the corners and beside the door leave a window for the driver on either side.
    loft(b, 'steel', [BELT - 0.03, EAVES + 0.05].map(y => [[0.96, END], ...WIDTH.filter(([z]) => z > 4).map(([z, x]) => [x, z]).reverse(), [1.3, 4.05], [1.2, 4.05], [0.96, 4.44]].map(([x, z]) => [s * x, y, way * z])));
    patch(b, 'steel', front, oblong(s * 0.45 - 0.05, BELT - 0.02, s * 0.45 + 0.05, EAVES + 0.03), { proud: 0, sunk: 0.08 });
    strip(b, 'black', front, oblong(s * 0.73 - 0.2, BELT + 0.06, s * 0.73 + 0.2, EAVES - 0.03), 0.06, { closed: true, proud: 0.02, sunk: 0.04 });
    glare(b, front, BELT + 0.09, EAVES - 0.06, [[s * 0.73 - 0.14, s * 0.73 - 0.02, 0.14]]);
    patch(b, 'black', front, oblong(s * 0.77 - 0.2, 1.1, s * 0.77 + 0.2, 1.36), { proud: 0.014 });
    roundLamp(b, way > 0 ? 'lampYellow' : 'lampRed', 0.1, [s * 0.77, 1.23, way * (END + 0.02)], way);
    strip(b, 'pink', front, [[s * 0.44, 1.52], [s * 1.08, 1.52]], 0.16, { proud: 0.01 });
    strip(b, 'yellow', front, [[s * 0.44, 1.65], [s * 1.08, 1.65]], 0.05, { proud: 0.016 });
    b.box('steel', [0.03, 1.5, 0.03], [s * 0.47, 1.85, way * (END + 0.07)]);
    b.box(way > 0 ? 'lampRed' : 'lampYellow', [0.14, 0.08, 0.05], [s * 0.9, 3.14, way * (END - 0.03)]);
  }
  // The door between the cars, with its pane, handle and kick plate.
  patch(b, 'navy', front, oblong(-0.38, 0.98, 0.38, BELT + 0.12), { proud: 0.02, sunk: 0.05 });
  strip(b, 'navy', front, oblong(-0.31, BELT + 0.15, 0.31, EAVES - 0.05), 0.14, { closed: true, proud: 0.02, sunk: 0.05 });
  glare(b, front, BELT + 0.23, EAVES - 0.12, [[-0.18, -0.06, 0.14]]);
  strip(b, 'steel', front, [[-0.34, 1.1], [0.34, 1.1]], 0.16, { proud: 0.032 });
  strip(b, 'yellow', front, [[0.22, 1.6], [0.3, 1.6]], 0.04, { proud: 0.05 });
  // The line's sign: a pink board and a number in a lamp.
  patch(b, 'black', front, oblong(-0.66, 2.95, 0.66, 3.26), { proud: 0.05, sunk: 0.15 });
  const board = (u, v, lift) => front(u, v, lift + 0.05);
  patch(b, 'lampPink', board, oblong(-0.62, 2.985, 0.24, 3.225), { proud: 0.012 });
  patch(b, 'lampOrange', board, arc(0.12, 0, Math.PI * 23 / 12, 23, [0.45, 3.105]), { proud: 0.012 });
  lettering(b, 'black', (u, v, lift) => board(u, v, lift + 0.012), '7', [0.45, 3.105], 0.14);
  [0.24, 0.1, 0.18].reduce((x, w) => (patch(b, 'paper', board, oblong(x, 3.06, x + w, 3.15), { proud: 0.02 }), x + w + 0.07), -0.52);
  // Coupler and buffer beam.
  b.box('black', [2.1, 0.2, 0.2], [0, 0.86, way * (END - 0.06)]).box('steel', [0.28, 0.24, 0.5], [0, 0.72, way * (END + 0.02)]).box('black', [0.36, 0.14, 0.12], [0, 0.72, way * (END + 0.17)]);
}

function underneath(b) {
  b.box('black', [2.0, 0.3, 8.6], [0, 0.84, 0]);
  for (const [z, long] of [[-0.75, 1.1], [0.6, 0.9]]) for (const s of SIDES) {
    b.box('navy', [0.4, 0.42, long], [s * 0.96, 0.62, z]);
    b.box('steel', [0.03, 0.05, long * 0.8], [s * 1.17, 0.7, z]);
  }
  for (const truck of [-3.0, 3.0]) for (const s of SIDES) {
    // Side frame with springs between the two wheels.
    b.profile('steel', [[truck - 0.86, 0.42], [truck - 0.86, 0.56], [truck - 0.3, 0.52], [truck - 0.24, 0.4], [truck + 0.24, 0.4], [truck + 0.3, 0.52], [truck + 0.86, 0.56], [truck + 0.86, 0.42], [truck + 0.3, 0.26], [truck - 0.3, 0.26]], 0.1, [s * 1.0, 0, 0]);
    for (const step of [-0.13, 0.13]) b.tube('yellow', 0.07, 0.07, 0.24, [s * 1.0, 0.52, truck + step], [0, 0, 0], 14);
    for (const step of [-0.5, 0.5]) {
      spun(b, 'black', [[0, -0.09], [0.4, -0.09], [0.36, -0.03], [0.345, 0.05], [0.29, 0.05], [0.27, 0.0], [0.13, 0.03], [0, 0.03]], [s * 0.86, 0.4, truck + step], [0, 0, -s * HALF], 40);
      b.box('black', [0.1, 0.2, 0.22], [s * 1.05, 0.44, truck + step]);
      b.box('steel', [0.05, 0.1, 0.1], [s * 1.11, 0.44, truck + step]);
    }
  }
}

export function subwayCar(b) {
  shell(b);
  sides(b);
  for (const way of SIDES) face(b, way);
  underneath(b);
}
