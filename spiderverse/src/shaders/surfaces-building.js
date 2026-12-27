// Surfaces for buildings and streets.
import { ink } from './surfaces-base.js';

const SURFACE = 'void surface(inout vec3 color, inout float glow, inout float id)';

// Shared by dry and wet streets.
const ROAD_PAINT = /* glsl */`
/** Distance to the painted marks on a road that runs along at.y: a dashed line, an edge line and an arrow. */
float roadPaint(vec2 at) {
  vec2 q = vec2(mod(at.x + 1.75, 3.5) - 1.75, mod(at.y + 4.0, 8.0) - 4.0);
  float dash = boxAt(q - vec2(-1.55, 0.0), vec2(0.09, 1.3), 0.0);
  vec2 a = q - vec2(0.15, 0.2);
  float head = max(abs(a.x) + (a.y - 1.6) * 0.62, 0.55 - a.y) * 0.8;
  float arrow = min(boxAt(a + vec2(0.0, 0.5), vec2(0.11, 1.15), 0.0), head);
  return min(dash, arrow);
}`;

// Turns a plain wall into the front of a house. Off unless uBays is set, so that props and floors stay plain.
const FACADE_UNIFORMS = {
  uBays: 0,                            // metres from window to window; 0 leaves the wall plain
  uOpening: 0.52,                      // how much of a bay is window
  uLit: 0.12,                          // share of windows with light in them
  uPane: ink(0.17, 0.22, 0.46),
  uLampA: ink(1.0, 0.76, 0.22), uLampB: ink(1.0, 0.30, 0.54), uLampC: ink(0.20, 0.90, 1.0),
};
const FACADE = /* glsl */`
void facade(Face f, inout vec3 color, inout float glow, inout float id) {
  if (uBays <= 0.0 || abs(f.up.y) < 0.5) return;
  const float STOREY = 4.0, BLOCK = 5.0;
  vec3 wall = color;
  vec3 pale = min(wall * 1.22 + 0.05, 1.0), dark = wall * vec3(0.50, 0.42, 0.66);
  float bay = floor(f.at.x / uBays), storey = floor(f.at.y / STOREY);
  vec2 p = vec2((fract(f.at.x / uBays) - 0.5) * uBays, (fract(f.at.y / STOREY) - 0.5) * STOREY);
  float up = p.y + STOREY * 0.5;
  bool cornice = mod(storey, BLOCK) < 0.5, pier = mod(bay, 4.0) < 0.5;
  // Broad parts first: they are what is left of a house from far away.
  float edge = p.x + uBays * 0.5;
  if (pier && edge < 0.55) color = mix(color, edge < 0.38 ? pale : dark, shows(f, 0.5));
  if (up < 0.30) color = mix(color, pale, shows(f, 0.4));
  if (up > STOREY - 0.22) color = mix(color, dark, shows(f, 0.3));
  if (cornice && up < 0.95) {
    float tooth = step(0.5, fract(f.at.x / 0.5));
    color = mix(color, up > 0.70 ? pale : up > 0.45 ? mix(pale, dark, tooth * shows(f, 0.25)) : wall * 0.86, shows(f, 0.9));
    outline(f, id, 0.05, 0.9);
  }
  // Windows: a reveal in shadow, a pale sill, two panes and a bar.
  vec2 half_ = vec2(uBays * uOpening * 0.5, 0.98), w = p - vec2(0.0, 0.22);
  float frame = boxAt(w, half_ + 0.14, 0.0), hole = boxAt(w, half_, 0.0);
  float shown = shows(f, uBays * uOpening * 0.6);
  float seed = hash(vec2(bay, storey) + 0.5);
  if (frame < 0.0 && !(cornice && up < 0.95)) {
    bool lit = seed * 0.65 + hash(vec2(storey, 7.0)) * 0.35 < uLit;
    vec3 lamp = hash(vec2(storey, bay + 9.0)) < 0.5 ? uLampA : fract(seed * 13.0) < 0.5 ? uLampB : uLampC;
    vec3 seen = w.y < -half_.y ? pale : mix(wall, pale, 0.5);
    float shine = 0.0;
    // The bricks end here: no relief and no lines of theirs on the frame or the glass.
    n = normalize(mix(n, f.flat_, shown));
    id = mix(id, uId, step(0.5, shown));
    made = shown > 0.5 ? hole < 0.0 ? MADE_GLASS : MADE_PAINT : made;
    if (hole < 0.0) {
      seen = room(w / half_ * 0.5 + 0.5, vec3(half_ * 2.0, 2.4), sightInto(f), seed * 91.0, lit ? lamp : uPane * 1.2, shine);
      if (!lit) {
        // Dark glass mirrors the sky in slanted steps.
        shine = 0.0;
        float slant = fract((w.x * 0.6 + w.y) * 0.45 + seed);
        seen = mix(uPane, seen, 0.25);
        if (slant < 0.22 && fract(seed * 7.0) < 0.4) seen = mix(seen, vec3(0.62, 0.78, 0.98), 0.34);
      }
      bool reveal = w.y > half_.y - 0.16 || w.x < -half_.x + 0.10;
      if (reveal) { seen = mix(seen, dark * 0.6, 0.8); shine *= 0.3; }
      if (min(abs(w.x), abs(w.y - 0.35)) < 0.045) { seen = mix(seen, mix(wall, dark, 0.6), shows(f, 0.09)); shine *= 0.6; }
      outline(f, id, 0.10, 1.0);
    }
    color = mix(color, seen, shown);
    glow = mix(glow, shine, shown);
  }
  // Too small for windows: their mean tone, floor by floor.
  color = mix(mix(wall, mix(uPane, uLampA, uLit), uOpening * 0.35), color, max(shown, 0.0));
}`;

