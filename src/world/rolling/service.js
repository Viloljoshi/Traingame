// What a train shows of the service it is on: its number, its headlight, and how high its pantographs stand.

import { RAKE_1010 } from '../../sim/rake1010.js';

/** first numbers of each fleet, and how many units there are to choose from */
const FLEET = {
  jessop: [8801, 72],
  retro: [901, 60],
  siemens: [1001, 129],
  bombardier: [5001, 71],
  medha: [6001, 48],
  icf15: [6151, 24],
  bhelac: [7001, 12],
  medhaac: [7101, 40],
  vande: [2201, 30],
};
const LOCOS = [3021, 9970];
/** same words, same number: a small steady hash of a train's name */
export const steady = (text) => {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
};
/**
 * The number painted on a train; the same train keeps it all day.
 * @param {{rakeId: string, id: string|number}} t @returns {number} four digits (three on the yellow-maroon rakes)
 */
export function unitOf(t) {
  if (t.unit) return t.unit;
  const [first, many] = FLEET[t.rakeId] || [LOCOS[0], LOCOS[1] - LOCOS[0]];
  const no = first + (steady(t.id ?? t.rakeId) % many);
  return no === RAKE_1010 ? no + 1 : no; // that one only runs where the traffic says so
}
/** headlight of a train: 0 off, 1 dipped, 2 full; trains whose driver nobody asks run with it on */
export const headLevel = (t) => t.lights ?? 1;

const TUNNEL = 2;
const low = (path, p) => {
  for (let d = -60; d <= 60; d += 30) if (path.flag(Math.max(0, p + d)) === TUNNEL) return 1;
  return 0;
};
/** height of the contact wire over the rail at p: 5.6 m, 5 m in and near tunnels, sloping between masts 50 m apart (track.js) */
export const wireAt = (path, p) => (path.flag ? 5.6 - 0.3 * (low(path, p - 25) + low(path, p + 25)) : 5.6);
