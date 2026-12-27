// City kit: buildings and what grows on them. Storeys are 4 m, so the pieces stack.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc, hanging, star } from './builder.js';

function waterTower(b) {
  for (const x of SIDES) for (const z of SIDES) {
    b.rod('black', 0.09, [x * 1.35, 0, z * 1.35], [x * 1.05, 3, z * 1.05]);
    b.rod('black', 0.04, [x * 1.35, 0.3, z * 1.35], [-x * 1.1, 2.7, z * 1.08]);
    b.rod('black', 0.04, [x * 1.35, 0.3, z * 1.35], [x * 1.08, 2.7, -z * 1.1]);
  }
  b.box('black', [2.9, 0.16, 2.9], [0, 3.05, 0]);
  const planks = 22;
  for (let i = 0; i < planks; i++) {
    const a = i / planks * Math.PI * 2;
    b.box(i % 4 === 1 ? 'rust' : 'wood', [0.42, i % 4 === 1 ? 2.64 : 2.6, 0.12], [Math.sin(a) * 1.4, 4.43, Math.cos(a) * 1.4], [0, a, 0]);
  }
  for (const y of [3.5, 4.4, 5.3]) b.tube('black', 1.5, 1.5, 0.09, [0, y, 0], [0, 0, 0], 28);
  b.tube('plum', 0.05, 1.75, 1.15, [0, 6.3, 0], [0, 0, 0], 22).ball('pink', 0.12, [0, 6.92, 0]);
  for (const x of SIDES) b.rod('steel', 0.03, [x * 0.2, 0, 1.75], [x * 0.2, 5.6, 1.62]);
  for (let y = 0.3; y < 5.5; y += 0.35) b.rod('steel', 0.022, [-0.2, y, 1.75 - y * 0.023], [0.2, y, 1.75 - y * 0.023]);
}

function fireEscape(b) {
  const width = 3.4, depth = 1.1, storey = 3;
  for (let floor = 0; floor < 3; floor++) {
    const y = 1.2 + floor * storey;
    for (let i = 0; i <= 6; i++) b.box('black', [width, 0.05, 0.09], [0, y, 0.08 + i * (depth / 6.6)]);
    for (const x of SIDES) b.box('rust', [0.07, 0.12, depth], [x * width / 2, y, depth / 2]);
    for (const h of [0.5, 1.0]) {
      b.rod('rust', 0.03, [-width / 2, y + h, depth], [width / 2, y + h, depth]);
      for (const x of SIDES) b.rod('rust', 0.03, [x * width / 2, y + h, 0], [x * width / 2, y + h, depth]);
    }
    for (let i = 0; i <= 10; i++) b.rod('rust', 0.018, [-width / 2 + i * width / 10, y, depth], [-width / 2 + i * width / 10, y + 1, depth]);
    if (floor === 2) continue;
    // The stair to the next floor, turning at each landing.
    const s = floor % 2 ? -1 : 1;
    for (const z of [0.3, 0.8]) b.rod('black', 0.035, [-s * 1.3, y, z], [s * 1.1, y + storey, z]);
    for (let i = 1; i < 10; i++) b.box('rust', [0.24, 0.04, 0.5], [s * (-1.3 + i * 0.24), y + i * storey / 10, 0.55]);
  }
  for (const z of [0.42, 0.72]) b.rod('steel', 0.025, [1.3, 0, z], [1.3, 1.9, z]);
  for (let y = 0.2; y < 1.2; y += 0.28) b.rod('steel', 0.02, [1.3, y, 0.42], [1.3, y, 0.72]);
}

