// The cast: original characters, as data. figure.js turns one into a body that can take any pose.
//
// A character has:
//   name, about   who it is
//   joints        rest position of the 16 shared joints: arms out, facing +z, in metres. [parent, x, y, z]
//   stand         how this person stands at ease, in degrees per joint; takes the place of any quiet standing pose
//   parts         the body: [joint that moves it, distance function, how softly it melts into the parts before it]
//   box           [min, max] corners of a space that holds all parts in the rest pose
//   sole          how far the ground lies below the foot joints, in metres; 0.10 when left out
//   fine          joints that deserve a finer grid of their own: [{ joint, box, cell }]. Head, hands and feet
//   clothes       GLSL for inkMaterial, painted by rest position, so every seam is a crisp drawn line
//                 Each region also says what it is `made` of (MADE_SKIN, MADE_LEATHER ...), and is drawn as that; cloth unless it says so
//   ribbons       optional cloth or hair that flies in the wind; see `ribbon` in cast-shapes.js
//
// How they are built: long and lean, a head about a seventh of the height. Loose clothes hang from a slim body in a few
// big folds. One main colour, one supporting colour and one small accent each; skin, hair and off-white do not count.
//
// How they are drawn: a new `id` draws a dark line, so a body keeps to a few of them (skin, hair, cloth, shoes).
// Everything else, from seams to eyelids, is a stroke painted in a deeper shade of its own colour.
import {
  armLoft, bend, bothSides, box, capsule, creases, cushion, drape, ellipsoid, fineGrids, fold, frustum, hands, hollow, legLoft,
  loft, onTrunk, ribbon, rounded, shoes, skeleton, sleeve, strap, trouser, yoke,
} from './cast-shapes.js';
import { barPaint, comb, design, ears, glsl, glslVector, hair, limbPaint, neck, neckPaint, PAINT, paintFace, scalp, sculptFace, skullOf } from './cast-paint.js';

const OFF_WHITE = 'vec3(0.90, 0.86, 0.77)';
// Cloth lying around a neck, lower in front.
const collarRoll = (y, radius, thick, dip = 0.25, back = 0) => (px, py, pz) => {
  const away = Math.sqrt(px * px + (pz + back) ** 2);
  return Math.sqrt((away - radius) ** 2 + (py - y + (pz + back) * dip) ** 2) - thick;
};

// GLSL for the colour test between head and collar: bare skin begins just under the chin in front, higher up at the back.
const bare = ({ at, size, tall }, chin = glsl(at[1] - 0.125 * size * tall)) => `(side < 0.078 + 1.3 * max(p.y - ${chin}, 0.0) && p.y > ${chin} - min(p.z, 0.02) * 0.6 || neckAt(p) < 0.0045 && (p.z > -0.045 || p.y > ${chin} + 0.012))`;

// The big folds everybody's clothes share, each where the cloth is squeezed or pulled: armpit, elbow and wrist ...
const sleeveFolds = (shoulder, elbow, wrist, big = 1) => creases(
  fold(shoulder + 0.060, -0.5, 0.016 * big, { width: 0.028, reach: 2.0, slant: 0.03 }),
  fold(elbow - 0.045, 0.1, 0.023 * big, { width: 0.030, reach: 2.2, slant: 0.022 }), fold(elbow + 0.032, -0.1, 0.019 * big, { width: -0.028, reach: 2.0, slant: -0.022 }),
  fold(wrist - 0.115, 1.2, 0.017 * big, { width: 0.026, reach: 7, slant: 0.014 }), fold(wrist - 0.062, -1.0, 0.016 * big, { width: 0.022, reach: 7, slant: -0.012 }));
// ... and crotch, knee and shoe.
const trouserFolds = (knee, hem, big = 1) => creases(
  fold(-0.130, 0.2, 0.013 * big, { width: 0.032, reach: 1.7, slant: 0.05 }), fold(knee + 0.085, 0.9, 0.012 * big, { width: 0.030, reach: 1.7, slant: 0.035 }),
  fold(knee + 0.035, 2.7, 0.017 * big, { width: 0.028, reach: 2.0, slant: 0.02 }), fold(knee - 0.050, -2.7, 0.015 * big, { width: -0.028, reach: 2.1, slant: -0.02 }),
  fold(hem + 0.115, 0.6, 0.014 * big, { width: 0.028, reach: 7, slant: 0.016 }), fold(hem + 0.055, -1.2, 0.016 * big, { width: 0.026, reach: 7, slant: -0.014 }));

// ---- The courier: a long yellow jacket and a bag ----

