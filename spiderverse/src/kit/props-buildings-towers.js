// City kit: two pieces of skyscraper. A glass storey block that repeats upwards, and the stepped top of an old stone tower.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES } from './builder.js';
import { chance, facing, wallAt } from './building-parts.js';
import { glare, oblong, patch, spun } from './vehicle-parts.js';

const STOREY = 4;

// Panes of the four sides, floor by floor from below: # lit room, = blind half down, - blind low, / open flap, * a glint, . plain.
const OFFICES = [['.=*..#', '..*=..', '#..-..'], ['..-.*.', '=..*..', '.*/..='], ['.#..=.', '..-..*', '..=.*.'], ['*..=..', '.*..#.', '..=.-.']];

/** Three storeys of curtain wall. The top meets the bottom of the next piece. */
export function glassTower(b) {
  const height = 3 * STOREY, face = 5.54, run = 10.5, bays = 6, bay = run / bays, room = 1.15, sill = 1.02, head = 3.72;
  b.box('black', [2 * (face - room), height, 2 * (face - room)], [0, height / 2, 0]);
  for (let floor = 0; floor < 3; floor++) b.box('steel', [2 * face - 0.12, 0.42, 2 * face - 0.12], [0, floor * STOREY + 0.21, 0]);
  OFFICES.forEach((floors, side) => {
    const w = facing(b, side * HALF, [0, 0, 0]);
    floors.forEach((row, floor) => {
      const base = floor * STOREY;
      [...row].forEach((kind, i) => {
        const x = (i - (bays - 1) / 2) * bay, wide = bay - 0.08, seed = side * 40 + floor * 9 + i;
        // No two panes hang quite in one plane; that is what makes a glass wall glitter.
        const swing = [(chance(seed) - 0.5) * 0.012, (chance(seed + 50) - 0.5) * 0.03, 0];
        w.box('navy', [wide, sill, 0.07], [x, base + sill / 2, face - 0.02]).box('navy', [wide, STOREY - head, 0.07], [x, base + (STOREY + head) / 2, face - 0.02]);
        if (kind === '#') return office(w, x, base, bay, face - room, seed);
        if (kind === '/') {
          w.box('glass', [wide, 1.55, 0.05], [x, base + sill + 0.78, face]);
          w.box('black', [wide, 1.1, 0.04], [x, base + head - 0.55, face - 0.05]).box('glass', [wide - 0.06, 1.1, 0.05], [x, base + head - 0.6, face + 0.17], [-0.32, 0, 0]);
          return;
        }
        w.box('glass', [wide, head - sill, 0.06], [x, base + (head + sill) / 2, face], swing);
        const pane = wallAt(face + 0.055);
        if ('=-'.includes(kind)) patch(w, 'steel', pane, oblong(x - wide / 2 + 0.04, base + head - (kind === '=' ? 1.1 : 2.0) - 0.3 * chance(seed + 3), x + wide / 2 - 0.04, base + head - 0.03), { proud: 0.004, sunk: 0.05 });
        if (kind === '*') glare(w, pane, base + sill + 0.05, base + head - 0.05, [[x - 0.78, x - 0.42, 0.85], [x - 0.24, x - 0.12, 0.85]]);
      });
      // Transoms, and a slab edge that catches the light.
      w.box('steel', [run, 0.1, 0.2], [0, base + sill + 0.02, face + 0.05]).box('steel', [run, 0.12, 0.24], [0, base + head + 0.05, face + 0.06]);
      // Blades against the sun cast a hard band of shade on every floor.
      for (const out of [0.24, 0.4]) w.box('steel', [run + 0.3, 0.05, 0.11], [0, base + head + 0.1, face + out]);
      for (let i = 0; i <= 3; i++) w.box('steel', [0.05, 0.07, 0.42], [(i - 1.5) * bay * 2, base + head + 0.05, face + 0.22]);
    });
    for (let i = 0; i <= bays; i++) w.box('steel', [i % bays ? 0.09 : 0.16, height, i % 3 ? 0.26 : 0.4], [(i - bays / 2) * bay, height / 2, face + 0.06]);
    // Set-back corner with a round column standing free in front of it, held at every floor.
    w.box('glass', [0.36, height, 0.36], [face - 0.36, height / 2, face - 0.36]);
    spun(w, 'steel', [[0, 0], [0.19, 0], [0.19, height], [0, height]], [face - 0.02, 0, face - 0.02], [0, 0, 0], 12);
    for (let floor = 0; floor < 3; floor++) {
      w.tube('steel', 0.25, 0.25, 0.42, [face - 0.02, floor * STOREY + 0.21, face - 0.02], [0, 0, 0], 12);
      w.box('steel', [0.5, 0.3, 0.12], [face - 0.24, floor * STOREY + 0.21, face - 0.24], [0, -Math.PI / 4, 0]);
    }
  });
}

