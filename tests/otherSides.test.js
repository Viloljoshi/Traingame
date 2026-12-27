// Platforms of the other railways at shared stations: which tracks trains stop at beside them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { net as makeNet } from './helpers.js';
import { EDGE, STEP } from '../src/world/platformShape.js';
import { reachTracks, sidesOf } from '../src/world/stations/otherSides.js';

const net = makeNet();
const looks = JSON.parse(fs.readFileSync('public/data/station_looks.json'));
/** the platforms without own lines at a station as the game reads them: name of the looks, lines that may stop there */
function platforms(name, lines) {
  return looks[name].others.map((o) => {
    const [rx, ry, tx, ty] = o.a;
    const rows = [];
    for (let i = 0; i < o.r.length; i += 4) rows.push({ d: o.d + (i / 4) * STEP, x: o.r[i], y: o.r[i + 1], z: o.r[i + 2], w: o.r[i + 3], rx, ry, tx, ty });
    const edges = o.f.map(Boolean);
    const reached = reachTracks(rows, edges, lines);
    return { no: o.n.join('/'), edges, rows, reached, sides: sidesOf({ rows: reached.rows, edges }, lines) };
  });
}
const central = Object.values(net.lines).filter((l) => l.sys === 'CR');

test('every Central platform beside the Harbour ones at Kurla and Thane has its trains', () => {
  const at = (name, no) => platforms(name, central).find((p) => p.no === no);
  const lines = (p) => p.sides.flatMap((s) => s.roads.map((r) => r.line.id)).sort();
  assert.deepEqual(lines(at('H:CLA', '5/6')), ['C_DF', 'C_UF']);
  assert.ok(lines(at('H:TNA', '3/4')).includes('C_US'), 'the up slow line at Thane 4');
  assert.deepEqual(lines(at('H:TNA', '7/8')), ['C_D5', 'C_U6']);
});
test('a platform drawn short of the track is made wider until trains stand at its edge, never narrower', () => {
  for (const name of Object.keys(looks))
    for (const { rows, reached, sides } of platforms(name, Object.values(net.lines))) {
      reached.rows.forEach((r, i) => assert.ok(r.w >= rows[i].w - 1e-9 && r.w < rows[i].w + 6, `${name} row ${i}: ${rows[i].w} m, now ${r.w} m`));
      for (const { line, far } of sides) {
        const gaps = reached.rows.map((r) => line.project(r.x + (far ? r.rx * r.w : 0), r.y + (far ? r.ry * r.w : 0)).d).sort((a, b) => a - b);
        assert.ok(Math.abs(gaps[gaps.length >> 1] - EDGE) < 0.9, `${name} ${line.id}: ${gaps[gaps.length >> 1]} m`);
      }
    }
});
