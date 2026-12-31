// What a local does when it has reached the end of its line: the same rake goes back as another train.
const SOONEST = 2 * 60; // seconds a crew needs to change ends
const LATEST = 45 * 60; // a rake standing longer than this would block the platform
const USUAL = { here: 4, across: 6 }; // minutes in the timetable between two trains of which the first is taken to bring the rake of the second: at the same platform, or at another of the station

/** @returns {string|undefined} the platform a trip of the timetable starts from */
function platformOf(net, trip) {
  const line = net.lines[trip.l[0][0]];
  return line && net.platform(line, trip.s[0][0]);
}

/** the platform a trip of the timetable ends at */
function endsAt(net, trip) {
  const line = net.lines[trip.l.findLast((l) => l[0])[0]];
  return line && net.platform(line, trip.s.at(-1)[0]);
}
/** gives each train the first rake that is alike and has come in some minutes before @param {(t: object, end: boolean) => string} alike what the two have in common */
function match(before, starts, ends, alike, least) {
  const used = new Set(before.values());
  const free = new Map();
  for (const t of ends.filter((q) => !used.has(q))) {
    const key = alike(t, true);
    if (!free.has(key)) free.set(key, []);
    free.get(key).push(t);
  }
  for (const t of starts.filter((q) => !before.has(q.n))) {
    const rakes = free.get(alike(t, false)) || [];
    const wait = (q) => t.s[0][1] - q.s.at(-1)[1];
    const i = rakes.findIndex((q) => wait(q) >= least && wait(q) <= LATEST / 60);
    if (i >= 0) before.set(t.n, rakes.splice(i, 1)[0]);
  }
}
/**
 * Which local brings the rake of which: those the timetable names, and else the first one of the same length that ends at the same platform in good time, or at another platform of the station.
 * At the big termini trains come in at some platforms and leave from others.
 * @param {object} net @param {object[]} trips the trains of one day @returns {Map<string, object>} number of a train -> the trip before it
 */
export function pairUp(net, trips) {
  const locals = trips.filter((t) => t.k === 'L');
  const before = new Map(locals.filter((t) => t.nx).map((t) => [t.nx, t]));
  const brought = new Set(trips.filter((t) => t.k === 'E').map((t) => t.nx)); // from the sidings
  const starts = locals.filter((t) => !brought.has(t.n)).sort((a, b) => a.s[0][1] - b.s[0][1]);
  const ends = locals.filter((t) => !t.nx && !t.y).sort((a, b) => a.s.at(-1)[1] - b.s.at(-1)[1]);
  const station = (t, end) => `${end ? t.s.at(-1)[0] : t.s[0][0]} ${t.c} ${end ? -t.dir : t.dir}`; // it goes back the way it came
  match(before, starts, ends, (t, end) => `${station(t, end)} ${end ? endsAt(net, t) : platformOf(net, t)}`, USUAL.here);
  match(before, starts, ends, station, USUAL.across);
  return before;
}
/** the local that brings the rake of this train, or undefined @param {object} sim @param {object} trip */
export const rakeBefore = (sim, trip) => (sim.before ||= pairUp(sim.net, [...sim.today, ...sim.trips.filter((t) => t.k === 'E')])).get(trip.n);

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
  const own = sim.queue.find(([, q]) => !taken.has(q.n) && rakeBefore(sim, q) === t.trip)?.[1]; // it waits for this rake, however late
  if (own && (t.player || platformOf(sim.net, own) === end.pf)) return take(own);
  const due = end.a + Math.max(0, t.delay || 0);
  const free = ([at, q]) =>
    q.k === 'L' && q.sys === t.sys && q.s[0][0] === end.c && at >= due + SOONEST && at <= due + LATEST && !taken.has(q.n) && !promised(sim).has(q.n);
  const list = sim.queue.filter(free).sort((a, b) => a[0] - b[0]).map((x) => x[1]); // prettier-ignore
  const asLong = (q) => q.c === t.trip.c;
  const here = list.find((q) => asLong(q) && platformOf(sim.net, q) === end.pf);
  return take(here || (t.player && (list.find(asLong) || list[0])));
}
