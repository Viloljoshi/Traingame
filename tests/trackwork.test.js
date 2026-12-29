import test from 'node:test';
import assert from 'node:assert/strict';
import { net, trips } from './helpers.js';
import { survey } from '../src/sim/survey.js';
import { mapOf } from '../src/audio/railMap.js';
import { Mesher } from '../src/world/mesher.js';
import { TrackIndex } from '../src/world/trackIndex.js';
import { bores, insideBore } from '../src/world/bores.js';
import { BODY } from '../src/world/wayside.js';
import { bend, drawTurnout, GAUGE, motorSide, plan } from '../src/world/trackwork/turnout.js';
import { jointsOf, lineside } from '../src/world/trackwork/lineside.js';
import { placedSpeeds, placedWhistles, speedBoards, whistles } from '../src/world/trackwork/boards.js';
import { lettersOf } from '../src/world/trackwork/plates.js';

const N = net();
for (const sys of ['CR', 'WR', 'HB']) survey(N, trips, sys);
const all = Object.values(N.lines).filter((l) => !l.yard && !(l.loop && l.dir < 0));
const turnouts = [...N.jns.values()].filter((j) => j.used);
const index = new TrackIndex(Object.values(N.lines), turnouts);
const holes = bores(all);
const tunnels = { inside: (l, s, more = 0) => insideBore(holes, l, s, more) };
const samples = (l, a, b) =>
  Array.from({ length: Math.ceil((b - a) / 10) + 1 }, (_, i) => ({ ...l.at(Math.min(b, a + i * 10), {}), d: Math.min(b, a + i * 10), roll: 0 }));

test('rails are only laid for moves that trains make, and none doubles back', () => {
  assert.ok(turnouts.length > 150);
  for (const j of turnouts)
    for (let d = 5; d <= j.bl; d += 5) {
      const [p, q, a] = [bend(j, d - 5), bend(j, d), j.A.at(j.sA + d, {})];
      assert.ok((q.x - p.x) * a.tx + (q.y - p.y) * a.ty > 1, `${j.key} at ${d} m`);
    }
});
test('every pair of points has sleepers that carry both roads and a crossing on each line it joins', () => {
  for (const j of turnouts) {
    const { sleepers, noses } = plan(j);
    const apart = Math.max(...[0.25, 0.5, 0.75].map((u) => Math.abs(bend(j, j.bl * u).a)));
    if (apart > 2 * GAUGE + 0.3) assert.ok(noses.some((n) => n.on === 'A'), `${j.key}: no crossing`); // prettier-ignore
    for (const q of sleepers) assert.ok(q.hi - q.lo < 6 && q.hi - q.lo >= 2.7, `${j.key}: sleeper of ${(q.hi - q.lo).toFixed(1)} m`);
  }
});
test('points are drawn without a hole or a wild spike', () => {
  for (const j of turnouts) {
    const o = j.A.at(j.sA, {});
    const m = new Mesher(o.x, o.y);
    drawTurnout(m, j, index);
    assert.ok(m.p.every(Number.isFinite), j.key);
    const road = Array.from({ length: Math.ceil(j.bl / 3) + 1 }, (_, i) => bend(j, Math.min(j.bl, i * 3)));
    for (let i = 0; i < m.p.length; i += 12) {
      const [x, y] = [m.p[i] + o.x, o.y - m.p[i + 2]];
      assert.ok(
        road.some((q) => Math.hypot(q.x - x, q.y - y) < 7),
        `${j.key}: something lies far off`,
      );
    }
  }
});
test('the joints one sees are the joints one hears', () => {
  const l = N.lines.C_UF;
  const seen = jointsOf(l, 0, l.len);
  const heard = new Set([...mapOf({ pc: [{ line: l, s0: 0, s1: l.len, p0: 0 }], jn: [] }).p].map((p) => p.toFixed(1)));
  assert.ok(seen.length > 200);
  const missing = seen.filter((s) => s > 0 && s < l.len && ![-0.1, 0, 0.1].some((e) => heard.has((s + e).toFixed(1))));
  assert.equal(missing.length, 0);
});
test('nothing beside the line reaches into a passing train', () => {
  for (const l of all)
    for (let k = 0; k * 400 < l.len; k++) {
      const [a, b] = [k * 400, Math.min(l.len, k * 400 + 400)];
      const m = new Mesher();
      lineside({ m, inside: new Mesher(), plates: { write: () => {} }, index, tunnels }, l, k, a, b, samples(l, a, b));
      for (let i = 0; i < m.p.length; i += 12) {
        const [x, z, y] = [m.p[i], m.p[i + 1], -m.p[i + 2]];
        const near = l.project(x, y);
        const rail = l.at(near.s, {}).z;
        if (z < rail + 0.03 + Math.abs(near.d * l.roll(near.s))) continue; // below the rail heads
        const d = index.clearance(x, y, z - 5, z - 0.03);
        assert.ok(d > BODY, `${l.id} at ${Math.round(near.s)} m: ${d.toFixed(2)} m from a track, ${(z - rail).toFixed(2)} m high`);
      }
    }
});
test('boards tell what the line really allows', () => {
  for (const l of all) for (const q of speedBoards(l, 0, l.len)) assert.ok(q.v >= 10 && q.v <= 130, `${l.id}: ${q.v}`);
  assert.ok(whistles(N.lines.C_DF, 0, N.lines.C_DF.len).length > 0);
  assert.equal(lettersOf('45').length, 2);
  assert.equal(lettersOf('सी/फा').length, 3);
});

