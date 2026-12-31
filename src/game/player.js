// The train you drive: handle, brakes, doors, AWS, station stops, collisions, scoring.
import { inEachOthersWay } from '../sim/branch.js';
import { withRails } from '../sim/lent.js';
import { BUFFERS, Train } from '../sim/traffic.js';
import { leadsTo } from '../world/routeLights.js';
import { accel } from '../sim/physics.js';
import { NOTCHES } from '../sim/notches.js';
import { platEnds } from '../sim/network.js';
import { findContact, impact, overturnSpeed } from '../sim/collision.js';
import { isEmpty, settling, takeOver } from '../sim/empties.js';
import { Drive, Notching, Pilot, stopCurve, tuned } from './handle.js';

const KMH = 3.6,
  RED = 0,
  YEL = 1;
const HOLD = -0.5; // brake kept on while standing
const BELL = 75; // seconds after stopping at which the guard of a local rings at the latest, even when the train is before its time
const NEAR_MARK = 1; // metres from the mark at which the autopilot simply holds the brake
export { NOTCHES };
const NEAR_ENOUGH = 160; // metres from the stopping mark at which a train still counts as in at its last station

const endWords = (trip) => {
  if (trip.at) return 'Change ends here: the train goes on in the other direction.';
  if (!isEmpty(trip)) return 'All passengers are off. End of the run.';
  return trip.nx ? 'The rake is in. People are getting on.' : 'The rake is put away for the night.';
};
export class Player {
  constructor(sim, trip, o) {
    this.sim = sim;
    this.o = { aws: false, auto: false, feel: 'quick', ...o };
    const t = (this.t = new Train(sim, trip, { rake: o.rake, cars: o.cars }));
    t.player = true;
    t.rake = tuned(t.rake, this.o.feel);
    t.si = Math.max(0, Math.min(t.stops.length - 2, o.startStop || 0));
    t.p = t.stops[t.si].p;
    t.state = 'dwell';
    t.sync();
    this.clearSpot();
    sim.trains.push(t);
    t.span(t.spans);
    sim.mark();
    if (t.si > 0) sim.preload(t);
    if (o.aboard) t.pax = o.aboard; // who stayed on when the train changed direction
    this.board();
    Object.assign(this, {
      lever: 0,
      power: 0,
      brake: 0,
      emergency: false,
      doors: true,
      lights: 1,
      wiper: 0,
      horn: false,
      awsWarn: null,
      awsLimit: null,
      trip: null,
      crashed: null,
      finished: false,
      comfort: 100,
      jerk: 0,
      dist: 0,
      energy: 0,
      score: { stops: 0, late: 0, accuracy: [], spad: 0, over: 0, aws: 0, missed: 0 },
    });
    t.doorsOpen = true;
    this.events = [];
    this.vents = 0; // times the brake pipe was thrown open; its sound follows this count
    this.drive = new Drive();
    this.notching = new Notching();
    this.pilot = new Pilot();
    this.prevA = 0;
    this.lastSg = t.sg;
    this.ready = false;
    this.guard = false;
    this.redWait = 0;
    this.still = this.off = this.riders = 0;
    this.buffer = this.bufferAt();
  }
  /** a train at the station it starts from: people get on until it is due out */
  board() {
    const { t, sim } = this;
    sim.arrive(t);
    t.dwellEnd = Math.max(sim.t + 25, t.stops[t.si].d);
    sim.stats.stops--;
  }
  /** nobody else may be standing where the player starts, or already be on the way into that platform */
  clearSpot() {
    const s = withRails(this.t.span([]));
    const { points } = this.sim;
    const across = points.crossedAhead(this.t, s);
    for (const j of across) if (j.owner.v < 0.1 && !this.onPoints(j)) points.free(j); // still before its signal: it asks again and waits
    const crossing = new Set(across.map((j) => j.owner).filter(Boolean));
    const loops = s.map((a) => a.line).filter((l) => l.loop);
    const mine = (l) => loops.some((x) => x === l || x.twin === l);
    const inTheWay = (o) => {
      if (crossing.has(o) || inEachOthersWay(this.sim, this.t, o)) return true;
      if (o.path.jn.some((j) => j.j.owner === o && mine(j.j.B))) return true;
      return withRails(o.span([])).some((a) => mine(a.line) || s.some((b) => a.line === b.line && a.a - 260 < b.b && b.a - 120 < a.b));
    };
    const gone = new Set(this.sim.trains.filter(inTheWay));
    for (const o of gone) this.sim.points.forget(o);
    this.sim.trains = this.sim.trains.filter((o) => !gone.has(o));
  }
  /** has the train that the points are set for reached them? */
  onPoints(j) {
    const q = j.owner.path.jn.find((x) => x.j === j);
    return !q || j.owner.p > (q.sig ? q.sig.p : q.p - 60) + 1;
  }
  bufferAt() {
    const c = this.t.stops.at(-1).c;
    if (!BUFFERS.has(c)) return Infinity;
    const p = this.t.path.pOf(c);
    return p + platEnds(c, this.t.path.piece(p).line)[1] + 3;
  }
  emit(type, data = {}) {
    if (type === 'dump') this.vents++;
    else this.events.push({ type, ...data });
  }
  get next() {
    return this.t.stops[this.t.si];
  }
  get limit() {
    const t = this.t,
      L = t.path.lim;
    let i = t.lm,
      v = 99;
    const tail = t.p - t.len;
    while (i >= 0) {
      v = Math.min(v, L[i].v);
      if (L[i].p <= tail) break;
      i--;
    }
    const r = this.sim.tsr(t);
    if (r && r.d <= 0) v = Math.min(v, r.v / KMH);
    return Math.min(v, t.rake.maxV / KMH) * KMH;
  }
  /** why the limit is lower than the line would allow, in a word or two, or '' */
  get limitWhy() {
    const t = this.t;
    if (t.path.jn.some((q) => t.p > q.p - 5 && t.p - t.len < q.end)) return 'over the points';
    const r = this.sim.tsr(t);
    return r && r.d <= 0 && r.v < this.limit + 1 ? 'caution' : '';
  }
  get limitAhead() {
    const t = this.t,
      L = t.path.lim,
      now = this.limit;
    for (let i = t.lm + 1; i < L.length && L[i].p - t.p < 900; i++) if (L[i].v * KMH < now - 2) return { v: Math.round(L[i].v * KMH), d: L[i].p - t.p };
    const r = this.sim.tsr(t);
    return r && r.d > 0 && r.v < now ? { v: r.v, d: r.d } : null;
  }
  get signal() {
    const t = this.t,
      q = t.path.sig[t.sg];
    return q ? { q, d: q.p - t.p, asp: this.sim.aspect(t, t.sg), no: q.g.no, kind: q.g.kind, div: q.j ? leadsTo(q.j.j) : 0 } : null;
  }

