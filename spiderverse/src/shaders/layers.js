// The layer library, and the compiler that turns stacks of layers into one shader.
// A look = { layers: [{ layer, params?, tints?, strength?, where? }], line, slip, slipFar, cutout, stick, halo }:
// `line` scales the drawn line, `slip` misprints everything, `slipFar` scales the misprint of distant things,
// `cutout` gives the figure a paper edge, `stick` fixes marks to the surface instead of the page,
// `halo: false` leaves out the dots that lamps throw around them.
// Each layer body sees: color (the picture so far), m (the Mark), p (page place in design units),
// q (the same, moving with the figure), tone (0 dark .. 1 light) and its own params and tints by name.
import { COLOUR_LAYERS, WARP_LAYERS } from './layers-colour.js';
import { MARK_LAYERS } from './layers-marks.js';
import { LINE_LAYERS, PAGE_LAYERS } from './layers-line.js';
import { BORROWED_LAYERS } from './layers-borrowed.js';
import { MADE_LAYERS, MADE_PLACES } from './layers-made.js';

export const LAYERS = { ...WARP_LAYERS, ...COLOUR_LAYERS, ...MARK_LAYERS, ...LINE_LAYERS, ...PAGE_LAYERS, ...BORROWED_LAYERS, ...MADE_LAYERS };

/** Where a layer applies. */
export const PLACES = {
  all: '1.0', figure: 'm.figure', world: '(1.0 - m.figure)', light: 'step(0.5, m.light)', shade: 'step(m.light, 0.5)',
  solid: '(1.0 - m.sky)', scenery: '((1.0 - m.figure) * (1.0 - m.sky))', sky: 'm.sky',
  far: 'step(0.5, m.far)', near: 'step(m.far, 0.5)', lamps: 'step(1.9, m.light)', things: 'step(m.light, 1.01)',
  ...MADE_PLACES,   // only on metal, only on skin ...
};
const ROWS = 4;        // rows of settings per layer: params 1-4, params 5-8, first tint + strength, second tint
const PARTS = 'xyzw';

