import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { net, trips } from './helpers.js';
import { enter, sidings } from '../src/world/yards/layout.js';
import { survey } from '../src/sim/survey.js';
import { TrackIndex } from '../src/world/trackIndex.js';
import { shapeGround } from '../src/world/ground.js';
import { bores, insideBore, WALL } from '../src/world/bores.js';
import { portal, postOffset, BODY } from '../src/world/wayside.js';

const N = net();
for (const sys of ['CR', 'WR', 'HB']) survey(N, trips, sys);
const all = Object.values(N.lines);
const index = new TrackIndex(all, [...N.jns.values()]);
const used = new Set(all.map((l) => l.siding));
enter(
  index,
  sidings(JSON.parse(fs.readFileSync(new URL('../public/data/yards.json', import.meta.url)))).filter((t) => used.has(t.id)),
);
const tunnels = bores(all);
const name = (l, s) => `${l.id} at ${Math.round(s)} m`;

test('no hill, bank or slope ever covers the rails, whatever the height map says', () => {
  for (const l of all)
    for (let s = 5; s < l.len; s += 15) {
      if (l.flag(s) === 2 || insideBore(tunnels, l, s, 12)) continue;
      const p = l.at(s, {});
      for (const o of [-2.6, 0, 2.6]) {
        const h = shapeGround(index, p.x + p.ty * o, p.y - p.tx * o, p.z + 60);
        assert.ok(h < p.z - 0.6, `${name(l, s)}: ground ${(h - p.z).toFixed(1)} m above the rails`);
      }
    }
});
test('open track always has ground under it', () => {
  for (const l of all)
    for (let s = 45; s < l.len - 40; s += 25) {
      if ([-40, 0, 40].some((d) => l.flag(s + d) !== 0)) continue;
      const p = l.at(s, {});
      if (index.clearance(p.x, p.y, p.z - 14, p.z - 1.2) < 30) continue; // beside or over a lower track
      assert.ok(shapeGround(index, p.x, p.y, p.z - 40) > p.z - 1.6, name(l, s));
    }
});
test('no mast, signal or board stands where a train runs', () => {
  for (const l of all) {
    const own = all.filter((x) => x.sys === l.sys);
    const free = (s, o) => {
      const p = l.at(s, {});
      return index.clearance(p.x + p.ty * o, p.y - p.tx * o, p.z - 4, p.z + 5.5);
    };
    if (!l.loop || l.dir > 0)
      for (let s = 50; s < l.len; s += 50) {
        const feet = !insideBore(tunnels, l, s, 6) && portal(own, index, l, s);
        if (feet) for (const o of [feet.L, feet.R]) assert.ok(free(s, o) > BODY + 0.4, `mast ${name(l, s)}`);
      }
    for (const g of l.sig) assert.ok(free(g.s, postOffset(index, l, g.s).o) > BODY + 0.15, `signal ${g.no} ${name(l, g.s)}`);
  }
});
test('tunnel walls stay clear of every track inside, and never jump', () => {
  assert.ok(tunnels.length >= 4);
  for (const b of tunnels) {
    b.rows.forEach((r, i) => {
      for (const t of b.tracks) {
        const q = t.project(r.x, r.y);
        const p = t.at(q.s, {});
        const o = (p.x - r.x) * r.ty - (p.y - r.y) * r.tx;
        assert.ok(o - r.a > WALL - 0.05 && r.b - o > WALL - 0.05, `${b.id} row ${i}`);
      }
      if (i) assert.ok(Math.abs(r.a - b.rows[i - 1].a) < 0.35 && Math.abs(r.b - b.rows[i - 1].b) < 0.35, `${b.id} steps at row ${i}`);
    });
  }
});
test('no signal stands inside a tunnel', () => {
  for (const l of all) for (const g of l.sig) assert.ok(!insideBore(tunnels, l, g.s, 4), `${g.no} ${name(l, g.s)}`);
});
test('no line is steeper than the ghat approach', () => {
  for (const l of all) for (let s = 60; s < l.len - 60; s += 40) assert.ok(Math.abs(l.at(s + 60, {}).z - l.at(s - 60, {}).z) / 120 < 0.019, name(l, s));
});
test('the rails change their slope gently: no bumps under a train', () => {
  const STEP = 20;
  for (const l of all)
    for (let s = STEP; s < l.len - STEP; s += STEP) {
      const [a, b, c] = [-STEP, 0, STEP].map((d) => l.at(s + d, {}).z);
      assert.ok(Math.abs(a - 2 * b + c) < 0.2, `${name(l, s)}: ${(a - 2 * b + c).toFixed(2)} m`);
    }
});
