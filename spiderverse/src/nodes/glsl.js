// GLSL that the nodes share. Every name starts with nd, because surfaces and the page have names of their own.
export const nodeHelpers = /* glsl */`
const float ND_TAU = 6.28318531;

uvec3 ndScramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
/** Three random numbers 0..1 for a whole-numbered cell. */
vec3 ndRandom(vec3 cell) { return vec3(ndScramble(uvec3(ivec3(cell)))) / 4294967295.0; }
/** The same for any place: the smallest step gives other numbers. */
vec3 ndRandomAt(vec3 place) { return vec3(ndScramble(floatBitsToUint(place + 0.0))) / 4294967295.0; }

float ndLean(vec3 cell, vec3 away) { return dot(ndRandom(cell) * 2.0 - 1.0, away); }
/** Smooth noise around 0, about -1..1. */
float ndNoise(vec3 p) {
  vec3 i = floor(p), f = p - i, s = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec4 back = vec4(ndLean(i, f), ndLean(i + vec3(1, 0, 0), f - vec3(1, 0, 0)), ndLean(i + vec3(0, 1, 0), f - vec3(0, 1, 0)), ndLean(i + vec3(1, 1, 0), f - vec3(1, 1, 0)));
  vec4 front = vec4(ndLean(i + vec3(0, 0, 1), f - vec3(0, 0, 1)), ndLean(i + vec3(1, 0, 1), f - vec3(1, 0, 1)), ndLean(i + vec3(0, 1, 1), f - vec3(0, 1, 1)), ndLean(i + vec3(1), f - vec3(1)));
  vec4 depth = mix(back, front, s.z);
  return mix(mix(depth.x, depth.y, s.x), mix(depth.z, depth.w, s.x), s.y) * 1.35;
}
/** The fourth dimension: one noise changes into the next as w passes whole numbers. */
float ndNoise4(vec4 p) {
  float i = floor(p.w), f = p.w - i;
  float here = ndNoise(p.xyz + i * vec3(37.0, 17.0, 59.0));
  if (f == 0.0) return here;
  return mix(here, ndNoise(p.xyz + (i + 1.0) * vec3(37.0, 17.0, 59.0)), f * f * (3.0 - 2.0 * f));
}
/** Layers of noise. kind: 0 sum, 1 product, 2 ridges. The answer is around 0, and about 0..1 when even. */
float ndFractal(vec4 p, float detail, float roughness, float lacunarity, int kind, bool even) {
  float sum = kind == 1 ? 1.0 : 0.0, part = 1.0, whole = 0.0;
  for (int i = 0; i < 16; i++) {
    float share = clamp(detail + 1.0 - float(i), 0.0, 1.0);
    if (share <= 0.0) break;
    float v = ndNoise4(p);
    if (kind == 1) sum *= 1.0 + v * part * share;
    else sum += (kind == 2 ? 1.0 - 2.0 * abs(v) : v) * part * share;
    whole += part * share;
    part *= roughness;
    p = p * lacunarity + vec4(11.3, 5.7, 23.1, 0.0);
  }
  if (kind == 1) return even ? sum * 0.5 : sum;
  return even ? sum / whole * 0.5 + 0.5 : sum;
}

/** metric: 0 straight, 1 along the axes, 2 longest axis, 3 by exponent. */
float ndMetric(vec3 d, int metric, float exponent) {
  d = abs(d);
  if (metric == 1) return d.x + d.y + d.z;
  if (metric == 2) return max(d.x, max(d.y, d.z));
  if (metric == 3) return pow(pow(d.x, exponent) + pow(d.y, exponent) + pow(d.z, exponent), 1.0 / max(exponent, 0.01));
  return length(d);
}
vec3 ndCellPoint(vec3 cell, float randomness, bool flat_) {
  vec3 at = cell + mix(vec3(0.5), ndRandom(cell), randomness);
  return flat_ ? vec3(at.xy, 0.0) : at;
}
/** feature: 0 nearest, 1 second nearest, 2 nearest without creases, 3 way to the border, 4 radius of a ball in the cell. */
float ndVoronoi(vec3 p, bool flat_, int feature, int metric, float exponent, float smoothness, float randomness, out vec3 color, out vec3 at) {
  if (flat_) p.z = 0.0;
  vec3 home = floor(p), cell = home, cell2 = home, at2 = home;
  at = home;
  float first = 1e9, second = 1e9, soft = 0.0, sharp = 1.0 / max(smoothness * 0.12, 1e-3);
  vec3 softColor = vec3(0.0), softAt = vec3(0.0);
  int deep = flat_ ? 0 : 1;
  for (int z = -deep; z <= deep; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = home + vec3(x, y, z), o = ndCellPoint(c, randomness, flat_);
    float d = ndMetric(o - p, metric, exponent);
    if (feature == 2) {
      float weight = exp(-d * sharp);
      soft += weight; softColor += ndRandom(c + 71.0) * weight; softAt += o * weight;
    }
    if (d < first) { second = first; cell2 = cell; at2 = at; first = d; cell = c; at = o; }
    else if (d < second) { second = d; cell2 = c; at2 = o; }
  }
  color = ndRandom(cell + 71.0);
  if (feature == 0) return first;
  if (feature == 1) { color = ndRandom(cell2 + 71.0); at = at2; return second; }
  if (feature == 2) {
    if (soft < 1e-30) return first;
    color = softColor / soft; at = softAt / soft;
    return -log(soft) / sharp;
  }
  float border = 1e9;
  for (int z = -deep; z <= deep; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = cell + vec3(x, y, z);
    if (c == cell) continue;
    vec3 o = ndCellPoint(c, randomness, flat_), across = o - at;
    border = min(border, feature == 4 ? length(across) * 0.5 : dot((at + o) * 0.5 - p, normalize(across)));
  }
  return border;
}

float ndLuminance(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 ndToHsv(vec3 c) {
  float high = max(c.r, max(c.g, c.b)), spread = high - min(c.r, min(c.g, c.b));
  if (spread < 1e-5) return vec3(0.0, 0.0, high);
  float turn_ = high == c.r ? (c.g - c.b) / spread : high == c.g ? 2.0 + (c.b - c.r) / spread : 4.0 + (c.r - c.g) / spread;
  return vec3(fract(turn_ / 6.0), spread / high, high);
}
vec3 ndPureHue(float h) { return clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
vec3 ndFromHsv(vec3 c) { return c.z * mix(vec3(1.0), ndPureHue(c.x), c.y); }
vec3 ndToHsl(vec3 c) {
  vec3 hsv = ndToHsv(c);
  float light = hsv.z * (1.0 - hsv.y * 0.5), room = min(light, 1.0 - light);
  return vec3(hsv.x, room < 1e-5 ? 0.0 : (hsv.z - light) / room, light);
}
vec3 ndFromHsl(vec3 c) { return c.z + c.y * min(c.z, 1.0 - c.z) * (ndPureHue(c.x) * 2.0 - 1.0); }

float ndDivide(float a, float b) { return b == 0.0 ? 0.0 : a / b; }
vec3 ndDivide(vec3 a, vec3 b) { return vec3(ndDivide(a.x, b.x), ndDivide(a.y, b.y), ndDivide(a.z, b.z)); }
float ndPower(float a, float b) { return a >= 0.0 ? (a == 0.0 && b <= 0.0 ? 1.0 : pow(a, b)) : fract(b) == 0.0 ? pow(-a, b) * (mod(b, 2.0) == 0.0 ? 1.0 : -1.0) : 0.0; }
float ndWrap(float v, float high, float low) { float span = high - low; return span == 0.0 ? low : v - span * floor((v - low) / span); }
float ndSmoothMin(float a, float b, float reach) {
  if (reach <= 0.0) return min(a, b);
  float h = max(reach - abs(a - b), 0.0) / reach;
  return min(a, b) - h * h * h * reach / 6.0;
}

/** Turns v by an angle about an axis. */
vec3 ndTurn(vec3 v, vec3 axis, float angle) {
  if (dot(axis, axis) == 0.0) return v;
  axis = normalize(axis);
  return mix(axis * dot(axis, v), v, cos(angle)) + cross(axis, v) * sin(angle);
}
vec3 ndEuler(vec3 v, vec3 r) { return ndTurn(ndTurn(ndTurn(v, vec3(1, 0, 0), r.x), vec3(0, 1, 0), r.y), vec3(0, 0, 1), r.z); }
vec3 ndEulerBack(vec3 v, vec3 r) { return ndTurn(ndTurn(ndTurn(v, vec3(0, 0, 1), -r.z), vec3(0, 1, 0), -r.y), vec3(1, 0, 0), -r.x); }

/** A smooth line through sorted points; flat beyond the ends. */
float ndCurve(float x, vec2 at[8], int count) {
  if (x <= at[0].x) return at[0].y;
  for (int i = 1; i < count; i++) {
    if (x > at[i].x) continue;
    vec2 a = at[i - 1], b = at[i], before = at[max(i - 2, 0)], after = at[min(i + 1, count - 1)];
    float span = max(b.x - a.x, 1e-5), t = (x - a.x) / span;
    float leave = (b.y - before.y) / max(b.x - before.x, 1e-5) * span, arrive = (after.y - a.y) / max(after.x - a.x, 1e-5) * span;
    float t2 = t * t, t3 = t2 * t;
    return a.y * (2.0 * t3 - 3.0 * t2 + 1.0) + leave * (t3 - 2.0 * t2 + t) + b.y * (3.0 * t2 - 2.0 * t3) + arrive * (t3 - t2);
  }
  return at[count - 1].y;
}

/** How much a clear surface reflects when seen along a slant. */
float ndFresnel(float facing, float ior) {
  float g = ior * ior - 1.0 + facing * facing;
  if (g <= 0.0) return 1.0;
  g = sqrt(g);
  float a = (g - facing) / (g + facing), b = (facing * (g + facing) - 1.0) / (facing * (g - facing) + 1.0);
  return 0.5 * a * a * (1.0 + b * b);
}
`;

