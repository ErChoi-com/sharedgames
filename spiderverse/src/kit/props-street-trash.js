// City kit: a wire litter basket on collection night, with bags put out beside it.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF } from './builder.js';
import { loft, oblong, patch, plane, spun, strip } from './vehicle-parts.js';
import { chance, pipe, wording } from './street-parts.js';

const FULL_TURN = Math.PI * 2;
const RIM = 0.93, SLATS = 26;
const wireRadius = y => 0.235 + 0.095 * (y / RIM);

// Half a tied bag from its foot to its frayed end: [radius, height], both as shares of the bag's size.
const BAG = [[0.62, 0], [0.88, 0.02], [1, 0.12], [1.03, 0.27], [0.98, 0.43], [0.86, 0.58], [0.68, 0.7], [0.46, 0.79], [0.26, 0.85], [0.12, 0.9], [0.068, 0.94], [0.075, 0.965], [0.13, 1.03], [0.2, 1.1]];
const NECK = 10;

/**
 * A full plastic bag with a tied neck. The film hangs in pleats from the knot, and what is inside pushes flat, hard places
 * into it. `size` is its radius, `tall` its height, `lean` where the neck ends up, `turn` its angle.
 */
function bag(b, ink, [x, y, z], { size, tall, lean = [0, 0], seed = 1, slices = 38, turn = 0 }) {
  const lumps = Array.from({ length: 7 }, (_, i) => [turn + (i + chance(seed + i) * 0.9) / 7 * FULL_TURN, 0.12 + 0.5 * chance(seed * 3 + i), 0.05 + 0.09 * chance(seed * 7 + i)]);
  // Boxes inside, and the ground and neighbours outside, press flat places into the film.
  const sides = Array.from({ length: 7 }, (_, i) => {
    const a = turn + (i + 0.8 * chance(seed * 11 + i)) / 7 * FULL_TURN, up = -0.25 + 0.95 * chance(seed * 17 + i), flat = Math.hypot(1, up);
    return [[Math.cos(a) / flat, up / flat, Math.sin(a) / flat], size * (0.8 + 0.14 * chance(seed * 19 + i))];
  });
  const pressed = p => sides.reduce(([px, py, pz], [[dx, dy, dz], reach]) => {
    const over = 0.82 * Math.max(0, px * dx + (py - tall * 0.36) * dy + pz * dz - reach);
    return [px - dx * over, py - dy * over, pz - dz * over];
  }, p);
  const rings = BAG.map(([r, height], level) => Array.from({ length: slices }, (_, k) => {
    const a = k / slices * FULL_TURN;
    // Every second line is a valley near the neck; the pleats run out at uneven heights.
    const pull = Math.min(1, Math.max(0, (level - 3.5 - 3 * chance((k >> 1) + seed)) / 4.5));
    const pleat = (k % 2 ? -1 : 1) * pull * (level >= NECK - 1 ? 0.2 : 0.13) * (0.6 + 0.8 * chance((k >> 1) + seed * 5));
    const pushed = lumps.reduce((sum, [way, at, much]) => {
      const off = Math.abs(((a - way + 3 * Math.PI) % FULL_TURN) - Math.PI);
      return sum + much * Math.max(0, 1 - (off / 0.62) ** 2) * Math.max(0, 1 - ((height - at) / 0.3) ** 2);
    }, 0);
    // Creases run from the knot over the belly, some long and some short.
    const crease = 0.045 * Math.max(0, 1 - Math.abs(height - 0.5) / 0.45) * (Math.abs(((a * 1.43 + height * (1.5 + seed % 3) + seed) % 1 + 1) % 1 - 0.5) * 4 - 1) * chance(Math.floor(a * 1.43 + height * (1.5 + seed % 3) + seed));
    const wide = size * (r * (1 + pleat) + pushed + crease), up = height * tall + (level === BAG.length - 1 ? 0.03 * chance(k + seed) : 0);
    const drift = Math.max(0, height - 0.3) ** 1.4 * 1.6;
    return pressed([Math.cos(a) * wide, up, Math.sin(a) * wide]).map((v, axis) => v + (axis === 1 ? 0 : lean[axis >> 1] * drift));
  }));
  loft(b, ink, rings, false, [x, y, z]);
  // The tie, pulled tight, with its two ends.
  const drift = Math.max(0, BAG[NECK][1] - 0.3) ** 1.4 * 1.6, knot = [x + lean[0] * drift, y + BAG[NECK][1] * tall, z + lean[1] * drift];
  b.ring('paper', size * 0.075, 0.008, knot, [HALF + 0.12, 0, 0], 14, 6);
  for (const [dx, dz] of [[0.09, 0.05], [0.05, 0.1]]) pipe(b, 'paper', 0.005, [[knot[0], knot[1], knot[2] + size * 0.07], [knot[0] + dx * 0.6, knot[1] + 0.012, knot[2] + dz], [knot[0] + dx, knot[1] - 0.03, knot[2] + dz + 0.02]], 5);
}

