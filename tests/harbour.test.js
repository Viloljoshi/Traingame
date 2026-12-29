// The Harbour and Trans-Harbour lines: both branches, the bridges, the junctions and the trains that change direction at Wadala Road.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net as makeNet, trips } from './helpers.js';
import { Sim, Train } from '../src/sim/traffic.js';
import { Demand } from '../src/sim/pax.js';

const net = makeNet();
const harbour = trips.filter((t) => t.sys === 'HB');
const sim = new Sim(net, trips, { sys: 'HB', day: 0, t0: 200, chaos: 0, seed: 5 });
const trip = (from, to) => harbour.find((t) => t.s[0][0] === from && t.to === to && !t.at);

test('every branch has its trains, both ways', () => {
  for (const [a, b] of [['CSMT', 'PNVL'], ['CSMT', 'GMN'], ['CSMT', 'BA'], ['CSMT', 'VSH'], ['CSMT', 'BEPR'], ['TNA', 'VSH'], ['TNA', 'PNVL'], ['TNA', 'NEU']]) // prettier-ignore
    for (const [from, to] of [[a, b], [b, a]]) assert.ok(trip(from, to), `${from} to ${to}`); // prettier-ignore
});
test('trains call at the stations in the order of the line and stand at a numbered platform at each', () => {
  for (const t of harbour) {
    const train = new Train(sim, t);
    assert.equal(train.stops.length, t.s.length, `${t.n} misses a station`);
    train.stops.forEach((s, i) => {
      assert.ok(!i || s.p > train.stops[i - 1].p, `${t.n} reaches ${s.c} before ${train.stops[i - 1]?.c}`);
      assert.ok(s.pf || train.path.piece(s.p).line.yard, `${t.n} has no platform at ${s.c}`);
    });
  }
});
test('a route never jumps: its points follow one another without a gap or a kink', () => {
  const seen = new Set();
  for (const t of harbour) {
    const key = JSON.stringify(t.l);
    if (seen.has(key)) continue;
    seen.add(key);
    const { path, stops } = new Train(sim, t);
    let last = null;
    for (let p = stops[0].p; p <= stops.at(-1).p; p += 5) {
      const q = path.at(p, {});
      if (last) {
        const step = Math.hypot(q.x - last.x, q.y - last.y);
        assert.ok(step > 4 && step < 6, `${t.n} moves ${step.toFixed(1)} m in 5 m at ${p.toFixed(0)} (${q.line.id})`);
        assert.ok(Math.abs(q.z - last.z) < 0.6, `${t.n} climbs ${(q.z - last.z).toFixed(2)} m in 5 m at ${p.toFixed(0)} (${q.line.id})`);
      }
      last = q;
    }
  }
});
test('a train between Goregaon and Panvel changes direction at Wadala Road and goes on as the same rake', () => {
  const first = harbour.filter((t) => t.at);
  assert.equal(first.length, 18);
  for (const t of first) {
    const second = harbour.find((q) => q.n === t.nx);
    assert.equal(t.at, 'VDLR');
    assert.equal(second.s[0][0], 'VDLR');
    assert.deepEqual([second.r, second.to, -second.dir], [t.r, t.to, t.dir]);
  }
});
test('the creek bridge before Vashi is nearly two kilometres long, and both tracks are on it', () => {
  for (const id of ['H_DM', 'H_UM']) {
    const line = net.lines[id];
    const runs = [...line.fl.matchAll(/1+/g)].map((m) => ({ at: m.index * 20, long: m[0].length * 20 }));
    const creek = runs.reduce((a, b) => (b.long > a.long ? b : a));
    assert.ok(creek.long > 1800 && creek.long < 2000, `${id}: ${creek.long} m`);
    const [near, far] = [line.st.MNKD, line.st.VSH].sort((a, b) => a - b);
    assert.ok(creek.at > near && creek.at + creek.long < far);
  }
});
test('the down line to Vashi crosses the up line from Thane at Turbhe, and the junction guards it', () => {
  const j = [...net.jns.values()].find((q) => q.A.id === 'H_DT' && q.B.id === 'H_DV');
  assert.ok(j.foul.some((f) => f.line.id === 'H_UT'));
});
test('the up line to Thane crosses the down Harbour line at Nerul, and the junction guards it', () => {
  const j = [...net.jns.values()].find((q) => q.A.id === 'H_UM' && q.B.id === 'H_UT');
  assert.ok(j.foul.some((f) => f.line.id === 'H_DM'));
});
test('people travel towards the city in the morning, on both branches', () => {
  const demand = new Demand(net, false, harbour);
  for (const code of ['NEU', 'KHAG', 'GV']) assert.ok(demand.rate('HB', code, -1, 510) > 1.5 * demand.rate('HB', code, 1, 510), code);
  assert.ok(demand.rate('HB', 'GMN', -1, 510) > 0);
  assert.equal(demand.up.CRCSMT.w, 0);
});
