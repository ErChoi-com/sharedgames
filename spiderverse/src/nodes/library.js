// The nodes: names, sockets and behaviour follow Blender's shader and compositor editors, as its manual describes them.
// The GLSL is our own. Comic nodes are made from the layer library, so nothing about a layer is written twice.
//
// NODES = { type: { title, category, about, inputs, outputs, options, data, only, glsl } }
//   inputs:  [{ name, title?, code, type: float | vector | color, default, min?, max?, implicit?, linkOnly?, when? }]
//   outputs: [{ name, title?, code, type, when? }]
//   options: { name: [choices] }, the first choice is the usual one. Changing one compiles again.
//   data:    { name: { default, check, rows } }, for ramps and curves: rows of four numbers that change without compiling
//   when:    { option: [choices] }, the socket (or option, in optionWhen) only shows for these
//   implicit: what an unlinked socket reads from the picture instead of a number (see IMPLICIT in compile.js)
//   glsl:    text, or ({ options, used, stage, data }) => text. It reads inputs and sets outputs by their code names.
import { MADE_PLACES, MATERIALS } from '../shaders/layers-made.js';
import { LAYERS, PLACES } from '../shaders/layers.js';

/** Vector units on the page: 1 is this many design units, so Blender's usual scales look right. A power of two loses no digits. */
export const PAGE_UNIT = 128;
export const TYPES = ['float', 'vector', 'color'];
export const CATEGORIES = ['Input', 'Texture', 'Color', 'Vector', 'Converter', 'Comic', 'Group', 'Layout', 'Output'];
export const MAX_POINTS = 8;    // on a curve
export const MAX_STOPS = 16;    // on a colour ramp

// Names that mean something else in GLSL or in the page shader.
const TAKEN = new Set(['distance', 'length', 'mix', 'min', 'max', 'step', 'floor', 'sign', 'reflect', 'refract', 'input', 'output', 'sample', 'filter', 'noise', 'hash', 'dots', 'cells', 'turn', 'dot', 'radians', 'degrees', 'color', 'line', 'far', 'p', 'q', 'm', 'n', 'key', 'light', 'tone', 'surface']);
const codeOf = name => {
  const code = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return TAKEN.has(code) ? `${code}_` : code;
};
const socket = type => (name, value, more = {}) => ({
  name, code: codeOf(name), type, default: value ?? { float: 0, vector: [0, 0, 0], color: '#000000' }[type], ...more,
});
const number = socket('float'), vector = socket('vector'), color = socket('color');
const factor = (name = 'Factor', value = 0.5, more = {}) => number(name, value, { min: 0, max: 1, ...more });
const place = vector('Vector', undefined, { implicit: 'place' });
const pagePlace = vector('Vector', undefined, { implicit: 'page' });
const facing = vector('Normal', undefined, { implicit: 'normal' });
const FLAG = [false, true], ON_FLAG = [true, false];
const define = (category, nodes) => Object.fromEntries(Object.entries(nodes).map(([type, node]) =>
  [type, { category, about: '', inputs: [], outputs: [], options: {}, data: {}, ...node }]));

// ---------- Input ----------
const onPage = (page, surface) => ({ stage }) => (stage === 'page' ? page : surface);
const INPUT = define('Input', {
  texCoord: {
    title: 'Texture Coordinate', about: 'Places to hang a texture on. Object moves with the figure or thing, Page stays on the paper, Surface sticks to the skin of things, in metres',
    outputs: [vector('Object'), vector('Normal'), vector('Camera'), vector('Window'), vector('Reflection'), vector('Page'), vector('Surface')],
    glsl: onPage(
      `object = vec3(m.at / uPixel, 0.0) / ${PAGE_UNIT}.0; normal = ndSeen(m.normal); camera = ndPlace(m.px); window = vec3(m.px / uSize, 0.0);
       reflection = reflect(vec3(0.0, 0.0, -1.0), normal); page = vec3(m.px / uPixel, 0.0) / ${PAGE_UNIT}.0; surface_ = vec3(texture(tPlace, m.px / uSize).xy, 0.0);`,
      `object = vRest; normal = n; camera = (viewMatrix * vec4(vWorld, 1.0)).xyz; page = vec3(camera.xy / -camera.z * 5.0, 0.0);
       window = page * 0.1 + vec3(0.5, 0.5, 0.0); reflection = reflect(normalize(vWorld - cameraPosition), n); surface_ = vRest;`),
  },
  geometry: {
    title: 'Geometry', about: 'Where the surface is and how it faces. On the page these are seen from the camera',
    outputs: [vector('Position'), vector('Normal'), vector('Incoming'), number('Backfacing')],
    glsl: onPage('position = ndPlace(m.px); normal = ndSeen(m.normal); incoming = vec3(0.0, 0.0, 1.0); backfacing = 0.0;',
      'position = vWorld; normal = n; incoming = normalize(cameraPosition - vWorld); backfacing = gl_FrontFacing ? 0.0 : 1.0;'),
  },
  cameraData: {
    title: 'Camera Data', about: 'How far away things are, in metres',
    outputs: [vector('View Vector'), number('View Z Depth'), number('View Distance')],
    glsl: onPage('vec3 seen = ndPlace(m.px); view_vector = normalize(seen); view_z_depth = -seen.z; view_distance = length(seen);',
      'vec3 seen = (viewMatrix * vec4(vWorld, 1.0)).xyz; view_vector = normalize(seen); view_z_depth = -seen.z; view_distance = length(seen);'),
  },
  layerWeight: {
    title: 'Layer Weight', about: 'Stronger where the surface turns away from the camera',
    inputs: [factor('Blend'), facing], outputs: [number('Fresnel'), number('Facing')],
    glsl: ({ stage }) => `float straight = clamp(abs(dot(normalize(normal), ${stage === 'page' ? 'vec3(0.0, 0.0, 1.0)' : 'normalize(cameraPosition - vWorld)'})), 0.0, 1.0);
      fresnel = ndFresnel(straight, 1.0 / max(1.0 - blend, 1e-4));
      float bend = clamp(blend, 0.0, 0.99999); bend = bend < 0.5 ? 2.0 * bend : 0.5 / (1.0 - bend);
      facing = 1.0 - pow(straight, bend);`,
  },
  fresnel: {
    title: 'Fresnel', about: 'How much a clear surface mirrors at this slant',
    inputs: [number('IOR', 1.45, { min: 1, max: 5 }), facing], outputs: [number('Factor')],
    glsl: ({ stage }) => `factor = ndFresnel(abs(dot(normalize(normal), ${stage === 'page' ? 'vec3(0.0, 0.0, 1.0)' : 'normalize(cameraPosition - vWorld)'})), max(ior, 1.0001));`,
  },
  objectInfo: {
    title: 'Object Info', about: 'A number that is different for every inked part. In a surface, set the uniform uObject',
    outputs: [number('Object Index'), number('Random')],
    glsl: ({ stage }) => `object_index = ${stage === 'page' ? 'shapeAt(m.px).w' : 'uObject'}; random = ndRandomAt(vec3(object_index, 3.0, 7.0)).x;`,
  },
  attribute: {
    title: 'Page Attribute', about: 'What the printer knows about this place on the page', only: 'page',
    outputs: [color('Paint'), number('Light'), number('Tone'), number('Line'), number('Line Distance'), number('Far'), number('Figure'), number('Lamp'), number('Nook'), number('Edge'), number('Drawing')],
    // The line, the nook and the edge cost work, so the Mark is only asked for what something reads.
    glsl: ({ used }) => Object.entries({
      Paint: ['paint', 'm.base'], Light: ['light_', 'min(m.light, 1.0)'], Tone: ['tone_', 'm.tone'], Line: ['line_', 'm.line'], 'Line Distance': ['line_distance', 'm.lineFar'], Far: ['far_', 'm.far'],
      Figure: ['figure', 'm.figure'], Lamp: ['lamp', 'step(1.9, m.light)'], Nook: ['nook', 'm.nook'], Edge: ['edge', 'm.edge'], Drawing: ['drawing', 'uStep'],
    }).map(([name, [code, value]]) => `${code} = ${used.has(name) ? value : name === 'Paint' ? 'vec3(0.0)' : '0.0'};`).join(' '),
  },
  madeOf: {
    title: 'Made Of', about: 'White where a thing is made of this material: draw metal one way and cloth another', only: 'page',
    outputs: [number('Factor')], options: { material: MATERIALS },
    glsl: ({ options }) => `factor = ${MADE_PLACES[options.material]};`,
  },
  mood: {
    title: 'Mood Colors', about: 'The two colours chosen by feeling for this scene', only: 'page',
    outputs: [color('Deep'), color('Bright')], glsl: 'deep = uMoodDeep; bright = uMoodLight;',
  },
  pageImage: {
    title: 'Page Image', about: 'Reads the painted scene at another place, for echoes and colour splits', only: 'page',
    inputs: [pagePlace], outputs: [color('Color'), number('Light'), number('Depth'), vector('Normal')],
    glsl: `vec2 at = vector.xy * ${PAGE_UNIT}.0 * uPixel; vec4 ink = inkAt(at), shape = shapeAt(at); color_ = ink.rgb; light_ = ink.a; depth = shape.z; normal = ndSeen(shape.xy);`,
  },
  drawnLine: {
    title: 'Drawn Line', about: 'The outline, drawn again at any place and width', only: 'page',
    inputs: [pagePlace, number('Width', 1, { min: 0.2, max: 8 })], outputs: [number('Factor'), number('Depth')],
    glsl: `factor = lineAt(vector.xy * ${PAGE_UNIT}.0 * uPixel, width, depth) * uLines;`,
  },
  value: { title: 'Value', inputs: [number('Value', 0.5)], outputs: [number('Value', 0, { code: 'result' })], glsl: 'result = value;' },
  rgb: { title: 'RGB', inputs: [color('Color', '#ff1a6b')], outputs: [color('Color', undefined, { code: 'result' })], glsl: 'result = color_;' },
  time: {
    title: 'Time', about: 'The number of the drawing. Hold keeps each drawing longer: 2 is animation on twos',
    inputs: [number('Hold', 1, { min: 1, max: 48 }), number('Speed', 1)], outputs: [number('Drawing'), number('Seconds'), number('Random')],
    glsl: 'float held = max(floor(hold + 0.5), 1.0), count = floor(uStep / held); drawing = count * speed; seconds = count * held / 12.0 * speed; random = ndRandom(vec3(count, 5.0, 11.0)).x;',
  },
});