function basket(b) {
  // The liner fills the basket and is folded over its rim.
  spun(b, 'glass', [[0, 0.05], ...[0.05, 0.3, 0.6, 0.86].map(y => [wireRadius(y) - 0.022, y]), [0.29, 0.9], [0, 0.86]], [0, 0, 0], [0, 0, 0], 24);
  const fold = Array.from({ length: 40 }, (_, k) => {
    const a = k / 40 * FULL_TURN, hang = 0.075 + 0.05 * chance(k >> 2) + 0.03 * Math.sin(k * 0.9), puff = 0.016 + 0.01 * (k % 2);
    return [[0.29, 0.885], [0.318, RIM + 0.022], [0.342 + puff * 0.4, RIM + 0.014], [0.35 + puff, RIM - 0.03], [0.338 + puff, RIM - hang], [0.33, RIM - hang + 0.01], [0.337, RIM - 0.02]].map(([r, y]) => [Math.cos(a) * r, y, Math.sin(a) * r]);
  });
  loft(b, 'glass', fold, true);
  for (let i = 0; i < SLATS; i++) {
    const a = i / SLATS * FULL_TURN, spot = y => [Math.sin(a) * wireRadius(y), y, Math.cos(a) * wireRadius(y)];
    const half = 0.013 * Math.cos(a), deep = 0.013 * Math.sin(a);
    loft(b, 'green', [spot(0.045), spot(RIM - 0.01)].map(([x, y, z]) => [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([side, out]) => [x + side * half + out * Math.sin(a) * 0.007, y, z - side * deep + out * Math.cos(a) * 0.007])));
  }
  const hoop = (y, tall, out = 0.013) => spun(b, 'green', [[wireRadius(y) - 0.004, y - tall / 2], [wireRadius(y) + out, y - tall / 2], [wireRadius(y) + out, y + tall / 2], [wireRadius(y) - 0.004, y + tall / 2]], [0, 0, 0], [0, 0, 0], 32);
  hoop(0.05, 0.045, 0.014);
  hoop(0.3, 0.03);
  hoop(0.68, 0.03);
  b.ring('green', wireRadius(RIM) + 0.002, 0.012, [0, RIM, 0], [HALF, 0, 0], 32, 6);
  for (let i = 0; i < 3; i++) b.tube('green', 0.02, 0.024, 0.04, [Math.sin(i * 2.1 + 0.5) * 0.2, 0.02, Math.cos(i * 2.1 + 0.5) * 0.2], [0, 0, 0], 10);
  // The city's plate, bolted to two hoops.
  const plate = plane([0, 0.52, wireRadius(0.52) + 0.018], [1, 0, 0], [0, 1, 0.1]);
  patch(b, 'green', plate, oblong(-0.185, -0.07, 0.185, 0.07), { proud: 0.006, sunk: 0.006 });
  wording(b, 'paper', (u, v, lift) => plate(u, v, lift + 0.006), 'LITTER', [0, 0], 0.08, { pen: 0.016, gap: 0.8 });
}

/** A paper cup with its lid, along the y axis of `turn`. */
function cup(b, at, turn) {
  spun(b, 'paper', [[0, -0.055], [0.027, -0.055], [0.038, 0.05], [0, 0.05]], at, turn, 16);
  spun(b, 'steel', [[0, 0.046], [0.042, 0.046], [0.042, 0.056], [0.035, 0.066], [0, 0.066]], at, turn, 16);
}

function rubbish(b) {
  // Crumpled paper: a few hard planes each.
  const crumple = (ink, [x, y, z], size, seed) => b.hull(ink, Array.from({ length: 16 }, (_, i) => {
    const up = 1 - (i + 0.5) / 8, around = i * 2.4 + seed, r = Math.sqrt(1 - up * up), far = size * (0.75 + 0.45 * chance(i + seed * 13));
    return [Math.cos(around) * r * far, up * far * 0.85, Math.sin(around) * r * far];
  }), [x, y, z]);
  crumple('paper', [0.09, 0.945, 0.12], 0.075, 1);
  crumple('parchment', [-0.15, 0.93, 0.08], 0.085, 4);
  crumple('paper', [-0.02, 0.92, -0.15], 0.1, 8);
  crumple('glass', [0.16, 0.92, -0.08], 0.11, 6);
  // A take-away box pushed in on its corner.
  b.box('parchment', [0.27, 0.035, 0.27], [-0.04, 1.0, -0.04], [0.95, 0.5, 0.55]);
  cup(b, [0.01, 1.0, 0.19], [0.5, 0, -1.0]);
  cup(b, [0.2, 0.038, 0.6], [HALF, 0, 1.1]);
}

/** Flattened boxes, tied up with string and leaning on the basket. */
function cardboard(b) {
  const sheets = [[0.62, 0.82, 0], [0.56, 0.9, 0.03], [0.66, 0.74, -0.03], [0.5, 0.86, 0.05]];
  const face = plane([0.12, 0, -0.55], [1, 0, 0.12], [-0.02, 1, 0.2]);
  sheets.forEach(([wide, tall, off], i) => patch(b, 'wood', (u, v, lift) => face(u, v, lift - i * 0.024), oblong(off - wide / 2, 0.012 + i * 0.004, off + wide / 2, tall), { proud: 0.008, sunk: 0.008 }));
  strip(b, 'parchment', face, [[-0.31, 0.45], [0.31, 0.45]], 0.055, { proud: 0.011, sunk: 0 });
  strip(b, 'paper', face, [[0.05, 0.005], [0.07, 0.83]], 0.01, { proud: 0.015, sunk: 0 });
}

export function trashCan(b) {
  basket(b);
  rubbish(b);
  cardboard(b);
  bag(b, 'glass', [0.67, 0, 0.12], { size: 0.32, tall: 0.72, lean: [-0.09, 0.03], seed: 3 });
  bag(b, 'glass', [-0.42, 0, 0.36], { size: 0.27, tall: 0.5, lean: [0.1, 0.07], seed: 8, turn: 1 });
}
