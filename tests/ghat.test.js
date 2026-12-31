// The two lines to Pune beyond Karjat: expresses come in and go out on them, beside the single track to Khopoli.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net, trips } from './helpers.js';
import { Sim, Train } from '../src/sim/traffic.js';
import { Path } from '../src/sim/network.js';

const N = net();
const { C_UG, C_DG, C_UF, C_DF } = N.lines;
const of = (n) => trips.find((t) => t.n === n && t.k === 'X');
const puneSide = trips.filter((t) => t.k === 'X' && JSON.stringify(t.l).includes('LNL'));
const pathOf = (t) => new Path(N, t.l, [t.l[0][1]], t.l.at(-1)[1], t.l[0][1]);

test('two tracks of their own lead four kilometres on from Karjat, and clear of the Khopoli branch', () => {
  for (const [line, main] of [
    [C_UG, C_UF],
    [C_DG, C_DF],
  ]) {
    assert.ok(line.len > 4000, line.id);
    for (let s = 0; s <= line.len; s += 20) {
      const p = line.at(s, {});
      const q = main.project(p.x, p.y);
      const beyond = main.dir * (q.s - main.st.KJT);
      if (beyond > 650 && beyond < 2600) assert.ok(q.d > 3.7, `${line.id} ${s}: ${q.d} m from the branch`);
      const other = line === C_UG ? C_DG : C_UG;
      const o = other.project(p.x, p.y);
      if (o.s > 60 && o.s < other.len - 60) assert.ok(o.d > 3.85, `${line.id} ${s}: ${o.d} m from the other`);
    }
  }
});
test('every express by way of Karjat uses them, those for Shirdi and Karaikal that go round by Daund too', () => {
  assert.ok(puneSide.length > 130, `${puneSide.length}`);
  for (const t of puneSide)
    assert.ok(
      t.l.some(([line]) => line === (t.dir < 0 ? 'C_UG' : 'C_DG')),
      t.n,
    );
  for (const n of ['11041', '11042', '11017', '11018']) assert.ok(puneSide.includes(of(n)), n);
  for (const n of ['12131', '12132', '22147', '22148', '22223']) if (of(n)) assert.ok(!puneSide.includes(of(n)), n);
});
test('expresses call at Karjat at their published times, on platform 2', () => {
  for (const [n, a, d] of [
    ['17412', 308, 310],
    ['22144', 348, 350],
    ['11010', 481, 483],
    ['22105', 433, 435],
    ['11007', 522, 524],
  ]) {
    assert.deepEqual(
      of(n)
        .s.find(([c]) => c === 'KJT')
        .slice(1),
      [a, d],
      n,
    );
    const path = pathOf(of(n));
    assert.equal(path.piece(path.pOf('KJT')).line.no, '2', n);
  }
});
test('their way has no kinks, and it crosses the branch only where the points watch it', () => {
  for (const n of ['17412', '12124', '22105', '12127']) {
    const path = pathOf(of(n));
    const [a, b] = of(n).dir < 0 ? [0, 5200] : [path.len - 5000, path.len];
    let last = path.at(a, {});
    for (let p = a + 5; p < b; p += 5) {
      const q = path.at(p, {});
      assert.ok(Math.abs(Math.hypot(q.x - last.x, q.y - last.y) - 5) < 0.4, `${n} ${p}`);
      last = q;
    }
  }
});
test('a morning of trains in and out of the ghats: they come from beyond the platforms, pass the locals of Karjat and touch nobody', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 470, chaos: 0, seed: 4 });
  const first = new Map();
  let touched = 0;
  for (let i = 0; i < 45 * 120; i++) {
    sim.step(0.5);
    if (i % 20 === 0) touched += contacts(sim).size;
    for (const t of sim.trains) if (t.express && !first.has(t.id)) first.set(t.id, t.path.piece(t.p).line.id);
  }
  assert.equal(first.get('11010'), 'C_UG');
  assert.equal(touched, 0);
  assert.ok(!sim.trains.some((t) => t.stuck > 900));
});
test('an express that does not call at Karjat need not wait until the branch to Khopoli is empty', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 380, chaos: 0, seed: 1 });
  const express = new Train(sim, of('11140'));
  const joins = express.path.jn.find((q) => q.j.A.id === 'C_UG').j;
  assert.equal(sim.ontoSingle(joins), false);
  const local = trips.find((t) => t.n === '96003');
  const down = new Train(sim, local).path.jn.find((q) => q.j.B.id === 'C_DF').j;
  assert.equal(sim.ontoSingle(down), true);
});
