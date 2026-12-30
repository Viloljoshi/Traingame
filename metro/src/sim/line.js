// One metro corridor: a centre line with two tracks beside it. Trains keep left; dir +1 runs from the first station to the last.
/** @typedef {{x: number, y: number, z: number, tx: number, ty: number, grade: number, curve: number, cant: number, kind: 'via'|'ramp'|'bore', gap: number, ground: number}} Spot */

const BORE = -6; // metres of rail below the ground from which the line is in a bored tunnel
const DECK = 4.2; // metres of rail above the ground from which it stands on piers
const EASE = 260; // metres over which the two tracks draw apart before a tunnel
const JOIN = 105; // metres behind an underground terminus over which they draw together again
const TILT = 0.083; // radians by which the outer rail stands higher in a full curve: 125 mm over the gauge
const LEVEL = 40; // metres beyond a platform over which the track becomes level again
const CROSS = 50; // metres a crossover takes from one track to the other
const unpack = (a) => {
  const o = new Float32Array(a.length);
  let v = 0;
  for (let i = 0; i < a.length; i++) o[i] = (v += a[i]) / 100;
  return o;
};
const soft = (k) => k * k * (3 - 2 * k);

export class Line {
  /** @param {string} id, @param {object} data one entry of net.json, @param {{open: number, bored: number}} gap */
  constructor(id, data, gap) {
    this.id = id;
    this.name = data.name;
    this.colour = data.colour;
    this.top = data.top;
    this.cars = data.cars;
    this.carL = data.carL;
    this.estimate = !!data.estimate;
    this.step = data.step;
    [this.x, this.y, this.z, this.g] = [data.x, data.y, data.z, data.g].map(unpack);
    this.n = this.x.length;
    this.length = (this.n - 1) * this.step;
    this.stops = data.stops.map((s, i) => ({ ...s, i, id: `${id}-${s.c}` }));
    this.kinds = Array.from({ length: this.n }, (_, i) => (this.z[i] - this.g[i] < BORE ? 'bore' : this.z[i] - this.g[i] < DECK ? 'ramp' : 'via'));
    this.half = this.spread(gap);
    this.tilt = this.tilted();
  }
  /** how far the tracks lean into each curve, radians, towards the left of dir +1; level in stations and turnbacks */
  tilted() {
    const v2 = (this.top / 3.6) ** 2;
    const o = {};
    this.tilt = new Float32Array(this.n);
    let a = this.tilt.map((_, i) => Math.max(-TILT, Math.min(TILT, (0.7 * v2 * this.at(i * this.step, 1, 0, o).curve) / 9.81)));
    const [first, last] = [this.stops[0].s, this.stops.at(-1).s];
    for (let k = 0; k < 2; k++) a = a.map((v, i) => ((a[i - 1] ?? v) + v + (a[i + 1] ?? v)) / 3);
    return a.map((v, i) => {
      const s = i * this.step;
      if (s < first || s > last) return 0;
      const off = Math.min(...this.stops.map((q) => Math.abs(q.s - s))) - this.platform - this.step;
      return v * soft(Math.max(0, Math.min(1, off / LEVEL)));
    });
  }
  /** half the distance between the tracks at every point: wide where the tunnels are separate bores */
  spread({ open, bored }) {
    const far = Math.round(EASE / this.step);
    const away = new Float32Array(this.n).fill(1e6);
    for (let i = 0; i < this.n; i++) away[i] = this.kinds[i] === 'bore' ? 0 : (away[i - 1] ?? 1e6) + 1;
    for (let i = this.n - 2; i >= 0; i--) away[i] = Math.min(away[i], away[i + 1] + 1);
    const [a, b] = [this.stops[0].s - this.platform, this.stops.at(-1).s + this.platform];
    return away.map((d, i) => {
      const s = i * this.step;
      const past = Math.max(a - s, s - b, 0);
      return open + (bored - open) * Math.min(soft(Math.max(0, 1 - d / far)), soft(Math.max(0, 1 - past / JOIN)));
    });
  }
  /**
   * Behind each terminus the two tracks are joined by crossovers. Returns where, as distances along the line, and where the front of a train stands to change ends.
   * @param {1|-1} end 1 behind the last station, -1 behind the first
   */
  turnback(end) {
    const stop = end > 0 ? this.stops.at(-1) : this.stops[0];
    const from = stop.s + end * (this.platform + (stop.k === 'u' ? JOIN : 4));
    const stand = end > 0 ? this.length - 8 : 8;
    return { stop, from, to: from + end * CROSS, stand };
  }
  /** Side of the line (1 .. -1, for `at`) for a train that leaves the turnback at `end` and has to change tracks; it travels away from that end. */
  crossing(end, s) {
    const { from, to } = this.turnback(end);
    return 1 - 2 * soft(Math.max(0, Math.min(1, (s - from) / (to - from))));
  }
  kindAt(s) {
    return this.kinds[Math.max(0, Math.min(this.n - 1, Math.round(s / this.step)))];
  }
  /**
   * A place on the line. side 0 = the centre line, 1 = the track on the left of `dir`, -1 = the other track.
   * The direction (tx, ty) and the grade are those of travel in `dir`.
   * @returns {Spot}
   */
  at(s, dir = 1, side = 1, o = {}) {
    const u = Math.max(0, Math.min(this.n - 1.0001, s / this.step));
    const i = Math.floor(u);
    const f = u - i;
    const [x, dx, ddx] = curve(this.x, i, f, this.n);
    const [y, dy, ddy] = curve(this.y, i, f, this.n);
    const [z, dz] = curve(this.z, i, f, this.n);
    const m = Math.hypot(dx, dy) || 1;
    const half = this.half[i] + (this.half[i + 1] - this.half[i]) * f;
    o.tx = (dx / m) * dir;
    o.ty = (dy / m) * dir;
    o.x = x - o.ty * half * side;
    o.y = y + o.tx * half * side;
    o.z = z;
    o.grade = (dz / m) * dir;
    o.curve = ((dx * ddy - dy * ddx) / m ** 3) * dir;
    o.cant = (this.tilt[i] + (this.tilt[i + 1] - this.tilt[i]) * f) * dir;
    o.kind = this.kinds[Math.round(u)];
    o.gap = half * 2;
    o.ground = this.g[i] + (this.g[i + 1] - this.g[i]) * f;
    return o;
  }
  /** the next stop ahead in a direction, from s */
  next(s, dir) {
    if (dir > 0) return this.stops.find((q) => q.s > s + 0.5) || null;
    return this.stops.findLast((q) => q.s < s - 0.5) || null;
  }
  /** half the length of a platform */
  get platform() {
    return (this.cars * this.carL) / 2 + 3;
  }
}
/** Catmull-Rom value, slope and bend at i + f; slope per point spacing */
function curve(a, i, f, n) {
  const p1 = a[i];
  const p2 = a[i + 1];
  const p0 = i ? a[i - 1] : 2 * p1 - p2;
  const p3 = i + 2 < n ? a[i + 2] : 2 * p2 - p1;
  const [b, c, d] = [(p2 - p0) / 2, p0 - 2.5 * p1 + 2 * p2 - p3 / 2, (p3 - p0) / 2 + 1.5 * (p1 - p2)];
  return [p1 + f * (b + f * (c + f * d)), b + f * (2 * c + 3 * f * d), 2 * c + 6 * f * d];
}
/** @param {object} data contents of net.json, @returns {Record<string, Line>} */
export const linesOf = (data) => Object.fromEntries(Object.entries(data.lines).map(([id, l]) => [id, new Line(id, l, data.gap)]));

/** Stations of different lines close enough to change between, nearest pairs first, as groups of `{line, stop}`. */
export function interchanges(lines, near = 420) {
  const all = Object.values(lines).flatMap((line) => line.stops.map((stop) => ({ line, stop, p: line.at(stop.s, 1, 0) })));
  const pairs = [];
  all.forEach((a, k) => {
    for (const b of all.slice(0, k)) {
      const d = Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y);
      if (a.line !== b.line && d < near) pairs.push([d, a, b]);
    }
  });
  const home = new Map(all.map((q) => [q, [q]]));
  for (const [, a, b] of pairs.sort((p, q) => p[0] - q[0])) {
    const [g, h] = [home.get(a), home.get(b)];
    if (g === h || g.some((q) => h.some((r) => r.line === q.line))) continue;
    const both = [...g, ...h];
    for (const q of both) home.set(q, both);
  }
  return [...new Set(home.values())].filter((g) => g.length > 1).map((g) => g.map(({ line, stop }) => ({ line, stop })));
}
