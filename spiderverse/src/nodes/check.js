// Checks a graph that comes from a person or a file. Everything behind this may trust the graph.
// Graph = { nodes: [{ id, type, inputs?, options?, position?, label?, mute?, folded?, size? }], links: [{ from: [id, output], to: [id, input] }],
//           groups?: { name: { inputs: [{ name, type, default?, min?, max? }], outputs: [{ name, type }], nodes, links } } }
import { NODES, TYPES, isHex, socketsOf } from './library.js';

/** Says what is wrong with a graph, and at which node of which group. */
export class GraphError extends Error {
  constructor(message, { node = null, group = null } = {}) {
    super(message);
    this.name = 'GraphError';
    this.node = node;
    this.group = group;
  }
}

export const OUTPUTS = { page: 'pageOutput', surface: 'surfaceOutput' };
const isNumber = value => typeof value === 'number' && Number.isFinite(value);
const isPlain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const USUAL = { float: 0, vector: [0, 0, 0], color: '#000000' };

function checkValue(type, value) {
  if (type === 'float' && isNumber(value)) return value;
  if (type === 'color' && isHex(value)) return value;
  if (type === 'vector' && Array.isArray(value) && value.length === 3 && value.every(isNumber)) return [...value];
  throw new Error({ float: 'must be a number', color: 'must be a colour like #ff1a6b', vector: 'must be three numbers' }[type]);
}

function checkInterface(list, fail) {
  if (!Array.isArray(list)) fail('needs lists of inputs and outputs');
  const names = new Set();
  return list.map(({ name, type, default: usual, min, max }) => {
    if (typeof name !== 'string' || !name || names.has(name)) fail(`has a socket without a name of its own: ${name}`);
    if (!TYPES.includes(type)) fail(`has a socket ${name} of unknown type ${type}`);
    names.add(name);
    try {
      return {
        name, type, default: checkValue(type, usual ?? USUAL[type]),
        ...(min !== undefined && { min: checkValue('float', min) }), ...(max !== undefined && { max: checkValue('float', max) }),
      };
    } catch (error) { return fail(`has a socket ${name} that ${error.message}`); }
  });
}

function checkOptions(node, groups, fail) {
  const spec = NODES[node.type], options = {};
  for (const [name, value] of Object.entries(node.options ?? {})) {
    if (node.type === 'group' && name === 'group') {
      if (!Object.hasOwn(groups, value)) fail(`unknown group: ${value}`);
      options.group = value;
    } else if (spec.options[name]) {
      if (!spec.options[name].includes(value)) fail(`${name} cannot be ${value}`);
      options[name] = value;
    } else if (spec.data[name]) {
      try { options[name] = spec.data[name].check(value); } catch (error) { fail(error.message); }
    } else fail(`has no option ${name}`);
  }
  if (node.type === 'group' && !options.group) fail('names no group');
  return options;
}

function checkNode(node, groups, inside, fail) {
  if (typeof node.type !== 'string' || !Object.hasOwn(NODES, node.type)) fail(`unknown node type: ${node.type}`);
  if (inside && Object.values(OUTPUTS).includes(node.type)) fail('a group cannot hold the output of the graph');
  if (!inside && ['groupInput', 'groupOutput'].includes(node.type)) fail('only belongs inside a group');
  const options = checkOptions(node, groups, fail);
  const known = socketsOf({ ...node, options }, groups, inside).inputs, inputs = {};
  for (const [name, value] of Object.entries(node.inputs ?? {})) {
    const socket = known.find(item => item.name === name);
    if (!socket) fail(`has no input ${name}`);
    try { inputs[name] = checkValue(socket.type, value); } catch (error) { fail(`${name} ${error.message}`); }
  }
  const pair = (value, name) => {
    if (!Array.isArray(value) || value.length !== 2 || !value.every(isNumber)) fail(`${name} must be two numbers`);
    return [...value];
  };
  return {
    id: node.id, type: node.type, inputs, options, position: pair(node.position ?? [0, 0], 'position'),
    ...(node.label && { label: String(node.label) }), ...(node.mute && { mute: true }), ...(node.folded && { folded: true }), ...(node.size && { size: pair(node.size, 'size') }),
  };
}

