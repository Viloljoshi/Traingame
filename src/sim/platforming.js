// Platforms given out on the day: a fast train that nears one of the stations of hubs.js and would have to wait for its platform is sent to an empty one.
// The train nearest to the entry signal is served first, be it late or on time, local or express.
import { HUBS, hubsOf, platformsFor, trackOf } from './hubs.js';
import { crowdedAt, withTheCrowd } from './nodes.js';

const NEAR = 5000; // metres from the platform from which on a train is looked at
const EVERY = 3; // seconds between two looks
const TO_STOP = [180, 0.55]; // metres, and m/s2: a train must still be able to stop with ease before the signal where the ways part
const CALL = { local: 65, express: 190 }; // seconds a train stands
const CROWD = 45; // and how much longer where the crowd of the rush holds it
const AWAY = 45; // seconds from its leaving until its tail is off the platform and the next one may run in
const HELD = 100; // seconds a train that should have left but stands at a red is reckoned to stay
const EARLY = 240; // seconds before its time that a train beginning here is put at its platform
const PACE = 14; // m/s a train averages on its way in
const GAIN = 20; // seconds another platform has to save, or a train stays where the timetable puts it
const AGAIN = 60; // seconds after which a train that still waits may be given yet another one
const PATIENT = 30; // seconds at a red after which the waiting itself counts against the platform it waits for
const ACROSS = 30; // seconds each running line costs that has to be crossed on the way in or out: all that use it stand still meanwhile
const RUSH = { with: 1, against: 0.6 }; // how much the waiting of others counts: more for those that run with the crowd, to Mumbai before noon and home after it
const SHORT = 120; // seconds of waiting that are better than a platform too short for the train
const TAIL = 230; // metres beyond the stopping place at which a train is off the platform

/** the number of the platform a train passes at a hub, and where on its way that is @returns {{no: string, p: number} | null} */
function bookedAt(sim, train, { code }) {
  if (train.booked?.path !== train.path) train.booked = { path: train.path };
  const { booked } = train;
  if (booked[code] === undefined) {
    const piece = train.path.pc.find((c) => c.line.st[code] !== undefined && c.line.st[code] >= c.s0 && c.line.st[code] <= c.s1);
    const no = piece && sim.net.platform(piece.line, code);
    booked[code] = no ? { no, p: piece.p0 + piece.line.st[code] - piece.s0 } : null;
  }
  return booked[code];
}
const legsOf = (train) => train.legs || train.trip.l;
/** the platforms a train may use at a hub, on the way it has now */
function choices(sim, train, hub) {
  const legs = legsOf(train);
  if (train.choices?.legs !== legs) train.choices = { legs };
  return (train.choices[hub.code] ||= platformsFor(hub, train.trip, sim.net.order[sim.sys], legs));
}
function callOf(sim, train, code) {
  if (!train.stops.some((s) => s.c === code)) return 0;
  if (train.express) return CALL.express;
  return CALL.local + (crowdedAt(code, train, sim.t) ? CROWD : 0);
}