function courier() {
  const joints = skeleton({ torso: 0.98, shoulders: 0.168, stance: 0.088, legs: 1.06 });
  const [, S, y] = joints.armL, elbow = joints.foreL[1], wrist = joints.handL[1], knee = joints.shinL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.690, 0.050], size: 1.0, skin: [0.74, 0.46, 0.31], freckles: 1, jaw: 0.98, cheeks: 1.04, gaunt: 0.15, nose: { long: 0.95, wide: 1.0 },
    eye: { iris: [0.05, 0.46, 0.44], open: 0.46, half: 0.0212, squint: 0.16, gaze: [0.16, 0.06], lash: 0.6 }, brows: { color: [0.10, 0.06, 0.14], tilt: 0.10, lift: 0.0065, thick: 0.0062 },
    mouth: { curve: 9, tilt: 0.10, smirk: 0.8, lip: [0.62, 0.27, 0.25] },
  });
  const lock = comb(skullOf(looks)), cut = scalp(looks);
  const mop = hair([
    // Cut short behind, long on top, and all of it pushed over to one side.
    lock(-1.05, -0.90, 0.35, 1.62, 0.022, { lift: 0.18, flick: 0.10 }), lock(-0.95, -0.48, 0.20, 1.50, 0.029, { lift: 0.30, flick: 0.12 }), lock(-0.65, -0.10, 0.10, 1.66, 0.030, { lift: 0.36, flick: 0.13 }),
    lock(-0.30, 0.24, 0.10, 1.46, 0.032, { lift: 0.42, flick: 0.18 }), lock(0.05, 0.62, 0.10, 1.70, 0.031, { lift: 0.38, flick: 0.12 }), lock(0.45, 0.92, 0.15, 1.52, 0.029, { lift: 0.32, flick: 0.18 }),
    lock(0.95, 1.22, 0.20, 1.64, 0.026, { lift: 0.24, flick: 0.12 }),
    lock(1.80, 1.95, 0.20, 1.52, 0.030, { lift: 0.30, flick: 0.26 }), lock(-1.60, -1.75, 0.20, 1.40, 0.028, { lift: 0.24, flick: 0.24 }),
    lock(2.55, 2.70, 0.15, 1.72, 0.032, { lift: 0.28, flick: 0.24 }), lock(-2.90, -3.00, 0.15, 1.88, 0.032, { lift: 0.26, flick: 0.16 }), lock(-2.20, -2.30, 0.15, 1.66, 0.030, { lift: 0.26, flick: 0.26 }),
  ], 0.007, [[2, 0.3, 0.0018, 2, -1], [4, -0.1, 0.0022, 2, -1]]);
  const jacket = loft([
    [-0.150, 0.152, 0.114, 0.004], [-0.060, 0.152, 0.112, 0.002], [0.080, 0.143, 0.107], [0.200, 0.148, 0.112, 0.002], [0.320, 0.164, 0.121, 0.002],
    [0.420, 0.170, 0.112, -0.004], [0.480, 0.142, 0.090, -0.010], [0.525, 0.086, 0.064, -0.012],
  ], { square: 0.46, crease: creases(
    fold(0.100, 1.5, 0.034, { width: 0.036, reach: 1.7, slant: 0.05 }), fold(0.165, -1.3, 0.030, { width: 0.032, reach: 1.7, slant: -0.06 }), fold(0.020, -2.2, 0.027, { width: 0.034, reach: 1.5, slant: 0.04 }),
    fold(0.345, 0.95, 0.020, { width: 0.030, reach: 1.2, slant: 0.10 }), fold(0.330, -2.3, 0.022, { width: 0.032, reach: 1.3, slant: 0.09 })) });
  const shoulders = yoke(joints, { neck: 0.055, top: 0.560, radius: 0.055 });
  // The strap of the bag: from the bag up the back, over the right shoulder and down across the chest.
  const sling = strap((...p) => Math.min(jacket(...p), shoulders(...p)), [
    [0.175, 0.03, -0.07], [0.120, 0.11, -0.18], [0.040, 0.27, -0.20], [-0.040, 0.42, -0.18], [-0.088, 0.52, -0.09], [-0.096, 0.56, -0.01], [-0.090, 0.52, 0.08], [-0.050, 0.42, 0.18], [0.015, 0.31, 0.20], [0.080, 0.19, 0.18], [0.135, 0.09, 0.13], [0.175, 0.03, 0.02]]);
  return {
    name: 'Relay',
    about: 'A rooftop courier in a long yellow jacket, who knows every short cut over the city and none through it.',
    model: 'courier',
    joints,
    strands: { locks: mop.locks, color: [0.085, 0.065, 0.150], light: [0.24, 0.20, 0.38], count: 34, thick: 0.0016, over: 0.10, splay: 0.013 },
    stand: {
      root: [0, 10, -7], spine: [-3, -5, 7], chest: [4, -6, 7], head: [2, 20, -8],
      armL: [70.3, -76.6, 8.8], foreL: [18.3, -124.6, 35.1], handL: [-3.7, -4.7, 0],
      armR: [0.6, 13.2, 77.3], foreR: [5.1, 3.5, 2.4], handR: [0.3, 6.9, 9.1],
      legL: [-15.5, 0.6, 11.6], shinL: [13.6, 0.3, 1.1], footL: [3.2, 15.9, -5.3], legR: [3.2, -9.5, 12.6], shinR: [0.2, 0, -1.1], footR: [-3, -12, -4.2],
    },
    box: [[-0.93, -1.17, -0.21], [0.88, 0.91, 0.24]],
    fine: fineGrids(joints, [[-0.14, 0.40, -0.14], [0.14, 0.91, 0.21]], 1.04, 1),
    parts: [
      ...onTrunk(jacket),
      ['chest', shoulders, 0.035],
      ['chest', collarRoll(0.525, 0.082, 0.030, 0.42, 0.018), 0.022],                         // the hood, folded down
      ['chest', loft([[0.385, 0.064, 0.024, -0.126], [0.465, 0.098, 0.044, -0.118], [0.535, 0.092, 0.036, -0.094]], { square: 0.2 }), 0.030],
      ['chest', collarRoll(0.546, 0.062, 0.025, 0.32, 0.004), 0.004],                           // the scarf
      ...onTrunk(sling.shape, 0.010),
      ['hips', loft([[-0.190, 0.026, 0.118, -0.050, 0.188], [-0.020, 0.034, 0.128, -0.050, 0.186], [0.040, 0.026, 0.126, -0.050, 0.178]], { square: 0.75, edge: 0.010 }), 0.004],
      ['head', sculptFace(looks), 0.003], ...ears(looks), neck(looks, 0.49, 0.045), cut.part, ...mop.parts,
      ...armLoft(joints, [
        [S - 0.050, 0.050, 0.066, -0.006, -0.006], [S + 0.020, 0.066, 0.071, -0.003, -0.010], [S + 0.140, 0.062, 0.066, 0, -0.004], [elbow, 0.056, 0.061], [wrist - 0.140, 0.058, 0.060], [wrist - 0.060, 0.056, 0.058], [wrist - 0.008, 0.041, 0.043],
      ], { square: 0.42, crease: sleeveFolds(S, elbow, wrist) }),
      ...hands(joints, 1.04, { grip: { L: 0.72 } }),
      ...legLoft(joints, [
        [-0.030, 0.080, 0.092], [-0.180, 0.077, 0.087, 0.004, 0.002], [-0.380, 0.064, 0.072, 0.008], [knee, 0.058, 0.066, 0.012], [knee - 0.16, 0.057, 0.066, -0.006], [ankle + 0.12, 0.053, 0.060, -0.010], [ankle + 0.030, 0.056, 0.063, -0.006],
      ], { square: 0.32, crease: trouserFolds(knee, ankle + 0.03) }),
      ...shoes(joints),
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.04)}${paintFace(looks)}${neckPaint(looks, 0.49, 0.045)}${barPaint('strapAt', [sling.bars])}${mop.paint}${cut.paint}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 OCHRE = vec3(0.90, 0.61, 0.12), NAVY = vec3(0.13, 0.15, 0.29), RED = vec3(0.76, 0.15, 0.15);
  prepare(0.080);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.05; made = MADE_CLOTH;
  if (p.y > 0.45 && side < 0.11 && abs(length(vec2(length(p.xz + vec2(0.0, 0.004)) - 0.062, p.y - 0.546 + (p.z + 0.004) * 0.32))) < 0.0275) {
    color = cloth(RED, 0.2); id = 0.36;                                   // ---- scarf
    foldStroke(color, vec2(trunk.y * 0.06, p.y + p.z * 0.32), vec2(-0.10, 0.540), vec2(0.06, 0.556), 0.0040);
  } else if (${bare(looks)}) {
    headPaint(color, glow, id, p, vec3(0.085, 0.065, 0.150), vec3(0.34, 0.29, 0.50));
  } else if (side > ${glsl(wrist - 0.016)} && p.y > 0.3) {                                 // ---- hands
    helped = 0.55; id = 0.40; made = MADE_SKIN; gloss = 0.05;
    color = ${glslVector(looks.skin)} * mix(0.95, 1.04, noise3(p * 20.0));
    handLines(color, p);
  } else if (side > ${glsl(S + 0.032)} && p.y > 0.3) {                                // ---- sleeves
    color = cloth(OCHRE, 0.25);



    seam(color, p.y - ${glsl(y - 0.012)});
    seam(color, abs(arm.x - ${glsl(wrist - 0.034)}));
    if (p.x > 0.0) fill(color, max(abs(arm.x - ${glsl(S + 0.130)}) - 0.026, abs(p.z) - 0.030) + step(p.y, ${glsl(y)}), NAVY);      // one plain patch
  } else if (p.x > 0.158 && p.z < 0.080 && p.y < 0.050 && p.y > -0.196 && p.x > 0.158 + 0.010 * step(0.03, p.z)) {
    color = cloth(NAVY, 0.4); id = 0.20; made = MADE_LEATHER;                               // ---- bag
    float flap = p.y + 0.085 + (p.z + 0.05) * (p.z + 0.05) * 1.5;
    seam(color, flap);
    fill(color, max(abs(p.z + 0.050) - 0.011, abs(p.y + 0.082) - 0.024), NAVY * 0.6);
    fill(color, max(abs(p.z + 0.050) - 0.007, abs(p.y + 0.094) - 0.006), ${OFF_WHITE});
  } else if (p.y > -0.160 && !(p.y < -0.140 && vRestNormal.y < -0.5)) {    // ---- jacket
    color = cloth(OCHRE, 0.25);
    if (p.z > 0.0) {
      fill(color, abs(p.x + 0.009) - 0.021, mix(OCHRE, deeper(OCHRE), 0.16));   // storm flap over the zip
      seam(color, p.x - 0.012);
      fill(color, max(length(vec2(p.x + 0.009, (fract((p.y + 0.09) / 0.125) - 0.5) * 0.125)) - 0.0058, abs(p.y - 0.19) - 0.30), NAVY);
      float chest_ = max(abs(p.x - 0.078) - 0.034, abs(p.y - 0.372) - 0.040);
      seam(color, abs(chest_)); seam(color, max(abs(p.y - 0.390 + abs(p.x - 0.078) * 0.3), abs(p.x - 0.078) - 0.034));
      float flap = max(abs(side - 0.082) - 0.036, abs(p.y - 0.030 - side * 0.10) - 0.012);
      fill(color, flap, mix(OCHRE, deeper(OCHRE), 0.35)); seam(color, abs(flap));



    } else {
      seam(color, abs(p.y - 0.385 - side * 0.12) + step(0.455, p.y));

    }
    seam(color, abs(p.y + 0.118));
    if (strapAt(p) < 0.0) { color = cloth(NAVY, 0.3); id = 0.20; made = MADE_LEATHER; }
  } else if (p.y > ${glsl(ankle + 0.038)}) {                             // ---- trousers
    color = cloth(NAVY, 0.35); id = 0.16;
    seam(color, abs(p.z - 0.004));
  } else {
    id = 0.24;
    shoe(color, id, vec3(side - ${glsl(joints.footL[1])}, p.y - ${glsl(ankle)}, p.z), ${OFF_WHITE}, NAVY, vec3(0.93, 0.91, 0.86));
  }
}`,
    ribbons: [ribbon({
      joint: 'chest', at: [0.03, 0.375, -0.085], width: [0.030, 0.060], length: 0.95, drift: -0.25, turns: 1.4,
      surface: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  prepare(0.09);
  brushAt = vec3(vRest.x, 0.0, 0.0);
  gloss = 0.0; id = 0.94;
  color = vec3(0.76, 0.15, 0.15);
  color = mix(color, deeper(color), step(0.60, noise3(vec3(vRest.y * 1.8, vRest.x * 1.6, 3.0))) * 0.7);
  if (vRest.x > 0.925 && abs(fract(vRest.y * 5.0) - 0.5) > 0.36) discard;
}`,
    })],
  };
}

// ---- The lamplighter: a tall, gaunt man in a long coat ----

