// How many people are on foot and which stalls are open, by hour, day and weather. Modelled, not counted.

/** people on foot against the busiest hour of a weekday, 0 to 23 o'clock */
const ON_FOOT = [0.1, 0.05, 0.03, 0.03, 0.06, 0.18, 0.36, 0.62, 0.92, 1, 0.86, 0.74, 0.7, 0.72, 0.62, 0.62, 0.72, 0.9, 1, 1, 0.92, 0.7, 0.42, 0.22];
const DAY = [1, 1, 1, 1, 1.05, 0.96, 0.78];
const RAIN = 0.5;
/** hours at which each kind of trade is open: [from, to, busiest hours] */
export const HOURS = {
  snack: [8, 23, [10, 17.5, 20]],
  chai: [5.5, 23.5, [8.5, 11, 17]],
  fruit: [8, 22, [11, 19]],
  veg: [7, 21.5, [8.5, 18.5]],
  juice: [10, 22.5, [14, 19.5]],
  coconut: [7, 19, [8, 13]],
  tapri: [6.5, 24, [10, 21]],
  flowers: [6, 21, [7.5, 18.5]],
  bus: [5.5, 23.5, [9, 18.5]],
  chat: [6.5, 23.5, [9, 19]],
};
const between = (row, h) => {
  const i = Math.floor(h) % 24;
  const f = h - Math.floor(h);
  return row[i] * (1 - f) + row[(i + 1) % 24] * f;
};
const hourOf = (t) => (((t / 3600) % 24) + 24) % 24;
/** @param {number} day 0 = Monday, @param {number} t seconds of the day, @param {boolean} wet. @returns {number} 0 to about 1 */
export const footfall = (day, t, wet) => between(ON_FOOT, hourOf(t)) * DAY[day] * (wet ? RAIN : 1);
/** people for each metre of pavement, `near` metres from the next station */
export const crowding = (day, t, wet, near) => 0.045 * footfall(day, t, wet) * (1 + 3 * Math.exp(-((near / 95) ** 2)));
/** is a trade open? `own` 0..1 makes some open earlier than others */
export function isOpen(trade, t, own = 0.5) {
  const [from, to] = HOURS[trade];
  const h = hourOf(t);
  const shift = (own - 0.5) * 1.2;
  return h > from + shift && h < to + shift * 0.5;
}
/** share of the places in front of a stall or in a bus shelter that are taken */
export function custom(trade, day, t, wet) {
  if (!isOpen(trade, t)) return 0;
  const h = hourOf(t);
  const rush = Math.max(...HOURS[trade][2].map((p) => Math.exp(-(((h - p) / 1.7) ** 2))));
  return Math.min(1, (0.25 + 0.7 * rush) * DAY[day] * (wet && trade !== 'bus' && trade !== 'chai' ? 0.45 : 1));
}
