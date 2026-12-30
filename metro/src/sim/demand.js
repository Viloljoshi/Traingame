// How many people travel, where to and when. Shares follow from where people live and work along each line; the busiest hours are those of the city.
// The counts are modelled: only Line 3's train numbers and peak interval are published figures (337 trains on weekdays, 4 min 25 s in the peak).

/** share of the day's busiest flow at each hour, 0 to 23 */
const WEEKDAY = [0, 0, 0, 0, 0, 0.12, 0.3, 0.58, 0.92, 1, 0.82, 0.58, 0.48, 0.46, 0.46, 0.52, 0.66, 0.88, 1, 0.94, 0.72, 0.48, 0.3, 0.16];
const SATURDAY = [0, 0, 0, 0, 0, 0.08, 0.2, 0.36, 0.55, 0.62, 0.6, 0.56, 0.54, 0.54, 0.52, 0.56, 0.62, 0.7, 0.74, 0.7, 0.6, 0.46, 0.32, 0.18];
const SUNDAY = [0, 0, 0, 0, 0, 0.04, 0.1, 0.18, 0.28, 0.36, 0.42, 0.46, 0.46, 0.44, 0.44, 0.48, 0.56, 0.62, 0.64, 0.6, 0.52, 0.4, 0.26, 0.14];
/** road traffic: share of what the road can carry; Mumbai's evening lasts longer than its morning */
const ROAD = [0.18, 0.12, 0.09, 0.08, 0.1, 0.18, 0.36, 0.6, 0.86, 0.98, 1, 0.9, 0.82, 0.78, 0.76, 0.8, 0.88, 0.97, 1, 1, 0.94, 0.78, 0.55, 0.34];
const DAYS = [WEEKDAY, WEEKDAY, WEEKDAY, WEEKDAY, WEEKDAY, SATURDAY, SUNDAY];
const ROAD_DAY = [1, 1, 1, 1, 1.04, 0.88, 0.62];

/** seconds between trains: [peak, midday, early and late] */
const HEADWAY = {
  1: [210, 330, 480],
  2: [330, 480, 600],
  3: [265, 460, 600],
  4: [270, 420, 600],
  5: [330, 480, 660],
  6: [300, 450, 600],
  7: [330, 480, 600],
  8: [600, 720, 900],
  10: [420, 600, 720],
  11: [270, 420, 600],
  12: [420, 600, 720],
  13: [420, 600, 720],
  14: [360, 540, 660],
};
/** how full the fullest train of the peak is, against what it is built to carry */
const CROWD = { 1: 1.08, 2: 0.82, 3: 0.72, 4: 0.92, 5: 0.8, 6: 0.88, 7: 0.88, 8: 0.55, 10: 0.62, 11: 0.78, 12: 0.7, 13: 0.78, 14: 0.84 };
export const OPEN = 5.5 * 3600; // first trains
export const CLOSE = 23.25 * 3600; // last departures from the termini

