// City kit: the taxi. A big-shouldered saloon with an upright nose; the wheels are a little too large on purpose.
// Metres, y up, standing on y = 0, front facing +z.
import { SIDES } from './builder.js';
import {
  archEdge, archLip, body, every, flow, glare, lettering, loft, mud, numberPlate, oblong, patch, plane, roadWheel, roundLamp, seat, sideOf, softened, stationsOf,
  steeringWheel, sticker, strip,
} from './vehicle-parts.js';

const AXLES = [-1.4, 1.42], WHEEL = 0.385, ARCH = 0.45, SILL = 0.3, BELT = 0.985;
const NOSE = 2.36, TAIL = -2.4;

// Half the width, the height of the upper edge, and how much the middle stands higher, all along z.
const WIDTH = [[TAIL, 0.74], [-2.37, 0.795], [-2.3, 0.84], [-1.9, 0.885], [-1.4, 0.915], [-0.9, 0.885], [0.9, 0.885], [1.42, 0.915], [1.95, 0.892], [2.2, 0.862], [2.32, 0.81], [NOSE, 0.75]];
const TOP = [[TAIL, 0.86], [-2.37, 0.905], [-2.3, 0.935], [-1.9, 0.968], [-1.32, BELT], [1.02, BELT], [1.42, 0.98], [1.95, 0.952], [2.2, 0.922], [2.32, 0.89], [NOSE, 0.862]];
const CROWN = [[TAIL, 0.005], [-1.9, 0.03], [-1.4, 0.004], [-1.32, 0], [1.02, 0], [1.42, 0.035], [2.26, 0.028], [NOSE, 0.005]];

// Old knocks: [side, z, height, reach along z, reach in height, depth].
const DENTS = [[1, 2.04, 0.6, 0.15, 0.13, 0.024], [-1, -0.52, 0.56, 0.3, 0.07, 0.016], [-1, 2.1, 0.62, 0.1, 0.16, 0.018]];
const dentAt = (z, y, s) => DENTS.reduce((sum, [side, dz, dy, long, tall, deep]) => sum + (side === s ? deep * Math.max(0, 1 - ((z - dz) / long) ** 2 - ((y - dy) / tall) ** 2) : 0), 0);

function sillAt(z) {
  const near = AXLES.map(axle => ARCH ** 2 - (z - axle) ** 2).find(rest => rest > 0);
  return near ? Math.max(SILL, WHEEL + Math.sqrt(near)) : SILL;
}

function section(z, s) {
  const w = flow(WIDTH, z), top = flow(TOP, z), low = sillAt(z);
  const flank = [[0.05, 0], [0.012, 0.36], [0, 0.53], [0, 0.6], [0, 0.67], [0, 0.74], [0.002, top - 0.15]];
  const shoulder = [[0.012, 0.1], [0.032, 0.058], [0.062, 0.024], [0.1, 0]];
  return [
    ...flank.map(([inset, height], i) => {
      const y = Math.max(height, low + i * 0.0065);
      return [w - inset - dentAt(z, y, s), y];
    }),
    ...shoulder.map(([inset, drop]) => [w - inset, top - drop]),
  ];
}
const crown = z => flow(TOP, z) + flow(CROWN, z);
const onTop = Object.assign((x, z, lift = 0) => [x, flow(TOP, z) + flow(CROWN, z) * (1 - Math.abs(x) / (flow(WIDTH, z) - 0.1)) + lift, z], { step: 0.25 });

// The cabin leans inwards; its side is a plane from the belt to the roof.
const ROOF = 1.535, LEAN = 0.24;
const cabinSide = s => (z, y, lift = 0) => [s * (0.79 - (y - BELT) * LEAN + lift), y, z];

