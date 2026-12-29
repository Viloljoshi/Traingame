import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips } from './helpers.js';
import { Sim } from '../src/sim/traffic.js';
import { Crowd } from '../src/world/crowd.js';
import { platformShape } from '../src/world/platformShape.js';
import { aboard, beforeHalt, boards, doorsOpen, settleAboard, trainDoors } from '../src/world/people/doors.js';
import { placesFor } from '../src/world/people/dock.js';
import { APART, M } from '../src/world/people/walkers.js';
import { KEEP } from '../src/world/people/ground.js';

const STEP = 1 / 12;
/** the platforms of a station as stations.js hands them to the crowd, without the drawing */
function station(n, code, sys) {
  const lines = Object.values(n.lines).filter((l) => l.sys === sys);
  const st = { code, sides: [], islands: [] };
  for (const def of n.plats.filter((p) => p[0] === code && (p[1] || p[2]) && n.lines[p[1] || p[2]].sys === sys)) {
    const isl = platformShape(n, lines, def);
    if (!isl) continue;
    isl.stairs = [];
    for (const d of [-60, 60]) {
      const i = isl.rows.findIndex((r) => r.d === d);
      if (i > 3 && isl.rows[i + 3] && isl.rows[i].w > 3.6) isl.stairs.push(d);
    }
    st.islands.push(isl);
    const w = isl.rows.reduce((a, r) => (Math.abs(r.d) < Math.abs(a.d) ? r : a)).w;
    for (const f of isl.faces) st.sides.push({ ...f, isl, rows: isl.rows, people: [], t: 0, w, st });
  }
  return st;
}
const nobody = { sees: () => -1, put() {} };
/** the same, looking from the middle of the first platform */
const from = (st) => ({ ...nobody, cx: st.sides[0].rows.find((r) => r.d >= 0).x, cy: st.sides[0].rows.find((r) => r.d >= 0).y });
/** is a train with open doors about to come in? */
const coming = (sim, code) =>
  sim.trains.some((t) => {
    const n = t.stops[t.si];
    return n && n.c === code && t.si > 0 && t.si < t.stops.length - 1 && t.rake.kind === 'emu' && !t.rake.autoDoors && n.p - t.p > 170 && n.p - t.p < 230 && t.v > 5;
  });
/** lets a train come in after `minute`, stop and leave, calling look(st, sim) after every picture */
function play(code, sys, minute, seconds, look, day = 0) {
  const n = net();
  const sim = new Sim(n, trips, { sys, day, t0: minute, chaos: 0, seed: 5 });
  for (let i = 0; i < 1500 && !coming(sim, code); i++) sim.step(0.5);
  assert.ok(coming(sim, code), 'a train comes in');
  const st = station(n, code, sys);
  const crowd = new Crowd(from(st), sim);
  for (let i = 0; i < seconds / STEP; i++) {
    sim.step(STEP);
    crowd.update(st, STEP);
    look(st, sim);
  }
  return st;
}
/** looks at everybody on a station once and notes what must never be */
function inspect(st, seen) {
  for (const g of st.lands) {
    const all = g.faces.flatMap((f) => f.people);
    seen.most = Math.max(seen.most, all.length);
    for (const a of all) {
      seen.states.add(a.m);
      const w = g.ground.width(a.d);
      const e = a.face.far ? w - a.o : a.o;
      if (a.held) {
        if (a.m === M.cross && a.inward) seen.on++;
        if (a.m === M.cross && !a.inward) {
          seen.off++;
          seen.fastest = Math.max(seen.fastest, a.face.dock.t?.v || 0);
        }
        const { dock } = a.face;
        assert.ok(Math.abs(a.d - dock.door[a.door] - a.lx) < 0.02, 'goes with the door');
        if (e < 0.4) assert.ok(Math.abs(a.lx) < dock.q.width / 2 - 0.2, 'between the edges of the door');
        if (dock.t.rake.autoDoors && a.m === M.cross) assert.equal(dock.t.v, 0);
      } else if (a.m !== M.climb && a.m !== M.descend) {
        seen.edge = Math.min(seen.edge, e);
        if (g.faces.length > 1) seen.edge = Math.min(seen.edge, w - e);
        // only whoever gets up from a bench may still be inside its outline, and then on the way out
        const deep = g.ground.inside(a.d, a.o);
        const last = seen.risen.get(a);
        if (a.spot?.sit && a.m === M.wait) seen.risen.set(a, deep);
        else if (deep > 0.03 && last >= deep - 1e-6) seen.risen.set(a, deep);
        else {
          seen.risen.delete(a);
          seen.deep = Math.max(seen.deep, deep);
        }
      }
    }
    for (let i = 0; i < all.length; i++)
      for (let k = i + 1; k < all.length; k++) {
        const s = Math.hypot(all[i].d - all[k].d, all[i].o - all[k].o);
        if (s < seen.near) {
          seen.near = s;
          seen.pair = [all[i], all[k]].map((a) => `${a.m}${a.held ? 'h' : ''} ${a.d.toFixed(2)},${a.o.toFixed(2)}`).join(' | ');
        }
      }
  }
}
const fresh = () => ({ near: 9, edge: 9, deep: 0, most: 0, on: 0, off: 0, fastest: 0, states: new Set(), risen: new Map() });

