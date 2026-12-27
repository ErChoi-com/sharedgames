// City kit: the corner deli. One storey of brick with two shop windows full of stock, awnings, and fruit out on the pavement.
// Metres, y up, standing on y = 0, front facing +z; the door is in the cut corner towards +x, +z.
import { HALF, SIDES } from './builder.js';
import { capitals, chance, facing, piercedWall, pipe, wallAt } from './building-parts.js';
import { glare, oblong, patch, plane, spun, strip } from './vehicle-parts.js';

const WALL = 4, CUT = 1.6, LINTEL = 3.0, ROOF = 4.0, TOP = 4.55;
const BAY = 0.9;                              // depth of the shop windows
const LONG = 2 * WALL - CUT;                  // length of a shop front
const TRIM = 'parchment', CLOTH = 'green', METAL = 'steel';
const STOCK = ['rust', 'parchment', 'green', 'navy', 'parchment', 'wood'];

const plan = (wall, cut) => [[-WALL, wall], [-WALL, -WALL], [wall, -WALL], [wall, wall - cut], [wall - cut, wall]];
const storey = (b, ink, outline, low, high) => b.hull(ink, outline.flatMap(([x, z]) => [[x, low, z], [x, high, z]]));

/** Tins, packets and bottles in rows, the same thing always side by side, with a gap where some were sold. */
function shelves(w, left, right, seed) {
  [0.62, 1.3, 1.94].forEach((y, row) => {
    w.box(METAL, [right - left, 0.045, 0.42], [(left + right) / 2, y, -0.52]);
    let x = left + 0.1;
    for (let kind = 0; x < right - 0.3; kind++) {
      const pick = chance(seed + row * 11 + kind), ink = STOCK[Math.floor(pick * 6)], tall = 0.24 + 0.24 * chance(seed + row * 5 + kind * 3), tin = pick > 0.55;
      const wide = tin ? 0.17 : 0.2 + 0.12 * chance(kind + seed), count = 2 + Math.floor(chance(seed * 3 + kind + row) * 3);
      for (let i = 0; i < count && x < right - wide; i++, x += wide + 0.015) {
        if (tin) w.tube(ink, 0.08, 0.08, tall * 0.8, [x + wide / 2, y + 0.02 + tall * 0.4, -0.46], [0, 0, 0], 8);
        else w.box(ink, [wide, tall, 0.2], [x + wide / 2, y + 0.02 + tall / 2, -0.48 + 0.04 * chance(i + kind)]);
      }
      x += chance(kind * 5 + row + seed) > 0.7 ? 0.24 : 0.04;
    }
  });
}

/** One shop front, 0 to LONG wide about x = 0: piers, a panelled base, two panes and the stock behind them. */
function shopFront(w, seed) {
  const half = LONG / 2, open = 5.4;
  piercedWall(w, 'brick', { left: -half, right: half, bottom: 0, top: LINTEL + 0.1, depth: BAY, columns: [{ x: 0, width: open, openings: [[0, LINTEL]] }] });
  w.box(METAL, [open, 0.52, 0.5], [0, 0.26, -0.33]);
  for (let i = 0; i < 4; i++) strip(w, METAL, wallAt(-0.08), oblong(-2.55 + i * 1.3, 0.1, -1.35 + i * 1.3, 0.42), 0.05, { closed: true, proud: 0.03 });
  w.box(METAL, [open, 0.09, 0.3], [0, 0.56, -0.08]);
  w.box('lampYellow', [open, LINTEL - 0.55, 0.04], [0, (LINTEL + 0.55) / 2, -BAY + 0.03]);
  shelves(w, -open / 2, open / 2, seed);
  w.box('black', [open, 0.12, 0.8], [0, 2.94, -0.46]);
  for (const x of [-2.66, -0.88, 0.88, 2.66]) w.box(METAL, [0.09, LINTEL - 0.55, 0.12], [x, (LINTEL + 0.55) / 2, -0.12]);
  for (const y of [2.5, LINTEL - 0.05]) w.box(METAL, [open, 0.08, 0.11], [0, y, -0.12]);
  glare(w, wallAt(-0.14), 0.64, 2.44, [[-0.7, -0.45, 0.5], [-0.32, -0.24, 0.5]]);
  w.box(TRIM, [LONG + 0.04, 0.2, 0.1], [0, LINTEL + 0.08, 0.03]);
}

