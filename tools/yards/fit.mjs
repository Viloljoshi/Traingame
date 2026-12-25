// Fits the mapped sidings to the railway as the game runs it: takes away what is a running line, keeps the rest clear of trains, finds the heights.
import { even, ease } from './chains.mjs';

export const STEP = 10; // metres between points of a track
export const RAILS = 3.9; // least distance between the centres of a siding and a running line: its rails are then 3 m clear
export const ROOM = 5.15; // the same where a train is left standing
const REACH = 150; // sidings further than this from every line are left to the plain scenery
const SAME = 2.2; // closer than this it is the running line itself
const LEAD = 170; // the longest set of points, metres
const SHORT = 45; // tracks shorter than this are not worth laying

/** nearest running track: {d, z, x, y (its nearest point), tx, ty} or null */
export function nearest(index, x, y, r = 30) {
  let best = null;
  index.near(x, y, r, (d, z, q) => {
    if (best && d >= best.d) return;
    const [ux, uy] = [q.bx - q.ax, q.by - q.ay];
    const l = Math.hypot(ux, uy) || 1;
    const t = Math.max(0, Math.min(1, ((x - q.ax) * ux + (y - q.ay) * uy) / (l * l)));
    best = { d, z, x: q.ax + ux * t, y: q.ay + uy * t, tx: ux / l, ty: uy / l, line: q.line, flag: q.flag };
  });
  return best;
}
/** cuts a track into the parts for which `keep` says yes; each part remembers what lies beyond its ends */
function parts(P, keep) {
  const out = [];
  let run = null;
  P.forEach((q, i) => {
    const why = keep(q, i);
    if (why === true) {
      if (!run) out.push((run = { P: [], from: i ? run0(P, i, keep) : 'end', to: 'end' }));
      run.P.push(q);
    } else if (run) {
      run.to = why;
      run = null;
    }
  });
  return out;
}
const run0 = (P, i, keep) => keep(P[i - 1], i - 1);
/** leads the end of a siding onto the running line it comes close to */
function lead(index, P) {
  const end = P.at(-1);
  const n = nearest(index, end[0], end[1], 6);
  if (!n) return P;
  const back = P[Math.max(0, P.length - 4)];
  const way = Math.sign((end[0] - back[0]) * n.tx + (end[1] - back[1]) * n.ty) || 1;
  const [ox, oy] = [end[0] - n.x, end[1] - n.y];
  const out = [];
  for (let k = 1; k <= 4; k++) {
    const g = nearest(index, n.x + n.tx * way * k * STEP, n.y + n.ty * way * k * STEP, 4);
    if (!g) break;
    const w = 1 - k / 4;
    out.push([g.x + ox * w * w, g.y + oy * w * w]);
  }
  return [...P, ...out];
}
/** moves the body of a track away from running lines that are too near; null where that cannot be done */
function clear(index, P, from, to) {
  const D = P.map((q) => nearest(index, q[0], q[1], 12));
  let [a, b] = [0, P.length - 1];
  const lim = LEAD / STEP;
  if (from === 'join') while (a < lim && a < b && (D[a]?.d ?? 99) < ROOM) a++;
  if (to === 'join') while (P.length - 1 - b < lim && b > a && (D[b]?.d ?? 99) < ROOM) b--;
  const need = P.map((q, i) => {
    const n = D[i];
    if (i < a || i > b || !n || n.d >= ROOM) return [0, 0];
    const k = (ROOM - n.d) / (n.d || 1);
    return [(q[0] - n.x) * k, (q[1] - n.y) * k];
  });
  const wide = need.map((_, i) => need.slice(Math.max(0, i - 2), i + 3).reduce((m, v) => (Math.hypot(...v) > Math.hypot(...m) ? v : m), [0, 0]));
  const soft = ease(wide, 2);
  const Q = P.map((q, i) => {
    const f = Math.min(1, Math.max(0, i - (from === 'join' ? a - 3 : -9)) / 4, Math.max(0, (to === 'join' ? b + 3 : 1e9) - i) / 4);
    return [q[0] + soft[i][0] * f, q[1] + soft[i][1] * f];
  });
  return { P: Q, a, b };
}
/**
 * One mapped track to none, one or more tracks laid in the game.
 * @returns {{P: number[][], from: string, to: string, a: number, b: number}[]} `a` to `b` are the points clear of any set of points
 */