function rooftopVent(b) {
  b.box('steel', [1.9, 1.25, 1.4], [0, 0.85, 0]).box('black', [2.1, 0.22, 1.6], [0, 0.11, 0]).box('black', [2.0, 0.08, 1.5], [0, 1.5, 0]);
  b.ring('black', 0.46, 0.05, [-0.35, 0.85, 0.71]);
  for (let i = 0; i < 4; i++) b.box('navy', [0.84, 0.13, 0.04], [-0.35, 0.85, 0.72], [0, 0, i * Math.PI / 4]);
  for (let i = 0; i < 6; i++) b.box('navy', [0.5, 0.06, 0.05], [0.6, 0.5 + i * 0.14, 0.71]);
  b.tube('rust', 0.2, 0.2, 0.9, [0.55, 1.95, -0.25]).tube('rust', 0.02, 0.34, 0.24, [0.55, 2.55, -0.25]);
  b.ball('lampRed', 0.07, [-0.8, 1.6, 0.55]);
}

function billboard(b) {
  for (const x of SIDES) {
    b.rod('black', 0.1, [x * 2, 0, 0], [x * 2, 2, 0]).rod('black', 0.06, [x * 2, 0, -1.4], [x * 2, 4.4, -0.1]);
  }
  b.box('black', [6.4, 3.4, 0.24], [0, 3.7, 0]).box('pink', [6.0, 3.0, 0.06], [0, 3.7, 0.14]);
  b.slab('lampYellow', star(1.35, 0.78, 12), 0.05, [-1.45, 3.75, 0.2]);
  b.slab('black', star(0.72, 0.32, 5), 0.05, [-1.45, 3.75, 0.25]);
  for (const [w, y, ink] of [[2.5, 4.55, 'paper'], [2.0, 4.0, 'paper'], [2.5, 3.45, 'lampCyan']]) b.box(ink, [w, 0.34, 0.05], [0.15 + w / 2, y, 0.2]);
  b.box('black', [6.2, 0.06, 0.7], [0, 1.95, 0.45]);
  for (const x of [-2, 0, 2]) b.rod('black', 0.03, [x, 2.0, 0.2], [x, 2.15, 0.95]).ball('lampYellow', 0.12, [x, 2.2, 0.95]);
}

const STOREY = 4;

/** A window facing +z (or -z with `face` -1): frame, pane, crossbar and sill. */
function sashWindow(b, x, y, z, { width = 1.1, height = 1.9, pane = 'glass', frame = 'black', trim = 'steel', face = 1 } = {}) {
  b.box(frame, [width + 0.2, height + 0.2, 0.12], [x, y, z]).box(pane, [width, height, 0.12], [x, y, z + face * 0.03]);
  b.box(frame, [width - 0.02, 0.09, 0.12], [x, y, z + face * 0.06]);
  b.box(trim, [width + 0.45, 0.16, 0.3], [x, y - height / 2 - 0.16, z + face * 0.08]);
  b.box(trim, [width + 0.35, 0.3, 0.2], [x, y + height / 2 + 0.22, z + face * 0.04]);
}

