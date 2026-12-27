// City kit: a big radio cassette player. Silver front, black back, a handle on two pivots, an aerial pulled halfway out.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { cord, curve, rounded } from './gear-parts.js';
import { lettering, oblong, patch, plane, spun, strip } from './vehicle-parts.js';

const WIDE = 0.68, FOOT = 0.012, TALL = 0.29, TOP = FOOT + TALL, MIDDLE = FOOT + TALL / 2;
const FACE = 0.078, BACK = -0.066, SPEAKER = [0.226, 0.135], BASS = 0.093;
const face = plane([0, 0, FACE], [1, 0, 0], [0, 1, 0]), rear = plane([0, 0, BACK], [-1, 0, 0], [0, 1, 0]);
const TIGHT = { proud: 0.002, sunk: 0.004 };

const facing = [HALF, 0, 0];

function speaker(b, s) {
  const [x, y] = [s * SPEAKER[0], SPEAKER[1]], r = BASS;
  // A pressed ring, the rubber roll, the cone with one rib, the dust cap.
  spun(b, 'black', [[0, -0.003], [r, -0.003], [r, 0.004], [r * 0.965, 0.0085], [r * 0.89, 0.0085], [r * 0.86, 0.002], [r * 0.81, 0.0055], [r * 0.75, 0.0015], [r * 0.5, -0.0005], [0, -0.0025]], [x, y, FACE], facing, 36);
  spun(b, 'steel', [[0, -0.002], [r * 0.3, -0.002], [r * 0.23, 0.006], [0, 0.0095]], [x, y, FACE], facing, 24);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * HALF;
    b.tube('steel', 0.0045, 0.0045, 0.004, [x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93, FACE + 0.009], facing, 8);
  }
  // Treble horn above it.
  spun(b, 'black', [[0, -0.002], [0.024, -0.002], [0.024, 0.004], [0.021, 0.006], [0.017, 0.003], [0, 0.002]], [s * 0.296, 0.262, FACE], facing, 20);
  spun(b, 'steel', [[0, 0], [0.0085, 0.001], [0.006, 0.0055], [0, 0.007]], [s * 0.296, 0.262, FACE], facing, 14);
}

function deck(b) {
  const lift = by => (u, v, l = 0) => face(u, v, l + by);
  // The door stands a little proud; behind its window lies a tape.
  b.slab('steel', rounded(0.202, 0.128, 0.008, [0, 0.092], 2), 0.016, [0, 0, FACE - 0.002], [0, 0, 0], { holes: [oblong(-0.078, 0.06, 0.078, 0.128)] });
  patch(b, 'black', face, oblong(-0.08, 0.058, 0.08, 0.13), TIGHT);
  patch(b, 'parchment', lift(0.0015), oblong(-0.056, 0.074, 0.056, 0.119), TIGHT);
  patch(b, 'black', lift(0.003), oblong(-0.034, 0.084, 0.034, 0.1), TIGHT);
  patch(b, 'brick', lift(0.003), oblong(-0.05, 0.1105, 0.05, 0.1145), TIGHT);
  for (const s of SIDES) {
    const hub = [s * 0.021, 0.092, FACE + 0.0045];
    b.tube('paper', 0.0068, 0.0068, 0.004, hub, facing, 14).box('black', [0.0024, 0.0085, 0.0045], [hub[0], hub[1], hub[2] + 0.0004], [0, 0, 0.5 + s * 0.3]);
  }
  lettering(b, 'black', lift(0.006), 'KATIX', [0, 0.0435], 0.017, 0.0019);
  // Piano keys under the door, one held down.
  for (let i = 0; i < 6; i++) {
    const down = i === 2, x = (i - 2.5) * 0.0335;
    b.hull(i ? 'steel' : 'brick', [-1, 1].flatMap(s => [[-0.012, 0.0165], [0.011, 0.0165], [down ? 0.007 : 0.0155, 0.0195], [down ? 0.005 : 0.0105, 0.0255], [-0.012, 0.0255]].map(([z, y]) => [x + s * 0.0152, y, FACE + z])));
  }
  b.box('black', [0.204, 0.013, 0.004], [0, 0.021, FACE]);
}