/** A sloping awning of one cloth over an iron frame; the hem carries the lettering. */
function awning(w, length, text, letters) {
  const high = 3.08, low = 2.5, out = 1.35, hem = 0.3;
  for (const [ink, outline] of [[CLOTH, [[0, high], [out, low], [out + 0.02, low], [out + 0.02, low - 0.03], [out, low - 0.03], [0, high - 0.05]]]]) w.profile(ink, outline, length, [0, 0, 0]);
  w.box(CLOTH, [length, hem, 0.025], [0, low - hem / 2, out + 0.01]);
  for (const s of SIDES) {
    w.hull(CLOTH, [[0, high], [out, low], [out, low - 0.05], [0, low - 0.05]].flatMap(([z, y]) => [[s * (length / 2 - 0.012), y, z], [s * (length / 2), y, z]]));
    w.rod('black', 0.018, [s * (length / 2 - 0.1), low - 0.02, out - 0.04], [s * (length / 2 - 0.1), low - 0.3, 0], 5);
  }
  w.rod('black', 0.018, [-length / 2 + 0.05, low - 0.02, out - 0.03], [length / 2 - 0.05, low - 0.02, out - 0.03], 5);
  const slope = plane([0, (high + low) / 2, out / 2], [1, 0, 0], [0, high - low, -out]);
  capitals(w, TRIM, slope, text, [0, -0.06], 0.62, { proud: 0.006, wide: 1.05, pen: 0.12 });
  capitals(w, TRIM, wallAt(out + 0.022), letters, [0, low - hem / 2], 0.18, { proud: 0.004, wide: 1.2, gap: 0.65, pen: 0.034 });
}

/** A crate tipped towards the street, heaped with fruit. */
function crate(w, x, y, z, ink, seed, size = 0.13) {
  const wide = 0.78, deep = 0.55, tilt = 0.38, up = Math.cos(tilt), out = Math.sin(tilt);
  w.box('wood', [wide, 0.05, deep], [x, y, z], [tilt, 0, 0]);
  for (const s of SIDES) w.box('wood', [0.035, 0.2, deep], [x + s * wide / 2, y + 0.08, z + 0.03], [tilt, 0, 0]);
  for (const s of SIDES) w.box('wood', [wide + 0.03, 0.17, 0.03], [x, y - s * deep / 2 * out + 0.07, z + s * deep / 2 * up + 0.03], [tilt, 0, 0]);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - row % 2; i++) {
    const d = -0.2 + row * 0.135, heap = 0.05 * chance(seed + row * 6 + i) + (row === 1 || row === 2 ? 0.05 : 0);
    w.ball(ink, size / 2 + 0.008, [x + (i - (5 - row % 2) / 2) * 0.128, y - d * out + (0.1 + heap) * up, z + d * up + 0.1 * out], 6);
  }
}

function produce(w) {
  // Two steps of crates on a timber rack, and flattened stock beside it.
  for (const x of [-2.75, -1.35, 0.05]) {
    w.box('wood', [0.07, 1.0, 0.07], [x, 0.5, 0.25]).box('wood', [0.07, 0.52, 0.07], [x, 0.26, 1.28]);
    w.rod('wood', 0.035, [x, 0.98, 0.25], [x, 0.5, 1.28], 4);
  }
  [['orange', 'green', 'rust'], ['green', 'orange', 'rust']].forEach((inks, tier) => inks.forEach((ink, i) => crate(w, -2.3 + i * 0.94, 0.95 - tier * 0.32, 0.45 + tier * 0.6, ink, tier * 9 + i * 4, i === 1 ? 0.12 : 0.135)));
  for (const [i, x] of [-2.55, -1.6, -0.62].entries()) {
    w.box('paper', [0.26, 0.17, 0.015], [x + 0.25, 1.32 - i % 2 * 0.02, 0.2], [-0.15, 0, 0.05 * (i - 1)]).rod('wood', 0.008, [x + 0.25, 1.0, 0.24], [x + 0.25, 1.26, 0.22], 4);
    w.box('rust', [0.15, 0.03, 0.01], [x + 0.25, 1.33 - i % 2 * 0.02, 0.212], [-0.15, 0, 0]);
  }
  // Cartons, stacked as they came off the van.
  for (const [x, y, z, size, turn] of [[1.05, 0.21, 0.5, [0.62, 0.42, 0.46], 0.08], [1.1, 0.61, 0.48, [0.56, 0.38, 0.42], -0.12], [1.75, 0.2, 0.45, [0.55, 0.4, 0.44], -0.2]]) {
    w.box('parchment', size, [x, y, z], [0, turn, 0]).box('wood', [0.07, size[1] + 0.006, size[2] + 0.008], [x, y, z], [0, turn, 0]);
  }
}

