// City kit: things a character carries. Real size, but with thick, simple forms so they read when small.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc, star } from './builder.js';

function boombox(b) {
  b.slab('pink', [[-0.36, 0.0], [-0.36, 0.3], [-0.32, 0.34], [0.32, 0.34], [0.36, 0.3], [0.36, 0.0]], 0.17, [0, 0, 0], [0, 0, 0], { bevel: 0.015 });
  for (const s of SIDES) {
    b.tube('black', 0.115, 0.115, 0.03, [s * 0.225, 0.135, 0.088], [HALF, 0, 0], 24).ring('yellow', 0.113, 0.012, [s * 0.225, 0.135, 0.1], [0, 0, 0], 24, 6);
    b.tube('violet', 0.075, 0.075, 0.03, [s * 0.225, 0.135, 0.1], [HALF, 0, 0], 18).ball('yellow', 0.032, [s * 0.225, 0.135, 0.115], 10);
    b.box('black', [0.035, 0.12, 0.05], [s * 0.3, 0.38, 0]);
  }
  b.box('black', [0.67, 0.035, 0.05], [0, 0.44, 0]);
  b.box('black', [0.17, 0.13, 0.03], [0, 0.12, 0.08]).box('teal', [0.14, 0.07, 0.03], [0, 0.13, 0.09]);
  for (const s of SIDES) b.tube('paper', 0.022, 0.022, 0.03, [s * 0.036, 0.13, 0.1], [HALF, 0, 0], 10);
  b.box('navy', [0.6, 0.05, 0.03], [0, 0.288, 0.08]).box('lampCyan', [0.3, 0.026, 0.03], [-0.1, 0.288, 0.09]).box('lampRed', [0.012, 0.04, 0.03], [-0.03, 0.288, 0.1]);
  for (let i = 0; i < 3; i++) b.tube('yellow', 0.016, 0.016, 0.04, [0.12 + i * 0.055, 0.288, 0.095], [HALF, 0, 0], 10);
  for (let i = 0; i < 5; i++) b.box(i ? 'paper' : 'lampRed', [0.034, 0.03, 0.05], [-0.09 + i * 0.045, 0.35, 0.02]);
  b.box('black', [0.34, 0.12, 0.03], [0, 0.1, -0.08]).box('violet', [0.3, 0.08, 0.03], [0, 0.1, -0.09]);
  for (let i = 0; i < 4; i++) b.box('black', [0.4, 0.014, 0.03], [0, 0.2 + i * 0.03, -0.08]);
  b.rod('steel', 0.006, [0.27, 0.34, -0.05], [0.5, 0.66, -0.05], 6).ball('steel', 0.013, [0.5, 0.66, -0.05], 8);
}

function headphones(b) {
  // Standing on its cups; the band leans a little open.
  const cup = 0.05, middle = 0.075;
  const band = (radius, thick) => arc(radius, -0.05, Math.PI + 0.05, 20, [0, 0.12], radius * 1.08).concat(arc(radius - thick, Math.PI + 0.05, -0.05, 20, [0, 0.12], (radius - thick) * 1.08));
  b.slab('yellow', band(0.115, 0.013), 0.034).slab('black', band(0.103, 0.014), 0.05);
  for (const s of SIDES) {
    b.box('steel', [0.012, 0.07, 0.02], [s * 0.112, 0.11, 0]);
    b.tube('yellow', cup + 0.004, cup + 0.012, 0.034, [s * 0.112, middle, 0], [0, 0, -s * HALF], 22);
    b.tube('black', cup + 0.006, cup + 0.006, 0.03, [s * 0.084, middle, 0], [0, 0, HALF], 20);
    b.tube('pink', cup * 0.66, cup * 0.66, 0.014, [s * 0.132, middle, 0], [0, 0, HALF], 18).slab('paper', star(0.024, 0.01, 4), 0.012, [s * 0.144, middle, 0], [0, HALF, 0]);
  }
  b.path('black', 0.005, [[0.112, 0.022, 0.02], [0.115, 0.006, 0.05], [0.06, 0.005, 0.1], [-0.02, 0.005, 0.085], [-0.05, 0.005, 0.12], [0.01, 0.005, 0.145]], 6).rod('steel', 0.006, [0.01, 0.006, 0.145], [0.045, 0.006, 0.15], 8);
}

