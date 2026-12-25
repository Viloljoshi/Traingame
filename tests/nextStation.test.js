// What a rider hears on the way: every stop is named once before it comes, by its own name, and a fast train says what it runs past.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { clipSets, LANGS, sentence } from '../src/audio/announce.js';
import { passed, PlatformCalls } from '../src/game/platformCalls.js';
import { Player } from '../src/game/player.js';
import { Sim } from '../src/sim/traffic.js';
import { net, trips } from './helpers.js';

const VOICE = new URL('../public/audio/voice/', import.meta.url);
const have = clipSets(JSON.parse(fs.readFileSync(new URL('index.json', VOICE))));
const N = net();
const DT = 1 / 20;
const locals = trips.filter((t) => t.k === 'L');
const words = (call, lang) => sentence({ ...call, langs: [lang] }, have).map((x) => x.file.split('/')[1].slice(0, -3));
const SECONDS = 1.7; // a clip lasts, roughly

/** a whole trip on autopilot with nobody else about; returns what the train's own announcer said, and where */
function ride(trip, rake) {
  const day = [0, 1, 2, 3, 4, 5, 6].find((d) => (trip.d >> d) & 1);
  const sim = new Sim(N, [trip], { sys: trip.sys, day, t0: trip.s[0][1] - 0.3, chaos: 0, skip: trip.n, seed: 5 });
  const p = new Player(sim, trip, { cars: trip.c, rake, auto: true });
  const log = [];
  let until = 0;
  const say = (call) => {
    log.push({ ...call, at: p.t.p, si: p.t.si, v: p.t.v, cut: until > sim.t });
    until = sim.t + sentence(call, have).length * SECONDS;
  };
  const ann = {
    get speaking() {
      return until > sim.t;
    },
    left: () => 0,
    quiet: () => {},
    hear: () => {},
    layout: () => {},
    runThrough: (code, skip, sys) => say({ kind: 'next', sys, code, skip }),
  };
  const calls = new PlatformCalls({ sim, ann, p, net: N, cams: { inside: true }, stations: { live: new Map() } });
  for (let i = 0; i < 12000 / DT && !p.finished; i++) {
    sim.step(DT);
    p.update(DT, {});
    calls.update(DT, { x: 0, y: 0, z: 0 });
    for (const e of p.events.splice(0)) if (e.type === 'announce') say({ kind: 'next', sys: trip.sys, code: e.stop.c, last: e.last, ...calls.ownStop(e.stop.c) });
  }
  assert.ok(p.finished, `${trip.n} never arrived`);
  return { log, stops: p.t.stops };
}

const pick = (sys, fast, from) => locals.find((t) => t.sys === sys && !!t.f === fast && t.s.length > 7 && t.s[0][0] === from);
for (const [name, trip, rake] of [
  ['a slow Central local', pick('CR', false, 'CSMT'), 'siemens'],
  ['a fast Central local', pick('CR', true, 'CSMT'), 'bhelac'],
  ['a fast Central local towards Mumbai', pick('CR', true, 'KYN'), 'bombardier'],
  ['a fast Western local', pick('WR', true, 'CCG'), 'siemens'],
])
  test(`${name} names every stop once, in time, and says what it runs past`, () => {
    const { log, stops } = ride(trip, rake);
    const before = log.filter((x) => !x.skip);
    assert.deepEqual(
      before.map((x) => x.code),
      stops.slice(1).map((s) => s.c),
    );
    for (const x of before) {
      const s = stops[x.si];
      assert.equal(x.code, s.c);
      assert.equal(!!x.last, s === stops.at(-1));
      const left = s.p - x.at;
      assert.ok(left > 250 && left < 1500, `${trip.n} ${x.code}: said ${left.toFixed(0)} m before`);
      assert.ok(!x.cut, `${trip.n} ${x.code}: breaks into another call`);
    }
    for (let i = 2; i < stops.length; i++) {
      const [a, b] = [stops[i - 1], stops[i]];
      const told = log.filter((x) => x.skip && x.si === i);
      if (!passed(N, trip.sys, a.c, b.c)) assert.equal(told.length, 0, `${b.c}: runs past nothing`);
      else if (b.p - a.p > 2300) assert.deepEqual(told.map((x) => [x.code, ...x.skip]), [[b.c, a.c, b.c]]); // prettier-ignore
    }
  });

test('the stretch without stops is told in every language, for every stretch there is, with both ends named', () => {
  const seen = new Set();
  for (const t of locals)
    for (let i = 1; i < t.s.length; i++) {
      const [a, b] = [t.s[i - 1][0], t.s[i][0]];
      if (seen.has(a + b) || !passed(N, t.sys, a, b)) continue;
      seen.add(a + b);
      for (const lang of LANGS) {
        const call = { kind: 'next', sys: t.sys, code: b, skip: [a, b] };
        const clips = words(call, lang);
        assert.equal(clips[0], `nx-${b}`);
        const said = clips.slice(1).join(' ');
        if (lang === 'en') assert.equal(said, `skip-${a}-${b}`);
        else assert.match(said, new RegExp(`^locw? (g-${a}-${b}|n-${a} n-${b}) nohalt$`));
        for (const x of sentence({ ...call, langs: [lang] }, have)) {
          const [kind, clip] = x.file.split('/');
          assert.ok(have[kind].has(clip), `${x.file} is missing`);
        }
      }
    }
  assert.ok(seen.size > 60);
});
