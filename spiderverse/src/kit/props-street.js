// City kit: what stands on the pavement.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc, star } from './builder.js';

function streetLamp(b) {
  b.tube('black', 0.16, 0.24, 0.5, [0, 0.25, 0]).tube('navy', 0.07, 0.10, 5.0, [0, 2.9, 0]);
  b.tube('pink', 0.115, 0.115, 0.16, [0, 1.2, 0]);
  const arm = [[0, 5.3], [0.12, 5.75], [0.5, 6.02], [1.1, 6.08], [1.7, 6.0]];
  for (let i = 1; i < arm.length; i++) b.rod('navy', 0.06, [0, arm[i - 1][1], arm[i - 1][0]], [0, arm[i][1], arm[i][0]]);
  b.tube('black', 0.12, 0.42, 0.26, [0, 5.92, 1.75], [0, 0, 0], 18).ball('lampYellow', 0.26, [0, 5.76, 1.75]);
}

function trafficLight(b) {
  b.tube('black', 0.16, 0.22, 0.4, [0, 0.2, 0]).tube('navy', 0.07, 0.08, 4.2, [0, 2.2, 0]);
  b.box('yellow', [0.52, 1.42, 0.4], [0, 3.7, 0.28]);
  [['lampRed', 4.14], ['lampYellow', 3.7], ['lampGreen', 3.26]].forEach(([ink, y]) => {
    b.tube(ink, 0.15, 0.15, 0.06, [0, y, 0.5], [HALF, 0, 0], 18);
    b.box('black', [0.38, 0.04, 0.24], [0, y + 0.18, 0.58]);
  });
  b.box('black', [0.62, 0.62, 0.1], [0.42, 2.5, 0.1]).box('lampCyan', [0.12, 0.34, 0.06], [0.42, 2.47, 0.16]);
  b.ball('lampCyan', 0.07, [0.42, 2.7, 0.14]);
}

function hydrant(b) {
  b.tube('pink', 0.24, 0.26, 0.12, [0, 0.06, 0]).tube('pink', 0.16, 0.18, 0.56, [0, 0.38, 0]);
  b.tube('yellow', 0.21, 0.21, 0.07, [0, 0.66, 0]).ball('pink', 0.17, [0, 0.70, 0]).tube('yellow', 0.05, 0.06, 0.1, [0, 0.9, 0], [0, 0, 0], 6);
  for (const s of SIDES) b.tube('yellow', 0.08, 0.08, 0.12, [s * 0.21, 0.48, 0], [0, 0, HALF], 8);
  b.tube('yellow', 0.11, 0.11, 0.12, [0, 0.42, 0.2], [HALF, 0, 0], 8).tube('black', 0.05, 0.05, 0.02, [0, 0.42, 0.27], [HALF, 0, 0], 5);
}

function newsstand(b) {
  b.box('teal', [3.0, 2.3, 1.5], [0, 1.15, -0.2]).box('black', [2.6, 1.15, 0.1], [0, 1.6, 0.53]).box('lampYellow', [2.4, 0.95, 0.06], [0, 1.6, 0.58]);
  for (let i = 0; i < 8; i++) b.box(i % 2 ? 'paper' : 'pink', [0.42, 0.06, 1.1], [-1.47 + i * 0.42, 2.45, 0.95], [0.42, 0, 0]);
  b.box('wood', [3.1, 0.1, 0.6], [0, 1.0, 0.8]);
  const covers = ['pink', 'yellow', 'violet', 'paper', 'rust', 'teal'];
  covers.forEach((ink, i) => b.box(ink, [0.36, 0.5, 0.05], [-1.12 + i * 0.45, 1.26, 0.86], [-0.3, 0, 0]));
  covers.forEach((ink, i) => b.box(covers[5 - i], [0.4, 0.1 + (i % 3) * 0.07, 0.34], [-1.15 + i * 0.46, 0.06 + (i % 3) * 0.035, 0.85]));
  b.box('navy', [3.1, 0.42, 0.16], [0, 2.75, 0.4]);
  for (let i = 0; i < 9; i++) b.ball('lampCyan', 0.06, [-1.36 + i * 0.34, 2.75, 0.5]);
}

