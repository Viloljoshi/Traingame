// Kalyan: which of the platforms 2 to 7 every train takes that runs through, and how it gets there and away again.
// Slow locals from Mumbai use 2, fast ones 4, locals from Kasara 3. Everything from Karjat and Badlapur, and every express, shares 5, 6 and 7
// (expresses from Mumbai: 4 towards Nashik, 6 or 7 towards Pune): slow locals for Mumbai cross to the slow line only after the platform.
const CODE = 'KYN';
const GHATS = 'LNL'; // where the expresses for Pune leave the map: not a station of the locals

/** first choices first; the order changes from train to train, as it does on the day */
const CHOICES = {
  localFast: [
    ['7', '6', '5'],
    ['6', '7', '5'],
  ],
  localSlow: [
    ['5', '6', '7'],
    ['6', '5', '7'],
    ['7', '5', '6'],
  ],
  expressDownKasara: [['4', '6', '7']],
  expressDownKarjat: [
    ['6', '7', '4'],
    ['7', '6', '4'],
  ],
  expressUpKasara: [['5', '6', '7']],
  expressUpKarjat: [
    ['6', '7', '5'],
    ['7', '6', '5'],
  ],
};
/** minutes a platform is taken before the arrival and after the departure */
const MARGIN = { L: [2, 1.5], X: [3, 2] };
const PASSING_SPEED = 65; // km/h from the nearest call
const RUNNING = { 4: 'C_DF', 5: 'C_UF' }; // platforms on the running lines themselves

/** the legs of a run before and after Kalyan, and the lines it arrives and leaves on */
export function around(trip, order) {
  const heart = order.indexOf(CODE);
  const beyond = (code) => code === GHATS || order.indexOf(code) > heart;
  const real = trip.l.filter((l) => l[0]);
  const cut = real.findIndex(([, code]) => (trip.dir > 0 ? code === CODE || beyond(code) : !beyond(code)));
  const before = cut < 0 ? real : real.slice(0, cut);
  let after = cut < 0 ? [] : real.slice(cut);
  if (!before.length) return null; // starts at Kalyan
  const arrive = before.at(-1)[0];
  const next = after[0];
  const now = next && (next[1] === CODE || trip.k === 'X'); // expresses take the 5th and 6th lines as soon as they can
  if (now) after = after.slice(1);
  return { before, after, arrive, leave: now ? next[0] : arrive, rest: trip.l.filter((l) => !l[0]) };
}
/** which list of platforms a train chooses from, if it has a choice */
export function kindOf(trip, way) {
  if (trip.k === 'X') {
    if (trip.dir > 0) return way.leave === 'C_DS' ? 'expressDownKasara' : 'expressDownKarjat';
    return way.arrive === 'C_US' ? 'expressUpKasara' : 'expressUpKarjat';
  }
  if (trip.dir > 0 || way.arrive !== 'C_UF') return null;
  return way.leave === 'C_US' ? 'localSlow' : 'localFast';
}
/** an express that does not call: about when it runs through */
function passing(trip, km) {
  if (trip.k !== 'X' || trip.sys !== 'CR') return null;
  const near = trip.s.reduce((a, b) => (Math.abs(km(b[0]) - km(CODE)) < Math.abs(km(a[0]) - km(CODE)) ? b : a));
  const at = near[1] + (Math.sign(km(CODE) - km(near[0])) * trip.dir * Math.abs(km(CODE) - km(near[0])) * 60) / PASSING_SPEED;
  return [CODE, Math.round(at)];
}
const span = (trip, [, a, d]) => [a - MARGIN[trip.k][0], (d ?? a) + MARGIN[trip.k][1]];

/** Books platforms 4 to 7 through the day, expresses first because they stand longest. Returns the new legs of every train that has a choice. */
export function planKalyan(trips, order, km) {
  const book = new Map([4, 5, 6, 7].map((no) => [String(no), []]));
  const late = (no, [from, to], days) => {
    const laps = book.get(no).map((u) => (u.days & days ? Math.min(to, u.to) - Math.max(from, u.from) : 0));
    return Math.max(0, ...laps);
  };
  const plan = new Map();
  const turn = {};
  const wanted = trips
    .map((trip) => ({ trip, call: trip.s.find((s) => s[0] === CODE) || passing(trip, km), way: around(trip, order) }))
    .filter(({ trip, call, way }) => call && way && (trip.k === 'X' || trip.to !== CODE))
    .sort((a, b) => (a.trip.k === b.trip.k ? a.call[1] - b.call[1] : a.trip.k === 'X' ? -1 : 1));
  for (const { trip, call } of wanted.filter((q) => q.trip.k === 'L' && q.trip.dir > 0 && q.way.arrive === 'C_DF')) {
    const [from, to] = span(trip, call);
    book.get('4').push({ from, to, days: trip.d });
  }
  for (const { trip, call, way } of wanted) {
    const kind = kindOf(trip, way);
    if (!kind) continue;
    const n = (turn[kind] = (turn[kind] ?? -1) + 1);
    const list = CHOICES[kind][n % CHOICES[kind].length];
    const time = span(trip, call);
    const no = list.reduce((best, q) => (late(q, time, trip.d) < late(best, time, trip.d) - 0.01 ? q : best));
    book.get(no).push({ from: time[0], to: time[1], days: trip.d });
    plan.set(trip, { no, legs: legsVia(trip, way, no) });
  }
  return plan;
}
/** the run through platform `no`: over to its track before Kalyan, to the line it goes on by after it */
export function legsVia(trip, way, no) {
  const track = RUNNING[no] || `C_${trip.dir > 0 ? 'D' : 'U'}_${CODE}${no}`;
  const legs = [...way.before];
  if (track !== way.arrive) legs.push([track, CODE]);
  if (track !== way.leave) legs.push([way.leave, CODE, 1]);
  return [...legs, ...way.after, ...way.rest];
}
