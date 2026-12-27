// City kit: one or two pieces each from other worlds. Every world has its own way of drawing, all of them our own.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc, hanging, star } from './builder.js';

const FULL_TURN = Math.PI * 2;

// --- The wash world: pale paint that runs, pools and misses its outline. ---

function washTree(b) {
  const trunk = [[0, 0.05, 0], [0.18, 1.1, 0], [-0.08, 2.1, 0.05], [0.25, 3.2, 0]];
  trunk.slice(1).forEach((to, i) => b.rod('violet', 0.24 - i * 0.05, trunk[i], to, 9).ball('violet', 0.23 - i * 0.045, to, 10));
  for (const [x, y, z] of [[-1.3, 3.9, 0.2], [1.5, 4.0, 0.1], [0.3, 4.8, -0.6], [0.1, 3.9, 1.0]]) b.rod('violet', 0.08, [0.05, 2.5, 0], [x, y, z], 7);
  const crowns = [['blush', 1.35, -1.35, 4.2, 0.1, 1], ['lilac', 1.25, 1.45, 4.3, -0.2, 4], ['blush', 1.4, 0.35, 5.4, -0.2, 6], ['sky', 0.85, -0.75, 5.5, 0.65, 9],
    ['pink', 0.8, 0.75, 4.35, 0.95, 12], ['paper', 0.55, -1.5, 4.75, 1.05, 3], ['lilac', 1.0, -0.2, 4.4, -1.1, 8]];
  for (const [ink, r, x, y, z, seed] of crowns) b.blob(ink, r, [x, y, z], { seed, rough: 0.17, stretch: [1.1, 0.8, 1] });
  // Paint runs from the crown and pools on the ground.
  for (const [ink, x, z, from, to] of [['blush', -1.75, 0.5, 3.5, 2.3], ['blush', -1.2, 0.8, 3.4, 2.7], ['lilac', 1.8, 0.3, 3.7, 2.2], ['pink', 0.9, 1.1, 3.9, 2.9], ['lilac', 1.3, -0.5, 3.6, 2.8], ['sky', -0.6, 1.2, 5.1, 4.6]]) {
    b.tube(ink, 0.055, 0.03, from - to, [x, (from + to) / 2, z], [0, 0, 0], 7).ball(ink, 0.09, [x, to, z], 9);
  }
  b.blob('mint', 1.5, [0.1, 0.04, 0.1], { seed: 3, rough: 0.2, stretch: [1.2, 0.03, 0.9] });
  b.blob('sky', 0.6, [-1.3, 0.05, 0.7], { seed: 7, rough: 0.25, stretch: [1.2, 0.06, 0.8], detail: 2 });
  for (let i = 0; i < 9; i++) b.blob('pink', 0.09, [Math.sin(i * 2.4) * (0.7 + i * 0.13), 0.1, Math.cos(i * 2.4) * (0.6 + i * 0.1)], { seed: i, stretch: [1.3, 0.35, 1], detail: 1 });
}

