// Main roads as long chains, with flyovers lifted over what they cross, junctions with signals, and which of them the metro stands on.
import { over } from '../profile.mjs';

export const WIDTH = {
  motorway: 15,
  trunk: 14,
  primary: 12,
  secondary: 10,
  tertiary: 8,
  motorway_link: 7.5,
  trunk_link: 7.5,
  primary_link: 7,
  secondary_link: 7,
  unclassified: 6,
  residential: 6,
};
const RANK = { motorway: 5, trunk: 5, primary: 4, secondary: 3, tertiary: 2, motorway_link: 1, trunk_link: 1, primary_link: 1, secondary_link: 1 };
const HOP = 12; // metres between the points of a road
const FLY = 6.6; // metres a flyover rises for every layer
const OVER_WATER = 1.6;
const SLOPE = 0.06;
const OVER_METRO = 7.4; // rail to the surface of a road that crosses a ramp: train, wires and bridge
const UNDER_METRO = 6.8; // rail to road surface: girder and a lorry with some air
const NEAR = 45; // metres within which crossings are one junction
const key = (p) => `${Math.round(p[0] * 5)},${Math.round(p[1] * 5)}`;
const head = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** a road of the map as `{line, w, one, layer, rank, lanes}`; roads against the direction of travel are turned round */
export function readRoad(tags, line) {
  const kind = tags.highway;
  const back = tags.oneway === '-1';
  const lanes = parseInt(tags.lanes, 10) || 0;
  const one = back || tags.oneway === 'yes' || kind === 'motorway' || /_link$/.test(kind) || tags.junction === 'roundabout';
  const full = lanes ? Math.max(5.5, lanes * 3.4) : WIDTH[kind] * (one && RANK[kind] > 1 ? 0.82 : 1);
  return {
    line: back ? line.toReversed() : line,
    w: Math.min(17, full),
    one,
    layer: tags.bridge && tags.bridge !== 'no' ? Math.max(1, parseInt(tags.layer, 10) || 1) : 0,
    rank: RANK[kind] || 0,
    kind,
  };
}
/** joins roads end to end, going on as straight as possible. @returns {{P: number[][], w: number[], up: number[], one: boolean, rank: number}[]} */
export function chains(roads) {
  const starts = new Map();
  const put = (p, r, end) => {
    const k = key(p);
    if (!starts.has(k)) starts.set(k, []);
    starts.get(k).push({ r, end });
  };
  for (const r of roads) {
    put(r.line[0], r, 0);
    put(r.line.at(-1), r, 1);
  }
  const used = new Set();
  const grow = (from) => {
    const parts = [];
    let [r, line] = [from, from.line];
    while (r) {
      used.add(r);
      parts.push({ r, line });
      const way = head(line.at(-2), line.at(-1));
      const next = (starts.get(key(line.at(-1))) || [])
        .filter((c) => !used.has(c.r) && c.r.one === r.one && Math.abs(c.r.rank - r.rank) < 2 && !(r.one && c.end))
        .map((c) => ({ r: c.r, line: c.end ? c.r.line.toReversed() : c.r.line }))
        .map((c) => ({ ...c, bend: turn(way, head(c.line[0], c.line[1])) }))
        .sort((a, b) => a.bend - b.bend)[0];
      [r, line] = next && next.bend < 0.7 ? [next.r, next.line] : [null, null];
    }
    return parts;
  };
  // begin where no straight road leads in, so that chains are as long as they can be
  const lead = (r) => (starts.get(key(r.line[0])) || []).some((c) => c.r !== r && c.r.one === r.one && c.r.rank === r.rank && (c.end || !r.one));
  return [...roads]
    .sort((a, b) => lead(a) - lead(b) || b.rank - a.rank)
    .flatMap((r) => (used.has(r) ? [] : [grow(r)]))
    .map(sampled);
}
function sampled(parts) {
  const [P, w, up] = [[], [], []];
  for (const { r, line } of parts)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / HOP));
      for (let k = P.length ? 1 : 0; k <= n; k++) {
        P.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
        w.push(r.w);
        up.push(r.layer);
      }
    }
  return { P, w, up, one: parts[0].r.one, rank: Math.max(...parts.map((q) => q.r.rank)) };
}
/**
 * sets `z`, metres above the sea: on the ground, over water, or up on a flyover with ramps, always clear of the metro above.
 * hall: how high a road may lie under a station, Infinity elsewhere; it slopes down to that in time.
 * trench: rail of the metro where it comes out of the ground under a road, else null; the road then crosses on a bridge
 */
