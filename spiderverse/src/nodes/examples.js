// Graphs that show what a stack of layers cannot do. Each is { title, about, kind: 'page' | 'surface', graph }.
import { graphFromLook } from './compile.js';
import { checkGraph } from './check.js';
import { LOOKS } from '../looks.js';

/** node('noise', 'id', [x, y], { Scale: 3 }, { type: 'fBM' }) */
const node = (type, id, position, inputs = {}, options = {}, more = {}) => ({ id, type, position, inputs, options, ...more });
/** wires('a.Color > b.Color', ...) */
const wires = (...texts) => texts.map(text => {
  const [from, to] = text.split(' > ').map(end => { const dot = end.indexOf('.'); return [end.slice(0, dot), end.slice(dot + 1)]; });
  return { from, to };
});
const stops = (...pairs) => pairs.map(([at, color]) => ({ at, color }));

/** A whole look as a group with one output. With `takesColor` the paint layer is left out and the picture comes in from outside. */
function lookGroup(look, takesColor = false) {
  const { nodes, links } = graphFromLook({ ...look, layers: look.layers.filter(({ layer }) => !(takesColor && layer === 'paint')) });
  const inner = nodes.filter(({ type }) => type !== 'pageOutput'), first = inner.find(({ options }) => options.where);
  const [, end] = nodes.at(-1).position, right = nodes.at(-1).position[0];
  return {
    inputs: takesColor ? [{ name: 'Color', type: 'color', default: '#ffffff' }] : [], outputs: [{ name: 'Color', type: 'color' }],
    nodes: [...(takesColor ? [node('groupInput', 'in', [-240, 0])] : []), ...inner, node('groupOutput', 'out', [right, end])],
    links: [
      ...links.filter(({ to }) => to[0] !== 'output'), ...links.filter(({ to }) => to[0] === 'output' && to[1] === 'Color').map(({ from }) => ({ from, to: ['out', 'Color'] })),
      ...(takesColor ? wires(`in.Color > ${first.id}.Color`) : []),
    ],
  };
}

const windHatching = {
  title: 'Hatching in the wind', about: 'A noise texture turns the pen strokes, so shade flows like hair', kind: 'page',
  graph: {
    nodes: [
      node('texCoord', 'place', [-760, 260]), node('noise', 'wind', [-540, 260], { Scale: 0.9, Detail: 1, Distortion: 0.6 }, { dimensions: '2D' }),
      node('mapRange', 'angle', [-310, 260], { 'To Min': -1.6, 'To Max': 1.6 }),
      node('layer:paint', 'paint', [-540, 0]), node('layer:steps', 'shadow', [-310, 0], { edge: 0.42, own: 0.8, shadow: '#5b38a0' }),
      node('layer:hatching', 'strokes', [-60, 0], { gap: 6, from: 0.72, to: 0.1 }), node('layer:core', 'black', [180, 0]),
      node('layer:ink', 'line', [410, 0]), node('layer:grain', 'paper', [640, 0]), node('pageOutput', 'out', [870, 0]),
    ],
    links: wires('place.Object > wind.Vector', 'wind.Factor > angle.Value', 'angle.Result > strokes.angle', 'paint.Color > shadow.Color', 'shadow.Color > strokes.Color',
      'strokes.Color > black.Color', 'black.Color > line.Color', 'line.Color > paper.Color', 'paper.Color > out.Color'),
  },
};

const twoWorlds = {
  title: 'Two worlds on one body', about: 'Voronoi cells decide which world draws each piece. Each world is a group: press Tab to open it', kind: 'page',
  graph: {
    nodes: [
      node('texCoord', 'place', [-700, -260]), node('time', 'time', [-930, -60], { Hold: 6 }),
      node('voronoi', 'cells', [-450, -260], { Scale: 1.7 }, { dimensions: '2D' }), node('separateColor', 'one', [-220, -260]),
      node('vectorMath', 'jump', [-700, -60], { B: [3.7, 1.9, 0] }, { operation: 'Multiply Add' }),
      node('math', 'choose', [0, -260], { B: 0.5 }, { operation: 'Greater Than' }),
      node('group', 'home', [-220, 60], {}, { group: 'Print world' }), node('group', 'other', [-220, 200], {}, { group: 'Neon world' }),
      node('voronoi', 'border', [-450, 330], { Scale: 1.7 }, { dimensions: '2D', feature: 'Distance to Edge' }), node('math', 'crack', [0, 330], { B: 0.025 }, { operation: 'Less Than' }),
      node('mix', 'worlds', [230, 0]), node('mix', 'seam', [460, 0], { B: '#fffaf0' }), node('pageOutput', 'out', [690, 0]),
    ],
    links: wires('time.Random > jump.A', 'place.Object > jump.C', 'jump.Vector > cells.Vector', 'jump.Vector > border.Vector', 'cells.Color > one.Color', 'one.Red > choose.A',
      'choose.Value > worlds.Factor', 'home.Color > worlds.A', 'other.Color > worlds.B', 'worlds.Result > seam.A', 'border.Distance > crack.A', 'crack.Value > seam.Factor', 'seam.Result > out.Color'),
    groups: { 'Print world': lookGroup(LOOKS.print), 'Neon world': lookGroup(LOOKS.neon) },
  },
};

