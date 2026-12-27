// The shader lab: one picture of a chosen subject, and controls for every part of the style.
// All choices come from the tables of the other modules, so whatever is added there appears here.
import { madeOf } from './shaders/layers-made.js';
import * as THREE from 'three';
import '@fontsource/bangers';
import '@fontsource/comic-neue/700.css';
import { pageRatio, PrintRenderer, inkMaterial, setLean } from './print.js';
import { CAST } from './cast.js';
import { City } from './city.js';
import { Figure, POSES } from './figure.js';
import { loadPeople } from './people.js';
import { INKS } from './kit/inks.js';
import { PROP_THEMES, buildProp } from './kit/props.js';
import { LOOKS } from './looks.js';
import * as effectLibrary from './shaders/effects.js';
import { LAYERS, PLACES, checkLook } from './shaders/layers.js';
import { SURFACES, setSurfaceTime, surfaceMaterial } from './shaders/surfaces.js';

const DRAWINGS_PER_SECOND = 12;
const TURN_PER_DRAWING = 2.2;   // degrees
const EFFECT_REST = 0.4;        // seconds between two, when a drawn effect repeats
const RAD = Math.PI / 180;
const STRONG_LEAN = 0.005;     // setLean at the end of the slider
const START_VIEW = { azimuth: 32, elevation: 14 };

/** The page effects of PrintRenderer.render: [lowest, highest, step]. */
const PAGE_EFFECTS = {
  burst: [0, 1, 0.01], impact: [0, 5, 1], glitch: [0, 1, 0.01], energy: [0, 1, 0.01], split: [0, 6, 1],
  'smear across': [-0.3, 0.3, 0.01], 'smear up': [-0.3, 0.3, 0.01], lean: [0, 1, 0.01],
};
const WHOLE_LOOK = { line: ['Line weight', 0, 3], slip: ['Misprint', 0, 1], slipFar: ['Far misprint', 0, 2] };
const LOOK_SWITCHES = { cutout: 'Cut out of paper', stick: 'Marks stick to the surface' };

// Inks are already the colours to show, so three.js must not convert them.
THREE.ColorManagement.enabled = false;

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const $ = selector => document.querySelector(selector);
const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};
const button = (text, onClick, properties = {}) => {
  const node = element('button', { type: 'button', textContent: text, ...properties });
  node.addEventListener('click', onClick);
  return node;
};
/** A name from code as words: 'gridLines' and 'water-tower' become 'grid lines' and 'water tower'. */
const spaced = name => name.replace(/[-_]+/g, ' ').replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase().trim();

// ---------- Subjects ----------
// A subject is { id, name, note, aspect, file?, build() }; build() gives { object, box, update?(seconds), dispose() }.

const propFiles = import.meta.glob('../assets/props/*.glb', { query: '?url', import: 'default', eager: true });

function boundsOf(geometries) {
  const box = new THREE.Box3();
  for (const geometry of geometries) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox);
  }
  return box;
}

const brush = { value: 1 };
const inkMaterials = new Map();
/** A kit ink as a printed material, lit from over the camera's shoulder. */
function kitMaterial(ink) {
  if (!inkMaterials.has(ink)) {
    const { color, glow = false, made = 'paint' } = INKS[ink];
    const names = Object.keys(INKS);
    inkMaterials.set(ink, inkMaterial(/* glsl */`
      void surface(inout vec3 color, inout float glow, inout float id) {
        color = uInk;
        glow = uGlow;
        id = uOrder;
        key = cameraKey();
        brushSize = uBrush;
      }`, {
      uInk: { value: new THREE.Color(color) }, uMade: { value: madeOf(made) }, uGlow: { value: glow ? 1 : 0 },
      uOrder: { value: (names.indexOf(ink) + 1) / (names.length + 1) }, uBrush: brush,
    }));
  }
  return inkMaterials.get(ink);
}

function buildPropModel(name) {
  const object = new THREE.Group();
  const parts = buildProp(name);
  for (const { ink, geometry } of parts) object.add(new THREE.Mesh(geometry, kitMaterial(ink)));
  return {
    object, box: boundsOf(parts.map(part => part.geometry)),
    dispose: () => parts.forEach(part => part.geometry.dispose()),
  };
}

