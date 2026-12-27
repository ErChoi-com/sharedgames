// City kit: a leather high-top, worn in. The upper is one surface of horizontal slices; every panel is sewn onto it.
// Metres, y up, standing on y = 0, toe to +z.
import { SIDES } from './builder.js';
import { cord, curve, panel } from './gear-parts.js';
import { flow, loft, strip } from './vehicle-parts.js';

// By height: where a slice ends in front and behind, and how much of the foot's width it has.
const FRONT = [[0.02, 0.148], [0.036, 0.157], [0.044, 0.157], [0.051, 0.15], [0.057, 0.137], [0.0625, 0.119], [0.0685, 0.099], [0.077, 0.079], [0.088, 0.06], [0.105, 0.04], [0.125, 0.019], [0.14, 0.008], [0.16, 0.002]];
const BACK = [[0.02, -0.136], [0.05, -0.14], [0.08, -0.135], [0.11, -0.127], [0.135, -0.129], [0.16, -0.135]];
const SHARE = [[0.02, 0.97], [0.045, 1], [0.065, 0.95], [0.09, 0.88], [0.12, 0.9], [0.145, 0.99], [0.16, 0.97]];
const HALF_WIDTH = [[-0.14, 0.034], [-0.1, 0.036], [-0.045, 0.034], [0.02, 0.041], [0.07, 0.049], [0.11, 0.048], [0.16, 0.041]];
const TOP = 0.15, FINE = 1e-4;

const soft = t => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
/** Toe and heel leave the ground a little, so that the foot can roll. */
const spring = z => 0.012 * Math.max(0, (z - 0.06) / 0.1) ** 2 + 0.003 * Math.max(0, (-0.1 - z) / 0.04) ** 2;

/** A point of the bare upper. `a` runs around it from the toe (0) to the heel (pi, -pi). */
function skin(a, y) {
  const front = flow(FRONT, y), back = flow(BACK, y), z = back + (front - back) * (1 + Math.cos(a)) / 2;
  const inner = Math.sin(a) < 0 ? 0.004 * Math.exp(-(((z - 0.0) / 0.05) ** 2)) : 0;      // the arch of the foot
  const x = Math.sign(Math.sin(a)) * (Math.abs(Math.sin(a)) ** 0.8 * flow(HALF_WIDTH, z) * flow(SHARE, y) - inner);
  // The top line dips below the ankle and rises at the laces and the heel.
  const line = soft((y - 0.105) / 0.045) * (0.006 * Math.cos(2 * a) + 0.004 * Math.cos(a));
  return [x + 0.006 * soft((z - 0.03) / 0.12) * -1, y + spring(z) + line, z];
}

/** The upper as a surface: u is `a`, v is height. */
const upper = Object.assign((a, y, lift = 0) => {
  const p = skin(a, y), [q, r] = [skin(a + FINE * 10, y), skin(a, y + FINE)].map(other => other.map((v, i) => v - p[i]));
  const n = [q[1] * r[2] - q[2] * r[1], q[2] * r[0] - q[0] * r[2], q[0] * r[1] - q[1] * r[0]], l = Math.hypot(...n) || 1;
  return p.map((v, i) => v + n[i] / l * lift);
}, { step: 0.4 });

const angleAt = (z, y) => Math.acos(Math.min(1, Math.max(-1, 2 * (z - flow(BACK, y)) / (flow(FRONT, y) - flow(BACK, y)) - 1)));
/** The outer or inner side as drawn from the side: u is z, v is height. */
const flank = s => Object.assign((z, y, lift) => upper(s * angleAt(z, y), y, lift), { step: 0.012 });
/** The instep as seen from the front: u is the distance from the middle, v is height. */
function angleOf(x, y) {
  let low = 0, high = Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (Math.abs(Math.sin(middle)) ** 0.8 * flow(HALF_WIDTH, flow(FRONT, y)) * flow(SHARE, y) < Math.abs(x)) low = middle;
    else high = middle;
  }
  return Math.sign(x) * low;
}
const instep = Object.assign((x, y, lift) => upper(angleOf(x, y), y, lift), { step: 0.007 });

