import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Retry } from '../src/world/retry.js';
import { rangeHeight } from '../src/world/ranges.js';
import { TrackIndex } from '../src/world/trackIndex.js';
import { describe } from '../src/game/trainTag.js';
import { SHORT, trim } from '../tools/short_bridges.mjs';
import { net } from './helpers.js';

const N = net();
const all = Object.values(N.lines);

test('scenery that did not come is asked for again, later each time, and never given up', () => {
  let t = 0;
  const r = new Retry(
    () => {},
    () => t,
  );
  assert.ok(r.may('a'));
  const waits = Array.from({ length: 12 }, () => {
    r.failed('a');
    const from = t;
    while (!r.may('a')) t += 0.1;
    return t - from;
  });
  assert.ok(waits[1] > waits[0] && waits.at(-1) < 8.2, waits.map((w) => w.toFixed(1)).join());
  assert.ok(r.may('b'), 'one lost piece holds up no other');
  r.came('a');
  assert.ok(r.may('a'));
});
test('the player is told once when the server stops, and once when it is back', () => {
  const said = [];
  const r = new Retry(
    (lost) => said.push(lost),
    () => 0,
  );
  r.failed('a');
  r.came('a');
  assert.deepEqual(said, [], 'a single hiccup is nobody’s business');
  for (const k of 'abcdef') r.failed(k);
  r.came('a');
  r.came('b');
  assert.deepEqual(said, [true, false]);
});
test('one piece that never comes raises no alarm, and the world is built without it until it does', () => {
  const said = [];
  const r = new Retry(
    (lost) => said.push(lost),
    () => 0,
  );
  for (let i = 0; i < 2; i++) r.failed('a');
  assert.ok(!r.gone.has('a'));
  for (let i = 0; i < 8; i++) r.failed('a');
  assert.ok(r.gone.has('a'));
  assert.deepEqual(said, []);
  r.came('a');
  assert.equal(r.gone.size, 0);
});
test('land drawn in place of missing scenery never covers the rails', () => {
  const { dem } = JSON.parse(fs.readFileSync(new URL('../public/data/net.json', import.meta.url), 'utf8'));
  const index = new TrackIndex(all, [...N.jns.values()]);
  const data = new Int16Array(dem.nx * dem.ny).fill(900); // a map that puts everything at 90 m
  const l = N.lines.W_UF;
  for (const code of ['ADH', 'VLP', 'STC']) {
    const p = l.at(l.st[code], {});
    const z = rangeHeight({ dem, data, have: new Set(), index, x: p.x, y: p.y });
    const [i, j] = [Math.round((p.x - dem.x0) / dem.d), Math.round((p.y - dem.y0) / dem.d)];
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) assert.ok(z(i + a, j + b) < p.z - 3, `${code}: land at ${z(i + a, j + b)}, rails at ${p.z}`); // prettier-ignore
  }
});
test('the name over a train is one short line', () => {
  const trip = { n: '92032', k: 'L', f: 1, c: 15, to: 'CCG', s: [['BSR', 434], ['CCG', 509]] }; // prettier-ignore
  const d = describe({ trip, delay: 0 }, N);
  assert.deepEqual([d.short, d.from, d.to], ['92032 Fast', 'Vasai Road', 'Churchgate']);
});
test('a lane or a drain under the line is a short bridge, not a trough', () => {
  assert.equal(trim('0001111100', 1, 100, 40, 120), '0000001100');
  assert.equal(trim('0001111100', -1, 100, 40, 120), '0001100000');
  for (const l of all.filter((q) => q.id.startsWith('W_') && !q.loop))
    for (const [code, [off, keep]] of Object.entries(SHORT)) {
      if (l.st[code] === undefined) continue;
      let long = 0;
      for (let s = -150; s <= 150; s += 10) if (l.flag(l.st[code] + l.dir * off + s) === 1) long += 10;
      assert.ok(long <= keep + 20, `${l.id} at ${code}: ${long} m of bridge`);
    }
});
