// Empty rakes from the sidings that become the first trains of the day, and the last ones that go back there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, Train } from '../src/sim/traffic.js';
import { bedsDown, isEmpty } from '../src/sim/empties.js';
import { callingPoints } from '../src/sim/route.js';
import { Player } from '../src/game/player.js';
import { nextService } from '../src/sim/turnaround.js';
import { boardWords } from '../src/world/boards.js';
import { describe } from '../src/game/trainTag.js';
import { contacts, net, trips } from './helpers.js';

const of = (n) => trips.find((t) => t.n === n);
const at = (h, m) => h * 60 + m;
const sim = (t0, o = {}) => new Sim(net(), trips, { sys: 'CR', day: 0, t0, chaos: 0, seed: 5, ...o });
/** steps until `done` or the time is up */
function until(s, minutes, done, each) {
  for (let i = 0; i < minutes * 120; i++) {
    s.step(0.5);
    each?.();
    if (done()) return true;
  }
  return false;
}
const find = (s, n) => s.trains.find((t) => t.id === n);

test('the 06:15 slow and the 08:10 fast leave Badlapur from platform 3, with a rake that comes empty from Vangani', () => {
  const N = net();
  for (const [n, minute] of [
    ['96204', at(6, 15)],
    ['95204', at(8, 10)],
  ]) {
    const t = of(n);
    assert.deepEqual(t.s[0], ['BUD', minute]);
    assert.equal(N.platform(N.lines[t.l[0][0]], 'BUD'), '3');
    const e = trips.find((q) => isEmpty(q) && q.nx === n);
    assert.equal(e.s[0][0], 'VGIY');
    assert.equal(e.to, 'BUD');
    assert.deepEqual([e.r, e.c, e.d], [t.r, t.c, t.d]);
  }
});
test('every empty run has the siding, the rake and the time for it', () => {
  const N = net();
  assert.ok(trips.filter(isEmpty).length > 180);
  for (const e of trips.filter(isEmpty)) {
    const next = e.nx && of(e.nx);
    const before = trips.find((t) => t.k === 'L' && t.nx === e.n);
    assert.ok(next || before, `${e.n} belongs to no train`);
    if (next) assert.ok(next.s[0][1] - e.s.at(-1)[1] >= 2, e.n);
    if (before) assert.ok(e.s[0][1] - before.s.at(-1)[1] >= 4, e.n);
    assert.ok(N.stations[e.s[0][0]]?.n && N.stations[e.to]?.n);
  }
  assert.ok(!Object.keys(N.stations).includes('VGIY'), 'a siding is not a station');
});
test('the rake of the 08:10 stands on the siding, runs to platform 3 empty, fills up there and leaves on time as a local', () => {
  const s = sim(at(7, 20));
  assert.ok(until(s, 25, () => find(s, 'E95204')));
  const e = find(s, 'E95204');
  assert.equal(e.path.piece(e.p).line.id, 'C_U_VGIY1');
  assert.ok(e.path.at(e.p - e.len + 1, {}).s >= 0, 'no coach stands beyond the buffer');
  const touched = new Set();
  let most = 0;
  let still;
  const watch = () => {
    const now = find(s, 'E95204');
    if (now) {
      most = Math.max(most, now.pax);
      still = now.path.at(now.p, {});
    }
    for (const c of contacts(s)) if (c.includes('95204')) touched.add(c);
    assert.ok(!(find(s, 'E95204') && find(s, '95204')), 'one rake cannot be in two places');
  };
  assert.ok(until(s, 50, () => find(s, '95204'), watch));
  assert.equal(most, 0);
  assert.ok(s.t < (at(8, 10) - 2) * 60, `at the platform only at ${(s.t / 60).toFixed(1)}`);
  const t = find(s, '95204');
  const p = t.path.at(t.p, {});
  assert.ok(Math.hypot(p.x - still.x, p.y - still.y) < 2, 'nothing jumps when the number changes');
  assert.equal(t.stops[0].pf, '3');
  assert.ok(until(s, 15, () => t.state === 'run', watch));
  assert.ok(t.pax > 100);
  assert.ok(Math.abs(s.t - at(8, 10) * 60) < 60, `left at ${(s.t / 60).toFixed(1)}`);
  assert.deepEqual([...touched], []);
});
test('the indicators show the train the empty rake will form, never the empty rake', () => {
  const s = sim(at(7, 53));
  const line = s.net.lines.C_UF;
  until(
    s,
    7,
    () => false,
    () => {
      const q = s.nextAt(line, 'BUD');
      assert.ok(!q || (q.local && q.id[0] !== 'E'));
    },
  );
  assert.equal(s.nextAt(line, 'BUD').id, '95204');
});
for (const [sys, from, till] of [
  ['CR', at(5, 20), at(6, 56)],
  ['CR', at(7, 30), at(8, 58)],
  ['WR', at(4, 40), at(6, 15)],
  ['HB', at(4, 30), at(6, 10)],
])
  // prettier-ignore
  test(`${sys}: from ${(from / 60).toFixed(1)} h the empties are in on time, and nothing touches`, () => {
    const s = sim(from, { sys });
    const touched = new Set();
    const waiting = new Set(trips.filter((t) => isEmpty(t) && t.sys === sys && t.nx && t.d & 1 && t.s[0][2] > from && of(t.nx).s[0][1] < till).map((t) => t.nx));
    assert.ok(waiting.size >= 3);
    for (let i = 0; i < (till - from) * 120; i++) {
      s.step(0.5);
      if (i % 20) continue;
      for (const c of contacts(s)) touched.add(c);
      for (const n of waiting) {
        const t = find(s, n);
        if (!t || t.state === 'dwell') continue;
        assert.ok(s.t < of(n).s[0][1] * 60 + 120, `${n} left only at ${(s.t / 60).toFixed(1)}`);
        waiting.delete(n);
      }
    }
    assert.deepEqual([...touched], []);
    assert.deepEqual([...waiting], []);
    assert.equal(s.stats.cancelled, 0);
  });