/** Angles that cut a slice into sides of equal length. Panels bend at the same angles, or they would sink into the upper. */
const AROUND = (() => {
  const sides = 40, fine = Array.from({ length: 2001 }, (_, i) => i / 2000 * Math.PI * 2), metres = [0];
  fine.slice(1).forEach((a, i) => { const [p, q] = [skin(fine[i], 0.05), skin(a, 0.05)]; metres.push(metres[i] + Math.hypot(p[0] - q[0], p[2] - q[2])); });
  return Array.from({ length: sides }, (_, i) => fine[metres.findIndex(m => m >= metres.at(-1) * i / sides)]);
})();
/** Those angles from `from` to `to`, from the toe in both directions. */
const turning = (from, to) => [...AROUND.map(a => a - Math.PI * 2), ...AROUND].filter(a => a >= from && a <= to);

/** A loop of the sole: `y` above the ground, `out` beyond the upper. */
const solePlan = (y, out) => AROUND.map(a => {
  const [x, , z] = upper(a, 0.036, 0), length = Math.hypot(x, z * 0.35) || 1;
  const px = x + x / length * out, pz = z + z * 0.35 / length * out * 1.1;
  return [px, y + spring(pz), pz];
});

function sole(b) {
  loft(b, 'wood', [[0, 0], [0.0025, 0.0055], [0.0072, 0.006], [0.0075, 0]].map(level => solePlan(...level)));
  const thick = loop => loop.map(([x, y, z]) => [x, y > 0.019 ? y + 0.006 * soft((0.04 - z) / 0.12) : y, z]);
  // The groove near the upper edge is where the sole is stitched on.
  loft(b, 'paper', [[0.0065, 0.0062], [0.0195, 0.0055], [0.0203, 0.0037], [0.0217, 0.0037], [0.0225, 0.005], [0.0275, 0.0042], [0.029, 0.0018], [0.029, -0.008]].map(level => thick(solePlan(...level))));
  // The tread climbs a little way up the toe.
  const toe = (a, y, lift) => { const p = upper(a, 0.036, lift + 0.0062); return [p[0], y + spring(p[2]), p[2]]; };
  const turn = turning(-0.75, 0.75);
  panel(b, 'wood', toe, turn.map(a => [a, 0.006]), turn.map(a => [a, 0.0185 - 0.01 * (a / 0.75) ** 4]), { across: 1, proud: 0.0016 });
}

function body(b) {
  const slices = [0.022, 0.036, 0.044, 0.051, 0.057, 0.0625, 0.0685, 0.077, 0.088, 0.105, 0.12, 0.135, 0.146];
  loft(b, 'paper', [...slices.map(y => [y, 0]), [TOP, -0.002]].map(([y, lift]) => AROUND.map(a => upper(a, y, lift))));
  // The padded lining rolls over the edge and goes down inside.
  loft(b, 'parchment', [[0.146, 0.0002], [TOP + 0.001, -0.0005], [TOP + 0.0035, -0.004], [TOP + 0.001, -0.0085], [0.138, -0.01], [0.13, -0.0085], [TOP - 0.002, -0.003]].map(([y, lift]) => AROUND.map(a => upper(a, y, lift))), true);
}