function washRowHouse(b) {
  // No line is quite upright, and the colour lies beside the drawing.
  const wall = [[-2.3, 0], [-2.45, 7.2], [2.55, 7.35], [2.35, 0]];
  b.slab('paper', wall, 4.6);
  b.slab('mint', [[-2.0, 0.5], [-2.75, 3.1], [-2.5, 5.4], [-2.1, 6.9], [0.4, 6.5], [2.15, 7.0], [2.3, 4.6], [1.8, 3.4], [2.2, 1.2], [1.2, 0.3], [-0.6, 0.7]], 0.12, [0, 0, 2.32]);
  b.slab('sky', [[-2.1, 0.6], [-2.6, 2.8], [-1.7, 4.2], [-2.3, 6.4], [-0.3, 6.9], [2.2, 6.3], [2.6, 4.4], [1.9, 2.4], [2.2, 0.9], [0.4, 0.3]], 0.12, [0, 0, -2.32]);
  for (const [x, y, tilt] of [[-1.0, 5.1, 0.04], [1.1, 5.0, -0.05], [-1.0, 2.2, -0.03]]) {
    b.box('violet', [1.25, 1.6, 0.16], [x, y, -2.36], [0, 0, tilt]).box('lampYellow', [1.0, 1.35, 0.16], [x, y, -2.4], [0, 0, tilt]).box('violet', [0.08, 1.45, 0.16], [x, y, -2.43], [0, 0, tilt]);
  }
  b.box('violet', [1.2, 2.5, 0.16], [1.1, 1.3, -2.36]).box('pink', [0.95, 2.25, 0.16], [1.1, 1.28, -2.41]).box('lilac', [1.6, 0.2, 0.8], [1.1, 0.1, -2.7]);
  b.profile('blush', [[-2.7, 7.0], [2.75, 7.0], [0.15, 9.5]], 5.5, [0.05, 0, 0]);
  b.profile('lilac', [[0.1, 9.1], [2.85, 6.75], [2.95, 6.9], [0.2, 9.68]], 4.4, [-0.3, 0, 0.05]);
  [[-2.2, 0.7], [-1.6, 0.4], [-0.5, 0.9], [0.4, 0.35], [1.3, 0.75], [2.3, 0.5]].forEach(([x, drop], i) => {
    const ink = i % 2 ? 'blush' : 'lilac';
    b.tube(ink, 0.13, 0.07, drop, [x, 6.95 - drop / 2, 2.75], [0, 0, 0], 8).ball(ink, 0.12, [x, 6.95 - drop, 2.75], 9);
  });
  const windows = [[-1.15, 5.2, 0.05, 'lampYellow'], [1.15, 5.3, -0.04, 'sky'], [1.2, 2.3, 0.05, 'lampYellow']];
  for (const [x, y, tilt, pane] of windows) {
    b.box('violet', [1.25, 1.75, 0.16], [x, y, 2.36], [0, 0, tilt]).box(pane, [1.0, 1.5, 0.16], [x + 0.05, y - 0.03, 2.4], [0, 0, tilt - 0.03]);
    b.box('violet', [0.07, 1.6, 0.16], [x, y, 2.43], [0, 0, tilt]).box('violet', [1.1, 0.07, 0.16], [x, y + 0.1, 2.43], [0, 0, tilt]);
    b.box('paper', [1.6, 0.16, 0.4], [x, y - 1.0, 2.5], [0, 0, tilt]);
    for (let i = 0; i < 3; i++) b.blob(i % 2 ? 'pink' : 'blush', 0.22, [x - 0.5 + i * 0.48, y - 0.78, 2.62], { seed: i + x, detail: 1 });
  }
  const arch = (w, h) => [[-w, 0.5], [-w, h], ...arc(w, Math.PI, 0, 10, [0, h]).slice(1), [w, 0.5]];
  b.slab('violet', arch(0.72, 2.2), 0.18, [-1.1, 0, 2.36]).slab('pink', arch(0.56, 2.15), 0.18, [-1.06, 0.02, 2.41]).ball('yellow', 0.07, [-0.72, 1.5, 2.54], 8);
  b.box('lilac', [1.9, 0.25, 0.9], [-1.1, 0.375, 2.7]).box('paper', [2.2, 0.25, 1.5], [-1.1, 0.125, 2.95]);
  b.slab('lilac', [[-0.35, 8.2], [-0.45, 10.4], [0.45, 10.5], [0.35, 8.2]], 0.7, [1.3, 0, -0.7]).box('violet', [1.05, 0.16, 0.9], [1.3, 10.5, -0.7], [0, 0, 0.08]);
  b.blob('sky', 0.42, [1.5, 11.1, -0.7], { seed: 2, detail: 2 }).blob('sky', 0.6, [1.95, 11.8, -0.7], { seed: 5, detail: 2 });
  b.blob('sky', 1.9, [0.6, 0.02, 2.2], { seed: 6, rough: 0.2, stretch: [1.25, 0.02, 0.6] });
}

// --- The stacked city: no gap left empty, every storey by another hand. ---

