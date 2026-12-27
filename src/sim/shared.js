// Rails that two railways both use: the Harbour trains at Goregaon turn at a platform where Western locals end too, and cross their way out of it.
// While both railways run on one map their points have to know of each other; a railway that runs alone is left as it is.
import { fouls } from './junctions.js';
import { survey } from './survey.js';

const SAME = 1.5; // metres between two tracks that are one
const HIT = 3.3; // metres between track centres below which two trains touch
const LOOK = 40; // metres between two looks along a platform track
const CELL = 60; // metres, the squares of the map in which tracks of two railways are looked for

/** is most of a platform track also a track of the other railway? */
function sameTrack(a, b) {
  let [on, all] = [0, 0];
  for (let s = LOOK; s < a.len - LOOK; s += LOOK, all++) {
    const p = a.at(s, {});
    const q = b.project(p.x, p.y);
    if (q.d < SAME && Math.abs(b.at(q.s, {}).z - p.z) < 2) on++;
  }
  return on > all / 2;
}
/** lines that stand for the same rails as a platform track, on another railway */
function twins(line, loops) {
  const p = line.at(line.len / 2, {});
  return loops.filter((l) => l.sys !== line.sys && l.project(p.x, p.y).d < SAME && sameTrack(line, l));
}
const square = (x, y, i = 0, j = 0) => `${Math.floor(x / CELL) + i}_${Math.floor(y / CELL) + j}`;
/** by railway: the squares of the map its tracks run through */
function squares(lines) {
  const by = new Map();
  for (const l of lines) {
    if (!by.has(l.sys)) by.set(l.sys, new Set());
    for (let s = 0; s <= l.len; s += CELL / 3) {
      const p = l.at(s, {});
      by.get(l.sys).add(square(p.x, p.y));
    }
  }
  return by;
}
/** do tracks of another railway run anywhere near these points? Nearly everywhere the answer is no */
function othersNear(j, by) {
  const ends = [j.A.at(j.sA, {}), j.A.at(Math.min(j.A.len, j.sA + j.bl / 2), {}), j.B.at(Math.min(j.B.len, j.sB + j.bl), {})];
  const around = ends.flatMap((p) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => square(p.x, p.y, a, b))));
  return [...by].some(([sys, set]) => sys !== j.A.sys && around.some((k) => set.has(k)));
}
/** forgets everything the railways of a map have to do with each other */
export function partRailways(net) {
  if (!net.joined) return;
  net.joined = false;
  for (const l of Object.values(net.lines)) l.same = undefined;
  for (const j of net.jns.values()) if (j.shared) Object.assign(j, { foul: j.foul.filter((f) => !f.foreign), shared: undefined });
}
/**
 * Lays the crossings of every railway and notes at each which rails of the other railways it needs as well.
 * @param {object} net @param {object[]} trips
 */
export function joinRailways(net, trips) {
  const lines = Object.values(net.lines);
  for (const sys of new Set(lines.map((l) => l.sys))) survey(net, trips, sys);
  partRailways(net);
  net.joined = true;
  const loops = lines.filter((l) => l.loop);
  for (const l of lines) l.tr = [];
  for (const l of loops) {
    const same = twins(l, loops);
    if (same.length) l.same = same;
  }
  const by = squares(lines);
  for (const j of net.jns.values()) {
    if (!j.B.same && !othersNear(j, by)) continue;
    const whole = (j.B.same || []).map((line) => ({ line, lo: 0, hi: line.len, whole: true, blk: 0 }));
    const across = fouls(net, j, { foreign: true, touch: HIT }).filter((f) => !whole.some((w) => w.line === f.line));
    const more = [...whole, ...across].map((f) => ({ ...f, foreign: true, pend: false, done: false }));
    if (more.length) Object.assign(j, { foul: [...j.foul, ...more], shared: new Set(more.map((f) => f.line.sys)) });
  }
}
