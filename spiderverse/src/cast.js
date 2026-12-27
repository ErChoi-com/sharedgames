// The cast: original characters, as data. figure.js turns one into a body that can take any pose.
//
// A character has:
//   name, about   who it is
//   joints        rest position of the 16 shared joints: arms out, facing +z, in metres. [parent, x, y, z]
//   parts         the body: [joint that moves it, distance function, how softly it melts into the parts before it]
//   box           [min, max] corners of a space that holds all parts in the rest pose
//   sole          how far the ground lies below the foot joints, in metres; 0.10 when left out
//   fine          joints that deserve a finer grid of their own: [{ joint, box, cell }]. Head, hands and feet
//   clothes       GLSL for inkMaterial, painted by rest position, so every seam is a crisp drawn line
//   ribbons       optional cloth or hair that flies in the wind; see `ribbon`
//
// How they are drawn: a new `id` draws a dark line, so a body keeps to a few of them (skin, hair, cloth, shoes).
// Everything else, from seams to eyelids, is a stroke painted in a deeper shade of its own colour.

// ---- Skeleton and shapes ----

const SIDES = [['L', 1], ['R', -1]];
const bothSides = build => SIDES.flatMap(([side, s]) => build(side, s));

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

// Math.hypot is many times slower, and a body asks for millions of these.
const length2 = (x, y) => Math.sqrt(x * x + y * y);
const length3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

function melt(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
const carve = (shape, hole, k) => -melt(-shape, hole, k);

function capsule(ax, ay, az, bx, by, bz, ra, rb) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2));
    return length3(x - ax - t * dx, y - ay - t * dy, z - az - t * dz) - (ra + t * (rb - ra));
  };
}

function ellipsoid(cx, cy, cz, rx, ry, rz) {
  const smallest = Math.min(rx, ry, rz);
  return (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const k = length3(px / rx, py / ry, pz / rz);
    const g = length3(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
    return g < 1e-6 ? -smallest : k * (k - 1) / g;
  };
}

function box(cx, cy, cz, hx, hy, hz, round) {
  return (x, y, z) => {
    const qx = Math.abs(x - cx) - hx + round, qy = Math.abs(y - cy) - hy + round, qz = Math.abs(z - cz) - hz + round;
    return length3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
}

// A round bar with flat ends, as wide as you like at either end: rod, disc, cone, wheel.
function frustum(ax, ay, az, bx, by, bz, ra, rb, round = 0.01) {
  const length = length3(bx - ax, by - ay, bz - az);
  const ux = (bx - ax) / length, uy = (by - ay) / length, uz = (bz - az) / length;
  const slope = length / length2(length, rb - ra);
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const along = px * ux + py * uy + pz * uz;
    const t = Math.min(1, Math.max(0, along / length));
    const out = (Math.sqrt(Math.max(0, px * px + py * py + pz * pz - along * along)) - ra - t * (rb - ra)) * slope + round;
    const past = Math.abs(along - length / 2) - length / 2 + round;
    return Math.min(Math.max(out, past), 0) + length2(Math.max(out, 0), Math.max(past, 0)) - round;
  };
}

// An upright block whose half width and half depth change from bottom to top: folded paper.
function prism(cx, cz, bottomY, topY, [bottomX, bottomZ], [topX, topZ], round = 0.004) {
  const height = topY - bottomY;
  const slopeX = height / length2(height, topX - bottomX), slopeZ = height / length2(height, topZ - bottomZ);
  return (x, y, z) => {
    const t = (y - bottomY) / height;
    const qx = (Math.abs(x - cx) - bottomX - t * (topX - bottomX)) * slopeX + round;
    const qz = (Math.abs(z - cz) - bottomZ - t * (topZ - bottomZ)) * slopeZ + round;
    const qy = Math.abs(y - (bottomY + topY) / 2) - height / 2 + round;
    return length3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
}

// A cushion of cloth: a flat round disc square to `axis`. Laid across a limb it is one fold.
function cushion([cx, cy, cz], [nx, ny, nz], radius, half) {
  const size = length3(nx, ny, nz);
  return (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const a = (px * nx + py * ny + pz * nz) / size;
    const b = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - a * a));
    const k = length2(a / half, b / radius), g = length2(a / (half * half), b / (radius * radius));
    return g < 1e-6 ? -half : k * (k - 1) / g;
  };
}

// An oval hoop facing +z: hood edge, goggles, monocle. `lean` pushes its top back.
function hoop(cx, cy, cz, rx, ry, thick, lean = 0) {
  return (x, y, z) => {
    const px = x - cx, py = y - cy, pz = z - cz + lean * (y - cy);
    const k = length2(px / rx, py / ry), g = length2(px / (rx * rx), py / (ry * ry));
    return length2(g < 1e-6 ? -Math.min(rx, ry) : k * (k - 1) / g, pz) - thick;
  };
}

// Thick cloth lying around the neck, lower in front.
const cowl = (cy, radius, thick) => (x, y, z) => length2(length2(x, z * 1.08) - radius, y - cy + z * 0.22) - thick;

// A bent bar through points [x, y, z, radius]: a lock of hair, a strap, a finger.
function bend(points) {
  const bars = points.slice(1).map((b, i) => capsule(...points[i].slice(0, 3), ...b.slice(0, 3), points[i][3], b[3]));
  if (bars.length === 1) return bars[0];
  return (x, y, z) => {
    let d = 1e3;
    for (const bar of bars) d = Math.min(d, bar(x, y, z));
    return d;
  };
}

// The same points with rounder corners: twice as many, bent through the old ones.
const rounded = points => points.flatMap((b, i) => {
  if (i === points.length - 1) return [b];
  const a = points[i - 1] ?? b, c = points[i + 1], d = points[i + 2] ?? c;
  return [b, b.map((_, k) => (9 * (b[k] + c[k]) - a[k] - d[k]) / 16)];
});

const flatten = (shape, amount) => (x, y, z) => shape(x, y, z / amount) * Math.min(1, amount);
const hollow = (shape, hole) => (x, y, z) => Math.max(shape(x, y, z), -hole(x, y, z));
const above = (shape, height, tilt = 0) => (x, y, z) => Math.max(shape(x, y, z), (height + tilt * z - y) / length2(1, tilt));
// The same shape lying along an arm: its bottom at the shoulder end, its top at the hand end.
const sideways = (shape, s, shoulderY) => (x, y, z) => shape(y - shoulderY, s * x, z);

// ---- Limbs ----

/**
 * A limb through stations [distance along it, radius, forward, up or outward]. `folds` are cushions of bunched cloth
 * at [distance, radius, half thickness]; each leans the other way from the one before, as cloth does.
 */
const sleeve = (joints, part, stations, folds = [], soft = 0.03) => bothSides((side, s) => {
  const y = joints.armL[2];
  const at = ([along, r, z = 0, up = 0]) => [s * along, y + up, z, r];
  return [
    ...stations.slice(1).map((station, i) => [part + side, bend([at(stations[i]), at(station)]), i ? soft : soft * 2]),
    ...folds.map(([along, r, half, z = 0], i) => [part + side, cushion([s * along, y - 0.003, z], [s, i % 2 ? -0.28 : 0.24, i % 2 ? 0.30 : -0.26], r, half), 0.014]),
  ];
});
const trouser = (part, x, stations, folds = [], soft = 0.03) => bothSides((side, s) => {
  const at = ([y, r, z = 0, out = 0]) => [s * (x + out), y, z, r];
  return [
    ...stations.slice(1).map((station, i) => [part + side, bend([at(stations[i]), at(station)]), soft]),
    ...folds.map(([y, r, half, z = 0], i) => [part + side, cushion([s * x, y, z], [i % 2 ? 0.22 * s : -0.18 * s, 1, i % 2 ? 0.34 : -0.28], r, half), 0.014]),
  ];
});

// Index to little finger: [place across the palm, fan, bend of each joint in degrees, length of each bone].
const FINGERS = [
  [0.0365, 0.26, [2, 10, 10], [0.040, 0.030, 0.021]],
  [0.0125, 0.07, [16, 24, 18], [0.044, 0.034, 0.022]],
  [-0.0120, -0.10, [28, 32, 22], [0.041, 0.031, 0.021]],
  [-0.0350, -0.30, [30, 30, 20], [0.034, 0.025, 0.018]],
];

/** A strong, slightly oversized hand: slab of a palm, fat thumb, and fingers that hang loose, the first almost straight. */
const hands = (j, size = 1.2, { curl = 1, fingers = 1 } = {}) => bothSides((side, s) => {
  const [, wrist, y] = j.handL, RAD = Math.PI / 180;
  const at = (reach, up, forward) => [s * (wrist - 0.02 + reach * size), y + up * size, forward * size];
  const bar = (...points) => bend(points.map(([reach, up, forward, r]) => [...at(reach, up, forward), r * size]));
  // Three bones to a finger. They fan out, so that air shows between them.
  const finger = ([z, splay, angles, bones]) => {
    const points = [[0.086, 0.003, z, 0.0142]];
    let bent = 0;
    bones.forEach((bone, i) => {
      const [reach, up, forward] = points[i];
      bent += angles[i] * curl * RAD;
      points.push([reach + Math.cos(bent) * bone * fingers, up - Math.sin(bent) * bone * fingers, forward + splay * bone, [0.0138, 0.0124, 0.0098][i]]);
    });
    return bar(...points);
  };
  const palm = prism(0, 0, 0, 0.100, [0.019, 0.028], [0.021, 0.048], 0.017);
  return [
    [`hand${side}`, bar([-0.05, 0, 0, 0.025], [0.02, 0, 0, 0.026]), 0.01],
    [`hand${side}`, (x, py, z) => palm((py - y) / size, (s * x - wrist + 0.02) / size, z / size) * size, 0.02],
    [`hand${side}`, bar([0.086, 0.002, -0.033, 0.0155], [0.090, 0.004, 0.033, 0.0165]), 0.012],
    ...FINGERS.map(([z, splay, ...rest]) => [`hand${side}`, finger([z, splay, ...rest]), 0.003]),
    ...FINGERS.map(([z]) => [`hand${side}`, ellipsoid(...at(0.088, 0.010, z), 0.0125 * size, 0.0105 * size, 0.0110 * size), 0.007]),   // knuckles
    [`hand${side}`, bar([0.020, -0.004, 0.022, 0.0205], [0.054, -0.012, 0.058, 0.0175]), 0.014],
    [`hand${side}`, bar([0.054, -0.012, 0.058, 0.0170], [0.086, -0.020, 0.080, 0.0150], [0.112, -0.030, 0.088, 0.0112]), 0.006],
  ];
});

/** A chunky high shoe. The sole is a footprint with thickness: narrow heel, wide ball. */
const shoes = (j, wide = 1.08, { high = 0.10, sole = 0.024 } = {}) => bothSides((side, s) => {
  const [, x, y] = j.footL, foot = `foot${side}`;
  const at = (px, py, pz, r) => [s * (x + px * wide), y + py, pz * wide, r * wide];
  const heel = [s * x, -0.040 * wide], ball = [s * (x + 0.010 * wide), 0.135 * wide];
  const print = capsule(heel[0], 0, heel[1], ball[0], 0, ball[1], 0.054 * wide, 0.070 * wide);
  return [
    [foot, bend([at(0, 0.004, -0.034, 0.053), at(0.004, -0.020, 0.075, 0.057), at(0.010, -0.034, 0.140, 0.054)]), 0.01],
    [foot, bend([at(0, 0.052, 0.012, 0.050), at(0.005, 0.004, 0.100, 0.043)]), 0.03],
    [foot, frustum(s * x, y + 0.01, -0.018, s * x, y + high, -0.024, 0.055 * wide, 0.062 * wide, 0.016), 0.02],
    [foot, bend([at(0, 0.060, 0.050, 0.020), at(0, high + 0.022, 0.058, 0.019)]), 0.012],
    [foot, (px, py, pz) => {
      const out = print(px, 0, pz) + 0.008, past = Math.abs(py - (y - 0.101 + sole)) - sole + 0.008;
      return Math.min(Math.max(out, past), 0) + length2(Math.max(out, 0), Math.max(past, 0)) - 0.008;
    }, 0.003],
  ];
});

// Boxes for the finer grids. Hands and feet are the same for everyone; a head brings its own hat.
const fineGrids = (j, headBox, hand = 1.2, shoe = 1.08) => [
  { joint: 'head', box: headBox, cell: 0.005 },
  ...bothSides((side, s) => {
    const [, wrist, y] = j.handL, near = wrist - 0.02 - 0.09 * hand, far = wrist - 0.02 + 0.21 * hand;
    const [, x, ankle] = j.footL;
    return [
      { joint: `hand${side}`, cell: 0.005, box: [[Math.min(s * near, s * far), y - 0.115 * hand, -0.085 * hand], [Math.max(s * near, s * far), y + 0.045 * hand, 0.115 * hand]] },
      { joint: `foot${side}`, cell: 0.008, box: [[s * x - 0.115 * shoe, ankle - 0.215, -0.13 * shoe], [s * x + 0.115 * shoe, ankle + 0.20, 0.245 * shoe]] },
    ];
  }),
];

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

const glsl = value => Number(value).toFixed(5);
const glslVector = values => `vec${values.length}(${values.map(glsl).join(', ')})`;

const PAINT = /* glsl */`
void prepare(float daubSize) {
  key = cameraKey();
  brushAt = vRest;
  brushSize = daubSize;
}
float oval(vec2 p, vec2 center, vec2 radius) { return length((p - center) / radius); }
// How much of this pixel lies inside, where d is below zero. Keeps painted edges clean at any size.
float inside(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0); }
void fill(inout vec3 color, float d, vec3 ink) { color = mix(color, ink, inside(d)); }
vec3 deeper(vec3 color) { return color * vec3(0.62, 0.52, 0.66); }
vec3 paler(vec3 color) { return color + (vec3(1.0, 0.97, 0.88) - color) * 0.42; }
// A seam: a stroke in a deeper shade, with a lit lip beside it. d is the distance to it, in metres.
void seam(inout vec3 color, float d) {
  vec3 own = color;
  fill(color, abs(d - 0.0042) - 0.0014, mix(own, paler(own), 0.6));
  fill(color, abs(d) - 0.0024, deeper(own));
}
// Thread: short stitches along a seam. at runs along it, in metres.
void stitches(inout vec3 color, float d, float at, vec3 thread) {
  fill(color, max(abs(d) - 0.0016, (abs(fract(at / 0.014) - 0.5) - 0.30) * 0.014), thread);
}
// Cloth is never one colour: large soft changes of hue, and a paler bloom where it is worn.
vec3 cloth(vec3 color, float wear) {
  float big = noise3(vRest * 7.0 + 3.0), small = noise3(vRest * 21.0);
  color *= mix(vec3(0.88, 0.84, 1.00), vec3(1.08, 1.04, 0.94), big * 0.7 + small * 0.3);
  return mix(color, paler(color), smoothstep(0.58, 0.72, small * 0.6 + big * 0.4) * wear);
}
// Tilts the surface as if it had this height (metres), without any more geometry.
void bump(float height) {
  vec3 dx = dFdx(vWorld), dy = dFdy(vWorld);
  vec3 a = cross(dy, n), b = cross(n, dx);
  float area = dot(dx, a);
  vec3 slope = sign(area) * (dFdx(height) * a + dFdy(height) * b);
  slope *= min(1.0, abs(area) * 0.9 / max(length(slope), 1e-12));
  n = normalize(abs(area) * n - slope);
}
// Folds that run around a limb. limb is (metres along, angle around); amount 0..1 is how bunched the cloth is here.
void folds(inout vec3 color, vec2 limb, float amount, float seed) {
  float lean = limb.x + sin(limb.y + seed) * 0.018;
  float h = noise3(vec3(lean * 34.0, cos(limb.y) * 0.9 + seed, sin(limb.y) * 0.9));
  bump(smoothstep(0.25, 0.75, h) * 0.020 * amount);
  color = mix(color, deeper(color), falling(0.30, 0.36, h) * 0.55 * amount);
}
float near(float x, float at, float reach) { float d = (x - at) / reach; return exp(-d * d); }
// Knitted ribs: across counts the ribs.
void knit(inout vec3 color, float across) {
  float rib = abs(fract(across) - 0.5) * 2.0;
  float clear = falling(0.12, 0.40, min(fwidth(across), 1.0));   // too fine to see: leave it out
  color = mix(color, deeper(color), mix(0.18, smoothstep(0.62, 0.85, rib) * 0.6, clear));
  bump((1.0 - rib * rib) * 0.0024 * clear);
}
`;

