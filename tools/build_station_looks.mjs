// Turns the measured notes about every station (data-src/station_looks.json) into public/data/station_looks.json, which src/world/stations builds from:
// roofs tied to the platforms they cover, bridges with stairs that land where they should, pillars that stand clear of every track.
// Stations shared by two railways come out twice: under their code as the Central or Western line sees them, and as 'H:CODE' for Harbour trains.
// Usage: node tools/build_station_looks.mjs [notes.json ...]
import fs from 'node:fs';
import { Network } from '../src/sim/network.js';
import { TrackIndex } from '../src/world/trackIndex.js';
import { platformShape } from '../src/world/platformShape.js';
import { Tracer } from './trace_rails.mjs';
import { ROOT, src } from './lib.mjs';
import { STYLES, SEA, LEAVE_OUT } from './station_styles.mjs';
import { Deck, Pieces, outlineRows, round } from './station_plan.mjs';
import { planBridges, dropDoubles, finishBridges } from './station_bridges.mjs';
import { planBuildings } from './station_buildings.mjs';
import { planRoofs, cutRoofs, missingPlatforms } from './station_roofs.mjs';
import { harbourNotes } from './harbour/looks.mjs';
import { highLevel } from './harbour/high_level.mjs';

const raw = JSON.parse(fs.readFileSync(process.env.NET || `${ROOT}/public/data/net.json`));
const net = new Network(raw);
const tracer = new Tracer(new Network(JSON.parse(fs.readFileSync(src('net_level.json')))), net); // the map the notes were measured on
const allTracks = new TrackIndex(Object.values(net.lines), [...net.jns.values()]);
/** Sandhurst Road has the Harbour line on a viaduct over the main line, so each storey only minds its own tracks */
const STOREYS = 'SNRD';
const storey = (harbour) => {
  const mine = Object.values(net.lines).filter((l) => (l.id[0] === 'H') === harbour);
  return new TrackIndex(
    mine,
    [...net.jns.values()].filter((j) => mine.includes(j.A)),
  );
};
const storeys = { C: storey(false), H: storey(true) };
const files = process.argv.slice(2);
if (!files.length) files.push(src('station_looks.json'));
const notes = Object.assign({}, ...files.map((f) => JSON.parse(fs.readFileSync(f))));
/** the stations of the Harbour line are measured along its own first track */
const harbourFrame = (code) => {
  const line = linesOf('H').find((l) => !l.loop && l.dir > 0 && l.st[code] !== undefined);
  return tracer.makeFrame(code, 'H', line);
};
const linesOf = (sys) => Object.values(net.lines).filter((l) => l.id[0] === sys && !(l.loop && l.dir < 0));
const harbour = harbourNotes(net, harbourFrame);

/** the sidings and other railways' tracks that the scenery draws, near a place */
const tiles = new Map();
function tile(i, j) {
  const key = `${i}_${j}`;
  if (!tiles.has(key)) {
    const f = `${ROOT}/public/data/world/${key}.json`;
    tiles.set(key, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null);
  }
  return tiles.get(key);
}
function sceneryAround(x, y, reach = 700) {
  const out = { rails: [], houses: [] };
  for (let i = Math.floor((x - reach) / 1000); i <= Math.floor((x + reach) / 1000); i++)
    for (let j = Math.floor((y - reach) / 1000); j <= Math.floor((y + reach) / 1000); j++) {
      const t = tile(i, j);
      if (!t) continue;
      const [X, Y] = [i * 1000, j * 1000];
      for (const s of t.s) {
        const P = [];
        for (let k = 0; k < s.length; k += 3) P.push([X + s[k] / 10, Y + s[k + 1] / 10]);
        out.rails.push(P);
      }
      for (const b of t.b) {
        const P = [];
        for (let k = 4; k < b.length; k += 2) P.push([X + b[k] / 10, Y + b[k + 1] / 10]);
        out.houses.push(P);
      }
      for (let k = 0; k < t.f.length; k += 9) {
        const [cx, cy, l, w, a] = [X + t.f[k + 1] / 10, Y + t.f[k + 2] / 10, t.f[k + 4] / 10, t.f[k + 5] / 10, t.f[k + 7] / 100];
        const [c, s] = [Math.cos(a) / 2, Math.sin(a) / 2];
        out.houses.push(
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([p, q]) => [cx + p * l * c - q * w * s, cy + p * l * s + q * w * c]),
        );
      }
    }
  return out;
}

