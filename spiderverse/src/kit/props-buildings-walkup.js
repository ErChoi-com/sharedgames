// City kit: the brick walk-up, a four-storey tenement with stoop, fire escape and pressed-metal cornice; and the fire escape alone.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import {
  airConditioner, capitals, chance, dressing, facing, ironBalcony, ironStair, ladder, oddBricks, piercedWall, pipe, sashWindow, wallAt,
} from './building-parts.js';
import { oblong, patch, spun, strip } from './vehicle-parts.js';

const WIDTH = 7.2, DEPTH = 8, STOREY = 4, STOREYS = 4, TOP = STOREYS * STOREY;
const FRONT = DEPTH / 2, SIDE = WIDTH / 2, BASE = 1.15, DOOR = -2.2;
const SKIN = 0.32;                    // thickness of the pierced front and rear walls
const TRIM = 'wood', IRON = 'black';  // brownstone and iron

// Who lives here: by floor and column. A window that is not listed is shut and dark.
const FRONT_LIFE = {
  '0:1': { blind: 0.35 }, '0:2': { curtain: true },
  '1:0': { pane: 'lampYellow', blind: 0.45 }, '1:1': { open: 0.55, curtain: true }, '1:2': { blind: 0.25 },
  '2:0': { cooler: true, blind: 0.2 }, '2:1': { blind: 0.62 }, '2:2': { curtain: true, open: 0.35 },
  '3:0': { curtain: true }, '3:1': { cooler: true }, '3:2': { pane: 'lampYellow', curtain: true },
};
const REAR_LIFE = {
  '0:0': { blind: 0.8 }, '1:1': { pane: 'lampYellow', blind: 0.3 }, '1:0': { open: 0.4 }, '2:0': { cooler: true }, '2:1': { blind: 0.4 }, '3:0': { blind: 0.55 }, '3:1': { open: 0.6, curtain: true },
};

const windowOn = floor => ({ width: 1.1, height: floor ? 2.05 : 1.95, low: floor * STOREY + 1.42 });

/** Windows of one wall, in its own coordinates. */
function windows(w, life, floor, column, x, hood = false) {
  const { cooler = false, ...lived } = life[`${floor}:${column}`] ?? {}, size = { x, ...windowOn(floor) };
  sashWindow(w, { ...size, ...lived, ...(cooler ? { open: 0.46 } : {}) });
  dressing(w, TRIM, size, { hood });
  if (cooler) airConditioner(w, size);
}

function frontWall(b) {
  const w = facing(b, 0, [0, 0, FRONT]), columns = [-2.2, 0, 2.2];
  const openings = columns.map((x, column) => ({
    x, width: 1.1, openings: [0, 1, 2, 3].filter(floor => floor || column).map(floor => { const { low, height } = windowOn(floor); return [low, low + height]; }),
  }));
  piercedWall(w, 'brick', { left: -SIDE, right: SIDE, bottom: 0, top: TOP - 0.2, depth: SKIN, columns: openings });
  for (let floor = 0; floor < STOREYS; floor++) columns.forEach((x, column) => { if (floor || column) windows(w, FRONT_LIFE, floor, column, x, true); });
  // Brownstone base, cut by two cellar windows behind bars.
  w.box(TRIM, [WIDTH + 0.12, BASE, 0.12], [0, BASE / 2, 0.02]).profile(TRIM, [[0, BASE], [0.17, BASE], [0.17, BASE + 0.07], [0.06, BASE + 0.16], [0, BASE + 0.16]], WIDTH + 0.16, [0, 0, 0]);
  for (const x of [0, 2.2]) {
    w.box('black', [1.0, 0.56, 0.06], [x, 0.62, 0.065]).box(TRIM, [1.24, 0.1, 0.16], [x, 0.95, 0.06]);
    for (let i = 0; i < 6; i++) w.rod('steel', 0.018, [x - 0.42 + i * 0.168, 0.33, 0.13], [x - 0.42 + i * 0.168, 0.92, 0.13], 5);
    for (const y of [0.42, 0.8]) w.box('steel', [0.98, 0.035, 0.02], [x, y, 0.125]);
  }
  // A string course above the parlour floor, and a flat band under the cornice.
  w.profile(TRIM, [[0, 4.42], [0.08, 4.46], [0.16, 4.6], [0.16, 4.68], [0, 4.74]], WIDTH + 0.1, [0, 0, 0]);
  for (const s of SIDES) for (let i = 0; i < 17; i++) w.box('brick', [i % 2 ? 0.36 : 0.52, 0.3, 0.05], [s * (SIDE - (i % 2 ? 0.18 : 0.26)), 5.06 + i * 0.58, 0.018]);
  oddBricks(w, wallAt(), [[-1.4, 6.6, 4, 2], [-1.45, 10.6, 5, 5], [-1.4, 2.4, 3, 8], [0.8, 10.4, 4, 3]]);
}