export const BUILDING_SURFACES = {
  cityWall: {
    about: 'A house front seen from far away: small windows in rows, piers, floor bands, a pale cornice, tarred roofs and a few lit rooms',
    uniforms: { uWall: ink(0.62, 0.42, 0.36), uPane: ink(0.20, 0.20, 0.26), uRoof: ink(0.46, 0.42, 0.42), uLamp: ink(1.0, 0.80, 0.46), uLit: 0.06, uBay: 2.3 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 3.0;
  id = uId;
  vec2 lot = floor(vWorld.xz / 13.0);
  // Neighbours in the same brick still differ a little, and every wall is dustier near the street.
  color = uWall * (0.84 + 0.32 * hash(lot + 3.0));
  if (abs(f.up.y) < 0.5) {
    color = mix(uRoof, uWall, 0.25) * (0.85 + 0.3 * hash(lot + 8.0)) * (0.94 + 0.12 * step(0.5, clouds(f.at * 0.5)));
    return;
  }
  const float STOREY = 3.3;
  float across = uBay * (0.85 + 0.5 * hash(lot + 5.0));
  vec2 cell = floor(f.at / vec2(across, STOREY)), at = fract(f.at / vec2(across, STOREY));
  float small = shows(f, 1.1), seed = hash(cell + lot);
  vec3 pale = min(color * 1.25 + 0.04, 1.0), wall = color;
  bool office = hash(lot + 11.0) < 0.22;   // some houses have bands of glass instead of holes
  vec2 half_ = office ? vec2(0.47, 0.30) : vec2(0.25, 0.29);
  vec2 off = abs(at - vec2(0.5, 0.52)) - half_;
  bool lit = seed < uLit;
  vec3 pane = lit ? uLamp : uPane * (0.75 + 0.7 * hash(cell + 21.0));
  if (at.y < 0.10) color = mix(color, pale, 0.5 * shows(f, 0.5));
  if (max(off.x, off.y) < 0.0) {
    if (small > 0.5) made = MADE_GLASS;
    color = at.y > 0.52 + half_.y - 0.10 ? pane * 0.45 : pane;
    if (!lit && fract(seed * 17.0) < 0.3 && at.y > 0.55) color = mix(color, pale, 0.6);   // a blind half down
  } else if (off.x < 0.03 && at.y < 0.23 && at.y > 0.17) color = pale;
  // Too small for windows: columns of them run together into dark strips, then into one tone.
  float strips = step(abs(at.x - 0.5), half_.x);
  vec3 far = mix(wall, mix(wall, uPane, 0.62), strips * shows(f, 0.7) + 0.28 * (1.0 - shows(f, 0.7)));
  color = mix(far, color, small);
  glow = lit && max(off.x, off.y) < 0.0 ? 0.8 * small : 0.0;
}`,
  },
  brick: {
    about: 'Courses of brick with mortar, holes where bricks fell out, and plaster that still clings on',
    uniforms: { uBrick: ink(0.74, 0.24, 0.26), uMortar: ink(0.86, 0.74, 0.78), uPlaster: ink(0.93, 0.80, 0.66), uMissing: 0.03, uCover: 0.28, uCourse: 0.125, ...FACADE_UNIFORMS },
    glsl: /* glsl */`${FACADE}
${SURFACE} {
  Face f = findFace();
  brushSize = 0.7;
  id = uId;
  float grow = uCourse / 0.25;   // height of a course in metres; the drawing below is made for 0.25
  vec2 q = f.at / grow;
  // Bricks are drawn in groups and left out between them, as a pen would.
  float shown = shows(f, uCourse) * mix(0.25, 1.0, smoothstep(0.44, 0.52, clouds(f.at * 0.45 + 60.0)));
  vec4 b = blocks(q, vec2(0.5, 0.25), 0.5);
  float pick = hash(b.zw), wobble = (noise(q * 22.0) - 0.5) * 0.022;
  float d = boxAt(b.xy, vec2(0.236, 0.111), 0.025) + wobble;
  // Each brick is one flat colour; a few are burnt, a few are pale.
  vec3 fired = uBrick * (pick < 0.16 ? vec3(0.52, 0.44, 0.72) : pick < 0.4 ? vec3(0.84, 0.76, 0.86) : pick < 0.8 ? vec3(1.0) : vec3(1.18, 1.35, 1.12));
  bool gone = hash(b.zw + 3.7) < uMissing;
  vec3 wall = mix(uMortar, fired, inside(f, d));
  if (d < 0.0) {
    if (gone) {
      wall = b.y > 0.03 - wobble * 2.0 ? uBrick * vec3(0.10, 0.05, 0.18) : uBrick * vec3(0.34, 0.22, 0.42);
      outline(f, id, 0.30, uCourse);
    } else {
      // A lit upper lip and a chip or two.
      if (d > -0.022) bend(f, vec2(sign(b.x) * step(0.2, abs(b.x)), sign(b.y)) * 0.7 * shown);
      if (noise(q * 13.0 + pick * 40.0) > 0.80) wall = fired * 0.68;
      if (pick > 0.88) outline(f, id, 0.06, uCourse);
    }
  } else relight(-0.25 * shown);
  color = mix(mix(uBrick, uMortar, 0.16), wall, shown);
  // Plaster: a torn sheet with a thick edge that throws a shadow on the bricks.
  // One large torn area per wall; many small ones were as loud as the figure.
  float sheet = clouds(f.at * 0.17 + 4.0) + (noise(f.at * 3.0) - 0.5) * 0.045;
  float below = clouds((f.at + vec2(-0.03, 0.06)) * 0.17 + 4.0) + (noise((f.at + vec2(-0.03, 0.06)) * 3.0) - 0.5) * 0.045;
  float limit = 1.0 - uCover * 1.6;
  if (sheet > limit) {
    n = f.flat_;   // no brick shows its relief through the plaster
    vec3 coat = strokes(f.at, 0.22, 2.4, 0.6, 0.9);
    color = uPlaster * mix(1.0, coat.x > 0.66 ? 0.88 : coat.z > 0.70 ? 1.08 : 1.0, shown);
    if (sheet < limit + 0.007) color = mix(color, vec3(1.0, 0.98, 0.94), 0.7);
    id = uId;
    outline(f, id, 0.16, 0.12);
  } else if (below > limit) color *= mix(1.0, 0.55, shown);
  facade(f, color, glow, id);
}`,
  },

  concrete: {
    about: 'Cast concrete: form panels, tie holes, branching cracks and stains that ran down',
    uniforms: { uConcrete: ink(0.66, 0.66, 0.78), uStain: ink(0.36, 0.33, 0.55), uCracks: 0.6, ...FACADE_UNIFORMS },
    glsl: /* glsl */`${FACADE}
${SURFACE} {
  Face f = findFace();
  brushSize = 1.1;
  id = uId;
  vec4 b = blocks(f.at, vec2(2.0, 1.0), 0.0);
  vec2 rim = vec2(1.0, 0.5) - abs(b.xy);
  float pick = hash(b.zw), shown = shows(f, 0.12);
  color = uConcrete * (0.90 + 0.05 * floor(pick * 4.0));
  // Water carried dirt down from every joint.
  float run = noise(vec2(f.at.x * 7.0, b.w)) * 0.7 + noise(vec2(f.at.x * 23.0, f.at.y * 0.8)) * 0.3;
  float reach = (0.5 - b.y) / 1.0;
  if (run > 0.46 + reach * 0.42) color = mix(color, uStain, 0.42);
  // The trowel and later coats of paint left broad strokes.
  vec3 coat = shows(f, 0.3) > 0.0 ? strokes(f.at + 9.0, 0.42, 3.2, 1.45, 0.25) : vec3(0.5);
  color *= mix(1.0, coat.x > 0.72 ? 0.93 : coat.x < 0.25 ? 1.04 : 1.0, shows(f, 0.3));
  if (coat.x > 0.4 && coat.z > 0.68) color = mix(color, uStain, 0.18 * shows(f, 0.1));
  // Tie holes near the corners. Only walls are cast between boards; floors have none.
  vec2 h = abs(f.flat_.y) > 0.5 ? vec2(1.0) : abs(b.xy) - vec2(0.72, 0.28);
  if (length(h) < 0.045) { color = uStain * 0.35; outline(f, id, 0.2, 0.09); }
  else if (length(h) < 0.075) bend(f, -normalize(h + 1e-4) * sign(b.xy) * 0.9 * shown);
  // Joints between the panels.
  if (min(rim.x, rim.y) < 0.018) { color = mix(color, uStain * 0.6, shows(f, 0.06)); }
  // Cracks run along the borders of warped cells and only where the wall is weak.
  vec2 warped = f.at * 0.8 + (vec2(noise(f.at * 3.0), noise(f.at * 3.0 + 9.0)) - 0.5) * 0.55 + (vec2(noise(f.at * 12.0), noise(f.at * 12.0 + 5.0)) - 0.5) * 0.10;
  float weak = clouds(f.at * 0.45 + 21.0) - (1.0 - uCracks) * 0.75;
  float crack = cells(warped).y;
  float width = 0.07 * smoothstep(0.12, 0.42, weak);
  if (crack < width) { color = uStain * 0.30; outline(f, id, 0.30, width * 0.8); }
  else if (crack < width * 2.2) { color = mix(color, vec3(1.0), 0.35 * shown); }
  color = mix(uConcrete * 0.94, color, shows(f, 0.12));
  facade(f, color, glow, id);
}`,
  },

  asphalt: {
    about: 'A road: chips of stone, tar over old cracks, worn lane paint and arrows',
    uniforms: { uRoad: ink(0.27, 0.265, 0.30), uPaintInk: ink(1.0, 0.94, 0.78), uTar: ink(0.13, 0.125, 0.15), uWear: 0.35 },
    glsl: /* glsl */`${ROAD_PAINT}
${SURFACE} {
  Face f = findFace();
  brushSize = 1.2;
  id = uId;
  float shown = shows(f, 0.06);
  vec3 stone = cells(f.at * 14.0);
  color = uRoad * (0.92 + 0.16 * step(0.5, clouds(f.at * 0.7)));
  if (stone.z > 0.93 && stone.x < 0.26) color = mix(color, uRoad * (stone.z > 0.98 ? vec3(2.7, 2.6, 2.2) : vec3(1.6)), shown);
  // A square patch of newer tar.
  vec4 patch_ = blocks(f.at + 0.8, vec2(5.0, 6.0), 0.4);
  float cut = boxAt(patch_.xy, vec2(0.8, 0.55), 0.03) + (noise(f.at * 6.0) - 0.5) * 0.05;
  if (cut < 0.0) { color = uRoad * 0.66; outline(f, id, 0.10, 0.06); }
  float mark = roadPaint(f.at);
  float worn = noise(f.at * 17.0) * 0.45 + noise(f.at * 58.0) * 0.35 + clouds(f.at * 0.9) * 0.2;
  if (mark < 0.0 && worn > uWear) { color = mix(color, worn < uWear + 0.05 ? uPaintInk * 0.72 : uPaintInk, shows(f, 0.35)); outline(f, id, 0.22, 0.12); }
  // Tar run along the cracks: a thin line that stops and starts.
  float seam = ridge(f.at * 0.55 + 3.0, 0.009) * smoothstep(0.46, 0.54, noise(f.at * 0.5 + 20.0));
  color = mix(color, uTar, seam * shows(f, 0.06));
}`,
  },

  corrugated: {
    about: 'Corrugated sheet metal: hard waves of light, overlapping sheets, screws and running rust',
    uniforms: { uMetal: ink(0.36, 0.62, 0.72), uRust: ink(0.78, 0.30, 0.12), uAge: 0.5 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.9;
  id = uId;
  float shown = shows(f, 0.14);
  float sheet = floor(f.at.y / 2.0), y = fract(f.at.y / 2.0) * 2.0;
  float wave = f.at.x / 0.16, x = fract(wave) - 0.5;
  bend(f, vec2(sin(x * 2.0 * PI) * 1.5 * shown, 0.0));
  float metal = hash(vec2(floor(f.at.x / 0.96), sheet));
  color = uMetal * (0.86 + 0.09 * floor(metal * 4.0));
  if (abs(x + 0.16) < 0.07) color = mix(color, vec3(0.93, 0.97, 1.0), 0.75 * shown);
  if (abs(x - 0.42) < 0.09) color *= mix(1.0, 0.42, shown);
  // Rust starts at the screws and at the lower edge, then runs.
  vec2 s = vec2((fract(wave / 3.0) - 0.5) * 0.48, y - 1.86);
  float run = noise(vec2(f.at.x * 16.0, sheet * 3.0));
  float below = smoothstep(0.0, 1.5, -s.y) + (abs(s.x) > 0.05 ? 0.35 : 0.0);
  float rust = run * 0.7 + noise(f.at * 6.0) * 0.3 + uAge * 0.6 - below * 0.7;
  float edge = clouds(f.at * vec2(4.0, 2.4)) + uAge * 0.3 - y * 1.1;
  if ((s.y < 0.0 && rust > 0.62) || edge > 0.42) color = mix(uRust, uRust * vec3(0.5, 0.35, 0.6), step(0.60, noise(f.at * 17.0)));
  if (length(s) < 0.028) { color = vec3(0.95); outline(f, id, 0.25, 0.14); }
  // The sheet above laps over this one.
  if (y > 1.93) { color *= 0.4; outline(f, id, 0.14, 0.10); }
}`,
  },

  riveted: {
    about: 'Bolted armour plates: domed rivets, scratches down to bright metal, one hard slanted glint per plate',
    uniforms: { uMetal: ink(0.40, 0.40, 0.66), uEdge: ink(0.86, 0.90, 1.0), uGlint: 0.6 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.8;
  id = uId;
  float shown = shows(f, 0.10);
  vec4 b = blocks(f.at, vec2(1.28, 0.8), 0.5);
  vec2 half_ = vec2(0.64, 0.40), rim = half_ - abs(b.xy);
  float pick = hash(b.zw);
  color = uMetal * (0.80 + 0.12 * floor(pick * 4.0));
  float slant = b.x + b.y * 0.7 + (pick - 0.5) * 0.7;
  if (abs(slant) < 0.10 || abs(slant - 0.19) < 0.03) color = mix(color, uEdge, uGlint * shows(f, 0.2));
  // Scratches.
  vec2 s = turn(f.at, 0.5 + pick * 2.0);
  if (noise(vec2(s.x * 1.6, s.y * 60.0)) > 0.86 && noise(f.at * 2.0) > 0.5) color = mix(color, uEdge, 0.8 * shown);
  float gap = min(rim.x, rim.y);
  if (gap < 0.014) { color = mix(color, uMetal * 0.16, shows(f, 0.06)); }
  else if (gap < 0.04) bend(f, (rim.x < rim.y ? vec2(sign(b.x), 0.0) : vec2(0.0, sign(b.y))) * 0.9 * shown);
  // Rivets all the way round, on a grid that fits both sides.
  vec2 g = (fract(b.xy / 0.16) - 0.5) * 0.16;
  vec2 cell = abs(floor(b.xy / 0.16) + 0.5) * 0.16;
  if ((cell.x > 0.55 || cell.y > 0.31) && length(g) < 0.05) {
    float r = length(g) / 0.05;
    color = r > 0.80 ? uMetal * 0.25 : uMetal * 1.15;
    if (length(g - vec2(-0.014, 0.016)) < 0.014) color = uEdge;
    bend(f, g / 0.05 * 1.6 * shown);
    outline(f, id, 0.30, 0.07);
    color = mix(uMetal * 0.9, color, shown);
  }
}`,
  },

  glass: {
    about: 'A curtain wall of glass with real rooms behind it: walls, lamps, blinds, plants and people',
    uniforms: {
      uPane: ink(0.10, 0.20, 0.46), uSkyLight: ink(0.42, 0.78, 0.96), uFrame: ink(0.13, 0.10, 0.28), uLit: 0.45,
      uLampA: ink(1.0, 0.76, 0.22), uLampB: ink(1.0, 0.30, 0.54), uLampC: ink(0.20, 0.90, 1.0),
    },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 2.5;
  id = uId;
  const vec2 ROOM = vec2(3.2, 4.0);
  vec2 cell = floor(f.at / ROOM), at = fract(f.at / ROOM);
  float seed = hash(cell), shown = shows(f, 1.4);
  bool lit = seed * 0.6 + hash(vec2(cell.y, 7.0)) * 0.4 < uLit * 0.92;
  vec3 lamp = seed < 0.5 ? uLampA : hash(cell + 9.0) < 0.5 ? uLampB : uLampC;
  vec2 opening = vec2(at.x, (at.y - 0.16) / 0.84);
  if (at.y < 0.16) {
    // The slab between two floors.
    color = uFrame * 1.5;
    outline(f, id, 0.16, 1.4);
  } else {
    float shine;
    vec3 seen = room(opening, vec3(ROOM.x, ROOM.y * 0.84, 4.5), sightInto(f), seed * 91.0, lit ? lamp : uPane * 1.25, shine);
    color = lit ? seen : mix(uPane, seen, 0.55);
    glow = lit ? shine : 0.0;
    // The sky lies on dark panes in hard slanted steps.
    float slant = f.at.x * 0.35 + f.at.y + hash(vec2(cell.x, 3.0)) * 2.0;
    float grazing = 1.0 - abs(dot(toEye(), f.flat_));
    float sheen = step(0.62 - grazing * 0.4, noise(vec2(slant * 0.45, 1.0)));
    if (!lit) color = mix(color, uSkyLight, sheen * 0.42 + steps(grazing, 4.0) * 0.25);
    else if (sheen > 0.5 && grazing > 0.6) { color = mix(color, uSkyLight, 0.4); }
  }
  // Posts and bars.
  vec2 bar = vec2(abs(fract(at.x * 2.0 + 0.5) - 0.5) * 1.6, abs(opening.y - 0.70) * 3.36);
  float post = min(at.x, 1.0 - at.x) * 3.2;
  if (post < 0.09 || (at.y > 0.16 && min(bar.x, bar.y) < 0.045)) {
    color = post < 0.03 ? uFrame * 2.2 : uFrame;
    glow = 0.0;
    outline(f, id, 0.10, 1.4);
  }
  float rowLit = step(hash(vec2(cell.y, 7.0)), uLit);
  vec3 far = mix(mix(uPane, uFrame, 0.3), mix(uLampA, uLampB, 0.5), uLit * (0.25 + 0.3 * rowLit));
  color = mix(far, color, shown);
  glow *= shown;
}`,
  },

  stone: {
    about: 'Cut stone blocks of uneven length: chiselled faces, chipped corners, moss in the joints',
    uniforms: { uStone: ink(0.70, 0.62, 0.72), uJoint: ink(0.20, 0.14, 0.32), uMoss: ink(0.22, 0.52, 0.34), uAge: 0.5, ...FACADE_UNIFORMS },
    glsl: /* glsl */`${FACADE}
${SURFACE} {
  Face f = findFace();
  brushSize = 0.6;
  id = uId;
  float shown = shows(f, 0.16);
  float row = floor(f.at.y / 0.5), y = (fract(f.at.y / 0.5) - 0.5) * 0.5;
  // Joints wander from the regular grid, so no two blocks are equally long.
  float x = f.at.x / 0.9 + hash(vec2(row, 2.0));
  float cell = floor(x), left = cell + hash(vec2(cell, row)) * 0.5, right = cell + 1.0 + hash(vec2(cell + 1.0, row)) * 0.5;
  if (x < left) { right = left; cell -= 1.0; left = cell + hash(vec2(cell, row)) * 0.5; }
  vec2 half_ = vec2((right - left) * 0.45, 0.25), b = vec2((x - (left + right) * 0.5) * 0.9, y);
  float pick = hash(vec2(cell, row) + 5.0);
  float d = boxAt(b, half_ - 0.02, 0.05) + (noise(f.at * 9.0) - 0.5) * 0.03;
  // The face is knocked flat with a chisel: a few facets, each with its own tilt.
  vec3 facet = cells(f.at * 3.1 + pick * 9.0);
  color = uStone * (0.74 + 0.10 * floor(pick * 4.0)) * (facet.z > 0.7 ? 1.10 : facet.z < 0.25 ? 0.88 : 1.0);
  if (d < 0.0) bend(f, (vec2(hash(vec2(facet.z, 1.0)), hash(vec2(facet.z, 2.0))) - 0.5) * 0.9 * shown);
  if (d > -0.035) bend(f, normalize(b / half_ + 1e-4) * 0.8 * shown);
  if (d > 0.0) color = uJoint;
  outline(f, id, d > 0.0 ? 0.20 : pick > 0.6 ? 0.04 : 0.0, 0.16);
  float moss = clouds(f.at * 1.6 + 30.0) + (d > -0.03 ? 0.14 : 0.0) + (noise(f.at * 14.0) - 0.5) * 0.14;
  if (moss > 1.02 - uAge * 0.72) color = noise(f.at * 15.0) > 0.55 ? uMoss * 1.45 : uMoss;
  color = mix(uStone * 0.86, color, shown);
  facade(f, color, glow, id);
}`,
  },

  roofTiles: {
    about: 'Rounded roof tiles in overlapping rows, each with a shaded lip; a few slipped or cracked',
    uniforms: { uTile: ink(0.92, 0.36, 0.22), uShade: ink(0.36, 0.08, 0.26) },
    glsl: /* glsl */`
/** Distance to the round lower edge of a tile whose top middle is at the origin. */
float tileAt(vec2 p) { return max(abs(p.x) - 0.145, p.y < -0.18 ? length(p + vec2(0.0, 0.18)) - 0.145 : -1.0); }
${SURFACE} {
  Face f = findFace();
  brushSize = 0.5;
  id = uId;
  float shown = shows(f, 0.2);
  // The row in front covers the one above it.
  vec3 paint = uShade;
  float base = floor(f.at.y / 0.2);
  for (float i = 1.0; i >= -0.5; i--) {
    float row = base + i + 1.0;
    float x = f.at.x / 0.3 + 0.5 * mod(row, 2.0), column = floor(x);
    float pick = hash(vec2(column, row));
    vec2 p = vec2((fract(x) - 0.5) * 0.3, f.at.y - row * 0.2);
    if (pick > 0.94) p = turn(p, 0.12) + vec2(0.0, 0.035);
    float d = tileAt(p);
    if (d > 0.0) continue;
    paint = uTile * (pick < 0.2 ? vec3(0.66, 0.55, 0.80) : pick < 0.6 ? vec3(0.90) : pick < 0.85 ? vec3(1.0, 1.12, 1.0) : vec3(1.05, 1.5, 1.35));
    if (d > -0.022) paint = mix(paint, vec3(1.0, 0.90, 0.72), 0.55);
    else if (p.y > -0.12) paint *= vec3(0.55, 0.45, 0.70);
    if (pick > 0.80 && pick < 0.86 && abs(p.x + sin(p.y * 40.0) * 0.012) < 0.008) paint = uShade;
    id = uId;
    outline(f, id, 0.05 + 0.05 * mod(row, 3.0) + 0.04 * mod(column, 2.0), 0.2);
    bend(f, vec2(p.x * 5.0, 0.0) * shown);
    break;
  }
  color = mix(mix(uTile, uShade, 0.25), paint, shown);
}`,
  },

  planks: {
    about: 'Wooden boards of different lengths with rings, knots, nails and dark gaps',
    uniforms: { uWood: ink(0.80, 0.48, 0.28), uGrain: ink(0.42, 0.18, 0.18) },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.6;
  id = uId;
  float shown = shows(f, 0.10);
  float board = floor(f.at.x / 0.24), x = (fract(f.at.x / 0.24) - 0.5) * 0.24;
  float y = f.at.y / 2.0 + hash(vec2(board, 1.0)), end = abs(fract(y) - 0.5);
  float pick = hash(vec2(board, floor(y)));
  color = uWood * (pick < 0.25 ? vec3(0.70, 0.62, 0.80) : pick < 0.6 ? vec3(0.88, 0.86, 0.92) : pick < 0.85 ? vec3(1.0) : vec3(1.14, 1.20, 1.10));
  // Growth lines flow round a knot. Each is drawn thick here and thin there.
  vec2 knot = vec2(x - (pick - 0.5) * 0.12, (fract(y) - 0.3 - pick * 0.4) * 2.0);
  float around = length(knot * vec2(1.0, 0.45));
  float flow = x * 34.0 + pick * 30.0 + (noise(vec2(board * 7.0 + x * 4.0, f.at.y * 1.7)) - 0.5) * 5.0 + 1.6 * exp(-around * 22.0) * sign(knot.x) * 3.0;
  float line = abs(fract(flow) - 0.5) * 2.0;
  float ringed = pick > 0.45 ? falling(0.030, 0.036, around) : 0.0;
  if (line > 0.70 + 0.22 * noise(vec2(flow * 0.4, f.at.y * 5.0))) color = mix(color, uGrain, 0.62 * shown);
  if (ringed > 0.5) { color = fract(around * 75.0) > 0.5 ? uGrain : uGrain * 0.5; outline(f, id, 0.24, 0.06); }
  vec2 nail = vec2(abs(x) - 0.07, end - 0.475);
  if (length(nail * vec2(1.0, 2.0)) < 0.013) { color = vec3(0.12, 0.08, 0.2); outline(f, id, 0.3, 0.026); }
  float rim = min(0.12 - abs(x), (0.5 - end) * 2.0);
  if (rim < 0.008) color = uGrain * 0.25;
  else if (rim < 0.022) bend(f, vec2(sign(x) * 0.9 * shown, 0.0));
}`,
  },

  marble: {
    about: 'Polished slabs: deep and fine veins, gold in the cracks, a window reflected in hard steps',
    uniforms: { uMarble: ink(0.95, 0.90, 0.95), uVein: ink(0.32, 0.22, 0.52), uGold: ink(1.0, 0.72, 0.20) },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 1.6;
  id = uId;
  float shown = shows(f, 0.06);
  vec2 slab = floor(f.at / 1.5), rim = 0.75 - abs(fract(f.at / 1.5) - 0.5) * 1.5;
  float pick = hash(slab);
  vec2 p = turn(f.at, floor(pick * 4.0) * 0.8) + pick * 20.0;
  p += (vec2(clouds(p * 1.1), clouds(p * 1.1 + 7.0)) - 0.5) * 1.3;
  float broad = clouds(p * vec2(0.9, 1.7));
  color = mix(uMarble, uVein, broad > 0.62 ? 0.34 : broad > 0.50 ? 0.16 : 0.0);
  float vein = abs(clouds(p * vec2(0.8, 1.5) + 3.0) - 0.5);
  if (vein < 0.030) color = mix(uMarble, uVein, 0.62);
  if (vein < 0.011) { color = clouds(p * 0.7) > 0.52 ? uGold : uVein * 0.6; }
  if (ridge(p * vec2(3.0, 5.0) + 11.0, 0.016) > 0.5) color = mix(color, uVein, 0.5 * shown);
  // Polish: the reflection slides with the eye.
  vec3 r = reflect(-toEye(), n);
  float window = r.x * 2.0 + r.y * 1.3;
  if (abs(fract(window) - 0.5) < 0.10 || abs(fract(window) - 0.68) < 0.03) color = mix(color, vec3(1.0), 0.72);
  if (min(rim.x, rim.y) < 0.010) { color = mix(color, uVein * 0.5, shown); }
}`,
  },

  checker: {
    about: 'Checker floor: glazed tiles with bevels, grout, broken corners and a sliding gloss',
    uniforms: { uTileA: ink(0.98, 0.93, 0.84), uTileB: ink(0.12, 0.09, 0.26), uGrout: ink(0.46, 0.36, 0.56), uTileSize: 0.5, uWear: 0.18 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 1.2;
  id = uId;
  float shown = shows(f, uTileSize);
  vec2 cell = floor(f.at / uTileSize), b = (fract(f.at / uTileSize) - 0.5) * uTileSize;
  float pick = hash(cell + 2.0), half_ = uTileSize * 0.5;
  bool pale = mod(cell.x + cell.y, 2.0) < 0.5;
  vec3 tile = pale ? uTileA : uTileB;
  float d = boxAt(b, vec2(half_ - 0.012), 0.012);
  vec2 corner = b - half_ * vec2(pick < uWear * 0.5 ? 1.0 : -1.0, 1.0);
  bool broken = pick < uWear && length(corner) + (noise(f.at * 18.0) - 0.5) * 0.14 < uTileSize * 0.42;
  color = tile * (0.92 + 0.12 * step(0.5, hash(cell)));
  // Gloss: hard slanted bars that move with the eye.
  vec3 r = reflect(-toEye(), n);
  float bar = fract((r.x + r.y * 0.6) * 1.8 + 0.2 * hash(cell + 8.0));
  if (bar < 0.16 || (bar > 0.21 && bar < 0.25)) color = mix(color, pale ? vec3(1.0) : vec3(0.40, 0.42, 0.90), 0.75);
  if (d > -0.022) bend(f, sign(b) * step(half_ - 0.035, abs(b)) * 1.0 * shown);
  if (broken) { color = uGrout * 0.55; if (noise(f.at * 30.0) > 0.6) color = uGrout * 0.8; outline(f, id, 0.24, uTileSize); }
  if (d > 0.0) color = uGrout;
  if (pick > 0.90 && abs(b.x + b.y * 0.4 + (noise(f.at * 14.0) - 0.5) * 0.08) < 0.005) { color = uGrout * 0.4; }
  color = mix(mix(uTileA, uTileB, 0.5), color, shown);
}`,
  },

  hazard: {
    about: 'Hazard stripes sprayed on steel: chipped at the edges, scuffed, bolted down',
    uniforms: { uStripeA: ink(1.0, 0.74, 0.04), uStripeB: ink(0.09, 0.06, 0.16), uMetal: ink(0.60, 0.62, 0.80), uWear: 0.4 },
    glsl: /* glsl */`
${SURFACE} {
  Face f = findFace();
  brushSize = 0.8;
  id = uId;
  float shown = shows(f, 0.07);
  float across = (f.at.x + f.at.y) / 0.62 + (noise(f.at * 5.0) - 0.5) * 0.05;
  bool light = fract(across) < 0.5;
  color = light ? uStripeA : uStripeB;
  // Chips gather where the plate gets knocked: along its edges.
  vec2 plate = (fract(f.at / vec2(2.0, 1.0)) - 0.5) * vec2(2.0, 1.0), rim = vec2(1.0, 0.5) - abs(plate);
  float knocked = falling(0.0, 0.22, min(rim.x, rim.y)) * 0.30;
  float chip = clouds(f.at * 5.0) + knocked;
  float limit = 0.98 - uWear * 0.5;
  if (chip > limit) { color = noise(f.at * 9.0) > 0.6 ? vec3(0.62, 0.28, 0.16) : uMetal; outline(f, id, 0.24, 0.07); }
  else if (chip > limit - 0.03) color = mix(color, vec3(1.0), 0.45);
  vec2 s = turn(f.at, 0.35);
  if (noise(vec2(s.x * 1.2, s.y * 38.0)) > 0.84) color = mix(color, uMetal, 0.55 * shown);
  if (light && fract(across) < 0.09) color = mix(color, vec3(1.0, 0.95, 0.65), 0.7);
  if (min(rim.x, rim.y) < 0.012) { color = uStripeB * 0.6; }
  vec2 bolt = abs(plate) - vec2(0.88, 0.38);
  if (length(bolt) < 0.045) {
    color = abs(turn(bolt, 0.6).x) < 0.008 ? uStripeB : uMetal;
    bend(f, bolt * sign(plate) * 22.0 * shown);
    outline(f, id, 0.32, 0.07);
  }
}`,
  },

  graffiti: {
    about: 'A painted-over wall: swollen abstract throw-ups with block shadows, spray clouds, scrawls and drips',
    uniforms: { uPieceX: 0, uPieceY: 2.7, uWall: ink(0.38, 0.30, 0.56), uSprayA: ink(1.0, 0.16, 0.50), uSprayB: ink(0.10, 0.84, 0.92), uSprayC: ink(1.0, 0.82, 0.10), uOutline: ink(0.08, 0.04, 0.16) },
    glsl: /* glsl */`
/** One swollen piece: a row of fat strokes, bars, hooks and rings melted together. No letters, on purpose. */
float throwUp(vec2 p, float seed) {
  float d = 9.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i), kind = hash(vec2(seed, k + 1.0)), tall = 0.30 + 0.20 * hash(vec2(seed, k + 11.0));
    vec2 q = turn(p - vec2((k - 2.0) * 0.50, (hash(vec2(seed, k + 21.0)) - 0.5) * 0.24), (hash(vec2(seed, k + 31.0)) - 0.5) * 0.9);
    float part = segment(q, vec2(0.0, -tall), vec2(0.05, tall)) - 0.17;
    if (kind < 0.35) part = abs(length(q * vec2(1.0, 0.75)) - 0.25) - 0.11;
    else if (kind < 0.65) part = min(part, segment(q, vec2(0.0, tall), vec2(0.34, tall * 0.35)) - 0.14);
    else if (kind < 0.85) part = min(segment(q, vec2(-0.14, tall), vec2(0.14, 0.0)), segment(q, vec2(0.14, 0.0), vec2(-0.14, -tall))) - 0.14;
    float h = max(0.10 - abs(d - part), 0.0) / 0.10;
    d = min(d, part) - h * h * 0.025;
  }
  return d;
}
vec3 spray(float pick) { return pick < 0.34 ? uSprayA : pick < 0.67 ? uSprayB : uSprayC; }
${SURFACE} {
  Face f = findFace();
  brushSize = 1.0;
  id = uId;
  float shown = shows(f, 0.08);
  // The wall itself: big bricks, half hidden by grey paint-over squares.
  vec4 b = blocks(f.at, vec2(0.5, 0.25), 0.5);
  color = uWall * (0.92 + 0.10 * hash(b.zw));
  if (boxAt(b.xy, vec2(0.24, 0.115), 0.01) > 0.0) color *= mix(1.0, 0.72, shows(f, 0.25));
  vec4 over = blocks(f.at + 0.7, vec2(3.4, 1.9), 0.3);
  if (boxAt(over.xy - 0.2, vec2(0.9, 0.5), 0.0) + (noise(f.at * 3.0) - 0.5) * 0.14 < 0.0) {
    vec3 roller = strokes(f.at, 0.16, 3.5, 1.57, 0.15);
    color = mix(uWall, vec3(0.72, 0.66, 0.80), roller.x < 0.18 ? 0.18 : roller.x < 0.6 ? 0.50 : 0.62);
  }
  // Spray clouds with ragged specks at the rim.
  float cloud = clouds(f.at * 0.8 + 40.0) + (noise(f.at * 36.0) - 0.5) * 0.18 * shown;
  if (cloud > 0.60) color = mix(color, spray(hash(floor(f.at / 3.0))), 0.62);
  // A scrawl: one long nervous line.
  float scrawl = f.at.y - floor(f.at.y / 1.3) * 1.3 - 0.62;
  float hand = sin(f.at.x * 9.0) * 0.16 * noise(vec2(f.at.x * 1.4, floor(f.at.y / 1.3))) + sin(f.at.x * 23.0) * 0.05;
  if (abs(scrawl - hand) < 0.020 && noise(vec2(f.at.x * 0.7, floor(f.at.y / 1.3) + 5.0)) > 0.42) color = mix(color, uOutline, shown);
  // Two layers of throw-ups; the newer one covers the older.
  for (float layer = 0.0; layer < 1.5; layer++) {
    // Small tags below, one large piece over them.
    float large = layer > 0.5 ? 2.1 : 1.0;
    vec2 size = layer > 0.5 ? vec2(11.0, 7.0) : vec2(3.3, 2.2);
    vec4 t = blocks(layer > 0.5 ? f.at - vec2(uPieceX, uPieceY) + size * 0.5 : f.at, size, 0.45);
    float seed = hash(t.zw + layer * 17.0) * 50.0;
    if (layer < 0.5 && hash(t.zw + 71.0) < 0.6) continue;
    vec2 p = turn(t.xy, (hash(t.zw + 3.0) - 0.5) * 0.3) / large;
    float d = throwUp(p, seed), block = min(throwUp(p - vec2(0.05, -0.05), seed), throwUp(p - vec2(0.10, -0.10), seed));
    vec3 inner = spray(fract(seed)), other = spray(fract(seed + 0.34));
    // Paint ran before it dried.
    float lane = floor(p.x / 0.09), drip = hash(vec2(lane, seed));
    float runs = max(abs(p.x - (lane + 0.5) * 0.09) - 0.014, max(-p.y - 0.40 - drip * 0.5, p.y + 0.25));
    if (drip > 0.62 && runs < 0.0 && d > 0.0) color = inner;
    if (block < 0.05) { color = uOutline; id = uId; outline(f, id, 0.12 + layer * 0.2, 0.08); }
    if (d < 0.055) { color = mix(vec3(1.0, 0.97, 0.90), other, step(0.5, fract(seed * 3.0))); id = uId; outline(f, id, 0.16 + layer * 0.2, 0.08); }
    if (d < 0.030) color = uOutline;
    if (d < 0.0) {
      // Fill in flat bands, with loose fat lines and a shine on the upper left.
      float level = p.y * 1.3 + 0.5 + (noise(p * 7.0) - 0.5) * 0.16;
      color = level < 0.36 ? mix(inner, uOutline, 0.35) : level < 0.62 ? inner : mix(inner, other, 0.65);
      float shine = throwUp(p + vec2(0.045, -0.045), seed);
      if (d > -0.060 && shine > -0.022) color = vec3(1.0, 0.98, 0.92);
      id = uId;
      outline(f, id, 0.22 + layer * 0.2, 0.08);
    }
  }
}`,
  },

  posters: {
    about: 'Layers of posters: printed shapes, torn edges with white paper showing, curled corners, older prints below',
    uniforms: { uWall: ink(0.30, 0.22, 0.46), uPaper: ink(0.98, 0.92, 0.80), uInkA: ink(1.0, 0.18, 0.42), uInkB: ink(0.05, 0.62, 0.72), uInkC: ink(1.0, 0.74, 0.06), uInkD: ink(0.12, 0.06, 0.26), uTorn: 0.5, uSheet: 0.75 },
    glsl: /* glsl */`
