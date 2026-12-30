// Expresses run late by as much as they do in reality, and come in from Pune among the locals of Karjat and Badlapur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contacts, net, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { lateToday, mayBeLate, usualDelay } from '../src/sim/lateness.js';

const today = trips.filter((t) => t.sys === 'CR' && t.d & 1);
const trip = (n) => today.find((t) => t.n === n);
const DAYS = 400;
const drawn = Array.from({ length: DAYS }, (_, seed) => lateToday(today, seed, 1));

test('over many days every express is as late as its running history says, and on some days it is on time', () => {
  for (const [n, usual] of [
    ['17412', 24],
    ['22144', 48],
    ['11010', 17],
    ['22158', 192],
    ['12124', 8],
  ]) {
    assert.equal(usualDelay(trip(n)), usual);
    const late = drawn.map((d) => (d.get(n) || 0) / 60);
    const mean = late.reduce((a, b) => a + b) / DAYS;
    assert.ok(mean > usual * 0.6 && mean < usual * 1.2, `${n}: ${mean} minutes`);
    assert.ok(late.some((m) => !m) && late.every((m) => !m || (m >= 3 && m <= 240)), n);
  }
});
test('trains that have come a long way are later than those that start in Mumbai, and a local is never late from the start', () => {
  const mean = (dir) => {
    const all = today.filter((t) => mayBeLate(t) && t.dir === dir);
    return all.reduce((sum, t) => sum + usualDelay(t), 0) / all.length;
  };
  assert.ok(mean(-1) > 2 * mean(1), `${mean(-1)} ${mean(1)}`);
  const express = new Set(today.filter((t) => t.k === 'X').map((t) => t.n));
  for (const d of drawn) for (const n of d.keys()) assert.ok(express.has(n), n);
});
test('the same day of the same game is late in the same way, other days are not', () => {
  assert.deepEqual(lateToday(today, 9, 1), lateToday(today, 9, 1));
  assert.notDeepEqual(lateToday(today, 9, 1), lateToday(today, 10, 1));
  assert.equal(lateToday(today, 9, 0).size, 0);
});
test('on about every second morning an express for Mumbai comes through Karjat around the fast local of 7:19', () => {
  const up = today.filter((t) => t.k === 'X' && t.dir < 0 && t.l[0][1] === 'LNL' && t.s[0][0] !== 'DR');
  const due = (t) => t.s[0][1] - (t.s[0][0] === 'KYN' ? 37 : 0); // at Karjat
  const between = (d, a, b) => up.some((t) => due(t) + (d.get(t.n) || 0) / 60 >= a && due(t) + (d.get(t.n) || 0) / 60 < b);
  const share = drawn.filter((d) => between(d, 410, 470)).length / DAYS;
  assert.ok(share > 0.4 && share < 0.75, `${share}`);
});
test('a late express comes that much later', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 300, chaos: 1, seed: 3 });
  const plain = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 300, chaos: 0, seed: 3 });
  const at = (s, n) => s.queue.find(([, t]) => t.n === n)?.[0];
  const [n, late] = [...sim.behind].find(([k]) => at(sim, k) && at(plain, k));
  assert.equal(Math.round(at(sim, n) - at(plain, n)), late);
});
test('a night train that is hours late is still to come when the game begins in the morning', () => {
  const seed = drawn.findIndex((d) => d.get('22158') > 190 * 60 && d.get('22158') < 235 * 60);
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 320, chaos: 1, seed });
  assert.ok(sim.queue.some(([, t]) => t.n === '22158'));
});
test('an express from Pune reaches Karjat although a local is far down the branch to Khopoli', () => {
  const sim = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 320, chaos: 0, seed: 1 });
  let seen = false;
  let touched = 0;
  for (let i = 0; i < 45 * 120; i++) {
    sim.step(0.5);
    if (i % 40 === 0) touched += contacts(sim).size;
    seen ||= sim.trains.some((t) => t.id === '22144' && t.stops[0].late !== null && t.stops[0].late < 300 && t.si > 0);
  }
  assert.ok(seen, 'it never came, or late');
  assert.equal(touched, 0);
});
