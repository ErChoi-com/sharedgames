// What the hand-held things share: soft cords, panels sewn onto curved surfaces, oval turned parts.
import * as THREE from 'three';
import { loft } from './vehicle-parts.js';

const FULL_TURN = Math.PI * 2;
const vector = p => new THREE.Vector3(...p);

/** A soft curve through a few points [[x, y, z], ...], as `steps` + 1 points. */
export function curve(points, steps, closed = false) {
  return new THREE.CatmullRomCurve3(points.map(vector), closed, 'centripetal').getPoints(steps).map(p => p.toArray());
}

/**
 * A cord, bent tube or strap along `points`. `radius` is a number or one per point. `flat` is the share of the
 * thickness left in the direction of `up`, so 0.3 makes a strap that lies flat on a floor.
 */
export function cord(b, ink, points, radius, { sides = 12, flat = 1, up = [0, 1, 0], closed = false } = {}) {
  const spots = points.map(vector);
  const loops = spots.map((spot, i) => {
    const before = closed ? spots.at(i - 1) : spots[Math.max(0, i - 1)], after = closed ? spots[(i + 1) % spots.length] : spots[Math.min(spots.length - 1, i + 1)];
    const way = after.clone().sub(before).normalize();
    const across = way.clone().cross(vector(up));
    if (across.lengthSq() < 1e-6) across.crossVectors(way, new THREE.Vector3(0, 0, 1));
    across.normalize();
    const lift = across.clone().cross(way).normalize(), r = Array.isArray(radius) ? radius[i] : radius;
    return Array.from({ length: sides }, (_, k) => {
      const a = (k + 0.5) / sides * FULL_TURN;
      return spot.clone().addScaledVector(across, Math.cos(a) * r).addScaledVector(lift, Math.sin(a) * r * flat).toArray();
    });
  });
  return loft(b, ink, loops, closed);
}

/**
 * A panel sewn onto a surface. `left` and `right` are its two long edges [[u, v], ...] with equally many points;
 * `across` is how often it bends between them. `lie` is a surface as in vehicle-parts.js.
 */
export function panel(b, ink, lie, left, right, { across = 5, proud = 0.002, sunk = 0.003 } = {}) {
  return loft(b, ink, left.map((from, i) => {
    const to = right[i], at = t => from.map((v, axis) => v + (to[axis] - v) * t);
    const top = Array.from({ length: across + 1 }, (_, k) => lie(...at(k / across), proud));
    return [...top, lie(...at(1), -sunk), lie(...at(0), -sunk)];
  }));
}

/**
 * A turned part that need not be round: `outline` [[radius, height], ...] runs as in Builder.turned, or is a loop off the axis.
 * `place(x, y, height)` puts each point of the circle where it belongs.
 */
export function moulded(b, ink, outline, place, sides = 36) {
  return loft(b, ink, Array.from({ length: sides }, (_, i) => {
    const a = i / sides * FULL_TURN;
    return outline.map(([r, height]) => place(Math.cos(a) * r, Math.sin(a) * r, height));
  }), true);
}

/** An oblong with round corners, as an outline for Builder.slab or a patch. */
export function rounded(width, height, radius, [x, y] = [0, 0], steps = 4) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], corner) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = (corner + i / steps) * Math.PI / 2;
    return [x + sx * (width / 2 - radius) + Math.cos(a) * radius, y + sy * (height / 2 - radius) + Math.sin(a) * radius];
  }));
}

/** The outside of an upright cylinder as a surface: u runs around it from the front, in metres. */
export function around(radius, step = radius * 0.3) {
  return Object.assign((u, v, lift = 0) => [Math.sin(u / radius) * (radius + lift), v, Math.cos(u / radius) * (radius + lift)], { step });
}
