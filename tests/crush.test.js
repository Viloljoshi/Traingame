// The rush at Dadar: the crowd keeps the trains standing, and the fast ones behind close up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips, contacts } from './helpers.js';
import { Sim, Train } from '../src/sim/traffic.js';
import { dawdle } from '../src/sim/timekeeping.js';
import { crushAt } from '../src/sim/nodes.js';

const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
/** how the fast locals of one direction come in to a station within some minutes, once the traffic has settled */
function into({ sys, code, dir, from, minutes, seed }) {
  const sim = new Sim(net(), trips, { sys, day: 1, t0: from - 30, chaos: 1, seed });
  const seen = new Map();
  let touched = 0;
  for (let i = 0; i < (minutes + 30) * 120; i++) {
    sim.step(0.5);
    if (i % 40 === 0) touched += contacts(sim).size;
    if (sim.t < from * 60) continue;
    for (const t of sim.trains) {
      const k = t.dir === dir && t.trip.f ? t.stops.findIndex((s) => s.c === code) : -1;
      if (k < 1 || t.si > k) continue;
      const o = seen.get(t) || { near: 0, caution: 0, stood: 0, at: 0 };
      seen.set(t, o);
      if (t.si === k && t.state === 'dwell') o.at += 0.5;
      else if (t.stops[k].p - t.p < 5000) {
        o.near += 0.5;
        if (sim.aspect(t, t.sg) < 3) o.caution += 0.5;
        if (t.v < 0.3) o.stood += 0.5;
      }
    }
  }
  return { seen: [...seen.values()].filter((o) => o.at && o.near > 100), sim, touched };
}
for (const o of [
  // platforms 12 and 11 share the fast trains there, so fewer have to wait: 39 of 76 over five days, 56 of 72 with one platform
  { sys: 'CR', code: 'DR', dir: -1, from: 8 * 60 + 20, minutes: 60, seed: 3, outside: 1 / 3 },
  { sys: 'WR', code: 'DDR', dir: -1, from: 8 * 60 + 20, minutes: 60, seed: 3, outside: 1 / 2 },
])
  test(`${o.sys}: in the morning rush the fast locals queue on their way into Dadar, and still get through`, () => {
    const { seen, sim, touched } = into(o);
    assert.ok(seen.length >= 12, `${seen.length} fast trains`);
    assert.ok(middle(seen.map((x) => x.at)) >= 60, 'the crowd takes its time');
    assert.ok(middle(seen.map((x) => x.caution / x.near)) > 0.6, 'the train ahead is close: mostly yellow signals');
    assert.ok(seen.filter((x) => x.stood > 15).length >= seen.length * o.outside, 'many of them have to stand outside');
    assert.ok(Math.max(...seen.map((x) => x.stood)) < 600);
    assert.ok(sim.stats.delaySum / sim.stats.stops < 240, 'the railway keeps running');
    assert.equal(touched, 0);
  });
test('only those who travel with the crowd meet it, and only where everybody changes', () => {
  const always = () => 1;
  const [up, down] = [-1, 1].map((dir) => ({ sys: 'CR', dir }));
  assert.ok(crushAt('DR', up, 9 * 3600, always) > 60);
  assert.equal(crushAt('DR', down, 9 * 3600, always), 0);
  assert.ok(crushAt('DR', down, 18 * 3600, always) > 60);
  assert.equal(crushAt('DR', up, 18 * 3600, always), 0);
  assert.equal(crushAt('VK', up, 9 * 3600, always), 0);
});
test('an early fast local closes up before Dadar, but not when a late train presses from behind; one that only stands at its platform does not press', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 1, t0: 480, chaos: 0, seed: 3 });
  // both on the fast line there: a train that calls at Matunga is on the slow one
  const [first, second] = trips.filter(
    (t) =>
      t.sys === 'CR' && t.f && t.k === 'L' && t.dir < 0 && t.d & 2 && t.s.some(([c]) => c === 'DR') && t.s.some(([c]) => c === 'CLA') && !t.s.some(([c]) => c === 'MTN'),
  );
  const place = (trip, code, before, more) => {
    const t = Object.assign(new Train(sim, trip), { v: 10, state: 'run' }, more);
    const k = t.stops.findIndex((s) => s.c === code);
    return Object.assign(t, { si: k, p: t.stops[k].p - before });
  };
  const ahead = place(first, 'DR', 2500);
  const now = ahead.next().a - 480;
  const speed = (behind) => {
    sim.trains = [ahead, ...behind];
    sim.mark();
    return dawdle(ahead, now, true);
  };
  assert.ok(speed([]) < 15);
  const late = place(second, 'DR', 3600);
  for (const s of late.stops) Object.assign(s, { a: now - 600, d: now - 600 });
  assert.equal(speed([late]), Infinity);
  const boarding = place(second, 'DR', 3600, { state: 'dwell' });
  for (const s of boarding.stops) Object.assign(s, { a: now - 90, d: now + 30 });
  assert.ok(speed([boarding]) < 15, 'it came 90 seconds ago and is due out in 30');
});
test('a train that has ended its run and still stands at its platform behind does not press', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 1, t0: 480, chaos: 0, seed: 3 });
  const fast = trips.filter(
    (t) => t.sys === 'CR' && t.f && t.k === 'L' && t.dir < 0 && t.d & 2 && ['DR', 'CLA'].every((c) => t.s.some(([x]) => x === c)) && !t.s.some(([c]) => c === 'MTN'),
  );
  const [ahead, done] = fast.slice(0, 2).map((trip) => new Train(sim, trip));
  const k = ahead.stops.findIndex((s) => s.c === 'DR');
  Object.assign(ahead, { si: k, p: ahead.stops[k].p - 2500, v: 10, state: 'run' });
  Object.assign(done, { p: done.stops.find((s) => s.c === 'DR').p - 3200, v: 0, state: 'dwell', si: done.stops.length });
  sim.trains = [ahead, done];
  sim.mark();
  assert.equal(done.next(), undefined);
  assert.ok(dawdle(ahead, ahead.next().a - 480, true) < Infinity, 'it still uses up its time');
});
