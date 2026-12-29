// On some mornings an express from the Karjat side is late and comes up among the locals from Badlapur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { lateToday, mayBeLate } from '../src/sim/lateness.js';

const today = trips.filter((t) => t.sys === 'CR' && t.d & 1);

test('some expresses are late in the morning and in the evening, both ways, others are not, and never a local', () => {
  const able = new Map(today.filter(mayBeLate).map((t) => [t.n, t]));
  const evening = (t) => t.s[0][1] % 1440 > 960;
  for (const dir of [1, -1])
    for (const late of [true, false]) assert.ok([...able.values()].filter((t) => t.dir === dir && evening(t) === late).length > 10, `${dir} ${late}`);
  const count = { 1: 0, '-1': 0 };
  for (let seed = 1; seed <= 40; seed++)
    for (const [n, s] of lateToday(today, seed, 1)) {
      const t = able.get(n);
      assert.ok(t, n);
      count[t.dir]++;
      assert.ok(s >= 3 * 60 && s <= (t.dir < 0 ? 45 : 20) * 60, `${n}: ${s} s`);
    }
  const share = (dir) => count[dir] / 40 / [...able.values()].filter((t) => t.dir === dir).length;
  assert.ok(share(-1) > 0.55 && share(-1) < 0.75, `${share(-1)}`);
  assert.ok(share(1) > 0.25 && share(1) < 0.45, `${share(1)}`);
});
test('the same day of the same game is late in the same way, other days are not', () => {
  assert.deepEqual(lateToday(today, 9, 1), lateToday(today, 9, 1));
  assert.notDeepEqual(lateToday(today, 9, 1), lateToday(today, 10, 1));
  assert.equal(lateToday(today, 9, 0).size, 0);
});
test('a late express comes that much later and says so', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 300, chaos: 1, seed: 3 });
  const plain = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 300, chaos: 0, seed: 3 });
  const [n, late] = [...sim.behind].find(([k]) => sim.queue.some(([, t]) => t.n === k));
  const at = (s) => s.queue.find(([, t]) => t.n === n)[0];
  assert.equal(Math.round(at(sim) - at(plain)), late);
});
test('an express from Pune reaches Karjat although a local is far down the branch to Khopoli', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 385, chaos: 1, seed: 1 });
  let seen = false;
  let touched = 0;
  for (let i = 0; i < 40 * 120 && !(seen && i > 34 * 120); i++) {
    sim.step(0.5);
    if (i % 40 === 0) touched += contacts(sim).size;
    seen ||= sim.trains.some((t) => t.id === '22144');
  }
  assert.ok(sim.behind.get('22144') > 0, 'late on this day');
  assert.ok(seen, 'it never came');
  assert.equal(touched, 0);
});
