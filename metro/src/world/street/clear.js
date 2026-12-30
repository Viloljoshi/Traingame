// What stands in the way on a pavement: columns of the viaducts, stairs, lifts and entrances of the stations, legs of footbridges.
import { planOf } from '../stations/plan.js';
import { bridgesOf } from '../stations/via/concourse.js';
import { BRIDGE, covers, plainFeet } from '../stations/ways.js';

const CELL = 40;
const COLUMN = 2.0; // with its kerb
const PAIR = 1.7;
const REACH = 900; // metres within which the stations are measured

const key = (x, y) => Math.floor(x / CELL) * 1e5 + Math.floor(y / CELL);

/** boxes lying on the map; asks quickly whether a disc touches one of them */
export class Clear {
  cells = new Map();
  /** @param {number} hl, @param {number} hw half length along `yaw` and half width */
  box(x, y, yaw, hl, hw) {
    const b = { x, y, c: Math.cos(yaw), s: Math.sin(yaw), hl, hw };
    const r = Math.hypot(hl, hw) + 3;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
        const k = i * 1e5 + j;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k).push(b);
      }
  }
  /** does a disc of radius r (up to 3 m) touch anything? */
  hit(x, y, r) {
    const list = this.cells.get(key(x, y));
    if (!list) return false;
    for (const b of list) {
      const [dx, dy] = [x - b.x, y - b.y];
      if (Math.abs(dx * b.c + dy * b.s) < b.hl + r && Math.abs(dy * b.c - dx * b.s) < b.hw + r) return true;
    }
    return false;
  }
}
/** the columns of all lines. @param {Record<string, object>} lines, @param {Record<string, number[]>} piers, @param {Clear} into, @param {(x: number, y: number) => void} [each] */
export function columnsInto(lines, piers, into, each) {
  const o = {};
  for (const line of Object.values(lines)) {
    const legs = piers[line.id] || [];
    for (let i = 0; i < legs.length; i += 3) {
      const p = line.at(legs[i] / 10, 1, 0, o);
      const pair = legs[i + 1] || legs[i + 2];
      for (const off of new Set(pair ? [legs[i + 1] / 10, legs[i + 2] / 10] : [0])) {
        const [x, y] = [p.x - p.ty * off, p.y + p.tx * off];
        const r = pair ? PAIR : COLUMN;
        into.box(x, y, Math.atan2(p.ty, p.tx), r, r);
      }
      each?.(p.x, p.y);
    }
  }
}
/** the strips of ground between the columns that stand on a median */
function bedsInto(line, legs, into) {
  const [p, q] = [{}, {}];
  for (let i = 0; i + 5 < legs.length; i += 3) {
    if (legs[i + 1] || legs[i + 2] || legs[i + 4] || legs[i + 5]) continue;
    line.at(legs[i] / 10, 1, 0, p);
    line.at(legs[i + 3] / 10, 1, 0, q);
    into.box((p.x + q.x) / 2, (p.y + q.y) / 2, Math.atan2(q.y - p.y, q.x - p.x), Math.hypot(q.x - p.x, q.y - p.y) / 2, 1);
  }
}
/** a rectangle in the space of a station */
function inStation(into, frame, a, b, o0, o1) {
  const p = frame.at((a + b) / 2, (o0 + o1) / 2);
  into.box(p.x, p.y, p.yaw, Math.abs(b - a) / 2, Math.abs(o1 - o0) / 2);
}
/** where the legs of the footbridges of a station stand. @returns {{x: number, y: number}[]} */
function feetOf(p) {
  return bridgesOf(p).flatMap(({ link, s, d }) => {
    const from = p.frame.at(d, s * (p.back - 0.1));
    const [dx, dy] = [link.x - from.x, link.y - from.y];
    const all = Math.hypot(dx, dy);
    return (p.ways.feet[link.stop.id] || plainFeet(all)).map(([u, v]) => ({ x: from.x + (dx * u - dy * v) / all, y: from.y + (dy * u + dx * v) / all }));
  });
}
/** what one station puts on the street */
export function stationInto(plan, into) {
  for (const kind of ['down', 'lift', 'in', 'by']) for (const q of plan.ways[kind]) inStation(into, plan.frame, ...covers[kind](plan, q));
  if (plan.kind !== 'bore' && !plan.low) for (const q of feetOf(plan)) into.box(q.x, q.y, 0, BRIDGE.leg, BRIDGE.leg);
}
/** everything in the way, the stations added as the camera comes near them */
export class Ways {
  /** @param {{lines: Record<string, object>, piers: Record<string, number[]>, groups: object[], ways?: object, ground: (x: number, y: number) => number}} o */
  constructor({ lines, piers, groups, ways = null, ground }) {
    Object.assign(this, { lines, piers, groups, ways, ground, clear: new Clear(), high: new Clear(), under: new Clear() });
    // a second, wider set: what is tall must also keep away from the girders between the columns
    columnsInto(lines, piers, this.clear, (x, y) => this.high.box(x, y, 0, 14, 14));
    for (const line of Object.values(lines)) bedsInto(line, piers[line.id] || [], this.under);
    this.stops = Object.values(lines).flatMap((line) =>
      line.stops.map((stop) => {
        const p = line.at(stop.s, 1, 0, {});
        return { line, stop, x: p.x, y: p.y, done: false };
      }),
    );
  }
  /** measures the stations near a place; one for each call unless `all` */
  around(x, y, all = false) {
    for (const q of this.stops) {
      if (q.done || Math.hypot(q.x - x, q.y - y) > REACH) continue;
      q.done = true;
      const { line, stop } = q;
      stationInto(planOf(line, stop, { groundAt: this.ground, groups: this.groups, piers: this.piers[line.id], ways: this.ways }), this.clear);
      if (!all) return false;
    }
    return true;
  }
  /** metres to the middle of the closest station */
  toStation(x, y) {
    let best = Infinity;
    for (const q of this.stops) best = Math.min(best, Math.hypot(q.x - x, q.y - y));
    return best;
  }
}