function cabin(b) {
  const roof = [[-0.98, 0.56, 1.5, 1.52], [-0.9, 0.64, 1.535, 1.58], [-0.6, 0.672, 1.55, 1.622], [0.1, 0.672, 1.55, 1.63], [0.36, 0.655, 1.54, 1.6], [0.46, 0.6, 1.515, 1.535]];
  const hoops = roof.map(([z, w, edge, top]) => softened([[w - 0.05, edge - 0.03], [w, edge], [w - 0.03, edge + (top - edge) * 0.55], [w * 0.62, top], [0, top + 0.012],
    [-w * 0.62, top], [0.03 - w, edge + (top - edge) * 0.55], [-w, edge], [0.05 - w, edge - 0.03]].map(([x, y]) => [x, y, z])));
  // Soft from front to back as well as from side to side.
  loft(b, 'yellow', hoops[0].map((_, i) => softened(hoops.map(hoop => hoop[i]))).reduce((rows, column) => column.map((p, i) => [...(rows[i] ?? []), p]), []));
  b.box('navy', [1.5, 0.03, 2.1], [0, BELT + 0.006, -0.16]);
  for (const s of SIDES) {
    const side = cabinSide(s), thick = { proud: 0.012, sunk: 0.05 };
    strip(b, 'yellow', side, [[1.03, BELT - 0.02], [0.41, ROOF]], [0.085, 0.07], thick);
    patch(b, 'yellow', side, [[-1.36, BELT - 0.02], [-1.02, BELT - 0.02], [-0.76, ROOF], [-0.95, ROOF]], thick);
    strip(b, 'black', side, [[-0.13, BELT - 0.02], [-0.13, ROOF]], 0.09, { proud: 0.004, sunk: 0.05 });
    // Rubber around the panes, and the light on the glass.
    strip(b, 'black', side, [[-0.06, 1.0], [0.93, 1.0], [0.4, 1.5], [-0.06, 1.5]], 0.028, { closed: true, proud: 0.018 });
    strip(b, 'black', side, [[-0.98, 1.0], [-0.2, 1.0], [-0.2, 1.5], [-0.74, 1.5]], 0.028, { closed: true, proud: 0.018 });
    glare(b, side, 1.015, 1.485, [[0.02, 0.1, 0.2], [0.15, 0.18, 0.2]]);
    glare(b, side, 1.015, 1.485, [[-0.74, -0.6, 0.2], [-0.54, -0.5, 0.2]]);
    strip(b, 'steel', side, [[1.0, 0.99], [-1.3, 0.99]], 0.022, { proud: 0.024 });
    strip(b, 'steel', side, [[0.42, ROOF + 0.005], [-0.86, ROOF + 0.005]], 0.02, { proud: 0.03 });
  }
  // Windscreen and rear window: a frame, streaks, wipers.
  const front = plane([0, BELT, 1.02], [1, 0, 0], [0, ROOF - BELT, -0.6]), rear = plane([0, BELT, -1.33], [-1, 0, 0], [0, ROOF - BELT, 0.4]);
  strip(b, 'black', front, [[-0.7, 0.02], [0.7, 0.02], [0.57, 0.76], [-0.57, 0.76]], 0.035, { closed: true, proud: 0.014 });
  strip(b, 'black', rear, [[-0.66, 0.03], [0.66, 0.03], [0.53, 0.62], [-0.53, 0.62]], 0.035, { closed: true, proud: 0.014 });
  glare(b, front, 0.04, 0.74, [[-0.42, -0.24, 0.26], [-0.18, -0.13, 0.26]]);
  glare(b, rear, 0.05, 0.6, [[-0.1, 0.1, 0.2], [0.16, 0.2, 0.2]]);
  for (const x of [-0.5, 0.08]) strip(b, 'black', front, [[x, 0.0], [x + 0.42, 0.1]], 0.018, { proud: 0.03 });
  // Inside: a bench at the back, two seats, the wheel on the driver's side, a charm on the mirror.
  for (const x of SIDES) {
    seat(b, 'rust', [x * 0.35, 0.95, -0.02], 0.5, 0.3);
    seat(b, 'rust', [x * 0.31, 0.95, -0.92], 0.6, 0.28, false);
  }
  b.box('black', [1.42, 0.1, 0.24], [0, 1.03, 0.8]).box('black', [0.2, 0.06, 0.03], [0, 1.44, 0.4]).box('pink', [0.05, 0.06, 0.05], [0, 1.33, 0.42], [0, 0.4, 0.3]);
  steeringWheel(b, [0.35, 1.12, 0.52], 0.17);
}

