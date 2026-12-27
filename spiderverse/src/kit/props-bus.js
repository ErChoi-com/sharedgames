// City kit: the bus. A tall box with soft corners; one looks right through it, past the seats and the poles.
// Metres, y up, standing on y = 0, front facing +z. Its doors are on its right, at -x.
import { SIDES, arc } from './builder.js';
import {
  archEdge, archLip, body, follow, glare, lettering, loft, mud, numberPlate, oblong, patch, plane, roadWheel, roundLamp, seat, sideOf, softened, steeringWheel, sticker, strip,
} from './vehicle-parts.js';

const HALF_LENGTH = 4.8, AXLES = [-2.9, 2.95], WHEEL = 0.5, ARCH = 0.6, SILL = 0.32;
const BELT = 1.48, EAVES = 2.62, ROOF = 3.12;
const DOORS = [[-0.62, 0.62], [3.72, 4.5]], RECESS = 0.07;

// Half the width along z: the corners are round when seen from above.
const WIDTH = [[-HALF_LENGTH, 1.03], [-4.785, 1.11], [-4.74, 1.18], [-4.66, 1.225], [-4.5, 1.25], [4.5, 1.25], [4.63, 1.232], [4.73, 1.185], [4.79, 1.11], [HALF_LENGTH + 0.02, 0.98]];
const doorAt = z => DOORS.some(([back, front]) => z > back && z < front);

function section(z, s, stepped) {
  const inDoor = s < 0 && (stepped ?? doorAt(z)), w = follow(WIDTH, z) - (inDoor ? RECESS : 0);
  const near = AXLES.map(axle => ARCH ** 2 - (z - axle) ** 2).find(rest => rest > 0);
  const low = near ? Math.max(SILL, WHEEL + Math.sqrt(near)) : SILL + (inDoor ? 0.05 : 0);
  return [[w - 0.05, low], [w - 0.015, low + 0.02], [w, Math.max(0.42, low + 0.06)], [w, 1.2], [w, BELT - (inDoor ? 0.01 : 0)]];
}

function lowerBody(b) {
  const plain = [...WIDTH.map(([z]) => z), ...AXLES.flatMap(axle => archEdge([axle, WHEEL], ARCH, SILL).map(([z]) => z))].filter(z => !DOORS.flat().includes(z));
  const steps = DOORS.flatMap(([back, front]) => [[back, false], [back, true], [front, true], [front, false]]);
  // Sorting keeps the order of stations that share a z.
  body(b, 'navy', [...plain.map(z => [z]), ...steps].sort((p, q) => p[0] - q[0]), section, () => BELT);
  b.box('black', [1.9, 0.6, 9.0], [0, 0.6, 0]).box('plum', [2.2, 0.03, 9.2], [0, BELT + 0.005, 0]);
}