function propSubject(name) {
  const model = buildPropModel(name);
  model.dispose();
  const { x, y, z } = model.box.getSize(new THREE.Vector3());
  return {
    id: name, name: spaced(name), note: `${[x, y, z].map(metres => metres.toFixed(1)).join(' × ')} m`,
    aspect: THREE.MathUtils.clamp((x * 0.8 + z * 0.6) / y, 0.62, 1.7),
    file: { name: `${name}.glb`, url: propFiles[`../assets/props/${name}.glb`] },
    build: () => buildPropModel(name),
  };
}

await loadPeople(Object.keys(CAST));
const figures = new Map();   // bodies take long to build, so they are kept
function buildCharacterModel(key) {
  if (!figures.has(key)) figures.set(key, new Figure(CAST[key]));
  const figure = figures.get(key);
  const [low, high] = CAST[key].box;
  return {
    object: figure.group,
    // The box is for arms stretched out; a posed body is narrower.
    box: new THREE.Box3(new THREE.Vector3(low[0] * 0.45, ...low.slice(1)), new THREE.Vector3(high[0] * 0.45, ...high.slice(1))),
    update(seconds, pose = 'stand') {
      figure.pose(POSES[pose], POSES[pose], 0, seconds * 5);
      figure.drawScarf(seconds, WIND);
    },
    dispose() {},
  };
}
const WIND = new THREE.Vector3(-0.8, 0.25, -0.5).normalize();

const characterSubject = key => ({
  id: key, name: CAST[key].name, note: CAST[key].about, aspect: 0.75, posable: true, build: () => buildCharacterModel(key),
});

/** A ball and a block, 1.2 metres high, of one surface. */
function buildSurfaceModel(name) {
  const material = surfaceMaterial(name);
  const block = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2).translate(-0.7, 0.6, 0), material);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 64, 40).translate(0.7, 0.6, 0), material);
  return {
    object: new THREE.Group().add(block, ball), box: boundsOf([block.geometry, ball.geometry]), material,
    update: setSurfaceTime,
    dispose: () => [block.geometry, ball.geometry, material].forEach(part => part.dispose()),
  };
}

const surfaceSubject = name => ({
  id: name, name: spaced(name), note: SURFACES[name].about, aspect: 1.25, build: () => buildSurfaceModel(name),
});

const subjectGroups = [
  { name: 'Characters', subjects: Object.keys(CAST).map(characterSubject) },
  { name: 'Surfaces', subjects: Object.keys(SURFACES).map(surfaceSubject) },
  ...Object.entries(PROP_THEMES).map(([name, names]) => ({ name, subjects: names.map(propSubject) })),
];

// ---------- The picture ----------

const BACKDROPS = [
  { back: '#a6e3ec', floor: '#3d9fc4' }, { back: '#ffd98a', floor: '#f78f4e' },
  { back: '#cdbcff', floor: '#8462d6' }, { back: '#ffb3cb', floor: '#d9508c' },
];
const CITY_FLOOR = '#6a2fb0';

