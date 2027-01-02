// Gives every service the platform track it really uses, and the crossings that take it there and back.
// Reads data-src/trips_base.json, writes public/data/trips.json. Run after build_trips.mjs and build_loops.mjs.
// Sources for the rules: etrain.info schedule pages, Wikipedia station articles and the user's own knowledge; see README.
import fs from 'node:fs';
import { ROOT, src } from './lib.mjs';
import { Network } from '../src/sim/network.js';
import { planHubs } from './hubs.mjs';
import { planKalyan } from './kalyan.mjs';
import { MOST_COACHES } from './station_config.mjs';
import { harbourTrips } from './harbour/trips.mjs';
import { emptyRuns, platformAfter, startsEmpty } from './empties.mjs';
import { RAKES } from '../src/sim/rakes.js';
import { sidings } from '../src/world/yards/layout.js';

const net = new Network(JSON.parse(fs.readFileSync(`${ROOT}/public/data/net.json`)));
const trips = JSON.parse(fs.readFileSync(src('trips_base.json')));

/** tracks for trains that begin or end their run: by station, then slow or fast line. '=' is the running line itself. The last one is taken when all are full. */
const TURN = {
  CSMT: { F: ['=', '6'] },
  PR: { S: ['2'] },
  DR: { F: ['11', '='] },
  CLA: { S: ['2', '3', '='] },
  TNA: { S: ['1', '='] },
  DI: { S: ['1', '='] },
  KYN: { S: ['1', '1A'] },
  ABH: { F: ['2', '='] },
  BUD: { F: ['1', '='] },
  KJT: { F: ['1', '2'] },
  KHPI: { F: ['1', '2'] },
  TLA: { S: ['1', '='] },
  DDR: { F: ['5', '='] },
  BA: { S: ['2', '='] },
  ADH: { S: ['4', '='] },
  GMN: { S: ['2', '='] },
  BVI: { S: ['2', '=', '6'], F: ['6', '8', '='] },
  BYR: { S: ['1', '3', '='] },
  BSR: { S: ['=', '6'], F: ['6', '='] },
  VR: { F: ['6', '='] },
};
/** where trains start from another platform than the one the others end at */
const START = { TLA: ['=', '1'] };
/** platforms for trains that start here and run away from Mumbai: Thane 3, beside the line through platform 2 */
const OUTWARD = { TNA: ['3'] };
/** long-distance platforms, for expresses that begin or end here */
const MAIL = { CSMT: ['12', '9', '10', '8', '13', '11'], DR: ['13', '14'], MMCT: ['M1', 'M2', 'M4'], DDR: ['5'] };
/** platforms so close behind each other's points that a long train at one keeps the others shut */
const THROAT = [
  ['CRCSMT8', 'CRCSMT9'],
  ['CRCSMT10', 'CRCSMT11', 'CRCSMT12', 'CRCSMT13'],
  ['CRDR13', 'CRDR14'],
  ['WRMMCTM2', 'WRMMCTM4'],
];
const MAIL_STAND = 12; // minutes an express stands at its first or last platform
/** only trains bound for Mumbai may start here, never those starting towards the far end */
const MUMBAI_ONLY = new Set(['TNA', 'DI', 'KYN', 'CLA', 'DR', 'BUD', 'ABH']);
/** bays open only towards Mumbai, at stations where other platforms serve both ways */
const BAYS = new Set(['BVI2', 'BYR3']);
/** always the first choice, even if the train has to wait for it */
const FIXED_START = new Set(['BUD', 'TNA', 'KYN']);
const BEFORE = 4; // minutes a rake stands before it leaves
const AFTER = 3; // and after it has arrived

const use = new Map(); // platform -> [{from, to, days, trip}]
const clash = (key, from, to, days) => (use.get(key) || []).find((u) => u.days & days && u.from < to && from < u.to);
const book = (key, from, to, days, trip) => {
  if (!use.has(key)) use.set(key, []);
  use.get(key).push({ from, to, days, trip });
};
const loopId = (t, no, code) => `${t.sys[0]}_${t.dir > 0 ? 'D' : 'U'}_${code}${no}`;
const speed = (line) => (/F$/.test(line) ? 'F' : /S$/.test(line) ? 'S' : '');
const stats = {};
const count = (code, no, what) => {
  const k = `${code} ${no}`;
  stats[k] ||= { start: 0, end: 0, through: 0 };
  stats[k][what]++;
};

