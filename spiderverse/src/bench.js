// Draws one still scene, to judge the shader system by eye. bench.html?scene=corner&world=noir&step=3
import * as THREE from 'three';
import { CAST } from './cast.js';
import { Figure } from './figure.js';
import { loadPeople } from './people.js';
import { finishedProp, loadFinished } from './kit/finished.js';
import { PROPS } from './kit/props.js';
import { cityBlocks } from './skyline.js';
import { LOOKS as STACKS } from './looks.js';
import { EXAMPLES } from './nodes/examples.js';
import { PrintRenderer, setLean, pageRatio } from './print.js';
import { loadLettering, solidWord } from './words.js';
import { SCENES, STANCES } from './scenes.js';
import * as effects from './shaders/effects.js';
import { setSurfaceTime, surfaceMaterial } from './shaders/surfaces.js';

const DESIGN_HEIGHT = 800;
// The node examples can be asked for like any world.
const LOOKS = { ...STACKS, ...Object.fromEntries(Object.entries(EXAMPLES).filter(([, { kind }]) => kind === 'page').map(([name, { graph }]) => [name, { graph }])) };
const query = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas');
THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const color = hex => new THREE.Color(hex);
const vector = list => new THREE.Vector3(...list);
const turned = (object, at, turn = 0, size = 1) => {
  object.position.set(...at);
  object.rotation.y = turn * Math.PI / 180;
  object.scale.setScalar(size);
  return object;
};

const WALL_RAGGED = 0.5;

function blockMaterial(surface, settings = {}) {
  const values = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, typeof value === 'string' ? color(value) : Array.isArray(value) ? vector(value) : value]));
  const material = surfaceMaterial(surface, values);
  material.uniforms.uPlain.value = 1;
  // Walls are quieter than the road and the people in front of them.
  if (surface !== 'asphalt') material.uniforms.uRagged.value = WALL_RAGGED;
  return material;
}

/** Hundreds of buildings in a handful of draw calls. */
function cityMeshes(settings) {
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), matrix = new THREE.Matrix4();
  return cityBlocks(settings).map(({ surface, settings: look, boxes }) => {
    const mesh = new THREE.InstancedMesh(unit, blockMaterial(surface, look), boxes.length);
    boxes.forEach(({ size, at }, i) => mesh.setMatrixAt(i, matrix.makeScale(...size).setPosition(...at)));
    mesh.frustumCulled = false;
    return mesh;
  });
}

function block({ surface, size, at, turn, settings }) {
  const geometry = new THREE.BoxGeometry(...size).translate(0, size[1] / 2, 0), material = blockMaterial(surface, settings);
  return turned(new THREE.Mesh(geometry, material), at, turn);
}

/** Stands a figure so that its lower foot touches `at`. */
function standing({ who, stance, at, turn = 0, size = 1, floating = false, wind = [-0.7, 0.25, 0.3], face = 'calm', look }, eye) {
  const figure = new Figure(CAST[who]);
  const pose = STANCES[stance];
  turned(figure.group, at, turn, size);
  figure.pose(pose, pose, 1, 0.4);
  figure.express(face, { look });
  figure.group.updateMatrixWorld(true);
  if (!floating) {
    const feet = ['footL', 'footR'].map(joint => figure.locate(joint, new THREE.Vector3()).y);
    figure.group.position.y += at[1] - Math.min(...feet) + figure.sole * size;
    figure.group.updateMatrixWorld(true);
  }
  figure.drawScarf(1.3, vector(wind).normalize(), eye);
  figure.group.userData.figure = figure;
  return figure.group;
}

const TURNTABLE_ANGLE = 32 * Math.PI / 180, TURNTABLE_FOV = 34;
const madeUp = new Map();

