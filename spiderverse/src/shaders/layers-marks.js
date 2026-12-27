// Layers that build tone out of marks: screens, pens, brushes, prints and cut paper.
// Marks are solid or absent. They change size with the tone; they never fade.
const FROM_TO = { from: [0.6, 0, 1], to: [1, 0, 1] };
const DARK = { from: [0.56, 0, 1], to: [0.16, 0, 1] };   // shade grows from `from` down to `to`
const amountOf = 'float amount = from < to ? smoothstep(from, to, m.light) : falling(to, max(from, to + 0.001), m.light);';

export const MARK_LAYERS = {
  dots: { group: 'screen', about: 'Printed dots that swell with light or shade', params: { size: [6.5, 2, 40], angle: [0.5, -1.6, 1.6], ...FROM_TO, most: [0.75, 0, 1], own: [0.4, 0, 1] }, tints: { ink: '#fff7db' },
    glsl: `${amountOf} color = mix(color, mix(ink, color, own), dots(q, size, angle, amount * most));` },
  process: { group: 'screen', about: 'Four-colour printing: each ink has its own dots', params: { size: [5.2, 2, 30], solid: [0.8, 0.4, 1] }, tints: { paper: '#f5dea8' },
    glsl: `vec3 cover = clamp(1.0 - color, 0.0, 1.0); float black = min(cover.r, min(cover.g, cover.b)) * 0.6; cover -= black;
      color = (paper - 0.10 * noise(p / 3.0))
        * mix(vec3(1.0), vec3(0.08, 0.62, 0.82), max(dots(p, size, 0.26, cover.r), step(solid, cover.r)))
        * mix(vec3(1.0), vec3(0.90, 0.14, 0.42), max(dots(p, size, 1.31, cover.g), step(solid, cover.g)))
        * mix(vec3(1.0), vec3(1.0, 0.84, 0.14), max(dots(p, size, 0.0, cover.b), step(solid, cover.b)))
        * mix(1.0, 0.12, dots(p, size, 0.785, black));` },
  lineScreen: { group: 'screen', about: 'Straight parallel lines that thicken', params: { gap: [6, 2, 40], angle: [0.785, -1.6, 1.6], ...DARK }, tints: { ink: '#120a26' },
    glsl: `${amountOf} float row = abs(fract(turn(q, angle).y / gap) - 0.5) * 2.0; color = mix(color, ink, step(1.0 - amount, row) * step(0.02, amount));` },
  waveScreen: { group: 'screen', about: 'Wavy lines, like a banknote', params: { gap: [6, 2, 40], wave: [5, 0, 40], length_: [50, 8, 300], ...DARK }, tints: { ink: '#1a3a5c' },
    glsl: `${amountOf} float row = abs(fract((p.y + sin(p.x / length_ * 6.28) * wave) / gap) - 0.5) * 2.0; color = mix(color, ink, step(1.0 - amount, row) * step(0.02, amount));` },
  ringScreen: { group: 'screen', about: 'Rings around the figure that thicken', params: { gap: [9, 3, 60], ...DARK }, tints: { ink: '#120a26' },
    glsl: `${amountOf} float row = abs(fract(length(p - uCenter * uSize / uPixel) / gap - uStep * 0.08) - 0.5) * 2.0; color = mix(color, ink, step(1.0 - amount, row) * step(0.02, amount));` },
  diamonds: { group: 'screen', about: 'A diamond pattern screen', params: { size: [9, 3, 50], ...DARK }, tints: { ink: '#120a26' },
    glsl: `${amountOf} vec2 c = abs(fract(q / size) - 0.5); color = mix(color, ink, step(c.x + c.y, amount) * step(0.02, amount));` },
  dither: { group: 'screen', about: 'Ordered dither from early computers', params: { size: [3, 1, 12], levels: [3, 2, 8] },
    glsl: `ivec2 c = ivec2(mod(floor(p / size), 4.0)); int b = c.x ^ c.y; int rank = ((b & 1) << 3) | ((c.y & 1) << 2) | (b & 2) | ((c.y & 2) >> 1);
      color = floor(color * (levels - 1.0) + (float(rank) + 0.5) / 16.0) / (levels - 1.0);` },
  hatching: { group: 'pen', about: 'Pen strokes that swell into the shade', params: { gap: [6, 2, 40], angle: [-0.72, -1.6, 1.6], ...DARK }, tints: { ink: '#2a1148' },
    glsl: `${amountOf} color = mix(color, ink, hatching(q, angle, gap, amount));` },
  crosshatch: { group: 'pen', about: 'Up to three crossing sets of strokes', params: { gap: [6, 2, 40], angle: [-0.72, -1.6, 1.6], ...DARK, cross: [1.2, 0.2, 2.6] }, tints: { ink: '#2b160b' },
    glsl: `${amountOf} float mark = hatching(q, angle, gap, amount); mark = max(mark, hatching(q, angle + cross, gap * 1.1, smoothstep(0.35, 1.1, amount)));
      mark = max(mark, hatching(q, angle + cross * 0.5, gap * 1.2, smoothstep(0.7, 1.3, amount))); color = mix(color, ink, mark);` },
  contour: { group: 'pen', about: 'Engraved lines that bend around the form', params: { gap: [6, 2, 40], bend: [40, 0, 160], angle: [0.2, -1.6, 1.6], ...DARK }, tints: { ink: '#120a26' },
    glsl: `${amountOf} vec2 c = turn(q, angle); float row = (c.y + dot(m.normal, vec2(0.35, 1.0)) * bend) / gap;
      float width = amount * (0.85 + 0.3 * noise(vec2(c.x / 30.0, floor(row) * 5.0))); color = mix(color, ink, step(1.0 - width, abs(fract(row) - 0.5) * 2.0) * step(0.05, width));` },
  stipple: { group: 'pen', about: 'Loose hand-placed specks', params: { size: [4.5, 2, 30], ...DARK, most: [0.8, 0, 1] }, tints: { ink: '#120a26' },
    glsl: `${amountOf} vec2 g = q / size, c = floor(g); float mark = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = c + vec2(x, y); mark = max(mark, step(distance(g, o + hash2(o)), 0.42 * (0.5 + hash(o + 3.0))) * step(hash(o + 8.0), amount * most)); }
      color = mix(color, ink, mark);` },
  scribble: { group: 'pen', about: 'Restless loops of one pen', params: { size: [16, 5, 80], width: [0.14, 0.02, 0.5], ...DARK }, tints: { ink: '#0b0b12' },
    glsl: `${amountOf} float mark = 0.0;
      for (int i = 0; i < 3; i++) { float k = float(i); vec2 s = turn(q, 0.7 + k * 1.9) / size; float path = s.y + sin(s.x * 2.1 + k * 4.0 + floor(uStep / 2.0)) * 0.55 + noise(s * 0.6 + k * 7.0 + uStep) * 1.6;
        mark = max(mark, step(abs(fract(path) - 0.5), width * smoothstep(k * 0.28, k * 0.28 + 0.3, amount))); }
      color = mix(color, ink, mark * step(0.02, amount));` },
  slashes: { group: 'pen', about: 'Loose groups of short accent strokes', params: { size: [46, 12, 160], count: [5, 2, 12], angle: [-0.9, -1.6, 1.6], ...DARK }, tints: { ink: '#120a26' },
    glsl: `${amountOf} vec2 g = turn(q, angle) / size, c = floor(g), f = fract(g) - 0.5; float on = step(hash(c + floor(uStep / 3.0)), amount);
      f = turn(f, (hash(c + 2.0) - 0.5) * 0.7); float width = 0.34 * falling(0.05, 0.42, abs(f.x + (hash(c + 6.0) - 0.5) * 0.3)); color = mix(color, ink, on * step(1.0 - width, abs(fract(f.y * count) - 0.5) * 2.0) * step(abs(f.y), 0.4));` },
  marker: { group: 'brush', about: 'Overlapping marker passes', params: { width: [13, 4, 60], angle: [0.12, -1.6, 1.6], streak: [0.22, 0, 1] },
    glsl: 'vec2 s = turn(p, angle); float pass = floor(noise(vec2(s.x / width, s.y / 260.0)) * 3.0) / 3.0 + noise(vec2(s.x / 3.0, s.y / 190.0)) * 0.35; color *= 1.0 - streak * (1.0 - pass);' },
  dryBrush: { group: 'brush', about: 'Bristles skip over the paper', params: { size: [70, 15, 300], angle: [0.3, -1.6, 1.6], ...DARK, rough: [0.5, 0, 1] }, tints: { ink: '#120a26' },
    glsl: `${amountOf} vec3 b = strokes(q, size * 0.4, 2.0, angle, 0.5); vec2 s = turn(q, angle); float bristle = b.z * 0.65 + noise(vec2(s.x / size, s.y / 1.8)) * 0.35;
      color = mix(color, ink, step(mix(0.5, bristle, rough) + (1.0 - amount) * 0.62, 0.62) * step(0.04, amount));` },
  daubs: { group: 'brush', about: 'Visible strokes of slightly different paint', params: { size: [22, 6, 120], long_: [1.8, 1, 2.6], vary: [0.18, 0, 0.8], hueVary: [0.05, 0, 0.4], angle: [0.9, -1.6, 1.6], wild: [0.5, 0, 1] },
    glsl: `vec3 b = strokes(q, size, long_, angle, wild); vec3 h = toHsv(clamp(color, 0.0, 1.0));
      color = fromHsv(vec3(h.x + (b.x - 0.5) * hueVary, h.y, h.z * (1.0 + ((fract(b.x * 7.3) - 0.5) * 1.5 + (b.z - 0.5) * 0.6) * vary)));` },
  charcoal: { group: 'brush', about: 'Grainy stick rubbed over rough paper', params: { grain: [2.2, 0.8, 8], angle: [-0.6, -1.6, 1.6], ...DARK }, tints: { ink: '#1c1a1d' },
    glsl: `${amountOf} float tooth = noise(p / grain) * 0.65 + noise(turn(q, angle) / vec2(26.0, 2.6)) * 0.35; color = mix(color, ink, step(tooth, amount * 0.95) * 0.88);` },
  crayon: { group: 'brush', about: 'Wax strokes that miss the hollows', params: { width: [8, 3, 30], miss: [0.42, 0, 1], angle: [0.9, -1.6, 1.6] }, tints: { paper: '#f7efe0' },
    glsl: 'vec2 s = turn(p, angle + floor(noise(p / 110.0) * 3.0) * 0.5); float wax = noise(p / 2.0) * 0.6 + abs(fract(s.y / width) - 0.5) * 0.8; color = mix(color, paper, step(wax, miss));' },
  spray: { group: 'brush', about: 'Spray-can speckle around the shade', params: { size: [90, 20, 400], ...DARK, fine: [1.6, 0.8, 6] }, tints: { ink: '#ff1a6b' },
    glsl: `${amountOf} float cloud = clouds(q / size) * 1.4 - 0.7 + amount; color = mix(color, ink, step(hash(floor(p / fine)), cloud * cloud * step(0.0, cloud)));` },
  spill: { group: 'ink', about: 'Ink floods the dark parts and creeps', params: { size: [34, 8, 200], ...DARK, creep: [0.3, 0, 1] }, tints: { ink: '#08080d' },
    glsl: `${amountOf} float s = clouds(q / size + floor(uStep / 4.0) * creep); color = mix(color, ink, step(s, amount * 0.75) * step(0.02, amount));` },
  splatter: { group: 'ink', about: 'Flicked drops of every size', params: { size: [60, 15, 250], amount: [0.35, 0, 1] }, tints: { ink: '#120a26' },
    glsl: `float mark = 0.0; for (int i = 0; i < 3; i++) { float k = float(i); vec2 g = p / (size / (1.0 + k * 1.6)) + k * 13.0, c = floor(g), o = 0.25 + hash2(c) * 0.5;
        float r = hash(c + 9.0); mark = max(mark, step(length((fract(g) - o) * vec2(1.0, 0.7 + r * 0.6)), 0.22 * r * r) * step(hash(c + 4.0), amount)); } color = mix(color, ink, mark);` },
  drips: { group: 'ink', about: 'Paint runs down in lanes', params: { width: [14, 5, 60], long_: [150, 30, 600], amount: [0.4, 0, 1] },
    glsl: `float lane = floor(p.x / width), roll = hash(vec2(lane, 3.0)); float y = p.y / long_ + roll * 5.0; float r = abs(fract(p.x / width) - 0.5) * 2.0;
      float tail = fract(y); float on = step(hash(vec2(lane, floor(y))), amount) * step(r, 0.25 + 0.45 * falling(0.02, 0.12, tail)) * step(0.02 + r * r * 0.05, tail); 
      vec4 above = inkAt(m.px + vec2(0.0, (1.0 - tail) * long_ * 0.55) * uPixel); color = mix(color, above.rgb * 0.85, on * step(above.a, 1.5));` },
  splotches: { group: 'ink', about: 'Solid spots that open and close on the shape', params: { size: [48, 12, 200], amount: [0.35, 0, 1], halo: [0.14, 0, 0.5] }, tints: { ink: '#08080d', ring: '#ffffff' },
    glsl: `vec3 c = cells(q / size + 3.0); float r = step(c.z, amount) * (0.30 + 0.14 * sin(uStep * 0.35 + c.z * 40.0)) + (noise(q / 7.0 + uStep) - 0.5) * 0.05;
      color = mix(color, ring, step(c.x, r + halo * 0.5) * step(c.z, amount)); color = mix(color, ink, step(c.x, r) * step(c.z, amount));` },
  photocopy: { group: 'cut', about: 'High-contrast copy with toner noise', params: { edge: [0.46, 0, 1], noise_: [0.34, 0, 1] }, tints: { toner: '#111114', paper: '#f2f0e6' },
    glsl: 'float copy = step(edge, tone + (noise(p / 1.3) - 0.5) * noise_ - 0.12 * step(0.93, noise(vec2(p.x / 2.0, 3.0)))); color = mix(toner, paper, copy);' },
  scraps: { group: 'cut', about: 'Pasted scraps: copies, neon paper, newsprint, bare paint', params: { size: [100, 30, 400], angle: [0.22, -1.6, 1.6], hold: [6, 1, 30], cover: [0.68, 0, 1] },
    glsl: `vec2 g = turn(q, angle) / vec2(size * 1.18, size * 0.84); float shuffle = floor(uStep / hold); g.x += hash(vec2(floor(g.y), shuffle)); vec2 c = floor(g), f = fract(g);
      float kind = hash(c + shuffle * 3.7) / max(cover, 0.01); float copy = step(0.46, tone + (noise(p / 1.3) - 0.5) * 0.34); float pickOne = hash(c + 5.0);
      vec3 neon = pickOne < 0.34 ? vec3(1.0, 0.12, 0.45) : pickOne < 0.67 ? vec3(0.98, 0.90, 0.10) : vec3(0.10, 0.80, 0.72);
      if (kind < 0.40) color = mix(vec3(0.07), vec3(0.95, 0.94, 0.90), copy);
      else if (kind < 0.74) color = mix(neon * 0.22, neon, copy);
      else if (kind < 1.0) { float text = step(0.45, fract(p.y / 5.0)) * step(0.3, noise(vec2(p.x / 4.0, floor(p.y / 5.0) * 7.0))); color = mix(vec3(0.86, 0.81, 0.70), vec3(0.25), text * 0.55) * mix(0.45, 1.0, copy); }
      vec2 e = min(f, 1.0 - f) * size; if (kind < 1.0) color = mix(color, vec3(0.97), step(min(e.x, e.y), 1.0 + 3.0 * noise(p / 4.0)));` },
  tape: { group: 'cut', about: 'Strips of tape hold the page together', params: { size: [230, 80, 800], amount: [0.35, 0, 1] }, tints: { tape: '#f3e3a0' },
    glsl: 'vec2 c = floor(p / size), f = turn(fract(p / size) - 0.5, hash(c + 1.0) * 3.0) * size; float on = step(hash(c + 4.0), amount) * step(abs(f.x), size * 0.24 + noise(vec2(f.y / 2.0, 1.0)) * 5.0) * step(abs(f.y), 11.0); color = mix(color, tape * (0.9 + 0.1 * noise(p / 3.0)), on * 0.72);' },
  tiles: { group: 'cut', about: 'Small square mosaic stones with grout', params: { size: [11, 4, 60], grout: [0.12, 0, 0.4], vary: [0.22, 0, 0.8] }, tints: { gap: '#2b2430' },
    glsl: 'vec2 c = floor(p / size), f = abs(turn(fract(p / size) - 0.5, (hash(c + 2.0) - 0.5) * 0.35)); color = mix(color * (1.0 + (hash(c) - 0.5) * vary * 2.0), gap, step(0.5 - grout, max(f.x, f.y)));' },
  leading: { group: 'cut', about: 'Dark lead between chips of glass; use with facets', params: { size: [24, 6, 120], width: [0.10, 0.01, 0.4], glowBy: [0.25, 0, 1] }, tints: { lead: '#0d0a14' },
    glsl: 'vec3 c = cells(p / size); color = mix(color * (1.0 + glowBy * (0.6 - c.x)), lead, step(c.y, width));' },
  stitches: { group: 'cut', about: 'Embroidered crosses', params: { size: [8, 4, 40] }, tints: { cloth: '#efe6d2' },
    glsl: 'vec2 f = fract(p / size) - 0.5; float cross_ = min(abs(f.x - f.y), abs(f.x + f.y)); color = mix(cloth * (0.9 + 0.1 * step(0.5, fract(p.x / 2.0))), color * (0.8 + 0.5 * (0.5 - cross_) * step(abs(f.x - f.y), 0.2) + 0.1), step(cross_, 0.2) * step(max(abs(f.x), abs(f.y)), 0.44));' },
  letters: { group: 'cut', about: 'The picture is typed in signs; use with blocks', params: { size: [9, 5, 40], bright: [1.3, 0.5, 3] }, tints: { back: '#04110a' },
    glsl: `vec2 c = floor(p / size), f = floor(fract(p / size) * 5.0); float level = clamp(tone * bright, 0.0, 1.0);
      float sign_ = level < 0.2 ? 0.0 : level < 0.36 ? float(f.x == 2.0 && f.y == 1.0) : level < 0.52 ? float(f.y == 2.0 && f.x > 0.0 && f.x < 4.0) : level < 0.68 ? float((f.x == 2.0 || f.y == 2.0) && f.x < 4.0 && f.x > 0.0 - 1.0) : level < 0.84 ? float(abs(f.x - f.y) < 0.5 || abs(f.x + f.y - 4.0) < 0.5) : float(mod(f.x, 2.0) < 0.5 || mod(f.y, 2.0) < 0.5);
      color = mix(back, color * 1.25, sign_ * step(hash(c + floor(uStep / 5.0)), 0.985));` },
};
