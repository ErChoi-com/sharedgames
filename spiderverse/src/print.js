// The art style itself: draws any three.js scene as a printed comic page.
// Step 1 draws the scene into two data images (flat colour + light, and shape). Step 2 "prints" them.
import * as THREE from 'three';

const vertexShader = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
out vec3 vWorld;
out vec3 vRest;
out vec3 vNormalWorld;
out float vDepth;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  mat4 model = modelMatrix;
  #ifdef USE_INSTANCING
    model = modelMatrix * instanceMatrix;
  #endif
  vec4 world = model * vec4(transformed, 1.0);
  vec4 view = viewMatrix * world;
  vWorld = world.xyz;
  vRest = position;
  // Box instances are scaled unevenly; dividing by the squared scale keeps their normals right.
  vec3 scale2 = vec3(dot(model[0], model[0]), dot(model[1], model[1]), dot(model[2], model[2]));
  vNormalWorld = mat3(model) * (objectNormal / scale2);
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`;

/**
 * A material for scenes drawn by PrintRenderer.
 * `surface` is GLSL that defines:
 *   void surface(inout vec3 color, inout float glow, inout float id)
 * It may read vWorld, vRest (position before animation), n (world normal), vDepth and cameraPosition.
 * It may also set `key`, the direction to the light; cameraKey() gives one that follows the camera.
 * color: the flat ink. glow: 0 is lit by the scene, 1 is a light source. id: 0..1, a line is drawn where it changes.
 */
export function inkMaterial(surface, uniforms = {}, side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side,
    uniforms,
    vertexShader,
    fragmentShader: /* glsl */`
      precision highp float;
      in vec3 vWorld;
      in vec3 vRest;
      in vec3 vNormalWorld;
      in float vDepth;
      layout(location = 0) out vec4 outInk;
      layout(location = 1) out vec4 outShape;
      ${Object.entries(uniforms).map(([name, u]) => `uniform ${glslType(u.value)} ${name};`).join('\n')}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 n;
      vec3 key = normalize(vec3(0.75, 0.55, 0.45));
      // A light over the camera's shoulder: relights the subject for every shot.
      vec3 cameraKey() { return normalize((vec4(0.62, 0.62, 0.50, 0.0) * viewMatrix).xyz); }
      ${surface}
      void main() {
        n = normalize(vNormalWorld);
        if (!gl_FrontFacing) n = -n;
        vec3 color = vec3(1.0);
        float glow = 0.0;
        float id = 0.0;
        surface(color, glow, id);
        float light = dot(n, key) * 0.5 + 0.5;
        // Light 0..1 is shaded ink; above 1 marks a light source.
        outInk = vec4(color, mix(light, 2.0, glow));
        vec3 view = normalize((viewMatrix * vec4(n, 0.0)).xyz);
        outShape = vec4(view.xy, vDepth, id);
      }`,
  });
}

function glslType(value) {
  if (typeof value === 'number') return 'float';
  if (value.isColor || value.isVector3) return 'vec3';
  throw new Error('inkMaterial: only number, Color and Vector3 uniforms are supported');
}

const printShader = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D tInk;
uniform sampler2D tShape;
uniform vec2 uSize;        // pixels
uniform float uPixel;      // pixels per design unit, so the print looks the same at any resolution
uniform float uStep;       // the drawing number: changes 12 times a second
uniform float uFocus;      // distance that is printed in register
uniform float uFocusRange;
uniform vec2 uCenter;      // where speed lines point
uniform float uBurst;      // 0..1 impact frame
uniform float uDots, uHatch, uLines, uMisprint;
uniform vec3 uLineNear, uLineFar;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// 1 inside the dot. cover 0..1 is how much of the paper the dots fill.
float dots(vec2 px, float size, float angle, float cover) {
  vec2 cell = turn(px, angle) / size;
  float d = length(fract(cell) - 0.5);
  float r = sqrt(clamp(cover, 0.0, 1.0)) * 0.72;
  float soft = 0.7 / size;
  return smoothstep(r + soft, r - soft, d) * step(0.004, cover);
}

float misregister(float depth) {
  return smoothstep(uFocusRange, uFocusRange * 9.0, abs(depth - uFocus));
}

vec4 shapeAt(vec2 px) { return texture(tShape, clamp(px / uSize, 0.0, 1.0)); }

// How strongly a drawn line passes through this pixel.
float lineAt(vec2 px, out float lineDepth) {
  // Drawn by hand: the line wanders a little and is redrawn on every step.
  vec2 wander = vec2(noise(px / (26.0 * uPixel) + uStep * 7.3), noise(px / (26.0 * uPixel) - uStep * 3.1)) - 0.5;
  px += wander * 1.6 * uPixel;
  vec4 c = shapeAt(px);
  float near = 1.0 - smoothstep(uFocus * 1.2, uFocus * 5.0, c.z);
  float weight = mix(0.65, 1.25 + 1.3 * noise(px / (70.0 * uPixel)), near) * uPixel;
  float edge = 0.0;
  lineDepth = c.z;
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 0.785398 + 0.3;
    vec2 o = vec2(cos(a), sin(a)) * weight;
    vec4 p = shapeAt(px + o), q = shapeAt(px - o);
    lineDepth = min(lineDepth, min(p.z, q.z));
    // 1/depth is flat across any plane, so slanted walls do not turn black.
    float bend = abs(1.0 / p.z + 1.0 / q.z - 2.0 / c.z) * min(c.z, min(p.z, q.z));
    float fold = max(distance(p.xy, c.xy), distance(q.xy, c.xy));
    float seam = max(abs(p.w - c.w), abs(q.w - c.w));
    edge = max(edge, smoothstep(0.05, 0.12, bend));
    edge = max(edge, smoothstep(0.65, 0.95, fold));
    edge = max(edge, step(0.02, seam));
  }
  return edge;
}

vec3 printAt(vec2 px, float ownBlur) {
  vec4 shape = shapeAt(px);
  // A blurred background must not pick up ghosts of the sharp figure in front of it.
  if (misregister(shape.z) < ownBlur * 0.35) { px = vUv * uSize; shape = shapeAt(px); }
  vec4 ink = texture(tInk, clamp(px / uSize, 0.0, 1.0));
  vec3 base = ink.rgb;
  float light = ink.a;
  float far = smoothstep(uFocus * 1.5, uFocus * 7.0, shape.z);
  vec3 color = base;

  if (light <= 1.0) {
    vec3 shade = base * vec3(0.36, 0.22, 0.62) + vec3(0.03, 0.0, 0.07);
    vec3 bright = mix(base, vec3(1.0, 0.97, 0.86), 0.55);
    float size = mix(5.5, 7.0, far) * uPixel;
    // Shade to flat colour, with dots growing across the change.
    float cover = smoothstep(0.34, 0.62, light);
    float tone = mix(step(0.5, cover), max(dots(px, size, 0.5, cover), step(0.97, cover)), uDots);
    color = mix(shade, base, tone);
    // Highlights are dots of paper showing through.
    float shine = smoothstep(0.80, 1.0, light) * 0.6 * (1.0 - far) * smoothstep(0.15, 0.5, max(base.r, max(base.g, base.b)));
    color = mix(color, bright, dots(px, size, 0.5, shine) * uDots);
    // Deep shade is hatched with a pen; strokes vary in length and weight.
    vec2 h = turn(px / uPixel, -0.72);
    float stroke = abs(fract(h.y / 5.0) - 0.5) * 2.0;
    float width = (0.36 - light) * 2.1 + (noise(vec2(h.x / 34.0, floor(h.y / 5.0) * 9.1 + uStep)) - 0.5) * 0.7;
    float hatch = smoothstep(1.0 - width - 0.15, 1.0 - width + 0.15, stroke) * step(0.02, width);
    color = mix(color, uLineNear, hatch * uHatch * (1.0 - far) * 0.85);
  } else {
    // Lights get dots of their own colour, one tone up.
    color = mix(color, min(color * 1.35 + 0.08, 1.0), dots(px, 5.0 * uPixel, 0.5, 0.35) * uDots);
  }

  float lineDepth;
  float line = lineAt(px, lineDepth) * uLines;
  float lineFar = smoothstep(uFocus * 1.5, uFocus * 14.0, lineDepth);
  return mix(color, mix(uLineNear, uLineFar, lineFar), line * mix(1.0, 0.25, lineFar));
}

void main() {
  vec2 px = vUv * uSize;
  float blur = misregister(shapeAt(px).z) * uMisprint;
  // Out of focus means the colour plates slip apart, never a lens blur.
  vec2 slip = vec2(5.2, 1.7) * uPixel * blur;
  vec3 color;
  if (blur > 0.01) {
    color.r = printAt(px + slip, blur).r;
    color.g = printAt(px, blur).g;
    color.b = printAt(px - slip, blur).b;
  } else {
    color = printAt(px, 0.0);
  }

  // Impact frame: ink streaks rush to the centre and leave the figure clear.
  if (uBurst > 0.0) {
    vec2 d = (px - uCenter * uSize) / uSize.y;
    float ray = atan(d.y, d.x) * 28.0;
    float r = length(d);
    float pick = hash(vec2(floor(ray), uStep));
    float wedge = 1.0 - abs(fract(ray) - 0.5) * 2.0;
    float start = 0.42 + 0.35 * hash(vec2(floor(ray), uStep + 9.0));
    float streak = step(0.55, pick) * smoothstep(0.0, 0.06, wedge * (r - start)) * uBurst;
    color = mix(color, pick > 0.8 ? vec3(1.0, 0.96, 0.82) : uLineNear, step(0.5, streak));
  }

  // Cheap paper: ink soaks in unevenly.
  float paper = noise(px / (1.4 * uPixel)) * 0.6 + noise(px / (90.0 * uPixel)) * 0.4;
  color *= 0.95 + 0.09 * paper;
  color = max(color, vec3(0.035, 0.02, 0.07));
  outColor = vec4(color, 1.0);
}`;

