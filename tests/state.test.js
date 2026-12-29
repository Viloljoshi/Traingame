import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { packSim, restoreSim } from '../src/sim/state.js';
import { rng } from '../src/sim/random.js';

const o = { sys: 'CR', day: 0, chaos: 2, seed: 11 };
const steps = (sim, minutes) => {
  for (let i = 0; i < minutes * 120; i++) sim.step(0.5);
};
const where = (sim) => sim.trains.map((t) => [t.id, t.state, +t.p.toFixed(3), +t.v.toFixed(3), t.pax, t.si, t.stops.map((s) => s.late)]);
/** saved, written as text, and read again by a page that has just been loaded */
const again = (sim, sys = 'CR') => {
  const d = JSON.parse(JSON.stringify(packSim(sim)));
  const b = new Sim(makeNet(), trips, { ...o, ...sim.o, sys, t0: d.t / 60 });
  restoreSim(b, d, trips);
  return b;
};
test('random numbers go on where they were', () => {
  const a = rng(5);
  a();
  const b = rng(a.at());
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
});
test('a railway brought back is the same one, and goes on in exactly the same way', () => {
  const a = new Sim(makeNet(), trips, { ...o, t0: 500 });
  steps(a, 25);
  const b = again(a);
  assert.ok(a.trains.length > 40);
  assert.deepEqual(where(b), where(a));
  assert.deepEqual(b.points.crossings.filter((j) => j.owner).map((j) => [j.key, j.owner.id]).sort(), a.points.crossings.filter((j) => j.owner).map((j) => [j.key, j.owner.id]).sort()); // prettier-ignore
  assert.equal(contacts(b).size, 0);
  steps(a, 12);
  steps(b, 12);
  assert.deepEqual(where(b), where(a));
  assert.deepEqual(b.stats, a.stats);
  assert.equal(contacts(b).size, 0);
});
test('the other railways too, and in the evening', () => {
  for (const sys of ['WR', 'HB']) {
    const a = new Sim(makeNet(), trips, { ...o, sys, t0: 1110 });
    steps(a, 12);
    const b = again(a, sys);
    steps(a, 6);
    steps(b, 6);
    assert.deepEqual(where(b), where(a), sys);
  }
});
test('data that names things this version does not know is refused', () => {
  const a = new Sim(makeNet(), trips, { ...o, t0: 500 });
  const d = JSON.parse(JSON.stringify(packSim(a)));
  const load = (x) => restoreSim(new Sim(makeNet(), trips, { ...o, t0: 500 }), { ...d, ...x }, trips);
  assert.throws(() => load({ queue: [[1, 'nothing']] }), /train nothing/);
  assert.throws(() => load({ trains: [{ ...d.trains[0], stops: [] }] }), /Other stops/);
  assert.throws(() => load({ crossings: [{ key: 'x', is: {}, owner: 0, want: -1, foul: [] }] }), /points/);
});
test('trains still to come are those of the same day of the week', () => {
  for (const day of [1, 6]) {
    const a = new Sim(makeNet(), trips, { ...o, sys: 'WR', day, t0: 500 });
    steps(a, 2);
    const b = again(a, 'WR');
    assert.ok(b.queue.length > 100);
    assert.deepEqual(b.queue.map(([, t]) => [t.n, t.r, t.d]), a.queue.map(([, t]) => [t.n, t.r, t.d])); // prettier-ignore
    for (const t of b.trains) assert.ok((t.trip.d >> day) & 1, `${t.trip.n} does not run on day ${day}`);
  }
});
