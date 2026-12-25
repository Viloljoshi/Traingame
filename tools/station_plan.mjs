// Geometry behind tools/build_station_looks.mjs: where platforms, tracks and paths lie, and where stairs and pillars find room.
import { PH, STEP } from '../src/world/platformShape.js';

export const round = (v, k = 100) => Math.round(v * k) / k;
export const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** a path of points that can be walked by the metre */
export class Walk {
  constructor(P) {
    this.P = P.filter((p, i) => !i || dist(p, P[i - 1]) > 0.5);
    this.S = [0];
    for (let i = 1; i < this.P.length; i++) this.S.push(this.S[i - 1] + dist(this.P[i], this.P[i - 1]));
    this.len = this.S.at(-1);
  }
  at(s) {
    const { P, S } = this;
    let i = 0;
    while (i < S.length - 2 && S[i + 1] < s) i++;
    const L = S[i + 1] - S[i] || 1;
    const [tx, ty] = [(P[i + 1][0] - P[i][0]) / L, (P[i + 1][1] - P[i][1]) / L];
    return { x: P[i][0] + tx * (s - S[i]), y: P[i][1] + ty * (s - S[i]), tx, ty };
  }
  /** nearest place on the path: how far along and how far off */
  project(x, y) {
    let best = { d: Infinity, s: 0 };
    for (let i = 0; i + 1 < this.P.length; i++) {
      const [a, b] = [this.P[i], this.P[i + 1]];
      const L = this.S[i + 1] - this.S[i] || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (L * L)));
      const d = Math.hypot(lerp(a[0], b[0], t) - x, lerp(a[1], b[1], t) - y);
      if (d < best.d) best = { d, s: this.S[i] + t * L };
    }
    return best;
  }
}

/** a platform as seen by the plan: `d` along it, `o` across it from its first edge */
export class Deck {
  constructor(rows, { nums = [], two = true, own = true } = {}) {
    Object.assign(this, { rows, nums, two, own, from: rows[0].d, to: rows.at(-1).d, stairs: [] });
    this.width = rows.reduce((a, r) => a + r.w, 0) / rows.length;
  }
  row(d) {
    const { rows } = this;
    const f = Math.max(0, Math.min(rows.length - 1.001, (d - rows[0].d) / STEP));
    const [a, b, t] = [rows[f | 0], rows[(f | 0) + 1], f % 1];
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), w: lerp(a.w, b.w, t), rx: a.rx, ry: a.ry, tx: a.tx, ty: a.ty };
  }
  point(d, o) {
    const r = this.row(d);
    return [r.x + r.rx * o, r.y + r.ry * o];
  }
  /** where a place on the map lies on this platform, or null when it is more than `slack` metres off it */
  locate(x, y, slack = 0) {
    let best = null;
    for (const r of this.rows) {
      const along = (x - r.x) * r.tx + (y - r.y) * r.ty;
      if (Math.abs(along) > STEP / 2 + 0.2 + (r === this.rows[0] || r === this.rows.at(-1) ? slack : 0)) continue;
      const o = (x - r.x) * r.rx + (y - r.y) * r.ry;
      if (o < -slack || o > r.w + slack) continue;
      if (!best || Math.abs(along) < Math.abs(best.along)) best = { d: r.d + along, o, w: r.w, along, z: r.z };
    }
    return best;
  }
}

