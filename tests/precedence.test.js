// First come, first served at the junctions of the Central line: neither express nor local is favoured, and nobody waits for long.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { cameFirst, hadEnough, inOrder, keptWaiting, tell } from '../src/sim/precedence.js';
import { Player } from '../src/game/player.js';
import { describe } from '../src/game/trainTag.js';

const net = makeNet();
/** seconds each train stands at a red for one that came before it, which sort waited for which, and what the drivers are told */
function morning(sys, chaos, minutes = 70) {
  const sim = new Sim(net, trips, { sys, day: 0, t0: 420, chaos, seed: 5 });
  const waits = new Map();
  const words = new Set();
  const pairs = new Set();
  let touched = 0;
  for (let i = 0; i < minutes * 120; i++) {
    sim.step(0.5);
    if (i % 60 === 0) touched += contacts(sim).size;
    for (const t of sim.trains) {
      if (!t.heldFor?.first || t.heldFor.until <= sim.t || t.v >= 1 || t.state !== 'run') continue;
      const first = sim.trains.find((x) => x.id === t.heldFor.first);
      if (first) pairs.add(`${t.express ? 'express' : 'local'} for ${first.express ? 'express' : 'local'}`);
      waits.set(t.id, (waits.get(t.id) || 0) + 0.5);
      words.add(describe(t, net, sim.t).now);
    }
  }
  return { waits, words, pairs, touched };
}
test('on Central locals wait for expresses and expresses for locals, never for long, and no trains touch', () => {
  const { waits, words, pairs, touched } = morning('CR', 1);
  assert.ok(pairs.has('local for express') && pairs.has('express for local'), [...pairs].join());
  assert.ok(Math.max(...waits.values()) < 600, `${Math.max(...waits.values())} s`);
  assert.equal(touched, 0);
  for (const w of words) assert.match(w, /^Waiting: (Empty rake )?\d{5}.* goes first$/);
});
test('the Western and Harbour lines name nobody', () => {
  for (const sys of ['WR', 'HB']) {
    assert.equal(morning(sys, 1, 30).waits.size, 0, sys);
    assert.equal(inOrder({ sys }), false);
  }
  assert.equal(inOrder({ sys: 'CR' }), true);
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

/** one train `mine` metres short of its points and another `far` metres short of the rails both need, on a made-up piece of railway */
function meeting({ sys = 'CR', mine = 0, far = 1500, v = 25, my = 0, ahead = false, on = null, seed = 7, express = false, state = 'run' } = {}) {
  const [A, B] = [{ id: 'A' }, { id: 'B' }];
  const j = { A, B, sA: 5000, sB: 5000, bl: 200, foul: [{ line: B, lo: 5100, hi: 5200 }] };
  const train = {
    id: '95001',
    express,
    trip: { f: 0 },
    v: my,
    p: 5000 - mine,
    len: 250,
    state: 'run',
    dwellEnd: 0,
    path: { pc: [{ line: A, s0: 0, s1: 20000, p0: 0 }] },
    spans: on ? [{ line: B, a: on, b: on + 250 }] : [{ line: A, a: 4700 - mine, b: 4950 - mine }],
  };
  const other = {
    id: '12137',
    express: !express,
    v,
    p: 5100 - far,
    len: 500,
    state,
    dwellEnd: 0,
    trip: { nm: 'Punjab Mail', f: 1 },
    path: { pc: [{ line: B, s0: 0, s1: 20000, p0: 0 }] },
    spans: [{ line: B, a: 4600 - far, b: 5100 - far }],
  };
  const sim = { sys, t: 1000, o: { seed }, trains: [train, other], points: { somebodyAhead: () => ahead } };
  return { sim, train, other, q: { j, p: 5000 } };
}
const ask = ({ sim, train, q }) => cameFirst(sim, train, q);
/** out of a hundred days, how many does the train that asks let the other go first? */
const days = (o) => Array.from({ length: 100 }, (_, seed) => ask(meeting({ ...o, seed }))).filter(Boolean).length;

test('whoever reaches the rails first goes first, express or local', () => {
  for (const express of [false, true]) {
    assert.equal(days({ express, far: 1500 }), 0, 'the train at the points was there a minute before the other');
    assert.equal(days({ express, mine: 1200, my: 15, far: 500 }), 100, 'the other is there a minute earlier');
    const n = days({ express, mine: 1000, my: 25, far: 1000 });
    assert.ok(n > 25 && n < 75, `${n} days in a hundred when they come together`);
  }
});
test('a train that stands waiting does not lose its turn to one that comes later, but keeps to the one it has let go first', () => {
  assert.equal(days({ far: 350 }), 0, 'the newcomer is fourteen seconds away');
  for (let seed = 0; seed < 20; seed++) {
    const { sim, train, other, q } = meeting({ mine: 1000, my: 25, far: 700, seed });
    if (!cameFirst(sim, train, q)) continue;
    Object.assign(train, { p: 4990, v: 0 }); // it has reached its signal, the other is still on its way
    other.p = 4800;
    assert.equal(cameFirst(sim, train, q)?.id, other.id);
  }
});
test('when two come together, exactly one of them gives way', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { sim, train, other, q } = meeting({ mine: 1000, my: 25, far: 1000, seed });
    const mirrored = { A: q.j.B, B: q.j.A, sA: 5100, sB: 5000, bl: 0, foul: [{ line: q.j.A, lo: 5000, hi: 5100 }] };
    assert.notEqual(!!cameFirst(sim, train, q), !!cameFirst(sim, other, { j: mirrored, p: 5100 }), `day ${seed}`);
  }
});
test('nobody waits for a train that is far away, stuck, held up behind another, or kept back by them', () => {
  const late = { mine: 6000, my: 14 };
  assert.equal(days({ ...late, far: 4000, v: 25 }), 100);
  assert.equal(days({ ...late, far: 4700, v: 40 }), 0, 'too far away');
  assert.equal(days({ ...late, far: 4000, v: 14 }), 0, 'too long to wait for');
  assert.equal(days({ ...late, far: 1000, v: 0 }), 0, 'standing at a signal of its own');
  assert.equal(days({ ...late, far: 1000, ahead: true }), 0, 'behind another train');
  assert.equal(days({ ...late, far: 1500, on: 4000 }), 0, 'the one that asks stands in its way: it has to go');
  for (const sys of ['WR', 'HB']) assert.equal(days({ ...late, far: 1000, sys }), 0, sys);
});
test('nobody is kept for ever: three minutes at one place, two places, four minutes in all', () => {
  const { sim, train, q } = meeting({ mine: 400, far: 100 });
  const again = (o = {}, j = q.j) => cameFirst(sim, { ...train, ...o }, { ...q, j });
  train.gaveWay = new Map();
  assert.ok(again());
  sim.t += 170;
  assert.ok(again(), 'still within three minutes');
  sim.t += 20;
  assert.equal(again(), null, 'three minutes are over');
  assert.ok(again({}, { ...q.j }), 'a second place');
  assert.equal(again({}, { ...q.j }), null, 'not a third');
  assert.equal(again({ gaveWay: undefined, gaveTime: 250 }), null, 'has given way enough');
});
test('only time lost at a signal counts as waiting, not a stop for passengers', () => {
  const { sim, train, other } = meeting();
  const stand = (seconds) => {
    for (let i = 0; i < seconds; i++, sim.t++) tell(sim, train, other);
  };
  Object.assign(train, { state: 'dwell', dwellEnd: 5000 });
  stand(300);
  assert.ok(!hadEnough(train));
  assert.equal(keptWaiting(train, sim.t), false);
  train.state = 'run';
  stand(300);
  assert.ok(hadEnough(train));
  assert.equal(keptWaiting(train, sim.t), true);
  assert.equal(train.heldFor.why, '12137 Punjab Mail goes first');
  tell(sim, other, train);
  assert.equal(other.heldFor.why, '95001 slow local goes first');
});
test('two rakes at platforms whose tracks run together are never put down side by side: Dadar 13 and 14', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 1, t0: 840, chaos: 0, seed: 5 });
  for (let i = 0; i < 2400; i++) {
    sim.step(0.5);
    if (i % 60 === 0) assert.equal(contacts(sim).size, 0, [...contacts(sim)].join());
  }
});
test('while another train only just crosses, those that come later let the one that waits go next', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 1200, chaos: 0, seed: 5 });
  const find = (a, b) => [...net.jns.values()].find((j) => j.A.id === a && j.B.id === b);
  const [mine, across] = [find('C_U_KYN7', 'C_UF'), find('C_D5', 'C_DF')];
  for (const j of net.jns.values()) sim.points.free(j);
  across.road = { line: across.A, lo: across.sA - 60, hi: across.sA };
  const waiting = { id: '95312', path: { jn: [], pc: [], sig: [] }, p: 0, len: 250, stops: [{ p: 0, d: 0 }], gaveTime: 999 };
  const ask = (v) => {
    across.owner = { path: { jn: [] }, p: 0, len: 480, v };
    sim.points.ask(waiting, { j: mine, p: 0, end: 200, sig: null }, 200);
    return mine.futile;
  };
  assert.equal(ask(9), false, 'soon gone');
  assert.equal(ask(0), true, 'standing there: holding back others would not help');
});
test('nobody crosses out of a line while another train is let onto it just beyond', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 1200, chaos: 0, seed: 5 });
  const find = (a, b, near) => [...net.jns.values()].filter((j) => j.A.id === a && j.B.id === b).sort((p, q) => Math.abs(p.sB - near) - Math.abs(q.sB - near))[0];
  const joins = find('C_U_KYN1A', 'C_US', 0);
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
  const before = (a, b) => [...net.jns.values()].filter((j) => j.A.id === a && j.B.id === b && (j.A.loop || j.sA < j.A.st.KYN))[0]; // on the Mumbai side, or at the end of the platform
  const [enters, crosses] = [before('C_US', 'C_UF'), before('C_D_KYN7', 'C_DF')];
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