export function lift(list, { ground, wet, metro, hall = () => Infinity, trench = () => null }) {
  const most = (c) => c.P.slice(1).map((p, i) => Math.max(0.05, Math.hypot(p[0] - c.P[i][0], p[1] - c.P[i][1]) * SLOPE));
  for (const c of list) {
    c.over = c.P.map((p, i) => trench(...p, c.w[i]));
    c.want = c.up.map((l, i) => {
      const high = !l ? 0 : wet(...c.P[i]) ? OVER_WATER : l * FLY;
      return c.over[i] === null ? high : Math.max(high, c.over[i] + OVER_METRO - ground(...c.P[i]));
    });
    c.most = most(c);
  }
  for (let round = 0; round < 3; round++) {
    const high = new Map();
    for (const c of list) {
      c.h = over(c.want, c.most);
      c.P.forEach((p, i) => c.h[i] > 0.6 && high.set(key(p), Math.max(high.get(key(p)) || 0, c.h[i])));
    }
    // a slip road starts at the height of the flyover it leaves
    for (const c of list) for (const i of [0, c.P.length - 1]) c.want[i] = Math.max(c.want[i], high.get(key(c.P[i])) || 0);
  }
  lower(list, { ground, metro, hall });
  for (const c of list) c.z = c.P.map((p, i) => ground(...p) + c.h[i]);
}
/** brings roads down where the metro passes over them, with slopes before and after */
function lower(list, { ground, metro, hall }) {
  for (const c of list) {
    // a road that is still coming down from its bridge over a ramp has no metro above it, only beside it
    c.free = c.P.map((p, i) => [i - 1, i, i + 1].some((k) => (c.over[k] ?? null) !== null));
    c.cap = c.P.map((p, i) => (c.free[i] ? Infinity : Math.max(0, Math.min(metro(...p) - UNDER_METRO, hall(...p, c.w[i])) - ground(...p))));
  }
  for (let round = 0; round < 3; round++) {
    const least = new Map();
    for (const c of list) {
      const n = c.P.length;
      for (let i = 1; i < n; i++) if (!c.free[i]) c.cap[i] = Math.min(c.cap[i], c.cap[i - 1] + c.most[i - 1]);
      for (let i = n - 2; i >= 0; i--) if (!c.free[i]) c.cap[i] = Math.min(c.cap[i], c.cap[i + 1] + c.most[i]);
      c.P.forEach((p, i) => least.set(key(p), Math.min(least.get(key(p)) ?? Infinity, c.cap[i])));
    }
    // roads that join come down together
    for (const c of list) c.P.forEach((p, i) => !c.free[i] && (c.cap[i] = Math.min(c.cap[i], least.get(key(p)))));
  }
  for (const c of list) c.h = c.h.map((h, i) => Math.max(0, Math.min(h, c.cap[i])));
}
/** Where chains meet on the ground: `c.lights = [[index of the point, number of the junction, phase]]`. */
export function junctions(list) {
  const at = new Map();
  list.forEach((c) =>
    c.P.forEach((p, i) => {
      if (c.h[i] > 1 || (c.rank < 2 && !c.joints?.has(p))) return; // slip roads only where meet() joined them
      const k = key(p);
      if (!at.has(k)) at.set(k, []);
      at.get(k).push({ c, i, p });
    }),
  );
  const spots = [...at.values()].filter((q) => new Set(q.map((o) => o.c)).size > 1);
  const nodes = [];
  for (const q of spots) {
    const [x, y] = q[0].p;
    let n = nodes.find((o) => Math.hypot(o.x - x, o.y - y) < NEAR);
    if (!n) nodes.push((n = { x, y, arms: [] }));
    n.arms.push(...q);
  }
  for (const c of list) c.lights = [];
  nodes.forEach((n, id) => {
    const main = n.arms.reduce((a, b) => (b.c.rank > a.c.rank ? b : a));
    const way = ({ c, i }) => head(c.P[Math.max(0, i - 1)], c.P[Math.min(c.P.length - 1, i + 1)]);
    const axis = way(main);
    for (const a of n.arms) {
      if (a.c.lights.some((l) => l[1] === id)) continue;
      const across = Math.abs(Math.sin(way(a) - axis)) > 0.6;
      a.c.lights.push([a.i, id, across ? 1 : 0]);
    }
  });
  for (const c of list) c.lights.sort((a, b) => a[0] - b[0]);
  return nodes.map((n) => [Math.round(n.x * 10), Math.round(n.y * 10)]);
}
/** the stretches of a chain for which `keep` holds. @returns {[number, number][]} first and last index */
export function runs(c, keep) {
  const res = [];
  let a = -1;
  c.P.forEach((p, i) => {
    const k = keep(...p);
    if (k && a < 0) a = i;
    if (a >= 0 && (!k || i === c.P.length - 1)) {
      const b = k ? i : i - 1;
      if (b - a > 2) res.push([a, b]);
      a = -1;
    }
  });
  return res;
}