// Where on a limb a point lies: metres along it, angle around it.
const limbPaint = (j, hand = 1.2) => /* glsl */`
vec2 armAt(vec3 p) { return vec2(abs(p.x), atan(p.y - ${glsl(j.armL[2])}, p.z)); }
// The drawing on a hand: a line between fingers, a stroke over each knuckle and joint.
void handLines(inout vec3 color, vec3 p) {
  vec3 q = vec3(abs(p.x) - ${glsl(j.handL[1] - 0.02)}, p.y - ${glsl(j.armL[2])}, p.z) / ${glsl(hand)};
  float past = max(q.x - 0.086, 0.0);
  if (q.z > 0.056 + past * 0.3) return;                                  // the thumb
  vec3 own = color, ink = deeper(deeper(color));
  float a = abs(q.z - 0.0245 - past * 0.165), b = abs(q.z - 0.0003 + past * 0.015), c = abs(q.z + 0.0235 + past * 0.20);
  float gap = min(a, min(b, c));
  fill(color, max(gap - 0.0016 * smoothstep(0.070, 0.105, q.x), 0.072 - q.x), ink);
  if (q.y > -0.004) {
    float bow = gap * gap * 9.0;
    fill(color, max(abs(q.x - 0.0965 - bow) - 0.0011, 0.0050 - gap), mix(own, ink, 0.75));
    fill(color, max(abs(q.x - 0.1290 + bow) - 0.0009, 0.0060 - gap), mix(own, ink, 0.6));
  }
}
vec2 legAt(vec3 p) { return vec2(p.y, atan(abs(p.x) - ${glsl(j.footL[1])}, p.z)); }
vec2 trunkAt(vec3 p) { return vec2(p.y, atan(p.x, p.z)); }
// Laces, eyelets, toe cap, heel tab and sole of a shoe. p is measured from the ankle.
void shoe(inout vec3 color, inout float id, vec3 p, vec3 body, vec3 trim, vec3 lace, vec3 rubber) {
  float side = abs(p.x) - 0.006;
  color = cloth(body, 0.2); gloss = 0.7;
  float toe = p.z - 0.128 + p.x * p.x * 9.0;
  fill(color, -toe, trim);
  seam(color, toe);
  float heel = p.z + 0.022 + max(p.y, 0.0) * 0.25;
  fill(color, heel, trim);
  seam(color, heel);
  float tongue = max(abs(p.x) - 0.020 - max(p.y, 0.0) * 0.06, 0.018 - p.z);
  if (p.z > 0.0 && p.y > -0.03) {
    fill(color, max(tongue, p.z - 0.120), mix(body, trim, 0.35) * 0.8);
    float rung = abs(fract((p.y * 1.1 - p.z * 0.55) / 0.024) - 0.5) * 0.024;
    fill(color, max(rung - 0.0068, max(abs(p.x) - 0.034, p.z - 0.118)), lace);
  }
  // A swoop of our own: a rising wedge with a cut in it.
  float wedge = max(abs(p.y + 0.016 - p.z * 0.28) - 0.011 - p.z * 0.05, max(p.z - 0.100, -p.z));
  fill(color, max(wedge, 0.030 - abs(p.x)), trim);
  if (p.y < -0.053) {
    color = rubber; id += 0.03; gloss = 0.25;
    fill(color, abs(p.y + 0.071) - 0.0045, trim);
    if (p.y < -0.090) color = deeper(rubber);
  }
}
`;

// ---- Heads ----
//
// A face is built twice from one design: sculpted in metres, and painted on the sculpture. Both use the head's own
// space: the origin lies between the eyes, the chin at y -0.115, the crown at y 0.13; x is mirrored.

const FACE = {
  at: [0, 0.735, 0.022], size: 1.06,
  jaw: 1, chin: 1, cheeks: 1, brow: 1,                 // strength of the big planes
  nose: { long: 1, wide: 1, out: 0 },
  skin: [0.78, 0.48, 0.33], blush: [0.95, 0.30, 0.26], freckles: 0,
  eye: { x: 0.0345, y: 0.003, half: 0.0290, open: 0.36, low: 0.46, slant: 0.12, iris: [0.10, 0.62, 0.62], size: 0.62, gaze: [0.08, 0.08], lash: 1, shadow: null },
  brows: { color: [0.10, 0.06, 0.16], y: 0.043, thick: 0.0062, tilt: 0.10, arch: 0.007, lift: 0 },   // lift raises one brow
  mouth: { y: -0.0665, half: 0.027, curve: 6, tilt: 0.05, open: 0, lip: [0.66, 0.26, 0.26], full: 1 },
};
const design = changes => Object.fromEntries(Object.entries(FACE).map(([key, usual]) => [key,
  usual.constructor === Object ? { ...usual, ...changes[key] } : changes[key] ?? usual]));

function sculptFace({ at, size, jaw, chin, cheeks, brow, nose, eye, mouth }) {
  const skull = ellipsoid(0, 0.030, -0.012, 0.084, 0.100, 0.102), front = ellipsoid(0, -0.022, 0.028, 0.068, 0.084, 0.064);
  const corner = ellipsoid(0.040 * jaw, -0.066, 0.010, 0.026, 0.030, 0.036), tip = ellipsoid(0, -0.101, 0.060, 0.022 * chin, 0.016, 0.022);
  const cheek = ellipsoid(0.047 * cheeks, -0.024, 0.060, 0.021, 0.018, 0.022);
  const ridge = capsule(0.010, 0.032, 0.086, 0.062, 0.038, 0.060, 0.010 * brow, 0.009 * brow);
  const socket = ellipsoid(eye.x, eye.y, 0.108, eye.half * 1.08, 0.021, 0.020), ball = ellipsoid(eye.x, eye.y, 0.062, 0.030, 0.026, 0.0235);
  const bottom = -0.031 * nose.long;
  const bridge = capsule(0, 0.024, 0.085, 0, bottom, 0.111 + nose.out, 0.0085, 0.0135 * nose.wide);
  const wing = ellipsoid(0.0125 * nose.wide, bottom - 0.003, 0.102 + nose.out * 0.6, 0.0095 * nose.wide, 0.0085, 0.012);
  const muzzle = ellipsoid(0, -0.064, 0.068, 0.036, 0.028, 0.023);
  const upper = ellipsoid(0, mouth.y + 0.0045, 0.0895, mouth.half * 0.92, 0.0062 * mouth.full, 0.0105);
  const lower = ellipsoid(0, mouth.y - 0.0065 - mouth.open * 0.010, 0.0875, mouth.half * 0.74, 0.0075 * mouth.full, 0.0115);
  const gap = ellipsoid(0, mouth.y - mouth.open * 0.004, 0.102, mouth.half * 0.9, 0.0012 + mouth.open * 0.008, 0.012);
  const reach = 0.02;
  return (wx, wy, wz) => {
    const x = Math.abs(wx - at[0]) / size, y = (wy - at[1]) / size, z = (wz - at[2]) / size;
    let d = melt(skull(x, y, z), front(x, y, z), 0.045);
    if (d > 0.09) return (d - reach) * size;            // far off the rest cannot matter
    d = melt(d, corner(x, y, z), 0.040);
    d = melt(d, tip(x, y, z), 0.034);
    d = melt(d, cheek(x, y, z), 0.026);
    d = melt(d, muzzle(x, y, z), 0.022);
    d = melt(d, ridge(x, y, z), 0.018);
    d = carve(d, socket(x, y, z), 0.012);
    d = melt(d, ball(x, y, z), 0.003);
    d = melt(d, bridge(x, y, z), 0.014);
    d = melt(d, wing(x, y, z), 0.007);
    d = melt(d, upper(x, y, z), 0.008);
    d = melt(d, lower(x, y, z), 0.007);
    return carve(d, gap(x, y, z), 0.004) * size;
  };
}
const ears = ({ at: [x, y, z], size }) => [1, -1].map(s =>
  ['head', ellipsoid(x + s * 0.086 * size, y - 0.004 * size, z - 0.012 * size, 0.013 * size, 0.031 * size, 0.021 * size), 0.008]);
const neck = ({ at: [x, y, z], size }, low, radius = 0.046) =>
  ['head', capsule(x, low, z - 0.030, x, y - 0.075 * size, z - 0.012, radius * 1.12, radius), 0.018];

/** GLSL `face(color, glow, p)`: paints the design on the sculpture. p is the rest position. Figure.express sets the uniforms. */
const paintFace = ({ at, size, skin, blush, freckles, eye, brows, mouth, nose }) => /* glsl */`
// Set by Figure.express: uEyes (open, lower lid raised, where it looks), uBrows (raised, outer end up), uMouth (open, smile, width).
vec3 faceAt(vec3 p) { return (p - ${glslVector(at)}) / ${glsl(size)}; }
// Below 1 on the front of the face, for telling it from whatever frames it.
float faceEdge(vec3 p) { vec3 f = faceAt(p); return length(vec2(f.x / mix(0.060, 0.094, smoothstep(-0.12, 0.0, f.y)), (f.y - 0.005) / 0.128)); }
// A pen stroke from a to b, thickest in the middle.
float stroke(vec2 p, vec2 a, vec2 b, float thick) {
  float t = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0.0, 1.0);
  // From afar a pen presses harder, or the expression is lost.
  float press = min(length(fwidth(p)) * 0.4, 0.004);
  return length(p - mix(a, b, t)) - (thick + press) * sin(3.14159 * mix(0.06, 0.94, t));
}
void face(inout vec3 color, inout float glow, vec3 p) {
  const vec3 SKIN = ${glslVector(skin)}, BLUSH = ${glslVector(blush)}, LIP = ${glslVector(mouth.lip)}, BROW = ${glslVector(brows.color)};
  const vec3 INK = vec3(0.09, 0.04, 0.12);
  vec3 shade = SKIN * vec3(0.66, 0.50, 0.60), light = SKIN + (vec3(1.0, 0.95, 0.84) - SKIN) * 0.38;
  vec3 f = faceAt(p);
  float m = abs(f.x), away = sign(f.x);
  gloss = 0.10; helped = 0.85; head = 1.0;
  color = SKIN * mix(vec3(0.97, 0.93, 1.0), vec3(1.03), noise3(p * 16.0));
  if (abs(f.x) > 0.080 && f.z < 0.02) { fill(color, oval(f.zy, vec2(-0.010, -0.002), vec2(0.011, 0.018)) - 1.0, shade); return; }
  if (f.z < 0.0) return;
  // The big planes, cut with a knife: temple, below the cheekbone, below the jaw.
  fill(color, max(0.066 - m - (f.y - 0.02) * 0.12, 0.010 - f.y), mix(SKIN, shade, 0.45));
  float hollow_ = dot(vec2(m, f.y) - vec2(0.066, -0.026), normalize(vec2(-0.62, 0.55)));
  fill(color, max(max(hollow_, dot(vec2(m, f.y) - vec2(0.040, -0.070), normalize(vec2(-0.75, -0.42)))), -0.200 - f.y), mix(SKIN, shade, 0.24));
  // Warm cheeks and nose, laid on as printed dots.
  vec2 cell = mat2(0.8, 0.6, -0.6, 0.8) * f.xy / 0.0026;
  float warm = max(1.0 - oval(vec2(m, f.y), vec2(0.049, -0.026), vec2(0.026, 0.017)), 0.8 - oval(f.xy, vec2(0.0, -0.026), vec2(0.022, 0.012)));
  float ink = smoothstep(0.0, 0.8, warm);
  color = mix(color, BLUSH, ink * 0.16);
  float dotted = falling(0.25, 0.6, length(fwidth(cell)));
  fill(color, (length(fract(cell) - 0.5) - ink * 0.50) * step(0.02, ink) + step(ink, 0.02), mix(color, BLUSH, 0.24 * dotted));
  ${freckles ? /* glsl */`
  vec2 spot = floor(vec2(m, f.y) / 0.0085), at = (fract(vec2(m, f.y) / 0.0085) - 0.5) - (vec2(hash(spot), hash(spot + 7.0)) - 0.5) * 0.6;
  if (oval(vec2(m, f.y), vec2(0.036, -0.022), vec2(0.032, 0.013)) < 1.0) fill(color, length(at) - 0.13 - 0.10 * hash(spot + 3.0), mix(SKIN, shade, 0.8));` : ''}
  // Nose: one side in shade, the underside dark, a light on the tip.
  const float TIP = ${glsl(-0.031 * nose.long)}, WIDE = ${glsl(nose.wide)};
  fill(color, max(max(0.0045 - f.x, f.x - 0.0125 * WIDE - max(0.0, -f.y) * 0.18), max(f.y - 0.026, TIP - 0.001 - f.y)), mix(SKIN, shade, 0.55));
  fill(color, oval(f.xy, vec2(0.0, TIP - 0.0125), vec2(0.022 * WIDE, 0.0062)) - 1.0, mix(SKIN, shade, 0.75));
  fill(color, oval(vec2(m, f.y), vec2(0.0072 * WIDE, TIP - 0.0105), vec2(0.0042 * WIDE, 0.0022)) - 1.0, mix(shade, INK, 0.7));
  fill(color, oval(f.xy, vec2(-0.0030, TIP + 0.0055), vec2(0.0042, 0.0060)) - 1.0, light);
  fill(color, max(abs(f.x + 0.0030) - 0.0016, abs(f.y - 0.004) - 0.012), mix(SKIN, light, 0.7));

  // Three strokes of the pen: a frown line, the bridge of the nose, and one round the nostril.
  vec3 pen_ = mix(shade, INK, 0.45);
  fill(color, stroke(f.xy, vec2(-0.0050, 0.049), vec2(-0.0068, 0.032), 0.0011), pen_);
  fill(color, stroke(f.xy, vec2(0.0092, 0.022), vec2(0.0100 + 0.002 * WIDE, -0.012), 0.0012), pen_);
  fill(color, stroke(f.xy, vec2(0.0150, TIP + 0.008) * vec2(WIDE, 1.0), vec2(0.0205 * WIDE, TIP - 0.006), 0.0012), pen_);

  // Mouth
  float half_ = ${glsl(mouth.half)} * uMouth.z, curve = ${glsl(mouth.curve)} + uMouth.y, wide = ${glsl(mouth.open)} + uMouth.x;
  float w = f.x / half_, arc = ${glsl(mouth.y)} + f.x * f.x * curve + f.x * ${glsl(mouth.tilt)};
  float full = 1.0 - w * w, open = 0.017 * wide * max(full, 0.0);
  float bow = 0.0082 * ${glsl(mouth.full)} * pow(max(full, 0.0), 0.7) - 0.0030 * exp(-w * w * 40.0);
  fill(color, oval(f.xy, vec2(0.0, ${glsl(mouth.y - 0.0205)} - wide * 0.014), vec2(0.016, 0.0040)) - 1.0, mix(SKIN, shade, 0.6));
  if (m < half_ * 1.25 && abs(f.y - arc) < 0.04) {
    fill(color, max(f.y - arc - bow, arc - f.y), deeper(LIP));
    fill(color, max(arc - open - 0.0098 * ${glsl(mouth.full)} * max(full, 0.0) - f.y, f.y - arc + open), LIP);
    fill(color, oval(f.xy, vec2(-0.005, ${glsl(mouth.y - 0.0055)} - wide * 0.019), vec2(0.0075, 0.0017)) - 1.0, paler(LIP));
    if (open > 0.0005) {
      float hole = max(f.y - arc, arc - open - f.y);
      fill(color, hole, vec3(0.24, 0.02, 0.12));
      fill(color, max(hole, oval(f.xy, vec2(0.0, arc - open * 1.15), vec2(0.014, 0.0055)) - 1.0), vec3(0.88, 0.26, 0.32));
      fill(color, max(hole + 0.0005, arc - min(open * 0.52, 0.0065) - f.y), vec3(1.0, 0.98, 0.93));
    }
    float pen = 0.0013 * (0.6 + 0.8 * abs(w)) * falling(0.95, 1.22, abs(w));
    fill(color, abs(f.y - arc) - pen, INK);
  }
  fill(color, max(abs(length(vec2(m - half_, f.y - ${glsl(mouth.y)} - half_ * half_ * curve)) - 0.0072) - 0.0009, half_ + 0.0045 - m), shade);

  // Eyes
  vec2 e = (vec2(m, f.y) - vec2(${glsl(eye.x)}, ${glsl(eye.y)})) / ${glsl(eye.half)};
  e.y -= e.x * ${glsl(eye.slant)};
  float bent = pow(min(abs(e.x), 1.0), 2.3);
  float raised = ${glsl(eye.open)} * (1.0 - bent), low = -${glsl(eye.low)} * (1.0 - bent) * (1.0 - uEyes.y);
  float lid = mix(low + 0.04, raised, uEyes.x) + max(e.x - 1.0, 0.0) * 0.55;
  float unit = ${glsl(eye.half)};
  fill(color, (oval(e, vec2(0.10, 0.30), vec2(1.32, 1.02)) - 1.0) * 0.02, mix(SKIN, shade, 0.40));
  fill(color, max(max(e.y - max(lid, raised) - 0.40, lid - e.y), abs(e.x) - 1.0) * unit, ${eye.shadow ? glslVector(eye.shadow) : 'mix(SKIN, light, 0.35)'});
  float white = max(max(e.y - lid, low - e.y), abs(e.x) - 1.0) * unit;
  fill(color, white, vec3(0.99, 0.97, 0.93));
  float seen = inside(white);
  if (seen > 0.0) {
    vec2 look = vec2(e.x * away, e.y) - vec2(${eye.gaze.map(glsl).join(', ')}) - uEyes.zw;
    float r = length(look) / ${glsl(eye.size)};
    const vec3 IRIS = ${glslVector(eye.iris)};
    vec3 eyeball = color;
    fill(eyeball, max(e.y - lid, lid - 0.20 - e.y) * unit, vec3(0.66, 0.62, 0.80));    // the lid's shadow
    // Two tones, a pupil and one light.
    fill(eyeball, (r - 1.0) * 0.015, IRIS * 0.38);
    fill(eyeball, max(r - 0.86, length(look / ${glsl(eye.size)} - vec2(0.0, 0.50)) * -1.0 + 0.62) * 0.015, IRIS);
    fill(eyeball, (r - 0.46) * 0.015, INK * 0.6);
    fill(eyeball, (length(look - vec2(-0.20, 0.22)) - 0.155) * unit, vec3(1.0));
    color = mix(color, eyeball, seen);
    gloss = 0.0;
    glow = max(glow, seen * 0.16);
  }
  float corner = smoothstep(-1.1, 1.0, e.x);
  float lash = max(max(lid - 0.02 - e.y, e.y - lid - mix(0.14, 0.32, corner) * ${glsl(eye.lash)} * falling(1.0, 1.42, e.x)), max(e.x - 1.40, -1.04 - e.x));
  fill(color, lash * unit, INK);
  fill(color, max(abs(e.y - low + 0.03) - 0.045 * corner, max(-0.2 - e.x, e.x - 1.0)) * unit, mix(shade, INK, 0.6));
  fill(color, max(abs(e.y - max(lid, raised) - 0.42) - 0.045, abs(e.x - 0.05) - 0.92) * unit, mix(shade, INK, 0.25));
  // Brows: a loaded brush, thick by the nose and lifted off at the end.
  vec2 b = vec2(m - 0.037, f.y - ${glsl(brows.y)} - step(0.0, f.x) * ${glsl(brows.lift)} - uBrows.x);
  float sweep = clamp((b.x + 0.027) / 0.060, 0.0, 1.0);
  float hairs = (noise3(vec3(f.xy * vec2(240.0, 60.0) + vec2(f.y * 500.0 * away, 0.0), 4.0)) - 0.5) * 0.0022;
  float middle = b.x * (${glsl(brows.tilt)} + uBrows.y) - pow(b.x / 0.030, 2.0) * ${glsl(brows.arch)} + ${glsl(brows.arch * 0.5)};
  fill(color, max(abs(b.y - middle) - ${glsl(brows.thick)} * (1.0 - sweep * sweep * 0.85) + hairs, max(b.x - 0.034, -0.028 - b.x + hairs)), BROW);
}`;

