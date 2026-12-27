// The Harbour and Trans-Harbour lines as running lines of the game: height, bridges, room between the tracks, stations.
// Reads data-src/harbour_lines.json (tools/harbour/trace.mjs) and net_level.json; writes data-src/net_harbour.json, which read_level.mjs adds
// to the network of the Central and Western lines. Those are not changed.   Usage: node tools/harbour/build.mjs
import fs from 'node:fs';
import { st } from '../graph.mjs';
import { src } from '../lib.mjs';
import { Network, Line } from '../../src/sim/network.js';
import { course, blur, thin, STEP } from './shape.mjs';
import { LINES, ORDER, RISES, FIRST_POINTS, NAMES } from './routes.mjs';
import { keepApart } from './spacing.mjs';
import { FURTHER } from './stations.mjs';
import { SHORT, trim } from '../short_bridges.mjs';

const [CLOSE, FAR] = [70, 110]; // metres: tracks nearer than this share a height, beyond the second they do not
const SMOOTH = 9; // points of 10 m over which a change of slope is spread
const POINTS = 4.4; // metres between the centres where a branch leaves its line: from here on a turnout does the rest
const BESIDE = 9; // metres within which a neighbour's bridge is this track's bridge as well
const OUTSIDE = -230; // where the stopping place of a station is noted that lies before the beginning of a line
const SPAN = 2; // points: the least a bridge covers
const TERMINUS = { CSMT: 175, PNVL: 150, VSH: 150 }; // metres from the buffers to the middle of a train
const round = Math.round;

const level = new Network(JSON.parse(fs.readFileSync(src('net_level.json'))));
const traced = JSON.parse(fs.readFileSync(src('harbour_lines.json')));
const say = (text) => process.stdout.write(`${text}\n`);