/** everything the plans need to know about one station */
function site(code, sys) {
  const s = net.stations[code];
  const home = net.order.WR.includes(code) ? 'W' : 'C';
  const frame = notes[code] ? tracer.frame(code, home) : harbourFrame(code); // the notes of a shared station were measured along the older railway
  const index = code === STOREYS ? storeys[sys] : allTracks;
  const [a, b] = [frame.from([0, 0]), frame.from([1, 0])];
  const away = [b[0] - a[0], b[1] - a[1]];
  const rail = (x, y, r = 60) => {
    let best = null;
    index.near(x, y, r, (d, z, q) => {
      if (q.flag !== 2 && (!best || d < best.d)) best = { d, z };
    });
    return best?.z ?? rail0;
  };
  const line = linesOf(sys).find((l) => l.st[code] !== undefined && !l.loop) || linesOf(sys).find((l) => l.st[code] !== undefined);
  const rail0 = line.at(line.st[code], {}).z;
  const decks = [];
  for (const def of net.plats.filter((p) => p[0] === code && (p[1] || p[2])?.[0] === sys)) {
    const shape = platformShape(net, linesOf(sys), def);
    const nums = shape ? shape.faces.map((f) => String(f.line.no ?? net.pf[code]?.[f.line.id] ?? '')) : [];
    decks.push(shape ? new Deck(shape.rows, { nums, two: shape.two }) : null);
  }
  const scenery = sceneryAround(s.x, s.y);
  const siding = new Pieces(scenery.rails);
  /** metres to the nearest track: the running lines, then the sidings, which are only roughly drawn */
  const clear = (x, y, own = 2.35, other = 2) => !siding.within(x, y, other) && index.clearance(x, y, -99, 999) >= own;
  return {
    code,
    sys,
    s,
    frame,
    away,
    rail,
    rail0,
    decks,
    scenery,
    clear,
    index,
    note: notes[code] || harbour[code],
    style: STYLES[code],
    xy: ([u, v]) => frame.from([u, v]),
  };
}