function sideWall(b, s) {
  const w = facing(b, s * HALF, [s * SIDE, 0, 0]);
  oddBricks(w, wallAt(), [[-3.5, 2.2, 4, 11], [0.3, 3.4, 5, 12], [-3.4, 7.0, 4, 15]]);
  // Star plates of the tie rods that hold the floors.
  for (let floor = 1; floor < 3; floor++) for (const x of [-2.9, 0, 2.9]) w.box(IRON, [0.34, 0.07, 0.04], [x, floor * STOREY + 0.1, 0.015], [0, 0, 0.7]).box(IRON, [0.34, 0.07, 0.044], [x, floor * STOREY + 0.1, 0.015], [0, 0, -0.7]);
  if (s < 0) return;
  // An old painted advertisement for a shop long gone, faded to the colour of the wall.
  const wall = wallAt();
  capitals(w, 'blush', wall, 'ABERNATHY', [-0.3, 12.5], 0.95, { proud: 0.004, wide: 0.8, gap: 0.7, pen: 0.17 });
  capitals(w, 'blush', wall, 'PIANOS', [-0.3, 10.6], 1.6, { proud: 0.004, wide: 1, pen: 0.32 });
  // Windows let in later, wherever a tenant wanted light.
  for (const [x, low, life] of [[1.9, 1.5, { blind: 0.5 }], [1.9, 5.4, { curtain: true }], [-1.7, 5.4, { pane: 'lampYellow', blind: 0.35 }]]) {
    const size = { x, low, width: 0.95, height: 1.7 };
    sashWindow(w, { ...size, ...life, back: 0.05 });
    dressing(w, TRIM, size);
  }
  pipe(w, 'steel', 0.05, [[3.2, 0.1, 0.1], [3.2, 7.6, 0.1], [0.2, 7.9, 0.1], [0.2, 8.4, 0.02]], { sides: 8 });
}

function rearWall(b) {
  const w = facing(b, Math.PI, [0, 0, -FRONT]), columns = [-1.9, 1.9];
  piercedWall(w, 'brick', { left: -SIDE, right: SIDE, bottom: 0, top: TOP - 0.2, depth: SKIN, columns: columns.map(x => ({ x, width: 1.1, openings: [0, 1, 2, 3].map(floor => { const { low, height } = windowOn(floor); return [low, low + height]; }) })) });
  for (let floor = 0; floor < STOREYS; floor++) columns.forEach((x, column) => windows(w, REAR_LIFE, floor, column, x));
  w.box(TRIM, [WIDTH + 0.12, 0.5, 0.1], [0, 0.25, 0.02]);
  oddBricks(w, wallAt(), [[-0.6, 3.0, 5, 31], [-3.2, 8.2, 4, 32], [0.2, 11.0, 6, 33]]);
  pipe(w, 'steel', 0.07, [[0, 0.1, 0.14], [0, TOP - 0.7, 0.14], [0, TOP - 0.4, 0]]);
}

