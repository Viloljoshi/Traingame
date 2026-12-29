// Can an empty rake get from a siding to a platform, or back, on the rails of the map? Asked of the same paths the trains run on.
import { Path } from '../../src/sim/network.js';
import { haltAt } from '../../src/sim/traffic.js';
import { twinLine } from '../../src/sim/yardRoads.js';
import { TrackIndex } from '../../src/world/trackIndex.js';
import { standing } from '../../src/world/yards/layout.js';

const JUMP = 12; // metres the two ends of a crossing may lie apart along the track
const WIDE = 24; // and beside it
const LEAST_TURN = 9; // metres along for each metre beside: the points of yards are laid at 1 in 8.5
const STEP = 1.2; // and in height
const FARTHEST = 7000; // metres an empty rake is sent; farther ones are named by hand
const CLEAR = 4.3; // metres from the middle of the track to a rake parked beside it
const COACH = 21.4; // metres, the longest
const PASSING = 3.9; // metres between a rake that stands on a siding and the middle of the next running line
const LAST_POINTS = 40; // metres behind the points of a siding in which others may stand close

const middle = (net, line, code) => line.project(net.stations[code].x, net.stations[code].y).s;

/** the crossings of a path are where the rails really are */
function sound(path) {
  return path.pc.every((c, i) => {
    if (c.s1 < c.s0 + c.bl + 5) return false;
    if (!i) return true;
    const before = path.pc[i - 1];
    if (before.line.yard && before.s1 > before.line.len) return false;
    const [a, b] = [before.line.at(before.s1, {}), c.line.at(c.s0, {})];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const [along, aside] = [Math.abs(dx * a.tx + dy * a.ty), Math.abs(dy * a.tx - dx * a.ty)];
    return along < JUMP && aside < WIDE && c.bl > aside * LEAST_TURN + 1 && Math.abs(a.z - b.z) < STEP && a.tx * b.tx + a.ty * b.ty > 0.9;
  });
}
/** every set of points is behind a signal, and the train halts at the platform it was sent to */
function guarded(path, code, platform) {
  return path.jn.every((q) => q.sig) && path.piece(path.pOf(code)).line.id === platform;
}
/** does a rake fit on the siding, behind the points, and leave room for the trains that pass? @param {import('../../src/sim/network.js').Network} net @returns {(path: Path, code: string, cars: number) => boolean} */
export function clearOf(net) {
  const index = new TrackIndex(Object.values(net.lines));
  return (path, code, cars) => {
    const rake = cars * COACH;
    const head = haltAt(path, code, rake, path.pc.at(-1).line.bay > 0);
    if (path.pc.at(-1).line.yard && head - rake < path.jn.at(-1).end) return false; // its tail would stay on the points
    for (let d = 0; d <= rake; d += COACH / 2) {
      const o = path.at(head - d, {});
      if (index.clearance(o.x, o.y, o.z - 3, o.z + 5) < PASSING) return false;
    }
    return true;
  };
}
/** the coaches that stand on the other sidings, looked up by square */
export function parkedOn(sidings) {
  const cells = new Map();
  const key = (x, y) => `${Math.round(x / 30)} ${Math.round(y / 30)}`;
  for (const t of sidings)
    for (const c of standing(t, COACH))
      for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const p = {
          id: t.id,
          x: c.x + c.dx * COACH * k,
          y: c.y + c.dy * COACH * k,
        };
        const at = key(p.x, p.y);
        cells.set(at, [...(cells.get(at) || []), p]);
      }
  /** is the way over the points free of parked rakes? */
  return (path, ids) => {
    for (const { p, end } of path.jn)
      for (let d = p - LAST_POINTS; d < end; d += 5) {
        const o = path.at(d, {});
        for (const i of [-1, 0, 1])
          for (const j of [-1, 0, 1])
            for (const q of cells.get(key(o.x + i * 30, o.y + j * 30)) || []) if (!ids.has(q.id) && Math.hypot(q.x - o.x, q.y - o.y) < CLEAR) return false;
      }
    return true;
  };
}

/**
 * A way between a siding and a station.
 * @param {object} net @param {object} road a siding of net.json @param {string} code the station @param {string[]} lines main line and platform track at the station, the same if the platform is on the main line
 * @param {boolean} into from the siding to the station, or the other way @param {number} cars of the rake @param {{free: Function, clear: Function}} room see parkedOn() and clearOf() @param {number} [most] metres
 * @returns {?{legs: Array, metres: number}} null when there is none
 */
export function way(net, road, code, [main, platform], into, cars, { free, clear }, most = FARTHEST) {
  const line = net.lines[main];
  const at = line.st[code];
  if (at === undefined || line.sys !== road.sys) return null;
  const metres = (into ? 1 : -1) * (at - middle(net, line, road.code));
  if (metres < 150 || metres > most) return null;
  const siding = twinLine(road, line.dir);
  if (into && !net.lines[siding].out) return null;
  const bay = platform !== main;
  const legs = into
    ? [[siding, road.code], [main, road.code, 1], ...(bay ? [[platform, code]] : [])]
    : [...(bay ? [[platform, code], [main, code, 1]] : [[main, code]]), [siding, road.code]]; // prettier-ignore
  const path = new Path(net, legs, [legs[0][1]], into ? code : road.code, legs[0][1]);
  if (!sound(path) || !guarded(path, code, platform) || !clear(path, road.code, cars) || !free(path, new Set([road.id]))) return null;
  return { legs, metres };
}
