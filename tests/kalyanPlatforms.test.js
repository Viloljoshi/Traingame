// Kalyan in the rush: fast trains share platforms 4 to 7, one that would have to wait is sent to an empty platform, and the guard rings in good time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { HUBS, platformsFor as platformsAt, trackOf } from '../src/sim/hubs.js';
import { lentRails } from '../src/sim/lent.js';
import { reroute } from '../src/sim/platforming.js';
import { packSim, restoreSim } from '../src/sim/state.js';
import { Player } from '../src/game/player.js';
import { PlatformCalls } from '../src/game/platformCalls.js';

const net = makeNet();
const order = net.order.CR;
const { KYN } = HUBS;
const platformsFor = (trip) => platformsAt(KYN, trip, order);
const central = trips.filter((t) => t.sys === 'CR');
const at = (t, code = 'KYN') => t.stops.find((s) => s.c === code);

test('fast trains from Mumbai may use 4, 5, 6 and 7; platform 4 is one way, so none to Mumbai is ever sent there', () => {
  const down = platformsFor(central.find((t) => t.n === '95125')).map((c) => c.no); // prettier-ignore
  assert.deepEqual(down, ['4', '5', '6', '7']);
  for (const t of central.filter((x) => x.dir < 0)) {
    const all = platformsFor(t);
    assert.ok(!all.some((c) => c.no === '4' || c.legs.some(([line]) => line === 'C_DF')), t.n);
  }
});
test('the way the timetable gives a train is always one of those it may be given', () => {
  for (const t of central) {
    const all = platformsFor(t);
    if (all.length) assert.ok(all.some((c) => JSON.stringify(c.legs) === JSON.stringify(t.l)), t.n); // prettier-ignore
  }
});
test('slow trains and those that begin or end at Kalyan keep their platform', () => {
  for (const t of central) if (t.to === 'KYN' || t.s[0][0] === 'KYN' || t.n.startsWith('96') || t.n.startsWith('97')) if (!t.f && t.k !== 'X' && t.l.every(([l]) => !/_[DU]F$/.test(l || ''))) assert.equal(platformsFor(t).length, 0, t.n); // prettier-ignore
});
test('a train from Mumbai at platform 5 stands on the rails of the up fast line', () => {
  const line = net.lines[trackOf(KYN, '5', 1)];
  const { over } = line;
  assert.equal(over.id, 'C_UF');
  const s = line.st.KYN;
  const r = lentRails(line, s - 100, s + 100);
  const [a, b] = [line.at(s, {}), over.at((r.a + r.b) / 2, {})];
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1);
});