export function fit({ index, platform }, chain, reach = REACH) {
  const P = ease(even(chain.P, STEP), 1);
  const near = P.map(([x, y]) => nearest(index, x, y, reach));
  const cut = parts(P, ([x, y], i) => {
    const n = near[i];
    if (!n || n.flag === 2) return 'cut';
    if (n.d < (chain.kind === 'line' ? 3 : SAME)) return 'join';
    return platform(x, y) < 1.4 ? 'cut' : true;
  });
  return cut.flatMap((c) => {
    if ((c.P.length - 1) * STEP < SHORT) return [];
    let Q = c.P;
    if (c.to === 'join') Q = lead(index, Q);
    if (c.from === 'join') Q = lead(index, [...Q].reverse()).reverse();
    const m = clear(index, Q, c.from, c.to);
    return sound(index, { ...m, from: c.from, to: c.to });
  });
}
/** keeps the stretches whose rails really are clear of the running lines */
function sound(index, t) {
  const bad = (q, i) => i >= t.a && i <= t.b && (nearest(index, q[0], q[1], 6)?.d ?? 9) < RAILS;
  const out = [];
  let i = 0;
  while (i < t.P.length) {
    while (i < t.P.length && bad(t.P[i], i)) i++;
    let j = i;
    while (j < t.P.length && !bad(t.P[j], j)) j++;
    if ((j - i - 1) * STEP >= SHORT)
      out.push({ P: t.P.slice(i, j), from: i ? 'cut' : t.from, to: j < t.P.length ? 'cut' : t.to, a: Math.max(0, t.a - i), b: Math.min(j - i - 1, t.b - i) });
    i = j + 1;
  }
  return out.filter((q) => q.b - q.a > 1);
}
/** rail heights: level with the lines beside it, eased, and exactly theirs at the points */
export function heights(index, t) {
  const Z = t.P.map(([x, y]) => {
    let [w, z] = [0, 0];
    index.near(x, y, 170, (d, h, { flag }) => {
      if (flag === 2) return;
      const k = 1 / (d ** 3 + 60);
      w += k;
      z += k * h;
    });
    return w ? z / w : null;
  });
  if (Z.includes(null)) return null;
  const soft = ease(Z, 5);
  const pin = (i) => nearest(index, t.P[i][0], t.P[i][1], 3)?.z;
  const ends = [t.from === 'join' ? pin(0) : null, t.to === 'join' ? pin(t.P.length - 1) : null];
  const n = t.P.length - 1;
  return soft.map((z, i) => {
    const [f, g] = [Math.max(0, 1 - i / 10), Math.max(0, 1 - (n - i) / 10)];
    const e = (k) => k * k * (3 - 2 * k);
    let h = z;
    if (ends[0] != null) h += (ends[0] - soft[0]) * e(f);
    if (ends[1] != null) h += (ends[1] - soft[n]) * e(g);
    return h;
  });
}
/** a siding measured on a satellite picture, as points on the map */
export function fromPicture(line, s0, P) {
  const O = [];
  for (let u = P[0][0]; u <= P.at(-1)[0]; u += STEP) {
    const i = Math.max(
      1,
      P.findIndex((q) => q[0] >= u),
    );
    const [a, b] = [P[i - 1], P[i]];
    const f = (u - a[0]) / (b[0] - a[0]);
    O.push([u, a[1] + (b[1] - a[1]) * f * f * (3 - 2 * f)]);
  }
  return O.map(([u, o]) => {
    const p = line.at(s0 + u * line.dir, {});
    return [p.x + p.ty * o * line.dir, p.y - p.tx * o * line.dir];
  });
}
