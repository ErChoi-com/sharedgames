// GLSL shared by every shader in the project: random numbers, shapes, and marks a hand can make.
export const commonShader = /* glsl */`
const float PI = 3.14159265;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 41.7)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
/** Noise with detail at four sizes, 0..1. */
float clouds(vec2 p) {
  float sum = 0.0, part = 0.5;
  for (int i = 0; i < 4; i++) { sum += noise(p) * part; p = p * 2.03 + 17.3; part *= 0.5; }
  return sum / 0.9375;
}
/** Distance to the nearest cell point (x), distance to the cell border (y), cell number (z). */
vec3 cells(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float first = 9.0, second = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), at = o + hash2(i + o) * 0.8 + 0.1 - f;
    float d = length(at);
    if (d < first) { second = first; first = d; id = hash(i + o + 5.0); } else if (d < second) second = d;
  }
  return vec3(first, second - first, id);
}

vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float brightness(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float segment(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0));
}
/** Rounded box: below 0 inside. */
float boxAt(vec2 p, vec2 half_, float round_) {
  vec2 q = abs(p) - half_ + round_;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_;
}
/**
 * A surface covered in brush strokes, each laid in its own direction. grain 0..1 is how far directions vary.
 * Returns the number of the top stroke (x), how near its long edge is, 0 middle .. 1 edge (y), and the bristles (z).
 */
vec3 strokes(vec2 p, float size, float long_, float angle, float grain) {
  vec3 top = vec3(0.0, 0.5, 0.5);
  float highest = -1.0;
  vec2 g = p / (size * 1.5), home = floor(g);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 c = home + vec2(x, y);
    float order = hash(c + 11.0);
    if (order < highest) continue;
    float a = angle + (noise(c * 0.23) - 0.5) * 3.0 * grain + (hash(c + 3.0) - 0.5) * 0.5 * grain;
    vec2 d = turn((g - c - hash2(c)) * 1.5, -a);
    float ragged = (noise(vec2(d.y * 9.0, order * 40.0)) - 0.5) * 0.5;
    if (abs(d.y) < 0.62 && abs(d.x) < long_ * 0.62 + ragged) {
      highest = order;
      top = vec3(hash(c + 7.0), abs(d.y) / 0.62, noise(vec2(d.x * 1.3 + order * 30.0, d.y * 13.0)));
    }
  }
  return top;
}
vec3 toHsv(vec3 c) {
  float high = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b)), d = high - low;
  float h = d < 1e-4 ? 0.0 : high == c.r ? (c.g - c.b) / d : high == c.g ? 2.0 + (c.b - c.r) / d : 4.0 + (c.r - c.g) / d;
  return vec3(fract(h / 6.0), high < 1e-4 ? 0.0 : d / high, high);
}
vec3 fromHsv(vec3 c) { return c.z * mix(vec3(1.0), clamp(abs(fract(c.x + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0), c.y); }
`;

// 1 below low, 0 above high. smoothstep with swapped edges is undefined in GLSL. Ink materials and the page both have it already.
export const fallingShader = 'float falling(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }';