/** GLSL `float name(p)`: the distance to bars bent through points, the same ones `bend` takes. */
function barPaint(name, bends) {
  const bars = bends.flatMap(points => points.slice(1).map((end, i) => [points[i], end]));
  const list = k => bars.map(bar => glslVector(bar[k])).join(', ');
  const count = bars.length, A = `${name}A`, B = `${name}B`;
  return /* glsl */`
const vec4 ${A}[${count}] = vec4[](${list(0)});
const vec4 ${B}[${count}] = vec4[](${list(1)});
float ${name}(vec3 p) {
  float best = 1e3;
  for (int i = 0; i < ${count}; i++) {
    vec3 along = ${B}[i].xyz - ${A}[i].xyz, off = p - ${A}[i].xyz;
    float t = clamp(dot(off, along) / dot(along, along), 0.0, 1.0);
    best = min(best, length(off - along * t) - mix(${A}[i].w, ${B}[i].w, t));
  }
  return best;
}`;
}

/**
 * Hair as one sculpted mass that ends in points. Each lock is a list of points [x, y, z, radius]; the last is its tip.
 * `merge` is how far locks melt into each other: large for a smooth mass, small for a shaggy beard.
 * Gives the part, and GLSL `hairAt(p, strand)`: the distance to the mass. strand.xyz points out of the lock
 * (constant along a hair); strand.w is the lock's number plus the way along it, 0 at the root to 1 at the tip.
 */
function hair(locks, merge = 0.014, lit = []) {
  const curves = locks.map(rounded);
  // Light strands: hair-thin curves on top of a few locks, moved sideways a little so that they do not sit in the middle.
  const strands = lit.map(([lock, aside, thick = 0.0030, from = 1, to = -1]) => {
    const points = curves[lock].slice(from, to);
    return points.map(([x, y, z, r], i) => {
      const [bx, by] = curves[lock][from + i - 1], turn = [by - y, x - bx, 0], size = length3(...turn) || 1;
      const swell = Math.sin(Math.PI * (i + 0.05) / (points.length - 0.9));
      return [x + turn[0] / size * aside * r, y + turn[1] / size * aside * r, z, Math.max(0.0003, thick * swell)];
    });
  });
  const masses = curves.map(points => {
    const [x0, y0, z0] = [0, 1, 2].map(k => points.reduce((sum, point) => sum + point[k], 0) / points.length);
    const reach = Math.max(...points.map(([x, y, z, r]) => length3(x - x0, y - y0, z - z0) + r));
    const shape = bend(points);
    // Too far away to melt with the others: a rough distance will do.
    return (x, y, z) => { const away = length3(x - x0, y - y0, z - z0) - reach; return away > 0.05 ? away : shape(x, y, z); };
  });
  const bars = curves.flatMap((points, which) => points.slice(1).map((end, i) => ({
    a: points[i], b: end, from: which + i / (points.length - 1) * 0.99, step: 0.99 / (points.length - 1),
  })));
  const list = pick => bars.map(bar => glslVector(pick(bar))).join(', ');
  const fine = strands.flatMap(points => points.slice(1).map((end, i) => [points[i], end]));
  const strandList = k => (fine.length ? fine : [[[9, 9, 9, 0], [9, 10, 9, 0]]]).map(bar => glslVector(bar[k])).join(', ');
  const count = Math.max(1, fine.length);
  return {
    parts: [['head', (x, y, z) => masses.reduce((d, mass) => melt(d, mass(x, y, z), merge), 1), 0.002]],
    paint: /* glsl */`
const vec4 HAIR_A[${bars.length}] = vec4[](${list(({ a }) => a)});
const vec4 HAIR_B[${bars.length}] = vec4[](${list(({ b }) => b)});
const vec2 HAIR_T[${bars.length}] = vec2[](${list(({ from, step }) => [from, step])});
float hairMelt(float a, float b) { float h = max(${glsl(merge)} - abs(a - b), 0.0) / ${glsl(merge)}; return min(a, b) - h * h * ${glsl(merge / 4)}; }
float hairAt(vec3 p, out vec4 strand) {
  float mass = 1.0, lock = 1.0, best = 1.0, which = 0.0;
  for (int i = 0; i < ${bars.length}; i++) {
    if (floor(HAIR_T[i].x) != which) { mass = hairMelt(mass, lock); lock = 1.0; which = floor(HAIR_T[i].x); }
    vec4 a = HAIR_A[i], b = HAIR_B[i];
    vec3 along = b.xyz - a.xyz, off = p - a.xyz;
    float t = clamp(dot(off, along) / dot(along, along), 0.0, 1.0);
    off -= along * t;
    float d = length(off) - mix(a.w, b.w, t);
    lock = min(lock, d);
    if (d < best) { best = d; strand = vec4(normalize(off), HAIR_T[i].x + HAIR_T[i].y * t); }
  }
  return hairMelt(mass, lock);
}
// The distance to the nearest light strand, seen straight down onto the head.
const vec4 LIT_A[${count}] = vec4[](${strandList(0)});
const vec4 LIT_B[${count}] = vec4[](${strandList(1)});
float litAt(vec3 p) {
  vec3 out_ = normalize(p - vec3(0.0, 0.755, 0.0));
  float best = 1.0;
  for (int i = 0; i < ${count}; i++) {
    vec3 along = LIT_B[i].xyz - LIT_A[i].xyz, off = p - LIT_A[i].xyz;
    along -= out_ * dot(along, out_);
    float deep = dot(off, out_);
    off -= out_ * deep;
    float t = clamp(dot(off, along) / max(dot(along, along), 1e-8), 0.0, 1.0);
    if (abs(deep) < 0.05) best = min(best, length(off - along * t) - mix(LIT_A[i].w, LIT_B[i].w, t));
  }
  return best;
}
// Where hair ends on the skin: a cut edge that single hairs run across.
float hairEdge(vec4 strand) { return 0.0022 + 0.0022 * step(0.55, noise3(strand.xyz * 3.5 + floor(strand.w) * 5.0)); }
// One flat mass, no shine. A few drawn strands follow the locks, and the ends may be dipped in another colour.
void hairPaint(inout vec3 color, vec4 strand, vec3 body, vec3 light, vec3 tip, float dipped) {
  head = 1.0;
  float lock = floor(strand.w), t = fract(strand.w);
  vec3 across = strand.xyz * 3.2 + lock * 5.0;
  float hairs = noise3(across), clear = falling(0.25, 0.9, length(fwidth(strand.xyz)) * 3.2);
  color = mix(body, body * vec3(0.72, 0.68, 0.80), falling(0.36, 0.46, hairs) * 0.7 * clear);
  fill(color, litAt(vRest), light);
  color = mix(color, tip, smoothstep(0.0, 0.05, t - dipped - (hairs - 0.5) * 0.35));
  gloss = 0.0;
}`,
  };
}

// ---- The courier ----

