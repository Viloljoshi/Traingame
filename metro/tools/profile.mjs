// Heights: rail level over the ground, held to gentle grades, level in stations, clear of the lines it crosses.
import { smooth } from './geo.mjs';

export const GRADE = 0.034; // steepest climb the metros are built to, with a little in hand
const LEVEL = 85; // metres of level track beyond each platform end, where the grade eases
const FAR = 1e4;
const CLEAR = 8.2; // rail to rail where one viaduct passes over another

/** lowest profile that is nowhere below `want` and never climbs more than `most[i]` between points i and i + 1 */
export function over(want, most) {
  const z = [...want];
  for (let i = 1; i < z.length; i++) z[i] = Math.max(z[i], z[i - 1] - most[i - 1]);
  for (let i = z.length - 2; i >= 0; i--) z[i] = Math.max(z[i], z[i + 1] - most[i]);
  return z;
}
/** highest profile that is nowhere above `want`, with the same limit */
export const under = (want, most) =>
  over(
    want.map((v) => -v),
    most,
  ).map((v) => -v);

/** Which stretch is bored: from the first to the last underground station of each run, with the ramps outside it. */
export function boredMask(n, stops, step, reach) {
  const mask = new Array(n).fill(false);
  stops.forEach((s, k) => {
    if (s.kind !== 'u') return;
    const next = stops[k + 1];
    const from = k === 0 ? 0 : Math.round((s.s - reach) / step);
    const to = !next ? n - 1 : next.kind === 'u' ? Math.round(next.s / step) : Math.round((s.s + reach) / step);
    for (let i = Math.max(0, from); i <= Math.min(n - 1, to); i++) mask[i] = true;
  });
  return mask;
}
/**
 * Rail heights along a line.
 * @param {number[]} ground, @param {{s: number, kind: string}[]} stops, @param {{level: number, deep?: number, step: number, half: number, raise: Float64Array}} o half: half a platform
 */
export function heights(ground, stops, { level, deep = -18, step, half, raise }) {
  const n = ground.length;
  const soft = smooth(
    ground.map((v) => [v]),
    14,
    2,
  ).map((v) => v[0]);
  const bored = boredMask(n, stops, step, half + 60);
  const atGrade = (i) => stops.some((s) => s.kind === 'g' && Math.abs(i * step - s.s) < half + 120);
  const want = soft.map((g, i) => g + (bored[i] ? deep : atGrade(i) ? 1.2 : level) + (bored[i] ? 0 : raise[i]));
  const most = new Array(n - 1).fill(GRADE * step);
  for (const s of stops) {
    const [a, b] = [Math.floor((s.s - half - LEVEL) / step), Math.ceil((s.s + half + LEVEL) / step)];
    for (let i = Math.max(0, a); i < Math.min(n - 1, b); i++) most[i] = 0;
  }
  const above = over(
    want.map((v, i) => (bored[i] ? -FAR : v)),
    most,
  );
  const below = under(
    want.map((v, i) => (bored[i] ? v : FAR)),
    most,
  );
  // the viaduct comes down, and the tunnel up, along the same ramp
  const z = above.map((v, i) => (bored[i] ? below[i] : Math.min(v, below[i])));
  return smooth(
    z.map((v) => [v]),
    2,
    2,
  ).map((v) => v[0]);
}
/** where two centre lines cross: index on each */
export function crossings(A, B) {
  const res = [];
  const cell = 120;
  const grid = new Map();
  B.forEach((p, j) => {
    const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(j);
  });
  A.forEach((p, i) => {
    if (!i) return;
    const [cx, cy] = [Math.floor(p[0] / cell), Math.floor(p[1] / cell)];
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) for (const j of grid.get(`${cx + u},${cy + v}`) || []) if (j && cut(A[i - 1], p, B[j - 1], B[j])) res.push([i, j]);
  });
  return res;
}
function cut(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
/** @returns {Float64Array} metres to add so this line passes over those already built */
export function raiseOver(line, zs, built, ground) {
  const raise = new Float64Array(line.length);
  for (const other of built) {
    for (const [i, j] of crossings(line, other.line)) {
      const [mine, theirs] = [zs[i], other.z[j]];
      const g = ground[i];
      if (mine < g - 5 !== theirs < g - 5 || (mine < g - 5 && Math.abs(mine - theirs) > 7)) continue;
      const need = theirs + CLEAR - mine;
      if (need <= 0 || mine - theirs < -CLEAR) continue;
      for (let k = Math.max(0, i - 8); k <= Math.min(line.length - 1, i + 8); k++) raise[k] = Math.max(raise[k], need);
    }
  }
  return raise;
}