/** Someone still at work: a lit wall, a ceiling, a desk with its screen, a cupboard. */
function office(w, x, base, bay, back, seed) {
  w.box('lampYellow', [bay, 3.4, 0.05], [x, base + 2.1, back + 0.02]).box('navy', [bay, 0.24, 0.95], [x, base + 3.84, back + 0.55]);
  for (const s of SIDES) w.box('navy', [0.06, 3.5, 0.98], [x + s * (bay / 2 - 0.03), base + 2.1, back + 0.54]);
  const flip = chance(seed) > 0.5 ? 1 : -1;
  w.box('black', [1.05, 0.07, 0.5], [x + flip * 0.24, base + 1.22, back + 0.5]).box('black', [0.5, 0.34, 0.05], [x + flip * 0.34, base + 1.5, back + 0.45]);
  w.box('black', [0.46, 1.9, 0.3], [x - flip * 0.6, base + 1.3, back + 0.22]).box('black', [0.05, 0.5, 0.05], [x + flip * 0.34, base + 1.3, back + 0.4]);
}

const STONE = 'parchment', COPPER = 'teal';

/** One storey block of the stone tower: piers run up past its edge, windows sit in shadow between them. */
function tier(b, { width, base, height, bays, storeys }, level) {
  const half = width / 2, corner = width * 0.1, run = width - corner * 2, bay = run / bays, pier = bay * 0.36, step = height / storeys, roof = base + height;
  b.box('glass', [width - 0.5, height, width - 0.5], [0, base + height / 2, 0]).box(STONE, [width - 0.7, 0.3, width - 0.7], [0, roof - 0.1, 0]);
  for (let side = 0; side < 4; side++) {
    const w = facing(b, side * HALF, [0, 0, 0]);
    // Corner blocks with a chamfer and a stepped head.
    w.hull(STONE, [[0, 0], [corner, 0], [corner, corner * 0.6], [corner * 0.6, corner], [0, corner]].flatMap(([x, z]) => [[half - corner + x, base, half - corner + z], [half - corner + x, roof - 0.35, half - corner + z]]));
    w.box(STONE, [corner * 0.8, 0.9, corner * 0.8], [half - corner * 0.55, roof - 0.1, half - corner * 0.55]).box(STONE, [corner * 0.5, 0.7, corner * 0.5], [half - corner * 0.6, roof + 0.6, half - corner * 0.6]);
    for (let i = 0; i <= bays; i++) {
      const x = -run / 2 + i * bay, main = i % 2 === bays / 2 % 2;
      if (i === 0 || i === bays) continue;
      w.box(STONE, [pier, height + (main ? 0.5 : 0.1), 0.42], [x, base + height / 2 + (main ? 0.25 : 0.05), half - 0.2]);
      w.hull(STONE, [[-pier / 2, -0.4], [pier / 2, -0.4], [pier / 2, -0.02], [-pier / 2, -0.02]].map(([u, z]) => [x + u, roof + (main ? 0.48 : 0.08), half + z]).concat([[x - pier / 4, roof + (main ? 0.95 : 0.35), half - 0.38], [x + pier / 4, roof + (main ? 0.95 : 0.35), half - 0.38]]));
    }
    for (let i = 0; i < bays; i++) {
      const x = -run / 2 + (i + 0.5) * bay;
      w.box('navy', [0.07, height, 0.06], [x, base + height / 2, half - 0.23]);
      for (let k = 0; k < storeys; k++) {
        const y = base + k * step;
        if (!level) w.box('navy', [bay * 0.44, step * 0.18, 0.05], [x, y + step * 0.15, half - 0.09]);
        if (chance(side * 31 + i * 7 + k * 3 + level * 13) > 0.88) w.box('lampYellow', [bay * 0.7, step * 0.62, 0.04], [x, y + step * 0.65, half - 0.245]);
      }
    }
    for (let k = 0; k < storeys; k++) w.box(STONE, [run, step * 0.3, 0.2], [0, base + (k + 0.15) * step, half - 0.2]);
    // A solid parapet band behind the pier heads.
    w.box(STONE, [run, 0.55, 0.24], [0, roof - 0.1, half - 0.2]);
  }
}

