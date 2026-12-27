// The art style itself: draws any three.js scene as a printed comic page.
// Step 1 draws the scene into four data images (paint and light, shape, place, coloured light). Step 2 "prints" them.
import * as THREE from 'three';
import { LOOKS } from './looks.js';
import { commonShader, fallingShader } from './shaders/common.js';
import { checkLook, compileLooks, layerSettings } from './shaders/layers.js';
import { madeShader } from './shaders/layers-made.js';
import { compilePageGraph } from './nodes/compile.js';

const SHADOW_SIZE = 2048;
const LAMP_LIMIT = 8;        // coloured lamps in one scene
const DRAWN_LIMIT = 8;       // effects drawn at once
const PIXEL_LIMIT = 3840 * 2160;   // each pixel takes 32 bytes of graphics memory
// Without an effect library the shader still needs something to call.
const NO_EFFECTS = {
  effectNames: [],
  effectShader: 'Drawn drawEffect(int kind, vec2 p, float age, float drawing, float seed) { return Drawn(vec3(0.0), 0.0, 0.0, 0.0); }',
};

const vertexShader = /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
out vec3 vWorld;
out vec3 vRest;
out vec3 vRestNormal;
out vec3 vNormalWorld;
out float vDepth;
out vec3 vPlaced;
out float vAlong;
in vec2 along;       // metres along a limb, and 1 where a mesh has it
in float corner;     // baked shade in the corners of a mesh, 0 where it has none
out float vCorner;
uniform float uLean;
void main() {
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  mat4 model = modelMatrix;
  #ifdef USE_INSTANCING
    model = modelMatrix * instanceMatrix;
  #endif
  vec4 world = model * vec4(transformed, 1.0);
  vWorld = world.xyz;
  // The world leans away from the figure above and closes in below: height is exaggerated for drama.
  world.xz *= max(0.15, 1.0 + uLean * world.y);
  vPlaced = world.xyz;
  vec4 view = viewMatrix * world;
  vRest = position;
  vRestNormal = normal;
  vCorner = corner;
  // Box instances are scaled unevenly; dividing by the squared scale keeps their normals right.
  vec3 scale2 = vec3(dot(model[0], model[0]), dot(model[1], model[1]), dot(model[2], model[2]));
  vAlong = along.y > 0.5 ? along.x : abs(normal.y) > 0.7 ? position.z * sqrt(scale2.z) : position.y * sqrt(scale2.y);
  vNormalWorld = mat3(model) * (objectNormal / scale2);
  vDepth = -view.z;
  gl_Position = projectionMatrix * view;
}`;

// Shared by every ink material, so one switch changes the whole scene.
const paintAmount = { value: 1 };
const lean = { value: 0 };
const sun = {
  uSunOn: { value: 0 },                                  // 0 none, 1 a sun with cast shadows
  uSun: { value: new THREE.Vector3(0, 1, 0) },           // direction to the sun
  uSunView: { value: new THREE.Matrix4() },              // world to shadow picture
  uSunDepth: { value: 1 },
  uSunWidth: { value: 1 },
  tSun: { value: null },
  uFill: { value: new THREE.Vector3(0, 1, 0) },          // direction to the second, weaker light
  uFillInk: { value: new THREE.Color(0, 0, 0) },
  uLampCount: { value: 0 },
  uLampAt: { value: Array.from({ length: LAMP_LIMIT }, () => new THREE.Vector4()) },   // place, reach in metres
  uLampInk: { value: Array.from({ length: LAMP_LIMIT }, () => new THREE.Vector3()) },
};

/** Makes everything lean outward with height: 0 is upright, 0.003 is strong. Patterns stay in place. */
export function setLean(amount) {
  lean.value = amount;
}

/**
 * A material for scenes drawn by PrintRenderer.
 * `surface` is GLSL that defines:
 *   void surface(inout vec3 color, inout float glow, inout float id)
 * It may read vWorld, vRest and vRestNormal (position and normal before animation), n (world normal), vDepth and cameraPosition.
 * It may also set `key`, the direction to the light; cameraKey() gives one that follows the camera.
 * Under the print lies a painted base: brush daubs that stick to the surface. `brushAt` is where on the surface
 * the paint is looked up (metres) and `brushSize` how large a daub is.
 * `gloss` (0..1, usually 0.35) is how strongly it shines where the light bounces to the eye.
 * `head` (0 or 1) marks faces and hair: they get a simpler drawing than cloth.
 * `helped` (0..1, usually 0) is a light that follows the camera into the shade, so that a face can always be read.
 * The uniform `uRagged` (0..1, usually 1) is how much the brush tears the light's edge; people want far less than walls.
 * `uPlain` 1 marks a plain wall or floor, which gets dots only where a shadow ends, however near it is.
 * `uMade` is what the thing is made of (madeOf in layers-made.js); a surface may set `made` for a part of it.
 * `uOwnShadow` (metres, usually 0) ignores whatever is nearer than this toward the sun, so that arms do not stripe a chest.
 * color: the flat ink. glow: 0 is lit by the scene, 1 is a light source. id: 0..1, a line is drawn where it changes.
 */
export function inkMaterial(surface, ownUniforms = {}, side = THREE.FrontSide) {
  const uniforms = { uRagged: { value: 1 }, uOwnShadow: { value: 0 }, uPlain: { value: 0 }, uMade: { value: 0 }, ...ownUniforms };
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side,
    uniforms: { ...uniforms, uPaint: paintAmount, uLean: lean, ...sun },
    vertexShader,
    fragmentShader: /* glsl */`
      precision highp float;
      in vec3 vWorld;
      in vec3 vRest;
      in vec3 vRestNormal;
      in vec3 vNormalWorld;
      in float vDepth;
      in vec3 vPlaced;
      in float vAlong;
      in float vCorner;
      ${fallingShader}
      uniform float uSunOn, uSunDepth, uSunWidth;
      uniform vec3 uSun;
      uniform mat4 uSunView;
      uniform sampler2D tSun;
      uniform vec3 uFill, uFillInk;
      uniform int uLampCount;
      uniform vec4 uLampAt[${LAMP_LIMIT}];
      uniform vec3 uLampInk[${LAMP_LIMIT}];
      layout(location = 0) out vec4 outInk;
      layout(location = 1) out vec4 outShape;
      layout(location = 2) out vec4 outPlace;
      layout(location = 3) out vec4 outLit;
      ${Object.entries(uniforms).map(([name, u]) => `uniform ${glslType(u.value)} ${name};`).join('\n')}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      uniform float uPaint;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float noise3(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec4 low = vec4(hash3(i), hash3(i + vec3(1, 0, 0)), hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)));
        vec4 high = vec4(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)));
        vec4 z = mix(low, high, f.z);
        return mix(mix(z.x, z.y, f.x), mix(z.z, z.w, f.x), f.y);
      }
      // Flat daubs with firm edges, longer than wide, all pulled the same way like brush strokes.
      float daub(vec3 p) {
        const vec3 PULL = vec3(0.48, 0.80, 0.36);
        p -= PULL * dot(p, PULL) * 0.68;
        float v = noise3(p) * 0.65 + noise3(p * 2.3 + 7.0) * 0.35;
        return floor(v * 6.0 + 0.5) / 6.0;
      }
      vec3 brushAt;
      float brushSize = 1.6;
      float gloss = 0.35;
      float helped = 0.0;
      float head = 0.0;
      ${madeShader}
      float made = MADE_PAINT;
      vec3 n;
      vec3 key = normalize(vec3(0.75, 0.55, 0.45));
      // A light over the camera's shoulder: relights the subject for every shot.
      vec3 cameraKey() { return normalize((vec4(0.62, 0.62, 0.50, 0.0) * viewMatrix).xyz); }
      // 1 in the sun, 0 where something stands in the way. A hard edge, a little ragged from the brush.
      float sunAt(vec3 at, vec3 normal, float rough) {
        // Step off the surface by a few cells of the shadow picture, or it would shade itself.
        float cell = uSunWidth / float(textureSize(tSun, 0).x);
        vec4 p = uSunView * vec4(at + normal * (0.02 + cell * 3.0) + uSun * uOwnShadow, 1.0);
        vec2 uv = p.xy * 0.5 + 0.5;
        if (max(abs(p.x), abs(p.y)) > 1.0) return 1.0;
        float mine = (p.z * 0.5 + 0.5) * uSunDepth, lit = 0.0;
        vec2 texel = 1.0 / vec2(textureSize(tSun, 0));
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          float other = texture(tSun, uv + (vec2(x, y) + rough * 2.0) * texel).r * uSunDepth;
          lit += step(mine - 0.03 - cell * 4.0 / max(dot(normal, uSun), 0.2), other < 1e-4 ? 1e6 : other);
        }
        return smoothstep(1.5, 7.5, lit);   // nine looks at the shadow picture make one clean, soft edge
      }
      // 1 where sunlight ends on a surface, 0 deep in light or shade.
      float edgeAt(vec3 at, vec3 normal, float width) {
        vec3 a = normalize(abs(normal.y) < 0.9 ? cross(normal, vec3(0.0, 1.0, 0.0)) : vec3(1.0, 0.0, 0.0)), b = cross(normal, a);
        float lit = sunAt(at + a * width, normal, 0.0) + sunAt(at - a * width, normal, 0.0) + sunAt(at + b * width, normal, 0.0) + sunAt(at - b * width, normal, 0.0);
        return 1.0 - abs(lit - 2.0) / 2.0;
      }
      ${surface}
      void main() {
        n = normalize(vNormalWorld);
        if (!gl_FrontFacing) n = -n;
        brushAt = vWorld;
        vec3 color = vec3(1.0);
        float glow = 0.0;
        float id = 0.0;
        made = uMade;
        surface(color, glow, id);
        if (uSunOn > 0.5) key = uSun;
        float light = dot(n, key) * 0.5 + 0.5;
        // Painted, not lit: daubs push the shadow edge about, and paint runs cool in shade and warm in light.
        // Far walls are plain: a brush mark as tall as a house looks melted.
        float plain = smoothstep(45.0, 85.0, vDepth);
        float edge = (daub(brushAt / brushSize) - 0.5) * (1.0 - plain) * (1.0 - 0.6 * uPlain);   // big flat planes keep a calm light
        light = clamp(light + edge * 0.42 * uRagged * uPaint - vCorner * 0.45, 0.0, 1.0);
        float sunEdge = 0.0;
        if (uSunOn > 0.5) {
          vec3 facing = normalize(vNormalWorld);
          if (!gl_FrontFacing) facing = -facing;
          light = min(light, mix(0.26 + edge * 0.12 * uPaint, 1.0, sunAt(vPlaced, facing, edge)));
          float width = clamp(vDepth * 0.006, 0.015, 0.25);
          // Light that only grazes a wall gives no clean edge, just dots everywhere.
          float graze = smoothstep(0.30, 0.50, dot(facing, uSun));
          if (graze > 0.0) sunEdge = graze * edgeAt(vPlaced, facing, width) * (1.0 - helped) * (1.0 - plain);
          light = max(light, helped * clamp(dot(n, cameraKey()) * 0.5 + 0.5 + edge * 0.42 * uRagged * uPaint, 0.0, 1.0));
          // A face far from the camera is a few dozen pixels: keep it out of the deepest shade altogether.
          light = max(light, helped * 0.52 * smoothstep(1.6, 2.8, vDepth));
        }
        float mottle = (daub(brushAt / brushSize * 1.7 + 31.0) - 0.5) * (1.0 - plain);
        vec3 tint = mix(vec3(0.90, 0.92, 1.06), vec3(1.10, 1.03, 0.90), smoothstep(0.25, 0.8, light));
        vec3 painted = color * mix(vec3(1.0), tint, 0.7) * (1.0 + mottle * 0.38 * mix(0.4, 1.0, uRagged));
        color = mix(color, painted, uPaint * (1.0 - glow));
        // Light 0..1 is shaded ink; above 1 marks a light source.
        outInk = vec4(color, mix(light, 2.0, glow));
        vec3 view = normalize((viewMatrix * vec4(n, 0.0)).xyz);
        outShape = vec4(view.xy, vDepth, id);
        // Where this spot is on the object itself, so that pen strokes can stick to it. Repeats every 4 m to stay precise.
        vec3 side = abs(vRestNormal);
        vec2 place = side.y > max(side.x, side.z) ? vRest.xz : side.x > side.z ? vRest.zy : vRest.xy;
        outPlace = vec4(mod(place, 4.0), head > 0.5 ? -1.0 - 4.0 * made : sunEdge + 2.0 * uPlain + 4.0 * made, fract(vAlong));   // read again by kindMark
        // Light of other colours: a second light, and every lamp near by. The paint edge breaks it up like the sun's.
        vec3 toEye = normalize(cameraPosition - vWorld);
        float ragged = edge * 0.35 * uPaint;
        vec3 lit = uFillInk * smoothstep(0.05, 0.75, dot(n, uFill) * 0.7 + 0.3 + ragged);
        for (int i = 0; i < uLampCount; i++) {
          vec3 to = uLampAt[i].xyz - vPlaced;
          float d = length(to), fade = max(1.0 - d * d / (uLampAt[i].w * uLampAt[i].w), 0.0);
          lit += uLampInk[i] * fade * fade * smoothstep(-0.15, 0.8, dot(n, to / max(d, 1e-3)) + ragged);
        }
        // One hard shine, only where the light itself arrives.
        float shine = pow(max(dot(n, normalize(key + toEye)), 0.0), mix(12.0, 70.0, gloss)) * gloss * 2.0;
        outLit = vec4(lit * (1.0 - glow), light > 0.45 ? min(shine, 1.0) * (1.0 - glow) : 0.0);
      }`,
  });
}

function glslType(value) {
  if (typeof value === 'number') return 'float';
  if (value.isVector2) return 'vec2';
  if (value.isColor || value.isVector3) return 'vec3';
  if (value.isVector4) return 'vec4';
  if (value.isTexture) return 'sampler2D';
  throw new Error('inkMaterial: only number, Color, Vector2 to Vector4 and Texture uniforms are supported');
}

const printShader = (looks, effects) => /* glsl */`
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D tInk;
uniform sampler2D tShape;
uniform sampler2D tPlace;     // the same spot measured on the object, metres
uniform sampler2D tLit;       // coloured light from lamps, and shine
uniform float uMetre;         // pixels that one metre covers at one metre away
uniform vec2 uSize;        // pixels
uniform float uPixel;      // pixels per design unit, so the print looks the same at any resolution
uniform float uStep;       // the drawing number: changes with every new drawing
uniform float uCut;        // the cut number: loud effects keep one pattern per cut, because re-rolling them flashes
uniform float uFocus;      // distance that is printed in register
uniform float uFocusRange;
uniform vec2 uCenter;      // the figure on the page, 0..1
uniform float uDots, uHatch, uLines, uMisprint;
uniform vec3 uLineNear, uLineFar;
uniform vec3 uMoodDeep, uMoodLight;
uniform int uWorldLook, uFigureLook;
uniform float uBurst, uImpact, uGlitch, uEnergy, uSplit;
uniform float uAirReach;     // distance at which things take the colour of the air; 0 for none
uniform vec3 uKeyInk, uShadeInk, uAirLow, uAirHigh, uRimInk;
uniform float uScript;       // how far the scene's light colours replace plain white light
uniform vec2 uRimSide;       // the side the edge light comes from; zero for none
uniform vec2 uSmear;       // direction and length of a camera whip, in page heights

