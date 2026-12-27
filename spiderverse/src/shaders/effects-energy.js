// Light, lightning, waves, portals and cuts, drawn live.
export const ENERGY_EFFECTS = {
  energyFlash: { loop: false, seconds: 0.65, glsl: /* glsl */`
Drawn fx_energyFlash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 8.0, key = seed * 50.0 + 41.0;
  float beam = drawDash(p, vec2(-0.88, -0.1), vec2(0.88, 0.1), 0.06, 0.5);
  if (f < 0.99) {
    drawLay(d, drawStar(p, 8.0, 0.24, 0.80, 0.5, key), CYANIC, 1.0, 0.045);
    drawLay(d, drawStar(p, 8.0, 0.15, 0.56, 0.5, key), PAPERY, 2.0, 0.0);
    return d;
  }
  if (f < 1.99) {
    drawInk(d, drawStar(p, 17.0, 0.62, 0.95, 0.3, key + 1.0));
    drawLay(d, drawStar(p, 15.0, 0.44, 0.82, 0.4, key + 2.0), CYANIC, 1.0, 0.0);
    drawInk(d, drawStar(p, 10.0, 0.22, 0.60, 0.5, key + 3.0));
    drawLay(d, min(beam, drawGlint(p, 0.34, 0.06)), PAPERY, 2.0, 0.0);
    return d;
  }
  if (f < 2.99) { // hollow: the light has left the middle
    float hole = drawStar(p, 11.0, 0.40, 0.66, 0.4, key + 5.0);
    drawLay(d, max(drawStar(p, 14.0, 0.66, 0.86, 0.3, key + 4.0), -hole), PAPERY, 2.0, 0.045);
    drawLay(d, min(drawDash(p, vec2(-0.52, -0.06), vec2(0.52, 0.06), 0.055, 0.5), drawGlint(p, 0.24, 0.05)), CYANIC, 2.0, 0.03);
    return d;
  }
  float t = f - 3.0, a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 12.0 + 12.0, i = mod(floor(a), 12.0), pen = 0.032 - t * 0.004;
  vec2 q = turn(p, -(i + 0.3 + 0.4 * drawPick(i, key)) / 12.0 * 2.0 * PI);
  float from = (0.88 - 0.28 * exp(-t * 0.7)) * (0.86 + 0.14 * drawPick(i, key + 1.0)), reach = 0.34 * exp(-t * 0.6) * (0.6 + 0.5 * drawPick(i, key + 2.0));
  if (t < 2.0 || drawPick(i, key + 3.0) > (t - 1.0) * 0.22) drawLay(d, drawDash(q, vec2(from, 0), vec2(min(from + reach, 0.93), 0), 0.075 - t * 0.013, 0.35), mod(t, 2.0) < 1.0 ? CYANIC : PAPERY, 1.0, pen);
  for (int n = 0; n < 7; n++) {
    float k = float(n);
    if (k < t - 1.0) continue;
    drawLay(d, drawGlint(turn(p - drawAt(k * 2.4 + key, 0.2 + k * 0.055 + t * 0.045), PI * 0.25), (0.19 - t * 0.035) * (0.6 + 0.6 * drawPick(k, key + 4.0)), 0.034 - t * 0.004), PAPERY, 2.0, pen * 0.8);
  }
  return d;
}` },

  electricArc: { loop: true, seconds: 0.65, glsl: /* glsl */`
vec2 electricArc_node(float i, float count, float lift, float key) {
  float inside = step(0.5, i) * step(i, count - 0.5), t = i / count + inside * (drawPick(i, key) - 0.5) * 0.7 / count;
  float kick = inside * (mod(i, 2.0) * 2.0 - 1.0) * (0.04 + 0.13 * drawPick(i, key + 1.0));
  return vec2(mix(-0.76, 0.76, t) + kick * 0.45, -0.28 + sin(PI * t) * lift + kick);
}
float electricArc_bolt(vec2 p, float life, float key) {
  // The bolt bows upward as it ages, snaps in the middle, and a new one strikes below.
  float lift = mix(0.02, 0.82, pow(life, 0.8)), thick = 0.052 * (0.7 + 0.5 * drawPick(1.0, key)) * (1.0 - 0.45 * smoothstep(0.7, 1.0, life)), s = 9.0;
  for (int i = 0; i < 10; i++) {
    float k = float(i);
    vec2 a = electricArc_node(k, 10.0, lift, key), b = electricArc_node(k + 1.0, 10.0, lift, key);
    if (life < 0.72 || abs(k - 4.5) > 1.0) s = min(s, segment(p, a, b) - thick * (0.45 + 0.6 * sin(PI * (k + 0.5) / 10.0)) * (0.7 + 0.5 * drawPick(k, key + 2.0)));
    if (drawPick(k, key + 3.0) > 0.68 && k > 0.5) {
      vec2 out_ = vec2(k < 5.0 ? -0.09 : 0.09, 0.2 * (drawPick(k, key + 4.0) - 0.35)), elbow = a + out_ * vec2(0.3, 1.2);
      s = min(s, min(segment(p, a, elbow) - thick * 0.42, drawTaper(p, elbow, elbow + out_ * vec2(1.3, 0.7), thick * 0.42)));
    }
  }
  return s;
}
Drawn fx_electricArc(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + drawing * 3.0;
  float s = min(electricArc_bolt(p, age, key), electricArc_bolt(p, fract(age + 0.5), key + 1.5));
  float beat = mod(drawing, 2.0);
  s = min(s, drawStar(p - vec2(-0.76, -0.28), 6.0, 0.05, 0.12 + 0.05 * beat, 0.2, key));
  s = min(s, drawStar(p - vec2(0.76, -0.28), 6.0, 0.05, 0.17 - 0.05 * beat, 0.2, key + 1.0));
  drawLay(d, s, CYANIC, 1.0, 0.032);
  drawLay(d, s + 0.02, PAPERY, 2.0, 0.0);
  return d;
}` },

  dotSurge: { loop: true, seconds: 1.0, glsl: /* glsl */`
/** Weight of the S-shaped stream at a point: 1 on its spine, 0 at its edge. */
float dotSurge_stream(vec2 p, float key) {
  float side = abs(p.x - sin(p.y * 3.4 + key) * 0.30) / (0.52 * sqrt(max(1.0 - p.y * p.y * 1.35, 0.0)) + 0.02);
  return clamp(1.0 - side, 0.0, 1.0);
}
/** One layer of dots. Each grows, swells past its size, opens from inside and is gone. */
float dotSurge_layer(vec2 p, float grid, float age, float key, float big) {
  vec2 g = p / grid, cell = floor(g);
  float s = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = cell + vec2(x, y), middle = (c + 0.5 + (hash2(c + key) - 0.5) * 0.62) * grid;
    float stream = dotSurge_stream(middle, key), number = hash(c + key + 7.0);
    float full = big > 0.5 ? grid * 0.62 * smoothstep(0.18, 0.75, stream) : grid * 0.5 * smoothstep(0.0, 0.2, stream);
    full *= 0.6 + 0.5 * number;
    float life = fract(age - middle.y * 0.45 + number * 0.35);
    float r = full * (life < 0.4 ? sin(life / 0.4 * PI * 0.5) : 1.0 + 0.2 * smoothstep(0.4, 0.68, life)), l = length(p - middle);
    if (r < 0.012 || life > 0.86 || max(abs(middle.x), abs(middle.y)) + full * 1.2 > 0.83) continue;
    float dot_ = l - r;
    if (life > 0.66) dot_ = max(dot_, r * smoothstep(0.6, 0.88, life) - l);
    s = min(s, dot_);
  }
  return s;
}
Drawn fx_dotSurge(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0);
  float s = min(dotSurge_layer(p, 0.30, age, key, 1.0), dotSurge_layer(p + 0.07, 0.135, age, key + 3.0, 0.0));
  float rim = 0.05 + 0.03 * noise(p * 5.0 + key);
  drawLay(d, s - rim, PINKY, 1.0, 0.0);
  drawLay(d, s - rim * 0.5, YELLOWY, 2.0, 0.0);
  drawLay(d, s, INKED, 0.5, 0.0);
  return d;
}` },

  shockwave: { loop: false, seconds: 0.75, glsl: /* glsl */`
Drawn fx_shockwave(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 9.0, key = seed * 50.0 + 47.0;
  if (f < 0.99) {
    drawLay(d, drawRound(p, 0.36, 0.12, key), PAPERY, 2.0, 0.09);
    drawInk(d, drawStar(p, 9.0, 0.09, 0.3, 0.4, key));
    return d;
  }
  float t = f - 1.0, r = 0.86 - 0.36 * exp(-t * 0.85), width = 0.125 * exp(-t * 0.36);
  if (t < 4.0) { // the air is dragged along behind it
    float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 19.0 + 19.0, i = mod(floor(a), 19.0);
    vec2 q = turn(p, -(i + 0.25 + 0.5 * drawPick(i, key)) / 19.0 * 2.0 * PI);
    drawInk(d, drawDash(q, vec2(r * (0.35 + t * 0.12 + 0.2 * drawPick(i, key + 1.0)), 0), vec2(r * 0.93, 0), 0.034 - t * 0.006, 0.8));
  }
  float gap = clamp((t - 1.2) * 0.14, 0.0, 0.88);
  if (t > 0.9 && t < 5.0) drawLay(d, drawRing(p, r * 0.72, width * 0.42, 5.0, 0.15 + gap, key + 1.0), CYANIC, 1.0, 0.022);
  drawLay(d, drawRing(p, r, width, 6.0, gap, key), PAPERY, 1.0, 0.048 - t * 0.0045);
  if (t < 2.0) drawLay(d, drawRing(p, r - width * 0.35, width * 0.24, 9.0, 0.0, key + 2.0), CYANIC, 1.0, 0.0);
  return d;
}` },

  portal: { loop: false, seconds: 2.6, glsl: /* glsl */`
Drawn fx_portal(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 53.0, f = age * 31.0;
  if (f < 0.99) { drawLay(d, drawGlint(p, 0.42, 0.06), CYANIC, 2.0, 0.04); return d; }
  if (f < 1.99) {
    drawLay(d, drawDash(p, vec2(0.04, -0.85), vec2(-0.04, 0.85), 0.13, 0.5), CYANIC, 2.0, 0.05);
    drawInk(d, drawDash(p, vec2(0.02, -0.55), vec2(-0.02, 0.55), 0.055, 0.5));
    return d;
  }
  // Opens too far, snaps back, holds, then swallows itself.
  float open = f < 3.0 ? 0.62 : f < 4.0 ? 1.08 : f < 5.0 ? 0.9 : 1.0;
  float shut = clamp((f - 26.0) / 5.0, 0.0, 1.0);
  open *= shut > 0.0 ? 1.12 - shut * 1.02 : 1.0;
  vec2 q = p / vec2(mix(f < 3.0 ? 0.6 : 1.0, 0.5, shut), 1.0);
  float a = atan(q.y, q.x + 1e-5) / (2.0 * PI) * 11.0 + 11.0, spoke = mod(floor(a), 11.0);
  vec2 ray = turn(q, -(spoke + 0.2 + 0.6 * drawPick(spoke, key + drawing)) / 11.0 * 2.0 * PI);
  drawInk(d, drawTaper(ray, vec2(0.7 * open, 0), vec2(min(0.94, open * (0.86 + 0.12 * drawPick(spoke, drawing))), 0), 0.07));
  for (int i = 0; i < 11; i++) {
    float k = float(i), kind = mod(k, 3.0), spin = (mod(k, 2.0) * 2.0 - 1.0) * drawing * 0.13;
    float r = open * 0.80 * (1.0 - k * 0.088) + 0.012 * sin(drawing * 1.3 + k);
    vec2 at = q + drawAt(drawing * 0.5 + k, 0.007 * k);
    // Rounds and polygons take turns; every one is cut anew for each drawing.
    float s = kind < 0.5 ? drawRound(at, r, 0.07, key + k + mod(drawing, 3.0)) : drawPolygon(turn(at, spin + k), 10.0 - floor(k * 0.5), r * 1.02, key + floor(k / 3.0) + mod(drawing, 4.0));
    vec3 paint = kind < 0.5 ? INKED : kind < 1.5 ? (k < 3.0 ? PINKY : k < 6.0 ? CYANIC : k < 9.0 ? VIOLETY : YELLOWY) : (k < 3.0 ? YELLOWY : k < 6.0 ? PINKY : CYANIC);
    drawLay(d, s, paint, kind < 0.5 ? 0.5 : 1.0, kind < 0.5 ? 0.0 : 0.014);
    if (kind < 0.5 && s < 0.0) {
      // Specks fall inward across the dark rings.
      float specks = atan(at.y, at.x + 1e-5) * 7.0 + k * 3.0, slot = floor(specks);
      if (drawPick(slot, k + drawing) > 0.72) drawLay(d, length(vec2(fract(specks) - 0.5, (length(at) - r * 0.96) * 30.0 / max(r, 0.2))) - 0.3, PAPERY, 2.0, 0.0);
    }
  }
  return d;
}` },

  crack: { loop: false, seconds: 1.6, glsl: /* glsl */`
Drawn fx_crack(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 59.0, f = age * 19.0;
  float wide = f < 1.0 ? 0.0 : f < 2.0 ? 0.62 : f < 3.0 ? 1.12 : f < 4.0 ? 0.92 : f < 15.0 ? 1.0 : max(1.0 - (f - 14.0) * 0.24, 0.0), reach = f < 1.0 ? 0.55 : f < 2.0 ? 0.8 : 0.86 * (1.0 - 0.75 * clamp((f - 15.0) / 4.0, 0.0, 1.0));
  vec2 q = turn(p, 0.22);
  float open = clamp(1.0 - abs(q.y) / reach, 0.0, 1.0);
  float middle = (drawJag(q.y * 5.0 + 20.0, key) - 0.5) * 0.30, past = max(abs(q.y) - reach, 0.0);
  float left = open * wide * 0.42 * (0.45 + 0.75 * drawJag(q.y * 7.0 + 31.0, key + 1.0)), right = open * wide * 0.42 * (0.45 + 0.75 * drawJag(q.y * 6.0 + 47.0, key + 2.0));
  float hair = 0.012 * open;
  float s = max(q.x - middle - right - hair, middle - left - hair - q.x) * 0.72 + past;
  // Side cracks run off from the edge as pen lines, longest while it opens.
  float side = q.x > middle ? 1.0 : -1.0, row = floor(q.y * 4.5 + 0.5);
  if (abs(row) < 4.0 && f < 16.0) {
    float y = row / 4.5, far = (0.16 + 0.34 * drawPick(row, key + side)) * (1.0 - abs(y)) * (f < 1.0 ? 0.5 : f < 4.0 ? 1.15 : 0.9), start = (drawJag(y * 5.0 + 20.0, key) - 0.5) * 0.30 + side * open * wide * 0.25;
    vec2 e = vec2((q.x - start) * side, q.y - y - (drawJag(q.x * 14.0 + 60.0, key + row) - 0.5) * 0.13);
    drawInk(d, drawTaper(e, vec2(0), vec2(far + 0.12, 0.05), 0.026));
  }
  drawLay(d, s, PAPERY, 2.0, 0.034);
  if (s < -0.022 && wide > 0.0) {
    // The other world: slabs of its own colours sliding past at another pace, and its own black sun.
    vec2 w = turn(p, 0.7) + vec2(0.0, floor(drawing * 0.5) * 0.05);
    float slab = w.y * 5.0 + (drawJag(w.x * 3.0 + 30.0, key + 5.0) - 0.5) * 0.9, n = mod(floor(slab), 4.0);
    d.base = n < 1.0 ? CYANIC : n < 2.0 ? PINKY : n < 3.0 ? YELLOWY : VIOLETY;
    d.light = 1.0; d.line = step(fract(slab), 0.09);
    if (d.line > 0.0) d.base = INKED;
    float sun = length(p - vec2(0.03, 0.12)) - 0.13;
    if (sun < 0.0) { d.base = INKED; d.line = 0.0; d.light = 0.5; } else if (sun < 0.025) { d.base = PAPERY; d.light = 2.0; d.line = 0.0; }
    if (s > -0.034) { d.base = INKED; d.line = 1.0; }
  }
  // Splinters of the page thrown out as it opens.
  if (f > 1.0 && f < 9.0) for (int i = 0; i < 8; i++) {
    float k = float(i), t = f - 1.0, to = mod(k, 2.0) * 2.0 - 1.0;
    vec2 at = vec2(to * (0.2 + (0.62 - 0.2 * drawPick(k, key + 6.0)) * (1.0 - exp(-t * 0.5))), (drawPick(k, key + 7.0) - 0.5) * 1.15 - t * t * 0.004);
    float size = (0.05 + 0.055 * drawPick(k, key + 8.0)) * (1.0 - t / 8.5);
    if (size > 0.008) drawLay(d, drawPolygon(turn(p - at, t * (0.5 + drawPick(k, key)) * to), 3.0, size, key + k), mod(k, 3.0) < 1.0 ? CYANIC : PAPERY, 1.0, 0.018);
  }
  return d;
}` },

  slash: { loop: false, seconds: 0.6, glsl: /* glsl */`
Drawn fx_slash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 7.0, key = seed * 50.0 + 61.0;
  vec2 q = turn(p, -0.72 - (seed - 0.5) * 0.4);
  q.y -= 0.13 * (1.0 - q.x * q.x * 1.3) - 0.06; // the cut is bowed
  if (f < 0.99) { drawLay(d, drawDash(q, vec2(-0.88, 0), vec2(0.88, 0), 0.028, 0.6), PAPERY, 2.0, 0.026); return d; }
  float t = f - 1.0;
  if (t < 0.99) {
    drawLay(d, drawDash(q, vec2(-0.9, 0), vec2(0.88, 0), 0.18, 0.64), PINKY, 0.5, 0.05);
    drawLay(d, drawDash(q + vec2(0, 0.03), vec2(-0.8, 0), vec2(0.82, 0), 0.10, 0.66), PAPERY, 2.0, 0.0);
    return d;
  }
  // The two lips part and dry up from the tail.
  float gone = (t - 1.0) / 5.0, tail = mix(-0.88, 0.72, pow(gone, 0.8)), part = 0.05 + 0.07 * (t - 1.0) * 0.6, side = q.y > 0.0 ? 1.0 : -1.0;
  float thick = 0.10 * (1.0 - gone * 0.8);
  drawLay(d, drawDash(vec2(q.x, abs(q.y) - part * (1.0 - q.x * q.x * 0.8)), vec2(tail + (side > 0.0 ? 0.12 : 0.0), 0), vec2(0.86, 0), thick, 0.6), side > 0.0 ? PAPERY : PINKY, side > 0.0 ? 2.0 : 0.5, 0.036 - t * 0.003);
  if (t < 4.0) for (int i = 0; i < 7; i++) {
    float k = float(i), x = mix(-0.6, 0.7, drawPick(k, key)), up = (mod(k, 2.0) * 2.0 - 1.0) * (0.13 + t * 0.075 * (0.5 + drawPick(k, key + 1.0)));
    drawInk(d, drawDash(q, vec2(x, up), vec2(x + 0.2 - t * 0.03, up * 1.35), 0.024 - t * 0.004, 0.4));
  }
  return d;
}` },

  swoosh: { loop: false, seconds: 0.6, glsl: /* glsl */`
Drawn fx_swoosh(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 7.0, key = seed * 50.0 + 67.0;
  p.y += 0.14;
  vec2 q = vec2(p.x, p.y * 1.06);
  // Travel along the arc: 0 at the lower left, 1 at the lower right, clockwise over the top.
  float travel = mod(PI * 1.22 - atan(q.y, q.x) + 2.0 * PI, 2.0 * PI) / 4.2, r = length(q);
  if (travel > 1.25) travel -= 2.0 * PI / 4.2;
  float head = f < 1.0 ? 0.45 : f < 2.0 ? 0.94 : 1.0, tail = f < 2.0 ? 0.0 : f < 3.0 ? 0.16 : f < 4.0 ? 0.42 : f < 5.0 ? 0.62 : f < 6.0 ? 0.77 : 0.88;
  float body = f < 1.0 ? 0.13 : f < 2.0 ? 0.27 : f < 3.0 ? 0.21 : f < 4.0 ? 0.13 : 0.0, pen = 0.045 - f * 0.0035, s = 9.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i), late = drawPick(k, key), lane = i == 6 ? 0.66 : 0.44 + k * 0.078 + f * 0.005, from = i == 6 ? tail : clamp(tail - 0.13 + late * 0.26, 0.0, 0.9), to = i == 6 ? head : head - (f > 3.0 ? late * 0.1 : late * 0.05);
    float width = i == 6 ? body * 0.5 : (0.034 + 0.03 * drawPick(k, key + 1.0)) * (f < 1.0 ? 0.0 : f < 5.0 ? 1.0 : 0.62);
    if (width <= 0.001 || to <= from) continue;
    float t = clamp((travel - from) / (to - from), 0.0, 1.0), peak = i == 6 ? 0.8 : 0.6, up = t < peak ? t / peak : (1.0 - t) / (1.0 - peak);
    s = min(s, length(vec2(r - lane, (travel - clamp(travel, from, to)) * 4.2 * r)) - width * (pow(up, 0.75) * 1.05 - 0.05));
  }
  drawLay(d, s, f > 3.99 ? PAPERY : PINKY, f > 3.99 ? 1.0 : 0.5, pen);
  if (body > 0.0) { // two dry streaks of light in the paint
    float t = clamp((travel - tail - 0.2) / max(head - 0.06 - tail - 0.2, 0.05), 0.0, 1.0), lit = sin(PI * pow(t, 1.6));
    drawLay(d, min(abs(r - 0.70) - body * 0.15 * lit, abs(r - 0.60) - body * 0.07 * lit) + (lit < 0.02 ? 1.0 : 0.0), PAPERY, 2.0, 0.0);
  }
  if (f > 2.0) for (int i = 0; i < 6; i++) {
    float k = float(i), at = PI * 1.22 - (tail - 0.12 + k * 0.05) * 4.2;
    drawLay(d, length(q - drawAt(at, 0.45 + 0.42 * drawPick(k, key + 3.0))) - (0.052 - f * 0.006) * (0.5 + 0.7 * drawPick(k, key + 4.0)), YELLOWY, 1.0, 0.02);
  }
  return d;
}` },

  impactStar: { loop: false, seconds: 0.6, glsl: /* glsl */`
Drawn fx_impactStar(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 7.0, key = seed * 50.0 + 71.0;
  if (f < 0.99) { drawInk(d, drawStar(p, 7.0, 0.22, 0.9, 0.45, key)); drawLay(d, drawStar(p, 7.0, 0.13, 0.62, 0.45, key), PAPERY, 2.0, 0.0); return d; }
  float t = f - 1.0, size = t < 1.0 ? 1.0 : t < 2.0 ? 0.86 : t < 3.0 ? 0.92 : 0.92, hole = clamp((t - 2.5) * 0.3, 0.0, 1.0);
  if (t < 4.0) { // hit lines in pairs, thick and thin
    float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 22.0 + 22.0, i = mod(floor(a), 22.0);
    vec2 q = turn(p, -(i + 0.5) / 22.0 * 2.0 * PI);
    if (drawPick(i, key) > 0.25 + t * 0.08) drawInk(d, drawDash(q, vec2(0.66 + t * 0.06, 0), vec2(0.94, 0), mod(i, 2.0) < 1.0 ? 0.035 : 0.017, 0.7));
  }
  float s = drawStar(turn(p, t * 0.06), 9.0, 0.40 * size, 0.74 * size, 0.3, key + 1.0);
  // The star empties from the middle until only its points are left.
  float empty = drawStar(p, 8.0, 0.62 * hole, 0.85 * hole, 0.3, key + 2.0);
  if (hole > 0.0) s = max(s, -empty);
  drawLay(d, s, REDDISH, 0.5, 0.05 - t * 0.005);
  drawLay(d, s + 0.075, YELLOWY, 1.0, 0.0);
  if (t < 2.99) drawLay(d, drawStar(p - vec2(-0.02, 0.02), 7.0, 0.16, 0.36 - t * 0.05, 0.3, key + 3.0), PAPERY, 2.0, 0.0);
  return d;
}` },

  sunburst: { loop: true, seconds: 1.0, glsl: /* glsl */`
Drawn fx_sunburst(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 73.0, r = length(p), beams = 14.0;
  float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * beams + beams + age * 2.0, i = mod(floor(a), beams), number = mod(floor(i - floor(age * 2.0 + 1e-4)) + beams, beams), f = fract(a) - 0.5;
  float throb = 0.5 + 0.5 * sin(2.0 * PI * (age * 2.0 + drawPick(number, key)));
  float reach = mix(0.70, 0.90, drawPick(number, key + 1.0)) * (0.92 + 0.08 * throb);
  // Wedges with torn outer ends; every other one is left open.
  float edge = (abs(f) - (mod(i, 2.0) < 1.0 ? 0.36 : 0.10)) * 2.0 * PI * r / beams;
  float s = max(max(edge, r - reach + 0.05 * drawJag(a * 4.0, key)), 0.30 - r);
  drawLay(d, s, mod(i, 2.0) < 1.0 ? YELLOWY : PINKY, 1.0, 0.026);
  drawLay(d, drawRing(p, 0.26 + 0.02 * sin(2.0 * PI * age), 0.025, 8.0, 0.18, key + mod(drawing, 3.0)), PAPERY, 2.0, 0.018);
  return d;
}` },
};