function roof(b) {
  const ends = [[-HALF_LENGTH, 1.03, -0.16], [-4.77, 1.12, -0.09], [-4.68, 1.2, -0.035], [-4.55, 1.24, -0.008], [-4.4, 1.25, 0], [4.36, 1.25, 0], [4.52, 1.24, -0.006], [4.64, 1.2, -0.028], [4.73, 1.12, -0.07], [4.77, 1.03, -0.12]];
  loft(b, 'teal', ends.map(([z, w, drop]) => {
    const half = softened([[w - 0.06, EAVES], [w, EAVES + 0.05], [w - 0.02, 2.86], [w - 0.12, 3.02 + drop * 0.7], [w - 0.36, ROOF + drop], [0, ROOF + 0.03 + drop]]);
    return [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  }));
  for (const s of SIDES) b.box('lampYellow', [0.22, 0.03, 8.4], [s * 0.62, EAVES - 0.01, -0.1]);
  // On top: the cooler with its fins, a hatch, and lamps along the front edge.
  b.profile('steel', [[-3.9, 3.05], [-3.75, 3.38], [-1.55, 3.38], [-1.3, 3.05]], 1.7, [0, 0, 0]);
  for (let i = 0; i < 5; i++) b.box('black', [1.3, 0.03, 0.12], [0, 3.385, -3.4 + i * 0.36]);
  b.profile('steel', [[0.9, 3.05], [0.95, 3.24], [1.95, 3.24], [2.0, 3.05]], 1.1, [0, 0, 0]);
  for (let i = 0; i < 3; i++) b.box('lampOrange', [0.16, 0.06, 0.1], [(i - 1) * 0.5, ROOF - 0.03, 4.6]);
}

// One pane per entry, [back, front] along z.
const PANES = { '-1': [[-4.3, -2.62], [-2.52, -0.74], [0.74, 2.15], [2.25, 3.6]], 1: [[-4.3, -2.65], [-2.55, -0.9], [-0.8, 0.85], [0.95, 2.6], [2.7, 4.42]] };

function windows(b, s) {
  const side = (z, y, lift = 0) => [s * (follow(WIDTH, z) - 0.012 + lift), y, z];
  const low = BELT + 0.05, high = EAVES - 0.02;
  const panes = PANES[s], edges = panes.flat();
  // The posts between the panes are dark, so that the windows read as one long band.
  for (let i = 1; i < edges.length - 1; i += 2) {
    const [back, front] = [edges[i], edges[i + 1]];
    if (front - back < 0.5) patch(b, 'black', side, oblong(back - 0.03, BELT - 0.02, front + 0.03, EAVES + 0.02), { proud: 0, sunk: 0.05 });
  }
  patch(b, 'teal', side, oblong(-4.6, BELT - 0.02, -4.27, EAVES + 0.02), { proud: 0.006, sunk: 0.05 });
  panes.forEach(([back, front], i) => {
    strip(b, 'black', side, oblong(back, low, front, high), 0.05, { closed: true, proud: 0.016, sunk: 0.03 });
    const start = back + 0.12 + (i * 0.37 % 0.3);
    glare(b, side, low + 0.02, high - 0.02, [[start, start + 0.17, 0.3]]);
  });
  // The upper part of each pane slides; one bar serves the whole row.
  for (const [back, front] of s < 0 ? [[-4.3, -0.74], [0.74, 3.6]] : [[-4.3, 4.4]]) b.box('black', [0.03, 0.03, front - back], [s * 1.225, 2.3, (back + front) / 2]);
  strip(b, 'steel', side, s < 0 ? [[-4.4, BELT + 0.005], [-0.66, BELT + 0.005]] : [[-4.4, BELT + 0.005], [4.4, BELT + 0.005]], 0.03, { proud: 0.03 });
}

function door(b, [back, front]) {
  const leaf = (z, y, lift = 0) => [-(1.25 - RECESS + lift), y, z], outer = (z, y, lift = 0) => [-(1.25 + lift), y, z], middle = (back + front) / 2;
  for (const [from, to] of [[back, middle], [middle, front]]) {
    strip(b, 'black', leaf, oblong(from + 0.045, 0.44, to - 0.045, EAVES - 0.04), 0.08, { closed: true, proud: 0.03 });
    patch(b, 'glass', leaf, oblong(from + 0.08, 0.72, to - 0.08, BELT), { proud: 0.012 });
    glare(b, (z, y, lift) => leaf(z, y, lift + 0.012), 0.74, EAVES - 0.1, [[from + 0.1, from + 0.16, 0.12]]);
    const grip = middle + Math.sign(from + to - 2 * middle) * 0.1;
    b.box('brass', [0.025, 0.8, 0.025], leaf(grip, 1.5, 0.06));
  }
  strip(b, 'yellow', outer, [[back - 0.02, 0.36], [back - 0.02, EAVES + 0.03], [front + 0.02, EAVES + 0.03], [front + 0.02, 0.36]], 0.05, { proud: 0.018, sunk: 0.05 });
  b.box('steel', [0.12, 0.05, front - back], [-1.21, 0.38, middle]);
}

function sides(b) {
  for (const s of SIDES) {
    const side = sideOf((z, way) => section(z, way, false), s);
    windows(b, s);
    for (const axle of AXLES) {
      archLip(b, 'black', side, archEdge([axle, WHEEL], ARCH, SILL + 0.03));
      roadWheel(b, [s * 1.09, WHEEL, axle], WHEEL, 0.3, s, { trim: null, slots: 5, turn: axle * s });
    }
    // Two bands that leap up behind the front wheel, broken by the doors.
    const runs = s < 0 ? [[-4.72, -0.68], [0.68, 3.67]] : [[-4.72, 4.7]];
    for (const [back, front] of runs) {
      const wave = z => 1.13 + 0.14 * Math.max(0, Math.min(1, (z - 0.9) / 0.9)), line = lift => [back, ...WIDTH.map(([z]) => z), 0.9, 1.8, front].filter((z, i, all) => z >= back && z <= front && all.indexOf(z) === i).sort((p, q) => p - q).map(z => [z, wave(z) + lift]);
      strip(b, 'pink', side, line(0), 0.2, { proud: 0.008 });
      strip(b, 'yellow', side, line(0.14), 0.045, { proud: 0.014 });
    }
    // Panels in the skirt, a filler flap, and what the kerb has done.
    for (const z of s < 0 ? [-1.2, 1.4] : [1.95, 4.1]) strip(b, 'black', side, [[z, 0.4], [z, 1.01]], 0.018, { proud: 0.004 });
    strip(b, 'steel', side, [[-2.25, 0.46], [s < 0 ? -0.68 : 2.3, 0.46]], 0.06, { proud: 0.02 });
    patch(b, 'rust', side, [[-1.86, 0.4], [-1.3, 0.4], [-1.42, 0.5], [-1.55, 0.47], [-1.63, 0.6], [-1.76, 0.55]], { proud: 0.006 });
    for (const [z, y, long] of [[1.4, 0.72, 0.6], [1.5, 0.67, 0.3]]) strip(b, 'sky', side, [[z, y], [z + long, y + 0.05]], [0.02, 0.004], { proud: 0.005 });
    lettering(b, 'paper', (u, v, lift) => side(-s * u, v, lift), '472', [s * 3.98, 0.82], 0.26);
    // Mirrors on long bent arms, like feelers.
    b.path('black', 0.032, [[s * 1.05, 2.92, 4.6], [s * 1.38, 2.95, 5.0], [s * 1.42, 2.6, 5.08]], 6);
    b.box('black', [0.25, 0.52, 0.11], [s * 1.42, 2.42, 5.08], [0, s * 0.15, 0]).box('sky', [0.2, 0.44, 0.02], [s * 1.415, 2.42, 5.02], [0, s * 0.15, 0]);
  }
  // Mud, stickers, and the crease a bollard left behind the front wheel.
  for (const s of SIDES) {
    const side = sideOf((z, way) => section(z, way, false), s);
    for (const [from, to, high] of s < 0 ? [[-4.6, -3.55, 0.22], [-2.22, -0.7, 0.14], [0.7, 2.3, 0.18]] : [[-4.6, -3.55, 0.2], [-2.22, 2.3, 0.13], [3.6, 4.4, 0.16]]) mud(b, side, [from, to], 0.35, high, from + s);
    strip(b, 'black', side, [[1.55, 0.86], [1.85, 0.8], [2.2, 0.83]].map(([z, y]) => [s < 0 ? z : z + 2.05, y]), [0.003, 0.022, 0.003], { proud: 0.004 });
  }
  sticker(b, sideOf((z, way) => section(z, way, false), 1), [4.12, 0.8], 0.12, 'eye', { flip: -1 });
  sticker(b, sideOf((z, way) => section(z, way, false), -1), [-1.05, 0.72], 0.12, 'sun', { tilt: 0.2 });
  sticker(b, plane([0, 0, -HALF_LENGTH], [-1, 0, 0], [0, 1, 0]), [0.45, 1.44], 0.05, 'fish');
  // A poster between the wheels on the street side: a paper sun over waves.
  const side = sideOf(section, 1);
  patch(b, 'paper', side, oblong(-1.7, 0.56, 1.75, 1.0), { proud: 0.016 });
  patch(b, 'orange', side, arc(0.34, 0, Math.PI, 20, [0.9, 0.62]), { proud: 0.024 });
  for (const [y, ink, from] of [[0.64, 'teal', -1.6], [0.76, 'violet', -1.35], [0.88, 'teal', -0.9]]) strip(b, ink, side, [[from, y], [from + 0.5, y + 0.05], [from + 1.0, y - 0.02], [from + 1.6, y + 0.02]], [0.02, 0.09, 0.08, 0.01], { proud: 0.024 });
}

function front(b) {
  // The windscreen leans back a little; corner posts carry the roof.
  const pane = plane([0, BELT, 4.8], [1, 0, 0], [0, EAVES - BELT, -0.05]), face = plane([0, 0, HALF_LENGTH + 0.02], [1, 0, 0], [0, 1, 0]);
  const height = EAVES - BELT;
  for (const s of SIDES) {
    loft(b, 'teal', [[BELT - 0.03, 0], [EAVES + 0.06, -0.05]].map(([y, back]) => [...WIDTH.filter(([z]) => z >= 4.5).map(([z, x]) => [x, z]).reverse(), [1.19, 4.46], [0.96, 4.74]].map(([x, z]) => [s * x, y, z + back])));
    roundLamp(b, 'lampYellow', 0.125, [s * 0.8, 0.93, HALF_LENGTH + 0.03]);
    roundLamp(b, 'lampYellow', 0.085, [s * 0.5, 0.93, HALF_LENGTH + 0.03], 1, 24);
  }
  strip(b, 'black', pane, oblong(-1.0, 0.0, 1.0, height), 0.06, { closed: true, proud: 0.03, sunk: 0.04 });
  strip(b, 'black', pane, [[0, 0], [0, height]], 0.045, { proud: 0.024, sunk: 0.03 });
  glare(b, pane, 0.05, height - 0.05, [[-0.72, -0.5, 0.4], [-0.42, -0.36, 0.4], [0.3, 0.48, 0.4]]);
  for (const s of SIDES) strip(b, 'black', pane, [[s * 0.12, 0.02], [s * 0.75, 0.2]], 0.026, { proud: 0.05, sunk: -0.03 });
  // Lamps sit in a dark mask; under it grille, bumper and plate.
  patch(b, 'black', face, [[-0.97, 0.78], [0.97, 0.78], [0.97, 1.08], [0.6, 1.08], [0.5, 1.16], [-0.5, 1.16], [-0.6, 1.08], [-0.97, 1.08]], { proud: 0.012 });
  for (let i = 0; i < 4; i++) strip(b, 'steel', face, [[-0.33, 0.84 + i * 0.075], [0.33, 0.84 + i * 0.075]], 0.028, { proud: 0.035 });
  patch(b, 'yellow', face, [[-0.13, 1.3], [0, 1.2], [0.13, 1.3], [0, 1.4]], { proud: 0.03 });
  strip(b, 'pink', face, [[-0.97, 1.27], [-0.24, 1.27]], 0.13, { proud: 0.008 });
  strip(b, 'pink', face, [[0.24, 1.27], [0.97, 1.27]], 0.13, { proud: 0.008 });
  const sign = plane([0, 2.84, 4.79], [1, 0, 0], [0, 1, 0]);
  patch(b, 'black', sign, oblong(-1.0, -0.17, 1.0, 0.17), { proud: 0.03, sunk: 0.1 });
  const board = (u, v, lift) => sign(u, v, lift + 0.03);
  lettering(b, 'lampOrange', board, '472', [-0.68, 0], 0.22, 0.045);
  // Where it goes is a row of blocks, not a word.
  [0.34, 0.14, 0.26, 0.14].reduce((x, w) => (patch(b, 'lampOrange', board, oblong(x, -0.08, x + w, 0.08), { proud: 0.008 }), x + w + 0.08), -0.24);
  numberPlate(b, plane([0, 0, 4.98], [1, 0, 0], [0, 1, 0]), [0, 0.52], 'C7-T');
}

function back(b) {
  const face = plane([0, 0, -HALF_LENGTH], [-1, 0, 0], [0, 1, 0]);
  for (const s of SIDES) {
    loft(b, 'teal', [BELT - 0.03, EAVES + 0.06].map(y => [[0.74, -4.8], ...WIDTH.filter(([z]) => z <= -4.5).map(([z, x]) => [x, z]), [1.19, -4.4], [0.74, -4.72]].map(([x, z]) => [s * x, y, z])));
    patch(b, 'black', face, oblong(s * 0.93 - 0.12, 0.74, s * 0.93 + 0.12, 1.42), { proud: 0.014 });
    for (const [ink, y, tall] of [['lampRed', 1.27, 0.24], ['lampOrange', 1.04, 0.14], ['paper', 0.87, 0.12]]) patch(b, ink, face, oblong(s * 0.93 - 0.09, y - tall / 2, s * 0.93 + 0.09, y + tall / 2), { proud: 0.034 });
  }
  strip(b, 'black', face, oblong(-0.74, BELT + 0.04, 0.74, EAVES), 0.06, { closed: true, proud: 0.02, sunk: 0.04 });
  glare(b, face, BELT + 0.07, EAVES - 0.03, [[-0.4, -0.2, 0.34], [-0.12, -0.06, 0.34]]);
  strip(b, 'black', face, oblong(-0.7, 0.74, 0.7, 1.4), 0.022, { closed: true, proud: 0.005 });
  for (let i = 0; i < 4; i++) strip(b, 'black', face, [[-0.58, 1.0 + i * 0.1], [0.58, 1.0 + i * 0.1]], 0.04, { proud: 0.008 });
  numberPlate(b, face, [0, 0.84], 'C7-T');
  b.rod('steel', 0.05, [0.7, 0.3, -4.4], [0.7, 0.28, -4.95], 8);
}

function bumper(b, way) {
  const corner = [[1.0, 4.93], [1.12, 4.905], [1.2, 4.84], [1.245, 4.74], [1.265, 4.6], [1.27, 4.36]];
  const line = [...corner.toReversed().map(([x, z]) => [-x, z]), ...corner];
  const ring = (low, high, out) => line.map(([x, z]) => [[x * 0.93, low, z - 0.09], [x * (1 + out), low + 0.03, z + out], [x * (1 + out), high - 0.04, z + out], [x * 0.93, high, z - 0.09]].map(([u, y, v]) => [u, y, way * v]));
  loft(b, 'steel', ring(0.34, 0.66, 0));
  loft(b, 'black', ring(0.4, 0.47, 0.014));
}

function inside(b) {
  for (let i = 0; i < 6; i++) {
    const z = -4.0 + i * 1.12;
    for (const s of SIDES) if (!(s < 0 && Math.abs(z) < 0.75)) b.box(i % 2 ? 'teal' : 'orange', [0.86, 0.42, 0.1], [s * 0.72, BELT + 0.17, z], [-0.14, 0, 0]);
  }
  for (const [x, z] of [[-0.62, -0.85], [-0.62, 0.85], [0.3, 0.2], [0.3, 2.2], [-0.62, 3.4]]) b.box('yellow', [0.04, EAVES - BELT, 0.04], [x, (BELT + EAVES) / 2, z]);
  // The driver's corner, on the street side.
  seat(b, 'rust', [0.6, BELT - 0.05, 3.65], 0.5, 0.42);
  steeringWheel(b, [0.6, BELT + 0.24, 4.3], 0.24, 0.9);
  b.box('black', [1.9, 0.14, 0.26], [0, BELT + 0.07, 4.58]);
}

export function cityBus(b) {
  lowerBody(b);
  roof(b);
  sides(b);
  for (const opening of DOORS) door(b, opening);
  front(b);
  back(b);
  for (const way of SIDES) bumper(b, way);
  inside(b);
}
