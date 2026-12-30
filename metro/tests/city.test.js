// The real towers and landmarks: heights, names, places, and that nothing stands in the way of a line.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { trueHeight, Finder, packer, inside } from '../tools/city/towers.mjs';
import { KNOWN, NOT } from '../tools/city/landmarks.mjs';
import { proj } from '../tools/geo.mjs';
import { linesOf } from '../src/sim/line.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../../public/metro/${f}`, import.meta.url)));
const sky = read('skyline.json');
const towers = sky.rows.map(([s, h, z, , c, g, sign, face, ...flat]) => {
  const P = [];
  for (let i = 0; i < flat.length; i += 2) P.push([flat[i] / 10 + (P.at(-1)?.[0] ?? 0), flat[i + 1] / 10 + (P.at(-1)?.[1] ?? 0)]);
  const [x, y] = [0, 1].map((k) => P.reduce((a, p) => a + p[k], 0) / P.length);
  return { style: sky.styles[s], h: h / 10, z: z / 10, c, g, sign: sky.signs[sign], face, P, x, y };
});
const near = (lat, lon, r) => {
  const [x, y] = proj(lat, lon);
  return towers.filter((t) => Math.hypot(t.x - x, t.y - y) < r);
};

test('a height is taken from floors when the mapped metres cannot be true', () => {
  assert.equal(trueHeight({ height: '150', 'building:levels': '47' }), 150);
  assert.ok(Math.abs(trueHeight({ height: '900', 'building:levels': '4' }) - 14.6) < 1);
  assert.ok(Math.abs(trueHeight({ height: '100 ft' }) - 30.5) < 0.1);
  assert.equal(trueHeight({}), 0);
  assert.equal(trueHeight({ height: '1000' }), 0);
});
test('a tower is known by its name, its club house is not', () => {
  const f = new Finder({ complexes: [] });
  const P = [[0, 0], [30, 0], [30, 25], [0, 25]]; // prettier-ignore
  assert.equal(f.look({ building: 'yes', name: 'World One' }, P, 5).h, 280);
  assert.ok(NOT.test('Hiranandani Estate Club House'));
  assert.equal(f.look({ building: 'yes', name: 'Hiranandani Estate Club House' }, P, 5), null);
  assert.equal(f.look({ building: 'yes' }, P, 5), null);
});
test('blocks inside a named estate get the height of its towers', () => {
  const f = new Finder({ complexes: [{ name: 'Rustomjee Azziano', P: [[0, 0], [300, 0], [300, 300], [0, 300]] }] }); // prettier-ignore
  const at = (x, y, w) => [[x, y], [x + w, y], [x + w, y + w], [x, y + w]]; // prettier-ignore
  assert.equal(f.look({ building: 'yes' }, at(50, 50, 25), 1).h, 156);
  assert.equal(f.look({ building: 'yes' }, at(50, 50, 6), 2), null, 'a shed stays a shed');
  assert.equal(f.look({ building: 'yes' }, at(900, 50, 25), 3), null, 'outside the estate');
});
test('every style that is asked for can be packed', () => {
  const p = packer();
  for (const [, k] of KNOWN) p.add({ P: [[0, 0], [9, 0], [9, 9]], z: 1, k: { h: 9, ...k }, r: 0.5, face: 0 }); // prettier-ignore
  assert.equal(p.all.rows.length, KNOWN.length);
});
test('Thane has its skyscrapers', () => {
  assert.ok(near(19.215, 72.98, 1500).filter((t) => t.h >= 145).length >= 10, 'round Majiwada and Kapurbawdi');
  assert.ok(near(19.26, 72.97, 1500).filter((t) => t.style === 'neo').length > 40, 'Hiranandani Estate in its cream stone');
});
test('the rest of Mumbai has its own', () => {
  const tallest = (lat, lon, r) => Math.max(0, ...near(lat, lon, r).map((t) => t.h));
  assert.ok(tallest(18.998, 72.827, 900) >= 270, 'Lower Parel');
  assert.ok(tallest(19.2262, 72.8645, 900) >= 210, 'Borivali');
  assert.ok(tallest(19.17, 72.86, 1500) >= 190, 'Goregaon');
  assert.ok(tallest(18.971, 72.813, 700) >= 250, 'Tardeo');
  assert.ok(near(19.118, 72.909, 1300).filter((t) => t.style === 'neo').length > 40, 'Powai');
});
test('malls and landmarks carry their names', () => {
  for (const s of ['VIVIANA MALL', 'R CITY', 'OBEROI MALL', 'PHOENIX MARKETCITY', 'KORUM', 'NSE', 'VASHI', 'KOKILABEN HOSPITAL', 'SEAWOODS GRAND CENTRAL'])
    assert.ok(sky.signs.includes(s), s);
});
test('no tower stands on a line', () => {
  const lines = Object.values(linesOf(read('net.json')));
  const o = {};
  for (const l of lines)
    for (let s = 0; s < l.length; s += 10) {
      const p = l.at(s, 1, 0, o);
      if (p.kind === 'bore') continue;
      for (const t of towers) if (Math.abs(t.x - p.x) < 150 && Math.abs(t.y - p.y) < 150) assert.ok(!inside(t.P, p.x, p.y), `${l.id} at ${s} in ${t.sign || t.style}`);
    }
});
