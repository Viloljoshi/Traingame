// Whole-railway simulation. SI units; time in seconds of the day.
import { partRailways } from './shared.js';
import { lentRails, withRails } from './lent.js';
import { givePlatforms } from './platforming.js';
import { touchesNeighbour, wellAway } from './throat.js';
import { endOf, survey } from './survey.js';
import { RAKE_1010, workedBy1010 } from './rake1010.js';
import { APART, Interlocking, LEAVES } from './junctions.js';
import { lateToday } from './lateness.js';
import { Path, platEnds } from './network.js';
import { RAKES } from './rakes.js';
import { accel } from './physics.js';
import { roomIn } from './load.js';
import { Demand } from './pax.js';
import { rng } from './random.js';
import { crushAt, holdFor, nodesOf } from './nodes.js';
import { atBest, dawdle, makesWay, runTime } from './timekeeping.js';
import { facesAnother } from './branch.js';
import { awaited, bedsDown, comesEmpty, goesOnAs, handOver, inTheWay, isEmpty, leavesAt, oneRake, outAt, settling } from './empties.js';
export { rng };
const TO_EDGE = 3 * 3600; // seconds after its last call within which an express is surely off the map: from Dadar to the ghats, held up on the way
const TERM = new Set(['CSMT', 'CCG', 'KHPI', 'KSRA', 'VR', 'PNVL']); // elsewhere, starting and terminating rakes use bays/sidings and only call briefly at the running platform
const V = (k) => k / 3.6;
const RED = 0,
  YEL = 1,
  DYE = 2;
export const inPeak = (m) => (m > 440 && m < 680) || (m > 1010 && m < 1270);
const TO_SIDINGS = 850; // metres an empty rake runs on beyond its last platform before it turns off
const HOLDING = [80, 0.5]; // metres to spare, and the braking in m/s2 a driver must be able to stop with before a signal is kept red for them
const SHORT_LINK = 6000; // metres: nothing goes wrong on lines shorter than this, the link to Vashi for one
const LEAD = 165; // seconds a train stands at its first station before it leaves
const OVERDUE = [300, 3]; // seconds after its time from which on a train that found no room is only tried again every few seconds
const LINE_NAMES = {
  DS: 'Down slow',
  US: 'Up slow',
  DF: 'Down fast',
  UF: 'Up fast',
  D5: '5th',
  U6: '6th',
  DM: 'Down Harbour',
  UM: 'Up Harbour',
  DA: 'Down Goregaon',
  UA: 'Up Goregaon',
  DT: 'Down Trans-Harbour',
  UT: 'Up Trans-Harbour',
  DV: 'Down Vashi link',
  UV: 'Up Vashi link',
};
/** where the tracks go under water when it pours */
const FLOODS = {
  CR: ['MSD', 'SION', 'CLA', 'VVH', 'TNA', 'DIVA'],
  WR: ['DDR', 'PBHD', 'BA', 'NIG', 'BSR', 'NSP'],
  HB: ['MSD', 'VDLR', 'GTBN', 'CHF', 'CLA', 'TKNG', 'KCE'],
};
/** termini where the line ends at a buffer stop just beyond the platform */
export const BUFFERS = new Set(['CSMT', 'CCG', 'KHPI']);
const sizeOf = (trip) => roomIn(RAKES[trip.r], trip.c);

/**
 * Where the head of a train halts at a station or on a siding.
 * @param {Path} path @param {string} code @param {number} len metres of train @param {boolean} [buffer] whether the track ends there
 * @returns {number} metres along the path
 */
