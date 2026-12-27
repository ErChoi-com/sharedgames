// The node editor page: joins the document, the board, the add menu and the preview.
import '@fontsource/bangers';
import '@fontsource/comic-neue/700.css';
import { LOOKS } from '../looks.js';
import { Board } from './board.js';
import { checkGraph, graphFromLook } from './compile.js';
import { NodeDocument } from './document.js';
import { EXAMPLES } from './examples.js';
import { NODES, TYPES, socketsOf } from './library.js';
import { AddMenu } from './menu.js';
import { Preview, listSubjects } from './preview.js';
import { element, numberField } from './widgets.js';

const STORE = 'spiderverse-node-lab';
const DRAWINGS_PER_SECOND = 12;
const MESSAGE_SECONDS = 6;
const FIRST = 'example:twoWorlds';
const WHOLE = { line: ['Line weight', 1, 0, 3], slip: ['Misprint', 0, 0, 1], cutout: ['Paper cut-out', 0, 0, 1] };
const KEYS = [
  ['Shift A', 'Add a node'], ['Drag from a socket', 'Join. Drop on the board to add a node there'], ['Drag from a used input', 'Move or remove its wire'], ['Ctrl right drag', 'Cut wires'],
  ['Drop on a wire', 'Put a node into it'], ['G', 'Move the chosen nodes'], ['Shift D', 'Duplicate'], ['X or Delete', 'Remove. Ctrl X keeps the wire'], ['M', 'Mute'], ['H', 'Fold'], ['F', 'Join two chosen nodes'], ['L', 'Lay the nodes out in columns'],
  ['Ctrl G', 'Make a group. Ctrl Alt G opens it up again'], ['Tab', 'Go into a group and out'], ['Ctrl J', 'Frame around the chosen nodes'], ['A, Alt A', 'Choose all, none'], ['B or drag', 'Choose with a box. Shift adds'],
  ['Ctrl C, Ctrl V', 'Copy and paste nodes'], ['Ctrl Z, Ctrl Shift Z', 'Undo, redo'], ['Wheel', 'Zoom'], ['Middle or Space drag', 'Move the board'], ['Home, full stop', 'Show all, show the chosen'],
  ['Arrow keys', 'Go to the next node. Shift moves it'], ['Enter, Escape', 'Into the controls of a node, back to the board'], ['Drag on a number', 'Change it. Shift is finer. Click to type'],
];

const $ = selector => document.querySelector(selector);
const button = (text, onClick) => { const node = element('button', { type: 'button', textContent: text }); node.addEventListener('click', onClick); return node; };
const spaced = name => name.replace(/[-_]+/g, ' ').replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase();

let doc = null;
let whole = {};           // the look around a page graph: line, slip, cutout and whatever else it had
let preview = null;
let waiting = false;      // the picture is behind the graph
let playing = false;
let messageTimer = 0;

function say(text) {
  $('#message').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { $('#message').textContent = ''; }, MESSAGE_SECONDS * 1000);
}

const board = new Board($('#board'), { onChange: changed, onSelect: showDetails, onPart: showPart, onAdd: askNode, say });
const menu = new AddMenu();

// ---------- The picture ----------
const isSurface = () => doc.graph.nodes.some(node => node.type === 'surfaceOutput');

function changed() {
  showTools();
  store();
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(update);
}

function update() {
  waiting = false;
  $('#picture-message').hidden = true;
  try {
    checkGraph(doc.graph, isSurface() ? 'surface' : 'page');
    if (isSurface()) preview?.setSurface(doc.graph); else preview?.setPage(doc.graph, whole);
    board.showError(null);
    preview?.draw();
  } catch (error) {
    if (error.name !== 'GraphError') throw error;
    board.showError(error);
    pictureSays(error.message);
  }
}

function pictureSays(text) {
  $('#picture-message').textContent = text;
  $('#picture-message').hidden = false;
}

