// Timetable -> data-src/trips_base.json (assign_platforms.mjs makes public/data/trips.json from it). Assigns every service to real running lines.
import fs from 'node:fs';
import { src, ROOT, ROUTES, readCsv } from './lib.mjs';
import { changed, overLonavala, printed15, retimed } from './changes_2026.mjs';
const net = JSON.parse(fs.readFileSync(src('net_level.json')));
// Western ones from its own list, Central ones only from the printed list of its 54 services
const car15 = new Set([...JSON.parse(fs.readFileSync(src('cars15.json'))).filter((n) => /^9[0-4]/.test(n)), ...printed15.map((x) => x.n)]);
const DAYS = { DAILY: 127, MON_SAT: 63, MON_FRI: 31, SAT_SUN: 96, SUN: 64, CR_MON_FRI: 31, CR_SAT_SUN: 96 };
const SE = ROUTES.CR_SE.codes,
  NE = ROUTES.CR_NE.codes,
  WR = ROUTES.WR.codes;
const XO = { CR: new Set(['BY', 'DR', 'CLA', 'GC', 'MLND', 'TNA', 'DIVA', 'DI', 'KYN']), WR: new Set(['DDR', 'BA', 'ADH', 'GMN', 'BVI', 'BYR', 'BSR', 'VR']) }; // stations where trains change between the slow and fast lines; fast trains keep to theirs all the way from Mumbai Central to Churchgate
const pf = Object.fromEntries(Object.entries(net.lines).map(([k, l]) => [k, new Set(l.pf || [])]));
export function legs(sys, chain, stops, dir) {
  // chain: all stations passed in travel order. Viterbi over slow/fast
  const S = new Set(stops),
    D = dir > 0 ? 'D' : 'U',
    p = sys[0] + '_' + D,
    L = [p + 'S', p + 'F'];
  const N = chain.length;
  let cost = [[0, 0]],
    from = [[0, 0]];
  const c1 = (i, k) => {
    const c = chain[i],
      l = L[k];
    const on = net.lines[l].st[c] !== undefined;
    if (!on) return 1e6;
    if (S.has(c)) return pf[l]?.has(c) ? (k ? 0.45 : 0) : 900;
    return k ? 0 : pf[L[1]]?.has(c) ? 0.4 : 1.1;
  };
  cost[0] = [c1(0, 0), c1(0, 1)];
  for (let i = 1; i < N; i++) {
    cost[i] = [];
    from[i] = [];
    for (let k = 0; k < 2; k++) {
      const sw = XO[sys].has(chain[i]) ? 1.6 : 1e5;
      const a = cost[i - 1][k],
        b = cost[i - 1][1 - k] + sw;
      from[i][k] = b < a ? 1 - k : k;
      cost[i][k] = Math.min(a, b) + c1(i, k);
    }
  }
  let k = cost[N - 1][1] < cost[N - 1][0] ? 1 : 0;
  const st = [];
  for (let i = N - 1; i >= 0; i--) {
    st[i] = k;
    k = from[i][k];
  }
  const out = [];
  for (let i = 0; i < N; i++) if (!i || st[i] !== st[i - 1]) out.push([L[st[i]], chain[i]]);
  return { legs: out, cost: Math.min(...cost[N - 1]) };
}
const trips = [];
const printed = readCsv('trips.csv').filter((t) => /CENTRAL|WESTERN/.test(t.route_id) && !/^98/.test(t.trip_short_name)); // 98xxx are Harbour line trains printed in the WR sheet; they run on the separate Harbour tracks
const ST = {};
for (const s of readCsv('stop_times.csv')) (ST[s.trip_id] ||= []).push([s.stop_id, s.departure_time]);
const { trips: T, stops: TIMES } = changed(printed, ST);
const mm = (t) => {
  const [h, m] = t.split(':');
  return +h * 60 + +m;
};
let bad = 0;
const fixed = [];
const lineCount = {};
for (const t of T) {
  const sys = t.route_id.startsWith('WR') ? 'WR' : 'CR';
  let s = TIMES[t.trip_id].map(([c, x]) => [c, mm(x)]).filter(([c]) => net.stations[c]);
  {
    let prev = null;
    s = s
      .map(([c, x]) => {
        if (prev !== null) {
          const o = [x, x + 720, x - 720, x + 1440, x - 1440].filter((v) => v >= prev && v - prev < 60);
          if (o.length && o[0] !== x) {
            fixed.push(`${t.trip_short_name} ${c}`);
            x = o[0];
          } else if (!o.length) {
            fixed.push(`${t.trip_short_name} ${c} dropped`);
            return null;
          }
        }
        prev = x;
        return [c, x];
      })
      .filter(Boolean);
  }
  if (s.length < 2) continue;
  const cs = s.map((x) => x[0]);
  const order = sys === 'WR' ? WR : cs.some((c) => NE.indexOf(c) > 25) ? NE : SE;
  const a = order.indexOf(cs[0]),
    b = order.indexOf(cs.at(-1));
  if (a < 0 || b < 0 || a === b) {
    bad++;
    continue;
  }
  const dir = b > a ? 1 : -1;
  const chain = dir > 0 ? order.slice(a, b + 1) : order.slice(b, a + 1).reverse();
  const r = legs(sys, chain, cs, dir);
  if (r.cost > 800) {
    bad++;
    if (bad < 8) console.log('cost', t.trip_short_name, cs.join(' '), r.cost.toFixed(0));
  }
  const n = t.trip_short_name,
    ac = +t.ac;
  const h = (+n * 7919) % 100;
  const rake = ac
    ? h < 55
      ? 'medhaac'
      : 'bhelac'
    : sys === 'CR'
      ? h < 44
        ? 'siemens'
        : h < 78
          ? 'bombardier'
          : h < 90
            ? 'medha'
            : 'retro'
      : h < 34
        ? 'siemens'
        : h < 86
          ? 'bombardier'
          : h < 94
            ? 'medha'
            : 'retro';
  r.legs.forEach((l) => (lineCount[l[0]] = (lineCount[l[0]] || 0) + 1));
  const skipped = chain.length - cs.length;
  trips.push({
    n,
    d: DAYS[t.service_id],
    sys,
    dir,
    k: 'L',
    c: car15.has(n) && !ac ? 15 : 12,
    r: rake,
    to: cs.at(-1),
    f: skipped > 1 ? 1 : 0,
    s,
    l: r.legs,
    ...(t.trip_headsign === 'Dahanu Road' ? { h: 'Dahanu Road' } : {}),
  });
}
// expresses
const ex = JSON.parse(fs.readFileSync(src('express_raw.json')));
const SES = new Set('PUNE SUR KOP MAS MS SBC SMVB YPR HYB LUR BIDR HPT MYS NCJ CBE TEN PDY STR UBL VSKP COA TVC VSG MDU BBSN DD KWP TPJ MRJ DR'.split(' ')),
  NORTH = new Set('ADI BKN JU BME GIMB RJT BVC OKHA PBR VRL BGKT AII HDP BHUJ INDB HSR CHZ SGNR EKNR JP AGTL'.split(' '));