function stackedBlock(b) {
  const storeys = [
    { ink: 'brick', w: 6.0, x: 0, trim: 'yellow', awn: 'teal' }, { ink: 'teal', w: 6.6, x: 0.3, trim: 'pink', awn: 'yellow' }, { ink: 'orange', w: 5.6, x: -0.5, trim: 'violet', awn: 'pink' },
    { ink: 'violet', w: 6.4, x: 0.4, trim: 'yellow', awn: 'green' }, { ink: 'pink', w: 4.8, x: -0.4, trim: 'teal', awn: 'yellow' },
  ];
  const scallop = (w, low, high) => [[-w, low], [-w, high], [-w * 0.7, high + 0.12], [-w * 0.62, high + 0.32], [-w * 0.3, high + 0.4], [0, high + 0.72], [w * 0.3, high + 0.4], [w * 0.62, high + 0.32], [w * 0.7, high + 0.12], [w, high], [w, low]];
  storeys.forEach(({ ink, w, x, trim, awn }, floor) => {
    const y = floor * 4, front = 2.4 + (floor % 2) * 0.35;
    b.box(ink, [w, 4, 4.4 + (floor % 2) * 0.7], [x, y + 2, 0]).box(trim, [w + 0.4, 0.22, 5.0 + (floor % 2) * 0.7], [x, y + 3.95, 0]);
    const bays = w > 5 ? 3 : 2, z = floor % 2 ? 2.55 : 2.2;
    for (let i = 0; i < bays; i++) {
      const bx = x + (i - (bays - 1) / 2) * (w / bays);
      b.slab(trim, scallop(0.68, y + 0.4, y + 2.35), 0.2, [bx, 0, z + 0.02]);
      b.slab((i + floor) % 2 ? 'lampOrange' : 'glass', scallop(0.5, y + 0.5, y + 2.25), 0.2, [bx, 0, z + 0.06]);
      if (floor === 0) continue;
      if ((i + floor) % 3 === 0) { // a cooler in the window instead of a balcony
        b.box('steel', [0.9, 0.7, 0.6], [bx, y + 0.95, z + 0.35]).tube('black', 0.24, 0.24, 0.06, [bx, y + 0.95, z + 0.67], [HALF, 0, 0], 12);
        continue;
      }
      b.box(trim, [1.8, 0.16, 1.2], [bx, y + 0.3, z + 0.6]).box('black', [1.8, 0.08, 0.08], [bx, y + 1.3, z + 1.14]);
      for (let bar = 0; bar < 6; bar++) b.box('black', [0.05, 1.0, 0.05], [bx - 0.82 + bar * 0.328, y + 0.85, z + 1.14]);
      for (const s of SIDES) b.box('black', [0.05, 0.07, 1.1], [bx + s * 0.84, y + 1.3, z + 0.56]);
      if ((i * 2 + floor) % 3 === 1) b.sheet(awn, 1.9, [z, y + 3.55], [z + 1.3, y + 3.05], 0.08, bx);
      else ['paper', 'yellow', 'pink'].forEach((cloth, j) => b.box(cloth === ink ? 'mint' : cloth, [0.42, 0.62 + j * 0.1, 0.04], [bx - 0.52 + j * 0.52, y + 1.05 - j * 0.05, z + 1.2]));
    }
    for (const s of SIDES) b.box('glass', [0.1, 1.5, 1.1], [x + s * w / 2, y + 2, 0.7]).box(trim, [0.6, 0.1, 1.5], [x + s * (w / 2 + 0.2), y + 2.95, 0.7]);
    for (const s of SIDES) b.box(trim, [1.35, 1.85, 0.1], [x + s, y + 2, -z]).box((floor + s) % 4 === 2 ? 'lampOrange' : 'glass', [1.05, 1.5, 0.1], [x + s, y + 2, -z - 0.03]);
    if (floor % 2) b.box('steel', [0.9, 0.7, 0.6], [x - 1, y + 0.6, -z - 0.3]);
    b.rod('steel', 0.07, [x, y, -z - 0.08], [x, y + 4, -z - 0.08], 6);
  });
  // Signs hang out over the street; their marks are shapes, not letters.
  for (const [y, ink, lamp, side] of [[5.4, 'navy', 'lampPink', 1], [10.2, 'plum', 'lampCyan', -1], [13.4, 'navy', 'lampYellow', 1]]) {
    const x = side * 3.95;
    b.box(ink, [0.95, 2.7, 0.24], [x, y + 1, 1.6]).box(ink, [0.7, 0.12, 0.12], [side * 3.4, y + 1.7, 1.6]);
    for (const face of SIDES) {
      b.slab(lamp, star(0.32, 0.17, 8), 0.05, [x, y + 1.85, 1.6 + face * 0.13]);
      for (let i = 0; i < 3; i++) b.box(i % 2 ? 'paper' : lamp, [0.6, 0.16, 0.05], [x, y + 1.2 - i * 0.42, 1.6 + face * 0.13], [0, 0, i % 2 ? 0.3 : -0.3]);
    }
  }
  b.tube('black', 0.75, 0.68, 1.5, [-1.4, 20.8, -0.6], [0, 0, 0], 16).tube('black', 0.3, 0.6, 0.25, [-1.4, 21.65, -0.6], [0, 0, 0], 16);
  b.box('mint', [1.6, 1.7, 1.6], [0.9, 20.9, -0.4]).slab('yellow', arc(0.95, 0, Math.PI, 10, [0, 0], 0.8), 1.8, [0.9, 21.75, -0.4]);
  b.turned('steel', [[0, 0], [0.5, 0.2], [0.62, 0.4], [0.5, 0.32], [0, 0.12]], [-0.2, 20.6, 1.6], [1.0, 0.4, 0], 14).rod('steel', 0.05, [-0.2, 20, 1.5], [-0.2, 20.65, 1.6]);
  const cables = [[[3.3, 7.2, 2.9], [-3.1, 11.4, 2.6], 1.0], [[-3.0, 7.0, 2.9], [3.3, 15.2, 2.9], 0.9], [[-3.0, 11.2, 2.7], [1.9, 19.2, 2.4], 0.7], [[3.5, 15.4, 2.6], [-2.6, 18.9, 2.3], 0.9], [[-2.8, 3.4, 2.4], [3.5, 6.4, 2.9], 0.7]];
  for (const [from, to, sag] of cables) b.path('black', 0.045, hanging(from.with(2, from[2] + 1.0), to.with(2, to[2] + 1.0), sag, 9), 4);
  hanging([-3.0, 7.0, 3.9], [3.3, 15.2, 3.9], 0.9, 9).slice(1, -1).forEach((at, i) => b.ball(i % 2 ? 'lampPink' : 'lampYellow', 0.13, [at[0], at[1] - 0.16, at[2]], 8));
}

