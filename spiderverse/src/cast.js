// The cast: original characters, as data. figure.js turns one into a body that can take any pose.
//
// A character has:
//   name, about   who it is
//   joints        rest position of the 16 shared joints: arms out, facing +z, in metres. [parent, x, y, z]
//   parts         the body: [joint that moves it, distance function, how softly it melts into the parts before it]
//   box           [min, max] corners of a space that holds all parts in the rest pose
//   clothes       GLSL for inkMaterial, painted by rest position, so every seam is a crisp drawn line
//   ribbons       optional cloth or hair that flies in the wind; see `ribbon`

// ---- Skeleton and shapes ----

function skeleton({ torso = 1, shoulders = 0.17, arms = 1, stance = 0.10, legs = 1 } = {}) {
  const shoulderY = 0.49 * torso, kneeY = -0.04 - 0.48 * legs, ankleY = -0.04 - 0.94 * legs;
  const joints = {
    hips: [null, 0, 0, 0],
    spine: ['hips', 0, 0.16 * torso, 0],
    chest: ['spine', 0, 0.34 * torso, 0],
    head: ['chest', 0, 0.60 * torso, 0.01],
  };
  for (const [side, s] of SIDES) Object.assign(joints, {
    [`arm${side}`]: ['chest', s * shoulders, shoulderY, 0],
    [`fore${side}`]: [`arm${side}`, s * (shoulders + 0.29 * arms), shoulderY, 0],
    [`hand${side}`]: [`fore${side}`, s * (shoulders + 0.57 * arms), shoulderY, 0],
  });
  for (const [side, s] of SIDES) Object.assign(joints, {
    [`leg${side}`]: ['hips', s * stance, -0.04, 0],
    [`shin${side}`]: [`leg${side}`, s * (stance + 0.01), kneeY, 0.01],
    [`foot${side}`]: [`shin${side}`, s * (stance + 0.01), ankleY, -0.01],
  });
  return joints;
}
const SIDES = [['L', 1], ['R', -1]];
const bothSides = build => SIDES.flatMap(([side, s]) => build(side, s));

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

// A round bar with flat ends, as wide as you like at either end: rod, disc, cone, wheel.
function frustum(ax, ay, az, bx, by, bz, ra, rb, round = 0.01) {
  const length = Math.hypot(bx - ax, by - ay, bz - az);
  const ux = (bx - ax) / length, uy = (by - ay) / length, uz = (bz - az) / length;
  const slope = length / Math.hypot(length, rb - ra);
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const along = px * ux + py * uy + pz * uz;
    const t = Math.min(1, Math.max(0, along / length));
    const out = (Math.sqrt(Math.max(0, px * px + py * py + pz * pz - along * along)) - ra - t * (rb - ra)) * slope + round;
    const past = Math.abs(along - length / 2) - length / 2 + round;
    return Math.min(Math.max(out, past), 0) + Math.hypot(Math.max(out, 0), Math.max(past, 0)) - round;
  };
}

