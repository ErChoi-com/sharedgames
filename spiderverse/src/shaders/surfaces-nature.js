// Surfaces that grow, flow or hang in the sky.
import { ink } from './surfaces-base.js';

const SURFACE = 'void surface(inout vec3 color, inout float glow, inout float id)';

const SKY_WAYS = /* glsl */`
/** Where a sky dome is looked at: x around, y up, both about -1..1 in front of the eye. */
vec2 skyAt(out vec3 way) { way = -toEye(); return vec2(atan(way.x, -way.z), asin(clamp(way.y, -1.0, 1.0))); }
`;

export const NATURE_SURFACES = {
  sky: {
    about: 'A sky in flat bands of colour with heaped clouds: round tops, flat undersides, three tones',
    uniforms: { uLow: ink(1.0, 0.50, 0.42), uMiddle: ink(0.86, 0.22, 0.56), uHigh: ink(0.22, 0.12, 0.52), uCloud: ink(1.0, 0.80, 0.72), uCloudShade: ink(0.56, 0.24, 0.62), uBands: 9, uCover: 0.48 },
    glsl: /* glsl */`${SKY_WAYS}
/** Height of a heap of cloud at x: overlapping arches of two sizes. */
float heap(float x, float seed) {
  float top = -1.0;
  for (int size = 0; size < 2; size++) {
    float wide = size == 0 ? 0.26 : 0.10, cell = floor(x / wide);
    for (float i = -1.0; i < 1.5; i++) {
      float k = cell + i, r = wide * (0.55 + 0.45 * hash(vec2(k, seed + float(size)))), d = x - (k + 0.5) * wide;
      if (abs(d) < r) top = max(top, sqrt(r * r - d * d) + (hash(vec2(k, seed + 7.0)) - 0.5) * 0.20 - 0.08 * float(size));
    }
  }
  return top;
}
${SURFACE} {
  Face f = findFace();
  vec3 way;
  vec2 at = skyAt(way);
  // The bands are laid on with a wide brush, so their borders are made of stroke ends.
  vec3 brush = strokes(at, 0.06, 4.0, 0.12, 0.35);
  float level = steps(at.y * 0.75 + 0.42 + (brush.x - 0.5) * 0.10 + (brush.z - 0.5) * 0.03, uBands);
  color = level < 0.5 ? mix(uLow, uMiddle, level * 2.0) : mix(uMiddle, uHigh, level * 2.0 - 1.0);
  glow = 1.0;
  id = uId;
  float drift = drawnTime() * 0.004;
  // Far rows first, so near clouds cover them.
  for (float row = 3.0; row > -0.5; row--) {
    float x = at.x + drift * (4.0 - row) + row * 1.7, y = at.y - (0.95 - row * 0.32);
    float there = smoothstep(1.0 - uCover, 1.25 - uCover, noise(vec2(x * 0.9, row * 5.0)));
    float top = heap(x, row * 3.0) * there * 0.95 - 0.10 * (1.0 - there), base = -0.02 - 0.03 * noise(vec2(x * 4.0, row));
    if (y < base || y > top || there < 0.05) continue;
    // Lit along the round tops, shaded in a second, lower heap.
    float inner = heap(x + 0.05, row * 3.0 + 1.0) * there * 0.62;
    color = y > top - 0.030 - 0.02 * there ? mix(uCloud, vec3(1.0, 0.98, 0.92), 0.65) : y > inner ? uCloud : mix(uCloud, uCloudShade, y < inner * 0.45 ? 0.85 : 0.5);
    color = mix(color, uMiddle, (3.0 - row) * 0.04 + (brush.x > 0.7 ? 0.10 : 0.0));
    id = uId + 0.06 + row * 0.05 + (y > inner ? 0.0 : 0.025);
  }
}`,
  },

  stars: {
    about: 'Night sky: a stepped band of nebula, dust, and stars drawn as sharp four-point sparks',
    uniforms: { uDeep: ink(0.04, 0.02, 0.14), uNebulaA: ink(0.42, 0.10, 0.62), uNebulaB: ink(1.0, 0.20, 0.52), uNebulaC: ink(0.10, 0.62, 0.86), uStar: ink(1.0, 0.95, 0.80) },
    glsl: /* glsl */`${SKY_WAYS}
${SURFACE} {
  Face f = findFace();
  vec3 way;
  vec2 at = skyAt(way);
  float pixel = length(fwidth(way));
  vec2 p = turn(at, 0.5);
  float band = 1.0 - abs(p.y + (clouds(p * 1.3) - 0.5) * 0.9) * 1.5;
  float gas = band * 0.75 + (clouds(p * 3.0 + 6.0) - 0.5) * 0.9;
  color = uDeep;
  if (gas > 0.22) color = mix(uDeep, uNebulaA, 0.55);
  if (gas > 0.42) color = uNebulaA;
  if (gas > 0.62) color = clouds(p * 1.4 + 20.0) > 0.5 ? uNebulaB : uNebulaC;
  if (gas > 0.80) color = mix(color, vec3(1.0, 0.92, 0.80), 0.6);
  id = uId + (gas > 0.62 ? 0.06 : gas > 0.42 ? 0.03 : 0.0);
  glow = 0.6;
  float light = 0.0;
  for (int layer = 0; layer < 3; layer++) {
    float size = layer == 0 ? 0.30 : layer == 1 ? 0.13 : 0.055;
    vec2 g = at / size + float(layer) * 7.7, cell = floor(g), q = fract(g) - 0.5 - (hash2(cell) - 0.5) * 0.5;
    float pick = hash(cell + 13.0), blink = 0.75 + 0.25 * step(0.4, hash(cell + floor(uTime * 3.0)));
    if (pick < 0.55) continue;
    q = abs(q);
    float reach = (0.10 + 0.26 * (pick - 0.55)) * blink * (layer == 0 ? 1.5 : 1.0);
    // Four thin points and a round heart.
    float spark = min(q.x * q.y * 90.0 + max(q.x, q.y) * 1.6, length(q) * 2.6) - reach;
    light = max(light, falling(0.0, pixel / size * 1.6 + 0.02, spark) * (1.0 - smoothstep(0.25, 0.7, pixel / (size * reach))));
  }
  if (light > 0.5) { color = uStar; glow = 1.0; }
}`,
  },

  water: {
    about: 'Drawn water: rows of curling crests with white claws of foam, ribbed hollows and broken nets of light',
    uniforms: { uDeep: ink(0.03, 0.16, 0.44), uShallow: ink(0.02, 0.50, 0.74), uCrest: ink(0.38, 0.88, 0.92), uFoam: ink(0.97, 0.99, 0.96), uSpeed: 1 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 1.2;
  id = uId;
  float t = drawnTime() * uSpeed, shown = shows(f, 0.10);
  color = clouds(f.at * 0.5 + t * 0.05) > 0.5 ? mix(uDeep, uShallow, 0.55) : uDeep;
  // Light through the ripples makes a net that breaks up.
  vec2 warped = f.at * 1.6 + (vec2(noise(f.at * 2.1 + t * 0.4), noise(f.at * 2.1 + 9.0 - t * 0.3)) - 0.5);
  if (cells(warped).y < 0.16 * (noise(f.at * 2.1 + 4.0 + t * 0.2) - 0.36)) color = uCrest;
  // Crests: rows of claws. Each is a disc with a second disc bitten out of its front, so it hooks over.
  // The row in front covers the row behind.
  const vec2 WAVE = vec2(0.92, 0.40);
  for (float i = 0.0; i < 1.5; i++) {
    float row = floor(f.at.y / WAVE.y) - 1.0 + i;
    float x = f.at.x / WAVE.x + 0.5 * mod(row, 2.0) + t * (0.10 + 0.10 * hash(vec2(row, 3.0))), cell = floor(x);
    float size = 0.44 * (0.84 + 0.16 * sin(t * 1.6 + hash(vec2(cell, row)) * 6.28));
    vec2 p = vec2((x - cell - 0.5) * WAVE.x, f.at.y - row * WAVE.y) / size;
    float back = length(p), hollow = length(p - vec2(0.62, 0.22));
    if (p.y < 0.0) continue;
    // Water that lies in front of the wave.
    float sea = 0.10 + 0.05 * sin(x * 2.0 * PI * 3.0);
    id = uId;
    if (p.y < sea) { color = p.y > sea - 0.06 ? uCrest : uShallow; outline(f, id, 0.05, 0.10); break; }
    if (back > 1.0 || hollow < 0.52) continue;
    float a = atan(p.y, p.x), high = smoothstep(0.25, 0.75, p.y);
    float claws = (0.05 + 0.10 * abs(sin(a * 9.0))) * high;
    if (back > 0.90 - claws || (hollow < 0.58 + claws * 0.9 && p.y > 0.45)) { color = uFoam; outline(f, id, 0.24, 0.10); }
    else {
      // Ribs follow the back of the wave round into the hook.
      float depth = fract(back * 4.2);
      color = back > 0.66 ? uCrest : back > 0.42 ? uShallow : mix(uDeep, uShallow, 0.4);
      if (depth < 0.24) color = uDeep;
      outline(f, id, 0.12, 0.10);
    }
    break;
  }
  // Loose drops thrown off the crests.
  vec3 drop = cells(f.at * 5.0 + vec2(0.0, -t * 0.5));
  if (drop.z > 0.86 && drop.x < 0.20) color = uFoam;
  color = mix(mix(uDeep, uShallow, 0.6), color, shows(f, 0.16));
}`,
  },

  bark: {
    about: 'Old bark: long split plates, black furrows, peeled patches and moss on the north side',
    uniforms: { uBark: ink(0.56, 0.34, 0.34), uFurrow: ink(0.14, 0.06, 0.20), uPeeled: ink(0.95, 0.66, 0.42), uMoss: ink(0.28, 0.62, 0.36) },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.35;
  id = uId;
  float shown = shows(f, 0.06);
  // Plates are solid in three dimensions, so a round trunk has no seam.
  vec3 p = f.p * vec3(9.0, 0.75, 9.0) + (noise3(f.p * vec3(4.0, 3.5, 4.0)) - 0.5) * vec3(1.3, 0.0, 1.3);
  float body = noise3(p), split = abs(body - 0.5), fine = abs(noise3(p * vec3(2.6, 1.6, 2.6) + 9.0) - 0.5);
  float tone = noise3(f.p * vec3(4.0, 1.2, 4.0) + 20.0);
  color = uBark * (tone < 0.40 ? 0.74 : tone < 0.58 ? 1.0 : 1.28);
  if (fine < 0.045) color = mix(color, uFurrow, 0.55 * shown);
  if (tone > 0.72) { color = uPeeled; outline(f, id, 0.10, 0.06); }
  // One side of every furrow catches the light.
  if (split < 0.085 && body > 0.5) { color = mix(color, uPeeled, 0.45 * shown); relight(0.35); }
  if (split < 0.045) { color = uFurrow; outline(f, id, 0.26, 0.05); relight(-0.5); }
  float moss = noise3(f.p * 3.1 + 40.0) + (noise3(f.p * 30.0) - 0.5) * 0.25 - 0.1;
  if (moss > 0.60) { color = noise3(f.p * 36.0) > 0.55 ? uMoss * 1.35 : uMoss; }
}`,
  },

  foliage: {
    about: 'Heaps of leaves: single pointed leaves with a midrib in front, dark layered clumps behind, a few turning red',
    uniforms: { uLeaf: ink(0.16, 0.62, 0.40), uShade: ink(0.04, 0.18, 0.28), uSunlit: ink(0.78, 0.92, 0.28), uTurned: ink(1.0, 0.34, 0.28) },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.5;
  id = uId;
  float shown = shows(f, 0.12);
  float clump = noise3(f.p * 2.2) * 0.65 + noise3(f.p * 5.0 + 3.0) * 0.35;
  color = clump < 0.42 ? uShade : mix(uShade, uLeaf, 0.45);
  float sun = dot(n, key) * 0.5 + 0.5;
  for (float layer = 0.0; layer < 2.5; layer++) {
    vec2 g = turn(f.at, layer * 0.8) / 0.17 + layer * 5.3, home = floor(g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 cell = home + vec2(x, y);
      float pick = hash(cell + layer * 19.0);
      if (pick < 0.30) continue;
      vec2 q = turn(g - cell - 0.5 - (hash2(cell + layer) - 0.5) * 0.5, pick * 21.0);
      float size = 0.62 + 0.30 * hash(cell + 3.0);
      // Two arcs meet in a point at each end.
      float leaf = length(vec2(abs(q.x) + size * 0.55, q.y)) - size * 1.02;
      if (leaf > 0.0) continue;
      float tone = clump * 0.75 + layer * 0.14 + sun * 0.35 + (pick - 0.65) * 0.35;
      vec3 paint = tone < 0.48 ? mix(uShade, uLeaf, 0.5) : tone < 0.68 ? uLeaf : tone < 0.86 ? mix(uLeaf, uSunlit, 0.5) : uSunlit;
      if (pick > 0.94) paint = uTurned;
      if (q.x > 0.0) paint *= 0.80;
      if (abs(q.x) < 0.025 || abs(fract(q.y * 5.0 - abs(q.x) * 4.0) - 0.5) < 0.05) paint *= 0.72;
      color = mix(color, paint, max(shown, 0.6));
      id = uId;
      outline(f, id, 0.05 + layer * 0.10 + floor(pick * 12.0) * 0.016, 0.12);
    }
  }
  float flat_ = steps(clump * 0.6 + sun * 0.5, 4.0);
  color = mix(mix(uShade, mix(uLeaf, uSunlit, 0.35), flat_), color, shows(f, 0.07));
}`,
  },

  grass: {
    about: 'Tufts of bent grass in rows, each row lighter than the one behind, with seeds and small flowers',
    uniforms: { uGrass: ink(0.24, 0.70, 0.36), uShade: ink(0.05, 0.24, 0.30), uTip: ink(0.86, 0.94, 0.36), uFlower: ink(1.0, 0.40, 0.66), uWind: 1 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.8;
  id = uId;
  float t = drawnTime();
  color = uShade;
  const float ROW = 0.20;
  float front = floor(f.at.y / ROW);
  // From the back row to the front row; a blade may reach over three rows.
  for (float i = 0.0; i > -3.5; i--) {
    float row = front + i;
    for (float k = 0.0; k < 1.5; k++) {
      float x = f.at.x / 0.095 + hash(vec2(row, k)) * 9.0, base = f.at.y - row * ROW;
      float tall = 0.32 + 0.30 * hash(vec2(floor(x), row + k * 9.0));
      float up = clamp(base / tall, 0.0, 1.0);
      float lean_ = (noise(vec2(f.at.x * 0.9 + t * 0.8 * uWind, row * 0.3)) - 0.35) * 2.6 * up * up;
      x -= lean_;
      float cell = floor(x), pick = hash(vec2(cell, row + k * 31.0));
      tall = 0.25 + 0.35 * pick;
      up = base / tall;
      if (up > 1.0 || up < 0.0) continue;
      float half_ = 0.50 * (1.0 - up * up);
      float side = fract(x) - 0.5;
      if (abs(side) > half_) continue;
      float tone = up * 0.75 + pick * 0.25;
      color = tone < 0.28 ? mix(uShade, uGrass, 0.45) : tone < 0.62 ? uGrass : tone < 0.82 ? mix(uGrass, uTip, 0.5) : uTip;
      if (side > 0.12 * half_) color *= 0.74;
      if (abs(side) > half_ - 0.07) color = mix(color, uShade, 0.75);
      if (pick > 0.965 && up > 0.72) { color = uFlower; }
      id = uId;
      if (pick > 0.80) outline(f, id, 0.06 + 0.05 * mod(row, 4.0), 0.10);
    }
  }
  float patch_ = steps(clouds(f.at * 0.6), 3.0);
  color = mix(mix(mix(uShade, uGrass, 0.6), mix(uGrass, uTip, 0.4), patch_), color, shows(f, 0.075));
}`,
  },

  crystal: {
    about: 'Cut crystal: flat facets, each with one tone from inside, splinters of light and bright edges',
    uniforms: { uDeep: ink(0.22, 0.08, 0.56), uBody: ink(0.16, 0.66, 0.96), uFire: ink(1.0, 0.34, 0.78), uFacet: 0.42 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 3.0;
  float shown = shows(f, uFacet * 0.5);
  // The nearest of many points inside the body decides the facet, so facets run on around corners.
  vec3 p = f.p / uFacet, home = floor(p), first = vec3(0.0);
  float near = 9.0, second = 9.0, pick = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 cell = home + vec3(x, y, z);
    vec3 at = cell + vec3(hash3(cell), hash3(cell + 17.0), hash3(cell + 31.0)) - p;
    float d = dot(at, at);
    if (d < near) { second = near; near = d; first = at; pick = hash3(cell + 47.0); } else if (d < second) second = d;
  }
  float rim = sqrt(second) - sqrt(near);
  vec3 tilt = vec3(pick, fract(pick * 7.3), fract(pick * 13.7)) - 0.5;
  n = normalize(n + toWorld * tilt * 1.5 * shown);
  vec3 r = refract(-toEye(), n, 0.62);
  float inner = dot(r, vec3(0.5, 0.7, 0.3)) * 0.8 + 0.5 + (pick - 0.5) * 0.5;
  color = ramp(uDeep, mix(uDeep, uBody, 0.6), uBody, mix(uBody, vec3(1.0), 0.65), inner);
  // Splinters: one wedge of fire crosses the facet and narrows to a point.
  vec3 way = normalize(tilt + 0.01);
  float splinter = dot(first, way) + dot(r, way.zxy) * 0.5, taper = dot(first, way.yzx) + 0.35;
  if (abs(splinter) < taper * 0.22) color = fract(pick * 5.0) > 0.45 ? uFire : mix(uBody, vec3(1.0), 0.8);
  if (pick > 0.93) color = vec3(0.97, 1.0, 1.0);
  if (rim < 0.07) color = mix(color, vec3(0.92, 0.99, 1.0), shown * 0.9);
  if (dot(reflect(-toEye(), n), key) > 0.90) { color = vec3(1.0); glow = 0.6; }
  id = uId;
  outline(f, id, floor(pick * 14.0) * 0.032, uFacet * 0.5);
}`,
  },

  slime: {
    about: 'Thick ooze: runs with fat round ends, trapped bubbles, one hard wet shine and a glowing thin rim',
    uniforms: { uSlime: ink(0.42, 0.92, 0.20), uDeep: ink(0.03, 0.34, 0.32), uGlow: ink(0.90, 1.0, 0.36), uSpeed: 1 },
    glsl: /* glsl */`
