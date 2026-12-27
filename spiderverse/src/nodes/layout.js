// Sets nodes in columns from left to right, so that wires run one way and nothing overlaps. Sizes follow editor.css.
import { NODES, shownOptions, socketsOf } from './library.js';

const ROW = 24, HEADER = 36, GAP = [60, 26], WIDTH = 180, WIDE = 240;
const WIDGET = { ramp: 64, curve: 250 };

function heightOf(node, groups, inside) {
  if (node.folded || node.type === 'reroute') return HEADER;
  const { inputs, outputs } = socketsOf(node, groups, inside), shown = [...inputs, ...outputs].filter(socket => !socket.hidden);
  const open = inputs.filter(socket => socket.type === 'vector' && !socket.hidden && !socket.implicit).length * 66;
  const widget = WIDGET[Object.values(NODES[node.type].data)[0]?.widget] ?? 0;
  return HEADER + (shown.length + shownOptions(node).length) * ROW + open + widget;
}

/** New positions by node id. Frames stay where they are. */
export function arrange(part, groups = {}, inside = null) {
  const nodes = part.nodes.filter(node => node.type !== 'frame'), byId = new Map(nodes.map(node => [node.id, node]));
  const readers = id => part.links.filter(link => link.from[0] === id).map(link => link.to[0]);
  const columns = new Map();   // counted from the output, so a node stands just before the first that reads it
  const columnOf = id => {
    if (!columns.has(id)) columns.set(id, Math.max(-1, ...readers(id).map(columnOf)) + 1);
    return columns.get(id);
  };
  nodes.forEach(node => columnOf(node.id));
  const last = Math.max(0, ...columns.values()), places = {}, middles = new Map();
  let right = 0;
  for (let column = 0; column <= last; column++) {
    // A node wants to stand level with the sockets that read it.
    const wish = ({ id }) => { const at = readers(id).map(reader => middles.get(reader)); return at.length ? at.reduce((a, b) => a + b) / at.length : 0; };
    const order = nodes.filter(({ id }) => columns.get(id) === column).map(node => ({ node, wish: wish(node) + inputRank(node.id), height: heightOf(byId.get(node.id), groups, inside) })).toSorted((a, b) => a.wish - b.wish);
    const wide = order.some(({ node }) => Object.keys(NODES[node.type].data).length) ? WIDE : WIDTH;
    const total = order.reduce((sum, { height }) => sum + height + GAP[1], -GAP[1]), middle = order.reduce((sum, item) => sum + item.wish, 0) / order.length;
    let top = middle - total / 2;
    right -= wide;
    for (const { node, height } of order) {
      places[node.id] = [Math.round(right), Math.round(top)];
      middles.set(node.id, top + height / 2);
      top += height + GAP[1];
    }
    right -= GAP[0];
  }
  return places;

  // Among nodes that feed the same one, the upper socket comes first.
  function inputRank(id) {
    const link = part.links.find(({ from }) => from[0] === id);
    if (!link) return 0;
    return socketsOf(byId.get(link.to[0]), groups, inside).inputs.findIndex(({ name }) => name === link.to[1]) * ROW;
  }
}

/** A copy of a graph with every part of it set in columns. */
export function arrangeGraph(graph) {
  const tidy = (part, inside) => { const places = arrange(part, graph.groups, inside); return { ...part, nodes: part.nodes.map(node => ({ ...node, position: places[node.id] ?? node.position })) }; };
  return { ...tidy(graph, null), groups: Object.fromEntries(Object.entries(graph.groups).map(([name, group]) => [name, tidy(group, group)])) };
}