test('platform 5 keeps its home signal before it and its starter at the end, for trains to Mumbai', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 1060, chaos: 0, seed: 1 });
  const { sig, st } = sim.net.lines.C_UF;
  const near = sig.map((g) => [g.kind, g.s - st.KYN]).filter(([, d]) => Math.abs(d) < 600);
  assert.deepEqual(near.map(([kind]) => kind), ['H', 'S']); // prettier-ignore
  assert.ok(near[0][1] < -300 && near[1][1] > 150, JSON.stringify(near));
});
/** the evening with a fast local that stands at platform 4 long after its time */
function evening(late = 22) {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 1115, chaos: 0, seed: 1 });
  let stuck = null;
  const used = new Map();
  let together = 0;
  let touched = 0;
  for (let i = 0; i < 40 * 120; i++) {
    sim.step(0.5);
    if (i % 40 === 0) touched += contacts(sim).size;
    const here = sim.trains.filter((t) => t.dir > 0 && t.state === 'dwell' && t.next()?.c === 'KYN' && ['4', '5', '6', '7'].includes(t.next().pf));
    if (!stuck && here[0]?.next().pf === '4' && !here[0].express) {
      [stuck] = here;
      stuck.dwellEnd = stuck.faultUntil = sim.t + late * 60; // a fault: it does not leave sooner to make way
    }
    if (here.length > 1) together += 0.5;
    for (const t of here) used.set(t.id, t.next().pf);
  }
  return { sim, stuck, used, together, touched };
}
test('behind a local that stands at platform 4 for 22 minutes the others take the empty platforms', () => {
  const { stuck, used, together, touched } = evening();
  const others = [...used].filter(([id]) => id !== stuck.id);
  assert.equal(at(stuck).pf, '4');
  assert.ok(others.filter(([, pf]) => pf !== '4').length >= 3, JSON.stringify(others));
  assert.ok(together > 120, `${together} s with two at once`);
  assert.equal(touched, 0);
});
test('a train sent to another platform keeps its place, its stops and what was noted there, and comes through a saved game', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 1060, chaos: 0, seed: 1 });
  let t;
  for (let i = 0; i < 40 * 120 && !t; i++) {
    sim.step(0.5);
    t = sim.trains.find((x) => x.dir > 0 && !x.express && at(x)?.pf === '4' && at(x).p - x.p > 2500 && at(x).p - x.p < 4500);
  }
  const before = { p: t.p, ...t.path.at(t.p, {}) };
  const stops = t.stops.map((s) => [s.c, s.late]);
  const listed = [...t.stops]; // as the driver's list of stops holds them
  reroute(sim, t, KYN, platformsFor(t.trip).find((c) => c.no === '5')); // prettier-ignore
  const after = t.path.at(t.p, {});
  assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 0.01 && t.p === before.p);
  assert.deepEqual(t.stops.map((s) => [s.c, s.late]), stops); // prettier-ignore
  assert.equal(at(t).pf, '5');
  assert.ok(
    t.stops.every((x, i) => x === listed[i]),
    'the list of stops shows the new platform',
  );
  const again = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 1060, chaos: 0, seed: 1 });
  restoreSim(again, JSON.parse(JSON.stringify(packSim(sim))), trips);
  const twin = again.trains.find((x) => x.id === t.id);
  assert.ok(twin, 'it is still there');
  assert.equal(at(twin).pf, '5');
  assert.equal(twin.p, t.p);
});
test('nobody starts from platform 5 while a train from Mumbai stands there', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 1, t0: 420, chaos: 1, seed: 3 });
  for (let i = 0; i < 100 * 120; i++) {
    sim.step(0.5);
    if (i % 40) continue;
    assert.deepEqual([...contacts(sim)], []);
  }
});
test('the guard rings within a minute and a half of stopping, even when the train is early', () => {
  const trip = trips.find((t) => t.n === '95125');
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: trip.s[0][1] - 1, chaos: 0, skip: trip.n, seed: 5 });
  const player = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, startStop: 0 });
  const rung = [];
  for (let i = 0; i < 40 * 600 && rung.length < 5; i++) {
    sim.step(0.1);
    player.update(0.1, {});
    for (const e of player.events.splice(0)) {
      if (e.type === 'arrived') Object.assign(player.t.stops[player.t.si], { d: sim.t + 600 });
      if (e.type === 'guard' && player.t.si) rung.push(sim.t - player.t.arr);
    }
  }
  assert.ok(rung.length >= 5, `${rung.length} bells`);
  for (const s of rung) assert.ok(s <= 90 && s >= 14, `${s} s`);
});
test('at platform 5 the doors open on the same platform whichever way the train runs', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 1060, chaos: 0, seed: 1 });
  const calls = Object.assign(Object.create(PlatformCalls.prototype), { g: { net: sim.net } });
  const side = (id) => {
    const line = sim.net.lines[id];
    return calls.doorSide({ p: 0, stops: [{ c: 'KYN', p: 0 }], path: { piece: () => ({ line }) } }, 'KYN');
  };
  const [up, down] = [side('C_UF'), side('C_D_KYN5')];
  assert.ok(up, 'the side is known');
  assert.equal(down, up === 'l' ? 'r' : 'l');
});
