// GLSL shared by the live effects: signed shapes (below 0 inside) and the layers that ink and paint them.
// Paints are display colours, the same values as in src/kit/inks.js.
export const effectTools = /* glsl */`
const vec3 INKED = vec3(0.071, 0.039, 0.149), PAPERY = vec3(0.98, 0.94, 0.86), YELLOWY = vec3(1.0, 0.78, 0.06);
const vec3 ORANGEY = vec3(1.0, 0.42, 0.12), PINKY = vec3(1.0, 0.10, 0.42), REDDISH = vec3(1.0, 0.16, 0.2);
const vec3 CYANIC = vec3(0.10, 0.86, 0.96), TEALY = vec3(0.02, 0.60, 0.66), VIOLETY = vec3(0.42, 0.20, 0.72), GREENY = vec3(0.16, 0.74, 0.44);

Drawn drawNone() { return Drawn(vec3(0.0), 0.5, 0.0, 0.0); }
/** Lays a flat shape over what is there, with a pen line of the given width around it. Width 0 leaves the line out. */
void drawLay(inout Drawn d, float shape, vec3 paint, float light, float pen) {
  if (shape >= pen) return;
  d.cover = 1.0;
  if (shape > 0.0) { d.base = INKED; d.light = 0.5; d.line = 1.0; return; }
  d.base = paint; d.light = light;
  d.line = pen > 0.0 ? smoothstep(-0.006, 0.0, shape) : 0.0;
}
/** Solid pen work. */
void drawInk(inout Drawn d, float shape) {
  if (shape < 0.0) { d.base = INKED; d.light = 0.5; d.line = 1.0; d.cover = 1.0; }
}
/** Pen pressure: heavier low and to the right, with a slow waver. */
float drawPen(vec2 p, float width) { return width * (0.72 + 0.55 * noise(p * 3.1 + 9.0) + 0.3 * dot(p, vec2(0.45, -0.85))); }

vec2 drawAt(float a, float r) { return vec2(cos(a), sin(a)) * r; }
/** Random number for item i of a shape. */
float drawPick(float i, float key) { return hash(vec2(i * 1.37 + 0.71, key * 7.31 + 2.3)); }
/** Angular waver: straight pieces between random heights, 0..1. */
float drawJag(float x, float key) { float i = floor(x); return mix(drawPick(i, key), drawPick(i + 1.0, key), x - i); }
/** Joins two shapes like wet paint. */
float drawMelt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

/** Where p lies along a line, 0..1 (x), and its distance from that point (y). */
vec2 drawAlong(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  float t = clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
  return vec2(t, length(p - a - d * t));
}
/** Round at a, pointed at b: a drop, a finger or a tongue. */
float drawTaper(vec2 p, vec2 a, vec2 b, float width) { vec2 k = drawAlong(p, a, b); return k.y - width * pow(1.0 - k.x, 0.75); }
/** Pointed at both ends, fullest at peak. */
float drawDash(vec2 p, vec2 a, vec2 b, float width, float peak) {
  vec2 k = drawAlong(p, a, b);
  float t = k.x < peak ? k.x / peak : (1.0 - k.x) / (1.0 - peak);
  return k.y - width * (pow(sin(t * PI * 0.5), 0.85) * 1.06 - 0.06);
}
/** A four-pointed glint. */
float drawGlint(vec2 p, float size, float width) {
  return min(drawDash(p, vec2(-size, 0), vec2(size, 0), width, 0.5), drawDash(p, vec2(0, -size), vec2(0, size), width, 0.5));
}
/** A spiky star. Tips differ in length by 'uneven' and lean to either side. */
float drawStar(vec2 p, float count, float inner, float outer, float uneven, float key) {
  float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * count + count, i = mod(floor(a), count), f = fract(a), r = length(p);
  float tip = outer * (1.0 - uneven * drawPick(i, key)), lean = 0.3 + 0.4 * drawPick(i, key + 7.0);
  float flank = f < lean ? lean : 1.0 - lean, up = f < lean ? f / lean : (1.0 - f) / flank;
  float wall = mix(inner, tip, pow(up, 1.45)), slope = 1.45 * pow(up, 0.45) * (tip - inner) * count / (2.0 * PI * flank);
  return (r - wall) / sqrt(1.0 + slope * slope / (r * r + 0.02));
}
/** A five-pointed star with straight sides. */
float drawFive(vec2 p, float r) {
  float a = atan(p.x, p.y + 1e-5), step_ = PI / 5.0;
  a = abs(mod(a + step_, 2.0 * step_) - step_);
  vec2 q = vec2(sin(a), cos(a)) * length(p), tip = vec2(0, r), dent = vec2(sin(step_), cos(step_)) * r * 0.48, side = dent - tip;
  return dot(q - tip, normalize(vec2(-side.y, side.x)));
}
/** A crooked polygon around the middle. */
float drawPolygon(vec2 p, float corners, float r, float key) {
  float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * corners + corners, i = floor(a);
  float best = -9.0;
  for (int k = -1; k <= 1; k++) {
    float n0 = mod(i + float(k), corners), n1 = mod(n0 + 1.0, corners);
    vec2 u = drawAt(n0 / corners * 2.0 * PI, r * (0.86 + 0.24 * drawPick(n0, key))), v = drawAt(n1 / corners * 2.0 * PI, r * (0.86 + 0.24 * drawPick(n1, key)));
    vec2 side = normalize(v - u);
    if (k == 0) best = dot(p - u, vec2(side.y, -side.x));
  }
  return best;
}
/** A round that no compass drew. */
float drawRound(vec2 p, float r, float lump, float key) {
  float l = length(p);
  return l - r * (1.0 + lump * (noise(p / max(l, 1e-4) * 1.7 + key * 13.0 + 5.0) - 0.5) * 2.0);
}
/** A ring of uneven thickness, cut into tapered pieces. 'gap' 0..1 is how much is missing; 0 keeps it closed. */
float drawRing(vec2 p, float r, float width, float pieces, float gap, float key) {
  float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * pieces + pieces + drawPick(3.0, key), i = mod(floor(a), pieces), f = fract(a);
  float off = abs(drawRound(p, r, 0.035, key));
  if (gap <= 0.0) return off - width * (0.55 + 0.8 * noise(p / max(length(p), 1e-4) * 1.6 + key * 5.0));
  float missing = clamp(gap * (0.35 + 1.3 * drawPick(i, key)), 0.04, 0.95), part = (f - missing) / (1.0 - missing);
  if (part <= 0.0) return off + min(f, -part + 0.02) * 2.0 * PI * r / pieces * 0.6 + 0.012;
  return off - width * (0.65 + 0.6 * drawPick(i, key + 2.0)) * (pow(sin(PI * min(part, 1.0)), 0.45) * 1.1 - 0.1);
}
/** A leaf outline from (-1,0) to (1,0), half as wide as 'fat'. */
float drawLeaf(vec2 p, float fat) { p.y = abs(p.y); return (p.y - fat * (1.0 - p.x * p.x) * (1.0 - 0.35 * p.x)) * 0.75 + max(abs(p.x) - 1.0, 0.0); }

/**
 * Billowing smoke. A heap collects puffs: distance to the mass (x), to the runner-up (y), how near the spot is to
 * the lit cap of its puff (z), and that puff's number (w). 'eaten' opens a puff into a sickle from the side at angle 'side'.
 */
const vec4 EMPTY_HEAP = vec4(9.0, 9.0, 0.0, 0.0);
void drawPuff(inout vec4 heap, vec2 p, vec2 middle, float r, float eaten, float side, float number) {
  if (r < 0.006 || eaten >= 1.0) return;
  vec2 q = p - middle;
  float s = length(q) - r;
  if (eaten > 0.0) s = max(s, r * mix(0.3, 1.0, eaten) - length(q - drawAt(side, r * mix(1.25, 0.2, eaten))));
  if (s < heap.x) heap = vec4(s, heap.x, 1.0 - length(q / r - vec2(-0.26, 0.42)), number); else heap.y = min(heap.y, s);
}
/** Inks and paints a heap: one outline, broken pen lines where puffs roll over each other, a lit and a shaded side. */
void drawHeap(inout Drawn d, vec4 heap, vec2 p, vec3 paint, vec3 lit, float pen) {
  bool high = heap.z > 0.2;
  drawLay(d, heap.x, high ? lit : paint, high ? 1.0 : heap.z < -0.22 ? 0.0 : 0.5, drawPen(p, pen));
  float fold = (heap.y - heap.x) * 0.5 - pen * 0.42 * smoothstep(0.40, 0.68, noise(p * 5.0 + heap.w)) ;
  if (heap.x < -pen * 0.2 && fold < 0.0) drawInk(d, fold);
}
/** Lumps for a heap: bends the page a little, anew every few drawings. */
vec2 drawLumps(vec2 p, float amount, float key) { return p + (vec2(noise(p * 5.0 + key), noise(p * 5.0 + key + 40.0)) - 0.5) * amount; }
`;
