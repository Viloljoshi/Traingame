// Which platform every fast train takes at Dadar, Borivali and Vasai Road: one that comes while another still stands there is booked at the second platform for its direction,
// so that both are in the station at once, as it is done on the real lines. Kalyan has more to share out: kalyan.mjs. On the day it may be another one: src/sim/platforming.js.
import { HUBS, hubsOf, platformsFor } from '../src/sim/hubs.js';

/** minutes a platform is taken before the arrival and after the departure */
const MARGIN = [2, 1.5];
/** platforms in the order they are wanted, by station and direction; those that cost the other direction its road are left for the day itself */
const WANTED = {
  DR: { 1: ['10', '11'], '-1': ['12', '11'] },
  DDR: { 1: ['3'], '-1': ['4', '5'] },
  BVI: { 1: ['5', '6'], '-1': ['7', '8', '6'] },
  BSR: { '-1': ['5', '6'] },
};
/** the same for trains of fifteen coaches: at Dadar platform 4 is too short for them, and 1 is better than 3 as long as no slow train needs it */
const LONG = { coaches: 15, DDR: { 1: ['1', '3'], '-1': ['5', '4'] } };
const isLong = (hub, t) => t.c >= LONG.coaches && !!LONG[hub.code];
const SPARE = { 1: 1 }; // minutes kept free on both sides at a platform of the slow line, whose trains follow each other more closely

/**
 * Books the platforms of all fast trains that run through one of these stations.
 * @param {object[]} trips with the platforms where they begin and end @param {Record<string, string[]>} order
 * @param {{clash: Function, book: Function, count: Function}} desk bookings of the day, by railway, station and platform
 * @returns {object[]} the trips with their new legs
 */
export function planHubs(trips, order, { clash, book, count }) {
  const legs = new Map(trips.map((t) => [t, t.l]));
  for (const hub of ['CR', 'WR'].flatMap(hubsOf).filter((h) => h !== HUBS.KYN)) {
    const key = (no) => `${hub.sys}${hub.code}${no}`;
    const calls = trips
      .map((t) => ({ t, call: t.s.find(([c]) => c === hub.code), all: platformsFor(hub, t, order[hub.sys], legs.get(t)) }))
      .filter(({ call }) => call)
      .sort((a, b) => isLong(hub, b.t) - isLong(hub, a.t) || a.call[1] - b.call[1]); // the long ones first: they fit at fewer platforms
    const span = ([, a, d = a], no) => [a - (SPARE[no] ?? MARGIN[0]), d + (SPARE[no] ?? MARGIN[1])];
    for (const { t, call } of calls.filter((q) => !q.all.length && q.t.k !== 'E')) {
      const no = lineAt(hub, legs.get(t), t.dir); // trains without a choice are there first
      if (no) book(key(no), call[1], call[2] ?? call[1], t.d, t.n);
    }
    for (const { t, call, all } of calls.filter((q) => q.all.length)) {
      const list = (isLong(hub, t) ? LONG : WANTED)[hub.code][t.dir];
      const no = list.find((n) => !clash(key(n), ...span(call, n), t.d)) || list.find((n) => !SPARE[n]);
      book(key(no), ...span(call, no), t.d, t.n);
      count(hub.code, no, 'through');
      legs.set(t, all.find((c) => c.no === no).legs);
    }
  }
  return trips.map((t) => ({ ...t, l: legs.get(t) }));
}
/** the platform of a slow train that calls at a hub where its line is lent to others */
function lineAt(hub, legs, dir) {
  const used = new Set(legs.map(([line]) => line));
  return Object.entries(hub.tracks[dir]).find(([, line]) => used.has(line) && /_[DU]S$/.test(line))?.[0];
}