uniform sampler2D tLayers;   // settings of every layer of every look
uniform int uDrawnCount;
uniform vec3 uUp;            // straight up, seen from the camera
uniform vec4 uDrawn[${DRAWN_LIMIT}];      // page place, size on the page, depth
uniform vec4 uDrawnMore[${DRAWN_LIMIT}];  // kind, age, seed, angle
${commonShader}
${fallingShader}
// Everything known about one place on the page before a world draws it.
${madeShader}
struct Mark {
  vec2 px;        // where on the page
  vec2 at;        // the same, measured from the figure
  vec3 base;      // painted colour
  float light;    // 0 shade .. 1 lit, 2 a light source
  float tone;     // how bright the finished drawing should feel, 0..1
  float far;      // 0 at the figure, 1 in the distance
  float figure;   // 1 on the figure
  float flat_;    // 1 on plain walls and floors
  float made;     // number of the material, see layers-made.js; -1 where there is no thing
  float head;     // 1 on faces and hair, which are drawn more simply than cloth
  float small;    // 1 where the figure is small on the page: fewer marks, or it falls apart
  float sky;      // 1 where nothing stands
  vec2 normal;    // where the surface faces, seen from the camera
  float edge;     // 1 where sunlight ends
  float nook;     // 1 deep in a corner or under something, 0 in the open
  float line;     // how much of a drawn line is here
  float lineFar;
  vec3 lit;       // light of other colours falling here
  float shine;    // 0..1, light bouncing straight to the eye
  float along;    // metres along the limb, 0..1 and round again
  float slope;    // how much of that one pixel covers; 0 where it cannot be used
};
struct Drawn { vec3 base; float light; float line; float cover; };

