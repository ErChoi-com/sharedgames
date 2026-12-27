// City kit: a bound sketchbook, open and leaning on a tin of pens. Black boards, thick paper, drawings in ink and one marker.
// Metres, y up, standing on y = 0, front facing +z.
import { SIDES } from './builder.js';
import { cord, curve, panel } from './gear-parts.js';
import { flow, loft, patch, spun, strip } from './vehicle-parts.js';

const PAGE = 0.148, HIGH = 0.21, LEAN = 0.5;           // of a page; radians the book leans back
const FOOT = [0.0045, 0.03];                           // height and depth of the lower edge of the boards
const BULGE = [[0, 0.003], [0.012, 0.0105], [0.035, 0.0125], [0.08, 0.0105], [0.15, 0.0065]];      // paper above the boards, from the fold outwards

/** The open book as a surface: u to the right of the fold, v up from the lower edge, lift towards the reader. */
const book = (u, v, lift = 0) => {
  const back = Math.abs(u) * 0.1;                      // the halves close a little towards the reader
  return [u * 0.995, FOOT[0] + v * Math.cos(LEAN) + (lift + back) * Math.sin(LEAN), FOOT[1] - v * Math.sin(LEAN) + (lift + back) * Math.cos(LEAN)];
};
const thick = u => flow(BULGE, Math.abs(u));
/** The paper of one page, on which the drawings lie. */
const paper = Object.assign((u, v, lift = 0) => book(u, v, thick(u) + lift), { step: 0.012 });

function boards(b) {
  for (const s of SIDES) {
    const x = [0.006, PAGE + 0.004];
    loft(b, 'black', x.map(u => [[-0.003, 0], [HIGH + 0.003, 0], [HIGH + 0.003, -0.0028], [-0.003, -0.0028]].map(([v, lift]) => book(s * u, v, lift))));
    // The block of pages; its outer edge fans out a little.
    const edge = [0.0008, 0.012, 0.035, 0.08, 0.115, PAGE - 0.002];
    loft(b, 'paper', edge.map(u => [[0, 0.0002], [0, thick(u)], [HIGH - 0.001, thick(u)], [HIGH - 0.001, 0.0002]].map(([v, lift]) => book(s * u, v, lift))));
    for (const [i, shift] of [0.0022, 0.0042].entries()) {
      loft(b, 'parchment', [0.05, 0.1, PAGE - 0.0014].map(u => [[-0.0006, shift - 0.0003], [-0.0006, shift + 0.0003], [HIGH - 0.0004, shift + 0.0003], [HIGH - 0.0004, shift - 0.0003]].map(([v, lift]) => book(s * (u + i * 0.0002), v, lift))));
    }
  }
  loft(b, 'black', [[-0.003], [HIGH + 0.003]].map(([v]) => [[-0.0075, 0], [0.0075, 0], [0.0075, -0.0034], [-0.0075, -0.0034]].map(([u, lift]) => book(u, v, lift))));
  // One loose leaf curls away from the right-hand page at its upper corner.
  const curl = (u, v, lift) => book(u, v, thick(u) + lift + 0.0006 + 0.011 * Math.max(0, (u - 0.085) / 0.063 + (v - 0.15) / 0.06 - 0.75) ** 2);
  const rows = Array.from({ length: 9 }, (_, i) => HIGH * i / 8 - 0.001);
  panel(b, 'paper', curl, rows.map(v => [0.012, v]), rows.map(v => [PAGE - 0.003, v]), { across: 8, proud: 0.0006, sunk: 0.0004 });
  return curl;
}

/** A pen line through [[u, v], ...], given in shares of a page. Its ends run out thin. */
function pen(b, lie, page, points, width = 0.0016, straight = false) {
  // A slow hand: bent lines are drawn as curves, corners stay corners when asked.
  const shape = points.length > 4 && !straight ? curve(points.map(([x, y]) => [x, y, 0]), points.length * 2) : points;
  const line = shape.map(([x, y]) => page(x, y));
  strip(b, 'black', lie, line, line.map((_, i) => width * (0.3 + 0.45 * Math.min(1, 3 * i / line.length, 3 * (line.length - 1 - i) / line.length))), { proud: 0.0008, sunk: 0.0004 });
}

