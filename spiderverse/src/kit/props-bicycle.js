// City kit: a one-speed errand bicycle with a wire basket. A lugged steel frame, thin wheels, everything bolted on.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc } from './builder.js';
import { cord, curve, moulded } from './gear-parts.js';
import { flow, loft, spun } from './vehicle-parts.js';

const WHEEL = 0.34, REAR = [0, WHEEL, -0.5], FRONT = [0, WHEEL, 0.535];
const CRANK = [0, 0.275, -0.065], SEAT_LUG = [0, 0.78, -0.222], HEAD_LOW = [0, 0.692, 0.383], HEAD_HIGH = [0, 0.835, 0.334];
const PAINT = 'green';

const mix = (p, q, t) => p.map((v, axis) => v + (q[axis] - v) * t);

/** A straight wire of four faces, for the many that are too thin to look round. */
function wire(b, from, to, r) {
  const way = to.map((v, axis) => v - from[axis]), l = Math.hypot(...way);
  const side = Math.abs(way[0]) < l * 0.9 ? [0, way[2] / l, -way[1] / l] : [0, 1, 0];
  const across = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]].map(v => v / l);
  return b.hull('steel', [...SIDES.map(s => from.map((v, axis) => v + s * side[axis] * r * 1.3)), ...SIDES.map(s => to.map((v, axis) => v + s * across[axis] * r * 1.3))]);
}

function wheel(b, at) {
  const [x, y, z] = at, turn = [0, 0, HALF], h = 0.0175;
  // Tyre, then the rim it sits in; both are hollow rings.
  spun(b, 'black', [[0.306, 0], [0.32, -h], [0.336, -h * 0.6], [0.336, h * 0.6], [0.32, h]], at, turn, 36);
  spun(b, 'steel', [[0.309, -0.0125], [0.309, 0.0125], [0.29, 0]], at, turn, 36);
  spun(b, 'steel', [[0, -0.044], [0.013, -0.036], [0.024, -0.032], [0.012, 0], [0.024, 0.032], [0.013, 0.036], [0, 0.044]], at, turn, 11);
  const spokes = 24;
  for (let i = 0; i < spokes; i++) {
    // They leave the hub sideways and cross their neighbours.
    const a = i / spokes * Math.PI * 2, s = i % 2 ? 1 : -1, hub = a + (i % 4 < 2 ? 1 : -1) * 1.25;
    wire(b, [x + s * 0.031, y + Math.sin(hub) * 0.02, z + Math.cos(hub) * 0.02], [x, y + Math.sin(a) * 0.294, z + Math.cos(a) * 0.294], 0.0018);
  }
  b.rod('steel', 0.006, [-0.068, y, z], [0.068, y, z], 6);
}

/** A mudguard over a wheel, between two angles counted from the front. */
function guard(b, [, y, z], from, to) {
  const section = [[-0.023, -0.008], [-0.011, 0.0035], [0.011, 0.0035], [0.023, -0.008], [0, 0.001]];
  loft(b, PAINT, Array.from({ length: 12 }, (_, i) => {
    const a = from + (to - from) * i / 11;
    return section.map(([x, out]) => [x, y + Math.sin(a) * (0.36 + out), z + Math.cos(a) * (0.36 + out)]);
  }));
}

