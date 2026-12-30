// The pavements beside the main roads, cut into pieces: where one can walk, and how much room there is between kerb and houses.
// A piece looks from the road to the houses: `side` 1 lies left of the road's own direction, -1 right of it; `off` counts metres from the middle of the road.
import { lanesOf } from '../../sim/traffic.js';

export const STEP = 2; // metres between two samples
export const PIECE = 200; // metres of road in one piece
export const TOP = 0.32; // of the pavement over the height of its road
const CELL = 40;
const FLY = 0.9; // metres over the ground from which a road has no pavement
const HALF_BUS = 1.45; // with what it sways
const MEDIAN = [1.5, 4.5]; // metres behind the pavement at which another carriageway makes this the middle of a dual road
const DUAL = [8, 12, 17, 22]; // the same for the right side of a one-way road, whose other half runs the other way
const LANES = 6; // places across the pavement that are tried
const SHORT = 8; // metres; what is shorter is no way to walk

/** width of the footpath, as streets.js draws it */
export const pathOf = (road) => (road.rank > 2 ? 2.2 : 1.5);
/** metres of carriageway beside the kerb that even buses leave free */
export function kerbRoom(road) {
  const lanes = lanesOf(road);
  const free = (side) => road.w / 2 - Math.max(...lanes.map((l) => l.off * side)) - HALF_BUS;
  return { 1: Math.max(0, free(1)), '-1': Math.max(0, free(-1)) };
}
/** the carriageways near the camera, to ask whether a place lies on one */
export class RoadIndex {
  cells = new Map();
  known = new Set();
  add(road) {
    if (this.known.has(road)) return;
    this.known.add(road);
    const r = road.w / 2 + 3;
    for (let i = 0; i + 1 < road.x.length; i++) {
      const [x0, x1] = [Math.min(road.x[i], road.x[i + 1]) - r, Math.max(road.x[i], road.x[i + 1]) + r];
      const [y0, y1] = [Math.min(road.y[i], road.y[i + 1]) - r, Math.max(road.y[i], road.y[i + 1]) + r];
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++)
        for (let b = Math.floor(y0 / CELL); b <= Math.floor(y1 / CELL); b++) {
          const k = a * 1e5 + b;
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k).push(road, i);
        }
    }
  }
  /** the road on which a place lies, or within `margin` (up to 3 m) of which it does; null if none */
  at(x, y, margin = 0, but = null) {
    const list = this.cells.get(Math.floor(x / CELL) * 1e5 + Math.floor(y / CELL));
    if (!list) return null;
    for (let k = 0; k < list.length; k += 2) {
      const r = list[k];
      if (r === but) continue;
      const i = list[k + 1];
      const [ax, ay] = [r.x[i], r.y[i]];
      const [dx, dy] = [r.x[i + 1] - ax, r.y[i + 1] - ay];
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const reach = r.w / 2 + margin;
      if ((ax + dx * f - x) ** 2 + (ay + dy * f - y) ** 2 < reach * reach) return r;
    }
    return null;
  }
}
/** samples of the middle of a road from metre a to b, every STEP metres */
function samples(road, a, b) {
  const n = Math.max(2, Math.round((b - a) / STEP) + 1);
  const out = { n, d: new Float32Array(n), x: new Float64Array(n), y: new Float64Array(n), z: new Float32Array(n), tx: new Float32Array(n), ty: new Float32Array(n) };
  let i = 0;
  for (let k = 0; k < n; k++) {
    const d = a + ((b - a) * k) / (n - 1);
    while (i + 2 < road.d.length && road.d[i + 1] < d) i++;
    const l = road.d[i + 1] - road.d[i] || 1;
    const f = Math.max(0, Math.min(1, (d - road.d[i]) / l));
    const mix = (q) => q[i] + (q[i + 1] - q[i]) * f;
    out.d[k] = d;
    out.x[k] = mix(road.x);
    out.y[k] = mix(road.y);
    out.z[k] = mix(road.z);
    out.tx[k] = (road.x[i + 1] - road.x[i]) / l;
    out.ty[k] = (road.y[i + 1] - road.y[i]) / l;
  }
  return out;
}
/** @typedef {{road: object, side: 1|-1, n: number, ok: Uint8Array, lo: Float32Array, hi: Float32Array, strips: [number, number][]}} Piece */

