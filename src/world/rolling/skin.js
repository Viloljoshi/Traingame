// The painted skin of a car as facets on a drawing: the nose of a cab, wrapped round both corners and over the brow, and the
// long body side. The liveries are cut out of these facets (see carve.js), then handed to a Shape.
import { TOP, halfAt, surface } from '../frontShape.js';
import { Z0, Z1 } from '../livery.js';
import { facets } from './carve.js';
import { KIND, pen, vec } from './shape.js';

/** half-width of the body at height z: straight sides, turned under below the floor, drawn in towards the roof */
export const halfW = (z, W) => W / 2 - (z < 1.3 ? (1.3 - z) * 0.16 : z > 2.3 ? (z - 2.3) ** 2 * 0.085 : 0);

/** how far behind the foremost point the separate nose ends and the plain body begins */
export const CUT = 1.42;
export const cutFor = (kind) => (kind === 'vande' ? 3.1 : CUT);

const NOSE_Z = {
  2: [0.72, 0.86, 1.05, 1.28, 1.46, 1.62, 1.8, 2.0, 2.2, 2.45, 2.7, 2.95, 3.12, 3.28, Z1, 3.5, 3.57, 3.64, 3.7, 3.76, 3.81, 3.85, 3.885, 3.912, 3.93, TOP - 0.0015],
  1: [0.72, 1.28, 1.7, 2.1, 2.7, 3.2, Z1, 3.58, 3.72, 3.82, 3.9, TOP - 0.0015],
  0: [0.72, 2.0, Z1, 3.75, TOP - 0.0015],
};
const EASE = 0.7;
/**
 * Long noses curve back further than the joint with the body at the crown: their last stretch is drawn together so that the skin
 * ends at the joint and does not fold back on itself inside the roof.
 */
function joined(X, x0, cut, W) {
  const deepest = x0 - X(halfAt(TOP - 0.0015, W, halfW), TOP - 0.0015);
  if (deepest <= cut) return X;
  const from = cut - EASE;
  const k = EASE / (deepest - from);
  return (y, z) => {
    const x = X(y, z);
    const over = x0 - x - from;
    return over > 0 ? x0 - from - over * k : x;
  };
}
/** the strip along the ridge, from the topmost row on the right over to the same row on the left */
function crown(row) {
  const n = row.length - 1;
  const flat = row.map((c) => ({ ...c, n: [0, 0, 1] }));
  return Array.from({ length: Math.floor(n / 2) }, (_, i) => [flat[i], flat[i + 1], flat[n - i - 1], flat[n - i]]).map((f) => (f[1] === f[2] ? [f[0], f[1], f[3]] : f));
}
const NOSE_U = { 2: [4, 30], 1: [1, 14], 0: [1, 4] };

/**
 * The nose of a cab. Design coordinates: [across, height, depth]. `across` is y on the front and round the corner, and goes on
 * growing with the distance back along the side; `depth` is metres behind the foremost plane. A fourth number is the place on the
 * unrolled skin, which the weathering goes by.
 * @returns {{cells: object[][], X: Function, at: Function, back: number}} facets, skin as x(y, z), and place and normal at (y, z)
 */
export function nose(kind, x0, W, fine) {
  const X = joined(surface(kind, x0, W, halfW), x0, cutFor(kind), W);
  const back = x0 - cutFor(kind);
  const point = (u, z) => {
    const hw = halfAt(z, W, halfW);
    const k = Math.min(1, Math.abs(u));
    const y = Math.sign(u) * hw * Math.sin((k * Math.PI) / 2);
    if (Math.abs(u) <= 1) return [X(y, z), y, z];
    const x1 = X(hw, z);
    return [x1 + (back - x1) * (Math.abs(u) - 1), y, z];
  };
  const normal = (u, z) => {
    const e = 0.004;
    const zz = Math.min(z, TOP - 0.004);
    const a = vec.sub(point(u + e, zz), point(u - e, zz));
    const b = vec.sub(point(u, zz + 0.003), point(u, zz - 0.003));
    return vec.unit(vec.cross(a, b));
  };
  const [side, front] = NOSE_U[fine];
  const us = [];
  for (let i = -side; i < 0; i++) us.push(-1 + i / side);
  for (let i = 0; i <= front; i++) us.push((i / front) * 2 - 1);
  for (let i = 1; i <= side; i++) us.push(1 + i / side);
  const rows = NOSE_Z[fine].map((z) =>
    us.map((u) => {
      const p = point(u, z);
      const past = Math.abs(u) > 1 ? X(Math.abs(p[1]), z) - p[0] : 0;
      const joint = u > 0 ? back : ROUND - back;
      const edge = across(Math.sign(u) * (W / 2), W);
      const along = Math.abs(u) > 1 ? edge + (joint - edge) * (Math.abs(u) - 1) : across((p[1] * W) / 2 / halfAt(z, W, halfW), W);
      return { d: [p[1] + Math.sign(u) * past, z, x0 - p[0], along], p, n: normal(u, z) };
    }),
  );
  const at = (y, z) => {
    const hw = halfAt(z, W, halfW);
    const u = (Math.asin(Math.max(-1, Math.min(1, y / hw))) * 2) / Math.PI;
    return { p: [X(y, z), y, z], n: normal(Math.max(-0.999, Math.min(0.999, u)), z) };
  };
  return { cells: [...facets(rows), ...crown(rows.at(-1))], X, at, back, x0 };
}

