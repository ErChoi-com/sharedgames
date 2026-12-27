// A neon street canyon that falls upward forever: the walls stay, their windows and ledges move.
import * as THREE from 'three';
import { inkMaterial } from './print.js';

const FLOOR = 4;            // metres between storeys
const STREET = -95;
const TOP = 150;
const LOOP = 160;           // ledges and signs repeat after this many metres
const HAZE = /* glsl */`
vec3 haze(vec3 color, inout float glow) {
  // Distance turns to flat colour: hot pink near the street, violet above.
  float low = smoothstep(20.0, -90.0, vWorld.y);
  vec3 air = mix(vec3(0.20, 0.08, 0.52), vec3(1.0, 0.13, 0.50), low * low);
  float d = smoothstep(25.0, 210.0, vDepth);
  float amount = floor(d * 7.0) / 7.0 * 0.85;
  glow = max(glow, amount * 0.9);
  return mix(color, air, amount);
}`;

// 1 where a pattern is big enough on the page to draw, 0 where it would turn into noise.
const DETAIL = /* glsl */`
float detailOf(vec2 grid) {
  vec2 w = fwidth(grid);
  return 1.0 - smoothstep(0.10, 0.28, max(w.x, w.y));
}`;

const WALLS = /* glsl */`${HAZE}${DETAIL}
void surface(inout vec3 color, inout float glow, inout float id) {
  brushAt = vWorld - vec3(0.0, uFall, 0.0);
  brushSize = 3.0;
  bool sideways = abs(n.x) > 0.5;
  float across = sideways ? vWorld.z : vWorld.x;
  float block = floor((vWorld.x + 400.0) / 30.0) + 17.0 * floor((vWorld.z + 400.0) / 28.0);
  float pick = hash(vec2(block, 3.0));
  color = pick < 0.34 ? vec3(0.17, 0.09, 0.42) : pick < 0.67 ? vec3(0.32, 0.07, 0.42) : vec3(0.08, 0.14, 0.42);
  id = 0.2 + pick * 0.1;
  if (abs(n.y) < 0.5) {
    vec2 grid = vec2(across / 3.2, (vWorld.y - uFall) / ${FLOOR.toFixed(1)});
    vec2 cell = floor(grid), f = fract(grid);
    float detail = detailOf(grid);
    vec3 plain = mix(color, vec3(0.85, 0.32, 0.55), 0.22);
    // Whole floors tend to be lit or dark together.
    float r = hash(cell + block * 7.0) * 0.6 + hash(vec2(cell.y, block)) * 0.4;
    bool window = f.x > 0.2 && f.x < 0.8 && f.y > 0.22 && f.y < 0.8;
    if (window) {
      id += detail > 0.5 ? 0.12 : 0.0;
      color *= 0.45;
      if (r > 0.60) {
        color = r > 0.84 ? vec3(0.15, 0.92, 1.0) : r > 0.72 ? vec3(1.0, 0.24, 0.52) : vec3(1.0, 0.76, 0.22);
        glow = 1.0;
        // Blinds and people: part of the pane stays dark.
        if (f.y > 0.22 + 0.58 * (0.4 + 0.9 * hash(cell + 5.0))) color *= 0.55;
      }
    }
    color = mix(plain, color, detail);
  }
  color = haze(color, glow);
}`;

const LEDGES = /* glsl */`${HAZE}
void surface(inout vec3 color, inout float glow, inout float id) {
  color = vec3(0.36, 0.16, 0.66);
  id = 0.55;
  color = haze(color, glow);
}`;

const SIGNS = /* glsl */`${HAZE}${DETAIL}
void surface(inout vec3 color, inout float glow, inout float id) {
  float which = floor(hash(vec2(vSign, 2.0)) * 4.0);
  vec3 ink = which < 1.0 ? vec3(1.0, 0.08, 0.40) : which < 2.0 ? vec3(0.0, 0.86, 0.95) : which < 3.0 ? vec3(1.0, 0.82, 0.05) : vec3(0.98, 0.42, 0.08);
  // Bars and blocks stand in for lettering.
  vec2 p = vec2(abs(n.x) > 0.5 ? vRest.z : vRest.x, vRest.y) + 0.5;
  bool frame = p.x < 0.10 || p.x > 0.90 || p.y < 0.03 || p.y > 0.97;
  vec2 g = vec2(p.x * 3.0, p.y * 9.0);
  bool mark = hash(floor(g * 2.0) + which * 9.0) > 0.45 && fract(g.y) > 0.2 && p.x > 0.2 && p.x < 0.8;
  float detail = detailOf(g);
  color = frame || mark ? mix(ink, vec3(1.0, 0.95, 0.85), detail) : ink;
  id = (frame || mark) && detail > 0.5 ? 0.75 : 0.70;
  glow = 1.0;
  color = haze(color, glow);
}`;

