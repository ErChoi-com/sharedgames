// City kit: studio headphones standing on their cups. Spring steel band, forked holders, black leather, a coiled lead.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { cord, curve, moulded } from './gear-parts.js';
import { loft, spun } from './vehicle-parts.js';

const EAR = 0.087, MIDDLE = 0.0485, WIDE = 0.039, HIGH = 0.0475;     // of a cup: distance from the middle, height, half sizes
const TILT = 0.1;                                                    // the cups lean in at the foot, as they do off a head

/** A place on the cup of side `s`, `out` metres away from the ear. `x` and `y` are shares of its half sizes. */
const onCup = s => (x, y, out) => [s * (EAR + y * HIGH * Math.sin(TILT) + out * Math.cos(TILT)), MIDDLE + y * HIGH * Math.cos(TILT) - out * Math.sin(TILT), x * WIDE];

function cup(b, s) {
  const place = onCup(s);
  // The cushion: a soft ring with a seam, open in the middle.
  moulded(b, 'black', [[1.0, -0.002], [1.04, -0.009], [1.0, -0.0165], [0.86, -0.0205], [0.7, -0.0185], [0.6, -0.011], [0.58, -0.002]], place, 32);
  moulded(b, 'black', [[0, -0.004], [0.62, -0.004], [0.62, 0.001], [0, 0.001]], place, 24);
  // The shell in two parts with a joint between them, and a flat metal badge with rings turned into it.
  moulded(b, 'paper', [[0, -0.003], [0.94, -0.003], [0.99, 0], [0.99, 0.0065], [0.95, 0.0075], [0.95, 0.0088], [0.985, 0.0098], [0.97, 0.0155], [0.84, 0.02], [0.68, 0.0185], [0, 0.0185]], place, 34);
  moulded(b, 'steel', [[0, 0.017], [0.64, 0.017], [0.64, 0.0198], [0.61, 0.0208], [0.44, 0.0208], [0.41, 0.0196], [0, 0.0202]], place, 24);
}

function holder(b, s) {
  const place = onCup(s);
  // A fork around the back half of the cup, on two pivots, and the slide that goes up into the band.
  const prong = Array.from({ length: 15 }, (_, i) => { const a = -0.1 + (Math.PI + 0.2) * i / 14; return place(Math.cos(a) * 1.12, Math.sin(a) * 1.1, 0.008); });
  cord(b, 'steel', prong, 0.0034, { sides: 8, flat: 0.6, up: [0, 0, 1] });
  for (const z of SIDES) b.tube('steel', 0.0052, 0.0052, 0.007, place(z * 1.08, -0.06, 0.008), [HALF, 0, 0], 12);
  const foot = place(0, 1.08, 0.008), arm = [foot, [s * 0.0945, 0.122, 0], [s * 0.093, 0.146, 0]];
  loft(b, 'steel', arm.map(([x, y]) => [[x - 0.0012, y, -0.0058], [x + 0.0012, y, -0.0058], [x + 0.0012, y, 0.0058], [x - 0.0012, y, 0.0058]]));
  b.box('paper', [0.0085, 0.017, 0.019], [foot[0], foot[1] + 0.006, 0], [0, 0, -s * TILT]);
  for (let i = 0; i < 4; i++) b.box('black', [0.0034, 0.0009, 0.006], [s * (0.0948 - i * 0.0003), 0.119 + i * 0.0045, 0]);
}

function band(b) {
  // Half the band from the side to the crown: across, height. A little flat on top.
  const half = [[0.0925, 0.134], [0.0905, 0.155], [0.082, 0.176], [0.066, 0.1925], [0.043, 0.203], [0.018, 0.2075], [0, 0.208]];
  const line = curve([...half.map(([x, y]) => [-x, y, 0]), ...half.slice(0, -1).reverse().map(([x, y]) => [x, y, 0])], 40);
  const normals = line.map((_, i) => { const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(40, i + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; });
  const strap = (ink, first, last, section) => loft(b, ink, line.slice(first, last + 1).map(([x, y], i) => {
    const [nx, ny] = normals[i + first], end = Math.min(1, 0.55 + 0.3 * Math.min(i, last - first - i));
    return section.map(([z, out]) => [x + nx * out * end, y + ny * out * end, z * (0.75 + 0.25 * end)]);
  }));
  strap('steel', 0, 40, [[-0.0095, -0.0009], [0.0095, -0.0009], [0.0095, 0.0009], [-0.0095, 0.0009]]);
  // Leather around it, padded underneath.
  strap('black', 6, 34, [[-0.0165, 0.0005], [-0.0165, -0.0035], [-0.0125, -0.0085], [0, -0.0105], [0.0125, -0.0085], [0.0165, -0.0035], [0.0165, 0.0005], [0.0135, 0.0036], [0, 0.0046], [-0.0135, 0.0036]]);
  for (const s of SIDES) b.box('paper', [0.0068, 0.026, 0.023], [s * 0.0932, 0.14, 0], [0, 0, s * 0.04]);
  for (const s of SIDES) b.tube('steel', 0.0032, 0.0032, 0.0095, [s * 0.0932, 0.145, 0], [0, 0, HALF], 10);
}

function lead(b) {
  const start = onCup(1)(0.35, -0.96, 0.006);
  b.rod('black', 0.0042, start, [start[0] + 0.0015, 0.0045, start[2] + 0.008], 10);
  const thin = 0.0021, floor = 0.0024;
  cord(b, 'black', curve([[start[0], 0.007, start[2] + 0.004], [start[0] + 0.004, floor, 0.032], [0.098, floor, 0.058], [0.072, floor, 0.078], [0.052, floor + 0.004, 0.0815]], 14), thin, { sides: 8 });
  // The coils, a little stretched in the middle.
  const turns = 11, steps = 7, count = turns * steps;
  cord(b, 'black', Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, a = i / steps * Math.PI * 2, u = t + 0.035 * Math.sin(t * Math.PI * 2);
    return [0.052 - 0.1 * u, 0.0072 + Math.cos(a) * 0.0048, 0.0815 + 0.012 * Math.sin(t * 2.6) + Math.sin(a) * 0.0048];
  }), 0.0019, { sides: 4 });
  cord(b, 'black', curve([[-0.048, 0.012, 0.0875], [-0.058, floor, 0.09], [-0.076, floor, 0.099], [-0.082, 0.004, 0.115], [-0.069, 0.0052, 0.127]], 10), thin, { sides: 8 });
  const plug = [HALF, 0, -0.95];
  const along = d => [-0.069 + 0.81 * d, 0.0058, 0.127 + 0.58 * d];
  spun(b, 'black', [[0, 0], [0.0032, 0], [0.0052, 0.009], [0.0055, 0.026], [0, 0.026]], along(-0.003), plug, 14);
  spun(b, 'steel', [[0, 0], [0.0032, 0], [0.0032, 0.022], [0.0022, 0.0232], [0.0031, 0.0252], [0.001, 0.03], [0, 0.03]], along(0.022), plug, 12);
}

export function headphones(b) {
  for (const s of SIDES) {
    cup(b, s);
    holder(b, s);
  }
  band(b);
  lead(b);
}
