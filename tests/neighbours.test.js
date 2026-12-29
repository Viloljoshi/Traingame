// The other railways beside the player's own: real trains by their own timetables, which never touch his and never hold his railway up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net as makeNet, trips } from './helpers.js';
import { Neighbours } from '../src/sim/neighbours.js';
import { Sim } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';
import { sharedStays, SHARED } from '../tools/harbour/trips.mjs';

const SYSTEMS = ['CR', 'WR', 'HB'];
function city(sys, hour, net = makeNet()) {
  const o = { sys, day: 1, t0: hour * 60, chaos: 1, seed: 5 };
  const neighbours = new Neighbours(net, trips, o);
  const sim = new Sim(net, trips, { ...o, joined: true });
  return { net, sim, neighbours, all: () => [sim, ...neighbours.sims.values()].flatMap((s) => s.trains) };
}
for (const sys of SYSTEMS)
  test(`beside ${sys} the two other railways run, and no trains of different railways touch`, () => {
    const { sim, neighbours, all } = city(sys, 9);
    assert.deepEqual([...neighbours.sims.keys()].sort(), SYSTEMS.filter((s) => s !== sys).sort());
    for (let i = 0; i < 5400; i++) {
      sim.step(0.5);
      neighbours.step(0.5, false);
      if (i % 40 === 0) assert.equal(contacts({ trains: all() }).size, 0, [...contacts({ trains: all() })].join());
    }
    for (const s of neighbours.sims.values()) {
      assert.ok(s.trains.length > 30, `${s.sys}: ${s.trains.length} trains`);
      assert.ok(s.stats.done > 10, `${s.sys}: ${s.stats.done} runs finished`);
      assert.ok(Math.abs(s.t - sim.t) < 1, 'their clock is ours');
    }
  });
test('at Kurla a Harbour driver has Central trains near, in the fields far from other lines none', () => {
  const { sim, neighbours, net } = city('HB', 9);
  for (let i = 0; i < 1200; i++) {
    sim.step(0.5);
    neighbours.step(0.5, false);
  }
  const at = (code) => {
    const s = net.stations[code];
    neighbours.gather(s.x, s.y, 1, true);
    return neighbours.trains.filter((t) => t.sys === 'CR').length;
  };
  assert.ok(at('CLA') > 2, `${at('CLA')} near Kurla`);
  assert.equal(at('PNVL'), 0);
  neighbours.gather(0, 0, 1, false);
  assert.equal(neighbours.trains.length, 0, 'none while their tracks are not drawn');
});
test('at Goregaon a platform taken by one railway is shut for the other, and so are the points into it', () => {
  const { net, sim, neighbours } = city('HB', 3);
  const western = neighbours.sims.get('WR');
  const track = (s, id) => ({ s, line: net.lines[id], j: [...net.jns.values()].find((j) => j.B.id === id) });
  const pair = [track(sim, 'H_D_GMN2'), track(western, 'W_D_GMN2')];
  const [one, two] = [
    { path: { jn: [] }, p: 0, len: 250 },
    { path: { jn: [] }, p: 0, len: 250 },
  ];
  for (const [mine, theirs] of [pair, [...pair].reverse()]) {
    for (const j of net.jns.values()) sim.points.free(j);
    for (const { line } of pair) line.tr = [];
    assert.equal(mine.s.points.taken(mine.line, one), false, 'empty');
    theirs.line.tr = [{ t: two, a: 100, b: 350 }];
    assert.equal(mine.s.points.taken(mine.line, one), true, `${theirs.line.id} is occupied`);
    assert.equal(mine.s.points.blocked(one, mine.j), true);
    theirs.line.tr = [];
    theirs.j.owner = two;
    assert.equal(mine.s.points.taken(mine.line, one), true, `somebody is on the way into ${theirs.line.id}`);
    theirs.j.owner = null;
  }
});
test('the player can run into a train of another railway', () => {
  const { sim, neighbours } = city('HB', 9);
  const trip = trips.find((t) => t.sys === 'HB' && /_GMN2$/.test(t.l.at(-1)[0]));
  const { t, ...player } = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, startStop: 0 });
  const other = [...neighbours.sims.get('WR').trains][0];
  const crashed = [];
  const me = Object.assign(Object.create(Player.prototype), player, { t, sim, buffer: Infinity, crash: (c) => crashed.push(c), emit: () => {} });
  other.v = 0;
  Object.assign(t, { v: 20, path: other.path, p: other.p - other.len + 1 }); // its nose in the last coach of the other
  me.contact();
  assert.equal(crashed.length, 0, 'the own railway knows nothing of it');
  sim.beside = () => [other];
  me.contact();
  assert.equal(crashed[0]?.other.id, other.id);
});
test('a railway started alone after a shared one keeps nothing of the others', () => {
  const { net } = city('HB', 9);
  assert.ok(
    [...net.jns.values()].some((j) => j.shared),
    'Goregaon',
  );
  new Sim(net, trips, { sys: 'HB', day: 1, t0: 540, seed: 5 });
  assert.ok([...net.jns.values()].every((j) => !j.shared && j.foul.every((f) => !f.foreign)));
  assert.ok(Object.values(net.lines).every((l) => !l.same));
});
test('the timetable never books a Harbour and a Western train on the same rails at Goregaon at once', () => {
  const western = sharedStays(trips.filter((t) => t.sys !== 'HB')).GMN2;
  assert.ok(western.length > 40 && SHARED.GMN2);
  const byNumber = new Map(trips.filter((t) => t.sys === 'HB').map((t) => [t.n, t]));
  const harbour = [...byNumber.values()].filter((t) => /_GMN2$/.test(t.l.at(-1)[0]));
  for (const t of harbour) {
    const [from, to] = [t.s.at(-1)[1], byNumber.get(t.nx)?.s[0][1] ?? t.s.at(-1)[1] + 3];
    assert.ok(!western.some(([a, b]) => a < to && from < b), `${t.n} at ${from}`);
  }
});
test('west of Mahim the Harbour trains keep to their own rails, and to platform 1 at Goregaon while it is free', () => {
  const legsOf = (sys) => trips.filter((t) => t.sys === sys).flatMap((t) => t.l.map(([id]) => id).filter(Boolean));
  assert.ok(legsOf('HB').every((id) => id.startsWith('H_')));
  assert.ok(legsOf('WR').every((id) => id.startsWith('W_')));
  const turning = trips.filter((t) => t.sys === 'HB' && t.to === 'GMN');
  assert.ok(turning.filter((t) => /_GMN2$/.test(t.l.at(-1)[0])).length <= 3);
  const map = makeNet();
  const [own, slow] = ['H_DA', 'W_DS'].map((id) => map.lines[id]);
  for (let s = own.st.BA; s < own.st.RMAR; s += 50) {
    const p = own.at(s, {});
    const q = slow.project(p.x, p.y);
    assert.ok(q.d > 4 || Math.abs(slow.at(q.s, {}).z - p.z) > 5, `${s}: ${q.d.toFixed(1)} m`);
  }
});
