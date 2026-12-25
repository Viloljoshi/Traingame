import test from 'node:test';
import assert from 'node:assert/strict';
import { ARM, HIP, LEG, P, newPose, reach, stride } from '../src/world/people/anatomy.js';
import { inDoorway } from '../src/world/people/hanging.js';
import { contactAt, strideAt, walk } from '../src/world/people/poses.js';
import { passengers } from '../src/world/people/saloon.js';
import { someone } from '../src/world/people/wardrobe.js';
import { doorway } from '../src/world/people/doors.js';
import { hanging, taken } from '../src/world/riders.js';
import { sizeOf } from '../src/world/people.js';
import { RAKES } from '../src/sim/rakes.js';

const load = (share, o = {}) => ({ pax: share * 4800, cap: 4800, v: 15, rake: { autoDoors: false }, ...o });

test('people hang out only in the rush, from full trains with open doors that are on the move', () => {
  assert.equal(hanging(load(0.95), 1120), 1);
  assert.equal(hanging(load(0.95), 1400), 0);
  assert.equal(hanging(load(0.3), 1120), 0);
  assert.equal(hanging(load(0.95, { v: 1 }), 1120), 0);
  assert.equal(hanging(load(0.95, { rake: { autoDoors: true } }), 1120), 0);
  assert.equal(doorway(load(0.05)), 0);
  assert.equal(doorway(load(0.9)), 4);
});
test('whoever hangs has a grip within reach, a foot on the floor of the coach and nobody in his place', () => {
  const half = 0.61;
  for (let n = 0; n < 300; n++)
    for (const hang of [0, 0.5, 1])
      for (const side of [1, -1]) {
        const at = [];
        for (let k = 0; k < 4; k++) {
          const who = someone(((n * 4 + k) * 0.6180339) % 1, 'men');
          const q = inDoorway(k, who, side, n % 2 ? 1 : -1, hang, half, 15, n * 0.7);
          at.push([q.x, q.y]);
          for (const s of [1, -1]) {
            assert.ok(reach(q.pose, s) < ARM[0] + ARM[1] + 0.03, `place ${k}, hang ${hang}: arm ${s} would need ${reach(q.pose, s).toFixed(2)} m (person ${who})`);
          }
          const planted = [P.footL, P.footR].filter((o) => {
            const c = Math.cos(q.yaw);
            const y = q.y + (q.pose[o] * Math.sin(q.yaw) + q.pose[o + 1] * c);
            return q.pose[o + 2] < 0.12 && Math.abs(y) < 1.9;
          });
          assert.ok(planted.length >= 1, `place ${k}, hang ${hang}: no foot on the floor`);
          const s = planted[0] === P.footL ? 1 : -1;
          assert.ok(stride(q.pose, s) < LEG[0] + LEG[1] + 0.06, `place ${k}: leg of ${stride(q.pose, s).toFixed(2)} m`);
          assert.ok(Math.abs(q.y) < 2.2, 'clear of masts and platforms');
        }
        for (let a = 0; a < 4; a++)
          for (let b = a + 1; b < 4; b++)
            assert.ok(Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]) > (hang === 0.5 ? 0.3 : 0.38), `places ${a} and ${b} at hang ${hang}`);
      }
});
test('the hand of whoever hangs by the rail is on the rail', () => {
  let held = 0;
  for (let n = 0; n < 400; n++)
    for (const k of [0, 1]) {
      const who = someone((n * 0.6180339) % 1, 'men');
      const q = inDoorway(k, who, 1, 1, 1, 0.61, 0, 0);
      const s = sizeOf(who);
      const [c, n2] = [Math.cos(q.yaw), Math.sin(q.yaw)];
      const off = Math.min(
        ...[P.handL, P.handR].map((o) =>
          Math.min(...[1, -1].map((e) => Math.hypot(q.x + (q.pose[o] * c - q.pose[o + 1] * n2) * s - e * 0.7, q.y + (q.pose[o] * n2 + q.pose[o + 1] * c) * s - 1.89))),
        ),
      );
      if (off < 0.03) held++;
    }
  assert.ok(held === 800, `${held} of 800 hold on`);
});
test('passengers inside do not stand in each other, in the doorways or beyond the walls', () => {
  for (const [id, cab] of [
    ['siemens', false],
    ['siemens', true],
    ['bhelac', false],
  ]) {
    const all = passengers(id, RAKES[id], cab, false, 0).flatMap((b) => [...b.sit, ...b.stand, ...b.sides.flatMap((s) => [...s.sit, ...s.stand])]);
    assert.ok(all.length > 80, `${id}: ${all.length}`);
    for (const q of all) assert.ok(Math.abs(q.y) < 1.62 && Math.abs(q.x) < 10.4);
    for (let a = 0; a < all.length; a++)
      for (let b = a + 1; b < all.length; b++) assert.ok(Math.hypot(all[a].x - all[b].x, all[a].y - all[b].y) > 0.2, `${id}: ${a} and ${b}`);
  }
  assert.ok(taken(0.95).floor === 1 && taken(0.1).floor === 0 && taken(0.1).seats < 0.5);
});
test('a foot on the ground stays where it is while the body moves on', () => {
  const p = newPose();
  for (const v of [0.8, 1.3, 2.6]) {
    const s = strideAt(v);
    let spot = null;
    for (let f = 0.02; f < contactAt(v) - 0.02; f += 0.02) {
      walk(p, 5, f, v, 0);
      const x = f * s + p[P.footL];
      spot ??= x;
      assert.ok(Math.abs(x - spot) < 1e-6);
      assert.ok(Math.hypot(p[0], p[2] - HIP.z + p[P.drop]) <= LEG[0] + LEG[1] + 1e-3, 'the leg reaches');
    }
  }
});
