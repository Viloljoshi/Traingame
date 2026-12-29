// Empty rakes: the runs between the sidings and the platform where a rake begins or ends its day. They are trips of the timetable, k: 'E', and carry nobody.
import { Train } from './traffic.js';

const SETTLE = 8; // seconds an empty rake stands at the platform before it counts as the train it forms
const AWAITED = 1200; // seconds after its time for which a train waits for its rake; then another one is found for it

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
/** @returns {Map<string, object>} the empty runs that bring a rake, by the number of the train it forms */
const bringing = (sim) => (sim.bringing ||= new Map(sim.trips.filter((q) => isEmpty(q) && q.nx).map((q) => [q.nx, q])));
/** does the rake of this train come from the sidings? */
export const comesEmpty = (sim, trip) => bringing(sim).has(trip.n);
/** is it still on its way? Then the train must not appear out of nothing */
export function awaited(sim, trip) {
  const run = bringing(sim).get(trip.n);
  if (!run || sim.t - leavesAt(trip) > AWAITED) return false;
  return sim.trains.some((t) => t.trip === run && !t.gone) || sim.queue.some(([, q]) => q === run);
}
/** what a rake does next that needs no other platform and no other crew: it goes on at once under a new number */
function continues(sim, tr) {
  if (tr.player || !tr.trip.nx || tr.si < tr.stops.length - 1) return null;
  const at = sim.queue.findIndex(([, q]) => q.n === tr.trip.nx);
  if (at < 0) return null;
  const next = sim.queue[at][1];
  return isEmpty(tr.trip) || isEmpty(next) ? { at, next } : null;
}
/**
 * An empty rake that has come to its platform becomes the train it forms, and the last train of a rake that goes to the sidings becomes an empty one.
 * Nothing moves: the same coaches stand in the same place.
 * @returns {?Train} the new train, already at the platform; the old one is to be taken away
 */
export function handOver(sim, tr) {
  const found = continues(sim, tr);
  if (!found) return null;
  const to = new Train(sim, found.next, { rake: tr.rakeId, cars: tr.cars });
  if (tr.unit) to.unit = tr.unit;
  sim.queue.splice(found.at, 1);
  to.sync();
  sim.stand(to);
  return to;
}
/** seconds an empty rake stands at its last stop before anything else happens */
export const settling = (tr) => (isEmpty(tr.trip) ? SETTLE : 0);
