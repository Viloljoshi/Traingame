// A delay is handed on: whoever is behind it, or needs the rake that is held up, runs late. Nobody disappears.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips, contacts } from './helpers.js';
import { Sim, Train } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';
import { packSim, restoreSim } from '../src/sim/state.js';
import { facesAnother, inEachOthersWay } from '../src/sim/branch.js';
import { awaited, outAt } from '../src/sim/empties.js';
import { rakeBefore } from '../src/sim/turnaround.js';

const at = (h, m = 0) => h * 60 + m;
const of = (n) => trips.find((t) => t.n === n);
const finished = (t) => t.si >= t.stops.length - 1;

/** holds the next local that stands at a station for some minutes, then lets it go */
function heldUp({ sys, code, dir, from, hold, then }) {
  const sim = new Sim(net(), trips, { sys, day: 1, t0: from, chaos: 0, seed: 7 });
  const lost = [];
  const longest = new Map();
  let [held, touched] = [null, 0];
  const due = new Map(sim.queue.filter(([a]) => a < (from + hold + then - 5) * 60).map(([, t]) => [t.n, t]));
  const steps = (hold + then) * 120;
  for (let i = 0; i < steps; i++) {
    if (!held && (held = sim.trains.find((t) => !t.express && t.dir === dir && t.si > 0 && t.state === 'dwell' && t.next()?.c === code)))
      held.dwellEnd = held.faultUntil = sim.t + hold * 60;
    const before = sim.trains;
    sim.step(0.5);
    if (sim.trains !== before) for (const t of before) if (!sim.trains.includes(t) && !finished(t)) lost.push(`${t.id} before ${t.next()?.c}`);
    for (const t of sim.trains) longest.set(t.id, Math.max(longest.get(t.id) || 0, t.stuck));
    if (i % 40 === 0) touched += contacts(sim).size;
    for (const t of sim.trains) due.delete(t.id);
  }
  const waiting = new Set(sim.queue.map(([, t]) => t.n));
  return { sim, held, lost, touched, longest: Math.max(...longest.values()), never: [...due.keys()].filter((n) => !waiting.has(n)) };
}
for (const o of [
  { sys: 'CR', code: 'MLND', dir: 1, from: at(7, 18), hold: 40, then: 12 },
  { sys: 'CR', code: 'BUD', dir: -1, from: at(7, 48), hold: 40, then: 12 },
  { sys: 'WR', code: 'BVI', dir: -1, from: at(8, 5), hold: 35, then: 10 },
  { sys: 'HB', code: 'CLA', dir: 1, from: at(8, 10), hold: 35, then: 10 },
])
  test(`${o.sys}: behind a ${o.dir > 0 ? 'down' : 'up'} train that stands at ${o.code} for ${o.hold} minutes everybody waits, runs late, and nobody disappears`, () => {
    const { held, lost, touched, longest, never, sim } = heldUp(o);
    assert.ok(held);
    assert.ok(longest > 1500, `the test has to keep somebody waiting for longer than ${longest} s`);
    assert.deepEqual(lost, []);
    assert.deepEqual(never, []);
    assert.equal(touched, 0);
    assert.ok(!sim.trains.some((t) => t.stuck > 900), 'the line is moving again');
  });

test('a train whose platform is taken for three quarters of an hour starts late, it is not cancelled', () => {
  const trip = of('95204');
  const sim = new Sim(net(), trips, { sys: 'CR', day: 1, t0: trip.s[0][1] - 5, chaos: 0, seed: 7 });
  const start = trip.s[0][1] * 60;
  sim.trains = [];
  sim.queue = [[start, trip]];
  const { clear } = Sim.prototype;
  sim.clear = (tr, gap) => sim.t > start + 45 * 60 && clear.call(sim, tr, gap);
  let train;
  while (!train && sim.t < start + 50 * 60) {
    sim.step(0.5);
    train = sim.trains.find((t) => t.id === '95204');
  }
  assert.ok(train, 'it still runs');
  assert.ok(train.delay > 40 * 60, `${train.delay} s late`);
});

