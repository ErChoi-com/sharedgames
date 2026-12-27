// City kit: the painted rickshaw. Three small wheels, a round nose, a soft hood and too many ornaments.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, star } from './builder.js';
import {
  archEdge, body, flow, follow, glare, loft, mud, numberPlate, oblong, patch, plane, roadWheel, roundLamp, sideOf, softened, stationsOf, sticker, strip,
} from './vehicle-parts.js';

const WHEEL = 0.25, REAR = -0.92, FRONT = 1.05, FLOOR = 0.46;

function nose(b) {
  // Rows from the skirt up: half width, height, how far forward the middle reaches, how far back the sides end.
  const rows = [[0.46, 0.34, 1.26, 0.62], [0.56, 0.44, 1.38, 0.58], [0.6, 0.66, 1.36, 0.56], [0.62, 0.86, 1.22, 0.58], [0.61, 1.02, 0.98, 0.62], [0.6, 1.07, 0.9, 0.64]];
  const around = [[-1, 0], [-0.98, 0.45], [-0.78, 0.82], [-0.4, 0.97], [0, 1], [0.4, 0.97], [0.78, 0.82], [0.98, 0.45], [1, 0]];
  const fine = softened(softened(rows)), bent = softened(softened(around));
  loft(b, 'teal', fine.map(([w, y, front, end]) => bent.map(([x, t]) => [x * w, y, end + (front - end) * t])));
  const face = Object.assign((x, y, lift = 0) => {
    const at = i => follow(rows.map(row => [row[1], row[i]]), y), share = Math.min(1, Math.abs(x) / at(0));
    return [x, y, at(3) + (at(2) - at(3)) * follow([[0, 1], [0.4, 0.97], [0.78, 0.82], [0.98, 0.45], [1, 0]], share) + lift];
  }, { step: 0.07 });
  // A sunburst of petals around the lamp, and a yellow lip along the skirt.
  strip(b, 'yellow', face, [[-0.43, 0.5], [-0.22, 0.5], [0, 0.5], [0.22, 0.5], [0.43, 0.5]], 0.06, { proud: 0.016 });
  for (const s of SIDES) {
    strip(b, 'pink', face, [[s * 0.2, 0.66], [s * 0.34, 0.74], [s * 0.45, 0.88]], [0.02, 0.09, 0.02], { proud: 0.014 });
    strip(b, 'orange', face, [[s * 0.16, 0.6], [s * 0.34, 0.63], [s * 0.46, 0.74]], [0.02, 0.06, 0.01], { proud: 0.014 });
    roundLamp(b, 'lampOrange', 0.045, [s * 0.42, 0.95, 1.055], 1, 20);
  }
  roundLamp(b, 'lampYellow', 0.13, [0, 0.8, 1.29]);
  // The mudguard hangs under the nose; the wheel turns inside it.
  loft(b, 'yellow', Array.from({ length: 28 }, (_, i) => {
    const a = 0.1 + i * 0.1, w = 0.12 - 0.04 * Math.max(0, Math.abs(i - 13.5) / 13.5 - 0.7) / 0.3, out = r => [WHEEL + Math.sin(a) * r, FRONT + Math.cos(a) * r];
    return [[w, 0.28], [w, 0.33], [-w, 0.33], [-w, 0.28]].map(([x, r]) => [x, ...out(r)]);
  }));
  for (const s of SIDES) roadWheel(b, [s * 0.035, WHEEL, FRONT], WHEEL, 0.085, s, { rim: 'yellow', trim: null, slots: 5 });
  b.box('steel', [0.9, 0.06, 0.05], [0, 0.4, 1.4]);
  for (const s of SIDES) b.box('steel', [0.05, 0.16, 0.05], [s * 0.3, 0.43, 1.425]);
}