const ctx = { index, tunnels };
test('the last speed board passed never allows more than the line does', () => {
  let stood = 0;
  for (const l of all.filter((x) => !x.loop)) {
    const boards = placedSpeeds(ctx, l, 0, l.len);
    stood += boards.length;
    for (let i = 0; i < boards.length; i++) {
      const from = boards[i].q.s;
      const to = boards[i + 1]?.q.s ?? l.len;
      assert.ok(to > from, `${l.id}: boards out of order at ${from}`);
      for (let s = from + 1; s < to; s += 20) assert.ok(boards[i].v <= l.limit(s) + 5, `${l.id} at ${s | 0} m: board ${boards[i].v}, limit ${l.limit(s) | 0}`);
    }
  }
  assert.ok(stood > 350, `${stood} boards`);
});
test('a board is drawn once, whatever stretch it was moved to, and never inside another post', () => {
  for (const l of all.filter((x) => !x.loop)) {
    const parts = Array.from({ length: Math.ceil(l.len / 400) }, (_, k) => placedSpeeds(ctx, l, k * 400, Math.min(l.len, k * 400 + 400))).flat();
    assert.deepEqual(parts.map((x) => x.q.s), placedSpeeds(ctx, l, 0, l.len).map((x) => x.q.s)); // prettier-ignore
    const posts = [...parts.map((x) => x.q.s), ...placedWhistles(ctx, l, 0, l.len).map((q) => q.s), ...l.sig.map((g) => g.s)].sort((a, b) => a - b);
    const own = new Set([...parts.map((x) => x.q.s), ...placedWhistles(ctx, l, 0, l.len).map((q) => q.s)]);
    posts.forEach((s, i) => i && (own.has(s) || own.has(posts[i - 1])) && assert.ok(s - posts[i - 1] > 1, `${l.id}: two posts at ${s | 0} m`));
  }
});
test('every whistle board that belongs there finds a place', () => {
  for (const l of all.filter((x) => !x.loop)) assert.ok(placedWhistles(ctx, l, 0, l.len).length >= whistles(l, 0, l.len).length - 1, `${l.id}: more than two share one`);
});
test('plates and points follow the slope of the sleepers in a curve', () => {
  const l = N.lines.C_DF;
  const steep = jointsOf(l, 0, l.len).filter((s) => Math.abs(l.roll(s)) > 0.03);
  assert.ok(steep.length > 20);
  for (const s of steep.slice(0, 200)) {
    const m = new Mesher();
    lineside(
      { m, inside: m, plates: { write: () => {} }, index, tunnels },
      { ...l, at: l.at.bind(l), roll: l.roll.bind(l), flag: () => 1, loop: true, sig: [] },
      0,
      s - 0.01,
      s + 0.01,
      [],
    );
    const p = l.at(s, {});
    for (let i = 0; i < m.p.length; i += 3) {
      const o = (m.p[i] - p.x) * p.ty + (m.p[i + 2] + p.y) * p.tx;
      const h = m.p[i + 1] - p.z - o * l.roll(s);
      assert.ok(h < 0.006 && h > -0.14, `${s | 0} m: ${h.toFixed(3)} m from the head of the rail`);
    }
  }
});
test('no motor of points stands on another track, and plain joins have none', () => {
  let motors = 0;
  for (const j of turnouts)
    for (const [line, s, side] of [
      [j.A, j.sA + 1.6, 1],
      [j.B, j.sB + j.bl - 1.6, -1],
    ]) {
      const o = motorSide(index, line, s, side);
      if (o === null) continue;
      motors++;
      const p = line.at(s, {});
      assert.ok(index.clearance(p.x + p.ty * o, p.y - p.tx * o, p.z - 4, p.z + 4) >= 1.65, j.key);
    }
  assert.ok(motors > turnouts.length * 1.5, `${motors} motors`);
});