function sprayCan(b) {
  b.turned('steel', [[0, 0], [0.036, 0], [0.038, 0.008], [0.036, 0.016], [0.036, 0.168], [0.03, 0.186], [0.016, 0.194], [0, 0.194]], [0, 0, 0], [0, 0, 0], 28);
  b.tube('teal', 0.046, 0.046, 0.14, [0, 0.092, 0], [0, 0, 0], 28);
  b.tube('paper', 0.012, 0.014, 0.022, [0, 0.202, 0], [0, 0, 0], 14).box('black', [0.007, 0.007, 0.012], [0, 0.206, 0.011]);
  b.tube('pink', 0.056, 0.056, 0.022, [0, 0.036, 0], [0, 0, 0], 28).tube('pink', 0.056, 0.056, 0.01, [0, 0.15, 0], [0, 0, 0], 28);
  // A splat on the label, front and back.
  for (const s of SIDES) b.slab('yellow', star(0.032, 0.018, 9), 0.026, [0, 0.094, s * 0.043]).slab('black', star(0.015, 0.007, 4), 0.026, [0, 0.094, s * 0.053]);
  b.ring('steel', 0.034, 0.005, [0, 0.182, 0], [HALF, 0, 0], 24, 6);
  // The cap lies beside it, and paint has dripped.
  b.tube('pink', 0.034, 0.038, 0.046, [0.1, 0.023, 0.025], [0, 0, 0], 22).tube('black', 0.027, 0.027, 0.01, [0.1, 0.0475, 0.025], [0, 0, 0], 18);
  b.blob('pink', 0.05, [-0.055, 0.003, 0.05], { seed: 4, rough: 0.22, stretch: [1.3, 0.09, 0.8], detail: 2 });
}

function sketchbook(b) {
  // Open and tilted up on a leg, so both pages face the reader.
  const tilt = -0.95, up = 0.128;
  const page = (ink, size, x, y, out) => b.box(ink, size, [x, up + y * Math.cos(tilt) - out * Math.sin(tilt), y * Math.sin(tilt) + out * Math.cos(tilt)], [tilt, 0, 0]);
  const draw = (ink, outline, x, y, out) => b.slab(ink, outline, 0.01, [x, up + y * Math.cos(tilt) - out * Math.sin(tilt), y * Math.sin(tilt) + out * Math.cos(tilt)], [tilt, 0, 0]);
  for (const s of SIDES) {
    page('violet', [0.215, 0.3, 0.012], s * 0.112, 0, 0);
    page('paper', [0.2, 0.28, 0.02], s * 0.108, 0, 0.014);
    page('yellow', [0.03, 0.3, 0.014], s * 0.205, 0, -0.011);
  }
  for (let i = 0; i < 11; i++) b.ring('steel', 0.014, 0.003, [0, up + (i - 5) * 0.026 * Math.cos(tilt) + 0.022 * Math.sin(-tilt), (i - 5) * 0.026 * Math.sin(tilt) + 0.022 * Math.cos(tilt)], [tilt + HALF, 0, 0], 10, 5);
  // Left: a bird in three strokes. Right: a city and a moon.
  draw('pink', [[-0.075, 0.03], [-0.02, 0.075], [0.0, 0.03], [0.05, 0.085], [0.075, 0.02], [0.03, 0.035], [0.005, -0.02], [-0.025, 0.025]], -0.11, 0.02, 0.026);
  draw('black', [[-0.06, -0.075], [0.06, -0.06], [0.06, -0.05], [-0.06, -0.063]], -0.11, 0, 0.026);
  draw('black', [[-0.05, -0.105], [0.03, -0.095], [0.03, -0.085], [-0.05, -0.093]], -0.11, 0, 0.026);
  draw('navy', [[-0.08, -0.11], [-0.08, 0.0], [-0.05, 0.0], [-0.05, 0.05], [-0.02, 0.05], [-0.02, -0.03], [0.01, -0.03], [0.01, 0.03], [0.045, 0.045], [0.045, -0.05], [0.08, -0.05], [0.08, -0.11]], 0.11, 0, 0.026);
  draw('yellow', arc(0.027, 0, Math.PI * 2, 14).slice(0, -1), 0.155, 0.085, 0.026);
  // A fold-out leg holds it up; pens lie in front.
  b.hull('violet', [[-0.09, 0, -0.17], [0.09, 0, -0.17], [-0.09, 0, -0.158], [0.09, 0, -0.158], [-0.09, 0.19, -0.115], [0.09, 0.19, -0.115], [-0.09, 0.18, -0.09], [0.09, 0.18, -0.09]]);
  b.tube('orange', 0.008, 0.008, 0.15, [0.09, 0.009, 0.2], [0, 0.35, HALF], 8).tube('black', 0.008, 0.001, 0.025, [0.09 + 0.0875 * Math.cos(0.35), 0.009, 0.2 - 0.0875 * Math.sin(0.35)], [0, 0.35, HALF], 8);
  b.tube('teal', 0.011, 0.011, 0.1, [-0.09, 0.011, 0.19], [0, -0.3, HALF], 10).tube('black', 0.017, 0.017, 0.045, [-0.15, 0.017, 0.171], [0, -0.3, HALF], 10);
}