function tub(b) {
  const width = [[-1.4, 0.56], [-1.385, 0.6], [-1.35, 0.635], [-1.28, 0.65], [-0.4, 0.66], [-0.27, 0.65]], top = [[-1.4, 0.94], [-1.35, 0.965], [-0.27, 0.98]];
  const section = z => {
    const w = flow(width, z), rest = 0.31 ** 2 - (z - REAR) ** 2, low = rest > 0 ? Math.max(0.3, WHEEL + Math.sqrt(rest)) : 0.3;
    return [[w - 0.03, low], [w, Math.max(0.36, low + 0.02)], [w, 0.72], [w, 0.93], [w - 0.03, follow(top, z)]];
  };
  body(b, 'teal', stationsOf(width.map(([z]) => z), archEdge([REAR, WHEEL], 0.309, 0.305).map(([z]) => z)), section, z => follow(top, z));
  b.box('teal', [1.28, 0.16, 1.1], [0, FLOOR - 0.08, 0.2]).box('black', [1.18, 0.02, 0.86], [0, FLOOR + 0.008, 0.18]);
  for (const s of SIDES) {
    const side = sideOf(section, s);
    mud(b, side, [-0.59, -0.29], 0.305, 0.14, s + 2);
    mud(b, side, [-1.36, -1.24], 0.305, 0.16, s + 4);
    strip(b, 'yellow', side, [[-1.32, 0.82], [-0.3, 0.82]], 0.13, { proud: 0.014 });
    for (let i = 0; i < 4; i++) patch(b, i % 2 ? 'orange' : 'pink', side, [[-1.17 + i * 0.24, 0.765], [-1.1 + i * 0.24, 0.82], [-1.17 + i * 0.24, 0.875], [-1.24 + i * 0.24, 0.82]], { proud: 0.024 });
    strip(b, 'black', side, archEdge([REAR, WHEEL], 0.31, 0.32), 0.035, { proud: 0.02, sunk: 0.04 });
    strip(b, 'steel', side, [[-1.3, 0.94], [-0.29, 0.94]], 0.025, { proud: 0.02 });
    b.slab('paper', star(0.075, 0.032, 5), 0.03, [s * 0.655, 0.62, -0.4], [0, HALF, 0]);
    patch(b, 'rust', side, [[-0.62, 0.34], [-0.36, 0.34], [-0.4, 0.4], [-0.47, 0.38], [-0.53, 0.45], [-0.59, 0.42]], { proud: 0.006 });
    roadWheel(b, [s * 0.58, WHEEL, REAR], WHEEL, 0.16, s, { rim: 'yellow', trim: 'paper', slots: 5, turn: s });
    b.box('black', [0.2, 0.2, 0.03], [s * 0.42, 0.76, -1.405]).box('lampRed', [0.15, 0.08, 0.03], [s * 0.42, 0.8, -1.42]).box('lampOrange', [0.15, 0.06, 0.03], [s * 0.42, 0.715, -1.42]);
    b.box('black', [0.2, 0.2, 0.02], [s * 0.55, 0.22, -1.24]);
  }
  sticker(b, plane([0, 0, -1.4], [-1, 0, 0], [0, 1, 0]), [0.08, 0.81], 0.055, 'fish');
  numberPlate(b, plane([0, 0, -1.41], [-1, 0, 0], [0, 1, 0]), [0, 0.6], '7T-4');
  strip(b, 'black', plane([0, 0, -1.4], [-1, 0, 0], [0, 1, 0]), oblong(-0.28, 0.71, 0.28, 0.9), 0.016, { closed: true, proud: 0.005 });
  b.box('steel', [1.16, 0.08, 0.06], [0, 0.38, -1.44]);
}