// ---------- Texture ----------
const scale = (value = 5) => number('Scale', value, { min: -1000, max: 1000 });
const flatOf = options => options.dimensions === '2D';
const TEXTURE = define('Texture', {
  noise: {
    title: 'Noise Texture', about: 'Soft random clouds',
    inputs: [
      { ...place, when: { dimensions: ['2D', '3D', '4D'] } }, number('W', 0, { when: { dimensions: ['1D', '4D'] } }), scale(),
      number('Detail', 2, { min: 0, max: 15 }), factor('Roughness'), number('Lacunarity', 2, { min: 0, max: 10 }), number('Distortion', 0, { min: -100, max: 100 }),
    ],
    outputs: [number('Factor'), color('Color')],
    options: { dimensions: ['3D', '1D', '2D', '4D'], type: ['fBM', 'Multifractal', 'Ridged Multifractal'], normalize: ON_FLAG },
    glsl: ({ options, used }) => {
      const at = { '1D': 'vec4(w * scale, 0.0, 0.0, 0.0)', '2D': 'vec4(vector.xy * scale, 0.0, 0.0)', '3D': 'vec4(vector * scale, 0.0)', '4D': 'vec4(vector, w) * scale' }[options.dimensions];
      const kind = ['fBM', 'Multifractal', 'Ridged Multifractal'].indexOf(options.type);
      const cloud = offset => `ndFractal(at + ${offset}, detail, roughness, lacunarity, ${kind}, ${options.normalize})`;
      return `vec4 at = ${at};
        if (distortion != 0.0) at.xyz += vec3(ndNoise(at.xyz + 13.5), ndNoise(at.xyz + 71.2), ndNoise(at.xyz + 37.9)) * distortion;
        factor = ${cloud('0.0')}; color_ = vec3(factor);
        ${used.has('Color') ? `color_.g = ${cloud('vec4(51.7, 9.2, 33.3, 0.0)')}; color_.b = ${cloud('vec4(-23.9, 88.1, 4.4, 0.0)')};` : ''}`;
    },
  },
  voronoi: {
    title: 'Voronoi Texture', about: 'Cells around scattered points',
    inputs: [
      place, scale(), number('Detail', 0, { min: 0, max: 15 }), factor('Roughness'), number('Lacunarity', 2, { min: 0, max: 10 }),
      factor('Smoothness', 1, { when: { feature: ['Smooth F1'] } }), number('Exponent', 0.5, { min: 0.05, max: 32, when: { distance: ['Minkowski'], feature: ['F1', 'F2', 'Smooth F1'] } }),
      factor('Randomness', 1),
    ],
    outputs: [
      number('Distance', 0, { when: { feature: ['F1', 'F2', 'Smooth F1', 'Distance to Edge'] } }), color('Color', undefined, { when: { feature: ['F1', 'F2', 'Smooth F1'] } }),
      vector('Position', undefined, { when: { feature: ['F1', 'F2', 'Smooth F1'] } }), number('Radius', 0, { when: { feature: ['N-Sphere Radius'] } }),
    ],
    options: {
      dimensions: ['3D', '2D'], feature: ['F1', 'F2', 'Smooth F1', 'Distance to Edge', 'N-Sphere Radius'],
      distance: ['Euclidean', 'Manhattan', 'Chebychev', 'Minkowski'], normalize: FLAG,
    },
    optionWhen: { distance: { feature: ['F1', 'F2', 'Smooth F1'] } },
    glsl: ({ options }) => {
      const feature = ['F1', 'F2', 'Smooth F1', 'Distance to Edge', 'N-Sphere Radius'].indexOf(options.feature);
      const metric = feature > 2 ? 0 : ['Euclidean', 'Manhattan', 'Chebychev', 'Minkowski'].indexOf(options.distance);
      return `vec3 at = vector * scale, tint, point; float size = 1.0, part = 1.0, whole = 0.0, sum = 0.0;
        for (int i = 0; i < 16; i++) {
          float share = clamp(detail + 1.0 - float(i), 0.0, 1.0);
          if (share <= 0.0) break;
          float d = ndVoronoi(at * size, ${flatOf(options)}, ${feature}, ${metric}, exponent, smoothness, randomness, tint, point);
          if (i == 0) { sum = d; color_ = tint; position = point; whole = 1.0; }
          else if (${feature} > 2) sum = min(sum, mix(sum, d / size, share));
          else { sum += d * part * share; whole += part * share; color_ = mix(color_, tint, part * share / whole); position = mix(position, point / size, part * share / whole); }
          size *= lacunarity; part *= roughness;
        }
        position = scale == 0.0 ? vec3(0.0) : position / scale;
        distance_ = sum${options.normalize ? ` / ${feature > 2 ? '0.5' : 'whole'}` : ''}; radius = sum;`;
    },
  },
  wave: {
    title: 'Wave Texture', about: 'Stripes or rings, bent by noise',
    inputs: [place, scale(), number('Distortion', 0), number('Detail', 2, { min: 0, max: 15 }), number('Detail Scale', 1), factor('Detail Roughness'), number('Phase Offset', 0)],
    outputs: [color('Color'), number('Factor')],
    options: { type: ['Bands', 'Rings'], direction: ['X', 'Y', 'Z', 'Diagonal'], around: ['X', 'Y', 'Z', 'Spherical'], profile: ['Sine', 'Saw', 'Triangle'] },
    optionWhen: { direction: { type: ['Bands'] }, around: { type: ['Rings'] } },
    glsl: ({ options }) => {
      const run = options.type === 'Bands'
        ? { X: 'at.x * 20.0', Y: 'at.y * 20.0', Z: 'at.z * 20.0', Diagonal: '(at.x + at.y + at.z) * 10.0' }[options.direction]
        : { X: 'length(at.yz) * 20.0', Y: 'length(at.xz) * 20.0', Z: 'length(at.xy) * 20.0', Spherical: 'length(at) * 20.0' }[options.around];
      const shape = { Sine: '0.5 - 0.5 * cos(run)', Saw: 'fract(run / ND_TAU)', Triangle: 'abs(fract(run / ND_TAU) * 2.0 - 1.0)' }[options.profile];
      return `vec3 at = vector * scale; float run = ${run} + phase_offset;
        if (distortion != 0.0) run += distortion * (ndFractal(vec4(at * detail_scale, 0.0), detail, detail_roughness, 2.0, 0, true) * 2.0 - 1.0);
        factor = ${shape}; color_ = vec3(factor);`;
    },
  },
  magic: {
    title: 'Magic Texture', about: 'Swirling colours made of folded waves',
    inputs: [place, scale(), number('Distortion', 1)], outputs: [color('Color'), number('Factor')],
    options: { depth: [2, 0, 1, 3, 4, 5, 6, 7, 8, 9, 10] },
    glsl: ({ options }) => `vec3 at = mod(vector * scale, ND_TAU);
      vec3 swirl = vec3(sin((at.x + at.y + at.z) * 5.0), cos((at.y - at.x - at.z) * 5.0), sin((at.z - at.x + at.y) * 5.0));
      for (int i = 0; i < ${options.depth}; i++) { float turn_ = float(i) + 1.0; swirl = vec3(sin(swirl.y * distortion + swirl.z + turn_), cos(swirl.z * distortion - swirl.x), -sin(swirl.x * distortion - swirl.y + turn_ * 0.5)); }
      color_ = 0.5 + 0.5 * swirl; factor = (color_.r + color_.g + color_.b) / 3.0;`,
  },
  brick: {
    title: 'Brick Texture', about: 'Rows of bricks with mortar between them',
    inputs: [
      place, color('Color1', '#cccccc'), color('Color2', '#333333'), color('Mortar', '#000000'), scale(), number('Mortar Size', 0.02, { min: 0, max: 0.125 }),
      factor('Mortar Smooth', 0.1), number('Bias', 0, { min: -1, max: 1 }), number('Brick Width', 0.5, { min: 0.01, max: 100 }), number('Row Height', 0.25, { min: 0.01, max: 100 }),
      factor('Offset', 0.5), number('Offset Every', 2, { min: 1, max: 99 }), number('Squash', 1, { min: 0.01, max: 99 }), number('Squash Every', 2, { min: 1, max: 99 }),
    ],
    outputs: [color('Color'), number('Factor')],
    glsl: `vec2 at = vector.xy * scale; float row = floor(at.y / row_height);
      float wide = brick_width * (mod(row, max(floor(squash_every), 1.0)) < 0.5 ? squash : 1.0);
      float x = at.x / wide + (mod(row, max(floor(offset_every), 1.0)) < 0.5 ? offset : 0.0), brick = floor(x);
      vec2 inside = vec2((x - brick) * wide, at.y - row * row_height);
      float edge = min(min(inside.x, wide - inside.x), min(inside.y, row_height - inside.y));
      float roll = clamp(ndRandom(vec3(brick, row, 4.0)).x + bias, 0.0, 1.0);
      factor = edge >= mortar_size ? 0.0 : mortar_smooth <= 0.0 ? 1.0 : smoothstep(0.0, mortar_smooth, 1.0 - edge / max(mortar_size, 1e-6));
      color_ = mix(mix(color1, color2, roll), mortar, factor);`,
  },
  checker: {
    title: 'Checker Texture', inputs: [place, color('Color1', '#cccccc'), color('Color2', '#333333'), scale()], outputs: [color('Color'), number('Factor')],
    glsl: 'vec3 c = floor(vector * scale + 1e-5); factor = mod(c.x + c.y + c.z, 2.0) < 0.5 ? 1.0 : 0.0; color_ = mix(color2, color1, factor);',
  },
  gradient: {
    title: 'Gradient Texture', inputs: [place], outputs: [color('Color'), number('Factor')],
    options: { type: ['Linear', 'Quadratic', 'Easing', 'Diagonal', 'Spherical', 'Quadratic Sphere', 'Radial'] },
    glsl: ({ options }) => `float ball = max(1.0 - length(vector), 0.0), along = clamp(vector.x, 0.0, 1.0); factor = clamp(${{
      Linear: 'along', Quadratic: 'along * along', Easing: 'along * along * (3.0 - 2.0 * along)', Diagonal: '(vector.x + vector.y) * 0.5',
      Spherical: 'ball', 'Quadratic Sphere': 'ball * ball', Radial: 'atan(vector.y, vector.x) / ND_TAU + 0.5',
    }[options.type]}, 0.0, 1.0); color_ = vec3(factor);`,
  },
  whiteNoise: {
    title: 'White Noise Texture', about: 'A new random number for every place',
    inputs: [{ ...place, when: { dimensions: ['2D', '3D', '4D'] } }, number('W', 0, { when: { dimensions: ['1D', '4D'] } })],
    outputs: [number('Value'), color('Color')], options: { dimensions: ['3D', '1D', '2D', '4D'] },
    glsl: ({ options }) => `color_ = ndRandomAt(${{ '1D': 'vec3(w, 0.0, 0.0)', '2D': 'vec3(vector.xy, 0.0)', '3D': 'vector', '4D': 'vector + ndRandomAt(vec3(w, 1.0, 2.0))' }[options.dimensions]}); value = color_.x;`,
  },
  gabor: {
    title: 'Gabor Texture', about: 'Scattered patches of waves that can share one direction',
    inputs: [place, scale(), number('Frequency', 2, { min: 0, max: 50 }), factor('Anisotropy', 1), number('Orientation', 0.785, { min: -3.1416, max: 3.1416 })],
    outputs: [number('Value'), number('Phase'), number('Intensity')],
    glsl: `vec2 at = vector.xy * scale, home = floor(at), wave_ = vec2(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) for (int k = 0; k < 3; k++) {
        vec3 roll = ndRandom(vec3(home + vec2(x, y), float(k) + 3.0)); vec2 d = at - home - vec2(x, y) - roll.xy;
        float reach = max(1.0 - dot(d, d), 0.0), angle = orientation + (roll.z - 0.5) * ND_TAU * (1.0 - anisotropy);
        float turn_ = ND_TAU * (frequency * dot(d, vec2(cos(angle), sin(angle))) + fract(roll.z * 57.0) * (1.0 - anisotropy));
        wave_ += reach * reach * vec2(cos(turn_), sin(turn_));
      }
      value = clamp(0.5 + 0.35 * wave_.y, 0.0, 1.0); phase = atan(wave_.y, wave_.x) / ND_TAU + 0.5; intensity = clamp(length(wave_) * 0.6, 0.0, 1.0);`,
  },
});

