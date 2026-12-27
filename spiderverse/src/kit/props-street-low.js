// City kit: low things that people sit on or walk around: the bench, the road barrier, the cone.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { loft, patch, plane, softened, spun, strip } from './vehicle-parts.js';
import { around, chips, cornerBolts, roundedRect } from './street-parts.js';

/** A flat iron bar bent along `line` [[z, y], ...], `wide` across x and `thick` in the plane of the bend. */
function flatBar(b, ink, x, line, wide, thick) {
  loft(b, ink, line.map(([z, y], i) => {
    const [z0, y0] = line[Math.max(0, i - 1)], [z1, y1] = line[Math.min(line.length - 1, i + 1)], long = Math.hypot(z1 - z0, y1 - y0);
    const [nz, ny] = [-(y1 - y0) / long * thick / 2, (z1 - z0) / long * thick / 2];
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, out]) => [x + side * wide / 2, y + ny * out, z + nz * out]);
  }));
}

// The slats follow this line from the front edge of the seat to the top of the back: [z, y, lean of the slat].
const SLATS = [[0.275, 0.41, -0.55], [0.19, 0.432, -0.04], [0.092, 0.43, 0.05], [-0.006, 0.424, 0.07], [-0.104, 0.416, 0.08], [-0.19, 0.53, -1.32], [-0.226, 0.635, -1.28], [-0.262, 0.74, -1.25], [-0.3, 0.845, -1.2]];

export function bench(b) {
  const half = 1.05;
  for (const x of [-0.9, 0, 0.9]) {
    // Three frames of flat iron: a leg that sweeps up into the back, a front leg that turns over into the arm.
    const back = softened(softened([[-0.36, 0.014], [-0.3, 0.2], [-0.17, 0.4], [-0.27, 0.62], [-0.35, 0.88]]));
    flatBar(b, 'black', x, back, 0.055, 0.02);
    flatBar(b, 'black', x, softened([[-0.17, 0.392], [0.0, 0.4], [0.2, 0.41], [0.29, 0.375]]), 0.055, 0.02);
    flatBar(b, 'black', x, softened(softened([[0.31, 0.014], [0.27, 0.2], [0.25, 0.4], [0.35, 0.58], [0.26, 0.69], [0.0, 0.665], [-0.31, 0.665]])), 0.055, 0.02);
    flatBar(b, 'black', x, [[-0.255, 0.21], [0.0, 0.17], [0.268, 0.21]], 0.04, 0.014);
    for (const z of [-0.36, 0.31]) b.box('black', [0.1, 0.014, 0.11], [x, 0.007, z]).tube('steel', 0.013, 0.013, 0.014, [x + 0.03, 0.02, z + 0.025], [0, 0.3, 0], 6);
  }
  SLATS.forEach(([z, y, lean], i) => {
    // Planks: round over the edges, none cut to quite the same length.
    const wide = i < 5 ? 0.076 : 0.088, thick = 0.032, shift = [0.012, -0.008, 0.004, 0, -0.014, 0.008, -0.004, 0.012, 0][i];
    loft(b, 'wood', SIDES.map(s => roundedRect(wide, thick, 0.009, 2).map(([u, v]) => [s * half + shift, y + 0.012 + u * Math.sin(lean) + v * Math.cos(lean), z + u * Math.cos(lean) - v * Math.sin(lean)])));
    for (const x of [-0.9, 0, 0.9]) {
      const up = [0, Math.cos(lean), -Math.sin(lean)];
      b.tube('steel', 0.009, 0.011, 0.008, [x, y + 0.012 + up[1] * thick / 2, z + up[2] * thick / 2], [-lean, 0, 0], 8);
    }
  });
  // A newspaper left on the seat, folded once: thick at the fold, open at the other edge.
  const [c, d] = [Math.cos(0.35), Math.sin(0.35)], sheet = (u, up, v) => [0.42 + u * c + v * d, 0.452 + up, 0.09 - u * d + v * c];
  for (const [low, thin, thick] of [[0, 0.01, 0.012], [0.014, 0.014, 0.012]]) loft(b, 'paper', [[-0.155, low, thick], [0.13, low, thin], [0.15, low + 0.004, thin]].map(([u, y, high]) => [[y, -0.12], [y + high, -0.12], [y + high, 0.12], [y, 0.12]].map(([up, v]) => sheet(u, up, v))));
  const page = (u, v, lift) => sheet(u, 0.027 + lift, -v);
  strip(b, 'black', page, [[-0.13, 0.085], [0.1, 0.085]], 0.03, { proud: 0.002, sunk: 0.004 });
  patch(b, 'steel', page, [[-0.13, -0.09], [-0.02, -0.09], [-0.02, 0.05], [-0.13, 0.05]], { proud: 0.002, sunk: 0.004 });
}