function arrowSign(b) {
  b.box('black', [0.24, 0.3, 0.5], [0, 2.6, -0.4]).rod('black', 0.06, [0, 0, -0.4], [0, 6.2, -0.4]);
  const arrow = [[-0.75, 6.4], [0.75, 6.4], [0.75, 2.6], [1.45, 2.6], [0, 0.9], [-1.45, 2.6], [-0.75, 2.6]];
  b.slab('pink', arrow, 0.34);
  b.slab('lampYellow', arrow.map(([x, y]) => [x * 0.86, (y - 3.6) * 0.92 + 3.5]), 0.06, [0, 0, 0.19], [0, 0, 0],
    { holes: [[[-0.5, 5.95], [0.5, 5.95], [0.5, 2.45], [0.96, 2.45], [0, 1.25], [-0.96, 2.45], [-0.5, 2.45]]] });
  // Bulbs run down to the point.
  for (let i = 0; i < 6; i++) b.ball(i % 2 ? 'lampCyan' : 'paper', 0.17, [0, 5.75 - i * 0.62, 0.22]);
}

function dinerSign(b) {
  for (const x of SIDES) b.rod('navy', 0.08, [x * 1.5, 0, 0], [x * 1.5, 2.2, 0]);
  b.box('navy', [4.2, 1.7, 0.4], [0, 3, 0]);
  for (const y of SIDES) b.box('lampPink', [4.0, 0.07, 0.08], [0, 3 + y * 0.74, 0.22]);
  for (const x of SIDES) b.box('lampPink', [0.07, 1.5, 0.08], [x * 1.97, 3, 0.22]);
  // A cup with three curls of steam reads in any language.
  b.slab('lampCyan', [[-0.62, 3.05], [0.42, 3.05], [0.28, 2.48], [-0.48, 2.48]], 0.08, [0, 0, 0.24]);
  b.ring('lampCyan', 0.17, 0.045, [0.47, 2.8, 0.24], [0, 0, 0], 16);
  b.box('lampCyan', [1.3, 0.07, 0.08], [-0.1, 2.38, 0.24]);
  for (const x of [-0.42, -0.1, 0.22]) [0, 1, 2].forEach(i => b.rod('lampYellow', 0.032,
    [x + (i % 2 ? 0.08 : -0.03), 3.15 + i * 0.14, 0.24], [x + (i % 2 ? -0.03 : 0.08), 3.29 + i * 0.14, 0.24]));
  for (const x of SIDES) b.slab('lampYellow', star(0.32, 0.14), 0.08, [x * 1.35, 3, 0.24]);
}

function mailbox(b) {
  const top = arc(0.34, 0, Math.PI, 12, [0, 1.12]);
  b.profile('teal', [[0.34, 0.24], ...top, [-0.34, 0.24]], 0.72, [0, 0, 0], { bevel: 0.03 });
  for (const x of SIDES) for (const z of SIDES) b.box('black', [0.1, 0.28, 0.1], [x * 0.28, 0.14, z * 0.26]);
  b.box('yellow', [0.75, 0.07, 0.71], [0, 0.34, 0]).box('yellow', [0.75, 0.05, 0.71], [0, 1.06, 0]);
  b.box('black', [0.56, 0.16, 0.06], [0, 1.21, 0.33], [-0.27, 0, 0]).box('paper', [0.5, 0.05, 0.09], [0, 1.1, 0.37]);
  // The collector's hatch, and the slot with its lip.
  b.box('navy', [0.52, 0.6, 0.03], [0, 0.7, -0.345]).ball('yellow', 0.035, [0.18, 0.7, -0.365], 10).box('black', [0.3, 0.05, 0.03], [0, 0.92, -0.36]);
  // An envelope with a heart says what it is without a word.
  b.box('paper', [0.46, 0.32, 0.03], [0, 0.72, 0.345]);
  for (const s of SIDES) b.slab('black', [[s * 0.225, 0.875], [s * 0.225, 0.845], [0, 0.7], [0, 0.735]], 0.02, [0, 0, 0.36]);
  b.slab('pink', [[0, 0.63], [0.07, 0.7], [0.06, 0.75], [0.03, 0.76], [0, 0.735], [-0.03, 0.76], [-0.06, 0.75], [-0.07, 0.7]], 0.03, [0, 0, 0.37]);
}