/** where people work, study, change trains or go out: share of jobs against homes, 1 = an ordinary mixed area */
const PULL = [
  [/BKC|Bandra Kurla/i, 5],
  [/Nariman|Vidhan|Churchgate|Hutatma|CSMT|Shivaji Maharaj Terminus|Horniman|Cuffe|Gateway/i, 4],
  [/Worli|Siddhivinayak|Science|Acharya|Mahalakshmi|Prabhadevi/i, 3],
  [/SEEPZ|MIDC|Marol|Saki|Powai|IIT|Chakala|J\.?B\.? Nagar|Airport Road|WEH|Western Express/i, 3],
  [/Andheri|Gundavali|Ghatkopar|Kanjurmarg|Dadar|Mahape|Ghansoli|Thane|Wagle|CSMIA|NMIA|Lodha|APMC|Bhiwandi/i, 2.2],
];
const BUSY =
  /Andheri|Ghatkopar|Dahisar \(East\)|BKC|Bandra Kurla|CSMT|Terminus|Dadar|Marol|Kalyan|Borivali|Kapurbawdi|Vikhroli|Kurla|Wadala|Virar|Vasai \(|Badlapur|Gundavali|D\. ?N\. ?Nagar|Thane|SEEPZ/i;

const between = (row, hour) => {
  const i = Math.floor(hour) % 24;
  const f = hour - Math.floor(hour);
  return row[i] * (1 - f) + row[(i + 1) % 24] * f;
};
/** how busy the metro is, 0 to 1. @param {number} day 0 = Monday, @param {number} t seconds of the day */
export const bustle = (day, t) => between(DAYS[day], (t / 3600 + 23.5) % 24);
/** how busy the roads are, 0 to about 1 */
export const roadShare = (day, t) => Math.min(1, between(ROAD, (t / 3600 + 23.5) % 24) * ROAD_DAY[day]);

/** seconds between trains of a corridor at a time of day */
export function headway(id, day, t) {
  const [peak, midday, edge] = HEADWAY[id];
  const b = bustle(day, t);
  const h = t / 3600;
  if (h < 6.5 || h > 22) return edge;
  return Math.round(b > 0.75 ? peak : b < 0.42 ? edge : midday + ((peak - midday) * (b - 0.42)) / 0.33);
}
/** every departure of the day from a terminus, in seconds. @returns {number[]} */
export function departures(id, day, dir) {
  const res = [];
  // the two ends do not start together, so that trains pass one another at different places
  for (let t = OPEN + (dir > 0 ? 0 : 97); t < CLOSE; t += headway(id, day, t)) res.push(t);
  return res;
}
const am = (t) => Math.exp(-(((t / 3600 - 9.1) / 1.9) ** 2));
const pm = (t) => Math.exp(-(((t / 3600 - 18.6) / 2.4) ** 2));

export class Demand {
  /** @param {import('./line.js').Line} line, @param {Set<string>} joined ids of stops where one can change lines */
  constructor(line, joined = new Set()) {
    this.line = line;
    const pull = line.stops.map((s) => PULL.find(([re]) => re.test(s.en))?.[1] ?? 1);
    const size = line.stops.map((s, i) => (BUSY.test(s.en) ? 2 : 1) * (joined.has(s.id) ? 1.7 : 1) * (i === 0 || i === line.stops.length - 1 ? 1.5 : 1));
    this.homes = size.map((v, i) => v / Math.sqrt(pull[i]));
    this.jobs = size.map((v, i) => v * pull[i]);
    this.memo = new Map();
  }
  /**
   * Shares of people getting on, off and staying on at every stop.
   * @returns {{on: number[], off: number[], load: number[]}} load: on board after each stop as a share of what a train is built to carry
   */
  flows(day, t, dir) {
    const slot = Math.floor(t / 1800);
    const key = `${day}:${slot}:${dir}`;
    if (!this.memo.has(key)) this.memo.set(key, this.count(day, (slot + 0.5) * 1800, dir));
    return this.memo.get(key);
  }
  count(day, t, dir) {
    const one = this.raw(day, t, dir);
    const other = this.raw(day, t, -dir);
    const top = Math.max(...one.load, ...other.load);
    const id = this.line.id;
    // trains are fuller when many travel and few trains run
    const k = (CROWD[id] * bustle(day, t) * (headway(id, day, t) / HEADWAY[id][0]) ** 0.8) / top;
    return { on: one.on.map((v) => v * k), off: one.off.map((v) => v * k), load: one.load.map((v) => v * k) };
  }
  raw(day, t, dir) {
    const { stops } = this.line;
    const n = stops.length;
    const [a, p] = day > 4 ? [0.25 * am(t), 0.25 * pm(t)] : [am(t), pm(t)];
    const rest = 0.35 + 0.65 * (1 - Math.max(a, p));
    const [on, off] = [new Array(n).fill(0), new Array(n).fill(0)];
    const { homes: H, jobs: J } = this;
    for (let i = 0; i < n; i++)
      for (let j = dir > 0 ? i + 1 : i - 1; j >= 0 && j < n; j += dir) {
        const km = Math.abs(stops[i].s - stops[j].s) / 1000;
        const f = (a * H[i] * J[j] + p * J[i] * H[j] + (rest * (H[i] + J[i]) * (H[j] + J[j])) / 6) * Math.exp(-km / 9) * (1 - Math.exp(-km / 1.6));
        on[i] += f;
        off[j] += f;
      }
    const load = new Array(n).fill(0);
    let sum = 0;
    for (let i = dir > 0 ? 0 : n - 1; i >= 0 && i < n; i += dir) load[i] = sum += on[i] - off[i];
    return { on, off, load: load.map((v) => Math.max(0, v)) };
  }
}
