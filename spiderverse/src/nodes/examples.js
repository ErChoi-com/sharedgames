// Graphs that show what a stack of layers cannot do. Each is
// { title, about, kind: 'page' | 'surface', graph, scene }; scene: { subject, city? } suits it in the preview.
import { graphFromLook } from './compile.js';
import { checkGraph } from './check.js';
import { arrangeGraph } from './layout.js';
import { LOOKS } from '../looks.js';

/** node('noise', 'id', { Scale: 3 }, { type: 'fBM' }). The layout gives the places. */
const node = (type, id, inputs = {}, options = {}) => ({ id, type, inputs, options });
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
  return {
    inputs: takesColor ? [{ name: 'Color', type: 'color', default: '#ffffff' }] : [], outputs: [{ name: 'Color', type: 'color' }],
    nodes: [...(takesColor ? [node('groupInput', 'in')] : []), ...inner, node('groupOutput', 'out')],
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
      node('texCoord', 'place'), node('noise', 'wind', { Scale: 0.7, Detail: 0, Distortion: 0.3 }, { dimensions: '2D' }),
      node('mapRange', 'angle', { 'To Min': -1.6, 'To Max': 1.6 }),
      node('layer:paint', 'paint'), node('layer:steps', 'shadow', { edge: 0.42, own: 0.8, shadow: '#5b38a0' }),
      node('layer:hatching', 'strokes', { gap: 8, from: 0.72, to: 0.1 }, { where: 'figure' }), node('layer:core', 'black'),
      node('layer:ink', 'line'), node('layer:grain', 'paper'), node('pageOutput', 'out'),
    ],
    links: wires('place.Object > wind.Vector', 'wind.Factor > angle.Value', 'angle.Result > strokes.angle', 'paint.Color > shadow.Color', 'shadow.Color > strokes.Color',
      'strokes.Color > black.Color', 'black.Color > line.Color', 'line.Color > paper.Color', 'paper.Color > out.Color'),
  },
};

const twoWorlds = {
  title: 'Two worlds on one body', about: 'Voronoi cells decide which world draws each piece of the figure. Each world is a group: press Tab to open it', kind: 'page',
  graph: {
    nodes: [
      node('texCoord', 'place'), node('time', 'time', { Hold: 6 }), node('vectorMath', 'jump', { B: [3.7, 1.9, 0] }, { operation: 'Multiply Add' }),
      node('voronoi', 'cells', { Scale: 1.3 }, { dimensions: '2D' }), node('separateColor', 'one'), node('math', 'choose', { B: 0.5 }, { operation: 'Greater Than' }),
      node('voronoi', 'border', { Scale: 1.3 }, { dimensions: '2D', feature: 'Distance to Edge' }), node('math', 'crack', { B: 0.022 }, { operation: 'Less Than' }),
      node('attribute', 'page'), node('math', 'seamHere', {}, { operation: 'Multiply' }), node('math', 'otherHere', {}, { operation: 'Multiply' }),
      node('group', 'home', {}, { group: 'Print world' }), node('group', 'other', {}, { group: 'Neon world' }),
      node('mix', 'worlds'), node('mix', 'seam', { B: '#fffaf0' }), node('pageOutput', 'out'),
    ],
    links: wires('time.Random > jump.A', 'place.Object > jump.C', 'jump.Vector > cells.Vector', 'jump.Vector > border.Vector', 'cells.Color > one.Color', 'one.Red > choose.A',
      'choose.Value > otherHere.A', 'page.Figure > otherHere.B', 'otherHere.Value > worlds.Factor', 'home.Color > worlds.A', 'other.Color > worlds.B', 'worlds.Result > seam.A',
      'border.Distance > crack.A', 'crack.Value > seamHere.A', 'page.Figure > seamHere.B', 'seamHere.Value > seam.Factor', 'seam.Result > out.Color'),
    groups: { 'Print world': lookGroup(LOOKS.print), 'Neon world': lookGroup(LOOKS.neon) },
  },
};

const distantDots = {
  title: 'Dots that grow with distance', about: 'Distance sets the size of the printed dots: fine on the figure, coarse on the horizon', scene: { subject: 'prop:taxi', city: true }, kind: 'page',
  graph: {
    nodes: [
      node('attribute', 'page'), node('floatCurve', 'bend', {}, { curve: [[0, 0], [0.35, 0.6], [1, 1]] }), node('mapRange', 'size', { 'To Min': 4, 'To Max': 26, Steps: 5 }, { interpolation: 'Stepped Linear' }),
      node('layer:paint', 'paint'), node('layer:steps', 'shadow', { edge: 0.4, own: 0.7 }),
      node('layer:dots', 'screen', { from: 0.9, to: 0.1, most: 0.8, own: 0.1, ink: '#2a1148' }), node('layer:haze', 'air', { amount: 0.4 }),
      node('layer:ink', 'line'), node('pageOutput', 'out'),
    ],
    links: wires('page.Far > bend.Value', 'bend.Value > size.Value', 'size.Result > screen.size', 'paint.Color > shadow.Color', 'shadow.Color > screen.Color', 'screen.Color > air.Color', 'air.Color > line.Color', 'line.Color > out.Color'),
  },
};

