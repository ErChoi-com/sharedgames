// City kit: what stands along the kerb. Real proportions, few colours, made the way the real things are made.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, arc } from './builder.js';
import { between, loft, oblong, patch, plane, spun, strip } from './vehicle-parts.js';
import { around, boltCircle, chips, cornerBolts, pipe, roundedRect, smallPrint, wording } from './street-parts.js';

const FULL_TURN = Math.PI * 2;

/** A hose outlet looking along `way` ('x' or 'z'): flange on the barrel, threaded neck, cap with grip lugs and a five-sided nut. */
function outlet(b, radius, height, reach, turn, start) {
  const at = [0, height, 0], [, about] = turn;
  const out = (r, along, side) => { const s = Math.sin(about), c = Math.cos(about); return [s * along + c * side, height + r, c * along - s * side]; };
  spun(b, 'brick', [[0, start - 0.05], [radius * 1.35, start - 0.05], [radius * 1.35, start + 0.016], [radius * 1.24, start + 0.024], [radius * 0.92, start + 0.03], [radius * 0.92, reach - 0.055], [0, reach - 0.055]], at, [HALF, 0, -about], about ? 20 : 26);
  spun(b, 'steel', [[0, reach - 0.06], [radius * 1.14, reach - 0.06], [radius * 1.17, reach - 0.052], [radius * 1.17, reach - 0.02], [radius * 1.08, reach - 0.006], [radius * 0.62, reach + 0.006], [0, reach + 0.008]], at, [HALF, 0, -about], about ? 20 : 26);
  b.tube('steel', radius * 0.3, radius * 0.36, 0.05, out(0, reach + 0.017, 0), [HALF, 0, -about], 5);
  // Lugs for the spanner around the cap.
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) / 4 * FULL_TURN, r = radius * 1.2;
    const [x, y, z] = out(Math.sin(a) * r, reach - 0.036, Math.cos(a) * r);
    b.box('steel', [0.02, 0.026, 0.028], [x, y, z], about ? [0, about, 0] : [0, 0, a]);
  }
}

/** Chain links lying on a hanging line. */
function chain(b, ink, points) {
  points.slice(1).forEach((to, i) => {
    const from = points[i], middle = from.map((v, axis) => (v + to[axis]) / 2);
    // Every second link stands on edge, or the links could not hold each other.
    const way = to.map((v, axis) => v - from[axis]), long = Math.hypot(...way), side = Math.atan2(way[0], way[2]), fall = Math.asin(way[1] / long);
    const wide = long * 1.45, flat = i % 2 ? 0 : 1;
    const loop = Array.from({ length: 7 }, (_, k) => {
      const a = k / 7 * FULL_TURN;
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([out, up]) => {
        const r = 1 + out * 0.17, across = Math.sin(a) * wide * 0.33 * r, lift = up * wide * 0.075, z = Math.cos(a) * wide * 0.5 * r;
        return flat ? [across, lift, z] : [lift, across, z];
      });
    });
    loft(b, ink, loop, true, middle, [-fall, side, 0]);
  });
}

