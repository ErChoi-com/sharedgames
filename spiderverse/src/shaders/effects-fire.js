// Fire, smoke and dust, drawn live.
export const FIRE_EFFECTS = {
  explosion: { loop: false, seconds: 1.1, glsl: /* glsl */`
Drawn fx_explosion(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 13.0, key = seed * 50.0;
  if (f < 0.99) { // the held breath
    vec2 q = turn(p, 0.25);
    drawLay(d, min(drawGlint(q, 0.62, 0.07), length(q) - 0.12), YELLOWY, 1.0, 0.045);
    drawLay(d, min(drawGlint(q, 0.36, 0.035), length(q) - 0.065), PAPERY, 2.0, 0.0);
    return d;
  }
  if (f < 1.99) { // negative drawing
    drawInk(d, drawStar(p, 15.0, 0.52, 0.95, 0.4, key));
    drawLay(d, drawStar(p, 13.0, 0.36, 0.80, 0.45, key + 1.0), PAPERY, 2.0, 0.0);
    drawInk(d, drawStar(p, 9.0, 0.14, 0.46, 0.4, key + 2.0));
    return d;
  }
  if (f < 2.99) {
    drawLay(d, drawStar(p, 16.0, 0.60, 0.86, 0.35, key + 3.0), PINKY, 0.5, 0.045);
    drawLay(d, drawStar(p, 14.0, 0.48, 0.74, 0.4, key + 4.0), YELLOWY, 1.0, 0.0);
    drawLay(d, drawStar(p, 11.0, 0.30, 0.52, 0.4, key + 5.0), PAPERY, 2.0, 0.0);
    return d;
  }
  float t = f - 3.0, spread = 0.40 + 0.33 * (1.0 - exp(-t * 0.55)), size = 0.31 * pow(max(1.0 - t / 10.0, 0.0), 0.8);
  if (t < 5.0) { // debris streaks run ahead of the fire
    float a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 13.0 + 13.0, i = mod(floor(a), 13.0);
    vec2 q = turn(p, -(i + 0.25 + 0.5 * drawPick(i, key)) / 13.0 * 2.0 * PI);
    float from = min(0.55 + t * 0.12, 0.88), to = min(from + 0.42 / (1.0 + t), 0.95);
    if (drawPick(i, key + 4.0) > 0.12 * t) drawInk(d, drawDash(q, vec2(from, 0), vec2(to, 0), 0.055 / (1.0 + t * 0.35), 0.35));
  }
  if (t > 1.5 && t < 7.5) drawLay(d, drawRing(p, 0.78 + t * 0.014, 0.05 - t * 0.005, 9.0, 0.1 + t * 0.09, key), PAPERY, 1.0, 0.018);
  vec4 heap = EMPTY_HEAP;
  vec2 q = drawLumps(p, 0.09, key + floor(t * 0.5));
  for (int i = 0; i < 16; i++) { // big lobes outside, small ones tucked in between
    float k = float(i), small = step(9.5, k), a = (small > 0.5 ? (k + 0.8 * drawPick(k, key)) / 6.0 : (k + 0.7 * drawPick(k, key)) / 10.0) * 2.0 * PI;
    if (t > 4.0 && drawPick(k, key + 9.0) < (t - 4.0) * 0.12) continue;
    drawPuff(heap, q, drawAt(a, spread * (0.72 + 0.32 * drawPick(k, key + 1.0) - 0.22 * small)) + vec2(0, t * 0.008), size * (0.58 + 0.5 * drawPick(k, key + 2.0)) * (1.0 - 0.25 * small),
      clamp((t - 1.6) * (0.13 + 0.12 * drawPick(k, key + 3.0)), 0.0, 0.94), a + PI + drawPick(k, key + 5.0) - 0.5, k);
  }
  if (t < 0.99) drawPuff(heap, q, vec2(0), 0.42, 0.0, 0.0, 20.0);
  drawHeap(d, heap, p, t < 5.0 ? PINKY : VIOLETY, t < 5.0 ? YELLOWY : ORANGEY, 0.045 * (1.0 - t * 0.065));
  if (t < 0.99) drawLay(d, drawStar(p + vec2(0.03, -0.04), 10.0, 0.22, 0.42, 0.4, key + 6.0), PAPERY, 2.0, 0.0);
  return d;
}` },

  pop: { loop: false, seconds: 0.5, glsl: /* glsl */`
Drawn fx_pop(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 6.0, key = seed * 50.0 + 3.0;
  if (f < 0.99) {
    drawLay(d, drawStar(p, 9.0, 0.32, 0.66, 0.3, key), YELLOWY, 1.0, 0.055);
    drawLay(d, drawStar(p, 8.0, 0.17, 0.38, 0.3, key + 1.0), PAPERY, 2.0, 0.0);
    return d;
  }
  if (f < 1.99) {
    drawLay(d, drawStar(turn(p, 0.3), 11.0, 0.52, 0.84, 0.3, key + 2.0), PINKY, 0.5, 0.05);
    drawLay(d, drawStar(turn(p, 0.3), 11.0, 0.40, 0.68, 0.3, key + 2.0), YELLOWY, 1.0, 0.0);
    drawInk(d, drawStar(p, 7.0, 0.13, 0.36, 0.3, key + 3.0));
    return d;
  }
  float t = f - 2.0, a = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 10.0 + 10.0, i = mod(floor(a), 10.0);
  vec2 q = turn(p, -(i + 0.35 + 0.3 * drawPick(i, key)) / 10.0 * 2.0 * PI);
  float from = 0.88 - 0.42 * exp(-t * 0.9), reach = 0.38 * exp(-t * 0.8) * (0.7 + 0.4 * drawPick(i, key + 1.0)), pen = 0.034 - t * 0.005;
  if (t < 0.99) drawLay(d, drawRing(p, 0.32, 0.055, 6.0, 0.3, key), YELLOWY, 1.0, 0.03);
  drawLay(d, drawDash(q, vec2(from, 0), vec2(min(from + reach, 0.94), 0), 0.075 - t * 0.016, 0.6), t < 1.0 ? YELLOWY : PINKY, t < 1.0 ? 1.0 : 0.5, pen);
  if (t < 3.0) drawLay(d, length(turn(q, 0.2) - vec2(from * 0.86, 0)) - (0.05 - t * 0.014) * (0.6 + 0.6 * drawPick(i, key + 2.0)), PAPERY, 1.0, pen);
  return d;
}` },

  smokePuff: { loop: false, seconds: 0.85, glsl: /* glsl */`
Drawn fx_smokePuff(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 10.0, key = seed * 50.0 + 6.0;
  p.y += 0.16;
  if (f < 0.99) {
    drawLay(d, drawStar(p * vec2(1.0, 1.25), 11.0, 0.30, 0.68, 0.4, key), PAPERY, 1.0, 0.05);
    drawInk(d, drawStar(p * vec2(1.0, 1.25), 8.0, 0.1, 0.26, 0.4, key + 1.0));
    return d;
  }
  float t = f - 1.0, spread = 0.60 - 0.42 * exp(-t * 0.6), size = 0.31 * pow(max(1.0 - t / 9.3, 0.0), 0.7);
  if (t < 3.0) {
    float a = atan(p.y * 1.2, p.x + 1e-5) / (2.0 * PI) * 8.0 + 8.0, i = mod(floor(a), 8.0);
    vec2 q = turn(p * vec2(1, 1.2), -(i + 0.5) / 8.0 * 2.0 * PI);
    drawInk(d, drawDash(q, vec2(0.60 + t * 0.08, 0), vec2(0.78 + t * 0.05, 0), 0.03 - t * 0.007, 0.4));
  }
  vec4 heap = EMPTY_HEAP;
  vec2 q = drawLumps(p, 0.09, key + floor(t * 0.5)) - vec2(0, t * 0.052);
  for (int i = 0; i < 10; i++) {
    float k = float(i), a = (k + 0.5 * drawPick(k, key)) / 10.0 * 2.0 * PI;
    if (t > 4.0 && drawPick(k, key + 9.0) < (t - 4.0) * 0.15) continue;
    drawPuff(heap, q, drawAt(a, spread * (0.75 + 0.3 * drawPick(k, key + 1.0))) * vec2(1.0, 0.75), size * (0.7 + 0.42 * drawPick(k, key + 2.0)),
      clamp((t - 2.3) * (0.12 + 0.14 * drawPick(k, key + 3.0)), 0.0, 0.95), a + PI + 1.4 * drawPick(k, key + 5.0) - 0.9, k);
  }
  if (t < 1.99) drawPuff(heap, q, vec2(0), 0.36, 0.0, 0.0, 20.0);
  drawHeap(d, heap, p, VIOLETY, PAPERY, 0.045 * (1.0 - t * 0.065));
  return d;
}` },

  smokeColumn: { loop: true, seconds: 1.5, glsl: /* glsl */`
Drawn fx_smokeColumn(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 11.0;
  p *= 1.09; // room for the widest sway
  vec4 heap = EMPTY_HEAP;
  vec2 q = drawLumps(p, 0.07, key);
  for (int i = 0; i < 16; i++) {
    float k = float(i), life = fract(k / 16.0 + age), side = mod(k, 2.0) * 2.0 - 1.0;
    float r = mix(0.10, 0.28, sin(min(life / 0.7, 1.0) * PI * 0.5)) * (0.45 + 0.68 * drawPick(k, key)) * (1.0 - 0.8 * smoothstep(0.7, 1.0, life));
    vec2 middle = vec2(sin(life * 6.5 + key) * mix(0.05, 0.24, life) + side * mix(0.05, 0.25, sqrt(life)) * (0.4 + 0.8 * drawPick(k, key + 1.0)), mix(-0.82, 0.66, pow(life, 0.85)));
    // Old puffs come apart from the lee side.
    drawPuff(heap, q, middle, r, clamp((life - 0.62) * 2.5, 0.0, 0.96), PI * 0.5 - side * 1.1, k);
  }
  drawHeap(d, heap, p, VIOLETY, PAPERY, 0.042);
  return d;
}` },

  flame: { loop: true, seconds: 0.75, glsl: /* glsl */`
Drawn fx_flame(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 17.0, up = p.y + 0.72;
  vec2 q = p - vec2(sin(p.y * 4.2 - age * 2.0 * PI + key) * 0.11 * clamp(up, 0.0, 1.5), 0.0);
  float s = length((q + vec2(0, 0.62)) * vec2(0.8, 1.25)) - 0.27;
  for (int i = 0; i < 9; i++) {
    float k = float(i), life = fract(k * 0.382 + age), side = mod(k, 2.0) * 2.0 - 1.0, loose = clamp((life - 0.52) / 0.48, 0.0, 1.0);
    // A tongue climbs along the fire, lets go and shrinks to a drop.
    float foot = mix(-0.62, 0.62, pow(loose, 0.85)), high = life < 0.52 ? mix(0.15, 1.15, life / 0.52) : mix(1.15, 0.1, pow(loose, 0.6));
    float wide = mix(0.17, 0.21, life) * (1.0 - 0.85 * loose) * (0.75 + 0.35 * drawPick(k, key));
    vec2 a = vec2(side * mix(0.32, 0.05, life) * (0.4 + 0.7 * drawPick(k, key + 1.0)) + side * loose * 0.06, foot);
    s = min(s, drawTaper(q, a, vec2(a.x * 0.8 + side * 0.05, min(foot + high * (0.75 + 0.25 * drawPick(k, key + 2.0)), 0.86)), wide));
  }
  drawLay(d, s, REDDISH, 0.5, drawPen(p, 0.042));
  drawLay(d, s + 0.055 + 0.03 * max(p.y + 0.4, 0.0), ORANGEY, 1.0, 0.0);
  drawLay(d, s + 0.105 + 0.05 * max(p.y + 0.5, 0.0), YELLOWY, 1.0, 0.0);
  drawLay(d, s + 0.17 + 0.1 * max(p.y + 0.6, 0.0), PAPERY, 2.0, 0.0);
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
  float a = k < 10.0 ? 0.62 + ((k + drawPick(k, key)) / 10.0 - 0.5) * 2.7 : 0.62 + PI + ((k - 10.0 + drawPick(k, key)) / 4.0 - 0.5) * 2.4;
  float speed = k < 10.0 ? 0.45 + 0.50 * drawPick(k, key + 1.0) : 0.22 + 0.2 * drawPick(k, key + 1.0);
  return drawAt(a, (1.0 - exp(-t * 0.6)) * speed * 1.05) - vec2(0, 0.009 * t * t);
}
Drawn fx_sparks(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 8.0, key = seed * 50.0 + 29.0;
  p += vec2(0.28, 0.22);
  if (f < 0.99) {
    drawLay(d, drawStar(turn(p, -0.62) - vec2(0.05, 0), 12.0, 0.17, 0.58, 0.6, key), PAPERY, 2.0, 0.045);
    drawLay(d, drawStar(p, 8.0, 0.08, 0.26, 0.4, key + 1.0), YELLOWY, 1.0, 0.0);
    return d;
  }
  float long_ = f < 2.0 ? 0.95 : f < 5.0 ? 1.9 : 1.6, pen = 0.034 - f * 0.0025;
  for (int i = 0; i < 14; i++) {
    float k = float(i);
    if (f > 4.0 + 4.6 * drawPick(k, key + 3.0)) continue;
    vec2 now = sparks_at(k, f, key), was = sparks_at(k, f - long_, key);
    vec2 place = abs(now - vec2(0.28, 0.22));
    if (max(place.x, place.y) > 0.80) continue; // out of the frame
    drawLay(d, drawDash(p, was, now, (0.03 + 0.035 * drawPick(k, key + 4.0)) * (1.0 - f / 10.0), 0.75), f < 3.0 ? YELLOWY : ORANGEY, 2.0, pen);
    // Every third spark bursts again on its way.
    if (f > 3.0 && mod(k, 3.0) < 0.5) drawLay(d, drawGlint(turn(p - now, f * 0.5), 0.17 * sin(clamp((f - 2.0) / 6.0, 0.0, 1.0) * PI) + 0.02, 0.028), PAPERY, 2.0, pen * 0.7);
  }
  if (f < 1.99) {
    drawLay(d, drawStar(p, 9.0, 0.15, 0.40, 0.5, key + 2.0), YELLOWY, 2.0, 0.04);
    drawInk(d, drawStar(p, 6.0, 0.05, 0.17, 0.3, key + 3.0));
  } else if (f < 2.99) drawLay(d, drawRing(p, 0.22, 0.04, 5.0, 0.35, key), PINKY, 1.0, 0.028);
  return d;
}` },

  dustRing: { loop: false, seconds: 0.75, glsl: /* glsl */`
Drawn fx_dustRing(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 9.0, key = seed * 50.0 + 31.0;
  p.y += 0.3;
  vec2 ground = p * vec2(1.0, 3.2);
  if (f < 0.99) {
    drawLay(d, drawStar(ground, 14.0, 0.34, 0.84, 0.4, key) * 0.5, PAPERY, 1.0, 0.026);
    drawInk(d, drawStar(ground, 9.0, 0.10, 0.34, 0.4, key + 1.0));
    return d;
  }
  float t = f - 1.0, spread = 0.80 - 0.42 * exp(-t * 0.65), size = 0.20 * pow(max(1.0 - t / 8.4, 0.0), 0.75), hop = 0.06 + 0.24 * (1.0 - exp(-t * 0.4));
  if (t < 4.0) drawInk(d, drawRing(ground + vec2(0, 0.1), 0.46 + t * 0.08, 0.055 - t * 0.01, 7.0, 0.35 + t * 0.12, key) );
  vec4 far = EMPTY_HEAP, close = EMPTY_HEAP;
  vec2 q = drawLumps(p, 0.05, key + floor(t * 0.5));
  for (int i = 0; i < 16; i++) {
    float k = float(i), a = (k + 0.6 * drawPick(k, key)) / 16.0 * 2.0 * PI, depth = sin(a);
    if (t > 3.0 && drawPick(k, key + 9.0) < (t - 3.0) * 0.14) continue;
    vec2 middle = drawAt(a, spread * (0.88 + 0.14 * drawPick(k, key + 1.0))) * vec2(1.0, 0.3) + vec2(0, hop * drawPick(k, key + 2.0));
    float r = size * (0.95 - 0.28 * depth) * (0.65 + 0.5 * drawPick(k, key + 3.0)), eaten = clamp((t - 1.5) * (0.12 + 0.15 * drawPick(k, key + 4.0)), 0.0, 0.95), side = a + PI + drawPick(k, key + 5.0) - 0.5;
    if (depth > 0.0) drawPuff(far, q, middle, r, eaten, side, k); else drawPuff(close, q, middle, r, eaten, side, k);
  }
  float pen = 0.036 * (1.0 - t * 0.07);
  drawHeap(d, far, p, ORANGEY, PAPERY, pen);
  drawHeap(d, close, p, ORANGEY, PAPERY, pen);
  return d;
}` },

  muzzleFlash: { loop: false, seconds: 0.5, glsl: /* glsl */`
Drawn fx_muzzleFlash(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 6.0, key = seed * 50.0 + 37.0;
  vec2 q = p + vec2(0.78, 0.0); // the mouth of the barrel
  if (f < 1.99) {
    float big = f < 0.99 ? 1.0 : 0.8, s = 9.0, core = 9.0;
    for (int i = 0; i < 7; i++) {
      float k = float(i), a = (k - 3.0) * 0.36 + (drawPick(k, key + floor(f)) - 0.5) * 0.2, reach = big * (1.5 - abs(k - 3.0) * 0.36) * (0.85 + 0.2 * drawPick(k, key + 1.0 + floor(f)));
      s = min(s, drawDash(q, vec2(-0.02, 0), drawAt(a, reach), 0.15 * big, 0.34));
      core = min(core, drawDash(q, vec2(0.05, 0), drawAt(a, reach * 0.62), 0.085 * big, 0.4));
    }
    drawLay(d, s, f < 0.99 ? YELLOWY : ORANGEY, 1.0, 0.045);
    drawLay(d, core, PAPERY, 2.0, 0.0);
    drawInk(d, f < 0.99 ? 1.0 : drawStar(q - vec2(0.5, 0), 6.0, 0.06, 0.2, 0.4, key));
    return d;
  }
  // The flash tears off the barrel as rings and sickles.
  float t = f - 2.0;
  vec4 heap = EMPTY_HEAP;
  vec2 bent = drawLumps(q, 0.07, key + t);
  for (int i = 0; i < 8; i++) {
    float k = float(i), a = ((k * 3.0 - 8.0 * floor(k * 3.0 / 8.0) + drawPick(k, key)) / 8.0 - 0.5) * 1.5, far = 0.2 + 1.05 * (k + drawPick(k, key + 1.0)) / 8.0 * (1.0 - 0.45 * abs(a)) + t * 0.05;
    drawPuff(heap, bent, drawAt(a, far) + vec2(0, t * 0.05), (0.2 - t * 0.042) * (0.6 + 0.5 * drawPick(k, key + 2.0)), clamp(0.15 + t * 0.2, 0.0, 0.94), a + PI, k);
  }
  drawHeap(d, heap, p, t < 1.0 ? PINKY : VIOLETY, t < 1.0 ? YELLOWY : PAPERY, 0.036 - t * 0.005);
  if (t < 2.0) drawInk(d, drawRing((q - vec2(0.12 + t * 0.1, 0)) * vec2(2.6, 1.0), 0.34 + t * 0.12, 0.03, 4.0, 0.25 + t * 0.2, key));
  return d;
}` },
};
