// Cuts painted outlines and openings out of a car's skin. The skin is a list of small flat facets; every corner has design
// coordinates `d` (two or three numbers: where it is on the drawing of the livery) besides its place `p` and normal `n`.
// Cutting along the outline itself keeps every colour edge and window corner sharp at any distance, without a picture.

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const between = (a, b, t) => ({ d: mix(a.d, b.d, t), p: mix(a.p, b.p, t), n: mix(a.n, b.n, t) });
const EPS = 1e-6;

/** half-planes of a convex outline of [u, v] points (either way round): each returns how far inside a design point is */
export function planes(outline) {
  const turn = outline.reduce((s, a, i) => {
    const b = outline[(i + 1) % outline.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
  const sign = turn > 0 ? 1 : -1;
  const out = [];
  const long = new Map();
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const m = Math.hypot(dx, dy);
    if (m < 1e-5) return;
    const f = (d) => (sign * (dx * (d[1] - a[1]) - dy * (d[0] - a[0]))) / m;
    long.set(f, m);
    out.push(f);
  });
  // the long straight edges first: the cuts of the round corners then stay inside the opening instead of running on across the skin
  return out.sort((p, q) => long.get(q) - long.get(p));
}
/** the part of the design where coordinate k lies between lo and hi */
export const range = (k, lo, hi) => [...(lo > -Infinity ? [(d) => d[k] - lo] : []), ...(hi < Infinity ? [(d) => hi - d[k]] : [])];
export const box2 = (u0, u1, v0, v1) => [...range(0, u0, u1), ...range(1, v0, v1)];

/** splits one facet along a line: [inside, outside], either may be null */
export function split(facet, f) {
  const h = facet.map((q) => f(q.d));
  if (h.every((v) => v >= -EPS)) return [facet, null];
  if (h.every((v) => v <= EPS)) return [null, facet];
  const [inside, outside] = [[], []];
  facet.forEach((q, i) => {
    const j = (i + 1) % facet.length;
    if (h[i] >= -EPS) inside.push(q);
    if (h[i] <= EPS) outside.push(q);
    if ((h[i] > EPS && h[j] < -EPS) || (h[i] < -EPS && h[j] > EPS)) {
      const c = between(q, facet[j], h[i] / (h[i] - h[j]));
      inside.push(c);
      outside.push(c);
    }
  });
  return [inside.length > 2 ? inside : null, outside.length > 2 ? outside : null];
}
/** separates the facets inside a convex region from the rest */
export function carve(facets, region) {
  const inside = [];
  const rest = [];
  for (const facet of facets) {
    if (region.some((f) => facet.every((q) => f(q.d) <= EPS))) {
      rest.push(facet);
      continue;
    }
    let left = facet;
    for (const f of region) {
      const [a, b] = split(left, f);
      if (b) rest.push(b);
      left = a;
      if (!left) break;
    }
    if (left) inside.push(left);
  }
  return { inside, rest };
}
/** gives every facet to the first region that holds it: regions are [planes, value]; what is left over gets `last` */
export function divide(facets, regions, last) {
  const out = [];
  let rest = facets;
  for (const [region, value] of regions) {
    const cut = carve(rest, region);
    if (cut.inside.length) out.push([value, cut.inside]);
    rest = cut.rest;
  }
  out.push([last, rest]);
  return out;
}
/** facets between rows of grid corners; rows run upwards, corners within a row anticlockwise seen from outside */
export function facets(rows) {
  const out = [];
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) out.push([rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]]);
  return out;
}
/** area of a facet on the drawing */
export const area = (facet) => Math.abs(facet.reduce((s, a, i) => s + a.d[0] * facet[(i + 1) % facet.length].d[1] - facet[(i + 1) % facet.length].d[0] * a.d[1], 0)) / 2;