function trashCan(b) {
  b.tube('black', 0.3, 0.26, 0.86, [0, 0.45, 0], [0, 0, 0], 16);
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    b.rod('green', 0.022, [Math.sin(a) * 0.29, 0.04, Math.cos(a) * 0.29], [Math.sin(a) * 0.37, 0.95, Math.cos(a) * 0.37], 5);
  }
  for (const [r, y] of [[0.3, 0.05], [0.335, 0.5], [0.38, 0.95]]) b.ring('green', r, 0.032, [0, y, 0], [HALF, 0, 0], 20, 6);
  b.blob('paper', 0.2, [0.06, 0.95, 0.05], { seed: 5, rough: 0.3, detail: 2 }).blob('pink', 0.13, [-0.17, 0.98, 0.1], { seed: 2, rough: 0.3, detail: 2 });
  b.tube('paper', 0.07, 0.055, 0.2, [-0.1, 1.08, -0.12], [0.3, 0, 0.5], 12).tube('teal', 0.08, 0.08, 0.03, [-0.15, 1.17, -0.09], [0.3, 0, 0.5], 12);
  const bags = [['plum', 0.36, 0.66, 0.28, 3], ['violet', 0.3, -0.62, 0.22, 7], ['plum', 0.27, 0.32, 0.62, 11]];
  for (const [ink, r, x, z, seed] of bags) {
    b.blob(ink, r, [x, r * 0.8, z], { seed, rough: 0.1, stretch: [1.05, 0.88, 1] });
    b.tube(ink, r * 0.42, r * 0.12, r * 0.34, [x, r * 1.72, z], [0.1, 0, 0.2], 9).ring('yellow', r * 0.15, 0.022, [x, r * 1.58, z], [HALF, 0, 0], 10, 5);
  }
}

function bench(b) {
  for (const x of SIDES) {
    b.profile('black', [[-0.34, 0], [-0.24, 0], [-0.14, 0.38], [0.2, 0.38], [0.24, 0], [0.34, 0], [0.3, 0.46], [-0.16, 0.46], [-0.32, 1.0], [-0.42, 0.98]], 0.09, [x * 0.86, 0, 0]);
    b.path('black', 0.035, [[x * 0.86, 0.44, 0.27], [x * 0.86, 0.7, 0.3], [x * 0.86, 0.72, 0.1], [x * 0.86, 0.68, -0.22]]);
  }
  for (let i = 0; i < 4; i++) b.box('rust', [2.1, 0.06, 0.1], [0, 0.49, -0.08 + i * 0.125]);
  for (let i = 0; i < 4; i++) b.box(i === 2 ? 'yellow' : 'rust', [2.1, 0.1, 0.06], [0, 0.6 + i * 0.125, -0.165 - i * 0.037], [-0.29, 0, 0]);
  // Someone left a paper and a cup.
  b.box('paper', [0.36, 0.03, 0.26], [0.45, 0.545, 0.1], [0, 0.4, 0]).box('pink', [0.14, 0.02, 0.1], [0.42, 0.56, 0.07], [0, 0.4, 0]);
  b.tube('paper', 0.055, 0.042, 0.15, [-0.55, 0.59, 0.12]).tube('teal', 0.062, 0.062, 0.03, [-0.55, 0.675, 0.12]);
}

function parkingMeter(b) {
  b.tube('black', 0.13, 0.17, 0.1, [0, 0.05, 0]).tube('navy', 0.045, 0.05, 1.1, [0, 0.6, 0]).tube('yellow', 0.08, 0.06, 0.1, [0, 1.12, 0]);
  const dome = arc(0.19, 0, Math.PI, 14, [0, 1.52]);
  b.slab('pink', [[0.12, 1.15], ...dome, [-0.12, 1.15]], 0.24, [0, 0, 0], [0, 0, 0], { bevel: 0.03 });
  for (const s of SIDES) {
    // Reads the same from the street and the pavement.
    b.slab('black', [...arc(0.155, 0, Math.PI, 12, [0, 1.52])], 0.04, [0, 0, s * 0.115]);
    b.slab('lampYellow', [...arc(0.13, 0.15, Math.PI - 0.15, 12, [0, 1.52])], 0.04, [0, 0, s * 0.13]);
    b.slab('black', [[-0.018, 1.53], [0.018, 1.53], [0.075, 1.63], [0.055, 1.64]], 0.04, [0, 0, s * 0.145]);
    b.box('lampRed', [0.09, 0.05, 0.04], [0, 1.44, s * 0.12]);
  }
  b.box('steel', [0.1, 0.13, 0.04], [0, 1.32, 0.12]).box('black', [0.02, 0.08, 0.04], [0, 1.32, 0.135]);
  b.tube('steel', 0.03, 0.03, 0.08, [0.2, 1.36, 0], [0, 0, HALF], 10).box('steel', [0.03, 0.1, 0.03], [0.24, 1.36, 0]);
}

