import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { railway, platformDistance } from '../tools/world/railway.mjs';
import { sidings, enter, placeOn, standing } from '../src/world/yards/layout.js';
import { waterField, bank } from '../src/world/water.js';
import { shapeGround } from '../src/world/ground.js';
import { clip, levels } from '../tools/world/water.mjs';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const { net, index, platforms } = railway();
const yards = sidings(J('yards.json'));
const names = J('world/index.json').tiles;
const tile = (k) => J(`world/${k}.json`);
const CAR = 3.66;
const nearest = (x, y, z = 450, r = 12, tracks = index) => {
  const d = tracks.clearance(x, y, z - 550, z + 5.5);
  return d < r && d;
}; // a flyover above does not count

test('sidings of Badlapur and Ambernath are there, measured on the satellite picture', () => {
  for (const [code, n] of [
    ['BUD', 2],
    ['ABH', 5],
  ]) {
    const own = yards.filter((t) => t.code === code && t.source === 'satellite');
    assert.equal(own.length, n);
    for (const t of own) {
      const u = (net.lines.C_DF.project(t.P[t.P.length >> 1].x, t.P[t.P.length >> 1].y).s - net.lines.C_DF.st[code]) * net.lines.C_DF.dir;
      assert.ok(u > 400 && u < 1600, `${t.id} lies ${u.toFixed(0)} m beyond the station`);
    }
  }
});
test('sidings keep 3 m from the centre of every running line, except at their points', () => {
  const own = new Set(Object.values(net.lines).map((l) => l.siding));
  const without = railway({ roads: false }).index; // the points of a siding lie on it, those of the others must not
  for (const t of yards)
    t.P.slice(t.clear[0], t.clear[1] + 1).forEach((p, i, { length }) => {
      const atEnd = i < 2 || i > length - 3;
      const d = nearest(p.x, p.y, p.z, 12, own.has(t.id) || atEnd ? without : index);
      assert.ok(d === false || d - 0.838 > 3 - 0.01, `${t.code} ${t.id}: ${d} m`);
    });
});
test('trains left standing touch neither a running train nor one another', () => {
  const all = yards.flatMap((t) => standing(t, t.holds === 'coaches' ? 23.6 : 20.9).map((c) => ({ ...c, t })));
  assert.ok(all.length > 1500);
  const cells = new Map();
  for (const c of all) {
    const k = `${Math.floor(c.x / 30)}_${Math.floor(c.y / 30)}`;
    cells.set(k, [...(cells.get(k) || []), c]);
  }
  for (const c of all) {
    for (const f of [-9, 0, 9]) {
      const d = nearest(c.x + c.dx * f, c.y + c.dy * f, c.z);
      assert.ok(d === false || d > CAR + 0.6, `${c.t.code} ${c.t.id}: ${d} m from a running line`);
    }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const o of cells.get(`${Math.floor(c.x / 30) + i}_${Math.floor(c.y / 30) + j}`) || []) {
          if (o.t === c.t) continue;
          const [dx, dy] = [o.x - c.x, o.y - c.y];
          const [on, off] = [Math.abs(dx * c.dx + dy * c.dy), Math.abs(dx * c.dy - dy * c.dx)];
          assert.ok(on > 16 || off > CAR + 0.1, `${c.t.code}: ${c.t.id} and ${o.t.id} are ${off.toFixed(1)} m apart`);
        }
  }
});
test('siding rails are level with the running rails where they join, and never steep', () => {
  for (const t of yards) {
    for (const [end, why] of [
      [t.P[0], t.from],
      [t.P.at(-1), t.to],
    ])
      if (why === 'join')
        index.near(end.x, end.y, 0.4, (d, z, { flag }) => flag || assert.ok(Math.abs(z - end.z) < 0.9, `${t.code} ${t.id}: ${(z - end.z).toFixed(2)} m`));
    for (let s = 40; s < t.len - 40; s += 40) assert.ok(Math.abs(placeOn(t, s + 40).z - placeOn(t, s - 40).z) / 80 < 0.045, `${t.code} ${t.id} at ${s}`);
  }
});
test('rivers reach every tile they cross, at one height from tile to tile', () => {
  let seams = 0;
  for (const k of names) {
    const [ix, iy] = k.split('_').map(Number);
    if (!names.includes(`${ix + 1}_${iy}`)) continue;
    const [a, b] = [tile(k).w, tile(`${ix + 1}_${iy}`).w];
    const [fa, fb] = [a, b].map((w) => waterField(w, 193, 1000 / 192));
    for (let j = 0; j < 193; j++) {
      const [p, q] = [fa ? j * 193 + 192 : -1, j * 193];
      const [sa, sb] = [fa ? fa.s[p] : 99, fb ? fb.s[q] : 99];
      if (sa > -4 && sb > -4) continue;
      seams++;
      assert.ok(Math.abs(Math.max(-14, sa) - Math.max(-14, sb)) < 6, `${k} row ${j}: water ends at the edge of the tile (${sa.toFixed(1)}, ${sb.toFixed(1)})`);
      assert.ok(Math.abs(fa.l[p] - fb.l[q]) < 1.2, `${k} row ${j}: step of ${(fa.l[p] - fb.l[q]).toFixed(2)} m`);
    }
  }
  assert.ok(seams > 400, `${seams} places where water crosses from tile to tile`);
});
test('the Waldhuni runs beside Ulhasnagar station', () => {
  const s = net.stations.ULNR;
  const f = waterField(tile(`${Math.floor(s.x / 1000)}_${Math.floor(s.y / 1000)}`).w, 193, 1000 / 192);
  const [u, v] = [s.x - Math.floor(s.x / 1000) * 1000, s.y - Math.floor(s.y / 1000) * 1000];
  let best = 1e9;
  for (let j = 0; j < 193; j++) for (let i = 0; i < 193; i++) if (f.s[j * 193 + i] < 0) best = Math.min(best, Math.hypot((i * 1000) / 192 - u, (j * 1000) / 192 - v));
  assert.ok(best < 170, `nearest water ${best.toFixed(0)} m from the station`);
});
test('water never stands above rails that run on the ground', () => {
  for (const k of names) {
    const [ix, iy] = k.split('_').map(Number);
    for (const row of tile(k).w)
      for (let i = 1; i < row.length; i += 3) {
        const [x, y, z] = [ix * 1000 + row[i] / 10, iy * 1000 + row[i + 1] / 10, row[i + 2] / 10];
        index.near(x, y, 9, (d, rail, { flag }) => flag === 2 || assert.ok(z < rail - 0.9, `${k}: water ${(z - rail).toFixed(1)} m against the rails`));
      }
  }
});
test('no laid-out building stands in the way of a train, on a platform or on a siding', () => {
  const onPlatform = platformDistance(platforms);
  const both = railway().index;
  enter(both, yards);
  for (const k of names) {
    const [ix, iy] = k.split('_').map(Number);
    const { f } = tile(k);
    for (let i = 0; i < f.length; i += 9) {
      const [x, y, w, d, a] = [ix * 1000 + f[i + 1] / 10, iy * 1000 + f[i + 2] / 10, f[i + 4] / 10, f[i + 5] / 10, f[i + 7] / 100];
      for (const p of [-0.5, 0, 0.5])
        for (const q of [-0.5, 0, 0.5]) {
          const [px, py] = [x + p * w * Math.cos(a) - q * d * Math.sin(a), y + p * w * Math.sin(a) + q * d * Math.cos(a)];
          let gap = 30;
          both.near(px, py, 6, (m, z, { flag }) => flag === 2 || (gap = Math.min(gap, m)));
          assert.ok(gap > 2.4, `${k}: building ${gap.toFixed(1)} m from a track`);
          assert.ok(onPlatform(px, py) > -0.3, `${k}: building on a platform at ${px.toFixed(0)}, ${py.toFixed(0)}`);
        }
    }
  }
});
test('the ground does not cover sidings', () => {
  const both = railway().index;
  enter(both, yards);
  for (const t of yards) for (const p of t.P) assert.ok(shapeGround(both, p.x, p.y, p.z + 40) < p.z - 0.6, `${t.code} ${t.id}`);
});
test('water runs downhill, a clipped outline stays in its box, a bank rises from its river', () => {
  const z = levels(
    Array.from({ length: 60 }, (_, i) => [i * 22, 0]),
    (x) => 30 - x / 100 + Math.sin(x),
  );
  z.forEach((v, i) => i && assert.ok(v <= z[i - 1]));
  for (const [x, y] of clip(
    [
      [-50, -50, 1],
      [150, -50, 1],
      [150, 150, 1],
      [-50, 150, 1],
    ],
    0,
    0,
    100,
    100,
  ))
    assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100);
  assert.ok(bank(10, -5, 6) < 6 && bank(10, 3, 6) > 6 && bank(10, 13.9, 6) === 10);
});