// 1 inside the dot. cover 0..1 is how much of the paper the dots fill.
float dots(vec2 at, float size, float angle, float cover) {
  vec2 cell = turn(at, angle) / size;
  float d = length(fract(cell) - 0.5);
  float r = sqrt(clamp(cover, 0.0, 1.0)) * 0.72;
  float soft = 0.7 / (size * uPixel);
  return falling(r - soft, r + soft, d) * step(0.004, cover) * uDots;
}
// Pen strokes that swell from nothing to solid as dark goes 0..1.
float hatching(vec2 at, float angle, float gap, float dark) {
  vec2 h = turn(at, angle);
  float row = floor(h.y / gap);
  float stroke = abs(fract(h.y / gap) - 0.5) * 2.0;
  float width = dark * 1.15 + (noise(vec2(h.x / 38.0, row * 9.1 + uStep)) - 0.5) * 0.45 * step(0.01, dark);
  return smoothstep(1.0 - width - 0.14, 1.0 - width + 0.14, stroke) * step(0.03, width) * uHatch;
}

const float SKY = 5000.0;    // depth where nothing was drawn
vec4 shapeAt(vec2 px) {
  vec4 shape = texture(tShape, clamp(px / uSize, 0.0, 1.0));
  if (shape.z < 1e-4) shape = vec4(0.0, 0.0, SKY, 0.0);
  return shape;
}
vec4 inkAt(vec2 px) { return texture(tInk, clamp(px / uSize, 0.0, 1.0)); }
// Whether a surface faces straight up. Only x and y of the normal are stored; the third part is negative when the camera looks up, so it must not be guessed.
bool isGround(vec2 normal) { return distance(normal, uUp.xy) < 0.3; }
bool isFigure(float depth) { return depth < uFocus * 1.5; }

float misregister(float depth) {
  return smoothstep(uFocusRange, max(uFocusRange * 9.0, uAirReach * uScript * 1.4), abs(depth - uFocus));
}

// How strongly a drawn line passes through this pixel.
float lineAt(vec2 px, float scale, out float lineDepth) {
  // Drawn by hand: the line wanders a little and is redrawn on every step.
  vec2 wander = vec2(noise(px / (26.0 * uPixel) + uStep * 7.3), noise(px / (26.0 * uPixel) - uStep * 3.1)) - 0.5;
  px += wander * 1.6 * uPixel;
  vec4 c = shapeAt(px);
  float near = falling(uFocus * 1.2, uFocus * 5.0, c.z);
  // Heavy on the shaded side, thin toward the light.
  float toLight = smoothstep(0.25, 0.85, inkAt(px).a);
  float weight = mix(0.65, (1.0 + 1.3 * noise(px / (70.0 * uPixel))) * mix(1.5, 0.75, toLight), near) * uPixel * scale;
  // Lines inside a shape come and go between drawings, as if redrawn.
  float drawn = step(0.24, noise(px / (48.0 * uPixel) + uStep * 1.7));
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
    edge = max(edge, smoothstep(0.65, 0.95, fold) * drawn);
    edge = max(edge, step(0.02, seam));
  }
  return edge;
}

// How boxed in this place is by nearer things around it: comics pool their blacks there.
float nookAt(vec2 px, vec4 c) {
  float reach = clamp(0.32 * uMetre / c.z, 5.0 * uPixel, 60.0 * uPixel), sum = 0.0;
  // Opposite pairs: on any flat surface, however slanted, the middle of 1/depth is exactly 1/depth here.
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 2.399963 + 0.5;
    vec2 o = vec2(cos(a), sin(a)) * reach * sqrt((float(i) + 0.8) / 6.0);
    float around = 0.5 / shapeAt(px + o).z + 0.5 / shapeAt(px - o).z;
    float d = c.z - 1.0 / around;
    float coarse = c.z * 0.004;   // stored depth is rounded; far away that looks like a step
    sum += smoothstep(0.02 + coarse, 0.10 + coarse * 2.0, d) * falling(0.6, 1.4, d);
  }
  return sum / 6.0;
}

// The outer edge only: where something nearer ends. No folds, no seams.
float outlineAt(vec2 px, float width) {
  float mine = shapeAt(px).z, edge = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    edge = max(edge, step(1.12, shapeAt(px + vec2(cos(a), sin(a)) * width * uPixel).z / mine));
  }
  return edge;
}

