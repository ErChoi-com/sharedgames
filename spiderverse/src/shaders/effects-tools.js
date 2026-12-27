// GLSL shared by the live effects: signed shapes (below 0 inside) and the layers that ink and paint them.
// Paints are display colours, the same values as in src/kit/inks.js.
export const effectTools = /* glsl */`
const vec3 INKED = vec3(0.071, 0.039, 0.149), PAPERY = vec3(0.98, 0.94, 0.86), YELLOWY = vec3(1.0, 0.78, 0.06);
const vec3 ORANGEY = vec3(1.0, 0.42, 0.12), PINKY = vec3(1.0, 0.10, 0.42), REDDISH = vec3(1.0, 0.16, 0.2);
const vec3 CYANIC = vec3(0.10, 0.86, 0.96), TEALY = vec3(0.02, 0.60, 0.66), VIOLETY = vec3(0.42, 0.20, 0.72), GREENY = vec3(0.16, 0.74, 0.44), PLUMY = vec3(0.25, 0.10, 0.45);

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
/** A leaf outline from (-1,0) to (1,0), half as wide as 'fat'. */
float drawLeaf(vec2 p, float fat) { p.y = abs(p.y); return (p.y - fat * (1.0 - p.x * p.x) * (1.0 - 0.35 * p.x)) * 0.75 + max(abs(p.x) - 1.0, 0.0); }

/** Lumps for a cloud: bends the page a little, anew every few drawings. */
vec2 drawLumps(vec2 p, float amount, float key) { return p + (vec2(noise(p * 5.0 + key), noise(p * 5.0 + key + 40.0)) - 0.5) * amount; }

/** A border that a dry brush would leave: -0.5..0.5, long streaks along 'angle' and lumps across it. */
float drawBristle(vec2 p, float angle, float key) {
  vec2 q = turn(p, -angle);
  return (noise(vec2(q.x * 2.4, q.y * 24.0) + key) - 0.5) * 0.6 + (noise(q * 6.0 + key + 20.0) - 0.5) * 0.4;
}
/** A printer's screen of round dots, below 0 inside one. 'amount' 0 has no dots, 1 has dots that close up. */
float drawScreen(vec2 p, float grid, float amount) {
  vec2 q = turn(p, 0.42) / grid;
  q.x += 0.5 * mod(floor(q.y), 2.0);
  return (length(fract(q) - 0.5) - 0.74 * sqrt(clamp(amount, 0.0, 1.0))) * grid + (amount <= 0.02 ? grid : 0.0);
}
/** 0 well inside the square, 1 at its border: subtract it from a field of dots so that the field ends before the square does. */
float drawFrame(vec2 p) { return smoothstep(0.74, 0.97, max(abs(p.x), abs(p.y))); }
/** Pen strokes side by side, below 0 inside one. Each has its own start and end, so the patch has no straight border. */
float drawHatch(vec2 p, float angle, float gap, float weight, float key) {
  vec2 q = turn(p, -angle);
  q.y += 0.12 * q.x * q.x;
  float row = floor(q.y / gap), at = abs(fract(q.y / gap) - 0.5) * gap;
  return at - gap * (0.46 * clamp(weight + (drawPick(row, key) - 0.5) * 0.7 * smoothstep(0.0, 0.3, weight), 0.0, 0.9) - 0.03);
}
/** An arc that rolls up into itself, thick in the middle: the pen mark for something that billows. dir is 1 or -1. */
float drawCurl(vec2 p, float r, float start, float sweep, float width, float dir) {
  float around = mod((atan(p.y, p.x + 1e-5) - start) * dir + 4.0 * PI, 2.0 * PI), l = length(p), s = 9.0;
  for (int i = 0; i < 2; i++) {
    float w = around + float(i) * 2.0 * PI, part = clamp(w / sweep, 0.0, 1.0);
    if (w <= sweep) s = min(s, abs(l - r * (1.0 - 0.72 * pow(part, 1.4))) - width * (pow(sin(PI * sqrt(part)), 0.7) * 1.1 - 0.1));
  }
  return s;
}
/** Things thrown out from the middle, mostly into 'way': few large ones, many small ones. 'far' is how far they got, 'stretch' how fast they look. */
float drawFlecks(vec2 p, float way, float spread, float near, float far, float size, float stretch, float key) {
  float s = 9.0;
  for (int i = 0; i < 16; i++) {
    float k = float(i), pick_ = drawPick(k, key + 1.0), side = drawPick(k, key) - 0.5;
    float a = way + side * spread * (0.35 + 1.3 * abs(side)), r = size * (0.14 + pick_ * pick_ * pick_);
    vec2 at = drawAt(a, mix(near, far, drawPick(k, key + 2.0) * (1.0 - 0.3 * pick_)));
    s = min(s, drawTaper(p, at, at - drawAt(a + (pick_ - 0.5) * 0.5, r * stretch), r));
  }
  return s;
}

/**
 * Billows seen as one mass. Rolls are balls of very different size; the one that stands out most toward us wins, so
 * small rolls show at the rim and the middle of a large one stays calm. edge: distance to the outline; top, next: the two
 * highest heights; 'lift' brings a roll in front of the others. lean: where on its roll the spot lies, -1..1; number: which roll.
 */
struct Cloud { float edge; float top; float next; vec2 lean; float number; };
Cloud drawClear() { return Cloud(9.0, -9.0, -9.0, vec2(0.0), 0.0); }
void drawRoll(inout Cloud c, vec2 p, vec2 middle, float r, float lift, float number) {
  if (r < 0.008) return;
  vec2 q = (p - middle) / r;
  float l = dot(q, q);
  c.edge = min(c.edge, (sqrt(l) - 1.0) * r);
  if (l >= 1.0) return;
  float high = r * sqrt(1.0 - l) + lift;
  if (high > c.top) c = Cloud(c.edge, high, c.top, q, number); else c.next = max(c.next, high);
}
const vec2 LIT_FROM = vec2(-0.55, 0.835);
/** Light on a cloud, -1..1: the whole mass counts as much as each roll, which keeps the lights and the darks together. */
float drawLit(Cloud c, vec2 p, vec2 middle, float size) { return dot(c.lean, LIT_FROM) * 0.5 + clamp(dot(p - middle, LIT_FROM) / size, -1.0, 1.0) * 0.62; }
/** Paints a cloud in three flat tones with brushed borders, dots where light fades, pen strokes in the dark, and an outline that opens to the light. */
void drawBillow(inout Drawn d, Cloud c, vec2 p, float lit, vec3 dark, vec3 middle, vec3 bright, float pen, float key) {
  if (c.edge >= 0.0) return;
  float brushed = lit + drawBristle(p, 0.5, key) * 0.34;
  d.cover = 1.0; d.line = 0.0;
  d.base = brushed > 0.26 ? bright : brushed > -0.24 ? middle : dark;
  d.light = brushed > 0.26 ? 1.0 : brushed > -0.24 ? 0.5 : 0.0;
  if (brushed <= 0.26 && drawScreen(p, 0.042, (brushed - 0.02) * 2.4) < 0.0) { d.base = bright; d.light = 1.0; }
  float press = pen * falling(-0.75, 0.42, lit) * (0.55 + 0.9 * noise(p * 4.0 + key));
  float strokes_ = drawHatch(p, -0.95 + 0.25 * c.lean.x, 0.040, falling(-0.62, -0.18, lit) * 0.75 * step(0.36, noise(p * 3.2 + key + 7.0)), c.number + key);
  if (c.edge > -press || strokes_ < 0.0 || (c.top - c.next) < press * 1.5 * smoothstep(0.30, 0.62, noise(p * 3.6 + c.number + key))) { d.base = INKED; d.light = 0.5; d.line = 1.0; }
}
/** Eats a shape away in growing dots, from the side that 'way' points to. Returns the new distance. done runs 0..1. */
float drawEaten(float s, vec2 p, vec2 way, float grid, float done, float key) {
  if (done <= 0.0) return s;
  float here = done * 2.1 - 0.75 + dot(p, way) * 0.45 + (noise(p * 3.1 + key) - 0.5) * 1.1;
  return max(s, here > 0.62 ? 0.05 : -drawScreen(p, grid, here * 1.25));
}

/** A lightning bolt from a to b that bows upward by 'bow': straight pieces, kinks of every size, and forks (0 or 1) that die out in the air. */
float drawBolt(vec2 p, vec2 a, vec2 b, float bow, float width, float forks, float key) {
  vec2 run = b - a, side = vec2(-run.y, run.x) * 0.16;
  float s = 9.0;
  vec2 was = a;
  for (int i = 1; i < 13; i++) {
    float k = float(i), t = k / 12.0, kick = i == 12 ? 0.0 : (drawJag(t * 3.0, key) - 0.5) * 1.15 + (drawPick(k, key + 1.0) - 0.5) * 0.75;
    vec2 now = mix(a, b, t + (i == 12 ? 0.0 : (drawPick(k, key + 2.0) - 0.5) * 0.09)) + side * kick * (0.35 + sin(PI * t)) + vec2(0, bow * sin(PI * t));
    s = min(s, segment(p, was, now) - width * (0.30 + 0.75 * drawPick(k, key + 3.0)) * (1.05 - 0.45 * t) * min(0.35 + t * 3.0, 1.0));
    if (forks > 0.5 && drawPick(k, key + 4.0) > 0.52 && i < 10) { // a fork goes on in the direction of the bolt, then splits once more
      float turned = (drawPick(k, key + 5.0) > 0.5 ? 1.0 : -1.0) * (0.35 + 0.7 * drawPick(k, key + 6.0)), long_ = length(run) * (0.07 + 0.13 * drawPick(k, key + 7.0));
      vec2 way = turn(normalize(run), turned), knee = now + turn(way, -0.5) * long_ * 0.6, elbow = knee + turn(way, 0.45) * long_ * 0.7;
      s = min(s, min(segment(p, now, knee) - width * 0.40, segment(p, knee, elbow) - width * 0.25));
      s = min(s, min(drawTaper(p, elbow, elbow + turn(way, -0.7) * long_ * 0.8, width * 0.25), drawTaper(p, knee, knee + turn(way, -1.0) * long_ * 0.7, width * 0.28)));
    }
    was = now;
  }
  return s;
}
/** Prints an electric shape: white core, cyan skin, a pink plate that missed its place, and round it light as dots up to 'reach'. */
void drawElectric(inout Drawn d, vec2 p, float s, float reach, float key) {
  float glow = 1.02 - s / reach + 0.35 * (noise(p * 5.0 + key) - 0.5) - drawFrame(p) * 1.5;
  if (d.cover < 0.5) drawLay(d, drawScreen(p, 0.052, glow * 0.50), glow > 0.62 ? CYANIC : VIOLETY, 2.0, 0.0);
  drawLay(d, s, CYANIC, 2.0, 0.026);
  drawLay(d, s + 0.013, PAPERY, 2.0, 0.0);
}
/** What lies behind the page: beams of flat colour rushing out of one far point. Returns ink (xyz) and light (w). */
vec4 drawBeyond(vec2 p, float drawing, float key) {
  float l = length(p) + 0.001, a = (atan(p.y, p.x + 1e-5) + 0.35 * log(l)) / (2.0 * PI);
  float lanes = 17.0, lane = mod(floor(a * lanes + lanes), lanes), split = drawPick(lane, key) > 0.45 ? step(0.5 * drawPick(lane, key + 1.0) + 0.25, fract(a * lanes + lanes)) : 0.0;
  float number = lane + split * 20.0, far = log(l) * 1.1 - drawing * (0.30 + 0.45 * drawPick(number, key + 2.0)) + drawPick(number, key + 3.0) * 9.0;
  float pick_ = hash(vec2(number * 1.7 + key, floor(far)));
  if (l < 0.10 + 0.06 * drawPick(lane, key + 4.0 + drawing)) return vec4(PAPERY, 2.0);
  if (pick_ < 0.44) return vec4(INKED, 0.5);
  return pick_ < 0.62 ? vec4(VIOLETY, 1.0) : pick_ < 0.76 ? vec4(PINKY, 2.0) : pick_ < 0.87 ? vec4(CYANIC, 2.0) : pick_ < 0.94 ? vec4(YELLOWY, 2.0) : vec4(PAPERY, 2.0);
}
`;