// An upright block whose half width and half depth change from bottom to top: folded paper.
function prism(cx, cz, bottomY, topY, [bottomX, bottomZ], [topX, topZ], round = 0.004) {
  const height = topY - bottomY;
  const slopeX = height / Math.hypot(height, topX - bottomX), slopeZ = height / Math.hypot(height, topZ - bottomZ);
  return (x, y, z) => {
    const t = (y - bottomY) / height;
    const qx = (Math.abs(x - cx) - bottomX - t * (topX - bottomX)) * slopeX + round;
    const qz = (Math.abs(z - cz) - bottomZ - t * (topZ - bottomZ)) * slopeZ + round;
    const qy = Math.abs(y - (bottomY + topY) / 2) - height / 2 + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
}

const flatten = (shape, amount) => (x, y, z) => shape(x, y, z / amount) * Math.min(1, amount);
const hollow = (shape, hole) => (x, y, z) => Math.max(shape(x, y, z), -hole(x, y, z));
// The same shape lying along an arm: its bottom at the shoulder end, its top at the hand end.
const sideways = (shape, s, shoulderY) => (x, y, z) => shape(y - shoulderY, s * x, z);

// ---- Limbs. Each list gives the thickness at the near and the far end. ----

const arms = (j, upper, fore) => bothSides((side, s) => {
  const [, shoulder, y] = j.armL, elbow = j.foreL[1], wrist = j.handL[1];
  return [
    [`arm${side}`, capsule(s * shoulder, y, 0, s * (elbow - 0.01), y, 0, ...upper), 0.05],
    [`fore${side}`, capsule(s * elbow, y, 0, s * (wrist - 0.075), y, 0, ...fore), 0.03],
  ];
});

const hands = (j, size = 1) => bothSides((side, s) => {
  const [, wrist, y] = j.handL;
  const at = reach => s * (wrist - 0.02 + reach * size);
  return [
    [`hand${side}`, ellipsoid(at(0.07), y, 0, 0.065 * size, 0.026 * size, 0.048 * size), 0.02],
    [`hand${side}`, capsule(at(0.04), y - 0.003, 0.035 * size, at(0.09), y - 0.01, 0.088 * size, 0.018 * size, 0.013 * size), 0.012],
    ...[-0.030, -0.010, 0.010, 0.030].map(finger => [`hand${side}`,
      capsule(at(0.11), y, finger * size, at(0.195 - Math.abs(finger) * 0.6), y - 0.008, finger * 1.35 * size, 0.0145 * size, 0.011 * size), 0.008]),
  ];
});

const legs = (j, thigh, shin) => bothSides((side, s) => {
  const [, hip, hipY] = j.legL, [, knee, kneeY] = j.shinL, [, , ankleY] = j.footL;
  return [
    [`leg${side}`, capsule(s * hip, hipY - 0.01, 0, s * knee, kneeY + 0.02, 0.01, ...thigh), 0.03],
    [`shin${side}`, capsule(s * knee, kneeY, 0.01, s * knee, ankleY + 0.12, -0.01, ...shin), 0.03],
  ];
});

const shoes = (j, wide = 1) => bothSides((side, s) => {
  const [, x, y] = j.footL;
  return [
    [`foot${side}`, capsule(s * x, y + 0.08, -0.02, s * x, y + 0.01, -0.02, 0.062 * wide, 0.070 * wide), 0.01],
    [`foot${side}`, capsule(s * x, y - 0.02, -0.03, s * (x + 0.01), y - 0.03, 0.15 * wide, 0.066 * wide, 0.058 * wide), 0.03],
    [`foot${side}`, box(s * (x + 0.005), y - 0.075, 0.055 * wide, 0.074 * wide, 0.026, 0.165 * wide, 0.022), 0.004],
  ];
});

/**
 * A ribbon: a band or (with more `sides`) a tube that starts at a joint, swings clear of the body and then follows the wind.
 * at: start, in the joint's space. away: which way it leaves the body, in the space of joint `awayOf`, and `pull` how far.
 * width/depth: half size at the start and at the end. belly: extra thickness in the middle. drift: sideways bend. wave: how far it swings. phase: sets it apart from its twin.
 * turns: how much it twists. follow: it starts square to the body instead of to the world, as a coat tail does.
 * surface: GLSL for inkMaterial; vRest.x is the length along it, vRest.y runs across, -1 to 1.
 */
const ribbon = options => ({
  at: [0, 0, 0], away: [0, 0, -1], awayOf: 'chest', pull: 0.28, length: 1.5, width: [0.055, 0.11], depth: [0, 0], sides: 2,
  belly: 0, drift: -0.35, wave: 1, phase: 0, turns: 2.2, follow: false, ...options,
});

// ---- Paint shared by all clothes ----

const PAINT = /* glsl */`
void prepare(float daubSize) {
  key = cameraKey();
  brushAt = vRest;
  brushSize = daubSize;
}
// Neon from the street: a cyan edge on one side, a pink one on the other.
// It is made of dots that sit on the clothes, and closes to a solid edge.
void neonRim(inout vec3 color, inout float glow) {
  float rim = 1.0 - max(dot(n, normalize(cameraPosition - vWorld)), 0.0);
  vec3 facing = abs(vRestNormal);
  vec2 cloth = facing.x > facing.y && facing.x > facing.z ? vRest.yz : facing.y > facing.z ? vRest.xz : vRest.xy;
  float dotted = 0.62 - length(fract(cloth / 0.013) - 0.5);
  float cool = smoothstep(0.42, 0.72, rim) * smoothstep(0.1, 0.5, -n.x);
  float warm = smoothstep(0.48, 0.78, rim) * smoothstep(0.2, 0.6, -n.y);
  if (glow < 0.5 && dotted > 0.62 - cool * 0.75) { color = vec3(0.10, 0.85, 1.0); glow = 1.0; }
  else if (glow < 0.5 && dotted > 0.62 - warm * 0.75) { color = vec3(1.0, 0.16, 0.55); glow = 1.0; }
}
float oval(vec2 p, vec2 center, vec2 radius) { return length((p - center) / radius); }
`;

// ---- The courier ----

function courier() {
  const joints = skeleton();
  const hood = ellipsoid(0, 0.73, -0.015, 0.155, 0.185, 0.175);
  const peak = capsule(0, 0.80, -0.08, 0, 0.74, -0.20, 0.09, 0.035);
  return {
    name: 'Relay',
    about: 'A rooftop courier in a yellow hood who sees the city through one slanted visor.',
    joints,
    box: [[-1.0, -1.12, -0.32], [1.0, 0.98, 0.28]],
    parts: [
      ['hips', ellipsoid(0, -0.03, 0, 0.165, 0.12, 0.125), 0.04],
      ['spine', capsule(0, 0.03, 0, 0, 0.24, 0, 0.165, 0.150), 0.05],
      ['chest', ellipsoid(0, 0.37, 0, 0.205, 0.18, 0.145), 0.06],
      ['chest', capsule(-0.12, 0.49, -0.01, 0.12, 0.49, -0.01, 0.085, 0.085), 0.05],
      ['chest', box(0, 0.32, -0.185, 0.125, 0.165, 0.065, 0.035), 0.008],
      ['head', hollow((x, y, z) => Math.min(hood(x, y, z), peak(x, y, z)), ellipsoid(0, 0.725, 0.17, 0.098, 0.122, 0.13)), 0.035],
      ['head', ellipsoid(0, 0.722, 0.035, 0.098, 0.125, 0.112), 0.005],
      ...arms(joints, [0.088, 0.072], [0.072, 0.082]), ...hands(joints),
      ...legs(joints, [0.108, 0.070], [0.070, 0.052]), ...shoes(joints),
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 YELLOW = vec3(1.0, 0.70, 0.04), PINK = vec3(1.0, 0.10, 0.42), NAVY = vec3(0.10, 0.10, 0.34);
  const vec3 TEAL = vec3(0.02, 0.66, 0.68), PAPER = vec3(0.98, 0.94, 0.86), DARK = vec3(0.07, 0.04, 0.15);
  prepare(0.075);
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
  neonRim(color, glow);
}`,
    ribbons: [ribbon({
      joint: 'head', at: [0, -0.04, -0.09],
      surface: /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  brushAt = vec3(vRest.x, 0.0, 0.0);
  brushSize = 0.09;
  bool stripe = fract(vRest.x * 5.0) > 0.78;
  color = stripe ? vec3(0.98, 0.94, 0.86) : vec3(1.0, 0.08, 0.36);
  id = stripe ? 0.97 : 0.94;
}`,
    })],
  };
}

// ---- The lamplighter: a cone of coat under a wide disc of hat ----