function sideStreet(w) {
  // An ice chest, buckets of flowers, milk crates.
  w.box(METAL, [1.3, 0.92, 0.7], [1.75, 0.54, 0.45]).box('black', [1.2, 0.1, 0.6], [1.75, 0.05, 0.45]).hull(METAL, [[0.1, 1.0], [0.82, 1.0], [0.82, 1.06], [0.1, 1.34]].flatMap(([z, y]) => SIDES.map(s => [1.75 + s * 0.66, y, z])));
  capitals(w, 'navy', wallAt(0.8), 'ICE', [1.75, 0.58], 0.42, { wide: 1.1, pen: 0.09 });
  w.box('black', [0.3, 0.035, 0.03], [1.75, 1.02, 0.84]);
  for (const [i, [x, z]] of [[-0.35, 0.42], [-0.8, 0.5], [-1.25, 0.4], [-0.58, 0.88], [-1.05, 0.9]].entries()) {
    spun(w, 'black', [[0, 0], [0.12, 0], [0.165, 0.33], [0.18, 0.34], [0, 0.32]], [x, 0, z], [0, 0, 0], 12);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + i, r = 0.05 + 0.13 * chance(i * 9 + k), y = 0.52 + 0.17 * chance(k + i * 4), at = [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      w.rod('green', 0.012, [x, 0.3, z], at, 4);
      w.ball(i % 3 === 1 ? 'paper' : 'orange', 0.06, at, 5);
    }
    w.blob('green', 0.15, [x, 0.42, z], { seed: i, rough: 0.45, detail: 1, stretch: [1, 0.7, 1] });
  }
  for (const [y, turn] of [[0.15, 0.1], [0.45, -0.06]]) w.box('navy', [0.36, 0.28, 0.36], [2.85, y, 0.35], [0, turn, 0]).box('black', [0.24, 0.07, 0.37], [2.85, y + 0.05, 0.35], [0, turn, 0]);
}

