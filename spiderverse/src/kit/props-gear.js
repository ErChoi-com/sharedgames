// City kit: things a character carries, true to their real size. The larger ones are built in files of their own.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { around, cord, moulded } from './gear-parts.js';
import { boombox } from './props-boombox.js';
import { headphones } from './props-headphones.js';
import { sketchbook } from './props-sketchbook.js';
import { sneaker } from './props-sneaker.js';
import { lettering, loft, oblong, patch, spun, strip } from './vehicle-parts.js';

function sprayCan(b) {
  const r = 0.0335, foot = 0.004, shoulder = 0.158, skin = around(r, 0.006), fine = { proud: 0.0004, sunk: 0.001 };
  // Tin: rolled seam at the foot, a printed body, a rolled seam at the shoulder, the cone, the cup of the valve.
  spun(b, 'steel', [[0, 0.003], [r - 0.002, 0.003], [r - 0.002, 0], [r + 0.0008, 0], [r + 0.0012, 0.0035], [r - 0.0008, 0.0055], [r - 0.006, 0.008], [r - 0.006, shoulder - 0.004], [r - 0.0008, shoulder - 0.002], [r + 0.0012, shoulder], [r + 0.0012, shoulder + 0.0035], [r - 0.002, shoulder + 0.0048],
    [r - 0.0045, shoulder + 0.0052], [0.024, 0.1725], [0.0165, 0.178], [0.0165, 0.1815], [0.0135, 0.1825], [0.0115, 0.18], [0, 0.18]], [0, 0, 0], [0, 0, 0], 40);
  // The side has a dent where it fell on a kerb.
  const dented = (x, z, y) => {
    const [dx, dy] = [Math.atan2(x, z) - 1.35, (y - 0.047) / 0.013], deep = 0.0045 * Math.max(0, 1 - (dx / 0.42) ** 2 - dy ** 2), l = Math.hypot(x, z);
    return [x * (1 - deep / l), y, z * (1 - deep / l)];
  };
  const sleeve = (ink, heights, out) => moulded(b, ink, [[r - 0.007, heights[0]], ...heights.map(y => [r + out, y]), [r - 0.007, heights.at(-1)]], dented, 44);
  sleeve('paper', [0.062, shoulder - 0.0025], 0);
  sleeve('navy', [foot + 0.002, 0.034, 0.039, 0.0445, 0.0495, 0.055, 0.0615], 0.0003);
  sleeve('navy', [0.139, shoulder - 0.0027], 0.0003);
  // An invented maker, small print and a price code.
  for (const turn of [0.35 * r, (0.35 + Math.PI) * r]) {
    const side = Object.assign((u, v, lift) => skin(u + turn, v, lift), { step: 0.006 });
    lettering(b, 'black', (u, v, lift) => side(u, v, lift * 0.1), 'KITA', [0, 0.112], 0.022, 0.0036);
    for (const [i, wide] of [0.019, 0.022, 0.013].entries()) strip(b, 'black', side, [[-0.022, 0.09 - i * 0.0045], [-0.022 + wide * 1.8, 0.09 - i * 0.0045]], 0.0012, fine);
    patch(b, 'navy', side, oblong(-0.022, 0.066, -0.01, 0.0765), fine);
    for (let i = 0; i < 7; i++) strip(b, 'black', side, [[0.004 + i * 0.0026, 0.0665], [0.004 + i * 0.0026, 0.076]], i % 3 ? 0.0009 : 0.0016, fine);
  }
  // Stem and nozzle; paint has dried around the hole and run down.
  b.tube('paper', 0.0025, 0.0025, 0.008, [0, 0.183, 0], [0, 0, 0], 10);
  spun(b, 'paper', [[0, 0.184], [0.0068, 0.184], [0.0072, 0.1865], [0.0066, 0.196], [0.0052, 0.1978], [0, 0.1968]], [0, 0, 0], [0, 0, 0], 20);
  b.tube('navy', 0.0024, 0.0024, 0.002, [0, 0.192, 0.0066], [HALF, 0, 0], 10);
  cord(b, 'navy', [[0.0008, 0.1915, 0.0068], [0.001, 0.186, 0.0078], [0.002, 0.1815, 0.0125], [0.0035, 0.1795, 0.0168], [0.0045, 0.174, 0.0235], [0.0055, 0.1645, 0.0302], [0.006, 0.161, 0.0347], [0.006, 0.152, 0.0338], [0.006, 0.146, 0.0338]], [0.0014, 0.0014, 0.002, 0.0022, 0.0018, 0.0022, 0.0018, 0.0016, 0.0024], { sides: 8, flat: 0.7, up: [0, 0.5, 1] });
  // The cap stands beside it, upside down as people leave it.
  const wall = 0.0014, cap = [0.066, 0, 0.026];
  spun(b, 'navy', [[0, 0], [0.0235, 0], [0.0252, 0.002], [0.0272, 0.036], [0.0282, 0.0365], [0.0282, 0.0395], [0.0282 - wall * 1.6, 0.0395], [0.0245, 0.003], [0, 0.003]], cap, [0, 0, 0], 36);
  spun(b, 'navy', [[0, 0.002], [0.0125, 0.002], [0.0125, 0.03], [0.0108, 0.03], [0.0108, 0.004], [0, 0.004]], cap, [0, 0, 0], 20);
}