// Straight edges run on past their corners, as in an architect's drawing.
float overshootAt(vec2 px, float reach) {
  float found = 0.0;
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 0.523599 + 0.05;
    vec2 along = vec2(cos(a), sin(a)), across = vec2(-along.y, along.x) * 1.3 * uPixel;
    for (int s = -1; s <= 1; s += 2) {
      float run = 1.0;
      for (int k = 0; k < 2; k++) {
        vec2 at = px + along * float(s) * reach * (1.0 + float(k) * 0.7) * uPixel;
        vec4 c = shapeAt(at), p = shapeAt(at + across), q = shapeAt(at - across);
        run *= step(0.06, abs(1.0 / p.z + 1.0 / q.z - 2.0 / c.z) * c.z + step(0.65, distance(p.xy, q.xy)) + step(0.01, abs(p.w - q.w)));
      }
      found = max(found, run);
    }
  }
  return found;
}

// Page place that stays on the object as it moves, scaled so that marks keep their size on the page.
vec2 stuckAt(vec2 px, float depth) {
  float scale = uMetre / depth;
  // Doubling steps: marks never stretch, they split or merge as the object comes and goes.
  return texture(tPlace, px / uSize).xy * exp2(floor(log2(scale) + 0.5));
}

// Metres along the limb per pixel. Taken from the calmer side, so that outlines do not disturb it.
float slopeAt(vec2 px, float along) {
  vec2 slope = vec2(0.0);
  // The stored value is coarse, so a finer page must look further to see the same change.
  float reach = max(2.0, floor(2.0 * uPixel + 0.5));
  for (int i = 0; i < 2; i++) {
    vec2 o = i == 0 ? vec2(reach, 0.0) : vec2(0.0, reach);
    float ahead = abs(fract(texture(tPlace, (px + o) / uSize).w - along + 0.5) - 0.5);
    float behind = abs(fract(along - texture(tPlace, (px - o) / uSize).w + 0.5) - 0.5);
    slope[i] = min(ahead, behind) / reach;
  }
  return length(slope);
}
// Fills in the coloured light and the strokes along the form. Drawn effects and sky have neither.
void lightMark(inout Mark m, vec2 px, float depth) {
  m.lit = vec3(0.0); m.shine = m.along = m.slope = 0.0;
  if (depth > SKY * 0.9) return;
  vec4 lit = texture(tLit, px / uSize);
  m.lit = lit.rgb; m.shine = lit.a;
  m.along = texture(tPlace, px / uSize).w;
  m.slope = slopeAt(px, m.along);
  // Seen end on, strokes around a limb would spread too far apart to mean anything.
  if (m.slope * uMetre < depth * 0.22) m.slope = 0.0;
}
// What kind of thing is here. The scene packs it into one number: 4 for each material, and on top of that 0..1 the edge of a shadow,
// 2..3 the same on a flat wall. Below zero it is a head: -1, and -4 for each material.
void kindMark(inout Mark m, vec2 px, float depth, bool seen) {
  float packed_ = seen ? texture(tPlace, px / uSize).z : 0.0;
  m.head = step(packed_, -0.5);
  float number = m.head > 0.5 ? floor((-packed_ - 1.0) / 4.0 + 0.5) : floor(packed_ / 4.0 + 0.02), rest = m.head > 0.5 ? 0.0 : packed_ - 4.0 * number;
  m.made = seen ? number : -1.0;
  m.flat_ = step(1.5, rest);
  m.edge = clamp(rest - 2.0 * m.flat_, 0.0, 1.0);
  m.figure = float(isFigure(depth));
  m.small = m.figure * falling(220.0, 520.0, uMetre / max(depth, 0.01) / uPixel);
}
// Pen strokes that run around the form. gap in design units, dark 0..1 sets their weight.
// When the form comes closer new strokes grow between the old ones, so their spacing on the page stays put.
float wrapLines(Mark m, float gap, float dark) {
  if (m.slope <= 0.0 || dark <= 0.0) return 0.0;
  float level = -log2(m.slope * gap * uPixel), grown = fract(level);
  float rows = m.along * exp2(floor(level) + 1.0) + (noise(m.px / (34.0 * uPixel)) - 0.5) * 0.5;
  bool young = mod(floor(rows), 2.0) > 0.5;
  float width = dark * (0.75 + 0.5 * noise(m.px / (20.0 * uPixel) + 9.0)) * (young ? smoothstep(0.3, 1.0, grown) : 1.0);
  float soft = 0.18 + 0.5 / (gap * uPixel);
  return smoothstep(1.0 - width - soft, 1.0 - width + soft, 1.0 - abs(fract(rows) - 0.5) * 2.0) * step(0.02, width) * uHatch;
}

${looks}
${effects}

bool effectHere = false;     // set by printAt: a drawn effect covers this pixel

