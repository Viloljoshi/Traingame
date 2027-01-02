// Keeping to the timetable: when a train is due where, who goes first at a junction, and what early trains do.
import { crowdedAt } from './nodes.js';

const V = (k) => k / 3.6;
const CLOSE_BEHIND = 900; // metres within which a following train counts as pressing
const MAKES_WAY = 90; // seconds before its time a local leaves to let a train in that is not due yet
const PULL_IN = 0.93; // share of the line speed an express averages while it is let run
const SETTLE = 75; // seconds an express needs on top of that to slow down into its first stop
const FASTEST = 25; // m/s: nobody is reckoned to be anywhere sooner than at this pace
const PRESSING = 2000; // metres within which a late train behind makes an early one get on with it
const DAWDLE = V(45); // the slowest an early express is made to run

const GOES_AFTER = new Set(['C_D_TNA3']); // starters that wait for a train on the line they join: Thane 3 lets the train at platform 2 go first
const ALONGSIDE = 1500; // metres before the points in which such a train counts

/** when a train should pass a place on its way, seconds of the day, read between its timetabled stops */
export function dueAt(train, p) {
  const S = train.stops;
  if (p <= S[0].p) return S[0].d;
  for (let i = 1; i < S.length; i++)
    if (p <= S[i].p) {
      const f = (p - S[i - 1].p) / Math.max(1, S[i].p - S[i - 1].p);
      return S[i - 1].d + (S[i].a - S[i - 1].d) * f;
    }
  return S.at(-1).d;
}
/** seconds a train needs at the very least to a place on its way @param {object} train @param {number} p metres along its path */
export const atBest = (train, p) => Math.max(0, p - train.p) / FASTEST;
/** seconds an unhindered express takes between two places on its path */
export function runTime(path, from, to, maxKmh) {
  const { lim } = path;
  let t = 0;
  for (let i = 0; i < lim.length; i++) {
    const a = Math.max(from, lim[i].p);
    const b = Math.min(to, lim[i + 1]?.p ?? path.len);
    if (b > a) t += (b - a) / (Math.min(lim[i].v, V(maxKmh)) * PULL_IN);
  }
  return t + SETTLE;
}
/** the trains that are kept waiting by this one standing at its platform */
function waiting(train, junctions) {
  const { line } = train.path.piece(train.p);
  const tail = train.spans[0]?.line === line ? train.spans[0].a : 0;
  const behind = (line.tr || []).filter((s) => s.t !== train && s.b <= tail + 1 && tail - s.b < CLOSE_BEHIND && s.t.next()).map((s) => s.t);
  const atPoints = [...junctions]
    .filter((j) => j.want && j.want !== train && j.want.v < 1)
    .filter((j) => j.B === line || j.B === line.twin || j.foul.some((f) => f.line === line && f.lo < tail + train.len && f.hi > tail - 300))
    .map((j) => j.want);
  return [...behind, ...atPoints];
}
/**
 * How many seconds before its time a local may leave to make way: a minute and a half for any train that waits,
 * as many as it takes for one that is due itself, none if nobody waits.
 */
export function makesWay(train, junctions, now) {
  const others = waiting(train, junctions);
  if (!others.length) return 0;
  return others.some((o) => dueAt(o, o.p) < now) ? Infinity : MAKES_WAY;
}
/** is somebody close behind who is late already? */
function pressed(train, now) {
  const tail = train.p - train.len;
  // one that has ended its run has no next stop: it goes nowhere, so it does not press
  const late = (t) => !!t.next() && (t.state === 'dwell' ? t.next().d : dueAt(t, t.p)) < now - 60;
  for (const c of train.path.pc) {
    if (c.p0 > tail) break;
    if (c.p0 + c.s1 - c.s0 < tail - PRESSING) continue;
    const from = c.p0 - c.s0;
    if ((c.line.tr || []).some((s) => s.t !== train && s.b >= c.s0 && s.b <= c.s1 && from + s.b <= tail && tail - from - s.b < PRESSING && late(s.t))) return true;
  }
  return false;
}
/**
 * The timetable gives fast locals more time than they need before the big interchanges, because in the rush they close up there. One that is early uses it up on the way.
 * @param {object} train @param {object} next its next stop @param {number} now seconds of the day @param {boolean} rush
 */
const closesUp = (train, next, now, rush) => rush && !train.player && !!train.trip.f && crowdedAt(next.c, train, now) && !pressed(train, now);
/** the speed an express that is ahead of its time is held to, and a fast local before a crowded station; else Infinity */
export function dawdle(train, now, rush = false) {
  const next = train.next();
  if (!next || !(train.express || closesUp(train, next, now, rush))) return Infinity;
  const time = next.a - now - SETTLE;
  const way = next.p - train.p;
  if (time <= 0 || way < 1500) return Infinity;
  return Math.max(DAWDLE, way / time);
}
/** a train on the line that is to be joined, close to the points and due there earlier: it goes first */
export function dueBefore(train, q) {
  const { B, sB } = q.j;
  if (B.loop) return false;
  if (GOES_AFTER.has(q.j.A.id)) return (B.tr || []).some((s) => s.t !== train && s.b <= sB && sB - s.b < ALONGSIDE);
  const mine = dueAt(train, q.p);
  return (B.tr || []).some((s) => {
    const o = s.t;
    if (o === train || o.express !== train.express || s.b > sB || sB - s.b > 1300) return false;
    const c = o.path.pc.find((x) => x.line === B && x.s0 <= sB && x.s1 >= sB);
    return !!c && dueAt(o, c.p0 + sB - c.s0) < mine - 20;
  });
}
