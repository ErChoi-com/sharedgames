// City kit: everything on the pavement. The old signs and the subway stair are built here, the rest in files of its own.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, star } from './builder.js';
import { hydrant, mailbox } from './props-street-kerb.js';
import { barrier, bench, trafficCone } from './props-street-low.js';
import { parkingMeter, streetLamp, trafficLight } from './props-street-poles.js';
import { foodCart, newsstand } from './props-street-trade.js';
import { trashCan } from './props-street-trash.js';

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

export const STREET = {
  'street-lamp': streetLamp, 'traffic-light': trafficLight, hydrant, newsstand, 'arrow-sign': arrowSign, 'diner-sign': dinerSign,
  mailbox, 'trash-can': trashCan, bench, 'parking-meter': parkingMeter, 'subway-entrance': subwayEntrance, 'food-cart': foodCart,
  'traffic-cone': trafficCone, barrier,
};
