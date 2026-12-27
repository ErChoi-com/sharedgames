// City kit: what stands on New York roofs. Water tower, air plant, a poster on a steel frame and an open hotel sign.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { capitals, chance, ladder, pipe, wallAt } from './building-parts.js';
import { loft, oblong, patch, plane, spun, strip } from './vehicle-parts.js';

const FULL_TURN = Math.PI * 2;
const around = (count, visit) => { for (let i = 0; i < count; i++) visit(i / count * FULL_TURN, i); };

export function waterTower(b) {
  const foot = 1.36, head = 1.02, deck = 3.0, floor = 3.32, rim = 5.9, wide = 1.42, narrow = 1.35;
  const leg = (sx, sz, y) => { const r = foot + (head - foot) * y / deck; return [sx * r, y, sz * r]; };
  for (const sx of SIDES) for (const sz of SIDES) {
    b.rod('black', 0.085, leg(sx, sz, 0.06), leg(sx, sz, deck), 4).box('black', [0.42, 0.07, 0.42], [sx * foot, 0.035, sz * foot]);
    // Tie rods cross on every side, with a ring where they meet.
    b.rod('black', 0.02, leg(sx, sz, 0.35), leg(-sx, sz, deck - 0.2), 5).rod('black', 0.02, leg(sx, sz, 0.35), leg(sx, -sz, deck - 0.2), 5);
    for (const y of [0.4, deck - 0.24]) b.box('black', [0.2, 0.24, 0.2], leg(sx, sz, y), [0, HALF / 2, 0]);
  }
  for (const s of SIDES) {
    b.rod('black', 0.05, leg(s, -1, 1.55), leg(s, 1, 1.55), 4).rod('black', 0.05, leg(-1, s, 1.55), leg(1, s, 1.55), 4);
    b.box('black', [2.5, 0.2, 0.16], [0, deck, s * head]);
  }
  for (let i = 0; i < 6; i++) b.box('wood', [0.15, 0.2, 2.66 - (i % 5 ? 0 : 0.5)], [-1.1 + i * 0.44, deck + 0.2, 0]);
  // Staves: bent a little out of line by a hundred years of water.
  const staves = 32, step = FULL_TURN / staves;
  around(staves, (a, i) => {
    const out = 0.014 * chance(i * 3), crest = 0.07 * chance(i + 7);
    loft(b, 'wood', [[floor - 0.02, wide], [rim - 0.12 + crest, narrow]].map(([y, r]) => [[r + out, -1], [r + out, 1], [r - 0.09, 1], [r - 0.09, -1]].map(([d, s]) => {
      const angle = a + s * (step / 2 - 0.004);
      return [Math.sin(angle) * d, y, Math.cos(angle) * d];
    })));
  });
  b.tube('wood', wide - 0.05, wide - 0.05, 0.1, [0, floor + 0.05, 0], [0, 0, 0], 32);
  // Hoops lie closer together where the water presses hardest; their lugs are staggered.
  [3.44, 3.62, 3.82, 4.06, 4.34, 4.68, 5.08, 5.54].forEach((y, i) => {
    const r = wide + (narrow - wide) * (y - floor) / (rim - floor) + 0.022, a = 0.5 + (i % 3) * 0.32;
    b.tube('black', r, r, 0.04, [0, y, 0], [0, 0, 0], 40).box('black', [0.16, 0.08, 0.07], [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]);
  });
  // The roof: a shallow cone of felted boards with battens, a hatch left open a hand's breadth, a vent on top.
  const eave = narrow + 0.24, tip = 6.78;
  spun(b, 'steel', [[0, rim - 0.06], [eave - 0.03, rim - 0.06], [eave, rim - 0.02], [eave, rim + 0.03], [0.14, tip], [0, tip]], [0, 0, 0], [0, 0, 0], 16);
  around(8, a => b.rod('steel', 0.028, [Math.sin(a) * eave * 0.99, rim + 0.035, Math.cos(a) * eave * 0.99], [Math.sin(a) * 0.12, tip + 0.01, Math.cos(a) * 0.12], 4));
  spun(b, 'steel', [[0, tip - 0.06], [0.13, tip - 0.06], [0.13, tip + 0.1], [0, tip + 0.1]], [0, 0, 0], [0, 0, 0], 12);
  spun(b, 'steel', [[0, tip + 0.13], [0.22, tip + 0.11], [0.03, tip + 0.24], [0, tip + 0.24]], [0, 0, 0], [0, 0, 0], 12);
  const pitch = Math.atan2(tip - rim, eave);
  b.box('black', [0.62, 0.06, 0.56], [0.12, 6.27, 0.86], [pitch, 0, 0]).box('steel', [0.7, 0.05, 0.62], [0.12, 6.4, 0.86], [pitch - 0.3, 0, 0]);
  // Riser in its lagging, a valve, the overflow, and the ladder that bends over the eave.
  spun(b, 'steel', [[0, 0], [0.24, 0], [0.24, 0.1], [0.17, 0.14], [0.17, 1.6], [0.19, 1.62], [0.19, 1.68], [0.17, 1.7], [0.17, 3.2], [0, 3.2]], [0, 0, 0], [0, 0, 0], 16);
  b.ring('rust', 0.12, 0.018, [0, 0.95, 0.3], [0, 0, 0], 16, 5).rod('black', 0.02, [0, 0.95, 0.1], [0, 0.95, 0.3], 5).box('rust', [0.22, 0.025, 0.02], [0, 0.95, 0.3]);
  pipe(b, 'steel', 0.05, [[-1.2, 5.5, 0.5], [-1.44, 5.5, 0.6], [-1.44, 0.5, 0.6], [-1.6, 0.35, 0.72]], { sides: 8 });
  for (const y of [3.9, 5.1]) b.box('steel', [0.16, 0.05, 0.16], [-1.4, y, 0.58]);
  ladder(b, 'black', 0.12, 1.7, 0, rim + 0.05, { width: 0.42, step: 0.31, lean: -0.02, thick: 0.024 });
  for (const s of SIDES) b.path('black', 0.024, [[0.12 + s * 0.21, rim + 0.05, 1.68], [0.12 + s * 0.21, rim + 0.42, 1.55], [0.12 + s * 0.21, 6.24, 1.1]], 5);
  for (const y of [3.5, 5.3]) for (const s of SIDES) b.rod('black', 0.018, [0.12 + s * 0.21, y, 1.69], [0.12 + s * 0.21, y, 1.38], 4);
}