/** Draws one model on a disc, before a flat colour or the city. Every model is scaled to a radius of one metre. */
class Studio {
  constructor(canvas, printOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.print = new PrintRenderer(this.renderer, printOptions);
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 900);
    this.scene = new THREE.Scene();
    this.holder = new THREE.Group();
    this.city = new City();
    this.backColor = { value: new THREE.Color() };
    this.floorColor = { value: new THREE.Color() };
    // A light level of 0.58 lies between light and shade, so the colour stays flat, and lamps can still spill dots on it.
    const flat = /* glsl */`
      void surface(inout vec3 color, inout float glow, inout float id) { color = uFlat; id = uOrder; key = n * 0.16; }`;
    const backMaterial = inkMaterial(flat, { uFlat: this.backColor, uOrder: { value: 0 } });
    const floorMaterial = inkMaterial(flat, { uFlat: this.floorColor, uOrder: { value: 0.015 } });
    for (const material of [backMaterial, floorMaterial]) material.uniforms.uPaint = { value: 0 };
    // A sheet that always faces the camera, so that marks on it are not bent.
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).translate(0, 0, -45), backMaterial);
    this.floor = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 72).translate(0, -0.025, 0), floorMaterial);
    this.scene.add(this.holder, this.back, this.floor, this.city.group);
  }

  setSize(width, height) {
    this.renderer.setPixelRatio(pageRatio(innerWidth, innerHeight, devicePixelRatio));
    this.renderer.setSize(width, height, false);
    this.print.dropTargets();
  }

  /** `headroom` is the part of the picture, from the top, that a label covers. `style` goes on to PrintRenderer. */
  draw({ object, box }, { azimuth, elevation, colors, inCity = false, headroom = 0, width, height, style, ...page }) {
    const size = box.getSize(new THREE.Vector3());
    const scale = 2 / size.length();
    const half = size.y / 2 * scale;
    const disc = Math.max(Math.hypot(size.x, size.z) / 2 * scale * 1.12, half * 0.48);
    this.holder.scale.setScalar(scale);
    this.holder.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
    this.floor.position.y = -half;
    this.floor.scale.set(disc, 1, disc);
    this.back.visible = !inCity;
    this.city.group.visible = inCity;
    this.backColor.value.set(colors.back);
    this.floorColor.value.set(inCity ? CITY_FLOOR : colors.floor);
    brush.value = 0.25;

    const camera = this.camera;
    camera.aspect = width / height;
    const slope = Math.tan(camera.fov * RAD / 2);
    const [a, e] = [azimuth * RAD, elevation * RAD];
    const seenHalf = half * Math.cos(e) + disc * Math.sin(Math.abs(e));
    const distance = Math.max(seenHalf * 1.1 / (slope * (1 - headroom)), disc * 1.06 / (slope * camera.aspect)) + disc * 0.6;
    camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(distance);
    camera.setViewOffset(width, height, 0, -headroom * height / 2, width, height);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    this.back.position.copy(camera.position);
    this.back.quaternion.copy(camera.quaternion);

    this.holder.add(object);
    this.print.render(this.scene, camera, { ...page, ...style, width, height, focus: distance, center: { x: 0.5, y: 0.5 - headroom / 2 } });
    this.holder.remove(object);
  }

  /** Draws the model into a plain 2D canvas, which keeps the picture. */
  async picture(model, canvas, colors, headroom, style) {
    model.update?.(0);
    const { width, height } = canvas;
    const output = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
    this.draw(model, { ...START_VIEW, step: 1, colors, headroom, width, height, pixel: width / canvas.clientWidth * 0.8, output, style });
    // Every picture has its own size, and the print keeps a buffer for each until told otherwise.
    this.print.dropTargets();
    const pixels = await this.renderer.readRenderTargetPixelsAsync(output, 0, 0, width, height, new Uint8Array(width * height * 4));
    output.dispose();
    const image = new ImageData(width, height);
    for (let row = 0; row < height; row++) image.data.set(pixels.subarray(row * width * 4, (row + 1) * width * 4), (height - 1 - row) * width * 4);
    canvas.getContext('2d').putImageData(image, 0, 0);
  }
}

const [HOUSE_LOOK] = Object.keys(LOOKS);
const canvas = $('#picture');
const view = { ...START_VIEW, turning: !calm.matches, inCity: false, dirty: false, step: 0, frame: 0 };
const mood = [];            // the two colours for layers that paint by feeling
const targets = { figure: null, world: null };   // each { name, look }: the look it started from, and its own copy
const pageEffects = Object.fromEntries(Object.keys(PAGE_EFFECTS).map(name => [name, 0]));
let studio = null;
let chosen = null;
let model = null;
const waiting = new Set();  // subjects whose small picture is still to be drawn
let drawingSmall = false;
let drawn = null;         // the drawn effect that is playing: { kind, start, seed, angle }

try {
  studio = new Studio(canvas, {
    looks: { [HOUSE_LOOK]: LOOKS[HOUSE_LOOK] },   // the others join when an effect needs them: a small shader compiles faster
    effects: effectLibrary,
  });
} catch (error) {
  console.error(error);
  $('#no-webgl').hidden = false;
  document.body.classList.add('no-webgl');
}

function redraw() {
  view.dirty = true;
  view.frame ||= requestAnimationFrame(tick);
}

function tick(now) {
  view.frame = 0;
  if (!model) return;
  const seconds = now / 1000;
  const step = Math.floor(seconds * DRAWINGS_PER_SECOND);
  const moving = view.turning || (drawn && !calm.matches);
  if (moving && step !== view.step) {
    // The small pictures go first: turning at the same time would hold them up.
    if (view.turning && !drawingSmall) view.azimuth += TURN_PER_DRAWING;
    view.step = step;
    view.dirty ||= !drawingSmall || drawn !== null;
  }
  if (view.dirty) {
    view.dirty = false;
    drawPicture(seconds);
  }
  if (view.turning || (drawn && !calm.matches)) view.frame = requestAnimationFrame(tick);
}

