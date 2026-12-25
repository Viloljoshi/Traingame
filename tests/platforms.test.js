import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Network, platEnds } from '../src/sim/network.js';
import { EDGE, platformShape, rowAt } from '../src/world/platformShape.js';

const net = new Network(JSON.parse(fs.readFileSync(new URL('../public/data/net.json', import.meta.url))));
const linesOf = (id) => Object.values(net.lines).filter((l) => l.id[0] === id[0] && !(l.loop && l.dir < 0));
const shapes = net.plats.filter((p) => p[1] || p[2]).map((def) => ({ def, shape: platformShape(net, linesOf(def[1] || def[2]), def) }));

test('every platform of the track map has a shape', () => {
  assert.deepEqual(
    shapes.filter((q) => !q.shape).map((q) => q.def.slice(0, 3).join(' ')),
    [],
  );
});
test('every track with a platform number has a platform beside it', () => {
  const bare = [];
  for (const l of Object.values(net.lines))
    for (const code of l.pf)
      if (!shapes.some(({ def, shape }) => def[0] === code && shape?.faces.some((f) => f.roads.some((r) => r.line === l)))) bare.push(`${l.id} ${code}`);
  const missing = bare.filter((b) => !/ (CRD|GC|BND|KJT|KHPI|TLA)$/.test(b)); // trains call on loops there, or not at all
  assert.deepEqual(missing, []);
});
test('no platform stands in the way of a train', () => {
  const hit = [];
  for (const { def, shape } of shapes)
    for (const r of shape?.rows || [])
      for (const l of linesOf(def[1] || def[2])) {
        const c = { x: r.x + (r.rx * r.w) / 2, y: r.y + (r.ry * r.w) / 2 };
        const q = l.project(c.x, c.y);
        if (q.s <= 0 || q.s >= l.len) continue;
        const p = l.at(q.s, {});
        const off = Math.abs((p.x - c.x) * r.rx + (p.y - c.y) * r.ry);
        if (Math.hypot(p.x - c.x, p.y - c.y) < 30 && Math.abs(p.z - r.z) < 4 && off < r.w / 2 + EDGE - 0.35) hit.push(`${def[0]} ${def[1]}|${def[2]} ${l.id}`);
      }
  assert.deepEqual([...new Set(hit)], []);
});
test('trains stop with their middle where the platform says, on the side it is on', () => {
  const nearest = new Map();
  for (const { def, shape } of shapes) {
    const heart = rowAt(shape.rows, 0);
    for (const f of shape.faces)
      for (const { line, s0, sgn } of f.roads.filter((r) => r.line.pf.has(def[0]))) {
        const p = line.at(s0, {});
        const across = heart.w / 2;
        const c = { x: heart.x + heart.rx * across, y: heart.y + heart.ry * across };
        const off = (c.x - p.x) * p.ty - (c.y - p.y) * p.tx;
        assert.equal(Math.sign(off), sgn, `${def[0]} ${line.id}`);
        const along = Math.abs((c.x - p.x) * p.tx + (c.y - p.y) * p.ty);
        const key = `${def[0]} ${line.id}`;
        nearest.set(key, Math.min(along - (line.bay ? 35 : 0), nearest.get(key) ?? Infinity)); // a track can have a platform on either side
        assert.ok(platEnds(def[0], line).every((e) => e > 60));
      }
  }
  assert.deepEqual(
    [...nearest].filter(([, m]) => m > 25),
    [],
  );
});

test('Kalyan has its platforms from end to end as they are on the map, and a train of 15 coaches fits on each', () => {
  const mapped = { 1: 471, '1A': 552, 2: 371, 4: 569, 6: 585 }; // metres between the ends of each outline
  const HALF = 165; // of a train of 15
  for (const { def, shape } of shapes.filter((q) => q.def[0] === 'KYN')) {
    const no = [def[2], def[1]].map((id) => id && (net.lines[id].no || net.pf.KYN[id])).find((n) => n in mapped);
    const [from, to] = [shape.rows[0].d, shape.rows.at(-1).d];
    assert.ok(Math.abs(to - from - mapped[no]) < 12, `${no}: ${Math.round(to - from)} m`);
    assert.ok(from <= -HALF && to >= HALF, `${no}: ${from}..${to}`);
  }
  const first = shapes.find((q) => q.def[0] === 'KYN' && !q.def[1]).shape.rows;
  assert.ok(first[5].w < 9 && first.at(-5).w > 14, 'platform 1 is far wider at the Karjat end');
});