/** Only for the page, where the shader knows Mark, shapeAt, inkAt and lineAt. */
export const pageHelpers = /* glsl */`
/** The seen normal, whole again: the page stores only x and y. */
vec3 ndSeen(vec2 slope) { return vec3(slope, sqrt(max(0.0, 1.0 - dot(slope, slope)))); }
/** Place as seen from the camera: x and y in page heights from the middle, times the distance. */
vec3 ndPlace(vec2 px) { float depth = shapeAt(px).z; return vec3((px - uSize * 0.5) / uSize.y * depth, -depth); }
/** What is known about a place before the picture is moved. The line and the nooks cost most, so they are only drawn on request. */
Mark ndEarlyMark(vec2 px, bool withLine, bool withNook) {
  Mark m;
  vec4 ink = inkAt(px), shape = shapeAt(px);
  float lineDepth = shape.z;
  m.px = px;
  m.base = ink.rgb;
  m.light = ink.a;
  m.normal = shape.xy;
  m.line = withLine ? lineAt(px, 1.0, lineDepth) * uLines : 0.0;
  m.edge = texture(tPlace, px / uSize).z;
  lightMark(m, px, shape.z);
  m.nook = withNook ? nookAt(px, shape) : 0.0;
  m.figure = float(isFigure(shape.z));
  m.sky = step(SKY * 0.9, shape.z);
  m.at = isFigure(shape.z) ? px - uCenter * uSize : px;
  m.tone = clamp(min(m.light, 1.0) * 0.6 + ndLuminance(m.base) * 0.45 + step(1.9, m.light) * 0.3, 0.0, 1.0);
  m.far = smoothstep(uFocus * 1.5, uFocus * 7.0, shape.z);
  m.lineFar = smoothstep(uFocus * 1.5, uFocus * 14.0, lineDepth);
  return m;
}
`;