const owned = (x, y, sites) => sites.some((q) => q.decks.some((d) => d?.own && d.locate(x, y, -0.3)));
function addOthers(q, sites) {
  q.others = [];
  addDecks(
    q,
    raw.others.filter((p) => p.code === q.code && (p.sys === 'H') === (q.sys === 'H')),
    sites,
  );
  addDecks(q, missingPlatforms(q), sites);
}
function addDecks(q, list, sites) {
  for (const o of list) {
    if (q.code === STOREYS) continue; // the platforms of the other storey are a station of their own
    const rows = outlineRows(o.outline, q.away, { z: q.rail, free: (x, y) => q.clear(x, y, 1.9, 1.55) });
    if (rows.length < 5) continue;
    const mid = rows[rows.length >> 1];
    const heart = [mid.x + (mid.rx * mid.w) / 2, mid.y + (mid.ry * mid.w) / 2];
    if (owned(...heart, sites) || q.others.some((d) => d.locate(...heart, 0))) continue;
    clip(rows, q);
    rows.splice(0, rows.length, ...longestClear(rows, q));
    if (rows.length < 6) continue;
    // both edges are faces where a track runs along them
    const beside = (r, e) => !q.clear(r.x + r.rx * e, r.y + r.ry * e, 3.2, 3.2);
    const faces = [0, 1].map((side) => rows.filter((r) => beside(r, side * r.w)).length > rows.length * 0.3);
    const deck = new Deck(rows, { nums: o.refs, two: faces[0] && faces[1], own: false });
    Object.assign(deck, { faces, upper: false });
    q.decks.push(deck);
    q.others.push(deck);
  }
}
/** a platform found in the picture ends where one of the game begins */
function clip(rows, q) {
  const taken = (r) => q.decks.some((d) => d?.locate(r.x + (r.rx * r.w) / 2, r.y + (r.ry * r.w) / 2, 0.5));
  while (rows.length && taken(rows[0])) rows.shift();
  while (rows.length && taken(rows.at(-1))) rows.pop();
}
/** the longest stretch of a platform found in the picture that no running track of the game passes through */
function longestClear(rows, q) {
  const runs = [[]];
  const hit = rows.map((r) => {
    for (let o = 0; o < r.w + 0.5; o += 0.5) {
      const e = Math.min(o, r.w);
      if (q.index.clearance(r.x + r.rx * e, r.y + r.ry * e, -99, 999) < 1.88) return true;
    }
    return false;
  });
  // the rows beside a cut go too, as the platform runs on halfway to the next row
  rows.forEach((r, i) => (hit[i] || hit[i - 1] || hit[i + 1] ? runs.push([]) : runs.at(-1).push(r)));
  return runs.reduce((a, b) => (b.length > a.length ? b : a));
}
/** a building beside the line made narrower until its eaves and steps are clear of the trains */
function slim(q, b) {
  const [c, s] = [Math.cos(b.a), Math.sin(b.a)];
  const eaves = b.k === 'market' ? 1.7 : 1.2; // shops have awnings
  const near = (w) => {
    for (let u = -b.l / 2 - 1; u <= b.l / 2 + 1; u += 1)
      for (const v of [-w / 2 - eaves, w / 2 + eaves]) if (q.index.clearance(b.x + u * c - v * s, b.y + u * s + v * c, -99, 999) < 1.95) return true;
    return false;
  };
  let w = b.w;
  while (w > 2 && near(w)) w -= 0.5;
  return { ...b, w };
}
/** the ground a station needs for itself, as rectangles [x, y, angle, length, width, kind, height of the rails]: 0 solid, 1 walkways, 2 bridges of roads and railways */
function groundOf(q) {
  const out = [];
  const add = (x, y, a, l, w, kind) => out.push(round(x, 10), round(y, 10), round(a, 1e3), round(l, 10), round(w, 10), kind, round(q.rail(x, y), 10));
  for (const deck of q.decks.filter(Boolean))
    for (let d = deck.from; d < deck.to; d += 20) {
      const m = Math.min(d + 10, deck.to);
      const r = deck.row(m);
      add(...deck.point(m, r.w / 2), Math.atan2(r.ty, r.tx), 21, r.w + 1.4, 0);
    }
  for (const b of q.builds) add(b.x, b.y, b.a, b.l + 1, b.w + 1, 0);
  for (const s of q.stairs) if (s.g) add((s.g[0] + s.g[2]) / 2, (s.g[1] + s.g[3]) / 2, Math.atan2(s.g[3] - s.g[1], s.g[2] - s.g[0]), 21, s.w + 1.6, 0);
  for (const b of q.bridges)
    for (let i = 1; i < b.walk.P.length; i++) {
      const [p, r] = [b.walk.P[i - 1], b.walk.P[i]];
      add(
        (p[0] + r[0]) / 2,
        (p[1] + r[1]) / 2,
        Math.atan2(r[1] - p[1], r[0] - p[0]),
        Math.hypot(r[0] - p[0], r[1] - p[1]) + 1,
        b.w + 1.5,
        ['fob', 'skywalk', 'deck'].includes(b.kind) ? 1 : 2,
      );
    }
  return out;
}
const flat = (q, deck) => ({
  n: deck.nums,
  t: +deck.two,
  f: deck.faces.map(Number),
  d: deck.from,
  r: deck.rows.flatMap((r) => [round(r.x, 10), round(r.y, 10), round(r.z), round(r.w, 10)]),
  a: [deck.rows[0].rx, deck.rows[0].ry, deck.rows[0].tx, deck.rows[0].ty].map((v) => round(v, 1e4)),
});