test('the last trains at Badlapur go back to the sidings, and stand there', () => {
  const s = sim(at(23, 45));
  s.keep = () => true;
  let e;
  assert.ok(until(s, 60, () => (e = find(s, 'E95247')) && e.si === 1 && e.state === 'dwell'));
  assert.equal(e.path.piece(e.p).line.siding, '1501441982');
  assert.ok(e.path.pc.at(-1).line.len - e.path.at(e.p, {}).s > 1, 'it stops before the buffer');
  assert.equal(e.pax, 0);
});
test('a player can bring the empty rake in, and nobody else brings it or takes the train away', () => {
  const e = of('E95204');
  const s = sim(at(7, 40), { skip: 'E95204' });
  assert.ok(!s.trips.some((t) => t.n === '95204' || t.n === 'E95204'));
  const p = new Player(s, e, { rake: e.r, cars: e.c, auto: true });
  assert.deepEqual(callingPoints(p.t).map((q) => q.c), ['VGIY', 'BUD']); // prettier-ignore
  const said = [];
  for (let i = 0; i < 45 * 600 && !p.finished && !p.crashed; i++) {
    s.step(0.1);
    p.update(0.1, {});
    said.push(...p.events.splice(0).map((x) => x.type));
  }
  assert.ok(p.finished && !p.crashed);
  assert.equal(p.t.pax, 0);
  assert.equal(p.report().spad, 0);
  assert.ok(!said.includes('announce'), 'an empty train has nobody to tell');
});
test('a player who starts with the 08:10 has the platform to themself', () => {
  const s = sim(at(8, 4), { skip: '95204' });
  assert.ok(!s.trips.some((t) => t.n === 'E95204'));
});
test('the board of an empty rake shows the train it will form, or that it takes nobody', () => {
  const N = net();
  assert.equal(boardWords(N.stations.CSMT, of('E95204')).plate, 'CSMT');
  assert.equal(boardWords(N.stations.CSMT, of('E95204')).fast, true);
  assert.equal(boardWords(null, of('E95247')).en, 'Not in service');
});
test('the label over an empty rake says what it is', () => {
  const N = net();
  const s = sim(at(7, 50));
  const t = find(s, 'E95204') || (s.step(1), find(s, 'E95204'));
  const q = describe(t, N);
  assert.match(q.title, /empty/i);
  assert.equal(q.from, 'Vangani sidings');
  assert.match(q.to, /Badlapur.*08:10/);
});
test('the points out of a siding lie at its end, where it is close to the running line', () => {
  const sims = Object.fromEntries(['CR', 'WR', 'HB'].map((sys) => [sys, sim(at(7, 20), { sys })]));
  for (const e of trips.filter(isEmpty)) {
    const s = sims[e.sys];
    for (const { j } of new Train(s, e).path.jn.filter((q) => q.j.A.yard || q.j.B.yard)) {
      const [a, b] = [j.A.at(j.sA, {}), j.B.at(j.sB, {})];
      assert.ok(j.sA <= j.A.len, `${e.n}: ${j.key} lies beyond the rails`);
      const aside = Math.hypot(a.x - b.x, a.y - b.y);
      const crosses = j.foul.some((f) => !f.line.yard && f.line !== j.A && f.line !== j.B); // the way to the farther line leads over the nearer one
      assert.ok(aside < (crosses ? 24 : 15), `${e.n}: ${j.key} is ${aside.toFixed(1)} m wide`);
      assert.ok(j.bl > aside * 9, `${j.key} turns too sharply`);
    }
  }
});
test('the rake a player drives becomes the train the timetable names, and no copy of it turns up', () => {
  const after = (n) => {
    const trip = trips.find((t) => t.n === n);
    const s = new Sim(net(), trips, { sys: trip.sys, day: [0, 1, 2, 3, 4, 5, 6].find((d) => (trip.d >> d) & 1), t0: trip.s[0][1], chaos: 0, seed: 1, skip: n });
    const p = new Player(s, trip, { rake: trip.r, cars: trip.c, auto: true });
    return { trip, s, next: nextService(s, p.t) };
  };
  for (const e of trips.filter((t) => t.k === 'E' && t.nx)) assert.equal(after(e.n).next?.n, e.nx, e.n);
  const beds = trips.filter((t) => t.k === 'L' && /^E/.test(t.nx || ''));
  assert.ok(beds.length);
  for (const l of beds) {
    const { s, next } = after(l.n);
    assert.equal(next?.n, l.nx, l.n);
    assert.ok(!s.queue.some(([, q]) => q.n === l.nx) && !s.trains.some((t) => t.trip.n === l.nx), `${l.nx} is the player's own rake`);
  }
});

