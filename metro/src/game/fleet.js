// Every train near the camera, on every line that passes there: runs their services and keeps a model for each one in sight.
import { Service } from '../sim/service.js';
import { Demand } from '../sim/demand.js';
import { buildRake } from '../world/rake/index.js';
import { placeCars } from './place.js';

const LIVE = 2600; // metres from a line within which its trains run
const REST = 4000;
const FULL = 170; // metres to a train within which it has an inside
const PLAIN = 220;
const FAR = 1900;
const MOST = { high: [2, 11], low: [1, 6] };
const PROBE = 120; // metres between the points a line's distance is measured at

export class Fleet {
  /** @param {THREE.Scene} scene, @param {Record<string, object>} lines, @param {{day: number, joined: Set<string>, quality: string}} o */
  constructor(scene, lines, { day, joined, quality }) {
    Object.assign(this, { scene, lines, day, joined, most: MOST[quality] || MOST.high, services: new Map(), views: new Map(), asleep: new Map(), near: [], due: 0 });
    this.demands = new Map();
    this.probes = Object.values(lines).map((line) => {
      const n = Math.ceil(line.length / PROBE);
      return { line, at: Array.from({ length: n + 1 }, (_, i) => line.at(i * PROBE, 1, 0)) };
    });
  }
  service(line) {
    if (!this.services.has(line)) this.services.set(line, new Service(line, this.day));
    return this.services.get(line);
  }
  demand(line) {
    if (!this.demands.has(line)) this.demands.set(line, new Demand(line, this.joined));
    return this.demands.get(line);
  }
  /** lines whose trains run now, nearest first; `keep` always runs */
  scan(x, y, t, keep) {
    const d = this.probes.map(({ line, at }) => [line === keep ? -1 : Math.min(...at.map((p) => Math.hypot(p.x - x, p.y - y))), line]).sort((a, b) => a[0] - b[0]);
    const was = new Set(this.near);
    this.near = d.filter(([m, line]) => m < LIVE || (m < REST && was.has(line))).map((q) => q[1]);
    for (const line of this.near) {
      const s = this.service(line);
      if (!was.has(line) && !s.player) s.reset(t);
    }
  }
  /** @param {{x: number, y: number, z: number, under: boolean}} cam */
  update(dt, t, cam, { keep, night }) {
    this.due -= dt;
    if (this.due < 0) {
      this.scan(cam.x, cam.y, t, keep);
      this.due = 1.5;
    }
    for (const line of this.near) this.service(line).step(dt);
    this.show(dt, cam, night);
  }
  /** the trains to draw, nearest first */
  sight(cam) {
    const list = [];
    for (const line of this.near)
      for (const x of this.service(line).trains) {
        const p = line.at(x.s, x.dir, 1, (this.o ??= {}));
        const bore = line.kindAt(x.s) === 'bore' && line.kindAt(x.s + x.trip.half) === 'bore' && line.kindAt(x.s - x.trip.half) === 'bore';
        // the ground hides what is under it from those above, and the other way round
        if (bore ? !cam.under : cam.under && line.kindAt(x.s) === 'via') continue;
        const d = Math.max(0, Math.hypot(p.x - cam.x, p.y - cam.y) - x.trip.half);
        if (d < FAR) list.push({ x, line, d });
      }
    return list.sort((a, b) => a.d - b.d);
  }
  show(dt, cam, night) {
    const seen = new Set();
    let full = 0;
    for (const { x, line, d } of this.sight(cam).slice(0, this.most[1])) {
      const old = this.views.get(x);
      const near = d < (old?.full ? PLAIN : FULL) && full < this.most[0];
      if (near) full++;
      if (old && old.full !== near) this.drop(x);
      const v = this.views.get(x) || this.make(x, line, near);
      seen.add(x);
      placeCars(v.view.cars, line, x.s, x.dir, x.rake.carL);
      const dest = x.trip.calls.at(-1).stop;
      const next = x.trip.calls.find((c) => c.out > x.q)?.stop;
      v.d = d;
      v.view.update({ dt, v: x.v, doors: doorsOf(x), night: line.kindAt(x.s) === 'bore' ? 1 : night, front: true, dest, next, lit: true });
    }
    for (const x of this.views.keys()) if (!seen.has(x)) this.drop(x);
  }
  make(x, line, full) {
    const view = buildRake(x.rake, { detail: full ? 'full' : 'far' });
    for (const c of view.cars) {
      c.userData.train = x;
      this.scene.add(c);
    }
    const v = { view, full, line, d: 0 };
    this.views.set(x, v);
    return v;
  }
  drop(x) {
    const v = this.views.get(x);
    if (!v) return;
    for (const c of v.view.cars) c.removeFromParent();
    v.view.dispose();
    this.views.delete(x);
  }
  /** share of its places taken in a service train */
  loadOf(x, line, t) {
    const { load } = this.demand(line).flows(this.day, t, x.dir);
    const done = x.trip.calls.findLast((c) => c.in + 8 < x.q);
    return done ? load[done.stop.i] : 0;
  }
  /** people waiting at a stop for the next train: more the longer none has come */
  waiting(line, stop, dir, t) {
    const service = this.service(line);
    const next = service.board(stop, dir, 2);
    if (!next.length) return 0;
    const gap = next.length > 1 ? Math.max(60, next[1].secs - next[0].secs) : 400;
    const since = Math.max(0.12, Math.min(1, 1 - next[0].secs / gap));
    return this.demand(line).flows(this.day, t, dir).on[stop.i] * seatsOf(service.rakes[0]) * since;
  }
  dispose() {
    for (const x of [...this.views.keys()]) this.drop(x);
  }
}
/** people a train is built for */
export const seatsOf = (rake) => rake.cars * rake.crush;
/** doors of a service train as left and right of its way */
export const doorsOf = (x) => ({ left: x.call && x.call.stop.k !== 'u' ? x.doors : 0, right: x.call?.stop.k === 'u' ? x.doors : 0 });
