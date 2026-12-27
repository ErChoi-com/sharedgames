// What people wear as ink: GLSL for cloth, limbs, faces and hair, with the sculpture that faces and hair are painted on.
import { bend, capsule, carve, ellipsoid, length3, loft, melt, rounded, SLIM } from './cast-shapes.js';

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
// Cloth is never one colour: large soft changes of hue, and a paler bloom where it is worn.
vec3 cloth(vec3 color, float wear) {
  float big = noise3(vRest * 7.0 + 3.0), small = noise3(vRest * 21.0);
  color *= mix(vec3(0.88, 0.84, 1.00), vec3(1.08, 1.04, 0.94), big * 0.7 + small * 0.3);
  return mix(color, paler(color), smoothstep(0.58, 0.72, small * 0.6 + big * 0.4) * wear * 0.2);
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
// A drawn fold: one tapering stroke in the shade colour from a to b, given in the limb's own (along, angle) or any flat space.
void foldStroke(inout vec3 color, vec2 p, vec2 a, vec2 b, float thick) {
  vec2 along = b - a;
  float t = clamp(dot(p - a, along) / dot(along, along), 0.0, 1.0);
  fill(color, length(p - mix(a, b, t)) - thick * sin(3.14159 * mix(0.04, 0.96, sqrt(t))), deeper(color));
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
  vec3 q = vec3(abs(p.x) - ${glsl(j.handL[1] - 0.02)}, p.y - ${glsl(j.armL[2])}, p.z / ${glsl(SLIM)}) / ${glsl(hand)};
  float past = max(q.x - 0.086, 0.0);
  if (q.z > 0.056 + past * 0.3) return;                                  // the thumb
  vec3 own = color, ink = deeper(deeper(color));
  float a = abs(q.z - 0.0245 - past * 0.035), b = abs(q.z - 0.0003 + past * 0.010), c = abs(q.z + 0.0235 + past * 0.065);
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
// A shoe: one colour, a rubber sole, laces and two seams. p is measured from the ankle, x across the foot.
void shoe(inout vec3 color, inout float id, vec3 p, vec3 body, vec3 lace, vec3 rubber) {
  color = cloth(body, 0.2); gloss = 0.2; made = MADE_LEATHER;
  float across = abs(p.x - max(p.z, 0.0) * 0.03);
  seam(color, abs(p.z - 0.128 + p.x * p.x * 12.0));
  seam(color, max(abs(p.z + 0.030 + max(p.y, 0.0) * 0.3), p.y - 0.030));
  if (p.z > 0.022 && p.y > -0.050) {
    float tongue = across - 0.016;
    fill(color, max(tongue, p.z - 0.112), deeper(body));
    fill(color, max(abs(fract((p.y * 0.9 - p.z * 0.7) / 0.021) - 0.5) * 0.021 - 0.0042, max(across - 0.024, p.z - 0.106)), lace);
  }
  if (p.y < -0.0765) { color = rubber; id += 0.03; gloss = 0.1; made = MADE_RUBBER; if (p.y < -0.0960) color = deeper(rubber); }
}
`;

// ---- Heads ----
//
// A face is built twice from one design: sculpted in metres, and painted on the sculpture. Both use the head's own
// space: the origin lies between the eyes, the chin at y -0.115, the crown at y 0.13; x is mirrored.

const FACE = {
  at: [0, 0.712, 0.026], size: 1.0,
  jaw: 1, chin: 1, cheeks: 1, brow: 1,                 // strength of the big planes
  tall: 1, gaunt: 0.5, planes: 1,                      // length of the face, how hollow the cheeks are, how hard the painted planes
  nose: { long: 1, wide: 1, out: 0 },
  skin: [0.78, 0.48, 0.33], blush: [0.95, 0.30, 0.26], freckles: 0,
  eye: { x: 0.0330, y: 0.002, half: 0.0238, open: 0.44, low: 0.44, slant: 0.10, iris: [0.10, 0.62, 0.62], size: 0.60, gaze: [0.08, 0.08], lash: 1, squint: 0, shadow: null },
  brows: { color: [0.10, 0.06, 0.16], y: 0.043, thick: 0.0062, tilt: 0.10, arch: 0.007, lift: 0 },   // lift raises one brow
  mouth: { y: -0.0665, half: 0.027, curve: 6, tilt: 0.05, open: 0, smirk: 0, lip: [0.66, 0.26, 0.26], full: 1 },
};
const design = changes => Object.fromEntries(Object.entries(FACE).map(([key, usual]) => [key,
  usual.constructor === Object ? { ...usual, ...changes[key] } : changes[key] ?? usual]));

function sculptFace({ at, size, tall, gaunt, jaw, chin, cheeks, brow, nose, eye, mouth }) {
  const skull = ellipsoid(0, 0.034, -0.016, 0.079, 0.098, 0.100);
  // The mask of the face is a block with cut corners: a flat front, a side plane from temple to jaw, an underside.
  const mask = loft([
    [-0.117, 0.020 * chin, 0.020, 0.060], [-0.100, 0.034 * chin, 0.040, 0.044], [-0.072, 0.054 * jaw, 0.066, 0.022], [-0.030, 0.068 * cheeks, 0.082, 0.010],
    [0.010, 0.072, 0.084, 0.008], [0.050, 0.074, 0.084, 0.004], [0.085, 0.062, 0.070, 0.000],
  ], { square: 0.60, edge: 0.012 });
  const cheek = ellipsoid(0.053 * cheeks, -0.015, 0.060, 0.020, 0.0125, 0.024);
  // The edge of the jaw, from below the ear to the chin, and the hollow it leaves under the cheekbone.
  const jawline = capsule(0.066 * jaw, -0.060, 0.004, 0.024 * chin, -0.103, 0.066, 0.0105, 0.0125), hollowed = ellipsoid(0.072 * cheeks, -0.052, 0.060, 0.015, 0.021, 0.034);
  const ridge = capsule(0.010, 0.027, 0.087, 0.060, 0.031, 0.064, 0.0095 * brow, 0.0080 * brow);
  const socket = ellipsoid(eye.x, eye.y - 0.001, 0.106, eye.half * 1.25, 0.017, 0.020), ball = ellipsoid(eye.x, eye.y - 0.001, 0.0655, eye.half * 1.10, 0.0205, 0.0205);
  const bottom = -0.034 * nose.long, front = 0.112 + nose.out;
  // A nose has a back, two sides and a base: a wedge, not a drop.
  const bridge = capsule(0, 0.022, 0.0860, 0, bottom + 0.004, front, 0.0080 * nose.wide ** 0.5, 0.0112 * nose.wide);
  const wing = ellipsoid(0.0125 * nose.wide, bottom - 0.001, front - 0.012, 0.0088 * nose.wide, 0.0080, 0.0115);
  const muzzle = ellipsoid(0, -0.064, 0.070, 0.034, 0.026, 0.021);
  const upper = ellipsoid(0, mouth.y + 0.0045, 0.0900, mouth.half * 0.90, 0.0060 * mouth.full, 0.0100);
  const lower = ellipsoid(0, mouth.y - 0.0065 - mouth.open * 0.010, 0.0880, mouth.half * 0.72, 0.0072 * mouth.full, 0.0110);
  const gap = ellipsoid(0, mouth.y - mouth.open * 0.004, 0.102, mouth.half * 0.9, 0.0012 + mouth.open * 0.008, 0.012);
  const reach = 0.02;
  return (wx, wy, wz) => {
    const x = Math.abs(wx - at[0]) / size, y = (wy - at[1]) / size / tall, z = (wz - at[2]) / size;
    let d = melt(skull(x, y, z), mask(x, y, z), 0.016);
    if (d > 0.09) return (d - reach) * size;            // far off the rest cannot matter
    if (gaunt) d = carve(d, hollowed(x, y, z) + 0.008 * (1 - gaunt), 0.018);
    d = melt(d, cheek(x, y, z), 0.014);
    d = melt(d, jawline(x, y, z), 0.013);
    d = melt(d, muzzle(x, y, z), 0.020);
    d = melt(d, ridge(x, y, z), 0.014);
    d = carve(d, socket(x, y, z), 0.010);
    d = melt(d, ball(x, y, z), 0.003);
    d = melt(d, bridge(x, y, z), 0.011);
    d = melt(d, wing(x, y, z), 0.006);
    d = melt(d, upper(x, y, z), 0.008);
    d = melt(d, lower(x, y, z), 0.007);
    return carve(d, gap(x, y, z), 0.004) * size;
  };
}
const ears = ({ at: [x, y, z], size, tall }) => [1, -1].map(s =>
  ['head', ellipsoid(x + s * 0.082 * size, y - 0.004 * size, z - 0.016 * size, 0.0130 * size, 0.034 * size * tall, 0.021 * size), 0.006]);
// It leans forward, and widens where it meets the shoulders.
const neckBar = ({ at: [x, y, z], size, tall }, low, radius) => [[x, low, z - 0.060, radius * 1.32], [x, low + 0.045, z - 0.046, radius * 1.10], [x, y - 0.062 * size * tall, z - 0.022, radius]];
const neck = (looks, low, radius = 0.046) => ['head', bend(neckBar(looks, low, radius)), 0.018];
/** GLSL `neckAt(p)`: the distance to the same neck, to tell skin from the collar around it. */
const neckPaint = (looks, low, radius) => barPaint('neckAt', [neckBar(looks, low, radius)]);

/** GLSL `face(color, glow, p)`: paints the design on the sculpture. p is the rest position. Figure.express sets the uniforms. */
const paintFace = ({ at, size, tall, planes, skin, blush, freckles, eye, brows, mouth, nose }) => /* glsl */`
// Set by Figure.express: uEyes (open, lower lid raised, where it looks), uBrows (raised, outer end up), uMouth (open, smile, width).
vec3 faceAt(vec3 p) { return (p - ${glslVector(at)}) / ${glslVector([size, size * tall, size])}; }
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
  gloss = 0.10; helped = 0.85; head = 1.0; made = MADE_SKIN;
  color = SKIN * mix(vec3(0.97, 0.93, 1.0), vec3(1.03), noise3(p * 16.0));
  if (m > 0.0765 && f.z < 0.02 && f.y > -0.045) { fill(color, abs(oval(f.zy, vec2(-0.012, 0.000), vec2(0.010, 0.019)) - 0.85) * 0.012 - 0.002, shade); return; }
  // The jaw throws one cut shadow down the neck.
  if (f.y < -0.050) fill(color, f.y + 0.104 - (0.060 - f.z) * 0.42, mix(SKIN, shade, 0.60));
  if (f.z < 0.0 || f.y < -0.125) return;
  // The big planes turn softly: temple, below the cheekbone, below the jaw. With hard edges they looked like patches stuck on.
  color = mix(color, shade, falling(-0.006, 0.010, max(0.066 - m - (f.y - 0.02) * 0.12, 0.010 - f.y)) * ${glsl(0.34 * planes)});
  float hollow_ = dot(vec2(m, f.y) - vec2(0.066, -0.026), normalize(vec2(-0.62, 0.55)));
  color = mix(color, shade, falling(-0.014, 0.010, max(hollow_, dot(vec2(m, f.y) - vec2(0.040, -0.070), normalize(vec2(-0.75, -0.42))))) * ${glsl(0.26 * planes)});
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
  float w = f.x / half_, arc = ${glsl(mouth.y)} + f.x * f.x * curve * (1.0 + sign(f.x) * ${glsl(mouth.smirk)}) + f.x * ${glsl(mouth.tilt)};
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
  fill(color, max(abs(length(vec2(m - half_, f.y - ${glsl(mouth.y)} - half_ * half_ * curve * (1.0 + away * ${glsl(mouth.smirk)}))) - 0.0072) - 0.0009, half_ + 0.0045 - m), shade);

  // Eyes
  vec2 e = (vec2(m, f.y) - vec2(${glsl(eye.x)}, ${glsl(eye.y)})) / ${glsl(eye.half)};
  e.y -= e.x * ${glsl(eye.slant)};
  float bent = pow(min(abs(e.x), 1.0), 2.3);
  float raised = ${glsl(eye.open)} * (1.0 - bent), low = -${glsl(eye.low)} * (1.0 - bent) * (1.0 - uEyes.y);
  float lid = mix(low + 0.04, raised, uEyes.x * (1.0 - step(0.0, f.x) * ${glsl(eye.squint)})) + max(e.x - 1.0, 0.0) * 0.55;
  float unit = ${glsl(eye.half)};
  fill(color, (oval(e, vec2(0.10, 0.30), vec2(1.32, 1.02)) - 1.0) * 0.02, mix(SKIN, shade, 0.24));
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
  const float WING = ${glsl(1.04 + 0.36 * Math.min(1, eye.lash) ** 2)};   // how far the lashes reach past the eye
  float corner = smoothstep(-1.1, 1.0, e.x);
  float lash = max(max(lid - 0.02 - e.y, e.y - lid - mix(0.14, 0.32, corner) * ${glsl(eye.lash)} * falling(${glsl(1 - 0.05 * (1 - Math.min(1, eye.lash)))}, WING + 0.02, e.x)), max(e.x - WING, -1.04 - e.x));
  fill(color, lash * unit, INK);
  fill(color, max(abs(e.y - low + 0.03) - 0.045 * corner, max(-0.2 - e.x, e.x - 1.0)) * unit, mix(shade, INK, 0.6));
  fill(color, max(abs(e.y - max(lid, raised) - 0.42) - 0.035, abs(e.x - 0.05) - 0.80) * unit, mix(SKIN, shade, 0.85));
  // Brows: a loaded brush, thick by the nose and lifted off at the end.
  vec2 b = vec2(m - 0.037, f.y - ${glsl(brows.y)} - step(0.0, f.x) * ${glsl(brows.lift)} - uBrows.x);
  float sweep = clamp((b.x + 0.027) / 0.060, 0.0, 1.0);
  float hairs = (noise3(vec3(f.xy * vec2(240.0, 60.0) + vec2(f.y * 500.0 * away, 0.0), 4.0)) - 0.5) * 0.0022;
  float middle = b.x * (${glsl(brows.tilt)} + uBrows.y) - pow(b.x / 0.030, 2.0) * ${glsl(brows.arch)} + ${glsl(brows.arch * 0.5)};
  float brow = max(abs(b.y - middle) - ${glsl(brows.thick)} * (1.0 - sweep * sweep * 0.85) + hairs, max(b.x - 0.034, -0.028 - b.x + hairs));
  fill(color, brow, BROW);
  if (brow < 0.0) made = MADE_HAIR;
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

// The skull of a face as an ellipsoid [center, radii], for `comb`.
const skullOf = ({ at: [x, y, z], size, tall }) => [[x, y + 0.034 * size * tall, z - 0.016 * size], [0.079 * size, 0.098 * size * tall, 0.100 * size]];

/**
 * Short hair that lies on the skull and stops at the hairline, `line` above the eyes. Gives the part, and GLSL
 * `skinAt(p)`: below zero where face, ears and neck are bare.
 */
function scalp(looks, { thick = 0.009, line = 0.070 } = {}) {
  const { at, size, tall } = looks, head = sculptFace(looks);
  const skin = (wx, wy, wz) => {
    const x = Math.abs(wx - at[0]) / size, y = (wy - at[1]) / size / tall, z = (wz - at[2]) / size;
    const front = Math.max(y - line + x * x * 4, Math.min(0.022 - z, y + 0.045 - 0.055 * Math.min(1, Math.max(0, (z + 0.046) / 0.012))));
    const ear = x > 0.055 ? (Math.sqrt(((z + 0.016) / 0.024) ** 2 + ((y + 0.004) / 0.037) ** 2) - 1) * 0.026 : 1;
    return Math.min(front, ear) * size;
  };
  return {
    part: ['head', (x, y, z) => Math.max(head(x, y, z) - thick, -skin(x, y, z)), 0.003],
    paint: /* glsl */`
float skinAt(vec3 p) {
  vec3 f = faceAt(p);
  float m = abs(f.x), front = max(f.y - ${glsl(line)} + m * m * 4.0, min(0.022 - f.z, f.y + 0.045 - 0.055 * clamp((f.z + 0.046) / 0.012, 0.0, 1.0)));   // no sideburns: bare in front of the ear
  return m > 0.055 ? min(front, (oval(f.zy, vec2(-0.016, -0.004), vec2(0.024, 0.037)) - 1.0) * 0.026) : front;
}
// A whole head: locks over short hair over skin.
void headPaint(inout vec3 color, inout float glow, inout float id, vec3 p, vec3 body, vec3 light) {
  vec4 strand;
  float lock = hairAt(p, strand);
  if (lock < hairEdge(strand)) { id = 0.60; made = MADE_HAIR; hairPaint(color, strand, body, light, light, 2.0); }
  else if (skinAt(p) > 0.0) { id = 0.60; head = 1.0; made = MADE_HAIR; gloss = 0.0; color = body * mix(0.86, 1.05, step(0.5, noise3(vec3(p.x * 90.0, p.y * 14.0, p.z * 40.0)))); }
  else { id = 0.40; face(color, glow, p); }
}`,
  };
}

/**
 * One lock combed over a skull, for `hair`: from azimuth `a0` to `a1` (0 is the face, positive its left) and from polar angle
 * `p0` to `p1` (0 is the crown), radians. `lift` raises the middle and `flick` the tip, as shares of the skull's size.
 */
const comb = ([center, radii]) => (a0, a1, p0, p1, thick, { lift = 0.06, flick = 0.04 } = {}) => [0, 0.32, 0.68, 1].map(t => {
  const a = a0 + (a1 - a0) * t, p = p0 + (p1 - p0) * t, out = 1 + lift * Math.sin(Math.PI * Math.min(1, t + 0.1)) + flick * t * t;
  const way = [Math.sin(p) * Math.sin(a), Math.cos(p), Math.sin(p) * Math.cos(a)];
  return [...way.map((w, k) => center[k] + w * radii[k] * out), Math.max(0.0012, thick * (1 - t ** 1.6) ** 0.8)];
});

/**
 * Hair as one sculpted mass that ends in points. Each lock is a list of points [x, y, z, radius]; the last is its tip.
 * `merge` is how far locks melt into each other: large for a smooth mass, small for a shaggy beard.
 * Gives the locks as smooth curves, the part, and GLSL `hairAt(p, strand)`: the distance to the mass. strand.xyz points out of the lock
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
    locks: curves,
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

export { barPaint, comb, design, ears, glsl, glslVector, hair, limbPaint, neck, neckPaint, PAINT, paintFace, scalp, sculptFace, skullOf };