const GROUND = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  // Traffic: two streams of light, white-yellow coming and red going.
  color = vec3(0.55, 0.06, 0.46);
  float lane = floor(vWorld.x / 3.4);
  float way = vWorld.x > 0.0 ? 1.0 : -1.0;
  float z = vWorld.z / 7.0 + way * uTime * 2.4 + hash(vec2(lane, 1.0)) * 9.0;
  vec2 f = vec2(fract(vWorld.x / 3.4), fract(z)) - 0.5;
  if (abs(vWorld.x) < 13.6 && hash(vec2(lane, floor(z))) > 0.35 && length(f * vec2(1.0, 1.6)) < 0.40)
    color = way > 0.0 ? vec3(1.0, 0.86, 0.35) : vec3(1.0, 0.12, 0.30);
  else if (abs(vWorld.x) > 13.6) color = vec3(0.95, 0.22, 0.52);
  glow = 1.0;
  id = 0.05;
}`;

const SKY = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  float h = normalize(vWorld - cameraPosition).y;
  float band = floor(clamp(h * 1.6 + 0.35, 0.0, 1.0) * 9.0) / 9.0;
  color = mix(vec3(1.0, 0.22, 0.48), vec3(0.16, 0.05, 0.46), band);
  glow = 1.0;
  id = 0.01;
}`;

// Repeatable random numbers, so the city is the same on every visit.
function randomizer(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export class City {
  constructor() {
    this.group = new THREE.Group();
    this.fall = { value: 0 };
    this.time = { value: 0 };
    const random = randomizer(11);
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const shared = { uFall: this.fall };

    const walls = [];
    this.ledges = [];
    this.signs = [];
    for (let z = -196; z <= 196; z += 28) for (const side of [-1, 1]) for (const row of [0, 1]) {
      const setback = random() * 5;
      const face = 17 + setback + row * 30;
      const depth = 26, width = 22 + random() * 4;
      const top = TOP * (0.45 + random() * 0.55);
      walls.push({ at: [side * (face + depth / 2), (top + STREET) / 2, z], size: [depth, top - STREET, width] });
      if (row) continue;
      for (let i = 0; i < 5; i++) this.ledges.push({
        at: [side * (face - 0.3), random() * LOOP, z], size: [1.8, 0.7 + random(), width + 0.8] });
      for (let i = 0; i < 3; i++) this.signs.push({
        at: [side * (face - 1.7), random() * LOOP, z + (random() - 0.5) * width * 0.8], size: [3.2, 8 + random() * 9, 0.7] });
    }
    // The canyon ends in towers, so the street never runs into bare sky.
    for (const z of [-235, 235]) for (let x = -45; x <= 45; x += 30)
      walls.push({ at: [x, (STREET + 40 + random() * 80) / 2, z], size: [24, 40 + random() * 80 - STREET, 24] });

    this.group.add(this.#boxes(cube, inkMaterial(WALLS, shared), walls));
    this.ledgeMesh = this.#boxes(cube, inkMaterial(LEDGES), this.ledges);
    const signMaterial = inkMaterial(SIGNS);
    signMaterial.vertexShader = signMaterial.vertexShader
      .replace('void main() {', 'flat out float vSign;\nvoid main() {\n  vSign = float(gl_InstanceID);');
    signMaterial.fragmentShader = signMaterial.fragmentShader.replace('in vec3 vRest;', 'in vec3 vRest;\nflat in float vSign;');
    this.signMesh = this.#boxes(cube, signMaterial, this.signs);
    this.group.add(this.ledgeMesh, this.signMesh);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), inkMaterial(GROUND, { uTime: this.time }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = STREET;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), inkMaterial(SKY, {}, THREE.BackSide));
    this.group.add(ground, sky);
  }

  /** `fallen` is how many metres the figure has dropped. */
  update(time, fallen) {
    this.time.value = time;
    this.fall.value = fallen % (FLOOR * 1000);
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
