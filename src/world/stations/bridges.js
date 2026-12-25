// Everything that crosses a station: footbridges, skywalks, decks over the tracks, road, metro and rail bridges, pipelines.
import { chance, mix, plate, shade } from './paint.js';
import { ADVERTS, own, uv } from './signs.js';

const WALKED = new Set(['fob', 'skywalk', 'deck']);
const PIECE = 2.7; // metres between the posts of a parapet
const DEPTH = { fob: 0.6, skywalk: 0.6, deck: 0.65, road: 1.5, metro: 2, rail: 1.75, pipe: 0.4 };
const RAMP = 0.065;

/** the middle line of a bridge with mitred corners: `at(s, o, z)` gives a point s metres along it and o to its right */
export class Course {
  constructor(b) {
    this.b = b;
    this.P = [];
    for (let i = 0; i < b.p.length; i += 2) this.P.push([b.p[i], b.p[i + 1]]);
    this.S = [0];
    this.D = [];
    for (let i = 1; i < this.P.length; i++) {
      const [a, c] = [this.P[i - 1], this.P[i]];
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 0.01;
      this.D.push([(c[0] - a[0]) / l, (c[1] - a[1]) / l]);
      this.S.push(this.S[i - 1] + l);
    }
    this.len = this.S.at(-1);
    // at a corner both pieces are cut along the line halfway between them
    this.N = this.P.map((_, i) => {
      const [u, v] = [this.D[Math.max(0, i - 1)], this.D[Math.min(this.D.length - 1, i)]];
      const [x, y] = [u[1] + v[1], -(u[0] + v[0])];
      const l = Math.hypot(x, y) || 1;
      const k = 1 / Math.max(0.45, (x * u[1] - y * u[0]) / l);
      return [(x / l) * k, (y / l) * k];
    });
  }
  leg(s) {
    let i = 0;
    while (i < this.D.length - 1 && s > this.S[i + 1]) i++;
    return i;
  }
  yaw(s) {
    const d = this.D[this.leg(s)];
    return Math.atan2(d[1], d[0]);
  }
  /** height of the surface: level, or for a road coming down to the street on both sides of the tracks */
  z(s) {
    const { b } = this;
    if (!b.h) return b.z;
    const past = Math.max(b.h[0] - s, s - b.h[1], 0);
    return Math.max(b.z - 9.6, b.z - past * RAMP);
  }
  at(s, o = 0, z = 0) {
    const i = this.leg(s);
    const t = (s - this.S[i]) / (this.S[i + 1] - this.S[i] || 1);
    const [a, c, n, m] = [this.P[i], this.P[i + 1], this.N[i], this.N[i + 1]];
    return [a[0] + (c[0] - a[0]) * t + (n[0] + (m[0] - n[0]) * t) * o, a[1] + (c[1] - a[1]) * t + (n[1] + (m[1] - n[1]) * t) * o, this.z(s) + z];
  }
  /** metres along and across for a place on the map, `off` its distance from the middle line */
  project(x, y) {
    let best = { off: Infinity };
    for (let i = 0; i < this.D.length; i++) {
      const [d, a] = [this.D[i], this.P[i]];
      const t = Math.max(0, Math.min(this.S[i + 1] - this.S[i], (x - a[0]) * d[0] + (y - a[1]) * d[1]));
      const [dx, dy] = [x - a[0] - d[0] * t, y - a[1] - d[1] * t];
      const off = Math.hypot(dx, dy);
      if (off < best.off) best = { off, s: this.S[i] + t, o: dx * d[1] - dy * d[0] };
    }
    return best;
  }
  /** cuts into pieces of about `step` metres that never run round a corner */
  cuts(step) {
    const out = [0];
    for (let i = 0; i < this.D.length; i++) {
      const l = this.S[i + 1] - this.S[i];
      const n = Math.max(1, Math.round(l / step));
      for (let j = 1; j <= n; j++) out.push(this.S[i] + (l * j) / n);
    }
    return out;
  }
}
/** a bridge; `doors` are the places [x, y, reach] where a stair leaves it, `others` the courses of the bridges it may run into */
export function* bridge(k, b, doors, others, style, info) {
  const c = new Course(b);
  k.light(WALKED.has(b.k) ? 0.6 : 0.12);
  if (b.k === 'pipe') return pipe(k, c, b);
  surface(k, c, b, style);
  yield;
  if (WALKED.has(b.k)) yield* walkway(k, c, b, doors, others, style, info);
  else if (b.k === 'road') yield* road(k, c, b, info);
  else rails(k, c, b);
  posts(k, c, b, style, info);
}
function surface(k, c, b, style) {
  const half = b.w / 2;
  const depth = DEPTH[b.k];
  const S = c.cuts(WALKED.has(b.k) ? 5.4 : 8);
  const top = b.k === 'road' ? '#55534f' : b.k === 'metro' || b.k === 'rail' ? '#8d887d' : '#a8a296';
  const steel = b.k === 'rail' ? '#6c4a3c' : WALKED.has(b.k) ? style.col : '#b3ada0';
  for (let i = 0; i + 1 < S.length; i++) {
    const [s, t] = [S[i], S[i + 1]];
    const hex = shade(top, 0.95 + 0.1 * chance(b.n, i));
    if (WALKED.has(b.k)) {
      k.floor.lit = 0.6;
      const f = (e, o) => [e / 3.6, o / 3.6];
      k.floor.quad(c.at(s, half), c.at(t, half), c.at(t, -half), c.at(s, -half), '#ddd8cc', [f(s, half), f(t, half), f(t, -half), f(s, -half)]);
    } else k.frame.quad(c.at(s, half), c.at(t, half), c.at(t, -half), c.at(s, -half), hex);
    k.frame.quad(c.at(s, -half, -0.28), c.at(t, -half, -0.28), c.at(t, half, -0.28), c.at(s, half, -0.28), '#8e887c');
    // edge beams and the girders between them
    const n = Math.max(1, Math.round(b.w / 4.5));
    for (let j = 0; j <= n; j++) {
      const o = -half + (b.w * j) / n;
      const face = (e) =>
        k.frame.quad(
          c.at(s, o + e, -depth),
          c.at(t, o + e, -depth),
          c.at(t, o + e, j === 0 || j === n ? 0.04 : -0.28),
          c.at(s, o + e, j === 0 || j === n ? 0.04 : -0.28),
          steel,
        );
      face(0);
      k.frame.quad(c.at(s, o - 0.14, -depth), c.at(t, o - 0.14, -depth), c.at(t, o + 0.14, -depth), c.at(s, o + 0.14, -depth), steel);
    }
    if (WALKED.has(b.k)) k.small.bar(c.at(s, -half, -0.42), c.at(s, half, -0.42), 0.2, steel, 0.12);
  }
}
/** is this place on another bridge, or in front of a stair */
const free = (p, doors, others) =>
  !doors.some((d) => Math.hypot(d[0] - p[0], d[1] - p[1]) < d[2]) &&
  !others.some((o) => Math.abs(o.b.z - p[2]) < 1.2 && o.project(p[0], p[1]).off < o.b.w / 2 + (o.b.k === 'rail' ? 2.6 : -0.05));

