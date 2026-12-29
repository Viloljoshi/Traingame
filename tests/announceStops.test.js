// What is said about stops is turned back into a list of stops and held against the timetable.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { clipSets, LANGS, sentence } from '../src/audio/announce.js';
import { onward } from '../src/game/platformCalls.js';
import { net as makeNet, trips } from './helpers.js';

const VOICE = new URL('../public/audio/voice/', import.meta.url);
const have = clipSets(JSON.parse(fs.readFileSync(new URL('index.json', VOICE))));
const net = makeNet();
const locals = trips.filter((t) => t.k === 'L');

/** the stations from one stop to the last, whether the train stops there or not */
function stations(sys, codes) {
  const [a, b] = [codes[0], codes.at(-1)];
  const own = Object.entries(net.routes).filter(([id]) => (sys === 'HB' ? /^(HB|TH)/ : new RegExp(`^${sys}`)).test(id)); // two railways may both serve the two ends
  const way = own.map(([, r]) => r.codes).find((r) => r.includes(a) && r.includes(b)) || net.order[sys];
  const [i, j] = [way.indexOf(a), way.indexOf(b)];
  return i < j ? way.slice(i, j + 1) : way.slice(j, i + 1).reverse();
}

/** the stops a listener would expect after hearing the clips of one language */
function understood(clips, road) {
  const stops = new Set([road.at(-1)]);
  const never = new Set();
  const between = (a, b) => road.slice(road.indexOf(a) + 1, road.indexOf(b));
  const named = clips.filter((c) => /^(n|an|fin|upto)-/.test(c));
  let last = road[0];
  for (const c of clips) {
    const [kind, a, b] = c.replace(/^(an|fin)-/, 'n-').split('-'); // "and Byculla", "Byculla."
    if (c === 'all' || c === 'then-all') between(last, road.at(-1)).forEach((s) => stops.add(s));
    if (kind === 'upto') between(road[0], a).forEach((s) => stops.add(s));
    if (kind === 'n' || kind === 'upto') stops.add((last = a));
    if (kind === 'g') between(a, b).forEach((s) => never.add(s));
    if (kind === 'g' && !named.length) last = b;
  }
  if (!named.length && !clips.includes('all'))
    road
      .slice(1)
      .filter((s) => !never.has(s))
      .forEach((s) => stops.add(s)); // told only where it runs through
  return { stops: road.slice(1).filter((s) => stops.has(s)), never: [...never] };
}

const stopWords = (call, lang) =>
  sentence({ ...call, langs: [lang] }, have).map((x) => x.file.split('/')[1].slice(0, -3)).filter((c) => /^(all|then-all|upto-|g-)/.test(c) || (/^(n|an|fin)-/.test(c) && call.kind === 'runs')); // prettier-ignore

for (const [sys, least] of [
  ['CR', 200],
  ['WR', 200],
  ['HB', 100],
])
  // prettier-ignore
  test(`${sys}: every local, at every stop, is announced with exactly the stops it makes`, () => {
    const seen = new Set();
    for (const t of locals.filter((x) => x.sys === sys)) {
      const codes = t.s.map((s) => s[0]);
      for (let i = 0; i < codes.length - 1; i++) {
        const rest = codes.slice(i);
        if (seen.has(rest.join())) continue;
        seen.add(rest.join());
        const road = stations(sys, rest);
        for (const lang of LANGS) {
          const clips = stopWords({ kind: 'runs', sys, ...onward(net, sys, rest) }, lang);
          const { stops, never } = understood(clips, road);
          assert.deepEqual(stops, rest.slice(1), `${t.n} ${lang} from ${rest[0]}: ${clips.join(' ')}`);
          assert.ok(!never.some((s) => rest.includes(s)), `${t.n} ${lang}: said to pass a station it stops at`);
        }
      }
    }
    assert.ok(seen.size > least, `${seen.size}`);
  });

test('a sentence is in one voice from beginning to end, and both kinds of clip exist for all of it', () => {
  const missing = new Set();
  for (const t of locals)
    for (let i = 0; i < t.s.length - 1; i++) {
      const call = { kind: 'local', sys: t.sys, pf: '5', to: t.to, fast: !!t.f, cars: t.c, at: 'come', time: [9, 7], ...onward(net, t.sys, t.s.slice(i).map((s) => s[0])) }; // prettier-ignore
      let [voice, lang] = ['', ''];
      for (const x of sentence(call, have)) {
        const [from, name] = x.file.split('/');
        const kind = from === 'fit' ? 'real' : from; // a name brought to the recorded voice
        if (!have[from].has(name)) missing.add(x.file);
        if (x.gap < 0.3 && x.lang === lang) assert.equal(kind, voice, `${t.n}: ${x.file} changes voice inside a sentence`);
        [voice, lang] = [kind, x.lang];
      }
    }
  assert.deepEqual([...missing], []);
});

test('the announcer on the recordings says it wherever the words are on them', () => {
  const fast = { kind: 'runs', langs: ['mr', 'hi'], sys: 'CR', ...onward(net, 'CR', ['ABY', 'SHAD', 'KYN', 'DI', 'TNA', 'GC', 'CLA', 'DR', 'BY', 'CSMT']) };
  const files = sentence(fast, have).map((x) => x.file);
  assert.deepEqual(files.filter((f) => !f.startsWith('real/')), []); // prettier-ignore
  assert.deepEqual(files.filter((f) => f.endsWith('-mr')).slice(0, 4), ['real/loc-mr', 'real/upto-KYN-mr', 'real/then-mr', 'real/n-DI-mr']);
});
