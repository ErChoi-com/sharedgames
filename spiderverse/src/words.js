// Sound words as solid blocks of lettering that stand in the scene, take its light and throw shadows.
import * as THREE from 'three';
import '@fontsource/bangers';
import { inkMaterial } from './print.js';
import { areaOf, simplify, traceLoops } from './outline.js';

const FONT = 'Bangers', PIXELS = 160;   // height of a letter while it is traced
const letters = new Map();

/** Call and wait for this before the first word. */
export const loadLettering = () => document.fonts.load(`${PIXELS}px ${FONT}`);

function contains(loop, [x, y]) {
  let inside = false;
  loop.forEach(([ax, ay], i) => {
    const [bx, by] = loop[(i + 1) % loop.length];
    if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  });
  return inside;
}

// One letter, 1 high and standing on the line, with its width.
function letterOf(sign) {
  if (letters.has(sign)) return letters.get(sign);
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.font = `${PIXELS}px ${FONT}`;
  const wide = pen.measureText(sign).width, margin = 12;
  canvas.width = Math.ceil(wide) + margin * 2;
  canvas.height = PIXELS * 1.4;
  pen.font = `${PIXELS}px ${FONT}`;   // a new size resets the pen
  pen.fillText(sign, margin, PIXELS * 1.1);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const values = Float32Array.from({ length: canvas.width * canvas.height }, (_, i) => data[i * 4 + 3] / 255);
  const high = PIXELS * 0.75;          // capitals of this font
  const loops = traceLoops(values, canvas.width, canvas.height).map(loop => simplify(loop, 0.6)).filter(loop => loop.length > 2)
    .map(loop => loop.map(([x, y]) => [(x - margin) / high, (PIXELS * 1.1 - y) / high]));
  const largest = loops.reduce((best, loop) => Math.abs(areaOf(loop)) > Math.abs(areaOf(best)) ? loop : best, [[0, 0]]);
  const isOuter = loop => areaOf(loop) > 0 === areaOf(largest) > 0;
  const path = loop => loop.map(([x, y]) => new THREE.Vector2(x, y));
  const shapes = loops.filter(isOuter).map(outer => {
    const shape = new THREE.Shape(path(outer));
    shape.holes = loops.filter(loop => !isOuter(loop) && contains(outer, loop[0])).map(loop => new THREE.Path(path(loop)));
    return shape;
  });
  const geometry = new THREE.ExtrudeGeometry(shapes, { depth: 0.30, bevelSize: 0.028, bevelThickness: 0.035, bevelSegments: 1 });
  letters.set(sign, { geometry, width: wide / high });
  return letters.get(sign);
}

// The front turns from one ink to the other in dots, as if printed; the sides are striped by the pen.
const LETTER = /* glsl */`
void surface(inout vec3 color, inout float glow, inout float id) {
  key = cameraKey();
  gloss = 0.5;
  bool front = abs(vRestNormal.z) > 0.9, bevel = !front && abs(vRestNormal.z) > 0.2;
  vec2 grid = mat2(0.8, 0.6, -0.6, 0.8) * vRest.xy / 0.055;
  float turning = clamp((0.72 - vRest.y) / 0.62, 0.0, 1.0);
  float dot_ = step(length(fract(grid) - 0.5), turning * 0.74);
  vec3 face = mix(uTop, uBottom, dot_);
  color = front ? face : bevel ? vec3(1.0, 0.97, 0.88) : uSide * mix(1.0, 0.55, step(0.5, fract(vRest.z / 0.075)));
  id = front ? 0.30 : bevel ? 0.45 : 0.60;
}`;

/**
 * A word, centred on `at` along its line. `size` is the height of the first letter in metres; `grow` makes every next
 * letter that much larger, `jump` (0..1) shakes them about. Colours are hex texts.
 */
export function solidWord(text, { size = 1, grow = 1.06, jump = 0.5, top = '#ffe14a', bottom = '#ff3d6e', side = '#2a1170' } = {}) {
  const group = new THREE.Group();
  const material = inkMaterial(LETTER, { uTop: { value: new THREE.Color(top) }, uBottom: { value: new THREE.Color(bottom) }, uSide: { value: new THREE.Color(side) } });
  let x = 0, scale = size;
  [...text].forEach((sign, i) => {
    if (sign === ' ') { x += 0.35 * scale; return; }
    const { geometry, width } = letterOf(sign), mesh = new THREE.Mesh(geometry, material);
    const wobble = Math.sin(i * 2.4 + text.length) * jump;   // fixed per word, so that it never flickers
    mesh.scale.setScalar(scale);
    mesh.position.set(x, Math.max(0, wobble) * 0.16 * scale, wobble * 0.10 * scale);
    mesh.rotation.set(0, wobble * 0.16, wobble * -0.10);
    group.add(mesh);
    x += (width + 0.05) * scale;
    scale *= grow;
  });
  for (const mesh of group.children) mesh.position.x -= x / 2;
  return group;
}