function doorway(b) {
  const w = facing(b, 0, [DOOR, 0, FRONT]), floor = 1.05;
  // Stone surround with pilasters and a flat hood on brackets.
  w.box('black', [1.5, 2.95, 0.1], [0, floor + 1.45, -0.02]);
  for (const s of SIDES) {
    w.box(TRIM, [0.3, 2.75, 0.24], [s * 0.86, floor + 1.4, 0.08]).box(TRIM, [0.4, 0.22, 0.32], [s * 0.86, floor + 0.11, 0.1]).box(TRIM, [0.38, 0.14, 0.32], [s * 0.86, floor + 2.68, 0.1]);
    w.profile(TRIM, [[0, floor + 2.75], [0.2, floor + 2.75], [0.5, floor + 3.2], [0, floor + 3.2]], 0.2, [s * 0.86, 0, 0]);
  }
  w.box(TRIM, [1.98, 0.4, 0.22], [0, floor + 2.96, 0.06]);
  w.profile(TRIM, [[0, floor + 3.2], [0.5, floor + 3.2], [0.64, floor + 3.34], [0.64, floor + 3.44], [0, floor + 3.6]], 2.3, [0, 0, 0]);
  // A pair of panelled doors under a glazed fanlight.
  const face = wallAt(0.05);
  for (const s of SIDES) {
    w.box('green', [0.64, 2.12, 0.08], [s * 0.33, floor + 1.09, 0.05]);
    const leaf = wallAt(0.09), x = s * 0.33;
    patch(w, 'glass', leaf, oblong(x - 0.2, floor + 1.0, x + 0.2, floor + 1.95), { proud: 0.004 });
    strip(w, 'green', leaf, oblong(x - 0.21, floor + 0.99, x + 0.21, floor + 1.96), 0.05, { closed: true, proud: 0.03 });
    strip(w, 'green', leaf, oblong(x - 0.19, floor + 0.24, x + 0.19, floor + 0.78), 0.045, { closed: true, proud: 0.025 });
    w.rod('brass', 0.018, [s * 0.07, floor + 0.95, 0.15], [s * 0.07, floor + 1.25, 0.15], 6);
  }
  patch(w, 'lampYellow', face, oblong(-0.6, floor + 2.3, 0.6, floor + 2.68), { proud: 0.01 });
  strip(w, 'green', face, oblong(-0.64, floor + 2.24, 0.64, floor + 2.74), 0.08, { closed: true, proud: 0.05 });
  w.box('steel', [0.16, 0.36, 0.04], [0.86, floor + 1.35, 0.21]);     // bells
  for (let i = 0; i < 4; i++) w.box('black', [0.09, 0.035, 0.02], [0.86, floor + 1.24 + i * 0.075, 0.232]);
}

function stoop(b) {
  const high = 1.05, steps = 6, rise = high / steps, tread = 0.31, landing = 1.0;
  const w = facing(b, 0, [DOOR, 0, FRONT]), out = landing + (steps - 1) * tread;
  const outline = [[0, 0], [0, high], [landing, high]];
  for (let i = 1; i < steps; i++) outline.push([landing + (i - 1) * tread, high - i * rise], [landing + i * tread, high - i * rise]);
  w.profile(TRIM, [...outline, [out, 0]], 1.76, [0, 0, 0]);
  for (let i = 0; i < steps; i++) w.box(TRIM, [1.84, 0.055, i ? tread + 0.06 : landing + 0.02], [0, high - i * rise + 0.002, i ? landing + (i - 0.5) * tread + 0.025 : landing / 2 + 0.03]);
  for (const s of SIDES) {
    // Cheek walls, then iron: newel posts with caps, a rail and bars that follow the stair.
    const x = s * 1.0;
    w.profile(TRIM, [[0, 0], [0, high + 0.14], [landing, high + 0.14], [out + 0.05, 0.3], [out + 0.05, 0]], 0.24, [x, 0, 0]);
    const top = z => (z <= landing ? high + 0.14 : high + 0.14 - (z - landing) * (high - 0.16) / (out + 0.05 - landing));
    w.path(IRON, 0.032, [[x, top(0) + 0.82, 0.08], [x, top(0) + 0.82, landing], [x, top(out - 0.1) + 0.84, out - 0.1]], 6);
    w.path(IRON, 0.016, [[x, top(0) + 0.14, 0.08], [x, top(0) + 0.14, landing], [x, top(out - 0.1) + 0.14, out - 0.1]], 4);
    for (let i = 0; i < 14; i++) { const z = 0.12 + i * (out - 0.3) / 13; w.rod(IRON, 0.013, [x, top(z) - 0.02, z], [x, top(z) + 0.82, z], 4); }
    for (const z of [landing, out - 0.1]) w.box(IRON, [0.09, 1.0, 0.09], [x, top(z) + 0.46, z]).box(IRON, [0.14, 0.04, 0.14], [x, top(z) + 0.96, z]).ball(IRON, 0.06, [x, top(z) + 1.03, z], 8);
  }
  // Two dustbins in the lee of the stair, one lid askew.
  for (const [x, z, r, tilt] of [[1.62, 0.42, 0.27, 0], [2.2, 0.36, 0.25, 0.22]]) {
    spun(w, 'steel', [[0, 0], [r * 0.84, 0], [r * 0.87, 0.22], [r * 0.92, 0.24], [r * 0.9, 0.27], [r * 0.95, 0.5], [r, 0.52], [r * 0.97, 0.55], [r, 0.7], [0, 0.7]], [x, 0, z], [0, 0, 0], 16);
    spun(w, 'steel', [[0, 0.02], [r * 1.08, 0], [r * 1.08, 0.05], [r * 0.8, 0.1], [0, 0.14]], [x, 0.7 + tilt * 0.25, z + tilt * 0.2], [tilt, 0, 0], 16);
    w.box('steel', [0.13, 0.03, 0.03], [x, 0.87 + tilt * 0.27, z + tilt * 0.3]);
  }
}