export function rooftopVent(b) {
  const w = 1.7, low = 0.3, high = 1.45, front = 0.62;
  // Cabinet on a timber kerb and channel rails, with folded panels.
  for (const z of [-0.48, 0.48]) b.box('wood', [2.1, 0.16, 0.18], [0, 0.08, z]).box('black', [1.95, 0.14, 0.1], [0, 0.23, z]);
  b.box('steel', [w, high - low, front * 2], [0, (low + high) / 2, 0]).box('steel', [w + 0.12, 0.05, front * 2 + 0.12], [0, high + 0.02, 0]);
  const face = wallAt(front), back = plane([0, 0, -front], [-1, 0, 0], [0, 1, 0]);
  const panel = (lie, x0, y0, x1, y1) => strip(b, 'steel', lie, oblong(x0, y0, x1, y1), 0.04, { closed: true, proud: 0.03 });
  panel(back, -0.8, 0.36, -0.05, 1.38);
  panel(back, 0.05, 0.36, 0.8, 1.38);
  // The fan looks out through a round hole behind a wire guard.
  const fan = [-0.36, 0.88], r = 0.42;
  spun(b, 'black', [[0, 0], [r, 0], [r, 0.012], [0, 0.012]], [fan[0], fan[1], front], [HALF, 0, 0], 28);
  spun(b, 'steel', [[r - 0.01, 0], [r + 0.06, 0], [r + 0.03, 0.09], [r, 0.09]], [fan[0], fan[1], front - 0.005], [HALF, 0, 0], 28);
  around(5, a => {
    const at = (d, turn, z) => [fan[0] + Math.cos(a + turn) * d, fan[1] + Math.sin(a + turn) * d, front + z];
    b.hull('steel', [at(0.07, -0.4, 0.02), at(0.07, 0.4, 0.045), at(0.37, -0.32, 0.015), at(0.38, 0.3, 0.055), at(0.07, -0.4, 0.03), at(0.38, 0.3, 0.062), at(0.37, -0.32, 0.022)]);
  });
  spun(b, 'black', [[0, 0], [0.09, 0], [0.07, 0.07], [0, 0.08]], [fan[0], fan[1], front + 0.01], [HALF, 0, 0], 12);
  for (const d of [0.14, 0.24, 0.34]) b.ring('black', d, 0.007, [fan[0], fan[1], front + 0.095], [0, 0, 0], 24, 4);
  around(4, a => b.rod('black', 0.008, [fan[0] + Math.cos(a / 2) * r, fan[1] + Math.sin(a / 2) * r, front + 0.095], [fan[0] - Math.cos(a / 2) * r, fan[1] - Math.sin(a / 2) * r, front + 0.095], 4));
  // Louvres, one of them bent; a service door; the maker's plate.
  panel(face, 0.2, 0.78, 0.8, 1.38);
  patch(b, 'black', face, oblong(0.22, 0.8, 0.78, 1.36), { proud: 0.004 });
  for (let i = 0; i < 6; i++) b.box('steel', [0.54, 0.012, 0.085], [0.5, 0.85 + i * 0.092, front + 0.022], [0.7, 0, i === 3 ? -0.09 : 0]);
  panel(face, 0.2, 0.36, 0.8, 0.72);
  b.box('black', [0.09, 0.035, 0.03], [0.72, 0.55, front + 0.02]);
  patch(b, 'orange', face, [[0.3, 0.47], [0.44, 0.47], [0.37, 0.6]], { proud: 0.008 });
  // A flat duct leaves the side, turns down and goes through the roof.
  b.box('steel', [0.34, 0.5, 0.62], [0.98, 1.05, -0.12]).box('steel', [0.05, 0.6, 0.72], [0.88, 1.05, -0.12]);
  b.hull('steel', [[1.13, 0.8], [1.13, 1.3], [1.42, 0.8], [1.42, 1.05], [1.28, 1.3]].flatMap(([x, y]) => [[x, y, -0.43], [x, y, 0.19]]));
  b.box('steel', [0.3, 0.8, 0.62], [1.27, 0.42, -0.12]).box('steel', [0.42, 0.05, 0.74], [1.27, 0.76, -0.12]).box('black', [0.5, 0.1, 0.82], [1.27, 0.05, -0.12]);
  // Flue with a hat, a goose neck, and the cable in its conduit down to a switch.
  spun(b, 'steel', [[0, 0], [0.15, 0], [0.15, 0.78], [0, 0.78]], [0.45, high, -0.25], [0, 0, 0], 16).tube('black', 0.21, 0.21, 0.05, [0.45, high + 0.08, -0.25], [0, 0, 0], 16);
  spun(b, 'steel', [[0, 0], [0.27, 0], [0.04, 0.17], [0, 0.17]], [0.45, high + 0.88, -0.25], [0, 0, 0], 16);
  around(3, a => b.rod('steel', 0.012, [0.45 + Math.cos(a) * 0.13, high + 0.7, -0.25 + Math.sin(a) * 0.13], [0.45 + Math.cos(a) * 0.13, high + 0.92, -0.25 + Math.sin(a) * 0.13], 4));
  pipe(b, 'steel', 0.05, [[-0.55, high, -0.3], [-0.55, high + 0.4, -0.3], [-0.52, high + 0.52, -0.22], [-0.48, high + 0.52, -0.08], [-0.46, high + 0.38, 0.0]], { sides: 8 });
  b.box('black', [0.06, 0.34, 0.24], [-0.88, 1.0, 0.1]).box('rust', [0.03, 0.12, 0.03], [-0.92, 1.02, 0.18], [0.4, 0, 0]);
  pipe(b, 'black', 0.018, [[-0.89, 0.85, 0.1], [-0.93, 0.5, 0.1], [-0.96, 0.03, 0.14], [-1.02, 0.02, 0.55]], { sides: 5 });
}