function rooftops(b, lie) {
  // Right-hand page: a water tank on its legs above a row of roofs, seen from below. One wash of marker behind it.
  const page = (x, y) => [0.016 + x * 0.122, 0.012 + y * 0.18], line = (points, width, straight) => pen(b, lie, page, points, width, straight);
  const wash = outline => patch(b, 'rust', lie, outline.map(([x, y]) => page(x, y)), { proud: 0.0004, sunk: 0.0004 });
  wash([[0.3, 0.52], [0.64, 0.5], [0.65, 0.76], [0.47, 0.88], [0.29, 0.77]]);
  line([[0.29, 0.77], [0.3, 0.51], [0.47, 0.49], [0.65, 0.505], [0.65, 0.76]], 0.002, true);
  line([[0.25, 0.765], [0.36, 0.83], [0.475, 0.91], [0.58, 0.83], [0.69, 0.755], [0.47, 0.745], [0.25, 0.765]], 0.0022, true);
  for (const y of [0.57, 0.67]) line([[0.295, y + 0.01], [0.47, y - 0.01], [0.65, y + 0.005]], 0.0013);
  for (const x of [0.38, 0.47, 0.56]) line([[x, 0.74], [x + 0.004, 0.5]], 0.0009);
  for (const [top, foot] of [[0.33, 0.29], [0.44, 0.43], [0.52, 0.53], [0.62, 0.665]]) line([[top, 0.5], [foot, 0.27]], 0.0018);
  for (let i = 0; i < 7; i++) line([[0.545 + i * 0.014, 0.735 - i * 0.008], [0.535 + i * 0.014, 0.52 + i * 0.006]], 0.0009);
  line([[0.325, 0.47], [0.525, 0.3]], 0.0011);
  line([[0.625, 0.47], [0.43, 0.3]], 0.0011);
  line([[0.0, 0.2], [0.12, 0.2], [0.12, 0.27], [0.73, 0.265], [0.73, 0.33], [0.86, 0.33], [0.86, 0.23], [1, 0.225]], 0.0024, true);
  line([[0.12, 0.26], [0.115, 0.02]], 0.0015);
  line([[0.73, 0.26], [0.735, 0.04]], 0.0015);
  for (const x of [0.2, 0.38, 0.56]) for (const y of [0.15, 0.03]) patch(b, 'black', lie, [[x, y], [x + 0.08, y - 0.004], [x + 0.082, y + 0.07], [x + 0.002, y + 0.075]].map(p => page(...p)), { proud: 0.0008, sunk: 0.0004 });
  line([[0.8, 0.33], [0.8, 0.47]], 0.0014);
  for (const [x, y] of [[0.72, 0.455], [0.74, 0.425], [0.76, 0.395]]) line([[x, y], [1.6 - x, y - 0.012]], 0.0011);
  line([[0.05, 0.74], [0.09, 0.765], [0.13, 0.745], [0.165, 0.77]], 0.0012);
  line([[0.12, 0.84], [0.155, 0.86], [0.185, 0.842], [0.215, 0.862]], 0.0012);
}

function studies(b) {
  // Left-hand page: a pigeon, drawn twice as large as the notes under it.
  const page = (x, y) => [-0.138 + x * 0.122, 0.012 + y * 0.18], line = (points, width) => pen(b, paper, page, points, width);
  patch(b, 'rust', paper, [[0.3, 0.6], [0.4, 0.52], [0.56, 0.52], [0.72, 0.6], [0.55, 0.69], [0.4, 0.71]].map(p => page(...p)), { proud: 0.0004, sunk: 0.0004 });
  line([[0.215, 0.83], [0.25, 0.872], [0.315, 0.875], [0.35, 0.835], [0.36, 0.775], [0.46, 0.735], [0.62, 0.68], [0.78, 0.6], [0.95, 0.545]], 0.0024);
  line([[0.215, 0.83], [0.225, 0.76], [0.19, 0.67], [0.215, 0.56], [0.31, 0.485], [0.47, 0.455], [0.62, 0.495], [0.74, 0.55], [0.93, 0.525]], 0.0022);
  line([[0.222, 0.838], [0.155, 0.808], [0.218, 0.806]], 0.0017);
  line([[0.36, 0.7], [0.33, 0.6], [0.42, 0.53], [0.6, 0.55], [0.8, 0.59]], 0.0015);
  line([[0.45, 0.6], [0.56, 0.575], [0.7, 0.592]], 0.0012);
  line([[0.46, 0.65], [0.56, 0.62], [0.68, 0.625]], 0.0012);
  patch(b, 'black', paper, [[0.262, 0.832], [0.285, 0.828], [0.29, 0.848], [0.268, 0.852]].map(p => page(...p)), { proud: 0.0008, sunk: 0.0004 });
  for (let i = 0; i < 7; i++) line([[0.24 + i * 0.035, 0.58 - i * 0.014], [0.265 + i * 0.035, 0.545 - i * 0.013]], 0.0011);
  for (const x of [0.4, 0.5]) {
    line([[x, 0.46], [x + 0.012, 0.37]], 0.0014);
    line([[x - 0.055, 0.355], [x + 0.012, 0.372], [x + 0.06, 0.35]], 0.0013);
  }
  line([[0.12, 0.35], [0.3, 0.34], [0.72, 0.345], [0.9, 0.335]], 0.0012);
  // Notes to self, as lines nobody can read.
  const words = [[0.2, 0.1, 0.17, 0.09, 0.15], [0.09, 0.22, 0.12, 0.16], [0.16, 0.08, 0.2, 0.13, 0.07], [0.13, 0.18]];
  words.forEach((row, i) => {
    let x = 0.1;
    for (const long of row) {
      line([[x, 0.23 - i * 0.055], [x + long, 0.227 - i * 0.055 + 0.004 * Math.sin(x * 30)]], 0.0015);
      x += long + 0.035;
    }
  });
}