/** Cornice of pressed metal: architrave, panelled frieze, dentils, brackets and a deep crown, returning round the corners. */
function cornice(b) {
  const w = facing(b, 0, [0, 0, FRONT]), low = TOP - 1.35, reach = 0.95;
  const crown = [[0, TOP - 0.42], [0.42, TOP - 0.42], [0.42, TOP - 0.32], [0.78, TOP - 0.28], [0.84, TOP - 0.1], [reach, TOP + 0.02], [reach, TOP + 0.14], [0, TOP + 0.3]];
  w.profile(TRIM, crown, WIDTH + 0.9, [0, 0, 0]);
  w.box(TRIM, [WIDTH + 0.14, 0.94, 0.2], [0, low + 0.45, 0]).profile(TRIM, [[0, low - 0.1], [0.15, low - 0.06], [0.2, low + 0.06], [0.1, low + 0.12], [0, low + 0.12]], WIDTH + 0.26, [0, 0, 0]);
  const bays = 6, gap = (WIDTH - 0.3) / bays;
  for (let i = 0; i <= bays; i++) {
    const x = (i - bays / 2) * gap, end = i % bays === 0, deep = end ? 0.74 : 0.6, foot = end ? low - 0.35 : low + 0.02;
    w.profile(TRIM, [[0.05, foot], [0.2, foot + 0.04], [0.24, foot + 0.3], [0.36, TOP - 0.78], [deep, TOP - 0.52], [deep, TOP - 0.36], [0.05, TOP - 0.36]], end ? 0.3 : 0.2, [x, 0, 0]);
    if (i === bays) continue;
    strip(w, TRIM, wallAt(0.1), oblong(x + 0.24, low + 0.22, x + gap - 0.24, low + 0.62), 0.06, { closed: true, proud: 0.035 });
    for (let k = 0; k < 6; k++) w.box(TRIM, [0.1, 0.14, 0.12], [x + 0.2 + k * (gap - 0.4) / 5, TOP - 0.5, 0.14]);
  }
}

