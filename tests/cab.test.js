import test from 'node:test';
import assert from 'node:assert/strict';
import { RAKES, PLAYABLE } from '../src/sim/rakes.js';
import { halfW } from '../src/world/cargeo.js';
import { surface } from '../src/world/frontShape.js';
import { buildCab } from '../src/world/cabs/plan.js';
import { LOOKS } from '../src/world/cabs/looks.js';
import { WALL, paneMesh } from '../src/world/cabs/shell.js';
import { bake, flatPane } from '../src/world/cabs/light.js';
import { wiperGeometry, wiperPlan } from '../src/world/cabs/wipers.js';
import { Cab } from '../src/world/cab.js';
import { LAMP, LAMPS } from '../src/world/cabs/kit.js';
import { needleShape } from '../src/world/cabs/needles.js';
import { Soup, sphere } from './rays.js';

const TRIANGLES = 80000;
const RAYS = 6000;
const cabs = new Map();
const cabOf = (id) => {
  if (!cabs.has(id)) cabs.set(id, buildCab(RAKES[id], id));
  return cabs.get(id);
};
const glassOf = (c) =>
  [...c.panes, ...c.sides].map((p) => {
    const m = paneMesh(p);
    return new Soup(m.pts.flat(), m.idx);
  });
/** where a camera can stand in a cab, see game/cameras.js: the driver's eye, the desk view and a head leaning a little each way */
const standing = ([x, y, z]) => [
  [x, y, z],
  [x + 0.02, 0.72, z - 0.12],
  [x + 0.05, y - 0.06, z + 0.05],
];

for (const id of PLAYABLE) {
  test(`${id}: nothing outside is seen from the cab except through glass`, () => {
    const c = cabOf(id);
    const walls = new Soup(c.kit.body.p, c.kit.body.i);
    const glass = glassOf(c);
    const escaped = [];
    let clear = 0;
    for (const eye of standing(c.eye))
      for (const d of sphere(RAYS)) {
        const hit = walls.hits(eye, d)[0];
        if (hit) continue;
        if (glass.some((g) => g.hits(eye, d, true).length)) clear++;
        else escaped.push(d.map((v) => v.toFixed(3)).join(' '));
      }
    assert.deepEqual(escaped, []);
    assert.ok(clear > RAYS * 0.05, `only ${clear} rays reach the outside`);
  });
  test(`${id}: the back of a surface is never the nearest thing`, () => {
    // a wall seen from behind is not drawn, so the picture would show what lies beyond it
    const c = cabOf(id);
    const walls = new Soup(c.kit.body.p, c.kit.body.i);
    const wrong = sphere(RAYS).filter((d) => {
      const [front, any] = [walls.hits(c.eye, d)[0], walls.hits(c.eye, d, true)[0]];
      return front && any.t < front.t - 0.03 && front.t > 0.2;
    });
    assert.ok(wrong.length <= RAYS * 0.002, `${wrong.length} of ${RAYS}: ${wrong.slice(0, 5).map((d) => d.map((v) => v.toFixed(2)).join(' '))}`);
  });
  test(`${id}: track and signals can be seen from the driver's place`, () => {
    const c = cabOf(id);
    const walls = new Soup(c.kit.body.p, c.kit.body.i);
    const nose = c.front.nose;
    const free = (to) => {
      const d = to.map((v, i) => v - c.eye[i]);
      return !walls.hits(c.eye, d, true).some((h) => h.t < 1);
    };
    for (const ahead of [6, 10, 25, 60, 200]) assert.ok(free([nose + ahead, 0, 0]), `rail level ${ahead} m ahead is hidden`);
    for (const [ahead, high] of [
      [40, 4],
      [60, 5.5],
      [150, 6],
      [400, 6],
    ])
      for (const side of [3.2, -3.2]) assert.ok(free([nose + ahead, side, high]), `a signal ${ahead} m ahead on side ${side} is hidden`);
  });
  test(`${id}: nothing hangs in front of the windows in the side doors`, () => {
    const { kit, sides } = cabOf(id);
    const walls = new Soup(kit.body.p, kit.body.i);
    for (const p of sides) {
      const flat = paneMesh(p).pts;
      const [lo, hi] = [0, 2]
        .map((k) => [Math.min(...flat.map((q) => q[k])), Math.max(...flat.map((q) => q[k]))])
        .reduce(
          ([a, b], [c, d]) => [
            [...a, c],
            [...b, d],
          ],
          [[], []],
        );
      const out = Math.sign(flat[0][1]);
      const y = Math.min(...flat.map((q) => Math.abs(q[1])));
      for (let i = 0; i <= 12; i++)
        for (let j = 0; j <= 12; j++) {
          const at = (k, n) => lo[k] + (hi[k] - lo[k]) * (0.1 + (0.8 * n) / 12);
          const from = [at(0, i), out * (y - 0.32), at(1, j)];
          assert.equal(walls.hits(from, [0, out, 0], true).filter((h) => h.t < 0.32).length, 0, `something stands before the window at ${from.map((v) => v.toFixed(2))}`);
        }
    }
  });
  test(`${id}: sound shapes within the budget`, () => {
    const { kit } = cabOf(id);
    const parts = Object.values(kit.parts).map((p) => p.build);
    for (const b of [kit.body, kit.print, kit.covers, ...parts]) {
      for (const list of [b.p, b.n, b.c, b.m, b.t]) assert.ok(list.every(Number.isFinite));
      assert.ok(b.i.every((k) => k >= 0 && k < b.count));
      for (let i = 0; i < b.n.length; i += 3) assert.ok(Math.abs(Math.hypot(b.n[i], b.n[i + 1], b.n[i + 2]) - 1) < 1e-3, 'a normal is not of length 1');
    }
    const { panes, sides } = cabOf(id);
    const { wipers, reach } = wiperPlan(panes);
    const blades = (wiperGeometry(reach).index.count / 3) * wipers.length;
    const glass = [...panes, ...sides].reduce((n, q) => n + paneMesh(q).idx.length / 3, 0);
    const hands = (needleShape().i.length / 3) * kit.needles.length;
    const count = [kit.body, kit.print, kit.covers, ...parts].reduce((n, b) => n + b.i.length / 3, blades + glass + hands);
    assert.ok(count < TRIANGLES, `${count} triangles`);
    for (const name of ['controller', 'brake', 'headSwitch', 'wiperSwitch']) assert.ok(kit.parts[name], `${name} is missing`);
    for (const what of ['bc', 'bp', 'mr'])
      assert.ok(
        kit.needles.some((n) => n.what === what),
        `no hand shows ${what}`,
      );
  });
  test(`${id}: the lining follows the outside skin`, () => {
    const { front } = cabOf(id);
    const skin = surface(front.kind, front.nose, RAKES[id].width, halfW);
    for (const y of [-1.2, -0.4, 0, 0.7, 1.3])
      for (const z of [1.5, 2.2, 2.9]) {
        const [x, yy] = front.at(y, z);
        const gap = skin(yy, z) - x;
        assert.ok(gap > WALL * 0.95 && gap < WALL * 1.7, `${gap.toFixed(3)} m of wall at ${y}, ${z}`);
      }
  });
}
test('every train that can be driven has a cab of its own', () => {
  for (const id of PLAYABLE) assert.ok(LOOKS[id], id);
  assert.equal(new Set(PLAYABLE.map((id) => LOOKS[id])).size, PLAYABLE.length);
});
test('daylight falls off with distance from the windows and does not get under the desk', () => {
  const c = cabOf('bombardier');
  const point = (p, n) => {
    const b = { count: 1, p, n };
    const [sky, ground] = bake(b, { panes: [...c.panes, ...c.sides], shade: c.kit.shade, f: c.front });
    return sky + ground;
  };
  const [x, up] = [c.front.nose, [0, 0, 1]];
  const [desk, floor, kneeHole] = [point([x - 0.8, 0.7, 1.94], up), point([x - 1.9, 0.1, 1.17], up), point([x - 0.7, 0.7, 1.17], up)];
  assert.ok(desk > floor && floor > kneeHole, `${desk} ${floor} ${kneeHole}`);
});
test('a pane as a flat rectangle keeps its size and place', () => {
  const [left] = cabOf('siemens').panes;
  const f = flatPane(left);
  assert.ok(Math.abs(f.ha * 2 - (left.y1 - left.y0)) < 0.03);
  assert.ok(Math.abs(f.c[2] - (left.z0 + left.z1) / 2) < 1e-6);
});
test('the wipers clear the glass the driver looks through', () => {
  for (const id of PLAYABLE) {
    const c = cabOf(id);
    const { wipers, reach } = wiperPlan(c.panes);
    // the place on the glass where the track 100 m ahead is seen
    const p = c.panes[0];
    const x = p.at((p.y0 + p.y1) / 2, 2.6)[0];
    const t = (x - c.eye[0]) / (c.front.nose + 100 - c.eye[0]);
    const [y, z] = [c.eye[1] * (1 - t), c.eye[2] * (1 - t)];
    const cleared = wipers.some(({ pivot, way }) => {
      const [dy, dz] = [(y - pivot[0]) * way, (z - pivot[1]) * reach.up];
      const [r, a] = [Math.hypot(dy, dz), Math.atan2(dy, dz)];
      return r > reach.from && r < reach.to && a < reach.park && a > reach.far;
    });
    assert.ok(cleared, `${id}: ${y.toFixed(2)}, ${z.toFixed(2)}`);
  }
});

