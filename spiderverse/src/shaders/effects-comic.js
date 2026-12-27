// Marks from the comic page: feelings, sounds and attention, drawn live.
export const COMIC_EFFECTS = {
  sweatDrops: { loop: false, seconds: 0.7, glsl: /* glsl */`
Drawn fx_sweatDrops(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 8.0, key = seed * 50.0 + 127.0;
  p.y += 0.45;
  for (int i = 0; i < 7; i++) {
    float k = float(i), t = f - mod(k, 2.0) * 0.8, a = PI * (0.10 + 0.80 * (k + 0.5) / 7.0) + (drawPick(k, key) - 0.5) * 0.15;
    if (t < 0.0) continue;
    float far = 0.42 + 0.60 * (1.0 - exp(-(t + 0.4) * 0.55)) * (0.8 + 0.25 * drawPick(k, key + 1.0)), r = 0.10 * (0.75 + 0.4 * drawPick(k, key + 2.0)) * (t < 1.0 ? 1.15 : 1.0 - pow(clamp(t / 7.4, 0.0, 1.0), 2.0));
    vec2 at = drawAt(a, far) - vec2(0, 0.007 * t * t);
    // Stretched while fast, round when it hangs, then it falls point up.
    vec2 tail = mix(-drawAt(a, 1.0), vec2(0, 1), smoothstep(3.0, 6.0, t));
    if (r < 0.015) continue;
    float s = drawTaper(p, at, at + tail * r * (t < 2.0 ? 4.2 : 2.6), r);
    drawLay(d, s, CYANIC, 0.5, 0.036);
    drawLay(d, max(s + 0.02, length(p - at - vec2(-0.25, 0.2) * r) - r * 0.36), PAPERY, 2.0, 0.0);
  }
  return d;
}` },

  dangerLines: { loop: true, seconds: 0.65, glsl: /* glsl */`
Drawn fx_dangerLines(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 131.0;
  p.y += 0.42;
  float a = atan(p.x, p.y + 1e-5), slot = clamp(floor(a / 0.40 + 0.5), -4.0, 4.0);
  vec2 q = turn(p, slot * 0.40).yx; // q.x runs outward, q.y across
  // Two pulses run round the head from side to side.
  float beat = pow(0.5 + 0.5 * cos(2.0 * PI * (age * 1.0 - (slot + 4.0) / 9.0)), 2.0), from = 0.50 + 0.03 * beat, to = 0.78 + 0.34 * beat + 0.06 * drawPick(slot, key);
  to = min(to, abs(slot) > 2.5 ? 0.88 : 1.18);
  float t = clamp((q.x - from) / (to - from), 0.0, 1.0);
  float x = (q.x - from) * 15.0 + mod(drawing, 2.0) * PI, zig = asin(sin(x)) * 0.64, wave = mix(sin(x), zig, 0.6) * 0.055 * (0.35 + 0.9 * t);
  float s = length(vec2((q.y - wave) * 0.76, q.x - clamp(q.x, from, to))) - mix(0.040, 0.014, t);
  drawLay(d, s, beat > 0.55 ? YELLOWY : beat > 0.12 ? PINKY : PAPERY, beat > 0.55 ? 2.0 : 1.0, 0.026);
  return d;
}` },

  angerMark: { loop: false, seconds: 1.1, glsl: /* glsl */`
Drawn fx_angerMark(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float f = age * 13.0, key = seed * 50.0 + 137.0;
  float size = f < 1.0 ? 0.45 : f < 2.0 ? 1.18 : f < 3.0 ? 0.9 : f < 10.0 ? (mod(f, 4.0) < 2.0 ? 1.0 : 1.1) : max(1.1 - (f - 9.0) * 0.27, 0.05);
  vec2 q = turn(p, 0.26 + 0.06 * mod(drawing, 2.0)) / size;
  float corner = (q.x > 0.0 ? 1.0 : 0.0) + (q.y > 0.0 ? 2.0 : 0.0);
  vec2 o = abs(q) - vec2(0.62) - 0.03 * (drawPick(corner, key) - 0.5);
  // Four swollen veins, each an arc bent round its own corner.
  float a = atan(-o.y, -o.x), along = clamp(1.0 - abs(a - PI * 0.25) / 1.12, 0.0, 1.0);
  float s = (abs(length(o) - 0.42) - (0.10 * pow(along, 0.55)) * (0.85 + 0.35 * drawPick(corner, key + 1.0))) * size;
  if (along <= 0.0) s = 1.0;
  drawLay(d, s, REDDISH, o.y - o.x > 0.0 ? 1.0 : 0.5, 0.042);
  drawLay(d, (abs(length(o) - 0.45) - 0.022 * pow(clamp(1.0 - abs(a - PI * 0.32) / 0.5, 0.0, 1.0), 0.5)) * size + (abs(a - PI * 0.32) > 0.5 ? 1.0 : 0.0), PAPERY, 2.0, 0.0);
  if (f > 1.0 && f < 4.0) { // puff of temper
    float b = atan(p.y, p.x + 1e-5) / (2.0 * PI) * 12.0 + 12.0, i = mod(floor(b), 12.0);
    vec2 r = turn(p, -(i + 0.5) / 12.0 * 2.0 * PI);
    drawInk(d, drawDash(r, vec2(0.72 + (f - 1.0) * 0.05, 0), vec2(0.90, 0), 0.026 - (f - 1.0) * 0.006, 0.5));
  }
  return d;
}` },

  dizzyStars: { loop: true, seconds: 1.0, glsl: /* glsl */`
Drawn fx_dizzyStars(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 139.0;
  vec2 q = turn(p, 0.12);
  // The path is a thin ellipse, drawn as broken pen strokes; its front half is heavier.
  float a = atan(q.y * 3.0, q.x + 1e-5), track = (length(q * vec2(1.0, 3.0)) - 0.68) * 0.42;
  drawInk(d, abs(track) - (0.008 + 0.009 * step(q.y, 0.0)) * step(0.25, fract((a / (2.0 * PI) + age * 0.2) * 5.0)));
  for (int half_ = 0; half_ < 2; half_++) for (int i = 0; i < 5; i++) { // far ones first
    float k = float(i), way = (k + age) / 5.0 * 2.0 * PI, near = -sin(way);
    if ((near > 0.0) != (half_ == 1)) continue;
    float size = 0.17 + 0.055 * near;
    vec2 at = vec2(cos(way) * 0.68, sin(way) * 0.227 + 0.10 * abs(sin(way * 2.5)));
    vec2 o = turn(q - at, sin(way * 2.0) * 0.5);
    float s = drawFive(o, size);
    drawLay(d, s, mod(k, 2.0) < 0.5 || k > 3.5 ? YELLOWY : PINKY, o.x < 0.0 ? 1.0 : 0.5, 0.034);
    drawLay(d, max(s + 0.03, length(o - vec2(-0.25, 0.22) * size) - size * 0.16), PAPERY, 2.0, 0.0);
    if (near > 0.0) for (int j = 1; j <= 2; j++) { // speed ticks behind the near ones
      vec2 back = vec2(cos(way - 0.32 - 0.1 * float(j)) * 0.68, sin(way - 0.32 - 0.1 * float(j)) * 0.227 + 0.07 * (float(j) * 2.0 - 3.0));
      drawInk(d, segment(q, back, back + vec2(-0.09, 0.0)) - 0.011);
    }
  }
  return d;
}` },

  musicNotes: { loop: true, seconds: 1.6, glsl: /* glsl */`
Drawn fx_musicNotes(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 149.0;
  // Staff lines sway like a ribbon behind the notes.
  float sway = sin(p.x * 4.0 - age * 2.0 * PI) * 0.12, ends = clamp((0.86 - abs(p.x)) * 3.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) drawInk(d, abs(p.y - sway - (float(i) - 1.5) * 0.17) * 0.9 - 0.011 * ends + 0.0005);
  for (int i = 0; i < 5; i++) {
    float k = float(i), life = fract(k / 5.0 + age), size = 0.62 * pow(sin(PI * life), 0.35);
    if (size < 0.12) continue;
    float x = mix(-0.74, 0.70, life), hop = abs(sin(life * PI * 4.0 + k));
    vec2 at = vec2(x, sin(x * 4.0 - age * 2.0 * PI) * 0.12 + (drawPick(k, key) - 0.5) * 0.40 + 0.09 * hop - 0.08);
    vec2 q = turn(p - at, 0.22 * sin(life * 13.0 + k)) / size;
    float pair = step(2.5, mod(k * 2.0 + 1.0, 5.0));
    float s = length(turn(q - vec2(pair * -0.17, -0.12), -0.45) * vec2(0.8, 1.15)) - 0.115;
    s = min(s, boxAt(q - vec2(pair * -0.17 + 0.105, 0.12), vec2(0.024, 0.25), 0.0));
    if (pair > 0.5) { // two heads under one beam
      s = min(s, length(turn(q - vec2(0.17, -0.06), -0.45) * vec2(0.8, 1.15)) - 0.115);
      s = min(s, boxAt(q - vec2(0.275, 0.18), vec2(0.024, 0.25), 0.0));
      vec2 beam = q - vec2(0.105, 0.37);
      s = min(s, max(abs(beam.x) - 0.194, abs(beam.y - beam.x * 0.18) - 0.055));
    } else { // a flag that whips back
      vec2 flag = q - vec2(0.11, 0.36);
      float t = clamp(-flag.y / 0.34, 0.0, 1.0);
      s = min(s, max(abs(flag.x - 0.20 * sin(t * PI * 0.75)) - 0.06 * (1.0 - t * 0.7), max(flag.y - 0.01, -flag.y - 0.34)));
    }
    float n = mod(k, 3.0);
    drawLay(d, s * size, n < 1.0 ? PINKY : n < 2.0 ? CYANIC : YELLOWY, 1.0, 0.032);
  }
  return d;
}` },

  focusLines: { loop: true, seconds: 0.35, glsl: /* glsl */`
Drawn fx_focusLines(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 151.0 + mod(drawing, 4.0) * 7.0;
  vec2 q = p - (vec2(drawPick(1.0, key), drawPick(2.0, key)) - 0.5) * 0.05;
  // Two sheets of strokes: long fine ones, and heavy ones in bundles.
  for (int sheet = 0; sheet < 2; sheet++) {
    float count = sheet == 0 ? 64.0 : 34.0, a = atan(q.y, q.x + 1e-5) / (2.0 * PI) * count + count, i = mod(floor(a), count), pick_ = drawPick(i, key + float(sheet));
    float bundle = noise(vec2(cos(i / count * 2.0 * PI), sin(i / count * 2.0 * PI)) * 2.2 + key), from = mix(0.26, 0.72, pick_) + 0.10 * bundle, to = 0.78 + 0.17 * drawPick(i, key + 3.0), r = length(q);
    if (sheet == 1 && bundle < 0.42) continue;
    float wide = (sheet == 0 ? 0.17 : 0.36) * clamp((r - from) / (to - from), 0.0, 1.0);
    float s = max((abs(fract(a) - 0.5) - wide) * 2.0 * PI * r / count, max(from - r, r - to));
    if (sheet == 1 && pick_ > 0.86) drawLay(d, s, YELLOWY, 1.0, 0.0); else drawInk(d, s);
  }
  return d;
}` },

  scribble: { loop: true, seconds: 0.75, glsl: /* glsl */`
Drawn fx_scribble(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 157.0, twitch = mod(drawing, 3.0);
  vec2 q = p + (vec2(noise(p * 3.0 + twitch * 5.0 + key), noise(p * 3.0 + 30.0 + twitch * 5.0)) - 0.5) * 0.22;
  float line_ = 9.0;
  for (int i = 0; i < 8; i++) { // loops that never quite repeat
    float k = float(i), press = 0.012 + 0.014 * noise(q * 4.0 + k * 9.0);
    vec2 o = turn(q - drawAt(k * 2.4 + key, 0.13), k * 0.83 + twitch * 0.10);
    float wide = 0.30 + 0.32 * drawPick(k, key), narrow = 0.16 + 0.22 * drawPick(k, key + 1.0);
    float l = length(o / vec2(wide, narrow));
    line_ = min(line_, abs(l - 1.0) * mix(narrow, wide, clamp(abs(o.x) / wide, 0.0, 1.0)) * 0.8 - press);
  }
  // The pen flies in from the left and leaves with a hook on the right.
  float tail = drawDash(p - vec2(0, 0.07 * sin(p.x * 9.0)), vec2(-0.90, -0.42), vec2(-0.25, -0.18), 0.022, 0.7);
  tail = min(tail, drawDash(p - vec2(0, 0.07 * sin(p.x * 8.0)), vec2(0.25, 0.22), vec2(0.90, 0.48), 0.022, 0.3));
  line_ = min(line_, tail);
  drawLay(d, line_ - 0.02, PAPERY, 1.0, 0.0);
  drawInk(d, line_);
  return d;
}` },

  hearts: { loop: true, seconds: 1.5, glsl: /* glsl */`
float hearts_heart(vec2 p, float size) {
  p = vec2(abs(p.x), p.y + 0.25 * size) / size;
  float s = p.x + p.y > 1.0 ? length(p - vec2(0.25, 0.75)) - 0.3536 : sqrt(min(dot(p - vec2(0, 1), p - vec2(0, 1)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
  return s * size;
}
Drawn fx_hearts(vec2 p, float age, float drawing, float seed) {
  Drawn d = drawNone();
  float key = seed * 50.0 + 163.0;
  for (int i = 0; i < 8; i++) {
    float k = float(i), life = fract(k * 0.7548777 + age), side = mod(k, 2.0) * 2.0 - 1.0;
    float beat = 1.0 + 0.12 * sin(life * 25.0 + k), size = 0.40 * sin(clamp(life * 4.0, 0.0, 1.0) * PI * 0.5) * (0.6 + 0.5 * drawPick(k, key)) * beat;
    vec2 at = vec2((fract(k * 0.4142136 + 0.2) - 0.5) * 1.15 + 0.10 * sin(life * 7.0 + k), mix(-0.70, 0.66, life)), q = turn(p - at, 0.3 * sin(life * 7.0 + k + 1.0));
    if (size < 0.03) continue;
    if (life > 0.80) { // breaks in two along a zigzag
      float split = (life - 0.80) / 0.20, crack_ = q.x + 0.05 * (abs(fract(q.y * 6.0) - 0.5) - 0.25) * 4.0, half_ = crack_ > 0.0 ? 1.0 : -1.0;
      size *= 1.0 - 0.75 * split;
      vec2 o = turn(q - vec2(half_ * split * 0.10, -split * 0.06), half_ * split * 0.7);
      drawLay(d, max(hearts_heart(o, size), 0.008 + split * 0.05 - abs(crack_) * 0.8), VIOLETY, 0.5, 0.024);
      continue;
    }
    float s = hearts_heart(q, size);
    drawLay(d, s, REDDISH, q.x + q.y * 0.6 < 0.04 ? 1.0 : 0.5, 0.034);
    drawLay(d, max(s + 0.03, length((turn(q, -0.6) - vec2(-0.12, 0.34) * size) * vec2(1.0, 0.6)) - size * 0.075), PAPERY, 2.0, 0.0);
  }
  return d;
}` },
};
