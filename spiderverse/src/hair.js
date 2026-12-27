// Single hairs grown along the sculpted locks of a head, so that hair ends in strands and curls instead of a hard shape.
// Plain numbers only; figure.js turns them into a mesh that follows the head.

const SEGMENTS = 9, SIDES = 3;

// The same picks every time: a head of hair must not change between two builds.
function picker(seed) {
  let state = seed * 7919 + 1;
  return () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
}

const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const size = Math.hypot(...v) || 1; return v.map(x => x / size); };

// The place at 0..1 along a lock, straight on past its tip, with the lock's radius there.
function placeOn(lock, t) {
  const at = Math.min(t, 1) * (lock.length - 1), i = Math.min(lock.length - 2, Math.floor(at)), f = at - i, a = lock[i], b = lock[i + 1];
  const place = [0, 1, 2, 3].map(k => a[k] + (b[k] - a[k]) * f), way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const reach = lock.slice(1).reduce((sum, p, k) => sum + Math.hypot(p[0] - lock[k][0], p[1] - lock[k][1], p[2] - lock[k][2]), 0);
  return { center: t > 1 ? add(place, way, (t - 1) * reach) : place.slice(0, 3), radius: Math.max(0, place[3]), way };
}

/**
 * Grows hairs along locks (lists of [x, y, z, radius], root first).
 * count: hairs per lock. thick: metres. over: how far the longest pass the tip, as a share of the lock.
 * root: the first place along a lock where hairs may start, 0..1; higher under a hat.
 * splay: how far they leave the lock towards the end, metres. curl: { size in metres, turns } winds them up.
 * Returns { positions, normals, tints, indices }; a tint 0..1 is the same along one hair.
 */
export function growHair(locks, { count = 24, thick = 0.0012, over = 0.15, splay = 0.006, curl = { size: 0, turns: 0 }, root = 0, seed = 1 } = {}) {
  const pick = picker(seed), positions = [], normals = [], tints = [], indices = [];
  for (const lock of locks) {
    const widest = Math.max(...lock.map(point => point[3]));
    for (let h = 0; h < count; h++) {
      const angle = (h + pick() * 0.8) / count * 2 * Math.PI, from = root + pick() * (0.6 - root) * 0.75, to = 0.78 + pick() * (0.22 + over);
      const stray = splay * (pick() ** 2 * 2 - 0.15), tint = pick(), wind = pick() * 2 * Math.PI, spin = pick() < 0.5 ? -1 : 1, first = positions.length / 3;
      const points = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
        const s = i / SEGMENTS, { center, radius, way } = placeOn(lock, from + (to - from) * s);
        const u = unit(cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(way, u);
        const out = add(u.map(x => x * Math.cos(angle)), v, Math.sin(angle));
        const swirl = wind + spin * s * curl.turns * 2 * Math.PI, size = curl.size * Math.min(1, s * 3);
        let place = add(center, out, Math.max(radius, widest * 0.22 * s) + stray * s * s);
        place = add(add(place, out, size * (1 + Math.cos(swirl)) * 0.6), cross(way, out), size * Math.sin(swirl));
        return { place, out };
      });
      points.forEach(({ place, out }, i) => {
        const way = unit(add(points[Math.min(SEGMENTS, i + 1)].place, points[Math.max(0, i - 1)].place, -1));
        const u = unit(cross(way, out)), v = cross(u, way), s = i / SEGMENTS, half = thick * Math.max(0.12, Math.min(1, s * 6 + 0.3) * (1 - s ** 3));
        for (let k = 0; k < SIDES; k++) {
          const a = k / SIDES * 2 * Math.PI, side = add(u.map(x => x * Math.cos(a)), v, Math.sin(a));
          positions.push(...add(place, side, half));
          normals.push(...unit(add(out, side, 0.45)));   // lit like the lock it lies on, not like a wire
          tints.push(tint);
          if (i < SEGMENTS) {
            const p = first + i * SIDES + k, q = first + i * SIDES + (k + 1) % SIDES;
            indices.push(p, q, p + SIDES, q, q + SIDES, p + SIDES);
          }
        }
      });
    }
  }
  return { positions, normals, tints, indices };
}