const distantDots = {
  title: 'Dots that grow with distance', about: 'Distance sets the size of the printed dots: fine on the figure, coarse on the horizon', kind: 'page',
  graph: {
    nodes: [
      node('attribute', 'page', [-560, 240]), node('floatCurve', 'bend', [-340, 240], {}, { curve: [[0, 0], [0.35, 0.6], [1, 1]] }), node('mapRange', 'size', [-110, 240], { 'To Min': 4, 'To Max': 26, Steps: 5 }, { interpolation: 'Stepped Linear' }),
      node('layer:paint', 'paint', [-340, 0]), node('layer:steps', 'shadow', [-110, 0], { edge: 0.4, own: 0.7 }),
      node('layer:dots', 'screen', [130, 0], { from: 0.9, to: 0.1, most: 0.8, own: 0.1, ink: '#2a1148' }), node('layer:haze', 'air', [370, 0], { amount: 0.4 }),
      node('layer:ink', 'line', [610, 0]), node('pageOutput', 'out', [850, 0]),
    ],
    links: wires('page.Far > bend.Value', 'bend.Value > size.Value', 'size.Result > screen.size', 'paint.Color > shadow.Color', 'shadow.Color > screen.Color', 'screen.Color > air.Color', 'air.Color > line.Color', 'line.Color > out.Color'),
  },
};

const lightInk = {
  title: 'Ink that knows the light', about: 'The line runs through a colour ramp: violet in shade, red at the edge, gold in the light', kind: 'page',
  graph: {
    nodes: [
      node('shaderToRgb', 'light', [-560, 240]), node('colorRamp', 'ramp', [-340, 240], {}, { interpolation: 'Constant', stops: stops([0, '#1c0a48'], [0.34, '#c2104e'], [0.58, '#ff7a1a'], [0.78, '#ffd21f']) }),
      node('layer:sheet', 'paper', [-340, 0], { paper: '#fbf3e2' }), node('mix', 'wash', [-110, 0], { Factor: 0.28 }, { blend: 'Multiply' }), node('attribute', 'page', [-560, 520]),
      node('layer:contour', 'engraving', [130, 0], { gap: 5, bend: 60, from: 0.75, to: 0.05 }), node('layer:ink', 'line', [370, 0], { farSolid: 0.6 }), node('pageOutput', 'out', [610, 0]),
    ],
    links: wires('light.Light > ramp.Factor', 'paper.Color > wash.A', 'page.Paint > wash.B', 'wash.Result > engraving.Color', 'ramp.Color > engraving.ink', 'engraving.Color > line.Color', 'ramp.Color > line.near_', 'line.Color > out.Color'),
  },
};

