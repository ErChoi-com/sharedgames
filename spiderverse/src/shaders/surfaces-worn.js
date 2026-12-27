// Surfaces that are worn or alive: cloth, leather, skin and hair. Sizes are real, so they suit a figure.
import { ink } from './surfaces-base.js';

const SURFACE = 'void surface(inout vec3 color, inout float glow, inout float id)';

const STITCHES = /* glsl */`
/** A row of thread stitches along x at y = 0. Below 0 on the thread. */
float stitches(vec2 p, float length_, float thick) {
  p.x = (fract(p.x / length_) - 0.5) * length_;
  return segment(p, vec2(-length_ * 0.28, 0.0), vec2(length_ * 0.28, 0.0)) - thick;
}`;

export const WORN_SURFACES = {
  wool: {
    about: 'Hand-knitted wool: every V stitch is there, with a jacquard band of peaks and diamonds',
    uniforms: { uYarn: ink(1.0, 0.66, 0.10), uPatternA: ink(0.98, 0.93, 0.82), uPatternB: ink(0.94, 0.16, 0.36), uStitch: 0.022 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.12;
  id = uId;
  float shown = shows(f, uStitch);
  vec2 g = f.at / uStitch, cell;
  cell.x = floor(g.x);
  float x = fract(g.x) - 0.5;
  // The two legs of a stitch rise from the middle, so rows are read along a V.
  float up = g.y * 1.15 - abs(x) * 1.25;
  cell.y = floor(up);
  float y = fract(up) - 0.5;
  // The pattern is counted in stitches, as on a knitting chart.
  float row = mod(cell.y, 36.0), column = mod(cell.x, 12.0) - 6.0;
  color = uYarn;
  float peak = abs(column + 0.5);
  if (row < 2.0 || (row > 18.0 && row < 21.0)) color = uPatternB;
  else if (row < 9.0) { if (row - 2.0 < peak + 0.6) color = uPatternB; else color = uPatternA; }
  else if (row < 18.0) { color = uPatternA; if (peak + abs(row - 13.0) < 4.0) color = uPatternB; if (peak + abs(row - 13.0) < 1.6) color = uYarn; }
  vec3 yarn = color;
  float leg = length(vec2((abs(x) - 0.25) * 3.6, y * 1.7));
  color *= leg > 0.84 ? 0.42 : leg > 0.60 ? 0.78 : 1.0;
  // Twist of the thread.
  if (leg < 0.62 && fract(up * 2.0 + x * 5.0 * sign(x)) < 0.22) color *= 0.86;
  if (leg < 0.34) color = mix(color, vec3(1.0, 0.98, 0.90), 0.35);
  bend(f, vec2((abs(x) - 0.25) * sign(x) * 3.0, y * 1.5) * shown);
  color = mix(yarn * 0.86, color, shown);
  // A raised rib every few stitches, still readable from afar.
  float rib = abs(fract(g.x / 12.0) - 0.5) * 12.0;
  if (rib > 5.4) { color = mix(color, yarn * 0.55, shows(f, uStitch * 3.0)); }
}`,
  },

  denim: {
    about: 'Denim: slanted twill, washed-out creases, flat-felled seams with two rows of orange thread and rivets',
    uniforms: { uCloth: ink(0.16, 0.26, 0.62), uFaded: ink(0.60, 0.74, 0.96), uThread: ink(1.0, 0.56, 0.12), uSeams: 0.34, uWash: 0.5 },
    glsl: /* glsl */`${STITCHES}
${SURFACE} {
  Face f = findFace();
  brushSize = 0.16;
  id = uId;
  float shown = shows(f, 0.012);
  float x = (fract(f.at.x / uSeams + 0.5) - 0.5) * uSeams;
  color = uCloth;
  // Creases rub pale along their backs.
  float crease = clouds(vec2(f.at.x * 5.0 + f.at.y * 3.0, f.at.y * 13.0));
  float worn = clouds(f.at * 4.0 + 4.0) + uWash * 0.5 - 0.62 + (crease > 0.58 ? 0.12 : 0.0);
  worn += falling(0.012, 0.030, abs(abs(x) - 0.024)) * (noise(f.at * vec2(20.0, 45.0)) - 0.3) * 0.4;
  if (worn > 0.0) color = mix(uCloth, uFaded, worn > 0.13 ? 0.85 : worn > 0.05 ? 0.55 : 0.28);
  if (abs(crease - 0.5) < 0.012) color = uCloth * 0.45;
  bend(f, vec2(0.25, 1.0) * (crease - 0.5) * 2.2 * shows(f, 0.05));
  float twill = fract((f.at.x + f.at.y) / 0.0075);
  if (twill < 0.38) color = mix(color, mix(color, uFaded, 0.55), shown);
  else if (fract((f.at.y - f.at.x) / 0.0075) < 0.25) color *= mix(1.0, 0.72, shown);
  if (abs(x) < 0.024) {
    // The fold of the seam: a raised strip, puckered by its thread.
    bend(f, vec2(x * 30.0, sin(f.at.y / 0.022 * 2.0 * PI) * 0.5) * shows(f, 0.02));
    outline(f, id, 0.16, 0.03);
    float thread = min(stitches(vec2(f.at.y, x - 0.014), 0.022, 0.0026), stitches(vec2(f.at.y, x + 0.014), 0.022, 0.0026));
    if (thread < 0.0) color = mix(color, uThread, shows(f, 0.012));
  }
  vec2 rivet = vec2(x, (fract(f.at.y / 0.30) - 0.5) * 0.30);
  if (length(rivet) < 0.013) {
    color = length(rivet) < 0.005 ? uThread * 0.5 : length(rivet - vec2(-0.004, 0.005)) < 0.0035 ? vec3(1.0, 0.96, 0.8) : uThread;
    outline(f, id, 0.30, 0.02);
  }
}`,
  },

  leather: {
    about: 'Worn leather: grain of small plates, deep folded creases, scuffed edges, oily stepped shine and a sewn seam',
    uniforms: { uHide: ink(0.46, 0.14, 0.20), uCrease: ink(0.13, 0.03, 0.14), uScuff: ink(0.90, 0.50, 0.30), uShine: 0.7 },
    glsl: /* glsl */`${STITCHES}
${SURFACE} {
  Face f = findFace();
  brushSize = 0.16;
  id = uId;
  float shown = shows(f, 0.012), folds = shows(f, 0.05);
  // Creases fan out: long, nearly level, forking.
  vec2 p = f.at + (vec2(noise(f.at * 9.0), noise(f.at * 9.0 + 5.0)) - 0.5) * 0.07;
  vec2 fold = vec2(p.x * 4.5, p.y * 11.0);
  float level = clouds(fold), deep = abs(level - 0.5), above = clouds(fold + vec2(0.0, 0.16));
  bend(f, vec2(0.0, (above - level) * 9.0) * folds);
  color = uHide * (noise(f.at * 7.0) > 0.55 ? 1.12 : 0.92);
  vec3 grain = cells(p / 0.011);
  if (grain.y < 0.16) color *= mix(1.0, 0.62, shown);
  else if (grain.z > 0.75) color *= mix(1.0, 1.22, shown);
  // Oil shine in two hard steps, broken by the folds.
  float gloss = dot(reflect(-toEye(), n), key);
  if (gloss > 0.60) color = mix(color, vec3(1.0, 0.72, 0.62), 0.42 * uShine);
  if (gloss > 0.84) color = mix(color, vec3(1.0, 0.96, 0.90), uShine);
  if (deep > 0.13 && level > 0.5 && noise(f.at * 60.0) > 0.52) color = mix(color, uScuff, 0.65 * folds);
  float width = 0.030 * smoothstep(0.35, 0.7, noise(f.at * 5.0 + 8.0));
  if (deep < width) { color = uCrease; outline(f, id, 0.24, 0.02); }
  float x = (fract(f.at.x / 0.42 + 0.5) - 0.5) * 0.42;
  if (abs(x) < 0.0022) { color = uCrease; }
  bend(f, vec2(falling(0.0, 0.016, abs(x)) * -sign(x) * 1.1, 0.0) * folds);
  if (stitches(vec2(f.at.y, abs(x) - 0.012), 0.018, 0.0022) < 0.0) color = mix(color, uScuff * 1.1, shown);
}`,
  },

  nylon: {
    about: 'A quilted puffer: fat shiny channels, puckers that pull at each seam, sharp white shine',
    uniforms: { uNylon: ink(0.98, 0.32, 0.10), uShadow: ink(0.34, 0.04, 0.30), uShineInk: ink(1.0, 0.95, 0.84), uChannel: 0.12 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.22;
  id = uId;
  float shown = shows(f, uChannel * 0.4);
  float sag = (noise(vec2(f.at.x * 5.0, floor(f.at.y / uChannel))) - 0.5) * 0.018;
  float g = (f.at.y + sag) / uChannel, row = floor(g), y = fract(g) - 0.5, rim = 0.5 - abs(y);
  // Puckers: short folds that start at the seam and die out in the padding.
  float x = f.at.x / 0.034 + noise(vec2(f.at.x * 14.0, row)) * 1.6 + hash(vec2(row + step(0.0, y), 3.0)) * 9.0, pleat = floor(x);
  float reach = 0.08 + 0.26 * hash(vec2(pleat, row + step(0.0, y)));
  float pull = falling(reach * 0.4, reach, rim);
  float roll = y * 2.0;
  bend(f, vec2(sin(fract(x) * 2.0 * PI) * 0.45 * pull, roll * abs(roll) * 2.4) * shown);
  color = uNylon * (hash(vec2(row, 1.0)) > 0.5 ? 1.0 : 0.94);
  float light = dot(n, key) * 0.5 + 0.5;
  if (light < 0.46) color = mix(uNylon, uShadow, 0.45);
  if (abs(fract(x) - 0.5) < 0.15 * (1.0 - rim / reach) * step(0.16, reach)) color = mix(color, uShadow, 0.7 * shown);
  // The shine is a long bent stroke on the upper half of each channel, broken where a pucker crosses.
  float stroke = abs(y - 0.20 - 0.05 * sin(f.at.x * 21.0 + row)) - 0.050 * smoothstep(0.30, 0.62, noise(vec2(f.at.x * 11.0, row * 5.0)));
  if (stroke < 0.0) color = mix(color, uShineInk, shown);
  if (light > 0.90) color = mix(color, uShineInk, 0.55);
  if (rim < 0.022) color = uShadow;
  color = mix(mix(uNylon, uShadow, 0.18), color, shown);
}`,
  },

  skin: {
    about: 'Skin as a comic inker sees it: flat tones, a warm terminator, freckles, and contour strokes that wrap the form',
    uniforms: { uSkin: ink(0.80, 0.50, 0.36), uBlush: ink(0.98, 0.36, 0.34), uInk: ink(0.20, 0.05, 0.16), uGap: 0.022, uFreckles: 0.5, uStrokes: 1 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.10;
  id = uId;
  float light = dot(n, key) * 0.5 + 0.5 + (noise3(f.p * 26.0) - 0.5) * 0.05;
  color = uSkin;
  if (noise3(f.p * 7.0 + 2.0) > 0.60) color = mix(uSkin, uBlush, 0.28);
  if (light > 0.80) color = mix(color, vec3(1.0, 0.88, 0.68), 0.55);
  // Blood shows where light turns to shade.
  if (light < 0.54) color = mix(color, uBlush, 0.42);
  if (light < 0.44) color = mix(uSkin, uInk, 0.36);
  float shown = shows(f, uGap * 0.7);
  vec3 spot = cells(f.at / 0.030);
  if (spot.z < uFreckles * 0.5 && spot.x < 0.13 + spot.z * 0.2 && light > 0.44) color = mix(color, mix(uSkin, uInk, 0.42), shows(f, 0.012));
  // Strokes cut across the form like slices, swell in the shade and end in a point toward the light.
  vec3 way = normalize(vec3(0.28, 1.0, 0.22));
  float slice = (dot(f.p, way) + (noise3(f.p * 9.0) - 0.5) * 0.014) / uGap, number = floor(slice);
  float start = 0.44 + 0.16 * hash(vec2(number, 1.0)), swell = smoothstep(0.0, 0.26, start - light);
  float facing = dot(n, toEye());
  swell *= step(0.18, noise(vec2(number * 3.0, (f.p.x + f.p.z) * 9.0)));
  if (abs(fract(slice) - 0.5) < 0.26 * swell && facing > 0.06) color = mix(color, uInk, shown * uStrokes);
  // A few single strokes ride on the lit side, where a muscle would end.
  float lone = abs(fract(slice / 7.0) - 0.5) * 7.0 - 0.13 * smoothstep(0.55, 0.75, noise3(f.p * 12.0 + 30.0));
  if (lone < 0.0 && light > start) color = mix(color, uInk, 0.8 * shown * uStrokes);
}`,
  },

  hair: {
    about: 'Hair in locks: strands that follow the fall, black gaps, and one jagged hard band of light',
    uniforms: { uHair: ink(0.26, 0.12, 0.42), uDark: ink(0.07, 0.03, 0.16), uLight: ink(0.46, 0.88, 1.0), uStrand: 0.006, uCurl: 0.5 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.14;
  id = uId;
  // Strands fall along the object's height and wave together.
  // They are counted round the object's height, so they meet in a crown at the top.
  vec3 p = f.p;
  float around = atan(p.x, p.z) * 0.11, wave = (noise(vec2(around * 16.0, p.y * 9.0)) - 0.5) * 0.05 * uCurl + sin(p.y * 22.0 + around * 14.0) * 0.010 * uCurl;
  float place = (around + wave) / (uStrand * 5.0), lockAt = place + noise(vec2(place * 0.7, p.y * 3.0)) * 0.8, lock_ = floor(lockAt);
  float strand = noise(vec2((around + wave * 1.3) / uStrand * 1.4, p.y * 6.0));
  float shown = shows(f, uStrand * 1.4), locks = shows(f, uStrand * 5.0);
  vec3 fall = toWorld * vec3(0.0, -1.0, 0.0);
  fall = normalize(fall - n * dot(fall, n) + 1e-5);
  color = uHair * (0.76 + 0.16 * mod(lock_, 4.0));
  if (strand > 0.64) color = mix(color, uHair * 1.9 + 0.05, 0.8 * shown);
  if (strand < 0.34) color = mix(color, uDark, 0.75 * shown);
  // A lock is lit in its middle and closes to a black gap that opens and shuts along the way.
  float between = abs(fract(lockAt) - 0.5);
  if (between > 0.36) color = mix(color, uDark, 0.35 * locks);
  if (between > 0.49 - 0.09 * noise(vec2(lock_ * 5.0, p.y * 14.0))) color = mix(color, uDark, locks);
  // Light runs across the strands; every lock shifts it a little, which makes the edge jagged.
  float jag = (hash(vec2(lock_, 3.0)) - 0.5) * 0.24 + (strand - 0.5) * 0.30;
  vec3 half_ = normalize(key + toEye());
  float across = dot(fall, half_) + 0.10 + jag;
  if (abs(across) < 0.085) color = mix(uHair, uLight, 0.80);
  if (abs(across) < 0.040) { color = mix(uLight, vec3(1.0), 0.75); relight(0.5); }
  if (abs(across - 0.34) < 0.030) color = mix(color, uLight, 0.45);
}`,
  },

  parchment: {
    about: 'Parchment cloth: coarse weave, stains, burnt edges round holes, faded drawings of circles and measures',
    uniforms: { uCloth: ink(0.92, 0.78, 0.54), uStain: ink(0.66, 0.42, 0.24), uInk: ink(0.30, 0.14, 0.10), uBurnt: 0.35, uWeave: 0.007, uSheet: 0.5 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.35;
  id = uId;
  float shown = shows(f, uWeave), drawn = shows(f, uSheet * 0.03);
  color = uCloth;
  float age = clouds(f.at * 3.0 + 2.0);
  if (age > 0.56) color = mix(uCloth, uStain, 0.30);
  if (abs(age - 0.56) < 0.006) color = mix(uCloth, uStain, 0.65);
  // Threads go over and under; some are thicker.
  vec2 g = f.at / uWeave, cell = floor(g), q = abs(fract(g) - 0.5);
  bool over = mod(cell.x + cell.y, 2.0) < 0.5;
  float slub = over ? hash(vec2(cell.x, 1.0)) : hash(vec2(cell.y, 2.0));
  float side = over ? q.x : q.y, dive = over ? q.y : q.x;
  color *= mix(1.0, side > 0.38 ? 0.70 : dive > 0.40 ? 0.82 : slub > 0.82 ? 1.12 : 1.0, shown);
  // Measured drawings, one to a sheet: circles, a leaning square, rays and notes.
  vec2 sheet = floor(f.at / uSheet + 0.5), p = (fract(f.at / uSheet + 0.5) - 0.5) * 1.1;
  float seed = hash(sheet), r = length(p), a = atan(p.y, p.x), pen = 0.0045 + 0.005 * noise(f.at * 30.0);
  float line = min(abs(r - 0.34), abs(r - 0.21 - seed * 0.05));
  vec2 s = turn(p, seed * 1.5);
  line = min(line, abs(boxAt(s, vec2(0.27), 0.0)));
  line = min(line, max(min(abs(p.x), abs(p.y)), r - 0.44));
  line = min(line, max(abs(fract(a / PI * 12.0) - 0.5) * r * PI / 12.0, abs(r - 0.37) - 0.02));
  line = min(line, abs(length(s - vec2(0.21, 0.0)) - 0.10));
  float notes = abs(fract(p.y / 0.03) - 0.5) * 0.03 + (noise(vec2(p.x * 90.0, floor(p.y / 0.03))) - 0.5) * 0.02;
  if (p.x > 0.36 && p.x < 0.50 && abs(p.y) > 0.28 && noise(vec2(p.x * 40.0, floor(p.y / 0.03) * 3.0)) > 0.35) line = min(line, abs(notes));
  if (line < pen && noise(f.at * 8.0 + 60.0) > 0.26) color = mix(color, uInk, 0.82 * drawn);
  // Burns eat in from weak places: black rim, brown glow, nothing inside.
  float burn = clouds(f.at * 2.6 + 31.0) + (noise(f.at * 40.0) - 0.5) * 0.10 - (1.0 - uBurnt * 0.95);
  if (burn > -0.055) color = mix(color, uStain * 0.8, 0.7);
  if (burn > -0.022) color = uInk * 0.6;
  if (burn > 0.0) { color = vec3(0.06, 0.03, 0.10); outline(f, id, 0.26, uSheet * 0.03); relight(-0.8); }
  bend(f, (vec2(noise(f.at * 3.0), noise(f.at * 3.0 + 7.0)) - 0.5) * 0.9);
}`,
  },
};