function frame(b) {
  const tube = (from, to, r) => b.rod(PAINT, r, from, to, 12);
  tube(CRANK, [0, 0.8, -0.2281], 0.0145);
  tube(mix(HEAD_HIGH, HEAD_LOW, 0.2), SEAT_LUG, 0.0135);
  tube(mix(HEAD_HIGH, HEAD_LOW, 0.78), CRANK, 0.0155);
  tube(HEAD_LOW, HEAD_HIGH, 0.0185);
  for (const [end, r] of [[HEAD_LOW, 0.021], [HEAD_HIGH, 0.021]]) b.rod('steel', r, mix(end, HEAD_HIGH, -0.03), mix(end, HEAD_LOW, end === HEAD_LOW ? -0.1 : 0.06), 14);
  b.tube(PAINT, 0.021, 0.021, 0.072, CRANK, [0, 0, HALF], 12);
  for (const s of SIDES) {
    const drop = [s * 0.055, WHEEL, REAR[2]];
    cord(b, PAINT, [[s * 0.02, CRANK[1], CRANK[2] - 0.012], [s * 0.052, 0.325, -0.4], drop], [0.0105, 0.009, 0.008]);
    cord(b, PAINT, [[s * 0.012, 0.775, -0.226], [s * 0.034, 0.69, -0.28], [s * 0.054, 0.4, -0.463], drop], [0.0085, 0.0085, 0.0075, 0.0075]);
    b.tube('steel', 0.012, 0.012, 0.008, [s * 0.062, WHEEL, REAR[2]], [0, 0, HALF], 6);
    // The fork sweeps forward at its foot.
    cord(b, PAINT, curve([[s * 0.022, 0.683, 0.387], [s * 0.043, 0.665, 0.394], [s * 0.05, 0.52, 0.448], [s * 0.052, 0.41, 0.492], [s * 0.054, WHEEL, FRONT[2]]], 5), [0.013, 0.0135, 0.012, 0.0105, 0.009, 0.008]);
  }
  b.box(PAINT, [0.07, 0.022, 0.03], [0, 0.68, 0.388], [0.33, 0, 0]);
}

function drive(b) {
  const x = 0.047, [, y, z] = CRANK, r = 0.09;
  const teeth = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, out = r + (i % 2 ? 0.003 : -0.001); return [Math.cos(a) * out, Math.sin(a) * out]; });
  const holes = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2; return [[0.034, -0.25], [0.034, 0.25], [0.071, 0.42], [0.071, -0.42]].map(([q, d]) => [Math.cos(a + d) * q, Math.sin(a + d) * q]); });
  b.slab('steel', teeth, 0.004, [x, y, z], [0, HALF, 0], { holes });
  b.tube('steel', 0.03, 0.03, 0.006, [x, WHEEL, REAR[2]], [0, 0, HALF], 16);
  // The chain sags a little below.
  const low = arc(0.03, HALF, Math.PI * 1.5, 5, [REAR[2], WHEEL]), high = arc(r, -HALF * 1.05, HALF * 0.95, 9, [z, y]);
  const run = [...low, [-0.29, 0.236], ...high].map(([cz, cy]) => [x, cy, cz]);
  cord(b, 'black', run, 0.0062, { sides: 4, flat: 0.75, up: [1, 0, 0], closed: true });
  const arm = 0.62;                 // radians the cranks stand away from upright
  for (const s of SIDES) {
    const end = [s * 0.09, y + s * Math.cos(arm) * -0.165, z + s * Math.sin(arm) * 0.165], near = [s * 0.066, y, z];
    cord(b, 'steel', [mix(near, end, -0.08), near, mix(near, end, 0.5), end, mix(near, end, 1.07)], [0.012, 0.0155, 0.0105, 0.0125, 0.009], { sides: 6, flat: 0.55, up: [1, 0, 0] });
    b.rod('steel', 0.007, end, [s * 0.185, end[1], end[2]], 8);
    for (const d of SIDES) b.box('black', [0.078, 0.02, 0.02], [s * 0.15, end[1], end[2] + d * 0.029], [0.15, 0, 0]);
    for (const w of [0.114, 0.186]) b.box('steel', [0.005, 0.014, 0.07], [s * w, end[1], end[2]], [0.15, 0, 0]);
  }
}