function overlays(b) {
  const ink = 'brick', turn = turning(-1.35, 1.35), cap = a => 0.053 - 0.021 * soft((Math.abs(a) - 0.35) / 1);
  panel(b, ink, upper, turn.map(a => [a, 0.023]), turn.map(a => [a, cap(a)]), { across: 5 });
  strip(b, ink, upper, turning(-1.1, 1.1).map(a => [a, cap(a) - 0.004]), 0.0012, { proud: 0.0029, sunk: 0.001 });
  // Heel counter, wrapped around the back.
  const tab = turning(Math.PI - 0.38, Math.PI + 0.38), heel = turning(2.15, Math.PI * 2 - 2.15), counter = a => 0.05 + 0.04 * soft((1 - Math.abs(a - Math.PI)) / 0.75);
  panel(b, ink, upper, heel.map(a => [a, 0.026]), heel.map(a => [a, counter(a)]), { across: 4 });
  panel(b, ink, upper, tab.map(a => [a, 0.08]), tab.map(a => [a, 0.147]), { across: 5, proud: 0.0028 });
  for (const s of SIDES) {
    // The stay that holds the eyelets, from the toe box up to the ankle, and the cuff it runs into.
    const rows = [0.074, 0.083, 0.09, 0.1, 0.11, 0.12, 0.128, 0.137, 0.147];
    const outer = y => angleAt(flow(FRONT, y) - flow([[0.074, 0.034], [0.09, 0.046], [0.11, 0.041], [0.122, 0.042], [0.132, 0.075], [0.147, 0.09]], y), y);
    panel(b, ink, upper, rows.map(y => [s * angleOf(0.0145, y), y]), rows.map(y => [s * outer(y), y]), { proud: 0.0026 });
    // The saddle that pulls the laces down to the arch, with a seam along its front edge.
    const side = flank(s), down = [0.117, 0.1, 0.086, 0.074, 0.062, 0.05, 0.038, 0.026];
    const fore = y => 0.016 + 0.012 * soft((0.075 - y) / 0.05), aft = y => -0.022 - 0.03 * soft((0.1 - y) / 0.07);
    panel(b, ink, side, down.map(y => [aft(y), y]), down.map(y => [fore(y), y]), { across: 3 });
    for (const [edge, inset] of [[fore, -0.004], [aft, 0.004]]) strip(b, ink, side, down.slice(1).map(y => [edge(y) + inset, y]), 0.0012, { proud: 0.0029, sunk: 0.001 });
  }
  const bar = turning(-0.62, 0.62);
  panel(b, ink, upper, bar.map(a => [a, 0.07]), bar.map(a => [a, 0.0765]), { across: 2, proud: 0.0026 });
  // Punched holes on the toe box.
  for (const [row, x] of [0.0575, 0.0615, 0.0655].flatMap((y, i) => [-2, -1, 0, 1, 2].slice(i).map(k => [y, (k - i / 2) * 0.0085]))) {
    panel(b, 'wood', instep, [[x - 0.0011, row], [x - 0.0011, row + 0.0009]], [[x + 0.0011, row], [x + 0.0011, row + 0.0009]], { across: 1, proud: 0.0007 });
  }
}

function tongue(b) {
  // Padded; it lies under the laces and stands up freely above the ankle.
  const line = [...[0.0735, 0.09, 0.105, 0.12, 0.135, 0.147].map(y => instep(0, y, 0.0005)), [-0.001, 0.166, 0.001], [-0.001, 0.175, 0.0035], [-0.001, 0.179, 0.004]];
  const half = [0.017, 0.018, 0.021, 0.024, 0.027, 0.03, 0.033, 0.0325, 0.027], thick = [0.002, 0.003, 0.004, 0.005, 0.006, 0.008, 0.0095, 0.008, 0.004];
  const lie = (x, i, lift) => { const [cx, y, z] = line[i], bend = (x / 0.033) ** 2; return [cx + x, y + lift * 0.35, z + lift - bend * 0.013]; };
  loft(b, 'paper', line.map((_, i) => {
    const xs = [-1, -0.85, -0.5, 0, 0.5, 0.85, 1].map(t => t * half[i]), fat = x => thick[i] * (1 - (x / half[i]) ** 4 * 0.75);
    return [...xs.map(x => lie(x, i, fat(x) - 0.001)), ...xs.toReversed().map(x => lie(x, i, -0.0035))];
  }));
  const label = (x, v, lift) => { const [, y, z] = line[6], up = (v + 0.004) / 0.011; return [x - 0.001, y + 0.011 * up + lift * 0.3, z + 0.0035 * up + 0.0085 - (x / 0.033) ** 2 * 0.013 + lift]; };
  panel(b, 'brick', label, [[-0.014, -0.012], [-0.014, 0.004]], [[0.014, -0.012], [0.014, 0.004]], { across: 4, proud: 0.0012 });
}

