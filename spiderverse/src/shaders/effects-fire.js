// Fire, smoke and dust, drawn live.
export const FIRE_EFFECTS = {
  explosion: { loop: false, seconds: 1.1, glsl: /* glsl */`
/** The blast's rolls: one body, four shoulders thrown forward, some that roll over the front, crumbs along the rim. */
Cloud explosion_mass(vec2 p, float way, float grow, float drift, float key) {
  Cloud c = drawClear();
  drawRoll(c, p, drawAt(way, 0.02 + drift * 0.3), 0.42 * grow, 0.0, 0.0);
  for (int i = 1; i < 5; i++) {
    float k = float(i), a = way + (k - 2.5) * 0.98 + (drawPick(k, key) - 0.5) * 0.4, ahead = 0.5 + 0.5 * cos(a - way);
    float r = mix(0.20, 0.38, ahead * (0.45 + 0.55 * drawPick(k, key + 1.0)));
    drawRoll(c, p, drawAt(a, (0.30 + 0.22 * ahead) * grow + drift * (0.3 + ahead * 0.6)), r * grow, 0.02, k);
  }
  for (int i = 5; i < 9; i++) { // over the front
    float k = float(i), a = way + (drawPick(k, key) - 0.5) * 3.4;
    drawRoll(c, p, drawAt(a, (0.22 + 0.22 * drawPick(k, key + 1.0)) * grow + drift * 0.3), (0.10 + 0.12 * drawPick(k, key + 2.0)) * grow, 0.24 * grow, k);
  }
  for (int i = 0; i < 15; i++) {
    float k = float(i) + 9.0, pick_ = drawPick(k, key), a = way + (k - 16.0) * 0.40 + (pick_ - 0.5) * 0.5, ahead = 0.5 + 0.5 * cos(a - way);
    drawRoll(c, p, drawAt(a, (0.43 + (0.12 + 0.24 * drawPick(k, key + 3.0)) * ahead) * grow + drift * (0.4 + ahead)), mix(0.045, 0.16, pick_ * pick_) * grow, 0.03, k);
  }
  return c;
}
Drawn fx_explosion(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 13.0, key = floor(seed * 50.0), way = 0.95 + (seed - 0.5) * 0.9;
  vec2 q = turn(p, -way);
  if (f < 0.99) { // the held breath: everything is pulled into one point
    vec2 at = p + drawAt(way, 0.22);
    float a = atan(at.y, at.x + 1e-5) / (2.0 * PI) * 23.0 + 23.0, i = mod(floor(a), 23.0);
    vec2 o = turn(at, -(i + 0.2 + 0.6 * drawPick(i, key)) / 23.0 * 2.0 * PI);
    float from = 0.24 + 0.3 * drawPick(i, key + 1.0);
    if (drawPick(i, key + 2.0) > 0.3) drawInk(d, drawDash(o, vec2(from, 0), vec2(from + 0.18 + 0.26 * drawPick(i, key + 3.0), 0), 0.022, 0.15));
    vec2 o2 = turn(at, -way);
    drawLay(d, min(drawDash(o2, vec2(-0.5, 0), vec2(0.95, 0), 0.055, 0.35), drawDash(o2, vec2(0, -0.26), vec2(0, 0.26), 0.045, 0.5)), PAPERY, 2.0, 0.035);
    return d;
  }
  vec2 blown = (q - vec2(-0.16, 0)) * vec2(q.x > -0.16 ? 0.74 : 1.3, 1.0); // longer ahead than behind
  if (f < 1.99) { // one negative drawing
    drawInk(d, drawStar(blown, 13.0, 0.40, 0.98, 0.7, key));
    drawLay(d, drawStar(blown, 9.0, 0.26, 0.80, 0.6, key + 1.0), PAPERY, 2.0, 0.0);
    drawInk(d, drawStar(blown - vec2(0.08, 0), 6.0, 0.07, 0.34, 0.6, key + 2.0));
    return d;
  }
  float t = f - 2.0;
  if (t < 5.0) { // wreckage outruns the fire on trails of ink
    for (int n = 0; n < 9; n++) {
      float k = float(n), luck = drawPick(k, key + 4.0), a = (k - 4.0) * 0.62 + (drawPick(k, key + 5.0) - 0.5) * 0.7, ahead = 0.5 + 0.5 * cos(a);
      vec2 o = turn(q + vec2(0.16, 0), -a);
      float to = min((0.78 + 0.36 * ahead * (0.4 + 0.6 * luck)) * (0.94 + t * 0.02), 1.08), from = mix(0.25, to, pow(t / 5.0, 1.6));
      drawInk(d, drawDash(o, vec2(from, 0), vec2(to, 0), (0.03 + 0.08 * luck * luck) * (1.0 - t * 0.15), 0.42));
    }
  }
  float grow = t < 1.0 ? 0.88 : t < 2.0 ? 1.08 : 1.0 + 0.012 * t, done = clamp((t - 4.6) / 6.0, 0.0, 1.0);
  vec2 lumpy = p + (vec2(noise(p * 6.0 + key + drawing), noise(p * 6.0 + key + drawing + 40.0)) - 0.5) * 0.045 + drawAt(way, 0.17) - vec2(0, 0.012 * t);
  Cloud c = explosion_mass(lumpy, way, grow, 0.012 * t, key);
  float whole = c.edge;
  c.edge = drawEaten(c.edge, p, -drawAt(way, 1.0), 0.085, done, key);
  if (c.edge < 0.0) {
    float lit = drawLit(c, lumpy, vec2(0), 0.62);
    // Heat sits at the root of the blast and cools outward and with time; it decides the inks, light only the border between them.
    float heat = 1.24 - t * 0.20 - length((turn(lumpy, -way) - vec2(-0.12, 0)) * vec2(0.75, 1.0)) * 0.95 + lit * 0.52 + drawBristle(lumpy, way, key + floor(drawing * 0.5)) * 0.30;
    d.cover = 1.0; d.light = 2.0; d.line = 0.0;
    d.base = heat > 0.80 ? PAPERY : heat > 0.40 ? YELLOWY : heat > 0.10 ? ORANGEY : heat > -0.30 ? PINKY : VIOLETY;
    if (heat <= 0.10) d.light = heat > -0.30 ? 0.5 : 0.0; else if (heat <= 0.80) d.light = 1.0;
    if (heat <= 0.10 && drawScreen(p, 0.045, (heat + 0.22) * 2.6) < 0.0) { d.base = ORANGEY; d.light = 1.0; }
    if (heat <= -0.30 && drawScreen(p, 0.045, (heat + 0.62) * 2.2) < 0.0) { d.base = PINKY; d.light = 0.5; }
    float cool = falling(0.25, 0.85, heat), press = 0.055 * falling(-0.7, 0.55, lit) * cool * (0.5 + 0.9 * noise(p * 4.0 + key));
    float hatch = drawHatch(lumpy, way - PI * 0.5 + 0.3 * c.lean.y, 0.042, falling(-0.62, -0.1, lit) * 0.8 * cool * step(0.34, noise(p * 3.0 + key)), key + c.number);
    if (whole > -press || hatch < 0.0 || c.top - c.next < press * 1.5 * smoothstep(0.25, 0.6, noise(p * 3.6 + c.number + key))) { d.base = INKED; d.light = 0.5; d.line = 1.0; }
  }
  if (t < 1.99) drawLay(d, drawStar(blown, 8.0, 0.20 - 0.08 * t, 0.62 - 0.12 * t, 0.7, key + 6.0), PAPERY, 2.0, 0.0); // light still breaks through
  if (t > 1.0 && d.cover < 0.5) drawInk(d, drawFlecks(p + drawAt(way, 0.1), way, 6.0, 0.6, 0.86 + 0.008 * t, 0.085 * (1.0 - t / 11.5), 4.0 * exp(-t * 0.3) + 0.6, key + 5.0));
  return d;
}` },

  pop: { loop: false, seconds: 0.5, glsl: /* glsl */`
Drawn fx_pop(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 6.0, key = floor(seed * 50.0) + 3.0, way = 0.7 + seed;
  p *= 1.10;
  vec2 q = turn(p, -way);
  if (f < 0.99) { // squeezed flat before it goes
    drawLay(d, drawDash(q, vec2(-0.30, 0), vec2(0.30, 0), 0.17, 0.5), PINKY, 0.5, 0.05);
    drawLay(d, drawDash(q - vec2(0.0, 0.05), vec2(-0.2, 0), vec2(0.16, 0), 0.05, 0.4), PAPERY, 2.0, 0.0);
    drawInk(d, min(drawDash(q, vec2(0, 0.32), vec2(0.03, 0.62), 0.03, 0.2), drawDash(q, vec2(0, -0.32), vec2(-0.03, -0.62), 0.03, 0.2)));
    return d;
  }
  vec2 blown = (q + vec2(0.10, 0)) * vec2(q.x > -0.10 ? 0.80 : 1.2, 1.0);
  if (f < 1.99) {
    drawInk(d, drawStar(turn(blown, 0.12), 11.0, 0.40, 0.90, 0.65, key));
    drawLay(d, drawStar(blown, 10.0, 0.34, 0.80, 0.6, key + 2.0), PINKY, 0.5, 0.0);
    drawLay(d, drawStar(blown + vec2(0.03, 0), 8.0, 0.26, 0.62, 0.55, key + 3.0), YELLOWY, 1.0, 0.0);
    drawLay(d, drawStar(blown + vec2(0.06, 0), 7.0, 0.10, 0.36, 0.5, key + 4.0), PAPERY, 2.0, 0.0);
    return d;
  }
  // The skin flies off in torn strips; the biggest go ahead.
  float t = f - 2.0;
  for (int i = 0; i < 9; i++) {
    float k = float(i), luck = drawPick(k, key), a = (k - 4.0) * 0.70 + (luck - 0.5) * 1.6, ahead = 0.5 + 0.5 * cos(a);
    float far = (0.40 + 0.26 * ahead) + (0.16 + 0.12 * luck) * (1.0 - exp(-t)), size = (0.028 + 0.21 * ahead * luck * luck) * (1.0 - t * 0.21);
    vec2 o = turn(q - drawAt(a, far * 0.92), -a - (luck - 0.5) * (1.0 + t * 0.7));
    o.y += o.x * o.x * 1.6 * (luck - 0.5) / max(size * 4.0, 0.1);
    drawLay(d, drawDash(o, vec2(-size * 2.2, 0), vec2(size * 2.2, 0), size, 0.65), mod(k, 3.0) < 1.0 ? YELLOWY : PINKY, mod(k, 3.0) < 1.0 ? 1.0 : 0.5, 0.036 - t * 0.006);
  }
  float bloom = drawScreen(p, 0.075, 0.62 - t * 0.16 - length(q - vec2(0.08, 0)) * 1.15 + 0.10 * noise(p * 5.0 + key));
  if (d.cover < 0.5) drawLay(d, bloom, t < 1.0 ? YELLOWY : PINKY, 1.0, 0.0);
  if (d.cover < 0.5) drawInk(d, drawFlecks(q, 0.0, 6.0, 0.35, 0.80 + t * 0.03, 0.06 - t * 0.012, 2.6 - t * 0.5, key + 6.0));
  return d;
}` },

  smokePuff: { loop: false, seconds: 0.85, glsl: /* glsl */`
Drawn fx_smokePuff(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 10.0, key = floor(seed * 50.0) + 6.0;
  p.x *= seed < 0.5 ? 1.0 : -1.0; // the kick goes one way
  p *= 0.96;
  if (f < 0.99) {
    vec2 q = p + vec2(0.45, 0.40);
    drawInk(d, drawStar(q * vec2(q.x > 0.0 ? 0.8 : 1.4, 1.7), 9.0, 0.12, 0.62, 0.6, key));
    drawLay(d, drawDash(turn(q, -0.35), vec2(-0.12, 0), vec2(0.95, 0), 0.11, 0.25), PAPERY, 1.0, 0.03);
    return d;
  }
  float t = f - 1.0, grow = 1.12 * (1.0 - 0.45 * exp(-t * 0.9)) * (1.0 - 0.02 * t), run = 0.42 * (1.0 - exp(-t * 0.45));
  vec2 q = p + (vec2(noise(p * 6.0 + key + drawing), noise(p * 6.0 + key + drawing + 40.0)) - 0.5) * 0.05, head = vec2(-0.26 + run, -0.16 + run * 0.62);
  Cloud c = drawClear();
  drawRoll(c, q, head, 0.40 * grow, 0.0, 0.0);
  for (int i = 0; i < 6; i++) { // rolls that turn over the front, one of them large
    float k = float(i) + 20.0, pick_ = drawPick(k, key), a = 0.9 + (float(i) - 2.5) * 0.85 + pick_;
    drawRoll(c, q, head + drawAt(a, (i == 2 ? 0.30 : 0.36) * grow), (i == 2 ? 0.30 : 0.13 + 0.13 * pick_) * grow, 0.12 * grow * pick_, k);
  }
  for (int i = 1; i < 14; i++) { // a head, a neck of shrinking rolls that trails behind it, crumbs round the rim
    float k = float(i), pick_ = drawPick(k, key), tail = step(k, 5.0);
    float a = (k - 6.0) * 0.72 + pick_ * 0.6;
    vec2 at = tail > 0.5 ? mix(vec2(-0.66, -0.52), head, k / 5.6) + vec2(0, 0.10 * (pick_ - 0.3)) : head + drawAt(a, 0.40 * grow);
    drawRoll(c, q, at, (tail > 0.5 ? mix(0.10, 0.34, k / 5.0) * (0.7 + 0.5 * pick_) : mix(0.05, 0.20, pick_ * pick_)) * grow, 0.02, k);
  }
  c.edge = drawEaten(c.edge, p, normalize(vec2(-1.0, -0.4)), 0.075, clamp((t - 3.0) / 6.6, 0.0, 1.0), key);
  drawBillow(d, c, q, drawLit(c, q, head + vec2(0.06, -0.14), 0.70), PLUMY, VIOLETY, PAPERY, 0.055, key);
  if (t < 4.0) for (int i = 0; i < 4; i++) { // the kick itself
    float k = float(i);
    vec2 a = vec2(-0.92 + 0.10 * k + t * 0.07, -0.50 + (k - 1.0) * 0.14);
    drawInk(d, drawDash(p, a, a + vec2(0.34 - 0.07 * t, 0.10 + 0.02 * k), 0.022 - t * 0.004, 0.7));
  }
  if (t > 2.0 && d.cover < 0.5) drawInk(d, drawFlecks(p - head, 0.5, 6.0, 0.46, 0.66, 0.045 * (1.0 - t / 9.5), 1.0, key));
  return d;
}` },

  smokeColumn: { loop: true, seconds: 1.5, glsl: /* glsl */`
/** The path of the plume: straight and thin out of its hole, then blown over to one side. */
vec2 smokeColumn_path(float life, float key) { return vec2(-0.40 + 0.72 * pow(life, 1.7) + 0.07 * sin(life * 6.0 + key), mix(-0.86, 0.50, pow(life, 0.8))); }
Drawn fx_smokeColumn(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 11.0;
  vec2 q = p + (vec2(noise(p * 5.0 + key), noise(p * 5.0 + key + 40.0)) - 0.5) * 0.06;
  Cloud c = drawClear();
  for (int i = 0; i < 16; i++) {
    float k = float(i), life = fract(k / 16.0 + age), pick_ = drawPick(k, key), side = mod(k, 2.0) * 2.0 - 1.0;
    // Every fourth roll is a giant and carries the shape; the others are crumbs at its rim.
    float giant = step(mod(k, 4.0), 0.5), swell = pow(clamp(life * 1.25, 0.0, 1.0), 0.8) * (1.0 - smoothstep(0.86, 1.0, life));
    float r = mix(0.05, giant > 0.5 ? 0.38 : 0.10 + 0.13 * pick_, swell);
    drawRoll(c, q, smokeColumn_path(life, key) + drawAt(1.1 + side * 1.9, (1.0 - giant) * swell * 0.30), r * (1.0 - smoothstep(0.93, 1.0, life)), 0.02, k);
  }
  for (int i = 0; i < 8; i++) { float life = 0.66 * pow(float(i) / 7.0, 1.7); drawRoll(c, q, smokeColumn_path(life, key), 0.06 + life * 0.17, 0.02, 20.0); } // the stalk never breaks
  float up = clamp((p.y + 0.86) / 1.36, 0.0, 1.0);
  vec2 spine = smokeColumn_path(pow(up, 1.25), key);
  c.edge = drawEaten(c.edge, p, vec2(0.75, 0.66), 0.08, 0.30 * smoothstep(0.35, 1.0, up), key);
  drawBillow(d, c, q, drawLit(c, q, vec2(spine.x, p.y), 0.16 + 0.32 * up), PLUMY, VIOLETY, PAPERY, 0.05, key);
  // Curls roll with the smoke, and specks leave it on the lee side.
  if (d.cover > 0.5) for (int i = 0; i < 3; i++) {
    float life = fract(float(i) / 3.0 + age);
    if (life > 0.3 && life < 0.92) drawInk(d, drawCurl(q - smokeColumn_path(life, key) - vec2(0.04, -0.03), 0.05 + 0.17 * life, 2.6 - life, 5.6, 0.018 * sin(PI * clamp((life - 0.3) / 0.62, 0.0, 1.0)), -1.0));
  }
  for (int i = 0; i < 12; i++) {
    float k = float(i), life = fract(k * 0.618 + age), pick_ = drawPick(k, key + 6.0);
    drawInk(d, length(p - vec2(0.36 + 0.46 * life, 0.22 + 0.6 * pick_ * life + 0.2 * drawPick(k, key + 7.0))) - 0.036 * sin(PI * life) * (0.2 + pick_ * pick_));
  }
  return d;
}` },

  flame: { loop: true, seconds: 0.75, glsl: /* glsl */`
Drawn fx_flame(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 17.0, up = clamp(p.y + 0.80, 0.0, 1.8);
  // The whole fire leans and whips; one tongue is far taller than the rest.
  vec2 q = p - vec2(sin(p.y * 3.6 - age * 2.0 * PI + key) * 0.15 * up + 0.12 * up * up - 0.10, 0.0);
  float s = length((q + vec2(0, 0.62)) * vec2(0.72, 1.2)) - 0.26;
  for (int i = 0; i < 11; i++) {
    float k = float(i), life = fract(k * 0.3636 + age), side = mod(k, 2.0) * 2.0 - 1.0, loose = clamp((life - 0.54) / 0.46, 0.0, 1.0), luck = drawPick(k, key + 2.0);
    // A tongue climbs along the fire, lets go and shrinks to a drop.
    float foot = mix(-0.64, 0.62, pow(loose, 0.85)), tall = (i == 0 || i == 5 ? 1.0 : 0.42 + 0.40 * luck), high = (life < 0.54 ? mix(0.15, 1.30, life / 0.54) : mix(1.30, 0.08, pow(loose, 0.6))) * tall;
    float wide = mix(0.13, 0.21, life) * (1.0 - 0.88 * loose) * (0.55 + 0.75 * drawPick(k, key));
    vec2 a = vec2(side * mix(0.36, 0.05, life) * (0.3 + 0.8 * drawPick(k, key + 1.0)) + side * loose * 0.10, foot);
    s = drawMelt(s, drawTaper(q, a, vec2(a.x * 0.7 + side * 0.07, min(foot + high, 0.80)), wide), 0.05);
  }
  float cool = max(p.y + 0.5, 0.0), lick = drawBristle(q, PI * 0.5, key + drawing) * 0.08; // borders between the inks are brushed upward
  drawLay(d, drawScreen(p, 0.060, 0.62 - s * 3.8 - drawFrame(p) * 1.3), ORANGEY, 2.0, 0.0);
  drawLay(d, s, REDDISH, 0.5, 0.0);
  drawLay(d, s + 0.045 + 0.05 * cool + lick, ORANGEY, 1.0, 0.0);
  drawLay(d, s + 0.095 + 0.09 * cool + lick, YELLOWY, 2.0, 0.0);
  drawLay(d, s + 0.160 + 0.15 * cool + lick, PAPERY, 2.0, 0.0);
  // The pen only holds the fire at its foot and on its dark side.
  float press = 0.050 * smoothstep(-0.25, 0.35, q.x - p.y * 0.55) * (0.5 + noise(p * 4.0 + key));
  if (s < 0.0 && s > -press) drawInk(d, -1.0);
  for (int i = 0; i < 9; i++) { // embers
    float k = float(i), life = fract(k * 0.618 + age), luck = drawPick(k, key + 6.0);
    vec2 at = vec2((luck - 0.45) * 1.0 + 0.10 * sin(life * 8.0 + k) + 0.15 * life, mix(-0.2, 0.86, life));
    drawLay(d, length((p - at) * vec2(1.0, 0.7)) - 0.030 * sin(PI * life) * (0.25 + drawPick(k, key + 7.0)), YELLOWY, 2.0, 0.010);
  }
  return d;
}` },

  steam: { loop: true, seconds: 1.25, glsl: /* glsl */`
Drawn fx_steam(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 23.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i), life = fract(k * 0.6 + age), side = mod(k, 2.0) * 2.0 - 1.0;
    float head = mix(-0.75, 0.60, pow(life, 0.75)), tail = mix(-0.88, 0.50, pow(clamp((life - 0.42) / 0.58, 0.0, 1.0), 1.2));
    float thick = 0.056 * pow(sin(PI * clamp(life * 0.94 + 0.05, 0.0, 1.0)), 0.6) * (0.75 + 0.4 * drawPick(k, key));
    if (thick < 0.012) continue;
    float base = (k - 2.0) * 0.27, wave = 7.0, phase = k * 1.9 + key;
    float bend = mix(0.03, 0.10, clamp((p.y + 0.85) / 1.5, 0.0, 1.0));
    float x = base + sin(p.y * wave + phase) * bend, along = clamp((p.y - tail) / max(head - tail, 0.01), 0.0, 1.0);
    float s = max(abs(p.y - clamp(p.y, tail, head)), 0.0);
    s = length(vec2((p.x - x) * 0.84, s)) - thick * pow(along, 0.8);
    // The head rolls over into a hook that thins as it curls.
    float hook = thick * 2.3;
    vec2 q = p - vec2(base + sin(head * wave + phase) * mix(0.03, 0.10, clamp((head + 0.85) / 1.5, 0.0, 1.0)) + side * hook, head);
    float a = mod(atan(q.y, -side * q.x) + 2.0 * PI, 2.0 * PI);
    if (a < 4.5) s = min(s, abs(length(q) - hook * (1.0 - 0.09 * a)) - thick * (1.0 - a / 4.5));
    drawLay(d, s, PAPERY, p.x * side > x * side ? 1.0 : 0.5, 0.03);
  }
  return d;
}` },

  sparks: { loop: false, seconds: 0.65, glsl: /* glsl */`
vec2 sparks_at(float k, float t, float key) {
  // A narrow jet with a few strays, thrown to the upper right.
  float luck = drawPick(k, key), side = fract(k * 0.618 + drawPick(1.0, key)) - 0.5, stray = step(12.5, k);
  float a = 0.60 + (stray > 0.5 ? 2.6 * side + 1.2 : side * (0.7 + 2.0 * abs(side))), speed = stray > 0.5 ? 0.45 : 0.55 + 0.90 * luck * luck;
  return drawAt(a, (1.0 - exp(-t * 0.62)) * speed * 1.12) - vec2(0, 0.0105 * t * t);
}
Drawn fx_sparks(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 8.0, key = floor(seed * 50.0) + 29.0;
  vec2 from = vec2(-0.52, -0.40), q = p - from, o = turn(q, -0.60);
  if (f < 0.99) { // a white crack of contact
    drawInk(d, drawStar(q * vec2(1.0, 1.1), 11.0, 0.10, 0.40, 0.7, key));
    drawLay(d, min(drawDash(o, vec2(-0.26, 0), vec2(1.20, 0), 0.075, 0.2), drawDash(o, vec2(0, -0.30), vec2(0, 0.30), 0.05, 0.5)), PAPERY, 2.0, 0.036);
    return d;
  }
  // Light round the point of contact is a field of dots, longer along the jet.
  float glow = 0.95 * exp(-f * 0.34) - length((o - vec2(0.16, 0)) * vec2(0.8, 1.35)) * 1.05 + 0.12 * noise(p * 6.0 + key + drawing) - drawFrame(p);
  drawLay(d, drawScreen(p, 0.070, glow), f < 3.0 ? YELLOWY : ORANGEY, 2.0, 0.0);
  if (f < 3.0) drawLay(d, drawStar(o * vec2(o.x > 0.0 ? 0.62 : 1.3, 1.0), 9.0, 0.10, 0.46 - f * 0.06, 0.75, key + drawing), PAPERY, 2.0, 0.020);
  float long_ = f < 2.0 ? 1.0 : 2.3;
  for (int i = 0; i < 16; i++) {
    float k = float(i), luck = drawPick(k, key);
    if (f > 3.4 + 5.0 * drawPick(k, key + 3.0)) continue;
    vec2 now = sparks_at(k, f, key), was = sparks_at(k, max(f - long_, 0.0), key), way = now - was;
    if (max(abs(now.x + from.x), abs(now.y + from.y)) > 0.80) continue;
    float wide = (0.010 + 0.036 * luck * luck) * (1.0 - f / 9.5);
    // Only the large sparks are inked; the small ones are bare streaks of light.
    float s = drawDash(q, was - way * 0.25, now, wide, 0.86);
    drawLay(d, s, f < 4.0 ? PAPERY : YELLOWY, 2.0, luck > 0.55 ? 0.019 : 0.0);
    if (luck > 0.55) drawLay(d, max(s + wide * 0.45, dot(q - mix(was, now, 0.45), normalize(way + 1e-4))), ORANGEY, 1.0, 0.0);
    // The largest burst once more on their way.
    if (luck > 0.62 && f > 2.5) drawLay(d, drawStar(q - now, 6.0, 0.022, (0.15 + 0.09 * luck) * sin(PI * clamp((f - 2.0) / 5.6, 0.0, 1.0)), 0.6, k + drawing), PAPERY, 2.0, 0.014);
  }
  return d;
}` },

  dustRing: { loop: false, seconds: 0.75, glsl: /* glsl */`
Drawn fx_dustRing(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 9.0, key = floor(seed * 50.0) + 31.0;
  p.x *= seed < 0.5 ? 1.0 : -1.0; // most of the dust goes to one side
  p.y += 0.34;
  vec2 ground = p * vec2(1.0, 3.4);
  if (f < 0.99) { // the ground jumps
    drawInk(d, drawStar((ground - vec2(0.06, 0)) * vec2(ground.x > 0.06 ? 0.85 : 1.1, 1.0), 13.0, 0.26, 0.86, 0.7, key) * 0.5);
    drawLay(d, drawStar(ground, 9.0, 0.14, 0.50, 0.6, key + 1.0) * 0.5, PAPERY, 1.0, 0.0);
    return d;
  }
  float t = f - 1.0, spread = 0.72 - 0.42 * exp(-t * 0.75), grow = (0.72 + 0.30 * (1.0 - exp(-t))) * (1.0 - 0.02 * t);
  // Skid marks of the wave on the road: long strokes that only exist here and there.
  float l = length(ground);
  vec2 way = ground / max(l, 1e-4);
  float ink_ = abs(l - (0.40 + t * 0.05) - 0.10 * noise(way * 2.0 + key)) - 0.030 * smoothstep(0.45, 0.75, noise(way * 1.8 + key + 3.0)) * (1.0 - t / 7.0);
  if (t < 6.0 && ink_ < 0.0 && noise(way * 1.8 + key + 3.0) > 0.45) drawInk(d, ink_);
  vec2 q = p + (vec2(noise(p * 6.0 + key + drawing), noise(p * 6.0 + key + drawing + 40.0)) - 0.5) * 0.045;
  for (int half_ = 0; half_ < 2; half_++) { // the far side of the ring first
    Cloud c = drawClear();
    float near = float(half_);
    for (int i = 0; i < 14; i++) { // a low skirt of crumbs that grows toward the heavy side
      float k = float(i), luck = drawPick(k, key + near), around = PI * (k + 1.1 * luck) / 14.0 * (near > 0.5 ? -1.0 : 1.0), heavy = 0.5 + 0.5 * cos(around + 0.4);
      float r = (0.055 + 0.06 * heavy + 0.10 * luck * luck) * grow * (0.75 + 0.25 * near);
      drawRoll(c, q, vec2(cos(around) * spread * (0.88 + 0.14 * luck), sin(around) * spread * 0.31 + r * 0.5), r, 0.02, k);
    }
    if (half_ == 1) for (int i = 0; i < 9; i++) { // the heavy side stands up as one billow made of a few unequal rolls
      float k = float(i), luck = drawPick(k, key + 6.0), a_ = 1.1 + (k - 4.0) * 0.62;
      float r = i == 0 ? 0.24 : i < 3 ? 0.19 : 0.06 + 0.10 * luck;
      vec2 at = vec2(spread * 0.80, 0.10 + 0.020 * t) + (i == 0 ? vec2(0) : drawAt(a_, i < 3 ? 0.17 : 0.24) * vec2(1.0, 0.85));
      drawRoll(c, q, at, r * grow, i == 0 ? 0.0 : 0.09 * luck, k + 20.0);
    }
    c.edge = drawEaten(c.edge, p, vec2(-0.9, -0.2), 0.062, clamp((t - 1.6) / 6.2, 0.0, 1.0), key + near * 5.0);
    drawBillow(d, c, q, drawLit(c, q, vec2(q.x * 0.62 + 0.10, 0.05 + 0.10 * q.x), 0.32), VIOLETY, ORANGEY, PAPERY, half_ == 0 ? 0.032 : 0.046, key);
  }
  if (t > 0.5 && d.cover < 0.5) drawInk(d, drawFlecks(p - vec2(0.12, 0.0), 0.75, 2.6, 0.32, 0.82, 0.075 * (1.0 - t / 8.4), 2.6 * exp(-t * 0.3) + 0.4, key));
  return d;
}` },

  muzzleFlash: { loop: false, seconds: 0.5, glsl: /* glsl */`
Drawn fx_muzzleFlash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 6.0, key = floor(seed * 50.0) + 37.0;
  vec2 q = p + vec2(0.80, 0.0); // the mouth of the barrel
  if (f < 1.99) {
    float big = f < 0.99 ? 1.0 : 0.82, s = 9.0, core = 9.0, black = 9.0;
    for (int i = 0; i < 7; i++) { // one long tongue, the others stay short
      float k = float(i), luck = drawPick(k, key + floor(f)), a = (k - 3.0) * 0.40 + (luck - 0.5) * 0.3, reach = big * (i == 3 ? 1.62 : 0.52 + 0.58 * luck);
      s = min(s, drawDash(q, vec2(-0.02, 0), drawAt(a, reach), (i == 3 ? 0.19 : 0.12) * big, 0.30));
      core = min(core, drawDash(q, vec2(0.03, 0), drawAt(a, reach * 0.62), (i == 3 ? 0.10 : 0.06) * big, 0.35));
      black = min(black, drawDash(q, vec2(0.1, 0), drawAt(a + 0.18, min(reach * 1.12, 1.62)), 0.10 * big, 0.35));
    }
    if (f < 0.99) drawInk(d, black);
    float bloom = 0.72 - length((q - vec2(0.42, 0)) * vec2(0.72, 1.3)) * 1.05 - drawFrame(p);
    if (d.cover < 0.5) drawLay(d, drawScreen(p, 0.075, bloom), PINKY, 2.0, 0.0);
    drawLay(d, s, f < 0.99 ? YELLOWY : ORANGEY, 1.0, 0.030);
    if (s < 0.0 && drawScreen(p, 0.05, 0.30 - core * 4.0) < 0.0) drawLay(d, s, f < 0.99 ? PAPERY : YELLOWY, 2.0, 0.0);
    drawLay(d, core, PAPERY, 2.0, 0.0);
    return d;
  }
  // The flash tears off the barrel as one rolling cloud with a ring of pressure.
  float t = f - 2.0;
  vec2 bent = drawLumps(q, 0.05, key + t);
  Cloud c = drawClear();
  drawRoll(c, bent, vec2(0.62 + t * 0.07, 0.03 + t * 0.04), 0.31 - t * 0.015, 0.0, 0.0);
  for (int i = 1; i < 12; i++) {
    float k = float(i), luck = drawPick(k, key), along = k / 11.0;
    drawRoll(c, bent, vec2(0.10 + 0.98 * along + t * 0.05, (luck - 0.5) * 0.42 * sin(PI * along) + t * 0.04 * along), (0.05 + 0.21 * luck * sin(PI * along)) * (1.0 - t * 0.12), 0.10 * luck, k);
  }
  c.edge = drawEaten(c.edge, p, vec2(-1.0, 0), 0.065, clamp((t - 0.5) * 0.24, 0.0, 1.0), key);
  drawBillow(d, c, bent, drawLit(c, bent, vec2(0.62, 0.02), 0.42), t < 1.0 ? PINKY : PLUMY, t < 1.0 ? ORANGEY : VIOLETY, t < 1.0 ? YELLOWY : PAPERY, 0.042 - t * 0.005, key);
  if (d.cover < 0.5) drawInk(d, drawFlecks(q, 0.0, 1.5, 0.4, 1.55, 0.05 - t * 0.010, 4.0 - t, key + 2.0));
  return d;
}` },
};
