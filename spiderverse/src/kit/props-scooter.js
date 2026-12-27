// City kit: the courier's scooter. Round cowls, a curved leg shield, and a parcel box that is too big for it.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import {
  archEdge, body, every, flow, follow, lettering, loft, mud, numberPlate, oblong, patch, plane, roadWheel, roundLamp, sideOf, softened, stationsOf, sticker, strip,
} from './vehicle-parts.js';

const AXLE = 0.68, WHEEL = 0.275;
const TAILWARD = [[-1.06, 0.08], [-1.03, 0.13], [-0.96, 0.175], [-0.8, 0.22], [-0.5, 0.235], [-0.2, 0.2], [0.0, 0.14]];      // half the width of the cowl
const RIDGE = [[-1.06, 0.72], [-1.03, 0.755], [-0.96, 0.795], [-0.8, 0.835], [-0.5, 0.84], [0.0, 0.8]];

function cowlSection(z) {
  const w = flow(TAILWARD, z), top = flow(RIDGE, z), rest = 0.335 ** 2 - (z + AXLE) ** 2;
  const low = Math.max(follow([[-1.06, 0.6], [-1.0, 0.54], [-0.95, 0.34], [-0.3, 0.27], [0, 0.27]], z), rest > 0 ? WHEEL + Math.sqrt(rest) : 0);
  return softened([[w * 0.8, low], [w, low + (top - low) * 0.3], [w, low + (top - low) * 0.62], [w * 0.84, low + (top - low) * 0.88], [w * 0.6, top]]);
}

function cowl(b) {
  const arch = archEdge([-AXLE, WHEEL], 0.334, 0.3).map(([z]) => z);
  body(b, 'teal', stationsOf([...TAILWARD.map(([z]) => z), -1.0, -0.95, ...every(0.06, -0.3, 0)], arch), cowlSection, z => flow(RIDGE, z) + 0.01);
  for (const s of SIDES) {
    const side = sideOf(cowlSection, s, 0.06);
    mud(b, side, [-0.32, -0.03], 0.275, 0.07, s + 2);
    strip(b, 'paper', side, [[-0.94, 0.7], [-0.5, 0.71], [-0.1, 0.68]], [0.03, 0.075, 0.02], { proud: 0.01 });
    for (let i = 0; i < 4; i++) strip(b, 'black', side, [[-0.34 + i * 0.065, 0.45 + i * 0.005], [-0.31 + i * 0.065, 0.58]], 0.022, { proud: 0.006 });
    strip(b, 'steel', side, [[-0.38, 0.32], [-0.02, 0.32]], 0.025, { proud: 0.02 });
    b.box('lampOrange', [0.05, 0.06, 0.07], [s * 0.2, 0.7, -1.0]);
  }
  patch(b, 'rust', sideOf(cowlSection, 1), [[-0.28, 0.35], [-0.1, 0.35], [-0.14, 0.4], [-0.2, 0.385], [-0.25, 0.43]], { proud: 0.005 });
  sticker(b, sideOf(cowlSection, 1), [-0.47, 0.63], 0.035, 'eye', { flip: -1 });
  sticker(b, sideOf(cowlSection, -1), [-0.83, 0.61], 0.04, 'sun');
  // The saddle, with a seam where the passenger starts.
  loft(b, 'black', [[-0.84, 0.1, 0.9], [-0.78, 0.15, 0.95], [-0.5, 0.165, 0.955], [-0.4, 0.165, 0.925], [-0.1, 0.13, 0.925], [0.04, 0.08, 0.9]].map(([z, w, top]) =>
    [[w, 0.83], [w + 0.015, top - 0.045], [w - 0.03, top], [0.03 - w, top], [-w - 0.015, top - 0.045], [-w, 0.83]].map(([x, y]) => [x, y, z])));
  b.box('paper', [0.34, 0.018, 0.018], [0, 0.94, -0.45]);
}

