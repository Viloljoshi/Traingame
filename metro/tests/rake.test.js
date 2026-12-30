import test from 'node:test';
import assert from 'node:assert/strict';
import { RAKES } from '../src/sim/rakes.js';
import { DOOR_W, SEATS, STAND, bays, benches, crown, doorSpots, halfWidth, innerHalf, roofLine } from '../src/world/rake/layout.js';
import { Nose } from '../src/world/rake/nose.js';
import { lookOf } from '../src/world/rake/looks.js';
import { BANDS } from '../src/world/rake/glsl.js';

const all = Object.values(RAKES);

test('doors are as many as the rake says, symmetrical and clear of the car ends', () => {
  for (const r of all) {
    const d = doorSpots(r);
    assert.equal(d.length, r.doors, r.id);
    d.forEach((x, i) => assert.ok(Math.abs(x + d[d.length - 1 - i]) < 1e-9, r.id));
    assert.ok(d.at(-1) + DOOR_W / 2 < r.carL / 2 - 2, `${r.id} has no room for the cab`);
  }
});

test('seats lie inside the car, off the doorways, and face the aisle', () => {
  for (const r of all) {
    const doors = doorSpots(r);
    for (const cab of [undefined, true, false]) {
      const seats = SEATS(r, cab);
      assert.ok(seats.length >= 24, `${r.id} ${cab} ${seats.length}`);
      for (const s of seats) {
        assert.ok(Math.abs(s.z) < innerHalf(r) && Math.abs(s.x) < r.carL / 2);
        assert.ok(doors.every((x) => Math.abs(x - s.x) > DOOR_W / 2));
        assert.ok(-Math.sin(s.yaw) * s.z < 0, 'faces the middle');
      }
    }
    assert.ok(SEATS(r, false).length > SEATS(r, true).length);
    assert.equal(SEATS(r).length, 2 * bays(r).reduce((n, b) => n + benches(r).find((q) => q.x0 > b.x0 && q.x1 < b.x1).n, 0));
  }
});

test('people stand clear of the benches', () => {
  for (const r of all) {
    const places = STAND(r);
    assert.ok(places.length > 40);
    for (const p of places) {
      const bench = benches(r).some((b) => p.x > b.x0 && p.x < b.x1 && Math.abs(p.z) > innerHalf(r) - 0.6);
      assert.ok(!bench, `${r.id} ${p.x} ${p.z}`);
    }
  }
});

test('the outside narrows towards the top and the roof meets the side', () => {
  for (const r of all) {
    assert.ok(halfWidth(r, 3.1) < halfWidth(r, 1.6));
    const roof = roofLine(r);
    assert.ok(Math.abs(roof[0][1] - halfWidth(r, roof[0][0])) < 1e-9);
    assert.ok(Math.abs(roof.at(-1)[0] - crown(r)) < 1e-9 && roof.at(-1)[1] === 0);
  }
});

// Lines that share one fleet in reality (sameAs) share its look; every other train has one of its own.
test('every fleet has a look of its own that the shader can hold', () => {
  const picture = (r) => {
    const { bands, win, front } = lookOf(r);
    return JSON.stringify([bands, win, front, r.paint, r.nose]);
  };
  for (const r of all) {
    assert.ok(lookOf(r).bands.length <= BANDS, r.id);
    if (r.sameAs) assert.equal(picture(r), picture(RAKES[r.sameAs]), `${r.id} is the same train as ${r.sameAs}`);
  }
  const fleets = all.filter((r) => !r.sameAs);
  assert.equal(new Set(fleets.map(picture)).size, fleets.length);
});

test('the nose starts behind the last door, ends short of the coupler and is widest at the side wall', () => {
  for (const r of all) {
    const nose = new Nose(r, lookOf(r));
    assert.ok(nose.x0 > doorSpots(r).at(-1) + DOOR_W / 2 + 0.2, r.id);
    assert.ok(nose.tipX < r.carL / 2);
    const [side, tip] = [nose.raw(1, nose.sigma(1.5)), nose.raw(0, nose.sigma(nose.d.tip))];
    assert.ok(Math.abs(side[2] - halfWidth(r, 1.5)) < 0.01 && Math.abs(side[0] - nose.x0) < 0.01, r.id);
    assert.ok(Math.abs(tip[0] - nose.tipX) < 0.02 && Math.abs(tip[2]) < 1e-6, r.id);
    assert.ok(nose.skin(0, nose.sigma(1.5)).n[0] > 0.5 && nose.skin(1, nose.sigma(1.5)).n[2] > 0.5, 'faces outwards');
  }
});