function brickWalkUp(b) {
  const width = 7.2, depth = 8, front = depth / 2, storeys = 4, top = storeys * STOREY;
  b.box('brick', [width, top, depth], [0, top / 2, 0]).box('plum', [width + 0.16, 1.1, depth + 0.16], [0, 0.55, 0]);
  const lit = new Set(['1:0', '2:2', '3:1']);
  for (let floor = 0; floor < storeys; floor++) {
    for (let column = 0; column < 3; column++) {
      const x = (column - 1) * 2.2, y = floor * STOREY + 2.35;
      const pane = lit.has(`${floor}:${column}`) ? 'lampYellow' : 'glass';
      if (floor || column) sashWindow(b, x, y, front, { pane });
      if (column !== 1) sashWindow(b, x, y, -front, { face: -1, pane: (floor + column) % 3 === 2 ? 'lampYellow' : 'glass' });
    }
    if (floor) b.box('plum', [width + 0.14, 0.14, depth + 0.14], [0, floor * STOREY + 0.1, 0]);
  }
  // A few loose bricks say "brick wall" without drawing them all.
  [[-3.2, 6.9], [-1.1, 5.5], [1.2, 9.6], [3.2, 10.4], [-3.15, 14.2], [1.05, 13.6], [3.2, 2.9], [1.15, 1.9]].forEach(([x, y], i) => {
    for (const [dx, dy] of [[0, 0], [0.16, 0.17], [-0.08, 0.34]].slice(0, 2 + i % 2)) b.box('rust', [0.3, 0.12, 0.06], [x + dx - 0.05, y + dy, front + 0.01]);
  });
  const door = -2.2;
  b.box('black', [1.7, 2.8, 0.3], [door, 2.4, front]).box('teal', [1.2, 2.3, 0.3], [door, 2.2, front + 0.04]).box('lampYellow', [1.2, 0.3, 0.3], [door, 3.55, front + 0.04]);
  b.box('glass', [0.8, 0.9, 0.3], [door, 2.6, front + 0.06]).ball('yellow', 0.07, [door + 0.45, 2.0, front + 0.22], 8);
  for (const s of SIDES) b.box('steel', [0.22, 3.1, 0.5], [door + s * 0.98, 2.55, front + 0.1]);
  b.slab('steel', [[-1.35, 4.05], [1.35, 4.05], [0, 4.75]], 0.6, [door, 0.05, front + 0.2]);
  const steps = 6, rise = 1.05 / steps;
  for (let i = 0; i < steps; i++) b.box('steel', [1.9, rise * (steps - i), 0.34], [door, rise * (steps - i) / 2, front + 0.62 + i * 0.34]);
  b.box('steel', [1.9, 1.05, 0.5], [door, 0.525, front + 0.25]);
  for (const s of SIDES) {
    const x = door + s * 1.02, low = front + 2.4, high = front + 0.4;
    b.profile('plum', [[high - 0.3, 0], [high - 0.3, 1.2], [high + 0.3, 1.2], [low, 0.35], [low, 0]], 0.18, [x, 0, 0]);
    b.rod('black', 0.045, [x, 2.05, high], [x, 1.2, low - 0.1]).rod('black', 0.06, [x, 0, low - 0.1], [x, 1.35, low - 0.1]).ball('yellow', 0.1, [x, 1.4, low - 0.1], 10);
    for (let i = 0; i < 4; i++) { const t = i / 4; b.rod('black', 0.022, [x, 1.15 - t * 0.8, high + t * 1.9], [x, 2.05 - t * 0.82, high + t * 1.9], 5); }
  }
  b.box('plum', [width + 0.5, 0.5, 0.5], [0, top - 0.25, front + 0.12]).box('rust', [width + 0.9, 0.28, 0.9], [0, top + 0.1, front + 0.16]);
  for (let i = 0; i < 8; i++) b.profile('rust', [[front + 0.3, top - 0.05], [front + 0.3, top - 0.75], [front + 0.46, top - 0.6], [front + 0.62, top - 0.05]], 0.22, [-3.4 + i * 0.971, 0, 0]);
  for (const x of SIDES) b.box('brick', [0.3, 0.7, depth - 0.3], [x * (width / 2 - 0.17), top + 0.33, -0.1]);
  b.box('brick', [width, 0.7, 0.3], [0, top + 0.33, -front + 0.15]);
  b.box('brick', [1, 1.6, 1], [2.4, top + 0.78, -2.2]).box('black', [1.2, 0.16, 1.2], [2.4, top + 1.62, -2.2]);
  for (const s of SIDES) b.tube('rust', 0.13, 0.16, 0.5, [2.4 + s * 0.25, top + 1.9, -2.2], [0, 0, 0], 10);
}

/** A striped awning along x, high at the wall and low in front. */
function awning(b, inks, length, y, wall, at, turn = 0) {
  const stripes = Math.round(length / 0.5), step = length / stripes;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  for (let i = 0; i < stripes; i++) {
    const x = (i - (stripes - 1) / 2) * step;
    const outline = [[wall, y], [wall, y - 0.12], [wall + 1.3, y - 0.95], [wall + 1.3, y - 0.6]];
    const points = outline.flatMap(([z, h]) => SIDES.map(s => [x + s * step / 2, h, z]));
    b.hull(inks[i % 2], points.map(([px, h, z]) => [at[0] + px * cos + z * sin, h, at[1] - px * sin + z * cos]));
  }
}