/** the height of tracks laid before beside a place, and how much it counts */
function besideOld(lines, x, y) {
  let best = [Infinity, 0];
  for (const l of lines) {
    const q = l.project(x, y);
    if (q.d < best[0]) best = [q.d, l.at(q.s, {}).z];
  }
  return [best[1], Math.max(0, Math.min(1, (FAR - best[0]) / (FAR - CLOSE)))];
}
const riseAt = (table, km) => {
  if (!table || km <= table[0][0]) return 0;
  const i = table.findIndex((q) => q[0] > km);
  if (i < 0) return table.at(-1)[1];
  const [[a, u], [b, v]] = [table[i - 1], table[i]];
  return u + ((v - u) * (km - a)) / (b - a);
};
/** height of the rails: that of the tracks beside where there are any, else the ground, and the rise of banks and flyovers on top */
function heights(id, P, done) {
  const old = Object.values(level.lines).filter((l) => !l.loop);
  const mains = id[3] === 'T' || id[3] === 'V' ? done.filter((l) => l.id[3] === 'M' || l.id[3] === id[3] || l.id[3] === 'T') : [];
  const base = P.map((p) => {
    const [z, w] = besideOld(old, p.x, p.y);
    return p.z * (1 - w) + z * w;
  });
  const raised = base.map((z, i) => z + riseAt(RISES[id], i / 100));
  const joined = raised.map((z, i) => {
    if (!mains.length) return z;
    const [h, w] = besideOld(mains, P[i].x, P[i].y);
    return z * (1 - w) + h * w;
  });
  return blur(joined, SMOOTH);
}
/** cuts a branch where it is a turnout away from the line it leaves or runs into */
function cut(P, [root, where], lines) {
  const line = lines[root];
  const gap = (p) => {
    const q = line.at(line.project(p.x, p.y).s, {});
    return Math.hypot(q.x - p.x, q.y - p.y);
  };
  if (where === 'first') return P.slice(P.findIndex((p, i) => gap(p) >= POINTS && gap(P[Math.min(P.length - 1, i + 6)]) > POINTS));
  const last = P.findLastIndex((p, i) => gap(p) >= POINTS && gap(P[Math.max(0, i - 6)]) > POINTS);
  return P.slice(0, last + 1);
}
/** the far end of a line up to where its rails become those of another one */
const beforeShared = (P, line) => P.slice(0, P.slice(0, -5).findLastIndex((p) => line.project(p.x, p.y).d >= POINTS) + 1);
/** the points of a finished line, in the direction its trains run */
function pack(P, dir) {
  const Q = dir > 0 ? P : [...P].reverse();
  return {
    sys: 'HB',
    dir,
    n: Q.length,
    pts: Q.flatMap((p) => [round(p.x * 100), round(p.y * 100), round(p.z * 100)]),
    fl: Q.map((p) => (p.kind === 1 ? 1 : 0)).join(''),
    st: {},
  };
}
function lay() {
  const [data, lines] = [{}, {}];
  for (const [id, how] of Object.entries(LINES)) {
    let P = course(traced[id]);
    const z = heights(id, P, Object.values(lines));
    P = P.map((p, i) => ({ ...p, z: z[i] }));
    if (FIRST_POINTS[id]) P = P.slice(FIRST_POINTS[id] / 10);
    else if (how.root) P = cut(P, how.root, lines);
    if (how.tail) P = beforeShared(P, lines[how.tail]);
    data[id] = pack(widen(thin(P)), how.dir);
    lines[id] = new Line(id, data[id]);
    if (how.root && !FIRST_POINTS[id]) data[id][(how.root[1] === 'first') === how.dir > 0 ? 'from' : 'into'] = how.root[0];
  }
  return data;
}
/** a bridge shorter than the distance between two points still shows */
function widen(P) {
  return P.map((p, i) => ({ ...p, kind: p.kind === 1 || (P[i + 1]?.kind === 1 && P[i + SPAN]?.kind !== 1) ? 1 : 0 }));
}
/** what bridges one track bridges its neighbour, whether the map says so or not */
function shareBridges(data) {
  const lines = Object.entries(data).map(([id, d]) => new Line(id, d));
  const old = Object.values(level.lines).filter((l) => !l.loop);
  for (const l of old.filter((q) => q.sys === 'WR'))
    for (const [code, [off, ...how]] of Object.entries(SHORT)) if (l.st[code] !== undefined) l.fl = trim(l.fl, l.dir, l.st[code] + l.dir * off, ...how);
  const all = [...lines, ...old];
  for (const l of lines)
    data[l.id].fl = Array.from({ length: l.n }, (_, i) => {
      if (l.fl[i] === '1') return '1';
      const p = l.at(i * STEP, {});
      const near = all.some((m) => {
        if (m === l) return false;
        const q = m.project(p.x, p.y);
        return q.d < BESIDE && m.flag(q.s) === 1 && Math.abs(m.at(q.s, {}).z - p.z) < 1.5;
      });
      return near ? '1' : '0';
    }).join('');
}
const codesOf = (id) => ORDER[{ M: 'MAIN', A: 'WEST', T: 'THANE', V: 'VASHI' }[id[3]]];
function placeStations(data) {
  for (const [id, d] of Object.entries(data)) {
    const l = new Line(id, d);
    for (const code of codesOf(id)) {
      const [x, y] = st[code].p;
      const q = l.project(x, y);
      if (q.d < 130 && q.s > 60 && q.s < l.len - 60) d.st[code] = q.s + (FURTHER[code] || 0) * d.dir;
    }
    const ends = { M: ['CSMT', 'PNVL'], V: [null, LINES[id].tail ? null : 'VSH'] }[id[3]] || [];
    ends.forEach((code, far) => code && (d.st[code] = !!far === d.dir > 0 ? l.len - TERMINUS[code] : TERMINUS[code]));
    d.st = Object.fromEntries(Object.entries(d.st).map(([c, s]) => [c, round(s * 10) / 10]));
    d.pf = Object.keys(d.st);
    if (LINES[id].tail) d.st.VSH = OUTSIDE; // it begins short of the platform, whose track is another line's
    say(`${id} ${(l.len / 1000).toFixed(2)} km, ${d.pf.length} stations, bridges ${[...d.fl.matchAll(/1+/g)].map((m) => m[0].length * STEP).join(' ')}`);
  }
}
const data = lay();
keepApart(data, level, say);
shareBridges(data);
placeStations(data);
const stations = Object.fromEntries(Object.entries(NAMES).map(([code, [n, hi, mr]]) => [code, { n, hi, mr, x: round(st[code].p[0]), y: round(st[code].p[1]) }]));
const order = [...new Set(Object.values(ORDER).flat())];
const routes = {
  HB_PNVL: { name: 'CSMT – Panvel', codes: ORDER.MAIN },
  HB_GMN: { name: 'CSMT – Goregaon', codes: [...ORDER.MAIN.slice(0, 7), ...ORDER.WEST] },
  TH_PNVL: { name: 'Thane – Panvel', codes: ORDER.THANE },
  TH_VSH: { name: 'Thane – Vashi', codes: ORDER.VASHI },
};
fs.writeFileSync(src('net_harbour.json'), JSON.stringify({ stations, lines: data, order, routes }));