function drawPicture(seconds) {
  const { 'smear across': across, 'smear up': up, lean, ...effects } = pageEffects;
  model.update?.(view.step / DRAWINGS_PER_SECOND, $('#pose').value);
  setLean(lean * STRONG_LEAN);
  studio.city.update(view.step / DRAWINGS_PER_SECOND, 0);
  studio.draw(model, {
    azimuth: view.azimuth, elevation: view.elevation, step: view.step, inCity: view.inCity,
    colors: chosen.colors, headroom: 0.08, width: canvas.width, height: canvas.height,
    pixel: Math.max(0.8, Math.min(canvas.clientHeight, canvas.clientWidth) / 620) * studio.renderer.getPixelRatio(),
    style: { figure: targets.figure.name, world: targets.world.name, mood, effects: { ...effects, smear: [across, up] }, drawn: drawnNow(seconds) },
  });
}

function setTurning(on) {
  view.turning = on;
  $('#motion').textContent = on ? 'Stop' : 'Turn';
  redraw();
}

function turnBy(azimuth, elevation) {
  if (view.turning) setTurning(false);
  view.azimuth += azimuth;
  view.elevation = THREE.MathUtils.clamp(view.elevation + elevation, -10, 80);
  redraw();
}

function setInCity(on) {
  view.inCity = on;
  $('#backdrop').textContent = on ? 'Flat backdrop' : 'City backdrop';
  redraw();
}

const ARROWS = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] };
canvas.addEventListener('keydown', event => {
  if (!ARROWS[event.key]) return;
  event.preventDefault();
  turnBy(...ARROWS[event.key]);
});
canvas.addEventListener('pointerdown', event => canvas.setPointerCapture(event.pointerId));
canvas.addEventListener('pointermove', event => {
  if (canvas.hasPointerCapture(event.pointerId)) turnBy(-event.movementX * 0.5, event.movementY * 0.4);
});
$('#motion').addEventListener('click', () => setTurning(!view.turning));
$('#backdrop').addEventListener('click', () => setInCity(!view.inCity));
calm.addEventListener('change', () => setTurning(!calm.matches));

// ---------- Choosing a subject ----------

const cards = new Map();

/** Points a link at the subject's file. Only props have one, and a new prop has none until the next export. */
function download(link, { file }) {
  link.hidden = !file?.url;
  if (link.hidden) return link;
  link.className = 'file';
  link.href = file.url;
  link.download = file.name;
  link.textContent = '.glb';
  link.setAttribute('aria-label', `Download ${file.name} (.glb)`);
  return link;
}

function card(subject) {
  const picture = element('canvas');
  const pick = button('', () => choose(subject), { className: 'pick' });
  pick.append(picture, element('span', { className: 'name', textContent: subject.name }));
  const panel = element('li', { className: 'panel' }, pick,
    ...(subject.file ? [element('p', { className: 'meta' }, element('span', { textContent: subject.note }), download(element('a'), subject))] : []));
  panel.style.setProperty('--aspect', subject.aspect);
  panel.style.setProperty('--flat', subject.colors.back);
  cards.set(subject, { panel, pick, picture });
  return panel;
}

function choose(subject) {
  cards.get(chosen)?.pick.removeAttribute('aria-current');
  cards.get(subject).pick.setAttribute('aria-current', 'true');
  chosen = subject;
  history.replaceState(null, '', `#${subject.id}`);
  $('#subject-name').textContent = subject.name;
  $('#subject-note').textContent = subject.note;
  $('#pose').hidden = !subject.posable;
  download($('#subject-file'), subject);
  $('#subject-file').textContent = 'Download .glb';
  canvas.setAttribute('aria-label', `${subject.name}. Turn it with the arrow keys or by dragging.`);
  if (!studio) return;
  model?.dispose();
  model = subject.build();
  showSurface();
  Object.assign(view, START_VIEW);
  redraw();
}

/** Sliders and colours for the settings of a surface. */
function showSurface() {
  const settings = model.material ? { uScale: 1, ...SURFACES[chosen.id].uniforms } : {};
  $('#surface').hidden = !model.material;
  $('#surface').replaceChildren(element('h3', { textContent: `Settings of ${chosen.name}` }), ...Object.entries(settings).map(([key, usual]) => {
    const label = key === 'uScale' ? 'pattern size' : spaced(key.slice(1));
    const uniform = model.material.uniforms[key];
    if (usual.isColor) return colorInput(label, `#${usual.getHexString()}`, value => uniform.value.set(value));
    const highest = key === 'uScale' ? 6 : usual === 0 ? 1 : usual * 3;
    const lowest = key === 'uScale' ? 0.2 : 0;
    return slider(label, usual, [lowest, highest, stepFor(highest - lowest)], value => { uniform.value = value; });
  }));
}

