// Express before local on the Central line: sometimes, not for long, and nowhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { expressFirst, hadEnough, hasPriority, keptWaiting, tell } from '../src/sim/precedence.js';
import { Player } from '../src/game/player.js';
import { describe } from '../src/game/trainTag.js';

const net = makeNet();
/** seconds each local stands at a red for an express, and what its driver is told */
function morning(sys, chaos, minutes = 70) {
  const sim = new Sim(net, trips, { sys, day: 0, t0: 420, chaos, seed: 5 });
  const waits = new Map();
  const words = new Set();
  let touched = 0;
  for (let i = 0; i < minutes * 120; i++) {
    sim.step(0.5);
    if (i % 60 === 0) touched += contacts(sim).size;
    for (const t of sim.trains) {
      if (!t.heldFor?.express || t.heldFor.until <= sim.t || t.v >= 1 || t.state !== 'run') continue;
      assert.ok(!t.express, `${t.id} is an express itself`);
      waits.set(t.id, (waits.get(t.id) || 0) + 0.5);
      words.add(describe(t, net, sim.t).now);
    }
  }
  return { waits, words, touched };
}
test('Central locals sometimes wait for an express, never for long, and no trains touch', () => {
  const { waits, words, touched } = morning('CR', 1);
  assert.ok(waits.size > 3 && waits.size < 60, `${waits.size} locals held`);
  assert.ok(Math.max(...waits.values()) < 480, `${Math.max(...waits.values())} s`);
  assert.equal(touched, 0);
  for (const w of words) assert.match(w, /^Waiting: .*\d{5}.* goes first$/);
});
test('the Western and Harbour lines know no such rule', () => {
  for (const sys of ['WR', 'HB']) {
    assert.equal(morning(sys, 1, 30).waits.size, 0, sys);
    assert.equal(hasPriority({ sys }, { express: true }), false);
  }
  assert.equal(hasPriority({ sys: 'CR' }, { express: true }), true);
  assert.equal(hasPriority({ sys: 'CR' }, { express: false }), false);
});
test('two moves that no signal keeps apart are never made at once: platform 7 at Kalyan and the crossing beyond it', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 1200, chaos: 1, seed: 5 });
  const find = (a, b) => [...net.jns.values()].find((j) => j.A.id === a && j.B.id === b);
  const [out, across] = [find('C_U_KYN7', 'C_UF'), find('C_D5', 'C_DF')];
  const [local, express] = [
    { path: { jn: [] }, p: 0, len: 250 },
    { path: { jn: [] }, p: 0, len: 480 },
  ];
  for (const j of net.jns.values()) sim.points.free(j);
  for (const j of [out, across]) j.road = { line: j.A, lo: j.sA - 60, hi: j.sA + j.bl * 0.5 };
  out.owner = local;
  assert.ok(sim.points.clashes(express, across));
  sim.points.free(out);
  across.owner = express;
  assert.ok(sim.points.clashes(local, out));
});

/** a local at the points J and an express `far` metres short of the rails it needs, on a made-up piece of railway */
function meeting({ sys = 'CR', far = 1500, v = 25, chaos = 1, ahead = false, on = null, seed = 7 } = {}) {
  const [A, B] = [{ id: 'A' }, { id: 'B' }];
  const J = { A, B, sA: 5000, sB: 5000, bl: 200, foul: [{ line: B, lo: 5100, hi: 5200 }] };
  const local = {
    id: '95001',
    express: false,
    v: 0,
    state: 'run',
    delay: 0,
    dwellEnd: 0,
    spans: on ? [{ line: B, a: on, b: on + 250 }] : [{ line: A, a: 4700, b: 4950 }],
  };
  const express = {
    id: '12137',
    express: true,
    v,
    p: 5100 - far,
    len: 500,
    state: 'run',
    trip: { nm: 'Punjab Mail' },
    path: { pc: [{ line: B, s0: 0, s1: 20000, p0: 0 }] },
  };
  const sim = { sys, t: 1000, o: { chaos, seed }, trains: [local, express], points: { somebodyAhead: () => ahead } };
  return { sim, local, express, J };
}
/** out of a hundred days, how many does the local wait? */
const days = (o) => Array.from({ length: 100 }, (_, seed) => meeting({ ...o, seed })).filter(({ sim, local, J }) => expressFirst(sim, local, J)).length;