export class PrintRenderer {
  constructor(renderer) {
    this.renderer = renderer;
    this.targets = new Map();
    this.uniforms = {
      tInk: { value: null }, tShape: { value: null },
      uSize: { value: new THREE.Vector2() }, uPixel: { value: 1 },
      uStep: { value: 0 }, uFocus: { value: 3 }, uFocusRange: { value: 1.5 },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uBurst: { value: 0 },
      uDots: { value: 1 }, uHatch: { value: 1 }, uLines: { value: 1 }, uMisprint: { value: 1 },
      uLineNear: { value: new THREE.Vector3(0.05, 0.02, 0.10) },
      uLineFar: { value: new THREE.Vector3(0.20, 0.05, 0.42) },
    };
    this.page = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.uniforms,
      vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: printShader,
    }));
    this.page.frustumCulled = false;
    this.pageCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /** Switch one part of the style: 'Dots', 'Hatch', 'Lines' or 'Misprint'. */
  setLayer(name, on) {
    this.uniforms[`u${name}`].value = on ? 1 : 0;
  }

  /**
   * Draws the scene. options: output (render target, or null for the screen), width, height, pixel,
   * step (drawing number), focus (distance in register), center (0..1 on screen), burst (0..1).
   */
  render(scene, camera, { output = null, width, height, pixel, step, focus, center, burst = 0 }) {
    const data = this.#target(width, height);
    const u = this.uniforms;
    this.renderer.setRenderTarget(data);
    this.renderer.render(scene, camera);
    [u.tInk.value, u.tShape.value] = data.textures;
    u.uSize.value.set(width, height);
    u.uPixel.value = pixel;
    u.uStep.value = step % 997;
    u.uFocus.value = focus;
    u.uFocusRange.value = focus * 0.6;
    u.uCenter.value.copy(center);
    u.uBurst.value = burst;
    this.renderer.setRenderTarget(output);
    this.renderer.render(this.page, this.pageCamera);
    this.renderer.setRenderTarget(null);
  }

  // One data target per size in use; a resize drops the old ones.
  #target(width, height) {
    const key = `${width}x${height}`;
    if (!this.targets.has(key)) {
      this.targets.set(key, new THREE.WebGLRenderTarget(width, height, {
        count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      }));
    }
    return this.targets.get(key);
  }

  dropTargets() {
    for (const target of this.targets.values()) target.dispose();
    this.targets.clear();
  }
}