vec3 posterInk(float pick) { return pick < 0.28 ? uInkA : pick < 0.55 ? uInkB : pick < 0.8 ? uInkC : uInkD; }
/** The print on one poster. p is -0.5..0.5 across and -0.7..0.7 up. */
vec3 poster(vec2 p, float seed) {
  vec3 back = posterInk(fract(seed * 7.1)), front = posterInk(fract(seed * 7.1 + 0.42)), spare = uPaper;
  float kind = fract(seed * 3.7), a = atan(p.y - 0.12, p.x), r = length(p - vec2(0.0, 0.12));
  vec3 c = back;
  if (kind < 0.2) { if (fract(a * 14.0 / PI) < 0.5) c = mix(back, front, 0.5); if (r < 0.28) c = front; if (r < 0.17) c = spare; }
  else if (kind < 0.4) { if (fract((p.x + p.y) * 4.0) < 0.4) c = front; if (boxAt(p - vec2(0.0, 0.1), vec2(0.30, 0.22), 0.0) < 0.0) c = spare; if (boxAt(turn(p - vec2(0.0, 0.1), 0.785), vec2(0.12), 0.0) < 0.0) c = back; }
  else if (kind < 0.6) { for (float i = 4.0; i > 0.5; i--) if (length(p - vec2(0.12, -0.10)) < i * 0.15) c = mod(i, 2.0) < 0.5 ? front : spare; }
  else if (kind < 0.8) { float hill = p.y + 0.12 - 0.16 * abs(fract(p.x * 2.3 + seed) - 0.5) * 2.0; c = r < 0.20 ? spare : back; if (hill < 0.0) c = front; if (hill < -0.14) c = uInkD; }
  else { float tower = floor((p.x + 0.5) * 7.0); if (p.y < -0.2 + 0.6 * hash(vec2(tower, seed))) c = front; if (r < 0.15 && c != front) c = spare; }
  // Bars stand in for lettering.
  float line = floor((p.y + 0.68) / 0.062);
  if (p.y < -0.42 && abs(p.x) < 0.42) c = spare;
  if (line < 3.5 && fract((p.y + 0.68) / 0.062) > 0.35 && abs(p.x) < 0.38 && hash(vec2(floor(p.x * 13.0 / (1.0 + line * 0.4)), line + seed)) > 0.22) c = uInkD;
  if (abs(p.x) > 0.465 || abs(p.y) > 0.665) c = spare;
  return c;
}
${SURFACE} {
  Face f = findFace();
  brushSize = 0.9;
  id = uId;
  f.at /= uSheet;
  f.pixel /= uSheet;
  float shown = shows(f, 0.07);
  color = uWall * (noise(f.at * 3.0) > 0.5 ? 1.0 : 0.82);
  vec3 average = uWall;
  for (float layer = 0.0; layer < 2.5; layer++) {
    vec4 b = blocks(f.at + layer * vec2(0.43, 0.61), vec2(1.04, 1.45), 0.35);
    float seed = hash(b.zw + layer * 13.0), rip = hash(b.zw + layer * 13.0 + 4.0);
    if (seed < 0.12) continue;
    vec2 p = turn(b.xy, (rip - 0.5) * 0.10);
    float edge = boxAt(p, vec2(0.49, 0.69), 0.0);
    // Torn away from one corner. The paper splits, so its white core shows along the tear.
    vec2 corner = p - vec2(rip < 0.5 ? 0.5 : -0.5, seed < 0.55 ? 0.7 : -0.7);
    float ragged = (noise(p * 9.0 + seed * 40.0) - 0.5) * 0.30 + (noise(p * 40.0 + seed) - 0.5) * 0.05;
    float torn = (uTorn * (layer > 1.5 ? 1.5 : 1.0) * (0.35 + rip)) - length(corner) + ragged;
    float strip = 0.03 * uTorn - abs(p.x + ragged * 0.5 - (seed - 0.5) * 0.7) + (p.y - 0.2) * 0.05;
    float hole = max(max(edge, torn), strip);
    if (hole > 0.0) { if (hole < 0.035) color *= mix(1.0, 0.45, shown); continue; }
    bool core = max(torn, strip) > -0.030 - 0.03 * noise(p * 17.0);
    color = core ? vec3(1.0, 0.98, 0.94) : poster(p, seed);
    if (!core && noise(p * vec2(3.0, 26.0) + seed) > 0.83) color = mix(color, uPaper, 0.6);
    id = uId;
    outline(f, id, 0.06 + layer * 0.10 + floor(seed * 5.0) * 0.03, 0.07);
    average = mix(uPaper, posterInk(fract(seed * 7.1)), 0.6);
  }
  color = mix(average, color, shown);
}`,
  },

  wetStreet: {
    about: 'A street after rain: dry islands of asphalt, puddles that mirror lamps as stepped streaks, rings of drops',
    uniforms: { uRoad: ink(0.17, 0.13, 0.32), uMirror: ink(0.10, 0.06, 0.26), uLampA: ink(1.0, 0.14, 0.46), uLampB: ink(0.05, 0.86, 0.98), uLampC: ink(1.0, 0.78, 0.18), uPaintInk: ink(0.95, 0.88, 0.92), uWet: 0.6, uRain: 1 },
    glsl: /* glsl */`${ROAD_PAINT}