function cornerDeli(b) {
  // The corner towards +x, +z is cut off for the door.
  const wall = 4, cut = 1.6, height = STOREY;
  const plan = grow => [[-wall - grow, wall + grow], [-wall - grow, -wall - grow], [wall + grow, -wall - grow], [wall + grow, wall - cut + grow * 0.4], [wall - cut + grow * 0.4, wall + grow]];
  const floor = (ink, grow, from, to) => b.hull(ink, plan(grow).flatMap(([x, z]) => [[x, from, z], [x, to, z]]));
  floor('violet', 0, 0, height);
  floor('black', 0.08, 0, 0.45);
  floor('plum', 0.3, height - 0.3, height + 0.02);
  floor('teal', 0.12, height, height + 0.6);
  // Both shop fronts are the same drawing, turned about the corner.
  for (const [turn, at] of [[0, [-0.85, 0]], [HALF, [0, -0.85 * -1 - 1.7]]]) {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const put = (ink, size, x, y, z) => b.box(ink, size, [at[0] + x * cos + z * sin, y, at[1] - x * sin + z * cos], [0, turn, 0]);
    put('black', [5.4, 2.0, 0.2], 0, 1.6, wall);
    for (let i = 0; i < 3; i++) put(i === 1 ? 'lampCyan' : 'lampYellow', [1.6, 1.7, 0.2], (i - 1) * 1.76, 1.6, wall + 0.03);
    // Shelves of goods as silhouettes in the window.
    for (let i = 0; i < 9; i++) put(['pink', 'black', 'violet'][i % 3], [0.3, 0.35 + (i * 7 % 4) * 0.12, 0.1], (i - 4) * 0.58, 0.95 + (i * 7 % 4) * 0.06, wall + 0.1);
    awning(b, ['pink', 'paper'], 5.6, 3.5, wall, at, turn);
  }
  // Fruit crates outside the front window.
  ['orange', 'green', 'lampRed'].forEach((ink, i) => {
    const x = -2.6 + i * 1.3;
    b.profile('wood', [[4.35, 0], [4.35, 0.85], [5.05, 0.55], [5.05, 0]], 1.15, [x, 0, 0]);
    const fruit = ink === 'lampRed' ? 'rust' : ink;
    for (let j = 0; j < 8; j++) b.ball(fruit, 0.15, [x - 0.4 + (j % 4) * 0.27, 0.86 - (j >> 2) * 0.15, 4.52 + (j >> 2) * 0.34], 8);
  });
  const face = wall - cut / 2, turned = Math.PI / 4;
  const corner = (ink, size, y, out) => b.box(ink, size, [face + out * Math.SQRT1_2, y, face + out * Math.SQRT1_2], [0, turned, 0]);
  corner('black', [1.5, 2.9, 0.2], 1.45, 0.02);
  corner('lampYellow', [1.1, 1.7, 0.2], 1.8, 0.06);
  corner('pink', [1.1, 0.5, 0.2], 0.55, 0.06);
  corner('paper', [0.5, 0.35, 0.06], 2.0, 0.19);
  corner('steel', [1.9, 0.16, 0.8], 0.08, 0.35);
  // The sign above the door: a sandwich under a star.
  corner('navy', [2.6, 1.9, 0.3], 4.6, 0.3);
  const sign = (ink, w, h, x, y) => b.box(ink, [w, h, 0.08], [face + 0.47 * Math.SQRT1_2 + x * Math.SQRT1_2, y, face + 0.47 * Math.SQRT1_2 - x * Math.SQRT1_2], [0, turned, 0]);
  sign('lampOrange', 1.7, 0.2, 0, 4.72);
  sign('lampGreen', 1.9, 0.1, 0, 4.53);
  sign('lampPink', 1.6, 0.13, 0, 4.38);
  sign('lampOrange', 1.7, 0.2, 0, 4.18);
  b.slab('lampYellow', star(0.3, 0.13), 0.08, [face + 0.47 * Math.SQRT1_2, 5.15, face + 0.47 * Math.SQRT1_2], [0, turned, 0]);
  // The yard side: a steel door under a lamp, a barred window and a bin.
  b.box('black', [1.5, 2.6, 0.16], [-2.2, 1.35, -wall]).box('steel', [1.2, 2.3, 0.16], [-2.2, 1.3, -wall - 0.03]).tube('black', 0.05, 0.3, 0.2, [-2.2, 3.0, -wall - 0.25]).ball('lampYellow', 0.12, [-2.2, 2.88, -wall - 0.25], 10);
  b.box('black', [2.0, 1.2, 0.16], [1.4, 2.2, -wall]).box('lampYellow', [1.8, 1.0, 0.16], [1.4, 2.2, -wall - 0.03]);
  for (let i = 0; i < 6; i++) b.box('black', [0.06, 1.1, 0.08], [0.65 + i * 0.3, 2.2, -wall - 0.13]);
  b.box('green', [1.9, 1.1, 1.0], [1.4, 0.6, -wall - 0.6]).hull('black', [0.45, 2.35].flatMap(x => [[x, 1.15, -wall - 0.08], [x, 1.42, -wall - 0.08], [x, 1.15, -wall - 1.15], [x, 1.22, -wall - 1.15]]));
  b.box('steel', [1.6, 0.9, 1.3], [-2, 5.06, -1.6]).box('black', [1.7, 0.1, 1.4], [-2, 5.55, -1.6]).tube('rust', 0.18, 0.18, 1.6, [0.4, 5.2, -2.6]).tube('rust', 0.04, 0.32, 0.25, [0.4, 6.1, -2.6]);
}