/** The named scene, or for `prop:taxi` and `cast:courier` a made-up one with that model alone. A number behind it turns the model: `prop:taxi:180`. */
function sceneOf(name) {
  if (SCENES[name]) return SCENES[name];
  if (madeUp.has(name)) return madeUp.get(name);
  const [kind, model, turn = '0'] = name.split(':');
  if (!['prop', 'cast'].includes(kind) || !model) throw new Error(`unknown scene: ${name}`);
  const alone = kind === 'prop' ? finishedProp(model) : standing({ who: model, stance: 'stand', at: [0, 0, 0] });
  const box = new THREE.Box3().setFromObject(alone), middle = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
  const away = radius / Math.sin(TURNTABLE_FOV * Math.PI / 360) * 1.06;
  const from = [middle.x + Math.sin(TURNTABLE_ANGLE) * away, middle.y + radius * 0.35, middle.z + Math.cos(TURNTABLE_ANGLE) * away];
  const spec = {
    ...SCENES.street, focus: middle.toArray(), camera: { from, to: middle.toArray(), fov: TURNTABLE_FOV },
    script: { ...SCENES.street.script, reach: 400, lamps: [], sunSize: Math.max(10, radius * 5) }, blocks: [{ surface: 'concrete', size: [400, 0.1, 400], at: [0, box.min.y - 0.1, 0], settings: { uCracks: 0 } }],
    props: kind === 'prop' ? [[model, [0, 0, 0], Number(turn)]] : [], cast: kind === 'cast' ? [{ who: model, stance: 'stand', at: [0, 0, 0], turn: Number(turn) }] : [],
  };
  madeUp.set(name, spec);
  return spec;
}

const stages = new Map();

/** The scene's objects, built once. */
function stageOf(name) {
  if (!stages.has(name)) {
    const spec = sceneOf(name);
    const stage = new THREE.Scene();
    for (const item of spec.blocks ?? []) stage.add(block(item));
    if (spec.city) stage.add(...cityMeshes(spec.city));
    for (const [prop, at, turn, size] of spec.props ?? []) stage.add(turned(finishedProp(prop), at, turn, size));
    for (const { text, at, turn, ...style } of spec.words ?? []) stage.add(turned(solidWord(text, style), at, turn));
    for (const person of spec.cast ?? []) stage.add(standing(person, vector(spec.camera.from)));
    stages.set(name, stage);
  }
  return stages.get(name);
}

const EASE_FRAMES = 6;   // how long a snap from one key to the next takes
const smooth = x => x * x * (3 - 2 * x);

/** Puts the moving figure where it belongs at a film frame. Returns how far the camera has drifted, 0..1. */
function moveTo(frame, { keys, frames }, group, eye) {
  const next = keys.findIndex(key => key.frame > frame);
  const now = keys[(next < 0 ? keys.length : next) - 1], before = keys[Math.max(0, keys.indexOf(now) - 1)];
  const snapped = smooth(Math.min(1, (frame - now.frame + 2) / EASE_FRAMES)), after = next < 0 ? now : keys[next];
  // After the snap it keeps creeping toward the next key, so a hold never looks frozen.
  const creep = 0.12 * Math.min(1, (frame - now.frame) / Math.max(1, after.frame - now.frame));
  const mix = (a, b, c) => { const at = a + (b - a) * snapped; return at + (c - at) * creep; };
  group.position.set(...[0, 1, 2].map(i => mix(before.at[i], now.at[i], after.at[i])));
  group.rotation.y = mix(before.turn, now.turn, after.turn) * Math.PI / 180;
  const { figure } = group.userData;
  figure.pose(STANCES[before.stance], STANCES[now.stance], snapped, frame * 0.06);
  figure.express(now.face, { look: now.look, blink: now.blinks?.includes(frame - now.frame) ? 1 : 0 });
  group.updateMatrixWorld(true);
  figure.drawScarf(1 + frame / 24, new THREE.Vector3(-0.8, 0.2, 0.2).normalize(), eye);
  return frame / frames;
}

