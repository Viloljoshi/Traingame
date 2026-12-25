// Which tracks share a tunnel, and how wide it has to be at every step, so that its walls keep clear of every train in it.
import { alongside } from './alongside.js';

const SHARE = 14; // tracks closer than this go through one bore
export const WALL = 3.05; // from the outermost track centre to the wall
const STEP = 5;
export const FADE = 18; // metres into a tunnel over which daylight falls to a third

function runs(l) {
  const out = [];
  let from = null;
  for (let s = 0; s <= l.len; s += 10) {
    const inside = l.flag(s) === 2;
    if (inside && from === null) from = s;
    if (!inside && from !== null) {
      out.push({ line: l, s0: from, s1: s });
      from = null;
    }
  }
  return out;
}
/** @returns {{id: string, line: object, s0: number, s1: number, tracks: object[], within: Map<object, [number, number]>, rows: object[]}[]} rows carry the wall offsets a (left) and b (right), `within` the metres of each track inside */
export function bores(lines) {
  const all = lines.filter((l) => !l.loop).flatMap(runs);
  const taken = new Set();
  const out = [];
  for (const run of all) {
    if (taken.has(run)) continue;
    let { s0, s1 } = run;
    const tracks = [run.line];
    taken.add(run);
    const mid = run.line.at((s0 + s1) / 2, {});
    for (const o of all) {
      if (taken.has(o) || o.line.sys !== run.line.sys || o.line === run.line) continue;
      const q = o.line.project(mid.x, mid.y);
      if (q.d > SHARE || q.s < o.s0 - 90 || q.s > o.s1 + 90) continue;
      taken.add(o);
      tracks.push(o.line);
      const ends = [o.s0, o.s1].map((s) => o.line.at(s, {})).map((p) => run.line.project(p.x, p.y).s);
      s0 = Math.min(s0, ...ends);
      s1 = Math.max(s1, ...ends);
    }
    out.push({ id: `${run.line.id}@${Math.round(s0)}`, line: run.line, s0, s1, tracks, within: within(run.line, s0, s1, tracks), rows: rows(run.line, s0, s1, tracks) });
  }
  return out;
}
/** where each track of a bore goes in and comes out, in metres along that track: asked for every sleeper, so worked out once */
function within(l, s0, s1, tracks) {
  const mouths = [s0, s1].map((s) => l.at(s, {}));
  const ends = (o) => (o === l ? [s0, s1] : mouths.map((p) => o.project(p.x, p.y).s).sort((a, b) => a - b));
  return new Map(tracks.map((o) => [o, ends(o)]));
}
function rows(l, s0, s1, tracks) {
  const n = Math.max(2, Math.round((s1 - s0) / STEP));
  const R = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    const p = l.at(s, {});
    const al = alongside(tracks, l, s, SHARE + 6);
    const zs = al.map((q) => q.z);
    R.push({ d: s - s0, x: p.x, y: p.y, z: Math.min(...zs), tx: p.tx, ty: p.ty, a: al[0].off - WALL, b: al.at(-1).off + WALL });
  }
  // the widest place within 15 m either way, then eased, so the wall is always a gentle line and never nearer than WALL
  const wide = R.map((_, i) => R.slice(Math.max(0, i - 3), i + 4)).map((w) => ({ a: Math.min(...w.map((q) => q.a)), b: Math.max(...w.map((q) => q.b)) }));
  return R.map((q, i) => {
    const w = wide.slice(Math.max(0, i - 3), i + 4);
    const mean = (k) => w.reduce((t, v) => t + v[k], 0) / w.length;
    return { ...q, a: Math.min(q.a, mean('a')), b: Math.max(q.b, mean('b')) };
  });
}
/** the row of a bore nearest to a place, with how far the place lies along (u) and to the right (o) of it */
export function nearestRow(b, x, y) {
  const r = b.rows.reduce((p, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(p.x - x, p.y - y) ? q : p));
  return { r, u: (x - r.x) * r.tx + (y - r.y) * r.ty, o: (x - r.x) * r.ty - (y - r.y) * r.tx };
}
/** metres from a place inside a tunnel to its nearest mouth; 0 anywhere outside */
export function depthIn(list, x, y, z) {
  for (const b of list) {
    const { r, u, o } = nearestRow(b, x, y);
    if (Math.abs(u) > STEP || o < r.a || o > r.b || z < r.z - 1 || z > r.z + 8) continue;
    return Math.max(0, Math.min(r.d + u, b.rows.at(-1).d - r.d - u));
  }
  return 0;
}
/** how much of the light outside is left so many metres into a tunnel */
export const daylight = (d) => Math.exp(-d / FADE);
/** is a place on a line inside (or within `more` metres of) one of the bores */
export function insideBore(list, line, s, more = 0) {
  for (const b of list) {
    const way = b.within.get(line);
    if (way && s > way[0] - more && s < way[1] + more) return true;
  }
  return false;
}
