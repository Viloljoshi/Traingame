// The player's working of a train from stop to stop, round the turnback and back again.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { linesOf } from '../src/sim/line.js';
import { Demand } from '../src/sim/demand.js';
import { Player } from '../src/sim/player.js';
import { Service } from '../src/sim/service.js';
import { Run } from '../src/game/run.js';

const lines = linesOf(JSON.parse(readFileSync(new URL('../../public/metro/net.json', import.meta.url))));
const SPEED = 80;
function drive(id, code, dir, time, until, limit = 5400) {
  const line = lines[id];
  const service = new Service(line, 1);
  const booking = service.book(dir, code, time);
  const player = new Player(line, booking.train.rake, { s: booking.call.stop.s, dir, limit: service.limit });
  service.player = player;
  service.reset(booking.t);
  const said = [];
  const run = new Run({ service, player, demand: new Demand(line), booking, day: 1, t: booking.t, watch: true, tell: (e, d) => said.push({ e, d, s: player.s }) });
  let t = booking.t;
  let top = 0;
  while (!until({ run, player, said }) && t - booking.t < limit) {
    t += 0.1;
    service.step(0.1);
    player.step({ dt: 0.1, ahead: service.ahead(player) });
    run.update(0.1, t);
    top = Math.max(top, player.v * 3.6);
    assert.ok(!player.crashed, `crashed at ${player.s.toFixed(0)} after ${(t - booking.t).toFixed(0)} s`);
  }
  return { line, run, player, said, took: t - booking.t, top };
}
for (const id of Object.keys(lines))
  test(`line ${id}: every stop to the end, round the turnback and off again the other way`, () => {
    const line = lines[id];
    const { said, top, player, took } = drive(id, line.stops[0].c, 1, 9 * 3600, ({ said }) => said.some((q) => q.e === 'reversed') && said.at(-1).e === 'welcome', 9000);
    const calls = said.filter((q) => ['welcome', 'stop', 'terminus'].includes(q.e)).map((q) => q.d.stop.c);
    assert.deepEqual(calls, [...line.stops.map((q) => q.c), line.stops.at(-1).c], `after ${took.toFixed(0)} s`);
    assert.equal(player.dir, -1);
    assert.ok(top > SPEED * 0.8, `top speed ${top}`);
    assert.ok(!said.some((q) => q.e === 'missed'));
    for (const q of said.filter((k) => k.e === 'stop')) assert.ok(Math.abs(q.s - q.d.stop.s) < 0.6);
  });
test('announcements come in order: doors shut, next stop, arriving, stop', () => {
  const { said } = drive('3', 'BKC', -1, 18 * 3600, ({ said }) => said.filter((q) => q.e === 'stop').length > 2);
  const seq = said.map((q) => q.e).join(' ');
  assert.match(seq, /closed next (arriving )?doors stop/);
});
