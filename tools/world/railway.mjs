// The railway as the game runs it, for the tools that lay the scenery round it.
import fs from 'node:fs';
import { ROOT } from '../lib.mjs';
import { Network } from '../../src/sim/network.js';
import { survey } from '../../src/sim/survey.js';
import { TrackIndex } from '../../src/world/trackIndex.js';
import { platformShape, EDGE } from '../../src/world/platformShape.js';

const J = (f) => JSON.parse(fs.readFileSync(`${ROOT}/public/data/${f}`));

/** cross-sections of every platform: {code, two, rows} as platformShape makes them, `rows` 5 m apart, `w` metres wide from (x, y) towards (rx, ry) */
export function platformsOf(net) {
  const linesOf = (id) => Object.values(net.lines).filter((l) => l.id[0] === id[0] && !(l.loop && l.dir < 0));
  return net.plats
    .filter((p) => p[1] || p[2])
    .map((def) => ({ code: def[0], shape: platformShape(net, linesOf(def[1] || def[2]), def) }))
    .filter((p) => p.shape)
    .map(({ code, shape }) => ({ code, two: shape.two, rows: shape.rows }));
}
/**
 * @param {{roads?: boolean}} [o] roads: false leaves out the sidings that trains run into, for the tool that lays the sidings
 * @returns {{net: Network, data: object, lines: object[], index: TrackIndex, platforms: object[]}}
 */
export function railway({ roads = true } = {}) {
  const all = J('net.json');
  const data = roads ? all : { ...all, roads: [], yards: [] };
  const net = new Network(data);
  const trips = J('trips.json').filter((t) => roads || t.k !== 'E');
  for (const sys of ['CR', 'WR', 'HB']) survey(net, trips, sys);
  const lines = Object.values(net.lines).filter((l) => !(l.loop && l.dir < 0));
  return { net, data, lines, index: new TrackIndex(lines, [...net.jns.values()]), platforms: platformsOf(net) };
}
/** the curve of a set of points, from one line to the other: [[x, y]] */
export function blend({ A, sA, B, sB, bl }) {
  return Array.from({ length: Math.ceil(bl / 6) + 1 }, (_, i) => {
    const d = Math.min(bl, i * 6);
    const [a, b, u] = [A.at(sA + d, {}), B.at(sB + d, {}), d / bl];
    const w = u * u * (3 - 2 * u);
    return [a.x + (b.x - a.x) * w, a.y + (b.y - a.y) * w];
  });
}
/** quick answer to "how far is this place from the nearest platform": negative inside, up to 30 */
export function platformDistance(platforms) {
  const cells = new Map();
  for (const p of platforms)
    for (const r of p.rows) {
      const k = `${Math.floor(r.x / 40)}_${Math.floor(r.y / 40)}`;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(r);
    }
  return (x, y) => {
    let best = 30;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const r of cells.get(`${Math.floor(x / 40) + i}_${Math.floor(y / 40) + j}`) || []) {
          const [dx, dy] = [x - r.x, y - r.y];
          const across = dx * r.rx + dy * r.ry;
          const past = Math.abs(dx * r.tx + dy * r.ty) - 2.6;
          const side = Math.max(-across, across - r.w);
          best = Math.min(best, past > 0 ? Math.hypot(past, Math.max(0, side)) : side);
        }
    return best;
  };
}
export { EDGE };
