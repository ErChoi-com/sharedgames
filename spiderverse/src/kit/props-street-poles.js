// City kit: what stands on a pole. Rolled steel poles on bolted feet; everything on them is strapped, clamped or wired.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc } from './builder.js';
import { between, follow, loft, oblong, patch, plane, softened, spun, strip } from './vehicle-parts.js';
import { around, boltCircle, casing, chips, cornerBolts, pipe, roundedRect, smallPrint, strap, wording } from './street-parts.js';

const FULL_TURN = Math.PI * 2;

/** An eight-sided tapering pole. `profile` is [[y, radius], ...]. */
function pole(b, ink, profile, sides = 8) {
  loft(b, ink, profile.map(([y, r]) => Array.from({ length: sides }, (_, k) => {
    const a = (k + 0.5) / sides * FULL_TURN;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  })));
}

/** The cast foot of a pole: a plate on four anchor bolts, a square box with a small door for the wiring, a collar. */
function poleFoot(b, ink, wide, tall) {
  casing(b, 'black', [wide * 1.35, 0.035, wide * 1.35], [0, 0.0175, 0], { radius: 0.02, edge: 0.006 });
  for (const x of SIDES) for (const z of SIDES) {
    b.tube('steel', 0.022, 0.022, 0.026, [x * wide * 0.56, 0.048, z * wide * 0.56], [0, x, 0], 6).tube('steel', 0.011, 0.011, 0.03, [x * wide * 0.56, 0.073, z * wide * 0.56], [0, 0, 0], 8);
  }
  const level = (y, w) => roundedRect(w, w, w * 0.14, 2).map(([x, z]) => [x, y, z]);
  loft(b, ink, [level(0.03, wide), level(0.09, wide), level(0.12, wide * 0.94), level(tall - 0.12, wide * 0.8), level(tall - 0.07, wide * 0.78), level(tall, wide * 0.56)]);
  const face = plane([0, tall * 0.5, wide * 0.435], [1, 0, 0], [0, 1, -wide * 0.07 / (tall - 0.24)]);
  const door = (inset, lift) => roundedRect(wide * 0.5 - inset * 2, tall * 0.5 - inset * 2, 0.02, 2).map(([x, y]) => face(x, y, lift));
  loft(b, ink, [door(0, -0.02), door(0, 0.008), door(0.006, 0.012)]);
  cornerBolts(b, 'steel', (u, v, lift) => face(u, v, lift + 0.012), [0, 0], [0, tall * 0.4], 0.011);
}

/** A flat sheet-metal sign, facing `turn` radians off +z, strapped to the pole at `radius`. Returns the surface to letter it on. */
function plateSign(b, ink, [x, y, z], width, height, turn = 0, tilt = 0) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)], [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const face = plane([x, y, z], [c * ct, st, -s * ct], [-c * st, ct, s * st]);
  const edge = (inset, lift) => roundedRect(width - inset * 2, height - inset * 2, 0.025, 2).map(([u, v]) => face(u, v, lift));
  loft(b, ink, [edge(0, -0.005), edge(0, 0.003), edge(0.002, 0.005)]);
  return (u, v, lift = 0) => face(u, v, lift + 0.005);
}

