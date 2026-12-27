// The courier: an original character. A smooth body grown from simple shapes, posed drawing by drawing.
import * as THREE from 'three';
import { inkMaterial } from './print.js';
import { surfaceNet } from './surface-net.js';

const RAD = Math.PI / 180;

// Joints in the rest pose (arms out, facing +z), in metres. [parent, x, y, z]
const JOINTS = {
  hips: [null, 0, 0, 0],
  spine: ['hips', 0, 0.16, 0],
  chest: ['spine', 0, 0.34, 0],
  head: ['chest', 0, 0.60, 0.01],
  armL: ['chest', 0.17, 0.49, 0], foreL: ['armL', 0.46, 0.49, 0], handL: ['foreL', 0.74, 0.49, 0],
  armR: ['chest', -0.17, 0.49, 0], foreR: ['armR', -0.46, 0.49, 0], handR: ['foreR', -0.74, 0.49, 0],
  legL: ['hips', 0.10, -0.04, 0], shinL: ['legL', 0.11, -0.52, 0.01], footL: ['shinL', 0.11, -0.98, -0.01],
  legR: ['hips', -0.10, -0.04, 0], shinR: ['legR', -0.11, -0.52, 0.01], footR: ['shinR', -0.11, -0.98, -0.01],
};
const JOINT_NAMES = Object.keys(JOINTS);

function capsule(ax, ay, az, bx, by, bz, ra, rb) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy, z - az - t * dz) - (ra + t * (rb - ra));
  };
}

function ellipsoid(cx, cy, cz, rx, ry, rz) {
  return (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const k = Math.hypot(px / rx, py / ry, pz / rz);
    const g = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return g < 1e-6 ? -Math.min(rx, ry, rz) : k * (k - 1) / g;
  };
}

function box(cx, cy, cz, hx, hy, hz, round) {
  return (x, y, z) => {
    const qx = Math.abs(x - cx) - hx + round, qy = Math.abs(y - cy) - hy + round, qz = Math.abs(z - cz) - hz + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
}

const hoodOpening = ellipsoid(0, 0.725, 0.17, 0.098, 0.122, 0.13);
const hoodShell = ellipsoid(0, 0.73, -0.015, 0.155, 0.185, 0.175);
const hoodPeak = capsule(0, 0.80, -0.08, 0, 0.74, -0.20, 0.09, 0.035);

// Every part: [joint that moves it, shape, how softly it melts into the rest]
function bodyParts() {
  const parts = [
    ['hips', ellipsoid(0, -0.03, 0, 0.165, 0.12, 0.125), 0.04],
    ['spine', capsule(0, 0.03, 0, 0, 0.24, 0, 0.165, 0.150), 0.05],
    ['chest', ellipsoid(0, 0.37, 0, 0.205, 0.18, 0.145), 0.06],
    ['chest', capsule(-0.12, 0.49, -0.01, 0.12, 0.49, -0.01, 0.085, 0.085), 0.05],
    ['chest', box(0, 0.32, -0.185, 0.125, 0.165, 0.065, 0.035), 0.008],
    ['head', (x, y, z) => Math.max(Math.min(hoodShell(x, y, z), hoodPeak(x, y, z)), -hoodOpening(x, y, z)), 0.035],
    ['head', ellipsoid(0, 0.722, 0.035, 0.098, 0.125, 0.112), 0.005],
  ];
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    parts.push(
      [`arm${side}`, capsule(s * 0.17, 0.49, 0, s * 0.45, 0.49, 0, 0.088, 0.072), 0.05],
      [`fore${side}`, capsule(s * 0.46, 0.49, 0, s * 0.665, 0.49, 0, 0.072, 0.082), 0.03],
      [`hand${side}`, ellipsoid(s * 0.79, 0.49, 0, 0.065, 0.026, 0.048), 0.02],
      [`hand${side}`, capsule(s * 0.76, 0.487, 0.035, s * 0.81, 0.48, 0.088, 0.018, 0.013), 0.012],
      [`leg${side}`, capsule(s * 0.10, -0.05, 0, s * 0.11, -0.50, 0.01, 0.108, 0.070), 0.03],
      [`shin${side}`, capsule(s * 0.11, -0.52, 0.01, s * 0.11, -0.86, -0.01, 0.070, 0.052), 0.03],
      [`foot${side}`, capsule(s * 0.11, -0.90, -0.02, s * 0.11, -0.97, -0.02, 0.062, 0.070), 0.01],
      [`foot${side}`, capsule(s * 0.11, -1.0, -0.03, s * 0.12, -1.01, 0.15, 0.066, 0.058), 0.03],
      [`foot${side}`, box(s * 0.115, -1.055, 0.055, 0.074, 0.026, 0.165, 0.022), 0.004],
    );
    for (const finger of [-0.030, -0.010, 0.010, 0.030]) parts.push(
      [`hand${side}`, capsule(s * 0.83, 0.49, finger, s * (0.915 - Math.abs(finger) * 0.6), 0.482, finger * 1.35, 0.0145, 0.011), 0.008]);
  }
  return parts;
}

