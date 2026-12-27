// Light, lightning, waves, portals and cuts, drawn live.
export const ENERGY_EFFECTS = {
  energyFlash: { loop: false, seconds: 0.65, glsl: /* glsl */`
Drawn fx_energyFlash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 8.0, key = floor(seed * 50.0) + 41.0, way = 0.30 + (seed - 0.5) * 0.5;
  vec2 q = turn(p, -way);
  if (f < 0.99) { // a line of light, nothing else
    drawInk(d, drawDash(q, vec2(-0.92, 0), vec2(0.92, 0), 0.055, 0.55));
    drawLay(d, drawDash(q, vec2(-0.80, 0), vec2(0.85, 0), 0.026, 0.55), PAPERY, 2.0, 0.0);
    return d;
  }
  float t = f - 1.0, l = length(q * vec2(0.86, 1.1));
  // The glare: dots of light, eaten hollow from the middle as it dies.
  float glare = (t < 1.0 ? 0.92 : 0.86 - t * 0.055) - l * (1.10 + 0.05 * t) - (t > 1.0 ? falling(0.0, 0.11 * t + 0.10, l) * t * 0.8 : 0.0) + 0.16 * (noise(p * 4.0 + key) - 0.5) - drawFrame(p);
  drawLay(d, drawScreen(p, 0.088, glare), t < 3.0 ? CYANIC : VIOLETY, 2.0, 0.0);
  // The second plate missed its place.
  if (d.cover < 0.5) drawLay(d, drawScreen(p + vec2(0.030, 0.012), 0.088, glare - 0.06), PINKY, 1.0, 0.0);
  if (t < 3.0) {
    float s = drawStar(q * vec2(1.0, 1.25), 11.0, 0.24 - t * 0.05, 0.70 - t * 0.10, 0.75, key + drawing);
    float beam = min(drawDash(q, vec2(-0.96, 0), vec2(0.96, 0), 0.085 - t * 0.02, 0.45), drawDash(q, vec2(0.0, -0.62 + t * 0.12), vec2(0.0, 0.70 - t * 0.12), 0.06 - t * 0.014, 0.5));
    float hollow = t < 2.0 ? 9.0 : drawStar(q, 9.0, 0.10, 0.30, 0.6, key + 9.0);
    if (t > 0.99 && t < 2.0) { drawInk(d, min(s - 0.10, beam - 0.05)); drawLay(d, s - 0.045, PINKY, 1.0, 0.0); }
    drawLay(d, max(s, -hollow), t < 2.0 ? CYANIC : PAPERY, 2.0, 0.040 - t * 0.006);
    drawLay(d, min(max(s + 0.075, -hollow), beam), PAPERY, 2.0, 0.0);
    if (t > 0.99 && t < 2.0) drawInk(d, drawStar(q, 7.0, 0.04, 0.22, 0.5, key + 4.0));
  } else { // what stays is black specks and a last sliver
    float left = 1.0 - (t - 3.0) / 4.4;
    drawLay(d, drawDash(q, vec2(-0.7 * left, 0), vec2(0.86, 0), 0.050 * left, 0.75), PAPERY, 2.0, 0.022 * left);
  }
  if (t > 1.0) drawInk(d, drawFlecks(q, 0.0, 6.0, 0.30 + 0.03 * t, 0.62 + 0.045 * t, 0.085 * (1.0 - t / 8.0), 0.6, key));
  return d;
}` },

  electricArc: { loop: true, seconds: 0.65, glsl: /* glsl */`
Drawn fx_electricArc(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + drawing * 3.0, beat = mod(drawing, 2.0);
  vec2 left = vec2(-0.76, -0.46), right = vec2(0.74, -0.30);
  // The main bolt climbs, tears and strikes anew below; a thin one follows it half a life later.
  float life = age, other = fract(age + 0.5);
  float s = drawBolt(p, left, right, 0.10 + 0.62 * pow(life, 0.8), 0.050 * (1.0 - 0.6 * smoothstep(0.75, 1.0, life)), 1.0, key);
  float thin = drawBolt(p, left, right, 0.02 + 0.55 * pow(other, 0.8), 0.024 * (1.0 - 0.7 * smoothstep(0.7, 1.0, other)), 0.0, key + 31.0);
  float ends = min(drawStar(p - left, 7.0, 0.05, 0.13 + 0.07 * beat, 0.5, key), drawStar(p - right, 7.0, 0.05, 0.20 - 0.07 * beat, 0.5, key + 1.0));
  drawElectric(d, p, min(min(s, thin), ends), 0.30, key);
  return d;
}` },

  dotSurge: { loop: true, seconds: 1.0, glsl: /* glsl */`
/** The sweep: up from the lower left, over, and away to the right. */
vec2 dotSurge_path(float u) { return vec2(0.10, -0.50) + drawAt(mix(3.45, 0.42, u), 0.70 + 0.08 * u) * vec2(1.02, 1.22); }
float dotSurge_width(float u) { return 0.36 * pow(sin(PI * clamp(u, 0.0, 1.0)), 0.75) * (0.62 + 0.5 * u); }
Drawn fx_dotSurge(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0);
  if (seed > 0.5) p.x = -p.x;
  // Black dots of every size ride along the sweep; the small ones run faster and keep to the rim.
  float s = 9.0;
  for (int layer = 0; layer < 4; layer++) for (int i = 0; i < 16; i++) {
    float k = float(i) + 16.0 * float(layer), luck = drawPick(k, key), small = float(layer) / 3.0;
    if (layer == 0 && i > 8) break;
    float u = fract((k + 0.7 * luck) * (layer == 0 ? 0.1111 : 0.618034) + age * (layer < 2 ? 1.0 : 2.0)), side = drawPick(k, key + 1.0) * 2.0 - 1.0;
    float v = layer == 0 ? side * 0.42 : sign(side) * mix(0.35, 1.02, pow(abs(side), 0.5)), wide = dotSurge_width(u);
    float r = (layer == 0 ? 0.075 + 0.135 * luck * luck : layer == 1 ? 0.035 + 0.055 * luck : layer == 2 ? 0.022 + 0.026 * luck : 0.008 + 0.018 * luck) * smoothstep(0.0, 0.30, wide);
    vec2 spine = dotSurge_path(u), along = normalize(dotSurge_path(u + 0.01) - spine);
    s = min(s, length(p - spine - vec2(-along.y, along.x) * v * wide) - r);
  }
  // The field they swim in glows; its border is brushed along the flow and frays at the tail.
  vec2 o = (p - vec2(0.10, -0.50)) / vec2(1.02, 1.22);
  float way = atan(o.y, o.x), u = (3.45 - (way < -1.2 ? way + 2.0 * PI : way)) / 3.03;
  vec2 spine = dotSurge_path(clamp(u, 0.0, 1.0));
  float comb = noise(vec2(length(o) * 34.0, u * 5.0 - age * 5.0 + key)) - 0.5; // bristles follow the curve
  comb *= sin(PI * age) * sin(PI * age) + 0.35;
  float field = length(p - spine) - dotSurge_width(u) * (0.86 + 0.30 * comb), halo = min(field, s - 0.03);
  if (max(abs(p.x), abs(p.y)) < 0.96) drawLay(d, drawScreen(p, 0.060, 0.62 - (halo - 0.03) * 5.0 - drawFrame(p)), PINKY, 2.0, 0.0);
  drawLay(d, halo - 0.030, PINKY, 2.0, 0.0);
  drawLay(d, halo + 0.005 + 0.02 * comb, ORANGEY, 2.0, 0.0);
  drawLay(d, halo + 0.045 + 0.10 * comb, YELLOWY, 2.0, 0.0);
  drawLay(d, max(halo + 0.09, 0.012 - s) + 0.16 * comb, PAPERY, 2.0, 0.0);
  drawInk(d, s);
  return d;
}` },

  shockwave: { loop: false, seconds: 0.75, glsl: /* glsl */`
/** The front of the wave as ink thrown outward: a heavy side, a thin side, spikes and beads of every length. */
float shockwave_ink(vec2 p, float r, float width, float way, float reach, float key) {
  float l = length(p), a = atan(p.y, p.x + 1e-5), heavy = pow(0.5 + 0.5 * cos(a - way), 1.6);
  vec2 round_ = p / max(l, 1e-4);
  float rough = noise(round_ * 5.0 + key) - 0.5, thick = width * (0.13 + 1.25 * heavy) * (0.35 + 1.7 * noise(round_ * 2.8 + key + 5.0));
  float s = abs(l - r * (1.0 + 0.09 * rough)) - thick;
  float slots = 27.0, n = a / (2.0 * PI) * slots + slots, home = floor(n);
  for (int i = -1; i <= 1; i++) {
    float slot = mod(home + float(i), slots), luck = drawPick(slot, key), turned = (slot + 0.15 + 0.7 * drawPick(slot, key + 1.0)) / slots * 2.0 * PI;
    float power = (0.30 + 0.9 * (0.5 + 0.5 * cos(turned - way))) * luck * luck * luck * 1.25, far = min(r + reach * power, 0.90);
    vec2 q = turn(p, -turned);
    s = min(s, drawTaper(q, vec2(r - 0.01, 0), vec2(far, 0), 0.012 + width * 0.95 * power));
    if (luck > 0.35) s = min(s, drawTaper(q, vec2(min(far + reach * 0.30 * luck, 0.93), 0), vec2(far - 0.05, 0), 0.008 + 0.050 * power)); // a bead that broke loose
  }
  return s;
}
Drawn fx_shockwave(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 9.0, key = floor(seed * 50.0) + 47.0, way = 0.6 + (seed - 0.5) * 2.0;
  if (f < 0.99) { // the page is punched in
    drawInk(d, drawRound(p, 0.30, 0.16, key));
    drawLay(d, drawStar(p + drawAt(way, 0.05), 11.0, 0.10, 0.30, 0.7, key), PAPERY, 2.0, 0.0);
    return d;
  }
  float t = f - 1.0, r = 0.70 - 0.38 * exp(-t * 0.95), width = 0.125 * exp(-t * 0.26), reach = 0.13 + 0.55 * exp(-t * 0.45), done = clamp((t - 2.4) / 5.0, 0.0, 1.0);
  vec2 q = p + drawAt(way, 0.07);
  // Air compressed behind the front: dots that thin out toward the middle.
  float l = length(q), push = 1.0 - (r - l) / 0.40 - (l > r ? 9.0 : 0.0);
  if (t < 5.0) drawLay(d, drawScreen(p, 0.068, push * (0.72 - t * 0.11) * (0.55 + 0.45 * cos(atan(q.y, q.x) - way))), CYANIC, 1.0, 0.0);
  float s = drawEaten(shockwave_ink(q, r, width, way, reach, key), p, -drawAt(way, 1.0), 0.06, done, key);
  if (t < 4.0) { // two colour plates that slipped: they show as a rim on either side
    float slip = 0.034 - t * 0.004;
    if (s > 0.0) drawLay(d, shockwave_ink(q + vec2(slip, -slip * 0.6), r, width, way, reach, key), PINKY, 2.0, 0.0);
    if (s > 0.0 && d.base != PINKY) drawLay(d, shockwave_ink(q - vec2(slip, -slip * 0.6), r, width, way, reach, key), CYANIC, 2.0, 0.0);
  }
  drawInk(d, s);
  // The wet crest catches light on the heavy side.
  float a = atan(q.y, q.x + 1e-5) - way, crest = cos(a);
  if (t < 5.0 && crest > 0.0 && s < -0.008) drawLay(d, abs(l - r - width * 0.35 * crest) - width * 0.30 * crest * crest * smoothstep(0.36, 0.62, noise(vec2(a * 9.0 + 30.0, l * 30.0) + key)), PAPERY, 2.0, 0.0);
  return d;
}` },

  portal: { loop: false, seconds: 2.6, glsl: /* glsl */`
Drawn fx_portal(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 53.0, f = age * 31.0;
  vec2 tilted = turn(p, 0.30);
  if (f < 0.99) { // a pinprick, and the page bends toward it
    float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 19.0 + 19.0, i = mod(floor(a), 19.0);
    vec2 ray = turn(p, -(i + 0.2 + 0.6 * drawPick(i, key)) / 19.0 * 2.0 * PI);
    drawInk(d, drawDash(ray, vec2(0.20 + 0.3 * drawPick(i, key + 1.0), 0), vec2(0.5 + 0.35 * drawPick(i, key + 2.0), 0), 0.020, 0.1));
    drawLay(d, drawGlint(tilted, 0.18, 0.05), PAPERY, 2.0, 0.03);
    return d;
  }
  if (f < 1.99) {
    drawInk(d, drawDash(tilted, vec2(0.03, -0.93), vec2(-0.03, 0.93), 0.16, 0.45));
    drawLay(d, drawDash(tilted, vec2(0.03, -0.80), vec2(-0.03, 0.80), 0.075, 0.45), PAPERY, 2.0, 0.0);
    return d;
  }
  // Rips open too far, snaps back, breathes, then swallows itself.
  float shut = clamp((f - 25.0) / 6.0, 0.0, 1.0), open = f < 3.0 ? 0.55 : f < 4.0 ? 1.10 : f < 5.0 ? 0.90 : 1.0 + 0.015 * sin(drawing * 1.9);
  open *= shut > 0.0 ? 1.10 - 1.02 * shut : 1.0;
  float slim = mix(f < 3.0 ? 0.45 : 0.80, 0.30, shut);
  vec2 q = tilted / vec2(slim, 1.0) / open;
  float l = length(q), a = atan(q.y, q.x + 1e-5), swirl = a + 1.5 * l - drawing * 0.42;
  vec2 round_ = drawAt(swirl, 1.0);
  // The rim is one brush load dragged round and round: arms of uneven weight that trail off outside.
  float arms = noise(round_ * 2.0 + key) * 0.6 + noise(round_ * 5.5 + key + 9.0) * 0.4, comb = noise(vec2(l * 30.0, 4.0) + round_ * 1.6 + key) - 0.5;
  float inner = 0.56 + 0.05 * (noise(round_ * 3.0 + key + 3.0) - 0.5), outer = inner + 0.07 + 0.34 * arms * arms * 1.5;
  float size = open * mix(slim, 1.0, 0.5);
  if (l > inner && l * open < 0.95 && max(abs(p.x), abs(p.y)) < 0.95) {
    float loose = drawScreen(p, 0.066, 0.80 - (l - outer) * 3.6 - drawFrame(p) * 1.4);
    drawLay(d, max(loose, 0.0 - (l - inner)), PINKY, 2.0, 0.0);
    if (d.cover < 0.5) drawLay(d, drawScreen(p + vec2(0.024, -0.012), 0.066, 0.74 - (l - outer) * 3.6 - drawFrame(p) * 1.4), CYANIC, 2.0, 0.0);
    float band = (l - inner) / max(outer - inner, 0.01) + comb * 0.75;
    if (l < outer + 0.02 * comb) {
      drawLay(d, -1.0, band < 0.20 ? PAPERY : band < 0.46 ? YELLOWY : band < 0.74 ? ORANGEY : PINKY, 2.0, 0.0);
      if (comb > 0.17 && band > 0.35) drawInk(d, -1.0); // dry gaps between bristles
    }
  } else if (l <= inner) {
    // Inside, another place: the far point lies off centre, so we look in at an angle.
    vec4 there = drawBeyond(q * vec2(1.0, 1.1) - vec2(0.13, 0.09), drawing, key);
    d.cover = 1.0; d.base = there.rgb; d.light = there.w; d.line = 0.0;
    float lip = inner - l - 0.085 * pow(0.5 + 0.5 * cos(a + 0.9), 1.5) - 0.02 - 0.05 * max(comb, 0.0); // the thickness of the page, dark on one side
    if (lip < 0.0) { d.base = INKED; d.light = 0.5; }
    float ring = abs(l - 0.36 - 0.03 * arms) - 0.030 * smoothstep(0.35, 0.65, arms);
    if (ring < 0.0) { d.base = CYANIC; d.light = 2.0; }
  }
  // Black matter circles it, a few large pieces among many small.
  for (int layer = 0; layer < 2; layer++) for (int i = 0; i < 13; i++) {
    float k = float(i) + 13.0 * float(layer), luck = drawPick(k, key + 2.0), at = k * 2.4 + drawing * (0.10 + 0.16 * drawPick(k, key + 3.0));
    float far = 0.60 + 0.30 * drawPick(k, key + 4.0);
    drawInk(d, length(q - drawAt(at, far)) * size - (0.010 + 0.085 * luck * luck * luck * luck) * min(open, 1.0) * (0.85 + 0.15 * sin(drawing + k)));
  }
  return d;
}` },

  crack: { loop: false, seconds: 1.6, glsl: /* glsl */`
/** Distance to the tear in sheet number n of the page; below 0 is the hole. The deeper the sheet, the smaller its hole. */
float crack_hole(vec2 q, float n, float wide, float reach, float key) {
  float open = clamp(1.0 - abs(q.y) / reach, 0.0, 1.0), past = max(abs(q.y) - reach, 0.0), inset = n * (0.062 + 0.09 * (drawJag(q.y * 7.0 + 11.0 + (q.x > 0.0 ? 20.0 : 0.0), key + n * 3.0) - 0.4)) * sqrt(open);
  float middle = (drawJag(q.y * 4.0 + 20.0, key) - 0.5) * 0.34;
  float left = open * wide * min(0.32 + 0.68 * drawJag(q.y * 5.0 + 31.0, key + 1.0), 0.60), right = open * wide * min(0.32 + 0.68 * drawJag(q.y * 4.0 + 47.0, key + 2.0), 0.60);
  float fibre = (noise(vec2(q.x * 9.0, q.y * 26.0) + n * 7.0) - 0.5) * 0.016;
  return max(q.x - middle - right + inset, middle - left + inset - q.x) * 0.74 + past + fibre * wide;
}
Drawn fx_crack(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 59.0, f = age * 19.0;
  p *= 1.08;
  float wide = f < 1.0 ? 0.03 : f < 2.0 ? 0.55 : f < 3.0 ? 1.14 : f < 4.0 ? 0.90 : f < 14.0 ? 1.0 : max(1.0 - (f - 13.0) * 0.19, 0.02), reach = f < 1.0 ? 0.62 : f < 2.0 ? 0.86 : 0.92 * (1.0 - 0.65 * clamp((f - 14.0) / 5.0, 0.0, 1.0));
  vec2 q = turn(p, 0.24);
  // Pen cracks run off into the page, a few long and forked, most short.
  float side = q.x > 0.0 ? 1.0 : -1.0;
  if (f < 16.0) for (int i = -4; i <= 4; i++) {
    float row = float(i), luck = drawPick(row, key + side * 3.0), y = (row + (luck - 0.5) * 0.8) / 5.0 * reach, far = (0.10 + 0.62 * luck * luck) * (f < 1.0 ? 0.4 : f < 4.0 ? 1.1 : 0.9);
    vec2 a = vec2((drawJag(y * 4.0 + 20.0, key) - 0.5) * 0.34 + side * wide * 0.16 * (1.0 - abs(y) / reach), y), b = a + vec2(side * far * 0.55, y * 0.25 + (luck - 0.5) * 0.10), c = b + vec2(side * far * 0.5, y * 0.2 - (luck - 0.4) * 0.18);
    if (max(abs(c.x), abs(c.y)) < 0.80) { drawInk(d, segment(q, a, b) - 0.014); drawInk(d, drawTaper(q, b, c, 0.016)); if (luck > 0.6) drawInk(d, drawTaper(q, b, b + vec2(side * 0.10, 0.12), 0.012)); }
  }
  float s = crack_hole(q, 0.0, wide, reach, key);
  drawLay(d, s, PAPERY, 1.0, 0.024);
  if (wide > 0.3) for (int n = 0; n < 3; n++) { // sheet under sheet: torn white lip, flat ink, and the shadow of the sheet above
    float k = float(n), hole = crack_hole(q, k, wide, reach, key);
    if (hole > 0.0) break;
    float lip = -0.010 - 0.034 * noise(vec2(q.y * 8.0, k * 9.0 + side)) * noise(vec2(q.y * 3.0, k * 5.0 + side));
    if (hole > lip) { d.base = PAPERY; d.light = 1.0; d.line = 0.0; continue; }
    if (n == 2) break;
    d.base = n == 0 ? PINKY : CYANIC; d.light = 2.0; d.line = 0.0;
    float shade = crack_hole(q + vec2(-0.030, 0.045), k, wide, reach, key); // light falls from the upper left
    if (shade > lip || drawHatch(q, 0.9, 0.030, 0.9 - (lip - shade) * 14.0, key) < 0.0 && shade > lip - 0.055) { d.base = INKED; d.line = 1.0; d.light = 0.5; }
  }
  float deep = crack_hole(q, 2.0, wide, reach, key);
  if (wide > 0.3 && deep < -0.030) {
    vec4 there = drawBeyond((p - vec2(0.04, 0.10)) * 1.4, drawing, key);
    d.base = there.rgb; d.light = there.w; d.line = 0.0;
    if (deep > -0.050) { d.base = INKED; d.light = 0.5; }
  }
  // Corners of the top sheet are bent outward and show their back.
  if (f > 1.0 && f < 17.0) for (int i = 0; i < 3; i++) {
    float k = float(i), to = k == 1.0 ? -1.0 : 1.0, luck = drawPick(k, key + 6.0), y = (k - 1.0 + (luck - 0.5) * 0.4) * 0.42 * reach, curl = min((f - 1.0) * 0.5, 1.0) * min(wide, 1.0) * (0.16 + 0.17 * luck);
    float along = clamp(q.y, y - 0.22, y + 0.22), open = clamp(1.0 - abs(along) / reach, 0.0, 1.0); // the fold follows the torn edge
    float x = (drawJag(along * 4.0 + 20.0, key) - 0.5) * 0.34 + to * open * wide * min(0.32 + 0.68 * drawJag(along * (to > 0.0 ? 4.0 : 5.0) + (to > 0.0 ? 47.0 : 31.0), key + (to > 0.0 ? 2.0 : 1.0)), 0.60);
    vec2 o = (q - vec2(x - to * 0.02, y)) * vec2(to, 1.0);
    float half_ = 0.09 + 0.10 * luck, flap = max(-o.x, dot(vec2(o.x, abs(o.y - o.x * (luck - 0.5) * 0.9)) - vec2(0, half_), normalize(vec2(half_, curl))));
    if (o.x > -0.02) { drawLay(d, flap, PAPERY, 1.0, 0.018); if (flap < 0.0 && (o.x < curl * 0.10 || drawHatch(q, 1.2, 0.022, 0.75 - o.x / curl, k) < 0.0)) drawInk(d, -1.0); }
  }
  if (f > 1.0 && f < 11.0) drawInk(d, drawFlecks(q, 0.0, 6.0, 0.35, 0.60 + 0.03 * f, 0.075 * (1.0 - f / 11.5), 1.6, key + 8.0));
  return d;
}` },

  slash: { loop: false, seconds: 0.6, glsl: /* glsl */`
Drawn fx_slash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 7.0, key = floor(seed * 50.0) + 61.0;
  vec2 q = turn(p, -0.66 - (seed - 0.5) * 0.4);
  q.y -= 0.24 * (1.0 - q.x * q.x * 1.2) - 0.10; // the stroke is bowed
  if (f < 0.99) { // only the cut
    drawInk(d, drawDash(q, vec2(-0.94, 0), vec2(0.94, 0), 0.050, 0.7));
    drawLay(d, drawDash(q, vec2(-0.80, 0), vec2(0.90, 0), 0.022, 0.7), PAPERY, 2.0, 0.0);
    return d;
  }
  // Then the paint follows: a loaded brush that comes in thin and dry and leaves its weight at the far end.
  float t = f - 1.0, gone = clamp((t - 1.0) / 5.0, 0.0, 1.0), full = t < 1.0 ? 1.0 : 0.92 - gone * 0.55;
  float x = clamp((q.x + 0.94) / 1.80, 0.0, 1.0), belly = 0.30 * full * pow(x, 0.75) * sqrt(max(1.0 - pow(x, 9.0), 0.0));
  float bristle_ = noise(vec2(q.x * 1.7 + key, q.y * 46.0 + key)) * 0.65 + noise(vec2(q.x * 4.0, q.y * 19.0 + key)) * 0.35;
  float across = q.y / max(belly, 0.004), dry = (1.0 - x) * 0.85 + gone * 1.25 + max(abs(across) - 0.55, 0.0) * 0.8 - 0.30;
  float edge = abs(q.y) - belly * (0.90 + 0.30 * (noise(vec2(q.x * 7.0, sign(q.y) * 5.0) + key) - 0.5));
  float s = max(edge, max(-0.94 - q.x, q.x - 0.88));
  bool bare = bristle_ < dry * 0.72;
  // Paint is thrown off the outside of the bend, two fat drops and a spray of small ones.
  vec2 thrown = turn(p, -0.66 - (seed - 0.5) * 0.4);
  float drops = 9.0;
  if (t > 0.99) for (int i = 0; i < 9; i++) {
    float k = float(i), luck = drawPick(k, key + 2.0), x_ = -0.42 + 0.145 * k + 0.16 * (drawPick(k, key + 4.0) - 0.5), a = 1.25 - 0.09 * k, r = (i == 6 || i == 3 ? 0.050 : 0.008 + 0.022 * luck) * (1.0 - t / 6.6);
    vec2 at = vec2(x_, 0.38 - 0.34 * x_ * x_) + drawAt(a, 0.02 + 0.40 * luck * luck * (1.0 - exp(-t * 0.8)));
    if (r > 0.004) drops = min(drops, drawTaper(thrown, at, at - drawAt(a - 0.5, r * (1.4 + 3.5 * exp(-t * 0.5))), r));
  }
  if (t < 1.0) drawInk(d, min(s - 0.045, drops - 0.03));
  if (t < 4.0) { vec2 under = vec2(0.030, -0.030); if (edge > 0.0 && abs(q.y + 0.045) - belly < 0.0 && x > 0.12 && noise(vec2(q.x * 2.0, (q.y + 0.045) * 40.0) + key) > dry * 0.8) drawInk(d, -1.0); }
  drawLay(d, drops, PINKY, 2.0, 0.018);
  if (s < 0.0 && !bare) {
    float tone = across + (bristle_ - 0.5) * 1.5;
    d.cover = 1.0; d.line = 0.0; d.light = 2.0;
    d.base = tone > 0.62 ? YELLOWY : tone > -0.38 ? PINKY : tone > -0.95 ? VIOLETY : INKED;
    if (t < 3.0 && abs(across - 0.34 - 0.2 * (bristle_ - 0.5)) < 0.12 * sin(PI * clamp((x - 0.35) / 0.6, 0.0, 1.0)) && x > 0.35) { d.base = PAPERY; d.light = 2.0; }
  }
  return d;
}` },

  swoosh: { loop: false, seconds: 0.6, glsl: /* glsl */`
Drawn fx_swoosh(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 7.0, key = floor(seed * 50.0) + 67.0;
  vec2 q = vec2(p.x, (p.y + 0.22) * 1.10), eye = q - vec2(-0.08, -0.10);
  // Travel along the arc: 0 at the lower left, 1 at the lower right, over the top. The two rims have different centres, so it swells.
  float turned = PI * 1.12 - atan(q.y, q.x), travel = (turned < -0.9 ? turned + 2.0 * PI : turned) / 3.7;
  float head = f < 1.0 ? 0.40 : f < 2.0 ? 0.90 : 1.0, tail = f < 2.0 ? 0.0 : f < 3.0 ? 0.20 : f < 4.0 ? 0.45 : f < 5.0 ? 0.64 : f < 6.0 ? 0.78 : 0.88;
  if (travel < -0.05 || travel > 1.02) return d;
  float t = clamp((travel - tail) / (head - tail), 0.0, 1.0), swell = pow(t, 0.8) * sqrt(max(1.0 - pow(t, 7.0), 0.0));
  float r = length(q), rim = 0.86 + 0.030 * (noise(q * 2.6 + key) - 0.5), thick = 0.66 * swell * (1.0 - f * 0.085), lane = (rim - r) / max(thick, 0.004); // 0 at the outer rim, 1 at the inner
  float comb = noise(vec2(r * 44.0 + key, travel * 3.0)) * 0.65 + noise(vec2(r * 18.0, travel * 7.0) + key) * 0.35;
  // The outer rim stays wet and whole; inward the brush runs dry and splits into hairs.
  bool wet = lane > 0.0 && lane < 1.0 && travel < head && travel > tail && comb > lane * 0.62 + (1.0 - t) * 0.40 + f * 0.035 - 0.24;
  if (f < 5.0 && !wet && drawScreen(p, 0.060, (1.0 - abs(lane - 0.75) * 1.4) * t * (0.60 - f * 0.08) * step(travel, head) - drawFrame(p)) < 0.0) drawLay(d, -1.0, YELLOWY, 2.0, 0.0);
  if (wet) {
    float tone = lane + (comb - 0.5) * 0.7;
    d.cover = 1.0; d.light = 2.0; d.line = 0.0;
    d.base = tone < 0.10 ? PAPERY : tone < 0.46 ? CYANIC : tone < 0.78 ? TEALY : INKED;
  }
  float lip = abs(r - rim - 0.012) - 0.044 * swell * (1.0 - f * 0.11) * smoothstep(0.25, 0.6, noise(vec2(travel * 7.0, key)));
  if (travel > tail && travel < head) drawInk(d, lip);
  if (f > 1.0) { // flung off along the tangent
    float at = PI * 1.12 - head * 3.7;
    drawInk(d, drawFlecks(q - drawAt(at, 0.74), at - PI * 0.5, 1.7, 0.02, 0.20, 0.050 * (1.0 - f / 8.0), 3.0, key));
  }
  return d;
}` },

  impactStar: { loop: false, seconds: 0.6, glsl: /* glsl */`
Drawn fx_impactStar(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 7.0, key = floor(seed * 50.0) + 71.0, way = 0.55 + (seed - 0.5) * 1.2;
  vec2 q = turn(p, -way) + vec2(0.12, 0);
  vec2 blown = q * vec2(q.x > 0.0 ? 0.80 : 1.25, 1.12);
  if (f < 0.99) { // the instant itself: black, with a slit of light
    drawInk(d, drawStar(blown, 9.0, 0.20, 0.84, 0.65, key));
    drawLay(d, min(drawDash(q, vec2(-0.55, 0), vec2(0.92, 0), 0.10, 0.35), drawDash(q, vec2(0.05, -0.48), vec2(-0.05, 0.48), 0.055, 0.5)), PAPERY, 2.0, 0.0);
    return d;
  }
  float t = f - 1.0, size = t < 1.0 ? 1.0 : 0.88 + 0.03 * t, hole = clamp((t - 1.8) * 0.32, 0.0, 1.0);
  for (int i = 0; i < 9; i++) { // a few hit lines, bundled, heavy ones ahead
    float k = float(i), luck = drawPick(k, key + 5.0), a = (k - 4.0) * 0.30 + (luck - 0.5) * 0.25 + (mod(k, 3.0) < 1.0 ? PI : 0.0);
    vec2 o = turn(q, -a);
    if (t < 4.0) drawInk(d, drawDash(o, vec2(0.70 + t * 0.05, 0), vec2(0.86 + 0.20 * luck * cos(a) , 0), 0.012 + 0.034 * luck, 0.75));
  }
  float s = drawStar(blown, 10.0, 0.34 * size, 0.88 * size, 0.62, key + 1.0), empty = drawStar(blown, 9.0, 0.62 * hole, 0.95 * hole, 0.5, key + 2.0);
  if (hole > 0.0) s = max(s, -empty);
  s = drawEaten(s, p, vec2(-cos(way), -sin(way)), 0.07, clamp((t - 2.4) / 4.4, 0.0, 1.0), key);
  drawInk(d, max(drawStar(turn(blown, 0.10) + vec2(0.02, 0.05), 10.0, 0.40 * size, 0.92 * size, 0.62, key + 1.0), hole > 0.0 ? -empty : -9.0) + hole * 0.05);
  drawLay(d, s, REDDISH, 2.0, 0.0);
  float hot = -s - length(q - vec2(0.08, 0)) * 0.10 + drawBristle(p, way, key) * 0.05;
  if (s < 0.0) {
    if (hot > 0.055 || drawScreen(p, 0.050, (hot + 0.01) * 14.0) < 0.0) drawLay(d, s, YELLOWY, 2.0, 0.0);
    if (t < 3.0 && drawStar(blown, 8.0, 0.17 - t * 0.02, 0.50 - t * 0.08, 0.6, key + 3.0) < 0.0) drawLay(d, s, PAPERY, 2.0, 0.0);
  }
  if (t > 0.99) drawInk(d, drawFlecks(q, 0.0, 6.0, 0.45, 0.80, 0.065 * (1.0 - t / 6.5), 2.0, key + 4.0));
  return d;
}` },

  sunburst: { loop: true, seconds: 1.0, glsl: /* glsl */`
Drawn fx_sunburst(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 73.0, way = 0.9;
  vec2 q = p + drawAt(way, 0.24); // the source sits low, so the long beams go up
  float r = length(q), turned = atan(q.y, q.x + 1e-5);
  // Two fans of beams turn against each other; widths and lengths all differ.
  for (int fan = 0; fan < 2; fan++) {
    float n = float(fan), lanes = fan == 0 ? 13.0 : 21.0, a = turned / (2.0 * PI) * lanes + lanes, i = mod(floor(a), lanes), luck = drawPick(i, key + n * 5.0);
    if (luck < 0.30) continue;
    float throb = 0.5 + 0.5 * sin(2.0 * PI * (age + drawPick(i, key + n)));
    float ahead = 0.5 + 0.5 * cos((i + 0.5) / lanes * 2.0 * PI - way), reach = mix(0.50, 1.12, ahead * (0.45 + 0.55 * luck)) * (0.90 + 0.10 * throb);
    float wide = (0.12 + 0.36 * luck * luck) * (fan == 0 ? 1.0 : 0.55), off = abs(fract(a) - 0.5 + 0.08 * sin(2.0 * PI * age + i)) - wide;
    float edge = max(off * 2.0 * PI * r / lanes, 0.20 - r), out_ = r - reach + 0.10 * (noise(vec2(a * 9.0, key)) - 0.5);
    if (max(abs(p.x), abs(p.y)) > 0.96) continue;
    // A beam does not end, it thins out into dots.
    if (edge < 0.0 && out_ < 0.0 && drawScreen(p, 0.055, -out_ * 2.6 - drawFrame(p) * 0.8) < 0.0) drawLay(d, -1.0, fan == 1 ? PAPERY : luck > 0.72 ? PINKY : YELLOWY, 2.0, 0.0);
    if (fan == 0 && edge > -0.016 && edge < 0.0 && off < 0.0 && out_ < -0.20 && fract(a) > 0.5) drawInk(d, -1.0); // ink on one flank only
  }
  float beat = 0.5 - 0.5 * cos(2.0 * PI * age);
  drawLay(d, drawStar(q, 17.0, 0.19, 0.30 + 0.05 * beat, 0.5, key + mod(drawing, 3.0)), INKED, 0.5, 0.0);
  drawLay(d, drawRound(q, 0.185 + 0.015 * beat, 0.07, key), YELLOWY, 2.0, 0.0);
  drawLay(d, drawRound(q - vec2(-0.02, 0.02), 0.135, 0.10, key + 1.0), PAPERY, 2.0, 0.0);
  return d;
}` },

  lightningStrike: { loop: false, seconds: 0.85, glsl: /* glsl */`
Drawn fx_lightningStrike(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 10.0, key = floor(seed * 50.0) + 211.0;
  p.x *= 1.08;
  vec2 cloud_ = vec2(-0.30 + 0.4 * (seed - 0.5), 0.93), hit = vec2(0.14, -0.70), ground = (p - hit) * vec2(1.0, 2.6);
  if (f < 1.99) { // a feeler comes down, thin and black
    vec2 tip = mix(cloud_, hit, f < 0.99 ? 0.45 : 0.85);
    drawInk(d, drawBolt(p, cloud_, tip, 0.10, 0.012, 1.0, key));
    return d;
  }
  float t = f - 2.0, again = t > 3.99 && t < 4.99 ? 1.0 : 0.0; // it strikes once, dims, and strikes again thinner
  float power = t < 1.0 ? 1.0 : t < 2.0 ? 0.80 : t < 4.0 ? 0.42 : again > 0.5 ? 0.62 : 0.26 * (1.0 - (t - 5.0) / 3.2);
  float bolt = drawBolt(p, cloud_, hit, 0.10, 0.085 * power, 1.0, key + (again > 0.5 ? 5.0 : 0.0));
  float blast = drawStar(ground - vec2(0.0, 0.05), 12.0, 0.13 * power, 0.56 * power, 0.7, key + drawing) * 0.6;
  if (t < 0.99) { drawInk(d, bolt - 0.085 * falling(0.55, 0.92, p.y)); drawInk(d, blast - 0.07); }
  if (t < 5.0) drawElectric(d, p, min(bolt, blast), 0.16 + 0.34 * power, key);
  else if (drawScreen(p, 0.05, 0.55 - (t - 5.0) * 0.14 - max(bolt, 0.0) * 9.0) < 0.0) drawLay(d, -1.0, VIOLETY, 1.0, 0.0); // the after-image breaks into dots
  if (t > 0.99) drawInk(d, drawFlecks(p - hit, PI * 0.5, 2.7, 0.10, 0.30 + 0.09 * t, 0.10 * (1.0 - t / 8.4), 3.0 * exp(-t * 0.35) + 0.5, key + 3.0));
  return d;
}` },

  glitchShards: { loop: true, seconds: 0.65, glsl: /* glsl */`
/** Slabs of a broken picture, below 0 inside: rows of unequal height, each cut to its own length and shoved sideways. */
float glitchShards_slab(vec2 p, float key) {
  float s = 9.0;
  for (int i = 0; i < 14; i++) {
    float k = float(i), luck = drawPick(k, key), big = step(k, 2.5), y = big > 0.5 ? (k - 1.0) * 0.36 + (luck - 0.5) * 0.2 : (drawPick(k, key + 1.0) - 0.5) * 1.55;
    float high = big > 0.5 ? 0.10 + 0.08 * luck : 0.008 + 0.050 * luck * luck, room = sqrt(max(1.0 - y * y * 1.5, 0.02));
    float wide = (big > 0.5 ? 0.34 + 0.18 * luck : 0.05 + 0.30 * drawPick(k, key + 2.0)) * room, x = (drawPick(k, key + 3.0) - 0.5) * 1.25 * room;
    vec2 q = p - vec2(clamp(x, wide - 0.80, 0.80 - wide), y);
    q.x -= q.y * 0.45; // all cut at one slant
    vec2 o = abs(q) - vec2(wide, high);
    s = min(s, max(o.x, o.y));
  }
  return s;
}
Drawn fx_glitchShards(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float beat = mod(drawing, 8.0), key = floor(seed * 50.0) + 223.0 + floor(beat * 0.5) * 3.0, jolt = mod(beat, 2.0);
  p = turn(p, 0.16) * 1.14;
  // Three plates of one picture. Each sits somewhere else, and where they meet the inks mix.
  float slip = 0.040 + 0.045 * jolt + 0.03 * drawPick(1.0, key);
  bool cyan_ = glitchShards_slab(p + vec2(slip, 0.012), key) < 0.0, pink_ = glitchShards_slab(p - vec2(slip, 0.0), key) < 0.0, yellow_ = glitchShards_slab(p - vec2(0.0, 0.030 + 0.02 * jolt), key) < 0.0;
  float body = glitchShards_slab(p, key);
  if (body < 0.0) { // the key plate holds a window onto somewhere else, screened and scanned
    float row = floor(p.y * 7.0 + 0.3 * drawPick(2.0, key));
    vec4 there = drawBeyond(vec2(p.x + (drawPick(row, key + 5.0) - 0.5) * 0.7, p.y) * 0.8 - vec2(0.12, 0.05), drawing, key);
    d.cover = 1.0; d.base = there.rgb; d.light = there.w; d.line = 0.0;
    if (drawPick(row, key + 6.0) > 0.55) { bool dot_ = drawScreen(p, 0.050, 0.25 + 0.5 * noise(p * 3.0 + key)) < 0.0; d.base = dot_ ? INKED : PAPERY; d.light = dot_ ? 0.5 : 2.0; }
    if (body > -0.012) { d.base = INKED; d.light = 0.5; }
    return d;
  }
  if (cyan_ && pink_) { drawInk(d, -1.0); return d; }
  if (cyan_ || pink_ || yellow_) drawLay(d, -1.0, cyan_ ? CYANIC : pink_ ? PINKY : YELLOWY, 2.0, 0.0);
  // Crumbs: single cells of the press sheet, in bursts.
  vec2 cell = floor(p * vec2(17.0, 34.0));
  float lone = hash(cell + key), cloud_ = noise(cell * vec2(0.22, 0.12) + key);
  if (d.cover < 0.5 && lone > 1.18 - 0.5 * cloud_ && max(abs(p.x), abs(p.y)) < 0.80) drawLay(d, -1.0, lone > 0.97 ? PAPERY : fract(lone * 37.0) < 0.4 ? INKED : fract(lone * 37.0) < 0.7 ? CYANIC : PINKY, 2.0, 0.0);
  return d;
}` },

  vortex: { loop: true, seconds: 0.85, glsl: /* glsl */`
Drawn fx_vortex(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = floor(seed * 50.0) + 227.0, spin = seed < 0.5 ? 1.0 : -1.0;
  vec2 q = turn(p, 0.35) * vec2(1.0, 1.28); // seen from the side
  q -= vec2(0.12, 0.05) * falling(0.0, 0.9, length(q)); // the eye is off centre
  float l = length(q), turned = atan(q.y, q.x + 1e-5) * spin / (2.0 * PI);
  if (l > 0.97 || max(abs(p.x), abs(p.y)) > 0.96) return d;
  float depth = log(max(l, 0.02));
  // Three sheets of strokes that wind into the eye: broad brushed ribbons, then heavy pen, then hairs.
  for (int sheet = 0; sheet < 3; sheet++) {
    float n = float(sheet), lanes = sheet == 0 ? 11.0 : sheet == 1 ? 13.0 : 37.0;
    float a = (turned + depth * (0.30 + 0.05 * n)) * lanes + lanes * 2.0, lane = mod(floor(a), lanes), luck = drawPick(lane, key + n * 9.0);
    if (luck < (sheet == 0 ? 0.0 : 0.35)) continue;
    float run = fract(drawPick(lane, key + n * 9.0 + 1.0) + age * (sheet == 0 ? 1.0 : 2.0)); // every stroke is sucked inward, then comes again
    float head = mix(sheet == 0 ? 0.0 : 0.2, -2.9, run), tail = head + (sheet == 0 ? 2.4 : 0.75 + 1.2 * luck), along = clamp((depth - head) / (tail - head), 0.0, 1.0);
    if (depth < head || depth > tail) continue;
    float wide = (sheet == 0 ? 0.47 : 0.36) * pow(sin(PI * pow(along, 0.55)), 0.7) * falling(-0.55, -0.03, depth), off = abs(fract(a) - 0.5 + (drawPick(lane, key + n) - 0.5) * 0.12);
    float hair = noise(vec2(a * (sheet == 0 ? 7.0 : 3.0), depth * 1.6 + run * 3.0) + key) - 0.5;
    if (off + hair * 0.22 > wide) continue;
    if (sheet == 0) {
      float across = fract(a) + hair * 0.5;
      drawLay(d, -1.0, luck < 0.45 ? CYANIC : luck < 0.70 ? VIOLETY : PAPERY, 2.0, 0.0);
      if (across > 0.72) drawLay(d, -1.0, luck < 0.45 ? TEALY : luck < 0.70 ? PLUMY : CYANIC, 2.0, 0.0);
    } else drawInk(d, -1.0);
  }
  // The eye swallows everything, with a torn edge.
  float eye = drawStar(q, 13.0, 0.10, 0.19, 0.5, key + mod(drawing, 5.0));
  drawInk(d, eye);
  drawLay(d, length(q - vec2(0.012, -0.008)) - 0.050 - 0.012 * mod(drawing, 2.0), PAPERY, 2.0, 0.0);
  for (int i = 0; i < 12; i++) { // scraps of the page on their way in
    float k = float(i), life = fract(k * 0.618 + age), far = mix(0.90, 0.10, life * life), luck = drawPick(k, key + 4.0);
    float size = (0.02 + 0.055 * luck * luck) * sin(PI * pow(life, 0.6));
    if (size < 0.006) continue;
    vec2 at = drawAt((k * 2.4 + 5.0 * life * life) * spin, far);
    drawLay(d, drawPolygon(turn(q - at, k + life * 7.0), 3.0 + mod(k, 2.0), size, k), luck > 0.6 ? YELLOWY : PINKY, 1.0, 0.014);
  }
  return d;
}` },

  energyBeam: { loop: false, seconds: 1.1, glsl: /* glsl */`
Drawn fx_energyBeam(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 13.0, key = floor(seed * 50.0) + 229.0;
  vec2 from = vec2(-0.68, 0.0), q = p - from;
  if (f < 2.99) { // light is drawn in to one point, which swells
    float pull = f / 3.0;
    for (int i = 0; i < 14; i++) {
      float k = float(i), luck = drawPick(k, key), a = k * 2.4 + pull * 0.8, r = mix(0.75, 0.10, fract(luck + pull * 0.8));
      vec2 at = drawAt(a, r) * vec2(1.3, 0.85), next = drawAt(a - 0.25, r + 0.10 + 0.12 * luck) * vec2(1.3, 0.85);
      if (from.x + min(at.x, next.x) > -0.95) drawInk(d, drawDash(q, at, next, 0.010 + 0.020 * luck, 0.3));
    }
    float r = 0.06 + 0.10 * pull;
    drawLay(d, drawScreen(p, 0.055, 0.25 + 0.45 * pull - length(q) * 1.6 - drawFrame(p)), CYANIC, 2.0, 0.0);
    drawLay(d, drawStar(q, 9.0, r * 0.7, r * 1.7, 0.5, key + drawing), PAPERY, 2.0, 0.030);
    return d;
  }
  float t = f - 3.0, power = t < 1.0 ? 1.25 : t < 6.0 ? 0.95 + 0.10 * mod(drawing, 2.0) : max(1.0 - (t - 5.0) / 5.0, 0.0), reach = t < 1.0 ? 1.12 : 1.50, x = q.x / reach;
  // The beam swells along its way and breathes; its border is combed by speed.
  float comb = noise(vec2(q.x * 1.6 - drawing * 1.7, p.y * 38.0) + key) - 0.5, wave = noise(vec2(q.x * 3.2 - drawing * 2.3, sign(p.y) * 4.0) + key) - 0.5;
  float half_ = 0.24 * power * pow(clamp(x * 3.2, 0.0, 1.0), 0.45) * (1.0 + 0.55 * wave) + 0.09 * power * x * x;
  float s = abs(p.y) - half_ + comb * 0.09 * power, end = q.x - reach - comb * 0.25;
  s = max(max(s, end), -q.x);
  float glow = 0.75 * power - max(max(abs(p.y) - half_, q.x - reach), -q.x) * 3.4 - drawFrame(p) * 1.2;
  drawLay(d, drawScreen(p, 0.064, glow * 0.8), VIOLETY, 2.0, 0.0);
  if (d.cover < 0.5) drawLay(d, drawScreen(p + vec2(0.022, 0.014), 0.064, glow * 0.66), PINKY, 2.0, 0.0);
  if (power > 0.12) {
    drawLay(d, s, INKED, 0.5, 0.0);
    drawLay(d, s + 0.030 * power, CYANIC, 2.0, 0.0);
    drawLay(d, s + (0.085 + 0.16 * comb) * power, PAPERY, 2.0, 0.0);
    // Black beads ride the flanks and grow toward the end.
    float beads = 9.0;
    for (int layer = 0; layer < 2; layer++) for (int i = 0; i < 14; i++) {
      float k = float(i) + 14.0 * float(layer), luck = drawPick(k, key + 1.0), life = fract(luck * 7.0 + drawing * (0.13 + 0.10 * drawPick(k, key + 2.0))), side = mod(k, 2.0) * 2.0 - 1.0;
      beads = min(beads, length(p - from - vec2(life * 1.56, side * power * (0.15 + 0.13 * drawPick(k, key + 3.0) + 0.08 * life))) - (0.008 + 0.075 * luck * luck * luck) * sin(PI * life) * min(power * 1.4, 1.0));
    }
    drawInk(d, beads);
    float mouth = drawStar(q, 11.0, 0.13 * min(power, 1.0), 0.24 * min(power, 1.0), 0.5, key + drawing); // where it leaves
    drawLay(d, mouth, PAPERY, 2.0, 0.030);
  }
  if (t > 5.0) drawInk(d, drawFlecks(p - vec2(-0.1, 0.0), 0.0, 6.0, 0.10, 0.85, 0.055 * (1.0 - (t - 5.0) / 5.4), 2.0, key + 6.0));
  return d;
}` },
};
