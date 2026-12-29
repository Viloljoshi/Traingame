// The timetable of the Harbour and Trans-Harbour lines: which rails every train takes, which platform it turns round at and which rake works it.
// Central's own planner (tools/assign_platforms.mjs) adds what this returns to public/data/trips.json.
import { readCsv } from '../lib.mjs';
import { LINES, ORDER } from './routes.mjs';

const DAILY = 127;
/** platforms where rakes turn round, used in turn; at Vashi the trains from Thane have one of their own. Elsewhere it happens on the running line */
const TURN = {
  CSMT: ['2', '1'],
  PNVL: ['2', '1', '3'],
  GMN: ['1', '2'],
  TNA: ['9', '10'],
  VSH: ['3'],
  'VSH V': ['1'],
  BEPR: ['2'],
  VDLR: ['3'],
};
/** platforms that share their rails with one of another railway: at Goregaon the locals from Churchgate turn round at platform 2 as well */
export const SHARED = { GMN2: 'W_[DU]_GMN2' };
const IN_ORDER = new Set(['GMN']); // the first platform whenever it is free, not the one that has been empty longest: 1 belongs to the Harbour line alone
const APART = 3; // minutes between two trains of different railways on the same rails
const THROUGH = 'VDLR'; // where trains between Goregaon and Panvel change direction
const SOONEST = 3; // least and most minutes between the arrival of a rake and its next departure
const LATEST = { PNVL: 13, TNA: 12, GMN: 14, VSH: 12 };
const LATE = 9;
const BEFORE = 3; // minutes a rake from the yard stands before it leaves
const AFTER = 3; // and one that goes to the yard after it has arrived
const RAKES = [
  [50, 'siemens'],
  [88, 'bombardier'],
  [100, 'medha'],
];
const AC_RAKES = [
  [60, 'bhelac'],
  [100, 'medhaac'],
];

const minutes = (text) => {
  const [h, m] = text.split(':').map(Number);
  return h * 60 + m;
};
const MAIN = ORDER.MAIN;
const westOf = new Set(ORDER.WEST.filter((c) => !MAIN.includes(c)));
const thane = new Set(ORDER.THANE.filter((c) => !MAIN.includes(c)));
const viaSanpada = (codes) => codes.includes('TUH') && (codes[0] === 'VSH' || codes.at(-1) === 'VSH');

/** the running lines between two stations, as legs [line, station, after] */
export function roads(codes, dir) {
  const [from, to] = [codes[0], codes.at(-1)];
  if (viaSanpada(codes)) return dir > 0 ? [['H_DT', from], ['H_DV', 'TUH', 1]] : [['H_UV', from], ['H_UT', 'TUH']]; // prettier-ignore
  if (thane.has(from) || thane.has(to)) {
    const beyond = !['JNJ', 'NEU'].includes(dir > 0 ? to : from);
    if (dir > 0) return [['H_DT', from], ...(beyond ? [['H_DM', 'SWDV']] : [])];
    return beyond ? [['H_UM', from], ['H_UT', 'NEU']] : [['H_UT', from]]; // prettier-ignore
  }
  if (westOf.has(to)) return [...(from === THROUGH ? [] : [['H_DM', from], ['H_D_VDLR1', THROUGH]]), ['H_DA', THROUGH, 1]]; // prettier-ignore
  if (westOf.has(from)) return [['H_UA', from], ...(to === THROUGH ? [] : [['H_U_VDLR3', THROUGH], ['H_UM', THROUGH, 1]])]; // prettier-ignore
  return [[dir > 0 ? 'H_DM' : 'H_UM', from]];
}