function lamplighter() {
  const joints = skeleton({ torso: 1.04, shoulders: 0.186, arms: 1.06, stance: 0.086, legs: 1.12 });
  const [, S, y] = joints.armL, wrist = joints.handL[1], elbow = joints.foreL[1], knee = joints.shinL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.732, 0.052], size: 1.0, tall: 1.07, skin: [0.70, 0.45, 0.33], jaw: 0.90, chin: 1.30, cheeks: 1.10, brow: 1.55, gaunt: 1.5, planes: 1.25,
    nose: { long: 1.25, wide: 0.90, out: 0.014 },
    eye: { iris: [0.62, 0.40, 0.12], open: 0.30, low: 0.34, half: 0.0200, slant: -0.04, squint: 0.35, gaze: [-0.20, 0.02], lash: 0.30 },
    brows: { color: [0.42, 0.40, 0.42], y: 0.037, thick: 0.0072, tilt: 0.16, arch: 0.008, lift: 0.009 }, mouth: { y: -0.072, curve: -2, tilt: 0.08, half: 0.023, full: 0.7, lip: [0.56, 0.28, 0.26] },
  });
  const [, ey, ez] = looks.at, lock = comb(skullOf(looks)), cut = scalp(looks, { line: 0.080 });
  const whisker = s => [[s * 0.003, ey - 0.055, ez + 0.110, 0.0085], [s * 0.022, ey - 0.061, ez + 0.102, 0.0100], [s * 0.042, ey - 0.078, ez + 0.086, 0.0065], [s * 0.052, ey - 0.106, ez + 0.076, 0.0015]];
  const grey = hair([
    whisker(1), whisker(-1),
    [[0, ey - 0.097, ez + 0.086, 0.0080], [0, ey - 0.112, ez + 0.082, 0.0125], [0.001, ey - 0.130, ez + 0.082, 0.0105], [0.003, ey - 0.156, ez + 0.084, 0.0015]],
    ...[1, -1].flatMap(s => [lock(s * 1.50, s * 1.75, 0.95, 1.95, 0.015, { lift: 0.06, flick: 0.10 }), lock(s * 2.05, s * 2.25, 0.95, 2.20, 0.020, { lift: 0.08, flick: 0.14 }), lock(s * 2.70, s * 2.80, 0.95, 2.30, 0.022, { lift: 0.08, flick: 0.14 })]),
  ], 0.007);
  const coat = loft([
    [-0.120, 0.152, 0.118], [0.020, 0.140, 0.108], [0.130, 0.128, 0.100], [0.270, 0.152, 0.114], [0.400, 0.178, 0.116], [0.480, 0.166, 0.100, -0.006], [0.530, 0.112, 0.076, -0.010], [0.565, 0.070, 0.060, -0.008],
  ], { square: 0.48, crease: creases(fold(0.165, 1.2, 0.025, { width: 0.030, reach: 1.7, slant: 0.05 }), fold(0.180, -1.6, 0.024, { width: 0.028, reach: 1.6, slant: -0.05 }), fold(0.060, -0.8, 0.022, { width: -0.028, reach: 1.5, slant: 0.04 }), fold(0.060, 2.0, 0.022, { width: -0.030, reach: 1.6, slant: -0.04 })) });
  const shoulders = yoke(joints, { neck: 0.058, top: 0.580, radius: 0.064 });
  const cape = loft([[0.275, 0.208, 0.158, 0.004], [0.360, 0.206, 0.148, 0.002], [0.450, 0.188, 0.122, -0.004], [0.525, 0.118, 0.086, -0.008], [0.565, 0.074, 0.066, -0.008]],
    { square: 0.30, edge: 0.008, crease: drape(0.54, 0.29, 0.018, 5, 0.6) });
  const collar = loft([[0.530, 0.094, 0.086, -0.006], [0.585, 0.099, 0.093, -0.008], [0.640, 0.115, 0.109, -0.016]], { square: 0.25, edge: 0.006 });
  const throat = loft([[0.500, 0.064, 0.056, -0.004], [0.700, 0.092, 0.086, -0.018]], { square: 0.25 });
  // The lantern hangs from the left hand, which points down.
  const hold = wrist - 0.020 + 0.085 * 1.08, low = y - 0.036;
  const hatY = ey + 0.082;
  return {
    name: 'Orsolo Vane',
    about: 'A lamplighter who solves cases by the shadows people leave: a long bottle-green coat, a flat hat and one amber light.',
    model: 'lamplighter',
    joints,
    strands: { locks: grey.locks, color: [0.50, 0.48, 0.50], light: [0.88, 0.87, 0.85], count: 20, thick: 0.0010, over: 0.22, splay: 0.009 },
    stand: {
      root: [0, 8, 3], spine: [-3, 2, -3], chest: [1, 4, -3], head: [4, -18, 3],
      armL: [5.7, -7.9, -57.1], foreL: [-29.6, -46.4, -37], handL: [7.5, 27.8, -9.5],
      armR: [2, 17.9, 78], foreR: [0.1, 3.3, 2.9], handR: [1.1, 6.9, 7.6],
      legL: [-3.3, -7.7, -6.8], shinL: [5.6, 0.1, 1.1], footL: [-3.2, 12, 2.3], legR: [-11.7, -16.7, -7.6], shinR: [12.5, -0.2, -1], footR: [-1.7, -12, 2.3],
    },
    box: [[-1.00, -1.23, -0.22], [1.11, 0.94, 0.25]],
    fine: fineGrids(joints, [[-0.225, 0.42, -0.225], [0.225, 0.95, 0.23]], 1.08, 1.06, { L: [[0, 0, 0], [0.135, 0, 0]] }, 0.0078),
    parts: [
      ...onTrunk(coat),
      ['chest', shoulders, 0.030],
      ['chest', cape, 0.020],
      ...armLoft(joints, [[S - 0.070, 0.056, 0.078, -0.004, -0.004], [S + 0.015, 0.078, 0.088, -0.002, -0.012], [S + 0.120, 0.086, 0.098, 0, -0.012], [S + 0.205, 0.093, 0.106, 0, -0.012]], { square: 0.2, edge: 0.008, crease: drape(S, S + 0.20, 0.015, 4, 0.9) }, 0.05),
      // A standing collar, open in front.
      ['chest', hollow(collar, (px, py, pz) => Math.min(throat(px, py, pz), Math.max(0.020 - pz, Math.abs(px) - 0.020 - (py - 0.53) * 0.75))), 0.006],
      ['head', sculptFace(looks), 0.003], ...ears(looks), neck(looks, 0.51, 0.046), cut.part, ...grey.parts,
      ['head', frustum(0, hatY - 0.004, 0.0020, 0, hatY + 0.012, -0.0005, 0.196, 0.190, 0.006), 0.005],
      ['head', loft([[hatY, 0.094, 0.112, -0.004], [hatY + 0.050, 0.090, 0.107, -0.006, 0.002], [hatY + 0.094, 0.080, 0.096, -0.012, 0.005]], { square: 0.2, edge: 0.018 }), 0.010],
      ...armLoft(joints, [
        [S - 0.058, 0.050, 0.064, -0.004, -0.004], [S + 0.030, 0.063, 0.066, 0, -0.006], [S + 0.150, 0.060, 0.063], [elbow, 0.055, 0.060], [wrist - 0.180, 0.057, 0.060], [wrist - 0.060, 0.060, 0.063], [wrist - 0.012, 0.062, 0.065],
      ], { square: 0.42, crease: sleeveFolds(S, elbow, wrist - 0.03) }),
      ...hands(joints, 1.08, { fingers: 1.10, grip: { L: 1 } }),
      // The skirts of the coat: one half to each leg, down to below the knee.
      ...bothSides((side, s) => {
        const skirt = loft([[-0.020, 0.090, 0.108, 0, -0.026], [-0.200, 0.094, 0.116, 0, -0.020], [-0.420, 0.104, 0.130, 0.002, -0.012], [knee - 0.110, 0.116, 0.148, 0.000, -0.004]],
          { square: 0.40, edge: 0.008, crease: drape(-0.05, knee - 0.08, 0.018, 5, s > 0 ? 0.4 : 1.7) });
        const placed = (px, py, pz) => skirt(s * px - joints.legL[1], py, pz);
        return [[`leg${side}`, placed, 0.014]];
      }),
      ...legLoft(joints, [[-0.10, 0.066, 0.074], [-0.38, 0.055, 0.062, 0.006], [knee, 0.050, 0.056, 0.012], [knee - 0.18, 0.050, 0.058, -0.006], [ankle + 0.06, 0.046, 0.052, -0.010]],
        { square: 0.3, crease: creases(fold(ankle + 0.20, 0.5, 0.012, { width: 0.026, reach: 7, slant: 0.016 }), fold(ankle + 0.145, -1.2, 0.012, { width: 0.024, reach: 7, slant: -0.012 })) }, 0.004),
      ...shoes(joints, { size: 1.06, high: 0.110 }),
      ['handL', capsule(hold, low, -0.052, hold, low, 0.066, 0.0075, 0.0075), 0.002],
      ...[-1, 1].map(s => ['handL', capsule(hold, low, 0.007 + s * 0.059, hold + 0.068, low, 0.007 + s * 0.030, 0.0060, 0.0060), 0.003]),
      ['handL', frustum(hold + 0.052, low, 0.007, hold + 0.088, low, 0.007, 0.018, 0.050, 0.004), 0.003],
      ['handL', frustum(hold + 0.086, low, 0.007, hold + 0.195, low, 0.007, 0.042, 0.036, 0.004), 0.003],
      ['handL', frustum(hold + 0.193, low, 0.007, hold + 0.210, low, 0.007, 0.046, 0.046, 0.004), 0.003],
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.08)}${paintFace(looks)}${neckPaint(looks, 0.51, 0.046)}${grey.paint}${cut.paint}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 GREEN = vec3(0.12, 0.31, 0.26), BROWN = vec3(0.27, 0.17, 0.13), AMBER = vec3(1.0, 0.70, 0.18);
  prepare(0.090);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.05; made = MADE_CLOTH;
  float around = length(p.xz), brim = p.y - ${glsl(hatY - 0.004)} - p.z * 0.156;
  if (side < 0.25 && brim > -0.008 && (around > 0.125 || brim > 0.004 || vRestNormal.y < -0.7)) {   // ---- hat
    color = cloth(BROWN, 0.2); id = 0.70; head = 1.0;
    if (vRestNormal.y < -0.4) color = BROWN * 0.35;
    else if (around < 0.125) fill(color, abs(brim - 0.030) - 0.012, BROWN * 0.55);
  } else if (p.y > 0.548 && p.y < 0.646 && (p.z < 0.045 || side > 0.018 + (p.y - 0.53) * 0.68) && length(p.xz + vec2(0.0, 0.012)) > 0.071 + (p.y - 0.548) * 0.19 && neckAt(p) > 0.0045) {
    color = cloth(GREEN, 0.1); id = 0.12;                                // ---- collar
    if (dot(p.xz + vec2(0.0, 0.018), vRestNormal.xz) < 0.0) color = GREEN * 0.62;
    else seam(color, abs(p.y - 0.624));
  } else if (${bare(looks)}) {
    headPaint(color, glow, id, p, vec3(0.56, 0.54, 0.56), vec3(0.86, 0.85, 0.84));
    if (faceEdge(p) < 1.0 && faceAt(p).y < -0.040) {                       // two days without a razor
      vec3 f = faceAt(p);
      if (id < 0.5 && f.y > -0.118 && f.y < -0.050 - 0.35 * max(0.045 - abs(f.x), 0.0) + 0.02) color = mix(color, vec3(0.42, 0.36, 0.40), 0.22);
    }
  } else if (p.x > ${glsl(hold + 0.048)} && p.y > 0.3 || p.x > ${glsl(hold - 0.010)} && p.y > 0.3 && (p.z > 0.062 || p.z < -0.049)) {
    vec3 q = p - vec3(${glsl(hold)}, ${glsl(low)}, 0.007);                // ---- lantern
    color = BROWN * 0.6; id = 0.50; gloss = 0.4; made = MADE_METAL;
    float pane = max(abs(q.x - 0.140) - 0.045, (abs(fract(atan(q.z, q.y) * 0.6366) - 0.5) - 0.38) * 0.06);
    fill(color, pane, AMBER); fill(color, max(pane, abs(q.x - 0.150) - 0.018), vec3(1.0, 0.94, 0.66));
    glow = step(pane, 0.0);
    if (pane < 0.0) made = MADE_GLASS;
  } else if (side > ${glsl(wrist - 0.016)} && p.y > 0.3) {
    helped = 0.55; id = 0.30; made = MADE_LEATHER; color = cloth(BROWN, 0.1);                 // ---- gloves
    handLines(color, p);
  } else if (p.y > 0.262 && side < ${glsl(S + 0.212)} && (side > ${glsl(S + 0.010)} || abs(p.z) > 0.122 || p.y > 0.45)) {
    color = cloth(GREEN * 1.08, 0.2);                                    // ---- shoulder cape
    if (side < 0.215 ? p.y < 0.268 : arm.x > ${glsl(S + 0.203)}) color = GREEN * 0.5;
    seam(color, side < 0.215 ? abs(p.y - 0.296) : abs(arm.x - ${glsl(S + 0.185)}));
    if (p.z > 0.0) seam(color, abs(p.x));
    fill(color, max(length(p.xy - vec2(0.0, 0.515)) - 0.010, -p.z), AMBER * 0.8);
  } else if (side > ${glsl(S + 0.010)} && p.y > 0.3) {                                // ---- sleeves
    color = cloth(GREEN, 0.2);
    seam(color, abs(arm.x - ${glsl(wrist - 0.085)}));
  } else if (p.y > ${glsl(knee - 0.116)} && !(p.y < -0.30 && vRestNormal.y < -0.7)) {
    color = cloth(GREEN, 0.2);                                           // ---- coat
    if (p.z > 0.0) {
      seam(color, abs(p.x + 0.010));
      if (p.y > 0.06 && p.y < 0.24) fill(color, length(vec2(p.x - 0.022, (fract((p.y - 0.06) / 0.085) - 0.5) * 0.085)) - 0.0075, BROWN);
      float flap = max(abs(side - 0.100) - 0.036, abs(p.y + 0.060 - side * 0.12) - 0.010);
      seam(color, abs(flap));
    } else if (p.y < 0.0) seam(color, abs(p.x));
    if (abs(p.y - 0.115) < 0.019) {
      color = cloth(BROWN, 0.2); id = 0.14; made = MADE_LEATHER;
      float buckle = abs(max(side - 0.022, abs(p.y - 0.115) - 0.014)) - 0.003;
      if (p.z > 0.0) { fill(color, buckle, AMBER * 0.75); if (buckle < 0.0) made = MADE_METAL; }
    }
    seam(color, abs(p.y - ${glsl(knee - 0.085)}));
  } else if (p.y > ${glsl(ankle + 0.118)}) {
    color = cloth(BROWN * 1.15, 0.2); id = 0.16;                         // ---- trousers
    seam(color, abs(p.z - 0.004));
  } else {
    id = 0.24;
    shoe(color, id, vec3(side - ${glsl(joints.footL[1])}, p.y - ${glsl(ankle)}, p.z), BROWN * 0.72, BROWN * 1.5, BROWN * 0.5);
  }
}`,
  };
}

// ---- The skater: a short jacket over very long legs ----

function skater() {
  const joints = skeleton({ torso: 0.96, shoulders: 0.154, arms: 0.98, stance: 0.080, legs: 1.09 });
  const [, S, y] = joints.armL, wrist = joints.handL[1], elbow = joints.foreL[1], knee = joints.shinL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.662, 0.050], size: 1.0, skin: [0.47, 0.28, 0.20], blush: [0.80, 0.28, 0.20], jaw: 0.94, chin: 0.90, cheeks: 1.12, brow: 0.8, gaunt: 0.8,
    nose: { long: 0.86, wide: 1.25, out: -0.003 },
    eye: { iris: [0.52, 0.30, 0.08], open: 0.40, half: 0.0218, slant: 0.20, size: 0.60, squint: 0.12, gaze: [-0.18, 0.06], lash: 0.85 },
    brows: { color: [0.07, 0.05, 0.12], tilt: 0.16, arch: 0.010, thick: 0.0052, lift: 0.008 },
    mouth: { open: 0.4, curve: 10, half: 0.028, tilt: 0.09, smirk: 0.7, lip: [0.56, 0.20, 0.20], full: 1.2 },
  });
  const [, ey, ez] = looks.at, lock = comb(skullOf(looks)), cut = scalp(looks, { thick: 0.008, line: 0.074 });
  const curls = hair([
    // Pulled back tight; only a swept wave and two loose strands get away.
    lock(-0.55, 0.25, 0.75, 1.24, 0.017, { lift: 0.10 }), lock(-0.80, -0.55, 0.60, 1.20, 0.018, { lift: 0.08 }), lock(-0.10, 0.80, 0.65, 1.28, 0.017, { lift: 0.12 }),
    lock(1.02, 1.12, 1.05, 1.84, 0.0085, { lift: 0.06, flick: 0.12 }), lock(-1.05, -1.18, 1.05, 1.78, 0.0080, { lift: 0.06, flick: 0.14 }),
    [[0, ey + 0.090, ez - 0.085, 0.036], [0, ey + 0.108, ez - 0.112, 0.030], [0, ey + 0.118, ez - 0.128, 0.028]],
  ], 0.012, [[0, 0.3, 0.0022, 1, -1], [2, 0, 0.0026, 1, -1]]);
  const band = rounded([[-0.088, ey, ez - 0.016, 0.0075], [-0.094, ey + 0.070, ez - 0.020, 0.0075], [-0.060, ey + 0.130, ez - 0.022, 0.0080], [0, ey + 0.150, ez - 0.022, 0.0080], [0.060, ey + 0.130, ez - 0.022, 0.0080], [0.094, ey + 0.070, ez - 0.020, 0.0075], [0.088, ey, ez - 0.016, 0.0075]]);
  const body = loft([[-0.120, 0.104, 0.084, -0.004], [-0.040, 0.128, 0.100, -0.006], [0.060, 0.106, 0.086, -0.002], [0.140, 0.096, 0.078], [0.260, 0.116, 0.092, 0.004], [0.380, 0.130, 0.092, 0.002], [0.460, 0.110, 0.072, -0.004], [0.518, 0.062, 0.058, -0.004]], { square: 0.30 });
  const jacket = loft([[0.165, 0.128, 0.104], [0.215, 0.150, 0.120], [0.300, 0.158, 0.121], [0.400, 0.158, 0.106, -0.002], [0.465, 0.132, 0.084, -0.008], [0.515, 0.080, 0.064, -0.010]],
    { square: 0.42, crease: creases(fold(0.235, 1.3, 0.027, { width: 0.026, reach: 2.0, slant: 0.03 }), fold(0.250, -1.5, 0.027, { width: 0.026, reach: 1.9, slant: -0.03 }), fold(0.345, -1.1, 0.020, { width: 0.028, reach: 1.1, slant: -0.09 }), fold(0.330, 2.4, 0.024, { width: 0.030, reach: 1.5, slant: -0.07 })) });
  const shoulders = yoke(joints, { neck: 0.050, top: 0.540, radius: 0.050 });
  // How far a point is outside the open front, for cutting it and for telling the top from the jacket.
  const front = (px, py) => Math.abs(px + 0.004) - 0.016 - Math.max(0, py - 0.20) * 0.17;
  const wheel = 0.031;
  return {
    name: 'Kit Marimba',
    about: 'A roller-rink street dancer who skates on walls: a short brick-red jacket, endless legs and a ponytail to match.',
    model: 'skater',
    joints,
    strands: { locks: curls.locks, color: [0.070, 0.085, 0.200], light: [0.20, 0.26, 0.48], count: 18, thick: 0.0010, over: 0.18, splay: 0.010, curl: { size: 0.0045, turns: 2.6 } },
    stand: {
      root: [-2, -12, 8], spine: [-4, 5, -8], chest: [4, 9, -8], head: [0, -18, 8],
      armL: [65.2, -45.3, -22.3], foreL: [15.4, -76.8, 26.7], handL: [5.4, -16.8, 7.3],
      armR: [65.2, 45.3, 22.3], foreR: [15.4, 76.8, -26.7], handR: [5.4, 16.8, -7.3],
      legL: [5.2, 11.3, -12.9], shinL: [0.2, 0, 1.1], footL: [-2.2, 10, 3], legR: [-14.7, -4.4, -13.6], shinR: [12.7, -0.2, -1], footR: [4.2, -14, 4.6],
    },
    box: [[-0.84, -1.27, -0.17], [0.90, 0.85, 0.23]],
    sole: 0.173,
    fine: fineGrids(joints, [[-0.14, 0.41, -0.145], [0.14, 0.86, 0.21]], 0.98, 1),
    parts: [
      ...onTrunk(body),
      ['chest', hollow(jacket, (px, py, pz) => Math.max(0.050 - pz, front(px, py))), 0.004],   // worn open
      ['chest', shoulders, 0.030],
      ['chest', collarRoll(0.500, 0.053, 0.011, 0.36, 0.004), 0.004],                                 // the neck of the top
      ['chest', hollow(collarRoll(0.522, 0.068, 0.023, 0.34, 0.006), (px, py, pz) => Math.max(0.010 - pz, Math.abs(px) - 0.048)), 0.006],   // a ribbed collar, open too
      ['head', sculptFace(looks), 0.003], ...ears(looks), neck(looks, 0.485, 0.0385), cut.part, ...curls.parts,
      ['head', bend(band), 0.002],
      ...bothSides((side, s) => [['head', frustum(s * 0.078, ey - 0.004, ez - 0.016, s * 0.106, ey - 0.004, ez - 0.016, 0.034, 0.030, 0.008), 0.003]]),
      ['head', cushion([0, ey + 0.106, ez - 0.109], [0, 0.5, -0.8], 0.040, 0.013), 0.003],
      ...armLoft(joints, [
        [S - 0.045, 0.048, 0.060, -0.004, -0.006], [S + 0.025, 0.064, 0.068, 0, -0.010], [S + 0.140, 0.063, 0.068, 0, -0.004], [elbow, 0.059, 0.065], [wrist - 0.170, 0.063, 0.066], [wrist - 0.080, 0.062, 0.064], [wrist - 0.036, 0.042, 0.043], [wrist - 0.010, 0.035, 0.037],
      ], { square: 0.36, crease: sleeveFolds(S, elbow, wrist - 0.030, 1.05) }),
      ...hands(joints, 0.98, { fingers: 1.08, thick: 0.92, grip: { R: 1 } }),
      ...legLoft(joints, [
        [-0.020, 0.064, 0.092, -0.004], [-0.180, 0.067, 0.082, 0.002, 0.002], [-0.400, 0.051, 0.060, 0.008], [knee, 0.043, 0.049, 0.012], [knee - 0.150, 0.044, 0.054, -0.012], [ankle + 0.17, 0.034, 0.040, -0.014], [ankle + 0.06, 0.036, 0.042, -0.012],
      ], { square: 0.25, crease: trouserFolds(knee, ankle + 0.10, 0.60) }, 0.05),
      ...shoes(joints, { size: 0.94, high: 0.120, heavy: 0.90 }),
      ...bothSides((side, s) => {
        const x = joints.footL[1] + 0.003, axle = ankle - 0.142;
        return [-0.045, 0.125].flatMap(z => [
          [`foot${side}`, box(s * x, ankle - 0.108, z, 0.020, 0.022, 0.024, 0.006), 0.004],
          ...[-1, 1].map(end => [`foot${side}`, frustum(s * x + end * 0.018, axle, z, s * x + end * 0.052, axle, z, wheel, wheel, 0.008), 0.003]),
          [`foot${side}`, capsule(s * x - 0.03, axle, z, s * x + 0.03, axle, z, 0.013, 0.013), 0.003],
        ]);
      }),
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 0.98)}${paintFace(looks)}${neckPaint(looks, 0.485, 0.0385)}${curls.paint}${cut.paint}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 BRICK = vec3(0.76, 0.24, 0.17), PLUM = vec3(0.19, 0.14, 0.26), MUSTARD = vec3(0.94, 0.68, 0.16);
  const vec3 SKIN = ${glslVector(looks.skin)};
  prepare(0.075);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.05; made = MADE_CLOTH;
  float open_ = abs(p.x + 0.004) - 0.0175 - max(0.0, p.y - 0.20) * 0.17;
  if (p.y > 0.47 && abs(length(vec2(length(p.xz + vec2(0.0, 0.006)) - 0.068, p.y - 0.522 + (p.z + 0.006) * 0.34))) < 0.0255 && !(p.z > 0.006 && side < 0.046)) {
    color = cloth(PLUM, 0.0); knit(color, trunk.y * 6.0);                // ---- ribbed collar
  } else if (${bare(looks)}) {
    vec3 cup = vec3(side - 0.092, p.yz - vec2(${glsl(ey - 0.004)}, ${glsl(ez - 0.016)}));
    vec3 tie = p - vec3(0.0, ${glsl(ey + 0.106)}, ${glsl(ez - 0.109)});
    vec2 hoop_ = vec2(p.z - ${glsl(ez - 0.021)}, 0.0);
    if (side > 0.076 && length(cup.yz) < 0.036) {
      color = PLUM * 0.8; id = 0.52; gloss = 0.3; head = 1.0; made = MADE_METAL;               // headphones
      if (side > 0.100) fill(color, abs(length(cup.yz) - 0.017) - 0.004, MUSTARD);
    } else if (abs(hoop_.x) < 0.0095 && p.y > ${glsl(ey + 0.02)} && skinAt(p) > -0.002 && length((p - vec3(0.0, ${glsl(ey + 0.034)}, ${glsl(ez - 0.016)})) / vec3(0.087, 0.107, 0.108)) > 1.035) {
      color = PLUM * 0.8; id = 0.52; gloss = 0.3; head = 1.0; made = MADE_METAL;
    } else if (abs(dot(tie, normalize(vec3(0.0, 0.5, -0.8)))) < 0.0125 && length(tie) < 0.045 && p.z < 0.0) {
      color = BRICK; id = 0.54; head = 1.0;
    } else headPaint(color, glow, id, p, vec3(0.070, 0.085, 0.200), vec3(0.25, 0.36, 0.66));
  } else if (side > ${glsl(wrist - 0.014)} && p.y > 0.3) {                 // ---- hands
    helped = 0.55; id = 0.40; made = MADE_SKIN;
    color = SKIN * mix(0.95, 1.04, noise3(p * 20.0));
    handLines(color, p);
  } else if (side > ${glsl(S + 0.030)} && p.y > 0.3) {                                // ---- sleeves
    color = cloth(BRICK, 0.2);

    seam(color, p.y - ${glsl(y - 0.012)});
    if (arm.x > ${glsl(wrist - 0.044)}) { color = cloth(PLUM, 0.0); knit(color, arm.y * 5.0); }
  } else if (p.y > 0.155) {                                              // ---- jacket and top
    bool inner = p.z > 0.030 && open_ < 0.0;
    if (p.y < 0.168) color = vRestNormal.y < -0.5 ? BRICK * 0.5 : cloth(PLUM, 0.2);
    else if (inner) { color = cloth(${OFF_WHITE}, 0.0); id = 0.30; if (length(vec2(length(p.xz + vec2(0.0, 0.004)) - 0.053, p.y - 0.500 + (p.z + 0.004) * 0.36)) < 0.0135) color = mix(color, deeper(color), 0.35); }
    else {
      color = cloth(BRICK, 0.2);
      if (p.y < 0.200) { color = cloth(PLUM, 0.0); knit(color, trunk.y * 9.0); }
      else if (p.z > 0.0) {
        seam(color, open_ - 0.013);
        seam(color, max(abs((side - 0.092) + (p.y - 0.29) * 0.5), abs(p.y - 0.290) - 0.028));   // slanted pockets
      } else { seam(color, abs(p.y - 0.400)); }
    }
  } else if (p.y > ${glsl(ankle + 0.128)}) {                             // ---- high trousers
    color = cloth(PLUM, 0.3); id = 0.16;
    if (p.y > 0.110) { seam(color, p.y - 0.118); if (p.z > 0.0) fill(color, length(p.xy - vec2(0.0, 0.140)) - 0.0065, MUSTARD); }
    else if (p.z > 0.0 && p.y > -0.03) seam(color, p.x);

    if (side > 0.09) fill(color, abs(p.z - 0.002) - 0.0045, BRICK);         // one stripe down the side
  } else {                                                               // ---- skates
    id = 0.24;
    vec3 q = vec3(side - ${glsl(joints.footL[1])}, p.y - ${glsl(ankle)}, p.z);
    shoe(color, id, q, ${OFF_WHITE}, PLUM, BRICK * 0.7);
    if (q.y < -0.101) {
      color = vec3(0.34, 0.32, 0.38); id = 0.30; made = MADE_METAL;
      if (abs(q.x - 0.003) > 0.016 && q.y < -0.108) { color = MUSTARD; made = MADE_RUBBER; if (abs(q.x - 0.003) > 0.048) fill(color, length(vec2(q.y + 0.142, min(abs(p.z + 0.045), abs(p.z - 0.125)))) - 0.012, PLUM); }
    }
  }
}`,
    // The ponytail: one full mass of broad locks, cut off bluntly at different lengths.
    ribbons: [
      { length: 0.70, width: 0.046, belly: 0.026, drift: 0, phase: 0, lit: 0.30 }, { length: 0.60, width: 0.034, belly: 0.020, drift: -0.060, phase: 0.05, lit: -0.20 },
      { length: 0.54, width: 0.036, belly: 0.018, drift: 0.075, phase: -0.05, lit: 0.10 }, { length: 0.64, width: 0.030, belly: 0.018, drift: 0.030, phase: 0.20, lit: -0.35 },
      // Thin locks that got away, so that the tail has an outline of hair.
      ...[[0.66, 0.115, 0.5], [0.72, -0.125, -0.4], [0.58, 0.160, 0.9], [0.76, 0.010, -0.8], [0.50, -0.170, 1.3], [0.62, 0.060, 1.8]].map(([length, drift, phase]) => ({ length, width: 0.0065, belly: 0.003, drift, phase, lit: 9 })),
    ].map(({ length, width, belly, drift, phase, lit }) => ribbon({
      made: 'hair', joint: 'head', at: [drift * 0.25, 0.318, -0.075], away: [0, 0.35, -0.9], awayOf: 'head', pull: 0.20,
      length, width: [width, width * 1.35], depth: [width * 0.85, width * 0.50], belly, taper: 16, sides: 12, wave: 0.42, drift: drift - 0.12, phase, turns: 0.4,
      surface: /* glsl */`${PAINT}
void surface(inout vec3 color, inout float glow, inout float id) {
  prepare(0.07);
  brushAt = vRest * vec3(1.0, 0.1, 1.0);
  gloss = 0.0; id = 0.60; head = 1.0;
  const vec3 HAIR = vec3(0.070, 0.085, 0.200), LIGHT = vec3(0.25, 0.36, 0.66);
  float t = vRest.x / ${glsl(length)};
  // Cut with blunt scissors: every strand ends at a length of its own.
  float strand_ = vRest.y * 3.2 + ${glsl(phase * 20)}, tooth = abs(fract(strand_) - 0.5) * 2.0;
  if (t > 0.985 - (0.05 + 0.10 * hash(vec2(floor(strand_), 3.0))) * tooth - 0.07 * hash(vec2(floor(strand_), 9.0))) discard;
  color = HAIR * mix(0.80, 1.08, step(0.48, noise3(vec3(vRest.y * 6.0, vRest.x * 1.2, ${glsl(length * 9)}))));
  float swell = sin(clamp((t - 0.08) / 0.75, 0.0, 1.0) * 3.14159);
  fill(color, abs(vRest.y - ${glsl(lit)} - 0.10 * sin(t * 4.0)) - 0.055 * swell, LIGHT);
}`,
    })),
  };
}

