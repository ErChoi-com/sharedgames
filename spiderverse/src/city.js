// A neon street canyon that falls upward forever: the walls stay, their windows and ledges move.
import * as THREE from 'three';
import { inkMaterial } from './print.js';
import { commonShader } from './shaders/common.js';
import { PATTERN_LOOP, ink } from './shaders/surfaces-base.js';
import { setSurfaceTime, surfaceMaterial } from './shaders/surfaces.js';

export const STREET = -95;
const TOP = 150;
const LOOP = 160;           // ledges and signs repeat after this many metres
const SIGN_WIDTH = 3.2, SIGN_DEPTH = 0.7;

const HAZE = /* glsl */`
vec3 haze(vec3 color, inout float glow) {
  // Distance turns to flat colour: hot pink near the street, violet above.
  float low = falling(-90.0, 20.0, vWorld.y);
  vec3 air = mix(vec3(0.20, 0.08, 0.52), vec3(1.0, 0.13, 0.50), low * low);
  float d = smoothstep(25.0, 210.0, vDepth);
  float amount = floor(d * 7.0) / 7.0 * 0.85;
  glow = max(glow, amount * 0.9);
  return mix(color, air, amount);
}`;
// Painted shops are loud, so they sink halfway into the light of the street.
const SHED_FINISH = `${HAZE}
void finish(inout vec3 color, inout float glow, inout float id) { color = haze(mix(color, vec3(0.42, 0.08, 0.44), 0.45), glow); }`;
const HAZE_FINISH = `${HAZE}
void finish(inout vec3 color, inout float glow, inout float id) { color = haze(color, glow); }`;

// inkMaterial has its own hash(); see surfaces.js.
const OWN = `#define hash commonHash\n${commonShader}\n#undef hash\n${HAZE}`;

const LEDGES = /* glsl */`${OWN}
void surface(inout vec3 color, inout float glow, inout float id) {
  color = vec3(0.36, 0.16, 0.66);
  id = 0.55;
  color = haze(color, glow);
}`;

const SIGNS = /* glsl */`${OWN}
void surface(inout vec3 color, inout float glow, inout float id) {
  // Every sign keeps its place on the street, so the place is its number. cityPlan() puts signs on half metres.
  vec2 middle = vWorld.xz - vRest.xz * vec2(${SIGN_WIDTH.toFixed(1)}, ${SIGN_DEPTH.toFixed(1)});
  float which = floor(hash(floor(middle * 2.0 + 0.5)) * 4.0);
  vec3 lamp = which < 1.0 ? vec3(1.0, 0.08, 0.40) : which < 2.0 ? vec3(0.0, 0.86, 0.95) : which < 3.0 ? vec3(1.0, 0.82, 0.05) : vec3(0.98, 0.42, 0.08);
  // Bars and blocks stand in for lettering.
  vec2 p = vec2(abs(n.x) > 0.5 ? vRest.z : vRest.x, vRest.y) + 0.5;
  bool frame = p.x < 0.10 || p.x > 0.90 || p.y < 0.03 || p.y > 0.97;
  vec2 g = vec2(p.x * 3.0, p.y * 9.0), w = fwidth(g);
  bool mark = hash(floor(g * 2.0) + which * 9.0) > 0.45 && fract(g.y) > 0.2 && p.x > 0.2 && p.x < 0.8;
  float detail = falling(0.10, 0.28, max(w.x, w.y));
  color = frame || mark ? mix(lamp, vec3(1.0, 0.95, 0.85), detail) : lamp;
  id = (frame || mark) && detail > 0.5 ? 0.75 : 0.70;
  glow = 1.0;
  color = haze(color, glow);
}`;

const TRAFFIC = /* glsl */`
void finish(inout vec3 color, inout float glow, inout float id) {
  // Two streams of light, white-yellow coming and red going.
  float lane = floor(vWorld.x / 3.4);
  float way = vWorld.x > 0.0 ? 1.0 : -1.0;
  float z = vWorld.z / 7.0 + way * uTime * 2.4 + hash(vec2(lane, 1.0)) * 9.0;
  vec2 f = vec2(fract(vWorld.x / 3.4), fract(z)) - 0.5;
  if (abs(vWorld.x) > 13.6) color = vec3(0.95, 0.22, 0.52);
  else if (hash(vec2(lane, floor(z))) > 0.35 && length(f * vec2(1.0, 1.6)) < 0.40)
    color = way > 0.0 ? vec3(1.0, 0.86, 0.35) : vec3(1.0, 0.12, 0.30);
  glow = 1.0;
  id = 0.05;
}`;

// Night colours for the walls. Little contrast inside a wall: the figure in front has to stand out.
const TOWERS = {
  brick: { uBays: 3.2, uOpening: 0.62, uBrick: ink(0.32, 0.07, 0.42), uMortar: ink(0.38, 0.14, 0.50), uPlaster: ink(0.34, 0.14, 0.52), uCover: 0.12 },
  concrete: { uBays: 4.0, uOpening: 0.60, uConcrete: ink(0.20, 0.11, 0.46), uStain: ink(0.13, 0.06, 0.34), uCracks: 0.3 },
  stone: { uBays: 2.8, uOpening: 0.52, uStone: ink(0.11, 0.17, 0.48), uJoint: ink(0.07, 0.08, 0.32), uMoss: ink(0.08, 0.25, 0.48), uAge: 0.3 },
  glass: { uSkyLight: ink(0.24, 0.30, 0.66), uFrame: ink(0.09, 0.06, 0.28) },
};
const NIGHT = {
  uLit: 0.50, uPane: ink(0.07, 0.07, 0.26), uId: 0.2,
  uLampA: ink(1.0, 0.76, 0.22), uLampB: ink(1.0, 0.24, 0.52), uLampC: ink(0.15, 0.92, 1.0),
};
const TOWER_KINDS = Object.keys(TOWERS);
const SHED_KINDS = ['graffiti', 'posters'];

