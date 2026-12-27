// City kit: everything on wheels. The bicycle is built here, each larger vehicle in a file of its own.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc } from './builder.js';
import { cityBus } from './props-bus.js';
import { scooter } from './props-scooter.js';
import { subwayCar } from './props-subway.js';
import { taxi } from './props-taxi.js';
import { deliveryVan } from './props-van.js';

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
