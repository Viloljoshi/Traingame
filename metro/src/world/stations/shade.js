// Lamp light worked out while building, for each corner of each shape: brighter below a line of lamps, softer on ceilings and in corners.
import { BOX, CEIL, TOP } from './plan.js';

/** light of endless lines of lamps at [o, h], for a point and the way its surface faces */
const lines = (lamps, strength, d, o, h, no, nh) => {
  let e = 0;
  for (const [lo, lh] of lamps) {
    const [x, z] = [lo - o, lh - h];
    const r = Math.max(0.5, Math.hypot(x, z));
    e += (strength * Math.max(0, (no * x + nh * z) / r + 0.12) * Math.max(0.2, z / r)) / (r ** 0.8 + 0.4);
  }
  return e;
};
/** @param {object} p the plan of a hall, @param {number[]} at distances of the lamp lines from the middle, @param {(d: number, o: number) => number} ceiling */
export function hallShade(p, at, ceiling) {
  const lamps = at.flatMap((o) => [
    [o, TOP + 3.5],
    [-o, TOP + 3.5],
  ]);
  return (d, o, h, nd, no, nh) => {
    const out = Math.abs(o) > p.edge + 0.02;
    if (out) {
      // the trackway: a line of light at the top of the far wall washes down over the pictures, the bed stays dim
      const wash = Math.abs(o) > 9.8 ? 0.62 + 0.55 * Math.max(0, Math.min(1, (h - 0.4) / 3.6)) : 0.42;
      return wash * (h < 0.3 ? 0.45 + 0.4 * Math.max(0, h + 0.9) : 1) * (nh < -0.5 ? 0.55 : 1);
    }
    const y = h - TOP;
    if (nh < -0.5) return 0.72 + 0.1 * Math.cos(o * 1.3) - (y < 2 ? 0.45 : 0); // lit by what the floor sends back
    const corner = nh > 0.5 ? 1 : 0.72 + 0.28 * Math.min(1, Math.max(0, y) / 0.8);
    const side = Math.abs(nd) > 0.5 ? 0.12 : 0;
    return Math.min(1.5, (0.28 + side + lines(lamps, 1.25, d, o, Math.min(h, ceiling(d, o) - 0.25), no, nh)) * corner);
  };
}
/** platforms in the open: one line of lamps over each side */
export function platformShade(p) {
  const lamps = [1, -1].map((s) => [s * (p.edge + 2.6), TOP + 3.3]);
  return (d, o, h, nd, no, nh) =>
    Math.min(1.4, 0.14 + (Math.abs(nd) > 0.5 ? 0.22 : 0) + (nh < -0.5 ? 0.32 : 0) + lines(lamps, 1.7, d, o, h, no, nh) * (Math.abs(d) > p.L + 1 ? 0.2 : 1));
}
/** the glazed hall below the platforms */
export const concourseShade = (p) => (d, o, h, nd, no, nh) => (nh < -0.5 ? 0.8 : nh > 0.5 ? 1.05 : 0.7 + 0.3 * Math.min(1, (h - p.hall) / 2));

const unit = (x) => Math.max(0, Math.min(1, x));
/** how much of the sky is seen from a place on or about the platforms */
export const platformSky = (p) => (d, o, h, nd, no, nh) => {
  const [a, y] = [Math.abs(o), h - TOP];
  const end = 0.35 * unit((Math.abs(d) - p.L + 7) / 8);
  if (nh > 0.5 && y > 3) return 1; // the roof from above
  if (y < -0.05) return a > p.back - 0.01 ? 0.8 : 0.12 + 0.36 * unit(1 + y / 2); // down the stair wells
  if (nh < -0.5) return 0.62 + end;
  const wall = 0.55 + 0.45 * unit((p.back - a) / 1.3);
  if (nh > 0.5) return (0.56 + end) * wall;
  return (0.6 + end) * (0.62 + 0.38 * unit(y / 0.9));
};
/** the same for the hall below, which has light from its sides only */
export const concourseSky = (p) => (d, o, h, nd, no, nh) => {
  const side = Math.min(p.back - Math.abs(o), p.C - Math.abs(d));
  if (side < 0.2) return 0.8;
  if (h < p.hall - 0.2) return 0.4;
  const deep = 0.3 + 0.4 * Math.exp(-side / 3.5);
  return h > CEIL + 0.1 ? 0.3 : nh > 0.5 || nh < -0.5 ? deep : deep * (0.7 + 0.3 * unit((h - p.hall) / 0.9));
};
/** lamps outside: they wash up the cladding from its foot, and hang below the station over the road */
export const streetShade = (p) => (d, o, h, nd, no, nh) => {
  if (Math.abs(o) > p.back - 0.2 && h > BOX - 0.1 && Math.abs(o) < p.back + 0.9) return 0.55 + 2.2 * Math.exp(-(h - BOX) / 1.1);
  if (Math.abs(o) > p.back + 0.5) return 1;
  const under = p.low ? BOX : p.hall;
  return 0.35 + 1.5 * Math.exp(-Math.max(0, under - h) / 3) * (nh < -0.5 ? 0.7 : 1);
};
/** ways to the street and to other lines: covered, with glass on both sides */
export const walkSky = (d, o, h, nd, no, nh) => (nh < -0.5 ? 0.45 : 0.75);
/** and for what stands under the station: columns, beams and the undersides */
export const streetSky = (p) => (d, o, h, nd, no, nh) => {
  const [a, along] = [Math.abs(o), Math.abs(d)];
  if (a > p.back + 0.6 || along > p.L + 1 || h > BOX) return nh < -0.5 ? 0.6 : 1;
  const out = unit((a - p.back + 5) / 6);
  return Math.min(1, 0.42 + 0.4 * out) * (nh < -0.5 ? 0.75 : 1);
};