function checkLinks(links, nodes, groups, inside, failAt) {
  if (!Array.isArray(links)) failAt(null)('links must be a list');
  const byId = new Map(nodes.map(node => [node.id, node])), taken = new Set();
  const checked = links.map(link => {
    const ends = [link?.from, link?.to];
    if (!ends.every(end => Array.isArray(end) && end.length === 2)) failAt(null)('a link needs from: [id, output] and to: [id, input]');
    const [[source, output], [target, input]] = ends;
    for (const id of [source, target]) if (!byId.has(id)) failAt(null)(`a link names a node that does not exist: ${id}`);
    if (!socketsOf(byId.get(source), groups, inside).outputs.some(({ name }) => name === output)) failAt(source)(`has no output ${output}`);
    if (!socketsOf(byId.get(target), groups, inside).inputs.some(({ name }) => name === input)) failAt(target)(`has no input ${input}`);
    const key = JSON.stringify(link.to);
    if (taken.has(key)) failAt(target)(`${input} has more than one link`);
    taken.add(key);
    return { from: [source, output], to: [target, input] };
  });
  const cycleAt = findCycle(nodes.map(node => node.id), id => checked.filter(link => link.to[0] === id).map(link => link.from[0]));
  if (cycleAt) failAt(cycleAt)('the links go round in a circle');
  return checked;
}

/** The first item found on a circle, or null. `next` gives the neighbours of an item. */
export function findCycle(items, next) {
  const state = new Map();
  const visit = item => {
    if (state.get(item) === 'done') return null;
    if (state.get(item) === 'open') return item;
    state.set(item, 'open');
    for (const other of next(item)) {
      const found = visit(other);
      if (found) return found;
    }
    state.set(item, 'done');
    return null;
  };
  for (const item of items) {
    const found = visit(item);
    if (found) return found;
  }
  return null;
}

function checkPart(part, groups, inside, group) {
  const failAt = (id, title = '') => message => { throw new GraphError(`${title}${id ? `${title ? ' ' : ''}"${id}": ` : ''}${message}`, { node: id, group }); };
  if (!isPlain(part) || !Array.isArray(part.nodes)) failAt(null)('a graph needs a list of nodes');
  const ids = new Set();
  const nodes = part.nodes.map(node => {
    if (!isPlain(node) || typeof node.id !== 'string' || !node.id) failAt(null)('every node needs an id');
    if (ids.has(node.id)) failAt(node.id)('two nodes have this id');
    ids.add(node.id);
    return checkNode(node, groups, inside, failAt(node.id, NODES[node.type]?.title));
  });
  return { nodes, links: checkLinks(part.links ?? [], nodes, groups, inside, failAt) };
}

/**
 * Returns a complete copy of the graph, or throws a GraphError.
 * kind: 'page' or 'surface' asks for that output; without it the graph may still be unfinished.
 */
export function checkGraph(graph, kind = null) {
  if (!isPlain(graph)) throw new GraphError('a graph needs a list of nodes');
  const given = graph.groups ?? {};
  if (!isPlain(given)) throw new GraphError('groups must be an object of groups by name');
  // The sockets of every group come first, because groups use each other.
  const faces = Object.fromEntries(Object.entries(given).map(([name, group]) => {
    const fail = message => { throw new GraphError(`group ${name} ${message}`, { group: name }); };
    if (!isPlain(group)) fail('is not a graph');
    return [name, { inputs: checkInterface(group.inputs ?? [], fail), outputs: checkInterface(group.outputs ?? [], fail) }];
  }));
  const groups = Object.fromEntries(Object.entries(faces).map(([name, face]) => [name, { ...face, ...checkPart(given[name], faces, face, name) }]));
  const inner = name => groups[name].nodes.filter(node => node.type === 'group').map(node => node.options.group);
  const recursion = findCycle(Object.keys(groups), inner);
  if (recursion) throw new GraphError(`group ${recursion} contains itself`, { group: recursion });
  const checked = { ...checkPart(graph, faces, null, null), groups };
  if (kind) {
    const outputs = checked.nodes.filter(node => node.type === OUTPUTS[kind]);
    if (!outputs.length) throw new GraphError(`the graph has no ${NODES[OUTPUTS[kind]].title}`);
    if (outputs.length > 1) throw new GraphError(`the graph has more than one ${NODES[OUTPUTS[kind]].title}`, { node: outputs[1].id });
  }
  return checked;
}
