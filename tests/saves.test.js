import test from 'node:test';
import assert from 'node:assert/strict';
import { net as makeNet, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { Neighbours } from '../src/sim/neighbours.js';
import { Player } from '../src/game/player.js';
import { packGame, restoreGame } from '../src/game/snapshot.js';
import { AUTO, Saves, browserStore } from '../src/game/saves.js';
import { Keeper, headOf } from '../src/game/keeper.js';

/** a store like the browser's, with room for so many characters */
function shelf(room = Infinity) {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem(k, v) {
      const used = [...m].reduce((n, [q, x]) => n + (q === k ? 0 : x.length), 0);
      if (used + v.length > room) throw new DOMException('full', 'QuotaExceededError');
      m.set(k, String(v));
    },
    removeItem: (k) => m.delete(k),
  };
}
const trip = trips.find((t) => t.n === '95204');
/** the parts of Game that do not draw */
function game(o, t0) {
  const net = makeNet();
  const day = { sys: 'CR', day: 0, t0, chaos: 1, wet: false, skip: trip.n, seed: o.seed || 4 };
  const neighbours = new Neighbours(net, trips, day);
  const sim = new Sim(net, trips, { ...day, joined: true });
  const p = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, ...o });
  return { go: true, net, neighbours, sim, p, o: { rake: trip.r, cars: trip.c, day: 0, chaos: 1, ...o } };
}
const play = (g, seconds) => {
  for (let i = 0; i < seconds * 10; i++) {
    g.sim.step(0.1);
    g.p.update(0.1, {});
    g.neighbours.step(0.1, false);
  }
};
const desk = ({ p, sim }) => ({
  t: sim.t,
  p: p.t.p,
  v: p.t.v,
  si: p.t.si,
  state: p.t.state,
  pax: p.t.pax,
  lever: p.lever,
  power: p.power,
  dist: p.dist,
  score: p.score,
  ready: p.ready,
  doors: p.doors,
});

test('a drive saved between two stations goes on as if nothing had happened', () => {
  const a = game({}, 489);
  play(a, 240);
  assert.ok(a.p.t.v > 5, 'on the move');
  const saves = new Saves(shelf());
  const keeper = new Keeper(a, saves);
  assert.deepEqual(keeper.save(), { ok: true, text: 'Game saved' });
  const d = saves.load(saves.list()[0].id);
  assert.ok(JSON.stringify(d).length < 900_000, `${JSON.stringify(d).length} characters`);
  const b = game({ seed: d.seed }, d.own.t / 60);
  restoreGame(b, d, trips);
  assert.deepEqual(desk(b), desk(a));
  play(a, 200);
  play(b, 200);
  assert.deepEqual(desk(b), desk(a));
  assert.ok(!b.p.crashed);
});
test('what is saved is listed with train, time and place, and the same game is not listed twice', () => {
  const a = game({}, 489);
  let now = 1000;
  const saves = new Saves(shelf(), () => now++);
  const k = new Keeper(a, saves);
  k.save();
  k.save();
  k.auto();
  assert.equal(saves.list().length, 2);
  assert.equal(saves.list()[0].id, AUTO);
  assert.deepEqual(headOf(a), { title: '08:10 Badlapur to CSMT', where: '08:09, at Badlapur' });
  k.over();
  assert.equal(saves.list().length, 1);
  saves.remove(saves.list()[0].id);
  assert.deepEqual(saves.list(), []);
});
test('a finished or wrecked run is not saved', () => {
  const saves = new Saves(shelf());
  const k = new Keeper({ go: true, p: { crashed: null, finished: true } }, saves);
  assert.equal(k.save().ok, false);
  k.auto();
  assert.deepEqual(saves.list(), []);
});
test('with no room left the player is told, and what was saved before stays', () => {
  const g = { train: ['CR', '1'], chosen: {}, own: { t: 1, trains: [] }, others: [], player: {}, fill: 'x'.repeat(400) };
  const saves = new Saves(shelf(1000));
  const id = saves.save(g, { title: 'a', where: 'b' });
  assert.throws(() => saves.save(g, { id: 'other', title: 'a', where: 'b' }), /no room/);
  assert.deepEqual(saves.load(id), g);
  assert.equal(saves.list().length, 1);
});
test('only so many are kept by hand, and damaged ones are refused', () => {
  const store = shelf();
  const saves = new Saves(store);
  const g = { train: ['CR', '1'], chosen: {}, own: { t: 1, trains: [] }, others: [], player: {} };
  for (let i = 0; i < 5; i++) saves.save(g, { id: `s${i}`, title: 'a', where: 'b' });
  assert.throws(() => saves.save(g, { id: 's9', title: 'a', where: 'b' }), /5 saved games/);
  saves.save(g, { id: AUTO, title: 'a', where: 'b' });
  store.setItem('mumbai-local.save.s1', '{"train":');
  assert.throws(() => saves.load('s1'), /cannot be read/);
  store.setItem('mumbai-local.saves', '[{"id":5},null]');
  assert.deepEqual(saves.list(), []);
});
test('games of another version are not shown, and not lost either', () => {
  const store = shelf();
  const saves = new Saves(store);
  const g = { train: ['CR', '1'], chosen: {}, own: { t: 1, trains: [] }, others: [], player: {} };
  store.setItem('mumbai-local.saves', '[{"v":99,"id":"new","title":"a","where":"b","at":1}]');
  const id = saves.save(g, { title: 'a', where: 'b' });
  assert.deepEqual(
    saves.list().map((x) => x.id),
    [id],
  );
  saves.remove(id);
  assert.match(store.getItem('mumbai-local.saves'), /"new"/);
});
test('where the browser allows no storage the game still runs', () => {
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new DOMException('blocked', 'SecurityError');
    },
  });
  try {
    const store = browserStore();
    store.setItem('a', '1');
    assert.equal(store.getItem('a'), '1');
  } finally {
    if (was) Object.defineProperty(globalThis, 'localStorage', was);
    else delete globalThis.localStorage;
  }
});
test('saving by itself goes on after it failed once, and says so once', () => {
  let full = true;
  const said = [];
  const g = Object.assign(game({}, 489), { hud: { message: (m) => said.push(m) } });
  const k = new Keeper(g, {
    save() {
      if (full) throw new Error('no room');
      said.push('saved');
    },
  });
  k.auto();
  k.auto();
  assert.equal(said.length, 1);
  full = false;
  k.auto();
  assert.equal(said[1], 'saved');
});
