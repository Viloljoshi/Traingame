// What carries a station in the open: columns on the road, cross-heads under the girder with arms out to the platforms, and beams under the hall.
// The viaduct leaves out its own piers inside such a station; the places are those of piers.json, so the columns keep off the carriageways.
import { BOX, STANDS, TOP, beamsOf } from '../plan.js';

const HEAD = -2.42; // top of the cross-head, just below the deepest girder
const CONCRETE = '#b9b5ab';
const SHADE = '#a09c93';
const ROUGH = { lit: 0.35, rough: 0.8, grime: 0.55 };

/** ground at a place in station space, as a height above the rail there */
export const groundAt = (p, d, o) => {
  const q = p.frame.at(d, o);
  return p.ground(q.x, q.y) - q.z;
};
/** @param {import('../kit.js').Kits} k, @param {object} p plan */
export function* structure(k, p) {
  if (p.low && p.high < STANDS) return yield* footing(k, p);
  for (const [i, leg] of p.legs.entries()) {
    const inHall = !p.low && Math.abs(leg.d) < p.C + 1;
    const pair = leg.left || leg.right;
    const at = pair ? [...new Set([leg.left, leg.right])] : [0];
    head(k.main, p, leg.d, at, inHall ? HEAD - 1.05 : HEAD - 1.9);
    if (inHall) hallBeam(k.main, p, leg.d, at);
    for (const o of at) column(k.main, p, leg.d, o, pair ? 0.95 : p.high > 18 ? 1.3 : 1.1, HEAD - 0.6);
    if (i % 2) yield;
  }
}
function column(m, p, d, o, r, top) {
  const g = groundAt(p, d, o);
  m.look(ROUGH).tube(d, o, g - 1, r, top - g + 1, CONCRETE, 16);
  m.box(d, o, g - 0.3, 3.2, r * 2 + 0.5, 0.65, '#807d75', 't');
  m.look({ lit: 0.5, rough: 0.6, grime: 0.35 });
  for (const [h, t, hex] of [[0.35, 1.2, '#d0a51c'], [0.62, 0.24, '#1f1f1d'], [1.1, 0.24, '#1f1f1d']]) m.tube(d, o, g + h, r + (t > 1 ? 0.015 : 0.03), t, hex, 16); // prettier-ignore
}
/** a plate across the line: outline of [o, h] points, thick metres along */
function plate(m, d, thick, P, top, hex) {
  const f = thick / 2;
  for (let i = 0; i + 1 < P.length; i++) {
    const [[a, h], [b, g]] = [P[i], P[i + 1]];
    if (b - a < 1e-3) continue;
    m.quad([d + f, a, h], [d + f, b, g], [d + f, b, top(b, -1)], [d + f, a, top(a, 1)], hex);
    m.quad([d - f, b, g], [d - f, a, h], [d - f, a, top(a, 1)], [d - f, b, top(b, -1)], hex);
    m.quad([d - f, a, h], [d - f, b, g], [d + f, b, g], [d + f, a, h], SHADE);
  }
}
/** cross-head: deep over the column, thinner towards its ends, with pedestals up to the platform boxes */
function head(m, p, d, at, low) {
  const [a, b] = [Math.min(...at) - 1.3, Math.max(...at) + 1.3];
  const side = p.back - 0.7;
  const [from, to] = [Math.min(-side, a), Math.max(side, b)]; // out to columns that stand beside the station
  const tip = Math.max(low, HEAD - 0.75);
  const P = [[from, tip], [Math.max(from + 0.1, a), low], [Math.min(to - 0.1, b), low], [to, tip]]; // prettier-ignore
  m.look(ROUGH);
  plate(m, d, 1.9, P, () => HEAD, CONCRETE);
  m.slab(d - 0.95, d + 0.95, from, to, HEAD, 1, CONCRETE, 9);
  for (const s of [-1, 1]) {
    m.wall(d - 0.95, d + 0.95, s < 0 ? from : to, tip, HEAD, s, CONCRETE, 9);
    m.box(d, s * 5.6, HEAD, 1.5, 0.9, BOX - HEAD, CONCRETE, '');
    m.box(d, s * (side - 0.8), HEAD, 1.5, 0.9, BOX - HEAD, CONCRETE, '');
    m.box(d, s * 2.2, HEAD, 1.0, 0.8, 0.28, '#4a4a48', 't');
  }
}
/** beam under the floor of the hall */
function hallBeam(m, p, d, at) {
  const top = p.hall - 0.4;
  const end = p.back - 0.4;
  const low = p.hall - beamsOf(p);
  // out to the columns that stand beside the hall, else thinner towards its sides
  const [a, b] = [Math.min(...at) - 1.4, Math.max(...at) + 1.4];
  const [from, to] = [Math.min(-end, a), Math.max(end, b)];
  const P = [[from, top - 0.45], [Math.max(from + 0.1, a), low], [Math.min(to - 0.1, b), low], [to, top - 0.45]]; // prettier-ignore
  m.look(ROUGH);
  plate(m, d, 1.6, P, () => top, CONCRETE);
  for (const [i, o] of [[from, -end], [end, to]]) if (o - i > 0.1) m.slab(d - 0.8, d + 0.8, i, o, top, 1, CONCRETE, 9); // prettier-ignore
  for (const s of [-1, 1]) m.wall(d - 0.8, d + 0.8, s < 0 ? from : to, top - 0.45, top, s, CONCRETE, 9);
}
/** a station near the ground: its platforms stand on short pillars, or on a plinth where the ground comes close */
function* footing(k, p) {
  const m = k.main;
  const n = Math.round((2 * p.L) / 9);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [-p.L + (i * 2 * p.L) / n, -p.L + ((i + 1) * 2 * p.L) / n];
      const mid = (a + b) / 2;
      const g = groundAt(p, mid, s * (p.back - 0.5));
      m.look(ROUGH);
      if (g > BOX - 1.6) {
        if (g < TOP) m.wall(a, b, s * (p.back - 0.02), Math.min(g, BOX) - 0.6, BOX + 0.02, s, '#8d8a82', 5);
        continue;
      }
      for (const o of [p.back - 1.1, 5.5]) m.box(mid, s * o, g - 0.8, 0.7, 0.7, BOX - g + 0.8, CONCRETE, '');
      m.bar([mid, s * 5, BOX - 0.35], [mid, s * (p.back - 0.4), BOX - 0.35], 0.7, CONCRETE, 0.6);
    }
    yield;
  }
}
