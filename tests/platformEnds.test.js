// The bodies of trains keep clear of the platforms, also where they change tracks at the end of one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net as makeNet, trips } from './helpers.js';
import { Path } from '../src/sim/network.js';
import { routes } from '../src/sim/survey.js';
import { platformShape, STEP } from '../src/world/platformShape.js';

const net = makeNet();
const BOGIES = 14.6; // metres between the bogies of a car
const BODY = { long: 20.7, half: 1.83 };
const ROOM = 0.3; // metres: how far edge and body are drawn into each other at a few curved ends without it being seen
const CELL = 40;
const square = (x, y, i = 0, j = 0) => `${Math.floor(x / CELL) + i},${Math.floor(y / CELL) + j}`;
const linesOf = (id) => Object.values(net.lines).filter((l) => l.id[0] === id[0] && !(l.loop && l.dir < 0));

const grid = new Map();
for (const def of net.plats.filter((p) => p[1] || p[2]))
  for (const [i, r] of (platformShape(net, linesOf(def[1] || def[2]), def)?.rows || []).entries()) {
    const key = square(r.x, r.y);
    grid.set(key, [...(grid.get(key) || []), { r, name: def.slice(0, 3).join(' '), i }]);
  }
/** how deep a point is inside a platform */
function inside(x, y, z) {
  let worst = null;
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1])
      for (const { r, name } of grid.get(square(x, y, i, j)) || []) {
        const along = (x - r.x) * r.tx + (y - r.y) * r.ty;
        if (Math.abs(along) > STEP / 2 || Math.abs(r.z - z) > 3) continue;
        const across = (x - r.x) * r.rx + (y - r.y) * r.ry;
        const deep = Math.min(across, r.w - across);
        if (deep > (worst?.deep ?? 0)) worst = { deep, name, at: r.d };
      }
  return worst;
}
/** the deepest any corner or side of a car gets into a platform on a stretch of a way */
function sweep(path, from, to) {
  let worst = null;
  for (let p = from; p < to; p += 4) {
    const [a, b] = [-1, 1].map((k) => path.at(p + (k * BOGIES) / 2, {}));
    const h = Math.hypot(b.x - a.x, b.y - a.y);
    const [tx, ty] = [(b.x - a.x) / h, (b.y - a.y) / h];
    for (const e of [-0.5, 0, 0.5])
      for (const side of [-BODY.half, BODY.half]) {
        const d = e * BODY.long;
        const hit = inside((a.x + b.x) / 2 + tx * d + ty * side, (a.y + b.y) / 2 + ty * d - tx * side, a.z);
        if (hit && hit.deep > (worst?.deep ?? 0)) worst = hit;
      }
  }
  return worst;
}
for (const sys of ['CR', 'WR', 'HB'])
  test(`${sys}: no train cuts into a platform, whichever of its platforms it is given`, () => {
    const seen = new Set();
    const hits = [];
    for (const { legs, end } of routes(net, trips, sys)) {
      const path = new Path(net, legs, [legs[0][1]], end, legs[0][1]);
      for (const [i, c] of path.pc.entries()) {
        const key = `${path.pc[i - 1]?.line.id}@${Math.round(path.pc[i - 1]?.s1)}>${c.line.id}@${Math.round(c.s0)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const long = c.line.loop ? c.s1 - c.s0 : c.bl + 60;
        const begin = c.s0 < 0 ? c.p0 - c.s0 + 15 : c.p0 - 30; // not on the far side of a buffer
        const hit = sweep(path, Math.max(20, begin), Math.min(path.len - 20, c.p0 + long));
        if (hit?.deep > ROOM) hits.push(`${hit.deep.toFixed(1)} m into ${hit.name} at ${hit.at}: ${key}`);
      }
    }
    assert.ok(seen.size > 50, `${seen.size} changes of track`);
    assert.deepEqual(hits, []);
  });