function hood(b) {
  // Cloth over three hoops: it sags between them. Each ring is z, height of the crown, half width.
  const hoops = [[-1.4, 1.72, 0.68], [-1.22, 1.88, 0.7], [-0.95, 1.9, 0.68], [-0.62, 1.99, 0.71], [-0.25, 1.94, 0.685], [0.12, 2.0, 0.71], [0.45, 1.94, 0.69], [0.8, 1.9, 0.7], [0.9, 1.84, 0.69]];
  loft(b, 'pink', softened(softened(hoops)).map(([z, y, w]) => [[w, y - 0.2], [w - 0.03, y - 0.08], [w - 0.14, y - 0.02], [0, y + 0.02], [0.14 - w, y - 0.02], [0.03 - w, y - 0.08], [-w, y - 0.2], [0.05 - w, y - 0.2], [0.17 - w, y - 0.07], [0, y - 0.03], [w - 0.17, y - 0.07], [w - 0.05, y - 0.2]]
    .map(([x, height]) => [x, height, z])));
  // The back curtain with a small window of its own.
  const back = plane([0, 0.95, -1.36], [-1, 0, 0], [0, 0.8, -0.05]);
  strip(b, 'pink', back, oblong(-0.56, 0.1, 0.56, 0.69), 0.2, { closed: true, proud: 0.02, sunk: 0.02 });
  strip(b, 'yellow', back, oblong(-0.45, 0.21, 0.45, 0.58), 0.035, { closed: true, proud: 0.03 });
  for (const s of SIDES) {
    const side = (z, y, lift = 0) => [s * (0.66 + (y - 0.95) * 0.03 + lift), y, z];
    patch(b, 'pink', side, [[-1.38, 0.95], [-0.95, 0.95], [-0.8, 1.35], [-0.72, 1.8], [-1.38, 1.7]], { proud: 0.02, sunk: 0.02 });
    strip(b, 'yellow', side, [[-0.95, 0.97], [-0.8, 1.35], [-0.72, 1.78]], 0.035, { proud: 0.03 });
    strip(b, 'yellow', (z, y, lift = 0) => [s * (0.69 + lift), y, z], [[-1.2, 1.7], [-0.95, 1.7], [-0.62, 1.78], [-0.25, 1.73], [0.12, 1.79], [0.45, 1.74], [0.86, 1.68]], 0.05, { proud: 0.03, sunk: 0.02 });
    b.rod('black', 0.022, [s * 0.6, 1.04, 0.86], [s * 0.64, 1.76, 0.74], 6).rod('black', 0.022, [s * 0.63, 0.95, -0.33], [s * 0.66, 1.8, -0.36], 6);
    // Mirrors on stalks.
    b.rod('black', 0.012, [s * 0.6, 1.2, 0.84], [s * 0.82, 1.36, 0.92], 5).turned('yellow', [[0, -0.02], [0.05, -0.015], [0.09, 0.01], [0, 0.01]], [s * 0.84, 1.4, 0.93], [-HALF, 0, 0], 28);
    b.tube('sky', 0.074, 0.074, 0.01, [s * 0.84, 1.4, 0.917], [HALF, 0, 0], 28);
  }
  for (let i = 0; i < 9; i++) b.tube(i % 2 ? 'orange' : 'yellow', 0.012, 0.032, 0.11, [-0.56 + i * 0.14, 1.66 + (i % 2) * 0.012, 0.93], [0, 0, 0], 6);
  b.box('black', [1.24, 0.05, 0.05], [0, 1.73, 0.86]);
}

function cabin(b) {
  const pane = plane([0, 1.06, 0.92], [1, 0, 0], [0, 0.68, -0.14]);
  strip(b, 'black', pane, [[-0.57, 0.02], [0.57, 0.02], [0.59, 0.66], [-0.59, 0.66]], 0.045, { closed: true, proud: 0.02 });
  glare(b, pane, 0.05, 0.63, [[-0.42, -0.24, 0.24], [-0.17, -0.12, 0.24], [0.2, 0.3, 0.24]]);
  strip(b, 'black', pane, [[-0.05, 0.03], [-0.34, 0.2]], 0.02, { proud: 0.03 });
  b.box('violet', [1.14, 0.14, 0.5], [0, 1.0, -0.72]).box('violet', [0.55, 0.46, 0.12], [-0.29, 1.26, -1.03], [-0.15, 0, 0]).box('violet', [0.55, 0.46, 0.12], [0.29, 1.26, -1.03], [-0.15, 0, 0]);
  b.box('orange', [0.3, 0.26, 0.1], [0.3, 1.2, -0.88], [-0.3, 0, 0.3]);
  b.box('black', [0.42, 0.34, 0.3], [0, 0.62, 0.02]).box('rust', [0.48, 0.1, 0.38], [0, 0.84, 0.02]).box('rust', [0.44, 0.24, 0.07], [0, 1.04, -0.17], [-0.12, 0, 0]);
  b.rod('black', 0.025, [0, 0.5, 0.75], [0, 1.18, 0.58], 7).rod('steel', 0.018, [-0.34, 1.2, 0.54], [0.34, 1.2, 0.54], 6);
  for (const s of SIDES) b.rod('black', 0.028, [s * 0.24, 1.2, 0.54], [s * 0.37, 1.2, 0.53], 7);
}

export function autoRickshaw(b) {
  tub(b);
  nose(b);
  hood(b);
  cabin(b);
}
