import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CALLS, clipSets, expressClip, LANGS, SAFETY, sayableDelay, sentence, timeClips } from '../src/audio/announce.js';
import { onward, passed, PlatformCalls, StationDesk, voiceOf } from '../src/game/platformCalls.js';
import { Sim } from '../src/sim/traffic.js';
import { nextService } from '../src/sim/turnaround.js';
import { net as makeNet, trips } from './helpers.js';

const ROOT = new URL('../public/audio/voice/', import.meta.url);
const have = clipSets(JSON.parse(fs.readFileSync(new URL('index.json', ROOT))));
const net = makeNet();
const locals = trips.filter((t) => t.k === 'L');
const onDisk = new Set(['real', 'made', 'fit'].flatMap((d) => fs.readdirSync(new URL(`${d}/`, ROOT)).map((f) => `${d}/${f}`)));
const missing = (call) =>
  sentence(call, have)
    .map((x) => `${x.file}.mp3`)
    .filter((f) => !onDisk.has(f));
/** checks many calls at once and names the clips that are not there */
const allThere = (calls) => assert.deepEqual([...new Set(calls.flatMap(missing))], []);

const platforms = [...new Set([...Object.values(net.pf).flatMap((x) => Object.values(x)), ...Object.values(net.lines).map((l) => l.no).filter(Boolean)])]; // prettier-ignore

test('the list of clips is the list of files', () => {
  const listed = ['real', 'made', 'fit'].flatMap((kind) => [...have[kind]].map((n) => `${kind}/${n}.mp3`));
  assert.deepEqual(
    listed.filter((f) => !onDisk.has(f)),
    [],
  );
  assert.equal(onDisk.size, listed.length);
});

test('every destination can be announced, slow and fast, 12 and 15 cars, in all three languages', () => {
  const ends = [...new Set(locals.map((t) => `${t.sys} ${t.to}`))].map((x) => x.split(' '));
  assert.ok(ends.length > 30);
  allThere(
    ends.flatMap(([sys, to]) =>
      [false, true].flatMap((fast) =>
        [12, 15].flatMap((cars) =>
          [false, true].flatMap((ac) => [
            { kind: 'local', sys, to, fast, cars, ac, pf: '1', at: 'come', all: true },
            { kind: 'depart', sys, to, fast, cars, ac },
          ]),
        ),
      ),
    ),
  );
});

test('every platform number can be announced in every sort of call', () => {
  assert.ok(platforms.includes('1A') && platforms.includes('12'));
  allThere(
    platforms.flatMap((pf) =>
      ['CR', 'WR', 'HB'].flatMap((sys) => [
        { kind: 'local', sys, to: 'DDR', fast: false, cars: 12, pf, at: 'come' },
        { kind: 'local', sys, to: 'DDR', fast: false, cars: 12, pf, at: 'stand' },
        { kind: 'ends', sys, pf, at: 'come' },
        { kind: 'through', sys, pf },
        { kind: 'express', sys, pf, no: '1234567890', name: 'mandovi' },
      ]),
    ),
  );
});

test('every minute of the day can be said', () => {
  const calls = Array.from({ length: 24 * 60 }, (_, m) => ({
    kind: 'local',
    sys: 'WR',
    to: 'VR',
    cars: 12,
    pf: '3',
    at: 'stand',
    sayTime: true,
    time: [Math.floor(m / 60), m % 60],
  }));
  allThere(calls);
  assert.deepEqual(timeClips([0, 0]), ['oc-12']);
  assert.deepEqual(timeClips([13, 26]), ['hr-1', 'mn-26']);
});

