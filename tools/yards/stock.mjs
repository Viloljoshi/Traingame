// What stands on the sidings: read off the satellite pictures where somebody looked, else what the place is known for.
import { nearest, STEP, ROOM } from './fit.mjs';

export const NAMES = {
  KLVA: 'Kalva car shed',
  CLA: 'Kurla car shed',
  VR: 'Virar car shed',
  KILE: 'Kandivali car shed',
  BVI: 'Borivali sidings',
  MMCT: 'Mumbai Central car shed',
  GTR: 'Mumbai Central car shed, Grant Road end',
  SNRD: 'Wadi Bunder coaching yard',
  PL: 'Lower Parel workshop',
  PBHD: 'Lower Parel workshop, Prabhadevi end',
  MTN: 'Matunga workshop',
  MX: 'Mahalaxmi workshop',
  VVH: 'Vidyavihar and LTT yard',
  KYN: 'Kalyan yard',
  KJT: 'Karjat yard',
  VGI: 'Vangani sidings',
  SNCR: 'Sanpada car shed',
  JNJ: 'Sanpada car shed, Juinagar end',
  VDLR: 'Wadala yard',
  RRD: 'Reay Road dock sidings',
  PNVL: 'Panvel yard',
  MNKD: 'Mankhurd sidings',
};
const HOME = {
  emu: 'KLVA CLA VR KILE BVI MMCT GTR BUD ABH ADH BA CCG MEL TNA DI KYN MDD GMN BYR JOS SNCR JNJ VSH MNKD BEPR NEU VGI',
  coaches: 'SNRD PL PBHD MTN MX CSMT DR DDR BND VVH PR KHAR STC MM RMAR DIVA PNVL',
  engines: 'KJT',
};
const usual = Object.fromEntries(Object.entries(HOME).flatMap(([k, v]) => v.split(' ').map((c) => [c, k])));
/** what a track is used for: emu, coaches, engines or none. The game has no goods trains, so goods sidings stay empty */
export function holdsOf(net, t) {
  if (t.holds) return t.holds;
  if (t.kind === 'line' || t.kind === 'spur' || t.kind === 'crossover') return 'none';
  if (/car ?shed/i.test(t.name)) return 'emu';
  return usual[t.code] || 'none';
}
const CAR = { emu: 20.9, coaches: 23.6 };
const SIZES = { emu: [15, 12, 9, 6], coaches: [20, 18, 14, 10, 6] };
const FULL = { emu: 0.72, coaches: 0.55 }; // share of the tracks with something on them
const END = 14; // metres kept free at a buffer or a set of points

const chance = (id) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};
/** the longest stretch on which a train can stand clear of the running lines and of its neighbours */
function longest(t, others, index) {
  const free = t.P.map(([x, y], i) => {
    if (i < t.a || i > t.b || (nearest(index, x, y, 6)?.d ?? 9) < ROOM - 0.05) return false;
    return !others.some((o) => o.box(x, y) && o.P.some((q) => Math.hypot(q[0] - x, q[1] - y) < 9) && across(o, x, y) < 3.95);
  });
  let best = [0, 0];
  for (let i = 0; i < free.length; i++) {
    let j = i;
    while (j < free.length && free[j]) j++;
    if (j - i > best[1] - best[0]) best = [i, j];
    i = j;
  }
  return [best[0] * STEP, (best[1] - 1) * STEP];
}
function across(o, x, y) {
  let best = 99;
  for (let i = 1; i < o.P.length; i++) {
    const [a, b] = [o.P[i - 1], o.P[i]];
    const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
    const f = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1)));
    best = Math.min(best, Math.hypot(a[0] + ux * f - x, a[1] + uy * f - y));
  }
  return best;
}
/** where on its track a train is left standing, metres from the first point, and how many vehicles it has; null for an empty track */
export function standing(t, holds, others, index) {
  if (!CAR[holds] || (!t.at && t.source === 'map' && chance(t.id) > FULL[holds])) return null;
  const [a, b] = longest(t, others, index);
  if (t.at && t.at[0] >= a - 1 && t.at[1] <= b + 1) return { span: t.at, cars: 12 };
  const cars = SIZES[holds].filter((n) => n < 13 || holds !== 'emu').find((n) => n * CAR[holds] <= b - a - 2 * END);
  if (!cars) return null;
  const spare = b - a - cars * CAR[holds] - 2 * END;
  const s = Math.round(a + END + spare * chance(`${t.id}x`));
  return { span: [s, Math.round(s + cars * CAR[holds])], cars };
}