function tuner(b) {
  // One dark window with the scale printed inside it, a needle, two knobs and a row of sliders.
  const [left, right] = [-0.262, 0.115];
  b.slab('black', rounded(right - left, 0.05, 0.005, [(left + right) / 2, 0.262], 2), 0.012, [0, 0, FACE]);
  const glass = (u, v, l = 0) => face(u, v, l + 0.006), fine = { proud: 0.0008, sunk: 0.002 };
  for (const [v, count, tall] of [[0.272, 17, 0.006], [0.2525, 13, 0.005]]) {
    strip(b, 'parchment', glass, [[left + 0.016, v], [right - 0.016, v]], 0.0013, fine);
    for (let i = 0; i < count; i++) {
      const u = left + 0.02 + (right - left - 0.04) * (i / (count - 1)) ** 0.9;
      strip(b, 'parchment', glass, [[u, v], [u, v + tall * (i % 4 ? 0.6 : 1.25)]], 0.0016, fine);
    }
  }
  strip(b, 'lampOrange', glass, [[-0.095, 0.2415], [-0.095, 0.2825]], 0.0026, { proud: 0.0016, sunk: 0.002 });
  for (const [x, r, mark] of [[0.156, 0.0235, 0.7], [0.218, 0.0235, -0.4]]) {
    spun(b, 'black', [[0, -0.002], [r, -0.002], [r, 0.003], [r * 0.93, 0.004], [r * 0.88, 0.0195], [0, 0.0195]], [x, 0.262, FACE], facing, 22);
    b.box('paper', [0.0022, r * 0.6, 0.002], [x + Math.sin(mark) * r * 0.5, 0.262 + Math.cos(mark) * r * 0.5, FACE + 0.02], [0, 0, -mark]);
  }
  for (const [i, v] of [0.35, 0.6, 0.75, 0.55, 0.4].entries()) {
    const x = -0.056 + i * 0.028, low = 0.181, high = 0.223;
    patch(b, 'black', face, oblong(x - 0.0028, low, x + 0.0028, high), TIGHT);
    b.box('black', [0.012, 0.0085, 0.012], [x, low + (high - low) * v, FACE + 0.005]).box('paper', [0.0122, 0.0014, 0.0122], [x, low + (high - low) * v, FACE + 0.0052]);
  }
  for (const x of [-0.112, -0.09]) b.rod('steel', 0.0035, [x, 0.2, FACE - 0.002], [x, 0.204, FACE + 0.014], 8);
  b.tube('lampRed', 0.0035, 0.0035, 0.004, [0.092, 0.2, FACE], facing, 10);
}

function housing(b) {
  const middle = [0, MIDDLE];
  b.slab('steel', rounded(WIDE, TALL, 0.02, middle), 0.052, [0, 0, FACE - 0.026], [0, 0, 0], { bevel: 0.005 });
  b.slab('black', rounded(WIDE - 0.006, TALL - 0.006, 0.02, middle), 0.004, [0, 0, FACE - 0.053]);
  b.slab('black', rounded(WIDE, TALL, 0.02, middle), FACE - 0.055 - BACK, [0, 0, (FACE - 0.055 + BACK) / 2], [0, 0, 0], { bevel: 0.006 });
  for (const x of SIDES) for (const z of [-0.04, 0.052]) b.tube('black', 0.013, 0.011, 0.02, [x * 0.29, 0.01, z], [0, 0, 0], 12);
  // Steel corners, screwed on where it gets knocked.
  for (const x of SIDES) b.slab('steel', [[0, 0], [0.036, 0], [0.036, 0.0035], [0.0035, 0.036], [0, 0.036]].map(([u, v]) => [x * (0.3405 - u), FOOT - 0.0015 + v]), 0.03, [0, 0, -0.05]);
}