subjectGroups.forEach((group, i) => {
  group.subjects.forEach(subject => { subject.colors = BACKDROPS[i % BACKDROPS.length]; });
  $('#panel-subject').append(element('h3', { textContent: group.name }), element('ul', {}, ...group.subjects.map(card)));
});

// Small pictures are drawn once, when they come into view.
async function drawWaiting() {
  if (drawingSmall) return;
  drawingSmall = true;
  for (const subject of waiting) {
    waiting.delete(subject);
    const { picture } = cards.get(subject);
    const sharpness = pageRatio(innerWidth, innerHeight, devicePixelRatio);
    // The controls can be on another tab by now.
    if (!picture.clientWidth) {
      seen.observe(cards.get(subject).panel);
      continue;
    }
    picture.width = Math.round(picture.clientWidth * sharpness);
    picture.height = Math.round(picture.clientHeight * sharpness);
    const started = performance.now();
    const small = subject.build();
    await studio.picture(small, picture, subject.colors, 26 / picture.clientHeight, { figure: HOUSE_LOOK, world: HOUSE_LOOK });
    small.dispose();
    // Rest as long as the work took, so that the page keeps answering.
    await new Promise(resolve => setTimeout(resolve, performance.now() - started));
  }
  drawingSmall = false;
}
const seen = new IntersectionObserver(entries => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    seen.unobserve(target);
    waiting.add([...cards.keys()].find(subject => cards.get(subject).panel === target));
  }
  drawWaiting();
}, { rootMargin: '200px' });

// ---------- Style: looks and their layers ----------

let target = 'figure';
const openLayers = new WeakSet();

function colorInput(label, value, onInput) {
  const input = element('input', { type: 'color', value });
  input.addEventListener('input', () => {
    onInput(input.value);
    redraw();
  });
  return element('label', { className: 'tint' }, element('span', { textContent: label }), input);
}

function checkbox(label, checked, onChange) {
  const input = element('input', { type: 'checkbox', checked });
  input.addEventListener('change', () => {
    onChange(input.checked);
    redraw();
  });
  return element('label', { className: 'tick' }, input, ` ${label}`);
}

/** A round step that gives a slider 100 to 1000 places. */
const stepFor = range => 10 ** Math.floor(Math.log10(range / 100));

/** A slider with its label and value. */
function slider(label, value, [lowest, highest, step], onInput, event = 'input') {
  const shown = element('output');
  const input = element('input', { type: 'range', min: lowest, max: highest, step });
  input.value = value;
  const show = () => { shown.textContent = Number(input.value).toFixed(Math.max(0, -Math.floor(Math.log10(step)))); };
  input.addEventListener('input', show);
  input.addEventListener(event, () => {
    onInput(Number(input.value));
    redraw();
  });
  show();
  return element('label', { className: 'slider' }, element('span', { textContent: label }), input, shown);
}

function setStyle(where, name, look = LOOKS[name]) {
  targets[where] = { from: name, name: `lab ${where}`, look: checkLook(look) };
  studio?.print.setLook(targets[where].name, targets[where].look);
  redraw();
}

/** After a change to which layers there are, their order or their place. */
function relayer() {
  const { name, look } = targets[target];
  studio?.print.setLook(name, look);
  redraw();
  showStyle();
}

/** After a change to the numbers and colours of one layer. */
function retune(index) {
  const { name, look } = targets[target];
  studio?.print.tune(name, index, look.layers[index]);
  showJson();
}

