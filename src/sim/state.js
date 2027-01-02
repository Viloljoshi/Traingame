// A railway put into plain data and brought back: every train where it is, who holds which points, what has failed, who waits on the platforms.
// What can be worked out again (tracks, timetable, routes) is not written down, only named. A train, line or station that is not known any more is an error.
// Points and signals may have been laid anew since: those that are gone are left out, and a train that stands on new ones holds them.
// A train of the traffic that has been given another timetable or other tracks since the game was saved is left out; the player's own must be the same.
import { partThem } from './branch.js';
import { rerouteAgain } from './platforming.js';
import { rng } from './random.js';
import { Train } from './traffic.js';

const OBJECTS = ['bound', 'lastX', 'heldFor']; // of a train: plain data to be taken along whole
const LOOKS = new Set(['aboard', 'aboardAt', 'manNo', 'honked', 'gone']); // what the picture and the sound note on a train for themselves
const STOP = ['late', 'called'];
const CROSSING = ['since', 'pend', 'futile'];

const plain = (v) => v === null || ['number', 'string', 'boolean'].includes(typeof v);
const known = (v, what) => {
  if (v === undefined || v === null) throw new Error(`Unknown ${what} in the saved game`);
  return v;
};
/** plain data for JSON: maps, and numbers that JSON has no word for */
export const pack = (v) => {
  if (v instanceof Map) return { $map: [...v].map(([k, x]) => [k, pack(x)]) };
  if (v === Infinity) return { $num: 'Infinity' };
  if (Array.isArray(v)) return v.map(pack);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pack(x)]));
  return v;
};
/** what pack() made, as it was @param {*} v */
export const unpack = (v) => {
  if (Array.isArray(v)) return v.map(unpack);
  if (!v || typeof v !== 'object') return v;
  if (v.$map) return new Map(v.$map.map(([k, x]) => [k, unpack(x)]));
  if (v.$num) return Infinity;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unpack(x)]));
};
/**
 * The train with a number that runs on a day of the week: some numbers stand twice in the timetable, with other coaches at the weekend.
 * @param {object[]} trips @param {string} sys @param {string} n @param {number} day 0 Monday .. 6 @returns {object | undefined}
 */
export function tripOf(trips, sys, n, day) {
  const all = trips.filter((t) => t.sys === sys && t.n === n);
  return all.find((t) => (t.d >> day) & 1) || all[0];
}
/** the simple values among the fields of an object @param {object} o @param {Set<string>} [skip] */
export const values = (o, skip = new Set()) => Object.fromEntries(Object.entries(o).filter(([k, v]) => plain(v) && v !== Infinity && !skip.has(k)));

/** @param {Train} t @returns {object} */
export function packTrain(t) {
  const { sig } = t.path;
  return {
    n: t.trip.n,
    rake: t.rakeId,
    cars: t.cars,
    road: roadOf(t),
    is: values(t, LOOKS),
    has: pack(Object.fromEntries(OBJECTS.filter((k) => t[k]).map((k) => [k, t[k]]))),
    stops: t.stops.map((s) => STOP.map((k) => s[k] ?? null)),
    forms: t.forms === undefined ? 0 : t.forms && t.forms.n,
    passRed: t.passRed ? sig.indexOf(t.passRed) : -1,
    seen: sig.flatMap((q, i) => (q.seen ? [i] : [])),
    gaveWay: [...(t.gaveWay || [])].map(([j, since]) => [j.key, since]),
    yields: t.yields && { j: t.yields.j.key, to: t.yields.to },
  };
}
/** gives a new train the state of a saved one; its points are looked up later, when all routes are laid */
export function restoreTrain(t, d, find) {
  Object.assign(t, d.is, unpack(d.has));
  if (d.stops.length !== t.stops.length) throw new Error(`Other stops for ${d.n} in the saved game`);
  d.stops.forEach((s, i) => STOP.forEach((k, m) => (t.stops[i][k] = s[m] ?? (k === 'late' ? null : undefined))));
  if (d.forms !== 0) t.forms = d.forms && find(d.forms);
  t.passRed = t.path.sig[d.passRed] || null;
  for (const i of d.seen) if (t.path.sig[i]) t.path.sig[i].seen = true;
  return t;
}
const roadOf = (t) => t.path.pc.map((c) => c.line.id).join(' ');
/** has a train other stops or other tracks now than when it was saved? Older games hold no tracks, but where an express leaves the map */
function changed(t, d) {
  if (d.stops.length !== t.stops.length) return true;
  return d.road === undefined ? !!t.express && Math.abs(d.is.endP - t.endP) > 1 : d.road !== roadOf(t);
}
/** takes out trains of the traffic that would now stand on the same rails as another */
function untangle(sim, mine) {
  sim.mark();
  const lost = new Set();
  for (const l of sim.lines)
    for (const a of l.tr) for (const b of l.tr) if (a.t !== b.t && !lost.has(a.t) && !lost.has(b.t) && a.a < b.b && b.a < a.b) lost.add(a.t === mine ? b.t : a.t);
  for (const j of sim.points.crossings) if (lost.has(j.owner) || lost.has(j.want)) sim.points.free(j);
  sim.trains = sim.trains.filter((t) => !lost.has(t));
}
/** the points a train stands on @param {Train} t */
const under = (t) => t.path.jn.filter(({ p, end }) => t.p > p && t.p - t.len < end).map((q) => q.j);
/** after points were laid anew: every train holds those it stands on. Where two would stand on the same ones the first stays, before all the player's */
function holdPoints(sim, mine) {
  const held = new Map();
  const lost = new Set();
  for (const t of [...sim.trains].sort((a, b) => (b === mine) - (a === mine))) {
    const on = under(t);
    if (on.some((j) => held.has(j))) lost.add(t);
    else for (const j of on) held.set(j, t);
  }
  for (const t of lost) sim.points.forget(t);
  for (const [j, t] of held) {
    if (j.owner === t) continue;
    sim.points.free(j);
    Object.assign(j, { owner: t, since: sim.t });
  }
  sim.trains = sim.trains.filter((t) => !lost.has(t));
}
const packCrossing = (j, trains) => ({
  key: j.key,
  is: Object.fromEntries(CROSSING.map((k) => [k, j[k]])),
  owner: trains.indexOf(j.owner),
  want: trains.indexOf(j.want),
  road: j.road && [j.road.line.id, j.road.lo, j.road.hi],
  foul: j.foul.map((f) => [f.pend ? 1 : 0, f.done ? 1 : 0]),
});
function restoreCrossing(j, d, trains, net) {
  Object.assign(j, d.is, { owner: trains[d.owner] || null, want: trains[d.want] || null });
  j.road = d.road ? { line: known(net.lines[d.road[0]], 'line'), lo: d.road[1], hi: d.road[2] } : undefined;
  if (d.foul.length !== j.foul.length) return; // other rails cross here now: all stay closed until the train is over them
  j.foul.forEach((f, i) => Object.assign(f, { pend: !!d.foul[i][0], done: !!d.foul[i][1] }));
}
/** @param {import('./traffic.js').Sim} sim @returns {object} plain data */
export function packSim(sim) {
  const { trains } = sim;
  return {
    t: sim.t,
    rand: sim.rand.at(),
    nextEvent: sim.nextEvent,
    stats: { ...sim.stats },
    trains: trains.map(packTrain),
    queue: sim.queue.map(([at, t]) => [at, t.n]),
    formed: [...(sim.formed || [])],
    staying: pack(sim.staying),
    wait: { ...sim.demand.wait },
    last: { ...sim.demand.last },
    events: sim.events.map(({ sig, ...e }) => ({ ...e, sig: sig ? sig.i : -1 })),
    signals: sim.lines.flatMap((l) => l.sig.flatMap((g) => (g.apr > sim.t - 240 && g.apr ? [[l.id, g.i, g.apr]] : []))),
    crossings: sim.points.crossings.filter((j) => j.owner || j.want).map((j) => packCrossing(j, trains)),
  };
}
/**
 * Gives a railway, just made for the same day and hour, the state of a saved one.
 * @param {import('./traffic.js').Sim} sim @param {object} d from packSim @param {object[]} trips the timetable
 * @param {(d: object) => Train | undefined} [mine] a train that is there already, the player's
 */
