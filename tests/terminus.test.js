import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/game/player.js';
import { Sim } from '../src/sim/traffic.js';
import { net, trips } from './helpers.js';

/** a player's train put down shortly before its last station; short: metres it stops before the mark */
function lastStop(rake, short = 0) {
  const trip = trips.find((t) => t.k === 'L' && t.sys === 'CR' && t.to === 'KYN' && t.s[0][1] > 600);
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: trip.s[0][1], chaos: 0, seed: 5 });
  const p = new Player(sim, trip, { rake, cars: 12 });
  const t = p.t;
  t.si = t.stops.length - 1;
  t.state = 'run';
  t.p = t.stops.at(-1).p - short;
  t.v = 0;
  t.pax = 1800;
  const events = [];
  const go = (secs) => {
    for (let i = 0; i < secs * 10; i++) {
      p.stations(0.1, t.state === 'dwell');
      sim.t += 0.1;
      events.push(...p.events.splice(0).map((e) => e.type));
    }
  };
  return { p, t, go, events };
}

test('the run ends at the last station once everybody has got off, and not before', () => {
  const { p, t, go, events } = lastStop('siemens');
  go(3);
  assert.equal(t.state, 'dwell');
  assert.ok(!p.finished && t.pax > 0 && t.pax < 1800);
  go(100);
  assert.ok(p.finished);
  assert.equal(t.pax, 0);
  assert.equal(events.filter((e) => e === 'finish').length, 1);
});
test('a train that stops short at the last station still ends its run', () => {
  const { p, go } = lastStop('siemens', 110);
  go(4);
  assert.ok(!p.finished);
  go(120);
  assert.ok(p.finished);
});
test('on an AC train nobody gets off until the doors are opened', () => {
  const { p, t, go } = lastStop('bhelac');
  go(120);
  assert.ok(!p.finished);
  assert.ok(t.pax > 0);
  p.toggleDoors();
  go(100);
  assert.ok(p.finished);
});
