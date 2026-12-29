import test from 'node:test';
import assert from 'node:assert/strict';
import { slices, whileHidden } from '../src/game/background.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
test('time is made up for in small steps, but not the hours a computer slept', () => {
  assert.deepEqual(slices(0), []);
  assert.deepEqual(slices(0.066), [0.066]);
  const second = slices(1);
  assert.equal(second.length, 10);
  assert.ok(Math.abs(sum(second) - 1) < 1e-9 && Math.max(...second) <= 0.1 + 1e-9);
  assert.ok(sum(slices(3600)) <= 0.1);
});
test('the game is moved on only while its tab is hidden, and no time is lost or counted twice', () => {
  let look;
  let tick = null;
  let t = 0;
  let played = 0;
  const page = { hidden: false, addEventListener: (_, f) => (look = f) };
  whileHidden((dt) => (played += dt), { page, now: () => t, start: (f) => ((tick = f), () => (tick = null)) });
  assert.equal(tick, null);
  t = 5000;
  page.hidden = true;
  look();
  look();
  for (let i = 0; i < 100; i++) {
    t += 66;
    tick();
  }
  assert.ok(Math.abs(played - 6.6) < 1e-6, `${played} s`);
  page.hidden = false;
  look();
  assert.equal(tick, null, 'the pictures take over again');
});
