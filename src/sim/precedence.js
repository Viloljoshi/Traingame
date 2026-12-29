// First come, first served at the junctions of the Central line: local or express, the train that reaches the rails first goes first. When two come at the same time, chance decides.
import { isEmpty } from './empties.js';

const RAILWAY = 'CR';
const NEAR = 4500; // metres from the points within which another train is looked for
const SOON = 170; // seconds until it is there: whoever waited for longer would only lose its own path
const LEAST_SPEED = 13; // m/s reckoned for a train that is slow at the moment
const TOGETHER = 20; // seconds between two trains that count as coming at the same time
const LONGEST = 180; // seconds a train is kept at one place at most
const PLACES = 2; // and at how many places on one run
const ENOUGH = 240; // seconds of waiting for others on one run after which a train goes first
const SHOWN = 3; // seconds the reason stays up after the last look

/** @param {object} sim @returns {boolean} are trains of this railway let through in the order they come, and told whom they wait for? */
export const inOrder = (sim) => sim.sys === RAILWAY;

/** chance decides between two trains, the same way for both of them and all day long: does a go before b? */
function luckier(a, b, seed) {
  const [p, q] = [a.id, b.id].sort();
  let h = 2166136261 ^ seed;
  for (const c of `${p}/${q}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return (h & 1) === (a.id === p ? 0 : 1);
}
/** seconds until a train is at a place on its way: what is left of its stop, then the way there */
const arrival = (train, p, now) => (train.state === 'dwell' ? Math.max(0, train.dwellEnd - now) : 0) + Math.max(0, p - train.p) / Math.max(train.v, LEAST_SPEED);

/** metres along a train's way to where it first meets these rails, or null */
function meets(train, rails) {
  let first = null;
  for (const c of train.path.pc) {
    if (c.p0 > train.p + NEAR) break;
    for (const f of rails) {
      if (c.line !== f.line || f.hi < c.s0 || f.lo > c.s1) continue;
      const p = c.p0 + Math.max(f.lo, c.s0) - c.s0;
      const end = c.p0 + Math.min(f.hi, c.s1) - c.s0;
      if (end > train.p - train.len && (first === null || p < first)) first = p;
    }
  }
  return first;
}
/** does a train stand on the way of the other? Then keeping it there would keep both */
const inTheWay = (train, other, upTo) =>
  other.path.pc.some((c) =>
    train.spans.some((s) => {
      const [a, b] = [Math.max(s.a, c.s0), Math.min(s.b, c.s1)];
      return s.line === c.line && b > a && c.p0 + b - c.s0 > other.p && c.p0 + a - c.s0 < upTo;
    }),
  );
/** does a train stand still for a signal, not for its passengers? */
export const keptWaiting = (train, now) => train.v < 1 && (train.state === 'run' || train.dwellEnd <= now);

/** has this train given way long enough for one run? */
export const hadEnough = (train) => (train.gaveTime || 0) > ENOUGH;

/**
 * The train that comes to these rails before this one does, with a clear road to them. Those that stand waiting are told apart by how long they wait (Interlocking.mustYield).
 * A train already let go first stays first; one that has stood waiting for its turn does not lose it by chance to a newcomer.
 */
function earlier(sim, train, at, rails, first) {
  const margin = keptWaiting(train, sim.t) ? -TOGETHER : TOGETHER;
  const mine = arrival(train, at, sim.t);
  for (const x of sim.trains) {
    if (x === train || x.gone || x.crashed || keptWaiting(x, sim.t)) continue;
    const p = meets(x, rails);
    if (p === null || p <= x.p || p - x.p > NEAR) continue;
    const theirs = arrival(x, p, sim.t);
    if (theirs > SOON) continue;
    if (x.id !== first && (theirs > mine + margin || (theirs > mine - TOGETHER && !luckier(x, train, sim.o.seed)))) continue;
    if (!inTheWay(train, x, p) && !sim.points.somebodyAhead(x, p)) return x;
  }
  return null;
}
/**
 * The train that goes first at a set of points because it is there earlier, or null. Notes on the one that asks why it waits.
 * @param {object} sim @param {object} train the train that asks for the points
 * @param {{p: number, j: object}} q the points, and where on its way they are
 * @returns {object | null}
 */
export function cameFirst(sim, train, { p, j }) {
  if (!inOrder(sim) || hadEnough(train)) return null;
  const places = (train.gaveWay ||= new Map());
  const since = places.get(j);
  if (since === undefined ? places.size >= PLACES : sim.t - since > LONGEST) return null;
  const settled = train.yields?.j === j ? train.yields.to : undefined;
  const x = earlier(sim, train, p, [...j.foul, { line: j.A, lo: j.sA, hi: j.sA + j.bl * 0.5 }], settled);
  if (!x) return null;
  train.yields = { j, to: x.id };
  if (keptWaiting(train, sim.t)) {
    if (since === undefined) places.set(j, sim.t);
    tell(sim, train, x);
  }
  return x;
}
/** how a waiting driver knows the other train */
const called = ({ id, trip, express }) =>
  isEmpty(trip) ? `Empty rake ${id.slice(1)}` : express ? `${id} ${trip.nm || 'express'}` : `${id} ${trip.f ? 'fast' : 'slow'} local`;

/** what the driver reads beside the red signal; counts the time spent there */
export function tell(sim, train, first) {
  const { heldFor } = train;
  const last = heldFor?.first ? heldFor.until - SHOWN : sim.t;
  if (keptWaiting(train, sim.t) && sim.t - last < SHOWN) train.gaveTime = (train.gaveTime || 0) + Math.max(0, sim.t - last);
  train.heldFor = { code: '', until: sim.t + SHOWN, why: `${called(first)} goes first`, first: first.id };
}