/** the calls of one train in order, with times that never run backwards */
function calls(rows) {
  let last = -Infinity;
  return rows.map(({ stop_id: code, arrival_time: a, departure_time: d }) => {
    let [at, off] = [minutes(a), minutes(d)];
    while (at < last) [at, off] = [at + 1440, off + 1440];
    last = Math.max(at, off);
    return [code, at, Math.max(at, off)];
  });
}
/** calls the table leaves out though its times leave room for them, set as the trains before and after make them: number, station before, station, minutes later */
const LEFT_OUT = [['98785', 'BA', 'KHAR', 5]];
const complete = (n, s) => LEFT_OUT.filter(([no]) => no === n).reduce((all, [, before, code, later]) => all.flatMap((c) => (c[0] === before ? [c, [code, c[2] + later, c[2] + later]] : [c])), s); // prettier-ignore
/** a train between the two branches runs to Wadala Road, where the crew changes ends, and on from there as a second trip */
function split(t) {
  const codes = t.s.map(([c]) => c);
  const [a, b] = [codes[0], codes.at(-1)];
  const i = codes.indexOf(THROUGH);
  if (!((westOf.has(a) && MAIN.includes(b)) || (westOf.has(b) && MAIN.includes(a))) || i < 1 || [a, b].includes('CSMT')) return [t];
  const [code, at, off] = t.s[i];
  const second = `${t.n}B`;
  return [
    { ...t, s: [...t.s.slice(0, i), [code, at, at]], dir: -1, at: THROUGH, nx: second },
    { ...t, n: second, s: [[code, off, off], ...t.s.slice(i + 1)], dir: 1 },
  ];
}
function read() {
  const stops = Map.groupBy(readCsv('stop_times.csv'), (r) => r.trip_id);
  return readCsv('trips.csv')
    .filter((t) => /HARBOUR/.test(t.route_id))
    .map((t) => {
      const s = complete(t.trip_short_name, calls(stops.get(t.trip_id)));
      const early = s[0][1] >= 1440 ? 1440 : 0;
      return { n: t.trip_short_name, ac: +t.ac, dir: t.direction_id === '0' ? 1 : -1, s: s.map(([c, a, d]) => [c, a - early, d - early]), to: s.at(-1)[0] };
    })
    .flatMap(split);
}

const pool = (t, code) => (code === 'VSH' && viaSanpada(t.s.map(([c]) => c)) ? 'VSH V' : code);
/** joins arrivals to the departures their rakes work next, first come first gone */
function link(trips) {
  const ends = trips.map((t) => ({ t, key: pool(t, t.s.at(-1)[0]), at: t.s.at(-1)[1] })).sort((a, b) => a.at - b.at);
  const fixed = new Set(trips.map((t) => t.nx).filter(Boolean));
  for (const t of [...trips].sort((a, b) => a.s[0][1] - b.s[0][1])) {
    const key = pool(t, t.s[0][0]);
    if (!TURN[key] || fixed.has(t.n)) continue;
    const wait = (e) => t.s[0][1] - e.at;
    const from = ends.find((e) => e.key === key && !e.t.nx && e.t.ac === t.ac && wait(e) >= SOONEST && wait(e) <= (LATEST[key] || LATE));
    if (from) from.t.nx = t.n;
  }
}
/** how long each rake stands where: one stay for a rake that turns round, else one for its arrival or its departure */
function stays(trips) {
  const byNumber = new Map(trips.map((t) => [t.n, t]));
  const formed = new Set(trips.map((t) => t.nx).filter(Boolean));
  const out = [];
  for (const t of trips) {
    const [last, at] = t.s.at(-1);
    const next = byNumber.get(t.nx);
    if (TURN[pool(t, last)]) out.push({ key: pool(t, last), from: at - 1, to: next ? next.s[0][1] + 1 : at + AFTER, end: t, start: next });
    if (!formed.has(t.n) && TURN[pool(t, t.s[0][0])]) out.push({ key: pool(t, t.s[0][0]), from: t.s[0][1] - BEFORE, to: t.s[0][1] + 1, start: t });
    const via = t.s.slice(1, -1).find(([c]) => c === THROUGH);
    if (via && westOf.has(t.s[0][0])) out.push({ key: THROUGH, from: via[1] - 1, to: via[2] + 1 }); // up trains from Goregaon call at platform 3
  }
  return out.sort((a, b) => a.from - b.from || a.to - b.to);
}
/** gives every stay a platform; busy: when others stand at a platform, as [from, to] @returns {string[]} those that find none free */
function platforms(trips, busy) {
  const free = new Map();
  const crowded = [];
  const list = stays(trips);
  const passing = list.filter((q) => !q.end && !q.start);
  for (const q of list) {
    if (!q.end && !q.start) continue;
    const at = (no) => free.get(q.key + no) ?? -Infinity;
    const others = (no) => (busy[q.key + no] || []).some(([from, to]) => from - APART < q.to && q.from < to + APART);
    const clear = (no) => !others(no) && at(no) <= q.from && !(q.key === THROUGH && passing.some((x) => x.from < q.to && q.from < x.to));
    const names = TURN[q.key];
    const open = names.filter(clear);
    if (!open.length && q.key === THROUGH && !q.end?.at) {
      if (q.end) delete q.end.nx; // on the running line instead, as a train from the yard
      continue;
    }
    if (!open.length) crowded.push(`${(q.end || q.start).n} ${q.key}`);
    const no = open.length && IN_ORDER.has(q.key) ? open[0] : [...(open.length ? open : names)].sort((a, b) => at(a) - at(b))[0]; // the one that has been empty longest
    free.set(q.key + no, Math.max(at(no), q.to));
    if (q.end) q.end.ends = no;
    if (q.start) q.start.starts = no;
  }
  return crowded;
}
/** one kind of rake for all the trains it works one after another */
function rakes(trips) {
  const before = new Map(trips.filter((t) => t.nx).map((t) => [t.nx, t]));
  const first = (t) => (before.has(t.n) ? first(before.get(t.n)) : t);
  for (const t of trips) {
    const h = (parseInt(first(t).n, 10) * 7919) % 100;
    t.r = (t.ac ? AC_RAKES : RAKES).find(([share]) => h < share)[1];
  }
}
const loop = (dir, code, no) => `H_${dir > 0 ? 'D' : 'U'}_${code}${no}`;
function legs(t) {
  const [from, to] = [t.s[0][0], t.s.at(-1)[0]];
  let out = roads(t.s.map(([c]) => c), t.dir); // prettier-ignore
  if (t.starts) out = [[loop(t.dir, from, t.starts), from], ...(out[0][1] === from ? [[out[0][0], from, 1], ...out.slice(1)] : out)];
  if (t.ends) out = [...out, [loop(t.dir, to, t.ends), to]];
  return out;
}

