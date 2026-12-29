// Doors of the trains as passengers meet them: where they are along the train, when they are open, and who is bold enough to use
// them before the train stands still.
import { layoutFor } from '../cargeo.js';
import { inPeak } from '../../sim/traffic.js';
import { isEmpty, toSidings } from '../../sim/empties.js';

/** height of the coach floor over the rails, metres */
export const FLOOR = 1.16;
/** doors of one train that can be told apart */
export const MAX_DOORS = 80;
const GAP = 0.24; // daylight between two coaches
const KMH = 1 / 3.6;
const cars = new Map();

/** middles and widths of the doors of one coach, from its rear end to its front, by rake and whether it has a cab */
export function carDoors(id, rake, cab) {
  const key = id + cab;
  let d = cars.get(key);
  if (!d) {
    const lay = layoutFor(rake, rake.carLen - GAP, cab, id).filter((q) => q.t === 'd');
    d = lay.map((q) => ({ x: (q.a + q.b) / 2, w: q.b - q.a }));
    cars.set(key, d);
  }
  return d;
}
/** is coach i of a train of n the one with a cab, and does it face backwards */
export const hasCab = (rake, i, n) => rake.kind === 'emu' && (i === 0 || i === n - 1);
export const turned = (i, n) => i > (n - 1) / 2;

const trains = new Map();
/**
 * Every door of a train from the front to the back.
 * @returns {{back: Float32Array, width: number, n: number, first: number[]}} metres behind the front of the train, and the number of the first door of every coach
 */
export function trainDoors(t) {
  const key = `${t.rakeId}/${t.cars}`;
  let q = trains.get(key);
  if (q) return q;
  const { rake: r, cars: n } = t;
  const lead = r.kind === 'loco' ? 21 : 0;
  const back = [];
  const first = [];
  let width = 9;
  for (let i = 0; i < n; i++) {
    const flip = turned(i, n) ? -1 : 1;
    const list = carDoors(t.rakeId, r, hasCab(r, i, n));
    first.push(back.length);
    const at = list.map(({ x, w }) => {
      width = Math.min(width, w);
      return lead + (i + 0.5) * r.carLen - x * flip;
    });
    back.push(...at.sort((a, b) => a - b));
  }
  q = { back: Float32Array.from(back.slice(0, MAX_DOORS)), width, n: Math.min(MAX_DOORS, back.length), first };
  trains.set(key, q);
  return q;
}
/** can people get through the doors now? Doors that work by themselves open a moment after the stop and shut before the start. */
export function doorsOpen(t, now) {
  // the doors of the older trains are never shut, whatever the driver does
  if (!t.rake.autoDoors) return true;
  if (t.doorsOpen === false) return false;
  if (t.state !== 'dwell' || t.v > 0.02) return false;
  if (t.player) return true;
  return now > t.arr + 2.5 && now < t.dwellEnd - 3;
}
/** stations where the rush is hard enough for people to jump */
export const BUSY = new Set(['DR', 'CLA', 'GC', 'TNA', 'DI', 'KYN', 'MLND', 'DDR', 'BA', 'ADH', 'GMN', 'MDD', 'KILE', 'BVI', 'BYR', 'NSP', 'VR', 'CSMT', 'CCG']);
/** termini where the evening crowd jumps in for a seat */
const SEATS = new Set(['CSMT', 'CCG']);
const NOBODY = Object.freeze({ off: 0, on: 0 });
const ALIGHT = Object.freeze({ off: 9.5 * KMH, on: 5 * KMH });
const SEAT = Object.freeze({ off: 0, on: 6.5 * KMH });
/** the same train behaves the same way at the same station */
const luck = (t, code) => {
  let h = 7;
  for (const c of `${t.id}${code}`) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h / 9973;
};
/**
 * Below which speeds (m/s) people get off and on while the train is still rolling in; nought where nobody does.
 * Only in the rush, only at busy stations, never with automatic doors, never at a train's first stop, and at its last only at
 * CSMT and Churchgate in the evening, where people jump in for the seats of the next run.
 * @param {object} t train, @param {string} code station it is about to stop at, @param {number} minute of the day
 * @returns {{off: number, on: number}}
 */
export function beforeHalt(t, code, minute) {
  if (t.rake.autoDoors || t.rake.kind !== 'emu' || t.express) return NOBODY;
  if (!BUSY.has(code) || t.stops[t.si]?.c !== code || t.si === 0) return NOBODY;
  const m = minute % 1440;
  if (t.si === t.stops.length - 1) return SEATS.has(code) && m > 1020 && m < 1260 && luck(t, code) < 0.65 ? SEAT : NOBODY;
  return luck(t, code) < (inPeak(m) ? 0.85 : 0.06) ? ALIGHT : NOBODY;
}
/** may anybody get on where the train is about to stop? Not at the end of its run, unless the crowd jumps in for the next one; never into an empty rake bound for the sidings */
export function boards(t, code, minute) {
  if (isEmpty(t.trip)) return false;
  if (t.si < t.stops.length - 1) return true;
  return !toSidings(t.trip) && beforeHalt(t, code, minute).on > 0;
}
/** how many people are seen in the train: the simulation counts them off at the moment it stops, here they go one after another */
export const aboard = (t) => t.aboard ?? t.pax;
const EMPTYING = 14; // seconds
/** lets the number seen follow the number counted; whoever is still on board when the train moves off has a ticket for it */
export function settleAboard(t, dt) {
  const seen = aboard(t);
  const far = t.pax - seen;
  const most = ((t.cap || 1) / EMPTYING) * dt;
  t.aboard = (t.state !== 'dwell' && t.v > 0.3) || Math.abs(far) <= most ? t.pax : seen + Math.sign(far) * most;
}
/** how many people stand in an open doorway, by how full the train is */
export const doorway = (t) => {
  const load = aboard(t) / (t.cap || 1);
  return load < 0.16 ? 0 : load < 0.32 ? 1 : load < 0.5 ? 2 : load < 0.68 ? 3 : 4;
};
/** number 0..1 that names the person in place k of a doorway, the same for the train and for the platform */
export function doorman(t, q, side, k) {
  const n = (t.manNo ||= (parseInt(String(t.id).replace(/\D/g, ''), 10) || 7) % 997);
  const x = Math.sin(n * 3.17 + q * 7.31 + side * 1.7 + k * 11.13) * 43758.5453;
  return x - Math.floor(x);
}
/** who of a coach's passengers stands at its doors: the ladies' coach has its own */
export const doorFolk = (t, q) => (t.form?.[Math.floor((q * t.cars) / trainDoors(t).n)] === 'ladies' ? 'women' : 'men');
/**
 * What the platform tells the train about its doors on one side (0 left, 1 right): for which doors the people who stood in them are
 * now on the platform's list. Holds for as long as `at` is kept fresh.
 */
export const gateOf = (t, side) => (t.gates ||= [newGate(), newGate()])[side];
const newGate = () => ({ at: -1e9, way: 1, empty: new Uint8Array(MAX_DOORS) });