function setPlaying(on) {
  playing = on;
  $('#play').textContent = on ? 'Stop' : 'Play';
  $('#play').setAttribute('aria-pressed', on);
  if (on) requestAnimationFrame(tick);
}
function tick(now) {
  if (!playing) return;
  const step = Math.floor(now / 1000 * DRAWINGS_PER_SECOND);
  if (step !== preview.view.step) { preview.view.step = step; preview.draw(); }
  requestAnimationFrame(tick);
}

function turnBy(azimuth, elevation) {
  preview.view.azimuth += azimuth;
  preview.view.elevation = Math.min(80, Math.max(-10, preview.view.elevation + elevation));
  preview.draw();
}

async function setInCity(on) {
  $('#backdrop').setAttribute('aria-pressed', on);
  await preview.setBackdrop(on);
  preview.draw();
}

async function setSubject(id) {
  $('#subject').value = id;
  await preview.setSubject(id);
  preview.draw();
}

// ---------- Opening and keeping ----------
/** What JSON holds: a whole look for a page graph, the bare graph for a surface. */
const exported = () => (isSurface() ? doc.graph : { graph: doc.graph, ...whole });

/** Opens a look with a graph, a look with layers, or a bare graph. Throws when it is none of them. */
function open(given) {
  const isLook = Boolean(given?.graph || given?.layers);
  const next = new NodeDocument(isLook ? graphFromLook(given) : given);
  const { graph: _, layers: __, ...rest } = isLook ? given : {};
  doc = next;
  whole = rest;
  board.open(doc);
  showWhole();
  changed();
}

function store() {
  try { localStorage.setItem(STORE, JSON.stringify(exported())); } catch { say('This browser would not keep the graph. Copy its JSON to be safe.'); }
}
function stored() {
  try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; }
}

/** Opens an example or a world by its value in the menu. Returns the scene that suits it, if it has one. */
function openStart(value) {
  const dot = value.indexOf(':'), kind = value.slice(0, dot), name = value.slice(dot + 1);
  if (kind === 'example') {
    const { graph, about, scene } = EXAMPLES[name];
    open(structuredClone(graph));
    say(about);
    return scene;
  }
  open(structuredClone(LOOKS[name]));
  return null;
}
async function setScene({ subject, city = false }) {
  await setSubject(subject);
  await setInCity(city);
}

// ---------- Adding ----------
function nodeEntries(wire) {
  const plain = Object.entries(NODES).filter(([type]) => type !== 'group').map(([type, { title, category, group, about }]) => ({ type, title, category, group, about }));
  const groups = Object.keys(doc.graph.groups).map(name => ({ type: 'group', title: name, category: 'Group', about: 'A group of this graph', options: { group: name } }));
  const side = wire?.from ? 'inputs' : 'outputs', stage = isSurface() ? 'surface' : 'page';
  return [...plain, ...groups].filter(({ type, options }) => !doc.refusal(type, options) && (!NODES[type].only || NODES[type].only === stage || type.endsWith('Output')))
    .filter(({ type, options }) => !wire || socketsOf({ type, options }, doc.graph.groups, doc.groupName ? doc.part : null)[side].length > 0);
}
async function askNode(at, wire) {
  const entry = await menu.ask(nodeEntries(wire), at);
  if (entry) board.addNode(entry.type, entry.options, at, wire);
  else $('#board').focus({ preventScroll: true });
}

// ---------- The side panel ----------
function showTools() {
  $('#path').replaceChildren(button(isSurface() ? 'Surface' : 'Page', () => { doc.path = []; board.open(doc); }), ...doc.path.map((name, i) => button(name, () => { doc.path.length = i + 1; board.open(doc); })));
  [...$('#path').children].at(-1).setAttribute('aria-current', 'true');
}
function showPart() {
  showTools();
  showDetails();
}

const textField = (label, value, onChange) => {
  const input = element('input', { type: 'text', value });
  input.addEventListener('change', () => onChange(input.value.trim()));
  return element('label', { className: 'text' }, element('span', { textContent: label }), input);
};
/** Runs a change that may be refused, and draws the board again. */
const attempt = change => {
  try { change(); } catch (error) { say(error.message); }
  board.render();
  showPart();
  changed();
};