const glitch = {
  title: 'Glitch, as a group', about: 'Rows jump every few drawings and the colours slip apart. The Amount of the group turns it up', kind: 'page',
  graph: {
    nodes: [
      node('group', 'glitch', [-260, 0], { Amount: 0.55, Split: 0.09 }, { group: 'Glitch' }), node('group', 'style', [0, 0], {}, { group: 'Print stack' }), node('pageOutput', 'out', [240, 0]),
    ],
    links: wires('glitch.Color > style.Color', 'style.Color > out.Color', 'glitch.Warp > out.Warp'),
    groups: {
      Glitch: {
        inputs: [{ name: 'Amount', type: 'float', default: 0.5, min: 0, max: 1 }, { name: 'Split', type: 'float', default: 0.08, min: 0, max: 1 }],
        outputs: [{ name: 'Color', type: 'color' }, { name: 'Warp', type: 'vector' }],
        nodes: [
          node('groupInput', 'in', [-900, 0]), node('texCoord', 'place', [-900, 200]), node('time', 'beat', [-900, 480], { Hold: 3 }),
          node('vectorMath', 'rows', [-660, 200], { B: [9, 0.22, 1] }, { operation: 'Snap' }), node('whiteNoise', 'roll', [-420, 200], {}, { dimensions: '4D' }),
          node('separateColor', 'dice', [-200, 200]), node('math', 'jumps', [20, 80], {}, { operation: 'Less Than' }), node('math', 'reach', [20, 300], {}, { operation: 'Multiply' }),
          node('displacement', 'slide', [260, 200], { Midlevel: 0.25, Scale: 1.6 }),
          node('combineXyz', 'right', [-660, -260]), node('vectorMath', 'left', [-420, -100], { Scale: -1 }, { operation: 'Scale' }),
          node('vectorMath', 'placeR', [-200, -380]), node('vectorMath', 'placeB', [-200, -160]), node('pageImage', 'imageR', [20, -380]), node('pageImage', 'imageB', [20, -160]), node('attribute', 'here', [20, -640]),
          node('separateColor', 'partsR', [240, -380]), node('separateColor', 'partsG', [240, -560]), node('separateColor', 'partsB', [240, -160]), node('combineColor', 'joined', [480, -380]),
          node('groupOutput', 'out', [720, 0]),
        ],
        links: wires('place.Page > rows.A', 'rows.Vector > roll.Vector', 'beat.Drawing > roll.W', 'roll.Color > dice.Color', 'dice.Red > jumps.A', 'in.Amount > jumps.B', 'jumps.Value > reach.A', 'dice.Green > reach.B',
          'reach.Value > slide.Height', 'slide.Vector > out.Warp', 'in.Split > right.X', 'right.Vector > left.A', 'place.Page > placeR.A', 'right.Vector > placeR.B', 'place.Page > placeB.A', 'left.Vector > placeB.B',
          'placeR.Vector > imageR.Vector', 'placeB.Vector > imageB.Vector', 'imageR.Color > partsR.Color', 'here.Paint > partsG.Color', 'imageB.Color > partsB.Color',
          'partsR.Red > joined.Red', 'partsG.Green > joined.Green', 'partsB.Blue > joined.Blue', 'joined.Color > out.Color'),
      },
      'Print stack': lookGroup(LOOKS.print, true),
    },
  },
};

const cosmic = {
  title: 'Cosmic energy', about: 'Boiling black dots over a hot field, built from two Voronoi textures and one ramp', kind: 'page',
  graph: {
    nodes: [
      node('texCoord', 'place', [-900, 120]), node('time', 'time', [-1120, 380], { Speed: 0.03 }), node('combineXyz', 'rise', [-900, 380]), node('vectorMath', 'move', [-680, 240], {}, { operation: 'Subtract' }),
      node('noise', 'heat', [-440, 420], { Scale: 0.7, Detail: 2, Distortion: 0.8 }, { dimensions: '2D' }), node('voronoi', 'big', [-440, 100], { Scale: 2.1 }, { dimensions: '2D' }), node('voronoi', 'small', [-440, -200], { Scale: 5.3 }, { dimensions: '2D' }),
      node('math', 'nearest', [-200, 0], {}, { operation: 'Minimum' }), node('math', 'black', [20, 0], {}, { operation: 'Less Than' }), node('mapRange', 'size', [-200, 220], { 'From Min': 0.3, 'From Max': 0.7, 'To Min': 0.55, 'To Max': 0.1 }),
      node('colorRamp', 'fire', [-200, 480], {}, { interpolation: 'Constant', stops: stops([0, '#2a0a5c'], [0.38, '#ff1a6b'], [0.52, '#ff9a1a'], [0.64, '#fff3a0']) }),
      node('mix', 'field', [260, 200], { B: '#120a26' }), node('group', 'style', [260, -40], {}, { group: 'Print world' }), node('attribute', 'page', [260, 480]), node('mix', 'join', [500, 0]), node('pageOutput', 'out', [740, 0]),
    ],
    links: wires('time.Drawing > rise.Y', 'place.Page > move.A', 'rise.Vector > move.B', 'move.Vector > heat.Vector', 'move.Vector > big.Vector', 'move.Vector > small.Vector', 'big.Distance > nearest.A', 'small.Distance > nearest.B',
      'nearest.Value > black.A', 'heat.Factor > size.Value', 'size.Result > black.B', 'heat.Factor > fire.Factor', 'fire.Color > field.A', 'black.Value > field.Factor', 'page.Figure > join.Factor', 'field.Result > join.A', 'style.Color > join.B', 'join.Result > out.Color'),
    groups: { 'Print world': lookGroup(LOOKS.print) },
  },
};