  update(dt, keys) {
    const t = this.t,
      sim = this.sim;
    if (this.crashed) {
      this.wreckage(dt);
      return;
    }
    if (this.o.auto) this.autopilot(dt);
    else this.handle(dt, keys);
    if (this.emergency) {
      this.lever = -1;
      if (t.v < 0.01 && keys.w) {
        this.emergency = false;
        this.lever = 0;
      }
    }
    const dwell = t.state === 'dwell',
      interlock = this.doors && t.rake.autoDoors;
    const r = t.rake;
    const { power, brake } = this.drive.step(r, this.lever, t.v, { blocked: interlock, emergency: this.emergency }, dt);
    Object.assign(this, { power, brake });
    const g = t.path.grade(t.p - t.len / 2),
      k = t.path.curv(t.p - t.len / 3),
      f = accel(r, t.cars, t.pax, t.v, this.power, this.brake, g, k, sim.o.wet);
    this.slip = f.slip;
    let a = f.a;
    const v0 = t.v;
    t.v = Math.max(0, t.v + a * dt);
    if (t.v === 0 && a < 0) {
      a = v0 > 0 ? a : 0;
    }
    if (t.v < 0.03 && this.brake > 0.05 && this.power === 0) t.v = 0;
    t.p += t.v * dt;
    t.a = a;
    t.sway = Math.min(0.008, t.v * 0.00028);
    this.dist += t.v * dt;
    this.jerk += (Math.abs(a - this.prevA) / Math.max(dt, 0.004) - this.jerk) * Math.min(1, dt * 2);
    this.prevA = a;
    if (this.jerk > 2.2) this.comfort = Math.max(0, this.comfort - dt * 2.5);
    t.sync();
    t.span(t.spans);
    this.signals(dt);
    this.stations(dt, dwell);
    this.speeding(dt);
    this.contact();
  }
  /** tap W or S for one notch, hold to run through them; X shuts off */
  handle(dt, keys) {
    if (keys.x) this.lever = 0;
    const at = Math.round(this.lever * NOTCHES);
    const to = this.notching.step(keys.w ? 1 : keys.s ? -1 : 0, at, dt);
    if (to !== at) this.setNotch(to);
  }
  setNotch(n) {
    const k = Math.max(-NOTCHES, Math.min(NOTCHES, Math.round(n)));
    if (this.emergency && this.t.v < 0.01) this.emergency = false;
    const was = this.lever;
    this.lever = k / NOTCHES;
    if (was !== this.lever) this.emit('notch');
  }
  autopilot(dt) {
    const t = this.t,
      sim = this.sim;
    if (this.awsWarn) this.ack();
    if (this.emergency && t.v < 0.01) {
      this.emergency = false;
    }
    if (t.state === 'dwell') {
      this.lever = HOLD;
      if (this.ready && this.doors && t.rake.autoDoors) this.toggleDoors();
      if (this.ready && (!this.doors || !t.rake.autoDoors) && this.next && (!this.signal || this.signal.d > 25 || this.signal.asp > 0)) this.depart();
      return;
    }
    const togo = this.next ? this.next.p - t.p : Infinity;
    const allowed = togo > -20 ? Math.min(sim.allowed(t, 0.5), stopCurve(togo - 0.3)) : sim.allowed(t, 0.5);
    const held = (togo < NEAR_MARK && togo > -20 && t.v < 0.6) || (allowed < 0.2 && t.why !== 'stop');
    this.lever = held ? Math.max(HOLD, Math.min(0, this.lever) - 2.4 * dt) : this.pilot.step(t.rake, t.v, allowed, this.lever, dt);
  }
  signals(dt) {
    const t = this.t,
      sim = this.sim,
      S = t.path.sig;
    // passed a signal: judge it on what it showed a moment before
    if (t.sg > this.lastSg) {
      for (let i = this.lastSg; i < t.sg; i++) this.passed(S[i], this.seen?.i === i ? this.seen.asp : 3);
      this.lastSg = t.sg;
    }
    const q = S[t.sg];
    if (q && q.p - t.p > 0.5) {
      const asp = sim.aspect(t, t.sg);
      this.seen = { i: t.sg, asp };
      const d = q.p - t.p;
      if (asp <= YEL && d < 420 && this.warned?.g !== q.g && t.v > 2) {
        this.warned = q;
        if (this.o.aws) this.awsWarn = { t: 4, asp };
        this.emit(this.o.aws ? 'aws' : 'caution', { asp, no: q.g.no });
      }
    }
    if (this.awsWarn) {
      this.awsWarn.t -= dt;
      if (this.awsWarn.t < 0) {
        this.awsWarn = null;
        this.penalty('AWS not acknowledged within 4 seconds', 'aws');
      }
    }
    if (this.awsLimit) {
      this.awsLimit.d += t.v * dt;
      const c = this.awsLimit,
        v = c.d < 290 ? 77.5 - (39.5 * c.d) / 290 : 38,
        now = sim.aspect(t, t.sg);
      if (now > YEL || c.d > 1500) this.awsLimit = null;
      else if (this.o.aws && t.v * KMH > v + 4) {
        this.awsLimit = null;
        this.penalty('AWS brake: too fast after a yellow signal', 'aws');
      }
    }
    if (q && t.v < 0.05 && this.seen?.asp === RED && q.p - t.p < 60) this.redWait += dt;
    else if (t.v > 1) this.redWait = 0;
  }
  passed(q, asp) {
    const t = this.t;
    if (asp === YEL) {
      this.awsLimit = { d: 0 };
      return;
    }
    if (asp !== RED) {
      this.awsLimit = null;
      return;
    }
    if (q.g.kind === 'A' && this.redWait > 60 && t.v * KMH <= 16) {
      this.emit('msg', { kind: 'info', text: `Passed automatic signal ${q.g.no} at red after waiting. Stay under 15 km/h.` });
      return;
    }
    this.score.spad++;
    this.emit('spad', { no: q.g.no, v: t.v * KMH });
    this.emit('msg', { kind: 'alert', text: `Signal ${q.g.no} passed at danger, ${Math.round(t.v * KMH)} km/h` });
    if (this.o.aws && t.v * KMH > 15) this.penalty(null, 'spad');
  }
  penalty(text, why) {
    this.emergency = true;
    if (why === 'aws') this.score.aws++;
    if (text) this.emit('msg', { kind: 'alert', text });
    this.emit('dump');
  }
  ack() {
    if (this.awsWarn) {
      this.awsWarn = null;
      this.emit('ack');
    }
  }
  speeding(dt) {
    const over = this.t.v * KMH - this.limit;
    if (over > 5) {
      this.score.over += dt;
      if (!this.overMsg) {
        this.overMsg = true;
        this.emit('msg', { kind: 'warn', text: `Over the limit: ${Math.round(this.limit)} km/h here` });
      }
    } else if (over < 0) this.overMsg = false;
  }
  stations(dt, dwell) {
    const t = this.t,
      sim = this.sim,
      n = this.next;
    if (!n) return;
    const last = t.si >= t.stops.length - 1;
    if (dwell && last) return this.emptying(dt);
    if (dwell) {
      if (!this.ready && sim.t >= t.dwellEnd) {
        this.ready = true;
        this.emit('guard');
      }
      if (t.v > 0.5) {
        if (!this.ready) {
          this.emit('msg', { kind: 'warn', text: 'Left before the guard’s two bells' });
          this.comfort = Math.max(0, this.comfort - 8);
        }
        this.depart();
      }
      return;
    }
    const d = n.p - t.p;
    if (!n.called && d < Math.min(Math.max(420, t.v * 42), t.stops[t.si - 1] ? (n.p - t.stops[t.si - 1].p) * 0.72 : 1200)) {
      n.called = true;
      if (!isEmpty(t.trip)) this.emit('announce', { stop: n, last: last && !t.trip.at }); // a train that only changes direction there does not end
    }
    this.still = t.v < 0.05 ? this.still + dt : 0;
    // at the end of the line a train that stopped somewhat short or long is in all the same
    if (t.v < 0.05 && (Math.abs(d) < 30 || (last && Math.abs(d) < NEAR_ENOUGH && this.still > 6))) {
      this.riders = t.pax;
      this.off = 0;
      sim.arrive(t);
      if (!last && !t.express) t.dwellEnd = Math.min(t.dwellEnd, sim.t + BELL);
      if (last) t.pax = this.riders; // they get off one by one, see emptying()
      t.state = 'dwell';
      this.ready = false;
      const err = Math.abs(d);
      this.score.stops++;
      this.score.accuracy.push(err);
      if (n.late > 0) this.score.late += n.late;
      this.emit('arrived', { stop: n, err, d });
      if (!t.rake.autoDoors) {
        this.doors = true;
        t.doorsOpen = true;
      } else {
        t.doorsOpen = false;
        this.doors = false;
        if (this.o.auto) this.toggleDoors();
        else t.dwellEnd += 5;
      }
      this.t.doorWait = t.rake.autoDoors && !this.o.auto;
      return;
    }
    if (d < (last ? -NEAR_ENOUGH : -70)) {
      this.score.missed++;
      this.emit('msg', { kind: 'alert', text: `Missed the stop at ${sim.net.stations[n.c].n}` });
      t.si++;
      if (t.si >= t.stops.length) {
        t.si = t.stops.length - 1;
        this.finished = true;
        this.emit('finish');
      }
    }
  }
  /** the last stop: the run is over when everybody has got off, and nobody can before the doors are open */
  emptying(dt) {
    const t = this.t;
    if (this.finished || t.doorWait || !(this.doors || t.doorsOpen)) return;
    this.off += dt;
    if (isEmpty(t.trip) && t.v < 0.05 && this.off >= settling(t) && this.takeOver()) return;
    const need = Math.max(20, t.minDwell - t.arr);
    if (!t.trip.at) t.pax = Math.round(this.riders * Math.max(0, 1 - this.off / need) ** 1.3);
    if (this.off < need) return;
    this.finished = true;
    this.ready = true;
    this.emit('msg', { kind: 'clear', text: endWords(t.trip) });
    this.emit('finish');
  }
  /** the empty rake is in: from now on it is the train it forms, and the run goes on with that @returns {boolean} */
  takeOver() {
    const { sim, t: from } = this;
    const t = takeOver(sim, from);
    if (!t) return false;
    Object.assign(t, { player: true, rake: from.rake, doorsOpen: from.doorsOpen });
    t.sync();
    t.span(t.spans);
    this.t = t;
    sim.mark();
    this.board();
    Object.assign(this, { ready: false, redWait: 0, still: 0, off: 0, riders: 0, lastSg: t.sg, awsWarn: null, awsLimit: null, seen: undefined, warned: undefined });
    this.pilot = new Pilot();
    this.buffer = this.bufferAt();
    this.emit('becomes', { from, turned: from.dir !== t.dir });
    return true;
  }
  depart() {
    const t = this.t;
    if (t.si >= t.stops.length - 1) return;
    t.state = 'run';
    t.si++;
    this.ready = false;
    if (!t.rake.autoDoors) {
      this.doors = false;
    }
    t.doorsOpen = false;
    this.emit('depart', { stop: this.next });
  }
  toggleDoors() {
    const t = this.t;
    if (!t.rake.autoDoors) {
      this.emit('msg', { kind: 'info', text: 'This rake has open doorways. Nothing to work.' });
      return;
    }
    if (t.v > 0.1) {
      this.emit('msg', { kind: 'warn', text: 'Stop before opening the doors' });
      return;
    }
    this.doors = !this.doors;
    t.doorsOpen = this.doors;
    if (this.doors && t.doorWait) {
      t.doorWait = false;
      t.dwellEnd = Math.max(t.dwellEnd, this.sim.t + 14);
    }
    this.emit('doors', { open: this.doors });
  }
  /* ---------- when it goes wrong ---------- */
  contact() {
    const t = this.t,
      sim = this.sim,
      trains = sim.beside ? [...sim.trains, ...sim.beside()] : sim.trains, // a train of another railway is as hard as one of the own
      hit = t.v > 0.02 || trains.some((o) => o !== t && o.v > 0.1) ? findContact(t, trains) : null;
    if (hit && !(this.lastHit === hit.other && t.v < 0.4 && hit.other.v < 0.4)) {
      const r = impact(t, hit);
      if (r.closing < 1.5) {
        if (t.v > 0.02) t.v = Math.min(t.v, 0.02);
        this.lastHit = hit.other;
        return;
      }
      const o = hit.other;
      t.v = r.v1;
      o.v = Math.max(0, r.v2);
      this.lastHit = o;
      o.hold = sim.t + 1e6;
      if (r.severity === 'buffer contact') {
        this.emit('bump', r);
        this.emit('msg', { kind: 'warn', text: `Buffers touched train ${o.id} at ${r.closing.toFixed(0)} km/h` });
        o.hold = sim.t + 60;
        return;
      }
      this.crash({ ...r, what: `${hit.kind} collision with ${o.trip.nm || 'local'} ${o.id}`, other: o, head: hit.part < 20 });
      return;
    }
    if (t.p > this.buffer) {
      const e = (0.5 * t.v * t.v * (t.rake.tarePerCar * t.cars + t.pax * 0.062)) / 1000;
      t.p = this.buffer;
      if (t.v * KMH > 5)
        this.crash({
          v1: 0,
          closing: t.v * KMH,
          energy: e,
          crush: Math.min(20, e / 3),
          g: (t.v * t.v) / (2 * Math.max(0.6, e / 3)) / 9.81,
          severity: 'buffer-stop collision',
          derail: t.v > 7,
          what: 'Ran into the buffer stop',
        });
      t.v = 0;
      return;
    }
    for (const off of [10, t.len * 0.3]) {
      const vo = overturnSpeed(t.path.curv(t.p - off), t.path.at(Math.max(0, t.p - off), {}).roll || 0);
      if (t.v > vo) {
        this.crash({
          v1: t.v * 0.6,
          closing: t.v * KMH,
          energy: 0.4,
          crush: 1,
          g: 1,
          severity: 'derailment',
          derail: true,
          what: `Overturned on a curve at ${Math.round(t.v * KMH)} km/h; the limit was ${Math.round(this.limit)}`,
        });
        return;
      }
    }
  }
  crash(c) {
    const t = this.t;
    this.crashed = { ...c, t: 0 };
    this.lever = -1;
    this.emit('crash', c);
    const s = Math.min(1, c.closing / 75) * (c.derail ? 1 : 0.15);
    const mk = (from, dir) => {
      const w = {
        k: 0,
        f: (off) => {
          const d = from === 'head' ? off : Math.max(0, w.len - off),
            n = Math.round(d / 21),
            e = Math.exp(-d / 58) * w.k * s,
            z = n % 2 ? 1 : -1;
          return { side: z * e * 2.6 * dir, roll: z * e * 0.42, yaw: z * e * 0.34, push: -e * Math.min(9, c.crush) * dir, lift: n < 2 ? e * 0.9 : 0 };
        },
        len: 0,
      };
      return w;
    };
    t.wreck = mk('head', 1);
    t.wreck.len = t.len;
    if (c.other) {
      c.other.wreck = mk(c.head ? 'head' : 'tail', c.head ? 1 : -1);
      c.other.wreck.len = c.other.len;
    }
  }
  wreckage(dt) {
    const c = this.crashed,
      t = this.t;
    c.t += dt;
    const dec = c.derail ? 3.6 : 1.4;
    t.v = Math.max(0, t.v - dec * dt);
    t.p += t.v * dt;
    if (c.other) {
      c.other.v = Math.max(0, c.other.v - dec * dt);
      c.other.p += c.other.v * dt;
    }
    const k = 1 - Math.exp(-c.t * 2.2);
    t.wreck.k = k;
    if (c.other) c.other.wreck.k = k;
    t.sync();
    t.span(t.spans);
  }
  report() {
    const s = this.score,
      acc = s.accuracy.length ? s.accuracy.reduce((a, b) => a + b, 0) / s.accuracy.length : 0,
      late = Math.max(0, this.t.delay) / 60;
    const pts = Math.max(
      0,
      Math.round(
        100 -
          Math.min(30, late * 3) -
          Math.min(20, acc * 2) -
          s.spad * 25 -
          s.aws * 6 -
          Math.min(20, s.over / 6) -
          s.missed * 12 -
          (100 - this.comfort) * 0.15 -
          (this.crashed ? 60 : 0),
      ),
    );
    return { ...s, pts, acc, late, comfort: Math.round(this.comfort), km: this.dist / 1000 };
  }
}
