import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { changeAhead, fitRouteLights, lampAt, leadsTo, routesSet } from '../src/world/routeLights.js';

const N = net();
for (const sys of ['CR', 'WR', 'HB']) new Sim(N, trips, { sys, day: 0, t0: 500, chaos: 0, seed: 1 });
fitRouteLights(N);

test('every track change has route lights on the signal before it', () => {
  const led = (j) => j.B.yard && !j.A.sig.some((g) => g.s < j.sA - 5); // no signal in between: the one at the platform holds the train until these points are set too
  const bare = [...N.jns.values()].filter((j) => !led(j) && !j.A.sig.findLast((g) => g.s < j.sA - 5)?.arms?.has(leadsTo(j)));
  assert.deepEqual(
    bare.map((j) => j.key),
    [],
  );
});
test('the lamps lean to the side the train goes', () => {
  for (const [from, to] of [
    ['C_DF', 'C_DS'],
    ['C_DS', 'C_DF'],
    ['C_UF', 'C_U6'],
  ]) {
    const j = [...N.jns.values()].find((q) => q.A.id === from && q.B.id === to);
    const a = j.A.at(j.sA, {});
    const b = j.B.at(j.sB, {});
    const right = (b.x - a.x) * a.ty - (b.y - a.y) * a.tx > 0;
    assert.equal(leadsTo(j), right ? 1 : -1);
    assert.equal(lampAt(leadsTo(j), 4)[0] > 0, right);
  }
});
for (const sys of ['CR', 'HB'])
  test(`${sys}: a train given a crossing sees its route lit, and straight trains do not`, () => {
    const sim = new Sim(N, trips, { sys, day: 0, t0: 500, chaos: 0, seed: 1 });
    let lit = 0;
    for (let i = 0; i < 1800; i++) {
      sim.step(0.5);
      if (i % 20) continue;
      const set = routesSet(sim);
      lit += set.size;
      for (const g of set.keys()) assert.ok([...N.jns.values()].some((j) => j.owner?.path.sig.some((q) => q.g === g && q.j?.j === j)));
    }
    assert.ok(lit > 10, `${lit}`);
  });
test('the driver is told of a change of track before it, with its side and the track it leads to', () => {
  const sim = new Sim(N, trips, { sys: 'CR', day: 0, t0: 500, chaos: 0, seed: 1 });
  sim.step(0.5);
  const trains = sim.trains.filter((t) => t.path.jn.length);
  assert.ok(trains.length > 5);
  for (const { path } of trains) {
    const c = path.jn[0];
    const told = (p) => changeAhead({ path, p, sg: path.sig.filter((g) => g.p <= p).length });
    const near = told(c.sig ? c.sig.p - 50 : c.p - 50);
    assert.equal(near.side, leadsTo(c.j));
    assert.match(near.to, /^(slow line|fast line|5th line|6th line|platform \S+)$/);
    assert.ok(near.here && near.d > 0);
    assert.ok(!c.sig || told(c.p + 1).past);
    assert.notEqual(told(c.end + 1)?.d, c.p - c.end - 1);
  }
});
