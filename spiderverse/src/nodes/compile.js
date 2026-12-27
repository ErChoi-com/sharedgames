// Turns a graph of nodes into GLSL. Only nodes that reach the output are written.
// Unlinked numbers and colours do not appear in the GLSL: they are read from a table of settings, so changing one
// does not compile again. A column of the table is one mat4: four rows of four numbers, as in shaders/layers.js.
import * as THREE from 'three';
import { GraphError, OUTPUTS, checkGraph } from './check.js';
import { nodeHelpers, pageHelpers } from './glsl.js';
import { NODES, PAGE_UNIT, dataOf, hexToRgb, layerNodeType, optionsOf, socketsOf } from './library.js';
import { LAYERS, checkLook } from '../shaders/layers.js';

export { GraphError, checkGraph };

const PARTS = 'xyzw';
const GLSL_TYPE = { float: 'float', vector: 'vec3', color: 'vec3', pattern: 'vec4' };
const px = section => (section === 'warp' ? 'px' : 'm.px');

/** What an unlinked socket reads when it has no value of its own. */
const IMPLICIT = {
  place: stage => (stage === 'page' ? `(vec3(m.at / uPixel, 0.0) / ${PAGE_UNIT}.0)` : 'vRest'),
  page: (stage, section) => `(vec3(${px(section)} / uPixel, 0.0) / ${PAGE_UNIT}.0)`,
  normal: stage => (stage === 'page' ? 'ndSeen(m.normal)' : 'n'),
  paint: stage => (stage === 'page' ? 'm.base' : 'vec3(0.8)'),
  lightKey: () => 'cameraKey()',
  // A layer draws some marks on the paper and some on the figure, so it gets both places.
  pattern: () => '(vec4(m.px, m.at) / uPixel)',
};

const float = value => { const text = String(value); return /[.e]/.test(text) ? text : `${text}.0`; };
const partsOf = (type, value) => (type === 'color' ? hexToRgb(value) : type === 'vector' ? value : [value]);
const literal = (type, value) => { const parts = partsOf(type, value).map(float); return parts.length === 1 ? parts[0] : `vec3(${parts.join(', ')})`; };

/** Blender's silent conversions between sockets. */
function convert({ expression, type }, wanted) {
  if (type === wanted || (type !== 'float' && wanted !== 'float')) return expression;
  if (type === 'float') return `vec3(${expression})`;
  return type === 'color' ? `ndLuminance(${expression})` : `(dot(${expression}, vec3(1.0)) / 3.0)`;
}

/** A name that follows from the text, so equal functions of several graphs can be shared. */
function nameFor(type, text) {
  let sum = 2166136261;
  for (let i = 0; i < text.length; i++) sum = Math.imul(sum ^ text.charCodeAt(i), 16777619);
  return `nd_${type.replace(/[^a-z0-9]+/gi, '_').replace(/_+$/, '')}_${(sum >>> 0).toString(16)}`;
}

/** Writes the settings into columns of 16 numbers: single numbers share rows, everything else takes a row. */
class SettingsTable {
  constructor() {
    this.list = [];
    this.slots = new Map();
    this.nextRow = 0;
    this.open = null;       // the row that still has room for single numbers
  }

  slot(key, about, parts) {
    if (!this.slots.has(key)) {
      const single = parts.length === 1;
      if (single && (!this.open || this.open.used === 4)) this.open = { row: this.nextRow++, used: 0 };
      const row = single ? this.open.row : this.nextRow++;
      const setting = { ...about, column: row >> 2, row: row & 3, part: single ? this.open.used++ : 0, parts };
      this.list.push(setting);
      this.slots.set(key, setting);
    }
    return this.slots.get(key);
  }

  get columns() { return Math.ceil(this.nextRow / 4); }

  /** All columns behind each other: number c, row r, part p is at c * 16 + r * 4 + p. */
  get data() {
    const data = new Float32Array(this.columns * 16);
    for (const { column, row, part, parts } of this.list) data.set(parts, column * 16 + row * 4 + part);
    return data;
  }
}

class Writer {
  constructor(graph, stage) {
    this.graph = graph;
    this.stage = stage;
    this.used = new Map();       // node path -> names of the outputs that something reads
    this.indexes = new Map();
    this.restart();
  }