// ---- The mechanic: broad shoulders, rolled sleeves ----

function mechanic() {
  const joints = skeleton({ torso: 1.02, shoulders: 0.214, arms: 1.0, stance: 0.096, legs: 0.98 });
  const [, S, y] = joints.armL, wrist = joints.handL[1], elbow = joints.foreL[1], knee = joints.shinL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.714, 0.058], size: 1.05, tall: 0.96, skin: [0.80, 0.54, 0.42], blush: [0.85, 0.28, 0.22], jaw: 1.24, chin: 1.55, cheeks: 1.06, brow: 1.5, gaunt: 0.2,
    nose: { long: 1.02, wide: 1.60, out: 0.006 },
    eye: { iris: [0.24, 0.40, 0.56], open: 0.30, low: 0.32, half: 0.0190, slant: -0.08, squint: 0.25, lash: 0.30, gaze: [0.16, 0.02] },
    brows: { color: [0.40, 0.36, 0.36], y: 0.036, thick: 0.0088, tilt: 0.02, arch: 0.005, lift: -0.005 }, mouth: { y: -0.071, curve: 4, half: 0.026, full: 0.75, tilt: 0.10, smirk: 1.2, lip: [0.60, 0.32, 0.29] },
  });
  const [, ey, ez] = looks.at, lock = comb(skullOf(looks)), cut = scalp(looks, { thick: 0.006, line: 0.072 });
  const beard = hair([
    // A short, square beard: it widens the jaw and leaves the mouth free.
    ...[1, -1].flatMap(s => [
      [[s * 0.083, ey - 0.030, ez + 0.012, 0.0080], [s * 0.078, ey - 0.066, ez + 0.026, 0.0150], [s * 0.062, ey - 0.098, ez + 0.046, 0.0170], [s * 0.046, ey - 0.124, ez + 0.060, 0.0020]],
      [[s * 0.058, ey - 0.088, ez + 0.058, 0.0130], [s * 0.040, ey - 0.110, ez + 0.070, 0.0160], [s * 0.026, ey - 0.138, ez + 0.076, 0.0020]],
      [[s * 0.004, ey - 0.052, ez + 0.112, 0.0085], [s * 0.026, ey - 0.057, ez + 0.104, 0.0098], [s * 0.046, ey - 0.074, ez + 0.086, 0.0070], [s * 0.054, ey - 0.092, ez + 0.072, 0.0015]],
    ]),
    [[0, ey - 0.094, ez + 0.086, 0.0080], [0.001, ey - 0.114, ez + 0.080, 0.0190], [0.003, ey - 0.146, ez + 0.080, 0.0020]],
    ...[1, -1].map(s => [[s * 0.044, ey - 0.096, ez + 0.066, 0.0140], [s * 0.022, ey - 0.110, ez + 0.076, 0.0170], [s * 0.012, ey - 0.140, ez + 0.080, 0.0020]]),
    lock(2.30, 2.40, 1.20, 2.10, 0.012, { lift: 0.04 }), lock(-2.30, -2.40, 1.20, 2.10, 0.012, { lift: 0.04 }),
  ], 0.016);
  const overall = loft([
    [-0.100, 0.150, 0.112], [-0.020, 0.160, 0.126, 0.002], [0.080, 0.160, 0.130, 0.012], [0.200, 0.172, 0.136, 0.010], [0.330, 0.204, 0.146, 0.004], [0.430, 0.216, 0.130, -0.004], [0.500, 0.178, 0.104, -0.012], [0.555, 0.104, 0.080, -0.012],
  ], { square: 0.50, crease: creases(
    fold(0.115, 1.3, 0.034, { width: 0.032, reach: 1.9, slant: 0.04 }), fold(0.130, -1.4, 0.034, { width: 0.034, reach: 1.9, slant: -0.04 }), fold(0.185, 0.4, 0.020, { width: 0.030, reach: 1.4, slant: -0.05 }),
    fold(0.360, 1.1, 0.022, { width: 0.032, reach: 1.1, slant: 0.09 }), fold(0.350, -1.1, 0.022, { width: 0.032, reach: 1.1, slant: -0.09 })) });
  const shoulders = yoke(joints, { neck: 0.072, top: 0.598, radius: 0.067 });
  const carrier = strap((px, py, pz) => Math.min(overall(px, py, pz), shoulders(px, py, pz)), [
    [0.095, 0.440, -0.17], [0.102, 0.530, -0.12], [0.108, 0.600, -0.02], [0.112, 0.560, 0.09], [0.118, 0.450, 0.19], [0.124, 0.330, 0.20], [0.140, 0.220, 0.18], [0.190, 0.160, 0.08], [0.180, 0.165, -0.06], [0.110, 0.200, -0.17]], 0.020, 0.008);
  // The spanner in the right hand lies along z.
  const hold = -(wrist - 0.020 + 0.085 * 1.16), low = y - 0.036;
  return {
    name: 'Bram Gasket',
    about: 'A repairer with shoulders like a doorway and a tool for every bolt, in grey-blue overalls worn soft at the knees.',
    model: 'mechanic',
    joints,
    strands: { locks: beard.locks, color: [0.34, 0.30, 0.31], light: [0.72, 0.68, 0.66], count: 24, thick: 0.0011, over: 0.18, splay: 0.008, curl: { size: 0.0022, turns: 1.6 } },
    stand: {
      root: [0, -6, -4], spine: [2, 4, 4], chest: [4, 4, 4], head: [2, -14, -3],
      armL: [-28.7, 40.3, -37.9], foreL: [39.2, -64.6, -66.1], handL: [25, -15.7, 3.2],
      armR: [0, 18, 66.6], foreR: [-0.2, 3.6, 2.8], handR: [-0.1, 9.5, 13.6],
      legL: [-15.1, 16.9, 13.8], shinL: [13.3, 0.4, 1.2], footL: [1.8, 15.9, -6.7], legR: [-5.2, 5.6, 5.9], shinR: [11, -0.2, -1.2], footR: [-6.3, -14, -0.2],
    },
    box: [[-0.93, -1.09, -0.25], [0.94, 0.91, 0.28]],
    fine: fineGrids(joints, [[-0.135, 0.41, -0.12], [0.135, 0.92, 0.235]], 1.16, 1.16, { R: [[0, 0, -0.05], [0, 0, 0.17]] }),
    parts: [
      ...onTrunk(overall),
      ['chest', shoulders, 0.035],
      ['chest', collarRoll(0.576, 0.086, 0.024, 0.42, 0.006), 0.008],                          // a soft collar
      ...onTrunk((px, py, pz) => carrier.shape(Math.abs(px), py, pz), 0.010),
      ['chest', loft([[0.150, 0.110, 0.040, -0.165], [0.300, 0.122, 0.050, -0.168], [0.455, 0.112, 0.042, -0.158]], { square: 0.65, edge: 0.016 }), 0.006],   // a flat tool pack
      ['chest', capsule(-0.118, 0.482, -0.160, 0.118, 0.482, -0.160, 0.030, 0.030), 0.005],
      ['hips', loft([[-0.150, 0.026, 0.060, 0.010, -0.172], [-0.010, 0.028, 0.064, 0.010, -0.170], [0.040, 0.020, 0.060, 0.010, -0.160]], { square: 0.7, edge: 0.008 }), 0.005],
      ['head', sculptFace(looks), 0.003], ...ears(looks), neck(looks, 0.535, 0.063), cut.part, ...beard.parts,
      // A knitted cap, rolled up at the edge.
      ['head', (px, py, pz) => Math.max(ellipsoid(0, ey + 0.056, ez - 0.022, 0.096, 0.112, 0.114)(px, py, pz), ey + 0.052 + (pz - ez) * 0.22 - py), 0.004],
      ['head', loft([[ey + 0.050, 0.092, 0.110, ez - 0.020], [ey + 0.080, 0.097, 0.115, ez - 0.022], [ey + 0.102, 0.093, 0.110, ez - 0.023]], { square: 0.1, edge: 0.010 }), 0.004],
      ...armLoft(joints, [
        [S - 0.070, 0.066, 0.080, -0.006, -0.008], [S + 0.020, 0.082, 0.087, -0.002, -0.012], [S + 0.140, 0.074, 0.080, 0, -0.004], [elbow - 0.01, 0.066, 0.072], [elbow + 0.045, 0.066, 0.070], [elbow + 0.078, 0.062, 0.066],
      ], { square: 0.3, crease: creases(fold(S + 0.070, -0.4, 0.016, { width: 0.030, reach: 2.0, slant: 0.03 }), fold(elbow - 0.060, 0.1, 0.021, { width: 0.032, reach: 2.4, slant: 0.02 }), fold(elbow + 0.015, -0.1, 0.017, { width: -0.026, reach: 2.2, slant: -0.02 })) }),
      ...bothSides((side, s) => [[`fore${side}`, frustum(s * (elbow + 0.052), y, 0, s * (elbow + 0.088), y, 0, 0.068, 0.067, 0.012), 0.004]]),   // the rolled sleeve
      ...armLoft(joints, [[elbow + 0.03, 0.044, 0.050], [elbow + 0.11, 0.045, 0.051, 0.002], [wrist - 0.06, 0.032, 0.038], [wrist + 0.01, 0.027, 0.033]], { square: 0.2 }, 0.004),
      ...hands(joints, 1.16, { curl: 1.1, thick: 1.14, grip: { L: 0.72, R: 1 } }),
      ['handR', capsule(hold, low, -0.075, hold, low, 0.190, 0.0115, 0.0115), 0.002],
      ['handR', frustum(hold, low - 0.0085, -0.086, hold, low + 0.0085, -0.086, 0.024, 0.024, 0.004), 0.004],
      ['handR', hollow(frustum(hold, low - 0.0085, 0.212, hold, low + 0.0085, 0.212, 0.038, 0.038, 0.004), box(hold - 0.006, low, 0.244, 0.0135, 0.05, 0.034, 0.002)), 0.004],
      ...legLoft(joints, [
        [-0.030, 0.086, 0.100], [-0.180, 0.082, 0.094, 0.004, 0.002], [-0.360, 0.071, 0.081, 0.008], [knee, 0.066, 0.075, 0.012], [knee - 0.15, 0.064, 0.073, -0.006], [ankle + 0.15, 0.060, 0.068, -0.010], [ankle + 0.095, 0.063, 0.071, -0.010],
      ], { square: 0.34, crease: trouserFolds(knee, ankle + 0.095, 1.25) }, 0.05),
      ...shoes(joints, { size: 1.14, high: 0.120, heavy: 1.14 }),
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.16)}${paintFace(looks)}${neckPaint(looks, 0.535, 0.063)}${barPaint('strapAt', [carrier.bars])}${beard.paint}${cut.paint}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 BLUE = vec3(0.30, 0.41, 0.53), LEATHER = vec3(0.33, 0.20, 0.13), RUST = vec3(0.78, 0.30, 0.12), STEEL = vec3(0.56, 0.60, 0.64);
  const vec3 SKIN = ${glslVector(looks.skin)};
  prepare(0.090);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p), trunk = trunkAt(p);
  id = 0.10; gloss = 0.05; made = MADE_CLOTH;
  if (p.z < -0.126 && p.y > 0.13 && p.y < 0.53 && side < 0.16 && strapAt(vec3(side, p.yz)) > 0.0) {
    color = cloth(LEATHER, 0.3); id = 0.20; made = MADE_LEATHER;         // ---- tool pack
    if (p.y < 0.45) { seam(color, abs(p.y - 0.330 - side * 0.05)); fill(color, max(abs(side - 0.066) - 0.010, abs(p.y - 0.300) - 0.045), LEATHER * 0.6); fill(color, max(abs(side - 0.066) - 0.011, abs(p.y - 0.300) - 0.009), STEEL); }
    else { made = MADE_CLOTH; color = cloth(BLUE * 0.75, 0.2); fill(color, abs(side - 0.075) - 0.008, LEATHER); }
  } else if (${bare(looks)}) {
    vec3 f = faceAt(p);
    float cap = p.y - ${glsl(ey + 0.047)} - (p.z - ${glsl(ez)}) * 0.05;
    if (cap > 0.0 && (p.y > ${glsl(ey + 0.092)} || length(vec2(p.x / 0.090, (p.z - ${glsl(ez - 0.022)}) / 0.107)) > 0.985)) {
      color = cloth(RUST, 0.2); id = 0.52; head = 1.0;
      if (p.y < ${glsl(ey + 0.106)}) color = mix(color, deeper(color), 0.35);
      knit(color, atan(p.x, p.z - 0.02) * 7.0);
    } else headPaint(color, glow, id, p, vec3(0.40, 0.36, 0.37), vec3(0.72, 0.68, 0.66));
  } else if (p.y > 0.3 && p.x < ${glsl(-wrist)} && (p.z > 0.130 || p.z < -0.064 || length(p.xy - vec2(${glsl(hold)}, ${glsl(low)})) < 0.0128)) {
    color = STEEL * mix(0.85, 1.1, noise3(p * 30.0)); id = 0.55; gloss = 0.5; made = MADE_METAL;   // ---- spanner
  } else if (side > ${glsl(elbow + 0.090)} && p.y > 0.3) {               // ---- forearms and hands
    helped = 0.45; id = 0.40; made = MADE_SKIN;
    color = SKIN * mix(0.94, 1.04, noise3(p * 18.0));
    if (arm.x > ${glsl(wrist)}) { handLines(color, p); color = mix(color, color * vec3(0.72, 0.68, 0.70), 0.6 * step(0.56, noise3(p * 26.0))); }   // oil
    else if (p.x > 0.0 && abs(arm.x - ${glsl(wrist - 0.022)}) < 0.011) { color = LEATHER; made = MADE_LEATHER; }                                                      // a watch strap
  } else if (side > ${glsl(S + 0.030)} && p.y > 0.3) {                                // ---- sleeves
    color = cloth(BLUE, 0.4);
    seam(color, p.y - ${glsl(y - 0.012)});
    if (arm.x > ${glsl(elbow + 0.048)}) color = mix(color, paler(BLUE), 0.45);
  } else if (p.x < -0.146 && p.y < 0.046 && p.y > -0.156 && p.z < 0.080 && p.z > -0.060 && p.x < -0.150) {
    color = cloth(LEATHER, 0.3); id = 0.20; made = MADE_LEATHER;         // ---- belt pouch
    seam(color, abs(p.y + 0.030)); fill(color, length(p.yz - vec2(-0.044, 0.010)) - 0.008, STEEL);
  } else if (p.y > ${glsl(ankle + 0.104)}) {                             // ---- overalls
    color = cloth(BLUE, 0.5);
    if (p.y > -0.02) {
      if (p.z > 0.0) {
        seam(color, max(abs(p.x), 0.060 - p.y));
        float pocket = max(abs(side - 0.088) - 0.040, abs(p.y - 0.345) - 0.042);
        seam(color, abs(pocket)); seam(color, max(abs(p.y - 0.368 + abs(side - 0.088) * 0.25), abs(side - 0.088) - 0.040));
        if (p.x > 0.0) fill(color, max(abs(p.x - 0.088) - 0.022, abs(p.y - 0.412) - 0.008), RUST);


      }
      if (abs(p.y - 0.062) < 0.018) {
        color = cloth(LEATHER, 0.2); id = 0.20; made = MADE_LEATHER;
        float buckle = max(side - 0.024, abs(p.y - 0.062) - 0.014);
        if (p.z > 0.0) { fill(color, buckle, STEEL); if (buckle < 0.0) made = MADE_METAL; }
      }
      if (strapAt(vec3(side, p.yz)) < 0.0) { color = cloth(LEATHER, 0.2); id = 0.20; made = MADE_LEATHER; }
    } else {
      if (p.z > 0.0) color = mix(color, paler(BLUE), 0.35 * falling(0.045, 0.085, length(vec2(side - ${glsl(joints.shinL[1])}, (p.y - ${glsl(knee)}) * 0.6))));   // worn knees
      seam(color, abs(p.z - 0.004));
    }
  } else {
    id = 0.24;
    vec3 q = vec3((side - ${glsl(joints.footL[1])}) / 1.14, p.y - ${glsl(ankle)}, p.z / 1.14);
    if (q.y < 0.0) q.y = (q.y + 0.1) / 1.14 - 0.1;
    shoe(color, id, q, LEATHER, STEEL * 0.8, LEATHER * 0.5);
  }
}`,
  };
}

// ---- The billposter: a lanky man in a coat of his own old posters ----

function billposter() {
  const joints = skeleton({ torso: 1.0, shoulders: 0.172, arms: 1.08, stance: 0.078, legs: 1.10 });
  const [, S, y] = joints.armL, wrist = joints.handL[1], elbow = joints.foreL[1], knee = joints.shinL[2], ankle = joints.footL[2];
  const looks = design({
    at: [0, 0.700, 0.056], size: 1.0, tall: 1.07, skin: [0.84, 0.62, 0.48], blush: [0.90, 0.34, 0.28], jaw: 0.86, chin: 1.10, cheeks: 0.98, brow: 1.1, gaunt: 0.9,
    nose: { long: 1.30, wide: 1.15, out: 0.020 },
    eye: { iris: [0.30, 0.42, 0.30], open: 0.38, low: 0.38, half: 0.0198, slant: -0.12, squint: 0.20, lash: 0.35, gaze: [0.22, 0.04] },
    brows: { color: [0.30, 0.15, 0.09], y: 0.043, thick: 0.0056, tilt: -0.16, arch: 0.009, lift: 0.010 }, mouth: { y: -0.073, curve: 9, half: 0.030, tilt: 0.14, smirk: 0.9, full: 0.75, lip: [0.68, 0.34, 0.30] },
  });
  const [, ey, ez] = looks.at, lock = comb(skullOf(looks)), cut = scalp(looks, { line: 0.074 });
  const ginger = hair([1, -1].flatMap(s => [
    lock(s * 0.95, s * 1.20, 0.90, 1.62, 0.018, { lift: 0.10, flick: 0.18 }), lock(s * 1.45, s * 1.75, 0.90, 1.72, 0.022, { lift: 0.16, flick: 0.28 }),
    lock(s * 2.00, s * 2.25, 0.90, 1.95, 0.024, { lift: 0.14, flick: 0.22 }), lock(s * 2.70, s * 2.85, 0.90, 2.15, 0.024, { lift: 0.10, flick: 0.18 }),
  ]).concat([lock(0.10, 0.45, 0.80, 1.30, 0.016, { lift: 0.08 })]), 0.010);
  const smock = loft([
    [-0.290, 0.172, 0.136, 0.004], [-0.150, 0.156, 0.120, 0.002], [0.000, 0.138, 0.105], [0.120, 0.130, 0.100], [0.260, 0.146, 0.110, 0.002], [0.380, 0.168, 0.110, -0.004], [0.460, 0.152, 0.090, -0.010], [0.520, 0.086, 0.066, -0.012],
  ], { square: 0.48, crease: creases(
    fold(0.110, 1.5, 0.033, { width: 0.034, reach: 1.8, slant: 0.05 }), fold(0.150, -1.2, 0.030, { width: 0.032, reach: 1.7, slant: -0.06 }), fold(0.040, -2.4, 0.027, { width: -0.032, reach: 1.7, slant: 0.05 }),
    fold(0.345, 1.0, 0.022, { width: 0.030, reach: 1.1, slant: 0.10 }), drape(0.02, -0.28, 0.018, 4, 0.5)) });
  const shoulders = yoke(joints, { neck: 0.052, top: 0.560, radius: 0.053 });
  const sling = strap((...p) => Math.min(smock(...p), shoulders(...p)), [
    [0.050, 0.350, -0.18], [0.078, 0.470, -0.14], [0.092, 0.560, -0.02], [0.088, 0.530, 0.07], [0.055, 0.430, 0.18], [-0.010, 0.330, 0.20], [-0.075, 0.230, 0.18], [-0.130, 0.150, 0.11], [-0.150, 0.110, 0.00], [-0.120, 0.120, -0.10], [-0.060, 0.150, -0.18]], 0.016);
  // The paste brush in the right hand lies along z.
  const tail = [[-0.016, 0.524, 0.074, 0.016], [-0.030, 0.480, 0.104, 0.012], [-0.040, 0.430, 0.114, 0.004]];
  const hold = -(wrist - 0.020 + 0.085 * 1.08), low = y - 0.034;
  const bristles = loft([[0.210, 0.030, 0.014], [0.240, 0.050, 0.020], [0.325, 0.056, 0.014]], { square: 0.7, edge: 0.004 });
  const paper = stations => loft(stations, { square: 0.72, edge: 0.004 }), tipped = shape => (px, py, pz) => shape(px, py - (pz - ez) * 0.10, pz);
  const roll = (a, b, r) => hollow(frustum(...a, ...b, r, r, 0.003), ellipsoid(...b, r * 0.62, 0.05, r * 0.62));
  return {
    name: 'Pasquin Reams',
    about: 'A lanky bill-sticker in a newspaper hat and a smock patched with old posters, spare rolls and a paste brush on the back.',
    model: 'billposter',
    joints,
    strands: { locks: ginger.locks, color: [0.36, 0.17, 0.10], light: [0.72, 0.38, 0.20], count: 34, thick: 0.0015, over: 0.25, splay: 0.010, root: 0.45, curl: { size: 0.0075, turns: 3.2 } },
    stand: {
      root: [2, -8, -5], spine: [3, 4, 5], chest: [6, 4, 5], head: [-3, -14, 6],
      armL: [43, -28.1, -52.2], foreL: [4.4, -87.6, -0.6], handL: [17.2, -14.6, -0.6],
      armR: [88.1, 59.9, 15.1], foreR: [-18.9, 104.2, -63.2], handR: [0, 22.3, 8.2],
      legL: [-19.9, 26.3, 16.5], shinL: [17.8, 0.4, 1], footL: [-3.4, 10, -4.5], legR: [-9.1, 6.8, 10.3], shinR: [10.6, -0.2, -1.1], footR: [-4.6, -8, -3.1],
    },
    box: [[-0.95, -1.21, -0.24], [0.93, 0.92, 0.36]],
    fine: fineGrids(joints, [[-0.145, 0.40, -0.13], [0.145, 0.93, 0.235]], 1.08, 1.04, { R: [[0, 0, -0.10], [0, 0, 0.24]] }),
    parts: [
      ...onTrunk(smock),
      ['chest', shoulders, 0.035],
      ...onTrunk(sling.shape, 0.010),
      ['chest', collarRoll(0.548, 0.063, 0.022, 0.36, 0.002), 0.003],                          // a neckerchief
      ['chest', bend(tail), 0.004],
      ['head', sculptFace(looks), 0.003], ...ears(looks), neck(looks, 0.485, 0.044), cut.part, ...ginger.parts,
      // The hat: a folded sheet, creased along the top, with a turned-up brim.
      ['head', tipped(paper([[ey + 0.064, 0.092, 0.116, ez - 0.018], [ey + 0.120, 0.066, 0.112, ez - 0.022], [ey + 0.182, 0.008, 0.102, ez - 0.026]])), 0.004],
      ['head', tipped(paper([[ey + 0.060, 0.094, 0.120, ez - 0.016], [ey + 0.098, 0.099, 0.132, ez - 0.016]])), 0.003],
      ...armLoft(joints, [
        [S - 0.050, 0.048, 0.062, -0.006, -0.006], [S + 0.020, 0.063, 0.068, -0.004, -0.010], [S + 0.150, 0.060, 0.064, 0, -0.004], [elbow, 0.055, 0.060], [wrist - 0.190, 0.057, 0.060], [wrist - 0.105, 0.057, 0.060], [wrist - 0.056, 0.050, 0.053],
      ], { square: 0.42, crease: sleeveFolds(S, elbow, wrist - 0.045, 1.05) }),
      ...armLoft(joints, [[elbow + 0.05, 0.030, 0.034], [wrist - 0.06, 0.026, 0.031], [wrist + 0.01, 0.023, 0.028]], { square: 0.2 }, 0.004),
      ...hands(joints, 1.08, { fingers: 1.14, thick: 0.92, grip: { L: 1, R: 1 } }),
      ...legLoft(joints, [
        [-0.050, 0.068, 0.080], [-0.200, 0.064, 0.074, 0.004, 0.002], [-0.400, 0.055, 0.063, 0.008], [knee, 0.051, 0.058, 0.012], [knee - 0.16, 0.052, 0.060, -0.004], [ankle + 0.13, 0.052, 0.060, -0.008], [ankle + 0.085, 0.052, 0.060, -0.008],
      ], { square: 0.34, crease: trouserFolds(knee, ankle + 0.085, 1.1) }, 0.004),
      ...legLoft(joints, [[ankle + 0.14, 0.032, 0.036, -0.012], [ankle + 0.02, 0.031, 0.036, -0.012]], { square: 0.2 }, 0.004),
      ...shoes(joints, { size: 1.04, high: 0.035 }),
      // A sling with spare rolls.
      ['chest', loft([[0.060, 0.074, 0.048, -0.138, 0.010], [0.360, 0.082, 0.052, -0.146, 0.004]], { square: 0.5, edge: 0.012 }), 0.006],
      ['chest', roll([0.040, 0.12, -0.140], [-0.060, 0.640, -0.180], 0.032), 0.003], ['chest', roll([-0.020, 0.12, -0.150], [-0.150, 0.540, -0.176], 0.027), 0.003],
      ['handR', frustum(hold, low, -0.170, hold, low, 0.215, 0.0110, 0.0135, 0.004), 0.002],
      ['handR', (px, py, pz) => bristles(px - hold, pz, py - low), 0.003],
    ],
    clothes: /* glsl */`${PAINT}${limbPaint(joints, 1.08)}${paintFace(looks)}${neckPaint(looks, 0.485, 0.044)}${barPaint('strapAt', [sling.bars])}${barPaint('tailAt', [tail])}${ginger.paint}${cut.paint}