test('every station, every stop pattern of the timetable and every other call has its clips', () => {
  const codes = [...new Set([...Object.keys(net.pf), ...locals.flatMap((t) => t.s.map((s) => s[0]))])];
  allThere(codes.flatMap((code) => [{ kind: 'next', code, last: true, door: 'l', gap: true }, { kind: 'next', code, last: false, door: 'r' }])); // prettier-ignore
  const seen = new Map();
  for (const t of locals) {
    const c = t.s.map((s) => s[0]);
    for (let i = 0; i < c.length - 1; i++) {
      const go = onward(net, t.sys, c.slice(i));
      seen.set(JSON.stringify([t.sys, go]), { kind: 'runs', sys: t.sys, ...go });
    }
  }
  allThere([...seen.values()]);
  allThere([
    ...SAFETY.map((about) => ({ kind: 'safety', about })),
    ...[5, 10, 15, 20, 30].flatMap((late) =>
      [false, true].map((fast) => ({ kind: 'late', sys: 'CR', pf: '1', to: 'KYN', fast, cars: 12, at: 'come', time: [9, 7], late })),
    ),
  ]);
  allThere([...new Set(trips.filter((t) => t.k === 'X').map((t) => expressClip(t.nm)))].map((name) => ({ kind: 'express', pf: '5', no: '10103', name })));
});

test('a clause is never half recorded and half computer', () => {
  const call = { kind: 'local', sys: 'WR', to: 'VR', fast: false, cars: 12, pf: '3', at: 'come', time: [10, 53], all: true };
  const files = sentence(call, have).map((x) => x.file);
  assert.ok(files.length > 12);
  assert.ok(
    files.every((f) => f.startsWith('real/')),
    files.join(' '),
  );
  for (const m of [7, 53]) {
    const time = sentence({ ...call, sayTime: true, time: [10, m] }, have).filter((x) => /\/(hr|mn)-/.test(x.file));
    for (const lang of LANGS) assert.equal(new Set(time.filter((x) => x.lang === lang).map((x) => x.file.split('/')[0])).size, 1);
  }
});

test('the time is said wherever it does not put a computer clause between two recorded ones', () => {
  const says = (call, lang) => sentence(call, have).some((x) => x.lang === lang && /\/(hr|oc)-/.test(x.file));
  const call = { kind: 'local', sys: 'CR', to: 'KYN', fast: false, cars: 12, pf: '1', at: 'come', time: [9, 7], all: true };
  assert.ok(!says(call, 'mr'), 'platform, destination and coaches are recorded, this time is not');
  assert.ok(says({ ...call, time: [10, 26] }, 'mr'), 'recorded time');
  assert.ok(says({ ...call, pf: '5' }, 'mr'), 'the platform is said by the computer');
  assert.ok(says({ ...call, to: 'BUD' }, 'hi'), 'the destination is said by the computer');
  assert.ok(says(call, 'en') && says({ ...call, sayTime: true }, 'mr'));
});

test('a late train: time, destination, how late, in that order', () => {
  const files = sentence({ kind: 'late', langs: ['mr'], sys: 'CR', to: 'KYN', fast: true, cars: 12, pf: '1', time: [9, 7], late: 10 }, have).map(
    (x) => x.file.split('/')[1],
  );
  assert.deepEqual(files, ['hr-9-mr', 'mn-7-mr', 'to-KYN-mr', 'late-f-10-mr', 'sorry-mr']);
});

test('the Western announcer has her own words', () => {
  const words = (call, langs) => sentence({ kind: 'local', at: 'come', cars: 12, to: 'CCG', fast: true, time: [9, 7], ...call, langs }, have).map((x) => x.file);
  for (const pf of ['1', '2', '3', '4'])
    for (const lang of ['mr', 'hi']) {
      assert.equal(words({ sys: 'WR', pf }, [lang])[0], `real/arr-${pf}-${lang}`); // "the local arriving on ..."
      assert.equal(words({ sys: 'CR', pf }, [lang])[0], `real/std-${pf}-${lang}`); // "the local that has come on ..."
    }
  assert.ok(words({ sys: 'WR', pf: '2' }, ['hi']).includes('real/c12w-f-hi'), 'fast is जलद, not तेज');
});

test('one stop is named alone, the last of several after "and"', () => {
  const last = (halts) => sentence({ kind: 'runs', langs: ['en'], sys: 'CR', halts }, have).at(-1).file;
  assert.equal(last(['BY']), 'made/fin-BY-en');
  assert.equal(last(['DR', 'BY']), 'made/an-BY-en');
});

