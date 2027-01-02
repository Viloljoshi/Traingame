// Fast trains side by side: at Dadar, Borivali and Vasai Road a second one comes in, or leaves, while the first still stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { crossed, reroute } from '../src/sim/platforming.js';
import { HUBS, hubsOf, platformsFor, trackOf } from '../src/sim/hubs.js';
import { Path } from '../src/sim/network.js';
import { packSim, restoreSim } from '../src/sim/state.js';

const net = makeNet();
const numbers = (hub, trip) => platformsFor(hub, trip, net.order[hub.sys]).map((c) => c.no).sort().join(' '); // prettier-ignore
const calls = (t, code) => t.s.some(([c]) => c === code) && t.s[0][0] !== code && t.to !== code;
const fast = (hub, dir) =>
  trips.find((t) => t.sys === hub.sys && t.dir === dir && t.f && t.k === 'L' && calls(t, hub.code) && platformsFor(hub, t, net.order[hub.sys]).length);
const pfAt = (trip, hub) => {
  const o = platformsFor(hub, trip, net.order[hub.sys]).find((c) => JSON.stringify(c.legs) === JSON.stringify(trip.l));
  return o?.no;
};

test('every shared track is one of the network and carries the number it is listed with', () => {
  for (const hub of Object.values(HUBS))
    for (const dir of [1, -1])
      for (const no of Object.keys(hub.tracks[dir])) {
        const line = net.lines[trackOf(hub, no, dir)];
        assert.ok(line, `${hub.sys} ${hub.code} ${no}`);
        assert.equal(line.dir, dir);
        assert.equal(net.platform(line, hub.code), no);
        assert.ok(hub.lines.includes(line.id) || hub.beside[no] !== undefined, `where ${hub.code} ${no} lies`);
      }
});
test('fast trains have a choice at Dadar, Borivali and Vasai Road; slow ones and those that end there have none', () => {
  const { DR, DDR, BVI, BSR } = HUBS;
  assert.deepEqual([1, -1].map((d) => numbers(DR, fast(DR, d))), ['10 11', '11 12']); // prettier-ignore
  assert.deepEqual([1, -1].map((d) => numbers(DDR, fast(DDR, d))), ['3 5', '4 5']); // prettier-ignore
  assert.deepEqual([1, -1].map((d) => numbers(BVI, fast(BVI, d))), ['5 6', '6 7 8']); // prettier-ignore
  assert.equal(numbers(BSR, fast(BSR, -1)), '5 6');
  assert.equal(fast(BSR, 1), undefined, 'from Mumbai they would have to cross the up fast line to 6');
  for (const t of trips.filter((x) => x.k === 'L'))
    for (const hub of hubsOf(t.sys))
      if (!calls(t, hub.code) || t.l.every(([l]) => !l || /_[DU]S$/.test(l))) assert.equal(platformsFor(hub, t, net.order[hub.sys]).length, 0, `${t.n} ${hub.code}`);
});
test('the way the timetable gives a train is one of those it may be given, and each of them leads through the right platform', () => {
  const seen = new Set();
  for (const t of trips)
    for (const hub of hubsOf(t.sys)) {
      const all = platformsFor(hub, t, net.order[hub.sys]);
      if (!all.length) continue;
      assert.ok(pfAt(t, hub), `${t.n} ${hub.code}`);
      for (const { no, legs } of all) {
        const key = JSON.stringify([legs, hub.code]);
        if (seen.has(key)) continue;
        seen.add(key);
        const path = new Path(net, legs, [legs[0][1]], t.k === 'X' ? t.l.at(-1)[1] : t.to, legs[0][1]);
        assert.ok(
          path.pc.every((c) => c.s1 > c.s0 + c.bl),
          `${t.n} ${hub.code} ${no}: no room for the points`,
        );
        const piece = path.pc.find((c) => c.line.st[hub.code] >= c.s0 && c.line.st[hub.code] <= c.s1);
        assert.equal(piece?.line.id, trackOf(hub, no, t.dir), `${t.n} ${hub.code} ${no}`);
      }
    }
  assert.ok(seen.size > 100);
});
test('crossing the other fast line to reach a platform is reckoned with', () => {
  const { DDR, BVI } = HUBS;
  assert.equal(crossed(DDR, [['W_UF', 'BVI'], ['W_U_DDR5', 'DDR'], ['W_UF', 'DDR', 1]], '5'), 0); // prettier-ignore
  assert.equal(crossed(DDR, [['W_DF', 'CCG'], ['W_D_DDR5', 'DDR'], ['W_DF', 'DDR', 1]], '5'), 2); // prettier-ignore
  assert.equal(crossed(DDR, [['W_DF', 'CCG'], ['W_DS', 'DDR'], ['W_DF', 'DDR', 1]], '1'), 2); // prettier-ignore
  assert.equal(crossed(BVI, [['W_DF', 'CCG'], ['W_D_BVI6', 'BVI'], ['W_DF', 'BVI', 1]], '6'), 0); // prettier-ignore
});
test('fifteen coaches are booked at the short platform 4 of Dadar only while a train that begins or ends its run stands at 5, and use platform 1 on the way home', () => {
  const { DDR } = HUBS;
  const long = trips.filter((t) => t.sys === 'WR' && t.c === 15 && t.d & 1 && platformsFor(DDR, t, net.order.WR).length);
  const count = (dir, no) => long.filter((t) => t.dir === dir && pfAt(t, DDR) === no).length;
  for (const t of trips.filter((x) => x.sys === 'WR' && x.c < 15)) assert.ok(!numbers(DDR, t).includes('1'), t.n);
  assert.ok(count(1, '1') >= 15, `${count(1, '1')} at platform 1`);
  assert.equal(count(1, '5'), 0);
  assert.ok(count(-1, '5') > count(-1, '4'), `${count(-1, '5')} at 5, ${count(-1, '4')} at 4`);
  const atDadar = (t) => t.s.find(([c]) => c === 'DDR')?.[1];
  const others = trips.filter((t) => t.sys === 'WR' && t.d & 1 && !calls(t, 'DDR') && t.l.some(([line]) => line?.endsWith('DDR5')));
  for (const t of long.filter((x) => x.dir < 0 && pfAt(x, DDR) === '4')) assert.ok(others.some((o) => Math.abs(atDadar(o) - atDadar(t)) < 16), t.n); // prettier-ignore
});

