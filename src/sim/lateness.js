// Expresses that run late on the Central line in the morning and in the evening, so that they come up among the locals at other times
// than planned. Whoever reaches the points first still goes first (see precedence.js).
import { rng } from './random.js';

const HOURS = [
  [4.5 * 60, 11 * 60],
  [16.5 * 60, 22 * 60],
]; // minutes of the day at which they are due at their first station here
// towards Mumbai they have come a long way; those that start here are late less often, and by less
const TOWARDS = { often: 0.65, late: [4, 45] };
const AWAY = { often: 0.35, late: [3, 20] };

/** is this an express of the Central line that is due in the morning or in the evening? @param {object} t trip @returns {boolean} */
export function mayBeLate(t) {
  const at = t.s[0][1] % 1440;
  return t.k === 'X' && t.sys === 'CR' && HOURS.some(([a, b]) => at >= a && at < b);
}
/**
 * How late the expresses of one day run. The same day of the same game always gives the same answer, and small delays are likelier than big ones.
 * @param {object[]} trips the trains of the day @param {number} seed @param {number} chaos 0 for a day on which everything is on time
 * @returns {Map<string, number>} number of the train -> seconds
 */
export function lateToday(trips, seed, chaos) {
  const out = new Map();
  if (!chaos) return out;
  for (const t of trips) {
    if (!mayBeLate(t)) continue;
    const { often, late } = t.dir < 0 ? TOWARDS : AWAY;
    const rand = rng((seed || 0) * 131 + parseInt(t.n, 10));
    const [is, much] = [rand() < Math.min(0.9, often * chaos), rand()];
    if (is) out.set(t.n, Math.round((late[0] + (late[1] - late[0]) * much ** 1.5) * 60));
  }
  return out;
}