/** A lamp on a bent arm, throwing its light back at the wall behind it. */
function signLamp(b, x, y, from, to) {
  b.path('black', 0.022, [[x, y, from], [x, y + 0.02, to - 0.12], [x, y + 0.14, to]], 5);
  b.hull('black', [[-0.13, 0.1], [0.05, 0.2], [0.13, 0.12], [-0.06, 0.02]].flatMap(([z, h]) => SIDES.map(s => [x + s * 0.17, y + 0.08 + h, to + z])));
  b.box('lampYellow', [0.28, 0.03, 0.17], [x, y + 0.245, to - 0.055], [-0.5, 0, 0]);
}

/** A walkway of slats with a rail, for whoever changes the poster. */
function catwalk(b, width, y, near, far, { rail = 0.95, posts = 7 } = {}) {
  for (let i = 0; i < 4; i++) b.box('black', [width, 0.035, (far - near) / 5], [0, y, near + (i + 0.5) * (far - near) / 4]);
  for (let i = 0; i < posts; i++) {
    const x = (i / (posts - 1) - 0.5) * (width - 0.06);
    b.box('black', [0.05, 0.08, far - near + 0.15], [x, y - 0.05, (near + far) / 2 - 0.07]).rod('black', 0.018, [x, y, far], [x, y + rail, far], 4);
  }
  for (const h of [rail, rail / 2]) b.rod('black', h === rail ? 0.022 : 0.014, [-width / 2, y + h, far], [width / 2, y + h, far], 5);
}