/** seconds until a train is at the platform, and until it has left it again; null once it has */
function stay(sim, train, at, code) {
  const left = at.p - train.p;
  if (train.p - train.len > at.p + TAIL) return null;
  const here = train.state === 'dwell' && Math.abs(left) < TAIL;
  if (here) return { from: 0, to: (train.dwellEnd > sim.t ? train.dwellEnd - sim.t : HELD) + AWAY };
  if (left < 0) return { from: 0, to: train.v < 1 ? AWAY * 2 : AWAY };
  const standing = train.state === 'dwell' ? Math.max(0, train.dwellEnd - sim.t) : 0;
  const from = standing + left / PACE;
  return { from, to: from + callOf(sim, train, code) + AWAY };
}
/** trains that will begin their run at one of these platforms before long */
function starters(sim, hub) {
  const soon = [];
  for (const [due, trip] of sim.queue) {
    if (due - sim.t > EARLY + 600) break;
    const no = trip.s[0][0] === hub.code && Object.keys(hub.tracks[trip.dir]).find((n) => trackOf(hub, n, trip.dir) === trip.l[0][0]);
    if (no) soon.push({ no, dir: trip.dir, from: Math.max(0, due - EARLY - sim.t), to: Math.max(0, due - sim.t) + AWAY });
  }
  return soon;
}
/** running lines a train cuts across between the line it comes on, a platform and the line it leaves by */
export function crossed({ code, lines, beside }, legs, no) {
  const at = legs.findIndex(([, c, back]) => c === code && !back);
  if (at < 0) return 0;
  const place = beside[no] ?? lines.indexOf(legs[at][0]);
  const ways = [legs[at - 1]?.[0], legs[at + 1]?.[0]].filter((line) => lines.includes(line));
  return ways.reduce((n, line) => n + Math.max(0, Math.ceil(Math.abs(lines.indexOf(line) - place)) - 1), 0);
}
/** what speaks against a platform, in seconds, whoever else is there */
const drawback = (sim, hub, train, legs, no) => ACROSS * crossed(hub, legs, no) + (train.cars > (hub.most?.[no] ?? Infinity) ? SHORT : 0);
/** seconds of waiting if this train came in at a platform: its own, and that of the trains due there soon after it */
function costOf(sim, no, mine, others) {
  let [own, theirs] = [0, 0];
  for (const o of others) {
    if (o.no !== no) continue;
    if (o.from <= mine.from) own = Math.max(own, o.to - mine.from);
    else theirs = Math.max(theirs, (mine.to - o.from) * (withTheCrowd(o.dir, sim.t) ? RUSH.with : RUSH.against));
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

/** the platforms a train was given on the way, as they are saved: 'BVI:8 DDR:5' */
const noted = (via, code, no) => [...viaOf(via).filter(([c]) => c !== code), [code, no]].map((q) => q.join(':')).join(' ');
/** the same as pairs of station and platform; games saved before other stations had a choice hold the number at Kalyan alone */
const viaOf = (via) => (via ? via.split(' ').map((q) => (q.includes(':') ? q.split(':') : ['KYN', q])) : []);
/** was a train sent to this platform on the day? @param {object} train @param {string} code @returns {string | undefined} its number */
export const givenAt = (train, code) => viaOf(train.via).find(([c]) => c === code)?.[1];
/** sends a train over other tracks from here on: its next stops, its signals and its points are those of the new way */
export function reroute(sim, train, { code }, { no, legs }) {
  const { path: old } = train;
  const path = sim.pathOver(legs, train);
  const kept = new Set(path.jn.map((q) => q.j));
  const asked = old.jn.find((q) => q.j.want === train && !kept.has(q.j));
  if (asked) train.queued = asked.j.since;
  for (const { j } of old.jn) if ((j.owner === train || j.want === train) && !kept.has(j)) sim.points.free(j);
  Object.assign(train, { path, legs, via: noted(train.via, code, no), passes: undefined });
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
/** the way of a train that had been given other platforms when it was saved @param {object} sim @param {object} train @param {string} [via] what noted() made of them */
export function rerouteAgain(sim, train, via) {
  for (const [code, no] of viaOf(via)) {
    const hub = HUBS[code];
    const way = hub && choices(sim, train, hub).find((c) => c.no === no);
    if (way) reroute(sim, train, hub, way);
  }
}
/** has the road over the points been set for this train already? */
const roadSet = (train) => train.path.jn.some((q) => q.j.owner === train && q.p > train.p);

/** the trains at a hub and on their way there, with the time each takes its platform: the nearest first */
function nearing(sim, hub) {
  return sim.trains
    .filter((t) => !t.gone && !t.crashed)
    .map((train) => ({ train, at: bookedAt(sim, train, hub) }))
    .filter(({ train, at }) => at && Math.abs(at.p - train.p) < NEAR)
    .map((q) => ({ ...q, no: q.at.no, dir: q.train.dir, ...stay(sim, q.train, q.at, hub.code) }))
    .filter((q) => q.to !== undefined)
    .sort((a, b) => a.from - b.from);
}
/** the platform that saves a train enough waiting to be worth the change, or undefined */
function better(sim, hub, q, others) {
  const { train, no } = q;
  const now = costOf(sim, no, q, others) + drawback(sim, hub, train, legsOf(train), no) + (train.stuck > PATIENT ? train.stuck : 0);
  if (now < GAIN) return undefined;
  return choices(sim, train, hub)
    .filter((c) => c.no !== no)
    .map((c) => ({ ...c, cost: costOf(sim, c.no, q, others) + drawback(sim, hub, train, c.legs, c.no) }))
    .filter((c) => c.cost < now - GAIN)
    .sort((a, b) => a.cost - b.cost)
    .find((c) => possible(sim, train, sim.pathOver(c.legs, train)));
}
/** gives every train near a hub the platform where it and the others wait least */
function giveAt(sim, hub) {
  const near = nearing(sim, hub);
  const begin = starters(sim, hub);
  for (const q of near) {
    const { train, no } = q;
    if (q.from < 1 || sim.t - (train.movedAt ?? -Infinity) < AGAIN || roadSet(train)) continue;
    const best = better(sim, hub, q, [...near.filter((o) => o !== q), ...begin]);
    if (!best) continue;
    reroute(sim, train, hub, best);
    train.movedAt = sim.t;
    q.no = best.no;
    if (train.player) sim.say('info', `Signalman: platform ${best.no} at ${hub.name}, ${no} is occupied`);
  }
}
/** gives the trains near the stations of hubs.js their platforms @param {import('./traffic.js').Sim} sim */
export function givePlatforms(sim) {
  if (sim.t < (sim.platformsAt || 0)) return;
  sim.platformsAt = sim.t + EVERY;
  for (const hub of hubsOf(sim.sys)) giveAt(sim, hub);
}