export function streetLamp(b) {
  const thick = [[0.44, 0.105], [1.5, 0.099], [3.4, 0.084], [5.45, 0.066]], radiusAt = y => follow(thick, y) * 0.97;
  poleFoot(b, 'steel', 0.4, 0.62);
  pole(b, 'steel', [[0.44, 0.105], [5.45, 0.066]]);
  spun(b, 'steel', [[0, 0.6], [0.135, 0.6], [0.14, 0.62], [0.135, 0.64], [0.11, 0.655], [0, 0.655]], [0, 0, 0], [0, 0, 0], 24);
  // The arm leaves through a clamp, rises and runs out flat over the street. A thin stay below keeps it from nodding.
  const arm = softened(softened([[0, 5.2, 0.0], [0, 5.5, 0.04], [0, 5.86, 0.42], [0, 6.0, 1.0], [0, 6.02, 1.48]]));
  pipe(b, 'steel', arm.map((_, i) => 0.052 - 0.018 * i / (arm.length - 1)), arm, 14);
  spun(b, 'steel', [[0, 5.36], [0.078, 5.36], [0.082, 5.37], [0.082, 5.47], [0.07, 5.5], [0.03, 5.53], [0, 5.535]], [0, 0, 0], [0, 0, 0], 20);
  pipe(b, 'steel', 0.016, softened([[0, 4.72, 0.07], [0, 4.9, 0.42], [0, 5.55, 0.7], [0, 5.985, 1.12]]), 12);
  for (const y of [4.72, 5.2]) strap(b, radiusAt(y) + 0.006, y, 0.06);
  b.box('steel', [0.05, 0.09, 0.05], [0, 4.72, 0.085]);
  // The lamp head: a neck that grips the arm, a flat casting, a deep glass below and the light sensor on top.
  const head = [[1.36, 0.045, 0.045, 0.045], [1.47, 0.052, 0.05, 0.05], [1.53, 0.095, 0.062, 0.055], [1.64, 0.14, 0.082, 0.058], [1.82, 0.158, 0.09, 0.056], [1.98, 0.14, 0.078, 0.05], [2.08, 0.1, 0.055, 0.042], [2.13, 0.05, 0.03, 0.034]];
  const cut = [0, 25, 50, 90, 130, 155, 180].map(d => d * Math.PI / 180);
  loft(b, 'steel', head.map(([z, w, up, down]) => [...cut.map(a => [Math.cos(a) * w, 6.02 + Math.sin(a) * up, z]), [-w * 0.94, 6.02 - down, z], [w * 0.94, 6.02 - down, z]]));
  spun(b, 'lampYellow', [[0, 0.05], [0.112, 0.05], [0.112, 0], [0.104, -0.035], [0.08, -0.07], [0.04, -0.09], [0, -0.095]], [0, 5.95, 1.82], [0, 0, 0], 28);
  spun(b, 'steel', [[0.108, 0.03], [0.128, 0.03], [0.128, -0.006], [0.12, -0.012], [0.108, -0.006]], [0, 5.95, 1.82], [0, 0, 0], 28);
  b.tube('black', 0.03, 0.034, 0.06, [0, 6.125, 1.7], [0, 0, 0], 14);
  // Two parking signs, one below the other, and the ends of the bands that hold them.
  const hung = radiusAt(2.5) + 0.03;
  const upper = plateSign(b, 'paper', [0, 2.68, hung], 0.31, 0.46);
  // Few, large marks: a sign is read from across the street.
  patch(b, 'brick', upper, oblong(-0.145, 0.06, 0.145, 0.215), { proud: 0.003, sunk: 0.002 });
  wording(b, 'paper', (u, v, lift) => upper(u, v, lift + 0.003), 'NO', [0, 0.1375], 0.105, { pen: 0.024 });
  strip(b, 'brick', upper, [[-0.11, 0.01], [0.11, 0.01]], 0.03, { proud: 0.003 });
  strip(b, 'brick', upper, [[-0.11, -0.05], [0.07, -0.05]], 0.03, { proud: 0.003 });
  strip(b, 'brick', upper, [[-0.1, -0.155], [0.03, -0.155]], 0.032, { proud: 0.003 });
  patch(b, 'brick', upper, [[0.025, -0.2], [0.115, -0.155], [0.025, -0.11]], { proud: 0.0036, sunk: 0.002 });
  const lower = plateSign(b, 'paper', [0.004, 2.28, hung], 0.31, 0.24, 0, -0.05);
  patch(b, 'navy', lower, oblong(-0.145, 0.03, 0.145, 0.105), { proud: 0.003, sunk: 0.002 });
  strip(b, 'navy', lower, [[-0.11, -0.02], [0.11, -0.02]], 0.026, { proud: 0.003 });
  strip(b, 'navy', lower, [[-0.11, -0.07], [0.04, -0.07]], 0.026, { proud: 0.003 });
  for (const y of [2.82, 2.54, 2.3]) {
    strap(b, radiusAt(y) + 0.004, y, 0.02);
    b.box('steel', [0.03, 0.03, 0.05], [0, y, radiusAt(y) + 0.008]).tube('steel', 0.008, 0.008, 0.012, [0, y, hung + 0.008], [HALF, 0, 0], 6);
  }
  // What people leave on a pole: a poster gone at one corner, tape from the one before it.
  const skin = around(() => radiusAt(1.5));
  strip(b, 'paper', skin, [[0.03, 1.5], [0.28, 1.5]], [0.3, 0.3], { proud: 0.003, sunk: 0.02 });
  smallPrint(b, 'navy', (u, v, lift) => skin(u, v, lift + 0.003), [0.07, 0.23], 1.5, 2, 0.07);
  strip(b, 'brick', skin, [[0.07, 1.595], [0.23, 1.595]], 0.05, { proud: 0.005 });
  strip(b, 'parchment', skin, [[-0.2, 1.68], [-0.07, 1.665]], 0.035, { proud: 0.003 });
  strip(b, 'parchment', skin, [[-0.19, 1.4], [-0.1, 1.41]], 0.03, { proud: 0.003 });
}

