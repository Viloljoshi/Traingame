// What a local does when it has reached the end of its line: the same rake goes back as another train.
const SOONEST = 2 * 60; // seconds a crew needs to change ends
const LATEST = 45 * 60; // a rake standing longer than this would block the platform

/** @returns {string|undefined} the platform a trip of the timetable starts from */
function platformOf(net, trip) {
  const line = net.lines[trip.l[0][0]];
  return line && net.platform(line, trip.s[0][0]);
}

/** the trips some other train is already said to form in the timetable */
const promised = (sim) => (sim.promised ||= new Set(sim.trips.map((q) => q.nx).filter(Boolean)));

/**
 * The service the rake of a local forms after its last stop: the one the timetable names, or else the next one that leaves from the same platform with as many cars.
 * The player's own train, whose run ends there, may also take the next one from another platform of the terminus.
 * It is decided once, and no two trains are given the same one.
 * @param {object} sim the running traffic @param {object} t a train @returns {?object} a trip of the timetable, or null when the rake goes to the sidings or nothing suits
 */
export function nextService(sim, t) {
  if (t.forms !== undefined) return t.forms;
  if (t.express || t.trip.y) return (t.forms = null);
  const taken = (sim.formed ||= new Set());
  const take = (q) => (q && taken.add(q.n), (t.forms = q || null));
  const named = t.trip.nx && !taken.has(t.trip.nx) && sim.trips.find((q) => q.n === t.trip.nx);
  if (named) return take(named);
  if (t.player && t.trip.nx && sim.after?.n === t.trip.nx) return take(sim.after);
  const end = t.stops.at(-1);
  const due = end.a + Math.max(0, t.delay || 0);
  const free = ([at, q]) =>
    q.k === 'L' && q.sys === t.sys && q.s[0][0] === end.c && at >= due + SOONEST && at <= due + LATEST && !taken.has(q.n) && !promised(sim).has(q.n);
  const list = sim.queue.filter(free).sort((a, b) => a[0] - b[0]).map((x) => x[1]); // prettier-ignore
  const asLong = (q) => q.c === t.trip.c;
  const here = list.find((q) => asLong(q) && platformOf(sim.net, q) === end.pf);
  return take(here || (t.player && (list.find(asLong) || list[0])));
}