function lamplighter() {
  const joints = skeleton({ torso: 1.06, legs: 1.08 });
  const tail = (s, phase) => ribbon({
    joint: 'hips', at: [s * 0.10, -0.08, -0.12], away: [s * 0.25, -0.75, -0.6], awayOf: 'hips', pull: 0.42,
    length: 0.85, width: [0.10, 0.17], drift: s * 0.12, wave: 0.7, phase, turns: 0.5, follow: true,
    surface: /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  brushSize = 0.09;
  color = gl_FrontFacing ? vec3(0.04, 0.42, 0.34) : vec3(0.96, 0.62, 0.10); id = gl_FrontFacing ? 0.12 : 0.15;
  if (vRest.x > 0.79 || abs(vRest.y) > 0.88) { color = vec3(0.96, 0.62, 0.10); id = 0.15; }
}`,
  });
  return {
    name: 'Orsolo Vane',
    about: 'A lamplighter who solves cases by the shadows people leave: caped green coat, dinner-plate hat, one amber monocle.',
    joints,
    box: [[-0.95, -1.20, -0.38], [0.95, 1.06, 0.38]],
    parts: [
      ['hips', ellipsoid(0, -0.02, 0, 0.165, 0.13, 0.13), 0.04],
      ['spine', capsule(0, 0.03, 0, 0, 0.24, 0, 0.150, 0.140), 0.05],
      ['chest', ellipsoid(0, 0.39, 0, 0.20, 0.19, 0.14), 0.06],
      ['chest', flatten(frustum(0, 0.27, 0, 0, 0.60, 0, 0.315, 0.115, 0.012), 0.74), 0.012],
      ['chest', frustum(0, 0.585, -0.01, 0, 0.70, -0.025, 0.100, 0.150, 0.012), 0.012],
      ['head', ellipsoid(0, 0.735, 0.02, 0.092, 0.125, 0.105), 0.004],
      ['head', ellipsoid(0, 0.725, 0.125, 0.018, 0.030, 0.022), 0.018],
      ['head', frustum(0, 0.824, 0.004, 0, 0.854, -0.004, 0.335, 0.325, 0.012), 0.006],
      ['head', frustum(0, 0.84, 0.0, 0, 0.965, -0.02, 0.138, 0.112, 0.020), 0.012],
      ...arms(joints, [0.080, 0.078], [0.078, 0.108]), ...hands(joints),
      ...bothSides((side, s) => [
        [`leg${side}`, frustum(s * 0.085, -0.03, -0.01, s * 0.135, -0.50, -0.02, 0.130, 0.190, 0.012), 0.03],
      ]),
      ...legs(joints, [0.09, 0.065], [0.068, 0.058]), ...shoes(joints),
      ['hips', frustum(0.235, -0.20, 0.03, 0.235, -0.07, 0.03, 0.050, 0.038, 0.008), 0.006],
      ['hips', capsule(0.235, -0.07, 0.03, 0.15, -0.01, 0.02, 0.018, 0.018), 0.006],
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 COAT = vec3(0.04, 0.46, 0.36), DEEP = vec3(0.03, 0.27, 0.27), MUSTARD = vec3(0.96, 0.62, 0.10);
  const vec3 CREAM = vec3(0.97, 0.91, 0.76), DARK = vec3(0.08, 0.05, 0.14), WINE = vec3(0.50, 0.06, 0.20), SKIN = vec3(0.74, 0.44, 0.28);
  prepare(0.085);
  vec3 p = vRest;
  float side = abs(p.x);
  color = COAT; id = 0.10;
  if (p.y > 0.60) {
    float brim = 0.838 + p.z * 0.26;
    if (p.y > brim - 0.024) {
      color = WINE; id = 0.70;
      if (vRestNormal.y < -0.5) { color = DARK; id = 0.73; return; }   // no neon under the brim: it hides the face
      if (p.y > 0.862 && p.y < 0.900 && length(p.xz) < 0.155) { color = MUSTARD; id = 0.76; }
    } else if (p.z > 0.045 && side < 0.10) {
      color = SKIN; id = 0.80;
      if (oval(vec2(side, p.y + side * 0.55), vec2(0.026, 0.700), vec2(0.036, 0.014)) < 1.0) { color = CREAM; id = 0.83; }   // moustache
      if (p.y > 0.738 + p.x * 0.10) { color = DARK; id = 0.86; }                                       // shade of the hat
      if (oval(p.xy, vec2(0.040, 0.755), vec2(0.036)) < 1.0) { color = MUSTARD; id = 0.89; }
      if (oval(p.xy, vec2(0.040, 0.755), vec2(0.026)) < 1.0) { color = vec3(1.0, 0.86, 0.30); glow = 1.0; id = 0.92; }
      if (oval(p.xy, vec2(-0.040, 0.757), vec2(0.022, 0.006)) < 1.0) { color = CREAM; id = 0.95; }
    } else {
      color = side < 0.09 && p.z < 0.0 && p.y > 0.72 ? DARK : COAT; id = 0.14;
      if (p.y > 0.682 && p.y < 0.72) { color = MUSTARD; id = 0.16; }
    }
  } else if (side > 0.72) {
    color = CREAM; id = 0.45;
  } else if (side > 0.61) {
    color = MUSTARD; id = 0.48;
  } else if (p.y > 0.24 && side < 0.33 && length(vec2(p.x, p.z / 0.74)) > 0.13 + (0.60 - p.y) * 0.45) {
    color = COAT; id = 0.18;                                   // the cape
    if (p.y < 0.305) { color = MUSTARD; id = 0.21; }
    if (p.z > 0.0 && side < 0.006) { color = DARK; id = 0.23; }
    if (p.z > 0.0 && oval(p.xy, vec2(0.0, 0.52), vec2(0.024)) < 1.0) { color = MUSTARD; id = 0.25; }
  } else if (p.y < -0.505) {
    color = CREAM; id = 0.30;                                  // trousers, spats
    if (fract(side * 26.0) > 0.70) { color = DEEP; id = 0.33; }
    if (p.y < -0.90) { color = CREAM; id = 0.36; }
    if (p.y < -1.045 && p.z > 0.07 || p.y < -1.105) { color = WINE; id = 0.39; }
    if (p.y > -1.04 && p.y < -0.92 && side > 0.165 && abs(fract(p.y * 22.0) - 0.5) < 0.22 && abs(p.z + 0.01) < 0.014) { color = DARK; id = 0.41; }
  } else {
    if (p.y < -0.462) { color = MUSTARD; id = 0.50; }
    if (p.z > 0.0 && side < 0.022 && p.y < 0.24) { color = DEEP; id = 0.52; }
    if (p.z > 0.05 && abs(side - 0.055) < 0.012 && abs(fract(p.y * 9.0) - 0.5) < 0.11 && p.y > -0.04) { color = MUSTARD; id = 0.54; }
    if (abs(p.y - 0.045) < 0.026 && side < 0.24) { color = WINE; id = 0.56; }
    if (p.x > 0.182 && p.y > -0.21 && p.y < -0.055 && length(p.xz - vec2(0.235, 0.03)) < 0.056) {
      color = DARK; id = 0.60;                                 // the lantern
      if (p.y > -0.180 && p.y < -0.090) { color = vec3(1.0, 0.80, 0.22); glow = 1.0; id = 0.63; }
    }
  }
  neonRim(color, glow);
}`,
    ribbons: [tail(1, 0), tail(-1, 1.9)],
  };
}

// ---- The skater: balloon sleeves, wheels and a fountain of hair ----

