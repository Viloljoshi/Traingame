// Road traffic near the camera: cars follow one another, stop at signals, turn at junctions and keep left. How many there are follows the day and the hour.
import { roadShare } from './demand.js';

const LANE = 3.3;
const CYCLE = 84; // seconds of a signal: main road, side road, clearing in between
const MAIN = 44;
const CLEAR = 6;
const STOP = 9; // metres before the middle of a junction at which cars wait
const JOIN = 17; // metres within which one road is reached from another
const PATIENCE = 14; // seconds a car waits for a gap at the end of its road
const TURN = 0.22; // share of cars that turn at a junction
const ISLAND = -6100; // south of this there are no auto rickshaws
export const RANGE = 520;

/** length, usual speed against the others, acceleration, share on the road */
export const KINDS = {
  auto: { len: 2.7, wide: 1.35, pace: 0.8, a: 1.0, share: 0.24 },
  taxi: { len: 3.9, wide: 1.6, pace: 0.96, a: 1.4, share: 0.09 },
  hatch: { len: 3.8, wide: 1.65, pace: 1.02, a: 1.7, share: 0.17 },
  sedan: { len: 4.4, wide: 1.72, pace: 1.06, a: 1.8, share: 0.13 },
  suv: { len: 4.4, wide: 1.8, pace: 1.05, a: 1.7, share: 0.12 },
  bike: { len: 2.0, wide: 0.75, pace: 1.12, a: 2.4, share: 0.15 },
  bus: { len: 11.6, wide: 2.5, pace: 0.78, a: 0.8, share: 0.045 },
  tempo: { len: 4.6, wide: 1.75, pace: 0.86, a: 1.0, share: 0.04 },
  truck: { len: 7.6, wide: 2.3, pace: 0.72, a: 0.7, share: 0.035 },
};
const NAMES = Object.keys(KINDS);

