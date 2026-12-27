// City kit: everything on wheels.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc, star } from './builder.js';

function taxi(b) {
  const body = [[-2.3, 0.42], [-2.35, 0.95], [-1.55, 1.05], [-0.95, 1.62], [0.75, 1.62], [1.35, 1.06], [2.2, 0.92], [2.32, 0.42]];
  b.slab('yellow', body, 1.76, [0, 0, 0], [0, -HALF, 0]);
  for (const s of SIDES) {
    b.slab('glass', [[-0.86, 1.08], [-0.78, 1.52], [-0.12, 1.52], [-0.12, 1.08]], 0.03, [s * 0.885, 0, 0], [0, -HALF, 0]);
    b.slab('glass', [[0.0, 1.08], [0.0, 1.52], [0.64, 1.52], [1.12, 1.08]], 0.03, [s * 0.885, 0, 0], [0, -HALF, 0]);
    // A checker belt, the classic cab stripe.
    for (let i = 0; i < 14; i++) b.box(i % 2 ? 'black' : 'paper', [0.03, 0.13, 0.22], [s * 0.89, 0.84, -1.43 + i * 0.22]);
    b.box('lampYellow', [0.36, 0.16, 0.06], [s * 0.62, 0.74, 2.27]);
    b.box('lampRed', [0.36, 0.14, 0.06], [s * 0.62, 0.80, -2.33]);
    for (const z of [-1.42, 1.42]) {
      b.tube('black', 0.36, 0.36, 0.24, [s * 0.82, 0.36, z], [0, 0, HALF], 20);
      b.tube('steel', 0.19, 0.19, 0.26, [s * 0.83, 0.36, z], [0, 0, HALF], 12);
    }
  }
  b.box('black', [0.84, 0.2, 0.08], [0, 0.72, 2.27]);
  for (const z of SIDES) b.box('steel', [1.84, 0.16, 0.16], [0, 0.45, z * 2.34]);
  b.box('black', [0.8, 0.05, 0.34], [0, 1.64, -0.1]).box('lampYellow', [0.68, 0.2, 0.24], [0, 1.76, -0.1]);
}

function subwayCar(b) {
  const length = 9;
  b.box('steel', [2.6, 2.3, length], [0, 1.95, 0]);
  b.slab('violet', arc(1.3, 0, Math.PI, 16, [0, 3.1], 0.55), length - 0.04);
  for (const s of SIDES) {
    b.box('pink', [0.04, 0.24, length - 0.04], [s * 1.31, 1.2, 0]).box('yellow', [0.04, 0.09, length - 0.04], [s * 1.31, 1.42, 0]);
    for (const z of [-3.6, -1.2, 1.2, 3.6]) b.box('lampYellow', [0.05, 0.75, 1.15], [s * 1.31, 2.35, z]);
    for (const z of [-2.4, 0, 2.4]) {
      b.box('navy', [0.06, 1.95, 0.95], [s * 1.31, 1.9, z]);
      for (const half of SIDES) b.box('lampCyan', [0.08, 0.7, 0.3], [s * 1.31, 2.3, z + half * 0.22]);
    }
    for (const z of [-3.5, -2.5, 2.5, 3.5]) b.tube('black', 0.38, 0.38, 0.16, [s * 0.85, 0.38, z], [0, 0, HALF], 18);
  }
  b.box('black', [2.1, 0.4, length - 1], [0, 0.65, 0]);
  for (const end of SIDES) {
    const z = end * (length / 2 + 0.02);
    b.box('navy', [0.8, 1.9, 0.06], [0, 1.9, z]).box('lampCyan', [0.5, 0.7, 0.1], [0, 2.3, z]);
    for (const s of SIDES) {
      b.box('glass', [0.6, 0.75, 0.06], [s * 0.85, 2.35, z]);
      b.tube(end > 0 ? 'lampYellow' : 'lampRed', 0.14, 0.14, 0.08, [s * 0.9, 1.15, z], [HALF, 0, 0], 16);
    }
    b.box('lampPink', [1.1, 0.24, 0.1], [0, 3.02, z]);
  }
}

