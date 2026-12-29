// The player brings an empty rake from the sidings: at the platform it becomes the train it forms, people get on, and the run goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/traffic.js';
import { isEmpty, leavesAt } from '../src/sim/empties.js';
import { callingPoints } from '../src/sim/route.js';
import { tripOf } from '../src/sim/state.js';
import { RAKES } from '../src/sim/rakes.js';
import { Player } from '../src/game/player.js';
import { packGame, restoreGame } from '../src/game/snapshot.js';
import { net, trips } from './helpers.js';

const AT = 60; // seconds in a minute
const bringing = trips.filter((t) => isEmpty(t) && t.nx);
const dayOf = (t) => [0, 1, 2, 3, 4, 5, 6].find((d) => (t.d >> d) & 1);
/** a game as far as driving goes: the traffic and the player's train on the siding */
function begin(trip, o = {}) {
  const day = dayOf(trip);
  const sim = new Sim(net(), trips, { sys: trip.sys, day, t0: leavesAt(trip) / AT - 1, chaos: 0, seed: 5, skip: trip.n });
  const chosen = { rake: trip.r, cars: trip.c, day, auto: true, ...o };
  return { go: true, sim, o: { ...chosen, trip }, neighbours: { sims: new Map() }, p: new Player(sim, trip, chosen) };
}
/** plays until `done`; returns what the player was told */
function play({ sim, p }, minutes, done) {
  const said = [];
  for (let i = 0; i < minutes * 600 && !done() && !p.crashed && !p.finished; i++) {
    sim.step(0.1);
    p.update(0.1, {});
    said.push(...p.events.splice(0));
  }
  return said;
}
/** both ends of a train on the map */
const ends = (t) => [t.p, t.p - t.len].map((p) => t.path.at(p, {})).map(({ x, y }) => [x, y]);
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('the 08:10 brought in from Vangani fills up at Badlapur and goes on to CSMT, with no new run', () => {
  const g = begin(trips.find((t) => t.n === 'E95204'));
  const { sim, p } = g;
  assert.deepEqual(callingPoints(p.t).map((q) => q.c), ['VGIY', 'BUD']); // prettier-ignore
  const said = play(g, 45, () => p.t.trip.n === '95204');
  assert.equal(p.t.trip.n, '95204');
  assert.ok(!p.finished && !said.some((e) => ['finish', 'announce', 'spad'].includes(e.type)));
  assert.equal(said.filter((e) => e.type === 'becomes').length, 1);
  assert.ok(sim.t < 8 * 3600 + 10 * AT - 60, 'before it is due out');
  assert.ok(p.t.pax > 500, `${p.t.pax} people got on`);
  assert.ok(p.t.player && p.t.state === 'dwell' && p.doors);
  assert.equal(sim.trains.filter((t) => ['95204', 'E95204'].includes(t.trip.n)).length, 1);
  assert.ok(!sim.queue.some(([, q]) => q.n === '95204'));
  const later = play(g, 15, () => p.t.stops[p.t.si].c === 'KYN' && p.t.state === 'dwell');
  const [guard, left] = ['guard', 'depart'].map((type) => later.findIndex((e) => e.type === type));
  assert.ok(guard >= 0 && left > guard, 'the guard rings before it leaves');
  assert.ok(p.t.stops[0].d <= sim.t && p.t.si > 0 && !p.crashed);
});
test('with doors to work nobody gets on, and the train stays empty, until the driver has opened them', () => {
  const trip = bringing.find((t) => RAKES[t.r].autoDoors);
  assert.ok(trip, 'an AC train comes from the sidings');
  const g = begin(trip);
  const { p } = g;
  play(g, 60, () => p.t.si === 1 && p.t.stops[1].p - p.t.p < 60);
  p.o.auto = false;
  p.setNotch(-4);
  play(g, 3, () => p.t.state === 'dwell');
  play(g, 1, () => false);
  assert.equal(p.t.trip.n, trip.n);
  assert.equal(p.t.pax, 0);
  p.toggleDoors();
  play(g, 1, () => p.t.trip.n === trip.nx);
  assert.equal(p.t.trip.n, trip.nx);
  assert.ok(p.doors && p.t.doorsOpen && p.t.pax > 0);
});
test('every rake from the sidings goes on as its train where it stands, also where the motorman has to change ends', () => {
  let turned = 0;
  for (const trip of bringing) {
    const { sim, p } = begin(trip);
    const old = p.t;
    old.si = old.stops.length - 1;
    old.p = old.stops.at(-1).p - 12; // not quite at the mark
    old.sync();
    sim.arrive(old);
    const before = ends(old);
    assert.ok(p.takeOver(), trip.n);
    const { t } = p;
    assert.equal(t.trip.n, trip.nx, trip.n);
    assert.ok(old.gone && !sim.trains.includes(old) && sim.trains.includes(t));
    const same = trip.dir === t.dir;
    turned += !same;
    const [front, back] = same ? before : [...before].reverse();
    assert.ok(far(ends(t)[0], front) < 6 && far(ends(t)[1], back) < 6, `${trip.n} jumped ${far(ends(t)[0], front).toFixed(1)} m`);
    assert.equal(p.lastSg, t.sg);
    assert.ok(t.dwellEnd >= t.stops[0].d && t.si === 0);
    const beds = /^E/.test(t.trip.nx || '');
    if (beds) assert.ok(sim.after?.n === t.trip.nx && !sim.queue.some(([, q]) => q.n === t.trip.nx), `${t.trip.nx} is the player's own rake`);
  }
  assert.ok(turned > 20 && turned < bringing.length);
});
test('after a bad stop it still begins before its first signal, and near enough for people to get on', () => {
  for (const trip of bringing)
    for (const off of [-150, -60, 28]) {
      const { sim, p } = begin(trip);
      p.t.si = p.t.stops.length - 1;
      p.t.p = Math.min(p.t.stops.at(-1).p + off, p.t.path.len - 1);
      p.t.sync();
      sim.arrive(p.t);
      assert.ok(p.takeOver(), trip.n);
      const { t } = p;
      const [mark] = t.stops;
      const first = t.path.sig.find((g) => g.p > mark.p);
      assert.ok(t.p < first.p && t.path.sig[t.sg] === first, `${trip.n} ${off}: front ${(t.p - first.p).toFixed(0)} m past ${first.g.no}`);
      assert.ok(t.p - mark.p < 40, `${trip.n} ${off}: ${(t.p - mark.p).toFixed(0)} m past the mark`);
    }
});
test('a rake that is moved again at the platform does not change under way', () => {
  const g = begin(trips.find((t) => t.n === 'E95204'));
  const { p } = g;
  play(g, 45, () => p.t.state === 'dwell' && p.t.si === 1);
  p.o.auto = false;
  p.t.v = 0.4;
  p.setNotch(2);
  p.off = 60;
  play(g, 0.01, () => false);
  assert.ok(p.t.v > 0.05 && p.t.trip.n === 'E95204');
});
test('a game saved after that goes on as the local', () => {
  const a = begin(trips.find((t) => t.n === 'E95204'));
  play(a, 45, () => a.p.t.trip.n === '95204');
  const d = JSON.parse(JSON.stringify(packGame(a)));
  assert.deepEqual(d.train, ['CR', '95204']);
  const trip = tripOf(trips, ...d.train, d.chosen.day);
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: d.own.t / AT, chaos: 0, seed: d.seed, skip: trip.n });
  const b = { go: true, sim, o: { ...d.chosen, trip }, neighbours: { sims: new Map() }, p: new Player(sim, trip, { ...d.chosen, auto: true }) };
  restoreGame(b, d, trips);
  assert.equal(b.p.t.pax, a.p.t.pax);
  for (const g of [a, b]) play(g, 12, () => false);
  assert.ok(a.p.t.si > 0);
  assert.deepEqual([b.p.t.p, b.p.t.si, b.p.t.pax], [a.p.t.p, a.p.t.si, a.p.t.pax]);
});
test('a rake that comes out of a siding beyond a signal does not throw the signal before that one to red', () => {
  const trip = trips.find((t) => t.n === '96103');
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: trip.s[0][1] - 1, chaos: 0, seed: 3, skip: trip.n });
  const g = { sim, p: new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true }) };
  const { p } = g;
  let ahead = false; // E97006 comes from the Thakurli siding right in front
  play(g, 40, () => {
    ahead ||= sim.trains.some((t) => t.trip.n === 'E97006' && t.v > 5);
    return p.t.stops[p.t.si].c === 'KYN' && p.t.state === 'dwell';
  });
  assert.ok(ahead);
  assert.equal(p.score.spad, 0);
});
test('the report says how late the train came in, not the sum of all its stops', () => {
  const { p } = begin(trips.find((t) => t.n === 'E95204'));
  p.t.delay = 120;
  p.score.late = 700; // seconds, over all stops
  assert.equal(p.report().late, 2);
});