// ---------- Color ----------
const HSV_BLEND = change => `vec3 x = ndToHsv(max(a, 0.0)), y = ndToHsv(max(b, 0.0)); vec3 mixed = ${change};`;
/** Blender's blend modes. a is the first colour, b the second. */
const BLENDS = {
  Mix: 'vec3 mixed = b;', Darken: 'vec3 mixed = min(a, b);', Multiply: 'vec3 mixed = a * b;',
  'Color Burn': 'vec3 mixed = 1.0 - min(ndDivide(1.0 - a, b) + step(b, vec3(0.0)) * step(a, vec3(0.999)), 1.0);',
  Lighten: 'vec3 mixed = max(a, b);', Screen: 'vec3 mixed = 1.0 - (1.0 - a) * (1.0 - b);',
  'Color Dodge': 'vec3 mixed = min(ndDivide(a, 1.0 - b) + step(vec3(1.0), b) * step(vec3(0.001), a), 1.0);',
  Add: 'vec3 mixed = a + b;', Overlay: 'vec3 mixed = mix(2.0 * a * b, 1.0 - 2.0 * (1.0 - a) * (1.0 - b), step(0.5, a));',
  'Soft Light': 'vec3 mixed = (1.0 - a) * b * a + a * (1.0 - (1.0 - a) * (1.0 - b));', 'Linear Light': 'vec3 mixed = a + 2.0 * b - 1.0;',
  Difference: 'vec3 mixed = abs(a - b);', Exclusion: 'vec3 mixed = a + b - 2.0 * a * b;', Subtract: 'vec3 mixed = a - b;', Divide: 'vec3 mixed = ndDivide(a, b);',
  Hue: HSV_BLEND('y.y == 0.0 ? a : ndFromHsv(vec3(y.x, x.y, x.z))'), Saturation: HSV_BLEND('x.y == 0.0 ? a : ndFromHsv(vec3(x.x, y.y, x.z))'),
  Color: HSV_BLEND('y.y == 0.0 ? a : ndFromHsv(vec3(y.x, y.y, x.z))'), Value: HSV_BLEND('ndFromHsv(vec3(x.x, x.y, y.z))'),
};
const isNumber = value => typeof value === 'number' && Number.isFinite(value);
export const isHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

