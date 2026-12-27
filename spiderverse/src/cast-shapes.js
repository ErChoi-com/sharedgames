// The parts people are made of: a shared skeleton, distance functions, garments, hands, shoes and ribbons. Plain numbers, no scene.
//
// A part is [joint that moves it, distance function, how softly it melts into the parts before it].

const SIDES = [['L', 1], ['R', -1]];
const bothSides = build => SIDES.flatMap(([side, s]) => build(side, s));

function skeleton({ torso = 1, shoulders = 0.17, arms = 1, stance = 0.10, legs = 1, neck = 0.565 } = {}) {
  const shoulderY = 0.49 * torso, kneeY = -0.04 - 0.48 * legs, ankleY = -0.04 - 0.94 * legs;
  const joints = {
    hips: [null, 0, 0, 0],
    spine: ['hips', 0, 0.16 * torso, 0],
    chest: ['spine', 0, 0.34 * torso, 0],
    head: ['chest', 0, neck * torso, 0.01],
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

const hollow = (shape, hole) => (x, y, z) => Math.max(shape(x, y, z), -hole(x, y, z));
/**
 * A garment, limb or shoe as cross-sections along a line: [along, half width, half depth, forward, aside].
 * A smooth curve runs through them. `square` 0 gives a round section, 1 a box, so planes show between the corners.
 * `crease(along, angle)` pushes the cloth out or in, in metres. The line is the shape's second axis.
 */
function loft(stations, { square = 0.4, edge = 0.012, crease } = {}) {
  const STEPS = 64, WIDTH = 4;
  const rows = [...stations].sort((a, b) => a[0] - b[0]).map(row => [0, 1, 2, 3, 4].map(k => row[k] ?? 0));
  const low = rows[0][0], high = rows.at(-1)[0];
  const slope = (i, k) => {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)];
    return (b[k] - a[k]) / (b[0] - a[0]);
  };
  const table = new Float64Array((STEPS + 2) * WIDTH), steep = new Float64Array(STEPS + 2);
  for (let step = 0; step <= STEPS + 1; step++) {
    const at = low + (high - low) * Math.min(1, step / STEPS);
    const i = Math.min(rows.length - 2, rows.findLastIndex(row => row[0] <= at));
    const span = rows[i + 1][0] - rows[i][0], t = (at - rows[i][0]) / span, t2 = t * t, t3 = t2 * t;
    for (let k = 1; k <= WIDTH; k++) {
      table[step * WIDTH + k - 1] = (2 * t3 - 3 * t2 + 1) * rows[i][k] + (3 * t2 - 2 * t3) * rows[i + 1][k]
        + ((t3 - 2 * t2 + t) * slope(i, k) + (t3 - t2) * slope(i + 1, k)) * span;
    }
  }
  for (let step = 0; step <= STEPS; step++) {
    const change = k => Math.abs(table[(step + 1) * WIDTH + k] - table[step * WIDTH + k]) / (high - low) * STEPS;
    steep[step] = 1 / length2(1, Math.max(change(0) + change(3), change(1) + change(2)));
  }
  return (px, along, pz) => {
    const at = Math.min(1, Math.max(0, (along - low) / (high - low))) * STEPS, step = Math.min(STEPS - 1, Math.floor(at)), t = at - step, i = step * WIDTH;
    const value = k => table[i + k] + (table[i + WIDTH + k] - table[i + k]) * t;
    const hx = value(0), hz = value(1), x = px - value(3), z = pz - value(2);
    const corner = (1 - square) * Math.min(hx, hz);
    const qx = Math.abs(x) - hx + corner, qz = Math.abs(z) - hz + corner;
    let out = (length2(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner) * steep[step];
    if (crease && Math.abs(out) < 0.05) out -= crease(along, Math.atan2(x, z));
    const a = out + edge, b = Math.max(low - along, along - high) + edge;
    return Math.min(Math.max(a, b), 0) + length2(Math.max(a, 0), Math.max(b, 0)) - edge;
  };
}

// ---- Folds: for the `crease` of a loft ----

/** Cloth that hangs: a few long folds that begin at `from` and are deepest at `to`. */
const drape = (from, to, height, count, turn = 0) => (along, angle) => {
  const grown = Math.min(1, Math.max(0, (along - from) / (to - from)));
  return grown * height * (Math.abs(Math.sin(angle * count / 2 + turn + 0.5 * Math.sin(angle * 2 + turn))) - 0.62);
};
const creases = (...folds) => (along, angle) => folds.reduce((sum, fold) => sum + fold(along, angle), 0);

/**
 * One big fold: a ridge across the cloth at `at`, highest at `angle` and gone `reach` radians to either side (4 or more goes all
 * the way round). It rises softly on one side and drops into a valley on the other; a negative `width` turns it over.
 */
const fold = (at, angle, height, { width = 0.030, reach = 1.7, slant = 0.03 } = {}) => (along, around) => {
  let turn = around - angle;
  if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
  const side = turn / reach, off = (along - at - slant * (reach < 4 ? turn : Math.sin(turn))) / width;
  if (side * side >= 1 || off > 2.4 || off < -2.4) return 0;
  const fade = 1 - side * side;
  return height * fade * fade * (Math.exp(-off * off * (off < 0 ? 4 : 1.1)) - 0.45 * Math.exp(-3 * (off + 0.95) ** 2));
};

const slice = (shape, low, high) => (x, y, z) => Math.max(shape(x, y, z), low - y, y - high);
/** One garment on hips, spine and chest: cut where the back bends, so that it follows all three. */
const onTrunk = (shape, soft = 0.012) => [
  ['hips', slice(shape, -9, 0.10), soft], ['spine', slice(shape, 0.05, 0.27), 0.003], ['chest', slice(shape, 0.22, 9), 0.003],
];

/** Shoulders under the cloth, for a chest: a bar out to both joints, and the slope from the neck down to them. */
const yoke = (j, { neck = 0.050, top = 0.555, radius = 0.052, depth = 1.1, back = -0.012 }) => {
  const [, out, y] = j.armL, bar = capsule(0, y - 0.004, back, out, y - 0.004, -0.002, radius * 1.05, radius);
  const slope = capsule(neck * 0.7, top - 0.040, back - 0.012, out - 0.01, y + 0.010, -0.004, 0.042, radius * 0.80);
  return (x, py, z) => { const px = Math.abs(x), pz = z / depth; return melt(bar(px, py, pz), slope(px, py, pz), 0.03); };
};

/**
 * A flat strap that lies on `ground` (the distance function of what is under it), through guide points near it. Gives the shape,
 * and `bars` for painting the same strap.
 */
function strap(ground, guides, half = 0.017, thick = 0.007) {
  const e = 0.002;
  const points = rounded(guides).map(([x, y, z]) => {
    let n = [0, 0, 1];
    for (let i = 0; i < 12; i++) {
      const d = ground(x, y, z);
      n = [ground(x + e, y, z) - ground(x - e, y, z), ground(x, y + e, z) - ground(x, y - e, z), ground(x, y, z + e) - ground(x, y, z - e)];
      const size = length3(...n) || 1;
      n = n.map(v => v / size);
      x -= n[0] * d * 0.9; y -= n[1] * d * 0.9; z -= n[2] * d * 0.9;
    }
    return [x, y, z, ...n];
  });
  const pieces = points.slice(1).map((b, i) => {
    const a = points[i], along = [0, 1, 2].map(k => b[k] - a[k]), n = [3, 4, 5].map(k => (a[k] + b[k]) / 2);
    return { a, along, n, len2: along[0] ** 2 + along[1] ** 2 + along[2] ** 2 };
  });
  const middle = [0, 1, 2].map(k => points.reduce((sum, point) => sum + point[k], 0) / points.length);
  const reach = Math.max(...points.map(point => length3(...middle.map((m, k) => point[k] - m)))) + half;
  const shape = (x, y, z) => {
    const away = length3(x - middle[0], y - middle[1], z - middle[2]) - reach;
    if (away > 0.05) return away;
    let best = 1;
    for (const { a, along, n, len2 } of pieces) {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      const t = Math.min(1, Math.max(0, (px * along[0] + py * along[1] + pz * along[2]) / len2));
      const ox = px - along[0] * t, oy = py - along[1] * t, oz = pz - along[2] * t;
      const up = ox * n[0] + oy * n[1] + oz * n[2], across = Math.sqrt(Math.max(0, ox * ox + oy * oy + oz * oz - up * up));
      const u = Math.abs(up) - thick + 0.003, v = across - half + 0.003;
      best = Math.min(best, length2(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.003);
    }
    return best;
  };
  return { shape, bars: points.map(([x, y, z]) => [x, y, z, half - 0.001]) };   // painted a little narrower, clear of the soft edge
}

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

/** A sleeve or bare arm for both sides: sections [distance from the middle, half height, half depth, forward, up], cut at the elbow. */
const armLoft = (j, stations, options = {}, soft = 0.045) => {
  const shape = loft(stations, options), y = j.armL[2], elbow = j.foreL[1], from = stations[0][0], to = stations.at(-1)[0];
  return bothSides((side, s) => {
    const placed = (x, py, z) => shape(py - y, s * x, z);
    const between = (low, high) => (x, py, z) => Math.max(placed(x, py, z), low - s * x, s * x - high);
    return [
      ...(from < elbow ? [[`arm${side}`, between(-9, elbow + 0.025), soft]] : []),
      ...(to > elbow ? [[`fore${side}`, between(elbow - 0.025, 9), 0.004]] : []),
    ];
  });
};
/** A trouser leg or bare leg for both sides: sections [height, half width, half depth, forward, outward], cut at the knee. */
const legLoft = (j, stations, options = {}, soft = 0.012) => {
  const shape = loft(stations, options), knee = j.shinL[2], middle = j.legL[1];
  const heights = stations.map(([at]) => at), low = Math.min(...heights), high = Math.max(...heights);
  return bothSides((side, s) => {
    const placed = (x, y, z) => shape(s * x - middle, y, z);
    return [
      ...(high > knee ? [[`leg${side}`, slice(placed, knee - 0.025, 9), soft]] : []),
      ...(low < knee ? [[`shin${side}`, slice(placed, -9, knee + 0.025), 0.004]] : []),
    ];
  });
};

// Index to little finger: [place across the palm, fan, bend of each joint in degrees, length of each bone].
const FINGERS = [
  [0.0365, 0.06, [12, 18, 12], [0.044, 0.030, 0.022]],
  [0.0125, 0.01, [22, 28, 18], [0.049, 0.034, 0.024]],
  [-0.0120, -0.03, [31, 34, 22], [0.045, 0.031, 0.022]],
  [-0.0350, -0.10, [36, 38, 24], [0.036, 0.025, 0.019]],
];
const SLIM = 0.88;   // how narrow a hand is for its length

const FIST = [66, 92, 58];   // the same three bends in a closed hand
/** A long hand: flat palm, jointed thumb, and fingers that hang loose, the first almost straight. `grip` closes them: 0 loose, 1 a fist. */
const hands = (j, size = 1.04, { curl = 1, fingers = 1, thick = 1, grip = {} } = {}) => bothSides((side, s) => {
  const closed = grip[side] ?? 0;
  const [, wrist, y] = j.handL, RAD = Math.PI / 180;
  const at = (reach, up, forward) => [s * (wrist - 0.02 + reach * size), y + up * size, forward * SLIM * size];
  const bar = (...points) => bend(points.map(([reach, up, forward, r]) => [...at(reach, up, forward), r * SLIM * thick * size]));
  // Three bones to a finger. They fan out, so that air shows between them.
  const finger = ([z, splay, angles, bones]) => {
    const points = [[0.084, 0.003, z, 0.0132]];
    let bent = 0;
    bones.forEach((bone, i) => {
      const [reach, up, forward] = points[i];
      bent += (angles[i] * curl * (1 - closed) + FIST[i] * closed) * RAD;
      points.push([reach + Math.cos(bent) * bone * fingers, up - Math.sin(bent) * bone * fingers, forward + splay * bone, [0.0128, 0.0112, 0.0086][i]]);
    });
    return bar(...points);
  };
  const palm = loft([[-0.004, 0.018, 0.024], [0.030, 0.018, 0.034, 0.003], [0.070, 0.0165, 0.044], [0.096, 0.0125, 0.043]], { square: 0.45, edge: 0.008 });
  return [
    [`hand${side}`, bar([-0.032, 0, 0, 0.0215], [0.02, 0, 0, 0.0245]), 0.01],
    [`hand${side}`, (x, py, z) => palm((py - y) / size, (s * x - wrist + 0.02) / size, z / SLIM / size) * SLIM * size, 0.018],
    ...FINGERS.map(([z, splay, ...rest]) => [`hand${side}`, finger([z, splay, ...rest]), 0.003]),
    ...(closed > 0.5 ? [[`hand${side}`, bar([0.060, -0.024, 0.040, 0.0170], [0.082, -0.034, 0.040, 0.0150]), 0.010]] : []),   // the thumb closes on the fist
    ...FINGERS.map(([z]) => [`hand${side}`, ellipsoid(...at(0.086, 0.009, z), 0.0115 * size, 0.0090 * size, 0.0090 * size), 0.007]),   // knuckles
    [`hand${side}`, bar([0.018, -0.004, 0.018, 0.0190], [0.050, -0.012, 0.054, 0.0160]), 0.014],
    [`hand${side}`, bar([0.050, -0.012, 0.054, 0.0150], [0.084 - 0.004 * closed, -0.020 - 0.020 * closed, 0.076 - 0.014 * closed, 0.0135], [0.112 - 0.014 * closed, -0.030 - 0.028 * closed, 0.084 - 0.054 * closed, 0.0100]), 0.006],
  ];
});

/** A lace-up shoe or boot of believable size. `high` is how far its collar stands above the ankle. */
const shoes = (j, { size = 1, high = 0.055, heavy = 1 } = {}) => {
  // Sections from heel to toe: [forward, half width, half height, up].
  const upper = loft([[-0.074, 0.026, 0.034, -0.050], [-0.045, 0.035, 0.050, -0.036], [0.030, 0.040, 0.051, -0.037], [0.085, 0.045, 0.036, -0.054, 0.002], [0.140, 0.046, 0.026, -0.065, 0.005], [0.190, 0.031, 0.017, -0.074, 0.004]], { square: 0.45, edge: 0.012 });
  const sole = loft([[-0.084, 0.026, 0.012, -0.088], [-0.050, 0.037, 0.012, -0.088], [0.030, 0.038, 0.012, -0.088], [0.120, 0.050, 0.012, -0.088, 0.004], [0.170, 0.044, 0.012, -0.087, 0.005], [0.207, 0.022, 0.011, -0.084, 0.003]], { square: 0.3, edge: 0.004 });
  const collar = loft([[-0.050, 0.036, 0.050, -0.010], [0.010, 0.037, 0.046, -0.014], [high, 0.041, 0.048, -0.016]], { square: 0.3, edge: 0.008 });
  return bothSides((side, s) => {
    const [, x, y] = j.footL;
    const placed = (shape, wide = heavy) => (px, py, pz) => shape((s * px - x) / wide / size, pz / size, (py - y + 0.1) / size - 0.1) * size * Math.min(1, wide);
    return [
      [`foot${side}`, placed(upper), 0.01],
      [`foot${side}`, (px, py, pz) => collar((s * px - x) / heavy, py - y, pz), 0.02],
      [`foot${side}`, bend([[s * x, y - 0.012, 0.070 * size, 0.018], [s * x, y + high + 0.012, 0.040, 0.013]]), 0.012],   // tongue
      [`foot${side}`, placed(sole), 0.002],
    ];
  });
};

// Boxes for the finer grids. Hands and feet are the same for everyone; a head brings its own hat.
// `held` widens the box of a hand that holds something: { L: [low, high] } added to its corners.
const fineGrids = (j, headBox, hand = 1.2, shoe = 1.08, held = {}, headCell = 0.0070) => [
  { joint: 'head', box: headBox, cell: headCell },
  ...bothSides((side, s) => {
    const [, wrist, y] = j.handL, near = wrist - 0.02 - 0.09 * hand, far = wrist - 0.02 + 0.21 * hand;
    const [, x, ankle] = j.footL;
    const [low, high] = held[side] ?? [[0, 0, 0], [0, 0, 0]];
    return [
      { joint: `hand${side}`, cell: 0.0070, box: [[Math.min(s * near, s * far), y - 0.115 * hand, -0.085 * hand].map((v, k) => v + low[k]), [Math.max(s * near, s * far), y + 0.045 * hand, 0.115 * hand].map((v, k) => v + high[k])] },
      { joint: `foot${side}`, cell: 0.0095, box: [[s * x - 0.115 * shoe, ankle - 0.215, -0.13 * shoe], [s * x + 0.115 * shoe, ankle + 0.20, 0.245 * shoe]] },
    ];
  }),
];

/**
 * A ribbon: a band or (with more `sides`) a tube that starts at a joint, swings clear of the body and then follows the wind.
 * at: start, in the joint's space. away: which way it leaves the body, in the space of joint `awayOf`, and `pull` how far.
 * width/depth: half size at the start and at the end. taper: closes the tip, 2 like a leaf, 6 only at the very end; 0 leaves it as it is. belly: extra thickness in the middle. drift: sideways bend. wave: how far it swings. phase: sets it apart from its twin.
 * turns: how much it twists. follow: it starts square to the body instead of to the world, as a coat tail does.
 * made: the material it is drawn as, 'cloth' when left out, 'hair' for hair.
 * surface: GLSL for inkMaterial; vRest.x is the length along it, vRest.y runs across, -1 to 1.
 */
const ribbon = options => ({
  at: [0, 0, 0], away: [0, 0, -1], awayOf: 'chest', pull: 0.28, length: 1.5, width: [0.055, 0.11], depth: [0, 0], sides: 2,
  belly: 0, taper: 0, drift: -0.35, wave: 1, phase: 0, turns: 2.2, follow: false, ...options,
});

export {
  skeleton, bothSides, length2, length3, melt, carve, capsule, ellipsoid, box, frustum, bend, rounded, hollow, loft, fold, drape, creases, slice, onTrunk, yoke, strap, sleeve, trouser, armLoft, legLoft, hands, SLIM, shoes, fineGrids, ribbon, cushion,
};
