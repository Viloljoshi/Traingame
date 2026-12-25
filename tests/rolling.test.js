// The rolling stock: cutting liveries out of the skin, where doors and windows are, what a train shows, and what it costs to draw.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { RAKES } from '../src/sim/rakes.js';
import { area, box2, carve, divide, planes } from '../src/world/rolling/carve.js';
import { doorMiddles, layoutFor } from '../src/world/rolling/layout.js';
import { headLevel, unitOf, wireAt } from '../src/world/rolling/service.js';
import { cutFor, nose } from '../src/world/rolling/skin.js';
import { Kind, ORIGIN } from '../src/world/rolling/kind.js';
import { Shape } from '../src/world/rolling/shape.js';
import { outline } from '../src/world/frontShape.js';

/** a canvas that draws nothing, enough to build the sheet of markings without a browser */
const quiet = () => {
  const g = { measureText: (s) => ({ width: s.length * 24 }), createLinearGradient: () => ({ addColorStop() {} }) };
  return new Proxy(g, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
};
let car;
before(async () => {
  globalThis.document = { createElement: () => ({ getContext: quiet }) };
  car = await import('../src/world/cargeo.js');
});

const square = (x0, x1, z0, z1) =>
  [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ].map((d) => ({ d, p: [...d, 0], n: [0, 0, 1] }));
const sum = (list) => list.reduce((s, f) => s + area(f), 0);

test('cutting a round-cornered window out of the skin loses no area', () => {
  const skin = [square(0, 2, 0, 3), square(2, 4, 0, 3)];
  const { inside, rest } = carve(skin, planes(outline(1.4, 2.6, 1, 2, 0.1)));
  assert.ok(Math.abs(sum(inside) + sum(rest) - 12) < 1e-9);
  const r = 0.1;
  assert.ok(Math.abs(sum(inside) - (1.2 - (4 - Math.PI) * r * r)) < 1e-3);
});
test('the first region that holds a spot decides its colour', () => {
  const parts = divide(
    [square(0, 4, 0, 3)],
    [
      [box2(1, 2, 0, 3), 'door'],
      [box2(0, 4, 1, 2), 'band'],
    ],
    'body',
  );
  const size = Object.fromEntries(parts.map(([k, f]) => [k, sum(f)]));
  assert.ok(Math.abs(size.door - 3) < 1e-9 && Math.abs(size.band - 3) < 1e-9 && Math.abs(size.body - 6) < 1e-9);
});
test('solids are closed and face outwards', () => {
  const S = new Shape();
  S.box(0, 0, 0, 2, 1, 1, 0.1);
  let volume = 0;
  for (let i = 0; i < S.i.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => S.p.slice(S.i[i + k] * 3, S.i[i + k] * 3 + 3));
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  assert.ok(volume > 1.9 && volume < 2);
});

test('no front reaches back behind its joint with the body', () => {
  for (const kind of ['sie', 'icf', 'dome', 'ac', 'wap', 'vande'])
    for (const fine of [0, 1, 2]) {
      const { cells } = nose(kind, 10.38, 3.66, fine);
      const last = Math.min(...cells.flat().map((c) => c.p[0]));
      assert.ok(last > 10.38 - cutFor(kind) - 1e-6, `${kind} ${fine}: ${last}`);
      assert.ok(
        cells.flat().every((c) => c.n.every(Number.isFinite)),
        kind,
      );
    }
});
test('the skin of a front is closed: no edge stands open but the ones at the joint and at the bottom', () => {
  for (const kind of ['sie', 'icf', 'dome', 'ac', 'wap', 'vande'])
    for (const fine of [0, 1, 2]) {
      const { cells } = nose(kind, 10.38, 3.66, fine);
      const key = (c) => c.p.map((x) => Math.round(x * 1e4)).join();
      const edges = new Set(cells.flatMap((f) => f.map((c, i) => `${key(c)}|${key(f[(i + 1) % f.length])}`)));
      const low = Math.min(...cells.flat().map((c) => c.p[2]));
      const back = 10.38 - cutFor(kind);
      const open = cells
        .flatMap((f) => f.map((c, i) => [c, f[(i + 1) % f.length]]))
        .filter(([a, b]) => key(a) !== key(b) && !edges.has(`${key(b)}|${key(a)}`))
        .filter((e) => !e.every((c) => c.p[2] < low + 1e-6) && !e.every((c) => c.p[0] < back + 1e-4));
      assert.equal(open.length, 0, `${kind} ${fine}: ${open[0]?.map(key)}`);
    }
});
test('the weathering runs on round the front without a jump', () => {
  for (const f of nose('sie', 10.38, 3.66, 2).cells) {
    const [near, far] = [Math.min, Math.max].map((m) => m(...f.map((c) => c.d[3])));
    if (f.every((c) => c.n[2] < 0.9)) assert.ok(far - near < 0.8, `${near} to ${far}`);
  }
});
test('cars are placed from a point near the camera, exact to a tenth of a millimetre far out on the line', () => {
  const group = new THREE.Group();
  const K = new Kind(group, RAKES.siemens, 'siemens', 'trailer', 'CR');
  const place = [61234.5678, 12.3456, -48765.4321];
  ORIGIN.set(61200, 10, -48800);
  K.begin();
  K.put(new THREE.Matrix4().makeTranslation(...place), 100, [0, 0, 0, 0], 1001);
  K.end();
  const near = K.levels[2];
  assert.equal(near.n, 1);
  place.forEach((x, i) => assert.ok(Math.abs(near.matrices.array[12 + i] + ORIGIN.getComponent(i) - x) < 1e-4));
  const stand = K.levels[1];
  assert.equal(stand.extra, 1, 'its simpler version throws the shadow');
  assert.ok(stand.meshes[0].customDepthMaterial);
  ORIGIN.set(0, 0, 0);
});
test('the end wall closes the whole outline of the body', () => {
  const r = RAKES.bombardier;
  const g = car.buildCar(r, 'bombardier', 'trailer', { fine: 0 }).body;
  const [p, idx] = [g.attributes.position.array, g.index.array];
  const x = -(r.carLen - 0.24) / 2;
  let size = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const t = [0, 1, 2].map((k) => idx[i + k] * 3);
    if (t.some((k) => Math.abs(p[k] - x) > 1e-3)) continue;
    const [a, b, c] = t.map((k) => [p[k + 2], p[k + 1]]);
    size += ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  }
  assert.ok(Math.abs(size) > 10.2 && Math.abs(size) < 11.2, `${size}`);
});