for (const [code, sys, minute] of [
  ['DR', 'CR', 1118],
  ['ADH', 'WR', 1120],
  ['TNA', 'CR', 1119],
])
  test(`${code} in the evening rush: nobody runs into anybody, over the edge or into a pillar`, () => {
    const seen = fresh();
    let i = 0;
    play(code, sys, minute, 100, (st) => i++ % 2 || inspect(st, seen));
    assert.ok(seen.near > APART - 0.03, `two people ${seen.near.toFixed(3)} m apart: ${seen.pair}`);
    assert.ok(seen.edge > KEEP - 0.03, `${seen.edge.toFixed(3)} m from the edge`);
    assert.ok(seen.deep < 0.03, `${seen.deep.toFixed(3)} m inside something`);
    assert.ok(seen.most > 40, `${seen.most} people on one platform`);
    assert.ok(seen.on > 0 && seen.off > 0, 'people get on and off');
    assert.ok(seen.fastest <= 9.6 / 3.6, `somebody jumped at ${(seen.fastest * 3.6).toFixed(1)} km/h`);
    assert.ok(seen.states.has(M.leave), 'those who got down walk away');
  });

const emu = { kind: 'emu', autoDoors: false, carLen: 21 };
const call = (o = {}) => ({ id: '95129', rake: emu, stops: [{ c: 'CSMT' }, { c: 'DR' }, { c: 'SION' }, { c: 'TNA' }, { c: 'KYN' }], si: 1, state: 'run', v: 2, ...o });
const often = (o, code, minute) =>
  Array.from({ length: 200 }, (_, i) => beforeHalt(call({ ...o, id: String(95000 + i) }), code, minute)).filter((q) => q.off || q.on).length / 200;

test('people use the doors before the halt in the rush at busy stations only', () => {
  assert.ok(often({}, 'DR', 1120) > 0.7);
  assert.ok(often({}, 'DR', 800) < 0.15);
  assert.equal(often({ si: 2 }, 'SION', 1120), 0);
  const q = beforeHalt(call(), 'DR', 1120);
  if (q.off) assert.ok(q.off * 3.6 < 10 && q.on * 3.6 <= 5.01 && q.on < q.off);
});
test('nobody uses a moving train at its first or last stop, except those who jump in for a seat at CSMT in the evening', () => {
  assert.equal(often({ si: 0 }, 'CSMT', 1120), 0);
  assert.equal(often({ si: 4 }, 'KYN', 1120), 0);
  const home = { stops: [{ c: 'TNA' }, { c: 'DR' }, { c: 'CSMT' }], si: 2 };
  assert.equal(often(home, 'CSMT', 540), 0);
  const evening = often(home, 'CSMT', 1110);
  assert.ok(evening > 0.4 && evening < 0.9);
  for (let i = 0; i < 50; i++) assert.equal(beforeHalt(call({ ...home, id: String(i) }), 'CSMT', 1110).off, 0);
});
test('automatic doors: nobody before they are open, nobody after they close', () => {
  const ac = { ...emu, autoDoors: true };
  assert.equal(often({ rake: ac }, 'DR', 1120), 0);
  const t = call({ rake: ac, state: 'dwell', v: 0, arr: 100, dwellEnd: 140 });
  assert.equal(doorsOpen(t, 101), false);
  assert.equal(doorsOpen(t, 110), true);
  assert.equal(doorsOpen(t, 138), false);
  assert.equal(doorsOpen({ ...t, v: 1 }, 110), false);
  assert.equal(doorsOpen({ ...t, player: true, doorsOpen: false }, 110), false);
  assert.equal(doorsOpen(call({ player: true, doorsOpen: false }), 110), true, 'the older trains have no doors that shut');
});
test('doors are counted from the front of the train and lie inside it', () => {
  const sim = { rakeId: 'siemens', cars: 12, rake: { kind: 'emu', carLen: 21, width: 3.66 } };
  const q = trainDoors(sim);
  assert.ok(q.n >= 36);
  for (let i = 1; i < q.n; i++) assert.ok(q.back[i] - q.back[i - 1] > 2, `doors ${i - 1} and ${i}`);
  assert.ok(q.back[0] > 1 && q.back[q.n - 1] < 251);
});
test('an empty run to the sidings: everybody gets down at its last stop, nobody gets on and nobody is left on board', () => {
  const empties = trips.filter((t) => t.y);
  assert.ok(empties.length > 0, 'there are such runs in the timetable');
  const t = call({ trip: { y: 1 }, si: 4, state: 'dwell', v: 0, pax: 0, cap: 4800, aboard: 3000 });
  assert.equal(boards(t, 'KYN', 1120), false);
  assert.equal(boards({ ...t, stops: [{ c: 'DR' }, { c: 'CSMT' }], si: 1, id: '95002' }, 'CSMT', 1110), false);
  assert.equal(boards(call(), 'DR', 1120), true);
  settleAboard(t, 0.1);
  assert.ok(aboard(t) < 3000 && aboard(t) > 2500, 'they go one after another');
  Object.assign(t, { state: 'run', v: 2 });
  settleAboard(t, 0.1);
  assert.equal(aboard(t), 0);
});
test('into a jammed train only as many are seen getting in as find room', () => {
  assert.equal(placesFor({ on: 40, left: 3000 }, [1, 0, 2]), 25);
  assert.equal(placesFor({ on: 40, left: 0 }, [1, 0, 2]), Infinity);
  assert.equal(placesFor({ on: 0, left: 500 }, []), 0);
});
