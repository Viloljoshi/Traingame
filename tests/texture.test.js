// What makes the train sound like steel and not like a noise generator: fluttering roll, blows that differ, grinding brakes, dry creaks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TrainDsp } from '../src/audio/dsp/trainDsp.js';
import { Friction } from '../src/audio/dsp/friction.js';
import { Body } from '../src/audio/dsp/body.js';
import { Blows, Roll } from '../src/audio/dsp/wheels.js';
import { Band } from '../src/audio/dsp/filters.js';
import { soundOf } from '../src/audio/dsp/rakeSound.js';
import { SURFACES } from '../src/audio/railSurface.js';

const RATE = 32000;
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const band = (x, hz) => {
  const f = [new Band(RATE, hz, 1), new Band(RATE, hz, 1)];
  return x.map((v) => f[1].run(f[0].run(v)));
};
/** how much the level of a sound goes up and down from one 20 ms to the next few, in decibels */
function restless(x) {
  const n = RATE / 50;
  const level = Array.from({ length: Math.floor(x.length / n) }, (_, i) => 20 * Math.log10(rms(x.subarray(i * n, (i + 1) * n)) + 1e-9));
  const mean = level.reduce((a, b) => a + b, 0) / level.length;
  return Math.sqrt(level.reduce((a, b) => a + (b - mean) ** 2, 0) / level.length);
}

test('the roll flutters even on good rail, it is not a steady hiss', () => {
  const roll = new Roll(RATE, 5);
  const out = new Float32Array(RATE * 8);
  const v = 20;
  for (let i = 0; i < out.length; i++) {
    if (i % 64 === 0) roll.settle(3000 + (v * i) / RATE, 77, v, SURFACES.smooth.rough, 0);
    out[i] = roll.run();
  }
  assert.ok(restless(band(out.subarray(RATE), 1000)) > 3.5);
});
test('wind at the door comes in slaps and has no hiss above the wheels', () => {
  const body = new Body(RATE);
  const out = new Float32Array(RATE * 6);
  for (let i = 0; i < out.length; i++) {
    if (i % 64 === 0)
      body.settle({ x: 3000 + (21 * i) / RATE, seed: 77, v: 21, a: 0, shake: 0, voice: { ...soundOf('siemens'), creak: 0, rattle: 0 }, wind: 1, rough: 0.25 });
    out[i] = body.run();
  }
  assert.ok(restless(out.subarray(RATE)) > 2);
  assert.ok(rms(band(out, 5000)) < rms(band(out, 700)) * 0.35);
});
test('brake blocks grind and pulse with the wheels, they do not hiss like gas', () => {
  const friction = new Friction(RATE);
  const out = new Float32Array(RATE * 4);
  for (let i = 0; i < out.length; i++) {
    if (i % 64 === 0) friction.settle(12, 3.8, 0, 3000, 77, { ...soundOf('jessop'), squeal: 0 });
    out[i] = friction.run();
  }
  assert.ok(rms(band(out, 4000)) < rms(band(out, 300)) * 0.35);
  assert.ok(restless(out.subarray(RATE)) > 1.5);
});
test('a creak is a run of dry ticks and never a note', () => {
  const body = new Body(RATE);
  body.settle({ x: 0, seed: 1, v: 0, a: 0, shake: 0, voice: { ...soundOf('siemens'), creak: 0, rattle: 0 }, wind: 0, rough: 0 });
  for (const which of [0.1, 0.5, 0.9]) {
    body.groan(which, 10);
    const out = Float32Array.from({ length: RATE }, () => body.run());
    assert.ok(rms(out.subarray(0, RATE / 10)) > 1e-4);
    assert.ok(rms(out.subarray(RATE * 0.7)) < rms(out.subarray(0, RATE / 10)) * 0.02, 'over within two thirds of a second');
    // a note would look the same one, two, three beats later
    const head = out.subarray(0, RATE / 5);
    for (let lag = 60; lag < 700; lag++) {
      let dot = 0;
      for (let i = 0; i + lag < head.length; i++) dot += head[i] * head[i + lag];
      assert.ok(dot / (rms(head) ** 2 * head.length) < 0.6, `sings at ${Math.round(RATE / lag)} Hz`);
    }
  }
});
test('the older bogie hits harder and lands twice; the air-sprung one is duller', () => {
  const blow = (rake) => {
    const b = new Blows(RATE);
    b.suit(soundOf(rake));
    b.strike(0.6, 0.6, 0.5);
    return Float32Array.from({ length: RATE / 4 }, () => b.run());
  };
  const [old, late] = [blow('jessop'), blow('medhaac')];
  const bright = (x) => rms(band(x, 2500)) / rms(x);
  assert.ok(bright(old) > bright(late) * 1.5, `${bright(old)} ${bright(late)}`);
  const after = (x) => rms(x.subarray(RATE * 0.045, RATE * 0.075)) / rms(x.subarray(0, RATE * 0.03));
  assert.ok(after(old) > after(late) * 1.2, `${after(old)} ${after(late)}`);
});
test('small spots on worn rail are met at uneven moments', () => {
  const e = new Float32Array(0);
  const { rough, worn, grit } = SURFACES.worn;
  const d = new TrainDsp(RATE, { rake: 'jessop' });
  d.setRoute({
    p: e,
    g: e,
    k: e,
    n: e,
    at: Float32Array.of(0),
    rough: Float32Array.of(rough),
    worn: Float32Array.of(worn),
    grit: Float32Array.of(grit),
    seed: Int32Array.of(77),
  });
  const at = [];
  let now = 0;
  d.blows.scuff = (size, hard, wait) => size > 0.02 && at.push(now + wait);
  const out = new Float32Array(RATE / 200);
  for (; now < 6; now += 1 / 200) {
    d.set({ p: 3000 + now * 20, v: 20, cars: 12, level: 1, ear: 131, place: 'coach' });
    d.render(out);
  }
  at.sort((a, b) => a - b);
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const spread = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length);
  assert.ok(at.length > 20 && spread / mean > 0.6, `${at.length} ${spread / mean}`);
});
test('a tunnel is much louder at an open door, and hardly at all in a sealed coach', () => {
  const e = new Float32Array(0);
  const gain = (rake, place) => {
    const level = [0, 2].map((kind) => {
      const d = new TrainDsp(RATE, { rake });
      d.setRoute({
        p: e,
        g: e,
        k: e,
        n: e,
        at: Float32Array.of(0),
        rough: Float32Array.of(0.25),
        worn: Float32Array.of(0),
        place: Uint8Array.of(kind),
        seed: Int32Array.of(77),
      });
      d.set({ p: 3000, v: 18, cars: 12, level: 1, ear: 131, place });
      const out = new Float32Array(RATE * 4);
      d.render(out);
      return rms(out.subarray(RATE * 2));
    });
    return level[1] / level[0];
  };
  assert.ok(gain('siemens', 'door') > 2);
  assert.ok(gain('bhelac', 'coach') < 1.6);
});
test('a train standing at a platform is never dead silent: fans turn under the ceiling', () => {
  for (const rake of ['jessop', 'siemens', 'medhaac']) {
    const d = new TrainDsp(RATE, { rake });
    d.set({ p: 100, v: 0, brake: 0.3, cars: 12, level: 1, ear: 131, place: 'coach' });
    const out = new Float32Array(RATE * 4);
    d.render(out);
    const level = 20 * Math.log10(rms(out.subarray(RATE * 3)));
    assert.ok(level > -62 && level < -40, `${rake} ${level}`);
  }
});
