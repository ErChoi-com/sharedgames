// Builds a prop from simple closed shapes, collected by ink. All props are made with this.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { INKS } from './inks.js';

export const HALF = Math.PI / 2;
export const SIDES = [-1, 1];

/** The outline of a star, for slabs. */
export function star(outer, inner, points = 5) {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = i / points * Math.PI, r = i % 2 ? inner : outer;
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
}

/** Points along an arc from angle `from` to `to` (radians, counted from +x towards +y). */
export function arc(radius, from, to, steps, [x, y] = [0, 0], radiusY = radius) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * i / steps;
    return [x + Math.cos(a) * radius, y + Math.sin(a) * radiusY];
  });
}

/** A cable hanging between two points, as a list of points. */
export function hanging(from, to, sag, steps = 8) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return from.map((v, axis) => v + (to[axis] - v) * t - (axis === 1 ? sag * 4 * t * (1 - t) : 0));
  });
}

const FULL_TURN = Math.PI * 2;

export class Builder {
  constructor() {
    this.parts = new Map();
  }

  add(ink, geometry, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
    if (!INKS[ink]) throw new Error(`unknown ink: ${ink}`);
    const placed = geometry.index ? geometry.toNonIndexed() : geometry;
    placed.deleteAttribute('uv');
    placed.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    if (!this.parts.has(ink)) this.parts.set(ink, []);
    this.parts.get(ink).push(placed);
    return this;
  }

  box(ink, size, at, turn) { return this.add(ink, new THREE.BoxGeometry(...size), at, turn); }
  tube(ink, top, bottom, height, at, turn, sides = 14) {
    return this.add(ink, new THREE.CylinderGeometry(top, bottom, height, sides), at, turn);
  }
  ball(ink, radius, at, sides = 18) {
    return this.add(ink, new THREE.SphereGeometry(radius, sides, Math.round(sides * 2 / 3)), at);
  }
  ring(ink, radius, thickness, at, turn, steps = 24, sides = 8) {
    return this.add(ink, new THREE.TorusGeometry(radius, thickness, sides, steps), at, turn);
  }

  /** A flat outline [[x, y], ...] given thickness along z, centred on z = 0. `bevel` cuts the edges inside that size. */
  slab(ink, outline, depth, at, turn, { holes = [], bevel = 0 } = {}) {
    // ExtrudeGeometry needs the outline anticlockwise and its holes clockwise, or the holes fill up.
    const wound = (points, clockwise) => {
      const vectors = points.map(p => new THREE.Vector2(...p));
      return THREE.ShapeUtils.isClockWise(vectors) === clockwise ? vectors : vectors.reverse();
    };
    const shape = new THREE.Shape(wound(outline, false));
    shape.holes = holes.map(hole => new THREE.Path(wound(hole, true)));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1,
    });
    geometry.translate(0, 0, bevel - depth / 2);
    return this.add(ink, geometry, at, turn);
  }

  /** A side view [[z, y], ...] given width along x. */
  profile(ink, outline, width, at, options) { return this.slab(ink, outline, width, at, [0, -HALF, 0], options); }

  /** A sheet lying on a sloped line of a side view, `from` [z, y] behind `to`. It rises `thickness` above the line. */
  sheet(ink, width, from, to, thickness = 0.03, x = 0) {
    const dz = to[0] - from[0], dy = to[1] - from[1], length = Math.hypot(dz, dy);
    const lift = thickness / 2 - 0.01;
    const at = [x, (from[1] + to[1]) / 2 + dz / length * lift, (from[0] + to[0]) / 2 - dy / length * lift];
    return this.box(ink, [width, thickness, length], at, [-Math.atan2(dy, dz), 0, 0]);
  }

  /** The tight skin around a cloud of points: wedges, roofs, cloth panels. */
  hull(ink, points, at, turn) {
    return this.add(ink, new ConvexGeometry(points.map(p => new THREE.Vector3(...p))), at, turn);
  }

  /** A turned shape. `outline` is [[radius, y], ...] from bottom to top and must start and end at radius 0. */
  turned(ink, outline, at, turn, sides = 20) {
    return this.add(ink, new THREE.LatheGeometry(outline.map(p => new THREE.Vector2(...p)), sides), at, turn);
  }

  /** An uneven lump; `seed` picks its form, `stretch` scales it per axis. */
  blob(ink, radius, at, { seed = 1, rough = 0.16, stretch = [1, 1, 1], detail = 3 } = {}) {
    const ball = new THREE.IcosahedronGeometry(radius, detail);
    ball.deleteAttribute('uv');
    ball.deleteAttribute('normal');
    const geometry = mergeVertices(ball, radius * 1e-3);
    const position = geometry.attributes.position, p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).divideScalar(radius);
      const wave = Math.sin(p.x * 3.1 + seed) + Math.sin(p.y * 3.7 + seed * 2.3) + Math.sin(p.z * 3.3 + seed * 4.1);
      p.multiplyScalar(radius * (1 + rough * wave / 2));
      position.setXYZ(i, p.x * stretch[0], p.y * stretch[1], p.z * stretch[2]);
    }
    geometry.computeVertexNormals();
    return this.add(ink, geometry, at);
  }

  /** A straight rod between two points. */
  rod(ink, radius, from, to, sides = 8) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const geometry = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), sides);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    return this.add(ink, geometry, a.add(b).multiplyScalar(0.5).toArray());
  }

  /** Rods from point to point: cables, bent pipes, rails. */
  path(ink, radius, points, sides = 6) {
    for (let i = 1; i < points.length; i++) this.rod(ink, radius, points[i - 1], points[i], sides);
    return this;
  }

  /** A wheel turning about the x axis. */
  wheel([x, y, z], radius, width, hub = 'steel') {
    this.tube('black', radius, radius, width, [x, y, z], [0, 0, HALF], 20);
    return this.tube(hub, radius * 0.55, radius * 0.55, width + 0.03, [x, y, z], [0, 0, HALF], 12);
  }

  /** An umbrella of wedges in turning inks, `at` is the middle of its rim. */
  parasol(inks, radius, height, [x, y, z], wedges = 10) {
    const rim = i => [Math.sin(i / wedges * FULL_TURN) * radius, Math.cos(i / wedges * FULL_TURN) * radius];
    for (let i = 0; i < wedges; i++) {
      const [ax, az] = rim(i), [bx, bz] = rim(i + 1);
      this.hull(inks[i % inks.length], [[0, height, 0], [0, height - 0.05, 0], [ax, 0, az], [bx, 0, bz], [ax, -0.12, az], [bx, -0.12, bz]], [x, y, z]);
    }
    return this;
  }

  finish() {
    // Shapes that steer the pen carry `along`; the others of the same ink get an empty one, or they cannot be merged.
    for (const geometries of this.parts.values()) {
      if (!geometries.some(geometry => geometry.hasAttribute('along'))) continue;
      for (const geometry of geometries) {
        if (!geometry.hasAttribute('along')) geometry.setAttribute('along', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
      }
    }
    return [...this.parts].map(([ink, geometries]) => ({ ink, geometry: mergeGeometries(geometries) }));
  }
}