vec3 printAt(vec2 px, float ownBlur, int worldLook, int figureLook) {
  px = warpLook(isFigure(shapeAt(px).z) ? figureLook : worldLook, px);
  vec4 shape = shapeAt(px);
  // A misprinted background must not pick up ghosts of the sharp figure in front of it.
  if (ownBlur > 0.0 && misregister(shape.z) < ownBlur * 0.35) { px = vUv * uSize; shape = shapeAt(px); }
  vec4 ink = inkAt(px);
  Mark m;
  m.px = px;
  m.base = ink.rgb;
  m.light = ink.a;
  m.normal = shape.xy;
  float depth = shape.z, lineDepth;
  m.line = lineAt(px, lineScale(isFigure(depth) ? figureLook : worldLook), lineDepth) * uLines;
  // Drawn effects stand in the scene as flat drawings, and each world inks them its own way.
  for (int i = 0; i < uDrawnCount; i++) {
    vec4 place = uDrawn[i], more = uDrawnMore[i];
    vec2 local = turn(px - place.xy, -more.w) / place.z;
    if (max(abs(local.x), abs(local.y)) > 1.0) continue;
    // A drawing is flat and upright: the floor just before its feet must not cut it off in a straight line.
    bool floorBefore = isGround(shape.xy) && depth > place.w * 0.55;
    if (place.w > depth && !floorBefore) continue;
    Drawn d = drawEffect(int(more.x), local, more.y, uStep, more.z);
    if (d.cover < 0.5) continue;
    effectHere = true;
    m.base = d.base; m.light = d.light; m.line = d.line * uLines; m.normal = vec2(0.0);
    depth = lineDepth = place.w;
  }
  kindMark(m, px, depth, depth == shape.z && depth < SKY * 0.9);
  // A line round every single hair would turn all hair black: inside it only a trace of the line is left.
  if (m.line > 0.0 && m.head > 0.5) {
    float hair = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(i < 2 ? float(i * 2 - 1) : 0.0, i < 2 ? 0.0 : float(i * 2 - 5)) * 2.0 * uPixel;
      hair += 0.25 * step(abs(texture(tPlace, (px + o) / uSize).z + 1.0 + 4.0 * MADE_HAIR), 0.5);
    }
    m.line *= 1.0 - 0.85 * hair;
  }
  lightMark(m, px, depth == shape.z ? depth : SKY);
  bool figure = isFigure(depth);
  m.sky = step(SKY * 0.9, depth);
  int look = figure ? figureLook : worldLook;
  // Seen at a steep angle, stuck marks would crowd together, so those surfaces are drawn on the page.
  m.at = stickOf(look) > 0.5 && depth == shape.z && length(shape.xy) < 0.72 ? stuckAt(px, depth) : figure ? px - uCenter * uSize : px;
  m.nook = nookOf(look) > 0.5 && depth == shape.z ? nookAt(px, shape) : 0.0;
  // The scene's colour script: one colour of light, one of shade, one of air, laid on in broad dry strokes.
  if (uScript > 0.0) {
    vec2 p = px / uPixel;
    float stroke = (noise(vec2(p.x / 24.0 + p.y / 60.0, p.y / 150.0)) - 0.5) * 0.7 + (noise(p / vec2(9.0, 40.0)) - 0.5) * 0.3;
    if (depth > SKY * 0.9) {
      // Open sky: three or four broad quiet shapes, a rest for the eye. Only their borders show the brush.
      vec2 s = turn(p, 0.16);
      float up = px.y / uSize.y * 1.15 - 0.1 + (clouds(s / vec2(520.0, 130.0) + 3.0) - 0.5) * 0.75;
      float level = up * 4.0 + (noise(s / vec2(70.0, 3.5)) - 0.5) * 0.22;
      m.base = mix(uAirLow, uAirHigh, clamp((floor(level) + 0.25 * step(0.62, fract(level))) / 3.0, 0.0, 1.0));
      m.light = 0.58;
    } else if (m.light <= 1.0) {
      // People keep more of their own colour in the shade, and turn into it softly; a yellow coat must stay yellow.
      vec3 shaded = mix(uShadeInk, vec3(brightness(uShadeInk) + 0.30), mix(0.72, 0.62, m.figure));
      vec3 tinge = mix(shaded, uKeyInk, smoothstep(0.26, 0.60, m.light));
      m.base = mix(m.base, mix(m.base * tinge * 1.25, tinge * brightness(m.base) * 1.15, 0.10), uScript);
      float rim = smoothstep(0.70, 0.84, dot(m.normal, uRimSide)) * m.figure;
      m.base = mix(m.base, uRimInk, rim);
      m.light = max(m.light, rim);
    }
    if (uAirReach > 0.0 && m.figure < 0.5 && m.sky < 0.5) {
      float air = clamp(1.0 - exp(-depth * 1.6 / uAirReach), 0.0, 1.0);
      air = clamp(air + stroke * 0.12 * air, 0.0, 1.0);
      air = mix(air, floor(air * 7.0 + 0.5) / 7.0, 0.7) * (m.light > 1.0 ? 0.35 : 1.0);
      m.base = mix(m.base, mix(uAirLow, uAirHigh, clamp(px.y / uSize.y + stroke * 0.08, 0.0, 1.0)), air);
      // Haze swallows light and shade alike; sunlight on a wall that is almost gone looked like grey dirt.
      if (m.light <= 1.0) m.light = mix(m.light, 0.74, smoothstep(0.35, 0.85, air));   // clear of the turn into shade, where the brush would break it up
    }
  }
  m.tone = clamp(min(m.light, 1.0) * 0.6 + brightness(m.base) * 0.45 + step(1.9, m.light) * 0.3, 0.0, 1.0);
  m.far = smoothstep(uFocus * 1.5, max(uFocus * 7.0, uAirReach * uScript), depth);
  m.lineFar = smoothstep(uFocus * 1.5, uFocus * 14.0, lineDepth);
  return drawLook(look, m);
}

// Light from lamps close to this place on the page: colour, and how much of it.
vec4 lampsNear(vec2 at, float here, float reach) {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.399963;
    vec2 to = at + vec2(cos(a), sin(a)) * reach * sqrt((float(i) + 0.5) / 12.0) * uPixel;
    vec4 ink = inkAt(to);
    // Only a lamp near this depth throws light here.
    float there = shapeAt(to).z;
    float lamp = step(1.9, ink.a) * step(abs(there - here), here * 0.35 + 1.0) * step(uFocus * 1.2, there) * (1.0 - float(i) / 14.0);
    sum += vec4(ink.rgb, 1.0) * lamp;
  }
  return vec4(sum.rgb / max(sum.a, 1e-3), sum.a / 6.9);
}

// Light spills round a lamp as a quiet glow that breaks into fine dots at its rim.
vec3 addHalo(vec3 color, vec2 px) {
  float here = shapeAt(px).z;
  if (isFigure(here) || inkAt(px).a > 1.0) return color;
  const float ANGLE = 0.5;
  float size = 3.2 * uPixel;
  vec4 wide = lampsNear(px, here, 26.0);
  color += wide.rgb * wide.a * 0.22;
  vec2 center = turn((floor(turn(px, ANGLE) / size) + 0.5) * size, -ANGLE);
  vec4 close = lampsNear(center, here, 15.0);
  return close.a < 0.02 ? color : mix(color, close.rgb, dots(px / uPixel, size / uPixel, ANGLE, min(close.a * 0.5, 0.32)) * 0.7);
}

// Cosmic energy: a hot field that boils over into black dots of every size.
vec3 addEnergy(vec3 color, vec2 px) {
  if (isFigure(shapeAt(px).z)) return color;
  vec2 p = (px - uCenter * uSize) / uSize.y;
  float t = uStep * 0.045;
  float angle = atan(p.y, p.x);
  float flare = noise(vec2(angle * 2.6 + 9.0, t)) * 0.34 + noise(p * 7.0 - normalize(p + 1e-4) * t * 3.0) * 0.30;
  float heat = (flare + 0.30 * uEnergy - length(p) * 0.92) * 3.2;
  if (heat < 0.0) return color;
  vec3 field = heat < 0.10 ? uLineNear : heat < 0.34 ? vec3(1.0, 0.10, 0.42) : heat < 0.62 ? vec3(1.0, 0.82, 0.12) : vec3(1.0, 0.98, 0.86);
  float black = 0.0;
  for (int layer = 0; layer < 3; layer++) {
    float size = (layer == 0 ? 54.0 : layer == 1 ? 27.0 : 14.0) * uPixel;
    vec2 q = turn(px, float(layer) * 0.9) / size - vec2(0.0, t * (1.0 + float(layer)));
    vec2 cell = floor(q);
    vec2 middle = cell + 0.5 + (vec2(hash(cell), hash(cell + 7.0)) - 0.5) * 0.45;
    float swell = 0.5 + 0.5 * sin(uStep * 0.5 + hash(cell + 3.0) * 6.28);
    float r = hash(cell + float(layer) * 13.0) * 0.38 * (0.55 + 0.45 * swell) * falling(0.45, 1.05, heat);
    black = max(black, step(distance(q, middle), r) * step(0.08, r));
  }
  return mix(field, uLineNear, black);
}