function entrance(b) {
  const w = facing(b, Math.PI / 4, [WALL - CUT / 2, 0, WALL - CUT / 2]), wide = CUT * Math.SQRT2;
  for (const s of SIDES) w.box('brick', [0.3, LINTEL + 0.1, 0.95], [s * (wide / 2 - 0.15), (LINTEL + 0.1) / 2, -0.475]);
  w.box(METAL, [wide - 0.1, 0.13, 0.9], [0, 0.065, 0.02]);
  // Glass door with push bars, a transom light, a lit room behind.
  w.box('parchment', [1.7, 2.9, 0.04], [0, 1.5, -0.85]).box('lampYellow', [1.2, 0.34, 0.06], [0.1, 2.05, -0.82]);
  w.box('wood', [1.2, 0.95, 0.3], [0.1, 0.6, -0.7]).box('navy', [0.34, 0.3, 0.2], [0.35, 1.22, -0.7]);
  for (const x of [-0.8, 0.02, 0.8]) w.box(METAL, [0.1, 2.85, 0.1], [x, 1.55, -0.38]);
  for (const y of [0.24, 2.3, 2.93]) w.box(METAL, [1.66, y < 1 ? 0.26 : 0.1, 0.09], [0, y, -0.38]);
  for (const x of [-0.39, 0.41]) w.rod(METAL, 0.02, [x - 0.3, 1.1, -0.29], [x + 0.3, 1.1, -0.29], 6);
  const glass = wallAt(-0.36);
  glare(w, glass, 0.4, 2.22, [[-0.68, -0.52, 0.3], [0.16, 0.24, 0.3]]);
  // Notices taped inside, and OPEN in red tubes: the one bright accent.
  patch(w, 'paper', glass, oblong(0.42, 1.35, 0.66, 1.68), { proud: 0.01 });
  patch(w, 'navy', glass, oblong(0.45, 1.56, 0.63, 1.64), { proud: 0.015 });
  patch(w, 'paper', glass, oblong(-0.66, 0.7, -0.42, 0.98), { proud: 0.01 });
  w.box('black', [0.72, 0.3, 0.05], [-0.37, 2.62, -0.33]);
  capitals(w, 'lampRed', wallAt(-0.3), 'OPEN', [-0.37, 2.62], 0.17, { pen: 0.03, proud: 0.02 });
  // The sign box hangs over the corner on two rods.
  w.box('black', [2.5, 1.06, 0.3], [0, 3.72, 0.3]).box(CLOTH, [2.42, 0.98, 0.06], [0, 3.72, 0.44]);
  const face = wallAt(0.47);
  capitals(w, TRIM, face, 'DELI', [0, 3.86], 0.5, { wide: 1.3, pen: 0.11, proud: 0.03 });
  capitals(w, TRIM, face, 'DAY & NIGHT', [0, 3.4], 0.14, { wide: 1.2, pen: 0.03, proud: 0.02 });
  for (const s of SIDES) w.rod('black', 0.022, [s * 1.0, 4.22, 0.34], [s * 1.0, TOP, -0.2], 5);
}

function backs(b) {
  // The yard side: a steel door under a lamp, a barred window, a skip.
  const w = facing(b, Math.PI, [0, 0, -WALL]);
  w.box('black', [1.4, 2.5, 0.06], [2.2, 1.25, 0.01]).box(METAL, [1.2, 2.3, 0.08], [2.2, 1.17, 0.03]).box('black', [0.05, 0.3, 0.06], [1.75, 1.15, 0.09]);
  w.rod('black', 0.025, [2.2, 2.9, 0], [2.2, 2.95, 0.3], 5);
  spun(w, 'black', [[0, 0], [0.18, 0], [0.05, 0.16], [0, 0.17]], [2.2, 2.8, 0.32], [0, 0, 0], 12).ball('lampYellow', 0.07, [2.2, 2.78, 0.32], 10);
  w.box('glass', [1.7, 0.9, 0.04], [-1.3, 2.3, 0.0]).box(TRIM, [2.0, 0.12, 0.22], [-1.3, 1.8, 0.06]).box(TRIM, [2.0, 0.2, 0.1], [-1.3, 2.86, 0.02]);
  for (let i = 0; i < 8; i++) w.rod('black', 0.016, [-2.05 + i * 0.214, 1.86, 0.08], [-2.05 + i * 0.214, 2.78, 0.08], 5);
  w.hull('green', [[0.12, 0.12], [1.05, 0.12], [1.25, 1.0], [0.12, 1.25]].flatMap(([z, y]) => SIDES.map(s => [-1.4 + s * 0.95, y, z])));
  w.hull('black', [[0.1, 1.24], [0.1, 1.29], [1.3, 1.04], [1.3, 0.99]].flatMap(([z, y]) => SIDES.map(s => [-1.4 + s * 1.0, y, z])));
  for (const x of [-2.2, -0.6]) for (const z of [0.28, 0.95]) w.tube('black', 0.07, 0.07, 0.06, [x, 0.07, z], [0, 0, HALF], 10);
  pipe(w, METAL, 0.06, [[0.6, 0.05, 0.1], [0.6, ROOF - 0.2, 0.1], [0.6, ROOF, -0.1]]);
  // The blind wall: meters, conduit, and a shape where a mural was painted over.
  const side = facing(b, -HALF, [-WALL, 0, 0]);
  patch(side, 'parchment', wallAt(), [[-3.2, 0.05], [2.0, 0.05], [2.0, 1.75], [1.1, 1.75], [1.1, 1.98], [-2.4, 1.98], [-2.4, 1.8], [-3.2, 1.8]], { proud: 0.006 });
  for (const x of [2.75, 3.2]) side.box(METAL, [0.34, 0.5, 0.16], [x, 1.5, 0.07]).tube('black', 0.1, 0.1, 0.05, [x, 1.58, 0.17], [HALF, 0, 0], 12);
  pipe(side, METAL, 0.025, [[2.75, 1.7, 0.07], [2.75, 3.3, 0.07], [-3.0, 3.3, 0.07]], { sides: 5 });
}