const LOCALS = Object.entries(RAKES).filter(([id, r]) => r.kind === 'emu' && id !== 'vande');
test('doors and windows never overlap and stay on the body', () => {
  for (const [id, r] of Object.entries(RAKES))
    for (const cab of r.kind === 'emu' ? [true, false] : [false]) {
      const H = r.carLen - 0.24;
      const list = layoutFor(r, H, cab, id);
      assert.ok(list[0].a > -H / 2 && list.at(-1).b < H / 2, id);
      list.slice(1).forEach((c, i) => assert.ok(c.a > list[i].b, `${id} ${cab}: ${c.t} at ${c.a}`));
    }
});
test('local coaches have four doors a side, and the driving coach a door for the motorman', () => {
  for (const [id, r] of LOCALS) {
    const kinds = (cab) => layoutFor(r, 20.76, cab, id).map((c) => c.t);
    assert.equal(kinds(false).filter((t) => t === 'd').length, 4, id);
    assert.equal(kinds(true).filter((t) => t === 'c').length, 1, id);
    assert.equal(kinds(true).filter((t) => t === 'd').length, doorMiddles(true, id).length, id);
  }
});

test('a train keeps its number all day, and it fits its fleet', () => {
  const t = { rakeId: 'bombardier', id: '95316' };
  assert.equal(unitOf(t), unitOf({ ...t }));
  for (let i = 0; i < 200; i++) {
    const n = unitOf({ rakeId: 'bombardier', id: i });
    assert.ok(n >= 5001 && n <= 5099);
  }
  assert.ok(new Set(Array.from({ length: 40 }, (_, i) => unitOf({ rakeId: 'siemens', id: i }))).size > 15);
});
test('headlight follows the switch, and burns dipped where nobody holds one', () => {
  assert.deepEqual([{}, { lights: 0 }, { lights: 2 }].map(headLevel), [1, 0, 2]);
});
test('pantographs come down to five metres in tunnels', () => {
  const path = { flag: (p) => (p > 1000 ? 2 : 0) };
  assert.equal(wireAt(path, 500), 5.6);
  assert.equal(wireAt(path, 1200), 5);
  assert.ok(wireAt(path, 930) < 5.6);
});

test('every vehicle stays within its triangles and is whole', () => {
  const most = { cab: [1500, 9000, 48000], other: [1500, 5800, 30000] };
  for (const [id, r] of Object.entries(RAKES)) {
    const list = r.kind === 'loco' ? ['trailer'] : ['cab', 'motor', 'trailer'];
    for (const part of list)
      for (const fine of [0, 1, 2]) {
        const g = car.buildCar(r, id, part, { fine });
        assert.ok(g.triangles < (r.kind === 'loco' ? most.other : most[part === 'cab' ? 'cab' : 'other'])[fine], `${id} ${part} ${fine}: ${g.triangles}`);
        for (const q of [g.body, g.glass, g.marks]) if (q) assert.ok(q.attributes.position.array.every(Number.isFinite), `${id} ${part} ${fine}`);
      }
  }
});