/** outlines in the station frame, for laying over the satellite picture */
function drawing(q, o) {
  const uv = (x, y) => q.frame.to([x, y]).map((v) => round(v, 10));
  const box = (b) => {
    const [c, s] = [Math.cos(b.a) / 2, Math.sin(b.a) / 2];
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([p, r]) => uv(b.x + p * b.l * c - r * b.w * s, b.y + p * b.l * s + r * b.w * c));
  };
  const strip = (i, a, b, o0, o1) => {
    const deck = q.decks[i];
    return [...[a, b].map((d) => uv(...deck.point(d, o0 ?? 0))), ...[b, a].map((d) => uv(...deck.point(d, o1 ?? deck.row(d).w)))];
  };
  return {
    decks: q.decks
      .filter(Boolean)
      .map((d) => ({ n: d.nums, own: d.own, p: [...d.rows.map((r) => uv(r.x, r.y)), ...d.rows.map((r) => uv(r.x + r.rx * r.w, r.y + r.ry * r.w)).reverse()] })),
    roofs: o.roofs.map((r) => ({ c: r.c, k: r.k, p: strip(r.i, r.a, r.b, ...(r.o || [])) })),
    halls: o.halls.map((h) => ({ c: h.c, p: box(h), t: h.p.reduce((a, v, i) => (i % 2 ? [...a, uv(h.p[i - 1], v)] : a), []) })),
    bridges: q.bridges.map((b) => ({
      k: b.kind,
      w: b.w,
      p: b.walk.P.map((p) => uv(...p)),
      t: b.posts.flatMap(([, ...v]) => v.reduce((a, y, i) => (i % 2 ? [...a, uv(v[i - 1], y)] : a), [])),
    })),
    stairs: q.stairs.map((s) =>
      s.g ? { p: [uv(s.g[0], s.g[1]), uv(s.g[2], s.g[3])], w: s.w, g: 1 } : { p: [uv(...q.decks[s.i].point(s.hi, s.o)), uv(...q.decks[s.i].point(s.lo, s.o))], w: s.w },
    ),
    lifts: q.lifts.map((l) => uv(...q.decks[l.i].point(l.d, l.o))),
    builds: o.builds.map((b) => ({ k: b.k, p: box(b) })),
  };
}

/** platforms of a line that crosses overhead are floors at the height of the bridges */
const raised = (q) =>
  (q.note.roofs || [])
    .filter((r) => r.upper)
    .map((r) => ({ kind: 'deck', name: `upper platform ${r.pf}`, line: r.line, width: r.width, roofed: true, colour: r.colour, goesOn: true, rise: 2.2 }));
const skip = (code, b) => LEAVE_OUT.some(([c, name]) => c === code && b.name?.startsWith(name));
const [out, log] = [{}, []];
/** the stations of one railway, or of two that stand side by side, planned together */
function plan(sites, name) {
  for (const q of sites) addOthers(q, sites);
  for (const q of sites) q.bridges = planBridges(q, [...(q.note.bridges || []).filter((b) => !skip(q.code, b)), ...raised(q)]);
  dropDoubles(sites);
  finishBridges(sites, log);
  for (const q of sites) {
    q.builds = planBuildings(q, log);
    const roofs = cutRoofs(planRoofs(q, log), q);
    out[name(q)] = {
      at: [round(q.s.x, 10), round(q.s.y, 10), round(q.rail0)],
      look: { ...q.style, sea: SEA[q.code] },
      harbour: q.sys === 'H' || undefined,
      others: q.others.map((d) => flat(q, d)),
      ...roofs,
      bridges: q.bridges.map((b) => b.data()),
      stairs: q.stairs,
      lifts: q.lifts,
      builds: q.builds.map((b) => (b.i === undefined && !b.over ? slim(q, b) : b)),
      site: groundOf(q),
    };
  }
  return sites.map((q) => [q, name(q)]);
}
const older = Object.keys(notes)
  .filter((c) => net.stations[c])
  .map((c) => site(c, net.order.WR.includes(c) ? 'W' : 'C'));
const planned = [...plan(older, (q) => q.code), ...plan(net.order.HB.filter((c) => c !== STOREYS).map((c) => site(c, 'H')), (q) => (notes[q.code] ? `H:${q.code}` : q.code))]; // prettier-ignore
out[`H:${STOREYS}`] = highLevel(site(STOREYS, 'H'), storeys.C);
// whoever passes on one storey sees the other as well
for (const [name, other] of [[STOREYS, `H:${STOREYS}`], [`H:${STOREYS}`, STOREYS]]) out[name].with = other; // prettier-ignore
fs.writeFileSync(`${ROOT}/public/data/station_looks.json`, JSON.stringify(out));
if (process.env.PLAN) fs.writeFileSync(process.env.PLAN, JSON.stringify(Object.fromEntries(planned.map(([q, name]) => [name, drawing(q, out[name])]))));
const count = (k) => planned.reduce((a, [, name]) => a + out[name][k].length, 0);
process.stdout.write(
  `${log.join('\n')}\n${planned.length} stations: ${count('roofs')} roofs, ${count('halls')} halls, ${count('bridges')} bridges, ${count('stairs')} stairs, ${count('lifts')} lifts, ${count('builds')} buildings, ${count('others')} other platforms\n`,
);
