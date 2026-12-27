// Surfaces that shine, mirror or carry a current.
import { ink } from './surfaces-base.js';

const SURFACE = 'void surface(inout vec3 color, inout float glow, inout float id)';

export const LIGHT_SURFACES = {
  chrome: {
    about: 'Brushed chrome: a drawn landscape mirrored in hard steps, a jagged black horizon and star glints',
    uniforms: { uSkyTop: ink(0.10, 0.26, 0.66), uSkyLow: ink(0.80, 0.95, 1.0), uGround: ink(0.86, 0.42, 0.46), uHorizon: ink(0.07, 0.04, 0.18), uBrushed: 0.5 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 2.0;
  // Fine scratches smear the mirror along one direction.
  float scratch = noise(vec2(f.at.x * 3.0, f.at.y * 130.0)) - 0.5;
  bend(f, vec2(0.0, scratch * 0.20 * uBrushed * shows(f, 0.02)));
  // Panels are never quite flat, so even a plain side mirrors a bent picture.
  n = normalize(n + (vec3(noise3(f.p * 1.3 + 3.0), noise3(f.p * 1.3 + 9.0), noise3(f.p * 1.3 + 17.0)) - 0.5) * 0.55);
  vec3 r = reflect(-toEye(), n);
  float around = atan(r.x, r.z), hills = noise(vec2(around * 2.2 + 4.0, 1.0)) * 0.26 + noise(vec2(around * 7.0, 2.0)) * 0.10;
  float up = r.y - hills + 0.08;
  id = uId;
  if (up > 0.0) {
    float level = steps(up * 1.15, 5.0);
    color = mix(uSkyLow, uSkyTop, level);
    if (up < 0.09) color = vec3(1.0);
    // Two long clouds.
    if (abs(up - 0.42 - 0.08 * sin(around * 3.0)) < 0.035 * noise(vec2(around * 3.0, 5.0)) * 2.0) color = vec3(1.0);
  } else if (up > -0.20) { color = uHorizon; id = uId + 0.16; }
  else {
    float level = steps((-up - 0.20) * 1.3, 4.0);
    color = mix(uGround, mix(uGround, uSkyLow, 0.75), level);
    if (up > -0.25) color = mix(uHorizon, uGround, 0.5);
    id = uId + 0.06;
  }
  if (abs(scratch) > 0.30) color = mix(color, scratch > 0.0 ? vec3(1.0) : uHorizon, 0.22 * uBrushed * shows(f, 0.02));
  // The lamp itself: a hard spot with four rays.
  vec3 side = normalize(cross(key, vec3(0.0, 1.0, 0.01))), top = cross(side, key);
  vec2 g = abs(vec2(dot(r, side), dot(r, top)));
  if (dot(r, key) > 0.0 && (length(g) < 0.10 || g.x * g.y * 60.0 + max(g.x, g.y) < 0.36)) { color = vec3(1.0); glow = 0.7; }
}`,
  },

  neon: {
    about: 'A neon tube, for round and tube-shaped things: white-hot core, coloured gas, dark glass rim, painted-out gaps',
    uniforms: { uGas: ink(1.0, 0.12, 0.48), uCore: ink(1.0, 0.95, 0.90), uGapEvery: 0.8, uFlicker: 0.3 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  float facing = max(dot(n, toEye()), 0.0);
  id = uId;
  // Hot gas crawls through the tube in lumps.
  float t = drawnTime(), lump = noise3(f.p * 9.0 + vec3(0.0, t * 2.0, 0.0)) * 0.16;
  float heat = facing + lump - 0.08;
  color = heat > 0.86 ? uCore : heat > 0.70 ? mix(uGas, uCore, 0.55) : heat > 0.34 ? uGas : uGas * vec3(0.62, 0.45, 0.75);
  glow = heat > 0.34 ? 1.0 : 0.7;
  float place = f.p.y / uGapEvery, near = abs(fract(place) - 0.5) * uGapEvery;
  bool dying = hash(vec2(floor(place + 0.5), 7.0)) < uFlicker && hash(vec2(floor(t * 12.0), floor(place + 0.5))) < 0.35;
  if (dying) { color = uGas * 0.36; glow = 0.1; if (heat > 0.86) color = uGas * 0.7; }
  if (near < 0.035) { color = vec3(0.07, 0.04, 0.14); glow = 0.0; outline(f, id, 0.2, 0.05); }
  else if (near < 0.050) { color = vec3(0.75, 0.78, 0.95); glow = 0.0; outline(f, id, 0.1, 0.05); }
}`,
  },

  neonSign: {
    about: 'A sign board with bent neon tubes: arrow, waves and rings that switch on in turn and light the board in steps',
    uniforms: { uBoard: ink(0.13, 0.07, 0.26), uGasA: ink(1.0, 0.12, 0.48), uGasB: ink(0.10, 0.90, 1.0), uGasC: ink(1.0, 0.80, 0.16) },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 1.0;
  id = uId;
  float t = drawnTime(), shown = shows(f, 0.09);
  const vec2 SIZE = vec2(1.6, 1.6);
  vec2 cell = floor(f.at / SIZE + 0.5), p = (fract(f.at / SIZE + 0.5) - 0.5) * SIZE;
  float seed = hash(cell);
  // Three tubes per board, each a line bent into a shape.
  vec3 d;
  d.x = abs(boxAt(p, vec2(0.70), 0.18));
  if (seed < 0.34) {
    vec2 a = vec2(p.x, abs(p.y));
    d.y = min(segment(a, vec2(-0.45, 0.10), vec2(0.10, 0.10)), min(segment(a, vec2(0.10, 0.10), vec2(0.10, 0.32)), segment(a, vec2(0.10, 0.32), vec2(0.50, 0.0))));
    d.z = max(abs(p.y + 0.48 - 0.05 * sin(p.x * 22.0)) , abs(p.x) - 0.45);
  } else if (seed < 0.67) {
    d.y = abs(length(p) - 0.42);
    d.z = min(abs(length(p) - 0.27), min(segment(turn(p, 0.6), vec2(0.0), vec2(0.0, 0.2)), segment(turn(p, 2.6), vec2(0.0), vec2(0.0, 0.14))));
  } else {
    float y = p.y - 0.16 * sin(p.x * 9.0 + 1.0);
    d.y = max(min(abs(y - 0.2), abs(y + 0.2)), abs(p.x) - 0.48) * 0.7;
    d.z = max(abs(y), abs(p.x) - 0.48) * 0.7;
  }
  color = uBoard * (hash(floor(f.at / 0.1)) > 0.9 ? 1.25 : 1.0);
  vec3 spill = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 gas = i == 0 ? uGasA : i == 1 ? uGasB : uGasC;
    bool on = i == 0 || mod(floor(t * 1.5) + seed * 8.0, 3.0) > float(i) - 1.0;
    // Light falls on the board in flat rings.
    if (on) spill += gas * (d[i] < 0.09 ? 0.55 : d[i] < 0.16 ? 0.28 : d[i] < 0.26 ? 0.12 : 0.0);
  }
  color += spill;
  for (int i = 0; i < 3; i++) {
    vec3 gas = i == 0 ? uGasA : i == 1 ? uGasB : uGasC;
    bool on = i == 0 || mod(floor(t * 1.5) + seed * 8.0, 3.0) > float(i) - 1.0;
    if (d[i] > 0.036) continue;
    color = !on ? mix(vec3(0.55, 0.52, 0.72), gas, 0.25) : d[i] < 0.014 ? vec3(1.0, 0.97, 0.92) : gas;
    glow = on ? 1.0 : 0.0;
    outline(f, id, 0.24, 0.07);
  }
  vec2 rim = SIZE * 0.5 - abs(p);
  if (min(rim.x, rim.y) < 0.025) { color = vec3(0.50, 0.46, 0.72); glow = 0.0; outline(f, id, 0.12, 0.09); }
  color = mix(uBoard + (uGasA + uGasB) * 0.12, color, shown);
}`,
  },

  screen: {
    about: 'A wall of LED panels: square lamps, scrolling arrows, level bars and rings, dead lamps and a panel that lost its picture',
    uniforms: { uDark: ink(0.05, 0.03, 0.14), uInkA: ink(1.0, 0.16, 0.46), uInkB: ink(0.10, 0.88, 1.0), uInkC: ink(1.0, 0.84, 0.20), uLamp: 0.05 },
    glsl: /* glsl */`