function roof(b) {
  b.box('black', [WIDTH - 0.5, 0.12, DEPTH - 0.5], [0, TOP - 0.12, 0]);
  // Party walls step up over the roof; tiles cap them.
  for (const s of SIDES) {
    b.box('brick', [0.34, 0.95, DEPTH - 0.02], [s * (SIDE - 0.17), TOP + 0.27, 0]).box(TRIM, [0.48, 0.1, DEPTH - 0.1], [s * (SIDE - 0.17), TOP + 0.79, -0.05]);
    b.box('brick', [0.44, 0.5, 0.7], [s * (SIDE - 0.2), TOP + 0.98, FRONT - 0.4]).box(TRIM, [0.56, 0.1, 0.84], [s * (SIDE - 0.2), TOP + 1.27, FRONT - 0.4]);
  }
  b.box('brick', [WIDTH, 0.6, 0.32], [0, TOP + 0.1, -FRONT + 0.16]).box(TRIM, [WIDTH - 0.7, 0.1, 0.46], [0, TOP + 0.44, -FRONT + 0.16]);
  // The stair house with its sloping roof and a door that stands ajar.
  const [x, z] = [-1.35, -1.2];
  b.profile('brick', [[z - 1.6, TOP - 0.1], [z - 1.6, TOP + 1.4], [z + 1.2, TOP + 2.55], [z + 1.2, TOP - 0.1]], 2.1, [x, 0, 0]);
  b.hull('black', SIDES.flatMap(s => [[z - 1.75, 1.38], [z - 1.75, 1.48], [z + 1.45, 2.7], [z + 1.45, 2.58]].map(([d, y]) => [x + s * 1.2, TOP + y, d])));
  b.box('black', [1.0, 2.0, 0.06], [x, TOP + 0.98, z + 1.2]).box('steel', [0.94, 1.94, 0.06], [x - 0.24, TOP + 0.97, z + 1.6], [0, -1.02, 0]);
  // Chimney stack with corbelled head, pots and flashing.
  const c = [2.35, -2.1];
  b.box('brick', [1.0, 2.1, 0.8], [c[0], TOP + 0.95, c[1]]).box('brick', [1.12, 0.14, 0.92], [c[0], TOP + 1.78, c[1]]).box('brick', [1.24, 0.16, 1.04], [c[0], TOP + 1.93, c[1]]).box(TRIM, [1.32, 0.1, 1.12], [c[0], TOP + 2.05, c[1]]);
  for (const s of SIDES) spun(b, 'rust', [[0, 0], [0.17, 0], [0.13, 0.42], [0.17, 0.46], [0.17, 0.52], [0, 0.5]], [c[0] + s * 0.26, TOP + 2.08, c[1]], [0, 0, 0], 12);
  // Old aerial, vent pipes with hats, a skylight.
  const mast = [1.0, 1.6];
  b.rod('steel', 0.028, [mast[0], TOP - 0.1, mast[1]], [mast[0] + 0.12, TOP + 3.0, mast[1]], 6);
  [[2.85, 0.75], [2.55, 0.62], [2.3, 0.5]].forEach(([y, r]) => b.rod('steel', 0.014, [mast[0] + 0.1 - r, TOP + y, mast[1] - r * 0.4], [mast[0] + 0.1 + r, TOP + y, mast[1] + r * 0.4], 4));
  b.rod('steel', 0.016, [mast[0] - 0.4, TOP + 2.95, mast[1] - 0.6], [mast[0] + 0.6, TOP + 2.2, mast[1] + 0.75], 4);
  for (const [px, pz, h] of [[2.6, 0.6, 0.75], [0.5, -3.0, 0.6]]) pipe(b, 'steel', 0.09, [[px, TOP - 0.1, pz], [px, TOP + h, pz], [px, TOP + h + 0.14, pz + 0.16], [px, TOP + h - 0.02, pz + 0.3]]);
  b.box('steel', [1.1, 0.3, 1.3], [2.0, TOP + 0.05, 2.1]).hull('glass', SIDES.flatMap(s => [[2.0 + s * 0.5, TOP + 0.2, 1.5], [2.0 + s * 0.5, TOP + 0.2, 2.7], [2.0 + s * 0.06, TOP + 0.55, 1.7], [2.0 + s * 0.06, TOP + 0.55, 2.5]]));
}

/** The escape spans two windows; the stair climbs along the wall, turning at each landing. */
function escape(b) {
  const w = facing(b, 0, [0, 0, FRONT]), left = -0.8, right = 3.05, depth = 1.12, lane = [0.42, 0.98];
  const height = floor => floor * STOREY + 1.16;
  for (let floor = 1; floor < STOREYS; floor++) {
    const y = height(floor), s = floor % 2 ? 1 : -1, middle = (left + right) / 2;
    ironBalcony(w, { left, right, y, depth, lane, bars: 0.3, hole: floor > 1 ? [middle - s * 0.1, middle - s * 1.45].sort((p, q) => p - q) : null });
    if (floor < STOREYS - 1) ironStair(w, [middle - s * 1.5, y], [middle + s * 1.0, y + STOREY], lane, { steps: 15 });
  }
  // The last flight is a ladder over the cornice, the first one a ladder that slides down to the pavement.
  ladder(w, IRON, left + 0.35, 1.08, height(3), TOP + 0.95, { width: 0.42, step: 0.33 });
  for (const s of SIDES) w.path(IRON, 0.022, [[left + 0.35 + s * 0.21, TOP + 0.95, 1.08], [left + 0.35 + s * 0.21, TOP + 1.05, 0.9], [left + 0.35 + s * 0.21, TOP + 0.3, 0.6]], 5);
  ladder(w, IRON, right - 0.35, depth + 0.05, 2.7, height(1) + 1.0, { width: 0.42, step: 0.33 });
  // Tenants: herbs in a tin, a crate, a towel over the rail.
  const y = height(2);
  w.box('rust', [0.7, 0.18, 0.2], [2.45, y + 0.12, 0.98]);
  for (let i = 0; i < 6; i++) w.blob('green', 0.13, [2.16 + i * 0.115, y + 0.28 + chance(i) * 0.08, 0.98], { seed: i, rough: 0.35, detail: 1 });
  w.hull('parchment', [[0.1, height(1) + 0.98, 1.09], [0.75, height(1) + 0.98, 1.09], [0.1, height(1) + 0.98, 1.17], [0.75, height(1) + 0.98, 1.17], [0.13, height(1) + 0.38, 1.17], [0.73, height(1) + 0.34, 1.17], [0.13, height(1) + 0.38, 1.15], [0.73, height(1) + 0.34, 1.15]]);
}