function layerPanel(entry, index, { length }) {
  const { about, group, params, tints = {} } = LAYERS[entry.layer];
  const { layers } = targets[target].look;
  const move = by => {
    layers.splice(index + by, 0, ...layers.splice(index, 1));
    relayer();
    // The buttons are new now, so keyboard focus has to follow the layer.
    const moved = $('#layers').children[index + by];
    (moved.querySelector(by < 0 ? '.up:not(:disabled)' : '.down:not(:disabled)') ?? moved.querySelector('summary')).focus();
  };
  const details = element('details', { open: openLayers.has(entry) }, element('summary', { textContent: spaced(entry.layer) }), element('p', { textContent: about }));
  details.addEventListener('toggle', () => openLayers[details.open ? 'add' : 'delete'](entry));
  for (const [label, [, lowest, highest]] of Object.entries(params)) {
    details.append(slider(spaced(label), entry.params[label], [lowest, highest, stepFor(highest - lowest)], value => {
      entry.params[label] = value;
      retune(index);
    }));
  }
  for (const label of Object.keys(tints)) {
    details.append(colorInput(spaced(label), entry.tints[label], value => {
      entry.tints[label] = value;
      retune(index);
    }));
  }
  details.append(slider('strength', entry.strength, [0, 1, 0.01], value => {
    entry.strength = value;
    retune(index);
  }));
  // A layer that moves the picture moves all of it.
  if (group !== 'warp') {
    const where = element('select', {}, ...Object.keys(PLACES).map(place => element('option', { textContent: place, selected: place === entry.where })));
    where.addEventListener('change', () => {
      entry.where = where.value;
      relayer();
      $('#layers').children[index].querySelector('select').focus();
    });
    details.append(element('label', { className: 'tint' }, element('span', { textContent: 'only on' }), where));
  }
  const name = spaced(entry.layer);
  return element('li', {}, details, element('div', { className: 'order' },
    button('↑', () => move(-1), { className: 'up', ariaLabel: `Move ${name} earlier`, disabled: index === 0 }),
    button('↓', () => move(1), { className: 'down', ariaLabel: `Move ${name} later`, disabled: index === length - 1 }),
    button('×', () => {
      layers.splice(index, 1);
      relayer();
      ($('#layers').children[Math.min(index, layers.length - 1)]?.querySelector('summary') ?? $('#new-layer')).focus();
    }, { ariaLabel: `Remove ${name}`, disabled: length === 1 })));
}

function showStyle() {
  const { from, look } = targets[target];
  for (const node of document.querySelectorAll('[data-target]')) node.setAttribute('aria-pressed', node.dataset.target === target);
  for (const node of $('#looks').children) node.setAttribute('aria-pressed', node.dataset.look === from);
  $('#layers').replaceChildren(...look.layers.map(layerPanel));
  $('#whole').replaceChildren(...Object.entries(WHOLE_LOOK).map(([field, [label, lowest, highest]]) =>
    slider(label, look[field], [lowest, highest, 0.01], value => reshape({ [field]: value }), 'change')),
  ...Object.entries(LOOK_SWITCHES).map(([field, label]) => checkbox(label, look[field] === 1, on => reshape({ [field]: on ? 1 : 0 }))));
  $('#reset').textContent = `Back to the original ${spaced(from)}`;
  showJson();
}

/** Changes what the shader has built in, so it compiles again. */
function reshape(change) {
  const { name, look } = targets[target];
  studio?.print.setLook(name, Object.assign(look, change));
  showJson();
}

const showJson = () => { $('#json').value = JSON.stringify(targets[target].look, null, 2); };

for (const node of document.querySelectorAll('[data-target]')) node.addEventListener('click', () => {
  target = node.dataset.target;
  showStyle();
});
for (const name of Object.keys(LOOKS)) {
  const node = button(spaced(name), () => {
    setStyle(target, name);
    showStyle();
  });
  node.dataset.look = name;
  $('#looks').append(node);
}
for (const [group, names] of Object.entries(Object.groupBy(Object.keys(LAYERS), name => LAYERS[name].group))) {
  $('#new-layer').append(element('optgroup', { label: group }, ...names.map(name => element('option', { value: name, textContent: spaced(name) }))));
}
const showNewLayer = () => { $('#new-layer-about').textContent = LAYERS[$('#new-layer').value].about; };
$('#new-layer').addEventListener('change', showNewLayer);
$('#add-layer').addEventListener('submit', event => {
  event.preventDefault();
  const [entry] = checkLook({ layers: [{ layer: $('#new-layer').value }] }).layers;
  openLayers.add(entry);
  targets[target].look.layers.push(entry);
  relayer();
  $('#layers').lastElementChild.scrollIntoView({ block: 'nearest' });
});
$('#reset').addEventListener('click', () => {
  setStyle(target, targets[target].from);
  showStyle();
});
$('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('#json').value);
    $('#json-message').textContent = 'Copied.';
  } catch {
    $('#json').select();
    $('#json-message').textContent = 'The browser did not allow copying. The text is selected, so you can copy it yourself.';
  }
});
$('#apply').addEventListener('click', () => {
  try {
    setStyle(target, targets[target].from, JSON.parse($('#json').value));
    showStyle();
    $('#json-message').textContent = 'In use.';
  } catch (error) {
    $('#json-message').textContent = `Not used. ${error.message}`;
  }
});

