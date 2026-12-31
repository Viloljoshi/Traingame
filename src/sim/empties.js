// Empty rakes: the runs between the sidings and the platform where a rake begins or ends its day. They are trips of the timetable, k: 'E', and carry nobody.
import { Train } from './traffic.js';
import { atBest } from './timekeeping.js';
import { rakeBefore } from './turnaround.js';

const SETTLE = 8; // seconds an empty rake stands at the platform before it counts as the train it forms
const CHANGE = 75; // seconds a rake that comes in late stands before it leaves as the next train

/** @param {?object} trip @returns {boolean} */
export const isEmpty = (trip) => trip?.k === 'E';
/** does the rake of this local go to the sidings after its last stop? @param {?object} trip */
export const toSidings = (trip) => !!trip?.y || /^E/.test(trip?.nx || '');
/** when a rake begins its run, seconds of the day: on the sidings it stands ready long before it leaves */
export const leavesAt = ({ s: [[, come, go = come]] }) => go * 60;
/** @returns {object|undefined} the train in the timetable that this empty rake becomes; undefined for one that goes to the sidings */
export const formedBy = (sim, trip) => (isEmpty(trip) && trip.nx ? sim.today.find((q) => q.n === trip.nx) : undefined);
/** does this train end its run on a siding? */
export const bedsDown = (tr) => !!tr.path.pc.at(-1).line.yard;
const PAST = 30; // metres past its mark at which a train may begin at most; further on nobody would come to its doors
const SOON = 300; // seconds before a rake is made ready on a siding from which on nobody else may stand there
/** does it stand across the points somebody else is waiting for, on the way to the siding behind? */
const acrossPoints = (sim, tr) =>
  sim.points.crossings.some((j) => j.want && j.want !== tr && j.foul.some((f) => f.line.tr.some((z) => z.t === tr && z.b > f.lo && z.a < f.hi)));
/**
 * Is another train about to use the siding this rake was left on, or to pass it? Then it has to be out of the way, or the other would wait on the running line with everybody behind it.
 * @param {object} sim @param {Train} tr a train that ended its run on a siding
 */
