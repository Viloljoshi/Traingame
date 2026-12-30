// What changed on the Central main line after the timetable of 05.10.2024: see data-src/changes_2026.json and cr_ml_15car.json.
import fs from 'node:fs';
import { src } from './lib.mjs';

const read = (f) => JSON.parse(fs.readFileSync(src(f)));
const { fast15, ac, express, karjat } = read('changes_2026.json');
const MISPRINT = { DLY: 'DLV' };
/** the services with 15 coaches as printed: number and stops, [station, minute of the day] */
export const printed15 = read('cr_ml_15car.json').tables.flatMap((t) => t.trains.map((x) => ({ n: x.number, stops: x.stops.map(([c, m]) => [MISPRINT[c] || c, m]) })));
const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`;

/**
 * The timetable with the services of 15 coaches as they run now, and the newest air-conditioned ones split by day.
 * @param {object[]} trips rows of trips.csv @param {Record<string, [string, string][]>} stops trip id -> [station, "hh:mm:ss"]
 * @returns {{trips: object[], stops: Record<string, [string, string][]>}} new tables; the given ones stay as they are
 */
export function changed(trips, stops) {
  const times = { ...stops };
  const gone = new Set(Object.values(fast15.replaces));
  const rows = trips.filter((t) => !gone.has(t.trip_short_name));
  for (const { n, stops: list } of printed15) {
    const was = trips.find((t) => t.trip_short_name === (fast15.replaces[n] || n));
    if (!was) throw new Error(`${n} is not in the timetable`);
    const id = fast15.replaces[n] ? `CR_CENTRAL_${n}_DAILY` : was.trip_id;
    if (fast15.replaces[n]) rows.push({ ...was, trip_id: id, trip_short_name: n });
    times[id] = list.map(([c, m]) => [c, clock(m)]);
  }
  const cool = new Set(ac.trains);
  const split = rows.flatMap((t) => {
    if (!cool.has(t.trip_short_name)) return [t];
    if (t.service_id !== 'DAILY') throw new Error(`${t.trip_short_name} does not run every day`);
    return [
      { ...t, service_id: 'MON_SAT', ac: '1' },
      { ...t, service_id: 'SUN', ac: '0' },
    ];
  });
  return { trips: split, stops: times };
}
/** the expresses that run by way of Lonavala although the place they come from or go to does not say so */
export const overLonavala = new Set(karjat.over);
/** puts the new times of an express and its call at Karjat into its list of [arrival, departure] by station, in minutes @param {string} n @param {Record<string, (number|null)[]>} at */
export function retimed(n, at) {
  const now = Object.entries({ ...express.trains[n], ...(karjat.calls[n] && { KJT: karjat.calls[n] }) }).map(([c, pair]) => [
    c,
    pair.map((x) => (x ? x.split(':').reduce((h, m) => h * 60 + +m, 0) : null)),
  ]);
  return { ...at, ...Object.fromEntries(now) };
}
