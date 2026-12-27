// Still scenes for judging the shaders: plain data, metres, y up. Colours are the scene's light script.
export const STANCES = {
  // Weight on one leg: hips and shoulders tilt against each other.
  stand: {
    root: [0, 4, 7], spine: [-2, -4, -9], chest: [4, -8, -6], head: [-2, 14, 9],
    armL: [6, -24, -74], foreL: [0, -52, 0], armR: [0, 30, 66], foreR: [0, 70, 0],
    legL: [-14, 0, 6], shinL: [22, 0, 0], footL: [-8, 0, 0], legR: [2, 0, -12], shinR: [2, 0, 0], footR: [-4, 0, 5],
  },
  crouch: {
    root: [24, 0, 0], spine: [18, 0, 0], chest: [14, 8, 0], head: [-42, 10, 0],
    armL: [0, -58, -48], foreL: [0, -24, 0], armR: [0, 38, 64], foreR: [0, 30, 0],
    legL: [-118, 0, 26], shinL: [128, 0, 0], footL: [-28, 0, 0], legR: [-96, 0, -34], shinR: [122, 0, 0], footR: [-40, 0, 0],
  },
  run: {
    root: [16, 0, 0], spine: [6, 12, 0], chest: [4, 14, 0], head: [-18, -16, 0],
    armL: [0, -52, -46], foreL: [0, -86, 0], armR: [0, -34, 52], foreR: [0, 84, 0],
    legL: [-72, 0, 5], shinL: [64, 0, 0], footL: [-4, 0, 0], legR: [34, 0, -4], shinR: [52, 0, 0], footR: [24, 0, 0],
  },
  leap: {
    root: [26, -14, -16], spine: [-8, -10, 0], chest: [-6, -14, 4], head: [-6, -26, 8],
    armL: [0, -64, 18], foreL: [0, -30, 10], armR: [0, -40, 46], foreR: [0, 62, 0],
    legL: [-92, 0, 14], shinL: [88, 0, 0], footL: [26, 0, 0], legR: [42, 0, -12], shinR: [30, 0, 0], footR: [38, 0, 0],
  },
  // A jump in parts: thrown off the ground, folded up at the top, reaching for the landing.
  push: {
    root: [12, -10, -10], spine: [-12, 0, 0], chest: [-8, -6, 0], head: [-14, -18, 4],
    armL: [0, -24, 54], foreL: [0, -12, 0], armR: [0, 18, -44], foreR: [0, 14, 0],
    legL: [-34, 0, 6], shinL: [34, 0, 0], footL: [30, 0, 0], legR: [26, 0, -4], shinR: [6, 0, 0], footR: [46, 0, 0],
  },
  tuck: {
    root: [22, -20, -10], spine: [20, 0, 0], chest: [14, -8, 0], head: [-28, -16, 4],
    armL: [0, -58, -8], foreL: [0, -62, 0], armR: [0, 40, -10], foreR: [0, 58, 0],
    legL: [-108, 0, 14], shinL: [112, 0, 0], footL: [22, 0, 0], legR: [-66, 0, -16], shinR: [104, 0, 0], footR: [30, 0, 0],
  },
  fall: {
    root: [4, -22, 8], spine: [-6, 0, 0], chest: [-4, 6, 0], head: [12, -10, 0],
    armL: [0, -14, 46], foreL: [0, -22, 0], armR: [0, 18, -38], foreR: [0, 26, 0],
    legL: [-38, 0, 12], shinL: [20, 0, 0], footL: [-12, 0, 0], legR: [-14, 0, -12], shinR: [38, 0, 0], footR: [4, 0, 0],
  },
};