  restart() {
    this.functions = {};
    this.table = new SettingsTable();
  }

  index(part) {
    if (!this.indexes.has(part)) {
      this.indexes.set(part, {
        nodes: new Map(part.nodes.map(node => [node.id, node])),
        into: new Map(part.links.map(link => [JSON.stringify(link.to), link.from])),
      });
    }
    return this.indexes.get(part);
  }

  fail(scope, node, message) {
    throw new GraphError(`${NODES[node.type].title} "${node.id}": ${message}`, { node: node.id, group: scope.group });
  }

  /** Writes the given inputs of the output node. Returns { lines, results }. */
  section(name, output, inputNames) {
    this.sectionName = name;
    this.lines = [];
    this.done = new Map();       // node path -> its variables in this section
    const scope = { part: this.graph, path: '', group: null, parent: null, node: null };
    const results = Object.fromEntries(inputNames.map(input => [input, this.input(scope, output, socketsOf(output).inputs.find(socket => socket.name === input))]));
    return { lines: this.lines, results };
  }

  source(scope, node, socket) { return this.index(scope.part).into.get(JSON.stringify([node.id, socket.name])); }

  /** GLSL for what arrives at a socket, in the socket's own type. */
  input(scope, node, socket) {
    if (socket.hidden) return literal(socket.type, socket.default);
    const from = this.source(scope, node, socket);
    if (from) {
      const value = convert(this.output(scope, ...from), socket.type);
      if (socket.implicit === 'pattern') return `(${value}.xyxy * ${PAGE_UNIT}.0)`;
      return socket.limitLink ? `clamp(${value}, ${float(socket.min)}, ${float(socket.max)})` : value;
    }
    const own = node.inputs[socket.name];
    if (own === undefined && socket.implicit) return IMPLICIT[socket.implicit](this.stage, this.sectionName);
    const value = own ?? socket.default;
    const setting = this.setting(scope, node, socket.name, socket.type, value, partsOf(socket.type, value));
    return socket.implicit === 'pattern' ? `(${setting}.xyxy * ${PAGE_UNIT}.0)` : setting;
  }

  setting(scope, node, input, type, value, parts) {
    // A group used twice shares its settings: they belong to the group, not to its uses.
    const key = JSON.stringify([scope.group, node.id, input]);
    const { column, row, part } = this.table.slot(key, { group: scope.group, node: node.id, input, type, value }, parts);
    return `g${column}[${row}]${{ 1: `.${PARTS[part]}`, 3: '.xyz', 4: '' }[parts.length]}`;
  }

  /** { expression, type } of one output of a node. */
  output(scope, id, name) {
    const node = this.index(scope.part).nodes.get(id);
    const sockets = socketsOf(node, this.graph.groups, scope.part);
    const wanted = sockets.outputs.find(socket => socket.name === name);
    if (node.mute && node.type !== 'groupInput') return this.passThrough(scope, node, sockets, wanted);
    if (node.type === 'reroute') {
      const from = this.source(scope, node, sockets.inputs[0]);
      return from ? this.output(scope, ...from) : { expression: 'vec3(0.0)', type: 'color' };
    }
    if (node.type === 'groupInput') return { expression: this.input(scope.parent, scope.node, wanted), type: wanted.type };
    if (node.type === 'group') {
      const part = this.graph.groups[node.options.group];
      const ends = part.nodes.filter(inner => inner.type === 'groupOutput');
      if (ends.length !== 1) this.fail(scope, node, `the group ${node.options.group} needs one Group Output`);
      return { expression: this.input({ part, path: `${scope.path}${id}/`, group: node.options.group, parent: scope, node }, ends[0], wanted), type: wanted.type };
    }
    if (wanted.hidden) return { expression: literal(wanted.type, wanted.default), type: wanted.type };
    return { expression: this.call(scope, node, sockets, name), type: wanted.type };
  }