test('Marathi first, then Hindi, then English, on both railways', () => {
  for (const [kind, sys] of Object.keys(CALLS).flatMap((k) => ['CR', 'WR', 'HB'].map((s) => [k, s]))) {
    const call = {
      kind,
      sys,
      to: sys === 'CR' ? 'KYN' : 'BVI',
      fast: true,
      cars: 12,
      pf: '1',
      at: 'come',
      no: '11007',
      name: 'deccan',
      about: 'edge',
      code: 'KYN',
      late: 10,
      time: [8, 5],
      halts: ['TNA'],
      thenAll: true,
    };
    const order = sentence(call, have).map((x) => LANGS.indexOf(x.lang));
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
      kind,
    );
    assert.equal(new Set(order).size, 3, kind);
  }
});

test('fast trains: what they pass is worked out from the stops', () => {
  assert.equal(passed(net, 'WR', 'ADH', 'BVI'), 5); // Jogeshwari to Kandivali
  assert.equal(passed(net, 'CR', 'KYN', 'SHAD'), 0); // the two branches beyond Kalyan
  assert.deepEqual(onward(net, 'WR', ['BVI', 'ADH', 'BA', 'DDR', 'MMCT', 'MX']).runs, [['BVI', 'ADH'], ['ADH', 'BA'], ['BA', 'DDR'], ['DDR', 'MMCT']]); // prettier-ignore
  assert.deepEqual(onward(net, 'CR', ['CLA', 'GC', 'TNA', 'DI', 'KYN', 'SHAD', 'ABY']), { upTo: '', halts: ['GC', 'TNA', 'DI', 'KYN'], thenAll: true, runs: [['GC', 'TNA'], ['TNA', 'DI']] }); // prettier-ignore
  assert.deepEqual(onward(net, 'CR', ['MTN', 'SION', 'CLA']), { all: true });
  assert.deepEqual(onward(net, 'CR', ['TNA', 'GC', 'DR', 'BY', 'CSMT']), {
    upTo: '',
    halts: ['GC', 'DR', 'BY'],
    thenAll: false,
    runs: [
      ['TNA', 'GC'],
      ['GC', 'DR'],
    ],
  }); // where it ends has been said already
  assert.deepEqual(onward(net, 'CR', ['BY', 'CSMT']).runs, [['BY', 'CSMT']]); // one stop to come, two stations passed
  assert.deepEqual(onward(net, 'CR', ['ULNR', 'ABH']), { all: true });
  assert.deepEqual(onward(net, 'CR', ['CSMT']), {});
  assert.equal(sayableDelay(7), 5);
  assert.equal(sayableDelay(26), 30);
});

/** what the desks of some stations say while the traffic runs */
function listen(sys, t0, minutes, codes) {
  const sim = new Sim(makeNet(), trips, { sys, t0, chaos: 1, day: 0, seed: 3 });
  const desks = codes.map((c) => ({ desk: new StationDesk(sim, c), free: 0, code: c }));
  const log = [];
  for (let i = 0; i < minutes * 120; i++) {
    sim.step(0.5);
    for (const d of desks) {
      if (sim.t < d.free) continue;
      const c = d.desk.poll();
      if (!c) continue;
      d.desk.done(c);
      d.free = sim.t + 22 + d.desk.breath();
      const train = sim.trains.find((t) => c.key.endsWith(` ${t.id}`));
      log.push({ code: d.code, t: sim.t, ...c, stops: train?.stops.slice(train.si).map((s) => s.c), ran: train?.stops.map((s) => s.c) });
    }
  }
  return log;
}