function sides(b) {
  for (const s of SIDES) {
    const side = sideOf(section, s, 0.17), seam = line => strip(b, 'black', side, line, 0.016, { proud: 0.005 });
    for (const axle of AXLES) {
      archLip(b, 'yellow', side, archEdge([axle, WHEEL], ARCH, SILL + 0.02));
      roadWheel(b, [s * 0.79, WHEEL, axle], WHEEL, 0.23, s, { slots: 5, turn: axle + s });
    }
    // Two doors, with their handles and a rub strip.
    seam([[0.92, 0.36], [0.92, 0.58], [0.93, 0.85], [0.98, 0.93]]);
    seam([[-0.13, 0.36], [-0.13, 0.58], [-0.13, 0.85], [-0.13, 0.93]]);
    seam([[-0.93, 0.5], [-0.93, 0.58], [-0.93, 0.85], [-1.0, 0.93]]);
    seam([[-0.9, 0.35], [0.87, 0.35]]);
    for (const z of [0.02, -0.76]) {
      patch(b, 'black', side, oblong(z - 0.03, 0.845, z + 0.17, 0.895), { proud: 0.004 });
      strip(b, 'steel', side, [[z - 0.02, 0.872], [z + 0.16, 0.872]], 0.024, { proud: 0.036, sunk: -0.012 });
    }
    // The checker belt runs between the arches.
    strip(b, 'black', side, [[-0.87, 0.705], [0.86, 0.705]], 0.14, { proud: 0.006 });
    for (let i = 0; i < 11; i++) {
      const z = -0.86 + i * 0.156, y = i % 2 ? 0.64 : 0.705;
      patch(b, 'paper', side, oblong(z, y, z + 0.156, y + 0.065), { proud: 0.011 });
    }
    strip(b, 'steel', side, [[-0.9, 0.42], [0.92, 0.42]], 0.035, { proud: 0.022 });
    lettering(b, 'violet', (u, v, lift) => side(-s * u, v, lift), '27', [s * 2.0, 0.7], 0.17);
    // Life on the road: mud behind the wheels, rust in the sill, stickers from a driver with time to kill.
    mud(b, side, [-0.92, 0.0], 0.305, 0.11, s);
    mud(b, side, [0.05, 0.94], 0.305, 0.16, s * 3 + 1);
    mud(b, side, [-2.32, -1.88], 0.305, 0.16, s + 5);
    patch(b, 'rust', side, [[-0.94, 0.33], [-0.7, 0.33], [-0.76, 0.37], [-0.83, 0.365], [-0.87, 0.45], [-0.93, 0.47]], { proud: 0.005 });
    // Mirror on a bent arm.
    b.rod('black', 0.014, [s * 0.78, 1.02, 0.82], [s * 1.09, 1.1, 0.85], 6);
    loft(b, 'yellow', [[0.9, 0.055, 0.03], [0.87, 0.085, 0.055], [0.8, 0.085, 0.055]].map(([z, w, h]) => oblong(-w, -h, w, h).map(([x, y]) => [s * 1.02 + x, 1.1 + y, z])));
    b.box('sky', [0.145, 0.085, 0.01], [s * 1.02, 1.1, 0.798]);
  }
}

function stickers(b) {
  const left = sideOf(section, 1), right = sideOf(section, -1), rear = plane([0, 0, TAIL], [-1, 0, 0], [0, 1, 0]);
  sticker(b, left, [1.975, 0.775], 0.06, 'sun', { flip: -1 });
  sticker(b, (u, v, lift) => onTop(-u, v, lift), [0.3, -1.9], 0.12, 'fish', { tilt: -0.12 });
  sticker(b, rear, [-0.2, 0.835], 0.028, 'eye', { tilt: 0.08 });
  // Creases where the knocks were, and the scrape that went with one.
  strip(b, 'black', left, [[1.95, 0.66], [2.03, 0.61], [2.14, 0.585]], [0.002, 0.012, 0.002], { proud: 0.003 });
  strip(b, 'black', right, [[-0.76, 0.565], [-0.5, 0.555], [-0.26, 0.572]], [0.002, 0.012, 0.002], { proud: 0.003 });
  for (const [z, y, long] of [[-0.7, 0.53, 0.34], [-0.62, 0.508, 0.2]]) strip(b, 'paper', right, [[z, y], [z + long, y + 0.012]], [0.012, 0.002], { proud: 0.003 });
}

function nose(b) {
  const front = plane([0, 0, NOSE], [1, 0, 0], [0, 1, 0]);
  patch(b, 'black', front, oblong(-0.72, 0.52, 0.72, 0.83), { proud: 0.004 });
  strip(b, 'steel', front, [[-0.36, 0.545], [0.36, 0.545], [0.39, 0.84], [-0.39, 0.84]], 0.04, { closed: true, proud: 0.045 });
  for (let i = 0; i < 7; i++) strip(b, 'steel', front, [[-0.27 + i * 0.09, 0.56], [-0.27 + i * 0.09, 0.82]], 0.022, { proud: 0.024 });
  strip(b, 'steel', front, [[-0.35, 0.69], [0.35, 0.69]], 0.026, { proud: 0.034 });
  for (const s of SIDES) {
    strip(b, 'steel', front, [[s * 0.42, 0.55], [s * 0.7, 0.55], [s * 0.7, 0.82], [s * 0.42, 0.82]], 0.022, { closed: true, proud: 0.02 });
    roundLamp(b, 'lampYellow', 0.1, [s * 0.555, 0.685, NOSE + 0.02]);
    loft(b, 'lampOrange', [[2.2, 0.862], [2.31, 0.812]].map(([z, x]) => oblong(-0.012, -0.05, 0.012, 0.05).map(([u, v]) => [s * (x + u), 0.75 + v, z])));
  }
  // Lines on the bonnet: its shut lines, and a raised spine down the middle.
  for (const s of SIDES) strip(b, 'black', onTop, [[s * 0.7, 1.1], [s * 0.7, 1.95], [s * 0.64, 2.24]], 0.014, { proud: 0.004 });
  strip(b, 'black', onTop, [[-0.64, 2.24], [0, 2.26], [0.64, 2.24]], 0.014, { proud: 0.004 });
  strip(b, 'yellow', onTop, [[0, 1.12], [0, 1.3], [0, 2.0], [0, 2.24]], [0.34, 0.3, 0.2, 0.12], { proud: 0.024 });
  strip(b, 'black', onTop, [[-0.6, 1.075], [0.6, 1.075]], 0.06, { proud: 0.006 });
  loft(b, 'steel', [[2.12, 0.012, 0.03], [2.3, 0.022, 0.06]].map(([z, w, h]) => oblong(-w, 0, w, h).map(([x, y]) => [x, crown(z) + y, z])));
}

