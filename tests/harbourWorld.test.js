// What was added to the menu, the land and the stations for the Harbour line, and the trains that change direction at Wadala Road.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { net as makeNet, trips } from './helpers.js';
import { PICKS, ROUTES, routeOf } from '../src/ui/routes.js';
import { meetings } from '../src/world/stations/beside.js';
import { lookName } from '../src/world/stations/looks.js';
import { onward, passed } from '../src/game/platformCalls.js';
import { withoutBridges } from '../tools/world/crossing.mjs';
import { onTheGround } from '../tools/yards/fit.mjs';
import { railway } from '../tools/world/railway.mjs';
import { Sim } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';

const net = makeNet();
const looks = JSON.parse(fs.readFileSync(new URL('../public/data/station_looks.json', import.meta.url)));
const locals = trips.filter((t) => t.k === 'L');
const lines = (sys) => Object.values(net.lines).filter((l) => l.sys === sys);

test('every local is listed on the board of its own railway, and every tab has trains both ways', () => {
  const count = {};
  for (const t of locals) {
    const id = routeOf(t);
    assert.equal(ROUTES[id].sys, t.sys, `${t.n} on ${id}`);
    count[`${id}${t.dir}`] = (count[`${id}${t.dir}`] || 0) + 1;
  }
  for (const id of Object.keys(ROUTES)) for (const dir of [1, -1]) assert.ok(count[id + dir] > 20, `${id} ${dir}: ${count[id + dir]}`);
});
test('no train number is used on two railways', () => {
  const of = new Map();
  for (const t of locals) of.set(t.n, new Set([...(of.get(t.n) || []), t.sys]));
  assert.deepEqual([...of].filter(([, s]) => s.size > 1).map(([n]) => n), []); // prettier-ignore
});
test('every suggested train on the first page exists', () => {
  for (const [title, , fits] of PICKS) assert.ok(locals.some(fits), title);
});
test('the Western line is in view from the Harbour line between Mahim and Goregaon, and not beyond the creek', () => {
  const near = meetings(lines('HB'), lines('WR'));
  const by = (code) => near.some((p) => Math.hypot(p.x - net.stations[code].x, p.y - net.stations[code].y) < 500);
  for (const code of ['BA', 'KHAR', 'ADH', 'GMN']) assert.ok(by(code), code);
  for (const code of ['VSH', 'PNVL', 'GV']) assert.ok(!by(code), code);
});
test('Sandhurst Road has two storeys, the Harbour one some 7 m above the street', () => {
  const [low, high] = ['CR', 'HB'].map((sys) => looks[lookName(looks, sys, 'SNRD')]);
  assert.ok(low && high && low !== high);
  assert.ok(high.high.flat().length > 20, 'pillars under the platforms');
  assert.ok(high.stairs.length >= 2);
  const rail = (id) => net.lines[id].at(net.lines[id].st.SNRD, {}).z;
  assert.ok(rail('H_DM') - rail('C_DS') > 6 && rail('H_DM') - rail('C_DS') < 9);
});
test('a Harbour local stops everywhere; one that leaves a station out is announced as passing it', () => {
  assert.deepEqual(onward(net, 'HB', ['CLA', 'TKNG', 'CMBR']), { all: true });
  assert.equal(passed(net, 'HB', 'CLA', 'CMBR'), 1);
  assert.equal(passed(net, 'HB', 'VDLR', 'GTBN'), 0);
  assert.equal(passed(net, 'HB', 'VDLR', 'KCE'), 0);
  assert.equal(passed(net, 'HB', 'TUH', 'SNCR'), 0);
  const jumps = locals.filter((t) => t.sys === 'HB').flatMap((t) => t.s.slice(1).filter(([c], i) => passed(net, 'HB', t.s[i][0], c)).map(([c]) => `${t.n} ${c}`)); // prettier-ignore
  assert.deepEqual(jumps, []);
});
test('the echo of a long bridge is taken out of the height map, the land around it is not', () => {
  const flag = (from, to) => (s) => (s > from && s < to ? 1 : 0);
  const line = (long) => ({ len: 4000, at: (s) => ({ x: s, y: 0, tx: 1, ty: 0 }), flag: flag(1000, 1000 + long) });
  const ridge = (x, y) => (Math.abs(y) < 200 ? 9 : 1);
  const [creek, lane] = [withoutBridges([line(1900)], ridge), withoutBridges([line(300)], ridge)];
  assert.equal(creek(2000, 50), 1);
  assert.equal(creek(300, 50), 9, 'before the bridge');
  assert.equal(creek(2000, 900), 1);
  assert.equal(lane(1100, 50), 9, 'a short bridge leaves the land as it is');
});
test('sidings below a flyover take no notice of it', () => {
  const { index } = railway();
  const ground = onTheGround(index);
  const highest = (ix, x, y) => {
    let top = -99;
    ix.near(x, y, 5, (d, z) => (top = Math.max(top, z)));
    return top;
  };
  const l = net.lines.H_UA; // the flyover at Wadala Road
  const p = Array.from({ length: Math.floor(l.len / 20) }, (_, i) => l.at(i * 20, {})).find((q) => Math.hypot(q.x + 14613, q.y + 8359) < 15);
  assert.ok(highest(index, p.x, p.y) > 13);
  assert.ok(highest(ground, p.x, p.y) < 9);
});
test('at Wadala Road a train from Goregaon to Panvel keeps its passengers and goes on under its second number', () => {
  const trip = locals.find((t) => t.at === 'VDLR' && t.to === 'PNVL');
  const start = trip.s.at(-2)[1];
  const sim = new Sim(net, trips, { sys: 'HB', day: 0, t0: start - 6, chaos: 0, skip: trip.n, seed: 5 });
  for (let i = 0; i < 600; i++) sim.step(0.5);
  const player = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, startStop: trip.s.length - 2, aws: false });
  for (let t = 0; t < 2400 && !player.finished && !player.crashed; t += 0.1) {
    sim.step(0.1);
    player.update(0.1, {});
  }
  assert.ok(player.finished && !player.crashed);
  assert.ok(player.t.pax > 0);
  const second = locals.find((t) => t.n === trip.nx);
  assert.equal(second.to, 'PNVL');
  const on = new Player(new Sim(net, trips, { sys: 'HB', day: 0, t0: second.s[0][1] - 1, chaos: 0, skip: second.n, seed: 5 }), second, {
    rake: second.r,
    cars: second.c,
    startStop: 0,
    aboard: 1500,
  });
  assert.ok(on.t.pax > 1000, 'those who stay on are still aboard');
});
test('the traffic never runs a second copy of the rake the player drives, whichever half it is', () => {
  const trip = locals.find((t) => t.at === 'VDLR');
  for (const skip of [trip.n, trip.nx]) {
    const sim = new Sim(net, trips, { sys: 'HB', day: 0, t0: 500, chaos: 0, skip, seed: 5 });
    assert.ok(!sim.trips.some((t) => t.n === trip.n || t.n === trip.nx), skip);
  }
});
test('no signal is put back to red before a train that can no longer stop at it', () => {
  const sim = new Sim(net, trips, { sys: 'CR', day: 0, t0: 480, chaos: 1, seed: 5 });
  let held = 0;
  for (let i = 0; i < 3600; i++) {
    const before = sim.trains.filter((t) => t.v > 3 && t.path.sig[t.sg]).map((t) => [t, t.path.sig[t.sg], sim.aspect(t, t.sg)]);
    sim.step(0.5);
    for (const [t, q, asp] of before) {
      if (!asp || t.gone || t.path.sig[t.sg] !== q || q.g.fail || sim.aspect(t, t.sg)) continue; // a lamp may fail at any moment
      held++;
      assert.ok(q.p - t.p > t.v ** 2 / 1.5, `${t.id} at ${(t.v * 3.6).toFixed(0)} km/h, ${(q.p - t.p).toFixed(0)} m from ${q.g.name || q.g.no}`);
    }
  }
  assert.ok(held > 3, `${held}`);
});