const SIGNAL = { x: 0, z: 0.3, wide: 0.36, tall: 0.37, deep: 0.17, centre: 3.7 };

/** One lens of the signal: its own case with a door, a lamp behind a ring, and a tunnel visor open below. */
function lens(b, ink, y) {
  const { x, z, wide, tall, deep } = SIGNAL, face = z + deep / 2;
  casing(b, 'yellow', [wide, tall - 0.006, deep], [x, y, z], { radius: 0.03, edge: 0.012, steps: 2 });
  const door = (inset, lift) => roundedRect(wide - 0.03 - inset * 2, tall - 0.03 - inset * 2, 0.045, 2).map(([u, v]) => [x + u, y + v, face + lift]);
  loft(b, 'yellow', [door(0, -0.01), door(0, 0.018), door(0.008, 0.025)]);
  for (const v of SIDES) {
    b.rod('yellow', 0.012, [x - wide / 2 - 0.002, y + v * 0.1 - 0.025, face + 0.008], [x - wide / 2 - 0.002, y + v * 0.1 + 0.025, face + 0.008], 12);
    b.box('steel', [0.03, 0.022, 0.03], [x + wide / 2 - 0.003, y + v * 0.1, face + 0.012]);
  }
  spun(b, 'black', [[0, -0.02], [0.15, -0.02], [0.15, 0.012], [0.138, 0.012], [0.132, 0.002], [0, 0.002]], [x, y, face + 0.025], [HALF, 0, 0], 24);
  spun(b, ink, [[0, 0], [0.13, 0.002], [0.12, 0.016], [0.07, 0.034], [0, 0.04]], [x, y, face + 0.025], [HALF, 0, 0], 24);
  // The visor is one bent sheet; its mouth is cut back towards the bottom.
  const from = -0.72, to = Math.PI + 0.72, steps = 16;
  loft(b, 'black', Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * i / steps, reach = 0.07 + 0.145 * Math.min(1, Math.max(0, (Math.sin(a) + 0.66) / 1.1));
    return [[0.147, 0.02], [0.155, 0.02], [0.155, 0.02 + reach], [0.147, 0.02 + reach]].map(([r, out]) => [x + Math.cos(a) * r, y + Math.sin(a) * r, face + out]);
  }));
}

export function trafficLight(b) {
  const { x, z, wide, tall, deep, centre } = SIGNAL, top = centre + tall * 1.5, foot = centre - tall * 1.5;
  poleFoot(b, 'steel', 0.34, 0.5);
  pole(b, 'steel', [[0.36, 0.09], [4.46, 0.067]]);
  spun(b, 'steel', [[0, 4.44], [0.078, 4.44], [0.078, 4.47], [0.06, 4.5], [0, 4.52]], [0, 0, 0], [0, 0, 0], 20);
  [['lampRed', 1], ['lampYellow', 0], ['lampGreen', -1]].forEach(([ink, step]) => lens(b, ink, centre + step * tall));
  // Two arms of pipe hold the head, each on a clamp; the cable comes out of the pole in a loop.
  for (const [y, end] of [[top + 0.05, top - 0.01], [foot - 0.05, foot + 0.01]]) {
    pipe(b, 'steel', 0.022, softened([[0, y, 0.05], [0, y, z - 0.01], [0, end, z]]), 12);
    strap(b, 0.08, y, 0.075);
    b.box('steel', [0.09, 0.08, 0.05], [0, y, 0.085]);
    spun(b, 'steel', [[0, -0.018], [0.05, -0.018], [0.05, 0.018], [0, 0.018]], [x, end, z], [0, 0, 0], 16);
  }
  pipe(b, 'black', 0.011, softened(softened([[0.03, 4.4, 0.05], [0.09, 4.62, 0.1], [0.08, 4.63, 0.25], [0.04, top - 0.01, z - 0.02]])), 8);
  strip(b, 'steel', plane([wide / 2, centre + 0.04, z], [0, 0, -1], [0, 1, 0]), [[-0.045, -0.02], [0.05, 0.015]], 0.012, { proud: 0.002 });
  walkSignal(b, [0.3, 2.62, 0.1]);
  // One way street: the arrow sign, bent back a little where a lorry caught it.
  const sign = plateSign(b, 'black', [-0.02, 3.02, 0.115], 0.62, 0.21, -0.06, 0.03);
  patch(b, 'paper', sign, [[-0.27, -0.034], [0.11, -0.034], [0.11, 0.034], [-0.27, 0.034]], { proud: 0.003, sunk: 0.002 });
  patch(b, 'paper', sign, [[0.1, -0.082], [0.28, 0], [0.1, 0.082]], { proud: 0.0036, sunk: 0.002 });
  for (const y of [3.05, 2.98]) strap(b, 0.079, y, 0.02);
  b.box('steel', [0.05, 0.12, 0.05], [0, 3.02, 0.088]);
  pushButton(b);
  chips(b, 'black', around(() => 0.088), [[0.05, 0.82, 0.014], [0.07, 0.86, 0.006], [-0.06, 1.72, 0.012]]);
}

