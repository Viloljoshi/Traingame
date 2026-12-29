// Nobody in a doorway touches anybody: not in the same doorway, and not in the train on the next track.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, lean } from '../src/world/people/anatomy.js';
import { besideCoach, roomOutside, vehicles } from '../src/world/people/beside.js';
import { inDoorway } from '../src/world/people/hanging.js';
import { someone } from '../src/world/people/wardrobe.js';
import { Ground } from '../src/world/people/ground.js';
import { APART } from '../src/world/people/walkers.js';
import { platformShape } from '../src/world/platformShape.js';
import { sizeOf } from '../src/world/people.js';
import { net } from './helpers.js';

const HEAD = 1.58; // height of the middle of the head
const HEADS = 0.4; // metres between the middles of two heads: twice as much as a head is wide
const HALF = 0.61;
const at = [0, 0, 0];
/** a point of the upper body in the measure of the train */
function place(q, who, x, y, z) {
  lean(q.pose, x, y, z, at);
  const s = sizeOf(who);
  const [c, n] = [Math.cos(q.yaw), Math.sin(q.yaw)];
  return [q.x + (at[0] * c - at[1] * n) * s, q.y + (at[0] * n + at[1] * c) * s, at[2] * s];
}
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** the people in one doorway: their heads, and how far out their heads and shoulders, and their hands, reach */
function doorway(n, side, hang, inset = 0) {
  const heads = [];
  let reach = 0;
  let hands = 0;
  for (let k = 0; k < 4; k++) {
    const who = someone(((n * 4 + k) * 0.6180339) % 1, 'men');
    const q = inDoorway(k, who, side, n % 2 ? 1 : -1, hang, HALF, 15, n * 0.7, inset);
    heads.push(place(q, who, 0, 0, HEAD));
    const s = sizeOf(who);
    const held = [P.handL, P.handR].map((o) => q.y + (q.pose[o] * Math.sin(q.yaw) + q.pose[o + 1] * Math.cos(q.yaw)) * s);
    const body = [-0.23, 0.23].map((y) => place(q, who, 0, y, 1.35)[1]);
    reach = Math.max(reach, Math.abs(heads[k][1]) + 0.12, ...body.map(Math.abs));
    hands = Math.max(hands, ...held.map(Math.abs));
  }
  return { heads, reach, hands };
}
test('heads in one doorway keep clear of each other, standing or leaning out', () => {
  for (let n = 0; n < 400; n++)
    for (const side of [1, -1])
      for (const hang of [0, 0.25, 0.5, 0.75, 1]) {
        const { heads } = doorway(n, side, hang);
        for (let a = 0; a < 4; a++)
          for (let b = a + 1; b < 4; b++) assert.ok(far(heads[a], heads[b]) > HEADS, `${a} and ${b}, hang ${hang}: ${far(heads[a], heads[b]).toFixed(2)} m`);
      }
});
/** two trains on tracks so far apart; the other is `ahead` metres further on */
function pair(apart, ahead = 0) {
  const frame = (x, y) => ({ m: {}, x, y, dx: 1, dy: 0 });
  const [a, b] = [0, 1].map((i) => ({ rake: { carLen: 21.4 }, frames: [frame(i * ahead, i * apart)] }));
  return { a, list: besideCoach(vehicles([a, b], [], 0, 0), a, a.frames[0]), f: a.frames[0] };
}
test('people in two trains side by side stay apart, however near the tracks are', () => {
  for (let apart = 4.2; apart < 6.5; apart += 0.1) {
    const { list, f } = pair(apart);
    const room = roomOutside(list, 0, 0, f, 1);
    const all = Array.from({ length: 200 }, (_, n) => doorway(n, 1, room.lean, room.inset));
    const gap = (k) => apart - 2 * Math.max(...all.map((d) => d[k]));
    assert.ok(gap('reach') > 0.45, `tracks ${apart.toFixed(1)} m apart: ${gap('reach').toFixed(2)} m between heads`);
    assert.ok(gap('hands') > 0.05, `tracks ${apart.toFixed(1)} m apart: ${gap('hands').toFixed(2)} m between hands`);
  }
});
test('they lean out again where nothing is beside them, and draw in little by little', () => {
  assert.deepEqual(roomOutside(pair(4.4).list, 0, 0, pair(4.4).f, -1), { lean: 1, inset: 0 });
  assert.equal(roomOutside(pair(7).list, 0, 0, pair(7).f, 1).lean, 1);
  let last = 0;
  for (let ahead = 10; ahead < 45; ahead += 1) {
    const { list, f } = pair(4.4, ahead);
    const now = roomOutside(list, 0, 0, f, 1).lean;
    assert.ok(now >= last && now - last < 0.12, `${ahead} m: ${now}`);
    last = now;
  }
  assert.equal(last, 1);
});
test('nobody waits closer to a bench than an arm from those who sit on it', () => {
  const n = net();
  for (const [code, sys] of [
    ['ADH', 'WR'],
    ['TNA', 'CR'],
    ['DR', 'CR'],
  ]) {
    const lines = Object.values(n.lines).filter((l) => l.sys === sys);
    for (const def of n.plats.filter((p) => p[0] === code && (p[1] || p[2]) && n.lines[p[1] || p[2]].sys === sys)) {
      const isl = platformShape(n, lines, def);
      if (!isl) continue;
      const all = new Ground(isl, code).spots.flat().sort((a, b) => a.d - b.d);
      for (let a = 0; a < all.length; a++)
        for (let b = a + 1; b < all.length && all[b].d - all[a].d < APART; b++) {
          const gap = Math.hypot(all[a].d - all[b].d, all[a].o - all[b].o);
          if (gap <= APART) assert.fail(`${code}: ${gap.toFixed(2)} m`);
        }
    }
  }
});
