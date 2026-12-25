// Distance from anywhere to the nearest of many points, looked up on a coarse grid that is filled once.

/**
 * @param {number[][]} points [x, y] @param {number} cell metres @param {number} far largest distance that matters
 * @returns {(x: number, y: number) => number} right to within about one cell
 */
export function distanceTo(points, cell, far) {
  const [X, Y] = [0, 1].map((k) => points.reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [Infinity, -Infinity]));
  const [x0, y0] = [X[0] - far - cell, Y[0] - far - cell];
  const [nx, ny] = [Math.ceil((X[1] + far - x0) / cell) + 2, Math.ceil((Y[1] + far - y0) / cell) + 2];
  const best = new Float32Array(nx * ny).fill(Infinity);
  const from = new Int32Array(nx * ny).fill(-1);
  const gap = (i, j, k) => Math.hypot(x0 + (i + 0.5) * cell - points[k][0], y0 + (j + 0.5) * cell - points[k][1]);
  const offer = (i, j, k) => {
    if (k < 0) return;
    const at = j * nx + i;
    const d = gap(i, j, k);
    if (d < best[at]) {
      best[at] = d;
      from[at] = k;
    }
  };
  points.forEach((p, k) => offer(Math.floor((p[0] - x0) / cell), Math.floor((p[1] - y0) / cell), k));
  // the nearest point of a cell is nearly always the nearest of one of its neighbours: hand it on in both directions
  const sweep = (dir) => {
    for (let b = 1; b < ny - 1; b++)
      for (const way of [1, -1])
        for (let a = 1; a < nx - 1; a++) {
          const [i, j] = [way > 0 ? a : nx - 1 - a, dir > 0 ? b : ny - 1 - b];
          offer(i, j, from[j * nx + i - way]);
          if (way > 0) for (const q of [-1, 0, 1]) offer(i, j, from[(j - dir) * nx + i + q]);
        }
  };
  for (const dir of [1, -1, 1, -1]) sweep(dir);
  return (x, y) => {
    const [i, j] = [Math.floor((x - x0) / cell), Math.floor((y - y0) / cell)];
    return i < 0 || j < 0 || i >= nx || j >= ny ? Infinity : best[j * nx + i];
  };
}
