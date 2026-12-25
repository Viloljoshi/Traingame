import test from 'node:test';
import assert from 'node:assert/strict';
import { Player, NOTCHES } from '../src/game/player.js';
import { Notching, Pilot, stopCurve } from '../src/game/handle.js';
import { Sim } from '../src/sim/traffic.js';
import { net, trips } from './helpers.js';

const N = net();
const DT = 1 / 30;
/** one trip with nothing else on the line */
function ride(trip, options) {
  const day = [0, 1, 2, 3, 4, 5, 6].find((d) => (trip.d >> d) & 1);
  const sim = new Sim(N, [trip], { sys: trip.sys, day, t0: trip.s[0][1] - 0.3, chaos: 0, skip: trip.n, seed: 5, wet: options.wet });
  return { sim, p: new Player(sim, trip, { cars: trip.c, ...options }) };
}
/** lets the autopilot take whole trips; returns metres off the mark at each stop, handle movements, most km/h over the limit */
function journeys({ stops, every, ...options }) {
  const off = [];
  let [moves, over] = [0, 0];
  for (const trip of trips.filter((t) => t.s.length > 6).filter((_, i) => i % every === 0)) {
    if (off.length >= stops) break;
    const { sim, p } = ride(trip, { auto: true, ...options });
    let side = 0;
    for (let i = 0; i < 7200 / DT && !p.finished; i++) {
      sim.step(DT);
      p.update(DT, {});
      p.events.length = 0;
      over = Math.max(over, p.t.v * 3.6 - p.limit);
      const now = Math.sign(Math.round(p.lever * 20));
      if (now !== side) moves++;
      side = now;
    }
    assert.ok(p.finished, `${trip.n} never arrived`);
    assert.equal(p.score.missed + p.score.spad, 0, trip.n);
    off.push(...p.score.accuracy);
  }
  return { off, moves: moves / off.length, over };
}

for (const [rake, feel, wet, every] of [
  ['siemens', 'quick', false, 61],
  ['jessop', 'real', true, 83],
  ['bhelac', 'quick', true, 71],
])
  test(`the autopilot stops within two metres every time: ${rake}, ${feel}, ${wet ? 'wet' : 'dry'}`, () => {
    const { off, moves, over } = journeys({ rake, feel, wet, every, stops: 60 });
    assert.ok(off.length >= 60);
    assert.ok(Math.max(...off) < 2, String(Math.max(...off)));
    assert.ok(moves < 16, `the handle goes to and fro ${moves} times a stop`);
    assert.ok(over < 3, `${over} km/h over`);
  });

const TRIP = trips.find((t) => t.n === '96201');
const steps = (p, sim, secs, keys = {}) => {
  for (let i = 0; i < secs / DT; i++) {
    sim.step(DT);
    p.update(DT, keys);
  }
};
test('brakes shut off power at once and take hold in one go when the key is held', () => {
  const { sim, p } = ride(TRIP, { rake: 'siemens' });
  p.doors = false;
  p.t.v = 20;
  p.lever = 1;
  steps(p, sim, 2);
  assert.ok(p.power > 0.9);
  steps(p, sim, 1.2, { s: true });
  assert.equal(p.lever, -1);
  assert.equal(p.power, 0);
  steps(p, sim, 1.4, { s: true });
  assert.ok(p.brake > p.t.rake.brake * 0.97);
});
test('one tap is one notch, and power goes to nothing before the brake', () => {
  const h = new Notching();
  assert.equal(h.step(1, 0, DT), 1);
  assert.equal(h.step(1, 1, DT), 1);
  h.step(0, 1, DT);
  assert.equal(h.step(-1, 3, DT), 0);
  h.step(0, 0, DT);
  assert.equal(h.step(-1, 0, DT), -1);
});
test('a held key stops at the last notch', () => {
  const h = new Notching();
  let n = 0;
  for (let i = 0; i < 90; i++) n = h.step(1, n, DT);
  assert.equal(n, NOTCHES);
  for (let i = 0; i < 90; i++) n = h.step(-1, n, DT);
  assert.equal(n, -NOTCHES);
});
test('emergency: held until the stand, let go with power, and heard once', () => {
  const { sim, p } = ride(TRIP, { rake: 'siemens' });
  p.t.v = 12;
  p.emergency = true;
  p.emit('dump');
  steps(p, sim, 1);
  assert.equal(p.vents, 1);
  assert.ok(!p.events.some((e) => e.type === 'dump'));
  assert.ok(p.brake > p.t.rake.emerg * 0.97);
  steps(p, sim, 14);
  assert.equal(p.t.v, 0);
  assert.ok(p.emergency);
  steps(p, sim, 0.1, { w: true });
  assert.ok(!p.emergency);
});
test('the stopping curve ends at nothing and never climbs towards the mark', () => {
  assert.equal(stopCurve(0), 0);
  for (let d = 0.5; d < 900; d += 0.5) assert.ok(stopCurve(d) > stopCurve(d - 0.5));
});
test('the pilot does not hunt while the limit falls towards a stop', () => {
  const pilot = new Pilot();
  const rake = { brake: 1 };
  let [lever, d, moves, side] = [0, 430, 0, 0];
  while (d > 200) {
    lever = pilot.step(rake, 13, stopCurve(d), lever, DT);
    d -= 13 * DT;
    const now = Math.sign(Math.round(lever * 20));
    if (now !== side) moves++;
    side = now;
  }
  assert.ok(moves <= 3, String(moves));
});
