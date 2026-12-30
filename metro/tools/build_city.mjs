// Bakes the city under and beside the metro into 1 km tiles (public/metro/world), the main roads for traffic (roads.json) the columns of the viaducts (piers.json)
// and the places of the stairs and entrances of the stations (ways.json).
// Usage: node tools/build_city.mjs <folder with the raw answers of fetch_city.mjs>
import fs from 'node:fs';
import zlib from 'node:zlib';
import { out, proj, ROOT } from './geo.mjs';
import { ground as dem } from './ground.mjs';
import { wanted, lines, net, TILE, REACH } from './tiles.mjs';
import { land, GRID } from './city/land.mjs';
import { Raster } from './city/raster.mjs';
import { Hash } from './city/hash.mjs';
import { sorted, area, middle, heightOf, roofOf } from './city/read.mjs';
import { readRoad, chains, lift, junctions, runs } from './city/roads.mjs';
import { hallsOf, roofOf as underHalls } from './city/halls.mjs';
import { meet } from './city/meet.mjs';
import { piers } from './city/piers.mjs';
import { Axis, makeRoom } from './city/median.mjs';
import { RoadMap } from './city/roadmap.mjs';
import { placeWays } from './city/ways.mjs';
import { interchanges } from '../src/sim/line.js';
import { yards } from './city/yards.mjs';
import { fill, hash } from './city/filler.mjs';
import { trees, avenue } from './city/trees.mjs';
import { Finder, kept, packer } from './city/towers.mjs';
import { waters } from './city/water.mjs';

const dir = process.argv[2];
if (!dir) throw new Error('Name the folder with the raw answers');
const KEPT = 7.6; // metres beside the middle of a viaduct kept free of houses
const STATION = 17; // and beside a station
const FAR = 4600; // metres from a line up to which towers are seen on the skyline
const [BUILT, TRACK] = [3, 4]; // what a square is taken by
const MAIN = 2; // rank from which a road is a main road
const log = (t) => process.stdout.write(`${(process.cpuUsage().user / 1e6).toFixed(0)} s  ${t}\n`);

const names = wanted();
const have = new Set(names);
const tileOf = (x, y) => `${Math.floor(x / TILE)}_${Math.floor(y / TILE)}`;
const osm = sorted(dir);
log(`map read: ${osm.roads.length} roads, ${osm.houses.length} houses`);

/* the metro itself: where it is, how high, where nothing may be built */
const track = new Hash(120);
const shown = new Hash(300);
for (const l of lines) {
  const o = {};
  for (let s = 0; s <= l.length; s += 10) {
    const p = l.at(s, 1, 0, o);
    const stop = l.stops.some((q) => Math.abs(q.s - s) < l.platform + 14);
    if (p.kind !== 'bore')
      track.add(p.x, p.y, { x: p.x, y: p.y, z: p.z, ramp: p.kind === 'ramp', wide: p.gap / 2 + 2.6, r: p.kind === 'ramp' ? 9 : stop ? STATION : KEPT });
    if (p.kind !== 'bore' || l.stops.some((q) => Math.abs(q.s - s) < 260)) shown.add(p.x, p.y, { x: p.x, y: p.y });
  }
}
const away = (x, y) => shown.nearest(x, y, 620)?.d ?? 999;
const wide = new Hash(1500);
shown.cells.forEach((list) => wide.add(list[0].x, list[0].y, list[0]));
const taken = new Raster();
const carriage = new Raster();
const built = new Raster(); // coarse: is anything built or driven here