${SURFACE} {
  Face f = findFace();
  brushSize = 1.6;
  id = uId;
  float shown = shows(f, 0.10);
  float depth = clouds(f.at * 0.42 + 8.0) + (noise(f.at * 4.0) - 0.5) * 0.06 - (1.0 - uWet) * 0.85;
  bool puddle = depth > 0.10;
  vec3 stone = cells(f.at * 13.0);
  color = uRoad * (stone.z > 0.8 && stone.x < 0.3 ? mix(1.0, 2.2, shown) : 1.0);
  if (roadPaint(f.at) < 0.0 && noise(f.at * 9.0) > 0.35) color = mix(color, uPaintInk, puddle ? 0.35 : 0.8);
  if (puddle) color = mix(color, uMirror, 0.75);
  // Rings where drops fall.
  float t = drawnTime();
  vec2 cell = floor(f.at / 0.9), q = (fract(f.at / 0.9) - 0.5) * 0.9;
  float life = fract(t * 0.9 + hash(cell)), drop = length(q - (hash2(cell + floor(t * 0.9 + hash(cell))) - 0.5) * 0.4);
  float ring = uRain * step(abs(drop - life * 0.38), 0.016) * step(life, 0.75) * shown;
  // A lamp far away is mirrored as one tall streak below it, cut into blocks by the ripples.
  vec3 r = reflect(-toEye(), normalize(n + vec3(noise(f.at * 2.0 + t) - 0.5, 0.0, noise(f.at * 2.0 + 40.0) - 0.5) * (puddle ? 0.03 : 0.10)));
  float height = r.y / max(length(r.xz), 0.05);
  float turnTo = atan(r.x, -r.z) * 5.0 + (hash(vec2(floor(height * 11.0), 1.0)) - 0.5) * (puddle ? 0.24 : 0.45);
  float lamp = floor(turnTo), pick = hash(vec2(lamp, 4.0)), low = hash(vec2(lamp, 5.0)) * 0.3, x = abs(fract(turnTo) - 0.5);
  float broad = (0.10 + 0.30 * hash(vec2(lamp, 6.0))) * (puddle ? 1.0 : 0.55);
  if (pick > 0.30 && height > low && height < low + 1.6 && x < broad && (puddle || fract(height * 5.5) < 0.6)) {
    color = pick < 0.55 ? uLampA : pick < 0.8 ? uLampB : uLampC;
    if (x < broad * 0.38 && puddle) color = mix(color, vec3(1.0, 0.97, 0.90), 0.75);
    glow = puddle ? 0.8 : 0.45;
  }
  if (ring > 0.5 && puddle) { color = vec3(0.80, 0.92, 1.0); glow = 0.3; }
  if (abs(depth - 0.10) < 0.008) color = mix(color, vec3(0.62, 0.70, 1.0), 0.8 * shown);
  outline(f, id, puddle ? 0.10 : 0.0, 0.10);
}`,
  },
};
