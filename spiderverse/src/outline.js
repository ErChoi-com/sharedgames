// Turns a picture of a letter into its outline, so that any font can become solid geometry.

/**
 * Follows the border between filled and empty in a grid of values 0..1. Gives closed loops of [x, y] in grid units.
 * Outer borders and holes run in opposite directions. The grid needs an empty margin.
 */
export function traceLoops(values, width, height) {
  const at = (x, y) => values[y * width + x];
  const next = new Map(), places = new Map();
  for (let y = 0; y + 1 < height; y++) for (let x = 0; x + 1 < width; x++) {
    const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
    const crossings = [];
    corners.forEach(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % 4], a = at(ax, ay), b = at(bx, by);
      if (a >= 0.5 === b >= 0.5) return;
      const key = `${Math.min(ax, bx)},${Math.min(ay, by)},${ax === bx}`, t = (0.5 - a) / (b - a);
      places.set(key, [ax + (bx - ax) * t, ay + (by - ay) * t]);
      crossings.push({ key, leaves: a >= 0.5 });
    });
    // Around the cell, the border runs from where the filled part ends to where it began.
    crossings.forEach(({ key, leaves }, i) => { if (leaves) next.set(key, crossings.at(i - 1).key); });
  }
  const loops = [];
  while (next.size) {
    const loop = [];
    for (let key = next.keys().next().value; next.has(key);) {
      const to = next.get(key);
      loop.push(places.get(key));
      next.delete(key);
      key = to;
    }
    loops.push(loop);
  }
  return loops;
}

/** Drops points that lie closer than `slack` to the line between their neighbours. */
export function simplify(loop, slack) {
  const keep = (from, to) => {
    const [ax, ay] = loop[from], [bx, by] = loop[to % loop.length], long = Math.hypot(bx - ax, by - ay);
    let worst = slack, at = -1;
    for (let i = from + 1; i < to; i++) {
      const [x, y] = loop[i];
      const off = long ? Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / long : Math.hypot(x - ax, y - ay);
      if (off > worst) [worst, at] = [off, i];
    }
    return at < 0 ? [loop[from]] : [...keep(from, at), ...keep(at, to)];
  };
  return keep(0, loop.length);
}

/** Twice the signed area. */
export const areaOf = loop => loop.reduce((sum, [x, y], i) => {
  const [u, v] = loop[(i + 1) % loop.length];
  return sum + x * v - u * y;
}, 0);