function back(b) {
  // Battery door, slots, sockets, a rating plate.
  const lid = oblong(-0.12, 0.05, 0.12, 0.135);
  patch(b, 'black', rear, lid, { proud: 0.004, sunk: 0.004 });
  for (let i = 0; i < 5; i++) strip(b, 'black', rear, [[-0.105, 0.066 + i * 0.0115], [0.105, 0.066 + i * 0.0115]], 0.0045, { proud: 0.0065, sunk: 0.002 });
  for (let i = 0; i < 5; i++) for (const s of SIDES) strip(b, 'black', rear, [[s * 0.17, 0.09 + i * 0.02], [s * 0.3, 0.09 + i * 0.02]], 0.007, { proud: 0.005, sunk: 0.003 });
  patch(b, 'steel', rear, oblong(-0.05, 0.172, 0.05, 0.21), TIGHT);
  for (let i = 0; i < 4; i++) patch(b, 'black', rear, oblong(-0.042, 0.178 + i * 0.0075, 0.03 - (i % 2) * 0.024, 0.1805 + i * 0.0075), { proud: 0.0028, sunk: 0.001 });
  for (let i = 0; i < 3; i++) b.tube('steel', 0.006, 0.006, 0.008, [-0.085 - i * 0.022, 0.2, BACK - 0.001], facing, 12);
  for (const x of SIDES) for (const y of [0.034, 0.282]) b.tube('steel', 0.005, 0.005, 0.004, [x * 0.31, y, BACK - 0.001], facing, 8);
}

function handleAndAerial(b) {
  // The handle has dropped back a little on its pivots.
  const lean = -0.028, z = 0.004, high = TOP + 0.075;
  for (const s of SIDES) {
    b.tube('black', 0.02, 0.02, 0.012, [s * (WIDE / 2 + 0.004), TOP - 0.032, z], [0, 0, HALF], 20);
    b.tube('steel', 0.011, 0.011, 0.02, [s * (WIDE / 2 + 0.006), TOP - 0.032, z], [0, 0, HALF], 14);
  }
  const x = WIDE / 2 + 0.013, half = s => [[s * x, TOP - 0.05, z + 0.006], [s * x, TOP - 0.03, z], [s * x, high - 0.03, z + lean * 0.75], [s * (x - 0.012), high - 0.007, z + lean * 0.95], [s * (x - 0.036), high, z + lean]];
  cord(b, 'steel', [...curve(half(-1), 8), ...curve(half(1), 8).reverse()], 0.0085, { sides: 12, flat: 0.75, up: [0, 0, 1] });
  cord(b, 'black', [-0.13, -0.126, 0.126, 0.13].map(u => [u, high, z + lean]), [0.0105, 0.0125, 0.0125, 0.0105], { sides: 12 });
  // Four sections, each thinner; it leans out to the left from its joint.
  let from = [0.285, TOP + 0.006, -0.045];
  const way = [-0.93, 0.36, -0.06];
  b.box('black', [0.03, 0.014, 0.02], [from[0], TOP + 0.003, from[2]]);
  [[0.0048, 0.17], [0.0037, 0.13], [0.0028, 0.1]].forEach(([r, l]) => {
    const to = from.map((v, axis) => v + way[axis] * l);
    b.rod('steel', r, from, to, 12);
    from = to;
  });
  b.ball('steel', 0.0055, from, 12);
}

export function boombox(b) {
  housing(b);
  for (const s of SIDES) speaker(b, s);
  deck(b);
  tuner(b);
  back(b);
  handleAndAerial(b);
  // A strip of masking tape with somebody's name on it.
  const top = plane([0.1, TOP, 0.05], [1, 0, 0.03], [0, 0, -1]);
  patch(b, 'parchment', top, [[-0.045, -0.011], [0.043, -0.013], [0.046, 0.009], [-0.043, 0.011]], { proud: 0.0008, sunk: 0.002 });
  lettering(b, 'black', (u, v, l = 0) => top(u, v, l * 0.2 + 0.0004), 'KIT', [-0.004, -0.001], 0.012, 0.0018);
}