function autoRickshaw(b) {
  b.profile('teal', [[-1.35, 0.3], [-1.4, 0.95], [-0.35, 0.98], [-0.25, 0.46], [0.55, 0.46], [0.72, 1.0], [0.95, 1.05], [1.3, 0.75], [1.35, 0.45], [1.0, 0.3]], 1.3, [0, 0, 0], { bevel: 0.05 });
  // A soft hood in one bold arch.
  const hood = [[-1.42, 0.95], [-1.46, 1.6], [-1.2, 1.88], [-0.4, 1.98], [0.6, 1.9], [0.86, 1.78], [0.8, 1.7], [-0.3, 1.8], [-1.1, 1.72], [-1.3, 1.5], [-1.28, 0.95]];
  b.profile('pink', hood, 1.42, [0, 0, 0], { bevel: 0.03 });
  for (const s of SIDES) {
    b.profile('pink', [[-1.35, 0.95], [-1.38, 1.6], [-1.1, 1.82], [-0.75, 1.86], [-0.85, 0.95]], 0.06, [s * 0.66, 0, 0]);
    b.rod('black', 0.03, [s * 0.6, 1.02, 0.85], [s * 0.62, 1.78, 0.72]).rod('black', 0.03, [s * 0.64, 0.9, -0.3], [s * 0.66, 1.85, -0.36]);
    b.box('yellow', [0.05, 0.14, 1.0], [s * 0.66, 0.78, -0.85]);
    for (let i = 0; i < 4; i++) b.slab('paper', star(0.08, 0.035, 4), 0.03, [s * 0.69, 0.6, -1.2 + i * 0.23], [0, HALF, 0]);
    b.wheel([s * 0.58, 0.24, -0.92], 0.24, 0.16, 'yellow');
    b.rod('black', 0.015, [s * 0.55, 1.25, 0.86], [s * 0.82, 1.35, 0.95]).tube('yellow', 0.09, 0.09, 0.03, [s * 0.84, 1.38, 0.95], [HALF, 0, 0], 12);
    b.box('lampRed', [0.14, 0.14, 0.05], [s * 0.5, 0.75, -1.4]);
  }
  b.sheet('sky', 1.14, [0.75, 1.72], [0.96, 1.05], 0.04);
  b.box('black', [1.2, 0.06, 0.07], [0, 1.72, 0.79]);
  b.wheel([0, 0.24, 1.05], 0.24, 0.14, 'yellow');
  b.profile('yellow', arc(0.33, 0.1, 2.9, 10, [1.05, 0.24]).concat(arc(0.27, 2.9, 0.1, 10, [1.05, 0.24])), 0.24);
  b.tube('yellow', 0.18, 0.14, 0.14, [0, 0.9, 1.2], [HALF, 0, 0], 18).tube('lampYellow', 0.14, 0.14, 0.08, [0, 0.9, 1.27], [HALF, 0, 0], 18);
  b.box('violet', [1.1, 0.16, 0.5], [0, 1.0, -0.75]).box('violet', [1.1, 0.5, 0.14], [0, 1.25, -1.08], [-0.15, 0, 0]).box('violet', [0.5, 0.12, 0.35], [0, 0.86, 0.1]).box('black', [0.4, 0.45, 0.25], [0, 0.62, 0.1]);
  b.rod('black', 0.025, [0, 0.9, 0.8], [0, 1.15, 0.55]).rod('black', 0.03, [-0.34, 1.16, 0.55], [0.34, 1.16, 0.55]);
  // Tassels on the hood's edge.
  for (let i = 0; i < 9; i++) b.tube(i % 2 ? 'orange' : 'yellow', 0.012, 0.035, 0.12, [-0.56 + i * 0.14, 1.65, 0.86], [0, 0, 0], 6);
  b.box('steel', [0.9, 0.07, 0.07], [0, 0.42, 1.38]);
}

// --- The clean future: smooth, white, and lit from inside. ---

function futureTower(b) {
  // A vase with a waist, held by three blades. Light sits in the seams.
  b.turned('paper', [[0, 0], [3.4, 0], [3.5, 0.8], [2.9, 3], [2.2, 7], [1.95, 11], [2.2, 14], [2.9, 16.4], [3.1, 17.4], [2.7, 18.4], [1.5, 19], [0, 19.1]], [0, 0, 0], [0, 0, 0], 32);
  const radiusAt = y => [[0.8, 3.5], [3, 2.9], [7, 2.2], [11, 1.95], [14, 2.2], [16.4, 2.9]].reduce((r, [h, v], i, all) => (y >= h && i < all.length - 1 ? v + (all[i + 1][1] - v) * (y - h) / (all[i + 1][0] - h) : r), 3.5);
  for (const y of [3, 5, 7, 9, 11, 12.5, 14]) b.tube(y % 4 === 1 ? 'lampCyan' : 'teal', radiusAt(y) + 0.09, radiusAt(y) + 0.09, y % 4 === 1 ? 0.22 : 0.6, [0, y, 0], [0, 0, 0], 32);
  b.tube('glass', 3.18, 3.18, 0.9, [0, 17.2, 0], [0, 0, 0], 32).tube('lampCyan', 3.24, 3.24, 0.14, [0, 17.2, 0], [0, 0, 0], 32);
  for (let i = 0; i < 3; i++) {
    const a = (i + 0.5) / 3 * FULL_TURN; // the front stays free for the door
    // Blades: each stands out from the wall and ends in a hook above the roof.
    b.slab('steel', [[3.2, 0], [4.9, 0], [3.6, 6], [3.2, 11], [3.9, 16], [4.4, 19.5], [3.7, 23], [3.6, 19.5], [3.0, 16], [1.9, 11], [2.1, 7]], 0.34, [0, 0, 0], [0, a - HALF, 0], { bevel: 0.05 });
    b.slab('orange', [[4.1, 1.2], [4.68, 1.2], [3.94, 4.6], [3.7, 4.6]], 0.42, [0, 0, 0], [0, a - HALF, 0]);
    // Landing pads between the blades.
    const c = a + Math.PI / 3, y = 8 + i * 2.6, px = Math.sin(c) * 4.1, pz = Math.cos(c) * 4.1;
    b.turned('paper', [[0, -0.7], [0.4, -0.55], [1.5, -0.1], [1.5, 0.1], [0, 0.1]], [px, y, pz], [0, 0, 0], 20).ring('lampCyan', 1.2, 0.05, [px, y + 0.12, pz], [HALF, 0, 0], 20, 6);
    b.rod('steel', 0.22, [Math.sin(c) * 1.6, y - 0.3, Math.cos(c) * 1.6], [px * 0.85, y - 0.25, pz * 0.85], 10);
  }
  const door = [[-0.8, 0], [-0.8, 1.6], ...arc(0.8, Math.PI, 0, 10, [0, 1.6]).slice(1), [0.8, 0]];
  b.slab('orange', door.map(([x, y]) => [x * 1.25, y * 1.13]), 0.9, [0, 0, 3.15]).slab('lampCyan', door, 0.9, [0, 0, 3.2]);
  b.tube('steel', 0.06, 0.2, 5, [0, 21.5, 0], [0, 0, 0], 10).ball('lampOrange', 0.26, [0, 24.1, 0], 12);
}

