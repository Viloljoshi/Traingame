import test from 'node:test';
import assert from 'node:assert/strict';
import { RAKES } from '../src/sim/rakes.js';
import { motor, pulses } from '../src/audio/train/motor.js';
import { Rails } from '../src/audio/train/rails.js';
import { character, mix, passing } from '../src/audio/train/mix.js';

const rolling = (m) => m.saloon + m.cruise + m.tunnel + m.beside;

test('an inverter starts at its own rate and then sheds pulses as the train gathers speed', () => {
  const { voice } = RAKES.crrc;
  assert.equal(pulses(voice, 5), 0);
  const seen = [];
  let n = 0;
  for (let f = 0; f < 200; f += 0.5) {
    n = pulses(voice, f, n);
    if (seen.at(-1) !== n) seen.push(n);
  }
  assert.deepEqual(seen, [0, 15, 9, 7, 5]);
});
test('switching never runs far above its rate, and does not hunt between two steps', () => {
  for (const { voice, id } of Object.values(RAKES)) {
    const m = {};
    let changes = 0;
    let last = 0;
    for (let i = 0; i < 400; i++) {
      motor(voice, 12 + 0.02 * Math.sin(i), 1, m);
      if (i > 5 && m.pulses !== last) changes++;
      last = m.pulses;
      assert.ok(m.carrier <= voice.base * 1.61 || m.pulses === voice.steps[0], `${id} ${m.carrier}`);
    }
    assert.ok(changes <= 1, `${id} changed ${changes} times`);
  }
});
test('motors are silent when coasting and let go of the train before it stands', () => {
  const { voice } = RAKES.bemlY;
  assert.equal(motor(voice, 15, 0).loud, 0);
  assert.ok(motor(voice, 0.3, -1).loud < 0.01);
  assert.ok(motor(voice, 10, -1).loud > 0.3);
  assert.ok(motor(voice, 10, -0.8).loud > 0.7 * motor(voice, 10, 0.8).loud, 'braking mirrors pulling');
});
test('the Alstom trains are the quiet ones', () => {
  const at = (r) => motor(r.voice, 8, 1).loud;
  assert.ok(at(RAKES.aqua) < 0.5 * at(RAKES.crrc));
  assert.ok(at(RAKES.metropolis) < 0.5 * at(RAKES.bemlR));
});
test('rolling gets louder with speed everywhere', () => {
  for (const inside of ['cab', 'saloon', 'out'])
    for (const kind of ['via', 'ramp', 'bore']) {
      let last = -1;
      for (let v = 0; v <= 24; v += 2) {
        const now = rolling(mix({ v, notch: 0, kind, inside, gap: 5 }, RAKES.aqua.voice));
        assert.ok(now > last, `${inside} ${kind} ${v}`);
        last = now;
      }
    }
});
test('a tunnel is fuller, the street is not heard in it, and nothing is NaN without the optional facts', () => {
  const m = (kind) => mix({ v: 20, kind, inside: 'saloon', street: 1, rain: 1 }, RAKES.aqua.voice);
  assert.ok(m('bore').tunnel > 4 * m('via').tunnel);
  assert.equal(m('bore').street + m('bore').rain, 0);
  for (const [k, v] of Object.entries(mix({ v: 3 }, RAKES.aqua.voice))) assert.ok(Number.isFinite(v), k);
});
test('trains have a character of their own', () => {
  const all = Object.keys(RAKES).map((id) => character(id).join());
  assert.equal(new Set(all).size, all.length);
  assert.ok(passing([{ d: 3, v: 20 }]) > 5 * passing([{ d: 40, v: 20 }]));
  assert.equal(passing(undefined), 0);
});
test('rail gaps are rare on the line, close together in points, and come as pairs of axles', () => {
  const count = (kind, metres) => {
    let seed = 7;
    const rails = new Rails(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const at = [];
    let gaps = 0;
    for (let x = 0; x < metres; x += 0.5) {
      let any = false;
      rails.advance(0.5, 20, kind, 'saloon', (after, strength) => {
        any = true;
        assert.ok(after >= 0 && strength > 0 && strength <= 1.5);
        at.push(after);
      });
      gaps += any;
    }
    return { gaps, at };
  };
  const line = count('via', 10000);
  assert.ok(line.gaps > 12 && line.gaps < 40, `${line.gaps}`);
  assert.ok(count('points', 200).gaps > 15);
  const first = line.at.slice(0, 2);
  assert.ok(Math.abs(first[1] - first[0] - 2.3 / 20) < 1e-9);
});