function courier() {
  const joints = skeleton();
  const looks = design({
    at: [0, 0.740, 0.030], size: 1.10, skin: [0.80, 0.50, 0.33], freckles: 1, nose: { long: 0.92, wide: 0.95 },
    eye: { iris: [0.02, 0.66, 0.62], open: 0.52 }, brows: { color: [0.13, 0.07, 0.22], tilt: 0.12, lift: 0.004 },
    mouth: { curve: 9, tilt: 0.10, lip: [0.70, 0.27, 0.25] },
  });
  // The fringe is combed over the forehead: every lock lies on the skull, a little lifted in the middle.
  const combed = ([root, tip, low], thick = 0.021) => [0, 0.33, 0.68, 1].map(t => {
    const x = root + (tip - root) * t ** 1.25, y = 0.872 + (low - 0.872) * t;
    const skull = Math.sqrt(Math.max(0.12, 1 - (x / 0.0924) ** 2 - ((y - 0.773) / 0.110) ** 2));
    return [x, y, 0.017 + 0.112 * skull + 0.012 * Math.sin(Math.PI * Math.min(1, t + 0.15)), Math.max(0.0012, thick * (1 - t) ** 0.8)];
  });
  const fringe = hair([
    ...[[0.066, 0.058, 0.772, 0.020], [0.052, 0.022, 0.752, 0.024], [0.032, 0.004, 0.792, 0.022], [0.018, -0.026, 0.748, 0.026], [0.000, -0.036, 0.790, 0.022], [-0.016, -0.068, 0.744, 0.026], [-0.036, -0.070, 0.780, 0.022]].map(([root, tip, low, thick]) => combed([root, tip, low], thick)),
    combed([0.074, 0.086, 0.744], 0.018), combed([-0.052, -0.086, 0.738], 0.020),
    [[-0.078, 0.830, 0.078, 0.018], [-0.096, 0.770, 0.074, 0.015], [-0.095, 0.710, 0.082, 0.009], [-0.082, 0.664, 0.098, 0.001]],
    [[0.080, 0.826, 0.076, 0.016], [0.098, 0.770, 0.070, 0.014], [0.095, 0.724, 0.080, 0.008], [0.088, 0.690, 0.092, 0.001]],
  ], 0.011, [[1, 0.4, 0.0024, 1, -2], [3, 0.1, 0.0036], [4, -0.5, 0.0018, 2, -1], [9, 0.2, 0.0024, 2, -1]]);
  const SNOOD_AT = [0, 0.600, 0.026], SNOOD = [0.108, 0.043, 0.090];
  const hood = ellipsoid(0, 0.752, -0.030, 0.150, 0.172, 0.160), peak = capsule(0, 0.82, -0.09, 0, 0.73, -0.205, 0.090, 0.030);
  const visor = rounded([[-0.136, 0.838, 0.022, 0.010], [-0.112, 0.866, 0.052, 0.021], [-0.050, 0.898, 0.080, 0.026], [0.050, 0.898, 0.080, 0.026], [0.112, 0.866, 0.052, 0.021], [0.136, 0.838, 0.022, 0.010]]);
  const strap = s => [[s * 0.095, 0.575, -0.090, 0.022], [s * 0.112, 0.572, 0.030, 0.021], [s * 0.118, 0.480, 0.118, 0.020], [s * 0.123, 0.340, 0.136, 0.018], [s * 0.130, 0.250, 0.118, 0.012]];
  return {
    name: 'Relay',
    about: 'A rooftop courier in a yellow hood, visor pushed up, who knows every short cut over the city and none through it.',
    joints,
    box: [[-1.02, -1.14, -0.36], [1.02, 1.00, 0.30]],
    fine: fineGrids(joints, [[-0.20, 0.46, -0.27], [0.20, 0.97, 0.22]], 1.22, 1.12),
    parts: [
      ['hips', ellipsoid(0, -0.055, 0, 0.152, 0.110, 0.118), 0.04],
      ['hips', flatten(frustum(0, -0.060, 0, 0, 0.004, 0, 0.158, 0.166, 0.018), 0.80), 0.01],
      ['spine', ellipsoid(0, 0.080, 0.004, 0.186, 0.092, 0.148), 0.015],
      ['spine', capsule(0, 0.10, 0, 0, 0.24, 0, 0.140, 0.140), 0.05],
      ['chest', ellipsoid(0, 0.355, 0.004, 0.198, 0.180, 0.142), 0.06],
      ['chest', capsule(-0.115, 0.488, -0.012, 0.115, 0.488, -0.012, 0.082, 0.082), 0.05],
      ...bothSides((side, s) => [['chest', capsule(s * 0.09, 0.430, 0.040, s * 0.205, 0.468, 0.018, 0.090, 0.078), 0.05]]),   // fills the hollow before the arm
      ['spine', cushion([0.02, 0.165, 0.004], [0.16, 1, 0.12], 0.172, 0.030), 0.03],
      ['chest', cowl(0.556, 0.100, 0.040), 0.012],
      ['chest', box(0, 0.315, -0.205, 0.138, 0.185, 0.080, 0.045), 0.008],
      ['chest', box(0, 0.235, -0.285, 0.098, 0.080, 0.030, 0.025), 0.006],
      ['chest', capsule(-0.120, 0.520, -0.200, 0.120, 0.520, -0.200, 0.050, 0.050), 0.008],
      ['chest', bend(strap(1)), 0.016], ['chest', bend(strap(-1)), 0.016],
      ['head', hollow((x, y, z) => melt(hood(x, y, z), peak(x, y, z), 0.05), ellipsoid(0, 0.738, 0.165, 0.128, 0.165, 0.180)), 0.02],
      ['head', hoop(0, 0.742, 0.048, 0.122, 0.150, 0.021, 0.22), 0.016],
      ['head', sculptFace(looks), 0.003],
      neck(looks, 0.53),
      ['head', ellipsoid(...SNOOD_AT, ...SNOOD), 0.002],                         // a knitted snood fills the hood below the jaw
      ...fringe.parts,
      ['head', bend(visor), 0.004],
      ...sleeve(joints, 'arm', [[0.185, 0.090, -0.006], [0.260, 0.088, -0.004, 0.004], [0.440, 0.068]], [[0.385, 0.079, 0.020], [0.425, 0.084, 0.022]]),
      ...sleeve(joints, 'fore', [[0.465, 0.070], [0.540, 0.078, -0.002, 0.004], [0.625, 0.082], [0.660, 0.056]], [[0.490, 0.084, 0.020], [0.600, 0.092, 0.026], [0.642, 0.088, 0.022]]),
      ...bothSides((side, s) => [[`fore${side}`, frustum(s * 0.655, 0.49, 0, s * 0.700, 0.49, 0, 0.060, 0.054, 0.012), 0.004],
        [`fore${side}`, frustum(s * 0.694, 0.49, 0, s * 0.728, 0.49, 0, 0.046, 0.052, 0.010), 0.004]]),
      ...hands(joints, 1.22),
      ...trouser('leg', 0.104, [[-0.06, 0.098, -0.004], [-0.20, 0.101, 0.010, 0.006], [-0.40, 0.080, 0.010], [-0.50, 0.074, 0.012]], [[-0.440, 0.086, 0.022, 0.004], [-0.485, 0.089, 0.022, 0.008]]),
      ...trouser('shin', 0.110, [[-0.53, 0.074, 0.010], [-0.66, 0.080, -0.014], [-0.80, 0.078, -0.012], [-0.86, 0.060, -0.012]], [[-0.555, 0.086, 0.020], [-0.775, 0.090, 0.026, -0.012], [-0.822, 0.096, 0.028, -0.010]]),
      ...bothSides((side, s) => [
        [`leg${side}`, box(s * 0.196, -0.330, 0.006, 0.022, 0.078, 0.062, 0.016), 0.010],
        [`leg${side}`, box(s * 0.202, -0.262, 0.006, 0.024, 0.022, 0.066, 0.012), 0.006],
        [`shin${side}`, frustum(s * 0.110, -0.915, -0.014, s * 0.110, -0.845, -0.012, 0.058, 0.066, 0.012), 0.004],
      ]),
      ...shoes(joints, 1.12),
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.22)}${paintFace(looks)}${fringe.paint}${barPaint('visorAt', [visor])}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 YELLOW = vec3(1.0, 0.68, 0.06), PINK = vec3(1.0, 0.13, 0.40), NAVY = vec3(0.13, 0.14, 0.40), RIB = vec3(0.90, 0.42, 0.05);
  const vec3 TEAL = vec3(0.03, 0.60, 0.62), PAPER = vec3(0.98, 0.94, 0.86), DARK = vec3(0.09, 0.06, 0.20), VISOR = vec3(0.20, 0.95, 0.95);
  prepare(0.075);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.20;
  if (p.y > max(0.592 - p.z * 0.24, side > 0.095 ? 0.618 : 0.0) && side < 0.22) {                                     // ---- head
    float opening = length((p - vec3(0.0, 0.738, 0.165)) / vec3(0.128, 0.165, 0.180));
    vec4 strand;
    float lock = hairAt(p, strand);
    vec2 band = vec2(p.x, p.y - 0.898 + p.x * p.x * 3.4);
    if (visorAt(p) < 0.0035 && lock > 0.004) {
      color = DARK; id = 0.50; gloss = 1.0;                              // the visor, pushed up
      float pane = max(abs(band.y + 0.001) - 0.016, side - 0.100);
      fill(color, pane, VISOR);
      fill(color, max(pane, abs(fract((p.x + band.y * 0.9) * 9.0) - 0.62) * 0.11 - 0.014), vec3(0.85, 1.0, 1.0));
      fill(color, max(pane, band.y + 0.010), VISOR * vec3(0.2, 0.62, 0.8));
      glow = inside(pane) * 0.25;
    } else if (lock < hairEdge(strand)) {
      id = 0.60;
      hairPaint(color, strand, vec3(0.13, 0.08, 0.27), vec3(0.40, 0.30, 0.72), PINK, 0.86);
    } else if (opening < 1.03 && length((p - ${glslVector(SNOOD_AT)}) / ${glslVector(SNOOD)}) < 1.03) {
      color = cloth(RIB * vec3(0.80, 0.70, 0.90), 0.0); id = 0.44; gloss = 0.0;
      knit(color, atan(p.x, p.z + 0.03) * 5.0);
    } else if (opening < 0.972) {
      id = 0.40;
      face(color, glow, p);
    } else if (opening < 1.03) {
      color = vec3(0.30, 0.11, 0.20); id = 0.40; gloss = 0.0;                    // lining, in shade
    } else {
      color = cloth(YELLOW, 0.3);
      float hem = abs(length((p.xy - vec2(0.0, 0.742)) / vec2(0.150, 0.178)) - 1.0) * 0.16;
      if (p.z > 0.0) { seam(color, hem - 0.004); stitches(color, hem - 0.013, atan(p.x, p.y - 0.742) * 0.16, PAPER); }
      seam(color, side - 0.052 + (p.y - 0.80) * 0.10);
      fill(color, max(abs(p.y - 0.846 + (p.z - 0.03) * 0.25) - 0.013, p.z - 0.03), DARK);   // visor strap
      folds(color, vec2(p.y * 0.7 - p.z * 0.6, trunk.y), near(p.y, 0.62, 0.07) * 0.8, 2.0);
    }
  } else if (side > 0.20 && p.y > 0.30) {                                // ---- arms
    color = cloth(YELLOW, 0.5);
    folds(color, arm, 0.25 + near(arm.x, 0.46, 0.09) + near(arm.x, 0.63, 0.04) * 0.8, 1.0);
    float turn = arm.y * 0.08;
    seam(color, p.y - 0.485 + sin(arm.x * 12.0) * 0.002);
    if (arm.x < 0.42) {
      fill(color, abs(arm.x - 0.318) - 0.030, PAPER);                    // reflective band with our arrows
      float arrow = abs(fract((turn - abs(arm.x - 0.318)) / 0.042) - 0.5) * 0.042 - 0.0075;
      fill(color, max(arrow, abs(arm.x - 0.318) - 0.021), PINK);
      seam(color, arm.x - 0.232); stitches(color, arm.x - 0.241, turn, PAPER);
    }
    // Elbow patch, quilted.
    float patch_ = (oval(vec2(arm.x, p.y), vec2(0.462, 0.500), vec2(0.056, 0.050)) - 1.0) * 0.05;
    if (p.z < 0.02) { fill(color, patch_, RIB); stitches(color, patch_ + 0.006, turn + arm.x, PAPER); }
    if (arm.x > 0.655 && arm.x < 0.693) { color = cloth(RIB, 0.0); knit(color, arm.y * 6.0); }
    if (arm.x > 0.693) { helped = 0.55;                                                 // gloves
      color = cloth(PINK, 0.2); id = 0.30; gloss = 0.55;
      if (arm.x < 0.727) { color = DARK; fill(color, max(abs(arm.x - 0.711) - 0.006, 0.03 - p.z), PAPER); }
      vec2 back = vec2(arm.x - 0.830, p.z);
      if (p.y > 0.49) {
        fill(color, abs(oval(back, vec2(0.0), vec2(0.030, 0.045)) - 1.0) * 0.03 - 0.002, deeper(PINK));
        fill(color, max(abs(back.x - 0.004 + abs(back.y) * 0.8) - 0.0055, abs(back.y) - 0.026), PAPER);
        fill(color, max(abs(back.x - 0.020 + abs(back.y) * 0.8) - 0.0055, abs(back.y) - 0.026), PAPER);
      } else fill(color, max(0.795 - arm.x, p.y - 0.476), mix(DARK, PINK, 0.25));   // grip on palm and fingertips
      if (arm.x > 0.735) handLines(color, p);
    }
  } else if (p.z < -0.118 && p.y > 0.11 && side < 0.18) {                // ---- pack
    color = cloth(TEAL, 0.4); id = 0.20; gloss = 0.55;
    if (p.y > 0.465) { color = cloth(PINK, 0.2); fill(color, abs(side - 0.075) - 0.010, DARK); fill(color, abs(side - 0.130) - 0.008, PAPER); }
    float flap = p.y - 0.345 - side * 0.10;
    seam(color, p.y > 0.46 ? 1.0 : flap); stitches(color, flap - 0.011, p.x, PAPER);
    if (flap > 0.0 && p.y < 0.465) {
      vec2 mark = vec2(abs(fract(p.x / 0.052 + 0.5 - abs(p.y - 0.408) / 0.052) - 0.5) * 0.052, p.y - 0.408);
      fill(color, max(mark.x - 0.0095, max(abs(mark.y) - 0.030, side - 0.080)), YELLOW);
    } else if (p.y < 0.33) {
      fill(color, max(side - 0.018, abs(p.y - 0.305) - 0.022), DARK);
      fill(color, max(side - 0.011, abs(p.y - 0.300) - 0.008), PAPER);
      seam(color, abs(p.y - 0.235) - 0.055);
      fill(color, max(abs(p.y - 0.268) - 0.0035, side - 0.085), PINK);
    }
  } else if (p.y > -0.012) {                                             // ---- jacket
    color = cloth(YELLOW, 0.45);
    folds(color, trunk, near(p.y, 0.09, 0.07) * 0.9 + near(p.y, 0.20, 0.06) * 0.6 + 0.12, 3.0);
    if (p.z > 0.0 && p.y < 0.525) {
      fill(color, max(p.y - 0.395 + side * 0.18, 0.352 - p.y - side * 0.18), PAPER);
      fill(color, max(abs(p.y - 0.372 + side * 0.18) - 0.006, 0.0), PINK);
      float pocket = max(abs(side - 0.095) - 0.044, abs(p.y - 0.095) - 0.038);
      seam(color, abs(pocket)); fill(color, max(pocket - 0.004, 0.106 - p.y), mix(YELLOW, RIB, 0.45)); stitches(color, pocket + 0.008, p.x + p.y, PAPER);
      fill(color, side - 0.0115, DARK);                                  // zip
      fill(color, max(side - 0.0055, abs(fract(p.y / 0.011) - 0.5) * 0.011 - 0.0032), PAPER);
      fill(color, max(side - 0.0075, abs(p.y - 0.452) - 0.018), PINK);
      stitches(color, side - 0.019, p.y, PAPER);
    }
    seam(color, p.z < 0.0 ? 1.0 : abs(p.y - 0.245 - side * 0.10) + step(0.18, side));
    if (p.y > 0.505 && side < 0.13) { folds(color, vec2(p.y + side * 0.2, trunk.y), 0.9, 7.0); if (p.y < 0.535) seam(color, p.y - 0.517); }
    // The strap runs down the chest and is sewn into the seam at the waist.
    float middle = abs(side - mix(0.132, 0.114, smoothstep(0.24, 0.42, p.y)));
    if (middle < 0.0215 && p.z > -0.03 && p.y > 0.232 && p.y < 0.608) {
      color = cloth(TEAL, 0.2); id = 0.20; gloss = 0.3;
      stitches(color, middle - 0.012, p.y, PAPER);
      fill(color, abs(p.y - 0.300) - 0.014, DARK); fill(color, abs(p.y - 0.300) - 0.005, PAPER);
    }
  } else if (p.y > -0.058 && side < 0.19) {
    color = cloth(RIB, 0.0); knit(color, trunk.y * 13.0);
  } else if (p.y > -0.850) {                                             // ---- trousers
    color = cloth(NAVY, 0.7); id = 0.16; gloss = 0.10;
    folds(color, leg, 0.12 + near(leg.x, -0.50, 0.08) + near(leg.x, -0.80, 0.06) + near(leg.x, -0.12, 0.06) * 0.7, 4.0);
    float outer = p.z + 0.004;
    if (side > 0.105) {
      fill(color, abs(outer) - 0.017, PINK); fill(color, abs(abs(outer) - 0.026) - 0.003, PAPER);
      if (side > 0.176 && p.y < -0.232 && p.y > -0.42) {                 // side pocket
        color = cloth(NAVY * 1.25, 0.6);
        seam(color, p.y + 0.286); stitches(color, p.y + 0.294, p.z, PAPER);
        fill(color, max(abs(p.z - 0.006) - 0.008, abs(p.y + 0.276) - 0.018), PINK);
      }
    }
    float knee = max(abs(p.x) - 0.165, 0.055 - abs(p.x));
    if (p.z > 0.02) { float panel = abs(p.y + 0.520) - 0.078; fill(color, max(panel, knee), mix(NAVY, vec3(0.30, 0.36, 0.80), 0.5)); seam(color, abs(max(panel, knee))); }
  } else if (p.y > -0.905) {
    color = cloth(DARK, 0.0); knit(color, leg.y * 6.0); id = 0.16;
  } else {
    id = 0.24;
    shoe(color, id, vec3(side - 0.110, p.y + 0.980, p.z), PAPER, TEAL, PINK, YELLOW);
  }
}`,
    ribbons: [ribbon({
      joint: 'head', at: [0, -0.050, -0.09], width: [0.050, 0.10], length: 1.4,
      surface: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  prepare(0.09);
  brushAt = vec3(vRest.x, 0.0, 0.0);
  gloss = 0.1;
  color = vec3(1.0, 0.10, 0.36); id = 0.94;
  float across = vRest.y;
  fill(color, abs(fract(vRest.x * 4.0) - 0.5) * 0.25 - 0.024, vec3(0.98, 0.94, 0.86));
  fill(color, abs(fract(vRest.x * 4.0) - 0.5) * 0.25 - 0.008, vec3(0.03, 0.60, 0.62));
  color = mix(color, deeper(color), smoothstep(0.55, 0.8, noise3(vec3(across * 2.5, vRest.x * 1.5, 3.0))) * 0.5);
  if (vRest.x > 1.33) { color = vec3(0.98, 0.94, 0.86); if (abs(fract(across * 5.0) - 0.5) > 0.36) discard; }
}`,
    })],
  };
}

// ---- The lamplighter: a caped coat under a wide disc of hat ----

