// From stations and mapped tracks to one smooth centre line per metro line.
import { dist, nearest, resample, smooth, lengthOf } from './geo.mjs';
import { Graph } from './graph.mjs';

const BRIDGED = 90; // metres of missing slip road or carriageway gap the route may jump
const TWIN = 26; // metres within which a parallel track is the other direction of the same line

/** follow the graph from station to station */
export function followed(stations, graph, reach) {
  let line = [stations[0].at];
  for (let i = 1; i < stations.length; i++) {
    const [a, b] = [stations[i - 1], stations[i]];
    const way = b.direct ? null : graph.route(line.at(-1), b.at, reach);
    const direct = dist(a.at, b.at);
    if (!b.direct && (!way || lengthOf(way) > direct * 2.2 + 600))
      throw new Error(`no way from ${a.en} to ${b.en} (${way ? Math.round(lengthOf(way)) : 'none'} m for ${Math.round(direct)} m)`);
    if (way) line = i === 1 ? way : line.concat(way.slice(1));
    else line.push(b.at);
  }
  return line;
}
/** drop hairpins left where a route touched a station and came back */
export function untangled(line) {
  const res = [];
  for (const p of line) {
    if (res.length && dist(res.at(-1), p) < 0.5) continue;
    while (res.length > 1) {
      const [a, b] = res.slice(-2);
      const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], p[0] - b[0], p[1] - b[1]];
      if ((ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1) > -0.5) break;
      res.pop();
    }
    res.push(p);
  }
  return res;
}
const SPUR = 90; // points of 10 m within which a route that comes back to itself has only been to a stop and back
/** cut out the stretches on which an evenly spaced line runs out and back to (nearly) the same place */
export function unspurred(line, near = 22) {
  const res = [];
  for (let i = 0; i < line.length; i++) {
    res.push(line[i]);
    for (let j = Math.min(line.length - 1, i + SPUR); j > i + 4; j--)
      if (dist(line[i], line[j]) < near) {
        i = j - 1;
        break;
      }
  }
  return res;
}
const bend = (a, b, c) => {
  const turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
  return turn / (dist(a, c) / 2 || 1e-9);
};
/** ease the bends of an evenly spaced line until none is tighter than `radius` metres; the ends stay */
export function eased(line, radius, rounds = 900) {
  let a = line;
  const W = 4;
  for (let k = 0; k < rounds; k++) {
    const pull = new Float32Array(a.length);
    for (let i = 1; i + 1 < a.length; i++)
      if (bend(a[i - 1], a[i], a[i + 1]) * radius > 1) for (let q = Math.max(1, i - W); q <= Math.min(a.length - 2, i + W); q++) pull[q] = 1;
    if (!pull.some(Boolean)) break;
    a = a.map((p, i) => (pull[i] ? p.map((v, c) => v * 0.5 + (a[i - 1][c] + a[i + 1][c]) * 0.25) : p));
    if (k % 60 === 59) a = resample(a, 10);
  }
  return a;
}
/** move the line half way to its twin track where the map has both */
export function centred(line, ways) {
  const fine = resample(line, 10);
  const shift = fine.map((p, i) => {
    const [a, b] = [fine[Math.max(0, i - 2)], fine[Math.min(fine.length - 1, i + 2)]];
    const L = dist(a, b) || 1;
    const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    let best = null;
    for (const w of ways) {
      const q = nearest(w, p);
      if (q.off < 1.2 || q.off > TWIN || (best && q.off > Math.abs(best))) continue;
      const side = (q.p[0] - p[0]) * n[0] + (q.p[1] - p[1]) * n[1];
      if (Math.abs(side) > q.off * 0.95) best = side;
    }
    return best;
  });
  let last = shift.find((v) => v !== null) ?? 0;
  const full = shift.map((v) => (last = v ?? last));
  const soft = smooth(
    full.map((v) => [v]),
    12,
    2,
  );
  return fine.map((p, i) => {
    const [a, b] = [fine[Math.max(0, i - 2)], fine[Math.min(fine.length - 1, i + 2)]];
    const L = dist(a, b) || 1;
    return [p[0] + (((b[1] - a[1]) / L) * soft[i][0]) / 2, p[1] - (((b[0] - a[0]) / L) * soft[i][0]) / 2];
  });
}
/** straight on past both ends for the turnback tracks */
export function extended(line, tail) {
  const on = (a, b) => {
    const L = dist(a, b);
    return [b[0] + ((b[0] - a[0]) / L) * tail, b[1] + ((b[1] - a[1]) / L) * tail];
  };
  return [on(line[Math.min(6, line.length - 1)], line[0]), ...line, on(line[Math.max(0, line.length - 7)], line.at(-1))];
}
export const roadGraph = (roads) => {
  const COST = { motorway: 1, motorway_link: 1.4, trunk: 1, primary: 1.05, secondary: 1.2, tertiary: 1.5 };
  const g = new Graph();
  for (const r of roads) g.add(r.line, COST[r.kind] ?? 1.6);
  for (const r of roads)
    for (const end of [r.line[0], r.line.at(-1)]) {
      const from = g.node(end);
      for (const [to, d] of g.near(end, BRIDGED).slice(0, 12)) if (to !== from) g.link(from, to, d * 3 + 20);
    }
  return g;
};