export function billboard(b) {
  const width = 6.4, low = 2.0, high = 5.4, half = width / 2;
  // Two braced towers of angle iron, rails across, and the back of the panel.
  for (const x of [-2.2, 0, 2.2]) {
    b.box('black', [0.14, high - 0.2, 0.14], [x, (high - 0.2) / 2 + 0.05, -0.22]).box('black', [0.4, 0.06, 0.4], [x, 0.03, -0.22]).box('black', [0.4, 0.06, 0.4], [x, 0.03, -1.6]);
    b.rod('black', 0.055, [x, 0.05, -1.6], [x, 4.7, -0.24], 4).rod('black', 0.04, [x, 1.25, -0.24], [x, 1.25, -1.24], 4).rod('black', 0.03, [x, 0.1, -0.24], [x, 1.25, -1.24], 4).rod('black', 0.03, [x, 1.25, -1.24], [x, 2.8, -0.24], 4);
  }
  for (const [x, t] of [[-2.2, 0], [0, -2.2], [0, 2.2], [2.2, 0]]) b.rod('black', 0.022, [x, 0.15, -0.2], [t, low - 0.1, -0.2], 4);
  for (const y of [2.3, 3.2, 4.2, 5.1]) b.box('black', [width - 0.2, 0.1, 0.1], [0, y, -0.12]);
  b.box('steel', [width, high - low, 0.1], [0, (low + high) / 2, 0]);
  for (let i = 0; i < 9; i++) b.box('steel', [0.05, high - low - 0.1, 0.05], [(i - 4) * 0.76, (low + high) / 2, -0.07]);
  strip(b, 'steel', wallAt(0.05), oblong(-half + 0.07, low + 0.07, half - 0.07, high - 0.07), 0.14, { closed: true, proud: 0.05 });
  // The poster: a night sky over water, a moon with its path, pasted in sheets that do not quite meet.
  const paper = wallAt(0.05), left = -half + 0.16, right = half - 0.16, foot = low + 0.16, top = high - 0.16;
  patch(b, 'parchment', paper, oblong(left, foot, right, top), { proud: 0.004 });
  for (let i = 0; i < 4; i++) {
    const x0 = left + i * (right - left) / 4, x1 = left + (i + 1) * (right - left) / 4 - 0.012, y = i === 2 ? 0.012 : 0;
    patch(b, 'navy', paper, i === 3 ? [[x0, foot + 0.02], [x1, foot + 0.02], [x1, top - 0.62], [x1 - 0.16, top - 0.5], [x1 - 0.24, top - 0.2], [x1 - 0.52, top], [x0, top]] : oblong(x0, foot + y, x1, top + y), { proud: 0.01 });
  }
  const moon = [-1.95, 3.98], disc = Array.from({ length: 28 }, (_, i) => [moon[0] + Math.cos(i / 14 * Math.PI) * 0.92, moon[1] + Math.sin(i / 14 * Math.PI) * 0.92]);
  patch(b, 'orange', paper, disc.filter(([, y]) => y > 3.46), { proud: 0.016 });
  for (const [y, w, shift] of [[3.28, 1.7, 0], [3.08, 1.25, 0.1], [2.88, 1.5, -0.08], [2.68, 0.8, 0.12], [2.48, 0.95, -0.02]]) strip(b, 'orange', paper, [[moon[0] + shift - w / 2, y], [moon[0] + shift, y + 0.015], [moon[0] + shift + w / 2, y]], [0.02, 0.09, 0.02], { proud: 0.016 });
  capitals(b, 'parchment', paper, 'NIGHT', [0.98, 4.5], 0.86, { wide: 1.12, pen: 0.17, gap: 0.42, proud: 0.018 });
  capitals(b, 'parchment', paper, 'MARKET', [0.98, 3.42], 0.86, { wide: 0.92, pen: 0.17, gap: 0.42, proud: 0.018 });
  capitals(b, 'orange', paper, 'PIER 9 - FRIDAYS', [0.98, 2.62], 0.28, { wide: 0.9, pen: 0.05, gap: 0.45, proud: 0.018 });
  // The corner of the last sheet has come away and curls forward.
  loft(b, 'parchment', [[0, 0.02], [0.14, 0.05], [0.24, 0.14], [0.26, 0.25]].map(([d, z]) => { const p = [right - 0.52 + d * 0.2, top - d * 0.35], q = [right - d * 0.35, top - 0.62 + d * 0.2]; return [[...p, 0.06 + z], [...q, 0.06 + z], [...q, 0.05 + z], [...p, 0.05 + z]]; }));
  catwalk(b, width, low - 0.12, 0.12, 0.72, { rail: 0.55, posts: 6 });
  for (const x of [-2.4, -0.8, 0.8, 2.4]) signLamp(b, x, low - 0.1, 0.7, 1.25);
  ladder(b, 'black', 2.75, -0.35, 0, low + 0.35, { width: 0.36, thick: 0.02 });
  pipe(b, 'black', 0.025, [[-2.12, 0.02, -0.12], [-2.12, low - 0.2, -0.12], [-2.12, low - 0.2, 0.5]], { sides: 5 });
  b.box('steel', [0.3, 0.42, 0.16], [-2.2, 1.2, -0.08]);
}

