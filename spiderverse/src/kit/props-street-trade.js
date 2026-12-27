// City kit: the two places on the pavement that sell something. Hollow, with real shelves, so the goods stand inside.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { loft, oblong, patch, plane, softened, spun, strip } from './vehicle-parts.js';
import { casing, chance, pipe, roundedRect, smallPrint, wording } from './street-parts.js';

const FULL_TURN = Math.PI * 2;

const STAND = { half: 1.45, back: -0.95, front: 0.55, counter: 0.98, head: 2.12, roof: 2.5 };
const COVERS = ['paper', 'navy', 'parchment', 'brick', 'paper', 'steel', 'parchment', 'navy', 'paper', 'brick'];

/** A raised panel with a rolled edge, pressed out of the sheet behind it. */
function pressed(b, ink, lie, [u, v], width, height, proud = 0.014) {
  const edge = (inset, lift) => oblong(-width / 2 + inset, -height / 2 + inset, width / 2 - inset, height / 2 - inset).map(([x, y]) => lie(u + x, v + y, lift));
  return loft(b, ink, [edge(0, -0.01), edge(0, 0), edge(0.016, proud)]);
}

/** One magazine: a cover with its title bar, and on some a picture. */
function magazine(b, lie, [u, v], size, i) {
  const ink = COVERS[i % COVERS.length], other = ['navy', 'paper', 'black'].includes(ink) ? 'parchment' : 'navy', wide = size * 0.76, title = ink === 'paper' ? 'brick' : other;
  patch(b, ink, lie, oblong(u - wide / 2, v, u + wide / 2, v + size), { proud: 0.012, sunk: 0.004 });
  patch(b, title, lie, oblong(u - wide * 0.4, v + size * 0.8, u + wide * (0.15 + 0.25 * chance(i)), v + size * 0.92), { proud: 0.014, sunk: -0.01 });
  if (i % 3 !== 1) patch(b, i % 2 ? 'black' : other, lie, oblong(u - wide * 0.3, v + size * 0.12, u + wide * 0.3, v + size * (0.5 + 0.2 * chance(i + 9))), { proud: 0.014, sunk: -0.01 });
}