// Repeatable random numbers, so the city is the same on every visit.
function randomizer(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const onHalfMetres = x => Math.round(x * 2) / 2;

/** Where everything stands: boxes { at: middle, size } in metres. Towers and sheds also have the `kind` of their walls. */
export function cityPlan() {
  const random = randomizer(11);
  const towers = [], sheds = [], ledges = [], signs = [];
  const tower = (x, z, top, depth, width) => {
    towers.push({ at: [x, (top + STREET) / 2, z], size: [depth, top - STREET, width], kind: TOWER_KINDS[(towers.length * 7 + (towers.length >> 2)) % TOWER_KINDS.length] });
  };
  for (let z = -196; z <= 196; z += 28) for (const side of [-1, 1]) for (const row of [0, 1]) {
    const setback = random() * 5;
    const face = 17 + setback + row * 30;
    const depth = 26, width = 22 + random() * 4;
    tower(side * (face + depth / 2), z, TOP * (0.45 + random() * 0.55), depth, width);
    if (row) continue;
    for (let i = 0; i < 5; i++) ledges.push({
      at: [side * (face - 0.3), random() * LOOP, z], size: [1.8, 0.7 + random(), width + 0.8] });
    for (let i = 0; i < 3; i++) signs.push({
      at: [onHalfMetres(side * (face - 1.7)), random() * LOOP, onHalfMetres(z + (random() - 0.5) * width * 0.8)], size: [SIGN_WIDTH, 8 + random() * 9, SIGN_DEPTH] });
    // Low shops at the foot of the towers, painted and pasted over. They stand still while the walls run.
    const height = 9 + sheds.length % 3 * 2;
    sheds.push({ at: [side * (face - 1), STREET + height / 2, z], size: [4, height, width - 2], kind: SHED_KINDS[sheds.length % 2] });
  }
  // The canyon ends in towers, so the street never runs into bare sky.
  for (const z of [-235, 235]) for (let x = -45; x <= 45; x += 30) tower(x, z, 40 + random() * 80, 24, 24);
  return { towers, sheds, ledges, signs };
}

export class City {
  constructor() {
    this.group = new THREE.Group();
    this.rise = { value: 0 };
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const { towers, sheds, ledges, signs } = cityPlan();
    const fixed = { uWorld: 1, uFollow: 0 };

    for (const kind of TOWER_KINDS) {
      const material = surfaceMaterial(kind, { ...fixed, uRise: this.rise, ...NIGHT, ...TOWERS[kind] }, { finish: HAZE_FINISH });
      this.group.add(this.#boxes(cube, material, towers.filter(tower => tower.kind === kind)));
    }
    for (const kind of SHED_KINDS) {
      const material = surfaceMaterial(kind, { ...fixed, uScale: 4, uId: 0.3 }, { finish: SHED_FINISH });
      this.group.add(this.#boxes(cube, material, sheds.filter(shed => shed.kind === kind)));
    }
    this.ledges = ledges;
    this.signs = signs;
    this.ledgeMesh = this.#boxes(cube, inkMaterial(LEDGES), ledges);
    this.signMesh = this.#boxes(cube, inkMaterial(SIGNS), signs);
    this.group.add(this.ledgeMesh, this.signMesh);

    const road = ink(0.55, 0.06, 0.46);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), surfaceMaterial('wetStreet', {
      ...fixed, uScale: 6, uRain: 0, uWet: 0.4, uRoad: road, uPaintInk: road, uMirror: ink(0.42, 0.04, 0.48), uLampA: ink(0.95, 0.16, 0.50), uLampB: ink(0.62, 0.14, 0.66), uLampC: ink(0.98, 0.36, 0.42),
    }, { finish: TRAFFIC }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = STREET;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), surfaceMaterial('sky', {
      ...fixed, uId: 0.01, uCover: 0.42, uLow: ink(1.0, 0.22, 0.48), uMiddle: ink(0.58, 0.13, 0.47), uHigh: ink(0.16, 0.05, 0.46), uCloud: ink(0.80, 0.24, 0.56), uCloudShade: ink(0.34, 0.09, 0.50),
    }, { side: THREE.BackSide }));
    this.group.add(ground, sky);
  }

  /** `fallen` is how many metres the figure has dropped. */
  update(time, fallen) {
    setSurfaceTime(time);
    this.rise.value = fallen % PATTERN_LOOP;
    this.#place(this.ledgeMesh, this.ledges, fallen);
    this.#place(this.signMesh, this.signs, fallen);
  }

  #boxes(geometry, material, boxes) {
    const mesh = new THREE.InstancedMesh(geometry, material, boxes.length);
    mesh.frustumCulled = false;
    this.#place(mesh, boxes, null);
    return mesh;
  }

  // With `fallen`, boxes ride upward and re-enter at the bottom.
  #place(mesh, boxes, fallen) {
    const matrix = new THREE.Matrix4();
    boxes.forEach(({ at: [x, y, z], size }, i) => {
      const height = fallen === null ? y : STREET + (y + fallen) % LOOP;
      matrix.makeScale(...size).setPosition(x, height, z);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}
