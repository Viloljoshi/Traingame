// Points along a line: even spacing, smoothing, and the ground under them. Used while the Harbour lines are laid.
import { elev } from '../fetch_dem.mjs';

export const STEP = 20; // metres between two points of a finished line
const FINE = 10; // the same while the line is worked on
const LOWEST = 4; // metres above the sea: rails are never laid lower
const HILLS = 45; // points: how far the slope of the ground is evened out
const WAY = 2.6; // points: how far the way of the rails is smoothed

/** @param {number[][]} P points [x, y, kind of the rails that lead there] @param {number} step metres @returns {number[][]} the same way in even steps */
export function evenly(P, step) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const out = [];
  for (let s = 0, j = 0; s <= S.at(-1); s += step) {
    while (j < S.length - 2 && S[j + 1] < s) j++;
    const f = (s - S[j]) / (S[j + 1] - S[j] || 1);
    out.push(P[j].map((v, k) => (k === 2 ? P[j + 1][2] : v + (P[j + 1][k] - v) * f)));
  }
  return out;
}
/** a weighted mean over the points around each; near the ends over as many on either side as there are, so that these stay in place */
export function blur(values, sigma) {
  const reach = Math.ceil(sigma * 3);
  const weight = Array.from({ length: reach + 1 }, (_, k) => Math.exp((-k * k) / 2 / sigma / sigma));
  return values.map((_, i) => {
    const r = Math.min(reach, i, values.length - 1 - i);
    let [sum, all] = [0, 0];
    for (let k = -r; k <= r; k++) {
      sum += values[i + k] * weight[Math.abs(k)];
      all += weight[Math.abs(k)];
    }
    return sum / all;
  });
}
/** a traced way as a smooth curve, 10 m between points: {x, y, kind, z}, z being the ground there */
export function course(traced) {
  const P = evenly(traced, FINE);
  const [X, Y] = [0, 1].map((k) => blur(P.map((p) => p[k]), WAY)); // prettier-ignore
  const ground = blur(X.map((x, i) => Math.max(LOWEST, elev(x, Y[i]))), HILLS); // prettier-ignore
  return P.map((p, i) => ({ x: X[i], y: Y[i], kind: p[2], z: ground[i] }));
}
/** every second point of a course */
export const thin = (P) => P.filter((_, i) => i % (STEP / FINE) === 0);
