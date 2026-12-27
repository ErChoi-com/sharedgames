// World kit: the hover car. A long smooth body with an open-looking cockpit, held up by four lift rings.
// Metres, y up. It rests on three landing feet on y = 0, front facing +z.
import { SIDES } from './builder.js';
import { body, every, flow, follow, glare, lettering, loft, mud, oblong, patch, plane, seat, sideOf, softened, spun, stationsOf, sticker, strip } from './vehicle-parts.js';

const FULL_TURN = Math.PI * 2;
const WIDTH = [[-2.25, 0.62], [-2.05, 0.8], [-1.4, 0.92], [-0.4, 0.96], [0.5, 0.94], [1.3, 0.8], [2.0, 0.6], [2.3, 0.44], [2.4, 0.32]];
const TOP = [[-2.25, 0.93], [-2.05, 1.0], [-1.4, 1.03], [-0.4, 1.0], [0.5, 0.97], [1.3, 0.88], [2.0, 0.77], [2.3, 0.7], [2.4, 0.65]];
const LOW = [[-2.25, 0.62], [-2.05, 0.54], [-1.4, 0.47], [0.5, 0.45], [1.3, 0.47], [2.0, 0.51], [2.3, 0.54], [2.4, 0.57]];
const HUMP = [[-2.25, 0.03], [-1.4, 0.05], [-1.2, 0], [0.9, 0], [1.3, 0.05], [2.4, 0.02]];

function section(z) {
  const w = flow(WIDTH, z), top = flow(TOP, z), low = flow(LOW, z), tall = top - low;
  return softened([[w * 0.62, low], [w * 0.92, low + tall * 0.22], [w, low + tall * 0.45], [w * 0.97, low + tall * 0.68], [w * 0.88, low + tall * 0.9], [w * 0.76, top]]);
}
const crown = z => flow(TOP, z) + follow(HUMP, z);

function cockpit(b) {
  b.box('navy', [1.3, 0.03, 1.9], [0, 0.995, -0.2]);
  // The roof is a floating blade on slim posts.
  loft(b, 'paper', softened([[-1.0, 0.34, 1.5], [-0.85, 0.46, 1.54], [-0.3, 0.5, 1.58], [0.1, 0.47, 1.55], [0.22, 0.36, 1.5]]).map(([z, w, y]) => softened([[w, y - 0.03], [w + 0.02, y], [w * 0.7, y + 0.045], [-w * 0.7, y + 0.045], [-w - 0.02, y], [-w, y - 0.03]]).map(([x, height]) => [x, height, z])));
  const front = plane([0, 0.93, 1.02], [1, 0, 0], [0, 0.6, -0.85]), rear = plane([0, 1.0, -1.42], [-1, 0, 0], [0, 0.5, 0.45]);
  strip(b, 'black', front, [[-0.66, 0.03], [0.66, 0.03], [0.46, 1.0], [-0.46, 1.0]], 0.045, { closed: true, proud: 0.016, sunk: 0.02 });
  strip(b, 'black', rear, [[-0.62, 0.03], [0.62, 0.03], [0.42, 0.66], [-0.42, 0.66]], 0.045, { closed: true, proud: 0.016, sunk: 0.02 });
  glare(b, front, 0.06, 0.97, [[-0.4, -0.18, 0.3], [-0.1, -0.05, 0.3]]);
  glare(b, rear, 0.06, 0.63, [[-0.2, 0.0, 0.2]]);
  for (const s of SIDES) {
    const side = (z, y, lift = 0) => [s * (0.7 - (y - 0.98) * 0.4 + lift), y, z];
    strip(b, 'black', side, [[0.92, 0.985], [0.2, 1.5], [-0.92, 1.49], [-1.36, 0.985]], 0.05, { closed: true, proud: 0.014, sunk: 0.02 });
    strip(b, 'paper', side, [[-0.42, 0.97], [-0.5, 1.53]], 0.09, { proud: 0.02, sunk: 0.03 });
    glare(b, side, 1.01, 1.46, [[-0.3, -0.14, 0.24], [-0.07, -0.03, 0.24]]);
    seat(b, 'orange', [s * 0.3, 0.98, -0.25], 0.42, 0.3);
  }
  seat(b, 'orange', [0, 0.98, -0.95], 0.8, 0.24, false);
  // No wheel to steer with, but a yoke and a glowing dial.
  b.box('black', [1.1, 0.1, 0.22], [0, 1.03, 0.66]).box('lampCyan', [0.3, 0.05, 0.02], [0.3, 1.06, 0.54]);
  b.box('black', [0.26, 0.03, 0.03], [0.3, 1.14, 0.38]).rod('black', 0.02, [0.3, 1.14, 0.38], [0.3, 1.02, 0.6], 6);
  for (const s of SIDES) b.box('black', [0.03, 0.1, 0.03], [0.3 + s * 0.13, 1.17, 0.37]);
}

