// Lays out every yard and siding within 150 m of the running lines and writes public/data/yards.json.
// Tracks: OpenStreetMap (ODbL), and for Ambernath and Badlapur, where the map has none, the satellite picture.
// File: {yards: [{code, name, source, at: [x, y], tracks: [{id, kind, holds, source, from, to, clear: [first, last point], stand: [m, m] | null, cars, p: [x, y, z, ...]}]}]}
// Run it again after yard_roads.mjs and assign_platforms.mjs, which decide what points there are: only the trains left standing change by that.
// Points are in decimetres. `from` and `to` say how a track ends: join (points into another track), buffer, or cut (goes on out of reach).
import fs from 'node:fs';
import { ROOT } from './lib.mjs';
import { railway, platformDistance } from './world/railway.mjs';
import { readRails, chains } from './yards/chains.mjs';
import { fit, heights, nearest, fromPicture, onTheGround, STEP, ROOM } from './yards/fit.mjs';
import { SEEN } from './yards/satellite.mjs';
import { holdsOf, standing, NAMES } from './yards/stock.mjs';

const world = railway({ roads: false });
const { net, platforms } = world;
const index = onTheGround(world.index);
const busy = onTheGround(railway().index); // with the points of the sidings that trains use (net.json): nothing is left standing on those
const site = { index, platform: platformDistance(platforms) };
const ways = readRails().filter((w) => !w.bridge);
const mapped = chains(ways).flatMap((c) => fit(site, c).map((t) => ({ ...t, kind: c.kind, name: c.name, source: 'map', id: String(c.ids[0]) })));
const seen = Object.entries(SEEN).flatMap(([code, s]) =>
  s.tracks.map((t) => {
    const line = net.lines[t.beside];
    const P = fromPicture(line, line.project(...s.zero[t.beside]).s, t.P);
    const ends = t.stop ? ['join', 'buffer'] : ['join', 'join'];
    const D = P.map((q) => nearest(index, q[0], q[1], 12)?.d ?? 12);
    const a = D.findIndex((d) => d >= ROOM - 0.1);
    const b = D.length - 1 - [...D].reverse().findIndex((d) => d >= ROOM - 0.1);
    return {
      P,
      from: ends[0],
      to: ends[1],
      a,
      b,
      kind: 'yard',
      name: s.name,
      source: 'satellite',
      id: `${code}-${t.id}`,
      code,
      holds: t.holds,
      at: t.stand?.map((u) => u - t.P[0][0]),
    };
  }),
);
/** a mapped track that runs where a measured one already lies, or on top of another, would only flicker */
function twice(t, others) {
  const body = t.P.slice(t.a, t.b + 1);
  const on = body.filter(([x, y]) => others.some((o) => o !== t && o.box(x, y) && o.P.some((q) => Math.hypot(q[0] - x, q[1] - y) < STEP / 2 + 1 && beside(o, x, y) < 2)));
  return on.length > body.length * 0.6;
}
function beside(o, x, y) {
  let best = 99;
  for (let i = 1; i < o.P.length; i++) {
    const [a, b] = [o.P[i - 1], o.P[i]];
    const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
    const f = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1)));
    best = Math.min(best, Math.hypot(a[0] + ux * f - x, a[1] + uy * f - y));
  }
  return best;
}
const boxed = (t) => {
  const [X, Y] = [t.P.map((q) => q[0]), t.P.map((q) => q[1])];
  const [x0, x1, y0, y1] = [Math.min(...X) - 6, Math.max(...X) + 6, Math.min(...Y) - 6, Math.max(...Y) + 6];
  return { ...t, box: (x, y) => x > x0 && x < x1 && y > y0 && y < y1 };
};
const all = [...seen, ...mapped].map(boxed);
const kept = [];
for (const t of all) if (!twice(t, kept)) kept.push(t);

/** an end that touches another siding is a set of points, not a buffer stop */
function endOf(t, last) {
  const why = last ? t.to : t.from;
  if (why !== 'end') return why;
  const [x, y] = t.P.at(last ? -1 : 0);
  return kept.some((o) => o !== t && o.box(x, y) && beside(o, x, y) < 2.5) ? 'join' : 'buffer';
}
const yards = new Map();
let metres = 0;
for (const t of kept) {
  const Z = heights(index, t);
  if (!Z) continue;
  const [mx, my] = t.P[t.P.length >> 1];
  const code =
    t.code || Object.entries(net.stations).reduce((b, [c, s]) => (Math.hypot(s.x - mx, s.y - my) < b[1] ? [c, Math.hypot(s.x - mx, s.y - my)] : b), ['', 1e9])[0];
  const track = { ...t, code, from: endOf(t, false), to: endOf(t, true) };
  const holds = holdsOf(net, track);
  const stand = standing(
    track,
    holds,
    kept.filter((o) => o !== t),
    busy,
  );
  metres += (t.P.length - 1) * STEP;
  const key = `${code} ${t.source}`;
  if (!yards.has(key))
    yards.set(key, { code, name: t.source === 'satellite' ? t.name : NAMES[code] || `${net.stations[code].n} sidings`, source: t.source, at: [], tracks: [] });
  yards.get(key).tracks.push({
    id: t.id,
    kind: t.kind,
    holds,
    from: track.from,
    to: track.to,
    clear: [t.a, t.b],
    stand: stand?.span ?? null,
    cars: stand?.cars ?? 0,
    p: t.P.flatMap((q, i) => [Math.round(q[0] * 10), Math.round(q[1] * 10), Math.round(Z[i] * 10)]),
  });
}
const list = [...yards.values()].map((y) => {
  const [n, x, v] = y.tracks.reduce((s, t) => [s[0] + 1, s[1] + t.p[0] / 10, s[2] + t.p[1] / 10], [0, 0, 0]);
  return { ...y, at: [Math.round(x / n), Math.round(v / n)] };
});
fs.writeFileSync(`${ROOT}/public/data/yards.json`, JSON.stringify({ step: STEP, yards: list }));
const rakes = list.flatMap((y) => y.tracks.filter((t) => t.stand));
process.stdout.write(
  `${list.length} yards, ${kept.length} tracks, ${(metres / 1000).toFixed(1)} km, ${rakes.length} trains standing (${rakes.filter((t) => t.holds === 'emu').length} locals), ${(fs.statSync(`${ROOT}/public/data/yards.json`).size / 1e6).toFixed(2)} MB\n`,
);
for (const y of list)
  process.stdout.write(
    `${y.code} ${y.source} ${y.tracks.length} tracks, standing ${y.tracks
      .filter((t) => t.stand)
      .map((t) => `${t.holds}${t.cars}`)
      .join(' ')}\n`,
  );
