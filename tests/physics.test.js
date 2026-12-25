import test from 'node:test';
import assert from 'node:assert/strict';
import { accel, brakeForce } from '../src/sim/physics.js';
import { BRAKE, NOTCHES, brakeDemand, brakePosition, powerDemand } from '../src/sim/notches.js';
import { PLAYABLE, RAKES } from '../src/sim/rakes.js';
import { Drive, tuned } from '../src/game/handle.js';

const DT = 1 / 60;
const FREE = { blocked: false, emergency: false };
const pax = (r, load) => load * r.crush * r.cars[0];
/** metres and seconds to a stand from a speed in km/h; notch 5 is the emergency brake */
function stop(id, { feel = 'quick', kmh = 80, notch = 4, load = 0.5, wet = false }) {
  const r = tuned(RAKES[id], feel);
  const d = new Drive();
  let [v, m, t] = [kmh / 3.6, 0, 0];
  while (v > 0.03 && t < 300) {
    const f = d.step(r, -Math.min(notch, 4) / 4, v, { blocked: false, emergency: notch === 5 }, DT);
    v = Math.max(0, v + accel(r, r.cars[0], pax(r, load), v, f.power, f.brake, 0, 0, wet).a * DT);
    m += v * DT;
    t += DT;
  }
  return { m, t };
}
/** seconds to a speed in km/h, or the speed reached after a minute and a half */
function away(id, { feel = 'quick', kmh = 40, notch = 4, load = 0.5 }) {
  const r = tuned(RAKES[id], feel);
  const d = new Drive();
  let [v, t] = [0, 0];
  while (v < kmh / 3.6 && t < 90) {
    v = Math.max(0, v + accel(r, r.cars[0], pax(r, load), v, d.step(r, notch / NOTCHES, v, FREE, DT).power, 0, 0, 0).a * DT);
    t += DT;
  }
  return { t, kmh: v * 3.6 };
}

test('full service stops from 80 km/h in about the distance of 0.85 to 1.05 m/s² in quick, 0.7 to 0.82 in real', () => {
  const mean = (id, feel) => (80 / 3.6) ** 2 / 2 / stop(id, { feel }).m;
  for (const id of PLAYABLE) {
    const [q, r] = [mean(id, 'quick'), mean(id, 'real')];
    assert.ok(q > 0.85 && q < 1.05, `${id} quick ${q}`);
    assert.ok(r > 0.68 && r < 0.82, `${id} real ${r}`);
  }
});
test('each brake notch bites clearly harder than the one before, and the emergency brake hardest', () => {
  for (const id of ['siemens', 'jessop', 'bhelac']) {
    const at = [1, 2, 3, 4, 5].map((notch) => stop(id, { notch }).m);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] < at[i - 1] * 0.8, `${id} notch ${i + 1}: ${at}`);
  }
});
test('a full brake is there within a second and a half, the emergency brake within one', () => {
  const r = tuned(RAKES.siemens, 'quick');
  const [full, emer] = [new Drive(), new Drive()];
  let b = 0;
  let e = 0;
  for (let t = 0; t < 1.5; t += DT) b = full.step(r, -1, 20, FREE, DT).brake;
  for (let t = 0; t < 1; t += DT) e = emer.step(r, -1, 20, { blocked: false, emergency: true }, DT).brake;
  assert.ok(b > r.brake * 0.97, String(b));
  assert.ok(e > r.emerg * 0.97, String(e));
});
test('rain and a full train lengthen the stop, but a light brake is untouched by rain', () => {
  const dry = stop('jessop', {}).m;
  assert.ok(stop('jessop', { wet: true }).m > dry * 1.08);
  assert.ok(stop('jessop', { load: 1 }).m > dry * 1.04);
  assert.equal(brakeForce(RAKES.siemens, 0.2, 0.5, 15, true), brakeForce(RAKES.siemens, 0.2, 0.5, 15, false));
});
test('power comes and goes without a jerk', () => {
  const r = tuned(RAKES.siemens, 'quick');
  const d = new Drive();
  let was = 0;
  let speed = 0;
  let full = 0;
  for (let i = 0; i < 240; i++) {
    const { power } = d.step(r, i < 180 ? 1 : 0, 2, FREE, DT);
    if (!full && power > 0.98) full = i * DT;
    const now = (power - was) / DT;
    assert.ok(Math.abs(now) < 2.7, `too fast at ${i}`);
    assert.ok(Math.abs(now - speed) < 0.7 || power === 0 || power === 1, `a step at ${i}: ${speed} to ${now}`);
    [was, speed] = [power, now];
  }
  assert.ok(full > 1.5 && full < 2, String(full));
  assert.equal(was, 0);
});
test('notch one is for shunting, two and three run out of breath in turn', () => {
  for (const id of PLAYABLE) {
    const [one, two, three] = [1, 2, 3].map((notch) => away(id, { notch, kmh: 200 }).kmh);
    assert.ok(one > 8 && one < 18, `${id} ${one}`);
    assert.ok(two > one * 2.2 && two < 62, `${id} ${two}`);
    assert.ok(three > two * 1.3, `${id} ${three}`);
  }
});
test('the air-conditioned rakes get away at least as fast as the best of the others', () => {
  for (const feel of ['quick', 'real'])
    for (const kmh of [40, 80]) {
      const time = (id) => away(id, { feel, kmh }).t;
      const best = Math.min(...PLAYABLE.filter((id) => !RAKES[id].ac).map(time));
      for (const id of PLAYABLE.filter((x) => RAKES[x].ac)) assert.ok(time(id) <= best + 0.05, `${id} ${feel} to ${kmh}: ${time(id)} against ${best}`);
    }
});
test('handle position and brake effort are each other’s inverse', () => {
  const r = RAKES.siemens;
  for (let b = 0.05; b < r.brake; b += 0.05) assert.ok(Math.abs(brakeDemand(r, brakePosition(r, b)) - b) < 1e-9);
  assert.equal(brakePosition(r, 9), 1);
  assert.ok(Math.abs(brakeDemand(r, 0.25) - BRAKE[0] * r.brake) < 1e-12);
});
test('more handle never means less pull', () => {
  for (const id of ['jessop', 'siemens'])
    for (let v = 0; v < 30; v += 0.7) for (let n = 0.05; n <= 1; n += 0.05) assert.ok(powerDemand(RAKES[id], n, v) >= powerDemand(RAKES[id], n - 0.05, v) - 1e-9);
});
test('the train stays put at rest with the brake on, on any slope', () => {
  for (const g of [-0.01, 0, 0.01]) assert.equal(accel(RAKES.siemens, 12, 500, 0, 0, 0.4, g, 0).a, 0);
});