function decoTowerTop(b) {
  // Five setbacks; every step is a ring of upright fins, so the outline climbs like organ pipes.
  const tiers = [[10, 0, 8], [7.6, 8, 5], [5.4, 13, 4], [3.6, 17, 3]];
  tiers.forEach(([width, base, height], tier) => {
    b.box(tier % 2 ? 'plum' : 'navy', [width, height, width], [0, base + height / 2, 0]);
    b.box('brass', [width + 0.3, 0.3, width + 0.3], [0, base + height - 0.16, 0]);
    const fins = 5 - Math.min(tier, 2), gap = width / fins;
    for (let side = 0; side < 4; side++) {
      const angle = side * HALF, cos = Math.cos(angle), sin = Math.sin(angle);
      const put = (ink, size, x, y, z) => b.box(ink, size, [x * cos + z * sin, y, -x * sin + z * cos], [0, angle, 0]);
      for (let i = 0; i < fins; i++) {
        const x = (i - (fins - 1) / 2) * gap, tall = height + (i === (fins - 1) / 2 ? 1.1 : 0.5);
        put('violet', [gap * 0.34, tall, 0.4], x, base + tall / 2, width / 2 + 0.1);
        if (i < fins - 1) for (let y = base + 1.1; y < base + height - 1; y += 1.9) put((i + side + Math.round(y)) % 3 ? 'glass' : 'lampYellow', [gap * 0.34, 1.2, 0.1], x + gap / 2, y, width / 2);
      }
      // A rising sun above the third setback.
      if (tier === 3) for (let ray = 0; ray < 5; ray++) {
        const a = (ray - 2) * 0.42, reach = 2.2 - Math.abs(ray - 2) * 0.25;
        const tip = [Math.sin(a) * reach, Math.cos(a) * reach], wing = [Math.cos(a) * 0.26, -Math.sin(a) * 0.26];
        const flat = [[0, 0], [tip[0] - wing[0], tip[1] - wing[1]], [tip[0] * 1.12, tip[1] * 1.12], [tip[0] + wing[0], tip[1] + wing[1]]];
        const z = width / 2 + 0.36;
        b.hull('lampOrange', flat.flatMap(([x, y]) => [z, z + 0.1].map(d => [x * cos + d * sin, base + 0.45 + y, -x * sin + d * cos])));
      }
    }
  });
  b.turned('teal', [[0, 19.9], [1.75, 19.9], [1.65, 20.8], [1.2, 21.8], [0.6, 22.8], [0.25, 23.8], [0, 24]], [0, 0, 0], [0, 0, 0], 8);
  for (const y of [20.8, 21.8, 22.8]) b.tube('brass', 2.25 - (y - 19.9) * 0.55, 2.35 - (y - 19.9) * 0.55, 0.14, [0, y, 0], [0, 0, 0], 8);
  b.tube('brass', 0.03, 0.14, 4.4, [0, 25.9, 0], [0, 0, 0], 8).ball('lampPink', 0.3, [0, 28.1, 0], 12);
}