function smoothMin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function bodyGeometry() {
  const parts = bodyParts();
  const distance = (x, y, z) => {
    let d = 1;
    for (const [, shape, soft] of parts) d = smoothMin(d, shape(x, y, z), soft);
    return d;
  };
  const { positions, indices } = surfaceNet(distance, [-1.0, -1.12, -0.32], [1.0, 0.98, 0.28], 0.0125);
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const e = 0.004;
  for (let i = 0; i < count; i++) {
    const [x, y, z] = positions.subarray(i * 3, i * 3 + 3);
    const gradient = new THREE.Vector3(
      distance(x + e, y, z) - distance(x - e, y, z),
      distance(x, y + e, z) - distance(x, y - e, z),
      distance(x, y, z + e) - distance(x, y, z - e)).normalize();
    gradient.toArray(normals, i * 3);

    // A point follows the joints whose parts are closest to it.
    const nearest = new Map();
    for (const [joint, shape] of parts) nearest.set(joint, Math.min(nearest.get(joint) ?? 1, shape(x, y, z)));
    const top = [...nearest].map(([joint, d]) => [JOINT_NAMES.indexOf(joint), (Math.max(d, 0) + 0.02) ** -4])
      .sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((sum, [, w]) => sum + w, 0);
    top.forEach(([joint, w], k) => { skinIndex[i * 4 + k] = joint; skinWeight[i * 4 + k] = w / total; });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

// Clothes are painted by rest position, so every seam is a crisp drawn line.
const CLOTHES = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 YELLOW = vec3(1.0, 0.70, 0.04), PINK = vec3(1.0, 0.10, 0.42), NAVY = vec3(0.10, 0.10, 0.34);
  const vec3 TEAL = vec3(0.02, 0.66, 0.68), PAPER = vec3(0.98, 0.94, 0.86), DARK = vec3(0.07, 0.04, 0.15);
  key = cameraKey();
  brushAt = vRest;
  brushSize = 0.075;
  vec3 p = vRest;
  float side = abs(p.x);
  color = YELLOW; id = 0.10;
  if (p.y < -0.09) {
    color = NAVY; id = 0.20;
    if (side > 0.165 - (-p.y) * 0.03 && p.y > -0.84) { color = PINK; id = 0.25; }
    if (p.y > -0.60 && p.y < -0.44 && p.z > 0.045) { color = vec3(0.17, 0.18, 0.52); id = 0.28; }
    if (p.y < -0.86) { color = PAPER; id = 0.30; }
    if (p.y < -0.93 && p.z < 0.02 && p.y > -1.03) { color = TEAL; id = 0.33; }
    if (p.y < -0.93 && p.z > 0.145) { color = TEAL; id = 0.34; }
    if (p.y < -1.035) { color = PINK; id = 0.36; }
  } else if (p.y < -0.045 && side < 0.3) {
    color = DARK; id = 0.40;
  } else if (side > 0.72) {
    color = PINK; id = 0.45;
  } else if (side > 0.665) {
    color = DARK; id = 0.50;
  } else if (side > 0.30 && side < 0.37) {
    color = PAPER; id = 0.55;
  } else if (side < 0.3 && p.y < 0.56) {
    if (p.y > 0.30 && p.y < 0.36) { color = PAPER; id = 0.56; }
    if (p.z > 0.0 && side < 0.007 && p.y < 0.5) { color = DARK; id = 0.58; }
  }
  if (p.z < -0.128 && p.y > 0.13 && p.y < 0.52 && side < 0.14) {
    color = TEAL; id = 0.60;
    if (p.y > 0.36) { color = vec3(0.01, 0.42, 0.52); id = 0.63; }
    if (abs(p.y - 0.36) < 0.03 && side < 0.03) { color = YELLOW; id = 0.66; }
  }
  // Inside the hood: a dark mask with one bright slanted visor.
  float opening = length((p - vec3(0.0, 0.725, 0.17)) / vec3(0.106, 0.130, 0.140));
  if (opening < 1.0 && p.y > 0.58) {
    color = DARK; id = 0.80;
    float brow = p.y - 0.745 - side * 0.26;
    if (abs(brow) < 0.030 - side * 0.08 && p.z > 0.05) { color = vec3(0.25, 1.0, 0.95); glow = 1.0; id = 0.90; }
  }
  // Neon from the street: a cyan edge on one side, a pink one on the other.
  vec3 toEye = normalize(cameraPosition - vWorld);
  float rim = 1.0 - max(dot(n, toEye), 0.0);
  // It is made of dots that sit on the clothes, and closes to a solid edge.
  vec3 facing = abs(n);
  vec2 cloth = facing.x > facing.y && facing.x > facing.z ? p.yz : facing.y > facing.z ? p.xz : p.xy;
  float dotted = 0.62 - length(fract(cloth / 0.013) - 0.5);
  float cool = smoothstep(0.42, 0.72, rim) * smoothstep(0.1, 0.5, -n.x);
  float warm = smoothstep(0.48, 0.78, rim) * smoothstep(0.2, 0.6, -n.y);
  if (glow < 0.5 && dotted > 0.62 - cool * 0.75) { color = vec3(0.10, 0.85, 1.0); glow = 1.0; }
  else if (glow < 0.5 && dotted > 0.62 - warm * 0.75) { color = vec3(1.0, 0.16, 0.55); glow = 1.0; }
}`;

const SCARF = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  brushAt = vRest;
  brushSize = 0.09;
  bool stripe = fract(vRest.x * 5.0) > 0.78;
  color = stripe ? vec3(0.98, 0.94, 0.86) : vec3(1.0, 0.08, 0.36);
  id = stripe ? 0.97 : 0.94;
}`;

// Poses in degrees per joint [x, y, z]. `root` turns the whole body.
export const POSES = {
  spread: {
    root: [62, 0, 8], spine: [-14, 0, 0], chest: [-14, 6, 0], head: [-34, 8, 0],
    armL: [0, 18, 22], foreL: [0, -28, 18], armR: [0, -10, -30], foreR: [0, 34, -8],
    legL: [22, 0, 24], shinL: [52, 0, 0], footL: [38, 0, 0], legR: [-34, 0, -20], shinR: [78, 0, 0], footR: [28, 0, 0],
  },
  dive: {
    root: [142, 18, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], head: [-40, -10, 0],
    armL: [0, 38, -58], foreL: [0, -14, 0], armR: [0, -38, 58], foreR: [0, 14, 0],
    legL: [10, 0, 5], shinL: [14, 0, 0], footL: [52, 0, 0], legR: [-22, 0, -5], shinR: [64, 0, 0], footR: [48, 0, 0],
  },
  tuck: {
    root: [18, -34, -16], spine: [24, 0, 0], chest: [16, 0, 0], head: [-26, 24, 0],
    armL: [0, -52, -34], foreL: [0, -62, 0], armR: [0, -22, -46], foreR: [0, 30, 0],
    legL: [-112, 0, 10], shinL: [112, 0, 0], footL: [18, 0, 0], legR: [-52, 0, -18], shinR: [104, 0, 0], footR: [34, 0, 0],
  },
  reach: {
    root: [34, 26, 12], spine: [-6, 12, 0], chest: [-8, 20, 0], head: [-26, -14, 0],
    armL: [0, -74, 14], foreL: [0, -10, 0], handL: [0, 0, 24], armR: [0, -44, 8], foreR: [0, 74, 0],
    legL: [34, 0, 8], shinL: [70, 0, 0], footL: [40, 0, 0], legR: [-78, 0, -10], shinR: [92, 0, 0], footR: [20, 0, 0],
  },
};

// Echoes are flat cut-outs of the body in one ink.
const ECHO = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  n = normalize(cameraPosition - vWorld);   // no folds, so only the outline is drawn
  color = uColor;
  glow = 1.0;
  id = 0.5;
}`;
const ECHO_COLORS = [new THREE.Color(1.0, 0.10, 0.42), new THREE.Color(0.05, 0.80, 0.95)];

const SCARF_POINTS = 16;
const SCARF_LENGTH = 1.5;

// One body: a skeleton of its own around the shared mesh.
class Body {
  constructor(geometry, material) {
    this.joints = {};
    for (const [name, [parent, x, y, z]] of Object.entries(JOINTS)) {
      const joint = this.joints[name] = new THREE.Bone();
      const from = parent ? JOINTS[parent].slice(1) : [0, 0, 0];
      joint.position.set(x - from[0], y - from[1], z - from[2]);
      if (parent) this.joints[parent].add(joint);
    }
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.add(this.joints.hips);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(JOINT_NAMES.map(name => this.joints[name])));
    this.mesh.frustumCulled = false;
  }

  pose(from, to, amount, sway) {
    const a = new THREE.Quaternion(), b = new THREE.Quaternion(), euler = new THREE.Euler();
    const turn = (out, angles = [0, 0, 0]) => out.setFromEuler(euler.set(angles[0] * RAD, angles[1] * RAD, angles[2] * RAD));
    for (const name of ['root', ...JOINT_NAMES.slice(1)]) {
      const target = name === 'root' ? this.joints.hips : this.joints[name];
      turn(a, from[name]);
      turn(b, to[name]);
      target.quaternion.slerpQuaternions(a, b, amount);
      const swing = /^(arm|leg|shin)/.test(name) ? 6 : 2;
      const phase = sway + JOINT_NAMES.indexOf(name) * 1.7;
      target.quaternion.multiply(turn(a, [Math.sin(phase) * swing, 0, Math.cos(phase * 0.8) * swing * 0.6]));
    }
    this.mesh.updateMatrixWorld(true);
  }
}

export class Figure {
  constructor() {
    this.group = new THREE.Group();
    const geometry = bodyGeometry();
    this.body = new Body(geometry, inkMaterial(CLOTHES));
    this.joints = this.body.joints;
    this.echoes = ECHO_COLORS.map(color => new Body(geometry, inkMaterial(ECHO, { uColor: { value: color } })));
    // Echoes go over the city and under the body, whatever is nearer.
    this.body.mesh.renderOrder = 2;
    for (const { mesh } of this.echoes) {
      mesh.renderOrder = 1;
      mesh.material.depthWrite = false;
    }
    this.group.add(this.body.mesh, ...this.echoes.map(echo => echo.mesh));
    this.#makeScarf();
  }

  /**
   * Moves the body part of the way (0..1) from one pose to another. `sway` is a phase that keeps limbs alive.
   * `echoes` lists earlier amounts of the same move: sharp repeats left behind, where a camera would show blur.
   */
  pose(from, to, amount, sway, echoes = []) {
    this.body.pose(from, to, amount, sway);
    this.echoes.forEach((echo, i) => {
      echo.mesh.visible = i < echoes.length;
      if (!echo.mesh.visible) return;
      echo.mesh.position.y = 0.16 * (i + 1);
      echo.pose(from, to, echoes[i], sway);
    });
  }

  /** World position of a joint, for aiming a camera. */
  locate(joint, out) {
    return this.joints[joint].getWorldPosition(out);
  }

  /** Lays the scarf along the wind. It is a formula of time, so any moment can be drawn on its own. */
  drawScarf(time) {
    const neck = this.joints.head.localToWorld(new THREE.Vector3(0, -0.04, -0.09));
    const back = new THREE.Vector3(0, 0, -1).transformDirection(this.joints.chest.matrixWorld);
    const position = this.scarf.geometry.attributes.position;
    const normal = this.scarf.geometry.attributes.normal;
    const point = i => {
      const t = i / (SCARF_POINTS - 1);
      const wave = t * 9 - time * 9;
      const lift = t * SCARF_LENGTH;
      const pull = 0.28 * (1 - Math.exp(-5 * t));
      return new THREE.Vector3(
        neck.x + back.x * pull + Math.sin(wave) * 0.16 * t - 0.35 * t * t,
        neck.y + back.y * pull + lift * 0.9,
        neck.z + back.z * pull + Math.cos(wave * 0.8) * 0.13 * t);
    };
    for (let i = 0; i < SCARF_POINTS; i++) {
      const t = i / (SCARF_POINTS - 1);
      const center = point(i);
      const along = point(i + 0.5).sub(point(i - 0.5)).normalize();
      const twist = t * 2.2 + Math.sin(time * 5 - t * 5) * 0.5;
      const across = new THREE.Vector3(Math.cos(twist), 0, Math.sin(twist));
      const face = new THREE.Vector3().crossVectors(across, along).normalize();
      const half = 0.055 + 0.055 * t;
      for (const [k, s] of [[0, -1], [1, 1]]) {
        position.setXYZ(i * 2 + k, center.x + across.x * half * s, center.y + across.y * half * s, center.z + across.z * half * s);
        normal.setXYZ(i * 2 + k, face.x, face.y, face.z);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  #makeScarf() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SCARF_POINTS * 6), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(SCARF_POINTS * 6), 3));
    // The ribbon has no rest pose, so its own length coordinate stands in for vRest.
    const rest = new Float32Array(SCARF_POINTS * 6);
    const indices = [];
    for (let i = 0; i < SCARF_POINTS; i++) {
      rest[i * 6] = rest[i * 6 + 3] = i / (SCARF_POINTS - 1) * SCARF_LENGTH;
      if (i) indices.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    geometry.setAttribute('rest', new THREE.BufferAttribute(rest, 3));
    geometry.setIndex(indices);
    const material = inkMaterial(SCARF, {}, THREE.DoubleSide);
    material.vertexShader = material.vertexShader
      .replace('void main() {', 'in vec3 rest;\nvoid main() {')
      .replace('vRest = position', 'vRest = rest');
    this.scarf = new THREE.Mesh(geometry, material);
    this.scarf.frustumCulled = false;
    this.group.add(this.scarf);
  }
}
