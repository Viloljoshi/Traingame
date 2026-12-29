// Makes running tracks out of the sidings that empty rakes start from and go back to. Reads public/data/yards.json, adds `roads` and `yards` to public/data/net.json.
// Usage: node tools/yard_roads.mjs   (after yards.mjs; then assign_platforms.mjs)
import fs from 'node:fs';
import { ROOT } from './lib.mjs';
import { sidings, placeOn } from '../src/world/yards/layout.js';
import { Network } from '../src/sim/network.js';
import { ROADS } from './empties/roads.mjs';

const FILE = `${ROOT}/public/data/net.json`;
const STEP = 20;
const SHORTEST = 355; // metres: twelve coaches, the points and the signal
const raw = JSON.parse(fs.readFileSync(FILE));
const net = new Network(raw);
const list = sidings(JSON.parse(fs.readFileSync(`${ROOT}/public/data/yards.json`)));

/** the points of the map are whole decimetres: evened out, or a train would shake from side to side */
const even = (P, i, k) => (i && i < P.length - 1 ? (P[i - 1][k] + 2 * P[i][k] + P[i + 1][k]) / 4 : P[i][k]);
/** the running line of a railway that passes a siding closest: it tells which way is down */
function beside(sys, { x, y }) {
  const far = (l) => ((q) => Math.hypot(q.x - x, q.y - y))(l.at(l.project(x, y).s, {}));
  return Object.values(net.lines).filter((l) => l.sys === sys && !l.loop && l.dir > 0).sort((a, b) => far(a) - far(b))[0]; // prettier-ignore
}
function road(code, [no, id, out, bay]) {
  const { sys } = ROADS[code];
  const t = list.filter((q) => q.id === id).sort((a, b) => b.len - a.len)[0]; // the map may give one number to several pieces
  if (!(t?.len >= SHORTEST)) throw new Error(`no siding ${id} in yards.json that holds a train`);
  const down = beside(sys, t.P[t.P.length >> 1]);
  const s = (p) => down.project(p.x, p.y).s;
  const back = s(t.P[0]) > s(t.P.at(-1));
  const n = Math.floor(t.len / STEP) + 1;
  const off = bay > 0 === back ? 0 : t.len - (n - 1) * STEP; // what is left over goes to the buffer end
  const P = Array.from({ length: n }, (_, i) => placeOn(t, off + i * STEP));
  if (back) P.reverse();
  return { sys, code, no, id, out, bay, n, pts: P.flatMap((_, i) => ['x', 'y', 'z'].map((k) => Math.round(even(P, i, k) * 100))) };
}
const roads = Object.entries(ROADS).flatMap(([code, y]) => y.tracks.map((t) => road(code, t)));
const yards = Object.entries(ROADS).map(([code, y]) => {
  const { pts, n } = roads.find((r) => r.code === code);
  const m = (n >> 1) * 3;
  return { code, name: y.name, mr: y.mr, x: pts[m] / 100, y: pts[m + 1] / 100 };
});
fs.writeFileSync(FILE, JSON.stringify({ ...raw, roads, yards }));
process.stdout.write(roads.map((r) => `${r.code}${r.no}: ${(r.n - 1) * STEP} m`).join('\n') + '\n');
