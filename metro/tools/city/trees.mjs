// Trees along the streets, in compounds, parks and on the hills.
import { hash } from './filler.mjs';

const HOP = 11;
const ROWS = [3, 3, 3, 5, 0, 0, 5, 4, 1]; // one kind of tree along a street: rain tree, copperpod, neem, ashoka, coconut
const ROW = 13; // metres between the trees of a street
/** @returns {number[][]} [x, y, height, 1 for a palm] */
export function trees([ix, iy], { taken, ground, away, green, solid, wet, density }) {
  const res = [];
  for (let x = ix * 1000 + 5; x < (ix + 1) * 1000; x += HOP)
    for (let y = iy * 1000 + 5; y < (iy + 1) * 1000; y += HOP) {
      const [r, r2, r3] = [hash(x, y), hash(x, y, 3), hash(x, y, 5)];
      const [px, py] = [x + (r - 0.5) * 9, y + (r2 - 0.5) * 9];
      if (away(px, py) > 400 || wet(px, py)) continue;
      const g = green(px, py);
      const hill = Math.hypot(ground(px + 20, py) - ground(px - 20, py), ground(px, py + 20) - ground(px, py - 20)) / 40;
      const share = g ? 0.5 : density(px, py) > 0.4 ? 0.5 : 0.26 + Math.min(0.42, hill * 1.9);
      if (r2 > share || ground(px, py) < 0.6) continue;
      if (g && [0, 2, -2].some((d) => solid(px + d, py) || solid(px, py + d))) continue;
      if (!g && [0, 2, -2].some((d) => taken.get(px + d, py) || taken.get(px, py + d))) continue;
      res.push([px, py, 4.5 + r3 * 7.5, hash(x, y, 11) < 0.15 ? 1 : 0]);
    }
  return res;
}
/** the rows of trees on both sides of a street; not every street has them, and a row has gaps. @returns {number[][]} as above */
export function avenue(line, w, { free, wet, ground, density }) {
  const res = [];
  let walked = 0;
  const own = hash(line[0][0], line[0][1], 21);
  const kind = ROWS[Math.floor(hash(line[0][1], line[0][0], 22) * ROWS.length)];
  const share = w > 9 ? 0.72 : own < 0.55 ? 0.6 : 0.16;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = ROW - (walked % ROW); s < L; s += ROW) {
      const [ux, uy] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (const side of [1, -1]) {
        const r = hash(a[0] * 3 + s * 7, a[1] * 3 + side, 23);
        if (r > share) continue;
        const o = side * (w / 2 + 1.7);
        const [x, y] = [a[0] + ux * s - uy * o, a[1] + uy * s + ux * o];
        if (!free(x, y) || !free(x - uy * side * 1.4, y + ux * side * 1.4) || wet(x, y) || density(x, y) < 0.12) continue;
        res.push([x, y, 5 + (r / share) * 6.5, kind]);
      }
    }
    walked += L;
  }
  return res;
}
