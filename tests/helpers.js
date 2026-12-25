import fs from 'node:fs';
import { Network } from '../src/sim/network.js';
const J = (f) => JSON.parse(fs.readFileSync(new URL('../public/data/' + f, import.meta.url)));
export const net = () => new Network(J('net.json'));
export const trips = J('trips.json');
/** run and look for collisions (overlapping trains on one line) */
export function run(sim, secs, dt = 0.5) {
  let worst = null,
    coll = 0;
  const seen = new Set();
  for (let i = 0; i < secs / dt; i++) {
    sim.step(dt);
    if (i % 20 === 0)
      for (const l of sim.lines) {
        const T = [...l.tr].sort((a, b) => a.a - b.a);
        for (let k = 1; k < T.length; k++)
          if (T[k].t !== T[k - 1].t && T[k].a < T[k - 1].b - 1) {
            const key = T[k].t.id + '/' + T[k - 1].t.id;
            if (!seen.has(key)) {
              seen.add(key);
              coll++;
              worst = worst || `${l.id} s=${T[k].a.toFixed(0)} ${key} v=${T[k].t.v.toFixed(1)},${T[k - 1].t.v.toFixed(1)} t=${sim.t}`;
            }
          }
      }
  }
  return { coll, worst, seen };
}

const CELL = 12;
/** pairs of trains whose bodies touch: centre lines less than 2.6 m apart, side by side or end to end */
export function contacts(sim) {
  const grid = new Map();
  const hits = new Set();
  for (const t of sim.trains)
    for (let d = 3; d < t.len && t.p - d >= 0; d += CELL) {
      const q = t.path.at(t.p - d, {});
      const [cx, cy] = [Math.floor(q.x / CELL), Math.floor(q.y / CELL)];
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const o of grid.get(`${cx + i},${cy + j}`) || []) {
            if (o.t === t || Math.abs(o.z - q.z) > 4 || Math.hypot(o.x - q.x, o.y - q.y) > 7) continue;
            if (Math.abs((o.x - q.x) * q.ty - (o.y - q.y) * q.tx) < 2.6) hits.add([t.id, o.t.id].sort().join('/'));
          }
      const key = `${cx},${cy}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push({ t, x: q.x, y: q.y, z: q.z });
    }
  return hits;
}