/** one of the kinds. @param {number} r 0..1, @param {boolean} island in the old city, where taxis stand in for autos, @param {number} hour lorries come out at night */
export function pick(r, island, hour) {
  const share = NAMES.map((k) => {
    const s = KINDS[k].share;
    if (k === 'auto') return island ? 0 : s;
    if (k === 'taxi') return island ? s * 3.2 : s;
    if (k === 'truck') return s * (hour > 22 || hour < 6 ? 5 : 1);
    return s;
  });
  let left = r * share.reduce((a, b) => a + b, 0);
  return NAMES[share.findIndex((s) => (left -= s) < 0)] || 'hatch';
}
/** is the signal green? @param {number} id junction, @param {number} phase 0 main road, 1 the road across */
export function green(id, phase, t) {
  const q = (t + ((id * 37) % CYCLE)) % CYCLE;
  return phase ? q > MAIN + CLEAR && q < CYCLE - CLEAR : q < MAIN;
}
/** what traffic does at a level of use: speed in m/s and metres from car to car in a lane */
export function flowOf(share, rank) {
  const free = [8, 9, 10.5, 12, 14, 16][rank] || 10;
  const v = free * (1 - 0.62 * share ** 2.2);
  return { v, gap: Math.max(9, v / Math.max(0.012, share * (rank > 3 ? 0.4 : 0.3))) };
}
const undelta = (a) => {
  let v = 0;
  return Float64Array.from(a, (q) => (v += q) / 10);
};
/** opens the packed roads of roads.json */
export function roadsOf(data) {
  return data.roads.map((r, id) => {
    const [x, y, z] = [undelta(r.x), undelta(r.y), undelta(r.z)];
    const d = new Float64Array(x.length);
    for (let i = 1; i < x.length; i++) d[i] = d[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
    return { id, rank: r.c, w: r.w / 10, one: !!r.o, pier: !!r.p, x, y, z, d, length: d.at(-1), lights: r.j };
  });
}
/** the lanes of a road: direction and distance to the left of its middle */
export function lanesOf(road) {
  const edge = 0.45;
  if (road.one) {
    const n = Math.max(1, Math.floor((road.w - edge) / LANE));
    const w = (road.w - 2 * edge) / n;
    return Array.from({ length: n }, (_, i) => ({ dir: 1, off: road.w / 2 - edge - (i + 0.5) * w }));
  }
  const mid = road.pier ? 1.5 : 0.1;
  const half = road.w / 2 - edge - mid;
  const n = Math.max(1, Math.floor(half / (LANE - 0.4)));
  return [1, -1].flatMap((dir) => Array.from({ length: n }, (_, i) => ({ dir, off: dir * (mid + half - ((i + 0.5) * half) / n) })));
}
class Grid {
  constructor(size) {
    Object.assign(this, { size, cells: new Map() });
  }
  key = (x, y) => Math.floor(x / this.size) * 1e5 + Math.floor(y / this.size);
  add(x, y, v) {
    const k = this.key(x, y);
    if (!this.cells.has(k)) this.cells.set(k, []);
    this.cells.get(k).push(v);
  }
  *near(x, y, r) {
    for (let i = x - r; i < x + r + this.size; i += this.size)
      for (let j = y - r; j < y + r + this.size; j += this.size) yield* this.cells.get(this.key(Math.min(i, x + r), Math.min(j, y + r))) || [];
  }
}
export class Traffic {
  /** @param {object} data roads.json, @param {{day: number, most?: number, random?: () => number}} o */
  constructor(data, { day, most = 620, random = Math.random }) {
    Object.assign(this, { day, most, random, junctions: data.junctions, live: new Map(), cars: [], t: 0 });
    this.roads = roadsOf(data);
    this.grid = new Grid(60);
    for (const r of this.roads) for (let i = 0; i < r.x.length; i++) this.grid.add(r.x[i], r.y[i], [r, i]);
  }
  /** roads close to the camera come alive, the others are put away */
  around(x, y) {
    const span = new Map();
    const seen = new Set();
    for (const p of this.grid.near(x, y, RANGE)) {
      const [r, i] = p;
      const dist = Math.hypot(r.x[i] - x, r.y[i] - y);
      if (seen.has(p) || dist > RANGE) continue;
      seen.add(p);
      const s = span.get(r) || { lo: r.length, hi: 0, near: RANGE };
      span.set(r, { lo: Math.min(s.lo, r.d[i]), hi: Math.max(s.hi, r.d[i]), near: Math.min(s.near, dist) });
    }
    for (const r of this.live.keys()) if (!span.has(r)) this.live.delete(r);
    for (const [r, s] of [...span].sort((a, b) => a[1].near - b[1].near)) {
      const old = this.live.get(r);
      const lanes = old?.lanes || lanesOf(r).map((l) => ({ ...l, road: r, cars: [], due: this.random() * 6 }));
      this.live.set(r, { ...s, lanes, links: old?.links || this.links(r) });
      for (const l of lanes) this.fill(l, s, old);
    }
    this.at = [x, y];
  }
  /** where other roads can be reached from this one: at junctions and at its ends */
  links(r) {
    const places = new Set([0, r.x.length - 1, ...r.lights.map((l) => l[0])]);
    const res = [];
    for (const i of places) {
      const best = new Map();
      for (const [q, k] of this.grid.near(r.x[i], r.y[i], JOIN)) {
        const dist = Math.hypot(q.x[k] - r.x[i], q.y[k] - r.y[i]);
        if (q === r || dist > JOIN || Math.abs(q.z[k] - r.z[i]) > 1.5) continue;
        if (!best.has(q) || best.get(q).dist > dist) best.set(q, { dist, k });
      }
      if (best.size) res.push({ d: r.d[i], to: [...best].map(([q, b]) => ({ road: q, d: q.d[b.k] })) });
    }
    return res;
  }
  get share() {
    return roadShare(this.day, this.t);
  }
  /** puts cars on the part of a lane that has just come near */
  fill(lane, s, old) {
    const { gap, v } = flowOf(this.share, lane.road.rank);
    const parts = old ? [[s.lo, Math.min(s.hi, old.lo - 6)], [Math.max(s.lo, old.hi + 6), s.hi]] : [[s.lo, s.hi]]; // prettier-ignore
    for (const [a, b] of parts)
      for (let d = a + this.random() * gap; d < b && this.count < this.most; d += gap * (0.45 + this.random() * 1.1) + 4) {
        const u = lane.dir > 0 ? d : lane.road.length - d;
        if (!lane.cars.some((c) => Math.abs(c.u - u) < 12)) this.put(lane, u, v * 0.8);
      }
  }
  get count() {
    let n = 0;
    for (const { lanes } of this.live.values()) for (const l of lanes) n += l.cars.length;
    return n;
  }
  put(lane, u, v, kind = null) {
    const r = lane.road;
    const k = kind || pick(this.random(), r.y[0] < ISLAND, this.t / 3600);
    const car = {
      kind: k,
      ...KINDS[k],
      u,
      v,
      acc: 0,
      tone: this.random(),
      side: (this.random() - 0.5) * (k === 'bike' ? 1.7 : 0.4),
      keen: 0.88 + this.random() * 0.26,
      dx: 0,
      dy: 0,
      next: null,
      wait: 0,
    };
    this.insert(lane, car);
    return car;
  }
  insert(lane, car) {
    const i = lane.cars.findIndex((c) => c.u > car.u);
    lane.cars.splice(i < 0 ? lane.cars.length : i, 0, car);
  }
  /** @param {number} dt seconds, @param {number} t time of day in seconds */
  step(dt, t) {
    this.t = t;
    const { share } = this;
    for (const [r, s] of this.live) {
      const f = flowOf(share, r.rank);
      for (const l of s.lanes) {
        this.enter(l, s, f, dt);
        this.drive(l, s, f, dt, t);
      }
    }
  }
  /** new cars come in where the road enters the neighbourhood */
  enter(l, s, f, dt) {
    l.due -= dt;
    if (l.due > 0) return;
    l.due = (f.gap / f.v) * (0.5 + this.random());
    const from = l.dir > 0 ? s.lo : l.road.length - s.hi;
    const near = Math.hypot(...this.place(l, from + 1).map((v, i) => v - this.at[i]));
    if (near < 160 || this.count > this.most) return;
    if (!l.cars.length || l.cars[0].u - l.cars[0].len > from + 14) this.put(l, from + 1, f.v * 0.8);
  }
  place(l, u) {
    const p = this.pose(l, u);
    return [p.x, p.y];
  }
  /** the red signal or the end of the road ahead, metres from here; Infinity if nothing is in the way */
  stopAhead(l, u, t) {
    const L = l.road.length;
    let best = Infinity;
    for (const [i, id, phase] of l.road.lights) {
      const d = l.dir > 0 ? l.road.d[i] : L - l.road.d[i];
      const to = d - STOP - u;
      if (to > -1.5 && to < best && !green(id, phase, t)) best = to;
    }
    return best;
  }
  drive(l, s, f, dt, t) {
    const L = l.road.length;
    const [lo, hi] = l.dir > 0 ? [s.lo, s.hi] : [L - s.hi, L - s.lo];
    for (let i = l.cars.length - 1; i >= 0; i--) {
      const c = l.cars[i];
      const a = l.cars[i + 1];
      const lead = a ? { gap: a.u - a.len - c.u, v: a.v } : { gap: Infinity, v: 0 };
      const red = this.stopAhead(l, c.u, t);
      const held = c.wait > 0 ? L - c.u : Infinity;
      const gap = Math.min(lead.gap, red, held);
      const v0 = f.v * c.pace * c.keen;
      c.acc = follow(c.v, v0, gap, gap === lead.gap ? lead.v : 0, c.a);
      c.v = Math.max(0, c.v + c.acc * dt);
      const from = c.u;
      c.u += Math.min(c.v * dt, Math.max(0, lead.gap - 0.4));
      c.dx *= Math.exp(-dt * 1.1);
      c.dy *= Math.exp(-dt * 1.1);
      const gone = this.turns(l, c, from, s, dt);
      if (gone || c.u > Math.min(hi + 8, L) || c.u < lo - 30) l.cars.splice(i, 1);
    }
  }
  /** takes another road at a junction, always at the end of its own. @returns {boolean} it has left this lane */
  turns(l, c, from, s, dt) {
    const L = l.road.length;
    const atEnd = c.u >= L - 0.5;
    const pass = s.links.find((q) => {
      const d = l.dir > 0 ? q.d : L - q.d;
      return atEnd ? d > L - 1 : d > from && d <= c.u;
    });
    if (!pass) return false;
    if (!atEnd && this.random() > TURN) return false;
    const way = this.pose(l, Math.min(c.u, L));
    const go = pass.to
      .flatMap((q) => (this.live.get(q.road)?.lanes || []).map((k) => ({ k, u: k.dir > 0 ? q.d : k.road.length - q.d })))
      .filter(({ k, u }) => {
        const p = this.pose(k, u);
        return k.road.length - u > 25 && Math.cos(p.yaw - way.yaw) > -0.6 && !k.cars.some((o) => o.u > u - 9 && o.u - o.len < u + 4);
      });
    if (go.length) {
      const { k, u } = go[Math.floor(this.random() * go.length)];
      const p = this.pose(k, u, c.side);
      const here = this.pose(l, Math.min(c.u, L), c.side);
      Object.assign(c, {
        u,
        wait: 0,
        v: Math.min(c.v, 5),
        dx: c.dx + here.x - p.x,
        dy: c.dy + here.y - p.y,
        turn: Math.atan2(Math.sin(here.yaw - p.yaw), Math.cos(here.yaw - p.yaw)),
      });
      this.insert(k, c);
      return true;
    }
    if (!atEnd) return false;
    c.wait += dt;
    [c.u, c.v] = [L - 0.4, 0];
    return c.wait > PATIENCE;
  }
  /** place, height and heading u metres along a lane */
  pose(l, u, side = 0, o = {}) {
    const r = l.road;
    const d = Math.max(0, Math.min(r.length, l.dir > 0 ? u : r.length - u));
    let [a, b] = [0, r.d.length - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (r.d[m] > d) b = m;
      else a = m;
    }
    const w = r.d[b] - r.d[a] || 1;
    const f = (d - r.d[a]) / w;
    const [tx, ty] = [(r.x[b] - r.x[a]) / w, (r.y[b] - r.y[a]) / w];
    const off = l.off + side;
    o.x = r.x[a] + (r.x[b] - r.x[a]) * f - ty * off;
    o.y = r.y[a] + (r.y[b] - r.y[a]) * f + tx * off;
    o.z = r.z[a] + (r.z[b] - r.z[a]) * f;
    o.yaw = Math.atan2(ty * l.dir, tx * l.dir);
    o.pitch = ((r.z[b] - r.z[a]) / w) * l.dir;
    return o;
  }
}
/** how a driver speeds up or slows down behind what is ahead (Intelligent Driver Model) */
export function follow(v, v0, gap, vLead, a) {
  const b = 2.4;
  const free = 1 - (v / Math.max(0.5, v0)) ** 4;
  if (gap === Infinity) return a * free;
  const want = 1.7 + Math.max(0, v * 1.05 + (v * (v - vLead)) / (2 * Math.sqrt(a * b)));
  return Math.max(-7, a * (free - (want / Math.max(0.3, gap)) ** 2));
}