const printers = new Map();   // one per pair of looks, so that a run of pictures compiles once
function printerFor(world, figure) {
  const name = `${world} ${figure}`;
  if (!printers.has(name)) printers.set(name, new PrintRenderer(renderer, { looks: Object.fromEntries([...new Set([world, figure])].map(look => [look, LOOKS[look]])), effects }));
  return printers.get(name);
}

/** Draws one scene once. Worlds default to the scene's own. `frame` is the film frame (24 a second) for scenes that move. */
function show(name, asked, askedFigure, frame = Number(query.get('frame') ?? 0)) {
  const spec = sceneOf(name);
  const world = LOOKS[asked] ? asked : spec.world;
  const figure = LOOKS[askedFigure] ? askedFigure : LOOKS[asked] ? world : spec.figure ?? world;
  const print = printerFor(world, figure);

  const scene = stageOf(name);
  renderer.setPixelRatio(pageRatio(innerWidth, innerHeight, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  const { from, to, fov, roll = 0 } = spec.camera, drift = [0, 0, 0];
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 900);
  const { motion } = spec, onOnes = motion?.ones && frame >= motion.ones[0] && frame < motion.ones[1];
  const drawing = onOnes ? frame : Math.floor(frame / 2) * 2;   // the figure moves on twos, the camera on ones
  if (motion) {
    moveTo(drawing, motion, scene.children.find(child => child.userData.figure), vector(from));
    motion.drift.forEach((way, i) => { drift[i] = way * frame / motion.frames; });
  }
  camera.position.set(...from.map((value, i) => value + drift[i]));
  camera.lookAt(...to.map((value, i) => value + drift[i] * 0.6));
  camera.rotateZ(roll * Math.PI / 180);
  camera.updateMatrixWorld();
  setLean(spec.lean ?? 0);
  setSurfaceTime(Number(query.get('time') ?? 2));

  const { script } = spec;
  const aim = vector(spec.focus ?? to);
  const center = aim.clone().project(camera);
  print.render(scene, camera, {
    width: canvas.width, height: canvas.height, pixel: innerHeight / DESIGN_HEIGHT * renderer.getPixelRatio(),
    step: motion ? drawing / 2 : Number(query.get('step') ?? 3), focus: camera.position.distanceTo(aim), center: { x: center.x / 2 + 0.5, y: center.y / 2 + 0.5 },
    world, figure, mood: [color(script.shade), color(script.key)], effects: motion && frame >= motion.impact[0] && frame < motion.impact[1] ? { impact: 1 + (frame - motion.impact[0] >> 1) * 2 % 5, burst: 0.8 } : spec.effects,
    drawn: [...spec.drawn ?? [], ...(motion?.effects ?? []).filter(({ from, length }) => drawing >= from && drawing < from + length).map(({ from, length, begins = 0, ...item }) => ({ ...item, age: begins + (1 - begins) * (drawing - from) / length }))].map(item => ({ ...item, at: vector(item.at) })),
    script: {
      strength: script.strength ?? 0.8, key: color(script.key), shade: color(script.shade), rim: color(script.rim), rimSide: script.rimSide ?? [0, 0],
      airLow: color(script.airLow), airHigh: color(script.airHigh), reach: script.reach ?? 60, sun: vector(script.sun), sunSize: script.sunSize ?? 40,
      fill: script.fill && { from: vector(script.fill.from), color: color(script.fill.color) },
      lamps: (script.lamps ?? []).map(lamp => ({ ...lamp, at: vector(lamp.at), color: color(lamp.color) })),
    },
  });
  print.dropTargets();
}

await loadLettering();
const alone = query.get('scene')?.includes(':');   // a model by itself: have them all ready
await loadPeople(Object.keys(CAST));
await loadFinished(alone ? Object.keys(PROPS) : Object.values(SCENES).flatMap(({ props = [] }) => props.map(([name]) => name)));
show(query.get('scene') ?? Object.keys(SCENES)[0], query.get('world'), query.get('figure'));
window.bench = show;   // for scripts that draw many pictures
document.body.dataset.ready = '';
