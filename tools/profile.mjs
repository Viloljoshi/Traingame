// The height of the rails along a line, without bumps: a track changes its slope over a hundred metres and more.
const SIGMA = 3; // points, 20 m apart
const REACH = 9;
const WEIGHTS = Array.from({ length: REACH + 1 }, (_, k) => Math.exp(-(k * k) / (2 * SIGMA * SIGMA)));

/** values weighted with those around them; unlike a plain mean this never turns a ripple over, so that it can be repeated */
export function soften(values) {
  const last = values.length - 1;
  return values.map((_, i) => {
    let [sum, weight] = [0, 0];
    const reach = Math.min(REACH, i, last - i); // even on both sides, so that the ends stay where they are
    for (let k = -reach; k <= reach; k++) {
      sum += values[i + k] * WEIGHTS[Math.abs(k)];
      weight += WEIGHTS[Math.abs(k)];
    }
    return sum / weight;
  });
}
/** the running lines of the raw track map with an even height; the rail kept beyond a shortened line follows on from it */
export function evenOut(lines) {
  return Object.fromEntries(
    Object.entries(lines).map(([id, d]) => {
      const heights = soften(Array.from({ length: d.n }, (_, i) => d.pts[i * 3 + 2])).map(Math.round);
      const pts = d.pts.map((v, i) => (i % 3 === 2 ? heights[(i - 2) / 3] : v));
      const shift = (list, edge) => list && list.map((v, i) => (i % 3 === 2 ? v + heights[edge] - d.pts[edge * 3 + 2] : v));
      return [id, { ...d, pts, ...(d.before && { before: shift(d.before, 0) }), ...(d.after && { after: shift(d.after, d.n - 1) }) }];
    }),
  );
}
const SHARP = (3.4 * Math.PI) / 180; // the most a running line turns from one point to the next, 20 m on
const EASE = 10; // points on either side that take part in easing a corner
const PASSES = 400;
const turn = (P, i) => {
  const [a, b] = [i, i + 1].map((k) => [P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]]);
  return Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
};
/** corners left where a line was laid over to another rail become curves; `from` and `to` in metres along the line */
export function easeCorners(d, from, to) {
  const P = Array.from({ length: d.n }, (_, i) => d.pts.slice(i * 3, i * 3 + 2));
  const [i0, i1] = [Math.max(1, Math.floor(from / 20)), Math.min(d.n - 2, Math.ceil(to / 20))];
  for (let pass = 0; pass < PASSES; pass++) {
    const sharp = [];
    for (let i = i0; i <= i1; i++) if (turn(P, i) > SHARP) sharp.push(i);
    if (!sharp.length) break;
    const near = (i) => sharp.some((k) => Math.abs(k - i) <= EASE);
    const next = P.map((p, i) => (i < 1 || i > d.n - 2 || !near(i) ? p : [0, 1].map((k) => (P[i - 1][k] + 2 * p[k] + P[i + 1][k]) / 4)));
    P.splice(0, P.length, ...next);
  }
  return { ...d, pts: d.pts.map((v, i) => (i % 3 === 2 ? v : Math.round(P[Math.floor(i / 3)][i % 3]))) };
}