function subwayEntrance(b) {
  // Nothing may go below the ground, so the stair is told by treads that darken towards the back and a roof that dives.
  const width = 2.6, front = 2.2, back = -2.2;
  b.box('black', [width, 0.04, front - back - 0.06], [0, 0.02, 0]);
  ['paper', 'steel', 'steel', 'violet', 'navy', 'navy'].forEach((ink, i) => b.box(ink, [width - 0.2, 0.03, 0.34 - i * 0.03], [0, 0.055, 1.9 - i * 0.52]));
  for (const s of SIDES) {
    b.profile('teal', [[back, 0], [back, 1.1], [front, 1.1], [front, 0]], 0.16, [s * width / 2, 0, 0]);
    b.box('yellow', [0.22, 0.1, front - back + 0.1], [s * width / 2, 1.15, 0]);
    for (let i = 0; i < 6; i++) b.box('navy', [0.2, 0.72, 0.42], [s * width / 2, 0.56, back + 0.4 + i * 0.72]);
    b.rod('black', 0.06, [s * width / 2, 1.1, front - 0.15], [s * width / 2, 3.05, front - 0.15]).rod('black', 0.06, [s * width / 2, 1.1, back + 0.1], [s * width / 2, 1.75, back + 0.1]);
    b.rod('black', 0.06, [s * width / 2, 1.1, 0], [s * width / 2, 2.38, 0]);
    b.rod('black', 0.07, [s * 1.72, 0, front], [s * 1.72, 2.2, front]).tube('black', 0.17, 0.1, 0.14, [s * 1.72, 2.22, front]).ball('lampGreen', 0.24, [s * 1.72, 2.46, front], 16);
  }
  b.box('navy', [width - 0.1, 1.7, 0.12], [0, 0.85, back + 0.09]);
  b.profile('violet', [[back - 0.3, 1.55], [back - 0.3, 1.68], [front + 0.45, 3.32], [front + 0.45, 3.0]], width + 0.6);
  b.box('black', [width + 0.5, 0.7, 0.14], [0, 3.15, front + 0.52]);
  // The sign: a dot, a train line and an arrow down.
  b.tube('lampPink', 0.22, 0.22, 0.06, [-1.05, 3.15, front + 0.6], [HALF, 0, 0], 20);
  b.box('lampYellow', [1.1, 0.12, 0.06], [-0.05, 3.15, front + 0.6]);
  for (const x of [-0.4, 0, 0.4]) b.tube('paper', 0.1, 0.1, 0.06, [x - 0.05, 3.15, front + 0.62], [HALF, 0, 0], 12);
  b.slab('lampCyan', [[-0.08, 0.24], [0.08, 0.24], [0.08, 0], [0.24, 0], [0, -0.25], [-0.24, 0], [-0.08, 0]], 0.06, [1.05, 3.15, front + 0.6]);
}

