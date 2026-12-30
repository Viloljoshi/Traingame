// Kalyan: which of the platforms 4 to 7 a train may use, and how it gets there and away again. The timetable is made with this, and on the day trains are given another one.
export const CODE = 'KYN';
const GHATS = 'LNL'; // where the expresses for Pune leave the map: not a station of the locals
const UP_FAST = '5'; // the platform on the up fast line itself; for trains from Mumbai it is a track of its own (Network.lend)
const NUMBERS = ['4', '5', '6', '7'];

/** the legs of a run before and after Kalyan, and the lines it arrives and leaves on @param {object} trip @param {string[]} order stations of the railway */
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
/** the track at a platform for trains of one direction */
export function trackOf(no, dir) {
  if (dir > 0) return no === '4' ? 'C_DF' : `C_D_${CODE}${no}`;
  return no === UP_FAST ? 'C_UF' : `C_U_${CODE}${no}`;
}
/** the run through platform `no`: over to its track before Kalyan, to the line it goes on by after it */
export function legsVia(trip, way, no) {
  const track = trackOf(no, trip.dir);
  const legs = [...way.before];
  if (track !== way.arrive) legs.push([track, CODE]);
  if (track !== way.leave) legs.push([way.leave, CODE, 1]);
  return [...legs, ...way.after, ...way.rest];
}
/** the way of a trip as it was before it was given a platform */
function plainWay(trip, order) {
  const real = trip.l.filter((l) => l[0]);
  const i = real.findIndex(([line, code]) => code === CODE && NUMBERS.some((no) => trackOf(no, trip.dir) === line));
  if (i < 1) return around(trip, order);
  const [track] = real[i];
  const arrive = real[i - 1][0];
  const next = real[i + 1];
  const own = next?.[1] === CODE; // the leg that leads away from the platform again
  return { before: real.slice(0, i), after: real.slice(own ? i + 2 : i + 1), arrive, leave: own ? next[0] : track, rest: trip.l.filter((l) => !l[0]) };
}
const FAST = { 1: ['C_DF', 'C_D5'], '-1': ['C_UF', 'C_US'] };
/**
 * Every platform a train that runs through Kalyan on the fast side may use, with the legs of its run by way of it.
 * @param {object} trip @param {string[]} order @returns {{no: string, legs: Array}[]} empty for trains with no choice: slow ones, and those that begin or end there
 */
export function platformsFor(trip, order) {
  if (trip.sys !== 'CR' || trip.y || trip.to === CODE || trip.at === CODE || trip.s[0][0] === CODE) return [];
  if (trip.k !== 'X' && !trip.s.some(([c]) => c === CODE)) return [];
  const way = plainWay(trip, order);
  if (!way || !FAST[trip.dir].includes(way.arrive)) return [];
  if (trip.dir < 0 && way.arrive === 'C_US' && trip.k !== 'X') return []; // locals from Kasara have platform 3 to themselves
  return NUMBERS.filter((no) => trip.dir > 0 || no !== '4').map((no) => ({ no, legs: legsVia(trip, way, no) }));
}