function checkStops(stops) {
  if (!Array.isArray(stops) || !stops.length || stops.length > MAX_STOPS) throw new Error(`a colour ramp needs 1 to ${MAX_STOPS} stops`);
  return stops.map(stop => {
    if (!isNumber(stop?.at) || !isHex(stop.color)) throw new Error('a stop needs a number "at" and a "color" like #ff1a6b');
    return { at: stop.at, color: stop.color };
  });
}
function checkCurve(points) {
  if (!Array.isArray(points) || points.length < 2 || points.length > MAX_POINTS) throw new Error(`a curve needs 2 to ${MAX_POINTS} points`);
  return points.map(point => {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(isNumber)) throw new Error('a curve point is [x, y]');
    return [...point];
  });
}
// Points pad the four rows by repeating the last one, so any count gives the same amount of settings.
function curveRows(points) {
  const sorted = points.toSorted((a, b) => a[0] - b[0]);
  const at = Array.from({ length: MAX_POINTS }, (_, i) => sorted[Math.min(i, sorted.length - 1)]);
  return [0, 2, 4, 6].map(i => [...at[i], ...at[i + 1]]);
}
const STRAIGHT = () => [[0, 0], [1, 1]];
const curve = { widget: 'curve', default: STRAIGHT(), check: checkCurve, rows: curveRows };
const isStraight = points => points.length === 2 && points.every(([x, y]) => x === y);
const curveCall = (name, points, x) => `ndCurve(${x}, vec2[8](${[0, 1, 2, 3].map(i => `${name}${i}.xy, ${name}${i}.zw`).join(', ')}), ${points.length})`;

function rampGlsl({ options, data }) {
  const count = data.stops.length, all = Array.from({ length: count }, (_, i) => `stops${i}`);
  const pick = data.stops.slice(1).map((_, i) => `else if (t < stops${i + 1}.a) { x = ${all[Math.max(i - 1, 0)]}; a = ${all[i]}; b = ${all[i + 1]}; y = ${all[Math.min(i + 2, count - 1)]}; }`);
  const inHsv = options['color mode'] === 'HSV';
  const blend = {
    Constant: 'a.rgb', Linear: 'mix(a.rgb, b.rgb, f)', Ease: 'mix(a.rgb, b.rgb, f * f * (3.0 - 2.0 * f))',
    Cardinal: '0.5 * (2.0 * a.rgb + (b.rgb - x.rgb) * f + (2.0 * x.rgb - 5.0 * a.rgb + 4.0 * b.rgb - y.rgb) * f * f + (3.0 * a.rgb - x.rgb - 3.0 * b.rgb + y.rgb) * f * f * f)',
    'B-Spline': '(x.rgb * (1.0 - f) * (1.0 - f) * (1.0 - f) + a.rgb * (3.0 * f * f * f - 6.0 * f * f + 4.0) + b.rgb * (-3.0 * f * f * f + 3.0 * f * f + 3.0 * f + 1.0) + y.rgb * f * f * f) / 6.0',
  }[options.interpolation];
  return `float t = factor; vec4 x = ${all.at(-1)}, a = x, b = x, y = x;
    if (t < stops0.a) { x = a = b = y = stops0; } ${pick.join('\n')}
    float f = clamp((t - a.a) / max(b.a - a.a, 1e-5), 0.0, 1.0);
    ${inHsv ? 'x.rgb = ndToHsv(x.rgb); a.rgb = ndToHsv(a.rgb); b.rgb = ndToHsv(b.rgb); y.rgb = ndToHsv(y.rgb); x.r -= floor(x.r - a.r + 0.5); b.r -= floor(b.r - a.r + 0.5); y.r -= floor(y.r - b.r + 0.5);' : ''}
    color_ = ${inHsv ? `ndFromHsv(${blend})` : `clamp(${blend}, 0.0, 1.0)`};`;
}

