// City kit: the delivery van. A tall box on small wheels with a short blunt nose, for an invented parcel firm.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import {
  archEdge, archLip, body, every, flow, glare, lettering, loft, mud, numberPlate, oblong, patch, plane, roadWheel, roundLamp, seat, sideOf, softened, stationsOf,
  steeringWheel, sticker, strip,
} from './vehicle-parts.js';

const BACK = -2.7, NOSE = 2.74, AXLES = [-1.72, 1.8], WHEEL = 0.42, ARCH = 0.5, SILL = 0.36;
const BELT = 1.6, CAB = 0.42, ROOF = 2.98;

const WIDTH = [[BACK, 1.03], [-2.64, 1.07], [-1.72, 1.07], [1.3, 1.07], [1.8, 1.085], [2.3, 1.045], [2.56, 0.985], [2.69, 0.91], [NOSE, 0.83]];
const TOP = [[BACK, BELT], [2.02, BELT], [2.3, 1.553], [2.56, 1.475], [2.69, 1.38], [NOSE, 1.31]];
const ROUND = [[2.0, 0.03], [2.3, 0.11], [NOSE, 0.11]];      // how round the shoulders are: only the bonnet's are soft
const crown = z => flow(TOP, z) + (z > 2.03 ? 0.03 : 0);

// A knock on each side: [side, z, height, reach along z, reach in height, depth].
const DENTS = [[1, 2.32, 0.86, 0.2, 0.2, 0.03], [-1, -0.45, 0.98, 0.42, 0.12, 0.022]];
const dentAt = (z, y, s) => DENTS.reduce((sum, [side, dz, dy, long, tall, deep]) => sum + (side === s ? deep * Math.max(0, 1 - ((z - dz) / long) ** 2 - ((y - dy) / tall) ** 2) : 0), 0);

function section(z, s) {
  const w = flow(WIDTH, z), top = flow(TOP, z), round = z < 2 ? ROUND[0][1] : flow(ROUND, z);
  const near = AXLES.map(axle => ARCH ** 2 - (z - axle) ** 2).find(rest => rest > 0);
  const low = near ? Math.max(SILL, WHEEL + Math.sqrt(near)) : SILL;
  const flank = [[w - 0.04, low], [w - 0.012, low + 0.015], [w, Math.max(0.46, low + 0.03)], ...[0.72, 0.8, 0.88, 0.96, 1.02, 1.1].map((y, i) => [w, Math.max(y, low + 0.04 + i * 0.008)])];
  const shoulder = [1, 0.75, 0.5, 0.25, 0].map(t => [w - round * (1 - Math.sin(t * HALF)), top - round * (1 - Math.cos(t * HALF))]);
  return [...flank.map(([x, y]) => [x - dentAt(z, y, s), y]), ...shoulder];
}

// Everything above the belt is flat and upright.
const upright = s => (z, y, lift = 0) => [s * (1.07 + lift), y, z];