/* roads */
const read = osm.roads.map((r) => readRoad(r.tags, r.line)).filter((r) => r.w);
const list = chains(read.filter((r) => r.rank && r.line.length > 1));
for (const r of read) for (const p of r.line) built.disc(p[0] / 10, p[1] / 10, 4);
for (const h of osm.houses) built.disc(h.P[0][0] / 10, h.P[0][1] / 10, 4);
const { tiles: heights, at: ground } = land(names, dem, (x, y) => built.get(x / 10, y / 10) > 0);
const wetR = new Raster();
for (const P of osm.pools) wetR.poly(P);
for (const r of osm.rivers) wetR.path(r.P, r.w / 2);
const wet = (x, y) => wetR.get(x, y) > 0;
/** the rail under a road that lies across a ramp, where a tunnel comes to the surface */
const trench = (x, y, w) => {
  const b = track.nearest(x, y, 24);
  const h = b && b.v.z - ground(x, y);
  return b && b.d < b.v.wide + w / 2 + 3 && h > -5.8 && h < 2 ? b.v.z : null;
};
lift(list, { ground, wet, trench, hall: underHalls(lines, ground), metro: (x, y) => track.nearest(x, y, 14)?.v.z ?? 1e3 });
const joints = meet(list);
const spots = junctions(list);
log(`${list.length} chains of main roads, ${spots.length} junctions, ${joints} of them where roads cross without a joint in the map`);
const small = read.filter((r) => !r.rank);
// one width for each stretch, as it is drawn and driven on
for (const c of list) for (const [a, b] of runs(c, (x, y) => away(x, y) < REACH + 130)) c.w.fill(c.w.slice(a, b + 1).reduce((s, v) => s + v, 0) / (b + 1 - a), a, b + 1); // prettier-ignore
const under = list.map((c) => c.P.map((p) => ground(...p)));
makeRoom(list, small.map((r) => r.line), new Axis(lines)); // prettier-ignore
list.forEach((c, k) => c.P.forEach((p, i) => (c.z[i] += ground(...p) - under[k][i])));
const homes = new Raster();
for (const h of osm.houses) if (away(...h.P[0]) < REACH) homes.poly(h.P);
for (const c of list) {
  c.P.forEach((p, i) => {
    const q = c.P[i + 1];
    if (!q) return;
    carriage.path([p, q], c.w[i] / 2 - 0.3);
  });
}
const roadAt = new Hash(60);
const lanes = new Raster();
for (const r of small) lanes.path(r.line, r.w / 2);
for (const r of [...small.map((q) => ({ P: q.line, w: () => q.w, lanes: 0 })), ...list.map((c) => ({ P: c.P, w: (i) => c.w[i] }))])
  r.P.forEach((p, i) => {
    const q = r.P[i + 1];
    if (!q) return;
    taken.path([p, q], r.w(i) / 2 + 2.4);
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 18));
    for (let k = 0; k < n; k++) {
      const [x, y] = [0, 1].map((a) => p[a] + ((q[a] - p[a]) * (k + 0.5)) / n);
      roadAt.add(x, y, { x, y, an: Math.atan2(q[1] - p[1], q[0] - p[0]) });
    }
  });
const near = (x, y) => {
  const b = roadAt.nearest(x, y, 60);
  return b && { d: b.d, an: b.v.an };
};
const maps = { map: new RoadMap(list), streets: new RoadMap(small.map((r) => ({ P: r.line, w: r.w }))), house: (x, y) => homes.get(x, y) > 0 };
const legs = Object.fromEntries(lines.map((l) => [l.id, piers(l, { ...maps, halls: hallsOf(l, ground) })]));
const depots = yards(
  net.depots.map((d) => d.map((p) => p.map((v) => v / 10))),
  ground,
  (x, y) => {
    const b = track.nearest(x, y, 12);
    return b && { d: b.d, z: b.v.z };
  },
);
fs.writeFileSync(out('depots.json'), JSON.stringify(depots.map((d) => d.map((p) => p.map((v) => Math.round(v * 10))))));
log('columns and depots placed');

/* what may not be built on */
for (const l of lines) {
  const o = {};
  for (let s = 0; s <= l.length; s += 4) {
    const p = l.at(s, 1, 0, o);
    if (p.kind !== 'bore') taken.disc(p.x, p.y, l.stops.some((q) => Math.abs(q.s - s) < l.platform + 14) ? STATION : p.kind === 'ramp' ? 10 : KEPT, TRACK);
  }
}
for (const d of net.depots) taken.path(d.map((p) => p.map((v) => v / 10)), 4.5); // prettier-ignore
const rails = [];
for (const e of JSON.parse(zlib.gunzipSync(fs.readFileSync(`${ROOT}/data-src/rail_overpass.json.gz`))).elements) {
  if (e.type !== 'way' || !e.geometry || !/^(rail|narrow_gauge)$/.test(e.tags?.railway || '') || e.tags.tunnel === 'yes') continue;
  const P = e.geometry.map((g) => proj(g.lat, g.lon));
  rails.push({ P, up: e.tags.bridge === 'yes' });
  taken.path(P, 5);
}
for (const P of osm.pools) taken.poly(P);
for (const r of osm.rivers) taken.path(r.P, r.w / 2 + 4);
for (const P of osm.marsh) taken.poly(P);
/* stairs and entrances: the houses give way to them and to the columns */
const used = new Raster();
const railbed = new Raster();
for (const r of rails) railbed.path(r.P, 4);
const { ways, lost: homeless } = placeWays(lines, {
  ...maps,
  ...{ groups: interchanges(Object.fromEntries(lines.map((l) => [l.id, l]))), piers: legs, ground, wet: (x, y) => wet(x, y) || railbed.get(x, y) > 0 },
  keep: ({ x, y, yaw, w, d }) => [used, taken].forEach((r) => r.fill(x, y, w + 2, d + 2, Math.cos(yaw), Math.sin(yaw))),
});
for (const l of lines)
  for (let i = 0; i < legs[l.id].length; i += 3) {
    const p = l.at(legs[l.id][i] / 10, 1, 0);
    for (const off of [legs[l.id][i + 1] / 10, legs[l.id][i + 2] / 10]) if (off) [used, taken].forEach((r) => r.disc(p.x - p.ty * off, p.y + p.tx * off, 2.4, TRACK));
  }
