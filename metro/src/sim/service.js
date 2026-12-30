// The trains of one corridor through the day: each follows its trip second by second, waits for the train ahead and changes direction behind the last station.
import { departures } from './demand.js';
import { limits, tripOf, onTrip } from './profile.js';
import { RAKES } from './rakes.js';

const ROOM = 45; // metres kept behind the train ahead, beyond the braking distance
const BRAKE = 0.8; // m/s2 the distance is worked out with
const EASE = 0.7; // how quickly a held train slows and picks up again, a second
const TURNING = 25; // seconds a driver needs to walk to the other cab before the train can be booked again

/** trains of a corridor: those of all its line labels, one after another */
export const rakesOf = (line) => {
  const labels = [...new Set(line.stops.map((s) => s.l))];
  return Object.values(RAKES).filter((r) => labels.includes(r.line));
};

/**
 * @typedef {Object} Train
 * @property {number} n number of the train that day, @property {1|-1} dir, @property {import('./rakes.js').Rake} rake
 * @property {number} s middle of the train along the line, @property {number} side track it is on, as for Line.at
 * @property {number} v m/s, @property {number} a m/s2, @property {number} doors 0..1, @property {object|null} call the stop it stands at
 */
export class Service {
  /** @param {import('./line.js').Line} line, @param {number} day 0 = Monday */
  constructor(line, day) {
    this.line = line;
    this.day = day;
    this.rakes = rakesOf(line);
    this.limit = limits(line);
    const booked = this.rakes[0];
    this.trips = { 1: tripOf(line, 1, booked, this.limit), '-1': tripOf(line, -1, booked, this.limit) };
    this.deps = { 1: departures(line.id, day, 1), '-1': departures(line.id, day, -1) };
    this.trains = [];
    this.player = null;
    this.t = 0;
  }
  /** Sets the clock: every train is where its booked trip puts it. */
  reset(t) {
    this.t = t;
    this.trains = [];
    for (const dir of [1, -1]) {
      const trip = this.trips[dir];
      this.deps[dir].forEach((dep, k) => {
        if (t - dep > trip.from && t - dep < trip.to) this.trains.push(this.make(dir, k, t - dep));
      });
    }
    for (const x of this.trains) this.place(x);
  }
  make(dir, k, q) {
    const n = k * 2 + (dir > 0 ? 1 : 2);
    return {
      n,
      k,
      dir,
      q,
      rate: 1,
      rake: this.rakes[(k + (dir > 0 ? 0 : 1)) % this.rakes.length],
      trip: this.trips[dir],
      s: 0,
      v: 0,
      a: 0,
      side: 1,
      doors: 0,
      call: null,
      rest: 0,
    };
  }
  place(x) {
    onTrip(x.trip, x.q, x);
    x.v *= x.rate;
    x.a *= x.rate;
    x.call = x.trip.calls.find((c) => x.q >= c.in && x.q <= c.out) || null;
    x.doors = x.call ? doorsAt(x.q - x.call.in, x.call.out - x.q) : 0;
    x.side = this.line.crossing(-x.dir, x.s - x.dir * x.trip.half * 0);
    return x;
  }
  /** @param {number} dt seconds */
  step(dt) {
    this.t += dt;
    for (const dir of [1, -1]) {
      const mine = this.trains.filter((x) => x.dir === dir && !x.rest);
      if (this.player?.dir === dir) mine.push(this.player);
      mine.sort((a, b) => (b.s - a.s) * dir);
      mine.forEach((x, i) => {
        if (x !== this.player) this.advance(x, mine[i - 1], dt);
      });
      this.start(dir);
    }
    this.trains = this.trains.filter((x) => !(x.rest > 900));
  }
  advance(x, ahead, dt) {
    const v = onTrip(x.trip, x.q + 1).v;
    let free = true;
    if (ahead) {
      const gap = (ahead.s - x.s) * x.dir - x.trip.half - (ahead.half ?? ahead.trip.half);
      free = gap > ROOM + (v * v) / (2 * BRAKE);
    }
    const last = x.trip.calls.at(-1);
    if (x.q >= last.out - 0.6 && x.q < last.out + 2 && this.occupied(x.dir)) free = false;
    x.rate = free ? Math.min(1, x.rate + EASE * dt) : Math.max(0, x.rate - EASE * dt);
    x.q += dt * x.rate;
    this.place(x);
    if (x.q >= x.trip.to) {
      x.rest = 0.01;
      x.v = 0;
    }
  }
  /** does a train reach into the turnback at this end? */
  behind(o, end) {
    const { from } = this.line.turnback(end);
    return (o.s + end * (o.half ?? o.trip.half) - from) * end > 0;
  }
  /** is somebody in the turnback behind the last station in this direction? */
  occupied(dir) {
    const all = this.player ? [...this.trains, this.player] : this.trains;
    return all.some((o) => (o.rest || o.dir === -dir) && this.behind(o, dir));
  }
  /** metres from the front of the player's train to the train ahead, or to the points of a turnback somebody is still in; null = all clear */
  ahead(p) {
    let best = null;
    const note = (d) => (best = best === null ? d : Math.min(best, d));
    for (const x of this.trains) if (x.dir === p.dir && !x.rest && (x.s - p.s) * p.dir > 0) note((x.s - p.front) * p.dir - x.trip.half);
    const { from } = this.line.turnback(p.dir);
    const room = (from - p.front) * p.dir;
    if (room > 0 && this.trains.some((x) => (x.rest || x.dir === -p.dir) && this.behind(x, p.dir))) note(room + 24);
    return best;
  }
  /** a booked departure takes the train that waits behind the first station, or one fresh from the depot */
  start(dir) {
    const trip = this.trips[dir];
    // while the player's train stands behind the first station no other can begin there
    if (this.player && this.behind(this.player, -dir)) return;
    this.deps[dir].forEach((dep, k) => {
      const q = this.t - dep;
      if (q < trip.from || q > trip.from + 1.2 || this.trains.some((x) => x.dir === dir && x.k === k) || this.taken?.has(`${dir}:${k}`)) return;
      const i = this.trains.findIndex((x) => x.rest && x.dir === -dir);
      const next = this.make(dir, k, q);
      if (i >= 0) {
        next.rake = this.trains[i].rake;
        this.trains.splice(i, 1);
      }
      this.trains.push(this.place(next));
    });
  }
  /**
   * The train that stands at a stop next, handed over to the player.
   * @returns {{t: number, call: object, train: Train, k: number}} t: when it has just come in
   */
  book(dir, code, t) {
    const trip = this.trips[dir];
    const call = trip.calls.find((c) => c.stop.c === code);
    const deps = this.deps[dir];
    const k = Math.max(0, deps.findIndex((d) => d + call.in >= t)); // prettier-ignore
    return { t: deps[k] + call.in, call, k, train: this.make(dir, k, call.in) };
  }
  /** takes a trip out of the service because the player works it */
  give(dir, k) {
    (this.taken ??= new Set()).add(`${dir}:${k}`);
    const n = k * 2 + (dir > 0 ? 1 : 2);
    this.trains = this.trains.filter((x) => x.n !== n || x.dir !== dir);
  }
  /** the next departure of a direction from the turnback at or after t */
  nextTrip(dir, t) {
    const k = this.deps[dir].findIndex((d, i) => d >= t + TURNING && !this.taken?.has(`${dir}:${i}`));
    return k < 0 ? null : { k, dep: this.deps[dir][k], n: k * 2 + (dir > 0 ? 1 : 2) };
  }
  /** minutes until the next trains at a stop, for the displays. @returns {{dest: object, mins: number, secs: number}[]} */
  board(stop, dir, count = 3) {
    const trip = this.trips[dir];
    const call = trip.calls.find((c) => c.stop === stop);
    const dest = trip.calls.at(-1).stop;
    const secs = [];
    for (const x of this.trains) if (x.dir === dir && !x.rest && x.q < call.in + 1) secs.push(call.in - x.q);
    const last = Math.max(-1, ...secs);
    for (const d of this.deps[dir]) {
      const due = d + call.in - this.t;
      if (due > last + 40 && due > 0 && d + trip.from > this.t) secs.push(due);
      if (secs.length > count + 2) break;
    }
    const mine = this.player;
    if (mine && mine.dir === dir && (stop.s - mine.s) * dir > -5) secs.push(((stop.s - mine.s) * dir) / Math.max(mine.v * 0.7, 10));
    return secs
      .sort((a, b) => a - b)
      .slice(0, count)
      .map((q) => ({ dest, secs: q, mins: Math.max(0, Math.round(q / 60)) }));
  }
}
const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** how far the doors are open, by the seconds since the stop and until the departure */
export const doorsAt = (since, left) => Math.min(ramp(since, 1.2, 3.8), ramp(left, 1.5, 4.3));
