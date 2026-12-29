// The people in a train: where they are going, and how many more get in.
const JAM = 1.3; // of the crush load: what the first stations of the rush cram in, 6,240 in twelve coaches and 7,800 in fifteen. Counts of 2012 found up to 5,568 on average in twelve
const PRESS = 0.25; // below the crush load by this much of it, people still push in beyond it
const INTO = 0.3; // in a train that is jammed already: of the places of those who got out, how many are taken again,
const EDGE = 0.004; // and who finds a foothold in a doorway all the same, of the crush load
const SHORT = 18; // km: for shorter rides fewer people take a train, for one or two stations hardly anybody
const EVER = 0.02;

/** the most people a train takes: closed doors do not shut on more than the crush load */
const jamOf = (cap, autoDoors) => Math.round(cap * (autoDoors ? 1 : JAM));
/** @param {{crush: number, autoDoors?: boolean}} rake @param {number} cars @returns {{cap: number, jam: number}} the crush load of a train, and what the rush crams in */
export const roomIn = (rake, cars) => ({ cap: rake.crush * cars, jam: jamOf(rake.crush * cars, rake.autoDoors) });

/**
 * How many people can still get in.
 * @param {number} load those who stay on board @param {{cap: number, jam: number}} train @param {number} off those who just got out @param {boolean} first is it where the train starts, empty and with all its doorways free
 */
export function room(load, { cap, jam = cap }, off, first) {
  if (first) return jam - load;
  const free = Math.max(0, cap - load);
  const press = Math.min(1, free / (cap * PRESS)) * (jam - cap) * 0.5;
  return Math.max(0, Math.min(jam - load, Math.max(free + press, off * INTO + cap * EDGE)));
}
/** how readily people take a train for a ride of so many metres */
export const ride = (metres) => Math.max(EVER, Math.min(1, (metres / 1000 / SHORT) ** 2.5));

/** adds n people to those on board, spread over the stations by weight @param {Map<string, number>} bound @param {Map<string, number>} weights @returns {Map<string, number>} */
export function board(bound, n, weights) {
  const all = [...weights.values()].reduce((a, b) => a + b, 0);
  if (!all || !n) return new Map(bound);
  return new Map([...weights].map(([c, w]) => [c, (bound.get(c) || 0) + (n * w) / all]));
}
/** @returns {Map<string, number>} those who stay when the train has called at a station */
export const without = (bound, code) => new Map([...bound].filter(([c]) => c !== code));
