// Nothing that carries a station or a viaduct may stand where cars drive: columns, stairs, lifts, entrances and the legs of footbridges.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { linesOf, interchanges } from '../src/sim/line.js';
import { lanesOf, roadsOf } from '../src/sim/traffic.js';
import { beamsOf, PAST, planOf, STANDS } from '../src/world/stations/plan.js';
import { columns } from '../src/world/viaduct.js';
import { stationInto } from '../src/world/street/clear.js';
import { hallsOf, inside } from '../tools/city/halls.mjs';
import { junctions } from '../tools/city/roads.mjs';
import { meet } from '../tools/city/meet.mjs';
import { makeRoom, Axis } from '../tools/city/median.mjs';
import { RoadMap } from '../tools/city/roadmap.mjs';
import { piers as place } from '../tools/city/piers.mjs';

const read = async (f) => JSON.parse(await readFile(new URL(`../../public/metro/${f}`, import.meta.url)));
const [net, data, piers, ways] = await Promise.all(['net.json', 'roads.json', 'piers.json', 'ways.json'].map(read));
const lines = linesOf(net);
const roads = roadsOf(data).map((r) => ({ ...r, lanes: lanesOf(r) }));
const groups = interchanges(lines);
const CAR = 0.9; // half the width of a car
const CELL = 60;
const cells = new Map();
const keyOf = (x, y) => Math.floor(x / CELL) * 1e5 + Math.floor(y / CELL);
for (const r of roads)
  for (let i = 0; i + 1 < r.x.length; i++) {
    const keys = new Set();
    for (const f of [0, 0.5, 1])
      for (const a of [-12, 0, 12]) for (const b of [-12, 0, 12]) keys.add(keyOf(r.x[i] + (r.x[i + 1] - r.x[i]) * f + a, r.y[i] + (r.y[i + 1] - r.y[i]) * f + b));
    for (const k of keys) cells.set(k, [...(cells.get(k) || []), [r, i]]);
  }
/** metres by which a disc reaches into the path of the cars */
function inLane(x, y, r) {
  let deep = 0;
  for (const [q, i] of cells.get(keyOf(x, y)) || []) {
    const [dx, dy] = [q.x[i + 1] - q.x[i], q.y[i + 1] - q.y[i]];
    const l = Math.hypot(dx, dy) || 1;
    const u = ((x - q.x[i]) * dx + (y - q.y[i]) * dy) / l;
    if (u < 0 || u > l) continue;
    const v = (dx * (y - q.y[i]) - dy * (x - q.x[i])) / l;
    for (const lane of q.lanes) deep = Math.max(deep, r + CAR - Math.abs(v - lane.off));
  }
  return deep;
}
/** the ground of the game: what is counted as low, and how long a stair is, depends on it */
const { tile: TILE, grid: GRID } = await read('world/index.json');
const tiles = new Map();
function ground(x, y) {
  const [i, j] = [Math.floor(x / TILE), Math.floor(y / TILE)];
  const k = `${i}_${j}`;
  if (!tiles.has(k)) tiles.set(k, JSON.parse(readFileSync(new URL(`../../public/metro/world/${k}.json`, import.meta.url))).h);
  const h = tiles.get(k);
  const [u, v] = [((x / TILE - i) * (GRID - 1)), (y / TILE - j) * (GRID - 1)]; // prettier-ignore
  const [a, b] = [Math.min(GRID - 2, Math.floor(u)), Math.min(GRID - 2, Math.floor(v))];
  const row = (q) => h[q * GRID + a] * (1 - u + a) + h[q * GRID + a + 1] * (u - a);
  return (row(b) * (1 - v + b) + row(b + 1) * (v - b)) / 10;
}