function saddle(b) {
  b.rod('steel', 0.0125, [0, 0.77, -0.219], [0, 0.945, -0.272], 12).rod('steel', 0.018, [0, 0.79, -0.225], [0, 0.808, -0.2305], 12);
  // Broad behind, long nose: half width, height of the middle and of the flaps along z.
  const wide = [[-0.415, 0.045], [-0.4, 0.072], [-0.36, 0.083], [-0.3, 0.066], [-0.24, 0.035], [-0.18, 0.021], [-0.145, 0.017], [-0.135, 0.01]];
  const crown = [[-0.415, 0.99], [-0.39, 1.002], [-0.32, 0.996], [-0.24, 0.99], [-0.135, 0.985]];
  loft(b, 'wood', [-0.415, -0.4, -0.375, -0.34, -0.3, -0.25, -0.2, -0.145, -0.135].map(z => {
    const w = flow(wide, z), y = flow(crown, z), deep = 0.024 + w * 0.12;
    return [[-w * 0.94, y - deep], [-w, y - deep * 0.6], [-w * 0.84, y - 0.009], [-w * 0.45, y - 0.001], [0, y - 0.0015], [w * 0.45, y - 0.001], [w * 0.84, y - 0.009], [w, y - deep * 0.6], [w * 0.94, y - deep], [0, y - 0.013]].map(([px, py]) => [px, py, z]);
  }));
  for (const s of SIDES) {
    cord(b, 'steel', curve([[s * 0.012, 0.968, -0.15], [s * 0.022, 0.95, -0.23], [s * 0.022, 0.95, -0.31], [s * 0.05, 0.968, -0.385]], 4), 0.0035, { sides: 4 });
    // Springs under the back.
    const coil = Array.from({ length: 13 }, (_, i) => [s * 0.05 + Math.cos(i * 1.25) * 0.011, 0.932 + i * 0.0036, -0.372 + Math.sin(i * 1.25) * 0.011]);
    cord(b, 'steel', coil, 0.0028, { sides: 3 });
    b.rod('steel', 0.004, [s * 0.05, 0.932, -0.372], [s * 0.012, 0.938, -0.272], 6);
  }
  b.box('steel', [0.056, 0.02, 0.03], [0, 0.946, -0.272]);
}

function steering(b) {
  const stem = [0, 0.985, 0.283], clamp = [0, 1.0, 0.335];
  b.rod('steel', 0.011, HEAD_HIGH, stem, 12);
  cord(b, 'steel', [stem, clamp], [0.0125, 0.0135]).tube('steel', 0.017, 0.017, 0.042, clamp, [0, 0, HALF], 14);
  // One bar, swept back to the hands.
  const half = [[0.03, 1.0, 0.335], [0.1, 1.012, 0.34], [0.2, 1.03, 0.315], [0.265, 1.034, 0.24], [0.285, 1.028, 0.13]];
  cord(b, 'steel', curve([...half.map(([x, y, z]) => [-x, y, z]).reverse(), ...half], 14), 0.011);
  for (const s of SIDES) {
    cord(b, 'wood', [[s * 0.2745, 1.0322, 0.215], [s * 0.276, 1.0318, 0.205], [s * 0.2865, 1.0275, 0.118], [s * 0.2875, 1.027, 0.11]], [0.0135, 0.016, 0.0165, 0.013]);
    // Brake lever and its cable.
    cord(b, 'steel', curve([[s * 0.262, 1.022, 0.265], [s * 0.258, 1.004, 0.272], [s * 0.266, 0.997, 0.21], [s * 0.281, 0.998, 0.13]], 5), [0.008, 0.0075, 0.006, 0.006, 0.0065, 0.005], { sides: 4, flat: 0.6 });
  }
  cord(b, 'black', curve([[0.258, 1.006, 0.278], [0.2, 1.02, 0.4], [0.075, 0.96, 0.41], [0.018, 0.83, 0.405], [0.0, 0.725, 0.415]], 9), 0.003, { sides: 4 });
  cord(b, 'black', curve([[-0.258, 1.006, 0.278], [-0.19, 1.025, 0.39], [-0.05, 0.93, 0.375], [-0.026, 0.82, 0.27], [-0.015, 0.808, 0.1], [-0.015, 0.8, -0.15], [-0.01, 0.76, -0.255]], 11), 0.003, { sides: 4 });
  // Brake callipers over both wheels.
  for (const [at, lean] of [[[0, 0.7, 0.418], 0.33], [[0, 0.725, -0.276], -0.5]]) {
    for (const s of SIDES) cord(b, 'steel', [[0, 0.012, 0], [s * 0.03, 0.004, 0], [s * 0.034, -0.03, 0], [s * 0.024, -0.05, 0]].map(([x, y, z]) => [at[0] + x, at[1] + y * Math.cos(lean), at[2] + z - y * Math.sin(lean)]), 0.0055, { sides: 4, up: [0, 0, 1] });
    b.tube('steel', 0.007, 0.007, 0.02, [at[0], at[1] + 0.008, at[2]], [HALF, 0, 0], 8);
  }
  // Bell.
  moulded(b, 'steel', [[0, 0], [0.021, 0], [0.018, 0.012], [0, 0.018]], (x, y, h) => [-0.12 + x, 1.026 + h, 0.336 + y], 11);
  b.rod('steel', 0.005, [-0.12, 1.014, 0.338], [-0.12, 1.03, 0.336], 6);
}

