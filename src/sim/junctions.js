// Interlocking: who may cross from one line to another, and what must stand still while they do.
import { dueBefore } from './timekeeping.js';
import { lentRails } from './lent.js';
import { facesAnother } from './branch.js';
import { cameFirst, inOrder, tell } from './precedence.js';
const TOUCH = 3.95; // metres between track centres below which two trains would hit
const ROOM = 25; // metres kept beyond a train
const CLOSE = 1300; // metres from the points at which a train asks for them
const PATIENCE = 40; // seconds of waiting before other trains are held back for this one
const FAIR = 100; // seconds after which a waiting train goes before others that came later
const COURTESY = 240; // seconds a train waits at most for others that are due before it
const AT_KALYAN = [350, 9, 0.45]; // metres, seconds and m/s2: there trains ask no sooner than it takes to run in without braking, or the throat would be shut for nothing
export const LEAVES = 40; // metres beyond the points that have to be free on the line a train leaves
const CLEAR = 15; // metres a tail has to be past a crossing before it is free again
const GIVE_UP = 90; // seconds an unused crossing is kept before the next train gets its turn

/** the parts of every other line that a train moving from A to B passes through or too close to; foreign: look at the lines of other railways instead */
export function fouls(net, { A, sA, B, sB, bl }, { foreign = false, touch = TOUCH } = {}) {
  const out = [];
  const lines = Object.values(net.lines).filter((l) => l !== A && l !== A.twin && l !== B && l !== B.twin && (l.sys === A.sys) !== foreign);
  const seen = new Map();
  const hints = new Map();
  const near = (l, p) => {
    const q = l.project(p.x, p.y, hints.get(l));
    if (q.d > 120) return null;
    hints.set(l, q.s);
    const e = l.at(q.s, {});
    const side = Math.abs((e.x - p.x) * p.ty - (e.y - p.y) * p.tx);
    const along = Math.abs((e.x - p.x) * p.tx + (e.y - p.y) * p.ty);
    return side < touch && along < 12 && Math.abs(e.z - p.z) < 4 ? q.s : null;
  };
  for (let d = 0; d <= bl; d += 5) {
    const a = A.at(sA + d, {});
    const b = B.at(sB + d, {});
    const w = (d / bl) ** 2 * (3 - (2 * d) / bl);
    const p = { x: a.x + (b.x - a.x) * w, y: a.y + (b.y - a.y) * w, z: a.z + (b.z - a.z) * w, tx: a.tx, ty: a.ty };
    for (const l of B.loop || foreign ? lines : [...lines, B]) {
      const s = near(l, p);
      if (s === null) continue;
      const f = seen.get(l) || { line: l, lo: s, hi: s };
      Object.assign(f, { lo: Math.min(f.lo, s), hi: Math.max(f.hi, s), last: d });
      seen.set(l, f);
    }
  }
  // the throat between the points and the platform: a long train at a platform next door may stand in it
  const throat = [];
  if (B.loop) for (let s = sB + bl; s < B.len; s += 10) throat.push([B, s]);
  if (A.loop) for (let s = A.st[Object.keys(A.st)[0]]; s < sA; s += 10) throat.push([A, s]);
  // a line that runs across another one before its points: the train crosses that as well
  if (A.into && A.change && !foreign)
    for (let s = A.block(sA - 5) ? A.sig[A.block(sA - 5) - 1].s : sA; s < sA; s += 5)
      for (const l of lines) {
        const at = near(l, A.at(s, {}));
        if (at === null) continue;
        const f = seen.get(l) || { line: l, lo: at, hi: at, last: s - sA };
        seen.set(l, { ...f, lo: Math.min(f.lo, at), hi: Math.max(f.hi, at), last: Math.max(f.last, s - sA) });
      }
  const loops = lines.filter((l) => l.loop);
  for (const [line, at] of throat)
    for (const l of loops) {
      const s = near(l, line.at(at, {}));
      if (s === null) continue;
      const f = seen.get(l) || { line: l, lo: s, hi: s };
      seen.set(l, { ...f, lo: Math.min(f.lo, s), hi: Math.max(f.hi, s), last: bl });
    }
  if (B.over && !foreign) {
    const s = lentRails(B, 0, B.len);
    const f = seen.get(B.over) || { lo: s.a, hi: s.b };
    seen.set(B.over, { line: B.over, lo: Math.min(f.lo, s.a), hi: Math.max(f.hi, s.b), last: bl, lent: true });
  }
  if (foreign) {
    // the points themselves know what happens on their own line
  } else if (B.loop)
    for (const l of [B, B.twin]) out.push({ line: l, lo: 0, hi: l.len, whole: true }); // one train at a time in a platform loop
  else if (!seen.has(B)) seen.set(B, { line: B, lo: sB + bl * 0.6, hi: sB + bl, last: bl });
  // lines that lie along A before the points are A's own neighbours, not crossed
  for (const f of seen.values()) out.push({ ...f, lo: f.lo - 4, hi: f.hi + 4 });
  for (const f of out) if (f.line === B) f.last = bl;
  for (const f of out) f.blk = f.whole ? 0 : f.line.block(f.lo - 1);
  return out;
}
export const APART = 30; // metres between two moves that may be made at the same time
const overlap = (a, b, gap = 0) => a.line === b.line && a.lo - gap < b.hi && b.lo - gap < a.hi;
/** the signal that keeps trains out of a foul stretch */
const guard = (f) => (f.whole ? 0 : (f.line.sig[f.blk - 1]?.s ?? (f.line.loop ? f.lo - 2 : 0)));