/** arrivals that have not yet been given a departure: platform -> [{trip, at}] */
const waiting = new Map();
/** where rakes that have no departure to wait for go on to the sidings beyond: they arrive on the running line instead of the home platform. Which ones do is worked out from the timetable, not published */
const SIDINGS = new Set(['ABH']);
const HOME_WAIT = 30; // minutes a rake may stand at the home platform before its next run
const claimed = new Set();
function goesOn(t, code, minute) {
  if (!SIDINGS.has(code) || t.dir < 0) return false;
  const next = trips
    .filter((q) => q.k === 'L' && q.dir < 0 && q.s[0][0] === code && q.d & t.d && !claimed.has(q.n))
    .sort((q, r) => q.s[0][1] - r.s[0][1])
    .find((q) => q.s[0][1] - minute >= TURN_MIN && q.s[0][1] - minute <= HOME_WAIT);
  if (next) claimed.add(next.n);
  return !next;
}
const TURN_MIN = 4; // least and most minutes between a rake's arrival and its next departure
const TURN_MAX = 15;
/** where a rake goes back as the next train even if the timetable data guessed another make for that one: which make runs which train is not published, only which are AC */
const GOES_BACK = new Set(['BUD', 'ABH']);
const fits = (from, to, code) => from.c === to.c && (from.r === to.r || (GOES_BACK.has(code) && !!RAKES[from.r].ac === !!RAKES[to.r].ac));

const byNumber = Map.groupBy(trips, (t) => t.n);
/** can this rake run the train on every day on which both run? A number may stand for an AC train in the week and for another one on Sundays, and a rake's next train is known by its number */
const fitsDaily = (from, t, code) => byNumber.get(t.n).every((q) => !(q.d & from.d) || fits(from, q, code));

function choices(t, code, line, what) {
  if (code === 'KJT' && (what === 'start') === t.dir > 0) return ['3']; // the Khopoli shuttles
  if (what === 'start' && platformAfter(t)) return [platformAfter(t)];
  const outward = (what === 'start') === t.dir > 0;
  if (outward && what === 'start' && OUTWARD[code]) return OUTWARD[code];
  const list = (what === 'start' && START[code]) || TURN[code]?.[speed(line)];
  if (!list || (outward && MUMBAI_ONLY.has(code))) return null;
  return outward ? list.filter((no) => !BAYS.has(code + no)) : list;
}
/** the platform for a beginning or ending train; a departure takes over the rake of an earlier arrival where it can */
function pick(t, code, line, what, minute) {
  const list = choices(t, code, line, what);
  if (!list) return null;
  if (what === 'end' && goesOn(t, code, minute)) {
    count(code, '=', 'end');
    t.y = 1;
    return null;
  }
  const key = (no) => `${t.sys}${code}${no === '=' ? line : no}`;
  if (what === 'start' && !startsEmpty(t)) {
    for (const no of list) {
      const w = waiting.get(key(no)) || [];
      const i = w.findIndex((q) => (q.trip.d & t.d) === t.d && fitsDaily(q.trip, t, code) && minute - q.at >= TURN_MIN && minute - q.at <= TURN_MAX);
      if (i < 0 || clash(key(no), w[i].at + AFTER, minute, t.d)) continue;
      const [{ trip, at }] = w.splice(i, 1);
      trip.nx = t.n;
      t.r = trip.r;
      book(key(no), at + AFTER, minute + 1, t.d, t.n);
      count(code, no, 'start');
      return no === '=' ? null : loopId(t, no, code);
    }
  }
  const [from, to] = what === 'start' ? [minute - BEFORE, minute + 1] : [minute - 1, minute + AFTER];
  const free = list.find((n) => !clash(key(n), from, to, t.d));
  const no = what === 'start' && FIXED_START.has(code) ? (free === '=' || !free ? list[0] : free) : free || list.at(-1);
  book(key(no), from, to, t.d, t.n);
  if (what === 'end' && no !== '=') waiting.set(key(no), [...(waiting.get(key(no)) || []), { trip: t, at: minute }]);
  count(code, no, what);
  return no === '=' ? null : loopId(t, no, code);
}
/** trains that change between the fast and slow lines at Kalyan, or towards Virar at Borivali, do it after the platform, not before */
function crossAfter(legs) {
  return legs.map(([line, code], i) => (i && line && (code === 'KYN' || (code === 'BVI' && line === 'W_DS')) ? [line, code, 1] : [line, code]));
}
/** an express that calls at Karjat goes straight from the line through the ghats to platform 2, or from there to that line */
function atKarjat(t, legs) {
  const at = legs.findIndex(([line, code]) => code === 'KJT' && line);
  return [...legs.slice(0, at), [loopId(t, '2', 'KJT'), 'KJT'], [legs[at][0], 'KJT', 1], ...legs.slice(at + 1)];
}
/** platforms that are not on the running line: trains that call go through the loop and come back */
function viaLoops(t, legs) {
  const calls = new Set(t.s.map((s) => s[0]));
  if (t.k === 'X') return calls.has('KJT') ? atKarjat(t, legs) : legs;
  const CALL = [
    { code: 'TLA', line: 'C_DS', no: '1' },
    { code: 'TLA', line: 'C_US', no: '3' },
    { code: 'KJT', line: 'C_DF', no: '3' },
    { code: 'KJT', line: 'C_UF', no: '3' },
  ];
  let out = legs;
  for (const { code, line, no } of CALL) {
    if (!calls.has(code) || code === t.s[0][0] || code === t.s.at(-1)[0] || code === legs.at(-1)[1]) continue;
    const at = net.lines[line].st[code] * net.lines[line].dir;
    const i = out.findLastIndex((l) => l[0] && net.lines[l[0]].st[l[1]] !== undefined && (l[0] !== line || net.lines[line].st[l[1]] * net.lines[line].dir < at));
    if (i < 0 || out[i][0] !== line || i !== out.findLastIndex((l) => l[0])) continue;
    out = [...out.slice(0, i + 1), [loopId(t, no, code), code], [line, code, 1], ...out.slice(i + 1)];
  }
  return out;
}
const crowded = [];
/** expresses that begin or end at one of the long-distance platforms */
function atMail(t) {
  if (t.k !== 'X') return t;
  const real = t.l.filter((l) => l[0]);
  const code = t.dir > 0 ? real[0][1] : t.l.at(-1)[1];
  const list = MAIL[code]?.filter((no) => t.c <= (MOST_COACHES[code + no] ?? Infinity));
  const call = list && t.s.find((s) => s[0] === code);
  if (!call) return t;
  const [from, to] = t.dir > 0 ? [call[2] ?? call[1], call[2] ?? call[1]].map((m, i) => m + (i ? 1 : -MAIL_STAND)) : [call[1] - 1, call[1] + MAIL_STAND];
  const key = (no) => `${t.sys}${code}${no}`;
  const shut = (n) => (THROAT.find((g) => g.includes(key(n))) || [key(n)]).some((k) => clash(k, from, to, t.d));
  const no = list.find((n) => !shut(n)) || list.find((n) => !clash(key(n), from, to, t.d)) || list[0];
  if (shut(no)) crowded.push(`${t.n} ${code} ${no}`);
  book(key(no), from, to, t.d, t.n);
  count(code, no, t.dir > 0 ? 'start' : 'end');
  const loop = loopId(t, no, code);
  if (t.dir > 0) return { ...t, l: [[loop, code], [real[0][0], code, 1], ...t.l.slice(1)] };
  return { ...t, l: [...real, [loop, code], ...t.l.filter((l) => !l[0])] };
}
const looped = trips.map((t) => ({ ...t, l: viaLoops(t, crossAfter(t.l)) }));
const kalyan = planKalyan(looped, net.order.CR, (code) => (net.lines.C_DF.st[code] ?? net.lines.C_DS.st[code]) / 1000);
for (const { no } of kalyan.values()) count('KYN', no, 'through');
const routed = looped.map((t) => atMail({ ...t, l: kalyan.get(t)?.legs || t.l }));
/** the line a train arrives on: a change of line right at the terminus is what the loop is for */
const lastLegs = (t) => {
  const legs = t.l.filter((l) => l[0]);
  return legs.length > 1 && legs.at(-1)[1] === t.to ? legs.slice(0, -1) : legs;
};
const events = routed
  .filter((t) => t.k === 'L')
  .flatMap((t) => [
    { t, what: 'start', code: t.s[0][0], at: t.s[0][1], line: t.l[0][0] },
    { t, what: 'end', code: t.to, at: t.s.at(-1)[1], line: lastLegs(t).at(-1)[0] },
  ])
  .sort((a, b) => a.at - b.at);
