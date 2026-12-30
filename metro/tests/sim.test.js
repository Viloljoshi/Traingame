import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { linesOf } from '../src/sim/line.js';
import { rakeOf } from '../src/sim/rakes.js';
import { Service } from '../src/sim/service.js';
import { Player } from '../src/sim/player.js';
import { Demand, headway, departures, roadShare, bustle } from '../src/sim/demand.js';
import { limitAt } from '../src/sim/profile.js';

const lines = linesOf(JSON.parse(fs.readFileSync(new URL('../../public/metro/net.json', import.meta.url))));
const gapOf = (x, a) => (a.s - x.s) * x.dir - (x.half ?? x.trip.half) - (a.half ?? a.trip.half);

test('trains run closest together in the peak and thin out at night and on Sunday', () => {
  for (const id of Object.keys(lines)) {
    assert.ok(headway(id, 1, 9.2 * 3600) < headway(id, 1, 13 * 3600));
    assert.ok(headway(id, 1, 13 * 3600) <= headway(id, 1, 22.6 * 3600));
    assert.ok(departures(id, 6, 1).length < departures(id, 1, 1).length);
  }
});
test('Line 3 runs about as many trains as it does in reality', () => {
  const n = departures('3', 1, 1).length + departures('3', 1, -1).length;
  assert.ok(Math.abs(n - 337) < 40, String(n));
});
test('roads are fullest in the evening and quiet before dawn', () => {
  assert.ok(roadShare(1, 18.5 * 3600) > 0.9 && roadShare(1, 3.5 * 3600) < 0.15 && roadShare(6, 9 * 3600) < roadShare(1, 9 * 3600));
});
test('the morning runs towards the offices and the evening back', () => {
  const d = new Demand(lines[1]);
  const peak = (h, dir) => Math.max(...d.flows(1, h * 3600, dir).load);
  assert.ok(peak(9, 1) > 0.9 || peak(9, -1) > 0.9);
  assert.ok(peak(9, 1) / peak(9, -1) > peak(18.5, 1) / peak(18.5, -1) !== peak(9, 1) < peak(9, -1));
  assert.ok(bustle(1, 9.5 * 3600) > bustle(6, 9.5 * 3600));
});
test('two hours of the morning peak on every line without two trains ever touching', () => {
  for (const line of Object.values(lines)) {
    const s = new Service(line, 1);
    s.reset(8 * 3600);
    assert.ok(s.trains.length > 3, line.id);
    for (let t = 0; t < 7200; t += 0.5) {
      s.step(0.5);
      if (t % 5) continue;
      for (const dir of [1, -1]) {
        const mine = s.trains.filter((x) => x.dir === dir && !x.rest).sort((a, b) => (b.s - a.s) * dir);
        mine.forEach((x, i) => i && assert.ok(gapOf(x, mine[i - 1]) > 5, `${line.id} ${s.t} ${gapOf(x, mine[i - 1])}`));
      }
    }
    const resting = s.trains.filter((x) => x.rest);
    assert.ok(resting.length <= 2, `${line.id}: ${resting.length} left in the turnbacks`);
  }
});
test('a train held up holds up the ones behind it', () => {
  const s = new Service(lines[1], 1);
  s.reset(9 * 3600);
  const b = s.book(1, lines[1].stops[6].c, 9 * 3600);
  s.reset(b.t);
  s.give(1, b.k);
  s.player = new Player(lines[1], rakeOf('1'), { s: b.call.stop.s, dir: 1 });
  for (let i = 0; i < 2400; i++) s.step(0.5);
  const behind = s.trains.filter((x) => x.dir === 1 && x.s < s.player.s && !x.rest);
  assert.ok(behind.length > 2);
  for (const x of behind) assert.ok(gapOf(x, s.player) > 20);
});
const drive = (p, seconds, until) => {
  for (let t = 0; t < seconds; t += 0.05) {
    p.step({ dt: 0.05 });
    if (until?.()) return t;
  }
  return seconds;
};
test('the automatic driver stops on the mark at every station and keeps to the limits', () => {
  for (const id of ['1', '3', '7']) {
    const line = lines[id];
    const p = new Player(line, rakeOf(line.stops[0].l), { s: line.stops[0].s, dir: 1 });
    for (const stop of line.stops.slice(0, 8)) {
      drive(p, 260, () => p.v === 0 && !p.go);
      assert.ok(Math.abs(p.s - stop.s) < 0.6, `${id} ${stop.en}: ${(p.s - stop.s).toFixed(2)}`);
      assert.equal(p.openDoors(p.doorSide(stop)), null);
      drive(p, 5);
      p.closeDoors();
      drive(p, 4);
      assert.ok(p.depart());
      drive(p, 20, () => {
        assert.ok(p.v <= limitAt(p.limit, p.front, 1) + 0.6, `${id} too fast`);
        assert.ok(!p.emergency);
      });
    }
  }
});
test('a person at the handle has no speed limit, and is still kept off the train ahead', () => {
  for (const id of ['1', '3', '8']) {
    const p = new Player(lines[id], rakeOf(lines[id].stops[0].l), { s: lines[id].stops[1].s, dir: 1 });
    p.setMode('ATP');
    p.notch = 1;
    let most = 0;
    drive(p, 90, () => {
      most = Math.max(most, p.v * 3.6);
      assert.ok(!p.emergency && !p.alarm, `${id} was held back at ${Math.round(p.v * 3.6)} km/h`);
    });
    assert.ok(most > p.rake.maxV + 10 && most < p.rake.maxV * 1.5, `${id}: ${most}`);
    const tail = p.front + 700;
    for (let i = 0; i < 1600; i++) p.step({ dt: 0.05, ahead: tail - p.front });
    assert.ok(p.front < tail && !p.crashed, `${id} ran into the train ahead`);
  }
});
test('the protection stops a train before the end of the track, and doors stay shut on the wrong side', () => {
  const p = new Player(lines[1], rakeOf('1'), { s: lines[1].stops[2].s, dir: 1 });
  assert.equal(p.openDoors('right'), 'wrong side');
  p.setMode('ATP');
  p.notch = 1;
  let tripped = false;
  drive(p, 600, () => {
    tripped ||= p.emergency;
  });
  assert.ok(tripped);
  assert.ok(p.front < lines[1].length, 'through the buffers');
});
test('a train in the turnback changes ends and comes out on the other track', () => {
  for (const id of ['1', '3', '7', '8']) {
    const line = lines[id];
    const p = new Player(line, rakeOf(line.stops[0].l), { s: line.stops.at(-1).s, dir: 1 });
    p.served = line.stops.at(-1);
    assert.ok(p.depart());
    drive(p, 200, () => p.v === 0 && !p.go);
    assert.ok(p.changeEnds(), `${id} cannot change ends at ${p.s}, line ${line.length}`);
    assert.ok(p.side < -0.99, `${id} side ${p.side}`);
    assert.ok(p.depart());
    drive(p, 200, () => p.v === 0 && !p.go);
    assert.ok(Math.abs(p.s - line.stops.at(-1).s) < 0.6, `${id} ${p.s - line.stops.at(-1).s}`);
    assert.ok(p.side > 0.99);
  }
});
