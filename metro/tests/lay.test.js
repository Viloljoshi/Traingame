// The route tools that tidy a line laid along roads, and the lamps of those roads.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { unspurred, eased } from '../tools/align.mjs';
import { lampsAlong, LAMP_STEP } from '../src/world/lamps.js';
import { linesOf } from '../src/sim/line.js';

const root = path.resolve(import.meta.dirname, '../..');
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('a route that goes to a stop and back loses that stretch', () => {
  const out = [...row(30, (i) => [i * 10, 0]), ...row(20, (i) => [300, i * 10]), ...row(20, (i) => [305, 190 - i * 10]), ...row(30, (i) => [310 + i * 10, 0])];
  const line = unspurred(out);
  assert.ok(Math.max(...line.map((p) => p[1])) < 30);
  assert.deepEqual(line.at(-1), out.at(-1));
});
test('eased bends are no tighter than asked for and the ends stay', () => {
  const line = eased([...row(60, (i) => [i * 10, 0]), ...row(60, (i) => [590, 10 + i * 10])], 125);
  assert.deepEqual(line[0], [0, 0]);
  for (let i = 2; i + 2 < line.length; i++) {
    const [a, b, c] = [line[i - 1], line[i], line[i + 1]];
    const turn = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
    assert.ok(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2 / (turn || 1e-9) > 110);
  }
});
test('no platform of any line is bent out of shape', () => {
  const lines = linesOf(JSON.parse(fs.readFileSync(path.join(root, 'public/metro/net.json'))));
  for (const l of Object.values(lines))
    for (const q of l.stops) {
      const way = [-1, 1].map((k) => l.at(q.s + k * l.platform, 1, 0, {})).map((p) => Math.atan2(p.ty, p.tx));
      const turn = Math.abs(Math.atan2(Math.sin(way[1] - way[0]), Math.cos(way[1] - way[0])));
      assert.ok(turn < 1.5, `${l.id} ${q.en}: ${turn.toFixed(2)}`);
    }
});
test('street lamps stand in turn on both sides, outside the carriageway', () => {
  const S = row(11, (i) => ({ x: i * 20, y: 0, z: 0, tx: 1, ty: 0, d: i * 20 }));
  const spots = lampsAlong(S, 12);
  assert.equal(spots.length, Math.ceil(200 / (LAMP_STEP / 2)));
  spots.forEach((p, i) => {
    assert.ok(Math.abs(p.y) > 6);
    if (i) assert.ok(Math.sign(p.y) !== Math.sign(spots[i - 1].y));
  });
});
test('the metro and the locals share no code', () => {
  const files = (d) =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : /\.m?js$/.test(e.name) ? [path.join(d, e.name)] : []));
  const top = (f) => path.relative(root, f).split(path.sep)[0];
  for (const [dir, other] of [
    ['metro/src', 'src'],
    ['src', 'metro'],
  ])
    for (const f of files(path.join(root, dir)))
      for (const [, to] of fs.readFileSync(f, 'utf8').matchAll(/from '(\.[^']+)'/g)) assert.notEqual(top(path.resolve(path.dirname(f), to)), other, `${f} takes ${to}`);
});
