// Water, ink, paint, glass and light things in the air, drawn live.
export const MATTER_EFFECTS = {
  splash: { loop: false, seconds: 0.9, glsl: /* glsl */`
Drawn fx_splash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 11.0, key = seed * 50.0 + 79.0;
  p.y += 0.62; // the surface
  vec2 flat_ = p * vec2(1.0, 4.5);
  if (f < 0.99) {
    float a = clamp(atan(p.y + 0.05, p.x), 0.06, PI - 0.06) / PI * 9.0, i = floor(a);
    vec2 q = turn(p, -(i + 0.5) / 9.0 * PI);
    drawLay(d, min(drawDash(q, vec2(0.06, 0), vec2(0.55 + 0.32 * drawPick(i, key), 0), 0.07, 0.35), (length(flat_) - 0.6) * 0.35), PAPERY, 1.0, 0.04);
    drawLay(d, (length(flat_) - 0.32) * 0.35, CYANIC, 0.5, 0.0);
    return d;
  }
  if (f < 9.0) drawLay(d, drawRing(flat_, min(0.42 + f * 0.055, 0.86), 0.10 - f * 0.009, 6.0, f * 0.095, key) * 0.4, PAPERY, 1.0, 0.02);
  if (f > 4.0) drawLay(d, drawRing(flat_, 0.18 + (f - 4.0) * 0.075, 0.09 - (f - 4.0) * 0.011, 5.0, (f - 4.0) * 0.12, key + 1.0) * 0.4, PAPERY, 1.0, 0.018);
  float high = f < 2.0 ? 0.85 : f < 3.0 ? 1.12 : f < 4.0 ? 1.06 : f < 5.0 ? 0.78 : f < 6.0 ? 0.40 : f < 7.0 ? 0.14 : 0.0, rim = min(0.26 + f * 0.075, 0.70);
  if (high > 0.0) {
    float wall = high * 0.36, back = 9.0, front = 9.0;
    for (int i = 0; i < 12; i++) {
      float k = float(i), behind = step(6.5, k), n = behind > 0.5 ? (k - 6.0 - 0.5) / 5.0 : (k + 0.5) / 7.0, across = mix(-1.0, 1.0, n) * (behind > 0.5 ? 0.75 : 1.0);
      float tall = high * (behind > 0.5 ? 0.42 : 0.58) * (0.62 + 0.45 * drawPick(k, key));
      float lip = 0.26 * rim * sqrt(max(1.0 - across * across * 0.86, 0.0)); // the mouth is seen from above
      vec2 foot = vec2(across * rim * 0.93, wall + (behind > 0.5 ? lip * 0.8 : -lip)), tip = foot + vec2(across * tall * 0.42, tall);
      vec2 bow = foot + (tip - foot) * vec2(0.35, 0.55);
      vec2 u = drawAlong(p, foot, bow), v = drawAlong(p, bow, tip);
      float s = min(u.y - mix(rim * 0.15, 0.048, u.x), min(v.y - mix(0.052, 0.022, v.x), length(p - tip) - 0.045 * (0.7 + 0.6 * drawPick(k, key + 1.0)) * min(high + 0.2, 1.0)));
      if (behind > 0.5) back = drawMelt(back, s, 0.06); else front = drawMelt(front, s, 0.06);
    }
    float mouth = (length((p - vec2(0, wall)) * vec2(1.0, 3.8)) - rim) * 0.45;
    drawLay(d, min(back, mouth), TEALY, 0.0, 0.034);
    float bowl = max(abs(p.x) - rim * mix(0.52, 1.0, pow(clamp(p.y / wall, 0.0, 1.0), 1.7)), max(-p.y - 0.10 * sqrt(max(1.0 - p.x * p.x / (rim * rim), 0.0)), p.y - wall + 0.26 * rim * sqrt(max(1.0 - p.x * p.x / (rim * rim), 0.0))));
    front = drawMelt(front, bowl, 0.05);
    // The bowl stays open: its far wall shows above the front lip.
    drawLay(d, front, CYANIC, p.x > rim * 0.35 ? 0.0 : 0.5, 0.036);
    float glint = min(drawDash(p, vec2(-0.40 * rim, 0.02), vec2(-0.74 * rim, wall * 0.95), 0.035, 0.6), drawDash(p, vec2(-0.15 * rim, -0.02), vec2(-0.26 * rim, wall * 0.66), 0.02, 0.5));
    if (front < -0.01) drawLay(d, glint, PAPERY, 2.0, 0.0);
  }
  for (int i = 0; i < 12; i++) {
    float k = float(i), t = f - 2.0 - mod(k, 3.0), vx = (fract(k * 0.618) - 0.5) * 0.17 + (drawPick(k, key + 2.0) - 0.5) * 0.03, vy = 0.22 + 0.09 * drawPick(k, key + 3.0);
    if (t < 0.0) continue;
    vec2 at = vec2(vx * (t + 1.6), 0.5 + vy * t - 0.052 * t * t), way = normalize(vec2(vx, vy - 0.104 * t));
    if (at.y < 0.02) continue;
    float r = 0.022 + 0.034 * drawPick(k, key + 4.0);
    drawLay(d, drawTaper(p, at, at - way * r * 3.2, r), CYANIC, 1.0, 0.024);
  }
  return d;
}` },

  inkSplash: { loop: false, seconds: 1.2, glsl: /* glsl */`
Drawn fx_inkSplash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 14.0, key = seed * 50.0 + 83.0;
  p.y -= 0.16;
  float dry = clamp((f - 9.0) / 5.0, 0.0, 1.0);
  float body = (f < 1.0 ? 0.20 : f < 2.0 ? 0.42 : 0.38) * (1.0 - dry * 1.0), reach = f < 1.0 ? 0.62 : f < 2.0 ? 0.70 : mix(0.64, 0.34, clamp((f - 2.0) / 9.0, 0.0, 1.0));
  float s = f < 10.0 ? drawRound(p, body, 0.22, key) : 9.0;
  float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 13.0 + 13.0, near = floor(a);
  for (int n = -1; n <= 1; n++) { // flung fingers with a bead at the end
    float i = mod(near + float(n), 13.0), way = (i + 0.2 + 0.6 * drawPick(i, key)) / 13.0 * 2.0 * PI, far = reach * (0.62 + 0.42 * drawPick(i, key + 1.0)) * (1.0 - dry);
    vec2 q = turn(p, -way), k = drawAlong(q, vec2(body * 0.7, 0), vec2(far, 0));
    float neck = f < 1.0 ? 0.05 * (1.0 - k.x) : mix(0.085, 0.018, sqrt(k.x)) * (1.0 - dry);
    if (f < 11.0) s = drawMelt(s, k.y - neck, 0.07);
    if (f > 0.99 && f < 11.0) s = drawMelt(s, length(q - vec2(far, 0)) - 0.055 * (0.5 + 0.7 * drawPick(i, key + 2.0)) * (1.0 - dry), 0.03);
    // Drops thrown clear.
    float clear_ = min(0.70 + f * 0.02, 0.78), bead = 0.05 * (1.0 - f / 7.0) * drawPick(i, key + 3.0);
    if (f > 0.99 && bead > 0.006) s = min(s, length(q - vec2(clear_ * (0.85 + 0.15 * drawPick(i, key + 4.0)), 0.05)) - bead);
  }
  for (int i = 0; i < 6; i++) {
    float k = float(i), x = (k - 2.5) * 0.125 + (drawPick(k, key + 5.0) - 0.5) * 0.06, t = f - 1.6 - 3.0 * drawPick(k, key + 6.0), wide = 0.030 + 0.026 * drawPick(k, key + 7.0);
    if (t < 0.0) continue;
    float low = max(-0.24 - (0.055 + 0.04 * drawPick(k, key + 8.0)) * pow(t, 1.15), -1.04), cut = 8.5 + 1.8 * drawPick(k, key + 9.0);
    if (f < cut) { // a thread with a swelling bead
      vec2 u = drawAlong(p, vec2(x, -0.12), vec2(x, low));
      s = drawMelt(s, min(u.y - wide * mix(1.3, 0.45, min(u.x * 1.7, 1.0)), length(p - vec2(x, low)) - wide * 1.15), 0.05);
    } else s = min(s, drawTaper(p, vec2(x, low), vec2(x, low + wide * 4.0), wide * 1.1 * (1.0 - clamp((f - 11.0) / 3.3, 0.0, 1.0))));
  }
  if (f > 9.99) for (int i = 0; i < 6; i++) { // what is left of the blot
    float k = float(i);
    s = min(s, drawRound(p - drawAt(k * 1.1 + key, 0.10 + 0.16 * drawPick(k, key + 11.0)), 0.13 * (1.0 - (f - 9.5) / 4.6) * (0.5 + 0.7 * drawPick(k, key + 12.0)), 0.2, k));
  }
  // Coloured edges of the printing plates: cyan above left, pink below right.
  float slip = 0.022, edge = noise(p * 4.0 + key) * 0.014;
  drawLay(d, s - slip - edge, dot(p, vec2(-0.6, 0.8)) > 0.0 ? CYANIC : PINKY, 1.0, 0.0);
  drawLay(d, s, INKED, 0.5, 0.0);
  if (f < 10.0 && s < -0.03) {
    float up = atan(p.y, p.x), l = length(p) - body * 0.68;
    drawLay(d, min(abs(l) - body * 0.09 * sin(clamp((up - 1.7) / 1.2, 0.0, 1.0) * PI) + (up < 1.7 || up > 2.9 ? 0.1 : 0.0), length(p - drawAt(1.35, body * 0.68)) - body * 0.07), PAPERY, 2.0, 0.0);
  }
  return d;
}` },

  glassShatter: { loop: false, seconds: 0.85, glsl: /* glsl */`
/** Straight-edged shards: distance to the nearest edge (x), shard number (y), its middle (zw). */
vec4 glassShatter_shard(vec2 p) {
  vec2 cell = floor(p), home = vec2(0), to = vec2(0);
  float best = 9.0, number = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = cell + vec2(x, y), at = c + 0.12 + 0.76 * hash2(c) - p;
    if (dot(at, at) < best) { best = dot(at, at); home = c; to = at; number = hash(c + 5.0); }
  }
  float edge = 9.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 c = home + vec2(x, y), at = c + 0.12 + 0.76 * hash2(c) - p;
    if (abs(x) + abs(y) > 0) edge = min(edge, dot(0.5 * (to + at), normalize(at - to)));
  }
  return vec4(edge, number, p + to);
}
Drawn fx_glassShatter(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 10.0, key = floor(seed * 50.0) + 89.0;
  float pane = drawPolygon(turn(p, 0.3), 9.0, 0.80, key);
  float t = max(f - 1.0, 0.0), apart = 1.0 + 0.24 * (1.0 - exp(-t * 0.7));
  // The page is stretched from the point of impact; each shard then shrinks inside its own cell.
  vec2 q = p / apart + vec2(0, 0.0022 * t * t);
  float l = max(length(q), 0.02);
  vec2 warped = q * pow(l, -0.42) * 4.2;
  vec4 shard = glassShatter_shard(warped + key);
  float scale = pow(l, 0.42) / 4.2 * apart;
  vec2 middle = shard.zw - key;
  float far = pow(length(middle) / 4.2, 1.0 / 0.58);
  float held = far + 0.06 * shard.y - 0.57; // whole shards only, so the pane breaks along its cracks
  if (f < 0.99) {
    drawLay(d, pane, CYANIC, 0.5, 0.045);
    drawLay(d, max(pane, min(abs(p.x + p.y * 0.8 - 0.62) - 0.07, abs(p.x + p.y * 0.8 - 0.40) - 0.025)), PAPERY, 1.0, 0.0);
    drawInk(d, max(drawStar(p, 7.0, 0.04, 0.72, 0.5, key), pane));
    drawLay(d, drawStar(p, 8.0, 0.12, 0.34, 0.4, key + 1.0), PAPERY, 2.0, 0.04);
    return d;
  }
  float shrink = t * 0.0085 * (0.6 + 0.9 * shard.y) + max(0.0, 0.25 - far) * t * 0.03;
  if (held < 0.0) {
    float s = -(shard.x * scale) + 0.014 + shrink;
    vec3 paint = shard.y < 0.30 ? PAPERY : shard.y < 0.72 ? CYANIC : TEALY;
    // Shards flash as they turn over.
    float flip = mod(floor(shard.y * 17.0) + floor(t), 4.0);
    drawLay(d, s, flip < 1.0 ? PAPERY : paint, flip < 1.0 ? 2.0 : shard.y > 0.72 ? 0.0 : 0.5, 0.030 - t * 0.0015);
    if (s < -0.02 && flip > 1.0) { float slash = fract((p.x + p.y * 0.8) * 3.0 + shard.y * 5.0); if (slash < 0.16) drawLay(d, s, PAPERY, 1.0, 0.0); }
  }
  if (f > 1.0) for (int i = 0; i < 9; i++) { // loose slivers tumble ahead
    float k = float(i), a = (k + drawPick(k, key)) / 9.0 * 2.0 * PI, size = (0.05 + 0.07 * drawPick(k, key + 2.0)) * (1.0 - t / 9.6);
    vec2 at = drawAt(a, 0.15 + (0.45 + 0.17 * drawPick(k, key + 3.0)) * (1.0 - exp(-t * 0.6))) - vec2(0, 0.003 * t * t), o = turn(p - at, k + t * (drawPick(k, key + 4.0) - 0.3) * 1.8);
    o.y /= max(abs(cos(t * 0.8 + k)), 0.3);
    if (size > 0.01) drawLay(d, drawPolygon(o, 3.0, size, k + key), mod(k, 3.0) < 1.0 ? PINKY : PAPERY, 1.0, 0.02);
  }
  if (f < 1.99) { drawLay(d, drawStar(p, 11.0, 0.16, 0.46, 0.5, key + 2.0), PINKY, 1.0, 0.04); drawLay(d, drawStar(p, 7.0, 0.08, 0.2, 0.3, key + 3.0), PAPERY, 2.0, 0.0); }
  return d;
}` },

  windScraps: { loop: true, seconds: 1.5, glsl: /* glsl */`
Drawn fx_windScraps(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 97.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i), life = fract(k * 0.25 + age), y = 0.6 - k * 0.38 + sin(p.x * 3.6 + k * 2.0) * 0.09;
    float head = mix(-0.88, 0.88, clamp(life / 0.62, 0.0, 1.0)), tail = mix(-0.9, 0.84, clamp((life - 0.3) / 0.7, 0.0, 1.0));
    if (head - tail > 0.08) drawInk(d, drawDash(vec2(p.x, (p.y - y) * 0.94), vec2(tail, 0), vec2(head, 0), 0.026 * sqrt(sin(PI * life)), 0.7));
  }
  for (int i = 0; i < 11; i++) {
    float k = float(i), life = fract(k / 11.0 + age), size = pow(sin(PI * life), 0.45) * (0.12 + 0.08 * drawPick(k, key));
    if (size < 0.03) continue;
    // Every third one is caught in an eddy and goes round once.
    float eddy = mod(k, 3.0) < 0.5 ? smoothstep(0.3, 0.72, life) * 2.0 * PI : 0.0;
    vec2 at = vec2(mix(-0.80, 0.80, life) + sin(eddy) * 0.14, mix(0.60, -0.62, fract(k * 0.618)) + sin(life * 7.0 + k * 1.7) * 0.11 + (1.0 - cos(eddy)) * 0.06);
    float flip = cos(life * (9.0 + 6.0 * drawPick(k, key + 1.0)) + k * 2.0), thin = max(abs(flip), 0.22);
    vec2 q = turn(p - at, life * (4.0 + 4.0 * drawPick(k, key + 2.0)) + k) / size;
    if (dot(q, q) > 3.0) continue; // the bends below only hold near the scrap
    vec3 face = flip > 0.0 ? YELLOWY : PINKY;
    if (mod(k, 2.0) < 0.5) {
      q.y /= thin;
      q.y += 0.18 * sin(q.x * 2.5);
      float s = max(abs(q.x) - 0.78, abs(q.y) - 0.52 - 0.05 * drawJag(q.x * 4.0 + 9.0, k)) * size * thin;
      drawLay(d, s, PAPERY, flip > 0.0 ? 1.0 : 0.5, 0.026);
      if (s < 0.0 && q.x + q.y * 0.5 > 0.62) { d.base = face; d.light = 0.5; }
      if (s < -0.012 && abs(q.y - 0.12) < 0.07 && abs(q.x) < 0.42) drawInk(d, -1.0);
    } else {
      q.y = q.y / thin + 0.22 * q.x * q.x - 0.1;
      float s = drawLeaf(q, 0.44) * size * thin;
      drawLay(d, s, face, q.y > 0.0 ? 1.0 : 0.5, 0.026);
      if (s < 0.0) drawInk(d, min(abs(q.y) - 0.05 * (1.0 - q.x), abs(abs(q.y) - 0.55 * fract(q.x * 2.0 + 0.2) * 0.8) + 0.05 - 0.09) * size);
    }
  }
  return d;
}` },

  feathers: { loop: true, seconds: 2.0, glsl: /* glsl */`
Drawn fx_feathers(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 101.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i), life = fract(k / 7.0 + age), swing = life * 9.0 + k * 2.1, size = 0.27 * pow(sin(PI * life), 0.4) * (0.7 + 0.4 * drawPick(k, key));
    if (size < 0.05) continue;
    // A feather rocks from side to side and lies flattest at the ends of its swing.
    vec2 at = vec2((fract(k * 0.618 + 0.2) - 0.5) * 1.0 + sin(swing) * 0.15, mix(0.72, -0.72, life) + 0.05 * cos(swing * 2.0));
    vec2 q = turn(p - at, -cos(swing) * 0.7 - 0.3 * (mod(k, 2.0) * 2.0 - 1.0)) / size;
    if (dot(q, q) > 3.0) continue; // the bend below only holds near the feather
    q.y += 0.24 * q.x * q.x - 0.1;
    float barbs = fract(q.x * 2.3 - abs(q.y) * 1.6 + drawPick(k, key + 1.0));
    float notch = drawPick(floor(q.x * 2.3 - abs(q.y) * 1.6 + drawPick(k, key + 1.0)), k) > 0.62 ? 0.16 * (1.0 - barbs) * step(0.08, abs(q.y)) : 0.0;
    float s = drawLeaf(q, 0.32) * size + notch * size * 0.8;
    drawLay(d, s, q.y > 0.0 ? PAPERY : mod(k, 2.0) < 0.5 ? CYANIC : VIOLETY, q.y > 0.0 ? 1.0 : 0.5, 0.024);
    if (s < 0.0 && barbs < 0.13 && abs(q.y) > 0.13) drawInk(d, -1.0);
    drawInk(d, (abs(q.y) - 0.04 * (1.0 - q.x * 0.6)) * size + max(abs(q.x + 0.18) - 1.12, 0.0));
  }
  return d;
}` },

  rainRing: { loop: false, seconds: 0.65, glsl: /* glsl */`
Drawn fx_rainRing(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 8.0, key = seed * 50.0 + 103.0;
  p.y += 0.45;
  vec2 ground = p * vec2(1.0, 3.0);
  if (f < 0.99) { drawLay(d, drawTaper(p, vec2(0.0, 0.10), vec2(0.10, 1.25), 0.06), PAPERY, 1.0, 0.032); return d; }
  float t = f - 1.0;
  drawLay(d, drawRing(ground, 0.84 - 0.62 * exp(-t * 0.45), 0.085 - t * 0.010, 5.0, t < 2.0 ? 0.0 : (t - 1.0) * 0.14, key) * 0.5, PAPERY, 1.0, 0.026 - t * 0.0015);
  if (t > 1.0) drawLay(d, drawRing(ground, 0.52 - 0.5 * exp(-(t - 1.0) * 0.4), 0.06 - t * 0.006, 4.0, (t - 1.0) * 0.15, key + 1.0) * 0.5, CYANIC, 1.0, 0.02);
  if (t < 4.0) for (int i = 0; i < 6; i++) { // a small crown, then its beads
    float k = float(i), side = (k - 2.5) / 2.5;
    vec2 at = vec2(side * (0.14 + t * 0.10), (0.42 + 0.3 * drawPick(k, key)) * (t + 0.6) * 0.62 * (1.0 - t * 0.23));
    if (t < 0.99) drawLay(d, drawTaper(p, vec2(side * 0.10, 0.0), at * 1.35, 0.055), CYANIC, 1.0, 0.026);
    else drawLay(d, drawTaper(p, at, at + vec2(-side * 0.05, t < 2.0 ? -0.10 : 0.10), 0.036 - t * 0.004), CYANIC, 1.0, 0.022);
  }
  return d;
}` },

  confetti: { loop: true, seconds: 1.6, glsl: /* glsl */`
Drawn fx_confetti(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 107.0;
  for (int i = 0; i < 16; i++) for (int twin = 0; twin < 2; twin++) {
    float k = float(i) + 16.0 * float(twin), life = fract(k * 0.7548777 + age), size = 0.075 * pow(sin(PI * life), 0.3) * (0.75 + 0.5 * drawPick(k, key));
    if (size < 0.02) continue;
    // Shot up, then drifting down.
    float across = (fract(k * 0.5698403) - 0.5) * 2.0, flight = pow(life, 0.62);
    vec2 at = vec2(across * 0.80 * (1.0 - exp(-life * 5.0)) + 0.05 * sin(life * 13.0 + k), -0.78 + 5.9 * flight * (1.0 - flight) * (0.62 + 0.44 * drawPick(k, key + 1.0)));
    float flip = cos(life * 15.0 * (0.6 + 0.5 * drawPick(k, key + 2.0)) + k), kind = mod(k, 4.0);
    vec2 q = turn(p - at, k * 2.0 + life * 6.0);
    if (dot(q, q) > size * size * 9.0) continue;
    float s = kind < 1.0 ? length(q / vec2(1.0, max(abs(flip), 0.25))) * max(abs(flip), 0.3) - size * 0.75 * max(abs(flip), 0.3) : kind < 3.0 ? boxAt(q, vec2(size, size * 0.62 * max(abs(flip), 0.2)), 0.0)
      : abs(q.y - sin(q.x / size * 3.2 + life * 9.0) * size * 0.5) * 0.7 - size * 0.24 + max(abs(q.x) - size * 1.7, 0.0) * 3.0;
    float n = mod(k, 5.0);
    drawLay(d, s, n < 1.0 ? PINKY : n < 2.0 ? YELLOWY : n < 3.0 ? CYANIC : n < 4.0 ? PAPERY : GREENY, flip > 0.0 ? 1.0 : 0.0, 0.018);
  }
  return d;
}` },

  sprayTag: { loop: false, seconds: 2.4, glsl: /* glsl */`
/** Corners of the tag, a crooked mark sprayed in one go. */
vec2 sprayTag_corner(float i, float key) {
  vec2 c = i < 1.0 ? vec2(-0.56, 0.12) : i < 2.0 ? vec2(-0.32, 0.52) : i < 3.0 ? vec2(-0.12, 0.02) : i < 4.0 ? vec2(0.10, 0.54) : i < 5.0 ? vec2(0.30, 0.04) : i < 6.0 ? vec2(0.56, 0.48) : vec2(-0.52, -0.22);
  return c + (vec2(drawPick(i, key), drawPick(i, key + 1.0)) - 0.5) * 0.14;
}
float sprayTag_blob(vec2 p, float done, float key) {
  float s = 9.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i), part = clamp(done - k, 0.0, 1.0);
    if (part <= 0.0) break;
    vec2 a = i == 5 ? vec2(0.50, -0.13) : sprayTag_corner(k, key), b = sprayTag_corner(k + 1.0, key);
    s = drawMelt(s, segment(p, a, mix(a, b, part)) - (i == 5 ? 0.045 : 0.105), 0.05);
  }
  return s;
}
Drawn fx_sprayTag(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 29.0, key = floor(seed * 50.0) + 109.0, done = min(f + 1.0, 7.0), gone = clamp((f - 23.0) / 6.0, 0.0, 1.0);
  float s = sprayTag_blob(p, done, key) + (noise(p * 26.0 + key) - 0.5) * 0.022, drip = 9.0;
  for (int i = 0; i < 7; i++) {
    float k = float(i), x = -0.54 + k * 0.17 + 0.06 * drawPick(k, key + 2.0), t = f - 4.0 - 6.0 * drawPick(k, key + 3.0), wide = 0.020 + 0.016 * drawPick(k, key + 4.0);
    if (t < 0.0) continue;
    float top = mod(k, 2.0) < 0.5 ? 0.08 : 0.0, low = max(top - 0.62 * (1.0 - exp(-t * 0.13)) * (0.6 + 0.6 * drawPick(k, key + 5.0)) - 0.1, -0.86);
    vec2 u = drawAlong(p, vec2(x, mix(top, low, gone)), vec2(x, low));
    drip = min(drip, min(u.y - wide * mix(1.0, 0.6, u.x), length(p - vec2(x, low)) - wide * 1.25 * (1.0 - gone)));
  }
  s = drawMelt(s, drip, 0.045);
  // Loose spray lands around the line as specks; at the end only specks are left.
  vec2 g = p * 17.0, c = floor(g);
  float speck = length(g - c - 0.5 - (hash2(c + key) - 0.5) * 0.9) / 17.0, chance = hash(c + key + 9.0), size = 0.024 * chance;
  if (gone > 0.0) s = max(s, (noise(p * 7.0 + key) - 1.05 + gone * 1.15) * 0.14);
  bool loose = s > 0.0 && s < 0.17 * chance && chance > 0.35 + 0.65 * gone && speck < size;
  if (loose) { d.cover = 1.0; d.base = PINKY; d.light = 0.5; }
  drawLay(d, s, PINKY, 0.5, 0.0);
  if (s < 0.0 && s > -0.03 && drip > 0.012) { d.base = VIOLETY; d.light = 0.0; }
  float lit = sprayTag_blob(p + vec2(0.028, -0.034), done, key) + 0.078 + 0.03 * noise(p * 12.0);
  if (s < -0.035) drawLay(d, lit, YELLOWY, 1.0, 0.0);
  if (f < 5.99) { // the can's cone of mist at the point it has reached
    vec2 tip = mix(sprayTag_corner(floor(f + 0.99), key), sprayTag_corner(min(floor(f + 0.99) + 1.0, 6.0), key), 0.0);
    drawLay(d, drawStar(p - tip, 12.0, 0.10, 0.21, 0.4, key + drawing), PAPERY, 2.0, 0.0);
  }
  return d;
}` },

  bubbles: { loop: true, seconds: 1.8, glsl: /* glsl */`
Drawn fx_bubbles(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 113.0;
  for (int i = 0; i < 12; i++) {
    float k = float(i), life = fract(k * 0.7548777 + age), last = 0.72 + 0.2 * drawPick(k, key), r = (0.05 + 0.13 * drawPick(k, key + 1.0)) * smoothstep(0.0, 0.25, life);
    if (r < 0.012) continue;
    vec2 q = p - vec2((fract(k * 0.5698403) - 0.5) * 1.3 + 0.07 * sin(life * 9.0 + k), mix(-0.76, 0.70, life));
    float wobble = 0.07 * sin(life * 25.0 + k * 2.0);
    q *= vec2(1.0 + wobble, 1.0 - wobble);
    if (life < last) {
      float shell = abs(length(q) - r) - 0.012;
      drawLay(d, shell, CYANIC, 1.0, 0.018);
      // Only the shell, a window of light and a sickle of colour are drawn: the rest is clear.
      drawLay(d, max(length(q) - r * 0.80, r * 0.80 - length(q - vec2(-0.14, 0.18) * r)), PINKY, 1.0, 0.0);
      drawLay(d, length((turn(q, 0.7) - vec2(0.0, 0.52) * r) * vec2(0.55, 1.0)) - r * 0.13, PAPERY, 2.0, 0.0);
    } else if (life < last + 0.10) {
      float a = atan(q.y, q.x + 1e-5) / (2.0 * PI) * 7.0 + 7.0;
      vec2 o = turn(q, -(floor(a) + 0.5) / 7.0 * 2.0 * PI);
      drawLay(d, drawDash(o, vec2(r * 0.95, 0), vec2(r * 1.45, 0), 0.022, 0.6), PAPERY, 1.0, 0.018);
    }
  }
  return d;
}` },
};