function deliveryVan(b) {
  const back = -2.7, nose = 2.7, roofEnd = [1.35, 3.0], dash = [2.0, 1.75];
  b.profile('orange', [[back, 0.5], [back, 2.9], [back + 0.12, 3.0], roofEnd, dash, [2.55, 1.6], [nose, 1.4], [nose, 0.5]], 2.1, [0, 0, 0], { bevel: 0.05 });
  b.sheet('glass', 1.8, [1.42, 2.88], [1.94, 1.88], 0.05);
  for (const s of SIDES) {
    b.profile('glass', [[0.62, 1.75], [0.62, 2.7], [1.34, 2.7], [1.8, 1.75]], 0.04, [s * 1.05, 0, 0]);
    b.box('black', [0.04, 2.1, 0.05], [s * 1.05, 1.7, 0.45]);
    // The invented firm's mark: a parcel with speed lines.
    b.box('paper', [0.04, 1.3, 2.7], [s * 1.05, 2.0, -1.12]);
    b.box('pink', [0.04, 0.8, 0.8], [s * 1.07, 2.02, -0.42]);
    b.box('yellow', [0.04, 0.83, 0.18], [s * 1.085, 2.02, -0.42]).box('yellow', [0.04, 0.18, 0.83], [s * 1.085, 2.02, -0.42]);
    [[2.3, 1.1], [2.02, 1.3], [1.74, 0.8]].forEach(([y, w]) => b.box('violet', [0.04, 0.13, w], [s * 1.07, y, -0.98 - w / 2]));
    b.box('black', [0.05, 0.16, 5.2], [s * 1.05, 0.72, 0]);
    b.tube('lampYellow', 0.2, 0.2, 0.08, [s * 0.74, 1.12, nose], [HALF, 0, 0], 16);
    b.box('lampRed', [0.2, 0.4, 0.08], [s * 0.86, 1.25, back]);
    b.rod('black', 0.03, [s * 1.0, 2.0, 1.7], [s * 1.3, 2.1, 1.85]).box('black', [0.2, 0.46, 0.08], [s * 1.34, 2.05, 1.87]);
    for (const z of [-1.7, 1.75]) b.wheel([s * 0.92, 0.42, z], 0.42, 0.3);
  }
  for (let i = 0; i < 4; i++) b.box('black', [0.95, 0.07, 0.06], [0, 0.95 + i * 0.13, nose]);
  b.box('steel', [2.2, 0.2, 0.2], [0, 0.55, nose + 0.05]).box('steel', [2.2, 0.2, 0.2], [0, 0.55, back - 0.05]);
  // A rolling door at the back.
  b.box('paper', [1.6, 2.0, 0.05], [0, 1.85, back]);
  for (let i = 0; i < 6; i++) b.box('steel', [1.66, 0.05, 0.05], [0, 1.05 + i * 0.32, back - 0.02]);
}

function cityBus(b) {
  const length = 9.6, half = length / 2;
  b.profile('navy', [[-half, 0.45], [-half, 2.95], [-half + 0.25, 3.2], [half - 0.35, 3.2], [half - 0.05, 2.9], [half, 1.5], [half, 0.45]], 2.5, [0, 0, 0], { bevel: 0.08 });
  b.sheet('glass', 2.2, [half - 0.045, 2.5], [half - 0.005, 1.35], 0.06);
  b.box('black', [2.3, 0.44, 0.1], [0, 2.82, half - 0.08]);
  // The route sign is a row of blocks, not a word.
  [0.5, 0.18, 0.32, 0.18, 0.42].reduce((x, w) => (b.box('lampOrange', [w, 0.24, 0.06], [x + w / 2, 2.82, half - 0.02]), x + w + 0.1), -1.0);
  for (const s of SIDES) {
    b.box('pink', [0.05, 0.34, length - 0.3], [s * 1.25, 1.05, 0]).box('yellow', [0.05, 0.08, length - 0.3], [s * 1.25, 1.3, 0]);
    for (let i = 0; i < 6; i++) {
      const z = -3.95 + i * 1.32, door = s < 0 && (i === 3);
      if (door) b.box('black', [0.07, 2.2, 1.16], [s * 1.25, 1.62, z]);
      for (const h of door ? SIDES : [0]) b.box(door ? 'lampCyan' : 'lampYellow', [0.09, door ? 1.8 : 0.95, door ? 0.44 : 1.14], [s * 1.25, door ? 1.66 : 2.1, z + h * 0.27]);
    }
    b.box('glass', [0.06, 1.1, 0.75], [s * 1.25, 2.02, 4.05]);
    for (const z of [-2.9, 3.1]) {
      b.tube('black', 0.6, 0.6, 0.1, [s * 1.23, 0.6, z], [0, 0, HALF], 20);
      b.wheel([s * 1.16, 0.5, z], 0.5, 0.36);
    }
    b.tube('lampYellow', 0.17, 0.17, 0.1, [s * 0.92, 0.95, half], [HALF, 0, 0], 16);
    b.box('lampRed', [0.18, 0.5, 0.08], [s * 1.02, 1.3, -half]);
    b.path('black', 0.035, [[s * 1.2, 2.9, half - 0.2], [s * 1.5, 2.85, half + 0.3], [s * 1.5, 2.6, half + 0.35]]);
    b.box('black', [0.26, 0.55, 0.12], [s * 1.5, 2.3, half + 0.35]);
  }
  b.box('steel', [2.6, 0.24, 0.24], [0, 0.55, half]).box('steel', [2.6, 0.24, 0.24], [0, 0.55, -half]);
  b.box('glass', [1.8, 0.8, 0.06], [0, 2.3, -half]);
  for (let i = 0; i < 4; i++) b.box('black', [1.5, 0.08, 0.06], [0, 1.0 + i * 0.16, -half]);
  b.box('steel', [1.7, 0.28, 2.4], [0, 3.3, -2.6]).box('steel', [1.2, 0.18, 1.2], [0, 3.26, 1.4]);
}