log(`stairs and entrances placed; no room for ${homeless.length}: ${homeless.join(', ')}`);
const greenR = new Raster();
for (const g of osm.greens) {
  greenR.poly(g.P);
  if (g.kind !== 'farmland' && g.kind !== 'scrub') taken.poly(g.P);
}
/* houses */
const tiles = new Map(names.map((k) => [k, { h: heights.get(k), b: [], f: [], w: [], g: [], r: [], m: [], s: [], t: [] }]));
const urban = new Hash(200);
let [placed, dropped] = [0, 0];
const tall = kept();
const finder = new Finder({ complexes: tall.complexes.map(([name, P]) => ({ name, P: P.map((p) => proj(...p)) })) });
const skyline = packer();
const lost = [];
const smaller = (P, k) => {
  const [x, y] = middle(P);
  return P.map((p) => [x + (p[0] - x) * k, y + (p[1] - y) * k]);
};
/** a tower or landmark: kept whole if it can be, else drawn a little smaller, so that it clears the road or the viaduct */
function raise(P, k, r, name) {
  const fit = [1, 0.93, 0.86, 0.78, 0.68].map((q) => (q === 1 ? P : smaller(P, q))).find((Q) => !blocked(Q));
  if (!fit) return lost.push(name || k.s);
  if (area(fit) < 0) fit.reverse();
  taken.poly(fit, BUILT);
  const line = wide.nearest(...middle(fit), FAR)?.v;
  const near = shown.nearest(...middle(fit), 1500)?.v || line;
  let [face, best] = [0, -1];
  fit.forEach((p, i) => {
    const q = fit[(i + 1) % fit.length];
    const v = (q[1] - p[1]) * (near.x - (p[0] + q[0]) / 2) - (q[0] - p[0]) * (near.y - (p[1] + q[1]) / 2);
    const gain = v / Math.hypot(near.x - p[0], near.y - p[1], 1);
    if (gain > best) [face, best] = [i, gain];
  });
  skyline.add({ P: fit, z: Math.min(...fit.map((p) => groundAt(...p))) - 0.5, k, r, face });
}
const groundAt = (x, y) => (have.has(tileOf(x, y)) ? ground(x, y) : Math.max(1.7, dem(x, y)));
const known = new Set(osm.houses.map((h) => h.id));
for (const { name, P, k } of Finder.drawn()) raise(P, k, 0.5, name);
for (const { name, P } of finder.christen(osm.houses)) {
  const own = name.toLowerCase();
  if (!wide.nearest(...middle(P), REACH + 300) || osm.houses.some((h) => (h.tags.name || '').toLowerCase().includes(own))) continue;
  raise(P, finder.look({ building: 'yes', name }, P, P.length), 0.5, name);
}
for (const [id, tags, G] of tall.houses) {
  if (known.has(id)) continue;
  const P = G.map((p) => proj(...p)).slice(0, -1);
  if (P.length < 3 || !wide.nearest(...middle(P), FAR)) continue;
  const k = finder.look(tags, P, id);
  if (k && (k.h > 40 || away(...middle(P)) < REACH)) raise(P, k, hash(id, 7), tags.name);
}
for (const { tags, P, id } of osm.houses) {
  const A = Math.abs(area(P));
  const [cx, cy] = middle(P);
  const t = tiles.get(tileOf(cx, cy));
  if (P.length < 3 || A < 12) continue;
  const mark = wide.nearest(cx, cy, FAR) && finder.look(tags, P, id);
  if (mark && (mark.h > 40 || away(cx, cy) < REACH + 160)) {
    raise(P, mark, hash(id, 7), tags.name);
    urban.add(cx, cy, 1);
    continue;
  }
  if (!t || away(cx, cy) > REACH + 160) continue;
  if (blocked(P)) {
    dropped++;
    continue;
  }
  if (area(P) < 0) P.reverse();
  taken.poly(P, BUILT);
  const r = hash(id, 7);
  const h = heightOf(tags, A, r);
  t.b.push({ P, h, r, roof: roofOf(tags), k: A < 60 || h < 5 ? 1 : h > 45 ? 3 : /industrial|warehouse|shed/.test(tags.building) ? 2 : 0 });
  urban.add(cx, cy, 1);
  placed++;
}
/* the grounds of housing estates: gardens between the towers, nothing else is built there */
for (const P of finder.estates) {
  if (away(...middle(P)) > 600) continue;
  greenR.poly(P);
  taken.under(P);
  osm.greens.push({ kind: 'estate', P });
}
const solid = (x, y) => taken.get(x, y) > 1 || carriage.get(x, y) > 0 || lanes.get(x, y) > 0;
const free = (x, y) => !solid(x, y);
function blocked(P) {
  return P.some((p, i) => {
    const q = P[(i + 1) % P.length];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5));
    for (let k = 0; k < n; k++) {
      const [x, y] = [0, 1].map((a) => p[a] + ((q[a] - p[a]) * k) / n);
      const b = track.nearest(x, y, 20);
      if ((b && b.d < b.v.r) || carriage.get(x, y) || used.get(x, y)) return true;
    }
    return false;
  });
}
log(
  `${placed} houses of the map placed, ${dropped} stood in the way; ${skyline.all.rows.length} towers and landmarks, no room for ${lost.length}: ${lost.slice(0, 60).join(', ')}`,
);
log(`known by name: ${[...new Set(finder.found)].join(', ')}`);
const densities = new Map();
const density = (x, y) => {
  const k = `${Math.floor(x / 60)},${Math.floor(y / 60)}`;
  if (!densities.has(k)) {
    let [n, m] = [0, 0];
    urban.near(x, y, 180, () => n++);
    roadAt.near(x, y, 180, () => m++);
    densities.set(k, Math.min(1, n / 26 + m / 70));
  }
  return densities.get(k);
};
let filled = 0;
for (const [k, t] of tiles) {
  t.f = fill(k.split('_').map(Number), { taken, near, urban: density, away, ground });
  filled += t.f.length;
}
log(`${filled} houses filled in`);