function sneaker(b) {
  // One high-top, toe to the front, with a sole as thick as a sandwich.
  const plan = (grow, z = 0) => [[-0.036, -0.13], [0.036, -0.13], [0.046, -0.09], [0.04, -0.02], [0.054, 0.07], [0.048, 0.13], [0.022, 0.165], [-0.02, 0.165], [-0.046, 0.13], [-0.052, 0.07], [-0.04, -0.02], [-0.046, -0.09]]
    .map(([x, d]) => [x + Math.sign(x) * grow, d + Math.sign(d) * grow + z]);
  const sole = (ink, grow, low, high) => b.slab(ink, plan(grow).map(([x, z]) => [x, -z]), high - low, [0, (low + high) / 2, 0], [-HALF, 0, 0], { bevel: 0.003 });
  sole('orange', 0.008, 0, 0.014);
  sole('paper', 0.012, 0.012, 0.044);
  sole('teal', 0.018, 0.022, 0.031);
  const ring = (y, w, back, front) => [[-w * 0.7, y, back], [w * 0.7, y, back], [-w, y, back + 0.03], [w, y, back + 0.03], [-w, y, front - 0.03], [w, y, front - 0.03], [-w * 0.6, y, front], [w * 0.6, y, front]];
  b.hull('yellow', [...ring(0.042, 0.047, -0.13, 0.06), ...ring(0.1, 0.042, -0.128, 0.035), ...ring(0.17, 0.04, -0.13, -0.022)]);
  b.hull('yellow', [...ring(0.042, 0.05, -0.02, 0.15), ...ring(0.072, 0.044, -0.02, 0.125), ...ring(0.105, 0.036, -0.02, 0.05)]);
  b.hull('paper', [...ring(0.042, 0.053, 0.09, 0.17), ...ring(0.066, 0.047, 0.09, 0.15), ...ring(0.074, 0.032, 0.09, 0.125)]);
  b.hull('black', [...ring(0.165, 0.033, -0.118, -0.034), ...ring(0.175, 0.033, -0.118, -0.034)]);
  b.hull('pink', [[-0.026, 0.1, 0.03], [0.026, 0.1, 0.03], [-0.026, 0.1, 0.055], [0.026, 0.1, 0.055], [-0.032, 0.195, -0.03], [0.032, 0.195, -0.03], [-0.032, 0.195, -0.004], [0.032, 0.195, -0.004]]);
  for (let i = 0; i < 5; i++) b.rod('paper', 0.006, [-0.034, 0.1 + i * 0.018, 0.054 - i * 0.0108], [0.034, 0.1 + i * 0.018 + (i % 2 ? 0.006 : -0.004), 0.054 - i * 0.0108], 6);
  for (const s of SIDES) {
    // Our own mark: a dot with a short tail, like a tadpole.
    b.slab('teal', [[-0.115, 0.066], ...arc(0.026, -1.9, 2.6, 12, [-0.03, 0.094])], 0.012, [s * 0.046, 0, 0], [0, -HALF, 0]);
    b.path('paper', 0.005, [[0, 0.178, -0.004], [s * 0.03, 0.196, 0.012], [s * 0.045, 0.176, 0.02], [s * 0.012, 0.172, 0.004]], 5);
  }
  b.box('pink', [0.03, 0.1, 0.012], [0, 0.115, -0.132]).ring('teal', 0.013, 0.004, [0, 0.182, -0.135], [0, HALF, 0], 12, 5);
}

function skateboard(b) {
  // Side view of the deck: flat, with both ends kicked up.
  const high = 0.105, curve = [[-0.41, high + 0.055], [-0.3, high + 0.006], [-0.24, high], [0.24, high], [0.3, high + 0.006], [0.41, high + 0.055]];
  const width = z => (Math.abs(z) > 0.4 ? 0.055 : Math.abs(z) > 0.35 ? 0.09 : 0.105);
  const line = [[-0.41, high + 0.055], [-0.37, high + 0.037], ...curve.slice(1, 5), [0.37, high + 0.037], [0.41, high + 0.055]];
  const layer = (ink, low, tall, shrink) => {
    for (let i = 1; i < line.length; i++) {
      b.hull(ink, [line[i - 1], line[i]].flatMap(([z, y]) => SIDES.flatMap(s => [low, low + tall].map(h => [s * (width(z) - shrink), y + h, z * (1 - shrink)]))));
    }
  };
  layer('pink', 0, 0.012, 0);
  layer('black', 0.006, 0.017, 0.012);
  // The underside carries a comet, for when it is carried or flipped.
  b.slab('yellow', star(0.055, 0.024, 6), 0.02, [0, high, 0.08], [HALF, 0, 0]);
  for (const [x, l] of [[-0.03, 0.14], [0, 0.2], [0.03, 0.14]]) b.box('teal', [0.014, 0.02, l], [x, high, 0.0 - l / 2 + 0.03]);
  for (const s of SIDES) {
    const z = s * 0.215;
    b.box('steel', [0.06, 0.014, 0.085], [0, high - 0.006, z]).hull('steel', [[-0.03, 0.095, z - 0.03], [0.03, 0.095, z - 0.03], [-0.03, 0.095, z + 0.03], [0.03, 0.095, z + 0.03], [-0.07, 0.035, z], [0.07, 0.035, z], [-0.07, 0.05, z], [0.07, 0.05, z]]);
    b.rod('steel', 0.008, [-0.11, 0.036, z], [0.11, 0.036, z]);
    for (const x of SIDES) b.tube('yellow', 0.036, 0.036, 0.042, [x * 0.088, 0.036, z], [0, 0, HALF], 20).tube('teal', 0.018, 0.018, 0.062, [x * 0.088, 0.036, z], [0, 0, HALF], 12);
  }
}

export const GEAR = { boombox, headphones, 'spray-can': sprayCan, sketchbook, sneaker, skateboard };