export function inTheWay(sim, tr) {
  const { siding } = tr.path.pc.at(-1).line;
  const uses = (id) => sim.net.lines[id].siding === siding;
  return (
    acrossPoints(sim, tr) ||
    sim.trains.some((t) => t !== tr && !t.gone && (bedsDown(t) || isEmpty(t.trip)) && t.path.pc.some((c) => c.line.siding === siding)) ||
    sim.queue.some(([at, q]) => at < sim.t + SOON && isEmpty(q) && uses(q.l[0][0]))
  );
}
/** a train that changes direction at Wadala Road, or comes empty from the sidings, is two trips of one rake */
export const oneRake = (trip) => !!trip.at || isEmpty(trip);
/** @param {?object} trip @returns {string|undefined} the number under which the very same rake goes on after this trip */
export const goesOnAs = (trip) => (trip && (oneRake(trip) || toSidings(trip)) ? trip.nx : undefined);
/** @returns {Map<string, object>} the empty runs that bring a rake, by the number of the train it forms */
const bringing = (sim) => (sim.bringing ||= new Map(sim.trips.filter((q) => isEmpty(q) && q.nx).map((q) => [q.nx, q])));
/** does the rake of this train come from the sidings? */
export const comesEmpty = (sim, trip) => bringing(sim).has(trip.n);
/** the run that brings the rake of a train: from the sidings, or as the train before it */
const runBefore = (sim, trip) => bringing(sim).get(trip.n) || (trip.k === 'L' ? rakeBefore(sim, trip) : undefined);
const MISSED = 100; // metres past its last stop at which a train has run by it: that of a player, for whom the run is over then
/** a local is in when it has stood at its last stop for as long as it takes to change ends; an empty rake is renumbered there, and until then it is on its way */
const isIn = (t, now) => !isEmpty(t.trip) && t.si >= t.stops.length - 1 && (t.state === 'dwell' ? now - t.arr >= CHANGE : t.p > t.stops.at(-1).p + MISSED);
/** is its rake still on its way, however late? Then the train waits for it: it must not appear out of nothing */
export function awaited(sim, trip) {
  const run = runBefore(sim, trip);
  return !!run && (sim.trains.some((t) => t.trip === run && !t.gone && !isIn(t, sim.t)) || sim.queue.some(([, q]) => q === run));
}
/** when a train that is not there yet can leave: at its time, or when its rake has come @returns {number} seconds of the day */
export function outAt(sim, trip) {
  const due = leavesAt(trip);
  if (!awaited(sim, trip)) return due;
  const run = runBefore(sim, trip);
  const t = sim.trains.find((x) => x.trip === run);
  const end = run.s.at(-1)[1] * 60;
  const comes = t ? Math.max(end + Math.max(0, t.delay), sim.t + atBest(t, t.stops.at(-1).p)) : Math.max(end, sim.t + end - leavesAt(run));
  return Math.max(due, comes + CHANGE);
}
/** what a rake does next that needs no other platform and no other crew: it goes on at once under a new number */
function continues(sim, tr) {
  if (tr.player || !tr.trip.nx || tr.si < tr.stops.length - 1) return null;
  const at = sim.queue.findIndex(([, q]) => q.n === tr.trip.nx);
  if (at < 0) return null;
  const next = sim.queue[at][1];
  return isEmpty(tr.trip) || isEmpty(next) ? { at, next } : null;
}
/** the same coaches under another number: rake, painted number and those seen aboard stay as they are */
function renumbered(sim, tr, trip) {
  const to = new Train(sim, trip, { rake: tr.rakeId, cars: tr.cars });
  if (tr.unit) to.unit = tr.unit;
  to.aboard = tr.aboard ?? tr.pax;
  return to;
}
/** puts a train that was made for the same coaches where they stand; a train that goes back the way it came has its front where the other had its tail */
function standAs(tr, to) {
  const { x, y } = tr.path.at(tr.dir === to.dir ? tr.p : Math.max(0, tr.p - tr.len), {});
  const { line, s0, p0 } = to.path.piece(to.p);
  const first = to.path.pc[0];
  const signal = to.path.sig.find((g) => g.p > to.p)?.p ?? Infinity;
  const there = Math.min(p0 + line.project(x, y).s - s0, signal - 2, to.p + PAST); // after a bad stop it is moved a little: it has to begin before its first signal
  to.p = Math.max(first.p0 - first.s0 + to.len + 1, there); // with every coach on the rails
}
/**
 * The empty rake the player has brought to its platform becomes the train it forms, in the same place; the player's train is always the player's to replace.
 * @param {object} sim @param {Train} tr the player's train @returns {?Train} the new train, or null where the rake forms none
 */
export function takeOver(sim, tr) {
  const trip = sim.after;
  if (!isEmpty(tr.trip) || !trip || trip.n !== tr.trip.nx) return null;
  const to = renumbered(sim, tr, trip);
  standAs(tr, to);
  sim.points.forget(tr);
  tr.gone = true;
  sim.trains = [...sim.trains.filter((t) => t !== tr), to];
  sim.keepForPlayer(trip);
  return to;
}
/**
 * An empty rake that has come to its platform becomes the train it forms, and the last train of a rake that goes to the sidings becomes an empty one.
 * Nothing moves: the same coaches stand in the same place.
 * @returns {?Train} the new train, already at the platform; the old one is to be taken away
 */
export function handOver(sim, tr) {
  const found = continues(sim, tr);
  if (!found) return null;
  const to = renumbered(sim, tr, found.next);
  sim.queue.splice(found.at, 1);
  to.sync();
  sim.stand(to);
  return to;
}
/** seconds an empty rake stands at its last stop before anything else happens */
export const settling = (tr) => (isEmpty(tr.trip) ? SETTLE : 0);