function glassTower(b) {
  // Three storeys that repeat upwards: the top meets the next segment's bottom.
  const width = 12, storeys = 3, bays = 6, bay = width / bays, half = width / 2;
  b.box('glass', [width, storeys * STOREY, width], [0, storeys * STOREY / 2, 0]);
  const LIT = ['010010', '100000', '001101', '000010', '010000', '000101', '110000', '000100', '001001', '010010', '000010', '100000'];
  for (let side = 0; side < 4; side++) {
    const angle = side * HALF, cos = Math.cos(angle), sin = Math.sin(angle);
    const put = (ink, size, x, y, z) => b.box(ink, size, [x * cos + z * sin, y, -x * sin + z * cos], [0, angle, 0]);
    for (let floor = 0; floor < storeys; floor++) {
      put('steel', [width + 0.2, 0.3, 0.3], 0, floor * STOREY + 0.2, half + 0.04);
      for (let i = 0; i < bays; i++) {
        if (LIT[side * 3 + floor][i] === '1') put(i % 2 ? 'lampCyan' : 'lampYellow', [bay * 0.8, 2.9, 0.06], (i - 2.5) * bay, floor * STOREY + 2.15, half + 0.01);
      }
    }
    for (let i = 1; i < bays; i++) put('navy', [0.14, storeys * STOREY, 0.36], (i - bays / 2) * bay, storeys * STOREY / 2, half + 0.02);
    // Slanted glints climb from pane to pane, the way comics draw glass.
    for (let floor = 0; floor < storeys; floor++) {
      const at = half + 0.02;
      for (const [x, w] of [[-0.75, 0.42], [-0.12, 0.16]]) {
        const left = (floor - 1.5 + (side % 2)) * bay + x, low = floor * STOREY + 0.75, high = floor * STOREY + 3.55;
        const flat = [[left, low], [left + w, low], [left + w + 0.7, high], [left + 0.7, high]];
        b.hull('sky', flat.flatMap(([px, y]) => [at, at + 0.04].map(z => [px * cos + z * sin, y, -px * sin + z * cos])));
      }
    }
    b.box('violet', [0.7, storeys * STOREY, 0.7], [(half - 0.05) * (cos + sin), storeys * STOREY / 2, (half - 0.05) * (cos - sin)]);
  }
}

