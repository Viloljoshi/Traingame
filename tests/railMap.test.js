import test from 'node:test';
import assert from 'node:assert/strict';
import { railMap } from '../src/audio/railMap.js';
import { SURFACES, surfaceAt } from '../src/audio/railSurface.js';
import { Path } from '../src/sim/network.js';
import { net } from './helpers.js';

const N = net();
const whole = new Path(N, [['C_DS', 'CSMT']], ['CSMT'], 'KYN', 'CSMT');
const map = railMap(whole);

test('hits are in order and every list has the same length', () => {
  for (const list of [map.g, map.k, map.n]) assert.equal(list.length, map.p.length);
  for (const list of [map.rough, map.worn, map.grit, map.hollow, map.place, map.base, map.seed]) assert.equal(list.length, map.at.length);
  for (let i = 1; i < map.p.length; i++) assert.ok(map.p[i] >= map.p[i - 1]);
  for (let i = 1; i < map.at.length; i++) assert.ok(map.at[i] > map.at[i - 1]);
});
test('the same place on the line sounds the same every time', () => {
  const again = railMap(new Path(N, [['C_DS', 'CSMT']], ['CSMT'], 'KYN', 'CSMT'));
  assert.deepEqual([...again.p], [...map.p]);
  assert.deepEqual([...again.seed], [...map.seed]);
});
test('a train that starts farther down the line meets the same joints in the same places', () => {
  const later = railMap(new Path(N, [['C_DS', 'DR']], ['DR'], 'KYN', 'DR'));
  const a = whole.pOf?.('TNA');
  const tail = [...later.p].slice(-60).map((p) => later.p.at(-1) - p);
  const same = [...map.p].slice(-60).map((p) => map.p.at(-1) - p);
  assert.ok(a === undefined || a > 0);
  tail.forEach((d, i) => assert.ok(Math.abs(d - same[i]) < 0.1, `${i}: ${d} and ${same[i]}`));
});
test('no stretch of joints is evenly spaced: nothing for the ear to lock on to', () => {
  const gaps = [];
  for (let i = 1; i < map.p.length; i++) gaps.push(map.p[i] - map.p[i - 1]);
  let run = 0;
  for (let i = 1; i < gaps.length; i++) {
    run = Math.abs(gaps[i] - gaps[i - 1]) < 0.002 ? run + 1 : 0;
    assert.ok(run < 4, `even gaps near ${map.p[i]}`);
  }
});
test('long quiet stretches without a single joint are the rule', () => {
  let quiet = 0;
  for (let i = 1; i < map.p.length; i++) if (map.p[i] - map.p[i - 1] > 150) quiet += map.p[i] - map.p[i - 1];
  assert.ok(quiet / whole.len > 0.4, String(quiet / whole.len));
});
test('welded rail has no joints and is the smoothest of all', () => {
  assert.ok(!SURFACES.smooth.joint);
  for (const [name, s] of Object.entries(SURFACES)) if (name !== 'smooth') assert.ok(s.rough >= SURFACES.smooth.rough, name);
  assert.equal(typeof surfaceAt, 'function');
});
