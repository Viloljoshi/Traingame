// The stations where fast trains share platforms: which of them a train may use, and how it gets there and away again.
// The timetable is made with this (tools/hubs.mjs), and on the day a train that would have to wait is given another one (platforming.js).

/**
 * @typedef {object} Hub
 * @property {string} code
 * @property {string} name as the signalman calls it
 * @property {'CR'|'WR'} sys
 * @property {Record<1|-1, Record<string, string>>} tracks by direction (1 away from Mumbai): platform number -> line a train stands on
 * @property {string[]} lines the running lines side by side at the ends of the platforms, from the slow side over
 * @property {Record<string, number>} beside where among `lines` the tracks lie that are not one of them; halves are in between
 * @property {Record<string, number>} [most] coaches that find room at a platform, where it is a short one
 * @property {Record<string, number>} [least] coaches a fast train must have to be sent to a platform that is meant for others
 * @property {boolean} [expresses] are long-distance trains given other platforms too?
 */
/** @type {Record<string, Hub>} */
export const HUBS = {
  // 5 is the up fast line itself; for trains from Mumbai it is a track of its own (lent.js). 4 is one way only.
  KYN: {
    code: 'KYN',
    name: 'Kalyan',
    sys: 'CR',
    tracks: { 1: { 4: 'C_DF', 5: 'C_D_KYN5', 6: 'C_D_KYN6', 7: 'C_D_KYN7' }, '-1': { 5: 'C_UF', 6: 'C_U_KYN6', 7: 'C_U_KYN7' } },
    lines: ['C_US', 'C_DS', 'C_DF', 'C_UF', 'C_D5', 'C_U6'],
    beside: { 5: 3, 6: 4, 7: 4 },
    expresses: true,
  },
  DR: {
    code: 'DR',
    name: 'Dadar',
    sys: 'CR',
    tracks: { 1: { 10: 'C_DF', 11: 'C_D_DR11' }, '-1': { 12: 'C_UF', 11: 'C_U_DR11' } },
    lines: ['C_DS', 'C_US', 'C_DF', 'C_UF'],
    beside: { 11: 2.5 },
  },
  // The island of 4 has room for twelve coaches. 1 is the platform of the slow trains, lent to long fast ones when it is empty.
  DDR: {
    code: 'DDR',
    name: 'Dadar',
    sys: 'WR',
    tracks: { 1: { 3: 'W_DF', 5: 'W_D_DDR5', 1: 'W_DS' }, '-1': { 4: 'W_UF', 5: 'W_U_DDR5' } },
    lines: ['W_DS', 'W_US', 'W_DF', 'W_UF'],
    beside: { 5: 4 },
    most: { 4: 12 },
    least: { 1: 15 },
  },
  BVI: {
    code: 'BVI',
    name: 'Borivali',
    sys: 'WR',
    tracks: { 1: { 5: 'W_DF', 6: 'W_D_BVI6' }, '-1': { 7: 'W_UF', 8: 'W_U_BVI8', 6: 'W_U_BVI6' } },
    lines: ['W_DS', 'W_US', 'W_DF', 'W_UF'],
    beside: { 6: 2.5, 8: 4 },
  },
  BSR: {
    code: 'BSR',
    name: 'Vasai Road',
    sys: 'WR',
    tracks: { 1: { 4: 'W_DF' }, '-1': { 5: 'W_UF', 6: 'W_U_BSR6' } },
    lines: ['W_DS', 'W_US', 'W_DF', 'W_UF'],
    beside: { 6: 4 },
  },
};
const SLOW = /_[DU]S$/; // a slow line is the platform of slow trains: only fast ones are ever sent elsewhere from it
/** @param {string} sys @returns {Hub[]} */
export const hubsOf = (sys) => Object.values(HUBS).filter((h) => h.sys === sys);
/** the track at a platform for trains of one direction @returns {string | undefined} */
export const trackOf = (hub, no, dir) => hub.tracks[dir][no];

/** is a place on the way at the hub or beyond it? Places that are no station lie where the expresses leave the map, farther out than all */
function reached(hub, code, dir, order) {
  const at = (c) => (order.includes(c) ? order.indexOf(c) : Infinity);
  return dir > 0 ? at(code) >= at(hub.code) : at(code) <= at(hub.code);
}
/**
 * The run of a train at a hub: its legs before and after it, the line it comes on, the track it stands on and the line it leaves by.
 * @param {Hub} hub @param {Array} legs @param {1|-1} dir @param {string[]} order stations of the railway @returns {?object} null for a train that begins there
 */
export function wayAt(hub, legs, dir, order) {
  const real = legs.filter((l) => l[0]);
  const cut = real.findIndex(([, code]) => reached(hub, code, dir, order));
  const before = cut < 0 ? real : real.slice(0, cut);
  if (!before.length) return null;
  const after = cut < 0 ? [] : real.slice(cut);
  const arrive = before.at(-1)[0];
  const [over, back] = [false, true].map((later) => after.find((l) => l[1] === hub.code && !!l[2] === later));
  const track = over?.[0] ?? arrive;
  const leave = back?.[0] ?? track;
  return { before, after: after.filter((l) => l !== over && l !== back), arrive, track, leave, rest: legs.filter((l) => !l[0]) };
}
/** the run by way of a track of the hub: over to it before the platform, and to the line it goes on by after it */
export function legsVia(hub, way, track) {
  const legs = [...way.before];
  if (track !== way.arrive) legs.push([track, hub.code]);
  if (track !== way.leave) legs.push([way.leave, hub.code, 1]);
  return [...legs, ...way.after, ...way.rest];
}
/** does a train leave the map before it gets to the hub, as the expresses for the Konkan do at Diva? */
export const leavesBefore = (hub, { l, dir }, order) => l.some(([line, code]) => !line && !reached(hub, code, dir, order));
/** does this train run through the hub, and may it be given another platform there? */
function shares(hub, trip, order) {
  if (trip.sys !== hub.sys || trip.y || trip.k === 'E') return false;
  if ([trip.to, trip.at, trip.s[0][0]].includes(hub.code)) return false;
  if (trip.k === 'X') return !!hub.expresses && !leavesBefore(hub, trip, order);
  return trip.s.some(([c]) => c === hub.code);
}
/**
 * Every platform of a hub a train may use, with the legs of its run by way of it.
 * @param {Hub} hub @param {object} trip @param {string[]} order @param {Array} [legs] its run as it is now, when it was given other platforms before
 * @returns {{no: string, legs: Array}[]} empty for trains with no choice: slow ones, and those that begin or end there
 */
export function platformsFor(hub, trip, order, legs = trip.l) {
  if (!shares(hub, trip, order)) return [];
  const way = wayAt(hub, legs, trip.dir, order);
  const tracks = Object.entries(hub.tracks[trip.dir]);
  if (!way || !tracks.some(([, line]) => line === way.track)) return [];
  if (SLOW.test(way.track) && (SLOW.test(way.arrive) || SLOW.test(way.leave))) return [];
  const open = tracks.filter(([no]) => trip.c >= (hub.least?.[no] ?? 0));
  return open.length > 1 ? open.map(([no, line]) => ({ no, legs: legsVia(hub, way, line) })) : [];
}