/** when the trains of the other railways stand at the platforms they share with the Harbour line @param {object[]} trips */
export function sharedStays(trips) {
  const byNumber = new Map(trips.map((t) => [t.n, t]));
  const formed = new Set(trips.map((t) => t.nx).filter(Boolean));
  return Object.fromEntries(
    Object.entries(SHARED).map(([key, line]) => {
      const is = (leg) => new RegExp(`^${line}$`).test(leg?.[0]);
      const arrive = trips.filter((t) => is(t.l.at(-1))).map((t) => [t.s.at(-1)[1] - 1, byNumber.has(t.nx) ? byNumber.get(t.nx).s[0][1] + 1 : t.s.at(-1)[1] + AFTER]);
      const leave = trips.filter((t) => is(t.l[0]) && !formed.has(t.n)).map((t) => [t.s[0][1] - BEFORE, t.s[0][1] + 1]);
      return [key, [...arrive, ...leave]];
    }),
  );
}

/** @param {object[]} [others] the trains of the other railways, which share some platforms
 * @returns {{ trips: object[], crowded: string[] }} every Harbour and Trans-Harbour service in the form of public/data/trips.json, and the trains whose platform is still taken when they come */
export function harbourTrips(others = []) {
  const list = read();
  link(list);
  const crowded = platforms(list, sharedStays(others));
  rakes(list);
  const trips = list.map((t) => ({
    n: t.n,
    d: DAILY,
    sys: 'HB',
    dir: t.dir,
    k: 'L',
    c: 12,
    r: t.r,
    to: t.to,
    f: 0,
    s: t.s.map(([c, a, d]) => (d > a ? [c, a, d] : [c, d])),
    l: legs(t),
    ...(t.at ? { at: t.at } : {}),
    ...(t.nx ? { nx: t.nx } : {}),
  }));
  const unknown = trips.flatMap((t) => t.l).find(([id]) => !LINES[id] && !/^H_[DU]_[A-Z]+\d+$/.test(id));
  if (unknown) throw new Error(`no such line: ${unknown[0]}`);
  return { trips, crowded };
}