function scooter(b) {
  const axle = 0.68, radius = 0.27;
  for (const z of SIDES) b.wheel([0, radius, z * axle], radius, 0.16, 'paper');
  b.profile('teal', [[-1.05, 0.42], [-1.0, 0.7], [-0.72, 0.84], [-0.05, 0.82], [0.0, 0.5], [0.0, 0.28], [-0.32, 0.24], [-0.42, 0.46], [-0.6, 0.6], [-0.85, 0.58]], 0.42, [0, 0, 0], { bevel: 0.06 });
  b.box('teal', [0.42, 0.08, 0.6], [0, 0.28, 0.2]).box('black', [0.34, 0.04, 0.5], [0, 0.33, 0.2]);
  // The leg shield leans back; the front wheel turns under its fender.
  b.profile('teal', [[0.34, 0.24], [0.46, 0.24], [0.62, 0.95], [0.54, 1.1], [0.46, 0.95]], 0.52, [0, 0, 0], { bevel: 0.03 });
  b.profile('teal', arc(0.34, 0.25, 2.7, 9, [axle, radius]).concat(arc(0.29, 2.7, 0.25, 9, [axle, radius])), 0.2);
  b.rod('steel', 0.045, [0, radius, axle], [0, 1.12, 0.5]);
  b.box('paper', [0.12, 0.5, 0.04], [0, 0.66, 0.565], [0.23, 0, 0]);
  b.rod('steel', 0.028, [-0.4, 1.17, 0.42], [0.4, 1.17, 0.42]);
  b.tube('teal', 0.15, 0.12, 0.2, [0, 1.17, 0.52], [HALF, 0, 0], 16).tube('lampYellow', 0.12, 0.12, 0.06, [0, 1.17, 0.63], [HALF, 0, 0], 16);
  for (const s of SIDES) {
    b.rod('black', 0.04, [s * 0.28, 1.17, 0.42], [s * 0.45, 1.17, 0.42]);
    b.rod('steel', 0.014, [s * 0.26, 1.18, 0.42], [s * 0.36, 1.45, 0.4]).tube('black', 0.09, 0.09, 0.03, [s * 0.36, 1.5, 0.4], [HALF, 0, 0], 14);
    b.box('paper', [0.03, 0.09, 0.62], [s * 0.21, 0.68, -0.42]);
  }
  b.profile('black', [[-0.85, 0.82], [-0.82, 0.95], [-0.45, 0.94], [-0.3, 0.9], [0.02, 0.92], [0.04, 0.82]], 0.36, [0, 0, 0], { bevel: 0.03 });
  b.box('pink', [0.46, 0.42, 0.42], [0, 1.15, -0.95]).box('black', [0.48, 0.05, 0.44], [0, 1.24, -0.95]).box('steel', [0.3, 0.05, 0.44], [0, 0.92, -0.95]);
  b.box('lampRed', [0.2, 0.09, 0.05], [0, 0.64, -1.04]);
  b.rod('steel', 0.05, [0.2, 0.26, -0.3], [0.26, 0.3, -1.05]);
  b.rod('black', 0.02, [-0.1, 0.25, -0.1], [-0.24, 0.02, -0.18]);
}

