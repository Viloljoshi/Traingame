// Expresses that run late on the Central line, so that they come up among the locals at other times than planned.
// Whoever reaches the points first still goes first (see precedence.js).
import { rng } from './random.js';

/**
 * How many minutes late a train is on average where it comes onto the map: at Karjat, else at Lonavala, else at Kalyan. For trains that
 * leave Mumbai: at Kalyan. "This month" on etrain.info/train/Express-<number>/history, read in December 2026.
 */
const TOWARDS = {
  11006: 27, 11008: 36, 11010: 17, 11014: 76, 11020: 46, 11022: 35, 11028: 57, 11030: 31, 11036: 27, 11042: 14, 11050: 26, 11140: 56, 11302: 34,
  12116: 32, 12124: 8, 12126: 28, 12128: 21, 12164: 157, 12702: 42, 12755: 70, 16332: 46, 16340: 45, 17412: 24, 18519: 41, 22106: 35, 22108: 45,
  22144: 48, 22158: 192, 22160: 70, 22498: 3, 22718: 52, 22943: 23, 22944: 12,
}; // prettier-ignore
const AWAY = { 11007: 28, 11009: 16, 11019: 29, 11029: 26, 11301: 29, 12125: 14, 12127: 15, 12701: 33, 17411: 25, 22105: 14, 22159: 31 };
const OTHERS = { towards: 35, away: 26 }; // the middle one of those figures, for trains whose page was not read
const AT_START = 0.4; // of the delay at Kalyan is there when a train leaves Mumbai (12127: 6 minutes at Dadar, 15 at Thane); the rest is lost on the way
const LEAST = 3; // minutes: less is on time
const MOST = 240;
const MUMBAI = new Set(['CSMT', 'DR', 'VVH']);

/** can this train be late from the start? @param {object} t trip @returns {boolean} */
export const mayBeLate = (t) => t.k === 'X' && t.sys === 'CR';

/** @param {object} t trip of an express @returns {number} minutes it is late on average when it appears */
export function usualDelay(t) {
  if (t.dir > 0 && MUMBAI.has(t.s[0][0])) return (AWAY[t.n] ?? OTHERS.away) * AT_START;
  return TOWARDS[t.n] ?? OTHERS.towards;
}
/**
 * How late the expresses of one day run. The same day of the same game always gives the same answer. Many are nearly on time and a few very
 * late, so that each comes out at its average over many days.
 * @param {object[]} trips the trains of the day @param {number} seed @param {number} chaos 0 for a day on which everything is on time
 * @returns {Map<string, number>} number of the train -> seconds
 */
export function lateToday(trips, seed, chaos) {
  if (!chaos) return new Map();
  return new Map(
    trips.filter(mayBeLate).flatMap((t) => {
      const chance = rng((seed || 0) * 131 + parseInt(t.n, 10))();
      const minutes = Math.min(MOST, -Math.log(1 - chance) * usualDelay(t) * chaos);
      return minutes < LEAST ? [] : [[t.n, Math.round(minutes * 60)]];
    }),
  );
}
