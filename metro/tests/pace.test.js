// Smoothness before sharpness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../src/game/pace.js';

const run = (p, dt, seconds) => {
  let changes = 0;
  for (let t = 0; t < seconds; t += dt) changes += p.tick(dt);
  return changes;
};
test('a smooth ride keeps its full sharpness', () => {
  const p = new Pace();
  assert.equal(run(p, 1 / 60, 30), 0);
  assert.equal(p.share, 1);
});
test('a slow one gets coarser, but not without end', () => {
  const p = new Pace();
  for (let i = 0; i < 1500; i++) p.tick(0.08 * p.share ** 2);
  assert.ok(p.share >= 0.6 && p.share < 0.7);
});
test('even one that is slower than a hitch', () => {
  const p = new Pace();
  for (let i = 0; i < 200; i++) p.tick(Math.min(0.1, 0.12 * p.share ** 2));
  assert.ok(p.share < 0.9);
});
test('where fewer dots do not help, as on a screen of 30 pictures a second, it stays sharp', () => {
  const p = new Pace();
  run(p, 1 / 30, 20);
  assert.equal(p.share, 1);
});
test('it recovers without swinging back to what was too much', () => {
  const p = new Pace();
  const cost = (share) => Math.max(1 / 60, (0.027 * (share * share + 0.2)) / 1.2); // seconds a picture takes
  let changes = 0;
  for (let t = 0; t < 240;) {
    const dt = cost(p.share);
    const now = p.tick(dt);
    t += dt;
    if (t > 90) changes += now;
  }
  assert.ok(changes <= 2, `${changes} changes`);
  assert.ok(cost(p.share) < 1 / 48);
});
test('a pause does not count', () => {
  const p = new Pace();
  for (let i = 0; i < 200; i++) p.tick(i % 50 ? 1 / 60 : 0.1);
  assert.equal(p.share, 1);
});