function bicycle(b) {
  const radius = 0.36, rear = -0.54, front = 0.56;
  const crank = [0, 0.3, -0.08], seat = [0, 0.82, -0.26], head = [0, 0.86, 0.36];
  for (const z of [rear, front]) {
    b.ring('black', radius - 0.03, 0.03, [0, radius, z], [0, HALF, 0], 28).tube('steel', 0.035, 0.035, 0.12, [0, radius, z], [0, 0, HALF], 10);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      b.rod('steel', 0.006, [0, radius, z], [0, radius + Math.sin(a) * 0.34, z + Math.cos(a) * 0.34], 4);
    }
    b.profile('yellow', arc(radius + 0.05, 0.35, 2.7, 10, [z, radius]).concat(arc(radius + 0.025, 2.7, 0.35, 10, [z, radius])), 0.08);
  }
  for (const [from, to] of [[crank, seat], [seat, head], [crank, [0, 0.72, 0.4]]]) b.rod('pink', 0.03, from, to);
  for (const s of SIDES) {
    b.rod('pink', 0.016, [s * 0.05, radius, rear], [s * 0.02, 0.3, -0.08]).rod('pink', 0.016, [s * 0.05, radius, rear], [s * 0.02, 0.78, -0.25]);
    b.rod('steel', 0.018, [s * 0.055, radius, front], [s * 0.04, 0.72, 0.43]);
    b.rod('steel', 0.016, [s * 0.09, 0.3, -0.08], [s * 0.09, 0.3 - s * 0.14, 0.02]).box('black', [0.1, 0.025, 0.07], [s * 0.15, 0.3 - s * 0.14, 0.02]);
    b.path('steel', 0.016, [[0, 1.05, 0.34], [s * 0.18, 1.12, 0.36], [s * 0.3, 1.1, 0.2]]).rod('black', 0.024, [s * 0.3, 1.1, 0.22], [s * 0.31, 1.09, 0.08]);
  }
  b.rod('pink', 0.032, [0, 0.7, 0.42], [0, 0.9, 0.35]).rod('steel', 0.02, [0, 0.88, 0.35], [0, 1.05, 0.3]);
  b.tube('steel', 0.1, 0.1, 0.02, [0.05, 0.3, -0.08], [0, 0, HALF], 16);
  b.rod('steel', 0.02, seat, [0, 0.95, -0.3]);
  b.hull('black', [[-0.1, 0.95, -0.44], [0.1, 0.95, -0.44], [-0.09, 1.01, -0.44], [0.09, 1.01, -0.44], [-0.02, 0.95, -0.12], [0.02, 0.95, -0.12], [0, 1.0, -0.12]]);
  // A basket full of something orange.
  const basket = [0, 0.93, 0.62];
  for (const [w, y] of [[0.3, 0.8], [0.34, 0.92], [0.38, 1.04]]) {
    for (const s of SIDES) b.box('wood', [w, 0.03, 0.02], [0, y, basket[2] + s * 0.14]).box('wood', [0.02, 0.03, 0.28], [s * w / 2, y, basket[2]]);
  }
  for (const x of [-1, -0.33, 0.33, 1]) for (const s of SIDES) b.rod('wood', 0.008, [x * 0.15, 0.79, 0.62 + s * 0.14], [x * 0.19, 1.05, 0.62 + s * 0.14], 4);
  b.box('wood', [0.3, 0.02, 0.28], [0, 0.79, 0.62]);
  for (const [x, z] of [[-0.09, 0.57], [0.08, 0.6], [0, 0.69]]) b.ball('orange', 0.085, [x, 0.98, z], 12);
  b.ball('lampYellow', 0.045, [0, 0.74, 0.52], 10);
  b.rod('steel', 0.012, [0.05, 0.3, -0.2], [0.2, 0.01, -0.28]);
}

export const VEHICLES = {
  taxi, 'subway-car': subwayCar, 'delivery-van': deliveryVan, 'city-bus': cityBus, scooter, bicycle,
};
