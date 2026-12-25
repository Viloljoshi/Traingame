import test from 'node:test';
import assert from 'node:assert/strict';
import { net } from './helpers.js';
import { TrackIndex } from '../src/world/trackIndex.js';
import { shapeGround } from '../src/world/ground.js';
import { clearOf, greens } from '../src/world/flats.js';
import { STEP } from '../src/world/terrain.js';
import { bores, daylight, depthIn } from '../src/world/bores.js';

const lines = Object.values(net().lines);
const index = new TrackIndex(lines);
const list = bores(lines);
const CROWN = 7.2; // metres from the rails to the top of the arch, with the stone
const OPEN = 10; // metres behind the portal within which the drawn ground is cut open
const MOUTH = 8; // metres behind the portal where the ground is taken away for the opening

test('the hill lies over a tunnel and never in it, whatever the height map says', () => {
  for (const b of list)
    for (const r of b.rows) {
      if (Math.min(r.d, b.rows.at(-1).d - r.d) < MOUTH) continue;
      for (let o = r.a - 0.5; o <= r.b + 0.5; o += 1)
        for (const natural of [-50, r.z, r.z + 60]) {
          const h = shapeGround(index, r.x + r.ty * o, r.y - r.tx * o, natural) - r.z;
          assert.ok(h > CROWN, `${b.id}: ground ${h.toFixed(1)} m over the rails, ${Math.round(r.d)} m in`);
        }
    }
});
test('the ground as it is drawn, in squares, does not cut a corner through a tunnel either', () => {
  const F = STEP / 8;
  const height = (x, y) => {
    const [i, j] = [Math.floor(x / F), Math.floor(y / F)];
    const [u, v] = [x / F - i, y / F - j];
    const H = (a, b) => shapeGround(index, (i + a) * F, (j + b) * F, -50);
    return u > v ? H(0, 0) * (1 - u) + H(1, 0) * (u - v) + H(1, 1) * v : H(0, 0) * (1 - v) + H(0, 1) * (v - u) + H(1, 1) * u;
  };
  for (const b of list)
    for (const r of b.rows) {
      if (Math.min(r.d, b.rows.at(-1).d - r.d) < OPEN) continue;
      for (let o = r.a; o <= r.b; o += 0.5) assert.ok(height(r.x + r.ty * o, r.y - r.tx * o) - r.z > CROWN, `${b.id} ${Math.round(r.d)} m in, ${o.toFixed(1)} m across`);
    }
});
test('a green on the map never spreads over the rails or through a tunnel', () => {
  const { x, y } = list[0].rows[10];
  const square = [[x - 200, y - 150], [x + 200, y - 150], [x + 200, y + 150], [x - 200, y + 150]]; // prettier-ignore
  const rail = (a, b) => index.clearance(a, b, -1e3, 1e4);
  const pieces = greens(square, rail);
  assert.ok(pieces.length > 50 && pieces.length < 8000, `${pieces.length} pieces`);
  for (const t of pieces) for (const [a, b] of t) assert.ok(rail(a, b) > 5, 'a corner on the rails');
});
test('a road on the map stops short of the stonework of a tunnel mouth and goes on behind it', () => {
  const portal = (x, y) => Math.hypot(x, y);
  const runs = clearOf([[-100, 5], [100, 5]], portal); // prettier-ignore
  assert.equal(runs.length, 2);
  for (const r of runs) for (const p of r) assert.ok(portal(...p) > 20);
  assert.deepEqual(clearOf([[900, 0], [990, 0]], portal), [[[900, 0], [990, 0]]]); // prettier-ignore
});
test('daylight dies away from the mouths, so the middle of the long tunnel is dark and its ends are not', () => {
  const long = list.reduce((a, b) => (b.rows.length > a.rows.length ? b : a));
  const at = (k, up = 3) => depthIn(list, long.rows[k].x, long.rows[k].y, long.rows[k].z + up);
  assert.equal(at(0), 0);
  assert.ok(daylight(at(0)) === 1 && daylight(at(4)) < 0.6 && daylight(at(long.rows.length >> 1)) < 0.001);
  for (let k = 1; k < 20; k++) assert.ok(at(k) > at(k - 1) && at(k) - at(k - 1) < 6);
  assert.equal(at(100, 20), 0, 'on top of the hill it is day');
  assert.equal(depthIn(list, long.rows[100].x + 40, long.rows[100].y + 40, long.rows[100].z + 3), 0);
});