function hoverCar(b) {
  // Rests on three landing feet; the four lift rings hang free of the ground.
  b.hull('paper', [[-0.5, 0.55, 2.4], [0.5, 0.55, 2.4], [-0.45, 0.68, 2.4], [0.45, 0.68, 2.4], [-0.95, 0.45, 0.6], [0.95, 0.45, 0.6], [-1.0, 0.95, 0.3], [1.0, 0.95, 0.3],
    [-0.9, 1.08, -1.6], [0.9, 1.08, -1.6], [-0.7, 0.95, -2.2], [0.7, 0.95, -2.2], [-0.8, 0.5, -1.9], [0.8, 0.5, -1.9]]);
  b.hull('glass', [[-0.62, 0.92, 1.05], [0.62, 0.92, 1.05], [-0.78, 1.0, -0.2], [0.78, 1.0, -0.2], [-0.45, 1.5, 0.05], [0.45, 1.5, 0.05], [-0.42, 1.52, -0.75], [0.42, 1.52, -0.75], [-0.65, 1.05, -1.5], [0.65, 1.05, -1.5], [-0.6, 0.8, 0.9], [0.6, 0.8, 0.9]]);
  b.hull('orange', [[-0.1, 1.45, 0.1], [0.1, 1.45, 0.1], [-0.12, 1.56, -0.7], [0.12, 1.56, -0.7], [-0.14, 1.12, -1.9], [0.14, 1.12, -1.9], [0, 1.0, -1.9], [0, 1.2, 0]]);
  b.box('lampCyan', [0.86, 0.06, 0.08], [0, 0.62, 2.39]);
  for (const s of SIDES) {
    b.hull('orange', [[s * 0.55, 1.0, -1.3], [s * 0.72, 1.0, -1.3], [s * 0.55, 1.0, -2.1], [s * 0.7, 1.0, -2.1], [s * 0.95, 1.75, -2.35], [s * 1.0, 1.75, -2.35], [s * 0.95, 1.72, -2.0]]);
    b.box('lampRed', [0.4, 0.1, 0.06], [s * 0.4, 0.8, -2.12]);
    for (const z of [1.15, -1.25]) {
      b.rod('steel', 0.09, [s * 0.7, 0.68, z], [s * 1.2, 0.6, z], 10);
      b.ring('steel', 0.46, 0.13, [s * 1.42, 0.58, z], [HALF, 0, 0], 28, 10).ring('lampCyan', 0.33, 0.05, [s * 1.42, 0.5, z], [HALF, 0, 0], 24, 6);
      for (let i = 0; i < 3; i++) b.box('teal', [0.72, 0.03, 0.1], [s * 1.42, 0.6, z], [0, i * Math.PI / 3, 0]);
    }
  }
  for (const [x, z] of [[0, 1.5], [-0.6, -1.4], [0.6, -1.4]]) b.rod('steel', 0.04, [x, 0.62, z], [x, 0.05, z]).tube('black', 0.13, 0.17, 0.06, [x, 0.03, z], [0, 0, 0], 12);
}

// --- The loud world: tape, posters and torn edges. ---