  // A muted node lets the first fitting input through, a linked one before others.
  passThrough(scope, node, { inputs }, wanted) {
    const open = inputs.filter(socket => !socket.hidden), linked = open.filter(socket => this.source(scope, node, socket));
    const same = socket => socket.type === wanted.type;
    const chosen = linked.find(same) ?? open.find(socket => same(socket) && socket.implicit) ?? linked[0] ?? open.find(same);
    if (!chosen) return { expression: literal(wanted.type, wanted.default), type: wanted.type };
    // Limits belong to the node's own work, which does not happen.
    const expression = this.input(scope, node, { ...chosen, limitLink: false });
    return { expression: chosen.implicit === 'pattern' ? `vec3(${expression}.xy / ${PAGE_UNIT}.0, 0.0)` : convert({ expression, type: chosen.type }, wanted.type), type: wanted.type };
  }

  /** Calls the node's function once per section and returns the variable of one output. */
  call(scope, node, { inputs, outputs }, wanted) {
    const path = scope.path + node.id, spec = NODES[node.type];
    if (spec.only && spec.only !== this.stage) this.fail(scope, node, `only works in a ${spec.only} graph`);
    if (!this.used.has(path)) this.used.set(path, new Set());
    const used = this.used.get(path).add(wanted);
    if (!this.done.has(path)) {
      const data = dataOf(node), rows = [], values = inputs.map(socket => this.input(scope, node, socket));
      for (const [name, { rows: rowsOf }] of Object.entries(spec.data)) {
        rowsOf(data[name]).forEach((row, i) => { rows.push(`${name}${i}`); values.push(this.setting(scope, node, `${name} ${i}`, 'row', row, row)); });
      }
      const body = typeof spec.glsl === 'function' ? spec.glsl({ options: optionsOf(node), used, stage: this.stage, data }) : spec.glsl;
      const readsMark = /\bm\b/.test(body);
      const signature = [
        ...(readsMark ? ['Mark m'] : []),
        ...inputs.map(socket => `${GLSL_TYPE[socket.implicit === 'pattern' ? 'pattern' : socket.type]} ${socket.code}`),
        ...rows.map(row => `vec4 ${row}`), ...outputs.map(socket => `out ${GLSL_TYPE[socket.type]} ${socket.code}`),
      ].join(', ');
      const name = nameFor(node.type, signature + body);
      this.functions[name] = `void ${name}(${signature}) {\n ${body}\n}`;
      const number = this.done.size, variables = outputs.map((_, i) => `v${number}_${i}`);
      // Reserved before the call is written, but the inputs above are already on the page.
      this.done.set(path, Object.fromEntries(outputs.map((socket, i) => [socket.name, variables[i]])));
      const declared = outputs.map((socket, i) => `${GLSL_TYPE[socket.type]} ${variables[i]};`).join(' ');
      this.lines.push(`${declared} ${name}(${[...(readsMark ? ['m'] : []), ...values, ...variables].join(', ')});`);
    }
    return this.done.get(path)[wanted];
  }
}

