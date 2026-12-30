import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { linesOf, interchanges } from '../src/sim/line.js';
import { RAKES, rakeOf } from '../src/sim/rakes.js';
import { CORRIDORS } from '../tools/config.mjs';
import { proj, nearest } from '../tools/geo.mjs';

const net = JSON.parse(fs.readFileSync(new URL('../../public/metro/net.json', import.meta.url)));
const lines = linesOf(net);
const every = Object.values(lines);

test('all thirteen corridors are there with their stations in order', () => {
  assert.equal(every.length, 13);
  for (const l of every) l.stops.forEach((s, i) => assert.ok(!i || s.s > l.stops[i - 1].s + 250, `${l.id} ${s.en}`));
});
test('no climb is steeper than a metro can take', () => {
  for (const l of every) for (let s = 0; s < l.length; s += 10) assert.ok(Math.abs(l.at(s).grade) < 0.045, `${l.id} at ${s}`);
});
test('platforms are level and have room for the whole train', () => {
  for (const l of every)
    for (const s of l.stops) {
      const [a, b] = [l.at(s.s - l.platform), l.at(s.s + l.platform)];
      assert.ok(Math.abs(a.z - b.z) < 0.6, `${l.id} ${s.en} ${a.z - b.z}`);
    }
});
test('there is track behind both ends for a train to change direction', () => {
  for (const l of every) {
    const need = l.cars * l.carL + 20;
    assert.ok(l.stops[0].s - l.platform + need > 0);
    assert.ok(l.length - l.stops.at(-1).s > l.platform + 60, l.id);
  }
});
test('trains keep left: the two tracks lie on opposite sides', () => {
  const l = lines[1];
  const [c, up, down] = [l.at(3000, 1, 0), l.at(3000, 1), l.at(3000, -1)];
  const side = (p) => c.tx * (p.y - c.y) - c.ty * (p.x - c.x);
  assert.ok(side(up) > 2 && side(down) < -2);
});
test('Line 3 is underground except at Aarey', () => {
  const l = lines[3];
  for (const s of l.stops) assert.equal(l.kindAt(s.s) === 'bore', s.c !== 'ARY', s.en);
});
test('lines cross well above or below one another', () => {
  const at = (l, i) => [l.x[i], l.y[i], l.z[i]];
  every.forEach((a, k) => {
    for (const b of every.slice(0, k))
      for (let i = 0; i < a.n; i++)
        for (let j = 0; j < b.n; j++) {
          const [p, q] = [at(a, i), at(b, j)];
          if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 6) assert.ok(Math.abs(p[2] - q[2]) > 5, `${a.id} and ${b.id} at ${p}`);
        }
  });
});
test('names are given in Marathi, Hindi and English', () => {
  for (const l of every) for (const s of l.stops) assert.ok(/[\u0900-\u097f]/.test(s.mr) && /[\u0900-\u097f]/.test(s.hi) && s.en, `${l.id} ${s.c}`);
});
test('every line label has a train of its own', () => {
  const labels = new Set(every.flatMap((l) => l.stops.map((s) => s.l)));
  for (const l of labels) assert.ok(rakeOf(l), l);
  // lines whose trains are one fleet in reality (sameAs) share its paint
  const fleets = Object.values(RAKES).filter((r) => !r.sameAs);
  const looks = fleets.map((r) => JSON.stringify([r.paint, r.nose]));
  assert.equal(new Set(looks).size, looks.length);
});
test('the well-known interchanges are found', () => {
  const names = interchanges(lines).map((g) => g.map((q) => q.line.id).sort().join('+')); // prettier-ignore
  for (const want of ['1+2', '1+3', '1+7']) assert.ok(names.some((n) => want.split('+').every((w) => n.split('+').includes(w))), want); // prettier-ignore
});
test('the lines follow the tracks on the map, in the bends too', () => {
  const ways = JSON.parse(fs.readFileSync(new URL('../data-src/osm_ways.json', import.meta.url))).elements;
  for (const l of every) {
    const { way } = CORRIDORS[l.id];
    if (!way) continue;
    const mine = ways.filter((w) => !w.tags.service && (way.test(w.tags.name || '') || (!w.tags.name && w.tags.railway === 'subway')));
    const tracks = mine.map((w) => w.geometry.map((g) => proj(g.lat, g.lon)));
    const off = [];
    for (let s = l.stops[0].s; s < l.stops.at(-1).s; s += 50) {
      const p = l.at(s, 1, 0);
      off.push(Math.max(0, Math.min(...tracks.map((t) => nearest(t, [p.x, p.y]).off)) - p.gap / 2));
    }
    off.sort((a, b) => a - b);
    assert.ok(off[Math.floor(off.length * 0.95)] < 2.5, `${l.id}: ${off[Math.floor(off.length * 0.95)].toFixed(1)} m beside its track`);
  }
});
test('the track leans into curves, the same way for both directions, and is level at platforms', () => {
  for (const l of every) {
    let most = 0;
    for (let s = l.stops[0].s; s < l.stops.at(-1).s; s += 10) {
      const p = l.at(s, 1, 0);
      const back = l.at(s, -1, 0);
      assert.ok(Math.abs(p.cant + back.cant) < 1e-9);
      if (Math.abs(p.curve) > 1 / 200 && Math.abs(p.cant) > 0.03) assert.equal(Math.sign(p.cant), Math.sign(p.curve), `${l.id} at ${s}`);
      most = Math.max(most, Math.abs(p.cant));
    }
    assert.ok(most > 0.06 && most < 0.09, `${l.id} ${most}`);
    for (const q of l.stops) for (const d of [-1, 0, 1]) assert.equal(l.at(q.s + d * l.platform, 1, 0).cant, 0, `${l.id} ${q.en}`);
  }
});