function lamplighter() {
  const joints = skeleton({ torso: 1.06, legs: 1.08 });
  const y = joints.armL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.724, 0.030], size: 1.08, skin: [0.76, 0.46, 0.31], jaw: 1.02, chin: 1.1, cheeks: 1.04, brow: 1.25,
    nose: { long: 1.22, wide: 1.0, out: 0.008 },
    eye: { iris: [0.86, 0.50, 0.08], open: 0.46, low: 0.42, slant: 0.05, size: 0.62, gaze: [-0.16, 0.04], lash: 0.7 },
    brows: { color: [0.16, 0.08, 0.10], y: 0.040, thick: 0.0075, tilt: 0.22, arch: 0.009, lift: 0.007 }, mouth: { curve: 3, tilt: 0.12, half: 0.022, full: 0.8 },
  });
  const whisker = s => [[s * 0.004, 0.676, 0.140, 0.0115], [s * 0.036, 0.664, 0.130, 0.0125], [s * 0.072, 0.668, 0.104, 0.0085], [s * 0.096, 0.692, 0.088, 0.0050], [s * 0.092, 0.712, 0.092, 0.0025]];
  const beard = hair([
    whisker(1), whisker(-1),
    [[0, 0.640, 0.106, 0.0130], [0, 0.606, 0.118, 0.0140], [0.002, 0.566, 0.126, 0.0025]],
    ...[1, -1].map(s => [[s * 0.014, 0.638, 0.102, 0.0110], [s * 0.017, 0.608, 0.110, 0.0110], [s * 0.010, 0.580, 0.118, 0.0025]]),
    ...[1, -1].map(s => [[s * 0.092, 0.790, 0.030, 0.014], [s * 0.095, 0.735, 0.036, 0.014], [s * 0.088, 0.680, 0.052, 0.003]]),
    ...[-0.075, -0.026, 0.026, 0.075].map(x => [[x, 0.800, -0.070, 0.030], [x * 1.15, 0.720, -0.098, 0.028], [x * 1.3, 0.660, -0.120, 0.002]]),
  ], 0.008);
  const monocle = [0.0400, 0.7265, 0.143];
  const tail = (s, phase) => ribbon({
    joint: 'hips', at: [s * 0.09, -0.02, -0.12], away: [s * 0.25, -0.75, -0.6], awayOf: 'hips', pull: 0.42,
    length: 0.95, width: [0.10, 0.19], drift: s * 0.12, wave: 0.7, phase, turns: 0.5, follow: true,
    surface: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  prepare(0.09);
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  gloss = 0.15;
  color = gl_FrontFacing ? vec3(0.90, 0.54, 0.10) : vec3(0.05, 0.45, 0.36); id = 0.12;
  color = mix(color, deeper(color), smoothstep(0.52, 0.75, noise3(vec3(vRest.y * 2.6, vRest.x * 1.4, 1.0))) * 0.55);
  fill(color, 0.022 - min(0.95 - vRest.x, (1.0 - abs(vRest.y)) * 0.15), vec3(0.98, 0.70, 0.18));
}`,
  });
  return {
    name: 'Orsolo Vane',
    about: 'A lamplighter who solves cases by the shadows people leave: caped green coat, dinner-plate hat, one amber monocle.',
    joints,
    box: [[-1.02, -1.20, -0.36], [1.02, 1.06, 0.34]],
    fine: fineGrids(joints, [[-0.33, 0.47, -0.33], [0.33, 1.01, 0.33]], 1.2, 1.12),
    parts: [
      ['hips', ellipsoid(0, -0.03, 0, 0.172, 0.130, 0.135), 0.04],
      ['spine', capsule(0, 0.03, 0, 0, 0.24, 0, 0.146, 0.142), 0.05],
      ['spine', flatten(frustum(0, 0.018, 0, 0, 0.076, 0, 0.158, 0.156, 0.014), 0.90), 0.006],
      ['chest', ellipsoid(0, 0.39, 0, 0.20, 0.19, 0.142), 0.06],
      ['chest', flatten(frustum(0, 0.285, 0.002, 0, 0.60, 0, 0.322, 0.110, 0.014), 0.74), 0.012],
      ...[-0.8, -0.27, 0.27, 0.8].map(a => ['chest', capsule(Math.sin(a) * 0.10, 0.56, Math.cos(a) * 0.075, Math.sin(a) * 0.305, 0.300, Math.cos(a) * 0.226, 0.010, 0.030), 0.03]),   // the cape falls in pleats
      ['chest', hollow(frustum(0, 0.555, -0.010, 0, 0.690, -0.022, 0.098, 0.146, 0.014), ellipsoid(0, 0.70, 0.115, 0.108, 0.135, 0.150)), 0.010],
      ['head', sculptFace(looks), 0.003], ...ears(looks), neck(looks, 0.54, 0.044),
      ...beard.parts,
      ['head', hoop(...monocle, 0.034, 0.034, 0.0055, -0.1), 0.002],
      ['head', frustum(0, 0.824, 0, 0.003, 0.850, -0.004, 0.288, 0.276, 0.012), 0.006],
      ['head', frustum(0, 0.838, -0.002, 0.016, 0.965, -0.026, 0.136, 0.112, 0.024), 0.014],
      ...sleeve(joints, 'arm', [[0.19, 0.086], [0.30, 0.084], [0.44, 0.070]], [[0.390, 0.082, 0.020], [0.432, 0.086, 0.022]]),
      ...sleeve(joints, 'fore', [[0.465, 0.072], [0.56, 0.078], [0.62, 0.080]], [[0.496, 0.086, 0.020], [0.570, 0.088, 0.022]]),
      ...bothSides((side, s) => [
        [`fore${side}`, frustum(s * 0.600, y, 0, s * 0.690, y, 0, 0.088, 0.112, 0.012), 0.004],
        [`fore${side}`, frustum(s * 0.680, y, 0, s * 0.722, y, 0, 0.050, 0.056, 0.012), 0.004],
      ]),
      ...hands(joints, 1.2),
      ...bothSides((side, s) => [
        [`leg${side}`, frustum(s * 0.082, -0.02, -0.004, s * 0.122, -0.350, 0.004, 0.128, 0.172, 0.016), 0.03],
        [`leg${side}`, capsule(s * 0.130, -0.10, 0.10, s * 0.150, -0.320, 0.150, 0.016, 0.030), 0.03],
        [`leg${side}`, capsule(s * 0.190, -0.10, 0.02, s * 0.262, -0.320, 0.030, 0.016, 0.032), 0.03],
        [`shin${side}`, frustum(s * 0.110, ankle + 0.090, -0.016, s * 0.110, ankle + 0.250, -0.014, 0.068, 0.084, 0.014), 0.006],
      ]),
      ...trouser('leg', 0.106, [[-0.20, 0.090], [-0.42, 0.078, 0.008], [-0.54, 0.070, 0.012]], [[-0.500, 0.083, 0.022, 0.006]]),
      ...trouser('shin', 0.110, [[-0.565, 0.070, 0.012], [-0.68, 0.076, -0.014], [ankle + 0.16, 0.062, -0.012]], [[-0.590, 0.082, 0.020], [-0.760, 0.080, 0.022, -0.012]]),
      ...shoes(joints, 1.12, { high: 0.09 }),
      ['hips', frustum(0.262, -0.215, 0.03, 0.262, -0.075, 0.03, 0.050, 0.038, 0.008), 0.006],
      ['hips', frustum(0.262, -0.082, 0.03, 0.262, -0.050, 0.03, 0.052, 0.022, 0.006), 0.004],
      ['hips', capsule(0.262, -0.055, 0.03, 0.15, 0.030, 0.02, 0.018, 0.018), 0.006],
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints)}${paintFace(looks)}${beard.paint}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 COAT = vec3(0.05, 0.47, 0.37), DEEP = vec3(0.04, 0.25, 0.29), MUSTARD = vec3(0.97, 0.63, 0.12);
  const vec3 CREAM = vec3(0.97, 0.91, 0.76), DARK = vec3(0.09, 0.06, 0.16), WINE = vec3(0.56, 0.08, 0.22), LEATHER = vec3(0.42, 0.18, 0.12);
  prepare(0.085);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.15;
  float brim = p.y - 0.824 - p.z * 0.154 + p.x * 0.115;
  vec4 strand;
  float lock = p.y > 0.55 && side < 0.14 ? hairAt(p, strand) : 1.0;
  vec3 lens_ = p - ${glslVector(monocle)};
  if (p.y > 0.70 && brim > -0.004) {                                     // ---- hat
    color = cloth(WINE, 0.25); id = 0.70; gloss = 0.25;
    float out_ = length(p.xz);
    if (vRestNormal.y < -0.4) { color = vec3(0.30, 0.07, 0.20); gloss = 0.05; seam(color, abs(out_ - 0.262)); stitches(color, out_ - 0.250, atan(p.x, p.z) * 0.3, MUSTARD); }
    else if (out_ < 0.150) {
      fill(color, abs(brim - 0.058) - 0.024, MUSTARD);
      fill(color, max(abs(brim - 0.058) - 0.024, abs(abs(p.x - p.z * 0.4 + 0.062) - 0.012) - 0.004), WINE);
      seam(color, brim - 0.030);
    } else { fill(color, 0.272 - out_, deeper(WINE)); stitches(color, out_ - 0.256, atan(p.x, p.z) * 0.3, MUSTARD); }
  } else if (lock < 0.0035) {
    id = 0.60;
    hairPaint(color, strand, vec3(0.86, 0.78, 0.66), vec3(1.0, 0.99, 0.92), vec3(0.98, 0.80, 0.48), 0.86);
  } else if (length(vec2(length(lens_.xy) - 0.034, lens_.z - 0.1 * lens_.y)) < 0.0095) {
    color = MUSTARD; id = 0.52; gloss = 1.0;
  } else if (p.y > 0.585 && p.z > -0.03 && side < 0.115 && faceEdge(p) < 1.06 || p.y > 0.70 && p.z > -0.02 && side < 0.12) {
    face(color, glow, p); id = 0.40;
    float lens = length(p.xy - ${glslVector(monocle.slice(0, 2))}) - 0.030;
    if (p.x > 0.0 && p.z > 0.088) {
      vec3 tinted = color * vec3(1.05, 0.86, 0.42) + vec3(0.20, 0.13, 0.0);
      fill(tinted, max(abs(p.x + p.y * 0.8 - 0.615) - 0.005, lens), vec3(1.0, 0.97, 0.80));
      color = mix(color, tinted, inside(lens));
      glow = max(glow, inside(lens) * 0.22);
    }
  } else if (p.y > 0.590 && length(p.xz + vec2(0.0, 0.015)) < 0.128 + (p.y - 0.60) * 0.4) {
    color = cloth(COAT, 0.2);                                            // the collar, lined in mustard
    if (dot(p.xz, vRestNormal.xz) < 0.0) { color = cloth(MUSTARD, 0.0); gloss = 0.1; }
    else { seam(color, abs(p.y - 0.665)); stitches(color, p.y - 0.654, trunk.y * 0.13, MUSTARD); }
  } else if (side > 0.605 && p.y > 0.3) { helped = 0.55;                                // ---- cuffs and gloves
    if (arm.x < 0.698 && length(p.yz - vec2(${glsl(y)}, 0.0)) > 0.058) {
      color = cloth(MUSTARD, 0.4);
      seam(color, abs(arm.x - 0.676)); stitches(color, arm.x - 0.666, arm.y * 0.1, WINE);
      if (p.z < 0.0) fill(color, length(vec2(abs(p.y - ${glsl(y)}) - 0.024, arm.x - 0.640)) - 0.0085, DARK);
    } else {
      color = cloth(CREAM, 0.0); id = 0.30; gloss = 0.35;
      if (arm.x > 0.735) handLines(color, p);
      if (arm.x < 0.732) color = mix(CREAM, MUSTARD, 0.35);
      folds(color, arm, 0.25, 5.0);
    }
  } else if (p.y > 0.272 && (side > 0.33 || length(vec2(p.x, p.z / 0.74)) > 0.13 + (0.60 - p.y) * 0.42 || p.y > 0.42)) {
    color = cloth(COAT, 0.4);                                            // ---- cape and sleeves
    float cape = length(vec2(p.x, p.z / 0.74)) - 0.13 - (0.60 - p.y) * 0.42;
    if (cape > 0.0 && side < 0.345 || p.y > 0.42 && side < 0.2) {
      float pleat = noise3(vec3(trunk.y * 3.2, p.y * 1.5, 4.0));
      color = mix(color, deeper(color), falling(0.36, 0.44, pleat) * falling(0.42, 0.57, p.y) * 0.6);
      if (vRestNormal.y < -0.6) color = deeper(MUSTARD);
      else {
        fill(color, p.y - 0.318, MUSTARD); fill(color, abs(p.y - 0.332) - 0.0035, MUSTARD);
        // Little flames along the hem.
        vec2 flame = vec2((fract(trunk.y * 3.5) - 0.5) * 0.085, p.y - 0.358);
        fill(color, length(vec2(flame.x, max(flame.y, 0.0) * 0.45 + min(flame.y, 0.0))) - 0.0105, MUSTARD);
      }
      if (p.z > 0.0) {
        seam(color, side); seam(color, abs(side - 0.036)); 
        float clasp = length(p.xy - vec2(0.0, 0.548));
        fill(color, clasp - 0.026, WINE); fill(color, clasp - 0.021, MUSTARD); fill(color, abs(clasp - 0.012) - 0.002, WINE);
      }
    } else {
      folds(color, arm, 0.3 + near(arm.x, 0.45, 0.10), 1.0);
      seam(color, p.y - ${glsl(y - 0.01)});
    }
  } else if (p.x > 0.198 && p.y > -0.23 && p.y < -0.045 && length(p.xz - vec2(0.262, 0.03)) < 0.060) {
    color = DARK; id = 0.50; gloss = 0.9;                                // ---- lantern
    float pane = max(abs(p.y + 0.142) - 0.044, abs(fract(atan(p.x - 0.262, p.z - 0.03) * 0.6366) - 0.5) - 0.40);
    fill(color, pane * 0.05, vec3(1.0, 0.72, 0.16));
    fill(color, max(pane * 0.05, abs(p.y + 0.150) - 0.022), vec3(1.0, 0.95, 0.62));
    glow = step(pane, 0.0);
  } else if (p.y > -0.372) {                                             // ---- coat
    color = cloth(COAT, 0.4);
    folds(color, vec2(p.y * 0.5, trunk.y), near(p.y, 0.13, 0.08) * 0.8, 3.0);
    if (p.y < 0.02) {
      float pleat = noise3(vec3(trunk.y * 3.6, p.y * 1.2, 9.0));
      color = mix(color, deeper(color), falling(0.34, 0.42, pleat) * falling(-0.14, 0.0, p.y) * 0.65);
      if (vRestNormal.y < -0.6) color = deeper(MUSTARD);
      else { fill(color, p.y + 0.318, MUSTARD); fill(color, abs(p.y + 0.302) - 0.0035, MUSTARD); }
    }
    if (p.z > 0.0) {
      seam(color, abs(p.x + 0.012 - (0.05 - p.y) * step(p.y, 0.05) * 0.10));
      vec2 button = vec2(abs(p.x) - 0.062, (fract((p.y - 0.10) / 0.070) - 0.5) * 0.070);
      if (p.y > 0.09) { fill(color, length(button) - 0.0125, MUSTARD); fill(color, length(button) - 0.0045, WINE); }
      float flap = max(abs(abs(p.x) - 0.130) - 0.045, abs(p.y + 0.085 + (abs(p.x) - 0.13) * 0.25) - 0.015);
      fill(color, flap, DEEP); seam(color, abs(flap));
    }
    if (abs(p.y - 0.047) < 0.032 && side < 0.20) {
      color = LEATHER; gloss = 0.8; id = 0.14;
      stitches(color, abs(p.y - 0.047) - 0.022, trunk.y * 0.15, MUSTARD);
      if (p.z > 0.0) { float buckle = max(abs(p.x) - 0.034, abs(p.y - 0.047) - 0.024); fill(color, buckle, MUSTARD); fill(color, buckle + 0.009, LEATHER); fill(color, max(abs(p.x - 0.008) - 0.018, abs(p.y - 0.047) - 0.003), MUSTARD); }
    }
  } else if (p.y > ${glsl(ankle + 0.245)}) {
    // Trousers. The stripes run round the leg by angle, so a bent knee cannot smear them.
    color = cloth(vec3(0.82, 0.70, 0.56), 0.5); id = 0.16;
    fill(color, (abs(fract(leg.y * 1.9099) - 0.5) - 0.10) * 0.03, mix(DEEP, CREAM, 0.25));
    folds(color, leg, 0.15 + near(leg.x, -0.55, 0.08), 4.0);
  } else {
    id = 0.24;
    vec3 q = vec3(side - 0.110, p.y - ${glsl(ankle)}, p.z);
    shoe(color, id, q, WINE, LEATHER, MUSTARD, vec3(0.30, 0.16, 0.16));
    if (q.y > 0.062) {                                                   // spats
      color = cloth(CREAM, 0.0); gloss = 0.3;
      if (side > 0.110) { seam(color, abs(p.z + 0.012)); fill(color, length(vec2(p.z - 0.006, (fract(q.y / 0.036) - 0.5) * 0.036)) - 0.0075, DARK); }
      fill(color, 0.228 - q.y, MUSTARD);
      folds(color, leg, 0.3, 6.0);
    }
  }
}`,
    ribbons: [tail(1, 0), tail(-1, 1.9)],
  };
}

// ---- The skater: balloon sleeves, wheels and a fountain of hair ----