test('a train goes back only when its own rake has come in: a delay on the way out is a delay on the way home', () => {
  for (const sys of ['CR', 'WR', 'HB']) {
    const sim = new Sim(net(), trips, { sys, day: 1, t0: at(8), chaos: 0, seed: 7 });
    const pairs = sim.queue.map(([, trip]) => ({ trip, run: rakeBefore(sim, trip) })).filter(({ run }) => run?.k === 'L' && sim.trains.some((t) => t.trip === run));
    assert.ok(pairs.length >= 5, `${sys}: ${pairs.length}`);
    for (const { trip, run } of pairs) {
      assert.equal(run.s.at(-1)[0], trip.s[0][0], `${run.n} ends where ${trip.n} begins`);
      assert.ok(run.s.at(-1)[1] < trip.s[0][1]);
      assert.equal(run.c, trip.c);
      if (!run.nx) assert.notEqual(run.dir, trip.dir, `${run.n} goes back as ${trip.n}`);
      assert.ok(awaited(sim, trip), `${trip.n} waits for ${run.n}`);
      const t = sim.trains.find((x) => x.trip === run);
      Object.assign(t, { si: t.stops.length - 1, state: 'dwell', arr: sim.t - 80 });
      assert.ok(!awaited(sim, trip), `${run.n} is in`);
    }
  }
});
test('no rake is promised to two trains', () => {
  for (const sys of ['CR', 'WR', 'HB']) {
    const sim = new Sim(net(), trips, { sys, day: 1, t0: at(3), chaos: 0, seed: 7 });
    const runs = sim.today.map((t) => rakeBefore(sim, t)?.n).filter(Boolean);
    assert.ok(runs.length > 100);
    assert.equal(new Set(runs).size, runs.length);
  }
});

