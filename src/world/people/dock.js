// A train at one edge of a platform: who gets down, who gets on, through which door, and when.
import { BUSY, FLOOR, MAX_DOORS, beforeHalt, boards, doorFolk, doorman, doorsOpen, doorway, gateOf, trainDoors } from './doors.js';
import { APART, M, enlist, stepTo, turn } from './walkers.js';
import { someone } from './wardrobe.js';
import { PH, rowAt } from '../platformShape.js';

const SIGHT = 170; // metres before the stop at which those who wait go to where the doors will be
const FRONT = -0.1; // just inside the door, measured from the platform's edge
const SECOND = -0.56;
const CLEAR = 0.52; // both feet on the platform
const QUEUE = 18; // places beside one door
const SHOWN = 0.55; // share of the real number of passengers that is drawn
const MOST = 8; // people getting down at one door
const P = {};
/** how many people are seen getting in: as many as found room, and those who only stepped out of the doorway to make way. Everybody, where nobody is left behind */
export const placesFor = ({ on, left }, staying) => (left ? Math.round(on * SHOWN) + staying.reduce((a, b) => a + b, 0) : Infinity);

export class Dock {
  /** @param {object} side platform edge from stations.js, @param {object} ground, @param {object} near, @param {string} code, @param {object} sim */
  constructor(side, ground, near, code, sim) {
    Object.assign(this, { side, ground, near, code, sim });
    this.t = null;
    this.door = new Float32Array(MAX_DOORS);
    this.fix = new Float32Array(MAX_DOORS);
    this.total = new Uint8Array(MAX_DOORS); // who comes out of each door
    this.staying = new Uint8Array(MAX_DOORS); // of them, how many only make way
    this.out = new Uint8Array(MAX_DOORS);
    this.leaving = new Uint8Array(MAX_DOORS * 2); // in the doorway now, by lane
    this.entering = new Uint8Array(MAX_DOORS * 2);
    this.crossing = new Uint8Array(MAX_DOORS * 2); // on the sill now, on the way out
    this.queue = new Uint8Array(MAX_DOORS);
    this.best = new Array(MAX_DOORS).fill(null);
    this.bestAt = new Float32Array(MAX_DOORS);
    this.clock = 0;
  }
  /** the train that is about to stop, stands or has just left here */
  find() {
    const { roads } = this.side;
    for (const road of roads)
      for (const s of road.line.tr || []) {
        const { t } = s;
        const n = t.stops[t.si];
        if (!n || n.c !== this.code || t.rake.kind !== 'emu') continue;
        if (n.p - t.p > SIGHT || t.p - n.p > 40) continue;
        if (t.path.piece(n.p).line === road.line) return this.begin(t, road, n);
      }
    return false;
  }
  begin(t, road, stop) {
    const pc = t.path.piece(stop.p);
    Object.assign(this, { t, road, stop: stop.p, way: road.line.dir, halted: false, counted: false, parting: false, base: (pc.s0 - pc.p0 - road.s0) * road.line.dir });
    this.q = trainDoors(t);
    this.lane = Math.min(0.31, this.q.width / 2 - 0.28);
    this.early = beforeHalt(t, this.code, this.sim.t / 60);
    this.boards = boards(t, this.code, this.sim.t / 60);
    this.last = t.si === t.stops.length - 1;
    this.gate = gateOf(t, road.sgn > 0 ? 1 : 0);
    this.gate.empty.fill(0);
    this.gate.way = this.way;
    this.out.fill(0);
    this.queue.fill(0);
    for (let i = 0; i < this.q.n; i++) this.fix[i] = this.bow(i, pc);
    this.places = t.pax > t.cap ? 0 : Infinity; // nobody jumps into a train that is jammed; once it stands it is known how many find room
    this.expect(this.last ? MOST : BUSY.has(this.code) ? 4 : 2);
    this.move(1, true);
    return true;
  }
  /** on a curve the doors are not where the distance along the track says: the difference for door i */
  bow(i, pc) {
    const s = pc.s0 + this.stop - this.q.back[i] - pc.p0;
    const { line } = this.road;
    if (s < 0 || s > line.len) return 0;
    line.at(s, P);
    const guess = this.base + (this.stop - this.q.back[i]) * this.way;
    let d = guess;
    for (let k = 0; k < 3; k++) {
      const r = rowAt(this.side.rows, d);
      d += (P.x - r.x) * r.tx + (P.y - r.y) * r.ty;
    }
    return Math.abs(d - guess) < 6 ? d - guess : 0;
  }
  /** shares out those who get down over the doors; the people standing in a doorway always step out, and some step back in */
  expect(each) {
    const front = doorway(this.t);
    for (let i = 0; i < this.q.n; i++) {
      const off = Math.min(MOST, Math.round(each * (0.5 + doorman(this.t, i, 0, 9))));
      this.total[i] = Math.max(off, front, this.out[i]);
      this.staying[i] = this.last ? 0 : Math.max(0, front - off);
    }
  }
  /** where the doors are now; `k` of the way from the last picture to this one */
  move(k, jump = false) {
    const now = this.base + this.t.p * this.way;
    const last = jump || Math.abs(now - this.front) > 8 ? now : this.front;
    const f = last + (now - last) * k;
    for (let i = 0; i < this.q.n; i++) this.door[i] = f - this.q.back[i] * this.way + this.fix[i];
    if (k === 1) this.front = now;
  }
  /** where door i will be when the train has stopped */
  final(i) {
    return this.door[i] + (this.halted ? 0 : Math.max(0, this.stop - this.t.p) * this.way);
  }
  /** across the platform from this edge, turned into the platform's own measure */
  o(d, e) {
    return this.side.far ? this.ground.width(d) - e : e;
  }
  e(d, o) {
    return this.side.far ? this.ground.width(d) - o : o;
  }
  /** is the platform long enough to be beside door i */
  beside(i) {
    return this.door[i] > this.ground.from + 0.9 && this.door[i] < this.ground.to - 0.9;
  }
  /** once per picture: what the train is doing. Returns false when it has gone. */
  watch(dt) {
    if (!this.t && !this.find()) return false;
    const { t } = this;
    const here = t.stops[t.si]?.p === this.stop;
    if (t.gone || Math.abs(t.p - this.stop) > SIGHT + 60) return this.end();
    if (t.state === 'dwell' && here && t.v < 0.05) this.halted = true;
    if (this.halted && !this.counted && t.lastX && here) {
      this.counted = true;
      this.expect((t.lastX.off * SHOWN) / this.q.n);
      this.places = placesFor(t.lastX, this.staying.subarray(0, this.q.n));
    }
    if (this.halted && (!here || t.v > 0.25)) this.parting = true;
    if (this.parting && (t.v > 2.4 || Math.abs(t.p - this.stop) > 14)) return this.end();
    this.open = doorsOpen(t, this.sim.t);
    this.gate.at = this.sim.t;
    this.clock -= dt;
    return true;
  }
  /** the train has gone: whoever wanted to board waits on */
  end() {
    for (const a of this.side.people) {
      if (a.held || a.m === M.inside) a.gone = true;
      else if (a.m === M.stage || a.m === M.enter) {
        a.m = M.come;
        a.door = -1;
        a.spot = null;
      } else if (a.m === M.aside) a.was = M.come;
    }
    this.t = null;
    return false;
  }
  /** can people use the doors at this moment, at up to these speeds */
  allowed(limit) {
    return this.open && (this.t.v < 0.05 || (!this.halted && this.t.v < limit));
  }
  /** counts who is in the doorways and brings the next ones to them */
  serve() {
    const { q, t } = this;
    this.leaving.fill(0);
    this.entering.fill(0);
    this.crossing.fill(0);
    for (const a of this.side.people) {
      if (a.door < 0 || a.gone) continue;
      if (a.m === M.cross && !a.inward) this.crossing[a.door * 2 + a.lane] = 1;
      if (a.m === M.inside || (a.m === M.cross && !a.inward)) this.leaving[a.door * 2 + a.lane]++;
      else if (a.m === M.enter || a.m === M.cross) this.entering[a.door * 2 + a.lane]++;
    }
    const near = this.halted ? this.open : t.v < this.early.off + 0.5 && this.early.off > 0;
    for (let i = 0; i < q.n; i++) {
      const left = this.total[i] - this.out[i];
      if (near && left > 0 && this.beside(i) && !this.parting) this.emerge(i, left);
      else if (left <= 0 && this.idle(i) && (this.queue[i] === 0 || this.parting)) this.gate.empty[i] = 0;
    }
    if (this.clock > 0) return;
    this.clock = 0.16;
    this.follow();
    if (!this.boards) return;
    this.callUp();
    if (!this.parting && (t.v > 0 || this.halted)) this.call();
  }
  idle(i) {
    return !(this.leaving[i * 2] + this.leaving[i * 2 + 1] + this.entering[i * 2] + this.entering[i * 2 + 1]);
  }
  /** with most people out, one half of the door is given to those getting on */
  split(i) {
    const left = this.total[i] - this.out[i] + this.leaving[i * 2] + this.leaving[i * 2 + 1];
    return left <= this.total[i] * 0.35 || (this.early.on > 0 && !this.halted && this.t.v < this.early.on + 0.4) || (this.halted && this.early.on > this.early.off);
  }
  /** the next person comes to the door from inside the coach */
  emerge(i) {
    const n = this.out[i];
    const lane = this.split(i) ? 0 : n % 2;
    if (this.leaving[i * 2 + lane] > 1 || this.entering[i * 2 + lane]) return;
    const e = n < 2 ? FRONT : SECOND;
    const lx = (lane ? 1 : -1) * this.lane;
    const d = this.door[i] + lx;
    if (this.near.hit(null, d, this.o(d, e), APART)) return;
    const front = n < 4;
    const who = front
      ? someone(doorman(this.t, i, this.road.sgn > 0 ? 1 : 0, n), doorFolk(this.t, i))
      : someone(Math.random(), this.t.form && doorFolk(this.t, i) === 'women' ? 'women' : undefined);
    const a = enlist(this.side, who, d, this.o(d, e), M.inside);
    Object.assign(a, { door: i, lane, lx, e, held: true, inward: false, limit: this.early.off * (0.72 + Math.random() * 0.28) });
    a.hd = this.side.far ? -Math.PI / 2 : Math.PI / 2;
    a.back = n >= this.total[i] - this.staying[i];
    this.out[i]++;
    this.leaving[i * 2 + lane]++;
    this.gate.empty[i] = 1;
    this.side.people.push(a);
    this.near.add(a);
  }
  /** trains do not stop to the centimetre: those who wait beside a door move with the place where it will be */
  follow() {
    for (const a of this.side.people) {
      if (a.m !== M.stage) continue;
      const d = this.final(a.door) + a.lx;
      if (Math.abs(d - a.td) > 0.06 && Math.abs(d - a.td) < 3 && this.ground.inside(d, a.to) === 0) a.td = d;
    }
  }
  /** of those beside each door the nearest goes next, if there is room in the doorway */
  callUp() {
    const { q } = this;
    if (this.places <= 0 || this.parting || !this.open || (!this.halted && !(this.early.on > 0 && this.t.v < this.early.on + 0.25))) return;
    this.best.fill(null);
    for (const a of this.side.people) {
      if (a.m !== M.stage || a.gone) continue;
      const s = Math.abs(a.d - this.door[a.door]) + this.e(a.d, a.o);
      if (!this.best[a.door] || s < this.bestAt[a.door]) {
        this.best[a.door] = a;
        this.bestAt[a.door] = s;
      }
    }
    for (let i = 0; i < q.n; i++) {
      const a = this.best[i];
      if (!a || !this.beside(i)) continue;
      const clear = this.total[i] <= this.out[i] && !(this.leaving[i * 2] + this.leaving[i * 2 + 1]);
      if (!clear && !(this.split(i) && !this.leaving[i * 2 + 1])) continue;
      const lane = clear && this.entering[i * 2] < this.entering[i * 2 + 1] ? 0 : 1;
      if (this.entering[i * 2 + lane] > 1 || this.places <= 0) continue;
      this.places--;
      a.m = M.enter;
      a.lane = lane;
      a.lx = (lane ? 1 : -1) * this.lane;
      a.limit = this.early.on * (0.7 + Math.random() * 0.3);
      a.time = 0;
      this.gate.empty[i] = 1;
    }
  }
  /** those who wait go and stand beside the nearest door, leaving its middle free */
  call() {
    const full = this.t.pax / this.t.cap;
    for (const a of this.side.people) {
      if ((a.m !== M.wait && a.m !== M.come) || a.skip === this.t) continue;
      if (Math.random() > (full > 0.96 ? 0.6 : 0.82)) {
        a.skip = this.t; // it does not go where they want to go
        continue;
      }
      let best = -1;
      let at = 9;
      for (let i = 0; i < this.q.n; i++) {
        const d = this.final(i);
        const s = Math.abs(d - a.d) + this.queue[i] * 0.12;
        if (s < at && d > this.ground.from + 0.9 && d < this.ground.to - 0.9) [best, at] = [i, s];
      }
      if (best < 0 || !this.join(a, best)) a.skip = this.t;
      else if (this.halted) return; // one by one as they come
    }
  }
  /** gives a the first free place beside door i */
  join(a, i) {
    const d0 = this.final(i);
    for (let k = this.queue[i]; k < QUEUE; k++) {
      const s = k % 2 ? 1 : -1;
      const col = (k >> 1) % 3;
      const d = d0 + s * (0.98 + 0.52 * col);
      const o = this.o(d, 0.82 + 0.54 * Math.floor(k / 6));
      if (this.ground.inside(d, o) > 0) continue;
      this.queue[i] = k + 1;
      if (a.spot) a.spot.taken = false;
      a.spot = null;
      a.m = M.stage;
      a.door = i;
      a.lx = d - d0;
      a.td = d;
      a.to = o;
      a.time = Math.random() * 1.2;
      return true;
    }
    return false;
  }
  /** those in the doorways are carried along by the train */
  carry() {
    for (const a of this.side.people) {
      if (!a.held) continue;
      a.d = this.door[a.door] + a.lx;
      a.o = this.o(a.d, a.e);
    }
  }
  /** one step of somebody who has to do with this train; returns true if it was dealt with */
  step(a, dt) {
    if (a.m === M.inside) this.waitInside(a, dt);
    else if (a.m === M.cross) this.cross(a, dt);
    else if (a.m === M.enter) this.approach(a, dt);
    else return false;
    return true;
  }
  shift(a, e) {
    const o = this.o(a.d, e);
    if (this.near.hit(a, a.d, o, APART)) return false;
    a.v = Math.abs(e - a.e);
    a.e = e;
    a.o = o;
    return true;
  }
  waitInside(a, dt) {
    a.v = 0;
    if (this.parting && a.e <= FRONT) {
      a.gone = true;
      return;
    }
    if (a.e < FRONT - 0.01) {
      // whoever is on the sill may have to step back
      if (!this.crossing[a.door * 2 + a.lane] && this.shift(a, Math.min(FRONT, a.e + 1.1 * dt))) a.v = 1.1;
      return;
    }
    if (!this.allowed(a.limit) || !this.beside(a.door)) return;
    // is the place where the feet will land free, and the next metre along which the train carries them?
    if (this.crossing[a.door * 2 + a.lane] || !this.wayClear(a, a.d)) return;
    a.m = M.cross;
    this.crossing[a.door * 2 + a.lane] = 1;
  }
  /** is the platform free along which the train will carry somebody on the sill? */
  wayClear(a, from) {
    const { v } = this.t;
    for (let x = 0; x <= v * 0.6 + 0.01; x += 0.3) {
      const d = from + this.way * x;
      if (this.near.hit(a, d, this.o(d, CLEAR), APART + 0.03) || this.ground.inside(d, this.o(d, CLEAR)) > 0) return false;
    }
    return true;
  }
  cross(a, dt) {
    const speed = a.inward ? 1.5 : 1.7 + this.t.v * 0.3;
    if (this.near.hit(a, a.d, a.o, APART) && this.t.v > 0) {
      // somebody is in the way of the moving train's step: back in at once
      const e = a.inward ? Math.max(SECOND, a.e - 0.3) : Math.min(a.e, FRONT);
      if (this.near.hit(a, a.d, this.o(a.d, e), APART)) return;
      a.e = e;
      a.o = this.o(a.d, a.e);
      if (!a.inward) a.m = M.inside;
      return;
    }
    const e = a.e + (a.inward ? -1 : 1) * speed * dt;
    if (this.shift(a, e)) a.v = speed;
    else a.v = 0;
    if (a.inward && a.e <= SECOND) a.gone = true;
    else if (!a.inward && a.e >= CLEAR) this.land(a);
  }
  /** on the platform, still as fast as the train: a few running steps along with it and away from the edge */
  land(a) {
    const { v } = this.t;
    a.held = false;
    a.m = M.run;
    a.v = Math.max(v, 1);
    a.limit = Math.max(v, a.pace);
    a.time = v > 0.6 ? 1 + v * 0.45 : 1.5;
    a.td = a.d + this.way * (v * v * 0.34 + v * 0.3) + (v < 0.3 ? (a.lane ? 0.25 : -0.25) : 0);
    a.to = this.o(a.td, v > 0.6 ? 1.05 : Math.min(2.5, this.ground.width(a.d) * 0.5));
    if (v > 0.6) a.hd = this.way > 0 ? 0 : Math.PI;
  }
  /** to the door, beside it while it still rolls, and in */
  approach(a, dt) {
    const d = this.door[a.door] + a.lx;
    const e = this.e(a.d, a.o);
    a.time += dt;
    const { v } = this.t;
    if (this.parting && (v > 1.2 || Math.abs(a.d - d) > 0.5)) {
      a.m = M.come;
      a.door = -1;
      return;
    }
    if (Math.abs(a.d - d) < 0.13 && e < 0.66 && (this.allowed(a.limit) || (this.parting && this.open))) {
      if (this.near.hit(a, d, this.o(d, 0.2), APART) || (v > 0.05 && !this.wayClear(a, d))) {
        a.v = 0;
        return;
      }
      const o = this.o(d, Math.min(e, 0.55));
      if (this.near.hit(a, d, o, APART)) return;
      Object.assign(a, { held: true, inward: true, m: M.cross, d, o, e: Math.min(e, 0.55) });
      return;
    }
    a.td = d + this.way * v * 0.12;
    a.to = this.o(a.td, 0.56);
    stepTo(this.near, this.ground, a, Math.max(1.15, a.pace * 0.95) + v * 1.15, dt);
    if (a.v < 0.1) turn(a, this.side.far ? Math.PI / 2 : -Math.PI / 2, dt);
  }
  /** height of the feet over the platform on the way across the sill */
  sill(a) {
    const k = Math.max(0, Math.min(1, (0.24 - a.e) / 0.32));
    return a.held ? (FLOOR - PH) * k : 0;
  }
}
