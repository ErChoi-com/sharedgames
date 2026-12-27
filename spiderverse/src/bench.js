// Draws one still scene, to judge the shader system by eye. bench.html?scene=corner&world=noir&step=3
import * as THREE from 'three';
import { CAST } from './cast.js';
import { Figure } from './figure.js';
import { finishedProp, loadFinished } from './kit/finished.js';
import { LOOKS as STACKS } from './looks.js';
import { EXAMPLES } from './nodes/examples.js';
import { PrintRenderer, setLean } from './print.js';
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

function block({ surface, size, at, turn, settings = {} }) {
  const values = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, typeof value === 'string' ? color(value) : Array.isArray(value) ? vector(value) : value]));
  const geometry = new THREE.BoxGeometry(...size).translate(0, size[1] / 2, 0);
  return turned(new THREE.Mesh(geometry, surfaceMaterial(surface, values)), at, turn);
}

/** Stands a figure so that its lower foot touches `at`. */
function standing({ who, stance, at, turn = 0, size = 1, floating = false, wind = [-0.7, 0.25, 0.3] }) {
  const figure = new Figure(CAST[who]);
  const pose = STANCES[stance];
  turned(figure.group, at, turn, size);
  figure.pose(pose, pose, 1, 0.4);
  figure.group.updateMatrixWorld(true);
  if (!floating) {
    const feet = ['footL', 'footR'].map(joint => figure.locate(joint, new THREE.Vector3()).y);
    figure.group.position.y += at[1] - Math.min(...feet) + (CAST[who].sole ?? 0.10) * size;
    figure.group.updateMatrixWorld(true);
  }
  figure.drawScarf(1.3, vector(wind).normalize());
  return figure.group;
}

const stages = new Map();

/** The scene's objects, built once. */
function stageOf(name) {
  if (!stages.has(name)) {
    const spec = SCENES[name];
    const stage = new THREE.Scene();
    for (const item of spec.blocks ?? []) stage.add(block(item));
    for (const [prop, at, turn, size] of spec.props ?? []) stage.add(turned(finishedProp(prop), at, turn, size));
    for (const person of spec.cast ?? []) stage.add(standing(person));
    stages.set(name, stage);
  }
  return stages.get(name);
}

/** Draws one scene once. Worlds default to the scene's own. */
function show(name, asked, askedFigure) {
  const spec = SCENES[name];
  if (!spec) throw new Error(`unknown scene: ${name}`);
  const world = LOOKS[asked] ? asked : spec.world;
  const figure = LOOKS[askedFigure] ? askedFigure : LOOKS[asked] ? world : spec.figure ?? world;
  const looks = Object.fromEntries([...new Set([world, figure])].map(look => [look, LOOKS[look]]));
  const print = new PrintRenderer(renderer, { looks, effects });

  const scene = stageOf(name);
  renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)));
  renderer.setSize(innerWidth, innerHeight, false);
  const { from, to, fov, roll = 0 } = spec.camera;
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 900);
  camera.position.set(...from);
  camera.lookAt(...to);
  camera.rotateZ(roll * Math.PI / 180);
  camera.updateMatrixWorld();
  setLean(spec.lean ?? 0);
  setSurfaceTime(Number(query.get('time') ?? 2));

  const { script } = spec;
  const aim = vector(spec.focus ?? to);
  const center = aim.clone().project(camera);
  print.render(scene, camera, {
    width: canvas.width, height: canvas.height, pixel: innerHeight / DESIGN_HEIGHT * renderer.getPixelRatio(),
    step: Number(query.get('step') ?? 3), focus: camera.position.distanceTo(aim), center: { x: center.x / 2 + 0.5, y: center.y / 2 + 0.5 },
    world, figure, mood: [color(script.shade), color(script.key)], effects: spec.effects,
    drawn: (spec.drawn ?? []).map(item => ({ ...item, at: vector(item.at) })),
    script: {
      strength: script.strength ?? 0.8, key: color(script.key), shade: color(script.shade), rim: color(script.rim), rimSide: script.rimSide ?? [0, 0],
      airLow: color(script.airLow), airHigh: color(script.airHigh), reach: script.reach ?? 60, sun: vector(script.sun), sunSize: script.sunSize ?? 40,
      fill: script.fill && { from: vector(script.fill.from), color: color(script.fill.color) },
      lamps: (script.lamps ?? []).map(lamp => ({ ...lamp, at: vector(lamp.at), color: color(lamp.color) })),
    },
  });
  print.dropTargets();
}

await loadFinished(Object.values(SCENES).flatMap(({ props = [] }) => props.map(([name]) => name)));
show(query.get('scene') ?? Object.keys(SCENES)[0], query.get('world'), query.get('figure'));
window.bench = show;   // for scripts that draw many pictures
document.body.dataset.ready = '';