/** a train as the cab sees it, with only what lamps and dials read */
const driven = (o = {}) => ({
  t: { v: 15, rake: RAKES[o.id || 'bombardier'], no: 1 },
  power: 0,
  brake: 0,
  lights: 1,
  doors: false,
  emergency: false,
  awsWarn: null,
  awsLimit: null,
  signal: { asp: 3 },
  ...o,
});
test('the lamps of the warning system tell a warning, its penalty and a brake pulled by hand apart', () => {
  const cab = Object.assign(Object.create(Cab.prototype), { shared: { uLamp: { value: new Float32Array(LAMPS) } }, gu: { uGlow: { value: [] } }, glows: [] });
  const lit = (o) => {
    cab.lamps(driven(o));
    return ['awsService', 'awsEmergency', 'emergency'].filter((n) => cab.shared.uLamp.value[LAMP[n]] > 0);
  };
  assert.deepEqual(lit({ signal: { asp: 0 } }), [], 'a red signal ahead is no brake application');
  assert.deepEqual(lit({ awsWarn: { t: 3, asp: 1 } }), ['awsService']);
  assert.deepEqual(lit({ emergency: true }), ['awsEmergency', 'emergency']);
  assert.deepEqual(lit({ emergency: true }), ['awsEmergency', 'emergency'], 'it stays lit until the brake is released');
  assert.deepEqual(lit({}), []);
  assert.deepEqual(lit({ emergency: true }), ['emergency']);
});
test('only trains with an electric brake show a current while braking', () => {
  const amps = (id) => {
    const cab = Object.assign(Object.create(Cab.prototype), { val: { speed: 0, bc: 0, bp: 5, mr: 7, amps: 0, volts: 1500 }, needles: { show() {} } });
    for (let i = 0; i < 60; i++) cab.read(0.05, driven({ id, brake: 0.5 }));
    return cab.val.amps;
  };
  assert.ok(amps('jessop') < 1);
  assert.ok(amps('siemens') > 100);
});
