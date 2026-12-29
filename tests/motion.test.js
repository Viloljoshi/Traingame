// The cab: a little movement at middling speeds, a steady view at cruising speed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { net as makeNet, trips } from './helpers.js';
import { Sim, Train } from '../src/sim/traffic.js';

globalThis.matchMedia = () => ({ matches: false });
const { Motion } = await import('../src/game/motion.js');
const sim = new Sim(makeNet(), trips, { sys: 'CR', day: 0, t0: 200, chaos: 0, seed: 5 });
const { path } = new Train(
  sim,
  trips.find((t) => t.n === '96333'),
);
/** how far the eye moves along one axis while running at `kmh` for a minute on straight track: mean and greatest, thousandths of a metre or radian */
function ride(kmh, axis) {
  const straight = Object.assign(Object.create(path), { curv: () => 0 });
  const [motion, v, dt] = [new Motion(), kmh / 3.6, 1 / 60];
  let [sum, most] = [0, 0];
  for (let i = 0; i < 3600; i++) {
    const { [axis]: z } = motion.update({ path: straight, v, a: 0, p: 9000 + i * v * dt }, 0, dt);
    if (i < 300) continue;
    sum += z * z;
    most = Math.max(most, Math.abs(z));
  }
  return { mean: Math.sqrt(sum / 3300) * 1000, most: most * 1000 };
}
for (const axis of ['z', 'y', 'roll'])
  test(`at cruising speed the cab moves less than at middling speed (${axis})`, () => {
    const slow = ride(45, axis);
    assert.ok(slow.mean > 0.3, 'a train is not a picture');
    for (const kmh of [85, 100, 110]) {
      const fast = ride(kmh, axis);
      assert.ok(fast.mean < slow.mean * 0.8, `${kmh} km/h: ${fast.mean.toFixed(2)} against ${slow.mean.toFixed(2)}`);
      assert.ok(axis !== 'z' || fast.most < 2.5, `${kmh} km/h: ${fast.most.toFixed(1)} mm up or down`);
    }
  });