const lightInk = {
  title: 'Ink that knows the light', about: 'The line runs through a colour ramp: violet in shade, red at the edge, gold in the light', kind: 'page',
  graph: {
    nodes: [
      node('shaderToRgb', 'light'), node('colorRamp', 'ramp', {}, { interpolation: 'Constant', stops: stops([0, '#1c0a48'], [0.34, '#c2104e'], [0.58, '#ff7a1a'], [0.78, '#ffd21f']) }),
      node('layer:sheet', 'paper', { paper: '#fbf3e2' }), node('mix', 'wash', { Factor: 0.5 }, { blend: 'Multiply' }), node('attribute', 'page'),
      node('layer:contour', 'engraving', { gap: 5, bend: 60, from: 0.75, to: 0.05 }, { where: 'figure' }), node('layer:ink', 'line', { farSolid: 0.6 }), node('pageOutput', 'out'),
    ],
    links: wires('light.Light > ramp.Factor', 'paper.Color > wash.A', 'page.Paint > wash.B', 'wash.Result > engraving.Color', 'ramp.Color > engraving.ink', 'engraving.Color > line.Color', 'ramp.Color > line.near_', 'line.Color > out.Color'),
  },
};

const glitch = {
  title: 'Glitch, as a group', about: 'Rows jump every few drawings and the colours slip apart. The Amount of the group turns it up', kind: 'page',
  graph: {
    nodes: [
      node('group', 'glitch', { Amount: 0.55, Split: 0.09 }, { group: 'Glitch' }), node('group', 'style', {}, { group: 'Print stack' }), node('pageOutput', 'out'),
    ],
    links: wires('glitch.Color > style.Color', 'style.Color > out.Color', 'glitch.Warp > out.Warp'),
    groups: {
      Glitch: {
        inputs: [{ name: 'Amount', type: 'float', default: 0.5, min: 0, max: 1 }, { name: 'Split', type: 'float', default: 0.08, min: 0, max: 1 }],
        outputs: [{ name: 'Color', type: 'color' }, { name: 'Warp', type: 'vector' }],
        nodes: [
          node('groupInput', 'in'), node('texCoord', 'place'), node('time', 'beat', { Hold: 3 }),
          node('vectorMath', 'rows', { B: [9, 0.22, 1] }, { operation: 'Snap' }), node('whiteNoise', 'roll', {}, { dimensions: '4D' }),
          node('separateColor', 'dice'), node('math', 'jumps', {}, { operation: 'Less Than' }), node('math', 'reach', {}, { operation: 'Multiply' }),
          node('displacement', 'slide', { Midlevel: 0.25, Scale: 1.6 }),
          node('combineXyz', 'right'), node('vectorMath', 'left', { Scale: -1 }, { operation: 'Scale' }),
          node('vectorMath', 'placeR'), node('vectorMath', 'placeB'), node('pageImage', 'imageR'), node('pageImage', 'imageB'), node('attribute', 'here'),
          node('separateColor', 'partsR'), node('separateColor', 'partsG'), node('separateColor', 'partsB'), node('combineColor', 'joined'),
          node('groupOutput', 'out'),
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

const cosmicEnergy = {
  title: 'Cosmic energy', about: 'Boiling black dots over a hot field, built from two Voronoi textures and one ramp', kind: 'page',
  graph: {
    nodes: [
      node('texCoord', 'place'), node('time', 'time', { Speed: 0.03 }), node('combineXyz', 'rise'), node('vectorMath', 'move', {}, { operation: 'Subtract' }),
      node('noise', 'heat', { Scale: 0.7, Detail: 2, Distortion: 0.8 }, { dimensions: '2D' }), node('voronoi', 'big', { Scale: 2.1 }, { dimensions: '2D' }), node('voronoi', 'small', { Scale: 5.3 }, { dimensions: '2D' }),
      node('math', 'nearest', {}, { operation: 'Minimum' }), node('math', 'black', {}, { operation: 'Less Than' }), node('mapRange', 'size', { 'From Min': 0.3, 'From Max': 0.7, 'To Min': 0.55, 'To Max': 0.1 }),
      node('colorRamp', 'fire', {}, { interpolation: 'Constant', stops: stops([0, '#2a0a5c'], [0.38, '#ff1a6b'], [0.52, '#ff9a1a'], [0.64, '#fff3a0']) }),
      node('mix', 'field', { B: '#120a26' }), node('group', 'style', {}, { group: 'Print world' }), node('attribute', 'page'), node('mix', 'join'), node('pageOutput', 'out'),
    ],
    links: wires('time.Drawing > rise.Y', 'place.Page > move.A', 'rise.Vector > move.B', 'move.Vector > heat.Vector', 'move.Vector > big.Vector', 'move.Vector > small.Vector', 'big.Distance > nearest.A', 'small.Distance > nearest.B',
      'nearest.Value > black.A', 'heat.Factor > size.Value', 'size.Result > black.B', 'heat.Factor > fire.Factor', 'fire.Color > field.A', 'black.Value > field.Factor', 'page.Figure > join.Factor', 'field.Result > join.A', 'style.Color > join.B', 'join.Result > out.Color'),
    groups: { 'Print world': lookGroup(LOOKS.print) },
  },
};

const graffiti = {
  title: 'Brick and graffiti', about: 'A wall with sprayed colour: a surface graph, for the paint of one material', scene: { subject: 'prop:brick-walk-up' }, kind: 'surface',
  graph: {
    nodes: [
      node('texCoord', 'place'), node('separateXyz', 'parts'), node('math', 'round', {}, { operation: 'Add' }), node('combineXyz', 'wall'),
      node('brick', 'bricks', { Color1: '#a83a4c', Color2: '#6e2444', Mortar: '#d9b9a0', Scale: 0.32, 'Mortar Size': 0.025 }),
      node('noise', 'cloud', { Scale: 0.2, Detail: 1, Distortion: 0.8 }), node('colorRamp', 'tags', {}, { interpolation: 'Constant', stops: stops([0, '#12d8f0'], [0.42, '#ff1a6b'], [0.55, '#ffd21f']) }),
      node('noise', 'where', { Scale: 0.14, Detail: 2, Roughness: 0.5 }), node('math', 'sprayed', { B: 0.52 }, { operation: 'Greater Than' }),
      node('mix', 'paint'), node('mix', 'joints', { Factor: 0.35 }, { blend: 'Multiply' }), node('mapRange', 'line', { 'To Min': 0.2, 'To Max': 0.6 }),
      node('invert', 'low'), node('bump', 'relief', { Strength: 0.2, Distance: 0.1 }), node('surfaceOutput', 'out', { 'Brush Size': 0.25 }),
    ],
    links: wires('place.Object > parts.Vector', 'parts.X > round.A', 'parts.Z > round.B', 'round.Value > wall.X', 'parts.Y > wall.Y', 'wall.Vector > bricks.Vector', 'place.Object > cloud.Vector', 'cloud.Factor > tags.Factor',
      'place.Object > where.Vector', 'where.Factor > sprayed.A', 'bricks.Color > paint.A', 'tags.Color > paint.B', 'sprayed.Value > paint.Factor', 'paint.Result > joints.A', 'bricks.Color > joints.B', 'joints.Result > out.Color',
      'sprayed.Value > line.Value', 'line.Result > out.Ink ID', 'bricks.Factor > low.Color', 'low.Color > relief.Height', 'relief.Normal > out.Normal'),
  },
};
const rust = {
  title: 'Peeling paint', about: 'Enamel, primer and rust in hard-edged patches, with a drawn line around each', scene: { subject: 'prop:taxi' }, kind: 'surface',
  graph: {
    nodes: [
      node('texCoord', 'place'), node('noise', 'patches', { Scale: 0.8, Detail: 3, Roughness: 0.5, Distortion: 0.4 }),
      node('colorRamp', 'coats', {}, { interpolation: 'Constant', stops: stops([0, '#7a2a1c'], [0.4, '#c4682a'], [0.47, '#f2e2c0'], [0.52, '#05a8ad']) }),
      node('colorRamp', 'lines', {}, { interpolation: 'Constant', stops: stops([0, '#202020'], [0.4, '#606060'], [0.47, '#a0a0a0'], [0.52, '#e0e0e0']) }),
      node('layerWeight', 'edge', { Blend: 0.35 }), node('mix', 'shine', { B: '#fffbe0' }), node('math', 'rim', { B: 0.75 }, { operation: 'Greater Than' }), node('surfaceOutput', 'out'),
    ],
    links: wires('place.Object > patches.Vector', 'patches.Factor > coats.Factor', 'patches.Factor > lines.Factor', 'edge.Facing > rim.A', 'rim.Value > shine.Factor', 'coats.Color > shine.A', 'shine.Result > out.Color', 'lines.Color > out.Ink ID'),
  },
};

export const EXAMPLES = Object.fromEntries(Object.entries({ windHatching, twoWorlds, distantDots, lightInk, glitch, cosmicEnergy, graffiti, rust })
  .map(([name, example]) => [name, { scene: { subject: 'cast:courier' }, ...example, graph: arrangeGraph(checkGraph(example.graph, example.kind)) }]));