/** The signal for people on foot: a deep case with a hood, showing the raised hand. */
function walkSignal(b, [x, y, z]) {
  const wide = 0.38, tall = 0.36, deep = 0.17, face = plane([x, y, z + deep / 2], [1, 0, 0], [0, 1, 0]);
  casing(b, 'black', [wide, tall, deep], [x, y, z], { radius: 0.025, edge: 0.01, steps: 2 });
  b.box('black', [wide - 0.012, 0.01, 0.12], [x, y + tall / 2 - 0.014, z + deep / 2 + 0.045], [0.08, 0, 0]);
  for (const s of SIDES) loft(b, 'black', [0, 0.01].map(t => [[0, tall / 2 - 0.01], [0.1, tall / 2 - 0.018], [0.075, 0.02], [0.03, -tall / 2 + 0.02], [-0.01, -tall / 2 + 0.02], [-0.01, tall / 2 - 0.01]].map(([out, v]) => [x + s * (wide / 2 - t), y + v, z + deep / 2 + out])));
  strip(b, 'glass', face, roundedRect(wide - 0.05, tall - 0.05, 0.02, 2), 0.014, { closed: true, proud: 0.008 });
  // The hand: a palm, four fingers and a thumb.
  patch(b, 'lampOrange', face, [[-0.055, 0.005], [-0.05, -0.07], [-0.03, -0.115], [0.035, -0.115], [0.055, -0.07], [0.06, 0.005]], { proud: 0.006 });
  [[-0.045, 0.085], [-0.0165, 0.115], [0.0155, 0.12], [0.046, 0.095]].forEach(([u, high]) => strip(b, 'lampOrange', face, [[u, -0.01], [u * 1.12, high]], [0.026, 0.022], { proud: 0.007 }));
  strip(b, 'lampOrange', face, [[0.03, -0.075], [0.075, -0.045], [0.1, 0.015]], [0.03, 0.03, 0.02], { proud: 0.0065 });
  for (const v of SIDES) {
    b.rod('steel', 0.018, [0.02, y + v * 0.12, 0.02], [x - wide / 2 + 0.01, y + v * 0.12, z - 0.02], 12);
    strap(b, 0.082, y + v * 0.12, 0.05);
  }
  pipe(b, 'black', 0.008, softened([[0.05, y + 0.32, 0.055], [0.14, y + 0.33, 0.07], [0.22, y + 0.26, z - 0.02], [0.24, y + tall / 2 - 0.01, z - 0.02]]), 8);
}

function pushButton(b) {
  casing(b, 'yellow', [0.1, 0.17, 0.06], [0, 1.08, 0.112], { radius: 0.018, edge: 0.008 });
  spun(b, 'steel', [[0, 0], [0.034, 0], [0.034, 0.01], [0.027, 0.012], [0.025, 0.02], [0, 0.024]], [0, 1.045, 0.142], [HALF, 0, 0], 20);
  const card = plateSign(b, 'paper', [0, 1.3, 0.108], 0.15, 0.21);
  strip(b, 'black', card, [[-0.045, 0.05], [0.03, 0.05]], 0.016, { proud: 0.003 });
  patch(b, 'black', card, [[0.02, 0.022], [0.06, 0.05], [0.02, 0.078]], { proud: 0.003, sunk: 0.002 });
  smallPrint(b, 'black', card, [-0.05, 0.05], 0, 3, 0.03);
}

