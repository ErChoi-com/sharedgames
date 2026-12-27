import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GraphError, checkGraph, compilePageGraph, compileSurfaceGraph, graphFromLook } from '../src/nodes/compile.js';
import { EXAMPLES } from '../src/nodes/examples.js';
import { NODES, layerNodeType, showsFor, socketsOf } from '../src/nodes/library.js';
import { NodeDocument } from '../src/nodes/document.js';
import { LOOKS } from '../src/looks.js';
import { LAYERS } from '../src/shaders/layers.js';

const link = (from, output, to, input) => ({ from: [from, output], to: [to, input] });
const page = (nodes, links, groups) => ({ nodes: [...nodes, { id: 'out', type: 'pageOutput' }], links, groups });
const compile = (nodes, links, groups) => compilePageGraph(page(nodes, links, groups));
const structural = type => NODES[type].special;

/** A graph in which one output of one node reaches the output. */
function alone(type, options = {}) {
  const node = { id: 'a', type, options };
  const output = socketsOf(node).outputs.find(socket => !socket.hidden);
  return NODES[type].only === 'surface' ? null : page([node], [link('a', output.name, 'out', 'Color')]);
}

test('every node compiles alone with its defaults, and with every option', () => {
  for (const type of Object.keys(NODES).filter(type => !structural(type))) {
    for (const options of [{}, ...Object.entries(NODES[type].options).flatMap(([name, choices]) => choices.map(choice => ({ [name]: choice })))]) {
      const { body, functions } = compilePageGraph(alone(type, options));
      assert.match(body, /color = /);
      assert.equal(Object.keys(functions).length, 3, type);
      assert.doesNotMatch(body + Object.values(functions).join(), /undefined|NaN|\[object/, type);
    }
  }
});

test('every node has sockets with names of their own', () => {
  for (const [type, node] of Object.entries(NODES)) {
    for (const list of [node.inputs, node.outputs]) assert.equal(new Set(list.map(({ name }) => name)).size, list.length, type);
    const codes = [...node.inputs, ...node.outputs].map(({ code }) => code);
    if (!node.special) assert.equal(new Set(codes).size, codes.length, type);
    for (const [name, when] of Object.entries(node.optionWhen ?? {})) assert.ok(node.options[name] && showsFor(null, when), type);
  }
});

test('every layer is a node with all its settings as sockets', () => {
  for (const [layer, { params, tints = {} }] of Object.entries(LAYERS)) {
    const names = NODES[layerNodeType(layer)].inputs.map(({ name }) => name);
    for (const name of [...Object.keys(params), ...Object.keys(tints), 'Strength', 'Mask', 'Vector']) assert.ok(names.includes(name), `${layer} ${name}`);
  }
});

test('sockets convert as in Blender', () => {
  const into = (nodes, links) => compile(nodes, links).body;
  assert.match(into([{ id: 'c', type: 'rgb' }, { id: 'g', type: 'gamma' }], [link('c', 'Color', 'g', 'Gamma'), link('g', 'Color', 'out', 'Color')]), /ndLuminance\(v0_0\)/);
  assert.match(into([{ id: 'v', type: 'value' }], [link('v', 'Value', 'out', 'Color')]), /vec3\(v0_0\)/);
  assert.match(into([{ id: 'v', type: 'combineXyz' }, { id: 'g', type: 'gamma' }], [link('v', 'Vector', 'g', 'Gamma'), link('g', 'Color', 'out', 'Color')]), /dot\(v0_0, vec3\(1\.0\)\) \/ 3\.0/);
  assert.doesNotMatch(into([{ id: 'v', type: 'combineXyz' }], [link('v', 'Vector', 'out', 'Color')]), /ndLum|dot/);
});

test('a linked layer setting stays in its range', () => {
  const { body } = compile([{ id: 't', type: 'time' }, { id: 'd', type: 'layer:dots' }], [link('t', 'Drawing', 'd', 'size'), link('d', 'Color', 'out', 'Color')]);
  assert.match(body, /clamp\(v0_0, 2\.0, 40\.0\)/);
});

test('nodes that do not reach the output are left out', () => {
  const { functions, settings } = compile([{ id: 'v', type: 'rgb' }, { id: 'idle', type: 'noise' }, { id: 'm', type: 'math' }], [link('v', 'Color', 'out', 'Color'), link('idle', 'Factor', 'm', 'A')]);
  assert.equal(Object.keys(functions).filter(name => name.startsWith('nd_')).length, 1);
  assert.deepEqual(settings.map(({ node }) => node), ['v']);
});

test('numbers change the settings, never the shader', () => {
  const graph = (size, ink) => page([{ id: 'd', type: 'layer:dots', inputs: { size, ink } }], [link('d', 'Color', 'out', 'Color')]);
  const a = compilePageGraph(graph(5, '#ff0000')), b = compilePageGraph(graph(9, '#00ff00'));
  assert.equal(a.body, b.body);
  assert.deepEqual(a.functions, b.functions);
  const at = (result, input) => { const { column, row, part } = result.settings.find(setting => setting.input === input); return result.data[column * 16 + row * 4 + part]; };
  assert.equal(at(a, 'size'), 5);
  assert.equal(at(b, 'size'), 9);
  assert.equal(at(b, 'ink'), 0);
  assert.equal(b.data.length, b.columns * 16);
  assert.match(compilePageGraph(graph(5, '#ff0000'), { firstColumn: 7 }).body, /settings\(7\)/);
});

test('settings never share a place', () => {
  for (const { graph, kind } of Object.values(EXAMPLES)) {
    const { settings, columns } = kind === 'page' ? compilePageGraph(graph) : compileSurfaceGraph(graph), taken = new Set();
    for (const { column, row, part, parts } of settings) parts.forEach((_, i) => {
      const place = column * 16 + row * 4 + part + i;
      assert.ok(!taken.has(place) && place < columns * 16);
      taken.add(place);
    });
  }
});

test('a moved ramp stop is a setting; another stop is a new shader', () => {
  const ramp = stops => compile([{ id: 'r', type: 'colorRamp', options: { stops } }], [link('r', 'Color', 'out', 'Color')]);
  const two = ramp([{ at: 0, color: '#000000' }, { at: 1, color: '#ffffff' }]), moved = ramp([{ at: 0.3, color: '#ff0000' }, { at: 1, color: '#ffffff' }]);
  assert.deepEqual(two.functions, moved.functions);
  assert.notDeepEqual(two.data, moved.data);
  assert.notDeepEqual(Object.keys(two.functions), Object.keys(ramp([{ at: 0, color: '#000000' }]).functions));
});

test('wrong graphs are refused with the reason and the place', () => {
  const refuses = (graph, message, node) => assert.throws(() => checkGraph(graph, 'page'), error => error instanceof GraphError && message.test(error.message) && (node === undefined || error.node === node));
  refuses(null, /list of nodes/);
  refuses({ nodes: [], links: [] }, /no Page Output/);
  refuses(page([{ id: 'a', type: 'nonsense' }], []), /unknown node type: nonsense/, 'a');
  refuses(page([{ id: 'a', type: 'constructor' }], []), /unknown node type/, 'a');
  refuses(page([{ id: 'a', type: 'math' }], [link('a', 'Color', 'out', 'Color')]), /no output Color/, 'a');
  refuses(page([{ id: 'a', type: 'math' }], [link('a', 'Value', 'out', 'Colour')]), /no input Colour/, 'out');
  refuses(page([{ id: 'a', type: 'math' }], [link('b', 'Value', 'out', 'Color')]), /does not exist: b/);
  refuses(page([{ id: 'a', type: 'math', inputs: { A: 'x' } }], []), /A must be a number/, 'a');
  refuses(page([{ id: 'a', type: 'math', options: { operation: 'Guess' } }], []), /operation cannot be Guess/, 'a');
  refuses(page([{ id: 'a', type: 'math' }, { id: 'a', type: 'math' }], []), /two nodes/, 'a');
  refuses(page([{ id: 'a', type: 'math' }, { id: 'b', type: 'math' }], [link('a', 'Value', 'b', 'A'), link('b', 'Value', 'a', 'A')]), /circle/);
  refuses(page([{ id: 'a', type: 'math' }], [link('a', 'Value', 'out', 'Color'), link('a', 'Value', 'out', 'Color')]), /more than one link/, 'out');
  refuses(page([{ id: 'g', type: 'group', options: { group: 'x' } }], [], {}), /unknown group: x/, 'g');
  refuses(page([], [], { x: { nodes: [{ id: 'g', type: 'group', options: { group: 'y' } }] }, y: { nodes: [{ id: 'g', type: 'group', options: { group: 'x' } }] } }), /contains itself/);
  assert.throws(() => compileSurfaceGraph({ nodes: [{ id: 'l', type: 'layer:dots' }, { id: 'out', type: 'surfaceOutput' }], links: [link('l', 'Color', 'out', 'Color')] }), /only works in a page graph/);
});

test('groups nest, convert at their edge and share settings between uses', () => {
  const groups = {
    inner: { inputs: [{ name: 'Amount', type: 'float', default: 0.5 }], outputs: [{ name: 'Color', type: 'color' }],
      nodes: [{ id: 'in', type: 'groupInput' }, { id: 'mix', type: 'mix' }, { id: 'end', type: 'groupOutput' }],
      links: [link('in', 'Amount', 'mix', 'Factor'), link('mix', 'Result', 'end', 'Color')] },
    outer: { inputs: [{ name: 'Tint', type: 'color' }], outputs: [{ name: 'Color', type: 'color' }],
      nodes: [{ id: 'in', type: 'groupInput' }, { id: 'g', type: 'group', options: { group: 'inner' } }, { id: 'end', type: 'groupOutput' }],
      links: [link('in', 'Tint', 'g', 'Amount'), link('g', 'Color', 'end', 'Color')] },
  };
  const use = id => ({ id, type: 'group', options: { group: 'outer' }, inputs: { Tint: '#ffffff' } });
  const { body, settings, functions } = compile([use('one'), use('two'), { id: 'm', type: 'mix' }], [link('one', 'Color', 'm', 'A'), link('two', 'Color', 'm', 'B'), link('m', 'Result', 'out', 'Color')], groups);
  assert.match(body, /ndLuminance\(g/);
  assert.equal(settings.filter(({ group }) => group === 'inner').length, 2);
  assert.equal(settings.filter(({ input }) => input === 'Tint').length, 2);
  assert.equal(Object.keys(functions).filter(name => name.startsWith('nd_mix')).length, 1);
});

test('a muted node and a reroute let the picture through', () => {
  const nodes = mute => [{ id: 'c', type: 'rgb' }, { id: 'r', type: 'reroute' }, { id: 'h', type: 'layer:hue', mute }];
  const links = [link('c', 'Color', 'r', 'Input'), link('r', 'Output', 'h', 'Color'), link('h', 'Color', 'out', 'Color')];
  assert.match(compile(nodes(false), links).body, /nd_layer_hue/);
  assert.match(compile(nodes(true), links).body, /color = v0_0;/);
});

test('warp is its own stage and only there when linked', () => {
  assert.equal(compile([], []).warp, '');
  const { warp } = compile([{ id: 'w', type: 'layer:wobble' }], [link('w', 'Vector', 'out', 'Warp')]);
  assert.match(warp, /px \/ uPixel/);
  assert.doesNotMatch(warp, /ndEarlyMark/);
  const pushedBy = output => compile([{ id: 'a', type: 'attribute' }, { id: 'd', type: 'displacement' }], [link('a', output, 'd', 'Height'), link('d', 'Vector', 'out', 'Warp')]).warp;
  assert.match(pushedBy('Light'), /^Mark m = ndEarlyMark\(px, false, false\)/);
  assert.match(pushedBy('Line'), /^Mark m = ndEarlyMark\(px, true, false\)/);
});

test('every look opens as the same stack of layers', () => {
  for (const [name, look] of Object.entries(LOOKS)) {
    if (look.graph) continue;
    const graph = graphFromLook(look);
    const layerNodes = graph.nodes.filter(node => node.type.startsWith('layer:'));
    assert.deepEqual(layerNodes.map(({ type, inputs: { Strength, ...values }, options }) => ({ layer: type.slice(6), strength: Strength, where: options.where ?? 'all', values })),
      look.layers.map(({ layer, params, tints, strength, where }) => ({ layer, strength, where: LAYERS[layer].group === 'warp' ? 'all' : where, values: { ...params, ...tints } })), name);
    const { body, warp } = compilePageGraph(graph);
    const order = kind => look.layers.filter(({ layer }) => (LAYERS[layer].group === 'warp') === kind).map(({ layer }) => layer);
    const written = text => [...text.matchAll(/ nd_layer_(\w+?)_[0-9a-f]{1,8}\(/g)].map(match => match[1]);
    assert.deepEqual(written(body), order(false).map(layer => layer.replace(/_+$/, '')), name);
    assert.deepEqual(written(warp), order(true), name);
    assert.deepEqual(graphFromLook({ graph }), graph);
  }
});

test('every example compiles', () => {
  assert.ok(Object.keys(EXAMPLES).length >= 6);
  for (const { graph, kind } of Object.values(EXAMPLES)) (kind === 'page' ? compilePageGraph : compileSurfaceGraph)(graph);
});

test('a surface graph gives what inkMaterial needs', () => {
  const { surface, uniforms } = compileSurfaceGraph({ nodes: [{ id: 'n', type: 'noise' }, { id: 'out', type: 'surfaceOutput' }], links: [link('n', 'Factor', 'out', 'Glow')] });
  assert.match(surface, /void surface\(inout vec3 color, inout float glow, inout float id\)/);
  assert.ok(uniforms.uGraph.value.isTexture && uniforms.uGraph.value.image.data.length % 16 === 0);
});

// ---------- The document behind the editor ----------
const sample = () => new NodeDocument(page([{ id: 'v', type: 'value' }, { id: 'm', type: 'math' }, { id: 'c', type: 'colorRamp' }], [link('v', 'Value', 'm', 'A'), link('m', 'Value', 'c', 'Factor'), link('c', 'Color', 'out', 'Color')]));

test('undo and redo bring back every step', () => {
  const doc = sample(), before = structuredClone(doc.graph);
  doc.edit(() => doc.remove(['m']));
  assert.equal(doc.part.nodes.length, 3);
  assert.equal(doc.part.links.length, 1);
  doc.undo();
  assert.deepEqual(doc.graph, before);
  doc.redo();
  assert.equal(doc.part.nodes.length, 3);
});

test('a new link replaces the old one and never closes a circle', () => {
  const doc = sample();
  assert.equal(doc.connect(['v', 'Value'], ['c', 'Factor']), true);
  assert.equal(doc.part.links.filter(({ to }) => to[0] === 'c').length, 1);
  assert.equal(doc.connect(['m', 'Value'], ['m', 'B']), false);
});

test('making a group and opening it again keep the shader the same', () => {
  const doc = sample(), plain = compilePageGraph(doc.graph);
  const id = doc.makeGroup(['m', 'c']);
  const { groups } = checkGraph(doc.graph, 'page');
  assert.equal(Object.keys(groups).length, 1);
  assert.deepEqual(Object.keys(compilePageGraph(doc.graph).functions).sort(), Object.keys(plain.functions).sort());
  doc.ungroup(id);
  assert.deepEqual(compilePageGraph(doc.graph).body, plain.body);
});

test('a duplicate keeps its links from outside', () => {
  const doc = sample(), [copy] = doc.duplicate(['m']);
  assert.ok(doc.part.links.some(({ from, to }) => from[0] === 'v' && to[0] === copy));
});

test('a node dropped on a wire joins it', () => {
  const doc = sample(), id = doc.add('mapRange', [0, 0]);
  assert.equal(doc.insertOnLink(id, doc.part.links[1]), true);
  assert.ok(doc.part.links.some(({ from, to }) => from[0] === 'm' && to[0] === id && to[1] === 'Value'));
  assert.ok(doc.part.links.some(({ from, to }) => from[0] === id && to[0] === 'c'));
});

test('no example hides a style of the same name on the bench', () => {
  assert.deepEqual(Object.keys(EXAMPLES).filter(name => name in LOOKS), []);
});

test('a node graph and the page fill the marks of a place with the same function', async () => {
  const { pageHelpers } = await import('../src/nodes/glsl.js');
  assert.match(pageHelpers, /kindMark\(m, px/);
  assert.doesNotMatch(pageHelpers, /tPlace/);
});