function skater() {
  const joints = skeleton({ torso: 0.98, shoulders: 0.15, stance: 0.10, legs: 1.02 });
  return {
    name: 'Kit Marimba',
    about: 'A roller-rink street dancer in balloon sleeves who skates on walls, with a ponytail taller than the DJ booth.',
    joints,
    box: [[-0.95, -1.22, -0.22], [0.95, 1.07, 0.27]],
    parts: [
      ['hips', ellipsoid(0, -0.03, 0, 0.158, 0.125, 0.125), 0.04],
      ['spine', capsule(0, 0.03, 0, 0, 0.22, 0, 0.115, 0.105), 0.05],
      ['chest', ellipsoid(0, 0.36, 0, 0.165, 0.165, 0.125), 0.05],
      ['chest', frustum(0, 0.245, 0, 0, 0.36, 0, 0.170, 0.170, 0.03), 0.02],
      ['chest', capsule(-0.09, 0.485, -0.01, 0.09, 0.485, -0.01, 0.075, 0.075), 0.05],
      ['chest', capsule(0, 0.50, 0, 0, 0.62, 0.01, 0.048, 0.045), 0.02],
      ['head', ellipsoid(0, 0.712, 0.025, 0.093, 0.122, 0.104), 0.006],
      ['head', hollow(ellipsoid(0, 0.740, -0.012, 0.118, 0.132, 0.128), ellipsoid(0, 0.690, 0.150, 0.092, 0.112, 0.12)), 0.006],
      ['head', capsule(0, 0.85, -0.035, 0, 0.905, -0.06, 0.052, 0.048), 0.008],
      ['head', ellipsoid(0, 0.955, -0.075, 0.074, 0.062, 0.074), 0.010],
      ...bothSides((side, s) => [
        ['head', frustum(s * 0.100, 0.712, 0, s * 0.145, 0.712, 0, 0.052, 0.046, 0.012), 0.006],
        [`arm${side}`, ellipsoid(s * 0.31, 0.48, 0, 0.165, 0.128, 0.125), 0.04],
        [`fore${side}`, ellipsoid(s * 0.555, 0.48, 0, 0.140, 0.142, 0.138), 0.02],
        [`leg${side}`, frustum(s * 0.082, -0.03, 0, s * 0.105, -0.25, 0, 0.118, 0.140, 0.015), 0.02],
        [`shin${side}`, frustum(s * 0.112, -0.66, 0, s * 0.114, -0.90, -0.01, 0.066, 0.090, 0.022), 0.01],
      ]),
      ...arms(joints, [0.07, 0.06], [0.06, 0.05]), ...hands(joints),
      ...legs(joints, [0.092, 0.062], [0.064, 0.050]), ...shoes(joints),
      ...bothSides((side, s) => [-0.055, 0.155].flatMap(z => [
        [`foot${side}`, box(s * 0.115, -1.092, z, 0.030, 0.030, 0.030, 0.008), 0.004],
        [`foot${side}`, frustum(s * 0.115 - 0.072, -1.135, z, s * 0.115 + 0.072, -1.135, z, 0.046, 0.046, 0.012), 0.003],
      ])),
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 CORAL = vec3(1.0, 0.33, 0.20), MINT = vec3(0.42, 0.95, 0.72), CREAM = vec3(1.0, 0.95, 0.84), DARK = vec3(0.09, 0.04, 0.16);
  const vec3 SKIN = vec3(0.56, 0.29, 0.18), HAIR = vec3(0.16, 0.52, 0.95), PLUM = vec3(0.38, 0.08, 0.44), LEMON = vec3(1.0, 0.86, 0.16);
  prepare(0.075);
  vec3 p = vRest;
  float side = abs(p.x);
  color = CORAL; id = 0.10;
  if (p.y > 0.575 && side < 0.2) {
    bool face = length((p - vec3(0.0, 0.690, 0.150)) / vec3(0.095, 0.115, 0.123)) < 1.0;
    color = face || p.y < 0.63 ? SKIN : HAIR; id = face ? 0.80 : p.y < 0.63 ? 0.80 : 0.70;
    if (face) {
      vec2 f = vec2(side, p.y);
      if (oval(f, vec2(0.038, 0.712), vec2(0.021, 0.019)) < 1.0) { color = CREAM; id = 0.84; }
      if (oval(f, vec2(0.036, 0.711), vec2(0.011, 0.016)) < 1.0) { color = DARK; id = 0.87; }
      if (abs(f.y - 0.730 - (f.x - 0.038) * 0.30) < 0.0045 && abs(f.x - 0.042) < 0.026) { color = DARK; id = 0.87; }
      if (oval(f, vec2(0.052, 0.682), vec2(0.016, 0.009)) < 1.0) { color = CORAL; id = 0.82; }
      if (abs(p.y - 0.652 - side * side * 9.0) < 0.0055 && side < 0.030) { color = CREAM; id = 0.89; }
    } else if (side > 0.103 && length(p.yz - vec2(0.712, 0.0)) < 0.056) {
      color = length(p.yz - vec2(0.712, 0.0)) < 0.026 ? LEMON : CREAM; id = color == LEMON ? 0.76 : 0.74;   // headphones
    } else if (abs(p.y - 0.795 + p.z * 0.25) < 0.017) {
      color = LEMON; id = 0.72;                                                                            // headband
    } else if (p.y > 0.872 && p.y < 0.908) {
      color = CORAL; id = 0.78;
    }
  } else if (side > 0.71) {
    color = SKIN; id = 0.45;
  } else if (side > 0.672) {
    color = MINT; id = 0.47;
  } else if (side > 0.19 && p.y > 0.3) {
    if (abs(side - 0.435) < 0.030) { color = MINT; id = 0.50; }
    if (side > 0.44 && fract(side * 15.0) > 0.62) { color = CREAM; id = 0.53; }
  } else if (p.y > 0.24) {
    if (p.y < 0.278) { color = MINT; id = 0.20; }
    if (p.z > 0.0 && side < 0.045 + (p.y - 0.28) * 0.20) { color = CREAM; id = 0.23; }
    if (p.z < -0.05 && oval(p.xy, vec2(0.0, 0.40), vec2(0.075)) < 1.0) { color = LEMON; id = 0.26; }       // a record on the back
    if (p.z < -0.05 && oval(p.xy, vec2(0.0, 0.40), vec2(0.026)) < 1.0) { color = PLUM; id = 0.29; }
  } else if (p.y > 0.09) {
    color = SKIN; id = 0.32;
  } else if (p.y > -0.255) {
    color = PLUM; id = 0.35;
    if (p.y > 0.045) { color = LEMON; id = 0.37; }
    if (p.y < -0.222) { color = MINT; id = 0.39; }
  } else if (p.y > -0.655) {
    color = SKIN; id = 0.41;
    if (p.x < 0.0 && p.y > -0.60 && p.y < -0.46 && p.z > 0.03) { color = DARK; id = 0.43; }
  } else if (p.y > -0.905) {
    color = fract(p.y * 16.0) > 0.5 ? MINT : CREAM; id = color == MINT ? 0.55 : 0.58;                      // leg warmers
  } else {
    color = CREAM; id = 0.60;
    if (p.z > 0.12 || p.z < -0.06 && p.y > -1.03) { color = CORAL; id = 0.62; }
    if (p.y < -1.052) { color = DARK; id = 0.64; }
    if (p.y < -1.087) { color = LEMON; id = 0.66; }
    if (p.y < -1.087 && abs(side - 0.115) > 0.062 && min(length(p.yz - vec2(-1.135, -0.055)), length(p.yz - vec2(-1.135, 0.155))) < 0.020) { color = DARK; id = 0.68; }
  }
  neonRim(color, glow);
}`,
    ribbons: [ribbon({
      joint: 'head', at: [0, 0.375, -0.085], away: [0, 0.8, -0.6], awayOf: 'head', pull: 0.22,
      length: 0.85, width: [0.055, 0.022], depth: [0.055, 0.022], belly: 0.075, sides: 8, wave: 0.9, drift: -0.2, turns: 0.4,
      surface: /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  brushSize = 0.07;
  bool streak = abs(fract(vRest.y * 1.5 + vRest.x * 0.7) - 0.5) > 0.36;
  color = streak ? vec3(0.40, 0.86, 1.0) : vec3(0.16, 0.52, 0.95);
  id = streak ? 0.73 : 0.70;
  if (vRest.x > 0.62 + 0.05 * sin(vRest.y * 12.0)) { color = vec3(1.0, 0.33, 0.20); id = 0.78; }
}`,
    })],
  };
}

