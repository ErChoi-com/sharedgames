// What things are made of, as far as the page can tell, and one drawing layer for each.
// A surface says it with `made = MADE_METAL;` (or the uniform uMade); every pixel carries it to the page,
// where a layer with `where: 'metal'` draws metal only. Any world and any node graph can use them.
export const MATERIALS = ['paint', 'cloth', 'skin', 'hair', 'metal', 'glass', 'stone', 'wood', 'leather', 'rubber', 'leaf', 'paper', 'wet'];

/** The number of a material by name. */
export function madeOf(name) {
  const number = MATERIALS.indexOf(name);
  if (number < 0) throw new Error(`unknown material: ${name}`);
  return number;
}

/** GLSL names for the numbers: MADE_PAINT, MADE_CLOTH ... */
export const madeShader = MATERIALS.map((name, i) => `const float MADE_${name.toUpperCase()} = ${i}.0;`).join('\n');

/** `where` places, one per material. */
export const MADE_PLACES = Object.fromEntries(MATERIALS.map((name, i) => [name, `step(abs(m.made - ${i}.0), 0.5)`]));

// Shared openings. `s` is the place on the thing itself, in page units, so that a texture stays on it; `facing` is 1 where it faces us.
const ON_THING = 'vec2 s = stuckAt(m.px, max(shapeAt(m.px).z, 0.01)) / uPixel;';
const FACING = 'float facing = sqrt(max(0.0, 1.0 - dot(m.normal, m.normal)));';
const AIR = 'vec3 above = mix(sky, uAirHigh * 1.25 + 0.05, 0.6 * uScript);';   // things mirror the air of their scene

