// Still scenes for judging the shaders: plain data, metres, y up. Colours are the scene's light script.
export const STANCES = {
  stand: {
    root: [0, 0, 0], spine: [-3, 0, 4], chest: [2, 0, -5], head: [2, 12, 2],
    armL: [0, -14, -62], foreL: [0, -30, 0], armR: [0, 16, 60], foreR: [0, 34, 0],
    legL: [-6, 0, 9], shinL: [8, 0, 0], footL: [-2, 0, 0], legR: [6, 0, -9], shinR: [4, 0, 0], footR: [-6, 0, 0],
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
    root: [28, -14, -10], spine: [-10, 0, 0], chest: [-10, 12, 0], head: [-14, 0, 0],
    armL: [0, 24, 26], foreL: [0, -22, 16], armR: [0, -30, 34], foreR: [0, 40, 0],
    legL: [-84, 0, 12], shinL: [74, 0, 0], footL: [26, 0, 0], legR: [36, 0, -10], shinR: [40, 0, 0], footR: [34, 0, 0],
  },
};

export const SCENES = {
  corner: {
    world: 'print', focus: [0, 1.1, 0], lean: 0.004,
    camera: { from: [-1.3, 0.55, 2.9], to: [0.45, 1.45, 0], fov: 58, roll: -3 },
    script: { key: '#ffd08a', shade: '#5a3f9a', rim: '#fff1c8', rimSide: [0.75, 0.5], airLow: '#ffb36b', airHigh: '#ffe3a0', reach: 190, sun: [0.75, 0.62, 0.55], sunSize: 44 },
    blocks: [
      { surface: 'asphalt', size: [60, 0.1, 160], at: [0, -0.1, -40] },
      { surface: 'brick', size: [9, 20, 11], at: [-9.5, 0, -7] },
      { surface: 'concrete', size: [9, 32, 12], at: [-10, 0, -20] },
      { surface: 'glass', size: [10, 44, 14], at: [-11, 0, -36] },
      { surface: 'stone', size: [10, 26, 14], at: [10, 0, -20] },
      { surface: 'glass', size: [10, 60, 14], at: [11, 0, -38] },
      { surface: 'concrete', size: [16, 80, 14], at: [1, 0, -95] },
    ],
    props: [['taxi', [3.0, 0, -3.2], 28], ['street-lamp', [-3.9, 0, -2.6], 60], ['hydrant', [-2.9, 0, -1.2], 0], ['corner-deli', [10.5, 0, -6], -90], ['traffic-light', [5.0, 0, -8], -20], ['city-bus', [-1.8, 0, -17], 4]],
    cast: [{ who: 'courier', stance: 'stand', at: [0, 0, 0], turn: -24 }],
  },
  rooftop: {
    world: 'print', focus: [0.6, 1.2, 0], lean: 0,
    camera: { from: [-1.0, 0.7, 2.7], to: [0.75, 1.35, 0], fov: 62, roll: 5 },
    script: { key: '#ff9d7a', shade: '#33278a', rim: '#ff4f9a', rimSide: [0.8, 0.35], airLow: '#ff6a8a', airHigh: '#6a3fb8', reach: 230, sun: [0.9, 0.42, 0.25], sunSize: 40 },
    blocks: [
      { surface: 'concrete', size: [16, 1, 12], at: [0, -1, -3] },
      { surface: 'glass', size: [12, 60, 12], at: [-22, -34, -34] }, { surface: 'concrete', size: [14, 50, 12], at: [-4, -34, -46] },
      { surface: 'brick', size: [16, 40, 14], at: [16, -34, -30] }, { surface: 'glass', size: [12, 76, 12], at: [30, -34, -58] },
      { surface: 'stone', size: [16, 66, 14], at: [10, -34, -80] }, { surface: 'glass', size: [14, 84, 14], at: [-28, -34, -84] },
    ],
    props: [['water-tower', [4.4, 0, -4.5], 20], ['rooftop-vent', [-3.4, 0, -2.4], 30], ['deco-tower-top', [-9, 6, -62], 0, 1.3]],
    cast: [{ who: 'lamplighter', stance: 'crouch', at: [0.6, 0, 0], turn: -30 }],
  },
  // A plain set for effects: four at a time, drawn by the world's own style.
  effects: {
    world: 'print', focus: [0, 1.2, 0],
    camera: { from: [0, 1.6, 6], to: [0, 1.5, 0], fov: 50 },
    script: { key: '#ffe0b0', shade: '#4a3a9a', rim: '#ffffff', airLow: '#5a3fa8', airHigh: '#2f2470', reach: 90, sun: [0.6, 0.8, 0.5], sunSize: 24 },
    blocks: [{ surface: 'concrete', size: [30, 0.1, 14], at: [0, -0.1, -3] }],
    cast: [{ who: 'skater', stance: 'leap', at: [0, 1.4, 0], turn: 35, floating: true }],
    drawn: [
      { kind: 'explosion', at: [-3.1, 1.7, -1.5], size: 3.4, age: 0.38, seed: 0.3 },
      { kind: 'dotSurge', at: [0.1, 1.6, -1.2], size: 4.2, age: 0.5, seed: 0.6 },
      { kind: 'portal', at: [3.3, 1.9, -1.8], size: 3.6, age: 0.5, seed: 0.2 },
      { kind: 'dustRing', at: [0, 1.0, 0.5], size: 2.2, age: 0.35, seed: 0.8 },
    ],
  },
};