export function hydrant(b) {
  const barrel = 0.128;
  // The foot flange on its concrete collar, the lower barrel, and the joint that breaks away when a car hits it.
  spun(b, 'steel', [[0, 0], [0.225, 0], [0.225, 0.022], [0.212, 0.032], [0, 0.034]], [0, 0, 0], [0, 0, 0], 32);
  spun(b, 'brick', [[0, 0.02], [0.185, 0.02], [0.188, 0.026], [0.188, 0.052], [0.182, 0.06], [0.142, 0.064], [0.132, 0.074], [0.13, 0.132], [0.142, 0.14], [0.178, 0.143], [0.183, 0.149], [0.183, 0.174], [0, 0.175]], [0, 0, 0], [0, 0, 0], 32);
  spun(b, 'brick', [[0, 0.178], [0.183, 0.178], [0.183, 0.202], [0.177, 0.209], [0.142, 0.213], [barrel, 0.232], [barrel, 0.655], [0.138, 0.668], [0.168, 0.674], [0.174, 0.681], [0.174, 0.702], [0, 0.703]], [0, 0, 0], [0, 0, 0], 32);
  boltCircle(b, 'brick', 6, 0.163, 0.068, 0.015, 0.022);
  boltCircle(b, 'brick', 8, 0.163, 0.216, 0.014, 0.02, 0.5);
  // The bonnet: a flange, a dome with cast ribs, and the five-sided nut that opens the valve.
  const dome = [[0.143, 0.733], [0.142, 0.752], [0.134, 0.788], [0.117, 0.822], [0.09, 0.851], [0.06, 0.868]];
  spun(b, 'steel', [[0, 0.705], [0.174, 0.705], [0.174, 0.724], [0.168, 0.731], ...dome, [0.052, 0.872], [0.05, 0.893], [0.042, 0.899], [0, 0.9]], [0, 0, 0], [0, 0, 0], 32);
  boltCircle(b, 'steel', 8, 0.156, 0.738, 0.013, 0.022, 0.5);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * FULL_TURN, half = 0.009;
    loft(b, 'steel', dome.map(([r, y]) => [[-half, r - 0.02], [half, r - 0.02], [half * 0.7, r + 0.011], [-half * 0.7, r + 0.011]].map(([side, out]) => [Math.sin(a) * out + Math.cos(a) * side, y, Math.cos(a) * out - Math.sin(a) * side])));
  }
  b.tube('steel', 0.021, 0.027, 0.055, [0, 0.925, 0], [0, 0.3, 0], 5);
  // Two hose outlets and the big one for the engine, with a chain to each side cap.
  outlet(b, 0.074, 0.47, 0.232, [0, 0], 0.13);
  for (const s of SIDES) {
    outlet(b, 0.05, 0.525, 0.232, [0, s * HALF], 0.13);
    const from = [s * 0.205, 0.47, 0.03], to = [s * 0.105, 0.4, 0.105];
    chain(b, 'steel', between(from, to, 5).map(([x, y, z], i) => [x + s * 0.02 * Math.sin(i / 5 * Math.PI), y - 0.07 * Math.sin(i / 5 * Math.PI), z + 0.015 * Math.sin(i / 5 * Math.PI)]));
    b.box('brick', [0.02, 0.03, 0.02], [s * 0.092, 0.405, 0.092], [0, s * 0.75, 0]);
  }
  // Knocked and repainted many times: bare iron where bumpers and spanners touch.
  const skin = around(() => barrel), flange = around(() => 0.183);
  chips(b, 'steel', skin, [[0.115, 0.34, 0.017], [0.139, 0.355, 0.008], [0.1, 0.365, 0.006], [-0.13, 0.27, 0.012], [-0.29, 0.38, 0.022], [-0.335, 0.4, 0.01]]);
  chips(b, 'steel', flange, [[0.11, 0.163, 0.012], [0.135, 0.19, 0.01], [-0.17, 0.19, 0.011], [-0.3, 0.16, 0.012]]);
  // The number of the main, cast as a small plate.
  strip(b, 'steel', skin, [[-0.05, 0.604], [-0.025, 0.604], [0, 0.604], [0.025, 0.604], [0.05, 0.604]], 0.064, { proud: 0.004 });
  wording(b, 'black', (u, v, lift) => skin(u, v, lift + 0.004), '27', [0, 0.604], 0.042, { proud: 0.002, pen: 0.009 });
}

const BOX = { half: 0.3, deep: 0.29, low: 0.2, spring: 1.06 };

/** Side view of the mailbox [[z, y], ...] from the front foot over the arch to the back foot, `grow` metres larger. */
const boxSide = (grow = 0) => [[BOX.deep + grow, BOX.low - grow], ...arc(BOX.deep + grow, 0, Math.PI, 20, [0, BOX.spring]), [-BOX.deep - grow, BOX.low - grow]];

/** The rounded top of the mailbox: u runs across, v is the length along the arch from its front spring line. */
const boxArch = Object.assign((u, v, lift = 0) => {
  const a = v / BOX.deep, r = BOX.deep + lift;
  return a < 0 ? [u, BOX.spring + v, r] : [u, BOX.spring + Math.sin(a) * r, Math.cos(a) * r];
}, { step: 0.05 });

