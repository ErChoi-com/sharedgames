// What every surface shares: where on the object a pixel lies, how big a pixel is there, and ways to bend light.
import * as THREE from 'three';

/** Metres after which patterns on a moving wall repeat. Pattern rows must divide it, so that the seam cannot be seen. */
export const PATTERN_LOOP = 4000;

/** A flat ink from red, green and blue, 0..1. */
export const ink = (r, g, b) => new THREE.Color(r, g, b);

/** Uniforms that every surface has. */
export const SHARED_UNIFORMS = {
  uScale: 1,    // makes the whole pattern larger or smaller
  uWorld: 0,    // 0: the pattern is fixed to the object. 1: fixed to the world, for scenery built from scaled boxes
  uRise: 0,     // metres that a world-fixed pattern has moved up
  uFollow: 1,   // 1: the light follows the camera. 0: it stays where it is
  uId: 0.1,     // number of the object for drawn lines, 0..0.4; a surface adds up to 0.5 to it
};

export const baseShader = /* glsl */`
struct Face {
  vec3 p;          // place on the object, metres
  vec2 at;         // the same, flat on the side that this pixel belongs to: right, up
  vec3 right, up;  // those directions in the world
  vec3 flat_;      // the side as built, before any detail tilts it
  float pixel;     // size of a page pixel, metres
  float linePixel; // the same for drawn lines: a slanted side counts for less, so that lines do not end along a visible rim
};
mat3 toWorld = mat3(1.0);   // turns directions on the resting object into world directions

Face findFace() {
  Face f;
  f.flat_ = n;
  bool fixedToWorld = uWorld > 0.5;
  vec3 place = fixedToWorld ? vWorld : vRest;
  // Worked out from distance and slant. Measuring the pattern itself would jump at every triangle of the mesh.
  vec3 away = vPlaced - cameraPosition;
  float angle = length(fwidth(normalize(away))) * 0.7, slant = clamp(abs(dot(n, normalize(away))), 0.06, 1.0);
  float shrunk = length(dFdx(place)) / max(length(dFdx(vWorld)), 1e-7);
  float straight = angle * length(away) * shrunk / uScale;
  f.pixel = straight / slant;
  f.linePixel = straight / sqrt(slant);
  vec3 out_ = fixedToWorld ? n : normalize(gl_FrontFacing ? vRestNormal : -vRestNormal);
  if (fixedToWorld) place.y = mod(place.y - uRise, ${PATTERN_LOOP.toFixed(1)});
  else {
    vec3 a = dFdx(vRest);
    a = normalize(a - out_ * dot(a, out_) + 1e-7);
    vec3 b = dFdx(vWorld);
    b = normalize(b - n * dot(b, n) + 1e-7);
    toWorld = mat3(b, n, cross(b, n)) * transpose(mat3(a, out_, cross(a, out_)));
  }
  f.p = place / uScale;
  vec3 size = abs(out_);
  vec3 right, up = vec3(0.0, 1.0, 0.0);
  if (size.y > size.x && size.y > size.z) { right = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, -sign(out_.y)); }
  else if (size.x > size.z) right = vec3(0.0, 0.0, -sign(out_.x));
  else right = vec3(sign(out_.z), 0.0, 0.0);
  f.at = vec2(dot(f.p, right), dot(f.p, up));
  f.right = toWorld * right;
  f.up = toWorld * up;
  if (uFollow > 0.5) key = cameraKey();
  brushAt = f.p;
  gloss = 0.0;   // walls and roads are dull; a surface that shines says so
  return f;
}

/** 1 where a detail of this size (metres) is big enough on the page to draw, 0 where it would shimmer. */
float shows(Face f, float size) { return falling(0.10, 0.28, f.pixel / size); }
/** 1 inside a shape (distance below 0), with an edge one pixel soft. */
float inside(Face f, float distance_) { return falling(-f.pixel * 0.5, f.pixel * 0.5, distance_); }
/** Starts a drawn line around an area of this size by giving it another number. The step shrinks to nothing where a line has no room. */
void outline(Face f, inout float id, float jump, float size) { id += jump * falling(0.07, 0.17, f.linePixel / size); }

/** Tilts the surface as if it had this slope to the right and up. */
void bend(Face f, vec2 slope) { n = normalize(n - f.right * slope.x - f.up * slope.y); }
/** Turns the surface to the light (above 0) or away from it (below 0). */
void relight(float amount) { n = normalize(mix(n, amount < 0.0 ? -key : key, min(abs(amount), 0.96)) + 1e-5); }

vec3 toEye() { return normalize(cameraPosition - vWorld); }
/** 0..1 in flat steps. */
float steps(float x, float count) { return floor(clamp(x, 0.0, 0.9999) * count) / (count - 1.0); }
vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, float x) { return x < 0.25 ? a : x < 0.5 ? b : x < 0.75 ? c : d; }
/** Time in drawings of 1/12 second, so patterns move like the figure. */
float drawnTime() { return floor(uTime * 12.0) / 12.0; }
/** Thin wandering lines: 1 on the line. The width is in noise units. */
float ridge(vec2 p, float width) { return falling(width * 0.5, width, abs(clouds(p) - 0.5)); }
/** Rows of blocks, each row shifted by \`shift\` of a block. xy: metres from the middle, zw: number of the block. */
vec4 blocks(vec2 at, vec2 size, float shift) {
  float row = floor(at.y / size.y);
  float x = at.x / size.x + shift * mod(row, 2.0);
  return vec4((fract(x) - 0.5) * size.x, (fract(at.y / size.y) - 0.5) * size.y, floor(x), row);
}

/**
 * A room behind a window, seen in true depth: back wall, lamps, blinds, furniture and people.
 * at: 0..1 across the opening. size: metres. ray: the line of sight as right, up, inward. shine: how much it glows.
 */
vec3 room(vec2 at, vec3 size, vec3 ray, float seed, vec3 lamp, out float shine) {
  vec3 from = vec3(at * size.xy, 0.0);
  ray = vec3(abs(ray.x) < 1e-3 ? 1e-3 : ray.x, abs(ray.y) < 1e-3 ? 1e-3 : ray.y, max(ray.z, 0.02));
  vec3 far = (step(0.0, ray) * size - from) / ray;
  float hit = min(far.x, min(far.y, far.z));
  vec3 q = (from + ray * hit) / size;
  vec3 dim = lamp * vec3(0.55, 0.42, 0.62);
  vec3 color = lamp;
  shine = 1.0;
  if (hit == far.z) {
    // Back wall: panelling, a picture or a shelf.
    if (q.y < 0.30) color = mix(lamp, dim, 0.55);
    vec2 frame = abs(q.xy - vec2(0.25 + 0.5 * hash(vec2(seed, 1.0)), 0.62));
    if (frame.x < 0.13 && frame.y < 0.12) color = max(frame.x / 0.13, frame.y / 0.12) > 0.75 ? dim : mix(lamp, vec3(1.0, 0.96, 0.85), 0.6);
  } else if (hit == far.y) {
    color = ray.y > 0.0 ? mix(lamp, vec3(1.0, 0.97, 0.88), abs(q.x - 0.5) < 0.16 ? 0.9 : 0.25) : mix(lamp, dim, 0.72);
  } else color = mix(lamp, dim, 0.40);
  float kind = hash(vec2(seed, 2.0));
  // Things that stand in the room are flat cut-outs, one behind the other.
  vec2 near = from.xy + ray.xy / ray.z * size.z * 0.42;
  if (kind < 0.5) {
    vec2 who = near - vec2(size.x * (0.25 + 0.5 * hash(vec2(seed, 3.0))), 0.0);
    float body = min(boxAt(who - vec2(0.0, 0.62), vec2(0.23, 0.72), 0.2), length((who - vec2(0.03, 1.56)) * vec2(1.15, 1.0)) - 0.17);
    if (body < 0.0) { color = dim * 0.42; shine = 0.5; }
  } else if (kind < 0.8) {
    vec2 plant = near - vec2(size.x * 0.75, 0.55);
    float leaf = length(plant * vec2(1.0, 0.8) - vec2(0.0, 0.35)) - 0.34 - 0.10 * sin(atan(plant.y - 0.35, plant.x) * 7.0);
    if (min(leaf, boxAt(plant + vec2(0.0, 0.25), vec2(0.16, 0.30), 0.02)) < 0.0) { color = dim * 0.5; shine = 0.5; }
  }
  vec2 hanging = from.xy + ray.xy / ray.z * size.z * 0.25 - vec2(size.x * 0.5, size.y - 0.75);
  float shade = max(abs(hanging.x) - 0.30 + (hanging.y + 0.1) * 0.8, abs(hanging.y) - 0.13);
  if (kind > 0.35) {
    if (abs(hanging.x) < 0.02 && hanging.y > 0.0) color = dim;
    if (shade < 0.0) { color = vec3(1.0, 0.97, 0.86); shine = 1.0; }
  }
  // Blinds and curtains hang right behind the pane.
  float drop = hash(vec2(seed, 5.0));
  if (drop > 0.45 && at.y > 1.25 - drop * 0.9) { color = mix(dim, lamp, 0.35) * (fract(at.y * size.y * 7.0) > 0.25 ? 1.0 : 0.6); shine = 0.6; }
  else if (drop < 0.2 && abs(at.x - 0.5) > 0.33 + 0.02 * sin(at.y * 9.0)) { color = mix(dim, lamp, 0.25) * (fract(at.x * 17.0) > 0.35 ? 1.0 : 0.75); shine = 0.6; }
  return color;
}
/** The line of sight for room(), as right, up, inward. */
vec3 sightInto(Face f) { vec3 v = -toEye(); return vec3(dot(v, f.right), dot(v, f.up), -dot(v, f.flat_)); }
`;