test('no column of a viaduct stands in a lane', () => {
  const bad = [];
  let n = 0;
  for (const line of Object.values(lines)) {
    const legs = piers[line.id] || [];
    for (let i = 0; i < legs.length; i += 3) {
      const p = line.at(legs[i] / 10, 1, 0);
      for (const off of legs[i + 1] || legs[i + 2] ? [legs[i + 1] / 10, legs[i + 2] / 10] : [0]) {
        n++;
        if (inLane(p.x - p.ty * off, p.y + p.tx * off, 0.95) > 0.1) bad.push(`${line.id} at ${legs[i] / 10} m, ${off} m aside`);
      }
    }
  }
  assert.ok(n > 9000, `only ${n} columns`);
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} of ${n}`);
});
test('each column is drawn once: by its station or by the viaduct', () => {
  const m = { list: [], solid: null };
  const add = () => m.list.push(1);
  m.solid = new Proxy({}, { get: () => add });
  for (const line of Object.values(lines))
    for (const stop of line.stops) {
      const p = planOf(line, stop, { groundAt: ground, piers: piers[line.id] });
      if (p.kind === 'bore' || p.high < STANDS) continue;
      const end = line.platform + PAST;
      const near = [];
      for (let i = 0; i < piers[line.id].length; i += 3) if (Math.abs(piers[line.id][i] / 10 - stop.s) < end + 3) near.push(piers[line.id].slice(i, i + 3));
      for (const q of near) {
        m.list.length = 0;
        columns(m, line, q, 0, line.length, ground);
        const own = p.legs.some((l) => Math.abs(l.d + stop.s - q[0] / 10) < 0.06);
        assert.equal(own, m.list.length === 0, `${stop.id} at ${(q[0] / 10 - stop.s).toFixed(1)}`);
      }
    }
});
test('no viaduct hangs in the air', () => {
  for (const line of Object.values(lines)) {
    const legs = piers[line.id] || [];
    for (let i = 3; i < legs.length; i += 3) {
      const [a, b] = [legs[i - 3] / 10, legs[i] / 10];
      assert.ok(b - a >= 12, `${line.id}: columns ${b - a} m apart at ${a}`);
      let open = 0;
      for (let s = a; s < b; s += 2) if (line.kindAt(s) === 'via') open += 2;
      assert.ok(open <= 72, `${line.id}: ${open} m without a column at ${a}`);
    }
  }
});
test('no stair, lift, entrance or footbridge leg stands in a lane', () => {
  const bad = [];
  let n = 0;
  for (const line of Object.values(lines))
    for (const stop of line.stops) {
      const plan = planOf(line, stop, { groundAt: ground, groups, piers: piers[line.id], ways });
      stationInto(plan, {
        box(x, y, yaw, hl, hw) {
          n++;
          const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
          let deep = 0;
          for (let u = -hl; u <= hl + 0.01; u += hl / 8) for (const v of [-hw, 0, hw]) deep = Math.max(deep, inLane(x + c * u - s * v, y + s * u + c * v, 0));
          if (deep > 0.1) bad.push(`${stop.id} ${deep.toFixed(1)} m`);
        },
      });
    }
  assert.ok(n > 900, `only ${n} places`);
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} of ${n}`);
});
test('a road goes over a ramp, not through it', () => {
  const bad = [];
  let n = 0;
  for (const line of Object.values(lines))
    for (let s = 0; s < line.length; s += 4) {
      const p = line.at(s, 1, 0);
      const h = p.z - p.ground;
      if (p.kind === 'bore' || h < -4.8 || h > 2) continue;
      n++;
      for (const [q, i] of cells.get(keyOf(p.x, p.y)) || []) {
        const [dx, dy] = [q.x[i + 1] - q.x[i], q.y[i + 1] - q.y[i]];
        const l = Math.hypot(dx, dy) || 1;
        const u = ((p.x - q.x[i]) * dx + (p.y - q.y[i]) * dy) / l;
        const v = Math.abs(dx * (p.y - q.y[i]) - dy * (p.x - q.x[i])) / l;
        if (u < 0 || u > l || v > q.w / 2 + p.gap / 2) continue;
        const z = q.z[i] + ((q.z[i + 1] - q.z[i]) * u) / l;
        if (z - p.z < 5.4) bad.push(`${line.id} at ${s} m: ${(z - p.z).toFixed(1)} m over the rail`);
      }
    }
  assert.ok(n > 100);
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length}`);
});
test('stations near the ground have no footing on a road', () => {
  for (const line of Object.values(lines))
    for (const stop of line.stops) {
      const p = planOf(line, stop, { groundAt: ground, groups, piers: piers[line.id], ways });
      if (p.kind === 'bore' || p.high >= STANDS || p.z - ground(p.x, p.y) < 0) continue;
      for (let d = -p.L; d <= p.L; d += 5)
        for (const o of [-p.back + 1.1, -5.5, 5.5, p.back - 1.1]) {
          const q = p.frame.at(d, o);
          assert.ok(inLane(q.x, q.y, 0.35) < 0.1, `${stop.id} at ${d}, ${o}`);
        }
    }
});
test('no column of a station cuts its stairs, its glass or the footbridges to the street', () => {
  const bad = [];
  let [n, stairs] = [0, 0];
  for (const line of Object.values(lines)) {
    const halls = hallsOf(line, ground);
    for (const stop of line.stops) {
      const p = planOf(line, stop, { groundAt: ground, groups, piers: piers[line.id], ways });
      if (p.kind === 'bore' || p.low) continue;
      assert.ok(p.legs.length > 2, stop.id);
      const decks = [...p.ways.down.map((q) => ({ ...q, half: 2 })), ...p.ways.lift.map((q) => ({ ...q, half: 1.2 }))].filter((q) => q.out);
      for (const q of p.legs)
        for (const o of new Set([q.left, q.right])) {
          n++;
          if (o && inside(halls, stop.s + q.d, o)) bad.push(`${stop.id}: stair or glass at ${q.d.toFixed(0)}, ${o}`);
          for (const k of decks)
            if (Math.abs(q.d - k.d) < k.half + 0.95 && o * k.s > p.back - 0.4 && o * k.s < p.back + k.out + 0.5) bad.push(`${stop.id}: footbridge at ${k.d}`);
        }
      stairs += decks.length;
    }
  }
  assert.ok(n > 800 && stairs > 100, `${n} columns, ${stairs} footbridges`);
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} of ${n}`);
});
test('no road runs through a station', () => {
  const bad = [];
  let n = 0;
  for (const line of Object.values(lines))
    for (const stop of line.stops) {
      const p = planOf(line, stop, { groundAt: ground });
      if (p.kind === 'bore') continue;
      for (const q of roads)
        for (let i = 0; i < q.x.length; i++) {
          if (Math.abs(q.x[i] - p.x) > 150 || Math.abs(q.y[i] - p.y) > 150) continue;
          const { d, o } = p.frame.locate(q.x[i], q.y[i]);
          if (Math.abs(d) > p.L || Math.abs(o) > p.back + q.w / 2 - 0.6) continue;
          n++;
          const h = q.z[i] - p.z;
          const floor = !p.low && Math.abs(d) < p.C ? p.hall - beamsOf(p) : -3;
          const room = q.z[i] - ground(q.x[i], q.y[i]) > 0.8 ? 4.3 : 3.4; // a bus is 3.1 m high; a flyover can come lower, the ground cannot
          if (floor - h < room) bad.push(`${stop.id}: road ${q.id} at ${d.toFixed(0)}, ${o.toFixed(0)}, ${(floor - h).toFixed(1)} m under the beams`);
        }
    }
  assert.ok(n > 500, `${n}`);
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} of ${n}`);
});
test('every station has two ways in or more', () => {
  for (const line of Object.values(lines))
    for (const stop of line.stops) {
      const w = ways[stop.id];
      assert.ok(w, `${stop.id} has no ways`);
      const sides = w.in ? w.in.map((q) => Math.sign(q[1])) : w.down.map((q) => q[1]);
      assert.ok(sides.length >= 2, `${stop.id}: ${sides.length} ways in`);
    }
});

/* the parts of it, on roads made up for the purpose */
const straight = {
  id: 'x',
  length: 400,
  stops: [],
  kindAt: () => 'via',
  at: (s, dir, side, o = {}) => Object.assign(o, { x: s, y: 0, z: 14, tx: 1, ty: 0, ground: 0, kind: 'via' }),
};
const road = (y, w, one, from = 0) => ({ P: Array.from({ length: 33 }, (_, i) => [from + i * 12, y]), z: new Array(33).fill(0), w: new Array(33).fill(w), one, rank: 3 });
test('roads that cross at the same height get a joint, a flyover does not', () => {
  const road = (P, h) => ({ P, rank: 3, w: P.map(() => 7), h: P.map(() => h), z: P.map(() => 5 + h) });
  const flat = [road([[-10, 0], [10, 0]], 0), road([[0, -10], [0, 10]], 0)]; // prettier-ignore
  assert.equal(meet(flat), 1);
  assert.deepEqual(flat.map((c) => c.P[1]), [[0, 0], [0, 0]]); // prettier-ignore
  assert.deepEqual([flat[0].w.length, flat[0].h.length, flat[0].z[1]], [3, 3, 5]);
  assert.equal(meet([road([[-10, 0], [10, 0]], 6), road([[0, -10], [0, 10]], 0)]), 0); // prettier-ignore
  const slip = [{ ...road([[-10, 0], [10, 0]], 0), rank: 1 }, road([[0, -10], [0, 10]], 0)]; // prettier-ignore
  meet(slip);
  junctions(slip);
  assert.deepEqual(slip.map((c) => c.lights.length), [1, 1]); // prettier-ignore
});
test('two carriageways draw apart to make room for a median', () => {
  const [a, b] = [road(4, 10, true), road(-5, 10, true)];
  makeRoom([a, b], [], new Axis([straight]));
  assert.ok(a.P.every((p) => p[1] >= 6.4) && b.P.every((p) => p[1] <= -6.4));
});
test('a road with two directions comes to lie with its middle under the viaduct', () => {
  const a = road(2, 14, false);
  makeRoom([a], [], new Axis([straight]));
  assert.ok(a.P.slice(2, -4).every((p) => Math.abs(p[1]) < 0.05));
});
test('streets stay joined to a road that has moved', () => {
  const a = road(4, 10, true);
  const lane = [[...a.P[10]], [120, 14], [120, 40]];
  makeRoom([a], [lane], new Axis([straight]));
  assert.deepEqual(lane[0], a.P[10].slice(0, 2));
  assert.ok(lane[1][1] > lane[0][1], 'the lane does not turn back on itself');
});
test('a road that crosses is spanned, not blocked', () => {
  const across = { P: Array.from({ length: 21 }, (_, i) => [182, -120 + i * 12]), z: new Array(21).fill(0), w: new Array(21).fill(16), one: false, rank: 4 };
  const map = new RoadMap([across]);
  const legs = place(straight, { map });
  for (let i = 0; i < legs.length; i += 3) assert.ok(Math.abs(legs[i] / 10 - 182) > 9, `a column at ${legs[i] / 10}`);
  assert.ok(legs.length > 36);
});
test('over a single carriageway the viaduct stands astride', () => {
  const map = new RoadMap([road(0, 12, true)]);
  const legs = place(straight, { map });
  for (let i = 0; i < legs.length; i += 3) assert.ok(legs[i + 1] / 10 >= 7 && legs[i + 2] / 10 <= -7);
});