const graffiti = {
  title: 'Brick and graffiti', about: 'A wall with sprayed colour: a surface graph, for the paint of one material', kind: 'surface',
  graph: {
    nodes: [
      node('texCoord', 'place', [-1000, 0]), node('separateXyz', 'parts', [-780, 0]), node('math', 'round', [-780, 180], {}, { operation: 'Add' }), node('combineXyz', 'wall', [-560, 0]),
      node('brick', 'bricks', [-320, -60], { Color1: '#a83a4c', Color2: '#6e2444', Mortar: '#d9b9a0', Scale: 2.2, 'Mortar Size': 0.018 }),
      node('noise', 'cloud', [-560, 380], { Scale: 1.3, Detail: 1, Distortion: 1.2 }), node('colorRamp', 'tags', [-320, 400], {}, { interpolation: 'Constant', stops: stops([0, '#12d8f0'], [0.42, '#ff1a6b'], [0.55, '#ffd21f']) }),
      node('noise', 'where', [-560, 680], { Scale: 0.8, Detail: 3, Roughness: 0.6 }), node('math', 'sprayed', [-320, 680], { B: 0.52 }, { operation: 'Greater Than' }),
      node('mix', 'paint', [0, 0]), node('mix', 'joints', [220, 0], { Factor: 0.35 }, { blend: 'Multiply' }), node('math', 'line', [0, 400], { B: 0.35 }, { operation: 'Multiply' }), node('math', 'both', [220, 400]),
      node('invert', 'low', [0, 640]), node('bump', 'relief', [220, 640], { Strength: 0.8, Distance: 0.03 }), node('surfaceOutput', 'out', [460, 0], { 'Brush Size': 0.25 }),
    ],
    links: wires('place.Object > parts.Vector', 'parts.X > round.A', 'parts.Z > round.B', 'round.Value > wall.X', 'parts.Y > wall.Y', 'wall.Vector > bricks.Vector', 'place.Object > cloud.Vector', 'cloud.Factor > tags.Factor',
      'place.Object > where.Vector', 'where.Factor > sprayed.A', 'bricks.Color > paint.A', 'tags.Color > paint.B', 'sprayed.Value > paint.Factor', 'paint.Result > joints.A', 'bricks.Color > joints.B', 'joints.Result > out.Color',
      'sprayed.Value > line.A', 'line.Value > both.A', 'bricks.Factor > both.B', 'both.Value > out.Ink ID', 'bricks.Factor > low.Color', 'low.Color > relief.Height', 'relief.Normal > out.Normal'),
  },
};
const rust = {
  title: 'Peeling paint', about: 'Enamel, primer and rust in hard-edged patches, with a drawn line around each', kind: 'surface',
  graph: {
    nodes: [
      node('texCoord', 'place', [-800, 0]), node('noise', 'patches', [-560, 0], { Scale: 2.4, Detail: 4, Roughness: 0.62, Distortion: 0.5 }),
      node('colorRamp', 'coats', [-320, 0], {}, { interpolation: 'Constant', stops: stops([0, '#7a2a1c'], [0.4, '#c4682a'], [0.47, '#f2e2c0'], [0.52, '#05a8ad']) }),
      node('colorRamp', 'lines', [-320, 280], {}, { interpolation: 'Constant', stops: stops([0, '#202020'], [0.4, '#606060'], [0.47, '#a0a0a0'], [0.52, '#e0e0e0']) }),
      node('layerWeight', 'edge', [-560, 380], { Blend: 0.35 }), node('mix', 'shine', [-60, 0], { B: '#fffbe0' }), node('math', 'rim', [-320, 540], { B: 0.75 }, { operation: 'Greater Than' }), node('surfaceOutput', 'out', [180, 0]),
    ],
    links: wires('place.Object > patches.Vector', 'patches.Factor > coats.Factor', 'patches.Factor > lines.Factor', 'edge.Facing > rim.A', 'rim.Value > shine.Factor', 'coats.Color > shine.A', 'shine.Result > out.Color', 'lines.Color > out.Ink ID'),
  },
};

export const EXAMPLES = Object.fromEntries(Object.entries({ windHatching, twoWorlds, distantDots, lightInk, glitch, cosmic, graffiti, rust })
  .map(([name, example]) => [name, { ...example, graph: checkGraph(example.graph, example.kind) }]));