// ---- The mechanic: as wide as tall, under a glass bubble ----

function mechanic() {
  const joints = skeleton({ torso: 0.95, shoulders: 0.22, arms: 0.84, stance: 0.135, legs: 0.74 });
  const y = joints.armL[2], ankle = joints.footL[2];
  return {
    name: 'Bram Gasket',
    about: 'A stocky repairer from a tomorrow that never came: boiler suit, glass bubble and a pack with a tool for every bolt.',
    joints,
    box: [[-1.0, -0.89, -0.48], [1.0, 1.06, 0.36]],
    parts: [
      ['hips', ellipsoid(0, -0.02, 0, 0.245, 0.17, 0.20), 0.05],
      ['spine', ellipsoid(0, 0.15, 0.02, 0.275, 0.21, 0.235), 0.06],
      ['chest', ellipsoid(0, 0.36, 0, 0.265, 0.19, 0.20), 0.06],
      ['chest', frustum(0, 0.505, 0, 0, 0.565, 0, 0.195, 0.185, 0.018), 0.008],
      ['head', hollow(ellipsoid(0, 0.775, 0, 0.250, 0.250, 0.250), ellipsoid(0, 0.775, 0, 0.212, 0.212, 0.212)), 0.004],
      ['head', capsule(0, 0.52, 0, 0, 0.66, 0.01, 0.075, 0.065), 0.02],
      ['head', ellipsoid(0, 0.755, 0.015, 0.108, 0.125, 0.112), 0.02],
      ['head', ellipsoid(0, 0.745, 0.130, 0.030, 0.026, 0.028), 0.008],
      ['chest', box(0, 0.30, -0.285, 0.205, 0.215, 0.105, 0.03), 0.008],
      ['chest', frustum(-0.245, 0.085, -0.285, 0.245, 0.085, -0.285, 0.068, 0.068, 0.012), 0.006],
      ['chest', frustum(0.135, 0.50, -0.30, 0.225, 0.86, -0.34, 0.026, 0.026, 0.008), 0.006],
      ['chest', hollow(frustum(0.216, 0.83, -0.336, 0.246, 0.95, -0.35, 0.072, 0.072, 0.014), box(0.252, 0.955, -0.352, 0.030, 0.068, 0.09, 0.004)), 0.008],
      ['chest', frustum(-0.13, 0.50, -0.30, -0.17, 0.76, -0.34, 0.040, 0.040, 0.008), 0.006],
      ['chest', frustum(-0.17, 0.75, -0.34, -0.185, 0.85, -0.355, 0.036, 0.098, 0.010), 0.006],
      ...bothSides((side, s) => [
        [`fore${side}`, frustum(s * 0.55, y, 0, s * 0.665, y, 0, 0.098, 0.122, 0.018), 0.008],
        [`foot${side}`, frustum(s * 0.145, ankle + 0.18, -0.01, s * 0.145, ankle + 0.06, -0.01, 0.128, 0.108, 0.018), 0.008],
      ]),
      ...arms(joints, [0.115, 0.098], [0.098, 0.085]), ...hands(joints, 1.4),
      ...legs(joints, [0.150, 0.108], [0.108, 0.095]), ...shoes(joints, 1.45),
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 SUIT = vec3(0.95, 0.42, 0.10), CREAM = vec3(0.98, 0.93, 0.80), STEEL = vec3(0.50, 0.66, 0.76), DARK = vec3(0.09, 0.05, 0.15);
  const vec3 SKIN = vec3(0.94, 0.64, 0.50), BEARD = vec3(0.95, 0.95, 0.98), RED = vec3(0.86, 0.10, 0.16), OLIVE = vec3(0.42, 0.50, 0.12);
  prepare(0.09);
  vec3 p = vRest;
  float side = abs(p.x);
  float bubble = length(p - vec3(0.0, 0.775, 0.0));
  color = SUIT; id = 0.10;
  if (p.z < -0.19 && (p.y > 0.09 || p.z < -0.22) && p.y > 0.0) {
    color = OLIVE; id = 0.60;                                                             // the pack
    if (p.y > 0.36) { color = vec3(0.30, 0.38, 0.10); id = 0.62; }
    if (abs(side - 0.11) < 0.018 && p.y < 0.52 && p.y > 0.155) { color = CREAM; id = 0.64; }
    if (abs(side - 0.11) < 0.028 && abs(p.y - 0.33) < 0.026) { color = STEEL; id = 0.66; }
    if (p.y < 0.155) { color = RED; id = 0.68; if (side > 0.20) { color = CREAM; id = 0.70; } }
    if (p.y > 0.516) { color = p.x > 0.0 ? STEEL : RED; id = p.x > 0.0 ? 0.72 : 0.74; }
    if (p.y > 0.760 && p.x < 0.0) { color = CREAM; id = 0.76; }
    if (p.y > 0.560 && p.y < 0.70 && p.x > 0.0) { color = RED; id = 0.78; }
  } else if (p.y > 0.590 && bubble > 0.200) {
    // Glass: only its edge and two window reflections are drawn, the rest is open air.
    if (bubble < 0.232) discard;
    vec3 toEye = normalize(cameraPosition - vWorld);
    vec3 screenRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 screenUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 g = vec2(dot(n, screenRight), dot(n, screenUp));
    float ring = length(g - vec2(0.10, -0.10));
    bool shine = ring > 0.80 && ring < 0.93 && g.x < -0.28 && g.y > 0.12;
    bool glint = ring > 0.80 && ring < 0.93 && g.x < -0.08 && g.x > -0.20 && g.y > 0.12;
    if (dot(n, toEye) > 0.34 && !shine && !glint) discard;
    color = shine || glint ? vec3(1.0, 1.0, 0.96) : vec3(0.50, 0.90, 1.0);
    glow = 1.0; id = shine || glint ? 0.99 : 0.96;
    return;
  } else if (p.y > 0.575 && bubble < 0.200) {
    color = SKIN; id = 0.80;
    if (p.y > 0.815 - p.z * 0.1) { color = RED; id = 0.82; }                               // a knitted cap
    if (p.y > 0.815 - p.z * 0.1 && p.y < 0.845 - p.z * 0.1) { color = CREAM; id = 0.84; }
    if (p.z > 0.0 && p.y < 0.728 - abs(side - 0.045) * 0.55 && p.y > 0.612) { color = BEARD; id = 0.86; }
    if (p.z > 0.0 && oval(p.xy, vec2(0.0, 0.680), vec2(0.026, 0.010)) < 1.0) { color = DARK; id = 0.88; }
    if (p.z > 0.02) {
      vec2 f = vec2(side, p.y);
      if (oval(f, vec2(0.046, 0.782), vec2(0.036, 0.032)) < 1.0) { color = DARK; id = 0.90; }
      if (oval(f, vec2(0.046, 0.782), vec2(0.025, 0.022)) < 1.0) { color = vec3(0.60, 1.0, 0.45); glow = 1.0; id = 0.93; }
    }
  } else if (p.y > 0.50 && side < 0.24) {
    color = STEEL; id = 0.20;
    if (abs(fract(atan(p.x, p.z) * 1.91) - 0.5) < 0.10 && p.y < 0.55) { color = DARK; id = 0.22; }
  } else if (side > 0.672) {
    color = STEEL * 0.85; id = 0.45;
  } else if (side > 0.548 && p.y > 0.3) {
    color = side > 0.635 ? RED : CREAM; id = side > 0.635 ? 0.48 : 0.50;
  } else if (side > 0.36 && side < 0.42 && p.y > 0.3) {
    color = CREAM; id = 0.52;
  } else if (p.y < ${(ankle + 0.18).toFixed(3)}) {
    color = STEEL; id = 0.30;                                                              // magnet boots
    if (p.y > ${(ankle + 0.13).toFixed(3)}) { color = CREAM; id = 0.32; }
    if (p.z > 0.13) { color = RED; id = 0.34; }
    if (p.y < ${(ankle - 0.052).toFixed(3)}) { color = DARK; id = 0.36; }
  } else if (p.y < -0.31 && p.y > -0.49 && p.z > 0.05) {
    color = CREAM; id = 0.38;                                                              // knee patches
  } else if (p.y < 0.5 && side < 0.30) {
    if (abs(p.y - 0.015) < 0.034) { color = DARK; id = 0.24; if (p.z > 0.1 && side < 0.05) { color = STEEL; id = 0.26; } }
    if (p.z > 0.0 && p.y > 0.05 && abs(side - 0.150 - (p.y - 0.25) * 0.05) < 0.022) { color = OLIVE; id = 0.60; }
    if (p.z > 0.1 && p.y > 0.10 && p.y < 0.36 && side < 0.092) {
      color = CREAM; id = 0.12;                                                            // chest gauge
      vec2 dial = p.xy - vec2(0.0, 0.265);
      if (length(dial) < 0.058) { color = DARK; id = 0.14; }
      if (length(dial) < 0.045) { color = vec3(0.55, 1.0, 0.85); glow = 1.0; id = 0.16; }
      if (length(dial) < 0.045 && abs(dial.x - dial.y * 0.7) < 0.006 && dial.y > -0.01) { color = RED; id = 0.18; }
      if (p.y < 0.175 && p.y > 0.13 && side < 0.07) { color = fract(p.x * 30.0) > 0.5 ? RED : DARK; id = 0.19; }
    }
  }
  neonRim(color, glow);
}`,
  };
}

// ---- The billposter: folded and torn paper, all corners ----

function billposter() {
  const joints = skeleton({ shoulders: 0.19, stance: 0.125, legs: 1.05 });
  const y = joints.armL[2], knee = joints.shinL[2], ankle = joints.footL[2];
  const roll = (ax, ay, az, bx, by, bz, r) => hollow(frustum(ax, ay, az, bx, by, bz, r, r, 0.004),
    ellipsoid(bx, by, bz, r * 0.62, 0.06, r * 0.62));
  const streamer = (at, phase, tint) => ribbon({
    joint: 'chest', at, away: [0.3, 0.2, -1], pull: 0.2, length: 0.95, width: [0.05, 0.075], wave: 1.3, phase, turns: 3.2, drift: 0.1,
    surface: /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  brushSize = 0.09;
  color = ${tint}; id = 0.40;
  if (abs(vRest.y) < 0.66 && abs(fract(vRest.x * 9.0) - 0.5) < 0.2) { color = vec3(0.10, 0.06, 0.16); id = 0.43; }
  if (vRest.x > 0.90 - 0.05 * abs(fract(vRest.y * 2.0) - 0.5)) discard;
}`,
  });
  return {
    name: 'Pasquin Reams',
    about: 'A bill-sticker folded out of old posters: newspaper hat, mismatched cut-out eyes, spare rolls and a paste brush on the back.',
    joints,
    box: [[-1.0, -1.18, -0.33], [1.0, 1.18, 0.29]],
    parts: [
      ['hips', prism(0, 0, -0.13, 0.10, [0.175, 0.115], [0.125, 0.095]), 0.004],
      ['spine', prism(0, 0, 0.04, 0.27, [0.115, 0.085], [0.155, 0.105]), 0.006],
      ['chest', prism(0, 0, 0.20, 0.545, [0.130, 0.100], [0.235, 0.125]), 0.004],
      ['chest', prism(0, 0.0, 0.52, 0.66, [0.105, 0.09], [0.045, 0.045]), 0.004],
      ['head', prism(0, 0.02, 0.60, 0.70, [0.055, 0.070], [0.108, 0.105]), 0.004],
      ['head', prism(0, 0.02, 0.69, 0.84, [0.108, 0.105], [0.120, 0.105]), 0.004],
      ['head', prism(0, 0.095, 0.715, 0.775, [0.030, 0.060], [0.010, 0.020]), 0.004],
      ['head', prism(0, 0, 0.815, 1.120, [0.275, 0.100], [0.008, 0.014]), 0.004],
      ['head', prism(0, 0.005, 0.805, 0.900, [0.215, 0.135], [0.300, 0.110]), 0.004],
      ...bothSides((side, s) => [
        [`arm${side}`, sideways(prism(0, 0, 0.15, 0.30, [0.125, 0.125], [0.075, 0.075]), s, y + 0.01), 0.004],
        [`arm${side}`, sideways(prism(0, 0, 0.25, 0.47, [0.060, 0.060], [0.066, 0.066]), s, y), 0.004],
        [`fore${side}`, sideways(prism(0, 0, 0.45, 0.70, [0.055, 0.055], [0.108, 0.108]), s, y), 0.004],
        [`hand${side}`, capsule(s * 0.68, y, 0, s * 0.80, y, 0, 0.030, 0.026), 0.004],
        [`leg${side}`, prism(s * 0.115, 0, knee - 0.01, -0.03, [0.078, 0.078], [0.098, 0.105]), 0.004],
        [`shin${side}`, prism(s * 0.135, 0, ankle + 0.07, knee + 0.03, [0.122, 0.130], [0.068, 0.072]), 0.004],
        [`foot${side}`, box(s * 0.135, ankle + 0.03, -0.01, 0.048, 0.09, 0.048, 0.004), 0.004],
        [`foot${side}`, prism(s * 0.135, 0.055, ankle - 0.10, ankle + 0.01, [0.082, 0.185], [0.055, 0.075]), 0.004],
      ]),
      ...hands(joints, 1.05),
      ['chest', box(-0.03, 0.36, -0.145, 0.085, 0.12, 0.060, 0.004), 0.004],
      ['chest', roll(0.17, 0.02, -0.165, -0.20, 0.80, -0.215, 0.058), 0.004],
      ['chest', roll(0.06, 0.02, -0.180, -0.30, 0.66, -0.215, 0.048), 0.004],
      ['chest', frustum(-0.17, 0.05, -0.175, 0.225, 0.74, -0.215, 0.020, 0.020, 0.006), 0.004],
      ['chest', (x, py, z) => prism(0, 0, 0.72, 0.90, [0.085, 0.032], [0.105, 0.045])(x * 0.87 - py * 0.496 + 0.150, py * 0.87 + x * 0.496 - 0.035, z + 0.217), 0.004],
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 NEWS = vec3(0.97, 0.92, 0.80), INK = vec3(0.12, 0.07, 0.18), ROSE = vec3(1.0, 0.30, 0.48), SKY = vec3(0.24, 0.74, 0.92);
  const vec3 SUN = vec3(1.0, 0.80, 0.18), LEAF = vec3(0.36, 0.76, 0.34);
  prepare(0.10);
  vec3 p = vRest;
  float side = abs(p.x);
  vec3 facing = abs(vRestNormal);
  vec2 sheet = facing.x > facing.y && facing.x > facing.z ? p.zy : facing.y > facing.z ? p.xz : p.xy;
  // Scraps pasted over each other: the nearest scrap wins, and a white torn edge shows where two meet.
  vec2 at = p.xy / vec2(0.27, 0.23) + (noise3(p * 60.0) - 0.5) * 0.07 + p.z * 0.8;
  float first = 9.0, second = 9.0;
  vec2 scrap = vec2(0.0);
  for (int i = -1; i <= 1; i++) for (int k = -1; k <= 1; k++) {
    vec2 cell = floor(at) + vec2(i, k);
    vec2 d = abs(at - cell - 0.2 - 0.6 * vec2(hash(cell), hash(cell + 41.0)));
    float away = max(d.x + d.y * 0.4, d.y);
    if (away < first) { second = first; first = away; scrap = cell; } else second = min(second, away);
  }
  float pick = hash(scrap + 3.0);
  color = pick < 0.50 ? NEWS : pick < 0.62 ? ROSE : pick < 0.72 ? SKY : pick < 0.86 ? SUN : LEAF;
  id = 0.10 + 0.30 * floor(hash(scrap + 17.0) * 8.0) / 8.0;
  bool print = pick < 0.50 && fract(sheet.y / 0.026) > 0.62 && hash(floor(vec2(sheet.x / 0.024, sheet.y / 0.026)) + scrap) > 0.22;
  if (print) color = mix(color, INK, 0.55);
  if (pick > 0.62 && pick < 0.72 && length(fract(sheet / 0.030) - 0.5) < 0.28) color = NEWS;
  if (pick > 0.86 && fract((sheet.x + sheet.y) / 0.040) > 0.6) color = SUN;
  if (second - first < 0.07) color = vec3(1.0, 0.98, 0.94);
  if (p.y > 0.60 && side < 0.33 && p.z > -0.145) {
    if (p.y > 0.805) {
      color = NEWS; id = 0.70;                                                    // the newspaper hat
      bool cuff = p.y < 0.897;
      if (cuff) id = 0.73;
      if (!cuff && fract(p.y / 0.030) > 0.55 && hash(floor(vec2(sheet.x / 0.030, p.y / 0.030))) > 0.2) color = mix(NEWS, INK, 0.55);
      if (cuff && p.y > 0.832 && p.y < 0.874 && side < 0.19 && fract(p.x / 0.052) > 0.30) { color = INK; id = 0.76; }
    } else {
      color = SUN; id = 0.80;
      if (p.x > 0.012 + 0.010 * sin(p.y * 90.0)) { color = ROSE; id = 0.82; }      // two halves of two faces
      if (p.z > 0.06) {
        vec2 round = p.xy - vec2(0.056, 0.765);
        vec2 square = abs(p.xy - vec2(-0.054, 0.768));
        if (length(round) < 0.036) { color = vec3(1.0); id = 0.86; }
        if (length(round - vec2(0.006, 0.0)) < 0.017) { color = INK; id = 0.89; }
        if (max(square.x, square.y * 1.3) < 0.036) { color = INK; id = 0.89; }
        if (max(square.x, square.y * 1.3) < 0.024) { color = SKY; id = 0.92; }
        if (max(square.x, square.y) < 0.009) { color = INK; id = 0.89; }
        float grin = p.y - 0.672 - p.x * 0.18;
        if (abs(grin) < 0.017 && side < 0.066) { color = fract(p.x / 0.022) > 0.16 ? vec3(1.0) : INK; id = 0.95; }
      }
    }
  } else if (side > 0.705 && p.y > 0.3) {
    color = INK; id = 0.50;
  } else if (p.y < ${(ankle + 0.075).toFixed(3)}) {
    color = p.y < ${(ankle - 0.062).toFixed(3)} ? NEWS : INK; id = p.y < ${(ankle - 0.062).toFixed(3)} ? 0.52 : 0.54;
  }
  if (p.z < -0.13 && p.y > 0.0) {
    bool brush = p.x > 0.02 && p.y > 0.42;
    color = brush ? (p.y < 0.70 ? SUN : INK) : NEWS; id = brush ? (p.y < 0.70 ? 0.60 : 0.62) : 0.64;
    if (brush && p.y > 0.79 - p.x * 0.35 + 0.06) { color = SKY; id = 0.66; }
    float along = p.y - p.x * 0.45;
    if (!brush && fract(along * 5.0) > 0.68) { color = ROSE; id = 0.68; }
  }
  neonRim(color, glow);
}`,
    ribbons: [streamer([-0.10, 0.02, -0.24], 0, 'vec3(0.97, 0.92, 0.80)'), streamer([0.06, -0.16, -0.22], 2.4, 'vec3(1.0, 0.80, 0.18)')],
  };
}

// ---- The ink creature: one long brush stroke that got up and walked ----

function inkling() {
  const joints = skeleton({ torso: 1.02, shoulders: 0.13, arms: 1.45, stance: 0.075, legs: 1.2 });
  const [, wrist, y] = joints.handL, elbow = joints.foreL[1], knee = joints.shinL[2], ankle = joints.footL[2];
  return {
    name: 'Blotwick',
    about: 'A brush stroke that got up and walked: endless limbs, a head like a wet brush tip, and a face nobody has drawn yet.',
    joints,
    box: [[-1.28, -1.30, -0.39], [1.28, 1.05, 0.28]],
    parts: [
      ['hips', ellipsoid(0, -0.02, 0, 0.105, 0.10, 0.085), 0.05],
      ['spine', capsule(0, 0.0, 0, 0, 0.22, 0, 0.070, 0.078), 0.06],
      ['chest', ellipsoid(0, 0.38, -0.01, 0.140, 0.185, 0.115), 0.07],
      ['chest', capsule(0, 0.48, 0, 0, 0.62, 0.02, 0.050, 0.042), 0.05],
      ['head', ellipsoid(0, 0.735, 0.03, 0.118, 0.150, 0.125), 0.03],
      ['head', capsule(0, 0.79, -0.02, 0, 0.93, -0.16, 0.105, 0.052), 0.05],
      ['head', capsule(0, 0.93, -0.16, 0, 0.99, -0.34, 0.052, 0.014), 0.04],
      ...bothSides((side, s) => [
        [`fore${side}`, capsule(s * elbow, y, 0, s * (elbow + 0.02), y, -0.13, 0.036, 0.010), 0.04],
        ...[[0.09, 0.10], [0.17, 0.16]].map(([along, drop]) => [`fore${side}`,   // drips
          capsule(s * (elbow + along), y, 0, s * (elbow + along), y - drop, 0, 0.030, 0.012), 0.035]),
        [`hand${side}`, ellipsoid(s * (wrist + 0.02), y, 0, 0.075, 0.030, 0.050), 0.03],
        ...[-0.036, 0, 0.036].map(finger => [`hand${side}`,
          capsule(s * (wrist + 0.06), y, finger, s * (wrist + 0.27 - Math.abs(finger)), y - 0.02, finger * 1.9, 0.019, 0.009), 0.014]),
        [`hand${side}`, capsule(s * (wrist - 0.01), y, 0.03, s * (wrist + 0.09), y - 0.02, 0.125, 0.018, 0.009), 0.014],
        [`shin${side}`, capsule(s * 0.085, knee, 0.02, s * 0.085, knee + 0.03, 0.10, 0.044, 0.012), 0.04],
        [`foot${side}`, capsule(s * 0.085, ankle + 0.06, -0.01, s * 0.085, ankle - 0.03, 0.0, 0.034, 0.042), 0.03],
        [`foot${side}`, capsule(s * 0.085, ankle - 0.035, -0.02, s * 0.10, ankle - 0.055, 0.235, 0.044, 0.012), 0.03],
      ]),
      ...arms(joints, [0.058, 0.036], [0.036, 0.046]), ...legs(joints, [0.076, 0.044], [0.046, 0.032]),
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 WET = vec3(0.09, 0.13, 0.52), WASH = vec3(0.10, 0.38, 0.86), THIN = vec3(0.34, 0.86, 0.90), PAPER = vec3(0.98, 0.94, 0.86);
  prepare(0.12);
  vec3 p = vRest;
  float side = abs(p.x);
  // The ink thins out toward hands and feet, in flat washes with wet edges.
  float reach = max((side - 0.14) / 0.95, (-p.y - 0.05) / 1.25) + (noise3(p * vec3(14.0, 14.0, 30.0)) - 0.5) * 0.22;
  color = WET; id = 0.20;
  if (reach > 0.24) { color = WASH; id = 0.24; }
  if (reach > 0.62) { color = THIN; id = 0.28; }
  // Dry brush: bare paper shows in streaks along the limb.
  vec3 grain = side > 0.2 && p.y > 0.3 ? p * vec3(7.0, 70.0, 70.0) : p * vec3(70.0, 7.0, 70.0);
  if (reach > 0.12 && noise3(grain) > 0.80) color = PAPER;
  if (p.y > 0.57 && side < 0.2) {
    float face = length((p - vec3(0.0, 0.725, 0.13)) / vec3(0.092, 0.122, 0.10)) + (noise3(p * 40.0) - 0.5) * 0.10;
    if (face < 1.0) { color = PAPER; id = 0.60; }
    else if (p.z < -0.17) { color = p.z < -0.27 ? THIN : WASH; id = p.z < -0.27 ? 0.28 : 0.24; }
  }
  neonRim(color, glow);
}`,
    ribbons: [[-0.06, 0], [0.06, 2.6]].map(([x, phase]) => ribbon({
      joint: 'chest', at: [x, 0.06, -0.09], pull: 0.22, length: 1.1, width: [0.040, 0.012], depth: [0.022, 0.006], sides: 6,
      wave: 1.5, drift: x * 4, phase, turns: 1,
      surface: /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  brushSize = 0.09;
  float wet = vRest.x + (noise3(vRest * vec3(9.0, 3.0, 1.0)) - 0.5) * 0.3;
  color = wet < 0.35 ? vec3(0.09, 0.13, 0.52) : wet < 0.75 ? vec3(0.10, 0.38, 0.86) : vec3(0.34, 0.86, 0.90);
  id = wet < 0.35 ? 0.20 : wet < 0.75 ? 0.24 : 0.28;
}`,
    })),
  };
}

export const CAST = {
  courier: courier(), lamplighter: lamplighter(), skater: skater(),
  mechanic: mechanic(), billposter: billposter(), inkling: inkling(),
};
