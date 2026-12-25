// Rake 1010, a Siemens set that turns up now and then on trains that start at Badlapur, in the morning and in the evening, and nowhere else.
import { rng } from './random.js';
import { RAKES } from './rakes.js';

export const RAKE_1010 = 1010;
const HOURS = [
  [4 * 60, 11 * 60],
  [16 * 60, 21.5 * 60],
]; // minutes of the day: the morning and the evening
const SEEN = 0.7; // how often it is out at all in a morning or an evening
const PLAYER = 1 / 3; // how often the player's train is the one, if it may be

const mayBe = (t) => t.k === 'L' && t.s[0][0] === 'BUD' && t.c === 12 && !RAKES[t.r].ac;

/**
 * The trains rake 1010 works on one day: at most one in the morning and one in the evening.
 * @param {object[]} trips the trains of the day @param {number} seed @param {string} [own] number of the player's train
 * @returns {Set<string>} train numbers
 */
export function workedBy1010(trips, seed, own) {
  const rand = rng(seed + RAKE_1010);
  const out = new Set();
  for (const [from, to] of HOURS) {
    const fit = trips.filter((t) => mayBe(t) && t.s[0][1] >= from && t.s[0][1] < to);
    const [isOwn, isOut, which] = [rand() < PLAYER, rand() < SEEN, rand()];
    const mine = fit.some((t) => t.n === own);
    if (mine && isOwn) out.add(own);
    else if (isOut) {
      const others = fit.filter((t) => t.n !== own);
      if (others.length) out.add(others[Math.floor(which * others.length)].n);
    }
  }
  return out;
}
