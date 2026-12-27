// Layers built on other people's published work. Each names its source; licence texts are in THIRD-PARTY.md.
// The catalogue behind them, with what was left out and why, is research/shaders.md.
// `reads` in the comments counts texture reads per pixel.
const DARK = { from: [0.56, 0, 1], to: [0.16, 0, 1] };   // shade grows from `from` down to `to`
const amountFor = light => `(from < to ? smoothstep(from, to, ${light}) : falling(to, max(from, to + 0.001), ${light}))`;

// Which way the picture runs here, from 4 pairs of reads on a ring. `sides` is a statement that sets float d,
// the squared change between vec4 one and vec4 two. Leaves: float strong (0 even .. 1 one clear edge), vec2 bend
// (twice the angle of steepest change). A squared slope in 4 directions gives the structure tensor directly.
const flowFrom = (radius, sides) => `
  vec4 slopes = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    float a = float(i) * PI / 4.0; vec2 o = vec2(cos(a), sin(a)) * ${radius};
    vec4 one = inkAt(m.px + o), two = inkAt(m.px - o); float d; ${sides}
    slopes[i] = d;
  }
  float total = dot(slopes, vec4(0.5)) + 1e-5;
  vec2 bend = vec2(slopes.x - slopes.z, slopes.y - slopes.w) / total;
  float strong = clamp(length(bend), 0.0, 1.0);`;

// Where this pixel is on the object itself, and how fast that place changes over the page (4 more reads).
// The object's own grid repeats every 4 m, so marks are laid at 45 degrees with spacings of 4 / sqrt(2) / 2^n metres:
// only then does a pattern meet itself at the repeat. Leaves: vec2 on (metres), mat2 per (metres per design unit across
// and up the page), float least (the same along the direction that is not foreshortened; limited on grazing surfaces, or marks get thinner than a pixel).
const ON_SURFACE = `
  vec2 on = texture(tPlace, m.px / uSize).xy; mat2 per;
  for (int axis = 0; axis < 2; axis++) {
    vec2 o = axis == 0 ? vec2(2.0, 0.0) : vec2(0.0, 2.0);
    vec2 up = mod(texture(tPlace, (m.px + o) / uSize).xy - on + 2.0, 4.0) - 2.0, down = mod(on - texture(tPlace, (m.px - o) / uSize).xy + 2.0, 4.0) - 2.0;
    per[axis] = (dot(up, up) < dot(down, down) ? up : down) * 0.5 * uPixel;   // the side that does not cross an edge
  }
  float area = abs(determinant(per)), sum2 = dot(per[0], per[0]) + dot(per[1], per[1]);
  float most_ = sqrt(max(0.5 * (sum2 + sqrt(max(sum2 * sum2 - 4.0 * area * area, 0.0))), 1e-12)), least = max(area / most_, most_ * 0.35);
  const float UNIT = 2.8284271;   // 4 m / sqrt(2)
  float there = step(shapeAt(m.px).z, SKY * 0.9);   // the sky has no surface
`;