function skater() {
  const joints = skeleton({ torso: 0.98, shoulders: 0.15, stance: 0.10, legs: 1.02 });
  const y = joints.armL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.714, 0.030], size: 1.10, skin: [0.60, 0.33, 0.22], blush: [1.0, 0.34, 0.24], jaw: 0.94, chin: 0.9, cheeks: 1.02,
    nose: { long: 0.86, wide: 1.18 },
    eye: { iris: [0.88, 0.48, 0.08], open: 0.39, half: 0.0295, slant: 0.16, size: 0.62, gaze: [-0.12, 0.08], lash: 1.25, shadow: [0.36, 0.86, 0.70] },
    brows: { color: [0.10, 0.08, 0.26], tilt: 0.16, arch: 0.010, thick: 0.0058, lift: 0.005 },
    mouth: { open: 1, curve: 11, half: 0.031, tilt: 0.06, lip: [0.86, 0.25, 0.26], full: 1.15 },
  });
  const curls = hair([
    // One heavy wave thrown over to the side, and the shorter hair it leaves behind.
    [[-0.066, 0.838, 0.072, 0.022], [-0.020, 0.872, 0.108, 0.027], [0.044, 0.858, 0.120, 0.026], [0.094, 0.808, 0.100, 0.018], [0.116, 0.742, 0.078, 0.001]],
    [[-0.070, 0.828, 0.082, 0.020], [-0.026, 0.850, 0.124, 0.024], [0.030, 0.836, 0.138, 0.023], [0.076, 0.798, 0.118, 0.015], [0.102, 0.744, 0.090, 0.001]],
    [[-0.072, 0.822, 0.084, 0.018], [-0.036, 0.834, 0.130, 0.019], [0.010, 0.822, 0.146, 0.017], [0.050, 0.796, 0.137, 0.010], [0.078, 0.762, 0.116, 0.001]],
    [[-0.064, 0.846, 0.060, 0.024], [0.000, 0.890, 0.074, 0.028], [0.070, 0.868, 0.080, 0.024], [0.108, 0.808, 0.058, 0.014], [0.118, 0.756, 0.050, 0.001]],
    [[-0.070, 0.818, 0.088, 0.014], [-0.048, 0.822, 0.124, 0.014], [-0.016, 0.812, 0.142, 0.011], [0.014, 0.792, 0.143, 0.001]],
    [[-0.076, 0.836, 0.066, 0.018], [-0.092, 0.806, 0.076, 0.016], [-0.102, 0.766, 0.074, 0.010], [-0.106, 0.722, 0.070, 0.001]],
    [[-0.074, 0.826, 0.082, 0.012], [-0.088, 0.798, 0.090, 0.010], [-0.094, 0.768, 0.086, 0.001]],
    ...[1, -1].map(s => [[s * 0.092, 0.700, 0.034, 0.013], [s * 0.101, 0.668, 0.044, 0.012], [s * 0.096, 0.636, 0.054, 0.007], [s * 0.106, 0.604, 0.060, 0.001]]),
    ...[-0.066, -0.022, 0.022, 0.066].map((x, i) => [[x * 0.5, 0.890, -0.050, 0.030], [x * 1.4, 0.800, -0.110, 0.030], [x * 1.3, 0.700, -0.104, 0.021], [x * 1.4, 0.655 - 0.014 * (i % 2), -0.084, 0.001]]),
  ], 0.018, [[0, 0.5, 0.0024, 1, -3], [1, 0.2, 0.0038, 2, -1], [2, -0.3, 0.0018, 1, -3], [9, 0.3, 0.0034], [11, -0.3, 0.0022, 2, -1]]);
  const band = rounded([[-0.112, 0.722, 0.004, 0.013], [-0.122, 0.810, -0.010, 0.013], [-0.088, 0.890, -0.020, 0.014], [0, 0.926, -0.024, 0.015], [0.088, 0.890, -0.020, 0.014], [0.122, 0.810, -0.010, 0.013], [0.112, 0.722, 0.004, 0.013]]);
  return {
    name: 'Kit Marimba',
    about: 'A roller-rink street dancer in balloon sleeves who skates on walls, with a ponytail taller than the DJ booth.',
    joints,
    box: [[-1.0, -1.24, -0.24], [1.0, 1.07, 0.29]],
    sole: 0.183,
    fine: fineGrids(joints, [[-0.20, 0.44, -0.21], [0.20, 1.05, 0.23]], 1.18, 1.10),
    parts: [
      ['hips', ellipsoid(0, -0.045, -0.006, 0.160, 0.120, 0.128), 0.04],
      ['spine', capsule(0, 0.03, 0, 0, 0.22, 0, 0.112, 0.102), 0.05],
      ['chest', ellipsoid(0, 0.360, 0, 0.162, 0.160, 0.124), 0.05],
      ['chest', flatten(frustum(0, 0.225, 0, 0, 0.275, 0, 0.172, 0.182, 0.018), 0.82), 0.015],
      ['chest', ellipsoid(0, 0.300, 0.002, 0.188, 0.070, 0.146), 0.02],
      ['chest', capsule(-0.09, 0.478, -0.01, 0.09, 0.478, -0.01, 0.076, 0.076), 0.05],
      ...bothSides((side, s) => [['chest', bend([[s * 0.090, 0.545, 0.030, 0.020], [s * 0.074, 0.470, 0.092, 0.019], [s * 0.058, 0.350, 0.122, 0.017], [s * 0.050, 0.245, 0.140, 0.016]]), 0.012]]),
      ...bothSides((side, s) => [['chest', capsule(s * 0.08, 0.420, 0.040, s * 0.190, 0.462, 0.016, 0.084, 0.080), 0.05]]),
      ['chest', cowl(0.530, 0.094, 0.030), 0.014],
      ['head', sculptFace(looks), 0.003], neck(looks, 0.50, 0.040),
      ['head', hollow(ellipsoid(0, 0.752, -0.010, 0.110, 0.120, 0.122), ellipsoid(0, 0.690, 0.165, 0.106, 0.130, 0.160)), 0.006],
      ...curls.parts,
      ['head', bend(band), 0.003],
      ['head', bend([[0, 0.900, -0.052, 0.040], [0, 0.945, -0.072, 0.036]]), 0.010],
      ['head', ellipsoid(0, 0.985, -0.086, 0.066, 0.052, 0.066), 0.008],
      ['head', cushion([0, 0.945, -0.072], [0, 1, -0.45], 0.054, 0.016), 0.004],
      ...bothSides((side, s) => [
        ['head', frustum(s * 0.094, 0.712, 0.004, s * 0.138, 0.712, 0.004, 0.050, 0.044, 0.012), 0.004],
        [`arm${side}`, ellipsoid(s * 0.300, y, 0, 0.150, 0.120, 0.118), 0.04],
        [`arm${side}`, cushion([s * 0.250, y, 0], [s, 0.24, -0.20], 0.114, 0.030), 0.02],
        [`arm${side}`, cushion([s * 0.352, y, 0], [s, -0.22, 0.22], 0.122, 0.030), 0.02],
        [`fore${side}`, ellipsoid(s * 0.552, y, 0, 0.125, 0.126, 0.124), 0.012],
        [`fore${side}`, cushion([s * 0.510, y, 0], [s, 0.22, 0.24], 0.126, 0.028), 0.02],
        [`fore${side}`, cushion([s * 0.600, y, 0], [s, -0.24, -0.20], 0.128, 0.030), 0.02],
        [`fore${side}`, frustum(s * 0.640, y, 0, s * 0.696, y, 0, 0.066, 0.056, 0.016), 0.006],
        [`leg${side}`, frustum(s * 0.084, -0.04, -0.004, s * 0.104, -0.230, 0, 0.118, 0.128, 0.014), 0.02],
        [`leg${side}`, cushion([s * 0.100, -0.232, 0], [s * 0.1, 1, 0], 0.132, 0.020), 0.006],
        [`shin${side}`, ellipsoid(s * 0.111, -0.535, 0.058, 0.052, 0.066, 0.034), 0.008],
        ...[[-0.720, 0.080], [-0.768, 0.088], [-0.818, 0.094], [-0.868, 0.096]].map(([at, r], i) =>
          [`shin${side}`, cushion([s * 0.111, at, -0.012], [s * (i % 2 ? 0.10 : -0.12), 1, i % 2 ? 0.14 : -0.10], r, 0.030), 0.008]),
      ]),
      ...sleeve(joints, 'arm', [[0.165, 0.080], [0.44, 0.062]]), ...sleeve(joints, 'fore', [[0.46, 0.062], [0.66, 0.046]]),
      ...hands(joints, 1.18),
      ...trouser('leg', 0.103, [[-0.06, 0.100], [-0.24, 0.096, 0.008, 0.004], [-0.44, 0.068, 0.012], [-0.52, 0.062, 0.014]]),
      ...trouser('shin', 0.110, [[-0.54, 0.062, 0.012], [-0.64, 0.068, -0.016], [-0.76, 0.060, -0.018], [-0.92, 0.048, -0.012]]),
      ...shoes(joints, 1.10, { high: 0.115 }),
      ...bothSides((side, s) => [-0.050, 0.150].flatMap(z => [
        [`foot${side}`, box(s * 0.115, ankle - 0.095, z, 0.030, 0.030, 0.030, 0.008), 0.004],
        [`foot${side}`, frustum(s * 0.115 - 0.076, ankle - 0.137, z, s * 0.115 + 0.076, ankle - 0.137, z, 0.046, 0.046, 0.012), 0.003],
      ])),
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.18)}${paintFace(looks)}${curls.paint}${barPaint('bandAt', [band])}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 CORAL = vec3(1.0, 0.34, 0.22), MINT = vec3(0.40, 0.92, 0.72), CREAM = vec3(1.0, 0.95, 0.84), DARK = vec3(0.12, 0.06, 0.22);
  const vec3 SKIN = ${glslVector(looks.skin)}, HAIR = vec3(0.06, 0.19, 0.58), STRAND = vec3(0.24, 0.62, 0.98), PLUM = vec3(0.42, 0.11, 0.50), LEMON = vec3(1.0, 0.84, 0.16);
  prepare(0.075);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.35;
  vec4 strand;
  float lock = p.y > 0.58 && side < 0.18 ? hairAt(p, strand) : 1.0;
  if (p.y > 0.560 - p.z * 0.24 && side < 0.2 && (p.y > 0.60 || length(p.xz) < 0.056 || p.y > 0.568 && p.z > 0.03 && side < 0.08)) {  // ---- head
    vec2 cup = p.yz - vec2(0.712, 0.004);
    if (side > 0.090 && length(cup) < 0.054 && lock > 0.003) {
      color = CREAM; id = 0.52; gloss = 0.9;                             // headphones
      float dial = length(cup);
      if (side > 0.130) { fill(color, dial - 0.034, CORAL); fill(color, dial - 0.022, LEMON); fill(color, abs(dial - 0.028) - 0.0016, CREAM); fill(color, max(abs(cup.x) - 0.003, dial - 0.016), CORAL); }
      else fill(color, 0.114 - side, DARK);
    } else if (bandAt(p) < 0.0035 && lock > 0.002) {
      color = LEMON; id = 0.52; gloss = 0.9;
      fill(color, abs(p.z + 0.016) - 0.004, CORAL);
    } else if (lock < hairEdge(strand)) {
      id = 0.60;
      hairPaint(color, strand, HAIR, STRAND, STRAND, 2.0);
    } else if (p.y > 0.900 && abs(p.y - 0.945 - (p.z + 0.072) * 0.45) < 0.017) {
      color = cloth(CORAL, 0.0); id = 0.52; gloss = 0.1;
      knit(color, atan(p.x, p.z + 0.072) * 2.5);
    } else if (p.y < 0.880 && (length((p - vec3(0.0, 0.752, -0.010)) / vec3(0.110, 0.120, 0.122)) < 0.965 || length((p - vec3(0.0, 0.690, 0.165)) / vec3(0.106, 0.130, 0.160)) < 1.02 || p.y < 0.640 && p.z > -0.05)) {
      id = 0.40;
      if (faceAt(p).y > -0.118 && p.z > 0.02) face(color, glow, p); else { color = cloth(SKIN, 0.0) * 0.86; gloss = 0.2; }
    } else {
      id = 0.60;
      color = HAIR; gloss = 0.0;
    }
  } else if (side > 0.69 && p.y > 0.3) { helped = 0.55;                                 // ---- hands
    color = SKIN * mix(0.94, 1.05, noise3(p * 20.0)); id = 0.40; gloss = 0.3;
    float glove = arm.x - 0.832;
    if (glove < 0.0) {
      color = cloth(DARK, 0.2); gloss = 0.6;
      fill(color, abs(glove + 0.004) - 0.0022, MINT);
      if (arm.x < 0.728) { color = cloth(MINT, 0.0); knit(color, arm.y * 5.0); }
      vec2 back = vec2(arm.x - 0.786, p.z);
      if (p.y > ${glsl(y)}) { fill(color, abs(length(back) - 0.022) - 0.0045, LEMON); fill(color, length(back) - 0.008, CORAL); }
    } 
    if (arm.x > 0.735) handLines(color, p);
  } else if (side > 0.18 && p.y > 0.3) {                                 // ---- sleeves
    color = cloth(CORAL, 0.4); gloss = 0.35;
    folds(color, arm, 0.35 + near(arm.x, 0.435, 0.05) + near(arm.x, 0.645, 0.03), 1.0);
    float turn = arm.y * 0.12;
    if (arm.x > 0.448) {                                                 // keys of a marimba round the forearm
      float key_ = abs(fract(arm.y * 2.2282) - 0.5) - 0.36;
      float bar = max(key_ * 0.055, abs(arm.x - 0.552) - 0.030 - 0.016 * sin(arm.y));
      fill(color, bar, CREAM); fill(color, max(length(vec2(fract(arm.y * 2.2282) - 0.5, 0.0)) * 0.055 - 0.004, abs(abs(arm.x - 0.552) - 0.020) - 0.004), CORAL);
    } else {
      fill(color, abs(p.y - ${glsl(y)} - 0.012) - 0.018, step(0.0, p.y - 0.4) * MINT); fill(color, abs(abs(p.y - ${glsl(y)} - 0.012) - 0.027) - 0.003, CREAM);
    }
    seam(color, abs(arm.x - 0.435));
    if (arm.x > 0.643) { color = cloth(MINT, 0.0); knit(color, arm.y * 6.0); }
  } else if (p.y > 0.222) {                                              // ---- jacket and top
    float front = side - 0.045 - (p.y - 0.25) * 0.135;
    if (p.z > 0.0 && front < 0.0 || p.y > 0.53) {
      color = cloth(CREAM, 0.0); gloss = 0.1;
      fill(color, abs(fract(p.y / 0.036) - 0.5) * 0.036 - 0.0068, mix(PLUM, CREAM, 0.15));
      if (p.y > 0.505) { color = cloth(MINT, 0.0); if (length(p.xz) > 0.084) knit(color, trunk.y * 7.0); else color = deeper(color); }
    } else {
      color = cloth(CORAL, 0.4); gloss = 0.35;
      folds(color, trunk, near(p.y, 0.30, 0.06) + 0.15, 3.0);
      if (p.z > 0.0) { fill(color, front - 0.007, LEMON); fill(color, abs(front - 0.012) - 0.0016, DARK); stitches(color, front - 0.024, p.y, CREAM);
        float badge = length(vec2(p.x - 0.118, p.y - 0.415)); fill(color, badge - 0.021, MINT); fill(color, abs(badge - 0.012) - 0.0025, PLUM); fill(color, badge - 0.0045, PLUM);
        seam(color, max(abs(p.y - 0.375 - side * 0.3), abs(p.x + 0.115) - 0.036)); }
      else {
        float disc = length(p.xy - vec2(0.0, 0.400));                    // a record on the back
        fill(color, disc - 0.088, DARK); fill(color, abs(fract(disc / 0.011) - 0.5) * 0.011 - 0.0009 + step(disc, 0.036) + step(0.084, disc), mix(DARK, CREAM, 0.35));
        fill(color, disc - 0.034, LEMON); fill(color, max(disc - 0.026, abs(p.y - 0.400) - 0.004), PLUM); fill(color, disc - 0.005, CREAM);
      }
      if (p.y < 0.268) { color = cloth(MINT, 0.0); knit(color, trunk.y * 13.0); }
    }
  } else if (p.y > 0.080) {
    color = SKIN * mix(0.94, 1.05, noise3(p * 14.0)); id = 0.40; gloss = 0.25;
    if (p.z > 0.0) { seam(color, max(abs(p.x), max(0.150 - p.y, p.y - 0.205))); fill(color, oval(p.xy, vec2(0.0, 0.134), vec2(0.0045, 0.0075)) - 1.0, deeper(SKIN)); }
  } else if (p.y > -0.252) {                                             // ---- shorts
    color = cloth(PLUM, 0.5); id = 0.16; gloss = 0.3;
    folds(color, leg, 0.15 + near(p.y, -0.10, 0.06) * 0.8, 4.0);
    if (p.y > 0.022) { color = LEMON; gloss = 0.8; stitches(color, abs(p.y - 0.050) - 0.020, trunk.y * 0.14, PLUM); if (p.z > 0.0) { float b = max(side - 0.024, abs(p.y - 0.050) - 0.020); fill(color, b, CREAM); fill(color, b + 0.008, PLUM); } }
    else {
      if (p.z > 0.0) { seam(color, max(side, p.y + 0.0)); seam(color, abs(p.y + 0.020 + (side - 0.05) * 0.8) + step(side, 0.05) + step(0.15, side)); }
      fill(color, max(abs(p.z) - 0.012, 0.11 - side), LEMON);
      if (p.y < -0.214) { color = cloth(MINT, 0.0); knit(color, leg.y * 9.0); }
    }
  } else if (p.y > -0.692) {                                             // ---- legs
    color = SKIN * mix(0.94, 1.06, noise3(p * 11.0)); id = 0.40; gloss = 0.35;
    vec2 pad = vec2(side - 0.111, p.y + 0.535);
    float edge = oval(pad, vec2(0.0), vec2(0.050, 0.062)) - 1.0;
    if (p.z > 0.052 && edge < 0.0) {
      color = LEMON; id = 0.46; gloss = 0.9;
      fill(color, abs(edge + 0.32) * 0.05 - 0.002, deeper(LEMON));
      fill(color, max(abs(pad.x) * 0.9 + pad.y * 0.5 - 0.012, -pad.y - 0.020), CORAL);
    } else if (abs(p.y + 0.535) < 0.014) { color = DARK; id = 0.46; }
  } else if (p.y > -0.905) {                                             // ---- leg warmers
    color = fract(p.y / 0.048 + 0.02) > 0.5 ? MINT : CREAM; id = 0.16; gloss = 0.1;
    color = cloth(color, 0.0); knit(color, leg.y * 7.0);
  } else {                                                               // ---- skates
    id = 0.24;
    vec3 q = vec3(side - 0.110, p.y - ${glsl(ankle)}, p.z);
    shoe(color, id, q, CREAM, CORAL, MINT, DARK);
    if (q.y < -0.100) {
      color = CORAL; gloss = 0.8; id = 0.30;
      vec2 hub = vec2(q.y + 0.137, min(abs(p.z + 0.050), abs(p.z - 0.150)));
      if (abs(side - 0.115) > 0.040 && length(hub) < 0.05) {
        color = LEMON;
        if (abs(side - 0.115) > 0.066) { fill(color, length(hub) - 0.026, CREAM); fill(color, length(hub) - 0.012, DARK); }
      }
    }
  }
}`,
    // The ponytail is one mass that comes apart into strands of different length.
    ribbons: [[0, 0, 0.90, 0.052, 0.082], [-0.10, 0.04, 0.98, 0.040, 0.056], [0.03, 0.10, 1.05, 0.036, 0.058], [0.11, -0.05, 0.93, 0.040, 0.054], [-0.17, 0.08, 0.84, 0.030, 0.040], [0.18, 0.06, 0.80, 0.028, 0.038]].map(([drift, phase, length, thick, belly], i) => ribbon({
      joint: 'head', at: [drift * 0.10, 0.395, -0.095], away: [0, 0.8, -0.6], awayOf: 'head', pull: 0.22,
      length, width: [thick, 0.0015], depth: [thick * 0.8, 0.0015], belly, sides: 8, wave: 0.85, drift: drift - 0.2, phase, turns: 0.5,
      surface: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  prepare(0.07);
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  gloss = 0.0; id = 0.60;
  const vec3 HAIR = vec3(0.06, 0.19, 0.58), STRAND = vec3(0.24, 0.62, 0.98);
  float t = vRest.x / ${glsl(length)}, hairs = noise3(vec3(vRest.y * 5.0, vRest.x * 0.8, ${glsl(i * 3 + 2)}));
  color = mix(HAIR, HAIR * vec3(0.72, 0.68, 0.80), falling(0.38, 0.48, hairs) * 0.7);
  float swell = sin(clamp((t - 0.06) / 0.8, 0.0, 1.0) * 3.14159);
  fill(color, abs(vRest.y - ${glsl([0.35, -0.2, 0.3, 0, 0.2, -0.3][i])} - 0.12 * sin(t * 5.0)) - 0.10 * swell, STRAND);
}`,
    })),
  };
}