const mixed = (type, name, usual) => [
  type('A', usual[0], { name: `A${name}`, title: 'A', code: `a${name.toLowerCase()}`.trim().replace(' ', '_'), when: { data: [name.trim() || 'Color'] } }),
  type('B', usual[1], { name: `B${name}`, title: 'B', code: `b${name.toLowerCase()}`.trim().replace(' ', '_'), when: { data: [name.trim() || 'Color'] } }),
];
const COLOR = define('Color', {
  mix: {
    title: 'Mix', about: 'Blends two colours, numbers or vectors',
    inputs: [factor(), ...mixed(color, '', ['#808080', '#808080']), ...mixed(number, ' Float', [0, 0]), ...mixed(vector, ' Vector', [[0, 0, 0], [0, 0, 0]])],
    outputs: [
      color('Result', undefined, { when: { data: ['Color'] } }), number('Result Float', 0, { title: 'Result', when: { data: ['Float'] } }),
      vector('Result Vector', undefined, { title: 'Result', when: { data: ['Vector'] } }),
    ],
    options: { data: ['Color', 'Float', 'Vector'], blend: Object.keys(BLENDS), 'clamp factor': ON_FLAG, 'clamp result': FLAG },
    optionWhen: { blend: { data: ['Color'] }, 'clamp result': { data: ['Color'] } },
    glsl: ({ options }) => `float f = ${options['clamp factor'] ? 'clamp(factor, 0.0, 1.0)' : 'factor'};
      ${BLENDS[options.data === 'Color' ? options.blend : 'Mix']} result = mix(a, mixed, f); ${options['clamp result'] ? 'result = clamp(result, 0.0, 1.0);' : ''}
      result_float = mix(a_float, b_float, f); result_vector = mix(a_vector, b_vector, f);`,
  },
  colorRamp: {
    title: 'Color Ramp', about: 'Turns a number into colours chosen on a strip', inputs: [factor()], outputs: [color('Color')],
    options: { interpolation: ['Linear', 'Constant', 'Ease', 'Cardinal', 'B-Spline'], 'color mode': ['RGB', 'HSV'] },
    data: { stops: { widget: 'ramp', default: [{ at: 0, color: '#000000' }, { at: 1, color: '#ffffff' }], check: checkStops, rows: stops => stops.toSorted((a, b) => a.at - b.at).map(stop => [...hexToRgb(stop.color), stop.at]) } },
    glsl: rampGlsl,
  },
  rgbCurves: {
    title: 'RGB Curves', about: 'Bends the tone of all channels together (C) or one by one',
    inputs: [factor('Factor', 1), color('Color', '#808080')], outputs: [color('Color', undefined, { code: 'result' })],
    data: { C: curve, R: curve, G: curve, B: curve },
    glsl: ({ data }) => {
      const bend = (name, x) => (isStraight(data[name]) ? x : curveCall(name, data[name], x));
      return `vec3 bent = vec3(${['r', 'g', 'b'].map(part => bend(part.toUpperCase(), bend('C', `color_.${part}`))).join(', ')}); result = mix(color_, bent, factor);`;
    },
  },
  hueSaturation: {
    title: 'Hue/Saturation/Value', inputs: [factor('Hue'), number('Saturation', 1, { min: 0, max: 2 }), number('Value', 1, { min: 0, max: 2 }), factor('Factor', 1), color('Color', '#cccccc')],
    outputs: [color('Color', undefined, { code: 'result' })],
    glsl: 'vec3 h = ndToHsv(max(color_, 0.0)); result = mix(color_, ndFromHsv(vec3(h.x + hue - 0.5, clamp(h.y * saturation, 0.0, 1.0), h.z * value)), factor);',
  },
  brightContrast: {
    title: 'Brightness/Contrast', inputs: [color('Color', '#ffffff'), number('Bright', 0, { min: -1, max: 1 }), number('Contrast', 0, { min: -1, max: 5 })],
    outputs: [color('Color', undefined, { code: 'result' })], glsl: 'result = max((color_ - 0.5) * (1.0 + contrast) + 0.5 + bright, 0.0);',
  },
  gamma: {
    title: 'Gamma', inputs: [color('Color', '#ffffff'), number('Gamma', 1, { min: 0.001, max: 10 })], outputs: [color('Color', undefined, { code: 'result' })],
    glsl: 'result = pow(max(color_, 0.0), vec3(gamma));',
  },
  invert: {
    title: 'Invert Color', inputs: [factor('Factor', 1), color('Color', '#000000')], outputs: [color('Color', undefined, { code: 'result' })],
    glsl: 'result = mix(color_, 1.0 - color_, factor);',
  },
  posterize: {
    title: 'Posterize', about: 'Few flat steps of colour', inputs: [color('Color', '#ffffff'), number('Steps', 8, { min: 2, max: 32 })],
    outputs: [color('Color', undefined, { code: 'result' })], glsl: 'result = floor(color_ * steps) / steps;',
  },
  exposure: {
    title: 'Exposure', inputs: [color('Color', '#ffffff'), number('Exposure', 0, { min: -10, max: 10 })],
    outputs: [color('Color', undefined, { code: 'result' })], glsl: 'result = color_ * exp2(exposure);',
  },
  colorBalance: {
    title: 'Color Balance', about: 'Lift changes the dark parts, gamma the middle and gain the bright parts',
    inputs: [factor('Factor', 1), color('Color', '#ffffff'), color('Lift', '#808080'), color('Gamma', '#808080'), color('Gain', '#808080')],
    outputs: [color('Color', undefined, { code: 'result' })],
    glsl: 'vec3 low = lift * 2.0 - 1.0, x = max(color_ * gain * 2.0, 0.0); x = max(x + low * (1.0 - min(x, 1.0)) * 0.5, 0.0); result = mix(color_, pow(x, 1.0 / max(gamma * 2.0, 0.01)), factor);',
  },
});