export function newsstand(b) {
  const { half, back, front, counter, head, roof } = STAND, deep = front - back, middle = (front + back) / 2;
  // The frame: a kerb of steel, four posts, walls of pressed sheet, open at the front above the counter.
  b.box('black', [half * 2 - 0.06, 0.08, deep - 0.06], [0, 0.04, middle]);
  for (const x of SIDES) for (const z of [back, front]) casing(b, 'glass', [0.1, roof - 0.04, 0.1], [x * (half - 0.05), roof / 2 + 0.02, z + (z > 0 ? -0.05 : 0.05)], { radius: 0.02, edge: 0.01, steps: 2 });
  b.box('glass', [half * 2 - 0.12, roof - 0.1, 0.05], [0, roof / 2 + 0.04, back + 0.05]);
  for (const s of SIDES) {
    b.box('glass', [0.05, roof - 0.1, deep - 0.12], [s * (half - 0.05), roof / 2 + 0.04, middle]);
    const side = plane([s * (half - 0.025), 0, middle], [0, 0, -s], [0, 1, 0]);
    for (const u of [-0.32, 0.32]) pressed(b, 'glass', side, [u, 0.52], 0.58, 0.72);
    // Magazines clipped to a wire rack on the outside wall, and a poster half torn away beside them.
    if (s > 0) {
      for (let row = 0; row < 3; row++) {
        b.rod('steel', 0.008, [half + 0.05, 1.12 + row * 0.42, middle - 0.62], [half + 0.05, 1.12 + row * 0.42, middle + 0.62], 6);
        for (const u of [-0.6, 0.6]) b.rod('steel', 0.007, [half - 0.03, 1.12 + row * 0.42, middle + u], [half + 0.05, 1.12 + row * 0.42, middle + u], 6);
        const rack = plane([half + 0.012, 1.1 + row * 0.42, middle], [0, 0, -1], [-0.06, 1, 0]);
        for (let i = 0; i < 4; i++) if (row * 4 + i !== 6) magazine(b, rack, [-0.45 + i * 0.3, 0], 0.33, row * 4 + i + 2);
      }
    } else {
      patch(b, 'paper', side, [[-0.42, 1.25], [0.1, 1.25], [0.1, 1.72], [0.02, 1.86], [-0.05, 1.8], [-0.16, 2.0], [-0.42, 2.0]], { proud: 0.004 });
      patch(b, 'brick', side, [[-0.38, 1.6], [0.06, 1.6], [0.06, 1.7], [-0.06, 1.78], [-0.38, 1.78]], { proud: 0.006 });
      smallPrint(b, 'navy', (u, v, lift) => side(u, v, lift + 0.004), [-0.36, 0.05], 1.53, 4, 0.06);
      pressed(b, 'glass', side, [0.35, 1.7], 0.42, 0.7);
    }
  }
  // The front below the counter: pressed panels behind a low step with bundles of papers.
  b.box('green', [half * 2 - 0.12, counter - 0.1, 0.05], [0, counter / 2 + 0.02, front - 0.06]);
  casing(b, 'steel', [half * 2 + 0.06, 0.05, 0.5], [0, counter, front + 0.08], { radius: 0.03, edge: 0.012, steps: 2 });
  for (const x of [-1.15, -0.4, 0.4, 1.15]) loft(b, 'green', [-0.012, 0.012].map(t => [[front - 0.04, counter - 0.02], [front + 0.24, counter - 0.02], [front + 0.24, counter - 0.06], [front - 0.04, counter - 0.24]].map(([z, y]) => [x + t, y, z])));
  const apron = plane([0, 0, front - 0.035], [1, 0, 0], [0, 1, 0]);
  for (const u of [-0.97, 0, 0.97]) pressed(b, 'green', apron, [u, 0.52], 0.86, 0.46);
  b.box('wood', [half * 2 - 0.3, 0.035, 0.4], [0, 0.2, front + 0.16]);
  for (const x of [-1.2, 0, 1.2]) b.box('wood', [0.04, 0.185, 0.36], [x, 0.0925, front + 0.16]);
  [[-1.05, 9, 0], [-0.56, 6, 0.05], [-0.06, 11, -0.04], [0.52, 4, 0.03], [1.02, 8, -0.05]].forEach(([x, sheets, turn], i) => bundle(b, [x, 0.218, front + 0.17], sheets, turn, i));
  // Goods on the counter: magazines fanned on a sloping rack, sweets in trays, a gap to pay through.
  const slope = plane([0, counter + 0.045, front + 0.2], [1, 0, 0], [0, 0.32, -0.3]);
  patch(b, 'wood', slope, oblong(-1.36, -0.02, 0.1, 0.36), { proud: 0.004, sunk: 0.014 });
  strip(b, 'wood', slope, [[-1.36, 0], [0.1, 0]], 0.03, { proud: 0.035 });
  for (let i = 0; i < 6; i++) magazine(b, (u, v, lift) => slope(u, v, lift + i % 2 * 0.006), [-1.23 + i * 0.241, 0.018], 0.3, i);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
    const at = [0.88 + i * 0.145, counter + 0.05 + row * 0.055, front + 0.2 - row * 0.15];
    b.box('parchment', [0.135, 0.05 + row * 0.05, 0.14], [at[0], at[1], at[2]]);
    b.box(['brick', 'navy', 'steel', 'brick', 'navy', 'paper', 'brick', 'steel'][row * 4 + i], [0.11, 0.03, 0.12], [at[0], at[1] + 0.025 + row * 0.03, at[2]], [0.12, 0, 0]);
  }
  // Inside: a dark back, three shelves of small goods and a bare tube of light.
  b.box('black', [half * 2 - 0.2, head - counter + 0.2, 0.03], [0, (head + counter) / 2, back + 0.45]);
  for (let row = 0; row < 3; row++) {
    const y = counter + 0.16 + row * 0.34;
    b.box('wood', [half * 2 - 0.22, 0.03, 0.26], [0, y, back + 0.58]);
    for (let x = -1.28, i = row * 11; x < 1.22; i++) {
      const wide = 0.09 + 0.11 * chance(i + 3), high = 0.13 + 0.14 * chance(i + 40);
      if (chance(i + 77) > 0.14) b.box(['parchment', 'brick', 'paper', 'navy', 'steel', 'parchment'][Math.floor(chance(i + 5) * 6)], [wide - 0.012, high, 0.14], [x + wide / 2, y + 0.015 + high / 2, back + 0.6 + 0.04 * chance(i)]);
      x += wide;
    }
  }
  b.rod('lampYellow', 0.018, [-0.75, head - 0.05, front - 0.28], [0.75, head - 0.05, front - 0.28], 12);
  b.box('steel', [1.62, 0.03, 0.08], [0, head - 0.018, front - 0.28]);
  shutterAndRoof(b);
}

