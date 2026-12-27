// Layers that move the picture (warp) or change its paint, tone and colour.
export const WARP_LAYERS = {
  wobble: { group: 'warp', about: 'Everything trembles as if redrawn by hand', params: { amount: [3, 0, 30], size: [40, 5, 200] },
    glsl: 'p += (vec2(noise(p / size + uStep * 3.7), noise(p / size - uStep * 2.3)) - 0.5) * amount;' },
  blocks: { group: 'warp', about: 'Big square pixels', params: { size: [7, 2, 40] },
    glsl: 'p = (floor(p / size) + 0.5) * size;' },
  facets: { group: 'warp', about: 'Cut into flat chips of glass', params: { size: [24, 6, 120] },
    glsl: `vec2 g = p / size, home = floor(g), best = g; float near_ = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = home + vec2(x, y), o = c + hash2(c) * 0.8 + 0.1;
        if (distance(o, g) < near_) { near_ = distance(o, g); best = o; }
      }
      p = best * size;` },
  ripple: { group: 'warp', about: 'Slow waves run through the page', params: { amount: [6, 0, 40], size: [60, 10, 300], speed: [0.4, 0, 2] },
    glsl: 'p += amount * vec2(sin(p.y / size * 6.28 + uStep * speed), cos(p.x / size * 6.28 + uStep * speed * 0.8));' },
  tear: { group: 'warp', about: 'Strips slide sideways like a bad signal', params: { amount: [26, 0, 200], size: [22, 4, 120], chance: [0.25, 0, 1] },
    glsl: 'float row = floor(p.y / size); float roll = hash(vec2(row, uStep)); p.x += step(roll, chance) * (hash(vec2(row, uStep + 9.0)) - 0.5) * 2.0 * amount;' },
  mirror: { group: 'warp', about: 'Kaleidoscope around the figure', params: { sides: [6, 2, 16], spin: [0.02, -0.2, 0.2] },
    glsl: `vec2 c = uCenter * uSize / uPixel, d = p - c; float slice = 6.28318 / floor(sides + 0.5);
      float a = mod(atan(d.y, d.x) + uStep * spin, slice); a = abs(a - slice * 0.5); p = c + length(d) * vec2(cos(a), sin(a));` },
  smudge: { group: 'warp', about: 'Paint dragged along by a palette knife', params: { amount: [16, 0, 80], size: [70, 10, 300] },
    glsl: 'float a = noise(p / size) * 6.28; float bristle = noise(turn(p, a) / vec2(3.0, 30.0)); p += vec2(cos(a), sin(a)) * amount * (bristle - 0.3);' },
};