function skateboard(b) {
  const LONG = 0.4, HALF_WIDE = 0.102, DECK = 0.088, bend = 0.235;
  const height = z => DECK + 0.052 * Math.max(0, (Math.abs(z) - bend) / (LONG - bend)) ** 1.55;
  const wide = z => { const t = Math.max(0, (Math.abs(z) - 0.29) / (LONG - 0.29)); return HALF_WIDE * Math.sqrt(Math.max(0.012, 1 - t ** 2.3)); };
  const cup = (x, z) => 0.006 * (x / HALF_WIDE) ** 2 * (Math.abs(z) < 0.33 ? 1 : 0.4);
  const ends = [0.4, 0.397, 0.39, 0.377, 0.355, 0.325, 0.285, 0.265, 0.245];
  const stations = [...ends.map(z => -z), -0.15, 0, 0.15, ...ends.toReversed()];
  const ply = (ink, low, high, shrink, zs = stations) => loft(b, ink, zs.map(z => {
    const w = wide(z) - shrink, xs = [-1, -0.6, 0, 0.6, 1].map(t => t * w), inner = z * (1 - shrink / LONG);
    return [...xs.map(x => [x, height(z) + cup(x, z) + high, inner]), ...xs.toReversed().map(x => [x, height(z) + cup(x, z) + low, inner])];
  }));
  // Painted underside, maple, one dyed ply, maple, grip tape with a gap cut across it.
  ply('brick', 0, 0.0024, 0.0006);
  ply('parchment', 0.0022, 0.005, 0);
  ply('brick', 0.0048, 0.0064, 0.0002);
  ply('parchment', 0.0062, 0.0098, 0);
  ply('black', 0.009, 0.0108, 0.0012, [...stations.filter(z => z < 0.18), 0.183]);
  ply('black', 0.009, 0.0108, 0.0012, [0.192, ...stations.filter(z => z > 0.2)]);
  const under = Object.assign((z, x, lift = 0) => [x, height(z) + cup(x, z) - lift, z], { step: 0.05 });
  // Our own drawing below: a sun going down in stripes, scraped through where the board has slid.
  patch(b, 'parchment', under, Array.from({ length: 21 }, (_, i) => [Math.cos(i / 20 * Math.PI) * 0.064, 0.004 + Math.sin(i / 20 * Math.PI) * 0.064]), { proud: 0.0008, sunk: 0.001 });
  for (const [i, w] of [0.05, 0.035, 0.02].entries()) strip(b, 'parchment', under, [[-w * 1.15, -0.008 - i * 0.012], [w * 1.15, -0.008 - i * 0.012]], 0.006 - i * 0.0012, { proud: 0.0008, sunk: 0.001 });
  for (const [z, x, l] of [[-0.075, 0.03, 0.05], [0.09, -0.02, 0.07], [-0.09, -0.05, 0.036]]) patch(b, 'wood', under, [[z - l / 2, x - 0.003], [z + l / 2, x - 0.006], [z + l * 0.42, x + 0.004], [z - l * 0.3, x + 0.007]], { proud: 0.0011, sunk: 0.001 });
  for (const s of SIDES) truck(b, s, s * 0.183, DECK);
}

function truck(b, s, z, deck) {
  const axle = 0.0265, r = 0.0265, h = 0.0165;
  b.box('black', [0.054, 0.0035, 0.084], [0, deck - 0.0012, z]);
  b.slab('steel', [[-0.04, 0], [0.04, 0], [0.036, -0.006], [0.016, -0.0075], [0.008, -0.015], [-0.012, -0.015], [-0.02, -0.0075], [-0.036, -0.006]].map(([u, v]) => [u * s, v]), 0.05, [0, deck - 0.0028, z], [0, -HALF, 0]);
  // Hanger: thick in the middle, thin where the axle comes out. Its nose leans on the plate.
  loft(b, 'steel', [[-0.066, 0.0075, 0], [-0.05, 0.0095, 0], [-0.03, 0.011, 0.006], [-0.012, 0.0125, 0.017], [0.012, 0.0125, 0.017], [0.03, 0.011, 0.006], [0.05, 0.0095, 0], [0.066, 0.0075, 0]].map(([x, size, up]) =>
    [[-1, 0], [-0.7, -0.75], [0.7, -0.75], [1, 0], [0.62, 0.85], [-0.62, 0.85]].map(([u, v]) => [x, axle + v * size + (v > 0 ? up : 0), z + u * size])));
  const pin = t => [0, axle - 0.006 + t * 0.042, z - s * (0.021 - t * 0.012)];
  b.rod('steel', 0.0035, pin(-0.12), pin(1), 8).rod('steel', 0.0068, pin(-0.06), pin(0.05), 6);
  b.rod('brick', 0.0118, pin(0.12), pin(0.36), 14).rod('brick', 0.0118, pin(0.5), pin(0.8), 14).rod('steel', 0.0125, pin(0.36), pin(0.42), 14);
  b.rod('steel', 0.0042, [-0.1, axle, z], [0.1, axle, z], 10);
  for (const x of SIDES) {
    // Cast wheels with rounded lips, a bearing pressed in, a locknut.
    spun(b, 'paper', [[0, -h], [r * 0.62, -h], [r * 0.88, -h * 0.94], [r, -h * 0.5], [r, h * 0.5], [r * 0.88, h * 0.94], [r * 0.62, h], [r * 0.46, h * 0.8], [0, h * 0.8]], [x * 0.083, axle, z], [0, 0, -x * HALF], 28);
    b.tube('steel', r * 0.4, r * 0.4, 0.004, [x * (0.083 + h * 0.86), axle, z], [0, 0, HALF], 16);
    b.tube('steel', 0.0062, 0.0062, 0.006, [x * 0.101, axle, z], [0, 0, HALF], 6);
    for (const d of SIDES) b.tube('steel', 0.0038, 0.0048, 0.0018, [x * 0.0205, deck + 0.0112, z + d * 0.0265], [0, 0, 0], 10);
  }
}

export const GEAR = { boombox, headphones, 'spray-can': sprayCan, sketchbook, sneaker, skateboard };