function box(b) {
  const half = (w, low) => softened([[w, low], [w, 2.76], [w - 0.05, 2.9], [w - 0.2, ROOF], [0, ROOF + 0.03]]);
  const whole = points => [...points, ...points.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  loft(b, 'orange', [[BACK, 1.03], [-2.68, 1.055], [-2.64, 1.07], [CAB, 1.07]].map(([z, w]) => whole(half(w, BELT - 0.05)).map(([x, y]) => [x, y, z])));
  const over = [[CAB - 0.02, 1.07, 0], [1.1, 1.065, 0], [1.28, 1.045, -0.012], [1.4, 1.0, -0.04], [1.47, 0.94, -0.075], [1.5, 0.86, -0.11]];
  loft(b, 'orange', over.map(([z, w, drop]) => whole(softened([[w - 0.05, 2.7], [w, 2.75], [w - 0.05, 2.88 + drop], [w - 0.2, ROOF + drop], [0, ROOF + 0.03 + drop]])).map(([x, y]) => [x, y, z])));
  for (let i = 0; i < 3; i++) b.box('lampOrange', [0.15, 0.06, 0.1], [(i - 1) * 0.42, ROOF - 0.02, 1.36]);
  // A rack of three bars.
  for (const z of [-2.2, -1.2, -0.2]) b.box('black', [1.7, 0.04, 0.07], [0, ROOF + 0.09, z]);
  for (const s of SIDES) b.box('black', [0.05, 0.05, 2.5], [s * 0.8, ROOF + 0.07, -1.2]);
}

function sides(b) {
  for (const s of SIDES) {
    const low = sideOf(section, s, 0.2), high = upright(s), seam = (lie, line) => strip(b, 'black', lie, line, 0.018, { proud: 0.005 });
    for (const axle of AXLES) {
      archLip(b, 'black', low, archEdge([axle, WHEEL], ARCH, SILL + 0.03));
      roadWheel(b, [s * 0.93, WHEEL, axle], WHEEL, 0.27, s, { rim: 'paper', trim: null, cap: 'steel', slots: 6, turn: axle * s });
    }
    // The firm's mark: a parcel with speed lines.
    patch(b, 'paper', high, oblong(-2.5, 1.36, 0.1, 2.72), { proud: 0.01 });
    patch(b, 'pink', high, oblong(-0.86, 1.62, -0.04, 2.44), { proud: 0.024 });
    strip(b, 'yellow', high, [[-0.45, 1.62], [-0.45, 2.44]], 0.17, { proud: 0.036 });
    strip(b, 'yellow', high, [[-0.86, 2.03], [-0.04, 2.03]], 0.17, { proud: 0.036 });
    [[2.32, 1.1], [2.03, 1.4], [1.74, 0.8]].forEach(([y, long]) => strip(b, 'violet', high, [[-0.98, y], [-0.98 - long, y]], [0.15, 0.05], { proud: 0.024 }));
    strip(b, 'black', low, [[-1.18, 0.72], [1.27, 0.72]], 0.13, { proud: 0.025 });
    strip(b, 'yellow', low, [[-2.62, 1.16], [1.3, 1.16], [1.8, 1.16], [2.3, 1.16]], [0.09, 0.09, 0.06, 0.01], { proud: 0.012 });
    // The cab door slides back on a rail.
    seam(high, [[CAB + 0.02, BELT], [CAB + 0.02, 2.72]]);
    seam(low, [[CAB + 0.02, BELT], [CAB + 0.02, 1.02], [CAB + 0.02, 0.44]]);
    seam(low, [[1.24, 0.95], [1.24, 1.02], [1.36, BELT - 0.02]]);
    strip(b, 'steel', low, [[-1.1, 1.29], [0.5, 1.29]], 0.035, { proud: 0.035 });
    patch(b, 'black', low, oblong(0.52, 1.36, 0.74, 1.44), { proud: 0.008 });
    strip(b, 'steel', low, [[0.55, 1.4], [0.72, 1.4]], 0.03, { proud: 0.045, sunk: -0.015 });
    strip(b, 'orange', high, [[2.06, BELT - 0.03], [1.36, 2.8]], 0.1, { proud: 0, sunk: 0.07 });
    strip(b, 'black', high, [[CAB + 0.09, BELT + 0.03], [1.93, BELT + 0.03], [1.33, 2.7], [CAB + 0.09, 2.7]], 0.05, { closed: true, proud: 0.012, sunk: 0.04 });
    strip(b, 'black', high, [[1.42, BELT + 0.03], [1.42, 2.5]], 0.035, { proud: 0.006, sunk: 0.03 });
    glare(b, high, BELT + 0.06, 2.67, [[0.58, 0.76, 0.32], [0.84, 0.89, 0.32]]);
    // Rust along the sill, a scrape from a loading dock.
    patch(b, 'rust', low, [[-1.16, 0.42], [-0.62, 0.42], [-0.7, 0.5], [-0.84, 0.47], [-0.92, 0.6], [-1.08, 0.57]], { proud: 0.006 });
    for (const [z, y, long] of [[-2.55, 0.92, 0.5], [-2.45, 0.87, 0.25]]) strip(b, 'paper', low, [[z, y], [z + long, y + 0.04]], [0.018, 0.004], { proud: 0.005 });
    for (const [from, to, high] of [[-2.62, -2.24, 0.24], [-1.18, 1.26, 0.13], [2.32, 2.6, 0.2]]) mud(b, low, [from, to], 0.375, high, from + s);
    b.path('black', 0.022, [[s * 1.02, 1.68, 1.86], [s * 1.3, 1.78, 1.96], [s * 1.3, 2.36, 1.92], [s * 1.02, 2.42, 1.6]], 5);
    b.box('black', [0.2, 0.44, 0.09], [s * 1.31, 2.07, 1.95]).box('sky', [0.16, 0.37, 0.02], [s * 1.31, 2.07, 1.9]);
  }
}

function stickers(b) {
  const left = sideOf(section, 1, 0.2), right = sideOf(section, -1, 0.2);
  sticker(b, left, [2.24, 1.3], 0.085, 'sun', { flip: -1, tilt: 0.2 });
  sticker(b, right, [2.22, 1.32], 0.07, 'fish');
  sticker(b, right, [-2.36, 0.98], 0.08, 'eye', { tilt: -0.15 });
  strip(b, 'black', left, [[2.2, 0.96], [2.3, 0.87], [2.44, 0.83]], [0.003, 0.018, 0.003], { proud: 0.004 });
  strip(b, 'black', right, [[-0.8, 0.99], [-0.45, 0.97], [-0.1, 1.0]], [0.003, 0.018, 0.003], { proud: 0.004 });
}

function front(b) {
  const pane = plane([0, BELT, 2.05], [1, 0, 0], [0, 2.78 - BELT, -0.65]), face = plane([0, 0, NOSE], [1, 0, 0], [0, 1, 0]), height = Math.hypot(2.78 - BELT, 0.65);
  strip(b, 'black', pane, [[-0.98, 0.02], [0.98, 0.02], [0.93, height - 0.05], [-0.93, height - 0.05]], 0.06, { closed: true, proud: 0.012, sunk: 0.03 });
  strip(b, 'black', pane, [[0, 0], [0, height - 0.03]], 0.05, { proud: 0.006, sunk: 0.03 });
  glare(b, pane, 0.06, height - 0.08, [[-0.75, -0.53, 0.36], [-0.44, -0.38, 0.36], [0.28, 0.44, 0.36]]);
  for (const x of [-0.72, 0.16]) strip(b, 'black', pane, [[x, 0], [x + 0.6, 0.14]], 0.024, { proud: 0.03 });
  patch(b, 'black', face, [[-0.78, 0.78], [0.78, 0.78], [0.79, 0.95], [0.77, 1.17], [0.69, 1.27], [-0.69, 1.27], [-0.77, 1.17], [-0.79, 0.95]], { proud: 0.006 });
  strip(b, 'paper', face, [[-0.42, 0.8], [0.42, 0.8], [0.36, 1.27], [-0.36, 1.27]], 0.06, { closed: true, proud: 0.04 });
  for (let i = 0; i < 4; i++) strip(b, 'steel', face, [[-0.36, 0.885 + i * 0.09], [0.36, 0.885 + i * 0.09]], 0.036, { proud: 0.028 });
  for (const s of SIDES) {
    roundLamp(b, 'lampYellow', 0.15, [s * 0.62, 1.05, NOSE + 0.02]);
    patch(b, 'lampOrange', face, oblong(s * 0.62 - 0.12, 0.8, s * 0.62 + 0.12, 0.855), { proud: 0.03 });
  }
  numberPlate(b, plane([0, 0, NOSE + 0.13], [1, 0, 0], [0, 1, 0]), [0, 0.55], 'T4-K');
  // Bonnet: shut lines and air slots.
  const top = Object.assign((x, z, lift = 0) => [x, flow(TOP, z) + 0.03 * (1 - Math.abs(x) / (flow(WIDTH, z) - flow(ROUND, z))) + lift, z], { step: 0.15 });
  strip(b, 'black', top, [[-0.86, 2.1], [-0.84, 2.3], [-0.76, 2.6], [0.76, 2.6], [0.84, 2.3], [0.86, 2.1]], 0.018, { proud: 0.006 });
  for (const s of SIDES) for (const z of [2.36, 2.46]) strip(b, 'black', top, [[s * 0.2, z], [s * 0.6, z]], 0.035, { proud: 0.006 });
}

function back(b) {
  const face = plane([0, 0, BACK], [-1, 0, 0], [0, 1, 0]);
  patch(b, 'paper', face, oblong(-0.78, 0.78, 0.78, 2.72), { proud: 0.012 });
  for (let i = 0; i < 6; i++) strip(b, 'steel', face, [[-0.78, 1.02 + i * 0.29], [0.78, 1.02 + i * 0.29]], 0.035, { proud: 0.026 });
  strip(b, 'black', face, [[-0.8, 0.76], [-0.8, 2.74], [0.8, 2.74], [0.8, 0.76]], 0.05, { proud: 0.03 });
  strip(b, 'black', face, [[-0.16, 0.9], [0.16, 0.9]], 0.05, { proud: 0.05 });
  lettering(b, 'pink', (u, v, lift) => face(u, v, lift + 0.014), 'ZIK', [0, 2.04], 0.5);
  for (const s of SIDES) {
    patch(b, 'black', face, oblong(s * 0.92 - 0.08, 0.86, s * 0.92 + 0.08, 1.48), { proud: 0.014 });
    for (const [ink, low, high] of [['lampRed', 1.2, 1.46], ['lampOrange', 1.03, 1.17], ['paper', 0.88, 1.0]]) patch(b, ink, face, oblong(s * 0.92 - 0.06, low, s * 0.92 + 0.06, high), { proud: 0.034 });
    b.box('lampRed', [0.16, 0.06, 0.04], [s * 0.5, 2.85, BACK]);
  }
  b.box('steel', [1.5, 0.05, 0.3], [0, 0.66, BACK - 0.12]).box('steel', [2.0, 0.16, 0.12], [0, 0.5, BACK - 0.08]);
  numberPlate(b, plane([0, 0, BACK - 0.14], [-1, 0, 0], [0, 1, 0]), [0, 0.5], 'T4-K');
  b.rod('steel', 0.035, [0.6, 0.3, -2.4], [0.6, 0.28, -2.86], 7);
}

export function deliveryVan(b) {
  const arches = AXLES.flatMap(axle => archEdge([axle, WHEEL], ARCH, SILL).map(([z]) => z));
  body(b, 'orange', stationsOf([...WIDTH, ...TOP].map(([z]) => z).concat(every(0.15, -1.1, 1.2), 2.04, 2.36, 2.43, 2.5, 2.63), arches), section, crown);
  b.box('black', [1.6, 0.6, 5.0], [0, 0.62, 0]).box('plum', [1.98, 0.03, 1.56], [0, BELT + 0.006, 1.22]);
  box(b);
  sides(b);
  stickers(b);
  front(b);
  back(b);
  loft(b, 'steel', [[-1, 1], [1, -1]].flatMap(([s, order]) => [[1.08, 2.36], [1.065, 2.56], [1.035, 2.7], [0.98, 2.79], [0.9, 2.845], [0.8, 2.86]].map(([x, z]) => [s * x, z]).sort((p, q) => order * (p[1] - q[1]))).map(([x, z]) => [[x * 0.93, 0.42, z - 0.08], [x, 0.45, z], [x, 0.64, z], [x * 0.93, 0.67, z - 0.08]]));
  // Inside the cab: two seats, a flat steering wheel, a parcel on the dashboard.
  for (const x of SIDES) seat(b, 'violet', [x * 0.5, BELT - 0.05, 0.72], 0.52, 0.42);
  steeringWheel(b, [0.5, BELT + 0.2, 1.42], 0.21, 0.9);
  b.box('black', [1.9, 0.12, 0.3], [0, BELT + 0.05, 1.82]).box('wood', [0.3, 0.16, 0.2], [-0.4, BELT + 0.19, 1.74], [0, 0.3, 0]);
}