export function billboardFrame(b) {
  const width = 10, foot = 1.6, top = 8, middle = 4.8, front = 0.12;
  const posts = [-5, -2.5, 0, 2.5, 5];
  posts.forEach((x, i) => {
    b.box('black', [0.16, top + 0.1, 0.16], [x, (top + 0.1) / 2, 0]).rod('black', 0.07, [x, 0.06, -2.6], [x, top - 0.9, -0.05], 4);
    for (const z of [0, -2.6]) b.box('black', [0.5, 0.08, 0.5], [x, 0.04, z]);
    b.rod('black', 0.04, [x, 2.3, 0], [x, 2.3, -1.78], 4).rod('black', 0.035, [x, 0.1, 0], [x, 2.3, -1.78], 4).rod('black', 0.035, [x, 2.3, -1.78], [x, middle, 0], 4).rod('black', 0.03, [x, middle, 0], [x, middle, -0.88], 4);
    if (i === 4) return;
    // Rods cross in alternate bays, as they do when someone has to pay for them.
    for (const [y0, y1] of i % 2 ? [[middle, top]] : [[foot, middle], [middle, top]]) b.rod('black', 0.028, [x, y0, -0.06], [x + 2.5, y1, -0.06], 4).rod('black', 0.028, [x, y1, -0.1], [x + 2.5, y0, -0.1], 4);
  });
  for (const y of [foot, 2.85, 6.42, top]) b.box('black', [width + 0.5, 0.14, 0.12], [0, y, 0.02]);
  // Letters of folded tin with glass tubes in them. One has been dark for years.
  const open = wallAt(front + 0.1), y = 4.63, high = 2.95, size = { wide: 0.86, gap: 0.62 };
  const spread = size.wide * high / 2 * (1 + size.gap * 0.95);
  [...'LUMEN'].forEach((letter, i) => {
    const x = (i - 2) * spread, lit = letter !== 'M';
    capitals(b, 'steel', open, letter, [x, y], high, { ...size, pen: 0.46, proud: 0, sunk: 0.16 });
    capitals(b, 'brick', open, letter, [x, y], high, { ...size, pen: 0.37, proud: 0.012, sunk: 0.02 });
    capitals(b, lit ? 'lampRed' : 'black', open, letter, [x, y], high, { ...size, pen: 0.13, proud: 0.09, sunk: -0.02 });
  });
  capitals(b, 'steel', open, 'HOTEL', [0, 7.24], 1.0, { wide: 1.15, gap: 0.85, pen: 0.24, proud: 0, sunk: 0.16 });
  capitals(b, 'lampYellow', open, 'HOTEL', [0, 7.24], 1.0, { wide: 1.15, gap: 0.85, pen: 0.09, proud: 0.05, sunk: -0.01 });
  // Feeders sag from the transformer to the letters.
  b.box('steel', [0.7, 0.9, 0.4], [-3.75, foot + 0.55, -0.25]).box('black', [0.8, 0.08, 0.5], [-3.75, foot + 1.02, -0.25]);
  for (const [i, x] of [-1.94, 0, 1.94, 3.88].entries()) b.path('black', 0.014, Array.from({ length: 7 }, (_, k) => [-3.6 + (x + 3.6) * k / 6, 2.62 - i * 0.05 - Math.sin(k / 6 * Math.PI) * (0.18 + i * 0.07) + k / 6 * 0.3, 0.0]), 4);
  catwalk(b, width + 0.4, foot - 0.1, 0.25, 1.1, { posts: 9 });
  ladder(b, 'black', 4.75, 0.85, 0, foot + 0.9, { width: 0.4, thick: 0.024 });
}
