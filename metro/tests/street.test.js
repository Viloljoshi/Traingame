// Street life: pavements keep clear of roads, columns and stations, and are fuller at the right hours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { linesOf, interchanges } from '../src/sim/line.js';
import { green, roadsOf } from '../src/sim/traffic.js';
import { crowding, custom, footfall, isOpen } from '../src/world/street/numbers.js';
import { Clear, Ways } from '../src/world/street/clear.js';
import { Piece, PIECE, RoadIndex, kerbRoom, piecesNear } from '../src/world/street/roadside.js';
import { THINGS, bandOf, furnish, slant } from '../src/world/street/things.js';
import { planters } from '../src/world/street/medians.js';
import { tileInto } from '../src/world/street/town.js';
import { Walkers } from '../src/world/street/walkers.js';

const read = async (f) => JSON.parse(await readFile(new URL(`../../public/metro/${f}`, import.meta.url)));
const [data, net, piers] = await Promise.all([read('roads.json'), read('net.json'), read('piers.json')]);
const lines = linesOf(net);
const roads = roadsOf(data);
const H = 3600;
const groundOf = (line) => (x, y) => {
  let best = [Infinity, 0];
  for (const q of line.stops) {
    const p = line.at(q.s, 1, 0);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best[0]) best = [d, p.ground];
  }
  return best[1];
};
/** surveyed and furnished pavements round one station */
function around(id, code, r = 260) {
  const line = lines[id];
  const stop = line.stops.find((q) => q.c === code) || line.stops[6];
  const at = line.at(stop.s, 1, 0);
  const index = new RoadIndex();
  for (const [road] of piecesNear(roads, at.x, at.y, r + 200)) index.add(road);
  const ways = new Ways({ lines, piers, groups: interchanges(lines), ground: groundOf(line) });
  ways.around(at.x, at.y, true);
  const pieces = [];
  const near = [...piecesNear(roads, at.x, at.y, r)];
  // the ground is that of the road itself: this test is not about flyovers
  for (const [road, k] of near)
    for (const side of [1, -1]) {
      const piece = new Piece(road, side, k);
      piece.survey({ index, clear: ways.clear, ground: () => piece.z[0] });
      const p = piece.at(piece.n / 2, piece.kerb);
      furnish(piece, { near: ways.toStation(p.x, p.y), blocked: (x, y, m) => ways.clear.hit(x, y, m) || !!index.at(x, y, m, road) });
      pieces.push(piece);
    }
  return { pieces, index, ways, at, line };
}
const places = [around('4', 'MJW'), around('1', 'AND'), around('7', 'JGE')];

