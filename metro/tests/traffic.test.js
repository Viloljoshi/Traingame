// The traffic keeps its rules: keeps left, waits at red, never drives into the car ahead, thins out at night.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Traffic, lanesOf, green, flowOf, pick } from '../src/sim/traffic.js';
import { roadShare } from '../src/sim/demand.js';
import { linesOf } from '../src/sim/line.js';

const read = async (f) => JSON.parse(await readFile(new URL(`../../public/metro/${f}`, import.meta.url)));
const [data, net] = await Promise.all([read('roads.json'), read('net.json')]);
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = (hour, seconds, day = 1) => {
  const p = linesOf(net)[1].stops[6];
  const at = linesOf(net)[1].at(p.s, 1, 0);
  const T = new Traffic(data, { day, random: seeded(5) });
  T.t = hour * 3600;
  T.around(at.x, at.y);
  for (let i = 0; i < seconds * 10; i++) T.step(0.1, hour * 3600 + i / 10);
  return T;
};
const eachLane = (T, f) => {
  for (const { lanes } of T.live.values()) lanes.forEach(f);
};

test('traffic keeps left', () => {
  const lanes = lanesOf({ w: 14, one: false });
  assert.ok(lanes.length >= 4);
  for (const l of lanes) assert.ok(l.off * l.dir > 0);
  assert.ok(lanesOf({ w: 14, one: true }).every((l) => l.dir === 1));
});
test('no car drives into the one ahead, and traffic keeps moving', () => {
  const T = run(18.5, 90);
  let moving = 0;
  eachLane(T, (l) =>
    l.cars.forEach((c, i) => {
      const a = l.cars[i + 1];
      if (a) assert.ok(a.u - a.len - c.u > -1.2, `${c.kind} into ${a.kind}: ${a.u - a.len - c.u}`);
      if (c.v > 0.5) moving++;
    }),
  );
  assert.ok(T.count > 60, `${T.count} cars`);
  assert.ok(moving / T.count > 0.3, `${moving} of ${T.count} move`);
});
test('both directions of a junction are never green together', () => {
  for (let t = 0; t < 200; t++) assert.ok(!(green(7, 0, t) && green(7, 1, t)));
});
test('roads fill in the evening and empty at night', () => {
  assert.ok(run(18.5, 20).count > run(3, 20).count * 2.5);
  assert.ok(roadShare(6, 9.5 * 3600) < roadShare(1, 9.5 * 3600));
  assert.ok(flowOf(1, 4).v < flowOf(0.2, 4).v * 0.6);
});
test('no auto rickshaws in the island city', () => {
  for (let r = 0; r < 1; r += 0.01) assert.notEqual(pick(r, true, 12), 'auto');
});
