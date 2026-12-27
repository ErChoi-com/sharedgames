// The worlds: each look is a stack of layers from the library, drawn from first to last.
// Comic printing is the root of all of them: flat paint, a drawn line, marks that carry the tone.
import { LAYERS, checkLook } from './shaders/layers.js';

export { LAYERS };

const use = (layer, params = {}, tints = {}, more = {}) => ({ layer, params, tints, ...more });

const STACKS = {
  // Home: a modern printed comic. Light is dots, shade is pen strokes.
  print: { line: 0.6, layers: [
    use('paint'),
    // Daylight, not poster paint: light turns softly and shade keeps the thing's own colour, only darker and cooler.
    use('form', { soft: 0.30, rough: 0.07, burn: 0.14, deep: 0.5, top: 0.16, own: 0.92 }, { shade: '#6b6d80' }, { where: 'scenery' }),
    // People are clean volumes: light rolls over them softly, and shade keeps the colour of the cloth.
    use('form', { turn_: 0.48, soft: 0.34, rough: 0.05, burn: 0.28, deep: 0.45, top: 0.12, own: 0.94 }, { shade: '#6b6d80' }, { where: 'figure' }),
    use('addLight'),
    use('contact'),
    // Every material is drawn its own way.
    use('enamel', {}, {}, { where: 'paint' }), use('chromeBands', {}, {}, { where: 'metal' }), use('glassSheen', {}, {}, { where: 'glass' }),
    use('skinGlow', {}, {}, { where: 'skin' }), use('hairStrands', {}, {}, { where: 'hair' }), use('clothWeave', {}, {}, { where: 'cloth' }),
    use('stoneTooth', {}, {}, { where: 'stone' }), use('woodGrain', {}, {}, { where: 'wood' }), use('leatherCrease', {}, {}, { where: 'leather' }),
    use('rubberDust', {}, {}, { where: 'rubber' }), use('leafLight', {}, {}, { where: 'leaf' }), use('paperTooth', {}, {}, { where: 'paper' }), use('wetStreaks', {}, {}, { where: 'wet' }),
    use('daubs', { size: 34, vary: 0.07, hueVary: 0.015 }, {}, { where: 'scenery' }),
    // Print marks are fine: seen second, after the light and the form.
    use('turnDots', { size: 3.2, most: 0.34, width: 0.16 }, {}, { where: 'near' }),
    use('wrap', { gap: 3.2, from: 0.36, to: 0.02, own: 0.75 }, {}, { where: 'figure', strength: 0.5 }),   // bodies and things near them, never walls
    use('hotEdge', { power: 0.22, dotted: 0.8 }, {}, { where: 'scenery' }),
    use('shine', { edge: 0.74 }, {}, { where: 'near' }),   // above what cloth can reach
    use('spotBlacks', { amount: 0.3, feather: 0.2 }, {}, { strength: 0.75 }),
    // Light and colour part the shapes where the sun falls; the pen only speaks up in the shade.
    use('ownLine', { dark: 0.4, solid: 0.45, lit: 0.1 }, {}, { where: 'world' }),
    use('ownLine', { dark: 0.3, solid: 0.65, lit: 0.12 }, {}, { where: 'figure' }),
    use('grain'),
  ] },
  // Emotion paints the room: two mood colours, wet edges, paint that runs.
  watercolour: { halo: false, line: 0.55, slipFar: 0.25, layers: [
    use('paint'),
    use('mood', { own: 0.28 }),
    use('washes'),
    use('drips', { amount: 0.22, width: 18, long_: 260 }, {}, { where: 'world' }),
    use('dots', { size: 7, from: 0.7, most: 0.35 }, { ink: '#fffaf4' }, { where: 'figure' }),
    use('hatching', { from: 0.34, to: 0.05, gap: 7 }, { ink: '#4a3a78' }, { where: 'figure' }),
    use('pencil'),
    use('grain', { amount: 0.12, size: 2.2 }),
  ] },
  // A cheap 1970s comic on yellowed stock.
  pulp: { line: 1.45, slip: 0.4, layers: [
    use('paint'),
    use('steps', { edge: 0.42, own: 0.6 }, { shadow: '#8a7ab8' }),
    use('hue', { vivid: 0.9, bright: 1.6 }),
    use('posterize', { levels: 3, lift: 0.8 }),
    use('plates', {}),
    use('hatching', { gap: 7, angle: 0.5, from: 0.34, to: 0.10 }, { ink: '#1a0f1e' }, { strength: 0.85 }),
    use('ink', { farSolid: 0.7 }, { near_: '#1a0d1e', far_: '#1a0d1e' }),
    use('age', { amount: 0.35 }),
  ] },
  // An industrial designer's concept sheet.
  marker: { halo: false, line: 0.6, layers: [
    use('paint'),
    use('duotone', { own: 0.35, low: 0.1, high: 0.75 }, { dark: '#24467a', light: '#eef6fa' }),
    use('posterize', { levels: 5 }),
    use('marker'),
    use('gridLines'),
    use('slashes', { size: 60 }, { ink: '#24467a' }, { where: 'shade', strength: 0.7 }),
    use('double_', { offsetX: 4, offsetY: 3 }, { ink: '#ff6a1f' }, { strength: 0.5 }),
    use('ink', { farSolid: 0.6 }, { near_: '#14244f', far_: '#3d6ea8' }),
  ] },
  // Gig posters and photocopies, pasted again every few drawings.
  collage: { line: 1.1, slip: 0.25, cutout: 1, layers: [
    use('paint'),
    use('posterize', { levels: 3, lift: 0.6 }),
    use('steps', { own: 0.4 }, { shadow: '#6a5a80' }),
    use('scraps', { cover: 0.72 }, {}, { where: 'world' }),
    use('scraps', { size: 120, cover: 0.38, tear: 5, angle: -0.3 }, {}, { where: 'figure' }),
    use('tape', { amount: 0.25 }, {}, { where: 'world' }),
    use('photocopy', {}, {}, { where: 'lamps', strength: 0 }),
    use('ink', { farSolid: 0.5 }, { near_: '#0d0a10', far_: '#0d0a10' }),
    use('splatter', { amount: 0.14, size: 90 }),
  ] },
  // An inventor's drawing in brown ink.
  parchment: { halo: false, line: 0.8, slipFar: 0.1, layers: [
    use('paint'),
    use('duotone', { own: 0.2, low: 0, high: 0.5 }, { dark: '#b08a55', light: '#e6c994' }),
    use('crosshatch', { gap: 5, from: 0.62, to: 0.1 }, { ink: '#3d1f0f' }, { strength: 0.8 }),
    use('sketch', { spread: 4 }, { lead: '#3d1f0f' }, { strength: 0.7 }),
    use('ink', { farSolid: 0.5 }, { near_: '#3d1f0f', far_: '#6b4524' }),
    use('age', { amount: 0.6 }),
    use('fibres'),
  ] },
  // An unfinished drawing: blank page, loose pen, spots of spilled ink.
  inkblot: { halo: false, line: 1.2, slipFar: 0.15, layers: [
    use('sheet', {}, { paper: '#f6f5f0' }),
    use('steps', { edge: 0.35, own: 0.8 }, { shadow: '#a8adbd' }),
    use('scribble', { from: 0.5, to: 0.05 }),
    use('splotches', {}, {}, { where: 'figure' }),
    use('spill', { from: 0.32, to: 0.0, size: 60 }, {}, { where: 'world' }),
    use('sketch', { spread: 7 }, { lead: '#0b0b12' }),
    use('ink', { farSolid: 0.7 }, { near_: '#0b0b12', far_: '#0b0b12' }),
    use('splatter', { amount: 0.12 }, { ink: '#0b0b12' }),
  ] },
  // A 1930s detective comic: black, paper and rain.
  noir: { slipFar: 0, layers: [
    use('paint'),
    use('duotone', { low: 0.42, high: 0.43 }, { dark: '#0a0a0f', light: '#ebe7dc' }),
    use('lineScreen', { gap: 5, from: 0.72, to: 0.35, angle: -0.6 }, { ink: '#0a0a0f' }),
    use('dots', { size: 5.5, from: 0.2, to: 0.5, most: 0.4, own: 0, angle: 0.785 }, { ink: '#ebe7dc' }, { where: 'shade' }),
    use('glow', { power: 1 }, { heart: '#fffdf4' }),
    use('rain'),
    use('scratch', { solid: 0.9 }),
    use('ink', { farSolid: 0.2 }, { near_: '#0a0a0f', far_: '#0a0a0f' }, { where: 'light' }),
    use('grain', { amount: 0.2 }),
  ] },
  // Neon city drawn like broadcast animation, with comic tone sheets.
  cel: { line: 0.7, layers: [
    use('paint'),
    use('hue', { vivid: 1.25, bright: 1.12 }),
    use('steps', { edge: 0.46, own: 0.35 }, { shadow: '#7a68d8' }),
    use('haze', { amount: 0.42 }, { low: '#73ccff', high: '#ffd6f0' }),
    use('dots', { size: 5, from: 0.5, to: 0.2, most: 0.4, own: 0.6, angle: 0.785 }, { ink: '#40208a' }, { where: 'shade' }),
    use('sparkle'),
    use('ownLine'),
  ] },
  // A newspaper-strip gag cartoon.
  cartoon: { line: 2.1, layers: [
    use('paint'),
    use('hue', { vivid: 1.15, bright: 1.3 }),
    use('posterize', { levels: 5 }),
    use('steps', { edge: 0.28, own: 0.9 }, { shadow: '#b08aa8' }),
    use('haze', { amount: 0.5, bands: 2 }, { low: '#ffe08a', high: '#ffb27a' }),
    use('ink', { farSolid: 0.55 }, { near_: '#170d14', far_: '#5c3040' }),
    use('grain'),
  ] },
  // A crowded pocket-size print comic: hot inks, dense line, misprint everywhere.
  bazaar: { line: 1.25, slip: 0.3, layers: [
    use('paint'),
    use('hue', { turnBy: 0.03, vivid: 1.5, bright: 1.15 }),
    use('posterize', { levels: 4 }),
    use('steps', { edge: 0.44, own: 0.3 }, { shadow: '#c02a70' }),
    use('haze', { amount: 0.55, bands: 5 }, { low: '#ffb02e', high: '#ff4f8b' }),
    use('contour', { gap: 6, bend: 30, from: 0.45, to: 0.05 }, { ink: '#5a1040' }),
    use('dots', { size: 8, from: 0.55, most: 0.6 }, { ink: '#ffe9a0' }),
    use('ink', { farSolid: 0.65 }, { near_: '#2a0a30', far_: '#8a1d5a' }),
    use('age', { amount: 0.25 }, { stain: '#b8602a' }),
  ] },
  // Black and white manga with tone sheets.
  manga: { halo: false, slipFar: 0, layers: [
    use('paint'),
    use('duotone', { low: 0.16, high: 0.4 }, { dark: '#9a9aa0', light: '#fcfcfa' }),
    use('posterize', { levels: 3, lift: 0.6 }),
    use('dots', { size: 4.5, from: 0.5, to: 0.05, most: 0.5, own: 0, angle: 0.785 }, { ink: '#15151a' }, { where: 'things' }),
    use('slashes', { size: 40, from: 0.4, to: 0.1 }, { ink: '#15151a' }),
    use('core', { edge: 0.14 }, { ink: '#0c0c10' }),
    use('ink', { farSolid: 0.6 }, { near_: '#0c0c10', far_: '#3a3a42' }),
  ] },
  // Two inks and a woodblock.
  woodcut: { halo: false, line: 1.7, slipFar: 0, layers: [
    use('sheet', { blotch: 0.12 }, { paper: '#f1e2c2' }),
    use('contour', { gap: 9, bend: 90, from: 0.85, to: 0.15 }, { ink: '#1c1420' }),
    use('core', { edge: 0.24 }, { ink: '#1c1420' }),
    use('glow', { power: 1 }, { heart: '#e0412a' }),
    use('ink', { farSolid: 0.6 }, { near_: '#1c1420', far_: '#1c1420' }),
    use('fibres'),
  ] },
  // A silver-age cosmic splash page.
  cosmic: { line: 1.5, layers: [
    use('paint'),
    use('hue', { vivid: 1.6, bright: 1.2 }),
    use('posterize', { levels: 3 }),
    use('steps', { edge: 0.42, own: 0.2 }, { shadow: '#4a20c0' }),
    use('splotches', { size: 80, amount: 0.3, halo: 0.2 }, { ink: '#0d0720', ring: '#ff3d9a' }, { where: 'sky' }),
    use('contour', { gap: 11, bend: 60, from: 0.5, to: 0.1 }, { ink: '#0d0720' }, { where: 'figure' }),
    use('sparkle', { edge: 0.86 }),
    use('ink', { farSolid: 0.8 }, { near_: '#0d0720', far_: '#2a1070' }),
  ] },
  // Two-ink zine on a cheap duplicator.
  zine: { line: 1.1, slip: 0.7, layers: [
    use('paint'),
    use('duotone', { low: 0.2, high: 0.75 }, { dark: '#1f3fd0', light: '#ffe9dc' }),
    use('dots', { size: 7, from: 0.75, to: 0.2, most: 0.7, own: 0, angle: 0.3 }, { ink: '#ff4a52' }),
    use('ink', { farSolid: 0.6 }, { near_: '#1f2f90', far_: '#1f2f90' }),
    use('grain', { amount: 0.3 }),
  ] },
  // Arcane's side of the family: thick paint, comic line kept thin.
  painted: { line: 0.7, layers: [
    use('paint'),
    use('steps', { edge: 0.38, own: 0.5 }, { shadow: '#4a4a90' }),
    use('kuwahara', { size: 10 }),
    use('oil', { size: 26, relief: 0.25 }),
    use('lampLight'),
    use('rim', { width: 0.62 }, { light: '#ffb27a' }, { strength: 0.8 }),
    use('sparkle', { edge: 0.95 }, { light: '#ffe9c0' }),
    use('hatching', { from: 0.3, to: 0.02 }, {}, { strength: 0.6 }),
    use('ownLine', { dark: 0.2 }),
  ] },
  // Marks from a machine that never finished drawing.
  arcade: { line: 1.4, layers: [
    use('blocks', { size: 6 }),
    use('paint'),
    use('hue', { vivid: 1.3, bright: 1.15 }),
    use('steps', { own: 0.3 }, { shadow: '#5040b0' }),
    use('dither', { size: 6, levels: 4 }),
    use('ink', {}, { near_: '#0a0618', far_: '#301060' }),
    use('scanlines', { size: 6, amount: 0.12, triad: 0 }),
  ] },
  // Tubes of light on a black page.
  neon: { line: 0.7, layers: [
    use('paint', { gain: 0.16 }),
    use('steps', { edge: 0.5, own: 0.2 }, { shadow: '#20105a' }),
    use('dots', { size: 7, from: 0.6, most: 0.35, own: 0 }, { ink: '#4a30a8' }),
    use('neonLine'),
    use('glow'),
  ] },
  // A church window with a comic's black line.
  glass: { line: 1.3, layers: [
    use('facets', { size: 20 }, {}, { where: 'all' }),
    use('paint'),
    use('hue', { vivid: 1.6, bright: 1.2 }),
    use('leading', { size: 20 }),
    use('steps', { own: 0.4 }, { shadow: '#3a2a90' }),
    use('ink'),
  ] },
  charcoal: { halo: false, line: 0.9, slipFar: 0, layers: [
    use('sheet', { grain: 0.1 }, { paper: '#ded6c8' }),
    use('charcoal', { from: 0.85, to: 0.05 }),
    use('sketch', { spread: 6, width: 1.1 }, { lead: '#1c1a1d' }),
    use('glow', { power: 0.9 }, { heart: '#ffd24a' }),
    use('fibres'),
  ] },
};

export const LOOKS = Object.fromEntries(Object.entries(STACKS).map(([name, look]) => [name, checkLook(look)]));
export const LOOK_NAMES = Object.keys(LOOKS);