function punkStage(b) {
  b.box('black', [9, 0.9, 5], [0, 0.45, 0]);
  for (let i = 0; i < 9; i++) b.box(i % 2 ? 'plum' : 'violet', [0.98, 0.06, 5.1], [-4 + i, 0.92, 0]);
  // The skirt is papered over with torn posters.
  const torn = (w, h, seed) => Array.from({ length: 14 }, (_, i) => {
    const t = i / 14 * 4, side = Math.floor(t), f = t - side, wobble = Math.sin(seed + i * 5.3) * 0.05;
    return [[-w + 2 * w * f, -h + wobble], [w + wobble, -h + 2 * h * f], [w - 2 * w * f, h + wobble], [-w + wobble, h - 2 * h * f]][side];
  });
  ['pink', 'yellow', 'paper', 'teal', 'orange', 'paper', 'pink'].forEach((ink, i) => b.slab(ink, torn(0.55, 0.33, i), 0.04, [-3.75 + i * 1.24, 0.45, 2.52 + (i % 2) * 0.02], [0, 0, Math.sin(i * 3) * 0.13]));
  for (let i = 0; i < 7; i++) b.box('black', [0.6, 0.1, 0.03], [-3.75 + i * 1.24, 0.5 + (i % 3) * 0.05, 2.57], [0, 0, (i % 2 ? 1 : -1) * 0.4]);
  const amp = (x, y, z, w, h, lean) => {
    b.box('black', [w, h, 0.8], [x, y + h / 2, z], [0, lean, 0]);
    const put = (px, py, out) => [x + px * Math.cos(lean) + (0.4 + out) * Math.sin(lean), y + py, z - px * Math.sin(lean) + (0.4 + out) * Math.cos(lean)];
    b.box('steel', [w * 0.9, 0.18, 0.05], put(0, h - 0.16, 0.01), [0, lean, 0]);
    const rows = Math.max(1, Math.round((h - 0.3) / (w / 2)));
    for (let row = 0; row < rows; row++) for (const s of SIDES) {
      const py = (row + 0.5) * (h - 0.3) / rows + 0.02, r = w * 0.205;
      b.tube(row % 2 ? 'pink' : 'yellow', r, r, 0.06, put(s * w * 0.235, py, 0.01), [HALF, 0, -lean].map((v, i) => (i === 2 ? v : v)), 16);
      b.tube('plum', r * 0.78, r * 0.78, 0.06, put(s * w * 0.235, py, 0.025), [HALF, 0, -lean], 14).ball('steel', r * 0.3, put(s * w * 0.235, py, 0.05), 8);
    }
  };
  for (const s of SIDES) {
    amp(s * 3.3, 0.95, -0.9, 1.7, 1.75, -s * 0.12);
    amp(s * 3.3, 2.7, -0.95, 1.6, 1.0, -s * 0.2);
    amp(s * 3.25, 3.7, -0.9, 1.3, 0.75, -s * 0.05);
    b.rod('steel', 0.08, [s * 4.35, 0.9, -2.2], [s * 4.35, 6.2, -2.2]);
    b.rod('steel', 0.03, [s * 0.9, 0.95, 1.7], [s * 0.9, 0.98, 1.7]);
  }
  for (const y of [5.9, 6.2]) b.rod('steel', 0.05, [-4.5, y, -2.2], [4.5, y, -2.2]);
  for (let i = 0; i < 12; i++) b.rod('steel', 0.025, [-4.5 + i * 0.75, i % 2 ? 6.2 : 5.9, -2.2], [-3.75 + i * 0.75, i % 2 ? 5.9 : 6.2, -2.2], 5);
  ['lampPink', 'lampYellow', 'lampCyan', 'lampYellow', 'lampPink'].forEach((ink, i) => b.tube('black', 0.14, 0.24, 0.42, [-3.4 + i * 1.7, 5.6, -2.0], [-0.6, 0, 0], 12).tube(ink, 0.19, 0.19, 0.06, [-3.4 + i * 1.7, 5.4, -1.87], [-0.6, 0, 0], 12));
  // The banner: a howling mouth cut from paper.
  b.slab('yellow', torn(2.0, 1.3, 2).map(([x, y]) => [x * 1.0, y]), 0.06, [0, 4.35, -2.3], [0, 0, 0.05]);
  b.slab('black', arc(1.25, 0, FULL_TURN, 18, [0, 0], 0.85).slice(0, -1), 0.06, [0, 4.35, -2.26]);
  b.slab('pink', arc(0.85, 0, Math.PI, 10, [0, -0.62], 0.5), 0.06, [0, 4.35, -2.24]);
  for (let i = 0; i < 5; i++) b.slab('paper', [[-0.15, 0.1], [0.15, 0.1], [0.02, -0.34]], 0.06, [-0.68 + i * 0.34, 4.95 - Math.abs(i - 2) * 0.08, -2.23]);
  // Drums, a microphone and a bass left leaning.
  b.tube('pink', 0.55, 0.55, 0.5, [0, 1.52, -0.9], [HALF, 0, 0], 22).tube('paper', 0.48, 0.48, 0.54, [0, 1.52, -0.9], [HALF, 0, 0], 22).slab('black', star(0.36, 0.13, 7), 0.03, [0, 1.52, -0.62]);
  for (const s of SIDES) {
    b.tube('pink', 0.27, 0.27, 0.26, [s * 0.36, 2.22, -0.95], [0.25, 0, 0], 16).tube('paper', 0.24, 0.24, 0.29, [s * 0.36, 2.22, -0.95], [0.25, 0, 0], 16);
    b.rod('steel', 0.02, [s * 1.0, 0.95, -0.9], [s * 0.95, 2.6, -0.9]).turned('brass', [[0, 0], [0.42, 0], [0.42, 0.02], [0.08, 0.07], [0, 0.07]], [s * 0.95, 2.6, -0.9], [0.2, 0, s * 0.2], 18);
  }
  b.tube('black', 0.24, 0.26, 0.05, [0.2, 0.975, 1.5]).rod('steel', 0.025, [0.2, 0.97, 1.5], [0.2, 2.3, 1.5]).rod('steel', 0.02, [0.2, 2.25, 1.5], [-0.1, 2.5, 1.75]).ball('lampPink', 0.09, [-0.12, 2.52, 1.77], 10);
  b.hull('orange', [[1.4, 0.95, 0.85], [1.95, 1.0, 0.8], [1.3, 1.45, 0.6], [2.0, 1.35, 0.6], [1.62, 1.6, 0.5], [1.4, 0.95, 0.72], [1.95, 1.0, 0.67], [1.3, 1.45, 0.47], [2.0, 1.35, 0.47], [1.62, 1.6, 0.37]]);
  b.rod('wood', 0.045, [1.64, 1.4, 0.55], [1.7, 2.7, 0.0]).box('orange', [0.14, 0.24, 0.07], [1.71, 2.78, -0.03], [-0.4, 0, -0.1]);
}