// ---------- Vector and math: the operation decides the sockets ----------
// [sockets used, GLSL, names of the sockets when they are not all "Value"]
const MATH = {
  Add: [2, 'a + b'], Subtract: [2, 'a - b'], Multiply: [2, 'a * b'], Divide: [2, 'ndDivide(a, b)'], 'Multiply Add': [3, 'a * b + c', ['Value', 'Multiplier', 'Addend']],
  Power: [2, 'ndPower(a, b)', ['Base', 'Exponent']], Logarithm: [2, 'a > 0.0 && b > 0.0 ? ndDivide(log(a), log(b)) : 0.0', ['Value', 'Base']],
  'Square Root': [1, 'sqrt(max(a, 0.0))'], 'Inverse Square Root': [1, 'a > 0.0 ? inversesqrt(a) : 0.0'], Absolute: [1, 'abs(a)'], Exponent: [1, 'exp(a)'],
  Minimum: [2, 'min(a, b)'], Maximum: [2, 'max(a, b)'], 'Less Than': [2, 'a < b ? 1.0 : 0.0', ['Value', 'Threshold']], 'Greater Than': [2, 'a > b ? 1.0 : 0.0', ['Value', 'Threshold']],
  Sign: [1, 'sign(a)'], Compare: [3, 'abs(a - b) <= max(c, 1e-5) ? 1.0 : 0.0', ['Value', 'Value', 'Epsilon']],
  'Smooth Minimum': [3, 'ndSmoothMin(a, b, c)', ['Value', 'Value', 'Distance']], 'Smooth Maximum': [3, '-ndSmoothMin(-a, -b, c)', ['Value', 'Value', 'Distance']],
  Round: [1, 'floor(a + 0.5)'], Floor: [1, 'floor(a)'], Ceil: [1, 'ceil(a)'], Truncate: [1, 'trunc(a)'], Fraction: [1, 'fract(a)'],
  'Truncated Modulo': [2, 'b == 0.0 ? 0.0 : a - b * trunc(a / b)'], 'Floored Modulo': [2, 'b == 0.0 ? 0.0 : mod(a, b)'],
  Wrap: [3, 'ndWrap(a, b, c)', ['Value', 'Max', 'Min']], Snap: [2, 'floor(ndDivide(a, b)) * b', ['Value', 'Increment']],
  'Ping-Pong': [2, 'b == 0.0 ? 0.0 : abs(fract((a - b) / (b * 2.0)) * b * 2.0 - b)', ['Value', 'Scale']],
  Sine: [1, 'sin(a)'], Cosine: [1, 'cos(a)'], Tangent: [1, 'tan(a)'], Arcsine: [1, 'asin(clamp(a, -1.0, 1.0))'], Arccosine: [1, 'acos(clamp(a, -1.0, 1.0))'],
  Arctangent: [1, 'atan(a)'], 'Arctan2': [2, 'a == 0.0 && b == 0.0 ? 0.0 : atan(a, b)'], 'Hyperbolic Sine': [1, 'sinh(a)'], 'Hyperbolic Cosine': [1, 'cosh(a)'], 'Hyperbolic Tangent': [1, 'tanh(a)'],
  'To Radians': [1, 'radians(a)', ['Degrees']], 'To Degrees': [1, 'degrees(a)', ['Radians']],
};
const pointwise = (count, glsl, names) => [count, glsl, 'vector', names];
// [vectors used, GLSL, which output it sets, names, uses the Scale socket]
const VECTOR_MATH = {
  Add: pointwise(2, 'a + b'), Subtract: pointwise(2, 'a - b'), Multiply: pointwise(2, 'a * b'), Divide: pointwise(2, 'ndDivide(a, b)'),
  'Multiply Add': pointwise(3, 'a * b + c', ['Vector', 'Multiplier', 'Addend']), 'Cross Product': pointwise(2, 'cross(a, b)'),
  Project: pointwise(2, 'dot(b, b) == 0.0 ? vec3(0.0) : b * dot(a, b) / dot(b, b)'), Reflect: pointwise(2, 'dot(b, b) == 0.0 ? a : reflect(a, normalize(b))'),
  Refract: [2, 'dot(b, b) == 0.0 ? a : refract(a, normalize(b), scale)', 'vector', null, true], Faceforward: pointwise(3, 'faceforward(a, b, c)', ['Vector', 'Incident', 'Reference']),
  'Dot Product': [2, 'dot(a, b)', 'value'], Distance: [2, 'distance(a, b)', 'value'], Length: [1, 'length(a)', 'value'], Scale: [1, 'a * scale', 'vector', null, true],
  Normalize: pointwise(1, 'dot(a, a) == 0.0 ? vec3(0.0) : normalize(a)'), Absolute: pointwise(1, 'abs(a)'),
  Power: pointwise(2, 'vec3(ndPower(a.x, b.x), ndPower(a.y, b.y), ndPower(a.z, b.z))', ['Base', 'Exponent']), Sign: pointwise(1, 'sign(a)'),
  Minimum: pointwise(2, 'min(a, b)'), Maximum: pointwise(2, 'max(a, b)'), Floor: pointwise(1, 'floor(a)'), Ceil: pointwise(1, 'ceil(a)'), Fraction: pointwise(1, 'fract(a)'),
  Modulo: pointwise(2, 'a - b * trunc(ndDivide(a, b))'), Wrap: pointwise(3, 'vec3(ndWrap(a.x, b.x, c.x), ndWrap(a.y, b.y, c.y), ndWrap(a.z, b.z, c.z))', ['Vector', 'Max', 'Min']),
  Snap: pointwise(2, 'floor(ndDivide(a, b)) * b', ['Vector', 'Increment']), Sine: pointwise(1, 'sin(a)'), Cosine: pointwise(1, 'cos(a)'), Tangent: pointwise(1, 'tan(a)'),
};
const only = (table, test) => Object.keys(table).filter(name => test(table[name]));
/** The three sockets of a math node, with a title for each operation. */
const operands = (make, table, usual, label) => [0, 1, 2].map(i => make(['A', 'B', 'C'][i], usual[i], {
  title: label, titles: Object.fromEntries(Object.entries(table).flatMap(([name, row]) => { const names = row.find(Array.isArray); return names?.[i] ? [[name, names[i]]] : []; })),
  when: { operation: only(table, row => row[0] > i) },
}));

