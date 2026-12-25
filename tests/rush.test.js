import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips } from './helpers.js';
import { Demand } from '../src/sim/pax.js';
import { RAKES } from '../src/sim/rakes.js';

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
    const train = { t, load: 0, cap: t.c * RAKES[t.r].crush, codes: t.s.map((s) => s[0]) };
    t.s.forEach((s, i) => calls.push({ at: s[1], i, train }));
  }
  calls.sort((a, b) => a.at - b.at);
  return calls.map(({ at, i, train }) => {
    const c = train.codes[i];
    const x = demand.exchange('CR', c, train.t.dir, at, train.load, train.cap, train.codes.slice(i + 1));
    train.load += x.on - x.off;
    return {
      c,
      at,
      dir: train.t.dir,
      last: i === train.codes.length - 1,
      codes: train.codes,
      load: train.load / train.cap,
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
  for (const { x, load, last, left } of calls) {
    assert.ok(x.on >= 0 && x.off >= 0 && left >= 0 && load >= 0 && load <= 1 + 1e-9);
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
  assert.ok(demand.aboard('CR', 1, codes, codes.indexOf('DI'), 1120, 4800) > 0.7 * 4800);
  assert.equal(demand.aboard('CR', 1, codes, 0, 1120, 4800), 0);
});