export const MADE_LAYERS = {
  enamel: { group: 'material', about: 'Car paint: the sky lies on top of it, a dark horizon runs along the side', params: { power: [0.45, 0, 1], horizon: [0.3, 0, 1], sharp: [0.12, 0.01, 0.6] }, tints: { sky: '#a8c4dc' },
    glsl: `${AIR} float up = m.normal.y; float top = smoothstep(0.62 - sharp, 0.62 + sharp, up) * step(0.3, m.light);
      float line_ = 1.0 - smoothstep(0.02, 0.02 + sharp, abs(up + 0.04 + (noise(q / 40.0) - 0.5) * 0.06));
      color = mix(color, above * (0.4 + 0.6 * brightness(m.base)) + m.base * 0.45, top * power); color *= 1.0 - horizon * line_ * dot(m.normal, m.normal);` },
  chromeBands: { group: 'material', about: 'Metal: hard bands of mirrored sky, white horizon and dark ground', params: { power: [0.7, 0, 1], sharp: [0.05, 0.005, 0.4], own: [0.55, 0, 1], brushed: [0.10, 0, 0.6] }, tints: { sky: '#9db8d4', ground: '#2c2a38' },
    glsl: `${AIR} float up = m.normal.y + m.normal.x * 0.22 + (noise(turn(q, 0.1) / vec2(46.0, 1.6)) - 0.5) * brushed;
      vec3 seen = mix(ground, ground * 0.45, smoothstep(-0.30 - sharp, -0.30 + sharp, up));
      seen = mix(seen, vec3(1.0, 0.97, 0.92), smoothstep(0.06 - sharp, 0.06 + sharp, up)); seen = mix(seen, above, smoothstep(0.24 - sharp, 0.24 + sharp, up)); seen = mix(seen, above * 1.35 + 0.1, smoothstep(0.72 - sharp, 0.72 + sharp, up));
      vec3 metal = mix(seen, seen * (m.base * 1.7 + 0.08), own) * mix(0.55, 1.0, smoothstep(0.2, 0.6, m.light)); color = mix(color, metal, power);` },
  glassSheen: { group: 'material', about: 'Glass: slanted sheets of sky, stronger where it is seen from the side', params: { power: [0.42, 0, 1], size: [46, 8, 200], angle: [-0.9, -1.6, 1.6], amount: [0.42, 0, 1] }, tints: { sky: '#bcd6ea' },
    glsl: `${AIR} ${FACING} vec2 g = turn(q, angle); float sheet = noise(vec2(g.y / size, 4.0)) * 0.7 + noise(vec2(g.y / size * 3.1, 9.0)) * 0.3;
      color = mix(color, above, smoothstep(1.0 - amount - 0.02, 1.0 - amount + 0.02, sheet + (1.0 - facing) * 0.35) * power * step(m.light, 1.0));` },
  skinGlow: { group: 'material', about: 'Skin: warm blood shows where light turns to shade, and shade never goes grey or black', params: { power: [0.32, 0, 1], at: [0.46, 0, 1], width: [0.24, 0.02, 0.6], lift: [0.46, 0, 1] }, tints: { warm: '#e8683c' },
    glsl: `float turn_ = 1.0 - smoothstep(0.0, width, abs(m.light - at)); color = max(color, m.base * mix(vec3(1.0), warm * 1.3 + 0.35, 0.35) * lift);
      color = mix(color, color * (0.75 + warm * 0.75) + m.base * warm * 0.14, turn_ * power);` },
  clothWeave: { group: 'material', about: 'Cloth: a twill that shows in the half light, and a soft nap along the edges', params: { gap: [4.2, 2, 20], thread: [0.16, 0, 0.6], nap: [0.16, 0, 0.6], angle: [0.7, -1.6, 1.6] },
    glsl: `${ON_THING} ${FACING} vec2 t = turn(s, angle); float half_ = 1.0 - smoothstep(0.10, 0.38, abs(m.light - 0.48));
      float row = abs(fract(t.y / gap + 0.25 * step(0.5, fract(t.x / gap * 0.5))) - 0.5) * 2.0;
      color *= 1.0 - thread * smoothstep(0.35, 0.75, row) * half_ * (1.0 - 0.8 * m.small); color += m.base * nap * pow(1.0 - facing, 2.0) * smoothstep(0.2, 0.6, m.light);` },
  hairStrands: { group: 'material', about: 'Hair: locks of slightly different colour, and a sheen broken into strands', params: { size: [3.4, 1, 20], vary: [0.26, 0, 1], sheen: [0.28, 0, 1], at: [0.46, -1, 1] }, tints: { light: '#9fb4d8' },
    glsl: `${ON_THING} float strand = noise(vec2(s.x / size, s.y / (size * 16.0))), lock_ = noise(vec2(s.x / (size * 6.0), s.y / (size * 40.0)) + 7.0);
      color *= 1.0 + (floor(strand * 3.0 + lock_ * 2.0) / 4.0 - 0.5) * vary; float band = 1.0 - smoothstep(0.05, 0.26, abs(m.normal.y - at + (lock_ - 0.5) * 0.3));
      color = mix(color, light * (0.35 + m.base), step(0.52, strand) * band * sheen * smoothstep(0.25, 0.6, m.light));` },
  stoneTooth: { group: 'material', about: 'Stone and concrete: pits, pale grains and a sponged tone that sit on the wall', params: { size: [2.2, 1, 20], pits: [0.10, 0, 1], sponge: [0.07, 0, 0.5] },
    glsl: `${ON_THING} float close_ = 1.0 - smoothstep(0.25, 0.8, m.far), grain = noise(s / size), wide = clouds(s / (size * 16.0));
      color *= 1.0 + (floor(wide * 5.0) / 4.0 - 0.5) * sponge; color *= 1.0 - pits * smoothstep(0.70, 0.84, grain) * close_; color += m.base * 0.5 * pits * step(grain, 0.13) * close_ * step(0.4, m.light);` },
  woodGrain: { group: 'material', about: 'Wood: long dark fibres that bend round knots', params: { size: [3.2, 1, 20], dark: [0.34, 0, 1], bend: [9, 0, 40] },
    glsl: `${ON_THING} vec2 long_ = abs(m.normal.x) > 0.55 ? s : s.yx; float at = long_.x + (noise(s / 60.0) - 0.5) * bend; float fibre = noise(vec2(at / size, long_.y / (size * 22.0)));
      color *= 1.0 - dark * (smoothstep(0.56, 0.62, fibre) * 0.7 + 0.3 * step(0.7, noise(vec2(at / (size * 5.0), long_.y / 160.0))));` },
  leatherCrease: { group: 'material', about: 'Leather: a broad worn sheen and fine creases', params: { size: [15, 4, 60], crease: [0.35, 0, 1], sheen: [0.35, 0, 1] }, tints: { light: '#ffe0c0' },
    glsl: `${ON_THING} float fold = abs(noise(s / size) + noise(s / size * 2.3 + 5.0) * 0.4 - 0.7); color *= 1.0 - crease * (1.0 - smoothstep(0.012, 0.035, fold)) * (1.0 - 0.8 * m.small);
      color = mix(color, light * (0.3 + m.base * 1.2), smoothstep(0.66, 0.9, m.light + (noise(q / 7.0) - 0.5) * 0.2) * sheen);` },
  rubberDust: { group: 'material', about: 'Rubber: flat and dull, grey with dust along its edges', params: { dust: [0.4, 0, 1], flat_: [0.4, 0, 1] }, tints: { grey: '#8d8790' },
    glsl: `${FACING} color = mix(color, m.base * mix(0.6, 1.0, smoothstep(0.2, 0.7, m.light)), flat_); color = mix(color, grey * (0.5 + 0.5 * m.light), pow(1.0 - facing, 2.0) * dust * (0.6 + 0.8 * noise(q / 5.0)));` },
  leafLight: { group: 'material', about: 'Leaves: light shines through them, so their shade is warm and yellow', params: { through: [0.55, 0, 1], dapple: [0.3, 0, 1], size: [11, 3, 60] }, tints: { glow_: '#d8e85a' },
    glsl: `color = mix(color, m.base * 0.55 + glow_ * (0.15 + brightness(m.base) * 0.6), through * (1.0 - smoothstep(0.2, 0.6, m.light)) * 0.7); color *= 1.0 + dapple * (step(0.6, noise(q / size)) - 0.35);` },
  paperTooth: { group: 'material', about: 'Paper and card: matt, with a tooth that catches the light', params: { size: [1.8, 0.8, 8], tooth: [0.10, 0, 0.5], warm: [0.12, 0, 0.5] },
    glsl: `${ON_THING} color *= 1.0 + (noise(s / size) - 0.5) * tooth * 2.0; color = mix(color, color * vec3(1.06, 1.0, 0.86), warm);` },
  wetStreaks: { group: 'material', about: 'Wet ground: lamps above it are pulled down into long broken streaks', params: { power: [0.8, 0, 2], long_: [26, 6, 90], ripple: [5, 1, 30] },
    glsl: `vec3 found = vec3(0.0); float row = floor(p.y / ripple), sway = (hash(vec2(row, 3.0)) - 0.5) * 10.0;
      for (int i = 1; i <= 10; i++) { vec4 seen = inkAt(m.px + vec2(sway, float(i) * long_) * uPixel); found = max(found, seen.rgb * step(1.5, seen.a) * (1.0 - float(i) / 12.0)); }
      color += found * power * step(0.35, hash(vec2(row, floor(p.x / 60.0)))) * smoothstep(0.0, 1.0, 1.0 - m.far);` },
};