/** the outline of a platform on the map turned into the rows a platform of the game has */
export function outlineRows(outline, [ax, ay], { z, free }) {
  const P = outline.slice(0, -1);
  const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
  let long = [0, null];
  for (const a of P) for (const b of P) if (dist(a, b) > long[0]) long = [dist(a, b), [(b[0] - a[0]) / dist(a, b), (b[1] - a[1]) / dist(a, b)]];
  let t = principal(outline, c) || long[1];
  if (t[0] * ax + t[1] * ay < 0) t = [-t[0], -t[1]];
  const r = [t[1], -t[0]];
  const Q = outline.map(([x, y]) => [(x - c[0]) * t[0] + (y - c[1]) * t[1], (x - c[0]) * r[0] + (y - c[1]) * r[1]]);
  const [lo, hi] = [Math.min(...Q.map((q) => q[0])), Math.max(...Q.map((q) => q[0]))];
  const rows = [];
  for (let k = Math.ceil((lo + 0.5) / STEP); k * STEP < hi - 0.4; k++) {
    const d = k * STEP;
    const cut = [];
    for (let i = 0; i + 1 < Q.length; i++) {
      const [a, b] = [Q[i], Q[i + 1]];
      if ((a[0] - d) * (b[0] - d) <= 0 && a[0] !== b[0]) cut.push(lerp(a[1], b[1], (d - a[0]) / (b[0] - a[0])));
    }
    if (cut.length < 2) continue;
    let [o0, o1] = [Math.min(...cut), Math.max(...cut)];
    const at = (o) => [c[0] + t[0] * d + r[0] * o, c[1] + t[1] * d + r[1] * o];
    while (o1 - o0 > 1 && !free(...at(o0))) o0 += 0.2;
    while (o1 - o0 > 1 && !free(...at(o1))) o1 -= 0.2;
    if (o1 - o0 < 1.6) {
      if (rows.length > 6) break;
      rows.length = 0;
      continue;
    }
    const [x, y] = at(o0);
    rows.push({ d, x, y, z: z(x, y) + PH, rx: r[0], ry: r[1], tx: t[0], ty: t[1], w: Math.min(24, o1 - o0) });
  }
  return rows;
}
/** direction in which an outline is longest, from the spread of its edge */
function principal(P, c) {
  let [xx, xy, yy] = [0, 0, 0];
  for (let i = 0; i + 1 < P.length; i++) {
    const L = dist(P[i], P[i + 1]);
    const [x, y] = [(P[i][0] + P[i + 1][0]) / 2 - c[0], (P[i][1] + P[i + 1][1]) / 2 - c[1]];
    const [ex, ey] = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]];
    xx += L * x * x + (L * ex * ex) / 12;
    xy += L * x * y + (L * ex * ey) / 12;
    yy += L * y * y + (L * ey * ey) / 12;
  }
  const a = 0.5 * Math.atan2(2 * xy, xx - yy);
  return [Math.cos(a), Math.sin(a)];
}

/** the stretches where a path runs over a platform: how far along the path, and where on the platform */
export function crossings(walk, deck, width = 0) {
  const out = [];
  let run = null;
  for (let s = 0; s <= walk.len; s += 0.5) {
    const p = walk.at(s);
    const q = deck.locate(p.x, p.y, 0);
    if (q) (run ||= []).push({ s, ...q });
    if ((!q || s + 0.5 > walk.len) && run) {
      const mid = run[run.length >> 1];
      out.push({ s0: run[0].s, s1: run.at(-1).s, mid, half: halfAlong(walk.at(mid.s), deck.row(mid.d), width) });
      run = null;
    }
  }
  return out;
}
/** half of what a bridge takes up along the platform it crosses, allowing for the slant */
function halfAlong(p, r, width) {
  const across = Math.abs(p.tx * r.rx + p.ty * r.ry);
  return width / 2 / Math.max(0.5, across);
}
/** a rectangle on the map: middle, direction, length along it and width */
export const rect = (x, y, tx, ty, l, w) => ({ x, y, tx, ty, l, w });
export function inRect(q, x, y, slack = 0) {
  const [a, b] = [(x - q.x) * q.tx + (y - q.y) * q.ty, (x - q.x) * q.ty - (y - q.y) * q.tx];
  return Math.abs(a) <= q.l / 2 + slack && Math.abs(b) <= q.w / 2 + slack;
}
/** points spread over a rectangle, no more than `gap` apart */
export function* spread(q, gap = 1.5) {
  const [n, m] = [Math.max(1, Math.ceil(q.l / gap)), Math.max(1, Math.ceil(q.w / gap))];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const [a, b] = [(i / n - 0.5) * q.l, (j / m - 0.5) * q.w];
      yield [q.x + q.tx * a + q.ty * b, q.y + q.ty * a - q.tx * b];
    }
}

/** quick lookup of short pieces of track */
export class Pieces {
  constructor(paths, cell = 20) {
    this.cell = cell;
    this.cells = new Map();
    for (const P of paths)
      for (let i = 0; i + 1 < P.length; i++) {
        const [a, b] = [P[i], P[i + 1]];
        const n = Math.max(1, Math.ceil(dist(a, b) / 10));
        for (let k = 0; k < n; k++) {
          const at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
          this.add(at(k / n), at((k + 1) / n));
        }
      }
  }
  add(a, b) {
    const key = `${Math.floor((a[0] + b[0]) / 2 / this.cell)}_${Math.floor((a[1] + b[1]) / 2 / this.cell)}`;
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push([a, b]);
  }
  /** is any piece closer than r (up to 10 m) */
  within(x, y, r) {
    const [i, j] = [Math.floor(x / this.cell), Math.floor(y / this.cell)];
    for (let p = i - 1; p <= i + 1; p++)
      for (let q = j - 1; q <= j + 1; q++)
        for (const [a, b] of this.cells.get(`${p}_${q}`) || []) {
          const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
          const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1)));
          if (Math.hypot(a[0] + ux * t - x, a[1] + uy * t - y) < r) return true;
        }
    return false;
  }
}
