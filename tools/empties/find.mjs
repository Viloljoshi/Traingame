// Which trains begin with a rake out of the sidings and which end there, where nobody has said so. Worked out from the timetable, not published:
// a train that leaves in the morning before any arrival could have formed it, one from a station where no train ends, and the last arrivals of the night.
import { RAKES } from '../../src/sim/rakes.js';
import { clearOf, parkedOn, way } from './reach.mjs';

const MORNING = 9 * 60; // later trains without a rake are turnarounds the timetable does not tell of
const EVENING = 21 * 60;
const TURN = [4, 25]; // minutes between an arrival and the departure it may well have formed
const HOLD = [2, 6]; // least and most minutes an empty rake stands at the platform before it leaves with passengers
const BETWEEN = 6; // least minutes between two trains on one siding
const READY = [6, 20]; // least and most minutes a rake stands on the siding with its crew on board
const EMPTYING = 5; // minutes after the arrival of the last train
const NIGHT = 26 * 60;
/** metres to the sidings where they are farther away than usual: the trains from Mankhurd come over the creek from Sanpada */
const HAND = { MNKD: 11000 };
/** sidings whose trains cannot cross to a line beside them, because a platform begins there: they go out on another one first, and change before the next station */
const ROUND = { KYNY: { C_UF: 'C_US' } };
function aroundPlatform(place, code, legs) {
  const first = ROUND[place]?.[legs?.[1]?.[0]];
  return first ? [legs[0], [first, place, 1], [legs[1][0], code], ...legs.slice(2)] : legs;
}
const alike = (a, b) => a.c === b.c && !!RAKES[a.r].ac === !!RAKES[b.r].ac;

/** minutes for a run: the points at both ends, then line speed */
export const minutesFor = (metres) => Math.max(4, Math.round(3.2 + (metres / 1000) * 0.85));

/** main line and platform track a local begins or ends on, and the same platform seen the other way */
export function platformLines(net, t, end) {
  const legs = t.l.filter((l) => l[0]).map((l) => l[0]);
  const [own, next] = end ? [legs.at(-1), legs.at(-2)] : legs;
  const loop = net.lines[own].loop;
  const main = loop ? next : own;
  if (!main || net.lines[main].loop) return [];
  const other = (id) => id.replace(/_([DU])/, (_, d) => (d === 'D' ? '_U' : '_D'));
  const twin = (id) => (/^H_/.test(id) ? id.replace(/^H_([DU])/, (_, d) => `H_${d === 'D' ? 'U' : 'D'}`) : id.replace(/([DU])([SF])$/, (_, d, k) => `${d === 'D' ? 'U' : 'D'}${k}`)); // prettier-ignore
  return loop ? [[main, own], [twin(main), other(own)]] : [[main, own]]; // prettier-ignore
}