/** one piece of pavement; survey() finds out where it is free */
export class Piece {
  /** @param {object} road from roadsOf(), @param {1|-1} side, @param {number} k which PIECE of it */
  constructor(road, side, k) {
    const a = k * PIECE;
    const b = Math.min(road.length, a + PIECE);
    Object.assign(this, { road, side, k, wide: pathOf(road), kerb: road.w / 2, ...samples(road, a, b) });
    this.room = kerbRoom(road)[side];
    /** +1 where the traffic beside this pavement runs in the road's own direction */
    this.way = road.one ? 1 : side;
    this.ok = new Uint8Array(this.n);
    this.lo = new Float32Array(this.n).fill(this.kerb + 0.35);
    this.hi = new Float32Array(this.n).fill(this.kerb + this.wide - 0.25);
    this.strips = [];
    this.things = [];
    this.folk = [];
  }
  /** place on the map: sample i (may lie between two), off metres from the middle of the road; fills o */
  at(i, off, o = {}) {
    const j = Math.max(0, Math.min(this.n - 2, Math.floor(i)));
    const f = Math.max(0, Math.min(1, i - j));
    const s = this.side * off;
    let tx = this.tx[j] + (this.tx[j + 1] - this.tx[j]) * f;
    let ty = this.ty[j] + (this.ty[j + 1] - this.ty[j]) * f;
    const l = Math.sqrt(tx * tx + ty * ty) || 1; // in a sharp bend the mean of two directions is short
    tx /= l;
    ty /= l;
    o.x = this.x[j] + (this.x[j + 1] - this.x[j]) * f - ty * s;
    o.y = this.y[j] + (this.y[j + 1] - this.y[j]) * f + tx * s;
    o.z = this.z[j] + (this.z[j + 1] - this.z[j]) * f + TOP;
    o.yaw = Math.atan2(ty * this.side, tx * this.side); // the houses are to the left of who looks this way
    return o;
  }
  /** @param {{index: RoadIndex, clear: {hit: Function}, ground: (x: number, y: number) => number}} o */
  survey(o) {
    for (let i = 0; i < this.n; i++) this.ok[i] = this.free(i, o) ? 1 : 0;
    let from = -1;
    for (let i = 0; i <= this.n; i++) {
      if (i < this.n && this.ok[i]) {
        if (from < 0) from = i;
        continue;
      }
      if (from >= 0 && (i - 1 - from) * STEP >= SHORT) this.strips.push([from, i - 1]);
      else for (let k = Math.max(0, from); from >= 0 && k < i; k++) this.ok[k] = 0;
      from = -1;
    }
    return this;
  }
  /** can one walk at sample i? Narrows the way there to the part of the pavement that is clear */
  free(i, { index, clear, ground }) {
    const p = P;
    this.at(i, this.kerb + this.wide / 2, p);
    if (p.z - TOP - ground(p.x, p.y) > FLY || index.at(p.x, p.y, this.wide / 2, this.road)) return false;
    // in a tight bend the inner pavement would lie on its own road
    for (const off of [0.35, this.wide]) {
      this.at(i, this.kerb + off, p);
      if (index.at(p.x, p.y, 0.1)) return false;
    }
    if (this.inner(i, index)) return false;
    let best = [0, -1];
    let from = 0;
    for (let k = 0; k <= LANES; k++) {
      const off = this.kerb + 0.35 + ((this.wide - 0.2) * k) / (LANES - 1);
      const hit = k === LANES || (this.at(i, off, p), clear.hit(p.x, p.y, 0.3));
      if (!hit) continue;
      if (k - 1 - from > best[1] - best[0]) best = [from, k - 1];
      from = k + 1;
    }
    if (best[1] < best[0]) return false;
    const off = (k) => this.kerb + 0.35 + ((this.wide - 0.2) * k) / (LANES - 1);
    this.lo[i] = off(best[0]);
    this.hi[i] = Math.min(off(best[1]), this.kerb + this.wide + 0.1);
    return this.hi[i] >= this.lo[i];
  }
  /** is this the middle of a dual carriageway? Traffic keeps left, so that lies right of a one-way road */
  inner(i, index) {
    const { road, side } = this;
    const right = road.one && side < 0;
    if (right && road.pier) return true;
    const j = Math.min(this.n - 1, Math.round(i));
    for (const m of right ? [...MEDIAN, ...DUAL] : MEDIAN) {
      this.at(i, this.kerb + this.wide + m, P);
      const other = index.at(P.x, P.y, 0, road);
      if (other && (m < 5 || (other.one && against(other, P, this.tx[j], this.ty[j])))) return true;
    }
    return false;
  }
  get key() {
    return keyOf(this.road, this.side, this.k);
  }
}
const P = {};
/** does a road run against the direction tx, ty at a place? */
function against(road, { x, y }, tx, ty) {
  let best = [Infinity, 0];
  for (let i = 0; i + 1 < road.x.length; i++) {
    const d = (road.x[i] - x) ** 2 + (road.y[i] - y) ** 2;
    if (d < best[0]) best = [d, i];
  }
  const i = best[1];
  const [dx, dy] = [road.x[i + 1] - road.x[i], road.y[i + 1] - road.y[i]];
  return dx * tx + dy * ty < -0.7 * Math.hypot(dx, dy);
}
export const keyOf = (road, side, k) => (road.id * 64 + k) * 2 + (side > 0 ? 1 : 0);
/** the pieces of the roads within r metres of a place: [road, k] */
export function* piecesNear(roads, x, y, r) {
  for (const road of roads) {
    const b = (road.box ??= boxOf(road));
    if (x < b[0] - r || x > b[1] + r || y < b[2] - r || y > b[3] + r) continue;
    for (let k = 0; k * PIECE < road.length - 4; k++) if (nearPiece(road, k, x, y, r)) yield [road, k];
  }
}
function boxOf(road) {
  const b = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < road.x.length; i++) {
    b[0] = Math.min(b[0], road.x[i]);
    b[1] = Math.max(b[1], road.x[i]);
    b[2] = Math.min(b[2], road.y[i]);
    b[3] = Math.max(b[3], road.y[i]);
  }
  return b;
}
/** any point of the road inside the piece, or beside it, within r? */
function nearPiece(road, k, x, y, r) {
  const [a, b] = [k * PIECE, (k + 1) * PIECE];
  let [i, j] = [0, road.d.length - 1];
  while (j - i > 1) {
    const m = (i + j) >> 1;
    if (road.d[m] > a) j = m;
    else i = m;
  }
  for (; i < road.d.length && road.d[i] <= b + 60; i++) if ((road.x[i] - x) ** 2 + (road.y[i] - y) ** 2 < r * r) return true;
  return false;
}