/* roads, water, greens, rails and trees into the tiles */
for (const c of list)
  for (const [a, b] of runs(c, (x, y) => away(x, y) < REACH + 130))
    for (let i = a; i < b; i += 40) {
      const e = Math.min(b, i + 40);
      const mid = c.P[(i + e) >> 1];
      const t = tiles.get(tileOf(...mid)) || tiles.get(tileOf(...c.P[i]));
      const w = c.w.slice(i, e + 1).reduce((s, v) => s + v, 0) / (e + 1 - i);
      t?.m.push({ w, one: c.one, rank: c.rank, P: c.P.slice(i, e + 1).map((p, j) => [...p, c.z[i + j]]) });
    }
for (const r of small) {
  let run = [];
  const flush = () => {
    if (run.length > 1) tiles.get(tileOf(...run[0]))?.r.push({ w: r.w, up: r.layer, P: run });
    run = [];
  };
  for (const p of r.line) {
    if (!have.has(tileOf(...p)) || away(...p) > REACH + 60) flush();
    else run.push(p);
    if (run.length > 30) {
      flush();
      run = [p];
    }
  }
  flush();
}
const water = waters(osm.rivers, osm.pools, { size: TILE, height: (x, y) => ground(x, y), wet });
for (const [k, t] of tiles) {
  t.w = water.into(...k.split('_').map(Number));
  t.t = trees(k.split('_').map(Number), { taken, ground, away, green: (x, y) => greenR.get(x, y) > 0, solid, wet, density, marsh: null });
}
for (const r of read) for (const p of avenue(r.line, r.w, { free, wet, ground, density })) if (away(p[0], p[1]) < 400) tiles.get(tileOf(p[0], p[1]))?.t.push(p);
for (const g of osm.greens) {
  const t = tiles.get(tileOf(...middle(g.P))) || tiles.get(tileOf(...g.P[0]));
  t?.g.push(g.P);
}
for (const r of rails) {
  let run = [];
  const flush = () => {
    if (run.length > 1) tiles.get(tileOf(...run[0]))?.s.push(run);
    run = [];
  };
  r.P.forEach((p, i) => {
    const q = r.P[i + 1];
    const n = q ? Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 25)) : 1;
    for (let k = 0; k < n; k++) {
      const [x, y] = q ? [0, 1].map((a) => p[a] + ((q[a] - p[a]) * k) / n) : p;
      if (have.has(tileOf(x, y)) && away(x, y) < REACH) run.push([x, y, ground(x, y) + (r.up ? 2 : 0.9)]);
      else flush();
    }
  });
  flush();
}
log('all laid out');