export const BORROWED_LAYERS = {
  // Anisotropic Kuwahara. Source: Garrett Gunnell (Acerola), Post-Processing, AnisotropicKuwahara.shader, MIT;
  // method by Kyprianidis, Kang and Doellner 2009. Kept: 8 sectors stretched along the edge, and the weight
  // 1 / (1 + (hardness * 1000 * variance)^(sharpness / 2)). Changed: one pass instead of four, 4 reads per sector
  // instead of every pixel, flow from 4 slopes instead of a blurred tensor, light filtered along with colour,
  // strokes follow slow noise where the picture is even, bristles added. 41 reads.
  kuwahara: { group: 'brush', about: 'Paint gathers into flat strokes along every edge', params: { size: [7, 2, 20], stretch: [1, 0, 2], sharpness: [8, 1, 18], hardness: [8, 1, 100], shade: [0.4, 0, 1], bristle: [0.16, 0, 0.6] }, tints: { shadow: '#5a4a9a' },
    glsl: `float reach = size * uPixel;
      ${flowFrom('reach * 0.6', 'vec4 gap = vec4(one.rgb - two.rgb, min(one.a, 1.0) - min(two.a, 1.0)); d = dot(gap, gap);')}
      float drift = clouds(q / 150.0) * 12.0; bend += vec2(cos(drift), sin(drift)) * 0.25;
      float along = 0.5 * atan(bend.y, bend.x) + PI * 0.5; vec2 dir = vec2(cos(along), sin(along));
      float longer = 1.0 + strong * stretch; vec4 sum = vec4(0.0); float weights = 0.0;
      for (int k = 0; k < 8; k++) {
        vec4 mean = vec4(0.0), square = vec4(0.0); float count = 0.0;
        for (int i = 0; i < 4; i++) {
          float a = float(k) * PI / 4.0 + (i == 1 ? -0.26 : i == 2 ? 0.26 : 0.0), r = i == 0 ? 0.32 : i == 3 ? 1.0 : 0.68;
          vec2 o = vec2(cos(a) * longer, sin(a) / longer) * r * reach;
          vec4 c = inkAt(m.px + dir * o.x + vec2(-dir.y, dir.x) * o.y); c.a = min(c.a, 1.0);
          float drawn = step(1e-5, c.r + c.g + c.b);   // pure black is empty sky
          mean += c * drawn; square += c * c * drawn; count += drawn;
        }
        mean /= max(count, 1.0); square /= max(count, 1.0);
        float w = 1.0 / (1.0 + pow(min(hardness * 1000.0 * dot(abs(square - mean * mean), vec4(1.0)) + 1e-4, 3000.0), 0.5 * sharpness)) * count * 0.25;
        sum += mean * w; weights += w;
      }
      sum /= max(weights, 1e-36);
      vec3 raw = inkAt(m.px).rgb, air = clamp(m.base / max(raw, vec3(0.04)), 0.0, 1.6);   // the scene's light colours
      vec3 painted = (color + (sum.rgb - raw) * air) * mix(vec3(1.0), mix(shadow, vec3(1.0), smoothstep(0.3, 0.5, sum.a)), shade);
      vec2 s = turn(q, -along); painted *= 1.0 + bristle * (noise(vec2(s.x / size * 0.7, s.y / 1.6)) - 0.5) * 2.0;
      color = mix(painted, color, max(step(1.9, m.light), step(raw.r + raw.g + raw.b, 1e-5)));` },

  // Extended difference of Gaussians along the flow. Source: Garrett Gunnell (Acerola), AcerolaFX_DifferenceOfGaussians.fx,
  // MIT; method by Winnemoeller, Kyprianidis and Olsen 2012. Kept: wide blur 1.6 times the narrow one, (1 + p) * narrow
  // - p * wide, tanh threshold. Changed: one pass with 9 reads across the edge on 3 rows along it, tone taken from
  // paint and light, `fill` splits solid blacks from lines. 35 reads.
  xdog: { group: 'line', about: 'Ink finds every change of tone and floods the darks', params: { size: [1.5, 0.5, 6], sharp: [9, 0, 60], edge: [0.3, 0, 1], soft: [14, 1, 60], fill: [1, 0, 1], byLight: [0.6, 0, 1] }, tints: { ink: '#120a26' },
    glsl: `${flowFrom('size * 1.5 * uPixel', 'd = mix(brightness(one.rgb - two.rgb), min(one.a, 1.0) - min(two.a, 1.0), byLight); d *= d;')}
      float over = strong < 0.01 ? 0.0 : 0.5 * atan(bend.y, bend.x); vec2 across = vec2(cos(over), sin(over)), down = vec2(-across.y, across.x);
      vec2 blur = vec2(0.0), weights = vec2(0.0);
      for (int j = -1; j <= 1; j++) for (int i = -4; i <= 4; i++) {
        float x = float(i) * 0.75;
        vec4 c = inkAt(m.px + (across * x + down * float(j) * 1.6) * size * uPixel); if (c.r + c.g + c.b < 1e-5) c = vec4(1.0);   // empty sky is blank paper
        vec2 w = exp(-x * x / (2.0 * vec2(1.0, 2.56))) * (j == 0 ? 1.0 : 0.5);
        blur += mix(brightness(c.rgb), min(c.a, 1.0), byLight) * w; weights += w;
      }
      blur /= weights;
      float value = mix(1.0, blur.x, fill) + sharp * (blur.x - blur.y);
      color = mix(color, ink, value >= edge ? 0.0 : min(-tanh(clamp(soft * (value - edge), -20.0, 20.0)), 1.0));` },

  // Suggestive contours. Method by DeCarlo, Finkelstein, Rusinkiewicz and Santella 2003, written here from the paper.
  // Forceflow/gpu_suggestive_contours (no licence stated) was read for comparison only. A line falls where the surface
  // is most turned away compared with its neighbours, looking along the view. 8 reads.
  suggested: { group: 'line', about: 'Folds drawn before they become an outline', params: { size: [2.2, 0.5, 8], depth: [0.035, 0.005, 0.3], solid: [1, 0, 1] }, tints: { ink: '#120a26' },
    glsl: `float tilt = length(m.normal), deep = shapeAt(m.px).z, here = sqrt(max(1.0 - tilt * tilt, 0.0)), dip = 1.0;
      vec2 way = m.normal / max(tilt, 1e-3) * size * uPixel;
      if (tilt > 0.12) for (int side = -1; side <= 1; side += 2) {
        float best = 0.0;
        for (int i = 1; i <= 3; i++) {
          vec4 s = shapeAt(m.px + way * float(side * i));
          best = max(best, (sqrt(max(1.0 - dot(s.xy, s.xy), 0.0)) - here) * step(abs(s.z - deep), deep * 0.03));
        }
        dip = min(dip, best);
      } else dip = 0.0;
      color = mix(color, ink, smoothstep(depth, depth * 1.6, dip) * solid * uLines * (1.0 - m.far));` },

  // Four-colour printing with whole dots. Sources: three.js HalftoneShader.js (MIT) for reading the picture at the centres
  // of the 4 nearest dots; VelkinaStudio/inkwell HalftoneEffect.js (MIT) for area-true dots and the angles 15, 75, 0, 45.
  // Changed: colour is multiplied like real ink on paper, near-solid dots grow until they close, dots melt together by
  // `gain`, plates slip separately, black is held back by `black`. 17 reads.
  plates: { group: 'screen', about: 'Printed in four inks: whole round dots, never cut', params: { size: [6, 2.5, 40], gain: [0.25, 0, 1], shade: [0.8, 0, 1], black: [0.7, 0, 1], slip: [0.8, 0, 12], uneven: [0.1, 0, 0.5] }, tints: { paper: '#fbf3df', shadow: '#5c55a8' },
    glsl: `color = paper * (1.0 - uneven * 0.35 * noise(p / 1.8));
      vec3 raw = inkAt(m.px).rgb, air = raw.r + raw.g + raw.b < 1e-5 ? vec3(1.0) : clamp(m.base / max(raw, vec3(0.04)), 0.0, 2.0);   // the scene's light colours
      for (int plate = 0; plate < 4; plate++) {
        float angle = plate == 0 ? 0.2618 : plate == 1 ? 1.309 : plate == 2 ? 0.0 : 0.7854;
        vec3 own = vec3(plate == 0, plate == 1, plate == 2);
        vec2 off = slip * vec2(cos(float(plate) * 1.9 + 0.4), sin(float(plate) * 1.9 + 0.4));
        vec2 g = turn(p - off, angle) / size, low = floor(g - 0.5) + 0.5; float field = 0.0, melt = mix(30.0, 7.0, gain);
        for (int i = 0; i < 4; i++) {
          vec2 c = low + vec2(i & 1, i >> 1); vec4 s = inkAt(turn(c * size, -angle) * uPixel);
          vec3 lit = clamp((s.r + s.g + s.b < 1e-5 ? m.base : s.rgb * air) * mix(vec3(1.0), mix(shadow, vec3(1.0), smoothstep(0.25, 0.6, s.a)), shade), 0.0, 1.0);
          vec3 need = 1.0 - lit; need.b = max(need.b - 0.35 * need.g, 0.0);   // magenta ink already takes some blue
          float k = min(need.r, min(need.g, need.b)) * black;
          float cover = clamp(plate == 3 ? k : (dot(need, own) - k) / max(1.0 - k, 0.05), 0.0, 1.0);
          float r = sqrt(cover / PI) * mix(1.0, 1.32, smoothstep(0.6, 0.95, cover)) * (1.0 + uneven * (hash(c + float(plate) * 7.0) - 0.5));
          field += step(0.012, cover) * exp(melt * (r - distance(g, c)));
        }
        float inside = log(max(field, 1e-6)) / melt, soft = 0.6 / (size * uPixel);
        vec3 through = plate == 0 ? vec3(0.02, 0.66, 0.90) : plate == 1 ? vec3(0.93, 0.12, 0.64) : plate == 2 ? vec3(1.0, 0.90, 0.08) : vec3(0.10, 0.08, 0.12);
        color *= mix(vec3(1.0), through, smoothstep(-soft, soft, inside) * uDots);
      }` },

  // Dots that melt like wet ink. Method seen in Maxime Heckel, "Shades of Halftone" (article CC BY-NC, so no code used)
  // and in the three.js halftone; written from scratch. Each dot reads the light at its own centre, so it stays round
  // where the light changes, and it never crosses the figure's edge. 18 reads.
  wetDots: { group: 'screen', about: 'Whole dots that run into each other', params: { size: [9, 3, 50], angle: [0.5, -1.6, 1.6], from: [0.6, 0, 1], to: [1, 0, 1], most: [0.8, 0, 1], melt: [0.5, 0, 1], own: [0.35, 0, 1] }, tints: { ink: '#fff7db' },
    glsl: `vec2 g = turn(q, angle) / size, home = floor(g); float hard = mix(40.0, 7.0, melt), field = 0.0, there;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = home + vec2(x, y) + 0.5, at = m.px + (turn(c * size, -angle) - q) * uPixel;
        there = shapeAt(at).z; if (float(isFigure(there)) != m.figure || there > SKY * 0.9) continue;
        float light = inkAt(at).a, amount = ${amountFor('light')} * most * step(light, 1.01);
        field += step(0.01, amount) * exp(hard * (sqrt(amount) * 0.68 - distance(g, c)));
      }
      float soft = 0.7 / (size * uPixel);
      color = mix(color, mix(ink, color, own), smoothstep(-soft, soft, log(max(field, 1e-6)) / hard) * uDots * step(m.light, 1.01));` },

  // Surface-stable fractal dots. Idea: Rune Skovbo Johansen, Dither3D (MPL-2.0, so no code used). Written from scratch:
  // his 3D texture and brightness ramp are replaced by a formula. Points sit on a grid whose spacing halves in steps;
  // as the surface comes nearer, three more dots grow into every gap one by one, and none ever jumps. 6 reads.
  stuckDots: { group: 'screen', about: 'Dots stay on the surface and multiply as it comes near', params: { size: [7, 2, 40], from: [0.6, 0, 1], to: [1, 0, 1], most: [0.75, 0, 1], own: [0.4, 0, 1] }, tints: { ink: '#fff7db' },
    glsl: `${ON_SURFACE}
      float amount = ${amountFor('m.light')} * most * step(m.light, 1.01), level = log2(size * least / UNIT), whole = min(floor(level), -1.0);
      float crowd = clamp(4.0 * exp2(-2.0 * (level - whole)), 1.0, 4.0), wide = UNIT * exp2(whole), mark = 0.0;   // crowd: dots per 2 x 2 places
      vec2 g = turn(on, PI / 4.0) / wide, home = floor(g + 0.5); mat2 flow = mat2(cos(PI / 4.0), sin(PI / 4.0), -sin(PI / 4.0), cos(PI / 4.0)) * per / wide;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = home + vec2(x, y), odd = mod(c, 2.0), d = g - c;
        float rank = odd.x + odd.y < 0.5 ? 0.0 : odd.x + odd.y > 1.5 ? 1.0 : odd.x > 0.5 ? 2.0 : 3.0;
        float grown = clamp(crowd - rank, 0.0, 1.0), r = sqrt(4.0 * amount * grown / (PI * crowd)), away = length(d);
        float soft = 0.7 * length((d / max(away, 1e-4)) * flow) / uPixel;
        mark = max(mark, falling(r - soft, r + soft, away) * step(soft * 0.5, r));
      }
      color = mix(color, mix(ink, color, own), mark * there * uDots);` },

  // Surface-stable hatching. Ideas: tonal art maps by Praun, Hoppe, Webb and Finkelstein 2001 (strokes of a light tone
  // stay in every darker tone) and the halving grid of the layer above. No code used. 6 reads.
  stuckHatch: { group: 'pen', about: 'Pen strokes stay on the surface; more grow in as it comes near', params: { gap: [7, 2, 40], ...DARK, cross: [1, 0, 1], long_: [9, 2, 40], rough: [0.5, 0, 1] }, tints: { ink: '#2a1148' },
    glsl: `${ON_SURFACE}
      float amount = ${amountFor('m.light')}, level = log2(gap * least / UNIT), whole = min(floor(level), -1.0), wide = UNIT * exp2(whole), crowd = clamp(2.0 * exp2(whole - level), 1.0, 2.0), mark = 0.0;
      for (int set_ = 0; set_ < 2; set_++) {
        float dark = set_ == 0 ? amount : smoothstep(0.55, 1.15, amount) * cross;
        if (dark < 0.02) continue;
        float angle = set_ == 0 ? PI / 4.0 : -PI / 4.0; vec2 g = turn(on, angle) / wide; mat2 flow = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * per / wide;
        float home = floor(g.y + 0.5), soft = 0.7 * length(vec2(flow[0].y, flow[1].y)) / uPixel;
        for (int i = -1; i <= 1; i++) {
          float row = home + float(i), grown = mod(row, 2.0) < 0.5 ? 1.0 : clamp(crowd - 1.0, 0.0, 1.0);
          // The pen presses and lifts along each stroke, at places fixed to the surface.
          float press = 1.0 + rough * (noise(vec2(g.x / long_, row * 7.3)) - 0.6) * 1.6;
          float half_ = dark * grown * press / crowd * 1.1, sway = (noise(vec2(g.x / long_ * 0.6, row * 3.1 + 40.0)) - 0.5) * 0.35 * rough;
          mark = max(mark, falling(half_ - soft, half_ + soft, abs(g.y - row - sway)) * step(soft * 0.5, half_));
        }
      }
      color = mix(color, ink, mark * there * uHatch);` },

  // Ink bleed. Source: youjzz-git/ghostty-atelier, bleed.glsl, MIT: blur how much ink is near, push the edge about with
  // paper noise, cut it hard, and draw a darker line where it dried. Changed: ink here is deep shade and outlines instead
  // of text, one pass of 16 places instead of three passes, fibres pull the edge into feathers, flat colours. 33 reads.
  bleed: { group: 'ink', about: 'Ink soaks out of lines and shade into wet paper', params: { size: [15, 3, 60], edge: [0.2, 0, 1], lines: [0.8, 0, 1], feather: [0.5, 0, 1], rim: [0.6, 0, 1], creep: [0.15, 0, 1] }, tints: { ink: '#120a26', thin: '#6a5aa8' },
    glsl: `vec4 mine = shapeAt(m.px); float dark = 0.0, crossed = 0.0, weights = 0.0;
      for (int i = 0; i < 16; i++) {
        float r = sqrt((float(i) + 0.5) / 16.0), a = float(i) * 2.399963, w = 1.0 - r * 0.7;
        vec2 at = m.px + vec2(cos(a), sin(a)) * r * size * uPixel; vec4 s = shapeAt(at);
        dark += w * step(inkAt(at).a, edge) * step(s.z, SKY * 0.9); crossed += w * step(0.06, abs(s.z - mine.z) / mine.z + 3.0 * abs(s.w - mine.w)); weights += w;
      }
      float near_ = max(dark, crossed * 1.3 * lines * uLines * (1.0 - m.far)) / weights;
      float vein = noise(turn(q, 0.5) / vec2(size * 0.7, 2.6) + uStep * creep) * 0.5 + noise(turn(q, -0.9) / vec2(size * 0.5, 2.2)) * 0.5;
      float wet = near_ + (vein - 0.5) * feather * 0.7 * step(0.001, near_) + (clouds(q / size) - 0.5) * 0.3 * feather * step(0.001, near_);
      color = mix(color, color * mix(vec3(1.0), thin * 1.25, 0.75), smoothstep(0.20, 0.23, wet));
      color = mix(color, color * thin, falling(0.0, 0.035, abs(wet - 0.225)) * rim);
      color = mix(color, ink, smoothstep(0.46, 0.50, wet));` },
};