const WALL_Z = { 2: [Z0, 1.3, 2.3, 2.7, 3.05, Z1], 1: [Z0, 1.3, 2.4, 3.0, Z1], 0: [Z0, 2.4, Z1] };

/** the skin unrolled, in metres: forward along the left side, across the front from left to right, and back along the right side */
const FRONT = 10.4;
const across = (y, W) => FRONT + W / 2 - y;
const ROUND = 2 * FRONT + 3.66;

/** the left body side between xa and xb as facets; design coordinates [x, z]; `inset` metres inside the outer skin */
export function wall(W, xa, xb, stops, fine, inset = 0) {
  const xs = [xb, ...stops.filter((x) => x > xa + 0.05 && x < xb - 0.05).sort((a, b) => b - a), xa];
  const rows = WALL_Z[fine].map((z) => {
    const slope = (halfW(z + 0.01, W) - halfW(z - 0.01, W)) / 0.02;
    const n = vec.unit([0, 1, -slope]);
    return xs.map((x) => ({ d: [x, z], p: [x, halfW(z, W) - inset, z], n }));
  });
  return facets(rows);
}
const GROW = 0.00015;
/** a facet with every edge moved out by a fraction of a millimetre: neighbours overlap a hair, so no light comes through between them */
function grown(f) {
  const n = f.length;
  const out = f.map((c, i) => vec.unit(vec.cross(vec.sub(f[(i + 1) % n].p, c.p), c.n)));
  return f.map((c, i) => {
    const [a, b] = [out[(i - 1 + n) % n], out[i]];
    const k = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return vec.add(c.p, vec.add(a, b), GROW / Math.max(0.35, k));
  });
}
/** paints facets with one surface */
export function paint(S, q, list, shift = 0) {
  S.use(q);
  const right = S.t?.sy < 0;
  for (const f of list) {
    const pts = grown(f);
    S.smooth(
      shift ? pts.map((p, i) => vec.add(p, f[i].n, shift)) : pts,
      f.map((c) => c.n),
      f.map((c) => c.d[3] ?? (right ? ROUND - c.p[0] : c.p[0])),
    );
  }
}
const DARK = pen('#050505', 1, 0, KIND.plain, 0);
/** a dark sheet close behind the paint: a hair of a gap between two parts then shows black and not the lit room inside */
export const lightStop = (S, list) => paint(S, DARK, list, -0.034);
/** the same facets seen from the other side, for linings */
export function lining(S, q, list) {
  S.use(q);
  for (const f of list) S.smooth(grown(f).reverse(), f.map((c) => [-c.n[0], -c.n[1], -c.n[2]]).reverse());
}
/** the same outline with a corner more wherever the side bends, so that a frame follows it instead of cutting under it */
export const bent = (outline) =>
  outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const cuts = WALL_Z[2].map((z) => (z - a[1]) / (b[1] - a[1])).filter((k) => k > 0.02 && k < 0.98);
    return [a, ...cuts.sort((p, q) => p - q).map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])];
  });
/** ribbon joining two outlines of equal length: the thickness of an opening, or a flat frame; `out` true if it faces the middle */
export function rim(S, a, b) {
  const n = a.length;
  const cross = a.map((p, i) => vec.unit(vec.cross(vec.sub(a[(i + 1) % n], p), vec.sub(b[i], p))));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (Math.hypot(...vec.sub(a[i], a[j])) < 1e-4) continue;
    const soft = (u, w) => (u[0] * w[0] + u[1] * w[1] + u[2] * w[2] > 0.6 ? vec.unit(vec.add(u, w)) : null);
    const na = soft(cross[(i - 1 + n) % n], cross[i]) || cross[i];
    const nb = soft(cross[i], cross[j]) || cross[i];
    S.smooth([a[i], a[j], b[j], b[i]], [na, nb, nb, na]);
  }
}
/**
 * A raised frame round an opening: rubber or aluminium of width w standing h proud of the skin, with rolled edges.
 * pts are {p, n} anticlockwise seen from outside.
 */
export function gasket(S, pts, w, h, steps = 4) {
  const n = pts.length;
  const out = pts.map((q, i) => {
    const t = vec.unit(vec.sub(pts[(i + 1) % n].p, pts[(i - 1 + n) % n].p));
    return vec.unit(vec.cross(t, q.n));
  });
  const rings = [];
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    rings.push(
      pts.map((q, i) => ({
        p: vec.add(vec.add(q.p, out[i], (c * w) / 2), q.n, s * h - 0.004),
        n: vec.unit(vec.add([out[i][0] * c * 0.7, out[i][1] * c * 0.7, out[i][2] * c * 0.7], q.n, s + 0.15)),
      })),
    );
  }
  for (let k = 0; k < steps; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const f = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      S.smooth(
        f.map((q) => q.p),
        f.map((q) => q.n),
      );
    }
}
