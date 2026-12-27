// Turns a distance function (negative inside) into a closed triangle mesh, using surface nets.
export function surfaceNet(distance, min, max, cell) {
  const size = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / cell) + 1);
  const [nx, ny, nz] = size;
  const at = (x, y, z) => x + nx * (y + ny * z);
  const field = new Float32Array(nx * ny * nz);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const d = distance(min[0] + x * cell, min[1] + y * cell, min[2] + z * cell);
    field[at(x, y, z)] = d;
    // Far from the surface the next few points along the row need no question: only their sign matters.
    for (let left = Math.floor(Math.min(Math.abs(d), 0.1) * 0.5 / cell) - 1; left > 0 && x + 1 < nx; left--) field[at(++x, y, z)] = d;
  }

  const positions = [];
  const indices = [];
  const vertexOf = new Int32Array(field.length).fill(-1);
  const corner = i => [i & 1, (i >> 1) & 1, (i >> 2) & 1];

  // One vertex in every cell that the surface passes through: the mean of its edge crossings.
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const sum = [0, 0, 0];
    let crossings = 0;
    for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) {
      const b = a | (1 << axis);
      if (a === b) continue;
      const p = corner(a), q = corner(b);
      const da = field[at(x + p[0], y + p[1], z + p[2])];
      const db = field[at(x + q[0], y + q[1], z + q[2])];
      if ((da < 0) === (db < 0)) continue;
      const t = da / (da - db);
      for (let i = 0; i < 3; i++) sum[i] += p[i] + t * (q[i] - p[i]);
      crossings++;
    }
    if (!crossings) continue;
    vertexOf[at(x, y, z)] = positions.length / 3;
    positions.push(...[x, y, z].map((v, i) => min[i] + (v + sum[i] / crossings) * cell));
  }

  // One square around every grid edge that the surface crosses.
  const step = [1, nx, nx * ny];
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const here = at(x, y, z);
    for (let axis = 0; axis < 3; axis++) {
      const inside = field[here] < 0;
      if (inside === (field[here + step[axis]] < 0)) continue;
      const u = step[(axis + 1) % 3], v = step[(axis + 2) % 3];
      const quad = [here, here - u, here - u - v, here - v].map(c => vertexOf[c]);
      const [a, b, c, d] = inside ? quad : quad.reverse();
      indices.push(a, b, c, a, c, d);
    }
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}