function laces(b) {
  const rows = [0.0795, 0.0885, 0.097, 0.1065, 0.117, 0.128, 0.139], reach = 0.0205;
  for (const y of rows) for (const s of SIDES) {
    const x = s * (reach + 0.001);
    panel(b, 'wood', instep, [[x - 0.0024, y - 0.0016], [x - 0.0024, y + 0.0016]], [[x + 0.0024, y - 0.0016], [x + 0.0024, y + 0.0016]], { across: 1, proud: 0.0034 });
  }
  const ribbon = (from, to, over) => {
    const line = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]; });
    const loops = line.map(([x, y], i) => {
      const t = i / 5, lift = 0.0032 + (0.0045 + over) * Math.sin(Math.PI * t) ** 0.6, tall = 0.0031 * (i % 5 ? 1 : 0.75);
      return [instep(x, y - tall, lift - 0.0014), instep(x, y - tall, lift), instep(x, y + tall, lift), instep(x, y + tall, lift - 0.0014)];
    });
    loft(b, 'paper', loops);
  };
  ribbon([-reach, rows[0]], [reach, rows[0]], 0);
  rows.slice(1).forEach((y, i) => {
    ribbon([-reach, rows[i]], [reach, y], i % 2 ? 0 : 0.0022);
    ribbon([reach, rows[i]], [-reach, y], i % 2 ? 0.0022 : 0);
  });
  // A bow, pulled tight and a little uneven.
  const [, ky, kz] = instep(0, 0.1395, 0.0125), strap = { sides: 6, flat: 0.34, up: [0, 0.35, 1] };
  cord(b, 'paper', curve([[-0.0065, ky + 0.0005, kz - 0.001], [0, ky + 0.0015, kz + 0.0025], [0.0065, ky, kz - 0.001]], 4), [0.004, 0.0052, 0.0052, 0.0052, 0.004], { sides: 8, flat: 0.8 });
  cord(b, 'paper', curve([[0.003, ky, kz], [0.019, ky + 0.009, kz + 0.002], [0.036, ky + 0.002, kz - 0.007], [0.041, ky - 0.012, kz - 0.012], [0.031, ky - 0.011, kz - 0.004], [0.003, ky, kz + 0.001]], 12), 0.003, strap);
  cord(b, 'paper', curve([[-0.003, ky, kz], [-0.02, ky + 0.006, kz + 0.003], [-0.036, ky - 0.004, kz - 0.006], [-0.038, ky - 0.018, kz - 0.009], [-0.028, ky - 0.014, kz - 0.001], [-0.003, ky, kz + 0.001]], 12), 0.003, strap);
  const ends = [[[0.003, ky, kz], [0.012, ky - 0.01, kz + 0.009], [0.027, ky - 0.032, kz + 0.018], [0.0375, ky - 0.05, kz + 0.018]], [[-0.003, ky, kz], [-0.01, ky - 0.012, kz + 0.01], [-0.02, ky - 0.03, kz + 0.022], [-0.034, ky - 0.044, kz + 0.022]]];
  for (const end of ends) {
    const line = curve(end, 9);
    cord(b, 'paper', line, line.map((_, i) => (i > 7 ? 0.0016 : 0.0029)), strap);
  }
}

export function sneaker(b) {
  sole(b);
  body(b);
  overlays(b);
  tongue(b);
  laces(b);
}