// Old print: grey lines of text with gaps, and now and then a headline.
void printed(inout vec3 color, vec2 at, float seed) {
  float line = floor(at.y / 0.0105), word = hash(vec2(floor(at.x / 0.017 + hash(vec2(line, seed)) * 7.0), line + seed));
  float clear = falling(0.15, 0.5, fwidth(at.y) / 0.0105);
  vec3 grey = mix(color, vec3(0.30, 0.27, 0.32), 0.36);
  color = mix(color, mix(mix(color, grey, 0.28), step(0.55, fract(at.y / 0.0105)) * step(0.34, word) > 0.5 ? grey : color, clear), 1.0);
}
void surface(inout vec3 color, inout float glow, inout float id) {
  const vec3 NEWS = vec3(0.83, 0.77, 0.65), BLUE = vec3(0.24, 0.31, 0.45), TOMATO = vec3(0.80, 0.21, 0.15), WOOD = vec3(0.50, 0.36, 0.25);
  const vec3 SKIN = ${glslVector(looks.skin)};
  prepare(0.090);
  vec3 p = vRest;
  float side = abs(p.x);
  vec2 arm = armAt(p), leg = legAt(p);
  id = 0.10; gloss = 0.03; made = MADE_CLOTH;
  float brim = p.y - ${glsl(ey + 0.062)} - (p.z - ${glsl(ez)}) * 0.10;
  if (p.z < -0.108 && p.y > 0.04 && side < 0.20 && p.y < 0.70 && strapAt(p) > 0.0 && !(p.y > 0.56 && p.z > -0.135)) {
    if (p.y < 0.366) { color = cloth(BLUE * 0.85, 0.3); id = 0.20; seam(color, abs(p.y - 0.335)); }     // ---- sling, rolls and brush
    else {
      color = NEWS; id = 0.64; made = MADE_PAPER; printed(color, vec2(p.x + p.y * 0.2, p.y), 3.0);
      if (p.x < -0.075 - (p.y - 0.4) * 0.22) { color = mix(NEWS, BLUE, 0.55); id = 0.66; }
    }
  } else if (side < 0.20 && brim > -0.003 && (brim > 0.042 || max(side / 0.087, abs(p.z - ${glsl(ez - 0.016)}) / 0.111) > 0.985)) {
    color = NEWS; id = 0.70; head = 1.0; made = MADE_PAPER;                          // ---- newspaper hat
    printed(color, abs(vRestNormal.z) > 0.6 ? p.xy : p.zy, 1.0);
    if (brim < 0.038) seam(color, abs(brim - 0.031));
    else seam(color, abs(p.z - ${glsl(ez - 0.02)} - (brim - 0.05) * 0.5));
  } else if (p.y > 0.42 && p.z > -0.085 && side < 0.10 && (abs(length(vec2(length(p.xz + vec2(0.0, 0.002)) - 0.063, p.y - 0.548 + (p.z + 0.002) * 0.36))) < 0.0240 || tailAt(p) < 0.0020)) {
    color = cloth(TOMATO, 0.2); id = 0.36;                               // ---- neckerchief
  } else if (${bare(looks)}) {
    headPaint(color, glow, id, p, vec3(0.36, 0.17, 0.10), vec3(0.72, 0.40, 0.22));
  } else if (p.y > 0.3 && p.x < ${glsl(-wrist)} && (p.z > 0.125 || p.z < -0.060 || length(p.xy - vec2(${glsl(hold)}, ${glsl(low)})) < 0.0145)) {
    color = p.z > 0.238 ? vec3(0.30, 0.24, 0.22) : p.z > 0.206 ? vec3(0.55, 0.53, 0.50) : WOOD; id = 0.55;   // ---- brush
    made = p.z > 0.238 ? MADE_HAIR : p.z > 0.206 ? MADE_METAL : MADE_WOOD;
    if (p.z > 0.238) { knit(color, p.x * 110.0); if (p.z > 0.300) color = mix(color, NEWS, 0.7); }
  } else if (side > ${glsl(wrist - 0.060)} && p.y > 0.3) {                 // ---- hands
    helped = 0.55; id = 0.40; made = MADE_SKIN;
    color = SKIN * mix(0.95, 1.04, noise3(p * 20.0));
    handLines(color, p);
  } else if (p.y > -0.300 && !(p.y < -0.26 && vRestNormal.y < -0.6)) {     // ---- smock and sleeves
    bool sleeve_ = side > ${glsl(S + 0.030)} && p.y > 0.3;
    color = cloth(NEWS, 0.0);
    // A few posters pasted on, large and crooked; the rest is plain cloth.
    vec2 flat_ = sleeve_ ? vec2(p.x, p.z) : vec2(p.x + p.z * 0.3, p.y);
    vec2 a = mat2(0.966, 0.259, -0.259, 0.966) * (flat_ - vec2(0.060, -0.120)), b = mat2(0.985, -0.174, 0.174, 0.985) * (flat_ - vec2(-0.070, 0.250));
    float ragged = (noise3(p * 70.0) - 0.5) * 0.010;
    float first = max(abs(a.x) - 0.085, abs(a.y) - 0.085) + ragged, second = max(abs(b.x) - 0.060, abs(b.y) - 0.085) + ragged;
    if (!sleeve_ && p.z > 0.0) {
      if (min(first, second) < 0.004) made = MADE_PAPER;
      if (first < 0.004) color = vec3(0.92, 0.88, 0.79);
      if (first < 0.0) { color = mix(NEWS, BLUE, 0.62); fill(color, length(a - vec2(0.0, 0.020)) - 0.036, NEWS); fill(color, max(abs(a.y + 0.050) - 0.010, abs(a.x) - 0.062), NEWS); }
      if (second < 0.004) color = vec3(0.92, 0.88, 0.79);
      if (second < 0.0) { color = vec3(0.86, 0.81, 0.70); printed(color, b, 5.0); fill(color, max(abs(b.y - 0.060) - 0.012, abs(b.x) - 0.048), vec3(0.26, 0.23, 0.29)); }
      seam(color, abs(p.x - 0.006));


    } else if (!sleeve_) {
      if (abs(p.x + p.y * 0.2 - 0.01) < 0.075 && p.y < 0.02 && p.y > -0.20) { color = vec3(0.86, 0.81, 0.70); made = MADE_PAPER; printed(color, p.xy, 8.0); }
    } else {
      if (p.x < 0.0 && arm.x > ${glsl(S + 0.095)} && arm.x < ${glsl(S + 0.195)} && p.y > ${glsl(y - 0.01)}) { color = mix(NEWS, BLUE, 0.62); fill(color, abs(arm.x - ${glsl(S + 0.145)}) - 0.014, NEWS); }
    }
    if (!sleeve_ && strapAt(p) < 0.0) { color = cloth(BLUE * 0.85, 0.2); id = 0.20; }
  } else if (p.y > ${glsl(ankle + 0.092)} && length(vec2(side - ${glsl(joints.footL[1])}, p.z + 0.008)) > 0.0) {
    color = cloth(BLUE, 0.45); id = 0.16;                                // ---- trousers, a little short
    seam(color, abs(p.z - 0.004)); seam(color, abs(p.y - ${glsl(ankle + 0.112)}));
  } else if (p.y > ${glsl(ankle + 0.046)}) {
    color = cloth(NEWS * 0.9, 0.0); id = 0.40; knit(color, leg.y * 4.0);
  } else {
    id = 0.24;
    shoe(color, id, vec3(side - ${glsl(joints.footL[1])}, p.y - ${glsl(ankle)}, p.z), vec3(0.30, 0.21, 0.17), NEWS * 0.7, vec3(0.20, 0.15, 0.14));
  }
}`,
  };
}

// ---- The ink creature: one long brush stroke that got up and walked ----

function inkling() {
  const joints = skeleton({ torso: 1.02, shoulders: 0.13, arms: 1.45, stance: 0.075, legs: 1.2 , neck: 0.60 });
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
