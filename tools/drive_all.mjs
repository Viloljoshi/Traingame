// Drives the player's train on autopilot over real services from end to end, with the other railways running beside it, and reports errors, collisions and long unexplained stops.
// usage: node tools/drive_all.mjs CR|WR part parts [filter]
import { net as makeNet, trips } from '../tests/helpers.js';
import { Neighbours } from '../src/sim/neighbours.js';
import { Sim } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';

const [sys = 'CR', part = 0, parts = 1, only = ''] = process.argv.slice(2);
const net = makeNet();
const seen = new Map();
for (const t of trips) {
  if (t.sys !== sys || t.k !== 'L' || (only && t.n !== only)) continue;
  const key = JSON.stringify([t.l, t.to, t.s[0][0], t.f]);
  if (!seen.has(key)) seen.set(key, []);
  seen.get(key).push(t);
}
const list = [...seen.values()].map((v) => v[v.length >> 1]).filter((_, i) => i % +parts === +part);
const dt = 0.1;
for (const trip of list) {
  const day = [0, 1, 2, 3, 4, 5, 6].find((d) => (trip.d >> d) & 1);
  const start = trip.s[0][1];
  let where = '';
  try {
    const o = { sys, day, t0: start - 6, chaos: 1, skip: trip.n, seed: 5 };
    const neighbours = sys === 'CR' ? null : new Neighbours(net, trips, o); // Central shares no rails with the others: they could not change anything
    const sim = new Sim(net, trips, { ...o, joined: !!neighbours });
    for (let i = 0; i < 600; i++) {
      sim.step(0.5);
      neighbours?.step(0.5, false);
    }
    const p = new Player(sim, trip, { rake: trip.r, cars: trip.c, auto: true, startStop: 0, aws: false });
    neighbours?.makeRoom(p.t);
    let still = 0;
    let worst = 0;
    let t = 0;
    for (; t < 4 * 3600 && !p.finished && !p.crashed; t += dt) {
      sim.step(dt);
      neighbours?.step(dt, false);
      p.update(dt, {});
      where = `${p.next?.c} p=${p.t.p.toFixed(0)}`;
      if (!Number.isFinite(p.t.p + p.t.v)) throw new Error('position is not a number');
      still = p.t.v < 0.05 && p.t.state !== 'dwell' ? still + dt : 0;
      if (still > worst) worst = still;
      if (still > 1500) break;
      if (Math.round(t / dt) % 50 === 0) p.events.length = 0;
    }
    const r = p.report();
    const bad = p.crashed || !p.finished || worst > 600 || r.spad || r.missed;
    console.log(
      `${bad ? 'BAD' : 'ok '} ${trip.n} ${trip.s[0][0]}>${trip.to} ${trip.f ? 'F' : 'S'} late ${(p.t.delay / 60).toFixed(1)} held ${worst.toFixed(0)}s spad ${r.spad} missed ${r.missed} ${p.crashed ? `CRASH ${p.crashed.what}` : ''} ${bad ? where : ''}`,
    );
  } catch (e) {
    console.log(`ERR ${trip.n} ${trip.s[0][0]}>${trip.to} at ${where}: ${e.stack.split('\n').slice(0, 4).join(' | ')}`);
  }
}
console.log(`DONE ${sys} ${part}/${parts}: ${list.length} of ${seen.size} patterns`);