export function mailbox(b) {
  const { half, deep, low, spring } = BOX;
  const slice = (x, grow) => boxSide(grow).map(([z, y]) => [x, y, z]);
  // One sheet bent over the top, folded around the two side panels: the fold stands proud at both ends.
  loft(b, 'navy', [slice(-half + 0.012, 0), slice(half - 0.012, 0)]);
  for (const s of SIDES) loft(b, 'navy', [slice(s * (half - 0.03), 0.004), slice(s * (half - 0.024), 0.011), slice(s * (half + 0.002), 0.011), slice(s * (half + 0.007), 0.006), slice(s * (half + 0.007), -0.016), slice(s * (half - 0.012), -0.02)]);
  // Legs of folded plate, each bolted to the pavement.
  for (const x of SIDES) for (const z of SIDES) {
    const corner = [[0, 0], [-0.075, 0], [-0.075, -0.012], [-0.012, -0.012], [-0.012, -0.075], [0, -0.075]];
    loft(b, 'navy', [[0.012, 0.75], [0.1, 0.8], [low + 0.08, 1.25]].map(([y, wide]) => corner.map(([u, v]) => [x * (half - 0.006 + u * wide), y, z * (deep - 0.004 + v * wide)])));
    b.box('steel', [0.1, 0.012, 0.1], [x * (half - 0.03), 0.006, z * (deep - 0.03)]).tube('steel', 0.012, 0.012, 0.02, [x * (half - 0.045), 0.02, z * (deep + 0.002)], [0, 0.4, 0], 6);
  }
  // The drop door: a pan in the arch, hinged below, with its pull bar and the plate that says so.
  const door = oblong(-0.225, 0.055, 0.225, 0.315);
  strip(b, 'black', boxArch, [...door, door[0]], 0.012, { proud: 0.0015 });
  loft(b, 'navy', [[-0.012, 0], [0.012, 0], [0.018, 0.008]].map(([lift, inset]) => {
    const [left, foot, right, head] = [-0.222 + inset, 0.058 + inset, 0.222 - inset, 0.312 - inset];
    return [...between([left, foot], [right, foot], 4), ...between([right, foot], [right, head], 7).slice(1), ...between([right, head], [left, head], 4).slice(1), ...between([left, head], [left, foot], 7).slice(1, -1)].map(([u, v]) => boxArch(u, v, lift));
  }));
  const grip = boxArch(0, 0.27, 0.062), mount = boxArch(0, 0.27, 0.01);
  pipe(b, 'steel', 0.0105, [[-0.17, mount[1], mount[2]], [-0.17, ...grip.slice(1).map((v, i) => v - (i ? 0.012 : 0.01))], [-0.155, grip[1], grip[2]], [0.155, grip[1], grip[2]], [0.17, ...grip.slice(1).map((v, i) => v - (i ? 0.012 : 0.01))], [0.17, mount[1], mount[2]]]);
  const onDoor = (u, v, lift) => boxArch(u, v, lift + 0.018);
  patch(b, 'paper', onDoor, oblong(-0.15, 0.095, 0.15, 0.17), { proud: 0.002 });
  wording(b, 'navy', (u, v, lift) => onDoor(u, v, lift + 0.002), 'PULL', [0, 0.1325], 0.044, { proud: 0.002, pen: 0.009 });
  for (const s of SIDES) b.rod('navy', 0.012, [s * 0.19, spring + 0.045, deep + 0.012], [s * 0.1, spring + 0.045, deep + 0.012], 12);
  // The collector's door below, with its hinge, its lock and the card with the hours.
  const front = plane([0, 0, deep], [1, 0, 0], [0, 1, 0]);
  const pan = (inset, lift) => roundedRect(0.47 - inset * 2, 0.66 - inset * 2, 0.02).map(([x, y]) => front(x, y + 0.62, lift));
  loft(b, 'navy', [pan(0, -0.01), pan(0, 0.008), pan(0.008, 0.014), pan(0.034, 0.014), pan(0.042, 0.007)]);
  for (const y of [0.4, 0.84]) b.rod('navy', 0.011, [-0.242, y - 0.045, deep + 0.01], [-0.242, y + 0.045, deep + 0.01], 12);
  b.tube('steel', 0.023, 0.026, 0.014, [0.182, 0.655, deep + 0.012], [HALF, 0, 0], 20).box('black', [0.004, 0.017, 0.004], [0.182, 0.655, deep + 0.0195]);
  const card = (u, v, lift) => front(u, v, lift + 0.007);
  patch(b, 'steel', card, oblong(-0.14, 0.735, 0.1, 0.9), { proud: 0.003 });
  patch(b, 'paper', card, oblong(-0.133, 0.742, 0.093, 0.893), { proud: 0.005 });
  const print = (u, v, lift) => card(u, v, lift + 0.005);
  patch(b, 'rust', print, oblong(-0.133, 0.862, 0.093, 0.893), { proud: 0.0015 });
  smallPrint(b, 'navy', print, [-0.12, -0.03], 0.845, 5, 0.021);
  smallPrint(b, 'navy', print, [-0.005, 0.08], 0.845, 5, 0.021);
  // The word on both sides; one of them wears a tag that was half scrubbed off.
  for (const s of SIDES) {
    const side = plane([s * (half - 0.012), 0, 0], [0, 0, -s], [0, 1, 0]);
    wording(b, 'paper', side, 'MAIL', [0, 0.98], 0.12, { pen: 0.027 });
    strip(b, 'paper', side, [[-0.2, 0.875], [0.2, 0.875]], 0.018, { proud: 0.003 });
    strip(b, 'navy', side, [[-0.27, low + 0.03], [0.27, low + 0.03]], 0.05, { proud: 0.008 });
    for (const z of [-0.2, 0, 0.2]) cornerBolts(b, 'navy', (u, v, lift) => side(u, v, lift + 0.008), [z, low + 0.03], [0, 0], 0.01);
  }
  const tagged = plane([half - 0.012, 0, 0], [0, 0, -1], [0, 1, 0]);
  strip(b, 'steel', tagged, [[-0.18, 0.52], [-0.15, 0.7], [-0.11, 0.55], [-0.07, 0.69], [-0.03, 0.53], [0.03, 0.5], [0.07, 0.6], [0.02, 0.66], [-0.01, 0.6], [0.08, 0.54], [0.13, 0.72], [0.14, 0.52], [0.2, 0.6], [0.17, 0.45], [-0.12, 0.44]], [0.014, 0.024, 0.02, 0.025, 0.024, 0.018, 0.022, 0.024, 0.02, 0.018, 0.024, 0.02, 0.018, 0.026, 0.006], { proud: 0.002 });
}
