// How the list of stops is spoken: by one announcer, in the rhythm of the recordings, and without touching what is said before it.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { clipSets, schedule, sentence } from '../src/audio/announce.js';
import { onward } from '../src/game/platformCalls.js';
import { net as makeNet, trips } from './helpers.js';

const have = clipSets(JSON.parse(fs.readFileSync(new URL('../public/audio/voice/index.json', import.meta.url))));
const net = makeNet();
const stops = (codes, langs) => ({ kind: 'runs', langs, sys: 'CR', ...onward(net, 'CR', codes) });
const FAST = ['KJT', 'BVS', 'NRL', 'SHLU', 'VGI', 'BUD', 'ABH', 'ULNR', 'VLDI', 'KYN', 'DI', 'TNA', 'MLND', 'GC', 'CLA', 'DR', 'BY', 'CSMT'];
const names = (list) => list.filter((x) => /\/(n|an|fin)-/.test(x.file));

test('a station missing from the recordings does not take the list away from the announcer', () => {
  for (const lang of ['mr', 'hi']) {
    const list = sentence(stops(FAST, [lang]), have);
    assert.ok(list.every((x) => /^(real|fit)\//.test(x.file)), list.map((x) => x.file).join(' ')); // prettier-ignore
    assert.deepEqual(list.filter((x) => x.file.startsWith('fit/')).map((x) => x.file), [`fit/n-MLND-${lang}`]); // prettier-ignore
  }
});

test('only names are ever borrowed, and never more of them than are recorded', () => {
  for (const t of trips.filter((x) => x.k === 'L'))
    for (let i = 0; i < t.s.length - 1; i++) {
      const call = { kind: 'runs', sys: t.sys, langs: ['mr', 'hi'], ...onward(net, t.sys, t.s.slice(i).map((s) => s[0])) }; // prettier-ignore
      for (const lang of call.langs) {
        const said = sentence({ ...call, langs: [lang] }, have).map((x) => x.file);
        const fit = said.filter((f) => f.startsWith('fit/'));
        assert.ok(
          fit.every((f) => /^fit\/n-/.test(f) && have.fit.has(f.slice(4))),
          `${t.n}: ${fit}`,
        );
        assert.ok(fit.length <= said.filter((f) => /^real\/n-/.test(f)).length, `${t.n}: ${said.join(' ')}`);
      }
    }
});

test('the names follow each other as on the recording, over the echo of the one before', () => {
  const list = sentence(stops(FAST, ['mr']), have);
  for (const x of names(list)) assert.ok(x.after > 0 && x.after < 0.12, `${x.file} ${x.after}`);
  const clips = list.map(() => ({ from: 0, said: 0.5, to: 1 }));
  const { starts, end } = schedule(clips, list);
  const i = list.findIndex((x) => x.file.includes('n-TNA'));
  assert.ok(starts[i] - starts[i - 1] < 0.65, 'does not wait for the echo to die');
  assert.ok(Math.abs(end - (starts.at(-1) + 1)) < 1e-9, 'the last echo is heard out');
});

test('the arrival itself is said exactly as before: clip after clip, each heard out', () => {
  const call = { kind: 'local', langs: ['mr'], sys: 'CR', pf: '3', to: 'CSMT', fast: true, cars: 12, at: 'come', time: [12, 36], ...onward(net, 'CR', FAST) };
  const list = sentence(call, have);
  const first = list.slice(0, 5);
  assert.deepEqual(first.map((x) => [x.file, x.gap]), [['real/std-3-mr', 0], ['real/hr-12-mr', 0.05], ['real/mn-36-mr', 0], ['real/to-CSMT-mr', 0.05], ['real/c12-f-mr', 0.05]]); // prettier-ignore
  assert.ok(first.every((x) => x.after === undefined));
  assert.equal(list[5].after, undefined, 'the pause before the list stays');
});

test('English ends a list with "and", and a single stop with its name', () => {
  const said = (codes) => names(sentence(stops(codes, ['en']), have)).map((x) => x.file);
  assert.deepEqual(said(['CLA', 'DR', 'BY', 'CSMT']), ['made/n-DR-en', 'made/an-BY-en']);
  assert.deepEqual(said(['DR', 'BY', 'CSMT']), ['made/fin-BY-en']);
});