// ---------- Effects ----------

/** What the print should draw at the subject now. With reduced motion the effect stands still at its fullest. */
function drawnNow(now) {
  if (!drawn) return [];
  const { loop, seconds } = effectLibrary.EFFECTS[drawn.kind];
  const show = age => [{ kind: drawn.kind, at: new THREE.Vector3(), size: 2.4, age, seed: drawn.seed, angle: drawn.angle }];
  if (calm.matches) return show(0.45);
  const passed = Math.max(0, now - drawn.start);
  if (loop) return show(passed / seconds % 1);
  if (passed < seconds) return show(passed / seconds);
  if (!$('#repeat').checked) play(null);
  else if (passed > seconds + EFFECT_REST) drawn = { ...drawn, start: now, seed: Math.random() };
  return [];
}

/** Starts a drawn effect, or stops the one that plays. */
function play(kind) {
  drawn = kind && { kind, start: performance.now() / 1000, seed: Math.random(), angle: 0 };
  for (const node of $('#drawn').children) node.setAttribute('aria-pressed', node.dataset.kind === kind);
  redraw();
}

for (const kind of effectLibrary.effectNames) {
  const node = button(spaced(kind), () => play(drawn?.kind === kind ? null : kind));
  node.dataset.kind = kind;
  $('#drawn').append(node);
}

// These show many worlds at once.
const MIXES_LOOKS = ['split', 'glitch'];
function loadAllLooks() {
  if (!studio) return;
  const known = new Set(studio.print.lookNames);
  for (const [name, look] of Object.entries(LOOKS)) if (!known.has(name)) studio.print.setLook(name, look);
}

function showPageEffects() {
  $('#page-effects').replaceChildren(...Object.entries(PAGE_EFFECTS).map(([name, range]) =>
    slider(name, pageEffects[name], range, value => {
      pageEffects[name] = value;
      if (value && MIXES_LOOKS.includes(name)) loadAllLooks();
    })));
}
$('#calm-page').addEventListener('click', () => {
  for (const name of Object.keys(pageEffects)) pageEffects[name] = 0;
  showPageEffects();
  redraw();
});

// ---------- Tabs ----------

const tabs = [...document.querySelectorAll('[role="tab"]')];
function openTab(tab) {
  for (const other of tabs) {
    const open = other === tab;
    other.setAttribute('aria-selected', open);
    other.tabIndex = open ? 0 : -1;
    $(`#${other.getAttribute('aria-controls')}`).hidden = !open;
  }
}
tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => openTab(tab));
  tab.addEventListener('keydown', event => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    const next = tabs[(i + by + tabs.length) % tabs.length];
    openTab(next);
    next.focus();
  });
});

// ---------- Start ----------

$('#pose').append(...Object.keys(POSES).map(pose => element('option', { textContent: pose })));
$('#pose').addEventListener('change', redraw);
if (studio) {
  const { uMoodDeep, uMoodLight } = studio.print.uniforms;
  mood.push(uMoodDeep.value.clone(), uMoodLight.value.clone());
  $('#shared').append(
    checkbox('Painted base', true, on => studio.print.setLayer('Paint', on)),
    ...['Mood, dark', 'Mood, light'].map((label, i) => colorInput(label, `#${mood[i].getHexString()}`, value => mood[i].set(value))));
}
setStyle('figure', HOUSE_LOOK);
setStyle('world', HOUSE_LOOK);
showStyle();
showNewLayer();
showPageEffects();
openTab(tabs[0]);
setTurning(view.turning);
setInCity(false);
const wanted = [...cards.keys()].find(subject => subject.id === decodeURIComponent(location.hash.slice(1)));
choose(wanted ?? cards.keys().next().value);
if (studio) {
  new ResizeObserver(() => {
    studio.setSize(canvas.clientWidth, canvas.clientHeight);
    redraw();
  }).observe(canvas);
  for (const { panel } of cards.values()) seen.observe(panel);
}
document.body.dataset.ready = '';