/** A stack of newspapers: uneven sheets under a printed front page, tied with string. */
function bundle(b, [x, y, z], sheets, turn, seed) {
  const step = 0.022, wide = 0.4, deep = 0.3;
  for (let i = 0; i < sheets; i += 2) {
    const off = (chance(seed * 13 + i) - 0.5) * 0.016;
    b.box('paper', [wide, step * 2 - 0.004, deep], [x + off, y + (i + 1) * step, z + off], [0, turn + off * 1.5, 0]);
  }
  const high = y + (Math.ceil(sheets / 2) * 2) * step - 0.004;
  const page = plane([x, high, z], [Math.cos(turn), 0, -Math.sin(turn)], [-Math.sin(turn), 0, -Math.cos(turn)]);
  strip(b, 'black', page, [[-0.16, 0.1], [0.16, 0.1]], 0.042, { proud: 0.003 });
  patch(b, 'steel', page, oblong(-0.16, -0.12, 0.0, 0.055), { proud: 0.003 });
  smallPrint(b, 'black', page, [0.03, 0.16], 0.045, 4, 0.04);
}

/** The roller shutter's box, the lettered board, and a flat roof that sheds rain to the front. */
function shutterAndRoof(b) {
  const { half, back, front, head, roof } = STAND;
  b.box('green', [half * 2 - 0.12, 0.3, 0.3], [0, head + 0.15, front - 0.16]);
  // The shutter's last three slats hang out of the box; it never rolls up all the way.
  for (let i = 0; i < 3; i++) loft(b, 'steel', SIDES.map(s => [[0, 0], [0.018, -0.012], [0.018, -0.032], [0, -0.044]].map(([z, y]) => [s * (half - 0.1), head + 0.03 - i * 0.042 + y, front - 0.045 + z])));
  b.box('steel', [half * 2 - 0.2, 0.03, 0.035], [0, head - 0.11, front - 0.038]);
  for (const s of SIDES) b.box('green', [0.035, head - 1.0, 0.05], [s * (half - 0.11), 1.0 + (head - 1.0) / 2, front - 0.03]);
  const board = plane([0, 2.36, front + 0.075], [1, 0, 0], [0, 1, 0.14]);
  loft(b, 'green', [oblong(-half - 0.06, -0.17, half + 0.06, 0.17), oblong(-half - 0.06, -0.17, half + 0.06, 0.17), oblong(-half - 0.045, -0.155, half + 0.045, 0.155)].map((edge, i) => edge.map(([u, v]) => board(u, v, [-0.05, 0, 0.012][i]))));
  const face = (u, v, lift) => board(u, v, lift + 0.012);
  wording(b, 'paper', face, 'NEWS AND MAGAZINES', [0, 0], 0.16, { pen: 0.032 });
  // Roof sheet with standing seams, its gutter in front, a vent and the cable to the light.
  loft(b, 'steel', SIDES.map(s => [[back - 0.08, 2.52], [front + 0.2, 2.6], [front + 0.2, 2.545], [back - 0.08, 2.465]].map(([z, y]) => [s * (half + 0.12), y, z])));
  for (let i = 0; i < 6; i++) loft(b, 'steel', [-0.012, 0.012].map(t => [[back - 0.06, 2.515], [front + 0.18, 2.59], [front + 0.18, 2.625], [back - 0.06, 2.55]].map(([z, y]) => [-1.42 + i * 0.568 + t, y, z])));
  b.box('steel', [half * 2 + 0.26, 0.07, 0.03], [0, 2.57, front + 0.21]);
  casing(b, 'steel', [0.46, 0.24, 0.36], [0.85, 2.7, -0.45], { radius: 0.03, edge: 0.01 });
  spun(b, 'steel', [[0, 0], [0.05, 0], [0.05, 0.15], [0.09, 0.16], [0.085, 0.18], [0.03, 0.215], [0, 0.22]], [-0.9, 2.56, -0.5], [0, 0, 0], 16);
  pipe(b, 'black', 0.012, softened([[-half - 0.01, 0.3, back + 0.16], [-half - 0.01, 2.3, back + 0.16], [-half - 0.03, 2.5, back + 0.12], [-half + 0.05, 2.58, back + 0.1]]), 6);
}

