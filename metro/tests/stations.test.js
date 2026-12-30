import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { interchanges, linesOf } from '../src/sim/line.js';
import { rakeOf } from '../src/sim/rakes.js';
import { doorSpots } from '../src/world/rake/layout.js';
import { doorOffsets, doorPlaces } from '../src/world/stations/doors.js';
import { TOP, openingOf, planOf, platformOf } from '../src/world/stations/plan.js';
import { raise } from '../src/world/stations/raise.js';
import { bridgesOf } from '../src/world/stations/via/concourse.js';
import { outline } from '../src/world/stations/outline.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../../public/metro/${name}`, import.meta.url)));
const lines = linesOf(read('net.json'));
const piers = read('piers.json');
const groups = interchanges(lines);
const all = Object.values(lines).flatMap((line) => line.stops.map((stop) => ({ line, stop })));
const plan = ({ line, stop }) => planOf(line, stop, { groups, piers: piers[line.id] });
const byId = (id) => all.find((q) => q.stop.id === id);
/** runs a building generator to its end */
const run = (g) => {
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
};
const measure = (parts) => {
  const sum = { calls: 0, tris: 0, broken: 0 };
  for (const kits of parts)
    kits.each((k) => {
      if (k.empty) return;
      sum.calls++;
      sum.tris += k.m / 3;
      for (let i = 0; i < k.n * 3; i++) if (!Number.isFinite(k.pos[i])) sum.broken++;
    });
  return sum;
};

test('gates stand where every rake has its doors', () => {
  for (const { line, stop } of all) {
    const rake = rakeOf(stop.l);
    assert.deepEqual(doorOffsets(line.carL, rake.doors), doorSpots(rake), stop.id);
    assert.equal(plan({ line, stop }).doors.length, line.cars * rake.doors);
  }
});
test('doors of a train are centred on the stop and lie wider apart across a coupling', () => {
  const d = doorPlaces(6, 22.6, 4);
  assert.ok(Math.abs(d[0] + d.at(-1)) < 1e-9);
  assert.ok(Math.abs(d[1] - d[0] - 5.36) < 1e-9);
  assert.ok(d[4] - d[3] > 6);
});
/** the survey of a few stops of the planned lines folds back on itself within the platform; nothing can be measured there until net.json is mended */
const kinked = (p) => {
  for (let d = -p.L; d < p.L; d += 4) {
    const turn = p.frame.at(d + 4).yaw - p.frame.at(d).yaw;
    if (Math.cos(turn) < Math.cos(0.35)) return true;
  }
  return false;
};
/** metres from a point to the middle of the track of one direction */
const toTrack = (line, stop, dir, s) => {
  let best = Infinity;
  for (let d = -line.platform - 4; d <= line.platform + 4; d += 0.5) {
    const t = line.at(stop.s + d, 1, dir);
    best = Math.min(best, Math.hypot(t.x - s.x, t.y - s.y));
  }
  return best;
};
test('people wait on the platform, never on the track or over a stair', () => {
  const left = [];
  for (const q of all) {
    const p = plan(q);
    if (kinked(p)) {
      left.push(q.stop.id);
      continue;
    }
    for (const dir of [1, -1]) {
      const { spots, z, side } = platformOf(p, dir);
      assert.equal(spots.length, p.doors.length * 8);
      for (const s of spots) {
        const inward = toTrack(q.line, q.stop, dir, s) - p.car;
        assert.ok(inward > 0.6 && inward < 3.4, `${q.stop.id} ${dir}: ${inward.toFixed(2)} m from the train`);
        const { d, o } = p.frame.locate(s.x, s.y);
        assert.ok(Math.abs(d) < p.L, `${q.stop.id}: beyond the end`);
        const holes = p.kind === 'bore' ? [] : p.flights.filter((f) => f.side === side).map(openingOf);
        assert.ok(!holes.some(([a, b, x]) => d > a && d < b && side * o > x), `${q.stop.id}: over a stair`);
      }
      assert.ok(Math.abs(z - p.z - TOP) < 1e-9);
    }
  }
  assert.deepEqual(left, [], 'surveys that fold');
});
test('people face the track', () => {
  for (const id of ['3-BKC', '7-GDV']) {
    const p = plan(byId(id));
    for (const dir of [1, -1]) {
      const s = platformOf(p, dir).spots[0];
      const before = p.frame.locate(s.x, s.y).o;
      const after = p.frame.locate(s.x + Math.cos(s.yaw), s.y + Math.sin(s.yaw)).o;
      const track = dir * p.half;
      assert.ok(Math.abs(after - track) < Math.abs(before - track), `${id} ${dir}`);
    }
  }
});
test('every platform can be left', () => {
  for (const q of all) for (const dir of [1, -1]) assert.ok(platformOf(plan(q), dir).exits.length >= 2, q.stop.id);
});
test('a finished station keeps to its budget, and its plain shape to far less', () => {
  for (const q of all) {
    const p = plan(q);
    const m = measure(Object.values(run(raise(p))));
    assert.equal(m.broken, 0, q.stop.id);
    assert.ok(m.calls < 25 && m.tris < 120000, `${q.stop.id}: ${m.calls} calls, ${m.tris} triangles`);
    const far = run(outline(p));
    if (p.kind === 'bore') assert.equal(far, null);
    else assert.ok(measure([far]).tris < 8000, `${q.stop.id} from afar: ${measure([far]).tris}`);
  }
});
test('one footbridge between two stations, not one from each side', () => {
  const plans = all.map(plan).filter((p) => p.kind === 'via' && !p.low);
  const seen = new Set();
  for (const p of plans)
    for (const { link } of bridgesOf(p)) {
      const pair = [`${p.line.id} ${p.id}`, `${link.line.id} ${link.stop.id}`].sort().join(' - ');
      assert.ok(!seen.has(pair), pair);
      seen.add(pair);
    }
  assert.ok(seen.size > 5, `${seen.size} footbridges`);
});
