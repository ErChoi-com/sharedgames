// Water, ink, paint, glass and light things in the air, drawn live.
export const MATTER_EFFECTS = {
  splash: { loop: false, seconds: 0.9, glsl: /* glsl */`
/** The water that stands up: a low bowl and a handful of very unequal tongues, all thrown to one side. */
float splash_water(vec2 p, float high, float wide, float fall, float key) {
  float s = 9.0;
  for (int i = 0; i < 9; i++) {
    float k = float(i), luck = drawPick(k, key), across = (k - 4.0) / 4.0, giant = i == 5 ? 1.0 : i == 3 ? 0.62 : 0.10 + 0.34 * luck;
    float tall = high * giant * 1.18, lean = across * 0.34 + 0.20 * giant;
    vec2 foot = vec2(across * wide, -0.02), knee = foot + vec2(lean * 0.35 * high, tall * 0.55), tip = foot + vec2(lean * high, tall) + vec2(0.10, -0.10) * fall * giant;
    float thick = 0.060 + 0.12 * giant;
    vec2 u = drawAlong(p, foot, knee), v = drawAlong(p, knee, tip);
    float tongue = min(u.y - mix(thick * 1.5, thick * 0.80, sqrt(u.x)), v.y - mix(thick * 0.80, 0.016, v.x));
    tongue = drawMelt(tongue, length(p - tip) - (0.022 + 0.055 * giant * drawPick(k, key + 1.0)), 0.04); // a bead at the lip
    s = drawMelt(s, tongue, 0.10);
  }
  return s;
}
Drawn fx_splash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 11.0, key = floor(seed * 50.0) + 79.0;
  p.x *= seed < 0.5 ? 1.0 : -1.0;
  p += vec2(0.10, 0.64); // the surface
  vec2 flat_ = p * vec2(1.0, 4.2);
  if (f < 0.99) { // the surface dents, black, with one spike of light
    drawInk(d, drawStar(flat_, 12.0, 0.26, 0.72, 0.6, key) * 0.35);
    drawLay(d, min(drawDash(p, vec2(-0.02, 0.0), vec2(0.18, 0.62), 0.055, 0.2), (length(flat_) - 0.24) * 0.3), PAPERY, 2.0, 0.024);
    return d;
  }
  float t = f - 1.0, high = t < 1.0 ? 0.70 : t < 2.0 ? 1.06 : t < 3.0 ? 1.10 : t < 4.0 ? 0.92 : t < 5.0 ? 0.58 : t < 6.0 ? 0.26 : 0.0, wide = min(0.20 + t * 0.045, 0.42);
  // Rings on the surface: open brush arcs, heavier in front.
  float ring = 0.52 + t * 0.026, l = length(flat_);
  vec2 way_ = flat_ / max(l, 1e-4); // noise read round a circle has no seam
  float wave = abs(l - ring - 0.05 * noise(way_ * 1.6 + key)) - (0.115 - t * 0.010) * smoothstep(0.30, 0.62, noise(way_ * 1.5 + key + 2.0) + (p.y < 0.0 ? 0.12 : -0.04) - t * 0.018);
  if (l > 0.3) drawLay(d, wave * 0.32, PAPERY, 1.0, 0.014);
  if (t > 3.0) { float in_ = abs(l - 0.12 - (t - 3.0) * 0.055) - 0.06 * smoothstep(0.35, 0.6, noise(way_ * 1.5 + key + 4.0)); drawLay(d, in_ * 0.32, CYANIC, 1.0, 0.012); }
  for (int i = 0; i < 15; i++) { // drops: two or three big ones, the rest spray
    float k = float(i), luck = drawPick(k, key + 4.0), late = t - 0.8 - 1.6 * drawPick(k, key + 5.0), vx = 0.025 + (fract(k * 0.618 + drawPick(2.0, key)) - 0.45) * 0.20, vy = 0.19 + 0.09 * drawPick(k, key + 3.0);
    if (late < 0.0) continue;
    vec2 at = vec2(vx * (late + 1.5), 0.42 + vy * late - 0.046 * late * late), way = normalize(vec2(vx, vy - 0.092 * late));
    if (at.y < 0.02 || abs(at.x) > 0.78 || at.y > 1.50) continue;
    float r = 0.010 + 0.062 * luck * luck * luck;
    drawLay(d, drawTaper(p, at, at - way * r * 3.4, r), CYANIC, 1.0, r > 0.03 ? 0.022 : 0.012);
    if (r > 0.03) drawLay(d, length(p - at - vec2(-0.3, 0.3) * r) - r * 0.36, PAPERY, 2.0, 0.0);
  }
  if (high > 0.0) {
    vec2 q = p + (vec2(noise(p * 5.0 + key + drawing), noise(p * 5.0 + key + drawing + 40.0)) - 0.5) * 0.030;
    float s = max(splash_water(q, high, wide, max(t - 2.0, 0.0), key), -p.y - 0.10 * sqrt(max(1.0 - p.x * p.x / 0.36, 0.0)));
    float behind = max(splash_water((q - vec2(0.03, -0.02)) * vec2(-1.0, 1.0), high * 0.55, wide, 0.0, key + 3.0), -p.y - 0.02);
    drawLay(d, behind, TEALY, 0.0, 0.024);
    if (behind < -0.01 && drawHatch(p, 1.25, 0.034, 0.55, key) < 0.0) drawInk(d, -1.0);
    // Body colour, a dark belly in the shade, and light that breaks up along the left of every tongue.
    drawLay(d, s, CYANIC, 1.0, 0.030);
    if (s < 0.0) {
      float lit = (splash_water(q + vec2(-0.05, 0.035), high, wide, max(t - 2.0, 0.0), key) - s) * 14.0 + drawBristle(p, 1.35, key) * 0.8, low = 0.42 - p.y * 0.9;
      if (lit < -0.12) { d.base = TEALY; d.light = 0.5; }
      if (lit > 0.42 && s < -0.012) { d.base = PAPERY; d.light = 2.0; }
      else if (lit > -0.12 && drawScreen(p, 0.044, low * 1.1) < 0.0) { d.base = TEALY; d.light = 0.5; }
    }
  }
  return d;
}` },

  inkSplash: { loop: false, seconds: 1.2, glsl: /* glsl */`
/** The blot: an uneven body thrown to one side, fingers with beads, spatter, and runs that crawl down. */
float inkSplash_blot(vec2 p, float f, float way, float key) {
  float dry = clamp((f - 8.0) / 6.0, 0.0, 1.0), body = (f < 1.0 ? 0.17 : f < 2.0 ? 0.33 : 0.29), burst = f < 1.0 ? 0.62 : f < 2.0 ? 1.0 : mix(0.95, 0.74, clamp((f - 2.0) / 6.0, 0.0, 1.0));
  float s = drawRound(p, body, 0.26, key);
  for (int i = 0; i < 4; i++) { // lobes make it lopsided
    float k = float(i);
    s = drawMelt(s, drawRound(p - drawAt(way + (drawPick(k, key + 13.0) - 0.5) * 2.0, body * (0.75 + 0.7 * drawPick(k, key + 14.0))), body * (0.24 + 0.42 * drawPick(k, key + 15.0)), 0.2, k), 0.09);
  }
  float slots = 17.0, n = atan(p.y, p.x + 1e-5) / (2.0 * PI) * slots + slots, near = floor(n);
  for (int j = -1; j <= 1; j++) {
    float i = mod(near + float(j), slots), luck = drawPick(i, key + 1.0), turned = (i + 0.1 + 0.8 * drawPick(i, key)) / slots * 2.0 * PI, ahead = 0.5 + 0.5 * cos(turned - way);
    float far = min(body + burst * (0.10 + 0.62 * luck * luck * (0.35 + 0.85 * ahead)), 0.74);
    vec2 q = turn(p, -turned), k = drawAlong(q, vec2(body * 0.6, 0), vec2(far, 0));
    s = drawMelt(s, k.y - mix(0.075, 0.006 + 0.012 * luck, pow(k.x, 0.45)), 0.05);
    if (f > 0.99) s = min(s, drawTaper(q, vec2(far, 0), vec2(far - 0.12, 0), 0.012 + 0.050 * luck * drawPick(i, key + 2.0)));
    if (f > 0.99 && luck > 0.4) s = min(s, length(q - vec2(min(far * 1.12 + 0.05, 0.79), 0.02)) - 0.028 * drawPick(i, key + 3.0));
  }
  for (int i = 0; i < 6; i++) { // two long runs, the others stay short
    float k = float(i), luck = drawPick(k, key + 6.0), x = (k - 2.5) * 0.105 + (drawPick(k, key + 5.0) - 0.5) * 0.10, t = f - 1.8 - 2.0 * drawPick(k, key + 8.0), wide = 0.014 + 0.030 * luck;
    if (t < 0.0) continue;
    float low = max(-body * 0.7 - (0.10 + 0.80 * luck * luck) * (1.0 - exp(-t * 0.30)), -0.88);
    vec2 u = drawAlong(p, vec2(x, -body * 0.5), vec2(x + 0.01 * sin(k * 5.0), low));
    s = drawMelt(s, min(u.y - wide * mix(1.5, 0.45, min(u.x * 1.6, 1.0)), length(p - vec2(x, low)) - wide * 1.25), 0.05);
  }
  return drawEaten(s, p, vec2(0.3, 0.95), 0.060, dry, key);
}
Drawn fx_inkSplash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 14.0, key = floor(seed * 50.0) + 83.0, way = 0.7 + (seed - 0.5) * 1.6;
  p -= vec2(-0.05, 0.12);
  float s = inkSplash_blot(p, f, way, key), slip = f < 3.0 ? 0.040 : 0.020;
  if (s > 0.0) { // the coloured plates peep out on either side
    drawLay(d, inkSplash_blot(p + vec2(slip, -slip * 0.7), f, way, key), CYANIC, 2.0, 0.0);
    drawLay(d, inkSplash_blot(p - vec2(slip, -slip * 0.7), f, way, key), PINKY, 2.0, 0.0);
  }
  drawInk(d, s);
  if (f < 9.0 && s < -0.035) { // wet light: a broken brush mark along the upper left
    float a = atan(p.y, p.x), part = clamp((a - 1.5) / 1.4, 0.0, 1.0);
    drawLay(d, abs(length(p) - 0.215) - 0.030 * sin(PI * part) * step(0.40, noise(vec2(a * 6.0, key))), PAPERY, 2.0, 0.0);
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
  float f = age * 8.0, key = floor(seed * 50.0) + 103.0;
  p += vec2(0.06, 0.48);
  vec2 ground = p * vec2(1.0, 3.0);
  if (f < 0.99) { // the drop, a slanted stroke with its weight at the bottom
    drawLay(d, drawDash(p, vec2(0.30, 1.32), vec2(0.0, 0.03), 0.060, 0.90), PAPERY, 2.0, 0.026);
    drawInk(d, (length(ground) - 0.20) * 0.33);
    return d;
  }
  float t = f - 1.0, l = length(ground);
  vec2 way = ground / max(l, 1e-4);
  // Two wave rims, each a brush line that swells in front and breaks behind; black under them, paper on top.
  for (int i = 0; i < 2; i++) {
    float late = t - float(i) * 1.4, r = 0.84 - 0.62 * exp(-late * 0.55);
    if (late < 0.0) continue;
    float press = 0.125 * exp(-late * 0.26) * smoothstep(0.18, 0.60, noise(way * 1.5 + key + float(i) * 7.0) - 0.24 * way.y - late * 0.045);
    float rim = abs(l - r * (1.0 + 0.05 * (noise(way * 1.9 + key) - 0.5))) - press;
    if (press > 0.004) { drawInk(d, (abs(l - r - 0.055) - press * 1.1) * 0.33); drawLay(d, rim * 0.33, i == 0 ? PAPERY : CYANIC, 1.0, 0.0); }
  }
  if (t < 3.99) { // the water answers: a crooked crown, then one tall bead on a neck
    float s = 9.0;
    if (t < 1.99) for (int i = 0; i < 7; i++) {
      float k = float(i), side = (k - 3.0) / 3.0, luck = drawPick(k, key), tall = (i == 4 ? 0.62 : 0.14 + 0.28 * luck) * (t < 1.0 ? 0.8 : 1.0);
      s = drawMelt(s, drawTaper(p, vec2(side * 0.15, 0.0), vec2(side * (0.30 + 0.06 * t), tall), 0.070), 0.05);
      if (t > 0.99) s = min(s, length(p - vec2(side * 0.42, tall + 0.08)) - 0.034 * luck);
    } else {
      float tall = t < 3.0 ? 0.50 : 0.26;
      s = drawMelt(drawTaper(p, vec2(0, -0.02), vec2(0.02, tall), 0.10), length(p - vec2(0.03, tall + (t < 3.0 ? 0.02 : 0.34))) - 0.062, t < 3.0 ? 0.10 : 0.01);
    }
    drawLay(d, max(s, -p.y - 0.04), CYANIC, p.x > 0.02 ? 0.5 : 1.0, 0.026);
    drawLay(d, max(s + 0.022, p.x + 0.02 - 0.12 * p.y), PAPERY, 2.0, 0.0);
  }
  if (t > 1.0) drawInk(d, drawFlecks(p - vec2(0, 0.10), PI * 0.5, 2.4, 0.20, 0.34 + 0.08 * t, 0.036 * (1.0 - t / 7.4), 2.0, key + 3.0));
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
/** The arm's path: a wave that gathers speed and shoots up to the right. A gesture, not a letter. */
vec2 sprayTag_arm(float u) { return vec2(-0.76 + 1.22 * u + 0.10 * sin(u * 6.3), -0.12 + 0.75 * u * u * u - 0.27 * sin(u * 6.6 + 0.4) * (1.0 - 0.6 * u)); }
/** Distance to the sprayed line up to 'done' (x) and where on the path that is (y). */
vec2 sprayTag_line(vec2 p, float done) {
  vec2 best = vec2(9.0, 0.0);
  for (int half_ = 0; half_ < 2; half_++) for (int i = 0; i < 12; i++) {
    float u = (float(i) + 12.0 * float(half_)) / 24.0, v = min(u + 1.0 / 24.0, done);
    if (u >= done) break;
    vec2 k = drawAlong(p, sprayTag_arm(u), sprayTag_arm(v));
    if (k.y < best.x) best = vec2(k.y, mix(u, v, k.x));
  }
  if (done > 0.93) { // it ends in an arrowhead, two hard strokes
    vec2 tip = sprayTag_arm(1.0) + vec2(0.13, 0.13);
    float barbs = min(segment(p, tip, tip + vec2(-0.40, -0.03)), segment(p, tip, tip + vec2(-0.03, -0.42)));
    if (barbs < best.x) best = vec2(barbs, 0.90);
  }
  return best;
}
Drawn fx_sprayTag(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 29.0, key = floor(seed * 50.0) + 109.0;
  float done = clamp((f + 1.0) / 6.0, 0.0, 1.0), worn = clamp((f - 20.0) / 9.0, 0.0, 1.0);
  vec2 q = turn(p, -0.10) + vec2(0.02, -0.06), k = sprayTag_line(q, done);
  // The can is held close in the loop and far away in the tail: a fat hard line turns into a wide soft mist.
  float fat = 0.135 * (0.70 + 0.45 * sin(PI * clamp(k.y * 1.25, 0.0, 1.0))) * (1.0 - 0.35 * smoothstep(0.7, 1.0, k.y)), s = k.x - fat;
  float under = sprayTag_line(q + vec2(-0.050, 0.060), done).x - fat; // a hard black block behind
  float grain_ = noise(p * 60.0 + key) * 0.6 + noise(p * 27.0 + key) * 0.4;
  if (s < 0.16 && s > 0.0 && max(abs(p.x), abs(p.y)) < 0.95 && grain_ > 0.56 + s * 2.2 - 0.06 * smoothstep(0.5, 1.0, k.y)) drawLay(d, -1.0, PINKY, 1.0, 0.0);
  drawInk(d, under);
  for (int i = 0; i < 7; i++) { // paint runs where the can lingered, each run at its own pace
    float n = float(i), luck = drawPick(n, key + 2.0), u = 0.04 + 0.13 * n + 0.05 * luck, late = f - 5.0 - 5.0 * drawPick(n, key + 3.0);
    if (late < 0.0 || luck < 0.25) continue;
    vec2 a = sprayTag_arm(u) - vec2(0, 0.08);
    float long_ = min((0.10 + 0.55 * luck * luck) * (1.0 - exp(-late * 0.28)), a.y + 0.86), r = 0.012 + 0.020 * luck;
    vec2 o = drawAlong(q, a, a - vec2(0.0, max(long_, 0.0)));
    s = drawMelt(s, min(o.y - r * (1.2 - 0.5 * o.x), length(q - a + vec2(0, long_)) - r * 1.4), 0.035);
  }
  if (s < 0.0) {
    // Two colours fade into each other through dots, and a dry highlight follows the arm.
    float up = (q.y + 0.10) * 1.5 + 0.5;
    d.cover = 1.0; d.line = 0.0; d.light = 1.0; d.base = PINKY;
    if (drawScreen(p, 0.055, up - 0.15) < 0.0) d.base = YELLOWY;
    if (abs(k.x - fat * 0.42) < 0.020 && q.y > -0.12 && noise(vec2(k.y * 30.0, 2.0) + key) > 0.36) { d.base = PAPERY; d.light = 2.0; }
    if (s > -0.020) drawInk(d, -1.0);
  }
  if (done < 1.0) { // the mist at the nozzle
    vec2 tip = sprayTag_arm(done);
    drawLay(d, drawScreen(p, 0.050, 0.75 - length(q - tip) * 3.2), PAPERY, 2.0, 0.0);
  }
  if (worn > 0.0 && d.cover > 0.5 && drawEaten(-1.0, p, vec2(0.4, -0.9), 0.060, worn, key) > 0.0) d = drawNone(); // scrubbed off the wall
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

  groundBreak: { loop: false, seconds: 1.5, glsl: /* glsl */`
Drawn fx_groundBreak(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 18.0, key = floor(seed * 50.0) + 233.0;
  p *= 1.27;
  p.y += 0.42;
  vec2 ground = p * vec2(1.0, 2.7);
  float a = atan(ground.y, ground.x + 1e-5), l = length(ground);
  vec2 way = ground / max(l, 1e-4);
  if (f < 0.99) {
    drawInk(d, drawStar(ground, 15.0, 0.20, 0.88, 0.7, key) * 0.4);
    drawLay(d, drawStar(ground, 9.0, 0.10, 0.50, 0.6, key + 1.0) * 0.4, PAPERY, 2.0, 0.0);
    return d;
  }
  float t = f - 1.0, sink = clamp((t - 10.0) / 5.6, 0.0, 1.0), rise = (t < 1.0 ? 0.75 : t < 2.0 ? 1.18 : t < 3.0 ? 0.94 : 1.0) * (1.0 - sink);
  // Cracks: crooked wedges that run out from the middle, few long, many short.
  float slots = 15.0, crooked = a + 0.16 * (drawJag(l * 7.0 + 3.0, key + floor(a * 2.4)) - 0.5) * min(l * 2.0, 1.0), n = crooked / (2.0 * PI) * slots + slots, slot = mod(floor(n), slots), luck = drawPick(slot, key);
  float far = min(0.34 + 0.62 * luck, 0.94) * (t < 1.0 ? 0.8 : 1.0) * (1.0 - 0.95 * sink);
  drawInk(d, max((abs(fract(n) - 0.5) - 0.20 * (1.0 - l / far)) * l * 0.42, l - far));
  drawInk(d, (l - 0.26 * rise * (0.9 + 0.3 * noise(way * 2.0 + key))) * 0.37);
  // Slabs of road tip up round the hole, far ones first. Each has a lit face, a thick dark side, and hatching.
  for (int i = 0; i < 11; i++) {
    float k = float(i), pick_ = drawPick(k, key + 2.0), order = k / 10.0, side = mod(k, 2.0) * 2.0 - 1.0;
    float around = PI * 0.5 + side * PI * (order * 0.86 + 0.06 + 0.07 * pick_), size = (0.11 + 0.17 * pick_ * pick_) * (i == 7 ? 1.5 : 1.0);
    vec2 out_ = vec2(cos(around), sin(around) * 0.37), at = out_ * (0.42 + 0.18 * drawPick(k, key + 3.0));
    float up = rise * (0.75 + 0.9 * pick_) * size * 1.5;
    vec2 along = vec2(size * (0.70 + 0.35 * drawPick(k, key + 4.0)), (drawPick(k, key + 9.0) - 0.5) * size * 0.7), tip = vec2(out_.x * size * 1.3 * min(rise, 1.0), up);
    vec2 A = at - along, B = at + along, C = B + tip * (0.70 + 0.45 * drawPick(k, key + 5.0)) - along * 0.3, D = A + tip * (0.70 + 0.45 * drawPick(k, key + 6.0)) + along * 0.2;
    vec2 thick = vec2(0.035 * side, -0.055) * min(rise, 1.0);
    if (rise < 0.08) continue;
    float face = max(max(dot(p - A, normalize(vec2((B - A).y, -(B - A).x))), dot(p - B, normalize(vec2((C - B).y, -(C - B).x)))), max(dot(p - C, normalize(vec2((D - C).y, -(D - C).x))), dot(p - D, normalize(vec2((A - D).y, -(A - D).x)))));
    vec2 o = p - thick;
    float back = max(max(dot(o - A, normalize(vec2((B - A).y, -(B - A).x))), dot(o - B, normalize(vec2((C - B).y, -(C - B).x)))), max(dot(o - C, normalize(vec2((D - C).y, -(D - C).x))), dot(o - D, normalize(vec2((A - D).y, -(A - D).x)))));
    drawLay(d, back, PLUMY, 0.0, 0.020);
    if (back < 0.0 && drawHatch(p, 1.3, 0.028, 0.6, k) < 0.0) drawInk(d, -1.0);
    bool lit = out_.x > -0.02; // light from the upper left falls on faces turned to it
    drawLay(d, face, lit ? PAPERY : VIOLETY, lit ? 1.0 : 0.5, 0.020);
    if (face < 0.0 && drawScreen(p, 0.042, (at.y + size * 0.9 - p.y) * (lit ? 2.0 : 0.0)) < 0.0) { d.base = VIOLETY; d.light = 0.5; }
    if (face < 0.0 && !lit && drawHatch(p, 0.9, 0.032, 0.8 - (p.y - at.y) * 4.0, k) < 0.0) drawInk(d, -1.0);
  }
  for (int i = 0; i < 12; i++) { // rubble goes up, turns over and falls back
    float k = float(i), pick_ = drawPick(k, key + 7.0), vx = (drawPick(k, key + 8.0) - 0.5) * 0.16, vy = 0.15 + 0.16 * drawPick(k, key + 9.0), late = t + 0.5;
    vec2 at = vec2(vx * late, 0.10 + vy * late - 0.0165 * late * late);
    if (at.y < 0.0 || abs(at.x) > 1.05 || at.y > 1.45) continue;
    vec2 o = turn(p - at, k + late * (pick_ - 0.4) * 1.5);
    float size = 0.018 + 0.085 * pick_ * pick_ * pick_, s = drawPolygon(o, 5.0, size, key + k);
    drawLay(d, s, o.x + o.y < size * 0.1 ? PAPERY : VIOLETY, 1.0, size > 0.04 ? 0.020 : 0.012);
  }
  if (t < 7.0) { // dust breathes out along the ground
    float puff = drawScreen(p, 0.060, (1.0 - abs(l - 0.45 - t * 0.055) * 2.6) * (0.62 - t * 0.085) * smoothstep(0.30, 0.65, noise(way * 1.6 + key)) - drawFrame(p));
    if (d.cover < 0.5) drawLay(d, puff, ORANGEY, 1.0, 0.0);
  }
  return d;
}` },
};