function basket(b) {
  // Welded wire, wider at the top, hung from the bars and propped on the axle.
  const middle = 0.56, low = 0.735, high = 0.945, size = t => [0.125 + 0.03 * t, 0.085 + 0.025 * t], WIRE = 0.0022;
  const corner = 0.03, at = (t, sx, sz) => { const [w, d] = size(t); return [sx * w, low + (high - low) * t, middle + sz * d]; };
  const hoop = (t, r) => {
    const [w, d] = size(t), y = low + (high - low) * t;
    cord(b, 'steel', [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz]) => {
      const cut = [[sx * w, y, middle + sz * (d - corner)], [sx * (w - corner), y, middle + sz * d]];
      return sx * sz > 0 ? cut : cut.reverse();
    }), r, { sides: r > WIRE ? 6 : 3, closed: true });
  };
  hoop(1, 0.0045);
  for (const t of [0, 0.5]) hoop(t, WIRE);
  for (const sz of SIDES) for (const x of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) wire(b, at(0, x, sz), at(1, x, sz), WIRE);
  for (const sx of SIDES) for (const z of [-0.6, 0, 0.6]) wire(b, at(0, sx, z), at(1, sx, z), WIRE);
  for (const x of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) wire(b, at(0, x, -1), at(0, x, 1), WIRE);
  for (const s of SIDES) {
    b.rod('steel', 0.004, [s * 0.067, WHEEL, FRONT[2]], [s * 0.085, low, middle], 6);
    cord(b, 'steel', [[s * 0.07, 1.004, 0.342], [s * 0.07, 0.985, 0.4], [s * 0.07, 0.945, middle - 0.112]], 0.0055, { sides: 6, flat: 0.5 });
  }
  // A parcel in brown paper, tied with string, standing askew.
  const turn = [0.05, 0.22, -0.1], parcel = [-0.012, 0.86, 0.555];
  b.box('parchment', [0.17, 0.23, 0.105], parcel, turn);
  b.box('wood', [0.004, 0.2322, 0.1072], parcel, turn).box('wood', [0.1722, 0.004, 0.1072], parcel, turn);
}

function fittings(b) {
  // Kickstand folded down on the left, reflector behind.
  cord(b, 'steel', [[0.012, 0.268, -0.13], [0.045, 0.262, -0.135], [0.13, 0.02, -0.185], [0.137, 0.006, -0.21]], [0.008, 0.008, 0.007, 0.007], { sides: 6 });
  b.tube('steel', 0.022, 0.022, 0.012, [0, 0.655, -0.697], [HALF - 0.35, 0, 0], 12).tube('lampRed', 0.018, 0.018, 0.016, [0, 0.656, -0.699], [HALF - 0.35, 0, 0], 12);
  for (const s of SIDES) {
    wire(b, [s * 0.06, WHEEL, REAR[2]], [s * 0.022, WHEEL + Math.sin(2.75) * 0.352, REAR[2] + Math.cos(2.75) * 0.352], 0.003);
    wire(b, [s * 0.06, WHEEL, FRONT[2]], [s * 0.022, WHEEL + Math.sin(2.75) * 0.352, FRONT[2] + Math.cos(2.75) * 0.352], 0.003);
  }
}

export function bicycle(b) {
  for (const at of [REAR, FRONT]) wheel(b, at);
  guard(b, REAR, 0.75, 2.95);
  guard(b, FRONT, 0.75, 2.95);
  frame(b);
  drive(b);
  saddle(b);
  steering(b);
  basket(b);
  fittings(b);
}