vec3 screenPicture(vec2 q, float seed, float t) {
  // q is counted in lamps, 32 by 20 to a panel.
  vec3 back = seed < 0.4 ? uInkA : seed < 0.7 ? uInkB : uInkC, front = seed < 0.4 ? uInkC : seed < 0.7 ? uInkA : uInkB;
  float kind = fract(seed * 7.0);
  if (kind < 0.30) { float v = q.x + abs(q.y - 10.0) - floor(t * 14.0); return mod(v, 14.0) < 7.0 ? front : back * 0.20; }
  if (kind < 0.60) {
    float bar = floor(q.x / 4.0), high = 3.0 + 15.0 * hash(vec2(bar, floor(t * 6.0) + seed * 9.0));
    return q.y < high && mod(q.x, 4.0) < 3.0 ? (q.y > 14.0 ? uInkA : q.y > 9.0 ? uInkC : uInkB) : back * 0.12;
  }
  if (kind < 0.85) { float r = length(q - vec2(16.0, 10.0)) - t * 8.0; return mod(r, 9.0) < 4.5 ? back : front * 0.22; }
  return hash(q + floor(t * 12.0)) > 0.55 ? vec3(0.85, 0.88, 1.0) : uDark;
}
${SURFACE} {
  Face f = findFace();
  brushSize = 2.0;
  id = uId;
  float t = drawnTime(), shown = shows(f, uLamp);
  vec2 size = vec2(32.0, 20.0) * uLamp, panel = floor(f.at / size), g = f.at / uLamp, lamp = floor(g) - panel * vec2(32.0, 20.0);
  float seed = hash(panel);
  vec3 seen = screenPicture(lamp, seed, t);
  // A torn row slides sideways now and then.
  if (hash(vec2(floor(lamp.y / 3.0), floor(t * 5.0))) > 0.93) seen = screenPicture(lamp + vec2(9.0, 0.0), seed, t).gbr;
  bool dead = hash(floor(g) + 0.5) > 0.985;
  float d = boxAt(fract(g) - 0.5, vec2(0.38), 0.14);
  vec3 single = d < 0.0 && !dead ? (d < -0.22 ? mix(seen, vec3(1.0), 0.45) : seen) : uDark;
  color = mix(mix(uDark, seen, 0.80), single, shown);
  glow = brightness(seen) > 0.22 ? (shown > 0.5 && d > 0.0 ? 0.6 : 1.0) : 0.5;
  vec2 rim = size * 0.5 - abs(fract(f.at / size) - 0.5) * size;
  if (min(rim.x, rim.y) < 0.022) { color = uDark * 0.7; glow = 0.0; outline(f, id, 0.16, 0.12); }
}`,
  },

  circuit: {
    about: 'A circuit board: traces that turn at 45 degrees and carry pulses, gold pads, chips with legs',
    uniforms: { uBoard: ink(0.03, 0.34, 0.36), uTrace: ink(0.10, 0.62, 0.52), uGold: ink(1.0, 0.76, 0.24), uChip: ink(0.09, 0.06, 0.17), uPulse: ink(0.70, 1.0, 0.92) },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.8;
  id = uId;
  float t = drawnTime(), shown = shows(f, 0.045);
  color = uBoard * (noise(f.at * 1.5) > 0.5 ? 1.0 : 0.86);
  // Bundles of traces: every tile sends its three lanes straight on or round a corner.
  const float TILE = 0.30;
  vec2 g = f.at / TILE, cell = floor(g), q = fract(g) - 0.5;
  float pick = hash(cell);
  if (pick > 0.5) q.x = -q.x;
  float along, across;
  if (hash(cell + 9.0) < 0.4) { bool level = hash(cell + 4.0) < 0.5; across = level ? q.y : q.x; along = level ? q.x : q.y; }
  else {
    // The corner is cut at 45 degrees.
    vec2 c = q.x + q.y < 0.0 ? q + 0.5 : 0.5 - q;
    across = max(max(c.x, c.y), (c.x + c.y) * 0.7071 + 0.1464) - 0.5;
    along = c.x - c.y;
  }
  float lane = floor((across + 0.3) / 0.2), middle = abs(fract((across + 0.3) / 0.2) - 0.5) * 0.2;
  if (abs(across) < 0.3 && middle < 0.036) {
    float pulse = fract(along * 0.5 + dot(cell, vec2(0.37, 0.21)) + lane * 0.3 - t * 0.7);
    color = pulse < 0.14 ? uPulse : uTrace;
    glow = pulse < 0.14 ? 0.8 : 0.0;
    outline(f, id, 0.06, 0.022);
  }
  // Pads where a lane ends.
  vec3 pad = vec3(fract(g * 1.0 + 0.5) - 0.5, hash(floor(g + 0.5) + 2.0));
  float ring = length(pad.xy) * TILE;
  if (pad.z > 0.72 && ring < 0.050) { color = ring < 0.018 ? uChip : uGold; glow = 0.0; outline(f, id, 0.20, 0.08); }
  // Chips.
  vec4 b = blocks(f.at, vec2(1.5, 0.9), 0.5);
  vec2 half_ = vec2(0.22 + 0.16 * hash(b.zw), 0.15), at = b.xy - (hash2(b.zw + 3.0) - 0.5) * vec2(0.5, 0.3);
  if (hash(b.zw + 6.0) > 0.25) {
    float chip = boxAt(at, half_, 0.015);
    if (chip > 0.0 && abs(at.x) < half_.x - 0.02 && abs(at.y) < half_.y + 0.055 && fract(at.x / 0.05) < 0.5) { color = uGold; glow = 0.0; }
    if (chip < 0.0) {
      color = uChip;
      glow = 0.0;
      if (chip > -0.014) { color = mix(uChip, vec3(0.7, 0.7, 1.0), 0.55); }
      if (length(at - half_ * vec2(-0.75, 0.55)) < 0.018) color = uPulse;
      if (abs(at.y) < 0.045 && abs(at.x) < half_.x * 0.55 && fract(at.y / 0.03) > 0.45 && hash(vec2(floor(at.x / 0.02), floor(at.y / 0.03))) > 0.3) color = vec3(0.62, 0.60, 0.80);
      id = uId;
      outline(f, id, 0.30, 0.045);
    }
  }
  color = mix(mix(uBoard, uTrace, 0.35), color, shown);
  glow *= shown;
}`,
  },

  hologram: {
    about: 'A hologram: glowing rim, dark hollow body, crawling scan lines, colour plates that slip and rows that tear',
    uniforms: { uLight: ink(0.16, 0.92, 1.0), uSlip: ink(1.0, 0.20, 0.62), uHollow: ink(0.05, 0.05, 0.26), uLine: 0.045 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  float t = drawnTime(), shown = shows(f, uLine);
  float slab = floor(f.p.y / 0.13), torn = hash(vec2(slab, floor(t * 6.0)));
  float slide = torn > 0.84 ? (torn - 0.92) * 5.0 : 0.0;
  id = uId;
  // Turning the surface sideways in torn rows moves the whole picture there.
  vec3 eye = toEye(), side = normalize(cross(eye, vec3(0.0, 1.0, 0.01)));
  vec3 bent = normalize(n + side * slide);
  float rim = 1.0 - abs(dot(bent, eye)), slipped = 1.0 - abs(dot(normalize(bent + side * 0.22), eye));
  float level = rim + (noise3(f.p * 4.0 + t) - 0.5) * 0.14;
  color = level > 0.72 ? mix(uLight, vec3(1.0), 0.6) : level > 0.48 ? uLight : level > 0.28 ? mix(uHollow, uLight, 0.42) : mix(uHollow, uLight, 0.14);
  if (slipped > 0.62 && level < 0.72) color = mix(color, uSlip, 0.8);
  glow = level > 0.48 || slipped > 0.62 ? 1.0 : 0.6;
  // A net of measuring lines on the body.
  vec2 g = abs(fract(vec2(f.at.x + slide * 0.2, f.at.y) / 0.25) - 0.5);
  if (max(g.x, g.y) > 0.485) { color = mix(color, uLight, 0.75 * shows(f, 0.12)); }
  float line = fract(f.p.y / uLine + t * 0.8);
  if (line < 0.40) color = mix(color, uHollow * 0.5, 0.78 * shown);
  // A bright bar rolls through.
  float bar = fract(f.p.y * 0.55 - t * 0.35);
  if (bar < 0.05) { color = mix(color, vec3(0.90, 1.0, 1.0), 0.75); glow = 1.0; }
  if (torn > 0.95) { color = uSlip; glow = 1.0; }
  outline(f, id, 0.08 * step(0.84, torn), uLine);
}`,
  },
};