function* walkway(k, c, b, doors, others, style, info) {
  const half = b.w / 2;
  const S = c.cuts(PIECE);
  const kind = b.s.side || style.side || 'truss';
  const steel = b.s.red ? '#7d3e34' : style.col;
  for (let i = 0; i + 1 < S.length; i++) {
    for (const side of [-1, 1]) {
      const m = c.at((S[i] + S[i + 1]) / 2, side * half);
      if (free(m, doors, others)) parapet(k, c, b, S[i], S[i + 1], side, kind, steel, style, i);
    }
    if (i % 12 === 11) yield;
  }
  for (const s of [0, c.len]) {
    const n = Math.max(1, Math.round(b.w / PIECE));
    for (let j = 0; j < n && !b.go; j++) {
      const [o, p] = [-half + (b.w * j) / n, -half + (b.w * (j + 1)) / n];
      const [q, r] = [c.at(s, o), c.at(s, p)];
      const m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2, q[2]];
      if (!free(m, doors, others)) continue;
      const up = (v, z) => [v[0], v[1], v[2] + z];
      k.sheet.quad(up(q, 0), up(r, 0), up(r, 1.25), up(q, 1.25), (style.panel || [b.c])[0]);
      k.frame.bar(up(q, 1.25), up(r, 1.25), 0.08, steel);
      k.frame.bar(q, up(q, 2.75), 0.1, steel);
    }
    if (b.roof && b.w < 14)
      k.sheet.quad(c.at(s, -half - 0.3, 2.72), c.at(s, half + 0.3, 2.72), c.at(s, half * 0.05, 2.72 + rise(b)), c.at(s, -half * 0.05, 2.72 + rise(b)), shade(b.c, 0.9));
  }
  yield;
  if (b.roof) yield* cover(k, c, b, S, steel, style);
  yield* fittings(k, c, b, info, doors);
}
/** one piece of the side of a walkway */
function parapet(k, c, b, s, t, side, kind, steel, style, i) {
  const o = side * (b.w / 2);
  const panels = style.panel || [shade(b.c, 0.95), shade(b.c, 0.85)];
  const hex = panels[(i >> 1) % panels.length];
  const roofed = b.roof;
  const at = (e, z, d = 0) => c.at(e, o + side * d, z);
  const sheet = (z0, z1, colour) =>
    k.sheet.quad(at(s, z0), at(t, z0), at(t, z1), at(s, z1), colour, [
      [s / 4, z0 / 4],
      [t / 4, z0 / 4],
      [t / 4, z1 / 4],
      [s / 4, z1 / 4],
    ]);
  if (roofed || kind === 'truss') k.frame.bar(at(s, 0), at(s, roofed ? 2.75 : 1.7), 0.11, steel);
  if (kind === 'truss') {
    k.frame.bar(at(s, roofed ? 2.7 : 1.7), at(t, roofed ? 2.7 : 1.7), 0.13, steel);
    k.frame.bar(at(s, 0.08), at(t, 0.08), 0.13, steel);
    const [lo, hi] = i % 2 ? [0.1, 2.68] : [2.68, 0.1];
    const f = roofed ? 1 : 0.62;
    k.frame.bar(at(s, lo * f), at(t, hi * f), 0.09, steel);
    sheet(0.06, 1.05, hex);
  } else if (kind === 'sheet') {
    sheet(0.04, 1.5, hex);
    k.frame.bar(at(s, 1.52), at(t, 1.52), 0.07, steel);
  } else if (kind === 'plate') {
    sheet(-0.3, 1.2, hex);
    k.frame.bar(at(s, 1.24), at(t, 1.24), 0.09, '#b9bec0');
    k.small.bar(at(s, 1.5), at(t, 1.5), 0.045, '#b9bec0');
  } else {
    k.frame.bar(at(s, 0), at(s, 1.2), 0.08, steel);
    k.frame.bar(at(s, 1.2), at(t, 1.2), 0.07, steel);
    if (kind === 'low') sheet(0.02, 0.95, shade(b.c, 0.92));
    else for (let j = 0; j < 12; j++) k.small.bar(at(s + ((t - s) * j) / 12, 0.05), at(s + ((t - s) * j) / 12, 1.2), 0.03, steel);
  }
  if (roofed && kind !== 'truss') for (const z of [1.85, 2.2]) k.small.bar(at(s, z), at(t, z), 0.03, steel);
}
const rise = (b) => (b.s.top === 'flat' ? 0.12 : b.s.top === 'round' ? Math.min(1.7, b.w * 0.2) : Math.min(1.25, b.w * 0.13));
/** the roof over a walkway: gabled, vaulted or nearly flat, wide ones on posts of their own */
function* cover(k, c, b, S, steel, style) {
  const e = b.w / 2 + 0.4;
  const h = rise(b);
  const n = b.s.top === 'round' ? 6 : 2;
  const line = Array.from({ length: n + 1 }, (_, j) => {
    const u = (j / n) * 2 - 1;
    return [u * e, 2.76 + h * (b.s.top === 'round' ? Math.sqrt(1 - u * u * 0.96) : 1 - Math.abs(u))];
  });
  const stripes = b.s.stripe || style.stripe ? style.stripe || [b.c, mix(b.c, '#ffffff', 0.45)] : null;
  for (let i = 0; i + 1 < S.length; i++) {
    const v = chance(b.n, 'roof', i);
    const hex = stripes ? stripes[(i >> 1) % 2] : shade(v > 0.92 ? mix(b.c, '#ffffff', 0.25) : b.c, 0.94 + v * 0.1);
    let run = 0;
    for (let j = 0; j < n; j++) {
      const [p, q] = [line[j], line[j + 1]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      k.sheet.quad(c.at(S[i], ...p), c.at(S[i + 1], ...p), c.at(S[i + 1], ...q), c.at(S[i], ...q), hex, [
        [S[i] / 4, run / 4],
        [S[i + 1] / 4, run / 4],
        [S[i + 1] / 4, (run + l) / 4],
        [S[i] / 4, (run + l) / 4],
      ]);
      run += l;
      if (i % 2 === 0) k.small.bar(c.at(S[i], p[0], p[1] - 0.08), c.at(S[i], q[0], q[1] - 0.08), 0.09, steel);
    }
    if (b.w > 9 && i % 2 === 0)
      for (let o = -b.w / 2 + 4.5; o < b.w / 2 - 3; o += 4.8) k.frame.bar(c.at(S[i], o), c.at(S[i], o, 2.8 + h * (1 - Math.abs(o) / e)), 0.16, steel);
    if (i % 12 === 11) yield;
  }
}
/** lamps, direction boards over the stairs, posters */
function* fittings(k, c, b, info, doors) {
  const h = b.roof ? 2.62 : 3.4;
  const n = Math.max(1, Math.round(b.w / 6));
  let i = 0;
  for (let s = 2.4; s < c.len - 1; s += 5.4, i++) {
    const yaw = c.yaw(s);
    for (let j = 0; j < n; j++) {
      const o = b.roof ? -b.w / 2 + (b.w * (j + 0.5)) / n : (b.w / 2 - 0.1) * (i % 2 ? 1 : -1);
      if (!b.roof && (j || i % 3)) continue;
      const p = c.at(s, o, h);
      if (!b.roof) k.frame.bar(c.at(s, o), p, 0.09, '#8e9596');
      k.glow.box(...p, 0.09, 1.2, 0.06, yaw, '#f3f8ff');
    }
    if (b.w > 4 && i % 5 === 2) {
      const side = i % 2 ? 1 : -1;
      plate(k.sign, c.at(s, side * (b.w / 2 - 0.07), 0.1), yaw + (side * Math.PI) / 2, 1.9, 0.95, uv(ADVERTS[(i + b.n.length) % 8]));
    }
  }
  yield;
  // the station's name on the outside, where a driver sees it coming
  if (b.k !== 'skywalk')
    for (const s of info.tracks(c))
      for (const side of [-1, 1]) plate(k.name, c.at(s, side * (b.w / 2 + 0.09), 0.12), c.yaw(s) - (side * Math.PI) / 2, 4.6, 0.86, own.strip);
  for (const d of doors) {
    if (!d[3]) continue;
    const p = c.project(d[0], d[1]);
    if (p.off > b.w / 2 + 1) continue;
    const at = c.at(p.s, Math.sign(p.o) * (b.w / 2 - 0.35), 2.02);
    const yaw = c.yaw(p.s) - (Math.sign(p.o) * Math.PI) / 2;
    plate(k.sign, at, yaw + Math.PI, 0.62, 0.62, uv(`n${d[3]}`));
    plate(k.sign, at, yaw, 0.62, 0.62, uv(`n${d[3]}`));
  }
}
function posts(k, c, b, style, info) {
  const walked = WALKED.has(b.k);
  k.light(0.22);
  for (const [yaw, ...v] of b.t) {
    let first = null;
    let last = null;
    let top = 0;
    for (let i = 0; i < v.length; i += 2) {
      const p = c.project(v[i], v[i + 1]);
      top = c.z(p.s) - DEPTH[b.k];
      const foot = info.ground(v[i], v[i + 1]);
      if (top - foot < 1.2) continue;
      const at = [v[i], v[i + 1], foot];
      const h = top - foot;
      if (b.k === 'metro') k.frame.tube(...at, 1, h - 1.4, '#bdb8ab', 14);
      else if (b.k === 'pipe') k.frame.box(...at, 0.5, 0.5, h, yaw, '#9a9488', '');
      else if (b.k === 'road' || b.k === 'rail') k.frame.box(...at, 1, 0.9, h, yaw, '#aaa496', '');
      else if (style.post === 'conc' || b.k === 'deck') k.frame.box(...at, 0.55, 0.55, h, yaw, '#bab4a5', '');
      else k.frame.box(...at, 0.34, 0.34, h, yaw, style.col, '');
      if (walked) {
        k.frame.box(...at, 0.8, 0.8, 1.15, yaw, style.base);
        k.small.box(at[0], at[1], foot + 1.15, 0.66, 0.66, 0.12, yaw, '#e2b51c');
      }
      first ||= [...at.slice(0, 2), top - 0.12];
      last = [...at.slice(0, 2), top - 0.12];
    }
    if (first && last !== first) k.frame.bar(first, last, 0.45, walked && style.post !== 'conc' && b.k !== 'deck' ? style.col : '#b0aa9c', 0.4);
    if (b.k === 'metro' && first) k.frame.box(first[0], first[1], top - 1.5, 2, Math.min(b.w * 0.8, 8), 1.5, yaw, '#c2bdb0');
  }
}
function* road(k, c, b, info) {
  const half = b.w / 2;
  const S = c.cuts(8);
  for (let i = 0; i + 1 < S.length; i++) {
    const [s, t] = [S[i], S[i + 1]];
    for (const side of [-1, 1]) {
      const o = side * half;
      const wall = (e, hex) => k.frame.quad(c.at(s, o + e, -0.1), c.at(t, o + e, -0.1), c.at(t, o + e, 1.05), c.at(s, o + e, 1.05), hex);
      wall(0, '#c9c3b4');
      wall(-side * 0.28, '#bdb7a8');
      k.frame.quad(c.at(s, o, 1.05), c.at(t, o, 1.05), c.at(t, o - side * 0.28, 1.05), c.at(s, o - side * 0.28, 1.05), i % 2 ? '#e0b32a' : '#2c2a26');
      if (b.w > 8) k.frame.quad(c.at(s, o - side * 1.7, 0.16), c.at(t, o - side * 1.7, 0.16), c.at(t, o - side * 0.28, 0.16), c.at(s, o - side * 0.28, 0.16), '#a39d90');
      // below a ramp stands a solid wall
      const [y, z] = [info.ground(...c.at(s, o)), info.ground(...c.at(t, o))];
      if (b.h && c.z(s) - y < 4.5 && c.z(t) - z < 4.5)
        k.frame.quad([...c.at(s, o).slice(0, 2), y - 1], [...c.at(t, o).slice(0, 2), z - 1], c.at(t, o, -0.1), c.at(s, o, -0.1), '#a89f8e');
      if (i % 4 === (side > 0 ? 0 : 2)) {
        const yaw = c.yaw(s) + (side * Math.PI) / 2;
        k.frame.bar(c.at(s, o - side * 0.2, 1), c.at(s, o - side * 0.2, 8.4), 0.13, '#8f9698');
        k.small.bar(c.at(s, o - side * 0.2, 8.4), c.at(s, o - side * 1.9, 8.7), 0.08, '#8f9698');
        k.glow.box(...c.at(s, o - side * 1.8, 8.55), 0.7, 0.24, 0.08, yaw, '#ffe2a6');
      }
    }
    if (b.w > 6) k.small.quad(c.at(s + 1, 0.08, 0.02), c.at(s + 4, 0.08, 0.02), c.at(s + 4, -0.08, 0.02), c.at(s + 1, -0.08, 0.02), '#e8e4d8');
  }
  yield;
}
/** deck of a metro or of another railway, with its rails, sides and wires */
function rails(k, c, b) {
  const half = b.w / 2;
  const S = c.cuts(8);
  const metro = b.k === 'metro';
  const tracks = b.w > 7.5 ? [-b.w / 4 + 0.1, b.w / 4 - 0.1] : [0];
  for (let i = 0; i + 1 < S.length; i++) {
    const [s, t] = [S[i], S[i + 1]];
    for (const side of [-1, 1]) {
      const h = metro ? 1.25 : 1.5;
      const hex = metro ? '#cdc8bb' : '#7a5042';
      k.frame.quad(c.at(s, side * half), c.at(t, side * half), c.at(t, side * half, h), c.at(s, side * half, h), hex);
      k.frame.quad(c.at(s, side * (half - 0.2), h), c.at(t, side * (half - 0.2), h), c.at(t, side * half, h), c.at(s, side * half, h), shade(hex, 1.1));
      if (!metro) k.frame.bar(c.at(s, side * half, -1.7), c.at(s, side * half, 1.5), 0.14, '#6b4337');
    }
    for (const o of tracks) for (const g of [-0.76, 0.76]) k.small.bar(c.at(s, o + g, 0.14), c.at(t, o + g, 0.14), 0.12, '#7d7266', 0.07);
    if (i % 4 === 1) {
      k.frame.bar(c.at(s, half - 0.4), c.at(s, half - 0.4, 6.4), 0.2, '#9aa1a3');
      k.small.bar(c.at(s, half - 0.4, 6), c.at(s, -half + 0.8, 6), 0.1, '#9aa1a3');
    }
  }
}
function pipe(k, c, b) {
  const r = Math.max(0.45, Math.min(1, b.w / 4));
  const S = c.cuts(6);
  const n = 10;
  for (const o of b.w > 3 ? [-b.w / 4, b.w / 4] : [0])
    for (let i = 0; i + 1 < S.length; i++) {
      const ring = (s, j) => c.at(s, o + Math.cos((j / n) * 6.2832) * r, Math.sin((j / n) * 6.2832) * r + r);
      for (let j = 0; j < n; j++) k.frame.quad(ring(S[i], j), ring(S[i + 1], j), ring(S[i + 1], j + 1), ring(S[i], j + 1), i % 5 ? '#8d8b84' : '#7c6a58');
    }
  posts(k, c, b, { post: 'conc', base: '#9a9488', col: '#9a9488' }, { ground: () => b.z - 9.2 });
}