// --- The workshop world: wood, rope and linen, drawn like a plan. ---

function windSkiff(b) {
  // A rowing boat for the sky: a ribbed hull, four linen sails on bent spars, and a hand crank.
  const rib = (z, w, low, high) => [[-w, high, z], [w, high, z], [-w * 0.6, low, z], [w * 0.6, low, z]];
  const ribs = [rib(-2.0, 0.12, 1.35, 1.6), rib(-1.0, 0.5, 0.85, 1.42), rib(0.3, 0.62, 0.72, 1.35), rib(1.5, 0.42, 0.9, 1.5), rib(2.4, 0.06, 1.6, 1.95)];
  for (let i = 1; i < ribs.length; i++) b.hull('wood', [...ribs[i - 1], ...ribs[i]]);
  for (const s of SIDES) b.path('brass', 0.045, ribs.map(points => [s * (Math.abs(points[0][0]) + 0.03), points[0][1] + 0.03, points[0][2]]));
  b.path('brass', 0.05, ribs.map(points => [0, points[2][1] - 0.02, points[2][2]]));
  b.path('wood', 0.08, [[0, 1.75, 2.35], [0, 2.1, 2.62], [0, 2.4, 2.6], [0, 2.5, 2.4], [0, 2.38, 2.28]], 8);
  for (const s of SIDES) {
    // Each sail is linen between five spars, scalloped like a leaf.
    const shoulder = [s * 0.35, 2.0, 0.35];
    const tips = [[4.7, 4.3, 1.1], [5.3, 3.3, 0.2], [4.6, 2.35, -0.7], [3.3, 1.65, -1.4], [1.7, 1.45, -1.7]].map(([x, y, z]) => [s * x, y, z]);
    const thick = ([x, y, z]) => [[x, y, z], [x, y - 0.04, z]];
    tips.forEach((tip, i) => {
      const middle = tip.map((v, axis) => (v + shoulder[axis]) / 2 + (axis === 1 ? 0.28 : 0));
      b.path('wood', i ? 0.045 : 0.075, [shoulder, middle, tip], 6).ball('brass', 0.08, tip, 8);
      if (!i) return;
      const before = tips[i - 1], beforeMiddle = before.map((v, axis) => (v + shoulder[axis]) / 2 + (axis === 1 ? 0.28 : 0));
      const notch = tip.map((v, axis) => ((v + before[axis]) / 2) * 0.88 + shoulder[axis] * 0.12);
      const cloth = i % 2 ? 'parchment' : 'paper';
      b.hull(cloth, [shoulder, beforeMiddle, middle].flatMap(thick)).hull(cloth, [beforeMiddle, before, notch].flatMap(thick));
      b.hull(cloth, [beforeMiddle, notch, middle].flatMap(thick)).hull(cloth, [middle, notch, tip].flatMap(thick));
    });
    b.rod('black', 0.02, [0, 3.1, 0.3], [s * 2.5, 3.42, 0.72], 4).rod('black', 0.02, [0, 3.1, 0.3], [s * 2.8, 2.92, 0.27], 4).rod('black', 0.02, [s * 0.5, 1.3, 0.3], [s * 2.5, 2.4, -0.2], 4);
    b.path('wood', 0.06, [[s * 0.55, 1.35, 0.35], [s * 0.35, 2.0, 0.35], [0, 3.1, 0.3]], 7);
    // Skids like a sledge.
    b.path('wood', 0.055, [[s * 0.75, 0.05, -1.5], [s * 0.75, 0.05, 1.3], [s * 0.72, 0.2, 1.75], [s * 0.65, 0.5, 1.95]], 7);
    for (const z of [-0.9, 0.9]) b.rod('wood', 0.05, [s * 0.75, 0.05, z], [s * 0.4, 0.95, z], 7);
    b.hull('parchment', [[0, 1.5, -1.8], [0, 1.46, -1.8], [s * 1.2, 1.95, -3.3], [s * 1.2, 1.91, -3.3], [s * 0.25, 1.75, -3.0], [s * 0.25, 1.71, -3.0]]).rod('wood', 0.04, [0, 1.5, -1.8], [s * 1.2, 1.95, -3.3], 6);
  }
  b.hull('rust', [[-0.03, 1.5, -1.8], [0.03, 1.5, -1.8], [-0.03, 2.75, -3.2], [0.03, 2.75, -3.2], [-0.03, 1.8, -3.0], [0.03, 1.8, -3.0]]);
  b.ring('brass', 0.3, 0.035, [0, 1.75, 1.0], [0, HALF, 0], 20, 6);
  for (let i = 0; i < 3; i++) b.box('brass', [0.04, 0.6, 0.04], [0, 1.75, 1.0], [i * Math.PI / 3, 0, 0]);
  b.box('wood', [0.16, 0.5, 0.12], [0, 1.45, 1.0]).box('rust', [0.7, 0.1, 0.4], [0, 1.44, -0.2]);
  b.ball('brass', 0.12, [0, 3.13, 0.3], 10).hull('rust', [[0, 3.95, 0.3], [0, 3.55, 0.3], [0, 3.72, -0.75], [0.03, 3.75, 0.0], [-0.03, 3.75, 0.0]]).rod('wood', 0.03, [0, 3.1, 0.3], [0, 4.0, 0.3], 6);
}

