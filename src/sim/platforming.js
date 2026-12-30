// Platforms given out on the day: a fast train that nears Kalyan and would have to wait for its platform is sent to an empty one of 4 to 7.
// The train nearest to the entry signal is served first, be it late or on time, local or express.
import { CODE, platformsFor, trackOf } from './kalyan.js';

const NEAR = 5000; // metres from the platform from which on a train is looked at
const EVERY = 3; // seconds between two looks
const TO_STOP = [180, 0.55]; // metres, and m/s2: a train must still be able to stop with ease before the signal where the ways part
const CALL = { local: 65, express: 190 }; // seconds a train stands
const AWAY = 45; // seconds from its leaving until its tail is off the platform and the next one may run in
const HELD = 100; // seconds a train that should have left but stands at a red is reckoned to stay
const EARLY = 240; // seconds before its time that a train beginning here is put at its platform
const PACE = 14; // m/s a train averages on its way in
const GAIN = 20; // seconds another platform has to save, or a train stays where the timetable puts it
const AGAIN = 60; // seconds after which a train that still waits may be given yet another one
const PATIENT = 30; // seconds at a red after which the waiting itself counts against the platform it waits for
const ACROSS = 30; // seconds each running line costs that has to be crossed on the way in or out: all that use it stand still meanwhile
const RUSH = { with: 1, against: 0.6 }; // how much the waiting of others counts: more for those that run with the crowd, to Mumbai before noon and home after it
const TAIL = 230; // metres beyond the stopping place at which a train is off the platform

/** the number of the platform a train passes at Kalyan, and where on its way that is @returns {{no: string, p: number} | null} */
function bookedAt(sim, train) {
  if (train.booked?.path !== train.path) {
    const piece = train.path.pc.find((c) => c.line.st[CODE] !== undefined && c.line.st[CODE] >= c.s0 && c.line.st[CODE] <= c.s1);
    const no = piece && sim.net.platform(piece.line, CODE);
    train.booked = { path: train.path, at: no ? { no, p: piece.p0 + piece.line.st[CODE] - piece.s0 } : null };
  }
  return train.booked.at;
}
const choices = (sim, train) => (train.choices ||= platformsFor(train.trip, sim.net.order[sim.sys]));
const callOf = (train) => (train.stops.some((s) => s.c === CODE) ? (train.express ? CALL.express : CALL.local) : 0);

/** seconds until a train is at the platform, and until it has left it again; null once it has */
function stay(sim, train, at) {
  const left = at.p - train.p;
  if (train.p - train.len > at.p + TAIL) return null;
  const here = train.state === 'dwell' && Math.abs(left) < TAIL;
  if (here) return { from: 0, to: (train.dwellEnd > sim.t ? train.dwellEnd - sim.t : HELD) + AWAY };
  if (left < 0) return { from: 0, to: train.v < 1 ? AWAY * 2 : AWAY };
  const standing = train.state === 'dwell' ? Math.max(0, train.dwellEnd - sim.t) : 0;
  const from = standing + left / PACE;
  return { from, to: from + callOf(train) + AWAY };
}
/** trains that will begin their run at one of these platforms before long */
function starters(sim) {
  const soon = [];
  for (const [due, trip] of sim.queue) {
    if (due - sim.t > EARLY + 600) break;
    const no = trip.s[0][0] === CODE && ['4', '5', '6', '7'].find((n) => trackOf(n, trip.dir) === trip.l[0][0]);
    if (no) soon.push({ no, dir: trip.dir, from: Math.max(0, due - EARLY - sim.t), to: Math.max(0, due - sim.t) + AWAY });
  }
  return soon;
}
const LINES = ['C_US', 'C_DS', 'C_DF', 'C_UF', 'C_D5', 'C_U6']; // side by side at the ends of the platforms, from the slow side over
const BESIDE = { 4: 2, 5: 3, 6: 4, 7: 4 }; // where among them the platforms lie
/** running lines a train cuts across between the line it comes on, a platform and the line it leaves by */
function crossed(legs, no) {
  const at = legs.findIndex(([line, code]) => code === CODE && trackOf(no, 1) === line);
  const ways = at < 0 ? [] : [legs[at - 1]?.[0], legs[at + 1]?.[0]];
  return ways.reduce((n, line) => n + (LINES.includes(line) ? Math.max(0, Math.abs(LINES.indexOf(line) - BESIDE[no]) - 1) : 0), 0);
}
const rushes = (sim, dir) => (sim.t / 3600 < 12 ? dir < 0 : dir > 0);
/** seconds of waiting if this train came in at a platform: its own, and that of the trains due there soon after it */
function costOf(sim, no, mine, others) {
  let [own, theirs] = [0, 0];
  for (const o of others) {
    if (o.no !== no) continue;
    if (o.from <= mine.from) own = Math.max(own, o.to - mine.from);
    else theirs = Math.max(theirs, (mine.to - o.from) * (rushes(sim, o.dir) ? RUSH.with : RUSH.against));
  }
  return own + theirs;
}
/** the last place where the way of a train may still be changed: short of the signal before the first points that are not the same any more */
function decideBy(train, path) {
  const parts = train.path.pc.findIndex((c, i) => c.line !== path.pc[i]?.line || Math.abs(c.s1 - path.pc[i].s1) > 1);
  if (parts < 0) return -Infinity;
  const signals = [train.path, path].flatMap((w) => w.jn.filter((q) => q.p >= w.pc[parts].p0 - 1).slice(0, 1)).map((q) => (q.sig ? q.sig.p : q.p - 60));
  return Math.min(...signals, train.path.pc[parts].p0 + train.path.pc[parts].s1 - train.path.pc[parts].s0);
}
const inTime = (train, p) => p - train.p > (train.v < 0.5 ? 1 : TO_STOP[0] + train.v ** 2 / (2 * TO_STOP[1]));