const VECTOR = define('Vector', {
  mapping: {
    title: 'Mapping', about: 'Moves, turns and scales a texture place',
    inputs: [place, vector('Location', [0, 0, 0], { when: { type: ['Point', 'Texture'] } }), vector('Rotation'), vector('Scale', [1, 1, 1])],
    outputs: [vector('Vector', undefined, { code: 'result' })], options: { type: ['Point', 'Texture', 'Vector', 'Normal'] },
    glsl: ({ options }) => `result = ${{
      Point: 'ndEuler(vector * scale, rotation) + location', Texture: 'ndDivide(ndEulerBack(vector - location, rotation), scale)', Vector: 'ndEuler(vector * scale, rotation)',
      Normal: 'normalize(ndEuler(ndDivide(vector, scale), rotation) + vec3(0.0, 0.0, 1e-7))',
    }[options.type]};`,
  },
  normal: {
    title: 'Normal', about: 'A fixed direction, and how far the surface faces it', inputs: [facing, vector('Direction', [0.4, 0.6, 0.7])], outputs: [vector('Normal', undefined, { code: 'result' }), number('Dot')],
    glsl: 'result = normalize(direction + vec3(0.0, 0.0, 1e-7)); dot_ = dot(result, normalize(normal));',
  },
  bump: {
    title: 'Bump', about: 'Makes the light believe a height', inputs: [factor('Strength', 1), number('Distance', 1, { min: 0, max: 1000 }), number('Height', 1), facing],
    outputs: [vector('Normal', undefined, { code: 'result' })], options: { invert: FLAG },
    glsl: ({ options, stage }) => `float rise = height * distance_ * ${options.invert ? '-1.0' : '1.0'}; vec2 slope = vec2(dFdx(rise), dFdy(rise));
      ${stage === 'page' ? `vec3 bent = normal - vec3(slope * uPixel * ${PAGE_UNIT}.0, 0.0) * 0.1;`
        : `vec3 along = dFdx(vWorld), up = dFdy(vWorld), r1 = cross(up, normal), r2 = cross(normal, along); float area = dot(along, r1);
      vec3 bent = abs(area) * normal - sign(area) * (slope.x * r1 + slope.y * r2);`}
      result = dot(bent, bent) == 0.0 ? normal : normalize(mix(normal, normalize(bent), strength));`,
  },
  vectorMath: {
    title: 'Vector Math', about: 'Arithmetic on x, y and z',
    inputs: [...operands(vector, VECTOR_MATH, [], 'Vector'), number('Scale', 1, { when: { operation: only(VECTOR_MATH, row => row[4]) } })],
    outputs: [vector('Vector', undefined, { when: { operation: only(VECTOR_MATH, row => row[2] === 'vector') } }), number('Value', 0, { when: { operation: only(VECTOR_MATH, row => row[2] === 'value') } })],
    options: { operation: Object.keys(VECTOR_MATH) },
    glsl: ({ options }) => { const [, glsl, target] = VECTOR_MATH[options.operation]; return `vector = vec3(0.0); value = 0.0; ${target} = ${glsl};`; },
  },
  vectorRotate: {
    title: 'Vector Rotate', about: 'Turns a place about a centre',
    inputs: [
      place, vector('Center'), vector('Axis', [0, 0, 1], { when: { type: ['Axis Angle'] } }), number('Angle', 0, { when: { type: ['Axis Angle', 'X Axis', 'Y Axis', 'Z Axis'] } }),
      vector('Rotation', undefined, { when: { type: ['Euler'] } }),
    ],
    outputs: [vector('Vector', undefined, { code: 'result' })], options: { type: ['Axis Angle', 'X Axis', 'Y Axis', 'Z Axis', 'Euler'], invert: FLAG },
    glsl: ({ options }) => (options.type === 'Euler'
      ? `result = ${options.invert ? 'ndEulerBack' : 'ndEuler'}(vector - center, rotation) + center;`
      : `result = ndTurn(vector - center, ${{ 'Axis Angle': 'axis', 'X Axis': 'vec3(1, 0, 0)', 'Y Axis': 'vec3(0, 1, 0)', 'Z Axis': 'vec3(0, 0, 1)' }[options.type]}, ${options.invert ? '-' : ''}angle) + center;`),
  },
  displacement: {
    title: 'Page Displacement', about: 'Pushes the picture along a direction. Link it to Warp of the Page Output', only: 'page',
    inputs: [pagePlace, number('Height', 0), number('Midlevel', 0.5), number('Scale', 0.2), vector('Direction', [1, 0, 0])], outputs: [vector('Vector', undefined, { code: 'result' })],
    glsl: 'result = vector + direction * (height - midlevel) * scale;',
  },
});

// ---------- Converter ----------
const COLOR_PARTS = [['Red', 'Hue', 'Hue'], ['Green', 'Saturation', 'Saturation'], ['Blue', 'Value', 'Lightness']]
  .map(([red, hsv, hsl]) => [red, { name: red, titles: { HSV: hsv, HSL: hsl }, titleBy: 'mode' }]);
const COLOR_MODE = { mode: ['RGB', 'HSV', 'HSL'] };
const CONVERTER = define('Converter', {
  math: {
    title: 'Math', about: 'Arithmetic on numbers', inputs: operands(number, MATH, [0.5, 0.5, 0.5], 'Value'), outputs: [number('Value')],
    options: { operation: Object.keys(MATH), clamp: FLAG },
    glsl: ({ options }) => `value = ${MATH[options.operation][1]}; ${options.clamp ? 'value = clamp(value, 0.0, 1.0);' : ''}`,
  },
  mapRange: {
    title: 'Map Range', about: 'Moves a number from one range to another',
    inputs: [number('Value', 1), number('From Min', 0), number('From Max', 1), number('To Min', 0), number('To Max', 1), number('Steps', 4, { min: 1, max: 100, when: { interpolation: ['Stepped Linear'] } })],
    outputs: [number('Result')], options: { interpolation: ['Linear', 'Stepped Linear', 'Smooth Step', 'Smoother Step'], clamp: ON_FLAG },
    glsl: ({ options }) => `float t = ndDivide(value - from_min, from_max - from_min); ${{
      Linear: '', 'Stepped Linear': 't = floor(t * (steps + 1.0)) / max(steps, 1.0);', 'Smooth Step': 't = clamp(t, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t);',
      'Smoother Step': 't = clamp(t, 0.0, 1.0); t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);',
    }[options.interpolation]} result = mix(to_min, to_max, ${options.clamp ? 'clamp(t, 0.0, 1.0)' : 't'});`,
  },
  clamp: {
    title: 'Clamp', inputs: [number('Value', 1), number('Min', 0), number('Max', 1)], outputs: [number('Result')], options: { type: ['Min Max', 'Range'] },
    glsl: ({ options }) => (options.type === 'Range' ? 'result = clamp(value, min(min_, max_), max(min_, max_));' : 'result = min(max(value, min_), max_);'),
  },
  floatCurve: {
    title: 'Float Curve', about: 'Bends a number along a drawn line', inputs: [factor('Factor', 1), number('Value', 1)], outputs: [number('Value', 0, { code: 'result' })],
    data: { curve }, glsl: ({ data }) => `result = mix(value, ${curveCall('curve', data.curve, 'value')}, factor);`,
  },
  combineXyz: { title: 'Combine XYZ', inputs: [number('X'), number('Y'), number('Z')], outputs: [vector('Vector')], glsl: 'vector = vec3(x, y, z);' },
  separateXyz: { title: 'Separate XYZ', inputs: [vector('Vector')], outputs: [number('X'), number('Y'), number('Z')], glsl: 'x = vector.x; y = vector.y; z = vector.z;' },
  combineColor: {
    title: 'Combine Color', inputs: COLOR_PARTS.map(([name, more]) => factor(name, 0, more)), outputs: [color('Color')], options: COLOR_MODE,
    glsl: ({ options }) => `color_ = ${{ RGB: '', HSV: 'ndFromHsv', HSL: 'ndFromHsl' }[options.mode]}(vec3(red, green, blue));`,
  },
  separateColor: {
    title: 'Separate Color', inputs: [color('Color', '#cccccc')], outputs: COLOR_PARTS.map(([name, more]) => number(name, 0, more)), options: COLOR_MODE,
    glsl: ({ options }) => `vec3 parts = ${{ RGB: '', HSV: 'ndToHsv', HSL: 'ndToHsl' }[options.mode]}(color_); red = parts.x; green = parts.y; blue = parts.z;`,
  },
  shaderToRgb: {
    title: 'Shader to RGB', about: 'The light on the surface as a picture, for ramps. Color is the lit paint, Light 0 in shade and 1 in full light',
    outputs: [color('Color'), number('Light')],
    inputs: [facing],
    glsl: onPage('light_ = clamp(m.light + dot(normal - ndSeen(m.normal), vec3(0.57)), 0.0, 1.0); color_ = m.base * light_;',
      'light_ = dot(normalize(normal), cameraKey()) * 0.5 + 0.5; color_ = vec3(light_);'),
  },
  rgbToBw: { title: 'RGB to BW', inputs: [color('Color', '#808080')], outputs: [number('Value')], glsl: 'value = ndLuminance(color_);' },
  blackbody: {
    title: 'Blackbody', about: 'The colour of glowing heat', inputs: [number('Temperature', 1500, { min: 800, max: 12000 })], outputs: [color('Color')],
    glsl: `float t = clamp(temperature, 800.0, 40000.0) / 100.0;
      color_ = clamp(vec3(t <= 66.0 ? 1.0 : 1.2929 * pow(t - 60.0, -0.1332), t <= 66.0 ? 0.3901 * log(t) - 0.6318 : 1.1299 * pow(t - 60.0, -0.0755), t >= 66.0 ? 1.0 : t <= 19.0 ? 0.0 : 0.5432 * log(t - 10.0) - 1.1963), 0.0, 1.0);`,
  },
  wavelength: {
    title: 'Wavelength', about: 'The colour of light of one wavelength, in nanometres', inputs: [number('Wavelength', 500, { min: 380, max: 780 })], outputs: [color('Color')],
    glsl: 'vec3 d = (wavelength - vec3(610.0, 545.0, 450.0)) / vec3(48.0, 42.0, 30.0); color_ = exp(-d * d); color_.r += 0.3 * exp(-pow((wavelength - 415.0) / 22.0, 2.0));',
  },
});

