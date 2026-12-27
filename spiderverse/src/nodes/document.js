// The graph while a person works on it: every change, undo, groups and copies. No drawing here.
import { checkGraph, findCycle } from './check.js';
import { arrange } from './layout.js';
import { NODES, hexToRgb, socketsOf } from './library.js';

const UNDO_STEPS = 100;
export const FIXED = new Set(['pageOutput', 'surfaceOutput', 'groupInput', 'groupOutput']);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const rgbToHex = rgb => `#${rgb.map(part => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, '0')).join('')}`;

/** A value for a socket of another type, by the rules of the compiler. */
function convertValue(value, from, to) {
  if (from === to) return value;
  const parts = from === 'color' ? hexToRgb(value) : from === 'vector' ? value : [value, value, value];
  if (to === 'float') return from === 'color' ? 0.299 * parts[0] + 0.587 * parts[1] + 0.114 * parts[2] : (parts[0] + parts[1] + parts[2]) / 3;
  return to === 'color' ? rgbToHex(parts) : parts;
}

export class NodeDocument {
  #past = [];
  #future = [];
  #before = null;
  #depth = 0;

  constructor(graph) {
    this.graph = checkGraph(graph);
    this.path = [];           // names of the groups that are open, the innermost last
  }

  /** The nodes and links on screen: the graph itself or the open group. */
  get part() { return this.path.length ? this.graph.groups[this.path.at(-1)] : this.graph; }
  get groupName() { return this.path.at(-1) ?? null; }
  node(id) { return this.part.nodes.find(node => node.id === id); }
  sockets(node) { return socketsOf(node, this.graph.groups, this.path.length ? this.part : null); }
  linkInto(id, input) { return this.part.links.find(link => same(link.to, [id, input])); }