function liftRing(b, s, z) {
  const at = [s * 1.42, 0.58, z];
  spun(b, 'steel', [[0.36, -0.08], [0.4, -0.12], [0.5, -0.13], [0.56, -0.085], [0.585, 0.0], [0.565, 0.08], [0.5, 0.128], [0.4, 0.12], [0.36, 0.07]], at, [0, 0, 0], 48);
  spun(b, 'lampCyan', [[0.3, -0.03], [0.375, -0.06], [0.375, 0.0]], [at[0], at[1] - 0.02, z], [0, 0, 0], 48);
  spun(b, 'orange', [[0.485, 0.123], [0.53, 0.112], [0.51, 0.09]], [at[0], at[1] + 0.008, z], [0, 0, 0], 48);
  // Fan blades twisted around a hub.
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * FULL_TURN + z, c = Math.cos(a), d = Math.sin(a), out = (r, across, y) => [at[0] + c * r - d * across, at[1] + y, z + d * r + c * across];
    loft(b, 'teal', [[0.06, 0.04, 0.02], [0.37, 0.09, 0.03]].map(([r, w, tilt]) => [out(r, -w, -tilt), out(r, w, tilt), out(r, w, tilt + 0.015), out(r, -w, 0.015 - tilt)]));
  }
  spun(b, 'steel', [[0, -0.06], [0.09, -0.05], [0.09, 0.04], [0, 0.1]], at, [0, 0, 0], 24);
  // The arm that carries it, with a fairing.
  loft(b, 'paper', [[0.7, 0.19, 0.09], [0.95, 0.12, 0.055], [1.02, 0.1, 0.05]].map(([x, deep, thick]) => [[-deep, 0], [0, thick], [deep, 0], [0, -thick]].map(([dz, dy]) => [s * x, 0.64 + dy, z + dz])));
}