export function haltAt(path, code, len, buffer = false) {
  const p = path.pOf(code);
  const [begin, close] = [path.pc[0], path.pc.at(-1)];
  const rails = [begin.p0 - begin.s0 + len + 2, close.p0 - close.s0 + close.line.len - 3]; // the whole train stands on track
  const { line } = path.piece(p);
  const [back, front] = platEnds(code, line);
  // on a siding the signal at the end is red for a train that stays: it has to be there before it stops for that
  const stand = p + Math.min(buffer || line.yard ? front - 3 : front + 8, Math.max(buffer && line.yard ? front : len / 2, len - back - 8)); // up to the buffer, so that the points behind are free
  return Math.max(rails[0], Math.min(rails[1], stand));
}
export class Train {
  constructor(sim, trip, o = {}) {
    this.trip = trip;
    const special = sim.by1010.has(trip.n) && (!o.rake || o.rake === 'siemens');
    this.rakeId = o.rake || (special ? 'siemens' : trip.r);
    this.rake = RAKES[this.rakeId];
    if (special) this.unit = RAKE_1010;
    this.cars = o.cars || trip.c;
    this.len = this.cars * this.rake.carLen + (this.rake.kind === 'loco' ? 21 : 0);
    const X = trip.k === 'X';
    const last = trip.l.at(-1);
    this.end = endOf(trip);
    this.from = trip.l[0][1];
    this.path = sim.pathFor(trip, this.end);
    this.placeStops(sim);
    this.express = X;
    this.p = this.stops[0].p;
    this.v = 0;
    this.a = 0;
    this.si = 0;
    this.state = 'dwell';
    this.dwellEnd = this.stops[0].d;
    this.pax = X ? this.cars * 60 : 0;
    Object.assign(this, X ? { cap: this.cars * 75 || 1, jam: this.cars * 75 || 1 } : roomIn(this.rake, this.cars));
    this.delay = sim.behind?.get(trip.n) || 0;
    this.id = trip.n;
    this.sys = trip.sys;
    this.dir = trip.dir;
    this.sg = 0;
    this.lm = 0;
    this.wait = 0;
    this.stuck = 0;
    this.hold = 0;
    this.gone = false;
    this.power = 0;
    this.brake = 0;
    this.endP = X ? (this.path.pOf(last[1]) ?? this.path.len) + 200 : null;
    this.board = 0;
    this.spans = [];
  }
  /** where on its way the train halts, and at which platforms; what has been noted at a stop stays */
  placeStops(sim) {
    const { trip } = this;
    const known = new Map((this.stops || []).map((s) => [s.c, s])); // the same objects go on: the driver's list of stops holds them too
    this.stops = trip.s.flatMap(([c, a, d]) => {
      const p = this.path.pOf(c);
      if (p === null) return [];
      const buffer = c === this.end && (BUFFERS.has(c) || this.path.pc.at(-1).line.bay > 0);
      const pf = sim.net.platform(this.path.piece(p).line, c);
      const now = { c, p: haltAt(this.path, c, this.len, buffer), a: a * 60, d: (d ?? a) * 60, pf };
      return [known.has(c) ? Object.assign(known.get(c), now, { line: undefined }) : { ...now, late: null }];
    });
  }
  dest() {
    return this.trip.to;
  }
  next() {
    return this.stops[this.si];
  }
  sync() {
    const S = this.path.sig;
    while (this.sg < S.length && S[this.sg].p <= this.p) this.sg++;
    const L = this.path.lim;
    while (this.lm + 1 < L.length && L[this.lm + 1].p <= this.p) this.lm++;
  }
  span(out) {
    out.length = 0;
    const t = this.p - this.len;
    for (const c of this.path.pc) {
      const a = c.p0,
        b = c.p0 + c.s1 - c.s0;
      const nx = this.path.pc[this.path.pc.indexOf(c) + 1];
      const over = nx ? nx.bl : 0;
      const lo = Math.max(t, a),
        hi = Math.min(this.p, b + over);
      if (hi >= lo) out.push({ line: c.line, a: c.s0 + lo - a, b: c.s0 + hi - a, t: this });
    }
    return out;
  }
}
export class Sim {
  constructor(net, trips, o) {
    this.net = net;
    this.o = { chaos: 1, wet: false, day: 0, seed: 7, ...o };
    this.sys = o.sys;
    this.t = o.t0 * 60;
    this.rand = rng(this.o.seed);
    this.trains = [];
    this.events = [];
    this.msgs = [];
    this.pathCache = new Map();
    this.stats = { done: 0, delaySum: 0, stops: 0, onTime: 0, maxDelay: 0 };
    if (!o.joined) partRailways(net);
    survey(net, trips, o.sys);
    this.lines = [...Object.values(net.lines), ...net.lent].filter((l) => l.sys === o.sys);
    for (const l of this.lines) {
      l.occ.fill(0);
      l.hold.fill(0);
      l.sig.forEach((g) => {
        g.fail = false;
        g.apr = 0;
      });
    }
    this.points = new Interlocking(this);
    const running = trips.filter((t) => t.sys === o.sys && (t.d >> this.o.day) & 1);
    const today = running.filter((t) => !isEmpty(t));
    this.staying = new Map(); // number of the second part of such a train -> the passengers who stay on board
    this.demand = new Demand(net, this.o.day > 4, today);
    this.under = this.demand.before(today, this.t / 60, sizeOf); // the trains that are on their way when the game starts
    this.by1010 = workedBy1010(today, this.o.seed, o.skip);
    this.today = today;
    this.behind = lateToday(today, this.o.seed, this.o.chaos); // expresses that run late, in seconds
    this.trips = running.filter((t) => t.n !== o.skip && !(o.skip && oneRake(t) && t.nx === o.skip));
    this.queue = [];
    this.waits = new Set(); // trips that wait for their rake
    this.keepForPlayer(running.find((t) => t.n === o.skip));
    this.acc = 0;
    this.nextEvent = this.t + 240 + this.rand() * 400;
    this.prepare();
  }
  /** what the player's rake does after this trip, no other rake may do @param {object} [own] the trip the player drives */
  keepForPlayer(own) {
    const other = goesOnAs(own);
    const next = other && this.trips.find((t) => t.n === other);
    this.after = next && (isEmpty(own) || isEmpty(next)) ? next : undefined;
    this.trips = this.trips.filter((t) => t !== next);
    this.queue = this.queue.filter(([, t]) => t !== next);
  }
  /** every sort of rake due out in the next few hours, as [id, rake] */
  kinds(hours = 3) {
    const now = this.t / 60;
    const due = this.trips.filter((t) => t.s.at(-1)[1] > now && t.s[0][1] < now + hours * 60).map((t) => t.r);
    return [...new Set([...due, ...this.trains.map((t) => t.rakeId)])].map((id) => [id, RAKES[id]]);
  }
  pathFor(trip, end) {
    return new Path(this.net, trip.l, [trip.l[0][1]], end, trip.l[0][1]);
  }
  /** the way of a train over other tracks than those of the timetable */
  pathOver(legs, { trip, end }) {
    return this.pathFor({ ...trip, l: legs }, end);
  }
  /** the next train to call at a platform line, for the indicators */
  nextAt(line, code) {
    const roads = this.net.roads(line, code);
    let b = null;
    for (const t of this.trains) {
      if (isEmpty(t.trip) || t.sys !== line.sys || !roads.some((l) => l.dir === t.dir)) continue;
      for (let i = Math.max(0, t.si); i < t.stops.length && i < t.si + 14; i++) {
        const s = t.stops[i];
        if (s.c !== code) continue;
        if (!s.line) s.line = t.path.piece(s.p).line;
        if (!roads.includes(s.line)) break;
        const eta = Math.max(0, t.state === 'dwell' && i === t.si ? 0 : Math.max(atBest(t, s.p), s.a + Math.max(0, t.delay) - this.t));
        if (!b || eta < b.eta) b = { eta, t, s };
        break;
      }
    }
    const starts = this.queue.slice(0, 60).find(([, q]) => q.k === 'L' && q.s[0][0] === code && roads.some((l) => l.id === q.l[0][0]));
    if (starts) {
      const a = outAt(this, starts[1]);
      if (!b || (a - this.t < b.eta && a > this.t - 60)) b = { eta: Math.max(0, a - this.t), q: starts[1], s: { a } };
    }
    if (!b || b.eta > 5400) return null;
    const tp = b.t ? b.t.trip : b.q,
      m = Math.round(b.s.a / 60) % 1440;
    return {
      id: tp.n,
      to: tp.to,
      local: tp.k === 'L',
      eta: b.eta,
      text: this.net.stations[tp.to]?.n || tp.nm || tp.to,
      fast: !!tp.f || tp.k === 'X',
      cars: b.t ? b.t.cars : tp.c,
      min: Math.round(b.eta / 60),
      time: `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
    };
  }
  say(kind, text, x = {}) {
    this.msgs.push({ t: this.t, kind, text, ...x });
    if (this.msgs.length > 200) this.msgs.shift();
    this.onMsg?.(this.msgs.at(-1));
  }
  /** when a train appears: locals at their first station, expresses at the edge of the map in time for their first call */
  startTime(t) {
    const due = t.s[0][1] * 60 + (this.behind.get(t.n) || 0);
    if (t.k !== 'X' || t.l[0][1] === t.s[0][0]) return due;
    const path = this.pathFor(t, t.l.at(-1)[1]);
    return due - runTime(path, path.pOf(t.l[0][1]) ?? 420, path.pOf(t.s[0][0]), RAKES[t.r].maxV);
  }
  prepare() {
    const now = this.t,
      live = [],
      wait = [];
    for (const t of this.trips) {
      const a = this.startTime(t);
      let b = t.s.at(-1)[1] * 60;
      if (t.k === 'X') b += TO_EDGE + (this.behind.get(t.n) || 0);
      if (a - 170 > now || (isEmpty(t) && leavesAt(t) > now)) {
        wait.push([a, t]);
        continue;
      }
      if (a - 170 + 0 <= now && now < a) {
        wait.push([a, t]);
        continue;
      }
      if (now < b) live.push(t);
      else if (b > 86400 && now < b - 86400) live.push(t);
    }
    this.queue = wait.sort((a, b) => a[0] - b[0]);
    const m = now / 60,
      base = this.o.chaos === 0 ? 0 : inPeak(m) ? 150 : 60;
    const L = [];
    for (const t of live) {
      const tr = new Train(this, t);
      if (!this.placeAt(tr, now - tr.delay - this.rand() * base * this.o.chaos)) continue;
      L.push(tr);
    }
    L.sort((a, b) => b.p - a.p);
    this.mark();
    for (const tr of L) {
      let ok = false;
      for (let k = 0; k < 9 && !ok; k++) {
        ok = this.clear(tr, 230) && !this.midJunction(tr) && !touchesNeighbour(tr, this.trains);
        if (!ok) {
          tr.p -= 170;
          if (tr.p < 0) break;
        }
      }
      if (ok) {
        tr.state = 'run';
        tr.sg = 0;
        tr.lm = 0;
        tr.sync();
        tr.si = tr.stops.findIndex((s) => s.p > tr.p + 5);
        if (tr.si < 0) continue;
        tr.v = Math.min(V(40), tr.path.lim[tr.lm].v, Math.sqrt(Math.max(0, 0.8 * (tr.stops[tr.si].p - tr.p)))) * 0.8;
        const nx = tr.path.sig[tr.sg];
        if (nx) tr.v = Math.min(tr.v, Math.sqrt(Math.max(0, 0.8 * (nx.p - tr.p - 15))));
        this.preload(tr);
        this.trains.push(tr);
        for (const q of tr.span(tr.spans)) q.line.tr.push(q); // the next one has to see it
      }
    }
    this.mark();
    for (const tr of this.trains) tr.v = Math.min(tr.v, this.allowed(tr) * 0.85);
  }
  placeAt(tr, now) {
    const S = tr.stops;
    if (tr.trip.s.at(-1)[1] * 60 - 86400 > now) now += 86400;
    if (now < S[0].a) {
      if (!tr.express) return false;
      const d = (S[0].a - now) * V(62);
      tr.p = S[0].p - d;
      return tr.p > 420;
    }
    for (let i = 1; i < S.length; i++)
      if (now < S[i].a) {
        const f = Math.max(0, Math.min(1, (now - S[i - 1].d) / Math.max(30, S[i].a - S[i - 1].d)));
        tr.p = S[i - 1].p + (S[i].p - S[i - 1].p) * f;
        return true;
      }
    if (tr.express) {
      tr.p = S.at(-1).p + (now - S.at(-1).d) * V(62);
      return tr.p < tr.endP - 200;
    }
    return false;
  }
  preload(tr) {
    if (tr.express || isEmpty(tr.trip)) return;
    const codes = tr.stops.map((q) => q.c);
    const known = this.under.get(tr.trip.n);
    if (known?.calls === tr.si) return void Object.assign(tr, { pax: Math.min(known.pax, tr.jam), bound: known.bound });
    Object.assign(tr, this.demand.aboard(tr.sys, tr.dir, codes, tr.si, this.t / 60, tr));
  }
  clear(tr, gap) {
    const s = withRails(tr.span([]));
    if (s.some((r) => r.line.loop && this.points.taken(r.line, tr)) || facesAnother(this, tr)) return false;
    if (this.points.crossedAhead(tr, s).length) return false;
    for (const o of this.trains) {
      if (o === tr || o.sys !== tr.sys) continue;
      for (const q of withRails(o.span([])))
        for (const r of s)
          if (q.line === r.line) {
            if (q.a - gap < r.b && r.a - gap < q.b) return false;
            if (q.b <= r.a && o.v > 0.1) {
              const b = r.line.block(r.a),
                g = r.line.sig[b - 1],
                gs = g ? g.s : 0;
              if (q.b > gs || gs - q.b < (o.v * o.v) / (o.rake.serviceB ? 0.5 : 1.1) + o.v * 3) return false;
            }
          }
    }
    return this.singleOk(tr, s);
  }
  /** standing across a turnout: not a safe place to start a train */
  midJunction(tr) {
    return tr.path.jn.some((q) => tr.p > (q.sig ? q.sig.p : q.p - 60) - 20 && tr.p - tr.len < q.end);
  }
  // Karjat - Khopoli is one track worked in both directions
  onSingle(line, s) {
    if (line.loop) return false;
    const k = line.st.KJT;
    return k !== undefined && line.dir * (s - k) > 260;
  }
  /** do these points lead onto the single track? Those where the line from Pune comes in do not: it joins on the Karjat side of it */
  ontoSingle({ A, sA, B, sB, bl }) {
    return A.edge.LNL === undefined && this.onSingle(B, sB + bl) && !this.onSingle(A, sA);
  }
  /** is a train coming the other way on the single track, or about to? */
  metOnSingle(tr) {
    return this.trains.some((t) => t !== tr && t.single && t.dir !== tr.dir);
  }
  /** an express comes off the line from Pune, not from Khopoli: a local that is far down the branch is not in its way */
  singleOk(tr, spans) {
    const S = spans || tr.span([]);
    if (!S.some((r) => this.onSingle(r.line, r.line.dir > 0 ? r.b : r.a))) return true;
    return !this.trains.some((o) => o !== tr && o.dir !== tr.dir && o.single && !(tr.express && wellAway(tr, o)));
  }
  mark() {
    for (const l of this.lines) {
      l.occ.fill(0);
      l.hold.fill(0);
      l.single = -1; // block closed because a train is coming the other way on the single line
      l.tr = [];
    }
    for (const t of this.trains) {
      t.span(t.spans);
      t.single = false;
      for (const s of t.spans) {
        const from = this.points.reaches(t, s);
        const a = s.line.block(from),
          b = from > s.b ? -1 : s.line.block(s.b); // still on the turnout: the points keep its place on the line free
        for (let k = a; k <= b; k++) s.line.occ[k] = 1;
        s.line.tr.push(s);
        if (s.line.over) this.markBelow(s, from);
        if (this.onSingle(s.line, s.line.dir > 0 ? s.b : s.a)) t.single = true;
      }
      if (t.path.jn.some((q) => q.j.owner === t && this.ontoSingle(q.j))) t.single = true;
    }
    this.points.mark();
    if (this.sys === 'CR')
      for (const dir of [1, -1]) {
        const l = this.net.lines[dir > 0 ? 'C_DF' : 'C_UF'];
        if (this.trains.some((t) => t.single && t.dir !== dir)) {
          const g = dir > 0 ? l.sig.findIndex((x) => x.s > l.st.KJT + 100) : l.sig.findIndex((x) => x.s > l.st.KHPI + 100);
          if (g >= 0) l.hold[g + 1] = 1;
          l.single = g + 1;
        }
      }
    for (const l of this.lines)
      for (let i = l.sig.length - 1; i >= 0; i--) {
        const g = l.sig[i];
        g.asp = l.yard || g.fail || g.apr > this.t || l.occ[i + 1] || l.hold[i + 1] ? RED : i === l.sig.length - 1 ? YEL : Math.min(3, l.sig[i + 1].asp + 1);
      }
  }
  /** a train on a track lent to its direction stands on the rails of a running line: that is taken as well */
  markBelow({ line, a, b, t }, from) {
    const r = { ...lentRails(line, a, b), t };
    if (r.b <= r.a) return;
    r.line.tr.push(r);
    if (from <= b) for (let k = r.line.block(r.a); k <= r.line.block(r.b); k++) r.line.occ[k] = 1;
  }
  /** aspect as seen by one train (knows its own route through junctions) */
  aspect(tr, i) {
    const q = tr.path.sig[i];
    if (!q) return 3;
    if (!q.j) return q.g.asp === RED ? this.ownRoad(tr, i) : this.warned(tr, i);
    const j = q.j.j;
    if (j.owner !== tr || q.g.fail || q.g.apr > this.t) return RED;
    if (q.j.also?.some((x) => x.j.owner !== tr || this.points.blocked(tr, x.j))) return RED;
    const own = q.line.block(q.g.s + 1),
      sw = tr.path.pc.find((c) => c.p0 === tr.path.jn.find((x) => x.j === j).p);
    const swS = q.g.s + (sw ? sw.p0 - q.p + sw.bl + LEAVES : 320);
    for (const s of q.line.tr) if (s.t !== tr && s.b > q.g.s && s.a < swS) return RED;
    if (this.points.held(q.line, own, tr, j.road ? j.road.hi + APART : Infinity) || this.points.blocked(tr, j)) return RED;
    return YEL; // over the points at reduced speed, with the route lights lit: never green, and double yellow at the signal before
  }
  /** a clear signal gives warning of the points this train takes at one of the next two: what is lit never promises more than the motorman gets */
  warned(tr, i) {
    const { sig } = tr.path;
    const { asp } = sig[i].g;
    return asp > YEL && (sig[i + 1]?.j || sig[i + 2]?.j) ? Math.min(asp, this.aspect(tr, i + 1) + 1) : asp;
  }
  /** a signal kept at red only by this train's own crossing is not red for this train */
  ownRoad(tr, i) {
    const { g, line } = tr.path.sig[i];
    const blk = g.i + 1;
    if (g.fail || g.apr > this.t || line.occ[blk] || !line.hold[blk] || line.single === blk) return RED;
    if (this.points.keptFrom(line, blk, tr)) return RED;
    return tr.path.sig[i + 1] ? Math.min(DYE, this.aspect(tr, i + 1) + 1) : YEL;
  }
  /** a train nearing the home signal of a busy station may be held there for a platform or a crossing move */
  approach(tr) {
    const q = tr.path.sig[tr.sg];
    if (!q || q.g.kind !== 'H' || !nodesOf(tr.sys)[q.g.name] || q.seen || q.p - tr.p > 900) return;
    q.seen = true;
    if (q.p - tr.p < HOLDING[0] + tr.v ** 2 / (2 * HOLDING[1])) return;
    if (q.g.apr > this.t - 240) return;
    const w = holdFor(q.g.name, this.rand, inPeak(this.t / 60), this.o.chaos, tr.delay, tr.sys);
    if (w) {
      q.g.apr = this.t + 25 + w;
      tr.heldFor = { code: q.g.name, until: q.g.apr, why: nodesOf(tr.sys)[q.g.name].why };
    }
  }
  lineS(tr) {
    const c = tr.path.piece(tr.p);
    return c.s0 + tr.p - c.p0;
  }
  /** the tightest temporary speed restriction ahead of or under a train */
  tsr(tr) {
    if (!this.events.length) return null;
    let best = null;
    for (const e of this.events)
      if (e.v !== undefined)
        for (const c of tr.path.pc)
          if (c.line.id === e.line) {
            const a = c.p0 + e.s0 - c.s0,
              b = c.p0 + e.s1 - c.s0;
            if (e.s1 < c.s0 || e.s0 > c.s1 || tr.p - tr.len > b || a - tr.p > 1200) continue;
            const x = { d: Math.max(0, a - tr.p), v: e.v, e };
            if (!best || x.v ** 2 + x.d < best.v ** 2 + best.d) best = x;
          }
    return best;
  }
  /** speed the motorman may do right now, and why */
  allowed(tr, b = tr.rake.serviceB || 0.55) {
    let v = tr.rake.maxV / 3.6,
      why = 'line';
    const L = tr.path.lim;
    const c = (d, vc, w) => {
      const x = Math.sqrt(vc * vc + 2 * b * Math.max(0, d));
      if (x < v) {
        v = x;
        why = w;
      }
    };
    let i = tr.lm;
    const tail = tr.p - tr.len;
    while (i >= 0) {
      c(0, L[i].v, 'limit');
      if (L[i].p <= tail) break;
      i--;
    }
    for (i = tr.lm + 1; i < L.length && L[i].p - tr.p < 900; i++) c(L[i].p - tr.p, L[i].v, 'limit');
    const S = tr.path.sig;
    for (let k = tr.sg, n = 0; k < S.length && S[k].p - tr.p < 1300 && n < 3; k++, n++) {
      const a = this.aspect(tr, k),
        d = S[k].p - tr.p;
      if (a === RED) {
        if (tr.passRed === S[k]) {
          c(0, V(15), 'red');
          break;
        }
        c(d - 14, 0, 'red');
        break;
      }
      if (a === YEL) c(d, V(44), 'yellow');
      else if (a === DYE) c(d, V(72), 'double yellow');
    }
    const n = tr.next();
    if (n) c(n.p - tr.p, 0, 'stop');
    else if (tr.trip.y) c(0, V(30), 'limit');
    c(0, dawdle(tr, this.t, !!this.o.chaos && inPeak(this.t / 60)), 'line');
    const e = this.tsr(tr);
    if (e) c(e.d, V(e.v), 'caution');
    const q = tr.spans.at(-1);
    const merging = this.points.mergeAt(tr);
    if (q && q.line.tr) for (const o of q.line.tr) if (o.t !== tr && o.b > Math.max(q.b, merging) && o.a - q.b < 500) c(o.a - q.b - 25, 0, 'train ahead');
    tr.why = why;
    return v;
  }
  drive(tr, dt) {
    const vt = this.allowed(tr);
    const g = tr.path.grade(tr.p),
      k = tr.path.curv(tr.p);
    const full = accel(tr.rake, tr.cars, tr.pax, tr.v, 1, 0, g, k, this.o.wet).a;
    let a = Math.max(-1.05, Math.min(Math.max(0, full), (vt - tr.v) / 0.9));
    if (tr.hold > this.t) a = tr.v > 0 ? -0.8 : 0;
    tr.a += Math.max(-1.1 * dt, Math.min(0.8 * dt, a - tr.a));
    if (vt < tr.v - 1) tr.a = Math.min(tr.a, a);
    tr.v = Math.max(0, tr.v + tr.a * dt);
    const n = tr.next();
    if (n && n.p - tr.p < 25) tr.v = Math.min(tr.v, Math.max(0.35, vt));
    if (tr.why === 'red' && tr.v < 0.3 && vt < 0.8) tr.v = 0;
    if (tr.hold > this.t && tr.v < 0.1) tr.v = 0;
    tr.p += tr.v * dt;
    if (tr.v === 0) tr.a = 0;
    if (tr.v < 0.05 && tr.why === 'red') {
      tr.wait += dt;
      const S = tr.path.sig[tr.sg];
      if (S && S.g.fail && tr.wait > 60 && !(S.j && S.j.j.owner !== tr)) tr.passRed = S;
    } else if (tr.v > 1) {
      tr.wait = 0;
    }
    if (tr.passRed && tr.passRed.p < tr.p) tr.passRed = null;
  }
  arrive(tr) {
    const s = tr.next();
    tr.v = 0;
    tr.a = 0;
    s.late = this.t - s.a;
    tr.delay = s.late;
    this.stats.stops++;
    this.stats.delaySum += Math.max(0, s.late);
    if (s.late < 240) this.stats.onTime++;
    const ahead = tr.stops.slice(tr.si + 1).map((x) => x.c);
    let need = 60;
    if (!tr.express && !isEmpty(tr.trip)) {
      const onward = tr.trip.at ? this.secondPart(tr) : [];
      const { bound, ...x } = this.demand.exchange(tr.sys, s.c, tr.dir, this.t / 60, tr, [...ahead, ...onward]);
      tr.pax += x.on - x.off;
      tr.bound = bound;
      tr.lastX = x;
      if (onward.length && !ahead.length) this.staying.set(tr.trip.nx, { pax: tr.pax, bound: tr.bound });
      const f = tr.pax / tr.cap;
      need = Math.min(85, 15 + (x.on + x.off) / (tr.cars * tr.rake.doors * (f > 0.85 ? 1.3 : 2)) + (tr.rake.autoDoors ? 8 : 0) + this.rand() * 5);
      if (this.o.chaos && f > 0.97 && this.rand() < 0.06 * this.o.chaos) need += 20;
      if (this.o.chaos && !tr.player && tr.si && inPeak(this.t / 60)) need += crushAt(s.c, tr, this.t, this.rand) * Math.min(1.5, this.o.chaos);
    }
    tr.state = 'dwell';
    tr.arr = this.t;
    tr.dwellEnd = ahead.length ? Math.max(this.t + need, s.d - (tr.express ? 0 : 20)) : this.t + (settling(tr) || (TERM.has(s.c) ? 75 : 45));
    tr.minDwell = this.t + need;
  }
  /** the stations a train that changes direction on its way calls at after that */
  secondPart(tr) {
    const next = this.today.find((q) => q.n === tr.trip.nx);
    return next ? next.s.slice(1).map(([c]) => c) : [];
  }
  step(dt) {
    this.t += dt;
    this.mark();
    this.spawn();
    this.chaos();
    givePlatforms(this);
    for (const tr of this.trains) {
      tr.sync();
      this.approach(tr);
      this.points.serve(tr);
      this.points.explain(tr);
      if (tr.player) continue;
      if (tr.state === 'dwell') {
        // a local ahead of its time makes way for whoever waits behind it
        if (!tr.express && tr.si && tr.dwellEnd > tr.minDwell && !(tr.faultUntil > this.t)) {
          const early = makesWay(tr, this.points.crossings, this.t);
          if (early) tr.dwellEnd = Math.min(tr.dwellEnd, Math.max(tr.minDwell, tr.stops[tr.si].d - early));
        }
        if (this.t >= tr.dwellEnd) {
          tr.si++;
          if (tr.si >= tr.stops.length) {
            const on = handOver(this, tr);
            if (on) {
              tr.gone = true;
              this.trains.push(on);
              continue;
            }
            if (tr.trip.y && !tr.endP) tr.endP = tr.p + TO_SIDINGS;
            if ((tr.express || tr.trip.y) && tr.endP > tr.p + 50 && (tr.trip.y || tr.end !== tr.stops.at(-1).c)) {
              tr.state = 'run';
            } else if (this.t < this.formsAt(tr) || (bedsDown(tr) && this.keep?.(tr) && !inTheWay(this, tr))) tr.si--;
            else if (bedsDown(tr) || !this.keep?.(tr) || this.t > tr.dwellEnd + 150) tr.gone = true;
            else tr.si--;
          } else tr.state = 'run';
        }
      } else {
        this.drive(tr, dt);
        const n = tr.next();
        if (n && n.p - tr.p < 1.2 && tr.v < 0.8) this.arrive(tr);
        if (!n && tr.p > tr.endP) tr.gone = true;
        if (tr.v < 0.05 && tr.state === 'run') tr.stuck += dt;
        else tr.stuck = 0;
      }
    }
    if (this.trains.some((t) => t.gone)) {
      for (const t of this.trains)
        if (t.gone) {
          this.stats.done++;
          this.points.forget(t);
        }
      this.trains = this.trains.filter((t) => !t.gone);
    }
  }
  /** until when a rake that has finished its run stands at the platform, waiting to become its next train */
  formsAt(tr) {
    if (this.points.wanted(tr.path.piece(tr.p).line, tr)) return 0; // the platform is needed: the empty rake goes to the sidings
    const next = tr.trip.nx && this.queue.find(([, q]) => q.n === tr.trip.nx);
    return next ? next[0] - LEAD + 1 : 0;
  }
  /** puts the trains that are due at their first station, or at the edge of the map; one that finds no room there waits and runs late */
  spawn() {
    const Q = this.queue;
    const again = this.t >= (this.lookAgain || 0);
    if (again) this.lookAgain = this.t + OVERDUE[1];
    const first = new Set(); // where somebody who is overdue has to be put before those that are due after them
    for (let i = 0; i < Q.length; i++) {
      const [a, t] = Q[i];
      if (a - LEAD > this.t) break;
      const lead = t.k === 'X' ? 0 : comesEmpty(this, t) || TERM.has(t.s[0][0]) || this.net.lines[t.l[0][0]].loop ? LEAD : 42;
      if (a - lead > this.t) continue;
      const place = t.l[0].join();
      if (first.has(place)) continue;
      const overdue = this.t - a > OVERDUE[0];
      if (!overdue || again) this.waits[awaited(this, t) ? 'add' : 'delete'](t);
      if (this.waits.has(t)) continue;
      if (overdue) first.add(place);
      if (overdue && !again) continue;
      const tr = new Train(this, t);
      if (t.k === 'X' && t.l[0][1] !== t.s[0][0]) {
        tr.p = Math.max(tr.len * 0 + 420, tr.path.pOf(t.l[0][1]) ?? 420);
        tr.state = 'run';
        tr.v = 8;
        tr.si = 0;
        tr.delay += Math.max(0, this.t - a);
      }
      if (!this.clear(tr, 40) || touchesNeighbour(tr, this.trains)) continue;
      tr.sync();
      this.preload(tr);
      if (tr.state === 'dwell') {
        Object.assign(tr, this.staying.get(t.n));
        this.stand(tr);
      }
      this.trains.push(tr);
      for (const q of tr.span(tr.spans)) q.line.tr.push(q); // the next one in this list has to see it
      Q.splice(i--, 1);
      first.delete(place);
    }
  }
  /** a train stands at its first station until it is due out */
  stand(tr) {
    this.arrive(tr);
    tr.dwellEnd = Math.max(tr.dwellEnd, tr.stops[0].d + (this.o.chaos && inPeak(this.t / 60) ? this.rand() * 50 * this.o.chaos : 0), this.t + 20);
    this.stats.stops--;
    this.stats.onTime--;
  }
  chaos() {
    this.events = this.events.filter((e) => {
      if (this.t < e.until) return true;
      if (e.sig) e.sig.fail = false;
      this.say('clear', e.end || 'Restriction cleared', e);
      return false;
    });
    if (!this.o.chaos || this.t < this.nextEvent) return;
    const R = this.rand;
    this.nextEvent = this.t + ((inPeak(this.t / 60) ? 420 : 800) * (0.5 + R())) / this.o.chaos;
    const main = this.lines.filter((x) => !x.loop && x.len > SHORT_LINK);
    const l = main[Math.floor(R() * main.length)];
    const near = (s) => {
      let b = '',
        d = 1e9;
      for (const [c, x] of l.stations)
        if (Math.abs(x - s) < d) {
          d = Math.abs(x - s);
          b = c;
        }
      return this.net.stations[b]?.n || b;
    };
    const nm = LINE_NAMES[l.id.slice(2)];
    const k = R();
    const s = 3000 + R() * (l.len - 6000);
    if (this.o.wet && k < 0.4) {
      const at = FLOODS[this.sys];
      const c = at[Math.floor(R() * at.length)];
      const x = l.st[c];
      if (x === undefined) return;
      this.add(
        { line: l.id, s0: x - 350, s1: x + 350, v: 15, until: this.t + 900 + R() * 1200 },
        `Waterlogging at ${this.net.stations[c].n}: ${nm} line 15 km/h`,
        `Water receding at ${this.net.stations[c].n}`,
      );
    } else if (k < 0.3) {
      const g = l.sig[2 + Math.floor(R() * (l.sig.length - 4))];
      g.fail = true;
      this.add({ sig: g, line: l.id, until: this.t + 240 + R() * 420 }, `Signal ${g.no} failed near ${near(g.s)} (${nm})`, `Signal ${g.no} restored`);
    } else if (k < 0.6) {
      const T = this.trains.filter((t) => !t.player && !t.express && t.state === 'run' && t.v > 3);
      const tr = T[Math.floor(R() * T.length)];
      if (!tr) return;
      tr.hold = this.t + 90 + R() * 130;
      this.say('alert', `Alarm chain pulled on ${tr.id} near ${near(tr.path.piece(tr.p).s0 + tr.p - tr.path.piece(tr.p).p0)}`, { train: tr.id });
    } else if (k < 0.85) {
      this.add(
        { line: l.id, s0: s - 250, s1: s + 250, v: 30, until: this.t + 300 + R() * 500 },
        `${R() < 0.7 ? 'Trespassers' : 'Cattle'} on track near ${near(s)}: ${nm} line 30 km/h`,
        `Track clear near ${near(s)}`,
      );
    } else {
      const T = this.trains.filter((t) => !t.player && t.state === 'dwell');
      const tr = T[Math.floor(R() * T.length)];
      if (tr) {
        tr.dwellEnd += 120 + R() * 180;
        tr.faultUntil = tr.dwellEnd;
        this.say('alert', `Rake fault on ${tr.id} at ${this.net.stations[tr.next()?.c]?.n || ''}, attending`, { train: tr.id });
      }
    }
  }
  add(e, text, end) {
    e.end = end;
    e.text = text;
    this.events.push(e);
    this.say('alert', text, e);
  }
}
