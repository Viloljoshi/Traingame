import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips } from './helpers.js';
import { roomIn } from '../src/sim/load.js';
import { Demand } from '../src/sim/pax.js';
import { RAKES } from '../src/sim/rakes.js';
import { Sim } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';

const MORNING = [470, 590];
const NOON = [780, 880];
const EVENING = [1070, 1200];
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** how full the trains leave each station, and what stays on the platforms: a weekday of the Central line in the order of the timetable */
function day() {
  const today = trips.filter((t) => t.sys === 'CR' && t.k === 'L' && t.d & 1);
  const demand = new Demand(net(), false, today);
  const calls = [];
  for (const t of today) {
    const train = { t, pax: 0, ...roomIn(RAKES[t.r], t.c), codes: t.s.map((s) => s[0]) };
    t.s.forEach((s, i) => calls.push({ at: s[1], i, train }));
  }
  calls.sort((a, b) => a.at - b.at);
  return calls.map(({ at, i, train }) => {
    const c = train.codes[i];
    const x = demand.exchange('CR', c, train.t.dir, at, train, train.codes.slice(i + 1));
    train.pax += x.on - x.off;
    train.bound = x.bound;
    return {
      c,
      at,
      dir: train.t.dir,
      last: i === train.codes.length - 1,
      codes: train.codes,
      n: train.t.n,
      pax: train.pax,
      load: train.pax / train.cap,
      most: train.jam / train.cap,
      x,
      left: demand.waiting('CR', c, train.t.dir, at),
    };
  });
}
const calls = day();
const leaving = (c, dir, [a, b], to) => {
  const list = calls.filter((q) => q.c === c && q.dir === dir && q.at >= a && q.at < b && !q.last && (!to || q.codes.includes(to)));
  assert.ok(list.length, `trains at ${c}`);
  return mean(list.map((q) => q.load));
};

test('evening rush: trains for Badlapur are jammed from Thane to Kalyan and well filled until the last stations', () => {
  for (const c of ['TNA', 'DI', 'KYN']) assert.ok(leaving(c, 1, EVENING, 'BUD') > 0.8, `${c} ${leaving(c, 1, EVENING, 'BUD')}`);
  for (const c of ['ULNR', 'ABH']) assert.ok(leaving(c, 1, EVENING, 'BUD') > 0.5, `${c} ${leaving(c, 1, EVENING, 'BUD')}`);
});
test('morning rush: trains to town are full from Badlapur on', () => {
  for (const c of ['BUD', 'ABH', 'ULNR', 'KYN', 'DI', 'DIVA', 'MBQ', 'TNA']) assert.ok(leaving(c, -1, MORNING) > 0.8, `${c} ${leaving(c, -1, MORNING)}`);
});
test('against the rush and at noon there is room', () => {
  for (const c of ['TNA', 'DI', 'KYN', 'ABH', 'BUD']) {
    assert.ok(leaving(c, -1, EVENING) < 0.5, `${c} up in the evening`);
    assert.ok(leaving(c, 1, NOON) < 0.4 && leaving(c, -1, NOON) < 0.4, `${c} at noon`);
  }
});
test('nobody is lost or invented, trains are never overfull and everybody gets down at the end', () => {
  for (const { x, load, most, last, left } of calls) {
    assert.ok(x.on >= 0 && x.off >= 0 && left >= 0 && load >= 0 && load <= most + 1e-9);
    if (last) assert.equal(load, 0);
  }
});
test('the rush does not leave crowds on the platforms at noon', () => {
  const rush = mean(calls.filter((q) => q.c === 'DI' && q.dir < 0 && q.at > MORNING[0] && q.at < MORNING[1]).map((q) => q.left));
  const noon = mean(calls.filter((q) => q.c === 'DI' && q.dir < 0 && q.at > NOON[0] && q.at < NOON[1]).map((q) => q.left));
  assert.ok(noon < rush / 10, `${noon} against ${rush}`);
});
test('a train already on its way when the game starts is about as full as one that has been driven there', () => {
  const today = trips.filter((t) => t.sys === 'CR' && t.k === 'L' && t.d & 1);
  const demand = new Demand(net(), false, today);
  const t = today.find((q) => q.dir > 0 && q.to === 'BUD' && q.s.some(([c, at]) => c === 'TNA' && at > EVENING[0] && at < EVENING[1]) && q.s[0][0] === 'CSMT');
  const codes = t.s.map((s) => s[0]);
  assert.ok(demand.aboard('CR', 1, codes, codes.indexOf('DI'), 1120, { cap: 4800, jam: 6240 }).pax > 0.7 * 4800);
  assert.equal(demand.aboard('CR', 1, codes, 0, 1120, { cap: 4800 }).pax, 0);
});

/** the calls of one train, by station */
const run = (n) => new Map(calls.filter((q) => q.n === n).map((q) => [q.c, q]));
test('the 08:10 is jammed at Badlapur, hardly anybody gets in before Kalyan and only a few there', () => {
  const t = run('95204');
  assert.ok(t.get('BUD').pax > 5500 && t.get('BUD').pax < 7000, `${t.get('BUD').pax} from Badlapur`);
  for (const c of ['ABH', 'ULNR', 'VLDI']) assert.ok(t.get(c).x.on < 80, `${t.get(c).x.on} get in at ${c}`);
  assert.ok(t.get('KYN').x.on > 40 && t.get('KYN').x.on < 300, `${t.get('KYN').x.on} at Kalyan`);
  assert.ok(t.get('KYN').x.left > 500, 'the others stay behind');
});
test('people do not ride for one station: of a jammed train few get out before Kalyan, many at Thane and Dadar', () => {
  const t = run('95204');
  assert.ok(t.get('ABH').x.off < 60, `${t.get('ABH').x.off} at Ambarnath`);
  assert.ok(t.get('TNA').x.off > 3 * t.get('ULNR').x.off);
  assert.ok(t.get('DR').x.off > 800, `${t.get('DR').x.off} at Dadar`);
});
test('only the rush crams more in than the crush load', () => {
  const over = calls.filter((q) => q.load > 1.02);
  assert.ok(over.length > 50);
  for (const q of over) assert.ok((q.at > 330 && q.at < 720) || (q.at > 960 && q.at < 1380), `${q.n} at ${q.c} ${Math.floor(q.at / 60)}:${q.at % 60}`);
});
test('whoever starts a game with the 08:10 finds the platform as full as after a morning of trains', () => {
  const e = trips.find((t) => t.n === '95204');
  const s = new Sim(net(), trips, { sys: 'CR', day: 0, t0: 488, chaos: 0, seed: 3, skip: '95204' });
  const p = new Player(s, e, { rake: e.r, cars: e.c, auto: true });
  for (let i = 0; i < 600 && !p.t.pax; i++) {
    s.step(0.1);
    p.update(0.1, {});
  }
  assert.ok(p.t.pax > 5500, `${p.t.pax} get in`);
});
test('whoever takes over the 08:10 on its way finds it as jammed as it left Badlapur', () => {
  const e = trips.find((t) => t.n === '95204');
  const s = new Sim(net(), trips, { sys: 'CR', day: 0, t0: e.s[1][1] - 1, chaos: 0, seed: 3, skip: '95204' });
  const p = new Player(s, e, { rake: e.r, cars: e.c, auto: true, startStop: 1 });
  for (let i = 0; i < 1200 && !p.t.lastX; i++) {
    s.step(0.1);
    p.update(0.1, {});
  }
  assert.ok(p.t.pax > 5500 && p.t.lastX.on < 80, `${p.t.pax} on board, ${p.t.lastX.on} got in`);
});