test('calls of a rush hour are about trains that are really there', { timeout: 600000 }, () => {
  for (const [sys, codes] of [
    ['WR', ['ADH', 'VLP', 'BVI', 'CCG']],
    ['CR', ['DR', 'TNA', 'SION', 'CSMT', 'KDV', 'OMB']],
  ]) {
    // prettier-ignore
    const log = listen(sys, 9 * 60, 14, codes);
    allThere(log.map((x) => x.call));
    const count = (c) => log.filter((x) => x.code === c).length;
    assert.ok(count(codes[0]) >= 8, `${codes[0]} ${count(codes[0])}`);
    assert.ok(count(codes[0]) > count(codes[2]) / 2);
    for (const x of log) {
      if (['local', 'late', 'ends', 'express'].includes(x.call.kind)) assert.ok(x.stops?.includes(x.code), `${x.key} does not call at ${x.code}`);
      if (x.call.kind === 'ends') assert.equal(x.stops.at(-1), x.code);
      if (x.call.kind === 'through') assert.ok(!x.ran.includes(x.code), `${x.key} calls at ${x.code}`);
    }
    for (const code of codes) {
      const said = log.filter((x) => x.code === code).map((x) => sentence(x.call, have).map((y) => y.file).join()); // prettier-ignore
      assert.ok(
        said.every((s, i) => s !== said[i - 1]),
        'the same call twice running',
      );
    }
    assert.equal(log.filter((x) => !voiceOf(x.code)).length, 0);
  }
});

/** a listener on a platform of one station for a while; the loudspeakers only keep a log */
function stand(sys, code, minutes) {
  const sim = new Sim(makeNet(), trips, { sys, t0: 9 * 60, chaos: 1, day: 0, seed: 3 });
  const until = { near: 0, far: 0 };
  const log = [];
  let train = false;
  const ann = {
    get speaking() {
      return train;
    },
    left: (on) => Math.max(0, until[on] - sim.t),
    say(call, how) {
      log.push({ t: sim.t, call, ...how, other: until[how.on === 'near' ? 'far' : 'near'] - sim.t, train });
      until[how.on] = sim.t + sentence(call, have).length * 1.1;
    },
    quiet: () => {},
    hear: () => {},
    layout: () => {},
    runs: () => {},
  };
  const lines = [...new Set(sim.net.plats.filter((r) => r[0] === code).flatMap((r) => r.slice(1, 3)))].filter(Boolean).map((id) => sim.net.lines[id]); // prettier-ignore
  const sides = lines.map((line) => ({ line, s0: line.st[code] ?? line.project(sim.net.stations[code].x, sim.net.stations[code].y).s }));
  const at = sides[0].line.at(sides[0].s0, {});
  const p = { t: { ...sim.trains[0], stops: [{ c: code, p: 0 }], p: 0, si: 0, state: 'dwell', rake: {} } };
  const calls = new PlatformCalls({ sim, ann, p, net: sim.net, cams: { inside: false }, stations: { live: new Map([[code, { code, dist: 10, sides }]]) } }); // prettier-ignore
  for (let i = 0; i < minutes * 120; i++) {
    sim.step(0.5);
    train = i % 400 < 40; // now and then the train's own announcer speaks
    calls.update(0.5, { x: at.x, y: 2, z: -at.y });
  }
  return log;
}

test('a second loudspeaker is heard from other platforms, never a third, never over the call in the train', { timeout: 600000 }, () => {
  const log = stand('WR', 'ADH', 15);
  const far = log.filter((x) => x.on === 'far');
  assert.ok(far.length >= 2, `${far.length} distant calls`);
  for (const x of log) {
    assert.ok(!x.train);
    if (x.on === 'far') assert.ok(x.other > 0 && x.level < 0.32, 'a distant call lies quietly under a near one');
  }
  assert.ok(log.length > 15 && log.length < 60, `${log.length} calls`);
});

test('little is said at night', { timeout: 600000 }, () => {
  const night = listen('WR', 25 * 60 - 24 * 60, 10, ['ADH', 'BVI']);
  const day = listen('WR', 9 * 60, 10, ['ADH', 'BVI']);
  assert.ok(night.length * 2 < day.length, `${night.length} at night, ${day.length} by day`);
});

