import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Network } from '../src/sim/network.js';
import { locate, platformsOf, raise } from '../src/world/stations/raise.js';
import { clearTile, sortSites } from '../src/world/stations/sites.js';
import { codeOf, lookName } from '../src/world/stations/looks.js';
import { TrackIndex } from '../src/world/trackIndex.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const net = new Network(read('net.json'));
const looks = read('station_looks.json');
const all = Object.values(net.lines);
const index = new TrackIndex(all, [...net.jns.values()]);
const TRAIN = 1.83; // half the width of a coach
const DECK = 1.55; // the platforms themselves may come this near, as in platforms.test.js
const PILLAR = 2.3; // least distance from a track centre to anything that holds a bridge up
const HIGH = 6.1; // nothing may hang lower than this over a track
const linesAt = (name) => {
  const at = all.filter((l) => l.st[codeOf(name)] !== undefined && (l.sys === 'HB') === !!looks[name].harbour);
  return all.filter((l) => l.sys === at[0].sys);
};
/** places where a track ends, where its buffer stop stands on it */
const ends = all.flatMap((l) => [l.at(0, {}), l.at(l.len, {})]);
const atEnd = (x, y) => ends.some((p) => Math.hypot(p.x - x, p.y - y) < 6);
const built = new Map();
let [longest, spent] = [0, 0];
for (const code of Object.keys(looks)) {
  const steps = raise(net, linesAt(code), codeOf(code), looks[code], { index });
  const from = performance.now();
  for (;;) {
    const a = performance.now();
    const { done, value } = steps.next();
    longest = Math.max(longest, performance.now() - a);
    if (done) {
      built.set(code, value);
      break;
    }
  }
  spent += performance.now() - from;
}

test('every station of the network has a look and can be built', () => {
  assert.equal(
    Object.keys(net.stations)
      .filter((c) => !looks[c])
      .join(' '),
    '',
  );
  assert.equal(built.size, 122);
  for (const c of net.order.HB) assert.ok(looks[lookName(looks, 'HB', c)].harbour, c);
  for (const c of [...net.order.CR, ...net.order.WR]) assert.ok(!looks[lookName(looks, 'CR', c)].harbour, c);
  for (const [code, { kits }] of built)
    for (const [name, k] of kits.all()) for (let i = 0; i < k.n * 3; i++) if (!Number.isFinite(k.pos[i])) assert.fail(`${code} ${name}`);
  assert.ok(spent / built.size < 400, `${(spent / built.size).toFixed(0)} ms for a station`);
});
test('every platform where trains stop is there, with its sides', () => {
  for (const [code, { islands, sides }] of built) {
    assert.equal(islands.filter((i) => i.faces.length).length, platformsOf(net, codeOf(code), !!looks[code].harbour).length, code);
    for (const s of sides) assert.ok(s.line && s.roads.length && s.isl.rows.length, code);
  }
});
test('nothing stands or hangs in the way of a train', () => {
  const hit = new Map();
  for (const [code, { kits }] of built)
    for (const [name, k] of kits.all())
      for (let q = 0; q < k.n; q += 4) {
        const c = [0, 1, 2, 3].map((j) => [k.pos[(q + j) * 3] + k.ox, k.oy - k.pos[(q + j) * 3 + 2], k.pos[(q + j) * 3 + 1] + k.oz]);
        for (const [u, v] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [0.5, 0.5],
          [0.5, 0],
          [1, 0.5],
          [0.5, 1],
          [0, 0.5],
        ]) {
          const [x, y, z] = [0, 1, 2].map((j) => c[0][j] * (1 - u) * (1 - v) + c[1][j] * u * (1 - v) + c[2][j] * u * v + c[3][j] * (1 - u) * v);
          index.near(x, y, TRAIN, (off, rail) => {
            if (z < rail + 0.25 || (z < rail + 1.05 && off > DECK) || z > rail + HIGH || atEnd(x, y)) return;
            const key = `${code} ${name}`;
            const was = hit.get(key);
            if (!was || off < was.off) hit.set(key, { off, n: (was?.n || 0) + 1, up: z - rail, x, y });
            else was.n++;
          });
        }
      }
  assert.deepEqual(
    [...hit].map(([k, v]) => `${k} ${v.n}x off ${v.off.toFixed(2)} up ${v.up.toFixed(1)} at ${v.x.toFixed(0)},${v.y.toFixed(0)}`),
    [],
  );
});
test('no pillar of a bridge or a hall stands on a track', () => {
  const near = [];
  for (const [code, look] of Object.entries(looks)) {
    const posts = [...look.bridges.flatMap((b) => b.t.map((t) => t.slice(1))), ...look.halls.map((h) => h.p)];
    for (const p of posts) for (let i = 0; i < p.length; i += 2) if (index.clearance(p[i], p[i + 1], -99, 999) < PILLAR - 0.01) near.push(`${code} ${p[i]},${p[i + 1]}`);
  }
  assert.deepEqual(near, []);
});
test('stairs stand on the platforms they lead to', () => {
  const off = [];
  for (const [code, look] of Object.entries(looks)) {
    const { islands } = built.get(code);
    for (const s of look.stairs.filter((q) => q.i !== undefined)) {
      const isl = islands.find((i) => i.i === s.i);
      const foot = isl?.at(s.lo, s.o);
      if (!isl || s.lo < isl.from - 0.5 || s.lo > isl.to + 0.5 || !locate(isl, foot[0], foot[1], 0.3)) off.push(`${code} ${s.i} ${s.lo}`);
    }
  }
  assert.deepEqual(off, []);
});
test('the scenery keeps clear of the stations and is otherwise left alone', () => {
  const sites = sortSites({ A: { site: [500, 500, 0, 100, 10, 0, 5] } }).get('0_0');
  const house = (x, y) => [60, 0, 0, 0, x * 10, y * 10, x * 10 + 80, y * 10, x * 10 + 80, y * 10 + 80, x * 10, y * 10 + 80];
  const d = { h: Array(625).fill(120), b: [house(480, 498), house(480, 520)], f: [], t: [5000, 5000, 0, 60, 0, 5000, 5400, 0, 60, 0], r: [], s: [] };
  const out = clearTile('0_0', d, sites);
  assert.equal(out.h[12 * 25 + 12], 42);
  assert.equal(out.h[0], 120);
  assert.deepEqual([out.b.length, out.t.length, d.b.length], [1, 5, 2]);
});