function foodCart(b) {
  b.box('pink', [2.2, 0.85, 1.1], [0, 0.85, 0]).box('steel', [2.4, 0.08, 1.3], [0, 1.31, 0]).box('black', [2.1, 0.1, 1.0], [0, 0.4, 0]);
  // Spoked cart wheels, one on each long side.
  for (const s of SIDES) {
    b.ring('black', 0.32, 0.04, [0.62, 0.36, s * 0.64], [0, 0, 0], 22, 6);
    for (let i = 0; i < 4; i++) b.box('yellow', [0.62, 0.05, 0.04], [0.62, 0.36, s * 0.64], [0, 0, i * Math.PI / 4]);
    b.tube('yellow', 0.09, 0.09, 0.12, [0.62, 0.36, s * 0.64], [HALF, 0, 0], 12);
  }
  for (const s of SIDES) b.rod('black', 0.05, [-0.85, 0, s * 0.4], [-0.85, 0.4, s * 0.4]);
  for (const s of SIDES) b.rod('steel', 0.03, [-1.1, 1.05, s * 0.4], [-1.6, 1.2, s * 0.4]);
  b.rod('black', 0.04, [-1.6, 1.2, -0.45], [-1.6, 1.2, 0.45]);
  // A bun in sunset colours on the front panel, with rays.
  b.tube('yellow', 0.37, 0.37, 0.04, [-0.45, 0.85, 0.56], [HALF, 0, 0], 24);
  b.slab('rust', arc(0.27, 0, Math.PI, 12, [-0.45, 0.89], 0.2), 0.05, [0, 0, 0.58]).box('green', [0.6, 0.06, 0.05], [-0.45, 0.845, 0.585]).box('rust', [0.52, 0.1, 0.05], [-0.45, 0.745, 0.58]);
  for (let i = 0; i < 4; i++) b.box(i % 2 ? 'paper' : 'lampYellow', [0.16, 0.6, 0.04], [0.28 + i * 0.22, 0.88, 0.56]);
  b.box('black', [0.9, 0.12, 0.7], [-0.5, 1.4, 0]);
  for (let i = 0; i < 5; i++) b.rod('rust', 0.05, [-0.82 + i * 0.16, 1.5, -0.25], [-0.82 + i * 0.16, 1.5, 0.28]);
  b.tube('steel', 0.2, 0.2, 0.36, [0.35, 1.53, 0]).tube('black', 0.21, 0.21, 0.05, [0.35, 1.73, 0]).ball('yellow', 0.05, [0.35, 1.78, 0], 8);
  [['lampRed', 0.72], ['yellow', 0.88], ['green', 1.04]].forEach(([ink, x]) => b.tube(ink, 0.05, 0.06, 0.24, [x, 1.47, 0.25], [0, 0, 0], 10).tube(ink, 0.01, 0.035, 0.1, [x, 1.64, 0.25], [0, 0, 0], 8));
  b.rod('steel', 0.035, [0.05, 1.3, -0.35], [0.05, 2.75, -0.35]);
  b.parasol(['yellow', 'violet'], 1.6, 0.6, [0.05, 2.35, -0.35], 12).ball('pink', 0.08, [0.05, 2.99, -0.35], 10);
  for (const [x, lean] of [[-0.75, 0.05], [-0.45, -0.04], [-0.15, 0.05]]) b.path('paper', 0.025, [[x, 1.62, 0.1], [x + lean, 1.74, 0.1], [x - lean, 1.86, 0.1], [x + lean, 1.98, 0.1]], 5);
}

function trafficCone(b) {
  b.slab('black', [[-0.22, -0.15], [-0.15, -0.22], [0.15, -0.22], [0.22, -0.15], [0.22, 0.15], [0.15, 0.22], [-0.15, 0.22], [-0.22, 0.15]], 0.05, [0, 0.025, 0], [HALF, 0, 0]);
  const radiusAt = y => 0.17 - (y - 0.05) * 0.19;
  b.turned('orange', [[0, 0.04], [radiusAt(0.04), 0.04], [radiusAt(0.76), 0.76], [0, 0.78]], [0, 0, 0], [0, 0, 0], 24);
  for (const [low, high] of [[0.22, 0.36], [0.5, 0.6]]) b.tube('paper', radiusAt(high) + 0.012, radiusAt(low) + 0.012, high - low, [0, (low + high) / 2, 0], [0, 0, 0], 24);
}

function barrier(b) {
  for (const x of SIDES) {
    for (const z of SIDES) b.rod('steel', 0.045, [x * 0.95, 0, z * 0.34], [x * 0.95, 1.16, z * 0.05]);
    b.rod('steel', 0.03, [x * 0.95, 0.35, -0.25], [x * 0.95, 0.35, 0.25]);
    b.tube('black', 0.11, 0.11, 0.07, [x * 0.95, 1.2, 0]).ball('lampOrange', 0.14, [x * 0.95, 1.33, 0], 14);
  }
  for (const [y, z] of [[0.92, 0.16], [0.52, 0.26]]) {
    b.box('paper', [2.3, 0.28, 0.06], [0, y, z]);
    // Slanted stripes go right through the board, so the back has them too.
    for (let i = 0; i < 6; i++) {
      const x = -1.08 + i * 0.38;
      b.slab('orange', [[x, y - 0.15], [x + 0.17, y - 0.15], [x + 0.32, y + 0.15], [x + 0.15, y + 0.15]], 0.085, [-0.08, 0, z]);
    }
  }
}

export const STREET = {
  'street-lamp': streetLamp, 'traffic-light': trafficLight, hydrant, newsstand, 'arrow-sign': arrowSign, 'diner-sign': dinerSign,
  mailbox, 'trash-can': trashCan, bench, 'parking-meter': parkingMeter, 'subway-entrance': subwayEntrance, 'food-cart': foodCart,
  'traffic-cone': trafficCone, barrier,
};