function billboardFrame(b) {
  const width = 10, foot = 1.6, top = 8;
  for (let i = 0; i < 5; i++) {
    const x = (i / 4 - 0.5) * width;
    b.rod('black', 0.11, [x, 0, 0], [x, top, 0]).rod('black', 0.08, [x, 0, -2.6], [x, top - 1, -0.05]);
    b.box('steel', [0.5, 0.12, 0.5], [x, 0.06, 0]).box('steel', [0.5, 0.12, 0.5], [x, 0.06, -2.6]);
    b.rod('black', 0.05, [x, 2.4, 0], [x, 2.4, -1.72]);
    if (i === 4) continue;
    const next = x + width / 4;
    for (const [low, high] of [[foot, 4.8], [4.8, top]]) b.rod('rust', 0.045, [x, low, -0.02], [next, high, -0.02]).rod('rust', 0.045, [x, high, -0.08], [next, low, -0.08]);
  }
  for (const y of [foot, 4.8, top]) b.box('black', [width + 0.4, 0.18, 0.18], [0, y, 0]);
  // The sign is three neon shapes with nothing behind them: a moon, a wave and a bolt.
  const z = 0.32;
  b.slab('lampYellow', arc(1.6, 0.9, 5.4, 18, [-3.1, 5.2]).concat(arc(1.35, 4.95, 1.35, 14, [-2.55, 5.2])), 0.18, [0, 0, z]);
  for (const [ink, y] of [['lampCyan', 4.1], ['lampViolet', 3.3], ['lampCyan', 2.5]]) {
    const wave = Array.from({ length: 13 }, (_, i) => [-1.7 + i * 0.3, y + Math.sin(i * 1.05) * 0.28]);
    b.slab(ink, [...wave.map(([x, h]) => [x, h - 0.11]), ...wave.toReversed().map(([x, h]) => [x, h + 0.11])], 0.16, [0, 0, z]);
  }
  b.slab('lampPink', [[3.5, 8.9], [2.0, 5.3], [3.2, 5.3], [2.5, 2.4], [4.9, 6.1], [3.7, 6.1], [4.7, 8.9]], 0.18, [0, 0, z]);
  for (const x of SIDES) b.slab('lampYellow', star(0.42, 0.16, 4), 0.16, [x * 0.9 + 0.1, 6.6 + x * 0.55, z]);
  b.box('black', [width + 0.4, 0.08, 1.0], [0, foot - 0.1, 0.65]);
  for (let i = 0; i <= 8; i++) b.rod('black', 0.025, [(i / 8 - 0.5) * width, foot - 0.06, 1.12], [(i / 8 - 0.5) * width, foot + 0.95, 1.12], 5);
  b.rod('rust', 0.035, [-width / 2, foot + 0.95, 1.12], [width / 2, foot + 0.95, 1.12]);
  for (const x of [4.55, 4.95]) b.rod('steel', 0.035, [x, 0, 0.75], [x, foot, 0.75]);
  for (let y = 0.25; y < foot - 0.1; y += 0.32) b.rod('steel', 0.025, [4.55, y, 0.75], [4.95, y, 0.75], 5);
}

function bridgePylon(b) {
  // The road runs along z; the pylon stands across it, with a deck and cables for 6 m each way.
  const top = 24, deck = 8, reach = 6;
  const outer = [[-6.4, 0], [-5.2, top], [5.2, top], [6.4, 0]];
  const pointed = (width, low, spring, tip) => [[-width, low], [-width, spring], [-width * 0.72, spring + (tip - spring) * 0.55], [0, tip], [width * 0.72, spring + (tip - spring) * 0.55], [width, spring], [width, low]];
  b.slab('plum', outer, 2.4, [0, 0, 0], [0, 0, 0], { holes: [pointed(3.3, deck + 0.4, 15.5, 20.5), pointed(3.6, 0.8, 4.2, 6.6)], bevel: 0.12 });
  b.box('brick', [12.6, 0.9, 3.2], [0, 0.45, 0]);
  for (const [w, y] of [[11.3, top + 0.2], [10.6, 22.2]]) b.box('brick', [w, 0.6, 2.9], [0, y, 0]);
  for (const s of SIDES) {
    b.box('brick', [0.5, 11, 2.8], [s * 4.75, 14.6, 0]);
    b.box('steel', [1.4, 0.7, 1.9], [s * 4.4, top + 0.85, 0]);
    b.box('lampYellow', [0.5, 1.3, 2.5], [s * 4.05 + s * 0.05, 11.4, 0]).ball('lampRed', 0.28, [s * 4.4, top + 1.5, 0], 12);
  }
  b.box('navy', [7.6, 0.7, reach * 2], [0, deck, 0]).box('black', [6.4, 0.1, reach * 2 - 0.1], [0, deck + 0.36, 0]);
  for (let i = -2; i <= 2; i++) b.box('yellow', [0.18, 0.06, 1.3], [0, deck + 0.4, i * 2.5]);
  for (const s of SIDES) {
    b.box('rust', [0.3, 1.1, reach * 2 - 0.04], [s * 3.8, deck + 0.3, 0]);
    const cable = z => 24.6 - 0.95 * Math.abs(z);
    for (const end of SIDES) {
      b.rod('steel', 0.2, [s * 4.4, cable(0), 0], [s * 3.95, cable(reach), end * reach], 10);
      for (const z of [1.8, 3.1, 4.4, 5.7]) b.rod('steel', 0.05, [s * (4.4 - z * 0.075), cable(z), end * z], [s * 3.8, deck + 0.5, end * z], 5);
      // Stays fan out from the pylon's shoulders.
      for (const z of [3, 5.4]) b.rod('steel', 0.06, [s * 4.5, 20.4, end * 1.1], [s * 3.8, deck + 0.7, end * z], 5);
    }
  }
}

