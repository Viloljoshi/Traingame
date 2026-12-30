import test from 'node:test';
import assert from 'node:assert/strict';
import { RAKES } from '../src/sim/rakes.js';
import { assemble } from '../src/world/cab/index.js';
import { barShare, clockText, dialAngle, dialMax, effort, metres, nameOf } from '../src/world/cab/dmi.js';
import { LOOK_IDS, lookIdOf } from '../src/world/cab/looks.js';
import { baked, prepared } from '../src/world/cab/bake.js';
import { leanOf } from '../src/world/cab/controls.js';

const all = Object.values(RAKES);
const rooms = new Map(all.map((r) => [r.id, assemble(r)]));
const each = (fn) => all.forEach((r) => fn(rooms.get(r.id), r));
const pieces = (kit) => [kit.body, kit.print, ...kit.parts.map((p) => p.build), ...kit.screens.map((s) => s.build)];

test('six looks, all in use, and a driver only where the rake has one', () => {
  assert.equal(LOOK_IDS.length, 6);
  assert.deepEqual([...new Set(all.map(lookIdOf))].sort(), [...LOOK_IDS].sort());
  each(({ look }, r) => assert.equal(!!look.driver, r.mode !== 'auto', r.id));
});

test('the dial starts left, ends right and never leaves its scale', () => {
  assert.equal(dialMax(80), 120);
  assert.equal(dialMax(undefined), 120);
  assert.ok(Math.abs(dialAngle(50, 100)) < 1e-9, 'half speed is upright');
  assert.ok(dialAngle(0, 100) < 0 && dialAngle(100, 100) > 0);
  assert.equal(dialAngle(500, 100), dialAngle(100, 100));
  assert.equal(dialAngle(NaN, 100), dialAngle(0, 100));
});

test('the distance bar falls steadily to nothing', () => {
  const at = Array.from({ length: 1100 }, (_, i) => barShare(i));
  assert.equal(at[0], 0);
  assert.equal(at[1099], 1);
  at.slice(1).forEach((v, i) => assert.ok(v >= at[i], `at ${i} m`));
});

test('colours of the needle and words on the screens', () => {
  assert.equal(effort(0).share, 0);
  assert.deepEqual([effort(0.5).share, effort(0.5).colour], [0.5, 'green']);
  assert.deepEqual([effort(-2).share, effort(-2).colour], [1, 'yellow']);
  assert.equal(effort(NaN).share, 0);
  assert.deepEqual([metres(7.4), metres(123), metres(1540), metres(undefined)], ['7 m', '120 m', '1.5 km', '0 m']);
  assert.deepEqual([clockText(9.5), clockText(34200), clockText('07:15')], ['09:30:00', '09:30:00', '07:15']);
  assert.deepEqual(nameOf('Dadar'), { mr: '', en: 'Dadar' });
  assert.deepEqual(nameOf(undefined), { mr: '', en: '' });
});

test('the handle leans both ways and stops at its ends', () => {
  assert.ok(leanOf(1) * leanOf(-1) < 0);
  assert.equal(leanOf(3), leanOf(1));
});

test('every cab is made of finite numbers and stays within its triangles', () => {
  each(({ kit }, r) => {
    let triangles = 0;
    for (const b of pieces(kit)) {
      assert.ok([...b.p, ...b.n].every(Number.isFinite), r.id);
      triangles += b.i.length / 3;
    }
    assert.ok(triangles < 55000, `${r.id}: ${triangles}`); // wipers and glass come on top
  });
});

test('the light worked out for a cab is finite', () => {
  for (const id of ['aqua', 'gold']) {
    const { kit, plan, quads } = rooms.get(id);
    const room = { quads: prepared(quads), boxes: [...kit.boxes, ...kit.slabs], lamps: kit.lamps, floor: plan.floor, ceiling: plan.ceiling };
    assert.ok([...baked(room, kit.body)].every(Number.isFinite), id);
  }
});

test('the cab fits in its car', () => {
  each(({ kit, plan }, r) => {
    const { p } = kit.body;
    for (let i = 0; i < p.length; i += 3) {
      assert.ok(Math.abs(p[i + 2]) < r.width / 2, `${r.id} is too wide at ${p.slice(i, i + 3)}`);
      assert.ok(p[i] < r.carL / 2 && p[i + 1] > r.floor - 0.05 && p[i + 1] < r.height, `${r.id} sticks out at ${p.slice(i, i + 3)}`);
    }
    assert.ok(Math.abs(plan.eye[1] - 2.4) < 1e-9 && plan.eye[2] <= 0, r.id);
  });
});

test('the desk leaves the view open: lowest 22 % of a 16:9 picture at 62 degrees', () => {
  const line = Math.tan((31 * Math.PI) / 180) * (1 - 2 * 0.22);
  each(({ desk, plan }, r) => {
    const [x, y, z] = plan.eye;
    for (let l = desk.left; l <= desk.right; l += 0.02) {
      const s = desk.section(l);
      const top = desk.spot(l, Math.min(desk.far(l), s.out + s.depth + s.run), s.top);
      const ahead = top[0] - x;
      const wide = Math.abs(top[2] - z) / ahead;
      if (wide > Math.tan((31 * Math.PI) / 180) * (16 / 9)) continue; // outside the picture
      assert.ok((y - top[1]) / ahead >= line - 1e-6, `${r.id} at ${l.toFixed(2)}: ${((y - top[1]) / ahead).toFixed(3)}`);
    }
  });
});

test('a driverless desk ends ahead of the opening to the saloon', () => {
  each(({ desk, plan, look }, r) => {
    if (look.driver) return;
    for (const l of [desk.left, desk.right]) assert.ok(desk.spot(l, desk.section(l).out, 0)[0] > plan.back + 0.03, r.id);
  });
});