export function barrier(b) {
  const half = 1.12;
  for (const x of SIDES) {
    // Two folding legs of square tube per side, joined by a hinge bolt, held apart by a strap.
    for (const z of SIDES) {
      const ends = [[0.02, 0.36], [1.13, 0.045]];
      loft(b, 'steel', ends.map(([y, out]) => roundedRect(0.042, 0.042, 0.008, 1).map(([u, v]) => [x * 0.93 + u, y, z * out + v])));
      b.box('black', [0.055, 0.04, 0.06], [x * 0.93, 0.02, z * 0.362]);
    }
    b.rod('steel', 0.011, [x * 0.93, 1.09, -0.1], [x * 0.93, 1.09, 0.1], 8);
    flatBar(b, 'steel', x * 0.962, [[-0.27, 0.35], [0, 0.32], [0.27, 0.35]], 0.006, 0.03);
    // The battery lamp: a case bolted on top, a lens in a rim.
    b.box('steel', [0.05, 0.05, 0.13], [x * 0.93, 1.125, 0]);
    loft(b, 'black', [-0.045, 0.045].map(z => roundedRect(0.13, 0.1, 0.015, 2).map(([u, v]) => [x * 0.93 + u, 1.19 + v, z])));
    spun(b, 'lampOrange', [[0, -0.034], [0.04, -0.03], [0.064, -0.018], [0.068, 0], [0.064, 0.018], [0.04, 0.03], [0, 0.034]], [x * 0.93, 1.303, 0], [HALF, 0, 0], 24);
    b.ring('black', 0.069, 0.009, [x * 0.93, 1.303, 0], [0, 0, 0], 24, 6);
  }
  // Boards of plank with slanted stripes on both faces. The lower one was hit, and hangs a little.
  for (const [y, z, tilt, high] of [[0.95, 0.122, 0, 0.24], [0.56, 0.234, 0.022, 0.24]]) {
    const lean = -0.283, face = plane([0, y, z], [Math.cos(tilt), Math.sin(tilt), 0], [0, Math.cos(lean), Math.sin(lean)]);
    loft(b, 'paper', SIDES.map(s => roundedRect(high, 0.028, 0.005, 1).map(([u, v]) => face(s * half, u, v))));
    for (const side of SIDES) {
      const lie = (u, v, lift) => face(u, v, side * (0.014 + lift));
      for (let i = 0; i < 6; i++) {
        const x = -1.02 + i * 0.37, e = high / 2 - 0.001, right = Math.min(half - 0.002, x + 0.36);
        patch(b, 'orange', lie, [[Math.max(x, -half + 0.002), -e], [x + 0.18, -e], [right, e], [x + 0.18, e]], { proud: 0.0025, sunk: 0.004 });
      }
      for (const x of SIDES) cornerBolts(b, 'steel', lie, [x * 0.93, 0], [0, 0.12], 0.014);
    }
    chips(b, 'wood', (u, v, lift) => face(u, v, 0.0165 + lift), [[0.34, -0.1, 0.045], [-0.7, 0.105, 0.04], [1.07, 0.09, 0.05]].filter((_, i) => (i < 1) === (tilt > 0)));
  }
}

export function trafficCone(b) {
  // A square rubber foot with a ribbed edge, an orange shell with a rolled mouth, two reflecting sleeves with the dirt of the road.
  const foot = (y, w, r) => roundedRect(w, w, r, 4).map(([x, z]) => [x, y, z]);
  loft(b, 'black', [foot(0, 0.37, 0.04), foot(0.006, 0.38, 0.045), foot(0.026, 0.38, 0.045), foot(0.034, 0.365, 0.04), foot(0.042, 0.28, 0.08)]);
  for (const x of SIDES) for (const z of SIDES) b.tube('black', 0.022, 0.026, 0.012, [x * 0.145, 0.04, z * 0.145], [0, 0, 0], 12);
  const radiusAt = y => 0.142 - (y - 0.04) * 0.152, lean = [0.012, 0, -0.018];
  spun(b, 'orange', [[0, 0.036], [0.158, 0.036], [0.156, 0.046], [0.146, 0.054], [radiusAt(0.08), 0.08], [radiusAt(0.7), 0.7], [0.047, 0.712], [0.047, 0.722], [0.04, 0.728], [0.03, 0.724], [0.028, 0.6], [0, 0.6]], [0, 0, 0], lean, 40);
  for (const [low, high] of [[0.29, 0.43], [0.52, 0.6]]) spun(b, 'paper', [[radiusAt(low) - 0.004, low], [radiusAt(low) + 0.003, low], [radiusAt(high) + 0.003, high], [radiusAt(high) - 0.004, high]], [0, 0, 0], lean, 40);
  const skin = around(radiusAt);
  strip(b, 'black', (u, v, lift) => skin(u, v, lift + 0.004), [[0.05, 0.31], [0.075, 0.345], [0.09, 0.4]], [0.004, 0.018, 0.004], { proud: 0.002 });
  strip(b, 'black', skin, [[0.02, 0.17], [0.06, 0.2], [0.09, 0.245]], [0.004, 0.016, 0.003], { proud: 0.002 });
  chips(b, 'black', skin, [[-0.06, 0.12, 0.014], [-0.045, 0.135, 0.007]]);
}