function shield(b) {
  // Rows from the floor up: half width, height, z of the middle; the edges bend backwards.
  const rows = [[0.2, 0.25, 0.36], [0.25, 0.36, 0.42], [0.27, 0.62, 0.47], [0.25, 0.86, 0.46], [0.17, 1.02, 0.42], [0.1, 1.12, 0.39]];
  const across = [[-1, -0.09], [-0.62, -0.02], [0, 0.02], [0.62, -0.02], [1, -0.09]];
  const fine = softened(softened(rows)), bent = softened(softened(across));
  loft(b, 'teal', fine.map(([w, y, z]) => [...bent.map(([x, bend]) => [x * w, y, z + bend + 0.035]), ...bent.toReversed().map(([x, bend]) => [x * w, y, z + bend])]));
  for (const s of SIDES) b.path('steel', 0.012, rows.slice(1).map(([w, y, z]) => [s * w, y, z - 0.07]), 5);
  const at = (x, y, lift = 0) => [x, y, follow(rows.map(([, height, z]) => [height, z]), y) + 0.05 - Math.abs(x) * 0.12 + lift];
  strip(b, 'paper', at, [[0, 0.5], [0, 0.62], [0, 0.86], [0, 0.98]], [0.05, 0.1, 0.13, 0.06], { proud: 0.016 });
  for (let i = 0; i < 3; i++) strip(b, 'black', at, [[-0.035, 0.68 + i * 0.06], [0.035, 0.68 + i * 0.06]], 0.02, { proud: 0.024 });
  for (const s of SIDES) roundLamp(b, 'lampOrange', 0.035, [s * 0.18, 0.88, 0.495], 1, 20);
  // Floor board with rubber ribs.
  b.box('teal', [0.4, 0.07, 0.62], [0, 0.275, 0.15]);
  for (const x of [-0.13, -0.045, 0.045, 0.13]) b.box('black', [0.035, 0.02, 0.44], [x, 0.317, 0.15]);
}

function steering(b) {
  for (const s of SIDES) b.rod('steel', 0.024, [s * 0.105, WHEEL, AXLE], [s * 0.07, 0.62, 0.55], 7);
  // The mudguard: a hood that follows the wheel.
  loft(b, 'teal', Array.from({ length: 27 }, (_, i) => {
    const a = 0.12 + i * 0.1, w = 0.1 - 0.05 * Math.max(0, 1 - i / 6) ** 2, out = r => [WHEEL + Math.sin(a) * r, AXLE + Math.cos(a) * r];
    return softened([[w, 0.3], [w, 0.345], [w * 0.5, 0.375], [-w * 0.5, 0.375], [-w, 0.345], [-w, 0.3]]).map(([x, r]) => [x, ...out(r)]);
  }));
  b.rod('steel', 0.03, [0, 0.62, 0.55], [0, 1.1, 0.42], 8);
  loft(b, 'teal', [[0.3, 0.06, 1.13, 1.2], [0.36, 0.12, 1.06, 1.27], [0.52, 0.145, 1.03, 1.31], [0.585, 0.135, 1.04, 1.3]].map(([z, w, low, high]) =>
    softened([[-w * 0.6, low], [w * 0.6, low], [w, low + (high - low) * 0.35], [w * 0.85, high - 0.04], [w * 0.4, high], [-w * 0.4, high], [-w * 0.85, high - 0.04], [-w, low + (high - low) * 0.35]]).map(([x, y]) => [x, y, z])));
  roundLamp(b, 'lampYellow', 0.105, [0, 1.165, 0.6]);
  patch(b, 'paper', plane([0, 1.285, 0.42], [-1, 0, 0], [0, 0.2, 1]), oblong(-0.05, -0.05, 0.05, 0.05), { proud: 0.012 });
  for (const s of SIDES) {
    b.rod('steel', 0.018, [s * 0.1, 1.17, 0.42], [s * 0.3, 1.2, 0.38], 6).rod('black', 0.03, [s * 0.27, 1.196, 0.385], [s * 0.45, 1.21, 0.33], 8);
    b.rod('steel', 0.008, [s * 0.26, 1.2, 0.41], [s * 0.42, 1.21, 0.42], 4);
    b.rod('steel', 0.01, [s * 0.24, 1.2, 0.39], [s * 0.36, 1.45, 0.38], 5);
    b.turned('black', [[0, -0.025], [0.05, -0.02], [0.085, 0.01], [0.08, 0.018], [0, 0.018]], [s * 0.37, 1.5, 0.385], [-HALF, 0, 0], 28);
    b.tube('sky', 0.068, 0.068, 0.012, [s * 0.37, 1.5, 0.365], [HALF, 0, 0], 28);
  }
}