  // ---------- Undo ----------
  /** Runs a change as one step of undo. Steps inside a step count as one. */
  edit(change) {
    this.begin();
    try { return change(); } finally { this.commit(); }
  }
  begin() { if (this.#depth++ === 0) this.#before = this.#snapshot(); }
  commit() {
    if (--this.#depth > 0) return;
    if (this.#before === this.#snapshot()) return;
    this.#past = [...this.#past.slice(1 - UNDO_STEPS), this.#before];
    this.#future = [];
  }
  #snapshot() { return JSON.stringify(this.graph); }
  #travel(from, to) {
    if (!from.length || this.#depth) return false;
    to.push(this.#snapshot());
    this.graph = JSON.parse(from.pop());
    const gone = this.path.findIndex(name => !this.graph.groups[name]);
    if (gone >= 0) this.path.length = gone;
    return true;
  }
  undo() { return this.#travel(this.#past, this.#future); }
  redo() { return this.#travel(this.#future, this.#past); }

  // ---------- Nodes ----------
  #freeId(base, taken = new Set(this.part.nodes.map(node => node.id))) {
    let id = base;
    for (let i = 2; taken.has(id); i++) id = `${base}${i}`;
    return id;
  }

  /** Whether a node of this type may be added here, and if not, why. */
  refusal(type, options = {}) {
    const inside = this.path.length > 0, count = this.part.nodes.filter(node => node.type === type).length;
    if (type.startsWith('group') && type !== 'group' && !inside) return 'only belongs inside a group';
    if (['pageOutput', 'surfaceOutput'].includes(type) && inside) return 'a group cannot hold the output';
    if (['pageOutput', 'surfaceOutput', 'groupOutput'].includes(type) && count) return 'there is one already';
    if (type === 'group' && inside && this.#reaches(options.group, this.groupName)) return 'a group cannot contain itself';
    return null;
  }
  #reaches(from, target) {
    return from === target || (this.graph.groups[from]?.nodes ?? []).some(node => node.type === 'group' && this.#reaches(node.options.group, target));
  }

  add(type, position, options = {}) {
    const refusal = this.refusal(type, options);
    if (refusal) throw new Error(`${NODES[type].title}: ${refusal}`);
    const id = this.#freeId(type === 'group' ? options.group : type.replace(/^layer:/, '').replace(/_+$/, ''));
    this.edit(() => this.part.nodes.push({ id, type, inputs: {}, options: { ...options }, position: position.map(Math.round), ...(type === 'frame' && { label: 'Frame', size: [420, 300] }) }));
    return id;
  }

  remove(ids) {
    const gone = new Set(ids);
    this.edit(() => {
      this.part.nodes = this.part.nodes.filter(node => !gone.has(node.id));
      this.part.links = this.part.links.filter(({ from, to }) => !gone.has(from[0]) && !gone.has(to[0]));
    });
  }

  /** Removes nodes but keeps the wire that ran through each, as Ctrl+X does in Blender. */
  dissolve(ids) {
    this.edit(() => {
      for (const id of ids) {
        const incoming = this.part.links.find(link => link.to[0] === id), outgoing = this.part.links.filter(link => link.from[0] === id);
        this.remove([id]);
        if (incoming) for (const { to } of outgoing) this.connect(incoming.from, to);
      }
    });
  }

  move(ids, [dx, dy]) {
    this.edit(() => ids.forEach(id => { const node = this.node(id); node.position = [Math.round(node.position[0] + dx), Math.round(node.position[1] + dy)]; }));
  }
  /** Sets the open part in columns. */
  arrange() {
    const places = arrange(this.part, this.graph.groups, this.path.length ? this.part : null);
    this.edit(() => this.part.nodes.forEach(node => { node.position = places[node.id] ?? node.position; }));
  }
  setInput(id, name, value) { this.edit(() => { this.node(id).inputs[name] = value; }); }
  setOption(id, name, value) { this.edit(() => { this.node(id).options[name] = value; }); }
  setLabel(id, label) { this.edit(() => { if (label) this.node(id).label = label; else delete this.node(id).label; }); }
  toggleMute(ids) {
    const nodes = ids.map(id => this.node(id)).filter(node => !FIXED.has(node.type) && node.type !== 'frame');
    const mute = nodes.some(node => !node.mute);
    this.edit(() => nodes.forEach(node => { if (mute) node.mute = true; else delete node.mute; }));
  }

  // ---------- Links ----------
  /** The type a wire really carries; a reroute passes on what it gets. */
  typeOf([id, output]) {
    const node = this.node(id);
    if (node.type !== 'reroute') return this.sockets(node).outputs.find(({ name }) => name === output).type;
    const link = this.linkInto(id, 'Input');
    return link ? this.typeOf(link.from) : 'color';
  }

  /** Links an output to an input, in place of the old link there. Says no when that would close a circle. */
  connect(from, to) {
    const links = [...this.part.links.filter(link => !same(link.to, to)), { from, to }];
    if (findCycle([to[0]], id => links.filter(link => link.to[0] === id).map(link => link.from[0]))) return false;
    this.edit(() => { this.part.links = links; });
    return true;
  }
  disconnect(to) { this.edit(() => { this.part.links = this.part.links.filter(link => !same(link.to, to)); }); }

  /** The socket that best takes a wire of this type: the same type first, then the first free one. */
  fitting(id, side, type) {
    const open = this.sockets(this.node(id))[side].filter(socket => !socket.hidden);
    const free = side === 'inputs' ? open.filter(({ name }) => !this.linkInto(id, name)) : open;
    return (free.find(socket => socket.type === type) ?? free[0])?.name;
  }

  /** Puts a node into a wire. */
  insertOnLink(id, { from, to }) {
    const input = this.fitting(id, 'inputs', this.typeOf(from));
    const target = this.sockets(this.node(to[0])).inputs.find(({ name }) => name === to[1]);
    const output = this.fitting(id, 'outputs', target.type);
    if (!input || !output || [from[0], to[0]].includes(id)) return false;
    return this.edit(() => this.connect(from, [id, input]) && this.connect([id, output], to));
  }

  // ---------- Copies ----------
  /** The chosen nodes as a graph of their own, with the groups they need. */
  copy(ids) {
    const chosen = new Set(ids), nodes = structuredClone(this.part.nodes.filter(node => chosen.has(node.id) && !FIXED.has(node.type)));
    const kept = new Set(nodes.map(node => node.id)), groups = {};
    const collect = list => list.filter(node => node.type === 'group' && !groups[node.options.group]).forEach(node => {
      groups[node.options.group] = structuredClone(this.graph.groups[node.options.group]);
      collect(groups[node.options.group].nodes);
    });
    collect(nodes);
    return { nodes, links: structuredClone(this.part.links.filter(({ from, to }) => kept.has(from[0]) && kept.has(to[0]))), groups };
  }

  /** Adds copied nodes. Groups with a name that is taken keep the one that is here. Returns the new ids. */
  paste(copied, offset = [40, 40]) {
    const nodes = copied.nodes.filter(node => !FIXED.has(node.type)), names = new Map(), taken = new Set(this.part.nodes.map(node => node.id));
    for (const node of nodes) {
      if (node.type === 'group' && this.path.length && this.#reaches(node.options.group, this.groupName)) throw new Error('a group cannot contain itself');
      const id = this.#freeId(node.id.replace(/\d+$/, '') || node.id, taken);
      names.set(node.id, id);
      taken.add(id);
    }
    this.edit(() => {
      this.graph.groups = { ...structuredClone(copied.groups ?? {}), ...this.graph.groups };
      this.part.nodes.push(...nodes.map(node => ({ ...structuredClone(node), id: names.get(node.id), position: node.position.map((at, i) => at + offset[i]) })));
      this.part.links.push(...(copied.links ?? []).filter(({ from, to }) => names.has(from[0]) && names.has(to[0]))
        .map(({ from, to }) => ({ from: [names.get(from[0]), from[1]], to: [names.get(to[0]), to[1]] })));
    });
    return [...names.values()];
  }

  duplicate(ids) {
    return this.edit(() => {
      const copied = this.copy(ids), originals = copied.nodes.map(node => node.id), copies = this.paste(copied);
      const inside = new Set(originals);
      for (const { from, to } of [...this.part.links]) {
        if (inside.has(to[0]) && !inside.has(from[0])) this.connect(from, [copies[originals.indexOf(to[0])], to[1]]);
      }
      return copies;
    });
  }

  // ---------- Groups ----------
  /** Moves nodes into a new group and puts one node in their place. Returns its id, or null when nothing can be grouped. */
  makeGroup(ids, title = 'Group') {
    const { nodes, links } = this.copy(ids);
    if (!nodes.length) return null;
    const inside = new Set(nodes.map(node => node.id)), name = this.#freeId(title, new Set(Object.keys(this.graph.groups)));
    const xs = nodes.map(node => node.position[0]), ys = nodes.map(node => node.position[1]);
    const [left, right, middle] = [Math.min(...xs), Math.max(...xs), (Math.min(...ys) + Math.max(...ys)) / 2];
    const group = {
      inputs: [], outputs: [], links,
      nodes: [{ id: 'groupInput', type: 'groupInput', inputs: {}, options: {}, position: [left - 260, middle] }, ...nodes,
        { id: 'groupOutput', type: 'groupOutput', inputs: {}, options: {}, position: [right + 260, middle] }],
    };
    if (inside.has('groupInput') || inside.has('groupOutput')) throw new Error('groupInput and groupOutput are kept names');
    const crossing = this.part.links.filter(({ from, to }) => inside.has(from[0]) !== inside.has(to[0]));
    const incoming = new Map(), outgoing = new Map();
    for (const { from, to } of crossing) {
      const enters = inside.has(to[0]), face = enters ? group.inputs : group.outputs, known = enters ? incoming : outgoing, key = JSON.stringify(from);
      if (!known.has(key)) {
        const title_ = enters ? this.sockets(this.node(to[0])).inputs.find(socket => socket.name === to[1]).name : from[1];
        const type = this.typeOf(from);
        known.set(key, { name: this.#freeId(title_, new Set(face.map(socket => socket.name))), from, to: [] });
        face.push({ name: known.get(key).name, type, default: { float: 0, vector: [0, 0, 0], color: '#000000' }[type] });
      }
      known.get(key).to.push(to);
    }
    for (const { name: socket, to } of incoming.values()) group.links.push(...to.map(end => ({ from: ['groupInput', socket], to: end })));
    for (const { name: socket, from } of outgoing.values()) group.links.push({ from, to: ['groupOutput', socket] });
    return this.edit(() => {
      this.graph.groups[name] = group;
      this.remove([...inside]);
      const id = this.add('group', [(left + right) / 2, middle], { group: name });
      for (const { name: socket, from } of incoming.values()) this.part.links.push({ from, to: [id, socket] });
      for (const { name: socket, to } of outgoing.values()) this.part.links.push(...to.map(end => ({ from: [id, socket], to: end })));
      return id;
    });
  }

  /** Puts the nodes of a group back in place of the group node. */
  ungroup(id) {
    const holder = this.node(id);
    if (holder?.type !== 'group') return [];
    const group = this.graph.groups[holder.options.group], outside = this.part.links;
    return this.edit(() => {
      const inner = group.nodes.filter(node => !FIXED.has(node.type)), xs = inner.map(node => node.position[0]), ys = inner.map(node => node.position[1]);
      const middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      const [entry, exit] = ['groupInput', 'groupOutput'].map(type => new Set(group.nodes.filter(node => node.type === type).map(node => node.id)));
      this.remove([id]);
      const ids = this.paste({ nodes: inner, links: group.links }, holder.position.map((at, i) => at - middle[i])), names = new Map(inner.map((node, i) => [node.id, ids[i]]));
      const enters = new Map(outside.filter(link => link.to[0] === id).map(link => [link.to[1], link.from]));
      for (const { from, to } of group.links.filter(link => entry.has(link.from[0]) && names.has(link.to[0]))) {
        const target = [names.get(to[0]), to[1]], socket = group.inputs.find(({ name }) => name === from[1]);
        if (enters.has(from[1])) this.connect(enters.get(from[1]), target);
        else {
          const wanted = this.sockets(this.node(target[0])).inputs.find(({ name }) => name === to[1]).type;
          this.setInput(...target, convertValue(holder.inputs[from[1]] ?? socket.default, socket.type, wanted));
        }
      }
      for (const { to } of group.links.filter(link => exit.has(link.to[0]) && names.has(link.from[0]))) {
        const { from } = group.links.find(link => same(link.to, to));
        for (const link of outside.filter(link => link.from[0] === id && link.from[1] === to[1])) this.connect([names.get(from[0]), from[1]], link.to);
      }
      return ids;
    });
  }

  enter(id) {
    const node = this.node(id);
    if (node?.type !== 'group') return false;
    this.path.push(node.options.group);
    return true;
  }
  leave() { return this.path.pop() !== undefined; }

  /** Adds a socket to the open group. side: 'inputs' or 'outputs'. */
  addSocket(side, type, title) {
    const face = this.part[side], name = this.#freeId(title, new Set(face.map(socket => socket.name)));
    this.edit(() => face.push({ name, type, default: { float: 0, vector: [0, 0, 0], color: '#000000' }[type] }));
    return name;
  }

  /** Renames a socket of the open group everywhere, or removes it when `to` is empty. */
  changeSocket(side, name, to) {
    const face = this.part[side], [kind, end, outerEnd] = side === 'inputs' ? ['groupInput', 'from', 'to'] : ['groupOutput', 'to', 'from'];
    if (to && face.some(socket => socket.name === to)) throw new Error(`there is already a socket ${to}`);
    const change = (part, isHolder, which) => {
      const holders = new Set(part.nodes.filter(isHolder).map(node => node.id));
      const touched = link => holders.has(link[which][0]) && link[which][1] === name;
      part.links = part.links.flatMap(link => (!touched(link) ? [link] : to ? [{ ...link, [which]: [link[which][0], to] }] : []));
      for (const node of part.nodes.filter(isHolder)) {
        if (!(name in node.inputs)) continue;
        if (to) node.inputs[to] = node.inputs[name];
        delete node.inputs[name];
      }
    };
    this.edit(() => {
      const group = this.groupName, index = face.findIndex(socket => socket.name === name);
      change(this.part, node => node.type === kind, end);
      for (const part of [this.graph, ...Object.values(this.graph.groups)]) change(part, node => node.type === 'group' && node.options.group === group, outerEnd);
      if (to) face[index].name = to; else face.splice(index, 1);
    });
  }

  renameGroup(to) {
    const from = this.groupName;
    if (!to || to === from) return;
    if (this.graph.groups[to]) throw new Error(`there is already a group ${to}`);
    this.edit(() => {
      this.graph.groups = Object.fromEntries(Object.entries(this.graph.groups).map(([name, group]) => [name === from ? to : name, group]));
      for (const part of [this.graph, ...Object.values(this.graph.groups)]) for (const node of part.nodes) if (node.type === 'group' && node.options.group === from) node.options.group = to;
      this.path = this.path.map(name => (name === from ? to : name));
    });
  }
}