/** Checks a look from a person or a file. Returns a complete copy, or throws with the reason. */
export function checkLook(look) {
  if (look?.graph) look = { ...look, layers: [] };   // the graph itself is checked when it is compiled
  else if (!look || !Array.isArray(look.layers) || !look.layers.length) throw new Error('a look needs a list of layers');
  const number = (value, fallback, name) => {
    const result = value ?? fallback;
    if (!Number.isFinite(result)) throw new Error(`${name} must be a number`);
    return result;
  };
  const layers = look.layers.map(({ layer, params = {}, tints = {}, strength, where = 'all' }) => {
    if (!Object.hasOwn(LAYERS, layer)) throw new Error(`unknown layer: ${layer}`);
    if (!Object.hasOwn(PLACES, where)) throw new Error(`unknown place: ${where}`);
    const known = LAYERS[layer];
    for (const name of Object.keys(params)) if (!known.params[name]) throw new Error(`${layer} has no setting ${name}`);
    for (const name of Object.keys(tints)) if (!known.tints?.[name]) throw new Error(`${layer} has no colour ${name}`);
    return {
      layer, where, strength: number(strength, 1, 'strength'),
      params: Object.fromEntries(Object.entries(known.params).map(([name, [usual]]) => [name, number(params[name], usual, name)])),
      tints: Object.fromEntries(Object.entries(known.tints ?? {}).map(([name, usual]) => {
        const tint = tints[name] ?? usual;
        if (!/^#[0-9a-f]{6}$/i.test(tint)) throw new Error(`${name} must be a colour like #ff1a6b`);
        return [name, tint];
      })),
    };
  });
  return { ...(look.graph && { graph: look.graph }), layers, line: number(look.line, 1, 'line'), slip: number(look.slip, 0, 'slip'), slipFar: number(look.slipFar, 1, 'slipFar'), cutout: look.cutout ? 1 : 0, stick: look.stick ? 1 : 0, halo: look.halo ?? true ? 1 : 0 };
}

function functionOf(name) {
  const { group, params, tints = {}, glsl } = LAYERS[name];
  const locals = Object.keys(params).map((param, i) => `float ${param} = set[${i >> 2}].${PARTS[i & 3]};`)
    .concat(Object.keys(tints).map((tint, i) => `vec3 ${tint} = set[${i + 2}].rgb;`)).join(' ');
  return group === 'warp'
    ? `vec2 layer_${name}(vec2 p, mat4 set) { ${locals}\n ${glsl}\n return p; }`
    : `vec3 layer_${name}(vec3 color, Mark m, mat4 set) { vec2 p = m.px / uPixel, q = m.at / uPixel; float tone = m.tone; ${locals}\n ${glsl}\n return color; }`;
}

/** GLSL for the given looks (checked, by name). `look` numbers follow their order; settings come from tLayers. */
export function compileLooks(looks, compileGraph) {
  const names = Object.keys(looks);
  const used = new Set(names.flatMap(name => looks[name].layers.map(({ layer }) => layer)));
  let column = 0;
  const functions = {}, nooks = new Set();
  const bodies = names.map((name, number) => {
    if (looks[name].graph) {
      const { functions: own, warp, body, columns, readsNook } = compileGraph(looks[name].graph, { firstColumn: column });
      column += columns;
      Object.assign(functions, own);
      if (readsNook) nooks.add(name);
      return { number, warps: warp, draws: body };
    }
    const warps = [], draws = [];
    for (const { layer, where } of looks[name].layers) {
      const settings = `settings(${column++})`;
      if (LAYERS[layer].group === 'warp') warps.push(`p = mix(p, layer_${layer}(p, ${settings}), ${settings}[2].a);`);
      // One material covers little of the page: skip its work everywhere else.
      else draws.push(`${where in MADE_PLACES ? `if (${PLACES[where]} > 0.5) ` : ''}{ s = ${settings}; color = mix(color, layer_${layer}(color, m, s), s[2].a * ${PLACES[where]}); }`);
    }
    return { number, warps: warps.join('\n '), draws: draws.join('\n ') };
  });
  const branch = (part, kind) => bodies.filter(body => body[part]).map(body => `if (look == ${body.number}) {\n ${kind}${body[part]}\n }`).join('\n else ');
  const pick = field => names.map((name, i) => (i === names.length - 1 ? looks[name][field].toFixed(3) : `look == ${i} ? ${looks[name][field].toFixed(3)} : `)).join('');
  return `
const int LOOK_COUNT = ${names.length};
mat4 settings(int layer) { return mat4(${[0, 1, 2, 3].map(row => `texelFetch(tLayers, ivec2(layer, ${row}), 0)`).join(', ')}); }
float lineScale(int look) { return ${pick('line')}; }
float slipOf(int look) { return ${pick('slip')}; }
float slipFarOf(int look) { return ${pick('slipFar')}; }
float stickOf(int look) { return ${pick('stick')}; }
float nookOf(int look) { return ${names.map((name, i) => `${i === names.length - 1 ? '' : `look == ${i} ? `}${nooks.has(name) || looks[name].layers.some(({ layer }) => LAYERS[layer].glsl.includes('m.nook')) ? '1.0' : '0.0'}`).join(' : ')}; }
float haloOf(int look) { return ${pick('halo')}; }
float cutoutOf(int look) { return ${pick('cutout')}; }
${[...used].map(functionOf).join('\n')}
${Object.values(functions).join('\n')}
vec2 warpLook(int look, vec2 px) { vec2 p = px / uPixel; ${branch('warps', '')}
 return p * uPixel; }
vec3 drawLook(int look, Mark m) { vec3 color = m.base; ${branch('draws', 'mat4 s; ')}
 return color; }
`;
}

const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;

/** The settings of all layers as one image: a column per layer. Returns { data, width, height }. */
export function layerSettings(looks, compileGraph) {
  // A graph brings finished columns of 16 numbers; a layer is written into one.
  const layers = Object.values(looks).flatMap(look => {
    if (!look.graph) return look.layers;
    const { data, columns } = compileGraph(look.graph);
    return Array.from({ length: columns }, (_, i) => ({ column: data.subarray(i * 16, i * 16 + 16) }));
  });
  const data = new Float32Array(layers.length * ROWS * 4);
  layers.forEach(({ column, params, tints, strength }, x) => {
    const put = (row, i, value) => { data[(row * layers.length + x) * 4 + i] = value; };
    if (column) { column.forEach((value, i) => put(i >> 2, i & 3, value)); return; }
    Object.values(params).forEach((value, i) => put(i >> 2, i & 3, value));
    Object.values(tints).forEach((tint, i) => [0, 1, 2].forEach(c => put(2 + i, c, channel(tint, c))));
    put(2, 3, strength);
  });
  return { data, width: layers.length, height: ROWS };
}
