// What is known of the real trains: makers, lengths, which lines share a fleet, and where paint lies on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RAKES, rakeOf } from '../src/sim/rakes.js';
import { REAL } from '../src/world/rake/looksReal.js';
import { colourOf, lookOf } from '../src/world/rake/looks.js';
import { Nose } from '../src/world/rake/nose.js';

const all = Object.values(RAKES);

test('makers and lengths are those of the trains ordered', () => {
  const want = { 1: ['CRRC', 4], '2A': ['BEML', 6], '2B': ['BEML', 6], 3: ['Alstom', 8], 4: ['Alstom', 6], '4A': ['Alstom', 6], 5: ['Titagarh', 6], 6: ['Titagarh', 6], 7: ['BEML', 6], '7A': ['BEML', 6], 9: ['BEML', 6] }; // prettier-ignore
  for (const [line, [maker, cars]] of Object.entries(want)) {
    const r = rakeOf(line);
    assert.ok(r.maker.startsWith(maker), line);
    assert.equal(r.cars, cars, line);
    assert.equal(r.width, 3.2, line);
  }
});

test('one fleet is one train: the lines that share it differ in name only', () => {
  const same = Object.fromEntries(all.filter((r) => r.sameAs).map((r) => [r.line, RAKES[r.sameAs].line]));
  assert.deepEqual(same, { '2B': '2A', '4A': '4', '7A': '7', 9: '7' });
  for (const r of all.filter((q) => q.sameAs)) {
    const { id, line, sameAs, ...rest } = r;
    const { id: i, line: l, ...first } = RAKES[sameAs];
    assert.ok(id !== i && line !== l);
    assert.deepEqual(rest, first, r.id);
  }
});

test('a train is a guess exactly when nothing real has been drawn for it', () => {
  for (const r of all) assert.equal(!!r.expected, !(r.id in REAL), r.id);
});

test('points given along the side come out there on the painted front', () => {
  for (const r of all.filter((q) => q.id in REAL)) {
    const nose = new Nose(r, lookOf(r));
    for (const d of [0.1, 0.5, 0.9]) for (const y of [1.2, 2.4]) assert.ok(Math.abs(nose.painted(nose.sideways(d, y), y).p[0] - nose.x0 - d) < 0.02, `${r.id} ${d} ${y}`);
  }
});

test('every colour in a look is a paint of the rake or a colour as it stands', () => {
  for (const r of all) {
    const { bands, front, door } = lookOf(r);
    const used = [...bands, ...front.panels, ...(front.over ?? [])].map((q) => q.c ?? q.scales);
    for (const c of [...used, ...(door.mosaic ?? []).flat(), door.post, door.label].filter(Boolean)) assert.match(colourOf(r, c), /^#[0-9a-f]{6}$/i, `${r.id} ${c}`);
  }
});