function tail(b) {
  const rear = plane([0, 0, TAIL], [-1, 0, 0], [0, 1, 0]);
  for (const s of SIDES) {
    patch(b, 'steel', rear, oblong(s * 0.545 - 0.185, 0.6, s * 0.545 + 0.185, 0.83), { proud: 0.014 });
    patch(b, 'lampRed', rear, oblong(s * 0.6 - 0.11, 0.62, s * 0.6 + 0.11, 0.81), { proud: 0.034 });
    patch(b, 'lampOrange', rear, oblong(s * 0.425 - 0.045, 0.72, s * 0.425 + 0.045, 0.81), { proud: 0.03 });
    patch(b, 'paper', rear, oblong(s * 0.425 - 0.045, 0.62, s * 0.425 + 0.045, 0.7), { proud: 0.03 });
  }
  patch(b, 'black', rear, oblong(-0.31, 0.58, 0.31, 0.79), { proud: 0.004 });
  numberPlate(b, rear, [0, 0.685], 'K742');
  strip(b, 'steel', rear, [[-0.12, 0.835], [0.12, 0.835]], 0.03, { proud: 0.03 });
  strip(b, 'black', onTop, [[-0.64, -1.42], [-0.64, -1.9], [-0.62, -2.3], [0, -2.3], [0.62, -2.3], [0.64, -1.9], [0.64, -1.42]], 0.014, { proud: 0.004 });
  b.rod('steel', 0.03, [-0.5, 0.27, -2.1], [-0.5, 0.25, -2.5], 8);
}

/** A bumper that wraps around the corners, with a rubber strip and two overriders. */
function bumper(b, way, reach) {
  const corner = [[0.8, reach], [0.86, reach - 0.012], [0.9, reach - 0.045], [0.918, reach - 0.1], [0.93, reach - 0.36]];
  const line = [...corner.toReversed().map(([x, z]) => [-x, z]), ...corner];
  const ring = (low, high, out) => line.map(([x, z]) => {
    const lip = z < reach - 0.2 ? 0 : out;      // the ends lie flat against the wings
    return [[x * 0.94, low, z - 0.07], [x * (1 + out), low + 0.025, z + lip], [x * (1 + out), high - 0.025, z + lip], [x * 0.94, high, z - 0.07]].map(([u, y, v]) => [u, y, way * v]);
  });
  loft(b, 'steel', ring(0.36, 0.54, 0));
  loft(b, 'black', ring(0.415, 0.505, 0.014));
  for (const s of SIDES) b.box('steel', [0.09, 0.23, 0.08], [s * 0.42, 0.46, way * (reach + 0.015)]);
}

function roofSign(b) {
  b.box('black', [0.94, 0.045, 0.3], [0, 1.65, -0.2]);
  loft(b, 'lampYellow', [-0.36, 0.36].map(x => [[1.665, -0.115], [1.665, 0.115], [1.885, 0.075], [1.885, -0.075]].map(([y, z]) => [x, y, z - 0.2])));
  for (const s of SIDES) {
    b.box('lampOrange', [0.07, 0.15, 0.17], [s * 0.41, 1.745, -0.2]);
    lettering(b, 'black', plane([0, 1.775, s * 0.095 - 0.2], [s, 0, 0], [0, 0.22, -s * 0.04]), 'TAXI', [0, 0], 0.145);
  }
  b.box('black', [0.76, 0.025, 0.18], [0, 1.893, -0.2]);
  b.rod('steel', 0.006, [-0.66, 1.0, -1.42], [-0.7, 1.72, -1.62], 4);
}

export function taxi(b) {
  const arches = AXLES.flatMap(axle => archEdge([axle, WHEEL], ARCH, SILL).map(([z]) => z));
  const stations = stationsOf([...WIDTH.map(([z]) => z), ...every(0.16, -0.94, 0.96), 1.98, 2.05, 2.12], arches);
  body(b, 'yellow', stations, section, crown);
  b.box('black', [1.36, 0.42, 4.2], [0, 0.44, 0]);
  sides(b);
  stickers(b);
  cabin(b);
  nose(b);
  tail(b);
  bumper(b, 1, 2.47);
  bumper(b, -1, 2.5);
  roofSign(b);
}
