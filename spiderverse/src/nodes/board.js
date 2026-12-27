// The board: draws the open part of the graph and turns pointer and keys into changes of the document.
import { NODES, dataOf, optionsOf, shownOptions } from './library.js';
import { choiceField, colorField, curveField, element, numberField, rampField, vectorField } from './widgets.js';

const MAGNET = 26;            // pixels at which a wire jumps to a socket
const ZOOM = [0.15, 2.5];
const NEW_SOCKET = '@new';    // the empty socket of Group Input and Group Output
const NUDGE = 10;

const svgPath = (d, className) => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  path.setAttribute('class', className);
  return path;
};
const bend = ([x1, y1], [x2, y2]) => {
  const reach = Math.max(30, Math.min(160, Math.abs(x2 - x1) * 0.5));
  return `M ${x1} ${y1} C ${x1 + reach} ${y1} ${x2 - reach} ${y2} ${x2} ${y2}`;
};
const boxOf = ([x1, y1], [x2, y2]) => ({ left: Math.min(x1, x2), top: Math.min(y1, y2), right: Math.max(x1, x2), bottom: Math.max(y1, y2) });
const touches = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export class Board {
  #action = null;        // what the pointer is doing: { move(event), end(event), cancel(), free? }
  #elements = new Map();
  #sockets = new Map();  // "id|side|name" -> { id, side, name, offset: [x, y] in the node }
  #pointer = [0, 0];
  #boxNext = false;      // B was pressed: the next drag chooses, wherever it starts
  #space = false;
  #keyLink = null;       // a wire that was started with the keyboard

  /**
   * hooks: onChange() after a change of the graph, onSelect() when the choice changes, onPart() when a group opens or closes,
   * onAdd(place in the window, wire or null) to ask for a node, say(message).
   */
  constructor(root, hooks) {
    this.root = root;
    this.hooks = hooks;
    this.selected = new Set();
    this.active = null;
    this.error = null;
    this.view = { x: 0, y: 0, zoom: 1 };
    this.wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.wires.setAttribute('aria-hidden', 'true');
    this.layer = element('div', { className: 'layer' });
    this.box = element('div', { className: 'select-box', hidden: true });
    this.layer.append(this.wires);
    root.append(this.layer, this.box);
    root.addEventListener('pointerdown', event => this.#onDown(event));
    root.addEventListener('pointermove', event => { this.#pointer = [event.clientX, event.clientY]; this.#action?.move(event); });
    root.addEventListener('pointerup', event => { if (this.#action && !this.#action.free) this.#finish(event); });
    root.addEventListener('pointercancel', () => this.cancel());
    root.addEventListener('wheel', event => this.#onWheel(event), { passive: false });
    root.addEventListener('contextmenu', event => event.preventDefault());
    root.addEventListener('dblclick', event => { const id = event.target.closest('.node > header') && event.target.closest('.node').dataset.id; if (id && this.doc.node(id)?.type === 'group') this.toggleGroup(id); });
    document.addEventListener('keyup', event => { if (event.code === 'Space') { this.#space = false; root.classList.remove('panning'); } });
    addEventListener('blur', () => { this.#space = false; root.classList.remove('panning'); });
  }

  open(doc) {
    this.doc = doc;
    this.selected.clear();
    this.active = null;
    this.render();
    this.frameAll();
    this.hooks.onPart();
  }

  // ---------- Places ----------
  toBoard([x, y]) {
    const box = this.root.getBoundingClientRect();
    return [(x - box.left - this.view.x) / this.view.zoom, (y - box.top - this.view.y) / this.view.zoom];
  }
  get pointer() {
    const box = this.root.getBoundingClientRect(), [x, y] = this.#pointer;
    return x > box.left && x < box.right && y > box.top && y < box.bottom ? this.#pointer : [box.left + box.width * 0.35, box.top + box.height * 0.3];
  }
  #showView() {
    const { x, y, zoom } = this.view;
    this.layer.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
    this.root.style.setProperty('--grid', `${24 * zoom * (zoom < 0.5 ? 4 : 1)}px`);
    this.root.style.backgroundPosition = `${x}px ${y}px`;
  }
  #zoomAt([px, py], factor) {
    const box = this.root.getBoundingClientRect(), zoom = Math.min(ZOOM[1], Math.max(ZOOM[0], this.view.zoom * factor)), k = zoom / this.view.zoom;
    this.view = { zoom, x: px - box.left - (px - box.left - this.view.x) * k, y: py - box.top - (py - box.top - this.view.y) * k };
    this.#showView();
  }
  #sizeOf(id) { const el = this.#elements.get(id); return [el.offsetWidth, el.offsetHeight]; }
  #boundsOf(id) { const [x, y] = this.doc.node(id).position, [w, h] = this.#sizeOf(id); return { left: x, top: y, right: x + w, bottom: y + h }; }
  frameAll(ids = [...this.#elements.keys()]) {
    if (!ids.length) return;
    const all = ids.map(id => this.#boundsOf(id)), room = this.root.getBoundingClientRect();
    const left = Math.min(...all.map(b => b.left)), right = Math.max(...all.map(b => b.right)), top = Math.min(...all.map(b => b.top)), bottom = Math.max(...all.map(b => b.bottom));
    const zoom = Math.min(1, Math.max(ZOOM[0], Math.min((room.width - 60) / (right - left), (room.height - 110) / (bottom - top))));
    this.view = { zoom, x: room.width / 2 - (left + right) / 2 * zoom, y: room.height / 2 + 5 - (top + bottom) / 2 * zoom };
    this.#showView();
  }

  // ---------- Drawing ----------
  render() {
    const focus = document.activeElement?.closest?.('[data-key]')?.dataset.key;
    this.#elements.forEach(el => el.remove());
    this.#elements.clear();
    this.#sockets.clear();
    const known = new Set(this.doc.part.nodes.map(node => node.id));
    this.selected = new Set([...this.selected].filter(id => known.has(id)));
    if (!known.has(this.active)) this.active = null;
    for (const node of this.doc.part.nodes) {
      const el = this.#nodeElement(node);
      this.#elements.set(node.id, el);
      this.layer.append(el);
    }
    // Reading places after everything is written keeps the browser from laying out again for each node.
    for (const [id, el] of this.#elements) this.#measure(id, el);
    this.#showSelection();
    this.showError(this.error);
    this.drawWires();
    if (focus) this.layer.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.querySelector('input, select, button')?.focus({ preventScroll: true });
  }

  #measure(id, el) {
    const node = el.getBoundingClientRect();
    for (const socket of el.querySelectorAll('.socket')) {
      const box = socket.getBoundingClientRect();
      this.#sockets.set(`${id}|${socket.dataset.side}|${socket.dataset.name}`, {
        id, side: socket.dataset.side, name: socket.dataset.name, offset: [(box.left + box.width / 2 - node.left) / this.view.zoom, (box.top + box.height / 2 - node.top) / this.view.zoom],
      });
    }
  }

  #socketButton(node, side, { name, title, type }) {
    const button = element('button', { type: 'button', className: 'socket', title: `${title} (${type})`, tabIndex: -1 });
    Object.assign(button.dataset, { side, name, type });
    button.setAttribute('aria-label', `${side === 'inputs' ? 'Input' : 'Output'} ${title} of ${node.id}`);
    // A click without a pointer comes from the keyboard.
    button.addEventListener('click', event => { if (event.detail === 0) this.#linkByKey(node.id, side, name); });
    return button;
  }

  #nodeElement(node) {
    const spec = NODES[node.type], title = node.label || (node.type === 'group' ? node.options.group : spec.title);
    const el = element('article', { className: `node ${node.type}` });
    el.dataset.id = node.id;
    el.dataset.category = spec.category;
    el.tabIndex = -1;
    el.setAttribute('aria-label', title);
    el.style.left = `${node.position[0]}px`;
    el.style.top = `${node.position[1]}px`;
    el.classList.toggle('muted', Boolean(node.mute));
    el.classList.toggle('folded', Boolean(node.folded));
    if (node.type === 'frame') {
      const [width, height] = node.size ?? [420, 300];
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
      el.append(element('header', { textContent: title }), element('div', { className: 'grip', title: 'Drag to resize' }));
      return el;
    }
    const { inputs, outputs } = this.doc.sockets(node), shown = list => list.filter(socket => !socket.hidden);
    if (node.type === 'reroute') {
      const type = this.doc.typeOf([node.id, 'Output']);
      el.append(this.#socketButton(node, 'inputs', { ...inputs[0], type }), this.#socketButton(node, 'outputs', { ...outputs[0], type }));
      return el;
    }
    el.append(element('header', { textContent: title }));
    const extra = { name: NEW_SOCKET, title: 'New', type: 'any' };
    const more = side => ((node.type === 'groupInput' && side === 'outputs') || (node.type === 'groupOutput' && side === 'inputs') ? [extra] : []);
    const rows = element('div', { className: 'rows' });
    for (const socket of [...shown(outputs), ...more('outputs')]) rows.append(element('div', { className: 'row out' }, element('span', { textContent: socket.title ?? socket.name }), this.#socketButton(node, 'outputs', socket)));
    for (const name of shownOptions(node)) rows.append(this.#keyed(node, name, choiceField({ label: name[0].toUpperCase() + name.slice(1), choices: spec.options[name], value: optionsOf(node)[name], onInput: value => this.#change(() => this.doc.setOption(node.id, name, value), true) })));
    if (Object.keys(spec.data).length) rows.append(this.#keyed(node, 'data', this.#dataField(node, spec)));
    for (const socket of [...shown(inputs), ...more('inputs')]) rows.append(this.#inputRow(node, socket));
    el.append(rows);
    return el;
  }

  #keyed(node, name, control) {
    const row = element('div', { className: 'row' }, control);
    row.dataset.key = `${node.id}|${name}`;
    return row;
  }

  get #undoable() { return { begin: () => this.doc.begin(), commit: () => { this.doc.commit(); this.hooks.onChange(); } }; }

  #dataField(node, spec) {
    const [[first, { widget }]] = Object.entries(spec.data), data = dataOf(node);
    if (widget === 'ramp') return rampField({ value: data[first], interpolation: optionsOf(node).interpolation, onInput: value => this.#change(() => this.doc.setOption(node.id, first, value)), ...this.#undoable });
    return curveField({ curves: data, onInput: (name, value) => this.#change(() => this.doc.setOption(node.id, name, value)), ...this.#undoable });
  }

  #inputRow(node, socket) {
    const row = element('div', { className: 'row in' }, this.#socketButton(node, 'inputs', socket)), title = socket.title ?? socket.name;
    row.dataset.key = `${node.id}|${socket.name}`;
    const own = node.inputs[socket.name], linked = this.doc.linkInto(node.id, socket.name);
    // A socket that reads the picture by itself has no number to show until someone gives it one.
    if (linked || socket.name === NEW_SOCKET || (socket.implicit && own === undefined)) {
      row.append(element('span', { textContent: title }));
      return row;
    }
    const make = { float: numberField, vector: vectorField, color: colorField }[socket.type];
    row.append(make({ label: title, value: own ?? socket.default, min: socket.min, max: socket.max, onInput: value => this.#change(() => this.doc.setInput(node.id, socket.name, value)), ...this.#undoable }));
    return row;
  }

  // Changes the document; `redraw` when sockets or controls may be others now.
  #change(change, redraw = false) {
    const result = change();
    if (redraw) this.render();
    this.hooks.onChange();
    return result;
  }

  placeOf(id, side, name) {
    const [x, y] = this.doc.node(id).position, socket = this.#sockets.get(`${id}|${side}|${name}`);
    return socket && [x + socket.offset[0], y + socket.offset[1]];
  }

  drawWires(loose = null) {
    const paths = this.doc.part.links.flatMap(link => {
      const a = this.placeOf(link.from[0], 'outputs', link.from[1]), b = this.placeOf(link.to[0], 'inputs', link.to[1]);
      if (!a || !b) return [];      // the socket is hidden by an option; the wire comes back with it
      const type = this.doc.typeOf(link.from), chosen = this.selected.has(link.from[0]) || this.selected.has(link.to[0]);
      const wire = svgPath(bend(a, b), `wire ${type}${chosen ? ' chosen' : ''}`);
      wire.link = link;
      return [svgPath(bend(a, b), 'wire-edge'), wire];
    });
    if (loose) paths.push(svgPath(bend(...loose.ends), `wire loose ${loose.type}`));
    this.wires.replaceChildren(...paths);
    for (const socket of this.layer.querySelectorAll('.socket.joined')) socket.classList.remove('joined');
    for (const { from, to } of this.doc.part.links) {
      this.#button(from[0], 'outputs', from[1])?.classList.add('joined');
      this.#button(to[0], 'inputs', to[1])?.classList.add('joined');
    }
  }
  #button(id, side, name) { return this.#elements.get(id)?.querySelector(`.socket[data-side="${side}"][data-name="${CSS.escape(name)}"]`); }

  /** Marks the node that an error belongs to. */
  showError(error) {
    this.error = error;
    this.layer.querySelectorAll('.node-error').forEach(el => el.remove());
    this.layer.querySelectorAll('.wrong').forEach(el => el.classList.remove('wrong'));
    if (!error?.node || (error.group ?? null) !== this.doc.groupName) return;
    const el = this.#elements.get(error.node);
    el?.classList.add('wrong');
    el?.append(element('p', { className: 'node-error', textContent: error.message }));
  }

  // ---------- Choosing ----------
  select(ids, { add = false } = {}) {
    if (!add) this.selected.clear();
    ids.forEach(id => this.selected.add(id));
    this.active = ids.at(-1) ?? (add ? this.active : null);
    this.#showSelection();
    this.drawWires();
    this.hooks.onSelect();
  }
  #showSelection() {
    for (const [id, el] of this.#elements) {
      el.classList.toggle('selected', this.selected.has(id));
      el.classList.toggle('active', id === this.active);
    }
  }

  // ---------- Pointer ----------
  #start(action) { this.#action = action; }
  #finish(event) {
    const action = this.#action;
    this.#action = null;
    action?.end?.(event);
  }
  /** Stops what the pointer is doing and puts things back. Says whether there was anything. */
  cancel() {
    const action = this.#action;
    this.#action = null;
    this.#keyLink = null;
    this.layer.querySelector('.socket.waiting')?.classList.remove('waiting');
    action?.cancel?.();
    return Boolean(action);
  }

  #onDown(event) {
    this.#pointer = [event.clientX, event.clientY];
    if (this.#action?.free) { event.preventDefault(); if (event.button === 0) this.#finish(event); else this.cancel(); return; }
    const control = event.target.closest('input, select, .strip, .curve-board, .row button:not(.socket), .row label'), node = event.target.closest('.node');
    if (event.button === 1 || (event.button === 0 && this.#space)) return this.#startPan(event);
    if (event.button === 2) { if (event.ctrlKey) this.#startCut(event); return; }
    if (event.button !== 0) return;
    if (this.#boxNext) return this.#startBox(event);
    if (control) { if (!this.selected.has(node.dataset.id)) this.select([node.dataset.id]); return; }
    this.root.focus({ preventScroll: true });
    event.preventDefault();
    if (event.target.closest('.socket')) return this.#startWire(event, node.dataset.id, event.target.closest('.socket').dataset);
    if (event.target.closest('.grip')) return this.#startResize(event, node.dataset.id);
    if (node) return this.#onNode(event, node.dataset.id);
    return event.pointerType === 'touch' ? this.#startPan(event) : this.#startBox(event);
  }

  #onNode(event, id) {
    this.#capture(event);
    if (event.shiftKey) {
      if (this.selected.has(id)) { this.selected.delete(id); this.select([...this.selected]); return; }
      this.select([id], { add: true });
    } else if (!this.selected.has(id)) this.select([id]);
    else { this.active = id; this.#showSelection(); this.hooks.onSelect(); }
    this.#startMove(event, () => { if (!event.shiftKey) this.select([id]); });
  }

  #capture(event) { this.root.setPointerCapture(event.pointerId); }

  #startPan(event) {
    event.preventDefault();
    this.#capture(event);
    let last = [event.clientX, event.clientY];
    this.#start({ move: ({ clientX, clientY }) => { this.view.x += clientX - last[0]; this.view.y += clientY - last[1]; last = [clientX, clientY]; this.#showView(); } });
  }

  #startBox(event) {
    event.preventDefault();
    this.#capture(event);
    this.#boxNext = false;
    this.root.classList.remove('boxing');
    const from = [event.clientX, event.clientY], before = event.shiftKey ? [...this.selected] : [], origin = this.root.getBoundingClientRect();
    if (!event.shiftKey) this.select([]);
    this.#start({
      move: ({ clientX, clientY }) => {
        const on = boxOf(from, [clientX, clientY]);
        this.box.hidden = false;
        Object.assign(this.box.style, { left: `${on.left - origin.left}px`, top: `${on.top - origin.top}px`, width: `${on.right - on.left}px`, height: `${on.bottom - on.top}px` });
        const area = boxOf(this.toBoard(from), this.toBoard([clientX, clientY]));
        this.select([...before, ...this.doc.part.nodes.filter(node => node.type !== 'frame' && touches(area, this.#boundsOf(node.id))).map(node => node.id)]);
      },
      end: () => { this.box.hidden = true; }, cancel: () => { this.box.hidden = true; this.select(before); },
    });
  }

  // Frames take along what lies on them.
  #moving() {
    const ids = new Set(this.selected);
    for (const id of this.selected) {
      if (this.doc.node(id).type !== 'frame') continue;
      const area = this.#boundsOf(id);
      for (const node of this.doc.part.nodes) { const b = this.#boundsOf(node.id); if (b.left >= area.left && b.right <= area.right && b.top >= area.top && b.bottom <= area.bottom) ids.add(node.id); }
    }
    return [...ids];
  }

  /** Moves the chosen nodes with the pointer. `free` follows it without a button held, until a click. */
  #startMove(event, onClick, free = false) {
    const ids = this.#moving(), from = this.toBoard([event.clientX, event.clientY]), starts = new Map(ids.map(id => [id, [...this.doc.node(id).position]]));
    if (!ids.length) return;
    let moved = false, target = null;
    const place = (id, position) => { this.doc.node(id).position = position; const el = this.#elements.get(id); el.style.left = `${position[0]}px`; el.style.top = `${position[1]}px`; };
    this.doc.begin();
    this.#start({
      free,
      move: next => {
        const to = this.toBoard([next.clientX, next.clientY]), by = [to[0] - from[0], to[1] - from[1]];
        if (!moved && Math.hypot(...by) * this.view.zoom < 3) return;
        moved = true;
        for (const [id, start] of starts) place(id, [Math.round(start[0] + by[0]), Math.round(start[1] + by[1])]);
        target = ids.length === 1 ? this.#wireUnder(ids[0]) : null;
        this.drawWires();
        this.wires.querySelectorAll('.wire').forEach(wire => wire.classList.toggle('target', wire.link === target));
      },
      end: () => {
        if (target && this.doc.insertOnLink(ids[0], target)) this.render();
        this.doc.commit();
        if (moved) this.hooks.onChange(); else onClick?.();
        this.drawWires();
      },
      cancel: () => { starts.forEach((position, id) => place(id, position)); this.doc.commit(); this.drawWires(); },
    });
  }

  /** The wire that runs through a node which has no wires of its own. */
  #wireUnder(id) {
    if (this.doc.part.links.some(({ from, to }) => from[0] === id || to[0] === id) || !this.doc.fitting(id, 'inputs', 'color') || !this.doc.fitting(id, 'outputs', 'color')) return null;
    const { left, top, right, bottom } = this.#boundsOf(id), middle = top + Math.min(60, bottom - top) / 2;
    const near = wire => { const length = wire.getTotalLength(); return Array.from({ length: 24 }, (_, i) => wire.getPointAtLength(length * (i + 1) / 25)).some(({ x, y }) => x > left && x < right && Math.abs(y - middle) < 40); };
    return [...this.wires.querySelectorAll('.wire')].find(near)?.link ?? null;
  }

  #startResize(event, id) {
    this.#capture(event);
    const node = this.doc.node(id), from = this.toBoard([event.clientX, event.clientY]), size = [...node.size];
    this.doc.begin();
    this.#start({
      move: next => {
        const to = this.toBoard([next.clientX, next.clientY]), el = this.#elements.get(id);
        node.size = size.map((side, i) => Math.max(80, Math.round(side + to[i] - from[i])));
        el.style.width = `${node.size[0]}px`;
        el.style.height = `${node.size[1]}px`;
      },
      end: () => { this.doc.commit(); this.hooks.onChange(); }, cancel: () => { node.size = size; this.doc.commit(); this.render(); },
    });
  }

  #startCut(event) {
    this.#capture(event);
    const line = [], cut = new Set();
    this.#start({
      move: next => {
        line.push(this.toBoard([next.clientX, next.clientY]));
        for (const wire of this.wires.querySelectorAll('.wire')) {
          const length = wire.getTotalLength(), [x, y] = line.at(-1);
          if (Array.from({ length: 40 }, (_, i) => wire.getPointAtLength(length * i / 39)).some(p => Math.hypot(p.x - x, p.y - y) < 9 / this.view.zoom)) { cut.add(wire.link); wire.classList.add('cut'); }
        }
      },
      end: () => { if (cut.size) this.#change(() => this.doc.edit(() => cut.forEach(link => this.doc.disconnect(link.to))), true); },
    });
  }

  #onWheel(event) {
    event.preventDefault();
    this.#zoomAt([event.clientX, event.clientY], Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0015)));
  }

  // ---------- Wires ----------
  /** Where a wire would land: the nearest socket, or a fitting one of the node under the pointer. */
  #landing(event, wanted, fixed, type) {
    const at = this.toBoard([event.clientX, event.clientY]);
    let best = null, least = MAGNET / this.view.zoom;
    for (const { id, side, name } of this.#sockets.values()) {
      if (side !== wanted || id === fixed) continue;
      const place = this.placeOf(id, side, name), away = Math.hypot(place[0] - at[0], place[1] - at[1]);
      if (away < least) { least = away; best = [id, name]; }
    }
    const under = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.node')?.dataset.id;
    if (best || !under || under === fixed) return best;
    const name = this.doc.fitting(under, wanted, type);
    return name ? [under, name] : null;
  }

  #startWire(event, id, { side, name }) {
    this.#capture(event);
    const old = side === 'inputs' ? this.doc.linkInto(id, name) : null;
    // Taking hold of a used input picks up the end of its wire.
    const fromOutput = side === 'outputs' || Boolean(old), end = old ? old.from : [id, name], wanted = fromOutput ? 'inputs' : 'outputs';
    const type = this.#typeAt(end, fromOutput), start = this.placeOf(end[0], fromOutput ? 'outputs' : 'inputs', end[1]);
    let landing = old ? old.to : null, moved = false;
    this.#start({
      move: next => {
        moved = true;
        landing = this.#landing(next, wanted, end[0], type);
        const loose = landing ? this.placeOf(landing[0], wanted, landing[1]) : this.toBoard([next.clientX, next.clientY]);
        this.drawWires({ type, ends: fromOutput ? [start, loose] : [loose, start] });
        if (old) [...this.wires.querySelectorAll('.wire')].find(wire => wire.link === old)?.classList.add('lifted');
      },
      end: next => {
        if (!moved) { this.drawWires(); return; }
        if (landing) this.join(fromOutput ? end : landing, fromOutput ? landing : end, old);
        else if (old) this.#change(() => this.doc.disconnect(old.to), true);
        else if (end[1] === NEW_SOCKET) this.drawWires();
        else { this.drawWires(); this.hooks.onAdd([next.clientX, next.clientY], fromOutput ? { from: end } : { to: end }); }
      },
      cancel: () => this.drawWires(),
    });
  }

  #typeAt([id, name], isOutput) {
    if (name === NEW_SOCKET) return 'any';
    return isOutput ? this.doc.typeOf([id, name]) : this.doc.sockets(this.doc.node(id)).inputs.find(socket => socket.name === name).type;
  }

  /** Links two sockets; the empty socket of a group becomes a new one. `old` is a wire that moves. */
  join(from, to, old = null) {
    if (from[1] === NEW_SOCKET && to[1] === NEW_SOCKET) return this.drawWires();
    const done = this.#change(() => this.doc.edit(() => {
      let ends = [from, to];
      if (from[1] === NEW_SOCKET) ends = [[from[0], this.doc.addSocket('inputs', this.#typeAt(to, false), to[1])], to];
      if (to[1] === NEW_SOCKET) ends = [from, [to[0], this.doc.addSocket('outputs', this.#typeAt(from, true), from[1])]];
      if (old && (old.to[0] !== to[0] || old.to[1] !== to[1])) this.doc.disconnect(old.to);
      return this.doc.connect(...ends);
    }), true);
    if (!done) this.hooks.say('That wire would close a circle, so it was not joined.');
    return done;
  }

  #linkByKey(id, side, name) {
    const waiting = this.#keyLink;
    this.layer.querySelector('.socket.waiting')?.classList.remove('waiting');
    if (!waiting) {
      this.#keyLink = { id, side, name };
      this.#button(id, side, name).classList.add('waiting');
      this.hooks.say(`Wire started at ${name}. Press Enter on ${side === 'inputs' ? 'an output' : 'an input'} to join it, or Escape to drop it.`);
      return;
    }
    this.#keyLink = null;
    if (waiting.side === side) { this.hooks.say('A wire needs one output and one input.'); return; }
    const [from, to] = side === 'inputs' ? [waiting, { id, name }] : [{ id, name }, waiting];
    this.join([from.id, from.name], [to.id, to.name]);
  }

  // ---------- Commands ----------
  /** Adds a node, joined to a wire that waits for it, and lets it follow the pointer when asked. */
  addNode(type, options, at, wire = null) {
    try {
      const id = this.doc.edit(() => {
        const made = this.doc.add(type, this.toBoard(at), options);
        if (wire?.from) { const input = this.doc.fitting(made, 'inputs', this.doc.typeOf(wire.from)); if (input) this.doc.connect(wire.from, [made, input]); }
        if (wire?.to) { const output = this.doc.fitting(made, 'outputs', this.#typeAt(wire.to, false)); if (output) this.doc.connect([made, output], wire.to); }
        return made;
      });
      this.#change(() => {}, true);
      this.select([id]);
      this.root.focus({ preventScroll: true });
      if (!wire) this.grab();
    } catch (error) { this.hooks.say(error.message); }
  }

  /** G: the chosen nodes follow the pointer until a click. */
  grab() {
    if (!this.selected.size) return;
    const [clientX, clientY] = this.pointer;
    this.#startMove({ clientX, clientY }, null, true);
  }

  duplicate() {
    if (!this.selected.size) return;
    const ids = this.#change(() => this.doc.duplicate([...this.selected]), true);
    this.select(ids);
    this.grab();
  }

  remove(keepWires = false) {
    const ids = [...this.selected];
    if (ids.length) { this.#change(() => (keepWires ? this.doc.dissolve(ids) : this.doc.remove(ids)), true); this.select([]); }
  }

  mute() { if (this.selected.size) this.#change(() => this.doc.toggleMute([...this.selected]), true); }
  fold() {
    const nodes = [...this.selected].map(id => this.doc.node(id)).filter(node => !['frame', 'reroute'].includes(node.type)), fold = nodes.some(node => !node.folded);
    this.#change(() => this.doc.edit(() => nodes.forEach(node => { if (fold) node.folded = true; else delete node.folded; })), true);
  }

  group() {
    const id = this.#change(() => this.doc.makeGroup([...this.selected]), true);
    if (id) this.select([id]); else this.hooks.say('Choose the nodes for the group first. Output nodes cannot go into one.');
  }
  ungroup() {
    const ids = [...this.selected].filter(id => this.doc.node(id).type === 'group');
    if (!ids.length) { this.hooks.say('Choose a group first.'); return; }
    this.select(this.#change(() => this.doc.edit(() => ids.flatMap(id => this.doc.ungroup(id))), true));
  }

  /** Opens the chosen group, or closes the open one. Says whether it did either. */
  toggleGroup(id = this.active) {
    const done = (id && this.doc.enter(id)) || this.doc.leave();
    if (done) this.open(this.doc);
    return done;
  }

  arrange() {
    this.#change(() => this.doc.arrange(), true);
    this.frameAll();
  }

  frameSelection() {
    const ids = [...this.selected];
    if (!ids.length) return;
    const all = ids.map(id => this.#boundsOf(id)), left = Math.min(...all.map(b => b.left)) - 24, top = Math.min(...all.map(b => b.top)) - 52;
    const frame = this.doc.edit(() => {
      const made = this.doc.add('frame', [left, top]);
      this.doc.node(made).size = [Math.max(...all.map(b => b.right)) + 24 - left, Math.max(...all.map(b => b.bottom)) + 24 - top].map(Math.round);
      return made;
    });
    this.#change(() => {}, true);
    this.select([frame]);
  }

  /** F: joins two chosen nodes, left to right. */
  joinSelected() {
    const [a, b] = [...this.selected].map(id => this.doc.node(id)).toSorted((one, two) => one.position[0] - two.position[0]);
    if (!b || this.selected.size !== 2) { this.hooks.say('Choose two nodes to join.'); return; }
    const output = this.doc.fitting(a.id, 'outputs', 'color'), input = output && this.doc.fitting(b.id, 'inputs', this.doc.typeOf([a.id, output]));
    if (input) this.join([a.id, output], [b.id, input]);
  }

  travel(back) {
    if (!(back ? this.doc.undo() : this.doc.redo())) return;
    this.render();
    this.hooks.onPart();
    this.hooks.onChange();
  }

  #walk(key) {
    const nodes = this.doc.part.nodes;
    if (!this.active) { this.select([nodes[0]?.id].filter(Boolean)); return; }
    const [x, y] = this.doc.node(this.active).position, way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    const ahead = nodes.map(node => { const d = [node.position[0] - x, node.position[1] - y]; return { id: node.id, along: d[0] * way[0] + d[1] * way[1], aside: Math.abs(d[0] * way[1]) + Math.abs(d[1] * way[0]) }; })
      .filter(({ along }) => along > 1).toSorted((a, b) => a.along + a.aside * 2 - b.along - b.aside * 2);
    if (ahead[0]) this.select([ahead[0].id]);
  }

  /** Handles a key pressed on the board. Says whether it meant something here. */
  onKey(event) {
    const { key, ctrlKey, metaKey, shiftKey, altKey } = event, command = ctrlKey || metaKey, letter = key.toLowerCase();
    if (event.code === 'Space') { this.#space = true; this.root.classList.add('panning'); return true; }
    if (key === 'Escape') { this.#boxNext = false; this.root.classList.remove('boxing'); if (!this.cancel()) this.select([]); return true; }
    if (this.#action?.free) { if (key === 'Enter') this.#finish(event); return true; }
    if (command) {
      const run = { z: () => this.travel(!shiftKey), y: () => this.travel(false), g: () => (altKey ? this.ungroup() : this.group()), x: () => this.remove(true), j: () => this.frameSelection() }[letter];
      run?.();
      return Boolean(run);
    }
    if (key.startsWith('Arrow')) {
      if (!shiftKey) { this.#walk(key); return true; }
      const by = { ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE] }[key];
      this.#change(() => this.doc.move(this.#moving(), by), true);
      return true;
    }
    if (key === 'Enter' && this.active) { this.#elements.get(this.active).querySelector('input, select, .row button')?.focus(); return true; }
    if (key === 'Tab') return !shiftKey && this.toggleGroup();
    const run = {
      a: () => (shiftKey ? this.hooks.onAdd(this.pointer, null) : this.select(altKey ? [] : this.doc.part.nodes.map(node => node.id))),
      d: () => shiftKey && this.duplicate(), x: () => this.remove(), delete: () => this.remove(), backspace: () => this.remove(), g: () => this.grab(), m: () => this.mute(), h: () => this.fold(),
      b: () => { this.#boxNext = true; this.root.classList.add('boxing'); }, home: () => this.frameAll(), '.': () => this.frameAll([...this.selected]), f: () => this.joinSelected(), l: () => this.arrange(),
      '+': () => this.#zoomAt(this.pointer, 1.25), '-': () => this.#zoomAt(this.pointer, 0.8),
    }[letter];
    run?.();
    return Boolean(run);
  }
}