function elevatedTrack(b) {
  // Trains run along z; two ends meet when segments are set 12 m apart.
  const length = 12, deck = 6.2;
  for (const z of [-3.6, 3.6]) {
    for (const s of SIDES) {
      b.box('teal', [0.5, deck - 1, 0.5], [s * 2.5, (deck - 1) / 2, z]).box('navy', [0.9, 0.6, 0.9], [s * 2.5, 0.3, z]);
      b.slab('teal', [[s * 2.3, 3.4], [s * 2.3, 4.0], [s * 1.1, 5.25], [s * 0.7, 5.25]], 0.3, [0, 0, z]);
    }
    b.box('teal', [6.2, 0.7, 0.56], [0, deck - 0.75, z]);
    for (let i = 0; i < 6; i++) b.ball('yellow', 0.08, [-2.25 + i * 0.9, deck - 0.75, z + 0.3], 8);
  }
  for (const s of SIDES) {
    // A lattice girder: two chords and a zigzag, open to the light.
    const x = s * 2.75;
    for (const y of [deck - 0.35, deck + 0.95]) b.box('teal', [0.26, 0.2, length], [x, y, 0]);
    for (let i = 0; i < 8; i++) {
      const z = -length / 2 + i * 1.5, up = i % 2;
      b.rod('teal', 0.07, [x, deck + (up ? 0.9 : -0.3), z + 0.08], [x, deck + (up ? -0.3 : 0.9), z + 1.42], 6);
    }
    b.box('rust', [0.1, 0.16, length], [s * 0.85, deck + 0.22, 0]);
    b.box('wood', [0.7, 0.08, length], [s * 2.2, deck + 0.15, 0]);
  }
  for (let i = 0; i < 16; i++) b.box(i % 5 === 2 ? 'wood' : 'black', [4.6, 0.16, 0.4], [0, deck, -5.6 + i * 0.747]);
  for (const s of SIDES) b.rod('black', 0.05, [s * 2.75, deck + 0.9, 0], [s * 2.75, deck + 3.1, 0]).ball('lampYellow', 0.2, [s * 2.75, deck + 3.2, 0], 12);
  b.path('black', 0.03, hanging([-2.75, deck + 3.05, 0], [2.75, deck + 3.05, 0], 0.5, 8), 4);
  b.box('black', [0.5, 1.2, 0.4], [2.35, 4.2, 4.1]).tube('lampGreen', 0.15, 0.15, 0.08, [2.35, 4.48, 4.33], [HALF, 0, 0], 14).tube('lampRed', 0.15, 0.15, 0.08, [2.35, 3.95, 4.33], [HALF, 0, 0], 14);
}

export const BUILDINGS = {
  'water-tower': waterTower, 'fire-escape': fireEscape, 'rooftop-vent': rooftopVent, billboard,
  'brick-walk-up': brickWalkUp, 'corner-deli': cornerDeli, 'deco-tower-top': decoTowerTop, 'glass-tower': glassTower,
  'billboard-frame': billboardFrame, 'bridge-pylon': bridgePylon, 'elevated-track': elevatedTrack,
};