function socketList(side) {
  const list = element('ul', {}, ...doc.part[side].map(({ name, type }) => {
    const input = element('input', { type: 'text', value: name });
    input.setAttribute('aria-label', `Name of ${name}`);
    input.addEventListener('change', () => attempt(() => doc.changeSocket(side, name, input.value.trim() || name)));
    const remove = button('Remove', () => attempt(() => doc.changeSocket(side, name, null)));
    remove.setAttribute('aria-label', `Remove ${name}`);
    return element('li', { className: type }, input, remove);
  }));
  const types = element('select', {}, ...TYPES.map(type => element('option', { textContent: type })));
  types.setAttribute('aria-label', 'Type of the new socket');
  return element('div', { className: 'socket-list' }, element('h3', { textContent: side === 'inputs' ? 'Inputs' : 'Outputs' }), list,
    element('div', { className: 'buttons' }, types, button('Add socket', () => attempt(() => doc.addSocket(side, types.value, types.value === 'float' ? 'Value' : types.value[0].toUpperCase() + types.value.slice(1))))));
}

function showDetails() {
  const node = board.active && doc.node(board.active), parts = [];
  if (node) {
    const spec = NODES[node.type];
    parts.push(element('h2', { textContent: node.type === 'group' ? node.options.group : spec.title }), element('p', { textContent: spec.about || `A ${spec.category.toLowerCase()} node.` }));
    if (!['reroute'].includes(node.type)) parts.push(textField('Label', node.label ?? '', label => attempt(() => doc.setLabel(node.id, label))));
    if (node.type === 'group') parts.push(element('div', { className: 'buttons' }, button('Open the group', () => board.toggleGroup(node.id)), button('Ungroup', () => { board.select([node.id]); board.ungroup(); })));
  }
  if (doc.groupName) {
    parts.push(textField('Group', doc.groupName, name => attempt(() => doc.renameGroup(name))), socketList('inputs'), socketList('outputs'));
  } else if (!node) parts.push(element('h2', { textContent: `${doc.graph.nodes.length} nodes` }), element('p', { textContent: 'Choose a node to read what it does. Press Shift A to add one.' }));
  $('#details').replaceChildren(...parts);
}

function showWhole() {
  $('#whole').hidden = isSurface();
  $('#whole').replaceChildren(element('h2', { textContent: 'Whole page' }), ...Object.entries(WHOLE).map(([name, [label, usual, min, max]]) => numberField({
    label, value: Number(whole[name] ?? usual), min, max, begin() {}, commit() {}, onInput(value) { whole = { ...whole, [name]: name === 'cutout' ? Math.round(value) : value }; changed(); },
  })));
}

// ---------- Controls ----------
$('#start').append(
  element('option', { value: '', textContent: 'Start from', disabled: true, selected: true }),
  ...[['Examples', Object.entries(EXAMPLES).map(([name, { title }]) => [`example:${name}`, title])], ['Worlds', Object.keys(LOOKS).map(name => [`look:${name}`, spaced(name)])]]
    .map(([label, items]) => element('optgroup', { label }, ...items.map(([value, textContent]) => element('option', { value, textContent })))));
$('#start').addEventListener('change', event => { const scene = openStart(event.target.value); if (scene && preview) setScene(scene); event.target.value = ''; $('#board').focus(); });
$('#add').addEventListener('click', () => askNode(board.pointer, null));
$('#undo').addEventListener('click', () => board.travel(true));
$('#redo').addEventListener('click', () => board.travel(false));
$('#frame-all').addEventListener('click', () => board.frameAll());

$('#open-json').addEventListener('click', () => { $('#json-text').value = JSON.stringify(exported(), null, 1); $('#json-message').textContent = ''; $('#json').showModal(); });
$('#json-close').addEventListener('click', () => $('#json').close());
$('#json-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#json-text').value); $('#json-message').textContent = 'Copied.'; } catch { $('#json-text').select(); $('#json-message').textContent = 'The browser refused. The text is marked: press Ctrl C.'; }
});
$('#json-use').addEventListener('click', () => {
  try { open(JSON.parse($('#json-text').value)); $('#json').close(); } catch (error) { $('#json-message').textContent = error.message; }
});
$('#keys').append(...KEYS.flatMap(([key, meaning]) => [element('dt', { textContent: key }), element('dd', { textContent: meaning })]));
$('#open-help').addEventListener('click', () => $('#help').showModal());
$('#help-close').addEventListener('click', () => $('#help').close());

