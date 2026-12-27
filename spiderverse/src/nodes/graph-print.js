// Prints a scene with a page graph on an unchanged PrintRenderer, by its public options only.
// The effect library's GLSL stands between the looks and the place that calls them, so the graph can step in there.
// Once looks may hold a graph themselves, this file can go and the editor can use PrintRenderer.setLook.
import * as THREE from 'three';
import { PrintRenderer } from '../print.js';
import { compilePageGraph } from './compile.js';

const NAME = 'graph';
const NO_EFFECT = 'Drawn drawEffect(int kind, vec2 p, float age, float drawing, float seed) { return Drawn(vec3(0.0), 0.0, 0.0, 0.0); }';

const shaderOf = ({ functions, warp, body, readsNook }) => `
uniform highp sampler2D tGraph;
mat4 ndColumn(int column) { return mat4(${[0, 1, 2, 3].map(row => `texelFetch(tGraph, ivec2(${row}, column), 0)`).join(', ')}); }
${Object.values(functions).join('\n')}
vec2 ndWarpGraph(int look, vec2 px) { vec2 p = px / uPixel; ${warp}\n return p * uPixel; }
vec3 ndDrawGraph(int look, Mark m) { vec3 color = m.base; ${body}\n return color; }
float ndNook(int look) { return ${readsNook ? '1.0' : '0.0'}; }
#define nookOf ndNook
#define warpLook ndWarpGraph
#define drawLook ndDrawGraph
${NO_EFFECT}`;

export class GraphPrint {
  #renderer;
  #print = null;
  #source = '';
  #style = '';
  #texture = null;

  constructor(renderer) { this.#renderer = renderer; }

  /** Shows a page graph. `whole` is the rest of the look: line, slip, cutout and so on.
   * Only another shader compiles again; other numbers just go into the table. Says whether it compiled. */
  setGraph(graph, whole = {}) {
    const compiled = compilePageGraph(graph, { reader: 'ndColumn' }), source = shaderOf(compiled), style = JSON.stringify(whole);
    const isNew = source !== this.#source || style !== this.#style;
    if (isNew) {
      this.dispose();
      this.#print = new PrintRenderer(this.#renderer, {
        looks: { [NAME]: { layers: [{ layer: 'paint' }], ...whole } }, effects: { effectNames: [], effectShader: source },
      });
      this.#source = source;
      this.#style = style;
    }
    this.#texture?.dispose();
    this.#texture = new THREE.DataTexture(compiled.columns ? compiled.data : new Float32Array(16), 4, Math.max(compiled.columns, 1), THREE.RGBAFormat, THREE.FloatType);
    this.#texture.needsUpdate = true;
    this.#print.uniforms.tGraph = { value: this.#texture };
    return isNew;
  }

  render(scene, camera, options) { this.#print?.render(scene, camera, { ...options, world: NAME, figure: NAME }); }
  dropTargets() { this.#print?.dropTargets(); }

  dispose() {
    this.#print?.dropTargets();
    this.#print?.uniforms.tLayers.value.dispose();
    this.#print?.page.material.dispose();
    this.#print?.page.geometry.dispose();
    this.#print = null;
  }
}