export const SCENES = {
  corner: {
    world: 'print', focus: [0.05, 1.45, 0.1], lean: 0.008,
    camera: { from: [-1.0, 0.42, 2.5], to: [0.65, 1.62, -0.6], fov: 66, roll: -7 },
    script: { key: '#ffd08a', shade: '#4a5080', rim: '#fff1c8', rimSide: [0.75, 0.5], airLow: '#ffc58a', airHigh: '#86c2a8', reach: 88, sun: [0.75, 0.62, 0.55], sunSize: 44,
      fill: { from: [-0.8, 0.25, 0.5], color: '#5a78b0' }, lamps: [{ at: [6.5, 2.4, -3.5], color: '#ff4f9a', reach: 7, power: 0.9 }, { at: [6.2, 1.2, -5], color: '#27d8e8', reach: 6, power: 0.8 }] },
    city: { seed: 7, near: 62, far: 300, width: 420, low: 16, high: 95, downtown: 10, keep: [-5, 4] },
    blocks: [
      { surface: 'asphalt', size: [60, 0.1, 160], at: [0, -0.1, -40] },
      { surface: 'brick', size: [9, 20, 11], at: [-9.5, 0, -7], settings: { uBays: 3.0, uBrick: '#a0604e', uMortar: '#b8a69a' } },
      { surface: 'concrete', size: [9, 32, 12], at: [-10, 0, -20], settings: { uBays: 3.2 } },
      { surface: 'glass', size: [10, 44, 14], at: [-11, 0, -36] },
      { surface: 'stone', size: [10, 26, 14], at: [16, 0, -20], settings: { uBays: 3.4, uLit: 0.03 } },
      { surface: 'glass', size: [10, 60, 14], at: [27, 0, -38] },
    ],
    props: [['taxi', [3.2, 0, -2.6], -32], ['street-lamp', [-3.9, 0, -2.6], 60], ['hydrant', [-2.9, 0, -1.2], 0], ['corner-deli', [10.5, 0, -6], -90], ['traffic-light', [5.0, 0, -8], -20], ['city-bus', [-1.8, 0, -17], 4]],
    cast: [{ who: 'courier', stance: 'leap', at: [0.05, 1.45, 0.1], turn: 16, face: 'shout', look: [0.1, -0.1], floating: true }],
  },
  rooftop: {
    world: 'print', focus: [0.5, 1.4, 0], lean: 0.002,
    camera: { from: [-0.5, 0.42, 2.25], to: [0.85, 1.62, -0.4], fov: 62, roll: 8 },
    script: { key: '#ffb08a', shade: '#4d4a78', rim: '#ffb184', rimSide: [0.8, 0.35], airLow: '#f59a7e', airHigh: '#5d5596', reach: 200, sun: [0.9, 0.36, 0.35], sunSize: 40,
      fill: { from: [-0.8, 0.2, 0.5], color: '#5f78bc' }, lamps: [{ at: [3.4, 0.6, -3.2], color: '#22d8e6', reach: 5, power: 0.9 }] },
    city: { seed: 5, near: 50, far: 380, width: 620, ground: -46, low: 18, high: 92, downtown: 40 },
    blocks: [
      { surface: 'concrete', size: [16, 1, 12], at: [0, -1, -3], settings: { uCracks: 0.25 } },
      { surface: 'brick', size: [16, 0.62, 0.6], at: [0, 0, -0.05], settings: { uBrick: '#8a5648', uMortar: '#a08c84', uCover: 0 } },
      { surface: 'glass', size: [12, 60, 12], at: [-24, -34, -30] }, { surface: 'concrete', size: [13, 44, 12], at: [-7, -34, -44], settings: { uBays: 3.2, uCracks: 0.2 } },
      { surface: 'brick', size: [14, 46, 14], at: [31, -34, -34], settings: { uBays: 3 } }, { surface: 'glass', size: [12, 76, 12], at: [36, -34, -58] },
      { surface: 'stone', size: [14, 58, 14], at: [6, -34, -84], settings: { uBays: 3.6 } }, { surface: 'glass', size: [14, 84, 14], at: [-28, -34, -84] },
    ],
    props: [['water-tower', [9.4, 0, -7.5], 20], ['rooftop-vent', [-3.4, 0, -2.4], 30], ['deco-tower-top', [-7, 10, -44], 0, 1.3]],
    cast: [{ who: 'skater', stance: 'crouch', at: [0.5, 0.62, 0], turn: 4, face: 'grin', look: [0.2, 0.1] }],
  },
  // Night: no sun to speak of, only coloured lamps on a body close to the camera.
  neonAlley: {
    world: 'print', focus: [0, 1.45, 0],
    camera: { from: [-0.55, 1.15, 1.75], to: [0.16, 1.42, 0], fov: 46, roll: -5 },
    script: { key: '#ffa08c', shade: '#2a3148', rim: '#38e6ff', rimSide: [-0.8, 0.3], airLow: '#37406a', airHigh: '#10162c', reach: 60, sun: [0.8, 0.5, 0.35], sunSize: 24,
      fill: { from: [-0.9, 0.1, 0.4], color: '#4a7f98' }, lamps: [{ at: [2.2, 2.6, -1.5], color: '#ff3f86', reach: 6, power: 0.9 }, { at: [-2.4, 1.9, -1.8], color: '#2ccfd2', reach: 5, power: 0.9 }, { at: [0.6, 0.4, -4], color: '#ffb02e', reach: 6, power: 1 }] },
    blocks: [
      { surface: 'wetStreet', size: [30, 0.1, 40], at: [0, -0.1, -14], settings: { uRoad: '#2b2c34', uMirror: '#171b27' } },
      { surface: 'brick', size: [5, 14, 16], at: [-5.4, 0, -7], settings: { uBays: 2.8 } },
      { surface: 'concrete', size: [5, 18, 18], at: [5.6, 0, -8], settings: { uBays: 3 } },
      { surface: 'glass', size: [14, 40, 10], at: [0, 0, -34] },
    ],
    props: [['street-lamp', [-2.3, 0, -4], 80]],
    cast: [{ who: 'mechanic', stance: 'stand', at: [0, 0, 0], turn: -32 }],
  },
  // Things alone, close to the camera, to judge materials and line.
  // High above the rooftops at the end of the day: small warm houses in front, towers sinking into haze.
  vista: {
    world: 'print', focus: [0.7, 1.0, 0], lean: 0,
    camera: { from: [-0.7, 2.1, 3.2], to: [0.35, -0.1, -4], fov: 60, roll: 4 },
    script: { key: '#ffc58c', shade: '#6a6480', rim: '#ffe2b0', rimSide: [0.8, 0.4], airLow: '#e9b08e', airHigh: '#a99aa6', reach: 420, sun: [0.86, 0.36, -0.1], sunSize: 150,
      fill: { from: [-0.5, 0.6, 0.6], color: '#7f8fb0' } },
    city: { seed: 21, near: 30, far: 620, width: 860, ground: -58, low: 14, high: 128, downtown: 70 },
    blocks: [{ surface: 'asphalt', size: [1400, 1, 1400], at: [0, -59, -500], settings: { uRoad: '#5c5560' } }, { surface: 'concrete', size: [2.2, 1, 5], at: [0.9, -1, 1.6], settings: { uConcrete: '#8a807c', uStain: '#7a716e', uCracks: 0.12, uBays: 0 } }],
    props: [['water-tower', [9, -13, -17], 20]],
    cast: [{ who: 'courier', stance: 'crouch', at: [0.9, 0, -0.4], turn: 145 }],
  },
  street: {
    world: 'print', focus: [0.2, 0.8, 0], lean: 0.004,
    camera: { from: [-1.9, 0.75, 4.4], to: [0.5, 1.15, 0], fov: 50, roll: -4 },
    script: { key: '#ffc890', shade: '#454b7a', rim: '#fff1c8', rimSide: [0.75, 0.5], airLow: '#f2b79a', airHigh: '#6f93bd', reach: 120, sun: [0.8, 0.55, 0.6], sunSize: 30,
      fill: { from: [-0.8, 0.2, 0.5], color: '#5474b4' }, lamps: [{ at: [-2.6, 2.2, -1.6], color: '#ff3f92', reach: 5, power: 0.9 }] },
    city: { seed: 11, near: 60, far: 260, width: 420, low: 12, high: 60, downtown: 60 },
    blocks: [
      { surface: 'asphalt', size: [60, 0.1, 80], at: [0, -0.1, -20] },
      { surface: 'brick', size: [14, 16, 6], at: [-6, 0, -9.5], settings: { uBays: 3, uBrick: '#9c5a4a', uMortar: '#b5a398' } },
      { surface: 'graffiti', size: [7, 5, 1], at: [6.4, 0, -7], settings: { uPieceX: 9.2, uPieceY: 3.7 } },
      { surface: 'concrete', size: [16, 40, 10], at: [9, 0, -34], settings: { uBays: 3.2, uCracks: 0.2 } },
    ],
    props: [['taxi', [0.9, 0, -1.6], 62], ['hydrant', [-1.5, 0, 0.7], 20], ['scooter', [3.6, 0, 0.6], -40], ['mailbox', [-2.9, 0, -2.6], 30], ['trash-can', [-1.6, 0, -3.6], 0], ['street-lamp', [4.2, 0, -3.8], 200]],
  },
  // Faces under two lights, for comparing skin, hair and cloth with the films.
  portrait: {
    world: 'print', focus: [0, 1.62, 0.1],
    camera: { from: [-0.1, 1.5, 1.55], to: [0.02, 1.63, 0], fov: 36, roll: -3 },
    script: { key: '#ffd9c4', shade: '#1c2a78', rim: '#6fdcff', rimSide: [-0.85, 0.2], airLow: '#17123e', airHigh: '#080820', reach: 13, sun: [0.75, 0.35, 0.75], sunSize: 16,
      fill: { from: [-0.9, 0.15, 0.35], color: '#2478e0' }, lamps: [{ at: [1.8, 1.0, 0.4], color: '#ff4a6e', reach: 4, power: 0.7 }, { at: [0, 2.4, -3.2], color: '#7a3cff', reach: 6, power: 1 }] },
    // Almost black behind faces, as in the film: a few dim walls and far windows, nothing that competes.
    blocks: [
      { surface: 'concrete', size: [14, 60, 8], at: [-12, -20, -30], settings: { uBays: 3.4, uLit: 0.10, uCracks: 0 } },
      { surface: 'concrete', size: [10, 60, 8], at: [7, -20, -42], settings: { uBays: 3.4, uLit: 0.12, uCracks: 0 } },
    ],
    cast: [{ who: 'courier', stance: 'stand', at: [-0.42, 0, 0], turn: 18 }, { who: 'skater', stance: 'stand', at: [0.42, 0, -0.12], turn: -26 }],
  },
  // A sound word that stands in the street like a building.
  word: {
    world: 'print', focus: [-0.85, 1.6, 1.6], lean: 0.004,
    camera: { from: [-2.0, 0.5, 4.2], to: [0.5, 2.0, -2.0], fov: 60, roll: -8 },
    script: { key: '#ffd9a0', shade: '#43309c', rim: '#fff1c8', rimSide: [0.75, 0.5], airLow: '#ff9d86', airHigh: '#5a3bb0', reach: 150, sun: [0.55, 0.6, 0.75], sunSize: 40, fill: { from: [-0.8, 0.25, 0.5], color: '#3a4fd0' } },
    blocks: [
      { surface: 'asphalt', size: [60, 0.1, 160], at: [0, -0.1, -40] }, { surface: 'brick', size: [9, 24, 14], at: [-11.5, 0, -12], settings: { uBays: 3 } },
      { surface: 'glass', size: [10, 50, 14], at: [-12, 0, -30] }, { surface: 'stone', size: [10, 30, 16], at: [13, 0, -20], settings: { uBays: 3.4 } },
      { surface: 'concrete', size: [16, 70, 14], at: [2, 0, -90], settings: { uBays: 6, uCracks: 0 } },
    ],
    words: [{ text: 'KRAKOOM!', at: [1.0, 0, -5.0], turn: -24, size: 2.0, grow: 1.09, jump: 0.7 }],
    props: [['taxi', [5.9, 0, -0.9], -46]],
    cast: [{ who: 'skater', stance: 'leap', at: [-0.85, 1.66, 1.6], turn: 26, face: 'grin', look: [-0.2, -0.2], floating: true }],
  },
  // One blow, five drawings: change `impact` to see each palette.
  impact: {
    world: 'print', focus: [0, 1.4, 0], effects: { impact: 3, burst: 0.7 },
    camera: { from: [-0.9, 0.7, 2.3], to: [0.1, 1.5, 0], fov: 60, roll: -10 },
    script: { key: '#ffffff', shade: '#33278a', rim: '#ffffff', airLow: '#ff6a8a', airHigh: '#6a3fb8', reach: 200, sun: [0.8, 0.6, 0.5], sunSize: 40 },
    blocks: [{ surface: 'asphalt', size: [60, 0.1, 160], at: [0, -0.1, -40] }, { surface: 'brick', size: [9, 24, 14], at: [-10, 0, -14], settings: { uBays: 3 } }, { surface: 'concrete', size: [9, 30, 14], at: [10, 0, -18], settings: { uBays: 3 } }],
    cast: [{ who: 'courier', stance: 'leap', at: [0, 1.4, 0], turn: 38, floating: true }],
  },
  // Effects staged as one picture: a large one behind the figure, small ones around it.
  effects: {
    world: 'print', focus: [0, 1.6, 0],
    camera: { from: [-0.6, 0.8, 5.4], to: [0.1, 1.75, 0], fov: 50, roll: -5 },
    script: { key: '#ffe0b0', shade: '#3a2c96', rim: '#ff5aa8', rimSide: [0.7, 0.4], airLow: '#7a3fc0', airHigh: '#1f1a5c', reach: 90, sun: [0.6, 0.8, 0.5], sunSize: 24,
      lamps: [{ at: [0, 2.2, -1.4], color: '#ff4f86', reach: 5, power: 1 }] },
    blocks: [{ surface: 'asphalt', size: [40, 0.1, 60], at: [0, -0.1, -20] }, { surface: 'concrete', size: [10, 30, 10], at: [-13, 0, -26], settings: { uBays: 3 } }, { surface: 'glass', size: [10, 44, 10], at: [12, 0, -34] }],
    cast: [{ who: 'skater', stance: 'leap', at: [0, 1.7, 0], turn: 35, floating: true }],
    drawn: [
      { kind: 'dotSurge', at: [-0.2, 2.2, -1.2], size: 7, age: 0.35, seed: 0.3 },
      { kind: 'explosion', at: [3.3, 1.9, -2.5], size: 4.2, age: 0.36, seed: 0.6 },
      { kind: 'groundBreak', at: [0.3, 1.0, -0.4], size: 3.6, age: 0.2, seed: 0.37 },
    ],
  },
  // Two and a half seconds of motion on twos. Keys: film frame, stance, place and turn; the figure snaps between them and holds.
  chase: {
    world: 'print', focus: [0, 1.4, 0], lean: 0.008,
    camera: { from: [-1.0, 0.42, 2.5], to: [0.65, 1.62, -0.6], fov: 66, roll: -7 },
    motion: {
      frames: 60,
      ones: [35, 42],   // the fall is too fast to hold any drawing
      keys: [
        { frame: 0, stance: 'run', at: [-1.9, 0.98, -0.8], turn: 62, face: 'determined' },
        { frame: 8, stance: 'crouch', at: [-1.05, 0.44, -0.4], turn: 58, face: 'determined' },
        { frame: 16, stance: 'push', at: [-0.55, 1.35, -0.2], turn: 46, face: 'shout' },
        { frame: 21, stance: 'leap', at: [0.0, 2.0, 0.05], turn: 38, face: 'shout' },
        { frame: 28, stance: 'tuck', at: [0.38, 2.12, 0.25], turn: 18, face: 'startled' },
        { frame: 36, stance: 'fall', at: [0.62, 1.42, 0.42], turn: -8, face: 'determined' },
        { frame: 41, stance: 'crouch', at: [0.75, 0.40, 0.5], turn: -6, face: 'determined' },
        { frame: 49, stance: 'crouch', at: [0.75, 0.52, 0.5], turn: 0, face: 'grin', blinks: [4, 6] },
      ],
      impact: [42, 46],
      drift: [0.5, 0.12, -0.35],
      effects: [{ kind: 'dustRing', from: 16, length: 14, at: [-1.0, 0.45, -0.5], size: 2.2, seed: 0.7 }, { kind: 'shockwave', from: 46, length: 13, begins: 0.14, at: [0.75, 0.3, -0.1], size: 3.1, seed: 0.3 }],
    },
    script: { key: '#ffd08a', shade: '#5a3f9a', rim: '#fff1c8', rimSide: [0.75, 0.5], airLow: '#ffc58a', airHigh: '#86c2a8', reach: 120, sun: [0.75, 0.62, 0.55], sunSize: 44, fill: { from: [-0.8, 0.25, 0.5], color: '#3a4fd0' } },
    blocks: [
      { surface: 'asphalt', size: [60, 0.1, 160], at: [0, -0.1, -40] }, { surface: 'brick', size: [9, 20, 11], at: [-9.5, 0, -7], settings: { uBays: 3 } },
      { surface: 'concrete', size: [9, 32, 12], at: [-10, 0, -20], settings: { uBays: 3.2 } }, { surface: 'stone', size: [10, 26, 14], at: [14, 0, -20], settings: { uBays: 3.4 } }, { surface: 'glass', size: [10, 60, 14], at: [27, 0, -38] },
    ],
    props: [['taxi', [2.9, 0, -2.6], -32], ['corner-deli', [10.5, 0, -6], -90], ['city-bus', [-1.8, 0, -17], 4]],
    cast: [{ who: 'courier', stance: 'run', at: [-2.6, 0.95, -0.5], turn: 62, floating: true }],
  },
};