export const COLOUR_LAYERS = {
  paint: { group: 'colour', about: 'The painted colour of things; usually the first layer', params: { gain: [1, 0, 2], lift: [0, -0.5, 0.5] },
    glsl: 'color = m.base * gain + lift;' },
  sheet: { group: 'colour', about: 'Blank stock to draw on', params: { grain: [0.05, 0, 0.4], blotch: [0.04, 0, 0.5] }, tints: { paper: '#f4eee2' },
    glsl: 'color = paper - grain * noise(p / 1.7) - blotch * clouds(p / 90.0);' },
  posterize: { group: 'colour', about: 'Few flat colours', params: { levels: [4, 2, 12], lift: [0.5, 0, 1] },
    glsl: 'color = floor(color * levels + lift) / levels;' },
  hue: { group: 'colour', about: 'Turns, strengthens and brightens colour', params: { turnBy: [0, -0.5, 0.5], vivid: [1, 0, 2.5], bright: [1, 0, 2] },
    glsl: 'vec3 h = toHsv(max(color, 0.0)); color = fromHsv(vec3(h.x + turnBy, clamp(h.y * vivid, 0.0, 1.0), h.z * bright));' },
  mood: { group: 'colour', about: 'Two colours chosen by feeling replace the real ones', params: { own: [0.25, 0, 1], low: [0, 0, 1], high: [0.75, 0, 1] },
    glsl: 'color = mix(mix(uMoodDeep, uMoodLight, smoothstep(low, max(high, low + 0.01), tone + (clouds(p / 170.0) - 0.5) * 0.3)), color, own);' },
  duotone: { group: 'colour', about: 'Dark and light become two inks', params: { low: [0.15, 0, 1], high: [0.8, 0, 1], own: [0, 0, 1] }, tints: { dark: '#1b1240', light: '#ffd94a' },
    glsl: 'color = mix(mix(dark, light, smoothstep(low, max(high, low + 0.01), tone)), color, own);' },
  thermal: { group: 'colour', about: 'Heat camera colours in hard bands', params: { bands: [7, 3, 20], shift: [0, -1, 1] },
    glsl: 'float t = clamp(floor(tone * bands) / bands + shift, 0.0, 1.0); color = clamp(vec3(t * 2.2 - 0.4, t * 2.0 - 1.0 + 0.6 * smoothstep(0.7, 1.0, t), 0.5 + 0.6 * sin(t * 5.2 + 0.4)), 0.0, 1.0);' },
  steps: { group: 'tone', about: 'Hard-edged shadow with its own colour', params: { edge: [0.4, 0, 1], own: [0.55, 0, 1] }, tints: { shadow: '#3a1d6e' },
    glsl: 'color = mix(color, mix(color * shadow * 1.6, color, own * 0.6), step(m.light, edge));' },
  form: { group: 'tone', about: 'Painted light: deep shade, a warm burning turn, full light and a pale top, laid on in strokes', params: { turn_: [0.5, 0, 1], soft: [0.16, 0.01, 0.5], rough: [0.16, 0, 0.6], size: [22, 5, 90], burn: [0.45, 0, 1], deep: [0.55, 0, 1], top: [0.3, 0, 1], own: [0.6, 0, 1] }, tints: { shade: '#4a3a9a', warm: '#ff5a3c' },
    glsl: `vec3 b = strokes(q, size, 2.6, -0.9, 0.8); float l = m.light + (b.x - 0.5) * rough + (b.z - 0.5) * rough * 0.4;
      float lit = smoothstep(turn_ - soft, turn_ + soft, l), low = falling(0.0, turn_ - soft, l);
      vec3 dark = mix(shade * (0.35 + brightness(color)), color * mix(vec3(1.0), shade * 1.7, 0.6), own) * (1.0 - deep * low);
      vec3 hot = mix(color, color * warm * 1.5 + warm * 0.12, burn);
      vec3 pale = mix(color, vec3(1.0, 0.97, 0.88), top * smoothstep(0.78, 0.98, l));
      color = m.light > 1.0 ? color : mix(mix(dark, hot, smoothstep(0.0, 0.55, lit)), pale, smoothstep(0.45, 1.0, lit));` },
  lampLight: { group: 'tone', about: 'Coloured light from lamps and the second light, in broken strokes', params: { power: [0.9, 0, 2], steps_: [4, 1, 12], size: [18, 5, 90], own: [0.5, 0, 1] },
    glsl: `vec3 b = strokes(q, size, 2.2, 0.5, 0.8); float much = max(m.lit.r, max(m.lit.g, m.lit.b));
      if (much > 0.02) { float level = floor(clamp(much, 0.0, 1.0) * steps_ + b.x * 0.9) / steps_; vec3 tint_ = m.lit / much;
        color = mix(color, mix(tint_ * (0.30 + 0.75 * brightness(m.base)), m.base * tint_ * 1.7 + tint_ * 0.10, own), clamp(level * power * (1.0 - 0.9 * smoothstep(0.42, 0.62, m.light)), 0.0, 1.0)); }` },
  addLight: { group: 'tone', about: 'Real coloured light: added to what is there and tinted by the thing it falls on, so white cloth takes it and dark cloth hardly does', params: { power: [0.42, 0, 3], glaze: [0.05, 0, 0.5], sunny: [0.12, 0, 1] },
    glsl: 'color += (m.base * m.lit * 1.6 + m.lit * glaze) * power * mix(1.0, sunny, smoothstep(0.35, 0.65, m.light)) * (1.0 - m.far) * step(m.light, 1.0);' },
  contact: { group: 'tone', about: 'Soft darkening where things meet and in hollows; keeps the colour', params: { amount: [0.55, 0, 1], reach: [1.4, 0.2, 4] }, tints: { deep: '#2a2430' },
    glsl: 'float held = clamp(m.nook * reach, 0.0, 1.0) * amount * step(m.light, 1.0); color *= mix(vec3(1.0), deep * 1.6, held * held * (3.0 - 2.0 * held));' },
  shine: { group: 'tone', about: 'One hard, brushed highlight where light bounces to the eye', params: { edge: [0.35, 0.02, 1], rough: [0.25, 0, 1], power: [0.85, 0, 1] }, tints: { light: '#fffaf0' },
    glsl: 'color = mix(color, light, step(edge, m.shine + (strokes(q, 12.0, 2.4, -0.9, 1.0).x - 0.5) * rough * step(0.05, m.shine)) * power * (1.0 - 0.8 * m.small));' },
  core: { group: 'tone', about: 'Solid black in the deepest shade', params: { edge: [0.1, 0, 1] }, tints: { ink: '#120a26' },
    glsl: 'color = mix(color, ink, step(m.light, edge));' },
  spotBlacks: { group: 'tone', about: 'Solid black pools in corners, under things and in deep shade', params: { amount: [0.55, 0, 1], shade: [0.12, 0, 1], feather: [0.35, 0, 1] }, tints: { ink: '#120a26' },
    glsl: 'float deep = m.nook * 1.6 + falling(0.0, 0.5, m.light) * shade * 2.0; float brush = noise(turn(q, -0.72) / vec2(26.0, 3.2)); color = mix(color, ink, step(1.0 - amount * (1.0 - 0.85 * m.small) * (1.0 - m.head * m.small), deep * (1.0 - feather * brush)) * step(m.light, 1.0));' },
  hotEdge: { group: 'tone', about: 'A burning band of colour where sunlight ends', params: { power: [1, 0, 1], dotted: [0.35, 0, 1] }, tints: { heat: '#ff2f5e' },
    glsl: 'float band = smoothstep(0.35, 0.9, m.edge + (noise(q / 26.0) - 0.5) * 0.5); float solid = step(0.62, band); color = mix(color, heat, max(solid * (1.0 - dotted), dots(q, 4.6, 0.5, band * 0.9) * step(0.05, band)) * power);' },
  bounce: { group: 'tone', about: 'Coloured light thrown back into the shade from below', params: { edge: [0.35, -1, 1], power: [0.45, 0, 1] }, tints: { light: '#ff5a8a' },
    glsl: 'color = mix(color, light * (0.35 + 0.65 * brightness(m.base) * 2.0), step(m.normal.y, -edge) * step(m.light, 0.45) * power);' },
  rim: { group: 'tone', about: 'A hard edge of light around round forms', params: { width: [0.75, 0, 1], side: [0.4, -3.14, 3.14] }, tints: { light: '#7df3ff' },
    glsl: 'color = mix(color, light, step(width, dot(m.normal, vec2(cos(side), sin(side)))) * (1.0 - m.far));' },
  sparkle: { group: 'tone', about: 'Hard white highlights', params: { edge: [0.93, 0.5, 1] }, tints: { light: '#ffffff' },
    glsl: 'color = mix(color, light, step(edge, m.light) * step(m.light, 1.01));' },
  haze: { group: 'tone', about: 'Distance fades into flat bands of colour', params: { amount: [0.5, 0, 1], bands: [4, 1, 12] }, tints: { low: '#ff8fb0', high: '#5fb8ff' },
    glsl: 'float up = m.px.y / uSize.y; color = mix(color, mix(low, high, floor(up * bands + 0.5) / bands), floor(m.far * bands + 0.3) / bands * amount);' },
  glow: { group: 'tone', about: 'Lamps burn out to near white', params: { power: [0.5, 0, 1] }, tints: { heart: '#fff8e0' },
    glsl: 'color = mix(color, heart, step(1.9, m.light) * power);' },
  washes: { group: 'tone', about: 'Watercolour pools that dry dark at the edge', params: { washes: [4, 2, 9], edge: [0.24, 0, 0.8], run: [0.34, 0, 1], bleed: [0.3, 0, 1] }, tints: { paper: '#fbf6f2' },
    glsl: `float wet = tone + (clouds(p / 46.0 + 3.0) - 0.5) * bleed + (noise(vec2(p.x / 9.0, p.y / 210.0)) - 0.5) * run + m.far * 0.22;
      float level = floor(wet * washes) / washes;
      color = mix(color, paper, smoothstep(0.42, 0.98, level)) * (1.0 - falling(0.0, 0.16, fract(wet * washes)) * edge);` },
  oil: { group: 'tone', about: 'Thick paint: ridged strokes catch the light', params: { size: [15, 4, 60], relief: [0.35, 0, 1], shift: [0.12, 0, 0.5] },
    glsl: `vec3 b = strokes(p, size, 1.7, 0.7, 1.0);
      color *= 1.0 + (b.x - 0.5) * 2.0 * shift;
      color += ((b.z - 0.5) * 0.6 + smoothstep(0.75, 1.0, b.y) * 0.25) * relief * 0.5 * (0.3 + color);` },
};
