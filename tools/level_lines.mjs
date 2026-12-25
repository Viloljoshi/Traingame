// Tracks that lie side by side share one formation, but the height map gave each its own height. Brings neighbours level.
// Usage: node tools/level_lines.mjs   (after space_lines.mjs; changes public/data/net.json)
import fs from 'node:fs';
import { ROOT } from './lib.mjs';
import { elev } from './fetch_dem.mjs';
import { soften } from './profile.mjs';
import { Network } from '../src/sim/network.js';

const FILE = `${ROOT}/public/data/net.json`;
const raw = JSON.parse(fs.readFileSync(FILE));

/* Parsik hill: the height map gives the hilltop, the railway goes through. Even slope between the two valleys, tunnel wherever the hill stands well above. */
const HILL = { from: 17600, to: 20860 }; // along the 5th line
const ROOF = 11; // metres of hill over the rails from which a tunnel is dug rather than a cutting
function through(line, from, to) {
  const d = raw.lines[line.id];
  const [i0, i1] = [Math.round(from / 20), Math.round(to / 20)];
  const [z0, z1] = [d.pts[i0 * 3 + 2], d.pts[i1 * 3 + 2]];
  const fl = [...d.fl];
  for (let i = i0; i <= i1; i++) {
    const t = (i - i0) / (i1 - i0);
    const z = z0 + (z1 - z0) * t * t * (3 - 2 * t);
    d.pts[i * 3 + 2] = Math.round(z);
    const hill = Math.min(
      ...[-1, 0, 1].map((k) => {
        const p = line.at((i + k) * 20, {});
        return elev(p.x, p.y);
      }),
    );
    if (fl[i] !== '1') fl[i] = hill > z / 100 + ROOF ? '2' : '0';
  }
  d.fl = fl.join('');
}
{
  const { lines } = new Network(raw);
  const [a, b] = [lines.C_D5, lines.C_U6];
  const across = (s) => {
    const p = a.at(s, {});
    return b.project(p.x, p.y).s;
  };
  through(a, HILL.from, HILL.to);
  through(b, across(HILL.to), across(HILL.from));
}
/* the buffer stops stand on level ground: the map's height there is that of the station roof */
const { lines: flat } = new Network(raw);
for (const [id, d] of Object.entries(raw.lines)) {
  const l = flat[id];
  for (const code of ['CSMT', 'CCG', 'KHPI']) {
    if (l.st[code] === undefined) continue;
    const away = l.st[code] < l.len / 2 ? 1 : -1;
    const i0 = Math.round((l.st[code] + away * 420) / 20);
    for (let i = i0; i >= 0 && i < d.n; i -= away) d.pts[i * 3 + 2] = d.pts[i0 * 3 + 2];
  }
}
const NEXT = 9; // metres: closer than this and two tracks share the ballast
const ROUNDS = 12;

let worst = 0;
for (let round = 0; round < ROUNDS; round++) {
  const lines = Object.values(new Network(raw).lines).filter((l) => !l.loop);
  const moves = new Map();
  worst = 0;
  for (const l of lines) {
    const D = [];
    for (let i = 0; i < l.n; i++) {
      const p = l.at(i * 20, {});
      let [sum, n] = [0, 0];
      for (const m of lines) {
        if (m === l || m.sys !== l.sys) continue;
        const q = m.project(p.x, p.y);
        if (q.d > NEXT || m.flag(q.s) !== l.flag(i * 20)) continue;
        const dz = m.at(q.s, {}).z - p.z;
        if (Math.abs(dz) > 4) continue; // one passes over the other
        sum += dz;
        n++;
        worst = Math.max(worst, Math.abs(dz));
      }
      D.push(n ? sum / (n + 1) : 0);
    }
    moves.set(l.id, soften(D));
  }
  for (const [id, D] of moves) D.forEach((d, i) => (raw.lines[id].pts[i * 3 + 2] += Math.round(d * 100)));
}
fs.writeFileSync(FILE, JSON.stringify(raw));
console.log('largest step left between neighbours', worst.toFixed(2), 'm');
