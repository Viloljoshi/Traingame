import test from 'node:test';
import assert from 'node:assert/strict';
import { workedBy1010 } from '../src/sim/rake1010.js';
import { Sim, Train } from '../src/sim/traffic.js';
import { unitOf } from '../src/world/rolling/service.js';
import { net as makeNet, trips } from './helpers.js';

const today = trips.filter((t) => t.sys === 'CR' && t.d & 1);
const trip = (n) => trips.find((t) => t.n === n);

test('rake 1010 runs at times, only from Badlapur, only in the morning and the evening', () => {
  const days = Array.from({ length: 200 }, (_, seed) => [...workedBy1010(today, seed)]);
  assert.ok(days.some((d) => !d.length) && days.some((d) => d.length === 2));
  const all = new Set(days.flat());
  assert.ok(all.size > 10, `${all.size} different trains`);
  for (const n of all) {
    const [code, min] = trip(n).s[0];
    assert.equal(code, 'BUD');
    assert.ok(min < 11 * 60 || (min >= 16 * 60 && min < 21.5 * 60), `${n} at ${min}`);
  }
});

test('the player gets it now and then, and nobody else carries its number', () => {
  const own = '95206';
  const mine = Array.from({ length: 300 }, (_, seed) => workedBy1010(today, seed, own).has(own)).filter(Boolean).length;
  assert.ok(mine > 60 && mine < 140, `${mine} of 300`);
  const seed = Array.from({ length: 50 }, (_, i) => i).find((s) => workedBy1010(today, s, own).has(own));
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 500, chaos: 0, skip: own, seed });
  assert.equal(unitOf(new Train(sim, trip(own), { rake: 'siemens' })), 1010);
  assert.notEqual(unitOf(new Train(sim, trip(own), { rake: 'bombardier' })), 1010);
  for (const t of trips) if (!sim.by1010.has(t.n)) assert.notEqual(unitOf({ id: t.n, rakeId: 'siemens' }), 1010);
});