// ---------- Comic: one node for each layer ----------
const spaced = name => name.replace(/_+$/, '').replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toLowerCase();
const titled = name => { const words = spaced(name); return words[0].toUpperCase() + words.slice(1); };
export const layerNodeType = layer => `layer:${layer}`;

function layerNode([layer, { group, about, params, tints = {}, glsl }]) {
  const isWarp = group === 'warp';
  const settings = [
    ...Object.entries(params).map(([name, [usual, min, max]]) => number(name, usual, { title: titled(name), code: name, min, max, limitLink: true })),
    ...Object.entries(tints).map(([name, usual]) => color(name, usual, { title: titled(name), code: name })),
    factor('Strength', 1, { code: 'node_strength' }), factor('Mask', 1, { code: 'node_mask', min: 0, max: 1 }),
  ];
  const shared = { title: titled(layer), category: 'Comic', group, about, only: 'page', data: {} };
  if (isWarp) return [layerNodeType(layer), {
    ...shared, options: {}, inputs: [{ ...pagePlace, code: 'node_place' }, ...settings], outputs: [vector('Vector', undefined, { code: 'node_result' })],
    glsl: `vec2 p = node_place.xy * ${PAGE_UNIT}.0, node_from = p; ${glsl}\n node_result = vec3(mix(node_from, p, node_strength * node_mask) / ${PAGE_UNIT}.0, 0.0);`,
  }];
  return [layerNodeType(layer), {
    ...shared, options: { where: Object.keys(PLACES) },
    inputs: [color('Color', undefined, { implicit: 'paint', code: 'node_color' }), vector('Vector', undefined, { implicit: 'pattern', code: 'node_pattern' }), ...settings],
    outputs: [color('Color', undefined, { code: 'node_result' })],
    glsl: ({ options }) => `vec2 p = node_pattern.xy, q = node_pattern.zw; vec3 color = node_color; float tone = m.tone; ${glsl}\n node_result = mix(node_color, color, node_strength * node_mask * ${PLACES[options.where]});`,
  }];
}
const COMIC = Object.fromEntries(Object.entries(LAYERS).map(layerNode));

// ---------- Group, layout and output: the compiler knows these ----------
const GROUP = define('Group', {
  group: { title: 'Group', about: 'A graph of its own, used as one node', special: true },
  groupInput: { title: 'Group Input', special: true },
  groupOutput: { title: 'Group Output', special: true },
});
const LAYOUT = define('Layout', {
  reroute: { title: 'Reroute', about: 'A corner in a wire', special: true, inputs: [color('Input')], outputs: [color('Output')] },
  frame: { title: 'Frame', about: 'A box with a name, to keep nodes together', special: true },
});
const OUTPUT = define('Output', {
  pageOutput: {
    title: 'Page Output', about: 'The finished print. Warp is the place on the page to read the picture from', only: 'page', special: true,
    inputs: [color('Color', undefined, { implicit: 'paint' }), vector('Warp', undefined, { implicit: 'page' })],
  },
  surfaceOutput: {
    title: 'Surface Output', about: 'Paint for one material. A line is drawn where Ink ID changes', only: 'surface', special: true,
    inputs: [
      color('Color', '#cccccc'), factor('Glow', 0), factor('Ink ID', 0.5), vector('Light Key', undefined, { implicit: 'lightKey' }), facing,
      number('Brush Size', 0.4, { min: 0.02, max: 10 }),
    ],
  },
});

export const NODES = { ...INPUT, ...TEXTURE, ...COLOR, ...VECTOR, ...CONVERTER, ...COMIC, ...GROUP, ...LAYOUT, ...OUTPUT };

/** Every option of a node, with the usual choice where none was made. */
export function optionsOf(node) {
  const { options } = NODES[node.type];
  return Object.fromEntries(Object.entries(options).map(([name, choices]) => [name, node.options?.[name] ?? choices[0]]));
}

/** Ramps and curves of a node, or their usual form. */
export function dataOf(node) {
  return Object.fromEntries(Object.entries(NODES[node.type].data).map(([name, { default: usual }]) => [name, node.options?.[name] ?? usual]));
}

export const showsFor = (when, options) => !when || Object.entries(when).every(([name, choices]) => choices.includes(options[name]));

/** Names of the options that matter for a node as it is set now. */
export function shownOptions(node) {
  const { options, optionWhen = {} } = NODES[node.type], now = optionsOf(node);
  return Object.keys(options).filter(name => showsFor(optionWhen[name], now));
}

const interfaceSocket = ({ name, type, default: usual, min, max }) => ({ ...socket(type)(name, usual), ...(min !== undefined && { min }), ...(max !== undefined && { max }) });

/** All sockets of a node, hidden ones marked. `groups` are the graph's groups, `inside` the group the node is in. */
export function socketsOf(node, groups = {}, inside = null) {
  if (node.type === 'group') {
    const { inputs = [], outputs = [] } = groups[node.options?.group] ?? {};
    return { inputs: inputs.map(interfaceSocket), outputs: outputs.map(interfaceSocket) };
  }
  if (node.type === 'groupInput') return { inputs: [], outputs: (inside?.inputs ?? []).map(interfaceSocket) };
  if (node.type === 'groupOutput') return { inputs: (inside?.outputs ?? []).map(interfaceSocket), outputs: [] };
  const options = optionsOf(node), spec = NODES[node.type];
  const dress = item => ({ ...item, title: item.titles?.[options[item.titleBy ?? 'operation']] ?? item.title ?? item.name, hidden: !showsFor(item.when, options) });
  return { inputs: spec.inputs.map(dress), outputs: spec.outputs.map(dress) };
}