function tin(b) {
  // A food tin without its label holds the pens and holds the book up.
  const at = [0.012, 0, -0.092], r = 0.036, high = 0.108;
  const ribs = [0.03, 0.042, 0.054, 0.066].flatMap(y => [[r, y], [r - 0.0012, y + 0.004], [r, y + 0.008]]);
  spun(b, 'steel', [[0, 0.002], [r - 0.001, 0.002], [r + 0.001, 0], [r + 0.001, 0.003], [r, 0.005], ...ribs, [r, high - 0.004], [r + 0.0012, high - 0.002], [r + 0.0004, high], [r - 0.0014, high - 0.001], [r - 0.0014, 0.008], [0, 0.008]], at, [0, 0, 0], 32);
  // [ink, thickness, foot x z, top x z, length, point ink]
  const pens = [['wood', 0.0037, [0.016, 0.012], [0.03, 0.008], 0.178, 'black'], ['black', 0.0052, [-0.014, 0.006], [-0.022, -0.018], 0.15, 'steel'], ['rust', 0.0062, [0.004, -0.014], [0.006, -0.026], 0.142, 'black'], ['wood', 0.0037, [-0.008, 0.016], [-0.03, 0.01], 0.164, 'steel']];
  for (const [ink, thick, foot, top, long, tip] of pens) {
    const from = [at[0] + foot[0], 0.012, at[2] + foot[1]], to = [at[0] + top[0], 0.12, at[2] + top[1]], l = Math.hypot(...to.map((v, i) => v - from[i]));
    const spot = d => from.map((v, i) => v + (to[i] - v) * d / l);
    b.rod(ink, thick, spot(0), spot(long), 12);
    b.rod(tip, thick * 1.02, spot(long - 0.034), spot(long - 0.03), 12);
    b.rod(tip, thick * (tip === 'steel' ? 1.06 : 0.8), spot(long), spot(long + 0.009), 12);
  }
}

export function sketchbook(b) {
  const loose = boards(b);
  rooftops(b, Object.assign((u, v, lift) => loose(u, v, lift + 0.0006), { step: 0.014 }));
  studies(b);
  tin(b);
  // The ribbon hangs out at the foot; a pen without its cap lies in front.
  cord(b, 'rust', curve([book(0.001, 0.1, 0.0075), book(0.002, 0.01, 0.0075), [0.004, 0.0085, 0.043], [0.01, 0.0012, 0.056], [0.024, 0.0012, 0.078]], 12), 0.0028, { sides: 4, flat: 0.25, up: [0, 0.5, 1] });
  const lying = [0.105, 0.0056, 0.085], way = [-0.93, 0, 0.37], along = d => lying.map((v, i) => v + way[i] * d);
  b.rod('black', 0.0052, along(-0.06), along(0.05), 14).rod('steel', 0.0054, along(-0.03), along(-0.027), 14);
  loft(b, 'steel', [[0.05, 0.0042], [0.062, 0.0018], [0.067, 0.0006]].map(([d, r]) => Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2, [x, y, z] = along(d); return [x + 0.37 * Math.cos(a) * r, y + Math.sin(a) * r, z + 0.93 * Math.cos(a) * r]; })));
}