export function brickWalkUp(b) {
  b.box('brick', [WIDTH, TOP - 0.2, DEPTH - SKIN * 2 + 0.02], [0, TOP / 2 - 0.1, 0]);
  frontWall(b);
  rearWall(b);
  for (const s of SIDES) sideWall(b, s);
  cornice(b);
  doorway(b);
  stoop(b);
  escape(b);
  roof(b);
  // Rain pipe at the corner, with a hopper head, a jog round the string course and straps.
  const w = facing(b, 0, [SIDE - 0.16, 0, FRONT + 0.12]);
  pipe(w, 'steel', 0.065, [[0, 0.12, 0.1], [0, 4.2, 0], [0, 4.4, 0.12], [0, 4.75, 0.12], [0, 4.95, 0], [0, TOP - 1.95, 0]]);
  w.hull('steel', [[-0.08, TOP - 2.0], [0.08, TOP - 2.0], [-0.18, TOP - 1.7], [0.18, TOP - 1.7], [-0.18, TOP - 1.52], [0.18, TOP - 1.52]].flatMap(([x, y]) => [[x, y, -0.12], [x, y, 0.1]]));
  for (const y of [2.2, 6.4, 8.6, 10.8, 13.0]) w.box('steel', [0.2, 0.06, 0.17], [0, y, -0.02]);
}

/** The escape alone: three landings 3 m apart, to be set against any wall behind it. */
export function fireEscape(b) {
  const left = -1.7, right = 1.7, depth = 1.1, storey = 3, lane = [0.42, 0.95];
  for (let floor = 0; floor < 3; floor++) {
    const y = 1.2 + floor * storey, s = floor % 2 ? -1 : 1;
    ironBalcony(b, { left, right, y, depth, lane, bars: 0.17, hole: floor ? [-s * 0.05, -s * 1.3].sort((p, q) => p - q) : null });
    if (floor < 2) ironStair(b, [-s * 1.3, y], [s * 1.1, y + storey], lane, { steps: 12 });
        for (const x of [left + 0.12, right - 0.12]) for (const v of [-0.08, 0.08]) b.tube('rust', 0.02, 0.02, 0.02, [x, y - 0.95 + v, 0.034], [HALF, 0, 0], 6);
  }
  ladder(b, 'black', 1.3, 1.16, 0, 2.2, { width: 0.42, step: 0.3 });
  for (const x of [1.09, 1.51]) b.rod('black', 0.03, [x, 1.05, 1.16], [x, 1.2, 1.05], 5);
  // The counterweight of the ladder, and what tenants leave out.
  b.path('black', 0.012, [[1.09, 2.15, 1.16], [0.95, 2.5, 1.0], [0.95, 1.75, 1.0]], 4).tube('black', 0.07, 0.07, 0.3, [0.95, 1.65, 1.0], [0, 0, 0], 10);
  const top = 7.2;
  for (const [x, r] of [[-1.35, 0.13], [-1.02, 0.1]]) {
    spun(b, 'rust', [[0, 0], [r * 0.7, 0], [r * 0.95, r * 1.5], [r * 1.1, r * 1.5], [r * 1.1, r * 1.85], [0, r * 1.7]], [x, top + 0.015, 0.8], [0, 0, 0], 14);
    for (let i = 0; i < 5; i++) b.blob('green', r * 0.75, [x + (chance(i + x) - 0.5) * r * 2, top + r * 2.4 + chance(i + 3) * r * 1.8, 0.8 + (chance(i + 9) - 0.5) * r * 1.6], { seed: i + r, rough: 0.4, detail: 1 });
  }
}