test('the controller mostly, but not always, lets an express close by go first', () => {
  const n = days({});
  assert.ok(n > 55 && n < 92, `${n} days in a hundred`);
  assert.equal(days({ far: 6000 }), 0, 'too far away');
  assert.equal(days({ far: 4000, v: 14 }), 0, 'too long to wait for');
  assert.equal(days({ ahead: true }), 0, 'the express is behind another train');
  assert.equal(days({ on: 4000 }), 0, 'the local stands in its way: it has to go');
  assert.equal(days({ chaos: 0 }), 0, 'a day without incidents');
  for (const sys of ['WR', 'HB']) assert.equal(days({ sys }), 0, sys);
});
test('a local is not kept for ever: three minutes at one place, two places, four minutes in all, never when late', () => {
  const held = Array.from({ length: 20 }, (_, seed) => meeting({ seed })).find(({ sim, local, J }) => expressFirst(sim, local, J));
  const { sim, local, J } = held;
  sim.t += 170;
  assert.ok(expressFirst(sim, local, J), 'still within three minutes');
  sim.t += 20;
  assert.equal(expressFirst(sim, local, J), null, 'three minutes are over');
  assert.ok(expressFirst(sim, local, { ...J }), 'a second place');
  assert.equal(expressFirst(sim, local, { ...J }), null, 'not a third');
  const fresh = (o) => expressFirst(sim, { ...local, gaveWay: undefined, gaveTime: 0, ...o }, J);
  assert.ok(fresh({}));
  assert.equal(fresh({ delay: 700 }), null, 'late already');
  assert.equal(fresh({ gaveTime: 250 }), null, 'has given way enough');
});
test('only time lost at a signal counts as waiting, not a stop for passengers', () => {
  const { sim, local, express } = meeting();
  const stand = (seconds) => {
    for (let i = 0; i < seconds; i++, sim.t++) tell(sim, local, express);
  };
  Object.assign(local, { state: 'dwell', dwellEnd: 5000 });
  stand(300);
  assert.ok(!hadEnough(local));
  assert.equal(keptWaiting(local, sim.t), false);
  local.state = 'run';
  stand(300);
  assert.ok(hadEnough(local));
  assert.equal(keptWaiting(local, sim.t), true);
  assert.equal(local.heldFor.why, '12137 Punjab Mail goes first');
});
test('nobody crosses out of a line while another train is let onto it just beyond', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 1200, chaos: 0, seed: 5 });
  const find = (a, b, near) => [...net.jns.values()].filter((j) => j.A.id === a && j.B.id === b).sort((p, q) => Math.abs(p.sB - near) - Math.abs(q.sB - near))[0];
  const joins = find('C_U_KYN1', 'C_US', 0);
  const leaves = [...net.jns.values()].filter((j) => j.A.id === 'C_US' && j.B.id === 'C_UF').sort((p, q) => Math.abs(p.sA - joins.sB) - Math.abs(q.sA - joins.sB))[0];
  const [one, two] = [
    { path: { jn: [] }, p: 0, len: 250 },
    { path: { jn: [] }, p: 0, len: 250 },
  ];
  for (const j of net.jns.values()) sim.points.free(j);
  for (const j of [joins, leaves]) j.road = { line: j.A, lo: j.sA - 60, hi: j.sA + j.bl * 0.5 };
  joins.owner = one;
  assert.ok(sim.points.clashes(two, leaves));
  sim.points.free(joins);
  leaves.owner = two;
  assert.ok(sim.points.clashes(one, joins));
});

test('a train that joins a line beyond a crossing does not have to wait for it', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 1200, chaos: 0, seed: 5 });
  const [enters, crosses] = ['C_US>C_UF@1336', 'C_D_KYN7>C_DF@14'].map((key) => net.jns.get(key) || [...net.jns.values()].find((j) => j.key === key));
  for (const j of net.jns.values()) sim.points.free(j);
  for (const j of [enters, crosses]) j.road = { line: j.A, lo: j.sA - 60, hi: j.sA + j.bl * 0.5 };
  crosses.owner = { path: { jn: [] }, p: 0, len: 250 };
  assert.equal(sim.points.clashes({ id: '96106' }, enters), false);
});
test('a train of the player is never put down in front of points that are set for another', () => {
  const trip = trips.find((t) => t.n === '92048' && t.sys === 'WR');
  const day = [0, 1, 2, 3, 4, 5, 6].find((d) => (trip.d >> d) & 1);
  const sim = new Sim(net, trips, { sys: 'WR', day, t0: trip.s[0][1] - 6, chaos: 1, skip: trip.n, seed: 5 });
  for (let i = 0; i < 600; i++) sim.step(0.5);
  const { t } = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, startStop: 0 });
  assert.deepEqual(sim.points.crossedAhead(t, t.span([])), []);
});