const KONKAN = new Set('PNVL MAO VSG ERS'.split(' ')),
  VIA_KSRA = new Set('APDJ NGP NZM PNBE GKP'.split(' ')),
  PUNE_SIDE = new Set('MRJ TN MYS HDP SC CHZ BNC UBL KK'.split(' ')),
  VIA_VASAI = new Set('NZM JU OKHA UDZ PBR RJT HSR PRTN JP KWP'.split(' '));
// the lines through the Bhor Ghat (ghat.mjs); LNL is where they end here
const TO_PUNE = [
    ['C_DG', 'KJT'],
    [null, 'LNL'],
  ],
  FROM_PUNE = [
    ['C_UG', 'LNL'],
    ['C_UF', 'KJT'],
  ];
let kept = 0,
  skip = [];
for (const [n, v] of Object.entries(ex)) {
  const A = retimed(n, Object.fromEntries(v.map((x) => [x.at, [x.st === '--' ? null : mm(x.st), x.dt === '--' ? null : mm(x.dt)]])));
  const o = v[0].s,
    d = v[0].d;
  const wr = [o, d].some((c) => ['MMCT', 'BDTS', 'DDR', 'BVI'].includes(c));
  const days = [...v[0].dy].reduce((a, c, i) => a | (c === '1' ? 1 << ((i + 6) % 7) : 0), 0);
  const TM = ['CSMT', 'LTT', 'DR', 'MMCT', 'BDTS', 'DDR', 'PNVL'];
  let dir,
    legsX,
    anchors = [];
  const put = (c, k) => {
    if (A[k]) anchors.push([c, A[k][0] ?? A[k][1], A[k][1] ?? A[k][0]]);
  };
  if (wr) {
    const ORG = { MMCT: 'MMCT', BDTS: 'STC', DDR: 'DDR', BVI: 'BVI' };
    dir = ORG[o] ? 1 : -1;
    const city = ORG[o] || ORG[d];
    if (dir > 0) {
      put(city, o);
      if (city !== 'BVI') put('BVI', 'BVI');
      legsX =
        city === 'STC'
          ? [
              ['W_D5', 'STC'],
              ['W_DF', 'BVI'],
              [null, 'VR'],
            ]
          : [
              ['W_DF', city],
              [null, 'VR'],
            ];
    } else {
      if (city !== 'BVI') put('BVI', 'BVI');
      put(city, d);
      legsX = [
        ['W_UF', 'VR'],
        [null, city],
      ];
    }
    if (o === 'DDR' && !A.DDR) anchors.unshift(['DDR', A.BVI[0] - 27, A.BVI[0] - 27]);
    if (d === 'DDR' && !A.DDR) anchors.push(['DDR', A.BVI[1] + 30, A.BVI[1] + 30]);
  } else {
    dir = ['CSMT', 'LTT', 'DR'].includes(o) ? 1 : ['CSMT', 'LTT', 'DR'].includes(d) ? -1 : 0;
    if (!dir && A.KYN && ((KONKAN.has(o) && VIA_KSRA.has(d)) || (KONKAN.has(d) && VIA_KSRA.has(o)))) {
      dir = KONKAN.has(o) ? 1 : -1;
      legsX =
        dir > 0
          ? [
              ['C_D5', 'DIVA'],
              ['C_DS', 'KYN'],
              [null, 'KSRA'],
            ]
          : [
              ['C_US', 'KSRA'],
              ['C_U6', 'DI'],
              [null, 'DIVA'],
            ];
      put('KYN', 'KYN');
    } else if (!dir && A.KYN && ((PUNE_SIDE.has(o) && VIA_VASAI.has(d)) || (PUNE_SIDE.has(d) && VIA_VASAI.has(o)))) {
      dir = PUNE_SIDE.has(o) ? -1 : 1;
      legsX = dir > 0 ? [['C_D5', 'DIVA'], ['C_DF', 'KYN'], ...TO_PUNE] : [...FROM_PUNE, ['C_U6', 'DI'], [null, 'DIVA']];
      for (const c of dir > 0 ? ['KYN', 'KJT'] : ['KJT', 'KYN']) put(c, c);
    } else if (!dir) {
      const se = SES.has(o) || SES.has(d),
        no = NORTH.has(o) || NORTH.has(d);
      if (!A.KYN || !se || !no || (NORTH.has(o) && NORTH.has(d))) {
        skip.push(n);
        continue;
      }
      dir = NORTH.has(o) ? 1 : -1;
      legsX = dir > 0 ? [['C_D5', 'DIVA'], ['C_DF', 'KYN'], ...TO_PUNE] : [...FROM_PUNE, ['C_U6', 'DI'], [null, 'DIVA']];
      for (const c of dir > 0 ? ['KYN', 'KJT'] : ['KJT', 'KYN']) put(c, c);
    } else {
      const t0 = dir > 0 ? o : d,
        far = dir > 0 ? d : o;
      const konkan = !A.KYN && !['PUNE', 'NGP', 'HWH', 'PRYJ', 'SC', 'SLN', 'SHM'].includes(far);
      const start = t0 === 'LTT' ? 'VVH' : t0;
      const se = overLonavala.has(n) || (SES.has(far) && !['HNL', 'NED'].includes(far));
      if (dir > 0) {
        put(start, t0);
        if (t0 === 'CSMT') put('DR', 'DR');
        put('KYN', 'KYN');
        put('KJT', 'KJT');
        legsX = [
          ...(t0 === 'LTT'
            ? [['C_D5', 'VVH']]
            : [
                ['C_DF', start],
                ['C_D5', 'GC'],
              ]),
          ...(konkan ? [] : [[se ? 'C_DF' : 'C_DS', 'KYN']]),
          ...(se && !konkan ? TO_PUNE : [[null, konkan ? 'DIVA' : 'KSRA']]),
        ];
      } else {
        put('KJT', 'KJT');
        put('KYN', 'KYN');
        if (t0 === 'CSMT') put('DR', 'DR');
        put(start, t0);
        legsX = [...(konkan ? [] : se ? FROM_PUNE : [['C_US', 'KSRA']]), ['C_U6', konkan ? 'DIVA' : 'DI'], ...(t0 === 'LTT' ? [] : [['C_UF', 'GC']]), [null, start]];
      }
    }
  }
  if (!anchors.length) {
    skip.push(n);
    continue;
  }
  for (let i = 1; i < anchors.length; i++) for (const q of [1, 2]) if (anchors[i][q] < anchors[0][1] - 5) anchors[i][q] += 1440;
  const ty = v[0].typ,
    nm = v[0].name;
  const r = /VANDE ?BH|VB SL/.test(nm)
    ? 'vande'
    : ty === 'raj' || /DURONTO|RAJDH/.test(nm)
      ? 'rajdhani'
      : /SHATAB|TEJAS|HUMSAF|GARIB|G RATH| AC /.test(nm)
        ? 'shatabdi'
        : /AMRIT/.test(nm)
          ? 'amrit'
          : /QUEEN/.test(nm)
            ? 'queen'
            : 'express';
  trips.push({
    n,
    nm: nm
      .replace(/\bEXP$/, 'Express')
      .toLowerCase()
      .replace(/\b[a-z]/g, (c) => c.toUpperCase()),
    d: days,
    sys: wr ? 'WR' : 'CR',
    dir,
    k: 'X',
    c: r === 'vande' ? 16 : 20,
    r,
    to: d,
    s: anchors.filter((x, i, a) => !i || a[i - 1][0] !== x[0]),
    l: legsX,
  });
  kept++;
}
fs.writeFileSync(src('trips_base.json'), JSON.stringify(trips));
console.log('time repairs', fixed.length, fixed.slice(0, 40).join('; '));
console.log(
  'locals',
  trips.length - kept,
  'bad',
  bad,
  'express',
  kept,
  'skipped',
  skip.length,
  lineCount,
  'cars15',
  trips.filter((t) => t.c === 15).length,
  (fs.statSync(src('trips_base.json')).size / 1e6).toFixed(2),
  'MB',
);
const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
console.log(
  'CSMT<->Khopoli directs:',
  trips
    .filter((t) => t.k === 'L' && [t.s[0][0], t.to].includes('KHPI') && [t.s[0][0], t.to].includes('CSMT'))
    .map((t) => `${t.n} ${t.s[0][0]} ${hm(t.s[0][1])}-${hm(t.s.at(-1)[1])} ${t.f ? 'F' : 'S'} ${t.l.map((x) => x.join('@'))}`)
    .join('\n'),
);
const show = (n) => {
  const t = trips.find((x) => x.n === n);
  if (t) console.log(n, t.nm || '', JSON.stringify(t.s), JSON.stringify(t.l));
};
['12123', '12124', '12951', '11007', '12925', '22229', '12137'].forEach(show);
const by = {};
for (const t of trips) if (t.d & 1) by[t.sys + t.k] = (by[t.sys + t.k] || 0) + 1;
console.log('Monday', by);
const lateX = trips
  .filter((t) => t.k === 'L')
  .slice(300, 800)
  .filter((_, i) => i % 90 === 0);
for (const t of lateX) console.log(t.n, t.s.map((x) => x[0]).join(' '), JSON.stringify(t.l));