for (const [sys, from] of [
  ['CR', 520],
  ['WR', 560],
])
  test(`${sys}: a station calls every local that comes in from the last one, early or late`, () => {
    const sim = new Sim(makeNet(), trips, { sys, day: 0, t0: from, chaos: 0, seed: 5 });
    const calls = new Map(); // station -> its announcer
    const missed = [];
    let came = 0;
    const before = new Map();
    while (sim.t < (from + 40) * 60) {
      sim.step(0.5);
      for (const t of sim.trains) {
        if (t.express) continue;
        const code = t.stops[t.si]?.c;
        if (!calls.has(code)) calls.set(code, { desk: new StationDesk(sim, code), heard: new Set() });
        const { desk, heard } = calls.get(code);
        const c = desk.aboutTrain(t, voiceOf(code));
        if (c) heard.add(t.id);
        const was = before.get(t.id);
        before.set(t.id, t.state);
        if (t.state !== 'dwell' || was !== 'run' || t.si === 0 || sim.t < (from + 5) * 60) continue;
        came++;
        if (!heard.has(t.id)) missed.push(`${t.id} at ${code}`);
      }
    }
    assert.ok(came > 200, `${came} arrivals`);
    assert.deepEqual(missed, []);
  });

test('a station keeps silent until the train is at its platform, and for good when the train runs through', () => {
  const desk = (t) => {
    const calls = Object.create(PlatformCalls.prototype);
    const st = { code: 'GC', dist: 60 };
    calls.g = { p: { t }, stations: { live: new Map([['GC', st]]) } };
    return calls.ownStation()?.code;
  };
  const stops = [{ c: 'CLA', p: 0 }, { c: 'GC', p: 4000 }, { c: 'TNA', p: 18000 }]; // prettier-ignore
  assert.equal(desk({ stops, si: 1, p: 2500, state: 'run' }), undefined, 'still far out');
  assert.equal(desk({ stops, si: 1, p: 3800, state: 'run' }), 'GC', 'drawing in');
  assert.equal(desk({ stops, si: 1, p: 4000, state: 'dwell' }), 'GC');
  assert.equal(desk({ stops, si: 2, p: 4050, state: 'run' }), undefined, 'on its way again');
  assert.equal(desk({ stops: [stops[0], stops[2]], si: 1, p: 3990, state: 'run' }), undefined, 'a fast train running through');
});

test('a local at the end of its line is called by the train it becomes, and no train is promised twice', { timeout: 600000 }, () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 18 * 60, chaos: 0, seed: 5 });
  const said = { local: 0, ends: 0 };
  const seen = new Set();
  const formed = [];
  const desks = ['CSMT', 'KYN', 'TNA', 'BUD', 'TLA', 'KJT', 'ASO', 'CLA'].map((c) => new StationDesk(sim, c, 5));
  while (sim.t < 18.6 * 3600) {
    sim.step(0.5);
    for (const t of sim.trains)
      for (const d of desks) {
        if (t.express || t.stops.at(-1).c !== d.code || t.si !== t.stops.length - 1 || seen.has(t.id)) continue;
        const c = d.aboutTrain(t, 2);
        if (!c || !/^ends/.test(c.key)) continue;
        seen.add(t.id);
        said[c.call.kind]++;
        const next = nextService(sim, t);
        assert.equal(!!next, c.call.kind === 'local');
        if (!next) continue;
        formed.push(next.n);
        assert.equal(next.s[0][0], d.code);
        assert.equal(c.call.to, next.to);
        allThere([c.call]);
      }
  }
  assert.equal(new Set(formed).size, formed.length);
  assert.ok(said.local > 5 && said.ends > 0, JSON.stringify(said));
});
test('two trains alike that are due in the same minute are called once', () => {
  const desk = new StationDesk({ t: 0, trains: [], net: {} }, 'ADH');
  const call = (time) => ({ kind: 'local', at: 'come', pf: '5', to: 'CCG', fast: false, time });
  desk.done({ key: 'come 90244', call: call([9, 6]) });
  assert.equal(desk.unlikeLast(call([9, 6])), false);
  const later = call([9, 9]);
  assert.ok(desk.unlikeLast(later) && later.sayTime);
});