// --- The door between them. ---

function echoGate(b) {
  // A broken hoop: its two horns almost meet above, and the spark between them holds the door open.
  // Two thin hoops of light hang tilted inside it, out of step with each other. The middle stays free.
  const centre = 3.3, wide = 2.5, tall = 2.9, gap = 0.42;
  const at = a => [Math.sin(a) * wide * (1 - 0.16 * Math.cos(a)), centre + Math.cos(a) * tall, 0]; // from the top, narrow above
  const steps = 34, hoop = Array.from({ length: steps + 1 }, (_, i) => at(gap + (Math.PI * 2 - 2 * gap) * i / steps));
  b.path('navy', 0.27, hoop, 10);
  for (const s of SIDES) {
    // The horns curl up and out.
    const [x, y] = at(s * gap);
    b.ball('navy', 0.27, [x, y, 0], 10).path('navy', 0.2, [[x, y, 0], [x + s * 0.05, y + 0.45, 0], [x + s * 0.32, y + 0.85, 0]], 9);
    b.ball('navy', 0.2, [x + s * 0.05, y + 0.45, 0], 9).tube('brass', 0.03, 0.24, 0.6, [x + s * 0.5, y + 1.08, 0], [0, 0, -s * 0.65], 10);
  }
  const spark = centre + tall + 0.1;
  for (const z of SIDES) b.slab(z > 0 ? 'lampYellow' : 'lampPink', star(0.56, 0.2, 7), 0.1, [0, spark, z * 0.06], [0, 0, z * 0.2]);
  b.ring('lampPink', 1.72, 0.07, [0, centre - 0.15, 0], [0.32, 0.3, 0], 30, 5).ring('lampCyan', 1.55, 0.07, [0, centre - 0.15, 0], [-0.3, -0.34, 0], 30, 5);
  // Coils: fat windings at uneven places, larger towards the foot.
  for (const a of [0.95, 1.6, 2.2]) for (const s of SIDES) {
    const count = Math.round(a * 1.6);
    for (let i = 0; i < count; i++) {
      const here = s * (a + (i - (count - 1) / 2) * 0.105), [x, y] = at(here), [nx, ny] = at(here + 0.01);
      b.tube('orange', 0.33 + a * 0.05, 0.33 + a * 0.05, 0.16, [x, y, 0], [0, 0, Math.atan2(ny - y, nx - x) - HALF], 12);
    }
  }
  // Three roots grip the floor in place of a base plate.
  for (const [x, z] of [[-2.5, 0.9], [2.5, 0.9], [0, -2.3]]) {
    b.path('violet', 0.24, [[x * 0.12, 0.62, z * 0.05], [x * 0.6, 0.72, z * 0.6], [x * 0.95, 0.24, z * 0.95]], 9).ball('violet', 0.24, [x * 0.6, 0.72, z * 0.6], 10);
    b.tube('black', 0.3, 0.42, 0.24, [x, 0.12, z], [0, 0, 0], 10);
  }
  b.turned('violet', [[0, 0], [0.75, 0], [0.9, 0.3], [0.6, 0.62], [0, 0.66]], [0, 0, 0], [0, 0, 0], 12).ring('lampCyan', 0.86, 0.05, [0, 0.32, 0], [HALF, 0, 0], 20, 6);
  // Bell jars feed it, each by one long cable over the floor.
  for (const s of SIDES) {
    const x = s * 3.4, z = -1.1;
    b.tube('black', 0.62, 0.7, 0.3, [x, 0.15, z], [0, 0, 0], 14).turned('teal', [[0, 0.3], [0.5, 0.3], [0.52, 1.2], [0.36, 1.6], [0, 1.75]], [x, 0, z], [0, 0, 0], 14);
    b.ring('brass', 0.53, 0.06, [x, 0.75, z], [HALF, 0, 0], 18, 6).ball('lampViolet', 0.2, [x, 1.9, z], 10);
    b.path('black', 0.09, [[x, 0.2, z + 0.5], [x - s * 0.1, 0.09, z + 1.1], [x - s * 0.9, 0.09, z + 1.4], [x - s * 1.6, 0.09, z + 0.9], [s * 0.7, 0.3, 0]], 7);
  }
}

export const WORLDS = {
  'wash-tree': washTree, 'wash-row-house': washRowHouse, 'stacked-block': stackedBlock, 'auto-rickshaw': autoRickshaw,
  'future-tower': futureTower, 'hover-car': hoverCar, 'punk-stage': punkStage, 'wind-skiff': windSkiff, 'echo-gate': echoGate,
};
