// Bakes public/metro/net.json: every metro line as one centre line with heights, stations, turnbacks and depots.
import fs from 'node:fs';
import { CORRIDORS, STEP, tailOf, GAP } from './config.mjs';
import { raw, out, proj, unproj, nearest, resample, smooth, faithful, lengthOf } from './geo.mjs';
import { ground as groundAt } from './ground.mjs';
import { readStations } from './stations.mjs';
import { Graph } from './graph.mjs';
import { followed, untangled, unspurred, eased, centred, extended, roadGraph } from './align.mjs';
import { heights, raiseOver, crossings } from './profile.mjs';

const json = (f) => JSON.parse(fs.readFileSync(f));
const shape = (w) => w.geometry.map((g) => proj(g.lat, g.lon));
const ways = json(raw('osm_ways.json')).elements.map((w) => ({ ...w, line: shape(w) }));
const roadsFile = process.argv[2] || raw('mainroads.json');
let roads = null;
const BEND = 80; // metres: the sharpest bend a metro car takes on its own track
const TIGHT = 125; // metres: no bend of a line laid along the roads is tighter
function centre(id, stops) {
  const c = CORRIDORS[id];
  if (!c.way) {
    roads ??= roadGraph(json(roadsFile).elements.map((w) => ({ kind: w.tags.highway, line: shape(w) })));
    return untangled(followed(stops, roads, 500));
  }
  const mine = ways.filter((w) => !w.tags.service && (c.way.test(w.tags.name || '') || (!w.tags.name && w.tags.railway === 'subway')));
  const g = new Graph();
  mine.forEach((w) => g.add(w.line));
  return centred(
    untangled(followed(stops, g, 450)),
    mine.map((w) => w.line),
  );
}
function build(id, stations, built) {
  const c = CORRIDORS[id];
  const laid = resample(centre(id, stations), 10);
  // where the route was found along the roads it may go to a stop and back, and turn as sharply as a car
  const rounded = c.way ? eased(resample(faithful(laid, 4, 2), 10), BEND) : eased(resample(smooth(resample(unspurred(laid), 10), 9, 3), 10), TIGHT);
  const line = resample(extended(rounded, tailOf(id)), STEP);
  const step = lengthOf(line) / (line.length - 1);
  const half = (c.cars * c.carL) / 2 + 8;
  const stops = stations.map((s) => ({ ...s, s: nearest(line, s.at).s }));
  const ground = line.map((p) => groundAt(...p));
  const o = { level: c.level, deep: c.deep, step, half, raise: new Float64Array(line.length) };
  let z = heights(ground, stops, o);
  o.raise = raiseOver(line, z, built, ground);
  if (o.raise.some((v) => v > 0)) z = heights(ground, stops, o);
  return { id, line, z, ground, step, half, stops, c };
}
/** first value, then differences, in centimetres */
const packed = (a) => a.map((v, i) => Math.round(v * 100) - (i ? Math.round(a[i - 1] * 100) : 0));
function depots() {
  const yard = ways.filter(
    (w) => /^(yard|siding|spur)$/.test(w.tags.service || '') && w.tags.railway === 'subway' && lengthOf(w.line) > 60 && !/Navi/.test(w.tags.name || ''),
  );
  return yard.map((w) => resample(w.line, 25).map((p) => p.map((v) => Math.round(v * 10))));
}
/** report viaducts that still foul one another */
function fouls(list) {
  const res = [];
  list.forEach((a, k) => {
    for (const b of list.slice(0, k))
      for (const [i, j] of crossings(a.line, b.line)) {
        const d = Math.abs(a.z[i] - b.z[j]);
        if (d < 6.5) res.push(`${a.id} over ${b.id} at ${unproj(...a.line[i]).map((v) => v.toFixed(4))}: ${d.toFixed(1)} m`);
      }
  });
  return res;
}
const built = [];
for (const [id, stations] of readStations()) built.push(build(id, stations, built));
const net = {
  step: STEP,
  gap: GAP,
  lines: Object.fromEntries(
    built.map((b) => [
      b.id,
      {
        name: b.c.name,
        colour: b.c.colour,
        cars: b.c.cars,
        carL: b.c.carL,
        top: b.c.top,
        estimate: !b.c.way,
        step: +b.step.toFixed(4),
        x: packed(b.line.map((p) => p[0])),
        y: packed(b.line.map((p) => p[1])),
        z: packed(b.z),
        g: packed(b.ground),
        stops: b.stops.map((s) => ({ c: s.code, en: s.en, mr: s.mr, hi: s.hi, s: +s.s.toFixed(1), l: s.line, k: s.kind })),
      },
    ]),
  ),
  depots: depots(),
};
fs.mkdirSync(out(''), { recursive: true });
fs.writeFileSync(out('net.json'), JSON.stringify(net));
for (const b of built) {
  const rel = b.z.map((v, i) => v - b.ground[i]);
  const steep = Math.max(...b.z.map((v, i) => (i ? Math.abs(v - b.z[i - 1]) / b.step : 0)));
  process.stdout.write(
    `${b.id}: ${((b.line.length * b.step) / 1000).toFixed(1)} km, ${b.stops.length} stations, rail ${Math.min(...rel).toFixed(0)} to ${Math.max(...rel).toFixed(0)} m, steepest ${(steep * 100).toFixed(1)}%\n`,
  );
}
process.stdout.write(`${fouls(built).join('\n')}\n`);