/** seconds with two fast trains of one direction at the platforms at once, how often one ran in beside another, and trains that touched */
function rush(sys, code, t0, minutes, day = 1) {
  const hub = Object.values(HUBS).find((h) => h.sys === sys && h.code === code);
  const sim = new Sim(makeNet(), trips, { sys, day, t0, chaos: 1, seed: 2 });
  const out = { beside: 0, seconds: 0, touched: 0 };
  const came = new Set();
  for (let i = 0; i < minutes * 120; i++) {
    sim.step(0.5);
    if (i % 4) continue;
    if (i % 40 === 0) out.touched += contacts(sim).size;
    const at = sim.trains.filter((t) => !t.gone && t.next()?.c === code && Object.hasOwn(hub.tracks[t.dir], t.next().pf) && Math.abs(t.next().p - t.p) < 300);
    for (const dir of [1, -1]) {
      const here = at.filter((t) => t.dir === dir);
      const still = here.filter((t) => t.state === 'dwell');
      if (still.length > 1) out.seconds += 2;
      for (const t of here) if (t.v > 2 && still.some((o) => o !== t && o.next().pf !== t.next().pf) && !came.has(t)) came.add(t);
    }
  }
  return { ...out, beside: came.size };
}
for (const [sys, code, t0, least] of [
  ['WR', 'BVI', 510, 3],
  ['WR', 'DDR', 510, 3],
  ['CR', 'DR', 510, 2],
])
  // prettier-ignore
  test(`${sys} ${code}: in the morning rush fast trains run in beside one that still stands, and none touch`, () => {
    const { beside, seconds, touched } = rush(sys, code, t0, 75);
    assert.equal(touched, 0);
    assert.ok(beside >= least, `${beside} ran in beside another, ${seconds} s with two at once`);
  });
test('platforms given at two stations of one run both hold, also in a saved game', () => {
  const at = (t, code) => t.stops.find((s) => s.c === code)?.pf;
  const fresh = () => new Sim(makeNet(), trips, { sys: 'WR', day: 1, t0: 520, chaos: 0, seed: 1 });
  const sim = fresh();
  const way = (t, hub, no) => platformsFor(hub, t.trip, net.order.WR, t.legs || t.trip.l).find((c) => c.no === no);
  const ahead = (t, code) => t.stops.find((s) => s.c === code)?.p - t.p;
  let t;
  for (let i = 0; i < 60 * 120 && !t; i++) {
    sim.step(0.5);
    t = sim.trains.find((x) => x.dir < 0 && ahead(x, 'BVI') > 2500 && way(x, HUBS.BVI, '8') && way(x, HUBS.DDR, '5') && at(x, 'BVI') === '7');
  }
  assert.ok(t, 'a fast train on its way to Borivali');
  reroute(sim, t, HUBS.BVI, way(t, HUBS.BVI, '8'));
  reroute(sim, t, HUBS.DDR, way(t, HUBS.DDR, '5'));
  assert.deepEqual([at(t, 'BVI'), at(t, 'DDR')], ['8', '5']);
  const again = fresh();
  restoreSim(again, JSON.parse(JSON.stringify(packSim(sim))), trips);
  const twin = again.trains.find((x) => x.id === t.id);
  assert.deepEqual([at(twin, 'BVI'), at(twin, 'DDR'), twin.p], ['8', '5', t.p]);
});