test('more people at rush hours than at night, fewer on Sundays and in the rain', () => {
  assert.ok(footfall(1, 9 * H, false) > 5 * footfall(1, 3 * H, false));
  assert.ok(footfall(6, 9 * H, false) < footfall(1, 9 * H, false));
  assert.ok(footfall(1, 9 * H, true) < footfall(1, 9 * H, false));
  assert.ok(crowding(1, 9 * H, false, 20) > 2.5 * crowding(1, 9 * H, false, 400));
  for (let h = 0; h < 48; h += 0.25) assert.ok(footfall(2, h * H, false) >= 0 && footfall(2, h * H, false) <= 1.1);
});
test('stalls keep their hours', () => {
  assert.ok(isOpen('snack', 19 * H) && !isOpen('snack', 3 * H));
  assert.ok(isOpen('chai', 7 * H) && !isOpen('coconut', 21 * H));
  assert.equal(custom('fruit', 1, 4 * H, false), 0);
  assert.ok(custom('bus', 1, 9 * H, false) > custom('bus', 1, 13 * H, false));
});
test('a box is hit inside and beside it, not further off', () => {
  const c = new Clear();
  c.box(100, 100, Math.PI / 2, 5, 1);
  assert.ok(c.hit(100, 104, 0.2) && c.hit(101.3, 100, 0.5));
  assert.ok(!c.hit(104, 100, 0.5) && !c.hit(100, 107, 0.5));
});
test('houses and lanes of a tile are in the way', () => {
  const c = new Clear();
  tileInto({ b: [[90, 0, 0, 5, 0, 0, 100, 0, 100, 100, 0, 100]], f: [1, 500, 500, 0, 100, 80, 90, 0, 3], r: [[60, 0, 800, 0, 800, 1000]] }, 1000, 2000, c);
  assert.ok(c.hit(1005, 2000, 0.2) && c.hit(1050, 2050, 0.2) && c.hit(1080, 2050, 0.2));
  assert.ok(!c.hit(1030, 2030, 0.5));
});
test('no pavement on a carriageway, in a column or in a stair', () => {
  for (const { pieces, index, ways } of places) {
    let metres = 0;
    for (const p of pieces)
      for (let i = 0; i < p.n; i++) {
        if (!p.ok[i]) continue;
        metres += 2;
        for (const off of [p.lo[i], p.hi[i]]) {
          const q = p.at(i, off);
          assert.equal(index.at(q.x, q.y, -0.05), null, `on a road at ${q.x} ${q.y}`);
          assert.ok(!ways.clear.hit(q.x, q.y, -0.35), 'in a column');
        }
      }
    assert.ok(metres > 500, `only ${metres} m of pavement`);
  }
});
test('things stand clear of lanes, columns, stations and one another', () => {
  for (const { pieces, index, ways } of places) {
    const all = pieces.flatMap((p) => p.things.map((t) => ({ ...t, p })));
    assert.ok(all.length > 60, `only ${all.length} things`);
    for (const t of all) {
      const { road } = t.p;
      assert.equal(index.at(t.x, t.y, 0.1, road), null, `${t.kind} on another road`);
      assert.ok(!ways.clear.hit(t.x, t.y, 0.1), `${t.kind} in a column`);
      for (const [i] of road.lights) assert.ok(Math.abs(road.d[i] - t.p.d[Math.round(t.i)]) > 12, `${t.kind} at a junction`);
    }
    for (const p of pieces)
      for (const a of p.things)
        for (const b of p.things)
          if (a !== b && THINGS[a.kind].back === THINGS[b.kind].back && !['bike', 'scooter'].includes(a.kind) && !['bike', 'scooter'].includes(b.kind))
            assert.ok(Math.abs(a.i - b.i) * 2 > (THINGS[a.kind].len + THINGS[b.kind].len) / 2 - 0.3, `${a.kind} in ${b.kind}`);
  }
});
test('parked vehicles leave the lanes to the traffic', () => {
  for (const road of roads.slice(0, 600)) {
    const room = kerbRoom(road);
    for (const side of [1, -1])
      for (const kind of ['auto', 'hatch', 'suv', 'snack']) {
        const band = bandOf(kind, { wide: 1.5, room: room[side] });
        if (band) assert.ok(band[0] >= -room[side] - 1e-9 && band[1] < 0.7);
      }
  }
  assert.equal(slant(0), 0);
  assert.ok(slant(1.8) > slant(0.7));
});
test('the same place always has the same things', () => {
  const [a, b] = [around('1', 'AND', 120), around('1', 'AND', 120)];
  const list = (w) => w.pieces.flatMap((p) => p.things.map((t) => `${t.kind} ${t.x.toFixed(2)} ${t.y.toFixed(2)}`));
  assert.deepEqual(list(a), list(b));
});
test('planters stand under the viaduct, never on a lane', () => {
  let n = 0;
  for (const id of ['4', '7', '1', '2']) {
    const { index, at } = around(id, '', 300);
    for (const q of planters(lines[id], piers[id], { index, ground: () => 0 }, at.x, at.y, 300)) {
      n++;
      const road = index.at(q.x, q.y, 0.2);
      assert.ok(!road || (road.pier && !road.one));
    }
  }
  assert.ok(n > 4, `${n} planters`);
});
test('people keep to the pavement and cross only when the traffic is held', () => {
  const { pieces, index, at } = places[1];
  const W = new Walkers({ index, most: 500, random: seeded(3) });
  const t0 = 18.5 * H;
  for (const p of pieces) W.open(p, 60);
  W.settle(1, t0, false, at.x, at.y);
  assert.ok(W.count > 60, `${W.count} people`);
  let crossed = 0;
  for (let k = 0; k < 1500; k++) {
    W.step(0.1, t0 + k * 0.1, at.x, at.y);
    W.each((w) => {
      const road = index.at(w.x, w.y, -0.3);
      if (!road) return;
      assert.ok(
        w.cross,
        `on a road without crossing it: ${w.i} of ${w.strip}, off ${w.off - w.piece.kerb}, own ${road === w.piece.road}, lo ${w.piece.lo[Math.round(w.i)] - w.piece.kerb}`,
      );
      crossed++;
      const light = w.cross.lights.find((l) => l.road === road);
      if (light) assert.ok(!green(light.id, light.phase, t0 + k * 0.1), 'crosses while the cars have green');
    });
  }
  assert.ok(crossed > 100, `${crossed} steps on crossings`);
});
test('pieces cover a road without gaps', () => {
  const road = roads.find((r) => r.length > 900);
  const list = Array.from({ length: Math.ceil(road.length / PIECE) }, (_, k) => new Piece(road, 1, k));
  for (let k = 1; k < list.length; k++) assert.ok(Math.abs(list[k].d[0] - list[k - 1].d[list[k - 1].n - 1]) < 0.1);
});
function seeded(s) {
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