function roof(b) {
  storey(b, 'brick', plan(WALL, CUT), LINTEL + 0.05, ROOF);
  storey(b, 'black', plan(WALL - 0.2, CUT - 0.1), ROOF - 0.05, ROOF + 0.03);
  const parapet = (w, length) => w.box('brick', [length, TOP - ROOF + 0.1, 0.26], [0, (TOP + ROOF) / 2 - 0.05, -0.13]).box(TRIM, [length + 0.12, 0.1, 0.4], [0, TOP + 0.03, -0.12]);
  parapet(facing(b, 0, [-CUT / 2, 0, WALL]), LONG);
  parapet(facing(b, HALF, [WALL, 0, -CUT / 2]), LONG);
  parapet(facing(b, Math.PI / 4, [WALL - CUT / 2, 0, WALL - CUT / 2]), CUT * Math.SQRT2);
  parapet(facing(b, Math.PI, [0, 0, -WALL]), 2 * WALL);
  parapet(facing(b, -HALF, [-WALL, 0, 0]), 2 * WALL);
  // Recessed brick panels above the awnings carry a dentil row.
  for (const [angle, at] of [[0, [-CUT / 2, 0, WALL]], [HALF, [WALL, 0, -CUT / 2]]]) {
    const w = facing(b, angle, at);
    for (let i = 0; i < 27; i++) w.box('brick', [0.12, 0.13, 0.1], [(i - 13) * 0.232, 4.36, 0.03]);
    w.box('brick', [LONG, 0.08, 0.14], [0, 4.46, 0.02]);
  }
  // Cooling plant on rails, a bent duct, a kitchen flue with a hat, a dish.
  b.box(METAL, [1.7, 0.85, 1.1], [-1.9, ROOF + 0.62, -1.2]).box('black', [1.9, 0.12, 0.1], [-1.9, ROOF + 0.12, -0.8]).box('black', [1.9, 0.12, 0.1], [-1.9, ROOF + 0.12, -1.6]);
  for (let i = 0; i < 6; i++) b.box('black', [1.3, 0.04, 0.02], [-1.9, ROOF + 0.36 + i * 0.1, -0.645]);
  for (const x of [-2.3, -1.5]) spun(b, 'black', [[0, 0], [0.33, 0], [0.33, 0.07], [0, 0.03]], [x, ROOF + 1.04, -1.2], [0, 0, 0], 16);
  b.box(METAL, [0.55, 0.45, 1.5], [0.1, ROOF + 0.35, -1.3]).box(METAL, [0.62, 0.52, 0.08], [0.1, ROOF + 0.35, -0.9]);
  spun(b, METAL, [[0, 0], [0.18, 0], [0.18, 1.15], [0, 1.15]], [1.4, ROOF, -2.6], [0, 0, 0], 14);
  spun(b, METAL, [[0, 0], [0.34, 0], [0.05, 0.22], [0, 0.22]], [1.4, ROOF + 1.28, -2.6], [0, 0, 0], 14);
  for (const s of SIDES) b.rod(METAL, 0.015, [1.4 + s * 0.15, ROOF + 1.1, -2.6], [1.4 + s * 0.15, ROOF + 1.35, -2.6], 4);
}

export function cornerDeli(b) {
  storey(b, 'brick', plan(WALL - BAY, 1.3), 0, LINTEL + 0.1);
  const front = facing(b, 0, [-CUT / 2, 0, WALL]), side = facing(b, HALF, [WALL, 0, -CUT / 2]);
  shopFront(front, 3);
  shopFront(side, 8);
  awning(front, 5.7, 'GROCERY', 'FRUIT - FLOWERS');
  awning(side, 5.7, 'COFFEE', 'HOT ROLLS - MILK');
  produce(front);
  sideStreet(side);
  entrance(b);
  backs(b);
  roof(b);
}