function load(b) {
  for (const s of SIDES) b.path('steel', 0.013, [[s * 0.13, 0.82, -0.8], [s * 0.14, 0.9, -0.92], [s * 0.14, 0.9, -1.16]], 5);
  loft(b, 'pink', [[0.925, 0.2], [0.95, 0.225], [1.2, 0.235]].map(([y, w]) => oblong(-w, -w, w, w).map(([x, z]) => [x, y, z - 0.97])));
  loft(b, 'pink', [[1.21, 0.25], [1.29, 0.25], [1.335, 0.2]].map(([y, w]) => oblong(-w, -w, w, w).map(([x, z]) => [x, y, z - 0.97])));
  b.box('black', [0.49, 0.02, 0.49], [0, 1.205, -0.97]).box('steel', [0.08, 0.09, 0.03], [0, 1.2, -1.215]);
  for (const s of SIDES) {
    const side = (z, y, lift = 0) => [s * (0.226 + (y - 0.95) * 0.04 + lift), y, z - 0.97];
    patch(b, 'yellow', side, oblong(-0.09, 1.0, 0.09, 1.16), { proud: 0.008 });
    strip(b, 'violet', side, [[0, 1.0], [0, 1.16]], 0.035, { proud: 0.014 });
    for (const [y, long] of [[1.13, 0.07], [1.08, 0.09], [1.03, 0.05]]) strip(b, 'paper', side, [[-0.11, y], [-0.11 - long, y]], [0.026, 0.01], { proud: 0.008 });
  }
  sticker(b, (x, z, lift = 0) => [-x, 1.335 + lift, -0.97 - z], [0.05, 0.02], 0.09, 'fish', { tilt: 0.4 });
  const rear = plane([0, 0, -1.204], [-1, 0, 0], [0, 1, 0]);
  strip(b, 'paper', rear, [[-0.18, 1.0], [0.18, 1.0]], 0.04, { proud: 0.012 });
  lettering(b, 'paper', rear, 'ZIK', [0, 1.09], 0.1);
  b.box('black', [0.24, 0.12, 0.04], [0, 0.68, -1.06]).box('lampRed', [0.2, 0.08, 0.04], [0, 0.685, -1.08]);
  b.box('black', [0.05, 0.2, 0.02], [0, 0.56, -1.07], [0.2, 0, 0]);
  const plate = plane([0, 0.49, -1.1], [-1, 0, 0], [0, 1, 0]);
  numberPlate(b, (u, v, lift) => plate(u * 0.6, v * 0.9, lift * 0.5), [0, 0], 'K-27');
}

export function scooter(b) {
  // Each wheel is two thin ones back to back, so both sides have a rim.
  for (const z of SIDES) for (const s of SIDES) roadWheel(b, [s * 0.035, WHEEL, z * AXLE], WHEEL, 0.085, s, { rim: 'steel', trim: 'paper', slots: 5, turn: z });
  cowl(b);
  shield(b);
  steering(b);
  load(b);
  // Engine case, exhaust with a dark tip, and the stand.
  b.box('black', [0.24, 0.16, 0.46], [0.03, 0.29, -0.42]).rod('steel', 0.02, [0.17, 0.24, -0.25], [0.2, 0.27, -0.55], 6).rod('steel', 0.052, [0.2, 0.27, -0.55], [0.21, 0.31, -1.02], 20).rod('black', 0.028, [0.21, 0.31, -1.02], [0.212, 0.315, -1.08], 14);
  b.rod('black', 0.018, [-0.1, 0.25, -0.1], [-0.24, 0.02, -0.18], 6);
}