/** How far the ooze has run down at x, with a round end. Above 0 is covered. */
float ooze(vec2 at, float t, float size) {
  float x = at.x / size, cell = floor(x), best = -9.0;
  for (float i = -1.0; i < 1.5; i++) {
    float k = cell + i, pick = hash(vec2(k, size * 7.0));
    float level = at.y / 1.7 + 0.4 + 0.02 * sin(x * 2.1), sheet = floor(level), y = (fract(level) - 1.0) * 1.7;
    float reach = -(0.35 + 0.9 * hash(vec2(k, sheet)) + 0.10 * sin(t + pick * 6.28));
    float r = size * (0.34 + 0.26 * pick);
    best = max(best, r - segment(vec2((x - k - 0.5) * size, y), vec2(0.0), vec2(0.0, reach)));
  }
  return best;
}
${SURFACE} {
  Face f = findFace();
  brushSize = 1.0;
  id = uId;
  float t = drawnTime() * uSpeed, shown = shows(f, 0.10);
  const vec2 STEP = vec2(0.012, 0.0);
  float d = ooze(f.at, t, 0.30);
  vec2 slope = vec2(ooze(f.at + STEP.xy, t, 0.30) - ooze(f.at - STEP.xy, t, 0.30), ooze(f.at + STEP.yx, t, 0.30) - ooze(f.at - STEP.yx, t, 0.30)) / 0.024;
  float murk = noise3(f.p * 2.2 + vec3(0.0, t * 0.12, 0.0));
  color = murk > 0.55 ? mix(uDeep, uSlime, 0.42) : mix(uDeep, uSlime, 0.18);
  if (d > 0.0) {
    color = d < 0.022 ? uGlow : d < 0.075 ? mix(uSlime, uGlow, 0.45) : uSlime;
    if (d < 0.022) glow = 0.35;
    bend(f, -slope * falling(0.02, 0.14, d) * 1.2 * shown);
    vec2 shine = f.at + vec2(0.05, -0.02);
    if (abs(ooze(shine, t, 0.30) - 0.030) < 0.014 && d > 0.05) color = vec3(1.0, 1.0, 0.94);
    outline(f, id, 0.24, 0.10);
  } else if (d > -0.05) color = uDeep * 0.6;
  // Bubbles rise inside; each has a rim and a spark.
  for (float layer = 0.0; layer < 1.5; layer++) {
    vec2 g = (f.at - vec2(0.0, t * (0.05 + 0.04 * layer))) / (0.24 - 0.10 * layer) + layer * 3.3, cell = floor(g), q = fract(g) - 0.5;
    float r = 0.40 * hash(cell + layer * 5.0);
    if (r < 0.14 || length(q) > r) continue;
    color = length(q) > r - 0.07 ? mix(color, uGlow, 0.85) : mix(color, uDeep, 0.35);
    if (length(q - vec2(-0.35, 0.35) * r) < r * 0.22) color = vec3(1.0);
  }
}`,
  },

  cosmos: {
    about: 'A hole into outer space: layers at true depth, a hot field that boils with black dots, planets and star dust',
    uniforms: { uVoid: ink(0.05, 0.01, 0.16), uHotA: ink(1.0, 0.12, 0.46), uHotB: ink(1.0, 0.80, 0.14), uCold: ink(0.12, 0.80, 0.96), uHeat: 0.5 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  float t = drawnTime(), shown = shows(f, 0.12);
  // Everything is looked up behind the surface along the line of sight, so it slides as the eye moves and has no seams.
  vec3 into = transpose(toWorld) * -toEye();
  vec2 at = vec2(atan(into.x, -into.z), asin(clamp(into.y, -1.0, 1.0)));
  id = uId;
  color = uVoid;
  glow = 0.6;
  vec3 deep = f.p + into * 2.4;
  float haze = noise3(deep * 1.1) * 0.6 + noise3(deep * 2.7) * 0.4;
  if (haze > 0.48) color = mix(uVoid, vec3(0.34, 0.08, 0.62), 0.7);
  if (haze > 0.60) color = mix(uVoid, uCold, 0.45);
  float pixel = length(fwidth(into));
  for (float layer = 0.0; layer < 2.5; layer++) {
    vec2 g = at * (26.0 - layer * 8.0) + layer * 5.0, cell = floor(g), q = abs(fract(g) - 0.5 - (hash2(cell) - 0.5) * 0.5);
    float pick = hash(cell + layer * 11.0);
    if (pick > 0.70 && pixel < 0.02 && min(q.x * q.y * 70.0 + max(q.x, q.y) * 1.4, length(q) * 2.4) < 0.55 * (pick - 0.50)) { color = vec3(1.0, 0.97, 0.86); glow = 1.0; }
  }
  // A ringed planet here and there.
  vec2 g = at / 0.42, cell = floor(g), q = (fract(g) - 0.5) * 0.42 - (hash2(cell) - 0.5) * 0.12;
  float size = 0.035 + 0.045 * hash(cell + 2.0);
  vec2 tilted = turn(q, 0.4) * vec2(1.0, 3.4);
  if (hash(cell + 6.0) > 0.45) {
    if (length(q) < size) { color = q.x + q.y * 0.5 + 0.012 * sin(q.y * 240.0) > size * 0.2 ? uHotB : q.x > -size * 0.35 ? uHotA : uVoid; outline(f, id, 0.12, 0.12); }
    if (abs(length(tilted) - size * 1.75) < size * 0.22 && (length(q) > size || tilted.y < 0.0)) { color = uCold; outline(f, id, 0.18, 0.12); }
  }
  // Energy boils near the surface: a hot field, eaten by round black dots of every size.
  vec3 near = f.p + into * 0.35;
  float heat = noise3(near * 1.5 + vec3(0.0, -t * 0.25, t * 0.1)) * 0.62 + noise3(near * 4.0 + vec3(0.0, -t * 0.5, 0.0)) * 0.38 + uHeat * 0.4 - 0.72;
  if (heat > 0.0) {
    color = heat < 0.035 ? vec3(1.0, 0.98, 0.88) : heat < 0.09 ? uHotB : uHotA;
    id = uId;
    outline(f, id, 0.26, 0.12);
    glow = 1.0;
    for (float layer = 0.0; layer < 2.5; layer++) {
      vec3 k = (near + vec3(0.0, t * 0.05 * layer, 0.0)) * (3.0 + layer * 3.0) + layer * 4.0, c = floor(k);
      float r = 0.62 * hash3(c + layer * 7.0) * (0.8 + 0.2 * sin(t * 4.0 + hash3(c) * 6.28)) * smoothstep(0.015, 0.10, heat);
      if (r > 0.15 && length(fract(k) - 0.5) < min(r, 0.5)) { color = uVoid; glow = 0.55; }
    }
  }
}`,
  },
};