test('every rake that goes to a siding fits on it: nothing of it stays on the points or the running line', () => {
  const sims = Object.fromEntries(['CR', 'WR', 'HB'].map((sys) => [sys, sim(at(20, 0), { sys })]));
  for (const e of trips.filter((t) => isEmpty(t) && !t.nx)) {
    const train = new Train(sims[e.sys], e);
    const last = train.path.jn.at(-1);
    assert.ok(train.stops.at(-1).p - train.len > last.end, `${e.n}: ${(last.end - train.stops.at(-1).p + train.len).toFixed(0)} m of its tail stay out`);
  }
});
for (const sys of ['CR', 'WR', 'HB'])
  test(`${sys}: in the evening the sidings swallow the empty rakes, also while somebody watches those that are parked`, () => {
    const s = sim(at(21, 45), { sys });
    s.keep = bedsDown;
    const stood = new Map();
    let parked = 0;
    for (let i = 0; i < 80 * 120; i++) {
      s.step(0.5);
      if (i % 20) continue;
      for (const t of s.trains.filter((x) => x.trip.k === 'E' && !x.trip.nx)) {
        const there = t.si === t.stops.length - 1 && t.state === 'dwell';
        if (there) parked = Math.max(parked, s.t - t.arr);
        stood.set(t.id, !there && t.si && t.v < 0.1 ? (stood.get(t.id) || 0) + 10 : 0);
        assert.ok(stood.get(t.id) < 240, `${t.id} waits on ${t.path.piece(t.p).line.id}`);
      }
    }
    assert.ok(parked > 600, 'a parked rake stays as long as nobody needs its siding');
    assert.equal(s.stats.cancelled, 0);
  });
