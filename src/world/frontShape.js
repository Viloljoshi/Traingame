// The shape of a train's front, shared by the outside (faces.js) and the motorman's cab (cab.js): one skin, one set of windscreens.
// Car space: x forward, y to the train's left, z up from the rail top, metres. Face kinds: sie, dome, icf, ac, vande, and wap for the locomotive.
import { Z1 } from './livery.js';

const RISE = 0.52; // height of the roof arc above the side wall
export const TOP = Z1 + RISE;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** starts level at z0 and leans back by k per metre once it is `soft` metres higher */
const lean = (z, z0, k, soft = 0.4) => {
  const h = Math.max(0, z - z0);
  return k * (h < soft ? (h * h) / (2 * soft) : h - soft / 2);
};
/** the brow: rolls over into the roof from z0 up, `deep` metres back at the crown */
const brow = (z, z0, deep) => {
  const u = clamp01((z - z0) / (TOP - z0));
  return deep * (1 - Math.sqrt(1 - u * u));
};

/** corner radius seen from above, how far the skin leans back at height z, and how much the middle bulges forward */
const SHAPE = {
  sie: { r: 0.3, bulge: 0.07, back: (z) => lean(z, 1.9, 0.2) + brow(z, 3.38, 0.42) },
  dome: { r: 0.24, bulge: 0.05, back: (z) => brow(z, 3.02, 0.95) },
  icf: { r: 0.32, bulge: 0.07, back: (z) => lean(z, 1.62, 0.35) + brow(z, 3.48, 0.36) },
  ac: { r: 0.46, bulge: 0.09, back: (z) => lean(z, 1.35, 0.36, 0.6) + brow(z, 3.4, 0.4) },
  wap: { r: 0.2, bulge: 0.12, back: (z) => lean(z, 2.02, 0.46, 0.12) + brow(z, 3.34, 0.5) },
  vande: { r: 1.15, bulge: 0.3, back: (z) => lean(z, 1.15, 1.02, 1.1) + clamp01((1.15 - z) / 0.3) ** 2 * 0.12 + brow(z, 3.5, 0.5) },
};
/** windscreens and other glass: [y0, y1, z0, z1, corner radius, splay]. `main` and `upper` are the train's left pane; the right one is its mirror image. */
export const WINDOWS = {
  sie: { main: [0.23, 1.44, 2.14, 3.24, 0.09, 0.05] },
  dome: { main: [0.72, 1.42, 2.34, 3.06, 0.03], blind: [-0.31, 0.31, 2.08, 2.72, 0.02] },
  icf: { main: [0.25, 1.42, 2.18, 3.04, 0.1, 0.05], upper: [0.23, 1.38, 3.17, 3.45, 0.07, 0.02] },
  ac: { single: [-1.44, 1.44, 1.96, 3.2, 0.3] },
  wap: { main: [0.1, 1.3, 2.26, 3.12, 0.07, 0.06] },
  vande: { single: [-1.12, 1.12, 2.0, 3.2, 0.42] },
};
/** a pane of the given side: 1 the train's left, -1 its right */
export const mirrored = ([y0, y1, ...rest], side) => (side > 0 ? [y0, y1, ...rest] : [-y1, -y0, ...rest]);

/** half-width of the end elevation at height z: body side, then the roof arc */
export function halfAt(z, W, halfW) {
  if (z <= Z1) return halfW(z, W);
  const s = Math.min(1, ((z - Z1) / RISE) ** (1 / 0.72));
  return halfW(Z1, W) * Math.sqrt(Math.max(0, 1 - s * s)) ** 0.62;
}
/** returns x of the outer skin at (y, z) for a car of width W whose foremost plane is at x0; halfW(z, W) is the half-width of the body side */
export function surface(kind, x0, W, halfW) {
  const q = SHAPE[kind] || SHAPE.icf;
  return (y, z) => {
    const hw = halfAt(z, W, halfW),
      r = Math.min(q.r, hw),
      e = Math.max(0, Math.abs(y) - (hw - r)) / (r || 1);
    return x0 - q.back(z) - q.r * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, e) ** 2))) - (y / 1.83) ** 2 * q.bulge;
  };
}
/** outline of a rounded rectangle, or of a window whose sides splay by `splay` towards the bottom */
export function outline(y0, y1, z0, z1, r, splay = 0, n = 5) {
  const pts = [],
    mid = (y0 + y1) / 2,
    out = Math.sign(mid) || 0;
  for (const [cy, cz, a0] of [
    [y1 - r, z1 - r, 0],
    [y0 + r, z1 - r, 1],
    [y0 + r, z0 + r, 2],
    [y1 - r, z0 + r, 3],
  ])
    for (let i = 0; i <= n; i++) {
      const a = ((a0 + i / n) * Math.PI) / 2,
        z = cz + r * Math.sin(a);
      pts.push([cy + r * Math.cos(a) + out * splay * (1 - (z - z0) / (z1 - z0)), z]);
    }
  return pts;
}
