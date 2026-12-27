// Trains and points: nobody stands past the signal that guards the next points, nobody shares a platform track, and points are given back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net as makeNet, trips, contacts } from './helpers.js';
import { Sim, Train } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';

for (const sys of ['CR', 'WR', 'HB'])
  test(`${sys}: no train stands past the signal guarding its next points, and all of it stands on track`, () => {
    const sim = new Sim(makeNet(), trips, { sys, day: 0, t0: 200, chaos: 0, seed: 5 });
    for (const trip of trips.filter((t) => t.sys === sys)) {
      const train = new Train(sim, trip);
      const first = train.path.pc[0];
      assert.ok(train.stops[0].p - train.len >= first.p0 - first.s0, `${trip.n} hangs over the end of the track`);
      const last = train.path.pc.at(-1);
      const rail = last.p0 + last.line.len - last.s0;
      assert.ok(train.stops.at(-1).p <= rail + 1, `${trip.n} ends ${(train.stops.at(-1).p - rail).toFixed(0)} m beyond the rails`);
      for (const { p } of train.stops)
        for (const q of train.path.jn) assert.ok(p <= (q.sig ? q.sig.p : q.p - 60) + 1 || p >= q.p + q.j.bl, `${trip.n} stands on ${q.j.key}`);
    }
  });
test('every train through a line that ends before Kalyan is given a platform track there', () => {
  for (const t of trips.filter((q) => q.sys === 'CR' && q.dir > 0)) {
    const i = t.l.findIndex((l) => l[0] === 'C_D5');
    if (i < 0 || !t.l[i + 1]?.[0] || t.l[i + 1][1] !== 'KYN') continue;
    assert.ok(!t.l[i + 1][2], `${t.n} would run on past the end of the 5th line`);
  }
});
for (const [sys, t0] of [
  ['CR', 838],
  ['WR', 712],
  ['HB', 1010],
])
  test(`${sys} from ${t0}: no two trains touch, no platform track holds two, and no train waits longer than a quarter of an hour`, () => {
    const sim = new Sim(makeNet(), trips, { sys, day: 0, t0, chaos: 0, seed: 5 });
    let longest = 0;
    for (let i = 0; i < 40 * 120; i++) {
      sim.step(0.5);
      if (i % 30) continue;
      for (const t of sim.trains) longest = Math.max(longest, t.stuck);
      for (const l of sim.lines)
        if (l.loop && l.id[2] === 'D') assert.ok(new Set([...l.tr, ...l.twin.tr].filter((q) => q.a < l.len).map((q) => q.t)).size < 2, `two trains in ${l.id}`);
      assert.deepEqual([...contacts(sim)], []);
    }
    assert.ok(longest < 900, `${longest} s`);
  });

test('no train runs into the platform the player starts from', () => {
  const trip = trips.find((t) => t.n === '95905'); // 95906 comes in to the same platform in the same minute
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: trip.s[0][1] - 6, chaos: 0, skip: trip.n, seed: 5 });
  for (let i = 0; i < 600; i++) sim.step(0.5);
  const player = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, startStop: 0 });
  for (let i = 0; i < 1800 && !player.crashed; i++) {
    sim.step(0.1);
    player.update(0.1, {});
  }
  assert.equal(player.crashed, null);
});

test('two trains facing each other never both get the single track beyond Karjat', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 200, chaos: 0, seed: 5 });
  const facing = ['96001', '96002'].map((n) => {
    const train = new Train(
      sim,
      trips.find((t) => t.n === n),
    );
    const q = train.path.jn.find((x) => sim.ontoSingle(x.j));
    return Object.assign(train, { p: q.sig.p - 5, v: 0, state: 'run', q });
  });
  sim.trains = facing;
  for (const t of facing) t.sync();
  sim.mark();
  for (const t of facing) sim.points.serve(t);
  assert.ok(facing.filter((t) => t.q.j.owner === t).length < 2);
});

test('a signal that leads over points never shows green', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'WR', day: 0, t0: 500, chaos: 0, seed: 5 });
  let seen = 0;
  for (let i = 0; i < 2400; i++) {
    sim.step(0.5);
    for (const t of sim.trains) {
      const asp = sim.aspect(t, t.sg);
      const next = t.path.sig[t.sg + 1];
      if (next) assert.ok(next.j ? asp <= sim.aspect(t, t.sg + 1) + 1 : true, `${t.id} gets no warning of the points at the signal after`);
      if (!t.path.sig[t.sg]?.j) continue;
      assert.ok(asp < 2, `${t.id} is shown ${asp}`);
      seen += asp;
    }
  }
  assert.ok(seen > 50);
});
