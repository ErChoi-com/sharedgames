import * as THREE from 'three';
import '@fontsource/bangers';
import '@fontsource/comic-neue/700.css';
import './style.css';
import { pageRatio, PrintRenderer } from './print.js';
import { Figure, POSES } from './figure.js';
import { loadPeople } from './people.js';
import { City } from './city.js';
import { Panels } from './panels.js';
import { momentAt } from './story.js';
import { LOOK_NAMES } from './looks.js';

const RAD = Math.PI / 180;
const DESIGN_HEIGHT = 800;    // dots and lines are sized for a page this tall
const query = new URLSearchParams(location.search);
const asked = Number(query.get('at') ?? NaN);
const fixedTime = asked >= 0 && asked < 1e6 ? asked : null;   // ?at=5.2 draws one moment and stops

const canvas = document.querySelector('canvas');
const word = document.querySelector('#word');
const caption = document.querySelector('#caption');
const worldPicker = document.querySelector('#world');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let renderer, print;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  print = new PrintRenderer(renderer);
} catch (error) {
  document.body.classList.add('no-webgl');
  throw error;
}
// Inks are already the colours to show, so three.js must not convert them.
THREE.ColorManagement.enabled = false;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
await loadPeople(['courier']);
const figure = new Figure();
const city = new City();
scene.add(city.group, figure.group);
const panels = new Panels(print, figure);

const page = { width: 1, height: 1, pixel: 1 };
const mood = [new THREE.Color(), new THREE.Color()];
const drag = { azimuth: 0, elevation: 0, active: false };
const play = { time: fixedTime ?? 0, running: fixedTime === null && !calm.matches, world: LOOK_NAMES.includes(query.get('world')) ? query.get('world') : '', onTwos: true, panels: true };

function resize() {
  // At least 1.5 pixels per point: the drawn lines need it to look smooth.
  renderer.setPixelRatio(pageRatio(innerWidth, innerHeight, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  page.width = canvas.width;
  page.height = canvas.height;
  page.pixel = Math.max(0.8, Math.min(innerHeight, innerWidth * 1.2) / DESIGN_HEIGHT) * renderer.getPixelRatio();
  print.dropTargets();
  panels.setSize(page.width, page.height, page.pixel);
  camera.aspect = innerWidth / Math.max(1, innerHeight);
  stale = true;
}

function aimCamera(shot) {
  const azimuth = (shot.azimuth + drag.azimuth) * RAD;
  const elevation = THREE.MathUtils.clamp(shot.elevation + drag.elevation, -20, 80) * RAD;
  const far = shot.distance * Math.max(1, 0.75 / camera.aspect);   // step back on tall screens
  camera.position.set(
    Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(far);
  camera.fov = shot.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(0, 0.05, 0);
  camera.rotateZ(shot.roll * RAD);
  camera.updateMatrixWorld();
  return far;
}

function draw() {
  const moment = momentAt(play.time, { calm: calm.matches, onTwos: play.onTwos, world: play.world });
  mood.forEach((color, i) => color.setHex(moment.mood[i]));
  city.update(play.time, moment.fallen);
  figure.pose(POSES[moment.from], POSES[moment.to], moment.amount, moment.figureTime * 5, moment.echoes);
  figure.drawScarf(moment.figureTime);
  const focus = aimCamera(moment.camera);
  const center = new THREE.Vector3(0, 0.05, 0).project(camera);
  print.render(scene, camera, {
    width: page.width, height: page.height, pixel: page.pixel, step: moment.drawing,
    focus, center: { x: center.x / 2 + 0.5, y: center.y / 2 + 0.5 }, world: moment.world, figure: moment.figure, mood, effects: moment.effects,
  });
  if (moment.panels && play.panels && camera.aspect > 1) panels.draw(renderer, scene, camera, { pixel: page.pixel, step: moment.drawing, world: moment.world, figure: moment.figure, mood });
  const say = play.panels ? moment : { word: '', caption: '' };
  if (word.textContent !== say.word) {
    word.textContent = say.word;
    word.dataset.place = moment.beat % 3;
  }
  if (caption.textContent !== say.caption) caption.textContent = say.caption;
}

// Draws again only when something changed.
let stale = true;
let last = performance.now();
function frame(now) {
  // A background tab comes back where it was instead of jumping ahead.
  const passed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (play.running) play.time += passed;
  if (play.running || stale) {
    stale = false;
    draw();
  }
  requestAnimationFrame(frame);
}

const TOGGLES = {
  paint: on => print.setLayer('Paint', on),
  dots: on => print.setLayer('Dots', on),
  hatching: on => print.setLayer('Hatch', on),
  lines: on => print.setLayer('Lines', on),
  misprint: on => print.setLayer('Misprint', on),
  twos: on => { play.onTwos = on; },
  panels: on => { play.panels = on; },
  play: on => { play.running = on; },
};
for (const button of document.querySelectorAll('[data-toggle]')) button.addEventListener('click', () => {
  const on = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', on);
  TOGGLES[button.dataset.toggle](on);
  stale = true;
});
worldPicker.append(...LOOK_NAMES.map(name => new Option(name[0].toUpperCase() + name.slice(1), name)));
worldPicker.value = play.world;
worldPicker.addEventListener('change', () => {
  play.world = worldPicker.value;
  stale = true;
});
document.querySelector('[data-toggle="play"]').setAttribute('aria-pressed', play.running);

canvas.addEventListener('pointerdown', event => { drag.active = true; canvas.setPointerCapture(event.pointerId); });
canvas.addEventListener('pointermove', event => {
  if (!drag.active) return;
  drag.azimuth -= event.movementX * 0.35;
  drag.elevation = THREE.MathUtils.clamp(drag.elevation + event.movementY * 0.3, -90, 90);
  stale = true;
});
for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { drag.active = false; });
canvas.addEventListener('dblclick', () => { drag.azimuth = drag.elevation = 0; stale = true; });
addEventListener('resize', resize);

resize();
document.fonts.ready.then(() => requestAnimationFrame(now => { last = now; frame(now); document.body.dataset.ready = ''; }));