// Ink streaks rush to the centre and leave the figure clear.
vec3 addBurst(vec3 color, vec2 px, vec3 dark, vec3 pale) {
  vec2 d = (px - uCenter * uSize) / uSize.y;
  float ray = atan(d.y, d.x + 1e-6) * 28.0;
  float choice = hash(vec2(floor(ray), uCut));
  float wedge = 1.0 - abs(fract(ray) - 0.5) * 2.0;
  float start = 0.42 + 0.35 * hash(vec2(floor(ray), uCut + 9.0));
  float streak = step(0.55, choice) * smoothstep(0.0, 0.06, wedge * (length(d) - start)) * uBurst;
  return mix(color, choice > 0.8 ? pale : dark, step(0.5, streak));
}

// The whole frame in two inks for a single drawing.
vec3 impactFrame(vec2 px) {
  // field, second field, body in light, body in shade, line
  const vec3 INK = vec3(0.05, 0.02, 0.10), PAPER = vec3(1.0, 0.98, 0.90), PINK = vec3(1.0, 0.08, 0.36), SUN = vec3(1.0, 0.82, 0.05), CYAN = vec3(0.10, 0.86, 0.95), VIOLET = vec3(0.30, 0.10, 0.72);
  int kind = int(uImpact + 0.5);
  vec3 field = PINK, second = VIOLET, lit_ = PAPER, shade = INK, pen = INK;
  if (kind == 2) { field = SUN; second = PINK; }
  else if (kind == 3) { field = INK; second = VIOLET; lit_ = PINK; shade = INK; pen = PAPER; }
  else if (kind == 4) { field = PAPER; second = CYAN; lit_ = INK; shade = INK; pen = PINK; }
  else if (kind == 5) { field = CYAN; second = PAPER; lit_ = SUN; shade = PINK; }
  vec4 shape = shapeAt(px);
  float lineDepth, line = lineAt(px, 1.6, lineDepth), light = min(inkAt(px).a, 1.0);
  vec2 p = px / uPixel, away = (px - uCenter * uSize) / uSize.y;
  Mark m; m.px = px;
  lightMark(m, px, shape.z);
  if (isFigure(shape.z)) {
    vec4 ink = inkAt(px);
    float ownTone = brightness(ink.rgb);
    if (texture(tPlace, px / uSize).z < -0.5) {
      // A head is one flat tone; hair, brows, eyes and mouth stay as solid shapes. It has to be read at once.
      vec3 face_ = ownTone < 0.20 ? shade : kind == 3 && ownTone > 0.72 ? PAPER : lit_;
      return mix(face_, pen, step(0.4, line));
    }
    if (kind == 1) {
      // The road at the feet is as near as the figure, but stays paper.
      if (distance(shape.xy, uUp.xy) < 0.04) return PAPER;
      // Dark against the light field, with one broken edge of light on the sunny side.
      float side = dot(shape.xy, uRimSide) + (noise(turn(p, -0.8) / vec2(26.0, 4.0)) - 0.5) * 0.35;
      return mix(shade, lit_, step(0.66, side) * step(0.45, light));
    }
    vec3 body = mix(shade, lit_, step(0.52, light + (noise(turn(p, -0.8) / vec2(30.0, 4.0)) - 0.5) * 0.25));
    body = mix(body, shade, wrapLines(m, 9.0, falling(0.5, 0.9, light) * 0.8));
    body = mix(body, field, step(0.4, max(m.shine, step(0.9, light) * 0.0)));
    return mix(body, pen, step(0.4, line));
  }
  // The blow pushes a ragged ring of the second colour outward, broken into dots at its rim.
  float ring = length(away) * (kind == 1 ? 1.15 : 1.5) + (noise(vec2(atan(away.y, away.x + 1e-6) * 5.0, uStep)) - 0.5) * 0.5;
  field = mix(second, field, max(step(ring, 0.62), 1.0 - dots(p, 13.0, 0.5, smoothstep(0.45, 1.05, ring))));
  // Masses, not wires: the shaded side of a building is one black shape, and the road and far windows are left out.
  bool ground = isGround(shape.xy);
  // Nothing stands between a dark figure and the light field behind it.
  if (kind == 1 && ring < 0.62) return field;
  if (kind == 1 && ground) return PAPER;
  if (shape.z < uFocus * 14.0 && light < 0.40) return INK;
  if (ground) return field;
  if (kind == 3 && shape.z < SKY * 0.9) return second;   // on black, lit walls are one flat colour
  return mix(field, pen, step(0.30, line * falling(uFocus * 1.8, uFocus * 4.0, lineDepth)));
}

