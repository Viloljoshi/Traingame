// The Central main line as it runs now: 54 services with 15 coaches, the newest air-conditioned ones, and the expresses' times of April 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { trips } from './helpers.js';
import { printed15 } from '../tools/changes_2026.mjs';

const of = (n) => trips.filter((t) => t.n === n && t.k !== 'E');
test('every service of 15 coaches runs as printed, and no other Central train has 15', () => {
  assert.equal(printed15.length, 54);
  for (const { n, stops } of printed15) {
    const [t] = of(n);
    assert.ok(t, `${n} is missing`);
    assert.equal(t.c, 15, n);
    assert.deepEqual(
      t.s.map((s) => [s[0], s[1] % 1440]),
      stops.map(([c, m]) => [c, m % 1440]),
      n,
    );
  }
  const listed = new Set(printed15.map((x) => x.n));
  assert.deepEqual(
    trips.filter((t) => t.sys === 'CR' && t.k === 'L' && t.c === 15 && !listed.has(t.n)).map((t) => t.n),
    [],
  );
});
test('slow trains that became fast ones are gone under their old numbers', () => {
  for (const n of ['96301', '96341', '96019']) assert.equal(of(n).length, 0, n);
});
test('the air-conditioned trains of June 2026 are so from Monday to Saturday only', () => {
  for (const n of ['96612', '97502', '97618', '97408', '97164', '97630', '96603', '97501', '97615', '97389', '97157', '97433']) {
    const [week, sunday] = [63, 64].map((d) => of(n).find((t) => t.d === d));
    assert.match(week.r, /ac$/, n);
    assert.doesNotMatch(sunday.r, /ac$/, n);
  }
  const monday = trips.filter((t) => t.sys === 'CR' && t.k === 'L' && t.d & 1 && /ac$/.test(t.r));
  assert.equal(monday.length, 92);
});
test('expresses keep the times of April 2026', () => {
  for (const [n, c, m] of [
    ['12111', 'CSMT', 1250],
    ['12289', 'CSMT', 1235],
    ['12290', 'CSMT', 470],
    ['12116', 'CSMT', 390],
    ['22144', 'CSMT', 480],
    ['17318', 'DR', 1205],
    ['11301', 'CSMT', 475],
  ])
    assert.equal(of(n)[0].s.find((s) => s[0] === c)[1] % 1440, m, n);
});
test('a rake goes on as a train of its own kind on every day', () => {
  for (const t of trips.filter((q) => q.nx && q.k === 'L'))
    for (const next of trips.filter((q) => q.n === t.nx && q.k !== 'E' && q.d & t.d)) {
      assert.equal(/ac$/.test(next.r), /ac$/.test(t.r), `${t.n} -> ${next.n}`);
      assert.equal(next.c, t.c, `${t.n} -> ${next.n}`);
    }
});