const CART = { half: 1.02, deep: 0.45, low: 0.42, top: 0.98 };

export function foodCart(b) {
  const { half, deep, low, top } = CART, tall = top - low;
  // A stainless box on a steel frame, its panels folded and riveted.
  b.box('black', [half * 2 - 0.1, 0.07, deep * 2 - 0.1], [0, low - 0.03, 0]);
  casing(b, 'steel', [half * 2, tall, deep * 2], [0, low + tall / 2, 0], { radius: 0.035, edge: 0.015, steps: 2 });
  casing(b, 'steel', [half * 2 + 0.12, 0.045, deep * 2 + 0.12], [0, top + 0.02, 0], { radius: 0.04, edge: 0.014, steps: 2 });
  for (const s of SIDES) {
    const side = plane([0, 0, s * deep], [s, 0, 0], [0, 1, 0]);
    // A door with a latch, and the painted board with the prices.
    pressed(b, 'steel', side, [0.68, 0.7], 0.5, 0.42, 0.012);
    strip(b, 'steel', side, [[0.5, 0.63], [0.5, 0.77]], 0.03, { proud: 0.035 });
    for (const v of [0.57, 0.83]) b.rod('steel', 0.012, [s * 0.93, v - 0.03, s * (deep + 0.008)], [s * 0.93, v + 0.03, s * (deep + 0.008)], 12);
    if (s > 0) priceBoard(b, side);
    else for (const u of [-0.7, -0.1]) pressed(b, 'steel', side, [u, 0.7], 0.52, 0.42, 0.012);
  }
  running(b);
  kitchen(b);
  umbrella(b, [-0.18, 0, -0.33]);
}

/** The menu: painted board, a name, two lines of small print, the price. */
function priceBoard(b, side) {
  const edge = (inset, lift) => roundedRect(1.28 - inset * 2, 0.42 - inset * 2, 0.02, 2).map(([x, y]) => side(x - 0.3, y + 0.7, lift));
  loft(b, 'brick', [edge(0, -0.01), edge(0, 0.012), edge(0.005, 0.016)]);
  const face = (u, v, lift) => side(u - 0.3, v + 0.7, lift + 0.016);
  wording(b, 'paper', face, 'HOT DOGS', [-0.16, 0.085], 0.125, { pen: 0.026, gap: 0.85 });
  strip(b, 'paper', face, [[-0.58, -0.015], [0.27, -0.015]], 0.012, { proud: 0.003 });
  for (const [v, long] of [[-0.075, 0.62], [-0.135, 0.44]]) strip(b, 'paper', face, [[-0.58, v], [-0.58 + long, v]], 0.028, { proud: 0.003 });
  patch(b, 'parchment', face, roundedRect(0.24, 0.32, 0.015, 2).map(([x, y]) => [x + 0.46, y]), { proud: 0.004, sunk: 0.004 });
  const card = (u, v, lift) => face(u + 0.46, v, lift + 0.004);
  wording(b, 'brick', card, '3', [0, 0.05], 0.12, { pen: 0.026 });
  strip(b, 'brick', card, [[-0.08, -0.08], [0.08, -0.08]], 0.03, { proud: 0.003 });
}