const typing = target => target.closest?.('textarea, select, input:not([readonly]):not([type=checkbox]):not([type=color]), dialog');
const onBoard = target => target === document.body || Boolean(target.closest?.('#graph'));
document.addEventListener('keydown', event => {
  if (typing(event.target)) {
    if (event.key === 'Escape' && event.target.closest('.node')) $('#board').focus({ preventScroll: true });
    return;
  }
  if (!onBoard(event.target)) return;
  // Inside a node the browser's own keys come first: Tab, Enter and Space work its controls.
  const inside = event.target.closest('.node');
  if (inside && ['Tab', 'Enter', ' '].includes(event.key)) return;
  if (event.target.closest('#path') && ['Tab', 'Enter', ' '].includes(event.key)) return;
  if (inside && event.key === 'Escape') { board.cancel(); $('#board').focus({ preventScroll: true }); event.preventDefault(); return; }
  if (board.onKey(event)) event.preventDefault();
});
document.addEventListener('copy', event => {
  if (typing(event.target) || !onBoard(event.target) || !board.selected.size || String(getSelection())) return;
  event.clipboardData.setData('text/plain', JSON.stringify(doc.copy([...board.selected])));
  event.preventDefault();
  say('Copied.');
});
document.addEventListener('paste', event => {
  if (typing(event.target) || !onBoard(event.target)) return;
  event.preventDefault();
  try {
    const given = JSON.parse(event.clipboardData.getData('text/plain')), look = given.graph ?? given;
    // Only the group sockets of the open part are unknown to the check, and those nodes are never copied.
    const ids = doc.paste(checkGraph(look));
    board.render();
    board.select(ids);
    changed();
  } catch (error) { say(`The clipboard holds no nodes: ${error.message}`); }
});

const view = $('#view');
const TURNS = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] };
view.addEventListener('keydown', event => { if (TURNS[event.key]) { event.preventDefault(); turnBy(...TURNS[event.key]); } });
view.addEventListener('pointerdown', event => view.setPointerCapture(event.pointerId));
view.addEventListener('pointermove', event => { if (view.hasPointerCapture(event.pointerId)) turnBy(-event.movementX * 0.5, event.movementY * 0.4); });
$('#backdrop').addEventListener('click', event => setInCity(event.currentTarget.getAttribute('aria-pressed') !== 'true'));
$('#play').addEventListener('click', () => setPlaying(!playing));
$('#subject').addEventListener('change', event => setSubject(event.target.value));

// ---------- Start ----------
try {
  // The shader error comes while drawing, after the message of the last try was taken away.
  preview = new Preview(view, reason => { console.error(reason); pictureSays(`The graphics driver refused the shader: ${reason.split('\n')[0]}`); });
} catch (error) {
  console.error(error);
  pictureSays('This browser could not start WebGL 2, so there is no picture. The graph still works.');
  $('#picture-controls').hidden = true;
}

const query = new URLSearchParams(location.search);
let restored = false;
if (!query.has('start')) {
  try { const kept = stored(); if (kept) { open(kept); restored = true; } } catch (error) { console.warn('The kept graph could not be opened:', error.message); }
}
const firstScene = restored ? null : openStart(query.get('start') ?? FIRST);

if (preview) {
  const subjects = await listSubjects();
  $('#subject').append(...Object.entries(subjects).map(([theme, list]) => element('optgroup', { label: theme }, ...list.map(([value, textContent]) => element('option', { value, textContent })))));
  await setScene({ subject: subjects.Characters[0][0], ...firstScene, ...(query.has('subject') && { subject: query.get('subject') }) });
  new ResizeObserver(() => preview.draw()).observe(view);
}
document.body.dataset.ready = '';