export class Finder {
  /** @param {object} net with the sidings @param {object[]} sidings of yards.json @param {object[]} trips the finished timetable @param {object[]} runs empty runs named by hand */
  constructor(net, roads, sidings, trips, runs) {
    Object.assign(this, {
      net,
      roads,
      runs,
      ways: new Map(),
      stays: new Map(),
      at: new Map(),
    });
    this.room = { free: parkedOn(sidings), clear: clearOf(net) };
    this.locals = trips.filter((t) => t.k === 'L');
    for (const t of trips) for (const [c, a, d = a] of t.s) this.stop(t, c, a, d);
    for (const { road, d, from, to } of runs) this.stand(road, d, from, to);
  }
  stop(t, c, a, d) {
    const k = `${t.sys} ${c} ${t.dir}`;
    if (!this.at.has(k)) this.at.set(k, []);
    this.at.get(k).push({ t, a, d });
  }
  stand(road, d, from, to) {
    if (!this.stays.has(road)) this.stays.set(road, []);
    this.stays.get(road).push({ d, from, to });
  }
  /** sidings from which this platform can be reached, or that can be reached from it, nearest first */
  reach(t, end) {
    const code = end ? t.to : t.s[0][0];
    const pairs = platformLines(this.net, t, end);
    const key = `${code} ${end} ${t.c} ${pairs.join()}`;
    if (!this.ways.has(key)) {
      const list = this.roads.flatMap((road) =>
        pairs
          .map((p) => ({
            road,
            ...way(this.net, road, code, p, !end, t.c, this.room, HAND[code]),
          }))
          .map((w) => ({ ...w, legs: aroundPlatform(road.code, code, w.legs) }))
          .filter((w) => w.legs),
      );
      this.ways.set(key, list.sort((a, b) => a.metres - b.metres)); // prettier-ignore
    }
    return this.ways.get(key);
  }
  /** when the platform was last taken before a departure */
  before(t, minute) {
    const [[, own]] = platformLines(this.net, t, false);
    const { loop, twin } = this.net.lines[own];
    const uses = (q) => (loop ? q.l.some(([id]) => id === own || id === twin?.id) : q.dir === t.dir && !this.net.lines[q.l[0][0]].loop);
    const near = [t.dir, -t.dir].flatMap((dir) => this.at.get(`${t.sys} ${t.s[0][0]} ${dir}`) || []);
    return Math.max(0, ...near.filter(({ t: q, d }) => q !== t && q.d & t.d && d <= minute && uses(q)).map((x) => x.d));
  }
  /** a siding with nobody on it in that time; `from` may move up to the last one that left */
  empty(road, days, [least, most], leave) {
    const stays = (this.stays.get(road) || []).filter((s) => s.d & days);
    if (stays.some((s) => s.from < leave + BETWEEN && s.to > leave - least - BETWEEN)) return null;
    return Math.max(leave - most, ...stays.filter((s) => s.to <= leave).map((s) => s.to + BETWEEN));
  }
  starts() {
    const formed = new Set(this.locals.map((t) => t.nx).filter(Boolean));
    const ends = new Set(this.locals.map((t) => `${t.sys} ${t.to}`));
    const idle = this.locals.filter((t) => !t.nx && !t.y);
    const turned = new Set();
    const could = (t, m) => idle.find((q) => !turned.has(q) && q.sys === t.sys && q.to === t.s[0][0] && q.d & t.d && alike(q, t) && m - q.s.at(-1)[1] >= TURN[0] && m - q.s.at(-1)[1] <= TURN[1]); // prettier-ignore
    const list = this.locals.filter((t) => !formed.has(t.n) && !this.runs.some((r) => r.nx === t.n)).sort((a, b) => a.s[0][1] - b.s[0][1]);
    return list.filter((t) => {
      const m = t.s[0][1];
      const from = could(t, m);
      if (from) turned.add(from);
      return !from && (m < MORNING || !ends.has(`${t.sys} ${t.s[0][0]}`)) && m > 120;
    });
  }
  /** the run that brings the rake of a train, or null when no siding is free or joined */
  bring(t) {
    const m = t.s[0][1];
    const hold = Math.min(HOLD[1], m - this.before(t, m) - 2);
    if (hold < HOLD[0]) return null;
    for (const { road, legs, metres } of this.reach(t, false)) {
      const leave = m - hold - minutesFor(metres);
      const from = this.empty(road, t.d, READY, leave);
      if (from === null) continue;
      this.stand(road, t.d, from, leave);
      return {
        t,
        code: t.s[0][0],
        place: road.code,
        legs,
        times: [from, leave, m - hold],
        dir: this.net.lines[legs[0][0]].dir,
      };
    }
    return null;
  }
  ends() {
    return this.locals.filter((t) => !t.nx && !t.y && t.s.at(-1)[1] >= EVENING && t.s.at(-1)[1] < NIGHT).sort((a, b) => a.s.at(-1)[1] - b.s.at(-1)[1]); // prettier-ignore
  }
  /** the run that takes the rake of a last train away */
  take(t) {
    const leave = t.s.at(-1)[1] + EMPTYING;
    const ways = this.reach(t, true).map((w) => ({ ...w, arrive: leave + minutesFor(w.metres), last: Math.max(0, ...(this.stays.get(w.road) || []).filter((s) => s.d & t.d && s.from > EVENING).map((s) => s.to)) })); // prettier-ignore
    const w = ways.filter((x) => x.last + BETWEEN <= x.arrive).sort((a, b) => a.last - b.last || a.metres - b.metres)[0];
    if (!w) return null;
    this.stand(w.road, t.d, w.arrive, w.arrive);
    return {
      t,
      code: t.to,
      place: w.road.code,
      legs: w.legs,
      times: [leave, w.arrive],
      dir: this.net.lines[w.legs[0][0]].dir,
    };
  }
}