/** Wheels, the leg at the other end, the push bar and the gas bottle. */
function running(b) {
  const { half, deep, low } = CART;
  for (const s of SIDES) {
    wheel(b, [0.5, 0.255, s * (deep - 0.02)], 0.255, s);
    // Mudguard over the tyre, and a folding leg with a foot plate.
    const guard = Array.from({ length: 11 }, (_, i) => { const a = 0.12 + (Math.PI - 0.24) * i / 10; return [Math.cos(a), Math.sin(a)]; });
    loft(b, 'black', guard.map(([c, d]) => [[0.285, -0.05], [0.285, 0.085], [0.295, 0.085], [0.295, -0.05]].map(([r, z]) => [0.5 + c * r, 0.255 + d * r, s * (deep - 0.02 + z)])));
    b.box('black', [0.045, 0.4, 0.045], [-0.82, 0.2, s * (deep - 0.12)]).box('black', [0.12, 0.016, 0.1], [-0.82, 0.008, s * (deep - 0.12)]);
    b.rod('black', 0.012, [-0.82, 0.12, s * (deep - 0.12)], [-0.5, low - 0.02, s * (deep - 0.12)], 6);
  }
  b.rod('black', 0.02, [0.5, 0.255, -deep], [0.5, 0.255, deep], 8);
  const bar = [[-half + 0.02, 0.78, -0.34], [-half - 0.2, 0.86, -0.34], [-half - 0.27, 0.89, -0.29], [-half - 0.27, 0.89, 0.29], [-half - 0.2, 0.86, 0.34], [-half + 0.02, 0.78, 0.34]];
  pipe(b, 'black', 0.017, bar, 12);
  spun(b, 'paper', [[0, 0], [0.105, 0], [0.105, 0.02], [0.12, 0.05], [0.125, 0.09], [0.125, 0.25], [0.115, 0.29], [0.07, 0.325], [0.03, 0.335], [0, 0.335]], [-0.28, 0.06, -0.06], [0, 0, 0], 14);
  b.box('black', [0.4, 0.03, 0.4], [-0.28, 0.045, -0.06]);
  for (const x of SIDES) b.box('black', [0.025, 0.36, 0.025], [-0.28 + x * 0.185, 0.21, -0.06]);
  b.ring('paper', 0.055, 0.01, [-0.28, 0.43, -0.06], [HALF, 0, 0], 12, 4);
}

/** A small road tyre on a pressed steel rim. */
function wheel(b, at, r, s) {
  const turn = [s * HALF, 0, 0];
  spun(b, 'black', [[0, -0.05], [r * 0.95, -0.05], [r, -0.03], [r, 0.03], [r * 0.93, 0.054], [r * 0.7, 0.054], [0, 0.02]], at, turn, 22);
  spun(b, 'steel', [[0, 0.0], [r * 0.62, 0.034], [r * 0.58, 0.05], [r * 0.5, 0.03], [r * 0.3, 0.045], [r * 0.2, 0.06], [0, 0.075]], at, turn, 16);
}

/** What stands on top: the griddle with its hood glass, the steamer lids, bottles, a pretzel rack. */
function kitchen(b) {
  const y = CART.top + 0.042;
  // A griddle tray with sausages turned by hand.
  casing(b, 'black', [0.62, 0.05, 0.52], [-0.62, y + 0.025, 0.03], { radius: 0.02, edge: 0.008, steps: 2 });
  for (let i = 0; i < 6; i++) {
    const x = -0.85 + i * 0.085, turn = (chance(i) - 0.5) * 0.16, dz = 0.03 * (chance(i + 7) - 0.5);
    pipe(b, 'rust', [0.008, 0.018, 0.02, 0.018, 0.008], [-0.1, -0.088, 0, 0.088, 0.1].map(t => [x + t * turn, y + 0.066 + 0.4 * t * t, 0.08 + dz + t]), 5);
  }
  // Glass in a thin frame between the cook and the street.
  const glass = plane([-0.62, y, 0.42], [1, 0, 0], [0, 1, -0.22]);
  strip(b, 'steel', glass, [[-0.38, 0.015], [0.38, 0.015], [0.38, 0.33], [-0.38, 0.33]], 0.02, { closed: true, proud: 0.008, sunk: 0.008 });
  for (const [u, w] of [[-0.2, 0.09], [-0.07, 0.03]]) patch(b, 'sky', glass, [[u, 0.03], [u + w, 0.03], [u + w + 0.12, 0.315], [u + 0.12, 0.315]], { proud: 0.002, sunk: 0.002 });
  // Two steamer wells with domed lids.
  for (const x of [0.12, 0.5]) {
    casing(b, 'steel', [0.34, 0.06, 0.52], [x, y + 0.03, 0.0], { radius: 0.03, edge: 0.01, steps: 1 });
    const dome = (inset, up) => roundedRect(0.31 - inset * 2, 0.48 - inset * 2, 0.035, 2).map(([u, v]) => [x + u, y + 0.055 + up, v]);
    loft(b, 'steel', [dome(0, 0), dome(0.002, 0.02), dome(0.03, 0.05), dome(0.08, 0.062)]);
    pipe(b, 'black', 0.01, [[x - 0.06, y + 0.11, 0], [x - 0.055, y + 0.15, 0], [x + 0.055, y + 0.15, 0], [x + 0.06, y + 0.11, 0]], 6);
  }
  // Mustard, ketchup, napkins: together at the corner where people reach.
  [['yellow', 0.76, 0.3], ['brick', 0.84, 0.33], ['yellow', 0.9, 0.25]].forEach(([ink, x, z]) => spun(b, ink, [[0, 0], [0.032, 0], [0.034, 0.13], [0.028, 0.15], [0.014, 0.16], [0.006, 0.21], [0, 0.21]], [x, y, z], [0, 0, 0], 10));
  casing(b, 'steel', [0.14, 0.13, 0.11], [0.86, y + 0.065, 0.06], { radius: 0.01, edge: 0.006, steps: 1 });
  b.box('paper', [0.1, 0.03, 0.08], [0.86, y + 0.135, 0.06], [0.1, 0, 0]);
  // Pretzels on pegs.
  for (const x of [0.62, 0.98]) b.rod('steel', 0.009, [x, y, -0.36], [x, y + 0.56, -0.36], 6);
  for (const up of [0.3, 0.56]) {
    b.rod('steel', 0.008, [0.6, y + up, -0.36], [1.0, y + up, -0.36], 6);
    for (let i = 0; i < 2; i++) pretzel(b, [0.7 + i * 0.2, y + up - 0.09, -0.34], 0.088, (chance(i + up * 9) - 0.5) * 0.4);
  }
}