/* write */
const R = Math.round;
const dirOut = out('world');
fs.rmSync(dirOut, { recursive: true, force: true });
fs.mkdirSync(dirOut, { recursive: true });
let bytes = 0;
for (const [k, t] of tiles) {
  const [X, Y] = k.split('_').map((v) => +v * TILE);
  const flat = (P) => P.flatMap((p) => [R((p[0] - X) * 10), R((p[1] - Y) * 10)]);
  const tall = (P) => P.flatMap((p) => [R((p[0] - X) * 10), R((p[1] - Y) * 10), R(p[2] * 10)]);
  const o = {
    h: t.h,
    b: t.b.map((b) => [R(b.h * 10), R(Math.min(...b.P.map((p) => ground(...p))) * 10) - 5, b.k + 10 * b.roof, R(b.r * 255), ...flat(b.P)]),
    f: t.f.flatMap(([type, x, y, w, d, h, an, r]) => [type, ...flat([[x, y]]), R(ground(x, y) * 10), R(w * 10), R(d * 10), R(h * 10), R(an * 100), R(r * 255)]),
    w: t.w.map((w) => [R(w.w * 10), ...tall(w.P)]),
    g: t.g.map(flat),
    r: t.r.map((r) => [R(r.w * 10), r.up ? 1 : 0, ...flat(r.P)]),
    m: t.m.map((m) => [R(m.w * 10), m.one ? 1 : 0, m.rank, ...tall(m.P)]),
    s: t.s.map(tall),
    t: t.t.flatMap((p) => [...flat([p]), R((p[4] ?? ground(p[0], p[1])) * 10), R(p[2] * 10), p[3]]),
  };
  const text = JSON.stringify(o);
  bytes += text.length;
  fs.writeFileSync(`${dirOut}/${k}.json`, text);
}
fs.writeFileSync(`${dirOut}/index.json`, JSON.stringify({ tile: TILE, grid: GRID, tiles: names }));
const packed = (a) => a.map((v, i) => R(v * 10) - (i ? R(a[i - 1] * 10) : 0));
const pieces = list.flatMap((c) =>
  runs(c, (x, y) => away(x, y) < REACH + 60)
    .filter(([a, b]) => b - a > 5 && c.rank >= MAIN)
    .map(([a, b]) => {
      const P = c.P.slice(a, b + 1);
      const mean = c.w.slice(a, b + 1).reduce((s, v) => s + v, 0) / P.length;
      const [mid, side] = [c.mid, c.beside].map((q) => q.slice(a, b + 1).filter(Boolean).length);
      return {
        c: c.rank,
        w: R(mean * 10),
        o: c.one ? 1 : 0,
        ...(mid || side > P.length * 0.3 ? { p: 1 } : {}),
        x: packed(P.map((p) => p[0])),
        y: packed(P.map((p) => p[1])),
        z: packed(c.z.slice(a, b + 1)),
        j: c.lights.filter((l) => l[0] >= a && l[0] <= b).map(([i, id, ph]) => [i - a, id, ph]),
      };
    }),
);
fs.writeFileSync(out('roads.json'), JSON.stringify({ junctions: spots, roads: pieces }));
fs.writeFileSync(out('piers.json'), JSON.stringify(legs));
fs.writeFileSync(out('ways.json'), JSON.stringify(ways));
fs.writeFileSync(out('skyline.json'), JSON.stringify(skyline.all));
log(`${tiles.size} tiles, ${(bytes / 1e6).toFixed(1)} MB; ${pieces.length} main roads, ${(fs.statSync(out('roads.json')).size / 1e3).toFixed(0)} KB`);