function trim(b) {
  for (const s of SIDES) {
    const side = sideOf(section, s, 0.12);
    strip(b, 'orange', side, [[-2.02, 0.7], [-1.4, 0.72], [-0.4, 0.72], [0.5, 0.7], [1.3, 0.66], [1.95, 0.62]], [0.12, 0.1, 0.07, 0.06, 0.04, 0.01], { proud: 0.01 });
    // One long door, a flush handle, vents, and scrapes low on the flank.
    strip(b, 'black', side, [[0.72, 0.58], [0.74, 0.7], [0.68, 0.82], [0.6, 0.92]], 0.016, { proud: 0.006 });
    strip(b, 'black', side, [[-0.62, 0.58], [-0.6, 0.72], [-0.62, 0.84], [-0.7, 0.95]], 0.016, { proud: 0.006 });
    strip(b, 'black', side, [[-0.62, 0.58], [-0.4, 0.57], [0.5, 0.57], [0.72, 0.58]], 0.016, { proud: 0.006 });
    strip(b, 'steel', side, [[-0.46, 0.84], [-0.24, 0.84]], 0.03, { proud: 0.022 });
    for (let i = 0; i < 4; i++) strip(b, 'black', side, [[-1.0 - i * 0.09, 0.82], [-1.05 - i * 0.09, 0.92]], 0.035, { proud: 0.008 });
    lettering(b, 'violet', (u, v, lift) => side(-s * u, v, lift), '27', [-s * 0.1, 0.68], 0.12);
    // Lamps: a slit with a brow in front, a stack behind.
    const front = plane([0, 0, 2.4], [1, 0, 0], [0, 1, 0]), rear = plane([0, 0, -2.25], [-1, 0, 0], [0, 1, 0]);
    patch(b, 'lampYellow', front, [[s * 0.1, 0.6], [s * 0.29, 0.61], [s * 0.29, 0.65], [s * 0.1, 0.635]], { proud: 0.03 });
    patch(b, 'black', rear, oblong(s * 0.36 - 0.2, 0.7, s * 0.36 + 0.2, 0.88), { proud: 0.01 });
    for (const x of [0.24, 0.36, 0.48]) patch(b, 'lampRed', rear, oblong(s * x - 0.045, 0.73, s * x + 0.045, 0.85), { proud: 0.026 });
    // Tail fins.
    loft(b, 'orange', [[-1.35, -2.1, 0.66, 0.97, 0.05], [-1.95, -2.32, 0.86, 1.5, 0.035], [-2.15, -2.42, 0.94, 1.76, 0.02]].map(([from, to, x, y, w]) => [[x - w, y, from], [x + w, y, from], [x + w, y, to], [x - w, y, to]].map(([px, py, pz]) => [s * px, py, pz])));
    b.box('lampRed', [0.03, 0.06, 0.1], [s * 0.945, 1.76, -2.3]);
  }
  const deck = Object.assign((x, z, lift = 0) => [x, flow(TOP, z) + follow(HUMP, z) * (1 - Math.abs(x) / (flow(WIDTH, z) * 0.76)) + lift, z], { step: 0.12 });
  // Even the future has stickers and dirt.
  sticker(b, sideOf(section, 1), [-1.72, 0.66], 0.075, 'eye', { flip: -1 });
  sticker(b, sideOf(section, -1), [-1.7, 0.66], 0.08, 'sun');
  sticker(b, (u, v, lift) => deck(-u, v, lift), [-0.42, -1.72], 0.09, 'fish', { tilt: 0.15 });
  for (const s of SIDES) mud(b, sideOf(section, s), [-0.8, 0.75], 0.53, 0.05, s + 3);
  strip(b, 'lampCyan', plane([0, 0, 2.4], [1, 0, 0], [0, 1, 0]), [[-0.28, 0.585], [0.28, 0.585]], 0.025, { proud: 0.02 });
  strip(b, 'orange', deck, [[0, 1.12], [0, 1.3], [0, 2.0], [0, 2.3]], [0.26, 0.25, 0.14, 0.05], { proud: 0.012 });
  for (const s of SIDES) strip(b, 'black', deck, [[s * 0.52, 1.14], [s * 0.5, 1.3], [s * 0.36, 2.0], [s * 0.2, 2.28]], 0.014, { proud: 0.005 });
  for (let i = 0; i < 4; i++) strip(b, 'black', deck, [[-0.36, -1.56 - i * 0.12], [0.36, -1.56 - i * 0.12]], 0.05, { proud: 0.036 });
}

export function hoverCar(b) {
  const stations = stationsOf([...WIDTH.map(([z]) => z), -2.22, -2.15, 2.36, 2.38], every(0.12, -1.94, 2.24));
  body(b, 'paper', stations, section, crown);
  cockpit(b);
  trim(b);
  for (const s of SIDES) for (const z of [1.15, -1.25]) liftRing(b, s, z);
  // Landing feet with a hinge.
  for (const [x, z] of [[0, 1.6], [-0.5, -1.4], [0.5, -1.4]]) {
    b.rod('steel', 0.035, [x, 0.6, z], [x, 0.06, z], 8).rod('black', 0.05, [x - 0.06, 0.36, z], [x + 0.06, 0.36, z], 8).rod('steel', 0.02, [x, 0.34, z], [x, 0.56, z - 0.24], 6);
    b.turned('black', [[0, 0], [0.17, 0], [0.16, 0.035], [0.06, 0.08], [0, 0.08]], [x, 0, z], [0, 0, 0], 28);
  }
}