for (const e of events) e.t[e.what] = pick(e.t, e.code, e.line, e.what, e.at);
const out = routed.map(({ start, end, ...t }) => {
  if (t.k !== 'L') return t;
  const from = t.s[0][0];
  let legs = end ? [...lastLegs({ ...t }), [end, t.to]] : t.l;
  if (start) legs = [[start, from], [legs[0][0], from, 1], ...legs.slice(1)];
  return { ...t, l: legs };
});
// The Western table also lists the few Harbour trains it runs to Goregaon, as if they started at Prabhadevi or went to Mumbai Central.
const onHarbour = new Set(harbourTrips().trips.map((t) => t.n));
const own = planHubs(out.filter((t) => t.sys !== 'WR' || t.k !== 'L' || !onHarbour.has(t.n)), net.order, { clash, book, count }); // prettier-ignore
const harbour = harbourTrips(own);
const all = [...own, ...harbour.trips];
const empties = emptyRuns(all, { net, sidings: sidings(JSON.parse(fs.readFileSync(`${ROOT}/public/data/yards.json`))) });
fs.writeFileSync(`${ROOT}/public/data/trips.json`, JSON.stringify([...all, ...empties]));
const time = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const ways = Map.groupBy(empties, (t) => `${t.sys} ${t.s[0][0]} > ${t.to}`);
process.stdout.write(`empty runs: ${empties.length}\n${[...ways].map(([w, l]) => `  ${w}: ${l.map((t) => time(t.nx ? t.as[1] : t.s[0][1])).join(' ')}`).join('\n')}\n`);
process.stdout.write(`Harbour trains: ${harbour.trips.length}, that find their platform taken: ${harbour.crowded.length} ${harbour.crowded.join(', ')}\n`);
process.stdout.write(`long-distance trains that find the throat of their platform shut: ${crowded.length} ${crowded.join(', ')}\n`);
process.stdout.write(
  Object.entries(stats)
    .sort()
    .map(([k, v]) => `${k}: ${v.start} start, ${v.end} end, ${v.through} through`)
    .join('\n') + '\n',
);
