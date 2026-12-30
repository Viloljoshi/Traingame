// Where two roads cross at the same height without a joint in the map, for instance because a flyover has to come down before a station: a joint is added, so that they
// get a junction with signals and the traffic of one waits for the other.
import { Hash } from './hash.mjs';

const LEVEL = 2.6; // metres between the two surfaces, and above the ground, up to which roads meet instead of passing over one another
const REACH = 30; // metres, more than the longest piece of a road
const END = 0.02; // share of a piece within which a crossing counts as its end

/** @returns {{t: number, u: number, p: number[]}|null} shares along a-b and c-d and the place */
function crossing(a, b, c, d) {
  const [ax, ay, cx, cy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const D = ax * cy - ay * cx;
  if (Math.abs(D) < 1e-6) return null;
  const t = ((c[0] - a[0]) * cy - (c[1] - a[1]) * cx) / D;
  const u = ((c[0] - a[0]) * ay - (c[1] - a[1]) * ax) / D;
  return t > END && t < 1 - END && u > END && u < 1 - END ? { t, u, p: [a[0] + ax * t, a[1] + ay * t] } : null;
}
const mix = (list, i, t) => list[i] + (list[i + 1] - list[i]) * t;

/**
 * @param {{P: number[][], w: number[], h: number[], z: number[], rank: number}[]} list roads after lift(); every list with a value for each point grows along
 *   and `joints` gets the places of the new points
 * @returns {number} joints added
 */
export function meet(list) {
  const all = new Hash(REACH);
  list.forEach((c, k) => c.P.slice(1).forEach((p, i) => all.add((p[0] + c.P[i][0]) / 2, (p[1] + c.P[i][1]) / 2, { k, i })));
  const adds = list.map(() => []);
  let n = 0;
  list.forEach((c, k) => {
    for (let i = 0; i + 1 < c.P.length; i++) {
      const [a, b] = [c.P[i], c.P[i + 1]];
      all.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, REACH, (q) => {
        if (q.k <= k) return;
        const o = list[q.k];
        const x = crossing(a, b, o.P[q.i], o.P[q.i + 1]);
        if (!x) return;
        const [z, y] = [mix(c.z, i, x.t), mix(o.z, q.i, x.u)];
        if (Math.abs(z - y) > LEVEL || mix(c.h, i, x.t) > LEVEL || mix(o.h, q.i, x.u) > LEVEL) return;
        n++;
        adds[k].push({ i, t: x.t, p: x.p, z: (z + y) / 2 });
        adds[q.k].push({ i: q.i, t: x.u, p: x.p, z: (z + y) / 2 });
      });
    }
  });
  list.forEach((c, k) => grow(c, adds[k]));
  return n;
}
/** puts points into a road, from its end to its start so that the places stay right */
function grow(c, adds) {
  for (const { i, t, p, z } of adds.sort((a, b) => b.i - a.i || b.t - a.t)) {
    const size = c.P.length;
    for (const [name, v] of Object.entries(c)) {
      if (!Array.isArray(v) || v.length !== size || name === 'P') continue;
      v.splice(i + 1, 0, typeof v[i] === 'number' && name === 'w' ? mix(v, i, t) : v[i]);
    }
    c.P.splice(i + 1, 0, [...p]);
    (c.joints ??= new Set()).add(c.P[i + 1]);
    c.z[i + 1] = z;
    c.h[i + 1] = 0;
  }
}