export function restoreSim(sim, d, trips, mine = () => undefined) {
  const { net } = sim;
  const today = (t) => +!!((t.d >> sim.o.day) & 1);
  const byNumber = new Map(
    trips
      .filter((t) => t.sys === sim.sys)
      .sort((a, b) => today(a) - today(b))
      .map((t) => [t.n, t]),
  ); // today's come last and win
  const find = (n) => known(byNumber.get(n), `train ${n}`);
  for (const j of sim.points.crossings) sim.points.free(j);
  Object.assign(sim, { t: d.t, rand: rng(d.rand), nextEvent: d.nextEvent, stats: { ...d.stats }, formed: new Set(d.formed), staying: unpack(d.staying) });
  Object.assign(sim.demand, { wait: { ...d.wait }, last: { ...d.last } });
  sim.queue = d.queue.map(([at, n]) => [at, find(n)]);
  const all = d.trains.map((x) => {
    const own = mine(x);
    const t = own || new Train(sim, find(x.n), { rake: x.rake, cars: x.cars });
    rerouteAgain(sim, t, x.is.via);
    return !own && changed(t, x) ? null : restoreTrain(t, x, find);
  });
  sim.trains = all.filter(Boolean);
  const signal = (line, i) => known(net.lines[line], 'line').sig[i];
  for (const l of sim.lines) for (const g of l.sig) Object.assign(g, { fail: false, apr: 0 });
  for (const [line, i, apr] of d.signals) Object.assign(signal(line, i) || {}, { apr });
  sim.events = d.events.filter(({ sig, line }) => sig < 0 || signal(line, sig)).map(({ sig, ...e }) => (sig < 0 ? e : { ...e, sig: signal(e.line, sig) }));
  for (const e of sim.events) if (e.sig) e.sig.fail = true;
  const crossing = (key) => net.jns.get(key);
  d.trains.forEach((x, i) => {
    const t = all[i];
    if (!t) return;
    if (x.gaveWay.length) t.gaveWay = new Map(x.gaveWay.map(([key, since]) => [crossing(key), since]).filter(([j]) => j));
    if (x.yields && crossing(x.yields.j)) t.yields = { j: crossing(x.yields.j), to: x.yields.to };
  });
  const left = (i) => i >= 0 && !all[i];
  for (const c of d.crossings) if (crossing(c.key) && !left(c.owner) && !left(c.want)) restoreCrossing(crossing(c.key), c, all, net);
  const own = all[d.trains.findIndex((x) => mine(x))];
  if (d.crossings.some((c) => !crossing(c.key))) holdPoints(sim, own);
  if (all.length > sim.trains.length) untangle(sim, own);
  partThem(sim, own);
  sim.mark();
}