/** sends a train over other tracks from here on: its next stops, its signals and its points are those of the new way */
export function reroute(sim, train, { no, legs }) {
  const { path: old } = train;
  const path = sim.pathOver(legs, train);
  const kept = new Set(path.jn.map((q) => q.j));
  const asked = old.jn.find((q) => q.j.want === train && !kept.has(q.j));
  if (asked) train.queued = asked.j.since;
  for (const { j } of old.jn) if ((j.owner === train || j.want === train) && !kept.has(j)) sim.points.free(j);
  Object.assign(train, { path, legs, via: no, passes: undefined });
  train.placeStops(sim);
  for (const q of path.sig) q.seen = old.sig.find((o) => o.g === q.g)?.seen;
  train.passRed = train.passRed && path.sig.find((q) => q.g === train.passRed.g);
  Object.assign(train, { sg: 0, lm: 0 });
  train.sync();
  train.span(train.spans);
}
/** can a train still be sent that way? One that stands waiting is only sent where it can go in at once */
function possible(sim, train, path) {
  if (!inTime(train, decideBy(train, path))) return false;
  const next = path.jn.find((q) => q.p > train.p);
  return !(train.stuck > PATIENT) || !next || next.p > train.p + NEAR || sim.points.open(train, next);
}
/** the way of a train that had been given another platform when it was saved @param {object} sim @param {object} train @param {string} [via] number of that platform */
export function rerouteAgain(sim, train, via) {
  const way = via && choices(sim, train).find((c) => c.no === via);
  if (way) reroute(sim, train, way);
}
/** has the road over the points been set for this train already? */
const roadSet = (train) => train.path.jn.some((q) => q.j.owner === train && q.p > train.p);

/** gives every train near Kalyan the platform where it and the others wait least @param {import('./traffic.js').Sim} sim */
export function givePlatforms(sim) {
  if (sim.sys !== 'CR' || sim.t < (sim.platformsAt || 0)) return;
  sim.platformsAt = sim.t + EVERY;
  const near = sim.trains
    .filter((t) => !t.gone && !t.crashed)
    .map((train) => ({ train, at: bookedAt(sim, train) }))
    .filter(({ train, at }) => at && Math.abs(at.p - train.p) < NEAR)
    .map((q) => ({ ...q, no: q.at.no, dir: q.train.dir, ...stay(sim, q.train, q.at) }))
    .filter((q) => q.to !== undefined)
    .sort((a, b) => a.from - b.from);
  const begin = starters(sim);
  for (const q of near) {
    const { train, at } = q;
    if (q.from < 1 || sim.t - (train.movedAt ?? -Infinity) < AGAIN || roadSet(train)) continue;
    const others = [...near.filter((o) => o !== q), ...begin];
    const now = costOf(sim, q.no, q, others) + ACROSS * crossed(train.legs || train.trip.l, q.no) + (train.stuck > PATIENT ? train.stuck : 0);
    if (now < GAIN) continue;
    const ranked = choices(sim, train)
      .filter((c) => c.no !== at.no)
      .map((c) => ({ ...c, cost: costOf(sim, c.no, q, others) + ACROSS * crossed(c.legs, c.no) }))
      .filter((c) => c.cost < now - GAIN)
      .sort((a, b) => a.cost - b.cost);
    const best = ranked.find((c) => possible(sim, train, sim.pathOver(c.legs, train)));
    if (!best) continue;
    reroute(sim, train, best);
    train.moved ||= at.no;
    train.movedAt = sim.t;
    q.no = best.no;
    if (train.player) sim.say('info', `Signalman: platform ${best.no} at Kalyan, ${at.no} is occupied`);
  }
}