export function decoTowerTop(b) {
  tier(b, { width: 10, base: 0, height: 8, bays: 8, storeys: 3 }, 0);
  tier(b, { width: 7.6, base: 8, height: 5, bays: 6, storeys: 2 }, 1);
  tier(b, { width: 5.4, base: 13, height: 4, bays: 4, storeys: 1 }, 2);
  // An eight-sided lantern with tall windows, then a stepped roof of copper gone green.
  const lantern = 17, eave = 20;
  const drum = (ink, r, low, high) => b.tube(ink, r, r, high - low, [0, (low + high) / 2, 0], [0, Math.PI / 8, 0], 8);
  drum('glass', 1.62, lantern - 0.2, eave);
  drum(STONE, 2.0, lantern - 0.3, lantern + 0.5);
  drum(STONE, 2.05, eave - 0.45, eave);
  for (let i = 0; i < 8; i++) {
    const w = facing(b, i * Math.PI / 4, [0, 0, 0]);
    w.hull(STONE, [[-0.24, 1.6], [0.24, 1.6], [0.2, 2.12], [-0.2, 2.12]].flatMap(([x, z]) => [[x, lantern - 0.2, z], [x * 0.8, eave + 0.5, z - 0.1]]).concat([[0, eave + 0.95, 1.7]]), [0, 0, 0], [0, Math.PI / 8, 0]);
    if (i % 3 === 0) w.box('lampYellow', [0.62, 1.7, 0.05], [0, 18.5, 1.5]);
    w.box('navy', [0.06, 2.2, 0.08], [0, 18.5, 1.52]);
    // Ribs over the roof steps.
    w.path(COPPER, 0.07, [[0, eave + 0.05, 1.72], [0, 21.1, 1.32], [0, 22.2, 0.8], [0, 23.4, 0.36], [0, 24.1, 0.2]], 4);
  }
  spun(b, COPPER, [[0, eave - 0.1], [1.85, eave - 0.1], [1.85, eave + 0.15], [1.6, eave + 0.2], [1.38, 20.95], [1.18, 21.0], [0.88, 22.05], [0.7, 22.1], [0.4, 23.3], [0.26, 23.35], [0.18, 24.2], [0, 24.2]], [0, 0, 0], [0, 0, 0], 8);
  spun(b, COPPER, [[0, 24.1], [0.24, 24.15], [0.24, 24.35], [0.1, 24.5], [0.05, 28.0], [0, 28.05]], [0, 0, 0], [0, 0, 0], 8);
  for (const [y, r] of [[25.3, 0.17], [26.2, 0.13]]) spun(b, COPPER, [[0, -0.05], [r, 0], [0, 0.05]], [0, y, 0], [0, 0, 0], 8);
  b.ball('lampRed', 0.14, [0, 28.1, 0], 10);
}