/** do these points lead onto a line between a crossing there and the signal that guards it? Then no signal keeps the two apart */
const slipsPast = (j, f) => !f.whole && j.B === f.line && j.sB + j.bl > guard(f) && j.sB + j.bl <= f.hi;

/** does a train on points `o` come onto the line that a train on points `j` is just leaving? Its lamp would drop back to red */
const joinsAhead = (o, j) => o.B === j.A && o.sB + o.bl > j.road.lo && o.sB < j.sA + j.bl + LEAVES;

/** the last signal before the points on the line that is joined; it may stand one before the guard, and drops to red as the train comes in */
const entry = (j, f) => (f.line === j.B && !f.whole ? (j.B.sig[j.B.block(j.sB + 1) - 1]?.s ?? -Infinity) : -Infinity);

/** two moves that no signal keeps apart although their rails do not touch */
const tooClose = (o, j) =>
  o.foul.some((f) => !f.done && slipsPast(j, f)) || j.foul.some((f) => slipsPast(o, f)) || (!!j.road && joinsAhead(o, j)) || (!!o.road && joinsAhead(j, o));

/** a train that cannot stop short of the guard signal any more */
function committed(train, gap) {
  return train.v > 0.3 && gap < (train.v * train.v) / (train.rake.serviceB ? 0.5 : 1.3) + train.v * 4 + 20;
}
/** the rails between the signal and the points */
const roadTo = ({ j, from, sig }) => ({ line: j.A, lo: from ?? (sig && sig.line === j.A ? sig.g.s : j.sA - 60), hi: j.sA + j.bl * 0.5 });
/** does somebody stand on the line a train leaves, where it goes over the points? */
const standsBefore = (tr, { A, sA, bl, road }) => (A.tr || []).some((s) => s.t !== tr && s.t.v < 0.5 && s.b > road.lo && s.a < sA + bl + LEAVES);
/** how far from the signal before the points a train asks for them */
function asksAt(train, { A, B }) {
  if (![A, B].some((l) => l.loop && l.st.KYN !== undefined)) return CLOSE;
  const [least, seconds, brake] = AT_KALYAN;
  return Math.min(CLOSE, least + train.v * seconds + train.v ** 2 / (2 * brake));
}
export class Interlocking {
  constructor(sim) {
    this.sim = sim;
    for (const j of this.crossings) this.free(j);
  }
  /** the crossings of this railway only: others may run on the same map at the same time */
  get crossings() {
    const { jns } = this.sim.net;
    if (this.known !== jns.size) {
      this.known = jns.size;
      this.list = [...jns.values()].filter((j) => j.A.sys === this.sim.sys);
    }
    return this.list;
  }
  /** those and the ones of other railways that lead over rails of this one */
  get all() {
    if (!this.sim.net.joined) return this.crossings;
    return (this.both ||= [...this.sim.net.jns.values()].filter((j) => j.A.sys === this.sim.sys || j.shared?.has(this.sim.sys)));
  }
  free(j) {
    Object.assign(j, { owner: null, want: null, pend: false, futile: false });
    j.foul.forEach((f) => Object.assign(f, { pend: false, done: false }));
  }
  /** the rails that a train on the points has left behind are free for others at once */
  release(tr, q) {
    const tail = tr.p - tr.len - q.p;
    for (const f of q.j.foul) if (!f.whole && !f.done && tail > f.last + CLEAR) f.done = true;
  }
  /** a train has left the railway: give back whatever it held */
  forget(tr) {
    for (const { j } of tr.path.jn) if (j.owner === tr || j.want === tr) this.free(j);
  }
  /** is a block closed because somebody else crosses it, nearer than `upTo` (where this train turns off)? */
  held(line, blk, tr, upTo = Infinity) {
    for (const j of this.all) {
      if (!j.owner || j.owner === tr) continue;
      for (const f of j.foul) if (f.line === line && f.blk === blk && f.lo < upTo && !f.whole && !f.done) return true;
    }
    return false;
  }
  /** is a block kept closed for anybody but this train? */
  keptFrom(line, blk, tr) {
    for (const j of this.all) {
      if (!(j.owner && j.owner !== tr) && !(j.pend && j.want !== tr)) continue;
      for (const f of j.foul) if (f.line === line && f.blk === blk && !f.whole && !f.done && (j.owner || f.pend)) return true;
    }
    return false;
  }
  /** is a platform track in use, or already promised to a train on its way in? */
  taken(loop, tr) {
    const tracks = [loop, loop.twin, ...(loop.same || [])];
    if (tracks.some((l) => (l.tr || []).some((s) => s.t !== tr && !s.t.gone))) return true;
    return this.all.some((j) => j.owner && j.owner !== tr && tracks.includes(j.B));
  }
  /** has a train been waiting for this platform track for a while? */
  wanted(loop, tr) {
    if (!loop.loop) return false;
    const { t } = this.sim;
    for (const j of this.crossings) if ((j.B === loop || j.B === loop.twin) && j.want && j.want !== tr && t - j.since > 45) return true;
    return false;
  }
  /** tells a train at a red signal on the straight road for whom the points beyond are set, or kept */
  explain(tr) {
    const q = tr.path.sig[tr.sg];
    if (!inOrder(this.sim) || !q || q.j || q.p - tr.p > CLOSE) return;
    for (const j of this.crossings) {
      const x = j.owner || (j.pend && j.want);
      if (!x || x === tr) continue;
      if (j.foul.some((f) => f.line === q.line && f.blk === q.g.i + 1 && !f.whole && !f.done && (j.owner || f.pend))) return tell(this.sim, tr, x);
    }
  }
  mark() {
    for (const j of this.all) if (j.owner || j.pend) for (const f of j.foul) if (!f.whole && !f.done && (j.owner || f.pend)) f.line.hold[f.blk] = 1;
  }
  /** the points set for others across the rails between a train and its next signal: nothing there would tell it to wait */
  crossedAhead(tr, spans) {
    const head = spans.find((s) => s.line === tr.path.piece(tr.p).line);
    if (!head) return [];
    const until = head.line.sig.find((g) => g.s > head.b)?.s ?? head.line.len;
    const across = (f) => f.line === head.line && !f.whole && !f.done && f.hi > head.b && f.lo < until;
    return this.all.filter((j) => j.owner && j.owner !== tr && j.foul.some(across));
  }
  /** any train standing or moving inside what a crossing needs */
  blocked(tr, j) {
    for (const f of j.foul) for (const s of f.line.tr) if (s.t !== tr && s.b > f.lo - 2 && s.a < f.hi + 2) return true;
    return false;
  }
  /** another train on this train's own road, anywhere between it and distance p: the points are for that one first */
  somebodyAhead(tr, p) {
    for (const c of tr.path.pc) {
      const [from, to] = [Math.max(tr.p, c.p0), Math.min(p, c.p0 + c.s1 - c.s0)];
      if (to <= from) continue;
      const [a, b] = [c.s0 + from - c.p0, c.s0 + to - c.p0];
      if (c.line.tr.some((s) => s.t !== tr && s.b > a + 1 && s.a < b)) return true;
    }
    return false;
  }
  /** while a train is still on the turnouts: where it really joins the new line. Trains standing short of that are not ahead of it */
  mergeAt(tr) {
    const c = tr.path.piece(tr.p);
    if (!c.bl || tr.p > c.p0 + c.bl) return -Infinity;
    const q = tr.path.jn.find((x) => x.p === c.p0);
    return q?.j.foul.find((f) => f.line === c.line && !f.whole)?.lo ?? -Infinity;
  }
  /** from where on a train is really on the line of one of its spans: a turnout runs beside that line for a while before it reaches it */
  reaches(tr, span) {
    const q = tr.path.jn.find((x) => x.j.B === span.line);
    return Math.max(span.a, q?.j.foul.find((f) => f.line === span.line && !f.whole)?.lo ?? span.a);
  }
  /** would the train come to a stand with its tail still across the points? */
  noRoomBeyond(tr, q) {
    const { B, sB, bl } = q.j;
    if (B.loop) return false; // the loop itself has to be empty anyway
    const from = sB + bl;
    const need = from + tr.len + ROOM;
    if (B.tr.some((s) => s.t !== tr && s.b > from && s.a < need && (s.t.v < 6 || s.a + this.runOut(s.t) < need))) return true;
    const next = tr.path.sig.find((g) => g.p > q.end);
    return (
      !!next &&
      !next.j &&
      next.p - q.end < tr.len + ROOM &&
      next.line.tr.some((s) => s.t !== tr && next.line.block(s.a) <= next.g.i + 1 && next.line.block(s.b) >= next.g.i + 1)
    );
  }
  /** how many metres a train still goes before its next stop: a platform or a red signal */
  runOut(tr) {
    const g = tr.path.sig[tr.sg];
    const stops = [tr.next()?.p, g && this.sim.aspect(tr, tr.sg) === 0 ? g.p : undefined].filter((p) => p !== undefined);
    return Math.min(Infinity, ...stops.map((p) => p - tr.p));
  }
  /** let a train ask for, use and give back the crossings on its route */
  serve(tr) {
    const { t } = this.sim;
    for (const q of tr.path.jn) {
      const { j } = q;
      if (j.owner === tr) {
        this.release(tr, q);
        if (tr.p - tr.len > q.end) this.free(j);
        else if (this.idle(tr, q) || this.givesBack(tr, q)) {
          this.free(j);
          tr.standBack = t + 35;
        }
        continue;
      }
      if (tr.p > q.p + 5) {
        if (j.want === tr) this.free(j);
        continue;
      }
      const stop = q.sig ? q.sig.p : q.p - 60;
      if (stop - tr.p > asksAt(tr, j) || j.owner || tr.standBack > t) return;
      if (tr.state === 'dwell' && tr.dwellEnd - t > 35) return;
      if (this.somebodyAhead(tr, stop)) return void (j.want === tr && this.free(j));
      if (j.want && j.want !== tr && !j.want.gone && j.want.state !== 'gone' && t - j.since < 300 && this.sim.trains.includes(j.want)) return;
      if (j.want !== tr) {
        this.free(j);
        Object.assign(j, { want: tr, since: Math.min(t, tr.queued ?? t) }); // sent to another platform it keeps its place in the queue
        tr.queued = undefined;
      }
      this.ask(tr, q, t - j.since);
      return;
    }
  }
  /** a train that still stands at its platform with the road set gives it back when another needs the rails before it leaves */
  givesBack(tr, q) {
    if (tr.player || tr.v > 0.1 || tr.p > (q.sig ? q.sig.p : q.p - 60) + 1) return false;
    return tr.state === 'dwell' && tr.dwellEnd - this.sim.t > 5 && !!cameFirst(this.sim, tr, q);
  }
  /** given the points but standing still short of them */
  idle(tr, q) {
    const stop = q.sig ? q.sig.p : q.p - 60;
    if (tr.p > stop + 1 || tr.v > 0.1 || tr.state === 'dwell' || tr.player) return (tr.idleSince = 0) || false;
    tr.idleSince ||= this.sim.t;
    return this.sim.t - tr.idleSince > GIVE_UP;
  }
  /** is somebody else already crossing the same rails? Then wait for them, and hold nobody up meanwhile */
  clashes(tr, j) {
    return !!this.rival(tr, j);
  }
  /** the crossing in use that keeps this one shut, or null */
  rival(tr, j) {
    const mine = [...j.foul, j.road];
    for (const o of this.all) {
      if (o === j || !o.owner || o.owner === tr) continue;
      if (tooClose(o, j)) return o;
      const road = o.road && o.owner.p - o.owner.len < (o.owner.path.jn.find((q) => q.j === o)?.p ?? Infinity) ? [o.road] : [];
      if ([...o.foul.filter((f) => !f.done), ...road].some((x) => mine.some((f) => overlap(x, f, APART)))) return o;
    }
    return null;
  }
  /** could a train have these points at this moment? */
  open(tr, q) {
    const { j } = q;
    return !j.owner && !(j.B.loop && this.taken(j.B, tr)) && !this.blocked(tr, j) && !this.rival(tr, { ...j, road: roadTo(q) });
  }
  /** somebody has waited longer for crossing rails: they go first, unless this train itself stands in their way */
  mustYield(tr, j, waited) {
    const mine = [...j.foul, j.road];
    for (const o of this.crossings) {
      if (o === j || o.owner || !o.want || o.want === tr || o.futile || !o.road) continue;
      const theirs = this.sim.t - o.since;
      if (theirs < FAIR || theirs <= waited || !this.sim.trains.includes(o.want)) continue;
      const rails = [...o.foul, o.road];
      if (rails.some((x) => x.line.tr.some((s) => s.t === tr && s.b > x.lo - 2 && s.a < x.hi + 2))) continue;
      if (tooClose(o, j) || rails.some((x) => mine.some((f) => overlap(x, f, APART)))) return true;
    }
    return false;
  }
  ask(tr, q, waited) {
    const { j } = q;
    j.foul.forEach((f) => (f.pend = false));
    j.pend = false;
    const behind = (waited < COURTESY && dueBefore(tr, q)) || !!cameFirst(this.sim, tr, q);
    const turn = !behind && waited > PATIENCE && Math.floor(waited / 60) % 3 !== 2; // now and then the others are let through
    j.futile = true;
    if (this.noRoomBeyond(tr, q)) {
      // a full road ahead: keep others from filling it up again, so that a gap opens for this train
      const tooLate = (f) => f.line.tr.some((s) => s.t !== tr && s.b <= guard(f) && committed(s.t, guard(f) - s.b));
      if (turn) for (const f of j.foul) if (f.line === j.B && !f.whole && !tooLate(f)) f.pend = j.pend = true;
      return;
    }
    // the rails between the signal and the points are needed as well
    j.road = roadTo(q);
    if (standsBefore(tr, j)) return; // its signal could not clear: the points would be shut for the others for nothing
    if (this.sim.ontoSingle(j) && this.sim.metOnSingle(tr)) return;
    if (j.B.loop && facesAnother(this.sim, tr, j.B)) return;
    if (behind) return;
    const rival = this.rival(tr, j);
    if (rival) {
      j.futile = rival.owner.v < 1; // one that is moving is soon gone: whoever comes later has to let this train go next
      return;
    }
    if (this.mustYield(tr, j, waited)) return;
    let ok = true;
    let futile = false; // somebody stands on the crossing itself: holding back others would not help
    for (const f of j.foul) {
      const gs = guard(f);
      let can = true;
      for (const s of f.line.tr) {
        if (s.t === tr) continue;
        if (s.b > gs && s.a < f.hi + 4) {
          ok = false;
          futile ||= s.t.v < 0.1 && (s.t.state === 'run' || f.whole);
        } else if (s.b <= gs && gs - s.b < 1000 && committed(s.t, gs - s.b)) can = false;
        else if (s.b <= entry(j, f) && committed(s.t, entry(j, f) - s.b)) can = false;
      }
      if (!can) ok = false;
      else if (turn && !f.whole) f.pend = true;
    }
    j.futile = futile;
    if (futile) j.foul.forEach((f) => (f.pend = false));
    j.pend = j.foul.some((f) => f.pend);
    if (ok) this.grant(tr, j);
  }
  grant(tr, j) {
    tr.idleSince = 0;
    if (this.sim.ontoSingle(j)) tr.single = true; // at once: a train at the far end may ask in the same moment
    j.owner = tr;
    j.pend = false;
    for (const f of j.foul) {
      f.pend = false;
      if (f.whole) continue;
      f.line.hold[f.blk] = 1;
      const g = f.line.sig[f.blk - 1];
      if (g) g.asp = 0;
    }
  }
}
