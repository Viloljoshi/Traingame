// Thane: trains that start there and run away from Mumbai use platform 3 and let a train at platform 2 go first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';

const local = trips.filter((t) => t.k === 'L' && t.sys === 'CR');

test('only trains that start at Thane and run away from Mumbai use platform 3', () => {
  for (const t of local) {
    const uses = t.l.some((l) => /_TNA3$/.test(l[0]));
    assert.equal(uses, t.dir > 0 && t.s[0][0] === 'TNA', t.n);
  }
});
test('slow trains that start at Thane for Mumbai use platform 1', () => {
  const starters = local.filter((t) => t.dir < 0 && t.s[0][0] === 'TNA' && !t.l.some((l) => l[0] === 'C_UF'));
  assert.ok(starters.length > 60);
  for (const t of starters) assert.equal(t.l[0][0], 'C_U_TNA1', t.n);
});
test('a starter at platform 3 does not leave in front of a train at platform 2', () => {
  const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 1050, chaos: 0, seed: 5 });
  const line = sim.net.lines.C_DS;
  const moving = new Set();
  for (let i = 0; i < 90 * 120; i++) {
    sim.step(0.5);
    for (const t of sim.trains) {
      if (moving.has(t) || t.path.piece(t.p).line.id !== 'C_D_TNA3' || t.v < 1) continue;
      moving.add(t);
      const beside = line.tr.filter((s) => s.t !== t && s.b > line.st.TNA - 160 && s.b < line.st.TNA + 160 && s.t.v < 0.1);
      assert.deepEqual(
        beside.map((s) => s.t.id),
        [],
        `${t.id} left first`,
      );
    }
  }
  assert.ok(moving.size > 1);
});
