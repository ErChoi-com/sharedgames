// City kit: the index of the buildings, and the two pieces that span a street. Storeys are 4 m, so the pieces stack.
// Metres, y up, standing on y = 0, front facing +z.
import { HALF, SIDES, hanging } from './builder.js';
import { cornerDeli } from './props-buildings-deli.js';
import { billboard, billboardFrame, rooftopVent, waterTower } from './props-buildings-rooftop.js';
import { decoTowerTop, glassTower } from './props-buildings-towers.js';
import { brickWalkUp, fireEscape } from './props-buildings-walkup.js';

function bridgePylon(b) {
  // The road runs along z; the pylon stands across it, with a deck and cables for 6 m each way.
  const top = 24, deck = 8, reach = 6;
  const outer = [[-6.4, 0], [-5.2, top], [5.2, top], [6.4, 0]];
  const pointed = (width, low, spring, tip) => [[-width, low], [-width, spring], [-width * 0.72, spring + (tip - spring) * 0.55], [0, tip], [width * 0.72, spring + (tip - spring) * 0.55], [width, spring], [width, low]];
  b.slab('plum', outer, 2.4, [0, 0, 0], [0, 0, 0], { holes: [pointed(3.3, deck + 0.4, 15.5, 20.5), pointed(3.6, 0.8, 4.2, 6.6)], bevel: 0.12 });
  b.box('brick', [12.6, 0.9, 3.2], [0, 0.45, 0]);
  for (const [w, y] of [[11.3, top + 0.2], [10.6, 22.2]]) b.box('brick', [w, 0.6, 2.9], [0, y, 0]);
  for (const s of SIDES) {
    b.box('brick', [0.5, 11, 2.8], [s * 4.75, 14.6, 0]);
    b.box('steel', [1.4, 0.7, 1.9], [s * 4.4, top + 0.85, 0]);
    b.box('lampYellow', [0.5, 1.3, 2.5], [s * 4.05 + s * 0.05, 11.4, 0]).ball('lampRed', 0.28, [s * 4.4, top + 1.5, 0], 12);
  }
  b.box('navy', [7.6, 0.7, reach * 2], [0, deck, 0]).box('black', [6.4, 0.1, reach * 2 - 0.1], [0, deck + 0.36, 0]);
  for (let i = -2; i <= 2; i++) b.box('yellow', [0.18, 0.06, 1.3], [0, deck + 0.4, i * 2.5]);
  for (const s of SIDES) {
    b.box('rust', [0.3, 1.1, reach * 2 - 0.04], [s * 3.8, deck + 0.3, 0]);
    const cable = z => 24.6 - 0.95 * Math.abs(z);
    for (const end of SIDES) {
      b.rod('steel', 0.2, [s * 4.4, cable(0), 0], [s * 3.95, cable(reach), end * reach], 10);
      for (const z of [1.8, 3.1, 4.4, 5.7]) b.rod('steel', 0.05, [s * (4.4 - z * 0.075), cable(z), end * z], [s * 3.8, deck + 0.5, end * z], 5);
      // Stays fan out from the pylon's shoulders.
      for (const z of [3, 5.4]) b.rod('steel', 0.06, [s * 4.5, 20.4, end * 1.1], [s * 3.8, deck + 0.7, end * z], 5);
    }
  }
}

function elevatedTrack(b) {
  // Trains run along z; two ends meet when segments are set 12 m apart.
  const length = 12, deck = 6.2;
  for (const z of [-3.6, 3.6]) {
    for (const s of SIDES) {
      b.box('teal', [0.5, deck - 1, 0.5], [s * 2.5, (deck - 1) / 2, z]).box('navy', [0.9, 0.6, 0.9], [s * 2.5, 0.3, z]);
      b.slab('teal', [[s * 2.3, 3.4], [s * 2.3, 4.0], [s * 1.1, 5.25], [s * 0.7, 5.25]], 0.3, [0, 0, z]);
    }
    b.box('teal', [6.2, 0.7, 0.56], [0, deck - 0.75, z]);
    for (let i = 0; i < 6; i++) b.ball('yellow', 0.08, [-2.25 + i * 0.9, deck - 0.75, z + 0.3], 8);
  }
  for (const s of SIDES) {
    // A lattice girder: two chords and a zigzag, open to the light.
    const x = s * 2.75;
    for (const y of [deck - 0.35, deck + 0.95]) b.box('teal', [0.26, 0.2, length], [x, y, 0]);
    for (let i = 0; i < 8; i++) {
      const z = -length / 2 + i * 1.5, up = i % 2;
      b.rod('teal', 0.07, [x, deck + (up ? 0.9 : -0.3), z + 0.08], [x, deck + (up ? -0.3 : 0.9), z + 1.42], 6);
    }
    b.box('rust', [0.1, 0.16, length], [s * 0.85, deck + 0.22, 0]);
    b.box('wood', [0.7, 0.08, length], [s * 2.2, deck + 0.15, 0]);
  }
  for (let i = 0; i < 16; i++) b.box(i % 5 === 2 ? 'wood' : 'black', [4.6, 0.16, 0.4], [0, deck, -5.6 + i * 0.747]);
  for (const s of SIDES) b.rod('black', 0.05, [s * 2.75, deck + 0.9, 0], [s * 2.75, deck + 3.1, 0]).ball('lampYellow', 0.2, [s * 2.75, deck + 3.2, 0], 12);
  b.path('black', 0.03, hanging([-2.75, deck + 3.05, 0], [2.75, deck + 3.05, 0], 0.5, 8), 4);
  b.box('black', [0.5, 1.2, 0.4], [2.35, 4.2, 4.1]).tube('lampGreen', 0.15, 0.15, 0.08, [2.35, 4.48, 4.33], [HALF, 0, 0], 14).tube('lampRed', 0.15, 0.15, 0.08, [2.35, 3.95, 4.33], [HALF, 0, 0], 14);
}

export const BUILDINGS = {
  'water-tower': waterTower, 'fire-escape': fireEscape, 'rooftop-vent': rooftopVent, billboard,
  'brick-walk-up': brickWalkUp, 'corner-deli': cornerDeli, 'deco-tower-top': decoTowerTop, 'glass-tower': glassTower,
  'billboard-frame': billboardFrame, 'bridge-pylon': bridgePylon, 'elevated-track': elevatedTrack,
};
