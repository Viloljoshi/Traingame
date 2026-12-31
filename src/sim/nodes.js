// Busy places where trains bunch up. The hold is the wait at the home signal for a platform or a path through the throat.
// Places and causes are real; the odds and durations are modelled, because no public log of signal holds exists.
// p: chance of a hold in the peak, lo..hi: seconds, throat: km/h over the pointwork near the platforms
export const NODES = {
  CSMT: { p: 0.45, lo: 20, hi: 110, throat: 30, why: 'waiting for a platform at CSMT' },
  BY: { p: 0.15, lo: 10, hi: 40, throat: 50, why: 'platforms occupied at Byculla' },
  DR: { p: 0.35, lo: 15, hi: 70, throat: 45, why: 'train ahead still boarding at Dadar' },
  CLA: { p: 0.3, lo: 15, hi: 70, throat: 45, why: 'crossing movement from Kurla car shed' },
  GC: { p: 0.22, lo: 10, hi: 55, throat: 50, why: 'platform occupied at Ghatkopar' },
  TNA: { p: 0.38, lo: 15, hi: 85, throat: 45, why: 'slow to fast crossing at Thane' },
  DIVA: { p: 0.3, lo: 20, hi: 80, throat: 50, why: 'Panvel and Vasai line train crossing at Diva' },
  DI: { p: 0.25, lo: 10, hi: 50, throat: 50, why: 'platform occupied at Dombivli' },
  KYN: { p: 0.15, lo: 10, hi: 35, throat: 30, why: 'waiting for a road into Kalyan' }, // seldom and short: who really has to wait there comes out of the traffic itself
  ABH: { p: 0.2, lo: 10, hi: 60, throat: 50, why: 'terminating local ahead at Ambernath' },
  BUD: { p: 0.42, lo: 20, hi: 120, throat: 30, why: 'Badlapur local reversing in the platform' },
  NRL: { p: 0.15, lo: 15, hi: 60, throat: 50, why: 'crossing movement at Neral' },
  KJT: { p: 0.4, lo: 25, hi: 140, throat: 30, why: 'banker engines and Khopoli shuttle at Karjat' },
  TLA: { p: 0.25, lo: 15, hi: 80, throat: 45, why: 'Titwala local clearing the platform' },
  ASO: { p: 0.22, lo: 15, hi: 80, throat: 45, why: 'express overtaking at Asangaon' },
  KSRA: { p: 0.4, lo: 20, hi: 120, throat: 30, why: 'banker engines attaching at Kasara' },
  CCG: { p: 0.42, lo: 20, hi: 95, throat: 30, why: 'waiting for a platform at Churchgate' },
  MMCT: { p: 0.25, lo: 15, hi: 60, throat: 45, why: 'long-distance shunt at Mumbai Central' },
  DDR: { p: 0.34, lo: 15, hi: 70, throat: 45, why: 'train ahead still boarding at Dadar' },
  BA: { p: 0.3, lo: 15, hi: 75, throat: 45, why: 'Bandra Terminus rake crossing' },
  ADH: { p: 0.4, lo: 15, hi: 90, throat: 45, why: 'Harbour and slow locals reversing at Andheri' },
  GMN: { p: 0.2, lo: 10, hi: 45, throat: 50, why: 'platform occupied at Goregaon' },
  BVI: { p: 0.45, lo: 20, hi: 110, throat: 40, why: 'fast to slow crossing at Borivali' },
  BYR: { p: 0.22, lo: 15, hi: 65, throat: 50, why: 'platform occupied at Bhayandar' },
  BSR: { p: 0.32, lo: 20, hi: 100, throat: 45, why: 'Diva line train crossing at Vasai Road' },
  VR: { p: 0.45, lo: 20, hi: 120, throat: 30, why: 'waiting for a platform at Virar' },
};
/** the same on the Harbour and Trans-Harbour lines, which have platforms and junctions of their own at the stations they share */
const HARBOUR = {
  CSMT: { p: 0.4, lo: 15, hi: 70, throat: 30, why: 'waiting for one of the two Harbour platforms at CSMT' },
  VDLR: { p: 0.35, lo: 15, hi: 75, throat: 45, why: 'Goregaon and Panvel trains crossing at Wadala Road' },
  CLA: { p: 0.2, lo: 10, hi: 45, throat: 50, why: 'platform occupied at Kurla' },
  MNKD: { p: 0.12, lo: 10, hi: 40, throat: 60, why: 'platform occupied at Mankhurd' },
  VSH: { p: 0.3, lo: 15, hi: 70, throat: 45, why: 'Vashi local reversing at platform 3' },
  TUH: { p: 0.2, lo: 10, hi: 50, throat: 50, why: 'Vashi and Panvel trains parting at Turbhe' },
  NEU: { p: 0.28, lo: 15, hi: 70, throat: 45, why: 'Thane line train crossing at Nerul' },
  BEPR: { p: 0.28, lo: 15, hi: 70, throat: 45, why: 'Belapur local reversing at platform 2' },
  PNVL: { p: 0.4, lo: 15, hi: 90, throat: 30, why: 'waiting for a platform at Panvel' },
  BA: { p: 0.25, lo: 10, hi: 50, throat: 45, why: 'Bandra local reversing' },
  GMN: { p: 0.35, lo: 15, hi: 75, throat: 30, why: 'waiting for a platform at Goregaon' },
  TNA: { p: 0.38, lo: 15, hi: 80, throat: 30, why: 'waiting for platform 9 or 10 at Thane' },
};
/**
 * Where the crowd of the rush keeps a train standing: everybody changes here, and the doors are blocked by those who still push in.
 * With a fast train every three or four minutes that alone makes the next ones close up and queue outside. Seconds on top of the usual stop: at least, and at most.
 */
const CRUSH = {
  CR: { DR: [25, 110], CLA: [5, 40], GC: [5, 45], TNA: [10, 60] },
  WR: { DDR: [25, 110], BA: [5, 40], ADH: [10, 60], BVI: [5, 45] },
};
/** does a train run with the crowd: to Mumbai before noon, home after it? @param {number} dir @param {number} seconds of the day */
export const withTheCrowd = (dir, seconds) => (seconds / 3600 < 12 ? dir < 0 : dir > 0);
/** is a station crowded for those who travel in this direction at this time of the day? @param {string} code @param {{sys: string, dir: number}} train @param {number} now seconds */
export const crowdedAt = (code, { sys, dir }, now) => !!CRUSH[sys]?.[code] && withTheCrowd(dir, now);
/**
 * How much longer a local stands because of the crowd.
 * @param {string} code station @param {{sys: string, dir: number}} train @param {number} now seconds of the day @param {() => number} rand
 * @returns {number} seconds
 */
export function crushAt(code, train, now, rand) {
  if (!crowdedAt(code, train, now)) return 0;
  const range = CRUSH[train.sys][code];
  return range[0] + (range[1] - range[0]) * rand() ** 1.5;
}
/** the busy places of a railway: 'CR', 'WR' or 'HB' */
export const nodesOf = (sys) => (sys === 'HB' ? HARBOUR : NODES);
/** seconds to hold this train at the home signal of a node, or 0 */
export function holdFor(code, rand, peak, chaos, late = 0, sys = 'CR') {
  const n = nodesOf(sys)[code];
  if (!n || !chaos) return 0;
  if (rand() > n.p * (peak ? 1 : 0.35) * Math.min(1.6, 0.5 + chaos * 0.5)) return 0;
  return (n.lo + (n.hi - n.lo) * rand() ** 1.6) * (peak ? 1 : 0.6) * (late > 600 ? 0.5 : 1);
}