// ---- The mechanic: as wide as tall, under a glass bubble ----

function mechanic() {
  const joints = skeleton({ torso: 0.95, shoulders: 0.22, arms: 0.84, stance: 0.135, legs: 0.74 });
  const y = joints.armL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.758, 0.030], size: 1.08, skin: [0.93, 0.60, 0.46], blush: [0.95, 0.24, 0.22], jaw: 1.25, chin: 1.3, cheeks: 1.14, brow: 1.3,
    nose: { long: 0.95, wide: 1.75, out: 0.012 },
    eye: { iris: [0.22, 0.52, 0.90], open: 0.48, low: 0.38, half: 0.0265, x: 0.037, slant: -0.10, size: 0.66, lash: 0.5, gaze: [0.05, 0.05] },
    brows: { color: [0.80, 0.80, 0.88], y: 0.041, thick: 0.004, tilt: -0.12 }, mouth: { curve: 8, half: 0.026, open: 0.5 },
  });
  const beard = hair([
    ...[1, -1].flatMap(s => [
      [[s * 0.004, 0.709, 0.146, 0.0150], [s * 0.034, 0.702, 0.138, 0.0165], [s * 0.066, 0.706, 0.112, 0.0120], [s * 0.094, 0.726, 0.090, 0.0030]],
      [[s * 0.098, 0.806, 0.026, 0.0130], [s * 0.100, 0.762, 0.036, 0.0150], [s * 0.098, 0.716, 0.048, 0.0190], [s * 0.088, 0.676, 0.066, 0.0150], [s * 0.076, 0.650, 0.082, 0.0030]],
      [[s * 0.070, 0.700, 0.080, 0.0170], [s * 0.058, 0.668, 0.098, 0.0180], [s * 0.046, 0.634, 0.106, 0.0030]],
      [[s * 0.030, 0.680, 0.108, 0.0140], [s * 0.024, 0.654, 0.114, 0.0170], [s * 0.016, 0.624, 0.112, 0.0030]],
      [[s * 0.012, 0.802, 0.127, 0.0085], [s * 0.044, 0.815, 0.118, 0.0110], [s * 0.078, 0.800, 0.088, 0.0040]],
    ]),
    [[0, 0.676, 0.114, 0.0130], [0, 0.648, 0.118, 0.0160], [0.003, 0.618, 0.112, 0.0010]],
  ], 0.008);
  const eyepiece = s => [s * 0.044, 0.872, 0.100];
  return {
    name: 'Bram Gasket',
    about: 'A stocky repairer from a tomorrow that never came: boiler suit, glass bubble and a pack with a tool for every bolt.',
    joints,
    box: [[-1.02, -0.89, -0.48], [1.02, 1.06, 0.38]],
    fine: fineGrids(joints, [[-0.29, 0.40, -0.29], [0.29, 1.065, 0.29]], 1.42, 1.42),
    parts: [
      ['hips', ellipsoid(0, -0.03, 0, 0.245, 0.17, 0.20), 0.05],
      ['spine', ellipsoid(0, 0.14, 0.026, 0.280, 0.20, 0.242), 0.06],
      ['chest', ellipsoid(0, 0.36, 0, 0.268, 0.19, 0.20), 0.06],
      ['spine', cushion([0, 0.030, 0.010], [0.05, 1, -0.10], 0.262, 0.030), 0.02],
      ['chest', frustum(0, 0.500, 0, 0, 0.565, 0, 0.205, 0.190, 0.018), 0.008],
      ['head', hollow(ellipsoid(0, 0.785, 0.008, 0.250, 0.250, 0.250), ellipsoid(0, 0.785, 0.008, 0.216, 0.216, 0.216)), 0.004],
      neck(looks, 0.50, 0.076),
      ['head', sculptFace(looks), 0.004], ...ears(looks),
      ...beard.parts,
      ['head', above(ellipsoid(0, 0.800, -0.002, 0.112, 0.122, 0.124), 0.812, 0.10), 0.004],
      ['head', bend(rounded([[-0.108, 0.812, 0.0, 0.019], [-0.080, 0.822, 0.076, 0.019], [0, 0.830, 0.116, 0.019], [0.080, 0.822, 0.076, 0.019], [0.108, 0.812, 0.0, 0.019], [0.080, 0.800, -0.090, 0.019], [0, 0.798, -0.122, 0.019], [-0.080, 0.800, -0.090, 0.019], [-0.108, 0.812, 0.0, 0.019]])), 0.004],
      ...[1, -1].flatMap(s => [['head', hoop(...eyepiece(s), 0.031, 0.029, 0.0105, 0.7), 0.003], ['head', ellipsoid(...eyepiece(s), 0.030, 0.026, 0.020), 0.002]]),
      ['chest', box(0, 0.30, -0.285, 0.205, 0.215, 0.105, 0.03), 0.008],
      ['chest', frustum(-0.245, 0.085, -0.285, 0.245, 0.085, -0.285, 0.068, 0.068, 0.012), 0.006],
      ['chest', frustum(0.135, 0.50, -0.30, 0.225, 0.86, -0.34, 0.026, 0.026, 0.008), 0.006],
      ['chest', hollow(frustum(0.216, 0.83, -0.336, 0.246, 0.95, -0.35, 0.072, 0.072, 0.014), box(0.252, 0.955, -0.352, 0.030, 0.068, 0.09, 0.004)), 0.008],
      ['chest', frustum(-0.13, 0.50, -0.30, -0.17, 0.76, -0.34, 0.040, 0.040, 0.008), 0.006],
      ['chest', frustum(-0.17, 0.75, -0.34, -0.185, 0.85, -0.355, 0.036, 0.098, 0.010), 0.006],
      ['chest', box(0, 0.255, 0.230, 0.092, 0.112, 0.030, 0.018), 0.006],
      ...sleeve(joints, 'arm', [[0.235, 0.122], [0.34, 0.118], [0.45, 0.096]], [[0.345, 0.126, 0.028], [0.408, 0.122, 0.028]]),
      ...sleeve(joints, 'fore', [[0.47, 0.098], [0.56, 0.098]], [[0.505, 0.112, 0.026]]),
      ...bothSides((side, s) => [
        [`fore${side}`, frustum(s * 0.540, y, 0, s * 0.665, y, 0, 0.098, 0.124, 0.018), 0.008],
        [`fore${side}`, frustum(s * 0.632, y, 0, s * 0.668, y, 0, 0.130, 0.130, 0.012), 0.004],
        [`fore${side}`, frustum(s * 0.655, y, 0, s * 0.722, y, 0, 0.070, 0.058, 0.014), 0.004],
        [`shin${side}`, frustum(s * 0.145, ankle + 0.19, -0.01, s * 0.145, ankle + 0.10, -0.01, 0.130, 0.116, 0.018), 0.008],
        [`shin${side}`, box(s * 0.146, joints.shinL[2], 0.098, 0.070, 0.074, 0.030, 0.020), 0.010],
      ]),
      ...hands(joints, 1.42, { curl: 0.9 }),
      ...trouser('leg', 0.140, [[-0.07, 0.150], [-0.22, 0.142, 0.006], [-0.38, 0.112, 0.008]], [[-0.250, 0.148, 0.030], [-0.310, 0.140, 0.028]]),
      ...trouser('shin', 0.146, [[-0.41, 0.108, 0.006], [-0.56, 0.104, -0.008]], [[-0.475, 0.122, 0.028], [-0.530, 0.128, 0.026]]),
      ...shoes(joints, 1.42, { high: 0.13, sole: 0.026 }),
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.42)}${paintFace(looks)}${beard.paint}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 SUIT = vec3(0.96, 0.44, 0.12), CREAM = vec3(0.98, 0.93, 0.80), STEEL = vec3(0.50, 0.66, 0.78), DARK = vec3(0.11, 0.07, 0.19);
  const vec3 RED = vec3(0.86, 0.13, 0.17), OLIVE = vec3(0.42, 0.50, 0.14);
  prepare(0.09);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  float bubble = length(p - vec3(0.0, 0.785, 0.008));
  id = 0.10; gloss = 0.2;
  if (p.z < -0.19 && (p.y > 0.09 || p.z < -0.22) && p.y > 0.0 && bubble > 0.252) {
    color = cloth(OLIVE, 0.6); id = 0.20; gloss = 0.55;                  // ---- the pack
    fill(color, 0.36 - p.y, OLIVE * vec3(0.72, 0.80, 0.8)); seam(color, p.y - 0.36);
    if (p.y < 0.52 && p.y > 0.155) {
      fill(color, abs(side - 0.11) - 0.018, CREAM); stitches(color, abs(side - 0.11) - 0.013, p.y, RED);
      fill(color, max(abs(side - 0.11) - 0.028, abs(p.y - 0.33) - 0.026), STEEL); fill(color, max(abs(side - 0.11) - 0.016, abs(p.y - 0.33) - 0.012), DARK);
      float cog = length(p.xy - vec2(0.0, 0.24)) - 0.040 - 0.007 * step(0.5, fract(atan(p.x, p.y - 0.24) * 1.2732));
      fill(color, cog, CREAM); fill(color, length(p.xy - vec2(0.0, 0.24)) - 0.018, OLIVE);
    }
    if (p.y < 0.155) { color = cloth(RED, 0.4); folds(color, vec2(p.x, atan(p.y - 0.085, p.z + 0.285)), 0.8, 2.0); if (side > 0.20) color = CREAM; }
    if (p.y > 0.516) { color = p.x > 0.0 ? STEEL : RED; gloss = 0.9; }
    if (p.y > 0.760 && p.x < 0.0) color = CREAM;
    if (p.y > 0.560 && p.y < 0.70 && p.x > 0.0) color = RED;
  } else if (p.y > 0.574 && bubble > 0.212 && bubble < 0.258 && (p.y > 0.62 || length(p.xz) > 0.105)) {
    // Glass: only its edge and two window reflections are drawn, the rest is open air.
    if (bubble < 0.233) discard;
    vec3 toEye = normalize(cameraPosition - vWorld);
    vec3 screenRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 screenUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 g = vec2(dot(n, screenRight), dot(n, screenUp));
    float ring = length(g - vec2(0.10, -0.10));
    bool shine = ring > 0.82 && ring < 0.92 && g.x < -0.30 && g.y > 0.16;
    bool glint = ring > 0.82 && ring < 0.92 && g.x < -0.10 && g.x > -0.20 && g.y > 0.12;
    if (dot(n, toEye) > 0.26 && !shine && !glint) discard;
    color = shine || glint ? vec3(1.0, 1.0, 0.96) : vec3(0.50, 0.90, 1.0);
    glow = 1.0; id = 0.96;
    return;
  } else if (p.y > 0.570 && bubble < 0.216 || p.y > 0.49 && length(p.xz) < 0.105) {                            // ---- head
    vec4 strand;
    float lock = hairAt(p, strand);
    vec3 eye = vec3(side, p.yz) - ${glslVector(eyepiece(1))};
    if (length(eye) < 0.046 && p.y > 0.836 && p.z > 0.04) {
      color = STEEL; id = 0.52; gloss = 1.0;                             // goggles, pushed up
      float lens = length(eye) - 0.028;
      fill(color, lens, vec3(0.36, 0.86, 0.42)); fill(color, max(lens, abs(eye.x + eye.y * 0.8 - 0.006) - 0.004), vec3(0.92, 1.0, 0.80));
      glow = inside(lens) * 0.3;
    } else if (lock < 0.004) {
      id = 0.60;
      hairPaint(color, strand, vec3(0.80, 0.80, 0.88), vec3(1.0, 1.0, 0.98), vec3(0.96, 0.90, 0.84), 0.75);
      gloss = 0.15;
    } else if (p.y > 0.806 - p.z * 0.02 && (p.y > 0.846 || length(p.xz) > 0.104)) {
      color = cloth(RED, 0.2); id = 0.50; gloss = 0.05;                  // a knitted cap
      float cuff = p.y - 0.843 - p.z * 0.12;
      if (cuff < 0.0) color = cloth(mix(RED, CREAM, 0.82), 0.0);
      else fill(color, abs(p.y - 0.880) - 0.006, CREAM);
      knit(color, atan(p.x, p.z) * 7.0);
      if (p.z < 0.10 && cuff > 0.0) fill(color, abs(p.y - 0.868) - 0.009, DARK);
    } else { face(color, glow, p); id = 0.40; }
  } else if (p.y > 0.488 && length(p.xz) < 0.215 && bubble > 0.17) {
    color = STEEL; id = 0.20; gloss = 1.0;                               // ---- neck ring
    fill(color, length(vec2((fract(atan(p.x, p.z) * 1.91) - 0.5) * 0.10, p.y - 0.530)) - 0.0085, DARK);
    seam(color, p.y - 0.549);
  } else if (side > 0.660 && p.y > 0.25 && (arm.x > 0.685 || length(p.yz - vec2(${glsl(y)}, 0.0)) < 0.074)) {
    color = cloth(vec3(0.36, 0.48, 0.62), 0.3); id = 0.30; gloss = 0.5;  // ---- gloves
    if (p.y < ${glsl(y - 0.012)} && arm.x > 0.75) color = cloth(DARK * 1.6, 0.2);
    else if (arm.x > 0.72) { seam(color, abs(arm.x - 0.800) + step(0.055, abs(p.z))); for (int i = -1; i <= 1; i++) seam(color, max(abs(p.z - float(i) * 0.034), arm.x - 0.800)); }
    folds(color, arm, 0.3, 5.0);
    if (arm.x < 0.724) { color = DARK * 1.5; fill(color, abs(arm.x - 0.702) - 0.007, RED); }
  } else if (side > 0.536 && p.y > 0.3) {
    color = CREAM; gloss = 0.7;                                          // ---- cuffs
    fill(color, 0.632 - arm.x, arm.x > 0.662 ? deeper(RED) : RED);
    fill(color, max(abs(arm.x - 0.590) - 0.010, (abs(fract(arm.y * 2.5465) - 0.5) - 0.3) * 0.05), STEEL * 0.8);
  } else if (side > 0.275 && p.y > 0.25) {
    color = cloth(SUIT, 0.5);
    folds(color, arm, 0.25 + near(arm.x, 0.46, 0.10), 1.0);
    fill(color, abs(arm.x - 0.345) - 0.024, CREAM); fill(color, abs(arm.x - 0.345) - 0.008, RED);
    seam(color, p.y - ${glsl(y)});
  } else if (p.y < ${glsl(ankle + 0.200)}) {                             // ---- magnet boots
    vec3 q = vec3(side - 0.145, p.y - ${glsl(ankle)}, p.z) / 1.30;
    id = 0.24;
    if (q.y > 0.075) { color = STEEL; gloss = 1.0; fill(color, 0.120 - q.y, CREAM); fill(color, max(abs(q.y - 0.098) - 0.010, abs(q.x + q.z * 0.0) - 0.020), RED); }
    else shoe(color, id, q, STEEL * 0.9, RED, CREAM, DARK * 1.3);
  } else if (p.y < -0.30 && p.y > -0.49 && p.z > 0.082 && abs(side - 0.146) < 0.072) {
    color = cloth(CREAM, 0.0); gloss = 0.3;                              // knee pads
    float pad = max(abs(side - 0.146) - 0.056, abs(p.y - ${glsl(joints.shinL[2])}) - 0.058);
    stitches(color, pad, side + p.y, RED); fill(color, max(abs(fract((side - 0.146 + p.y) / 0.034) - 0.5) * 0.034 - 0.005, pad + 0.008), mix(CREAM, RED, 0.55));
  } else {                                                               // ---- suit
    color = cloth(SUIT, 0.6);
    folds(color, p.y < -0.16 ? leg : trunk, 0.12 + near(p.y, -0.28, 0.08) + near(p.y, -0.50, 0.06) + near(p.y, 0.05, 0.05) * 0.6, 3.0);
    if (p.y < -0.06 && side > 0.14) { fill(color, abs(p.z) - 0.016, CREAM); fill(color, abs(p.z) - 0.005, RED); }
    if (abs(p.y - 0.005) < 0.036) {
      color = DARK * 1.3; gloss = 0.8;
      if (p.z > 0.1) { fill(color, max(side - 0.052, abs(p.y - 0.005) - 0.030), STEEL); fill(color, abs(length(p.xy - vec2(0.0, 0.005)) - 0.014) - 0.004, DARK); }
      else fill(color, max(abs(fract(trunk.y * 1.9) - 0.5) * 0.12 - 0.022, abs(p.y - 0.005) - 0.030), vec3(0.42, 0.22, 0.12));
    } else if (p.z > 0.0 && p.y > 0.04) {
      float brace = abs(side - 0.150 - (p.y - 0.25) * 0.05);
      fill(color, brace - 0.024, OLIVE); stitches(color, brace - 0.018, p.y, CREAM);
      if (abs(p.y - 0.40) < 0.02) fill(color, max(brace - 0.030, abs(p.y - 0.40) - 0.016), STEEL);
      seam(color, max(side, p.y - 0.15));
      if (p.z > 0.205 && p.y > 0.135 && p.y < 0.372 && side < 0.098) {
        color = CREAM; id = 0.14; gloss = 0.8;                           // chest gauge
        vec2 dial = p.xy - vec2(0.0, 0.288);
        float r = length(dial);
        fill(color, r - 0.058, DARK); fill(color, r - 0.046, vec3(0.55, 1.0, 0.85));
        fill(color, max(abs(r - 0.038) - 0.004, abs(fract(atan(dial.x, dial.y) * 1.2732) - 0.5) * 0.04 - 0.004), DARK);
        fill(color, max(abs(dial.x - dial.y * 0.7) - 0.0035, max(r - 0.040, -dial.y - 0.008)), RED);
        glow = inside(r - 0.046) * 0.5;
        float knob = length(vec2(side - 0.046, p.y - 0.180)); fill(color, knob - 0.017, RED); fill(color, max(abs(side - 0.046) - 0.002, knob - 0.013), CREAM);
        fill(color, max(side - 0.018, abs(abs(p.y - 0.180) - 0.007) - 0.003), DARK);
        fill(color, length(vec2(side - 0.080, abs(p.y - 0.255) - 0.096)) - 0.0045, STEEL * 0.6);
      }
    }
  }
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
    box: [[-1.02, -1.18, -0.33], [1.02, 1.18, 0.29]],
    fine: fineGrids(joints, [[-0.32, 0.55, -0.17], [0.32, 1.16, 0.19]], 1.25, 1.2),
    parts: [
      ['hips', prism(0, 0, -0.13, 0.10, [0.175, 0.115], [0.125, 0.095]), 0.004],
      ['spine', prism(0, 0, 0.04, 0.27, [0.115, 0.085], [0.155, 0.105]), 0.006],
      ['chest', prism(0, 0, 0.20, 0.545, [0.130, 0.100], [0.235, 0.125]), 0.004],
      ['chest', prism(0, 0.0, 0.52, 0.66, [0.105, 0.09], [0.045, 0.045]), 0.004],
      ['head', prism(0, 0.02, 0.60, 0.70, [0.055, 0.070], [0.108, 0.105]), 0.004],
      ['head', prism(0, 0.02, 0.69, 0.84, [0.108, 0.105], [0.120, 0.105]), 0.004],
      ['head', prism(0, 0.110, 0.706, 0.778, [0.026, 0.058], [0.008, 0.012]), 0.002],
      ['head', prism(0, 0.090, 0.622, 0.652, [0.034, 0.040], [0.050, 0.044], 0.003), 0.002],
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
      ...hands(joints, 1.25, { curl: 0.8 }),
      ['chest', box(-0.03, 0.36, -0.145, 0.085, 0.12, 0.060, 0.004), 0.004],
      ['chest', roll(0.17, 0.02, -0.165, -0.20, 0.80, -0.215, 0.058), 0.004],
      ['chest', roll(0.06, 0.02, -0.180, -0.30, 0.66, -0.215, 0.048), 0.004],
      ['chest', frustum(-0.17, 0.05, -0.175, 0.225, 0.74, -0.215, 0.020, 0.020, 0.006), 0.004],
      ['chest', (x, py, z) => prism(0, 0, 0.72, 0.90, [0.085, 0.032], [0.105, 0.045])(x * 0.87 - py * 0.496 + 0.150, py * 0.87 + x * 0.496 - 0.035, z + 0.217), 0.004],
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints)}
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
  id = 0.10; gloss = 0.12;
  bool print = pick < 0.50 && fract(sheet.y / 0.026) > 0.62 && hash(floor(vec2(sheet.x / 0.024, sheet.y / 0.026)) + scrap) > 0.22;
  if (print) color = mix(color, INK, 0.55);
  if (pick > 0.62 && pick < 0.72 && length(fract(sheet / 0.030) - 0.5) < 0.28) color = NEWS;
  if (pick > 0.86 && fract((sheet.x + sheet.y) / 0.040) > 0.6) color = SUN;
  color = mix(color, color * vec3(0.90, 0.86, 0.92), smoothstep(0.35, 0.65, noise3(p * 9.0)));                       // old paste and damp
  float torn = second - first;
  if (torn < 0.07) color = vec3(1.0, 0.98, 0.94);
  else if (torn < 0.10) color = deeper(color);                                    // the upper scrap throws a thin shadow
  // Creases: paper folds sharply, so the light jumps at each one.
  bump(abs(fract((sheet.x * 0.8 + sheet.y * 0.45) / 0.075) - 0.5) * 0.009);
  if (p.y > 0.60 && side < 0.33 && p.z > -0.145) {
    if (p.y > 0.805) {
      color = NEWS; id = 0.70;                                                    // the newspaper hat
      bool cuff = p.y < 0.897;
      if (!cuff && fract(p.y / 0.030) > 0.55 && hash(floor(vec2(sheet.x / 0.030, p.y / 0.030))) > 0.2) color = mix(NEWS, INK, 0.55);
      if (cuff && p.y > 0.832 && p.y < 0.874 && side < 0.19 && fract(p.x / 0.052) > 0.30) { color = INK; }
    } else {
      color = SUN; id = 0.80;
      if (p.x > 0.012 + 0.010 * sin(p.y * 90.0)) { color = ROSE; id = 0.82; }      // two halves of two faces
      if (p.z > 0.06) {
        gloss = 0.05;
        vec2 round_ = p.xy - vec2(0.056, 0.756), square = p.xy - vec2(-0.055, 0.757);
        vec2 inkDots = mat2(0.8, 0.6, -0.6, 0.8) * p.xy / 0.0085;
        fill(color, max((length(fract(inkDots) - 0.5) - 0.30) * 0.0085, p.y - 0.715 - side * 0.2), color * vec3(0.90, 0.62, 0.62));   // printed cheeks
        // One eye cut from a poster of a singer, the other from a warning sign.
        fill(color, length(round_) - 0.041, vec3(1.0, 0.98, 0.94)); fill(color, length(round_) - 0.036, vec3(1.0));
        fill(color, length(round_ - vec2(-0.006, -0.004)) - 0.023, LEAF * 0.55); fill(color, length(round_ - vec2(-0.006, -0.004)) - 0.0195, LEAF);
        fill(color, length(round_ - vec2(-0.006, -0.004)) - 0.011, INK); fill(color, length(round_ - vec2(-0.013, 0.004)) - 0.0055, vec3(1.0));
        fill(color, max(length(round_) - 0.041, 0.012 - round_.y - round_.x * 0.25), INK);
        fill(color, max(length(round_) - 0.041, 0.017 - round_.y - round_.x * 0.25), SKY);
        float frame = max(abs(square.x + square.y * 0.12), abs(square.y - square.x * 0.10) * 1.2);
        fill(color, frame - 0.040, INK); fill(color, frame - 0.033, vec3(1.0));
        float iris = max(abs(square.x + 0.006), abs(square.y + 0.003));
        fill(color, iris - 0.020, SKY * 0.7); fill(color, iris - 0.016, SKY); fill(color, iris - 0.009, INK); fill(color, length(square - vec2(-0.012, 0.006)) - 0.005, vec3(1.0));
        // Brows are two torn strips.
        vec2 strip = vec2(side - 0.056, p.y - 0.803 - (side - 0.056) * (p.x > 0.0 ? 0.24 : -0.10) - step(0.0, p.x) * 0.004);
        fill(color, max(abs(strip.x) - 0.034, abs(strip.y) - 0.0085 + 0.003 * hash(floor(p.xx / 0.004))), INK);
        float grin = p.y - 0.674 - p.x * 0.16 - p.x * p.x * 3.5;
        float mouth = max(abs(grin) - 0.0185, side - 0.068);
        fill(color, mouth, INK); fill(color, mouth + 0.004, vec3(1.0, 0.98, 0.92));
        fill(color, max(mouth + 0.002, abs(fract(p.x / 0.021) - 0.5) * 0.021 - 0.0014), INK); fill(color, max(mouth + 0.002, abs(grin) - 0.0010), INK);
      }
    }
  } else if (side > 0.705 && p.y > 0.3) {
    color = mix(INK, SKY, 0.16); id = 0.30; gloss = 0.4;                          // paste-stained gloves
    if (side > 0.86) color = NEWS;
    if (side < 0.755) { color = ROSE; fill(color, abs(side - 0.735) - 0.004, NEWS); }
    if (p.y > 0.49) fill(color, abs(abs(p.z) - 0.018) - 0.0025 + step(0.86, side) + step(side, 0.77), NEWS);
  } else if (p.y < ${(ankle + 0.075).toFixed(3)}) {
    color = p.y < ${(ankle - 0.062).toFixed(3)} ? NEWS : INK; id = 0.24; gloss = 0.6;
    if (p.z > 0.0 && p.y > ${(ankle - 0.062).toFixed(3)}) { fill(color, max(abs(fract(p.z / 0.036) - 0.5) * 0.036 - 0.0055, abs(side - 0.135) - 0.036), ROSE); }
  }
  if (p.z < -0.13 && p.y > 0.0) {
    bool brush = p.x > 0.02 && p.y > 0.42;
    color = brush ? (p.y < 0.70 ? SUN : INK) : NEWS; id = brush ? (p.y < 0.70 ? 0.60 : 0.62) : 0.64;
    if (brush && p.y > 0.79 - p.x * 0.35 + 0.06) { color = SKY; id = 0.66; }
    float along = p.y - p.x * 0.45;
    if (!brush && fract(along * 5.0) > 0.68) { color = ROSE; id = 0.68; }
  }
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
    fine: [{ joint: 'head', cell: 0.0065, box: [[-0.17, 0.52, -0.39], [0.17, 1.04, 0.20]] }],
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
      ...sleeve(joints, 'arm', [[0.13, 0.060], [0.24, 0.056], [elbow - 0.01, 0.034]]), ...sleeve(joints, 'fore', [[elbow, 0.034], [elbow + 0.12, 0.048], [wrist - 0.05, 0.030]]),
      ...trouser('leg', 0.080, [[-0.05, 0.078], [-0.24, 0.078, 0.012], [knee + 0.02, 0.040, 0.010]]), ...trouser('shin', 0.085, [[knee, 0.042, 0.012], [knee - 0.16, 0.058, -0.016], [ankle + 0.12, 0.030, -0.010]]),
    ],
    clothes: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 WET = vec3(0.09, 0.13, 0.52), WASH = vec3(0.10, 0.38, 0.86), THIN = vec3(0.34, 0.86, 0.90), PAPER = vec3(0.98, 0.94, 0.86);
  prepare(0.12);
  vec3 p = vRest;
  float side = abs(p.x);
  // The ink thins out toward hands and feet, in flat washes with wet edges.
  float reach = max((side - 0.14) / 0.95, (-p.y - 0.05) / 1.25) + (noise3(p * vec3(14.0, 14.0, 30.0)) - 0.5) * 0.22;
  color = WET; id = 0.20; gloss = 0.9;
  if (reach > 0.24) { color = WASH; gloss = 0.7; }
  if (reach > 0.62) { color = THIN; gloss = 0.5; }
  // Dry brush: bare paper shows in streaks along the limb.
  vec3 grain = side > 0.2 && p.y > 0.3 ? p * vec3(7.0, 70.0, 70.0) : p * vec3(70.0, 7.0, 70.0);
  if (reach > 0.12 && noise3(grain) > 0.80) color = PAPER;
  if (p.y > 0.57 && side < 0.2) {
    float face = length((p - vec3(0.0, 0.725, 0.13)) / vec3(0.092, 0.122, 0.10)) + (noise3(p * 40.0) - 0.5) * 0.10;
    if (face < 1.0) { color = PAPER; id = 0.60; gloss = 0.05; if (face > 0.86) color = mix(PAPER, WASH, 0.45); }
    else if (p.z < -0.17) color = p.z < -0.27 ? THIN : WASH;
  }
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
  id = 0.20; gloss = 0.8;
}`,
    })),
  };
}


export const CAST = {
  courier: courier(), lamplighter: lamplighter(), skater: skater(),
  mechanic: mechanic(), billposter: billposter(), inkling: inkling(),
};