void main() {
  vec2 px = vUv * uSize;
  int worldLook = uWorldLook, figureLook = uFigureLook;

  // All worlds at once, in slanted strips.
  if (uSplit > 0.5) {
    float strips = clamp(floor(uSize.x / uSize.y * 3.4), 3.0, 6.0);
    float x = (px.x + (px.y - uSize.y * 0.5) * 0.16) / uSize.x * strips;
    float gutter = 5.0 * uPixel / uSize.x * strips;
    if (fract(x) < gutter || fract(x) > 1.0 - gutter) { outColor = vec4(0.98, 0.96, 0.90, 1.0); return; }
    worldLook = figureLook = int(mod(floor(x) + 1.0 + floor(uSplit - 1.0) * strips, float(LOOK_COUNT)));
  }

  // A glitch cuts the page into cells; each shows another camera, drawn by another world.
  float tear = 0.0;
  if (uGlitch > 0.0) {
    vec2 cells = vec2(7.0, 9.0);
    float row = floor(vUv.y * cells.y);
    vec2 cell = vec2(floor(vUv.x * cells.x + hash(vec2(row, uCut)) * 2.0), row);
    float chance = hash(cell + uCut * 1.7);
    float reach = falling(0.20, 0.62, distance(vUv, uCenter));
    if (chance < uGlitch * reach) {
      vec2 middle = uCenter * uSize, d = px - middle;
      float trick = hash(cell + uCut + 4.0);
      d = trick < 0.3 ? d.yx * vec2(1.0, -1.0) : trick < 0.6 ? d * 0.55 : d + vec2(trick - 0.8, 0.0) * uSize.y * 0.5;
      px = middle + d;
      worldLook = figureLook = int(floor(hash(cell + uCut * 2.0 + 8.0) * float(LOOK_COUNT)));
      tear = 1.0;
    }
  }

  // A camera whip drags the background into hard blocks, never into blur.
  float whip = length(uSmear);
  if (whip > 0.0 && !isFigure(shapeAt(px).z)) {
    vec2 along = uSmear / whip, over = vec2(-along.y, along.x);
    float lane = floor(dot(px, over) / (7.0 * uPixel)) ;
    lane = floor(lane / (1.0 + floor(hash(vec2(floor(lane / 4.0), 1.0)) * 3.0)));
    float block = uSize.y * whip * (0.25 + hash(vec2(lane, uCut)));
    float slide = hash(vec2(lane, uCut + 3.0)) * block;
    vec2 dragged = over * dot(px, over) + along * ((floor((dot(px, along) + slide) / block) + 0.5) * block - slide);
    if (!isFigure(shapeAt(dragged).z)) px = dragged;
  }

  if (uImpact > 0.5) {
    outColor = vec4(addBurst(impactFrame(px), px, uLineNear, vec3(1.0, 0.98, 0.90)), 1.0);
    return;
  }

  float depth = shapeAt(px).z;
  for (int i = 0; i < uDrawnCount; i++) if (distance(px, uDrawn[i].xy) < uDrawn[i].z) depth = min(depth, uDrawn[i].w);
  // Out of focus means the colour plates slip apart, never a lens blur.
  float blur = max(misregister(depth) * (isFigure(depth) ? 1.0 : slipFarOf(worldLook)), slipOf(isFigure(depth) ? figureLook : worldLook)) * uMisprint;
  vec2 slip = vec2(5.2, 1.7) * uPixel * (blur + tear * 1.6);
  vec3 color;
  if (blur + tear > 0.01) {
    float own = isFigure(depth) ? 0.0 : blur;
    for (int i = 0; i < 3; i++) color[i] = printAt(px + slip * float(1 - i), own, worldLook, figureLook)[i];
  } else {
    color = printAt(px, 0.0, worldLook, figureLook);
  }
  if (uDots > 0.5 && haloOf(worldLook) > 0.5 && !effectHere) color = addHalo(color, px);
  if (uEnergy > 0.0) color = addEnergy(color, px);

  // A cut-out has a white paper edge and a hard shadow on the page behind it.
  if (cutoutOf(figureLook) > 0.5 && !isFigure(depth)) {
    float edge = 0.0, shadow = 0.0;
    for (int i = 0; i < 10; i++) {
      float a = float(i) * 0.6283;
      float rough = 5.5 + 3.0 * noise(px / (9.0 * uPixel) + uStep);
      vec2 o = vec2(cos(a), sin(a)) * rough * uPixel;
      edge = max(edge, float(isFigure(shapeAt(px + o).z)));
      shadow = max(shadow, float(isFigure(shapeAt(px + o + vec2(-9.0, 9.0) * uPixel).z)));
    }
    color = mix(color, vec3(0.05), shadow * 0.75);
    color = mix(color, vec3(0.98, 0.97, 0.93), edge);
  }
  if (uBurst > 0.0) color = addBurst(color, px, uLineNear, vec3(1.0, 0.96, 0.82));

  outColor = vec4(clamp(color, vec3(0.03, 0.02, 0.05), vec3(1.0)), 1.0);
}`;

/** Page pixels per screen pixel: at least 1.5 for clean dots, but never more pixels than graphics memory can take. */
export function pageRatio(width, height, screenRatio) {
  return Math.min(2, Math.max(1.5, screenRatio), Math.sqrt(PIXEL_LIMIT / Math.max(1, width * height)));
}

/**
 * Draws a scene of ink materials as a printed page.
 * looks: { name: look } this renderer can draw with (see shaders/layers.js); fewer looks compile faster.
 * effects: { effectNames, effectShader } from shaders/effects.js, or nothing.
 */
export class PrintRenderer {
  #looks;
  #effects;

  constructor(renderer, { looks = LOOKS, effects = NO_EFFECTS } = {}) {
    if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) {
      throw new Error('This device cannot draw to floating-point images, which this renderer needs.');
    }
    this.renderer = renderer;
    this.targets = new Map();
    this.#looks = Object.fromEntries(Object.entries(looks).map(([name, look]) => [name, checkLook(look)]));
    this.#effects = effects;
    this.uniforms = {
      tInk: { value: null }, tShape: { value: null }, tPlace: { value: null }, tLit: { value: null }, uMetre: { value: 1 }, tLayers: { value: null },
      uDrawnCount: { value: 0 }, uUp: { value: new THREE.Vector3(0, 1, 0) },
      uDrawn: { value: Array.from({ length: DRAWN_LIMIT }, () => new THREE.Vector4()) },
      uDrawnMore: { value: Array.from({ length: DRAWN_LIMIT }, () => new THREE.Vector4()) },
      uSize: { value: new THREE.Vector2() }, uPixel: { value: 1 },
      uStep: { value: 0 }, uCut: { value: 0 }, uFocus: { value: 3 }, uFocusRange: { value: 1.5 },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uWorldLook: { value: 0 }, uFigureLook: { value: 0 },
      uMoodDeep: { value: new THREE.Color(0.10, 0.20, 0.42) }, uMoodLight: { value: new THREE.Color(0.98, 0.55, 0.62) },
      uScript: { value: 0 }, uAirReach: { value: 0 }, uRimSide: { value: new THREE.Vector2() },
      uKeyInk: { value: new THREE.Color(1, 1, 1) }, uShadeInk: { value: new THREE.Color(1, 1, 1) }, uRimInk: { value: new THREE.Color(1, 1, 1) },
      uAirLow: { value: new THREE.Color(1, 1, 1) }, uAirHigh: { value: new THREE.Color(1, 1, 1) },
      uBurst: { value: 0 }, uImpact: { value: 0 }, uGlitch: { value: 0 }, uEnergy: { value: 0 }, uSplit: { value: 0 },
      uSmear: { value: new THREE.Vector2() },
      uDots: { value: 1 }, uHatch: { value: 1 }, uLines: { value: 1 }, uMisprint: { value: 1 },
      uLineNear: { value: new THREE.Vector3(0.05, 0.02, 0.10) },
      uLineFar: { value: new THREE.Vector3(0.20, 0.05, 0.42) },
    };
    this.page = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: this.uniforms,
      vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    }));
    this.page.frustumCulled = false;
    this.pageCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.#compile();
  }

  /** The names of the looks, in shader order. */
  get lookNames() {
    return Object.keys(this.#looks);
  }

  /** Adds or replaces a look. Compiles the shader again, which takes a moment. */
  setLook(name, look) {
    this.#looks[name] = checkLook(look);
    this.#compile();
  }

  /** Changes settings of one layer without compiling. A look made of nodes is changed with setLook. */
  tune(name, layerIndex, { params = {}, tints = {}, strength } = {}) {
    this.#lookNumber(name);
    const look = this.#looks[name], old = look.layers[layerIndex];
    if (!old) throw new Error(`${name} has no layer ${layerIndex}`);
    const layers = look.layers.with(layerIndex, {
      ...old, params: { ...old.params, ...params }, tints: { ...old.tints, ...tints }, strength: strength ?? old.strength,
    });
    this.#looks[name] = checkLook({ ...look, layers });
    this.#writeSettings();
  }

  #compile() {
    const shader = printShader(compileLooks(this.#looks, compilePageGraph), this.#effects.effectShader);
    // New numbers alone need no new shader.
    if (shader !== this.page.material.fragmentShader) {
      this.page.material.dispose();   // or three.js keeps every earlier program
      this.page.material.fragmentShader = shader;
      this.page.material.needsUpdate = true;
    }
    this.#writeSettings();
  }

  #writeSettings() {
    this.uniforms.tLayers.value?.dispose();
    const { data, width, height } = layerSettings(this.#looks, compilePageGraph);
    const settings = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
    settings.needsUpdate = true;
    this.uniforms.tLayers.value = settings;
  }

  #lookNumber(name) {
    const number = this.lookNames.indexOf(name);
    if (number < 0) throw new Error(`unknown look: ${name}`);
    return number;
  }

  // Drawn effects are placed in the scene but drawn on the page.
  #placeDrawn(drawn, camera, width, height) {
    const at = new THREE.Vector3();
    this.uniforms.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    const scale = height / 2 / Math.tan(camera.fov * Math.PI / 360);
    let count = 0;
    for (const { kind, at: place, size, age, seed = 0, angle = 0 } of drawn) {
      const number = this.#effects.effectNames.indexOf(kind);
      if (number < 0) throw new Error(`unknown effect: ${kind}`);
      const depth = -at.copy(place).applyMatrix4(camera.matrixWorldInverse).z;
      if (depth < camera.near) continue;
      if (count === DRAWN_LIMIT) throw new Error(`at most ${DRAWN_LIMIT} drawn effects`);
      at.applyMatrix4(camera.projectionMatrix);
      this.uniforms.uDrawn.value[count].set((at.x + 1) / 2 * width, (at.y + 1) / 2 * height, size / 2 * scale / depth, depth);
      this.uniforms.uDrawnMore.value[count].set(number, age, seed, angle);
      count++;
    }
    this.uniforms.uDrawnCount.value = count;
  }

  /** Switch one part of the style: 'Paint', 'Dots', 'Hatch', 'Lines' or 'Misprint'. */
  setLayer(name, on) {
    const uniform = name === 'Paint' ? paintAmount : this.uniforms[`u${name}`];
    uniform.value = on ? 1 : 0;
  }

  /**
   * Draws the scene. Options:
   * output (render target, or null for the screen), width, height, pixel (page pixels per design unit),
   * step (drawing number), focus (distance in register), center (the figure on the page, 0..1);
   * world and figure: names of looks; mood: [deep, light] colours for the mood layer;
   * drawn: up to 8 of { kind, at (Vector3), size (metres), age 0..1, seed 0..1, angle } from the effect library;
   * script: the scene's light, { strength, key, shade, rim, rimSide [x, y], airLow, airHigh, reach (metres),
   *   sun (direction to it), sunSize (metres around the world's origin in which things cast shadows),
   *   fill: { from (direction), color }, lamps: up to 8 of { at (Vector3), color, reach (metres), power } }, colours as THREE.Color;
   * effects, all off when left out: burst 0..1, impact 0 or 1..5 (five palettes; run through two to five of them, one drawing each), glitch 0..1, energy 0..1,
   * split 0, or 1, 2.. for strips of different looks, smear [x, y] in page heights,
   * cut: which pattern the glitch, streaks and smear use. Change it once per cut, not per drawing: re-rolling them flashes.
   */
  render(scene, camera, { output = null, width, height, pixel, step, focus, center, world = 'print', figure = 'print', mood, script, drawn = [], effects = {} }) {
    if (width < 1 || height < 1) return;
    const u = this.uniforms;
    this.#useScript(script, scene);
    const data = this.#target(width, height);
    this.renderer.setRenderTarget(data);
    this.renderer.render(scene, camera);
    this.#placeDrawn(drawn, camera, width, height);
    [u.tInk.value, u.tShape.value, u.tPlace.value, u.tLit.value] = data.textures;
    u.uMetre.value = height / 2 / Math.tan(camera.fov * Math.PI / 360);
    u.uSize.value.set(width, height);
    u.uPixel.value = pixel;
    u.uStep.value = step % 997;
    u.uFocus.value = focus;
    u.uFocusRange.value = focus * 0.6;
    u.uCenter.value.copy(center);
    u.uWorldLook.value = this.#lookNumber(world);
    u.uFigureLook.value = this.#lookNumber(figure);
    if (mood) {
      u.uMoodDeep.value.copy(mood[0]);
      u.uMoodLight.value.copy(mood[1]);
    }
    const { burst = 0, impact = 0, glitch = 0, energy = 0, split = 0, smear = [0, 0], cut = 0 } = effects;
    Object.entries({ uBurst: burst, uImpact: impact, uGlitch: glitch, uEnergy: energy, uSplit: split, uCut: cut % 997 }).forEach(([name, value]) => { u[name].value = value; });
    u.uSmear.value.set(...smear);
    this.renderer.setRenderTarget(output);
    this.renderer.render(this.page, this.pageCamera);
    this.renderer.setRenderTarget(null);
  }

  #useScript(script, scene) {
    const u = this.uniforms;
    u.uScript.value = script?.strength ?? 0;
    sun.uSunOn.value = 0;
    this.#placeLamps(script?.fill, script?.lamps ?? []);
    if (!script) return;
    for (const [uniform, name] of [['uKeyInk', 'key'], ['uShadeInk', 'shade'], ['uRimInk', 'rim'], ['uAirLow', 'airLow'], ['uAirHigh', 'airHigh']]) u[uniform].value.copy(script[name]);
    u.uAirReach.value = script.reach;
    u.uRimSide.value.set(...script.rimSide);
    if (script.sun) this.#castShadows(scene, script.sun, script.sunSize);
  }

  #placeLamps(fill, lamps) {
    if (lamps.length > LAMP_LIMIT) throw new Error(`at most ${LAMP_LIMIT} lamps`);
    sun.uFillInk.value.setScalar(0);
    if (fill) {
      sun.uFill.value.copy(fill.from).normalize();
      sun.uFillInk.value.copy(fill.color);
    }
    sun.uLampCount.value = lamps.length;
    lamps.forEach(({ at, color, reach, power = 1 }, i) => {
      sun.uLampAt.value[i].set(at.x, at.y, at.z, reach);
      sun.uLampInk.value[i].set(color.r, color.g, color.b).multiplyScalar(power);
    });
  }

  // The scene seen from the sun; its depth tells what lies in shadow.
  #castShadows(scene, direction, size) {
    const depth = size * 6;   // tall things outside the lit square still throw their shadow into it
    this.sunCamera ??= new THREE.OrthographicCamera();
    Object.assign(this.sunCamera, { left: -size / 2, right: size / 2, top: size / 2, bottom: -size / 2, near: 0, far: depth });
    this.sunCamera.position.copy(direction).normalize().multiplyScalar(depth / 2);
    this.sunCamera.lookAt(0, 0, 0);
    this.sunCamera.updateProjectionMatrix();
    this.sunCamera.updateMatrixWorld();
    // Only its depth is read. Kept apart from the page targets: a page of the same size must not share it.
    this.shadow ??= new THREE.WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthTexture: new THREE.DepthTexture(SHADOW_SIZE, SHADOW_SIZE, THREE.FloatType) });
    sun.tSun.value = null;
    this.renderer.setRenderTarget(this.shadow);
    this.renderer.render(scene, this.sunCamera);
    sun.uSunOn.value = 1;
    sun.uSun.value.copy(direction).normalize();
    sun.uSunView.value.multiplyMatrices(this.sunCamera.projectionMatrix, this.sunCamera.matrixWorldInverse);
    sun.uSunDepth.value = depth;
    sun.uSunWidth.value = size;
    sun.tSun.value = this.shadow.depthTexture;
  }

  // One data target per size in use; a resize drops the old ones.
  #target(width, height) {
    const key = `${width}x${height}`;
    if (!this.targets.has(key)) {
      this.targets.set(key, new THREE.WebGLRenderTarget(width, height, {
        count: 4, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      }));
    }
    return this.targets.get(key);
  }

  dropTargets() {
    for (const target of this.targets.values()) target.dispose();
    this.targets.clear();
  }
}
