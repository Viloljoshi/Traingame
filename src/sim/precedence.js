// Express before local, on the Central line: a local that would get in the way of an express close by is kept at its signal until that has gone through.
const RAILWAY = 'CR';
const NEAR = 4500; // metres from the points within which an express is looked for
const SOON = 170; // seconds until it is there: a local kept waiting for longer would only lose its own path
const LEAST_SPEED = 13; // m/s reckoned for an express that is slow at the moment
const OFTEN = 0.75; // how often the section controller decides for the express
const LONGEST = 180; // seconds a local is kept at one place at most
const PLACES = 2; // and at how many places on one run
const ENOUGH = 240; // seconds of waiting for expresses on one run after which a local goes first
const LATE = 600; // seconds: a local that is this late already is let go
const SHOWN = 3; // seconds the reason stays up after the last look
const AT_ONCE = 5; // seconds after which others are held back for an express that asks for points
const WAVED_IN = 0.7; // share of the waits at the home signal of a busy station that an express is spared

/** @param {object} sim @param {object} train @returns {boolean} does this train go before locals? */
export const hasPriority = (sim, train) => sim.sys === RAILWAY && !!train.express;

/** an express is mostly given its platform straight away */
export const wavedIn = (sim, train) => hasPriority(sim, train) && sim.rand() < WAVED_IN;

/** the same answer every time for one local, one express and one day: does the controller let the express go first? */
function decided(local, express, seed) {
  let h = 2166136261 ^ seed;
  for (const c of `${local.id}/${express.id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return ((h >>> 0) % 1000) / 1000 < OFTEN;
}
/** metres along an express's way to where it meets these rails, or null */
function meets(express, rails) {
  let first = null;
  for (const c of express.path.pc)
    for (const f of rails) {
      if (c.line !== f.line || f.hi < c.s0 || f.lo > c.s1) continue;
      const p = c.p0 + Math.max(f.lo, c.s0) - c.s0;
      const end = c.p0 + Math.min(f.hi, c.s1) - c.s0;
      if (end > express.p - express.len && (first === null || p < first)) first = p;
    }
  return first;
}
/** does the local stand on the way of the express? Then keeping it there would keep both */
const inTheWay = (local, express, upTo) =>
  express.path.pc.some((c) =>
    local.spans.some((s) => {
      const [a, b] = [Math.max(s.a, c.s0), Math.min(s.b, c.s1)];
      return s.line === c.line && b > a && c.p0 + b - c.s0 > express.p && c.p0 + a - c.s0 < upTo;
    }),
  );

/** the express that comes to these rails soon, with a clear road to them */
function coming(sim, local, rails) {
  for (const x of sim.trains) {
    if (!x.express || x.gone || x.crashed) continue;
    const at = meets(x, rails);
    if (at === null || at - x.p > NEAR) continue;
    const stands = x.state === 'dwell' ? Math.max(0, x.dwellEnd - sim.t) : 0;
    if (stands + Math.max(0, at - x.p) / Math.max(x.v, LEAST_SPEED) > SOON) continue;
    if (inTheWay(local, x, at) || sim.points.somebodyAhead(x, at)) continue;
    if (decided(local, x, sim.o.seed)) return x;
  }
  return null;
}
/**
 * The express a local has to let go first at a set of points, or null. Notes on the local why it waits.
 * @param {object} sim @param {object} local @param {object} j the points it asks for
 */
export function expressFirst(sim, local, j) {
  if (sim.sys !== RAILWAY || local.express || !sim.o.chaos || local.delay > LATE || hadEnough(local)) return null;
  const places = (local.gaveWay ||= new Map());
  const since = places.get(j);
  if (since === undefined ? places.size >= PLACES : sim.t - since > LONGEST) return null;
  const x = coming(sim, local, [...j.foul, { line: j.A, lo: j.sA, hi: j.sA + j.bl * 0.5 }]);
  if (!x) return null;
  if (since === undefined) places.set(j, sim.t);
  tell(sim, local, x);
  return x;
}
/** has this local given way long enough for one run? */
export const hadEnough = (local) => (local.gaveTime || 0) > ENOUGH;

/** does a train stand still for a signal, not for its passengers? */
export const keptWaiting = (train, now) => train.v < 1 && (train.state === 'run' || train.dwellEnd <= now);

/** what the driver reads beside the red signal; counts the time spent there */
export function tell(sim, local, express) {
  const { heldFor } = local;
  const last = heldFor?.express ? heldFor.until - SHOWN : sim.t;
  if (keptWaiting(local, sim.t) && sim.t - last < SHOWN) local.gaveTime = (local.gaveTime || 0) + Math.max(0, sim.t - last);
  const name = express.trip.nm ? `${express.id} ${express.trip.nm}` : `express ${express.id}`;
  local.heldFor = { code: '', until: sim.t + SHOWN, why: `${name} goes first`, express: express.id };
}
/** @returns {number} seconds a train waits at points before others are held back for it */
export const patience = (sim, train, usual) => (hasPriority(sim, train) ? AT_ONCE : usual);