const branch = () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 1, t0: at(3), chaos: 0, seed: 7 });
  sim.trains = [];
  const add = (n, place) => {
    const t = new Train(sim, of(n));
    Object.assign(t, { v: 0, state: 'run', p: place(t) });
    t.sync();
    sim.trains.push(t);
    sim.mark();
    return t;
  };
  return { sim, add };
};
const stop = (code) => (t) => t.stops.find((s) => s.c === code).p;
test('no train for Khopoli runs into platform 3 at Karjat while another comes up the single track to it', () => {
  const { sim, add } = branch();
  const up = add('96008', (t) => stop('KJT')(t) - 6000);
  const into = (t) => t.path.jn.find((q) => q.j.B.id === 'C_D_KJT3');
  const down = add('95003', (t) => into(t).sig.p - 5);
  assert.ok(up.single);
  for (let i = 0; i < 4; i++) sim.points.serve(down);
  assert.notEqual(into(down).j.owner, down);
  sim.trains = [down];
  sim.mark();
  sim.points.serve(down);
  assert.equal(into(down).j.owner, down, 'with the single track empty it may');
});
test('no train appears at Khopoli while one is on its way there', () => {
  const { sim, add } = branch();
  const down = add('95003', stop('KJT'));
  const up = new Train(sim, of('96008'));
  assert.ok(inEachOthersWay(sim, up, down) && inEachOthersWay(sim, down, up));
  assert.equal(sim.clear(up, 40), false);
  down.p = stop('PDI')(down);
  sim.mark();
  assert.equal(sim.clear(up, 40), false);
  sim.trains = [];
  sim.mark();
  assert.equal(sim.clear(up, 40), true);
});
test('trains that only pass Karjat are not kept from it by the branch', () => {
  const { sim, add } = branch();
  const up = add('96008', (t) => stop('KJT')(t) - 6000);
  for (const n of ['95101', '11301', '11007']) assert.ok(!inEachOthersWay(sim, new Train(sim, of(n)), up), n);
});
test('a player who starts at Khopoli does not meet a train that is on its way there', () => {
  const { sim, add } = branch();
  const down = add('95003', stop('PDI'));
  const trip = of('96008');
  const player = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true });
  assert.ok(!sim.trains.includes(down));
  assert.ok(sim.trains.includes(player.t));
});
test('a saved game in which two trains already face each other there goes on with one of them', () => {
  const { sim, add } = branch();
  add('95003', stop('KJT'));
  add('96008', (t) => stop('KJT')(t) - 6000);
  add('95101', stop('KYN'));
  const again = new Sim(net(), trips, { sys: 'CR', day: 1, t0: at(3), chaos: 0, seed: 7 });
  restoreSim(again, JSON.parse(JSON.stringify(packSim(sim))), trips);
  assert.equal(again.trains.length, 2);
  assert.ok(again.trains.some((t) => t.id === '95101'));
});
test('of two trains that wait for the same platform the one due first gets it, also when it is long overdue', () => {
  const sim = new Sim(net(), trips, { sys: 'WR', day: 1, t0: at(9), chaos: 0, seed: 7 });
  const [first, second] = sim.today.filter((t, _, all) => t.l[0].join() === all.find((q) => q.s[0][0] === 'BVI' && q.dir < 0).l[0].join());
  for (let shift = 0; shift < 7; shift++) {
    Object.assign(sim, { trains: [], queue: [[sim.t - 700, first], [sim.t, second]] }); // prettier-ignore
    const free = sim.t + 5 + shift / 2;
    sim.clear = (tr, gap) => sim.t >= free && Sim.prototype.clear.call(sim, tr, gap);
    while (!sim.trains.length) sim.step(0.1);
    assert.equal(sim.trains[0].trip, first);
  }
});
test('a train that waits for its rake is not shown as due now', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 1, t0: at(8), chaos: 0, seed: 7 });
  const [, trip] = sim.queue.find(([, q]) => q.k === 'L' && sim.trains.some((t) => t.trip === rakeBefore(sim, q)));
  const run = sim.trains.find((t) => t.trip === rakeBefore(sim, trip));
  sim.t += 90 * 60; // it has been standing since
  const way = run.stops.at(-1).p - run.p;
  assert.ok(outAt(sim, trip) > sim.t + way / 30);
});
test('a train for Khopoli that is still far away disturbs nobody on the branch, and nobody there keeps it back', () => {
  const far = () => {
    const b = branch();
    const up = b.add('96008', (t) => stop('KJT')(t) - 6000);
    return { ...b, up };
  };
  const { sim, up } = far();
  const trip = of('95003');
  const start = new Train(sim, trip);
  assert.equal(facesAnother(sim, start), false);
  assert.equal(sim.clear(start, 40), true, 'it may start in Mumbai');
  const down = Object.assign(start, { state: 'run' });
  sim.trains.push(down);
  sim.mark();
  const again = new Sim(net(), trips, { sys: 'CR', day: 1, t0: at(3), chaos: 0, seed: 7 });
  restoreSim(again, JSON.parse(JSON.stringify(packSim(sim))), trips);
  assert.deepEqual(again.trains.map((t) => t.id).sort(), ['95003', '96008'], 'a saved game brings both back');
  const other = far();
  new Player(other.sim, trip, { rake: trip.r, cars: trip.c, auto: true });
  assert.ok(
    other.sim.trains.some((t) => t.id === up.id),
    'the player starts in Mumbai and the train at Karjat stays',
  );
});
test('every train of a morning is still there after saving and loading', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 1, t0: at(5), chaos: 0, seed: 7 });
  for (let i = 0; i < 6; i++) {
    for (let k = 0; k < 600; k++) sim.step(0.5);
    const again = new Sim(net(), trips, { sys: 'CR', day: 1, t0: sim.t / 60, chaos: 0, seed: 7 });
    restoreSim(again, JSON.parse(JSON.stringify(packSim(sim))), trips);
    assert.deepEqual(again.trains.map((t) => t.id).sort(), sim.trains.map((t) => t.id).sort());
  }
});