const readSettings = (lines, reader, first) => [...new Set(lines.join('\n').match(/\bg\d+(?=\[)/g) ?? [])]
  .map(name => `mat4 ${name} = ${reader}(${first + Number(name.slice(1))});`).join(' ');

/** Writes twice: the first time finds out which outputs are read, so a node can leave out the rest. */
function write(graph, stage, sections) {
  const output = graph.nodes.find(node => node.type === OUTPUTS[stage]), writer = new Writer(graph, stage);
  let written;
  for (let round = 0; round < 2; round++) {
    writer.restart();
    written = Object.fromEntries(Object.entries(sections).map(([name, inputs]) => [name, writer.section(name, output, inputs)]));
  }
  return { ...written, functions: writer.functions, table: writer.table };
}

/**
 * A graph as a drawing style for the printed page. Returns
 *   functions: { name: GLSL } to stand once before drawLook, in this order; equal names are equal functions
 *   warp:      statements that read `px` (pixels) and change `p` (design units); '' when the page is not moved
 *   body:      statements that read `m` (the Mark) and change `color`
 *   readsNook: whether the Mark must know its nook
 *   settings:  [{ group, node, input, type, value, column, row, part, parts }]
 *   columns, data: the settings as numbers, 16 for each column
 * `firstColumn` is where the page's table of settings has room for them, `reader` the GLSL function that reads a column.
 */
export function compilePageGraph(graph, { firstColumn = 0, reader = 'settings' } = {}) {
  const { warp, body, functions, table } = write(checkGraph(graph, 'page'), 'page', { warp: ['Warp'], body: ['Color'] });
  const finish = ({ lines }, result) => { const all = [...lines, result]; return `${readSettings(all, reader, firstColumn)}\n ${all.join('\n ')}`; };
  const moves = warp.results.Warp !== IMPLICIT.page('page', 'warp');
  const bodyText = finish(body, `color = ${body.results.Color};`);
  const warpText = finish(warp, `p = ${warp.results.Warp}.xy * ${PAGE_UNIT}.0;`);
  // The costly parts of the Mark, for the functions that a text calls.
  const reads = (text, field) => Object.entries(functions).some(([name, glsl]) => text.includes(name) && new RegExp(`\\bm\\.${field}\\b`).test(glsl));
  const early = /\bm\b/.test(warpText) ? `Mark m = ndEarlyMark(px, ${reads(warpText, 'line')}, ${reads(warpText, 'nook')}); ` : '';
  return {
    functions: { ndHelpers: nodeHelpers, ndPageHelpers: pageHelpers, ...functions },
    warp: moves ? early + warpText : '',
    body: bodyText, readsNook: reads(bodyText, 'nook'),
    settings: table.list, columns: table.columns, data: table.data,
  };
}

/**
 * A graph as paint for one material: inkMaterial(surface, uniforms).
 * uStep is the number of the drawing and uObject a number for this thing (Object Info); both may change at any time.
 * settings, columns and data are as for the page; uGraph holds the data.
 */
export function compileSurfaceGraph(graph) {
  const { paint, functions, table } = write(checkGraph(graph, 'surface'), 'surface', { paint: ['Color', 'Glow', 'Ink ID', 'Light Key', 'Normal', 'Brush Size'] });
  const { results } = paint, columns = Math.max(table.columns, 1), data = table.columns ? table.data : new Float32Array(16);
  const lines = [...paint.lines,
    `color = ${results.Color}; glow = clamp(${results.Glow}, 0.0, 1.0); id = ${results['Ink ID']}; key = normalize(${results['Light Key']}); brushSize = max(${results['Brush Size']}, 0.001); n = normalize(${results.Normal});`];
  const texture = new THREE.DataTexture(data, 4, columns, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return {
    surface: `${nodeHelpers}
mat4 ndSettings(int column) { return mat4(${[0, 1, 2, 3].map(row => `texelFetch(uGraph, ivec2(${row}, column), 0)`).join(', ')}); }
${Object.values(functions).join('\n')}
void surface(inout vec3 color, inout float glow, inout float id) {
 ${readSettings(lines, 'ndSettings', 0)}
 ${lines.join('\n ')}
}`,
    uniforms: { uGraph: { value: texture }, uStep: { value: 0 }, uObject: { value: 0 } },
    settings: table.list, columns, data,
  };
}

const COLUMN_WIDTH = 230;

/** Any look as a graph that draws the same: one Comic node for each layer, in the same order. */
export function graphFromLook(look) {
  if (look.graph) return checkGraph(look.graph, 'page');
  const { layers } = checkLook(look), nodes = [], links = [], last = { Vector: null, Color: null };
  const across = { Vector: 0, Color: 0 };
  layers.forEach(({ layer, params, tints, strength, where }, i) => {
    const isWarp = LAYERS[layer].group === 'warp', socket = isWarp ? 'Vector' : 'Color', id = `${layer}${i + 1}`;
    nodes.push({
      id, type: layerNodeType(layer), inputs: { ...params, ...tints, Strength: strength }, options: isWarp ? {} : { where },
      position: [across[socket]++ * COLUMN_WIDTH, isWarp ? -420 : 0],
    });
    if (last[socket]) links.push({ from: [last[socket], socket], to: [id, socket] });
    last[socket] = id;
  });
  nodes.push({ id: 'output', type: 'pageOutput', inputs: {}, options: {}, position: [Math.max(across.Vector, across.Color) * COLUMN_WIDTH, 0] });
  if (last.Color) links.push({ from: [last.Color, 'Color'], to: ['output', 'Color'] });
  if (last.Vector) links.push({ from: [last.Vector, 'Vector'], to: ['output', 'Warp'] });
  return checkGraph({ nodes, links }, 'page');
}