export function parkingMeter(b) {
  // A pipe set in the pavement, a collar with its lock, and the cast head with a window on both sides.
  spun(b, 'black', [[0, 0], [0.1, 0], [0.1, 0.012], [0.09, 0.022], [0.045, 0.03], [0.04, 0.05], [0, 0.05]], [0, 0, 0], [0, 0, 0], 28);
  boltCircle(b, 'steel', 4, 0.075, 0.026, 0.012, 0.018, 0.5);
  pipe(b, 'steel', 0.031, [[0, 0.03, 0], [0.012, 1.08, 0]], 18);
  const head = [0.012, 0, 0], shift = p => [p[0] + head[0], p[1], p[2]];
  spun(b, 'navy', [[0, 1.02], [0.046, 1.02], [0.05, 1.03], [0.05, 1.085], [0.058, 1.1], [0.062, 1.115], [0, 1.115]], head, [0, 0, 0], 24);
  // The head seen from the front: a coin box that widens into a round top. Its edges roll over to the sides.
  const front = [[0.062, 1.105], [0.078, 1.12], [0.083, 1.16], [0.085, 1.3], [0.098, 1.325], ...arc(0.112, 0, Math.PI, 18, [0, 1.42]), [-0.098, 1.325], [-0.085, 1.3], [-0.083, 1.16], [-0.078, 1.12], [-0.062, 1.105]];
  const middle = 1.36, layer = (depth, share) => front.map(([x, y]) => shift([x * share, middle + (y - middle) * share, depth]));
  loft(b, 'navy', [[-0.074, 0.9], [-0.07, 0.95], [-0.058, 0.988], [-0.04, 1], [0.04, 1], [0.058, 0.988], [0.07, 0.95], [0.074, 0.9]].map(([depth, share]) => layer(depth, share)));
  strip(b, 'steel', (u, v, lift) => shift([Math.cos(v) * (0.112 + lift), 1.42 + Math.sin(v) * (0.112 + lift), u]), between([0, 0.1], [0, Math.PI - 0.1], 16), 0.012, { proud: 0.003 });
  for (const s of SIDES) {
    const face = plane([head[0], 1.42, s * 0.074], [s, 0, 0], [0, 1, 0]);
    const bow = (r, low, steps = 16) => arc(r, low, Math.PI - low, steps);
    patch(b, 'black', face, bow(0.082, -0.32), { proud: 0.002 });
    strip(b, 'steel', face, bow(0.084, -0.32), 0.012, { closed: true, proud: 0.009 });
    patch(b, 'paper', face, bow(0.066, 0.12, 12), { proud: 0.004 });
    for (let i = 0; i <= 6; i++) {
      const a = 0.35 + i * (Math.PI - 0.7) / 6, r = i % 3 ? 0.055 : 0.05;
      strip(b, 'black', face, [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * 0.063, Math.sin(a) * 0.063]], 0.004, { proud: 0.006 });
    }
    strip(b, 'brick', face, [[0.004, -0.008], [-0.042, 0.042]], [0.01, 0.004], { proud: 0.008 });
    patch(b, 'sky', face, [[0.02, 0.012], [0.032, 0.012], [0.056, 0.05], [0.046, 0.058]], { proud: 0.0085, sunk: 0 });
    // Coin slot and its plate, the crank, the door of the coin box.
    const low = plane([head[0], 1.21, s * 0.073], [s, 0, 0], [0, 1, 0]);
    patch(b, 'steel', low, roundedRect(0.11, 0.05, 0.01, 2).map(([u, v]) => [u, v + 0.075]), { proud: 0.004 });
    patch(b, 'black', low, oblong(0.018, 0.057, 0.024, 0.093), { proud: 0.006, sunk: 0 });
    smallPrint(b, 'black', (u, v, lift) => low(u, v, lift + 0.004), [-0.043, 0.0], 0.09, 3, 0.014, 0.0015);
    const door = (inset, lift) => roundedRect(0.116 - inset * 2, 0.115 - inset * 2, 0.014, 2).map(([u, v]) => low(u, v - 0.02, lift));
    loft(b, 'navy', [door(0, -0.004), door(0, 0.005), door(0.005, 0.009)]);
    spun(b, 'steel', [[0, 0], [0.017, 0], [0.016, 0.007], [0, 0.007]], low(0, -0.02, 0.008), [s * HALF, 0, 0], 16);
  }
  // The crank stands out on the side where the driver gets out.
  spun(b, 'steel', [[0, 0], [0.024, 0], [0.022, 0.012], [0.012, 0.014], [0.012, 0.03], [0, 0.03]], [0.095, 1.235, 0], [0, 0, -HALF], 18);
  pipe(b, 'steel', [0.009, 0.008, 0.007], [[0.118, 1.235, 0], [0.124, 1.262, 0.012], [0.126, 1.29, 0.02]], 10);
  const skin = around(() => 0.031, [0.005, 0]);
  strip(b, 'paper', skin, [[-0.03, 0.72], [0, 0.72], [0.045, 0.72]], 0.07, { proud: 0.002 });
  strip(b, 'brick', skin, [[-0.022, 0.725], [0, 0.725], [0.037, 0.725]], 0.022, { proud: 0.004 });
}