function pretzel(b, [x, y, z], size, tilt) {
  const line = [[-0.35, -0.85], [0.25, -0.1], [0.85, 0.5], [0.45, 0.95], [0, 0.35], [-0.45, 0.95], [-0.85, 0.5], [-0.25, -0.1], [0.35, -0.85]];
  pipe(b, 'wood', size * 0.18, softened(line.map(([u, v], i) => [x + (u * Math.cos(tilt) - v * Math.sin(tilt)) * size, y + (u * Math.sin(tilt) + v * Math.cos(tilt)) * size, z + (i > 4 ? 0.008 : 0)])), 4);
}

/** A market umbrella: eight gores that hang between their ribs, a short valance, a pole with a crank collar. */
function umbrella(b, [x, , z]) {
  const rim = 2.02, apex = 2.52, radius = 1.24, gores = 8, steps = 3;
  b.rod('steel', 0.019, [x, 1.0, z], [x, apex + 0.03, z], 12);
  spun(b, 'steel', [[0, 1.02], [0.045, 1.02], [0.045, 1.06], [0.026, 1.075], [0.026, 1.16], [0, 1.16]], [x, 0, z], [0, 0, 0], 14);
  spun(b, 'steel', [[0, 2.12], [0.034, 2.12], [0.034, 2.17], [0, 2.17]], [x, 0, z], [0, 0, 0], 12);
  const place = (a, share, drop = 0) => {
    // Between two ribs the cloth pulls straight, and a little down.
    const part = (a / FULL_TURN * gores) % 1, sag = Math.sin(part * Math.PI);
    const r = radius * share * (Math.cos(Math.PI / gores) / Math.cos((part - 0.5) * FULL_TURN / gores));
    return [x + Math.sin(a) * r, apex - (apex - rim) * share ** 1.35 - sag * 0.035 * share + drop, z + Math.cos(a) * r];
  };
  for (let g = 0; g < gores; g++) {
    loft(b, g % 2 ? 'parchment' : 'brick', Array.from({ length: steps + 1 }, (_, i) => {
      const a = (g + Math.min(0.9999, Math.max(1e-4, i / steps))) / gores * FULL_TURN, shares = [0.03, 0.4, 0.72, 1];
      const hem = -0.13 - 0.025 * Math.sin(i / steps * Math.PI);
      return [...shares.map(share => place(a, share)), place(a, 1.006, hem), place(a, 0.996, hem), ...shares.toReversed().map(share => place(a, share * 0.992, -0.012))];
    }));
    const a = g / gores * FULL_TURN;
    b.rod('steel', 0.006, place(a, 0.05, -0.02), place(a, 0.97, -0.018), 4).rod('steel', 0.006, [x, 2.15, z], place(a, 0.5, -0.02), 4);
  }
  spun(b, 'brick', [[0, apex - 0.02], [0.05, apex - 0.015], [0.03, apex + 0.02], [0.016, apex + 0.05], [0, apex + 0.06]], [x, 0, z], [0, 0, 0], 12);
}
