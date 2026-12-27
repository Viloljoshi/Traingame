// The platforms of the other railways at a shared station are drawn from the map alone. Here their edges learn which tracks run beside them, so that trains can stop there and people wait for them.
import { EDGE, STEP, rowAt } from '../platformShape.js';

const REACH = 4.4; // metres from the edge to the middle of a track up to which the platform is made wider to meet the trains
const SLACK = 0.9; // metres a track may be nearer to the edge, or further from it, than usual
const LEVEL = [0.3, 1.8]; // height of a platform over the rails beside it, metres
const EVERY = 4; // rows between two looks
const MOST = 0.6; // share of the platform a track has to run along

const middle = (rows) => (rows[0].d + rows.at(-1).d) / 2;
/** metres from the edge of a platform to a line there, or null where the line is not beside it */
function gap(line, r, far, slack = SLACK) {
  const [x, y] = far ? [r.x + r.rx * r.w, r.y + r.ry * r.w] : [r.x, r.y];
  const q = line.project(x, y);
  if (q.d > EDGE + slack || q.s < 1 || q.s > line.len - 1) return null;
  const p = line.at(q.s, {});
  const off = ((p.x - x) * r.rx + (p.y - y) * r.ry) * (far ? 1 : -1);
  const up = r.z - p.z;
  return Math.abs(off - EDGE) < slack && up > LEVEL[0] && up < LEVEL[1] ? { off, s: q.s, p } : null;
}
/** one way trains run along an edge: where they stop, and on which side of them the platform lies */
function road(line, rows, far) {
  const at = middle(rows);
  const r = rowAt(rows, at);
  const g = gap(line, r, far);
  if (!g || (g.p.tx * r.tx + g.p.ty * r.ty) * line.dir <= 0) return null; // measured the other way round
  const side = (r.x + (r.rx * r.w) / 2 - g.p.x) * g.p.ty - (r.y + (r.ry * r.w) / 2 - g.p.y) * g.p.tx;
  return { line, s0: g.s - at * line.dir, sgn: Math.sign(side) || 1 };
}
/** the track along one edge: the nearest that keeps beside it */
function trackAlong(rows, far, lines) {
  const looks = rows.filter((_, i) => i % EVERY === 0);
  const wide = (l) => looks.map((r) => gap(l, r, far, REACH - EDGE)).filter(Boolean);
  const mean = (list) => list.reduce((a, g) => a + g.off, 0) / list.length;
  return lines
    .map((line) => ({ line, gaps: wide(line) }))
    .filter(({ gaps }) => gaps.length >= looks.length * MOST)
    .sort((a, b) => mean(a.gaps) - mean(b.gaps))[0]?.line;
}
/**
 * The map draws many platforms a little short of the track. Makes the rows of such a platform wider until trains stand at its edge.
 * @param {object[]} rows cross-sections of the platform @param {boolean[]} edges which sides have a track @param {object[]} lines
 * @returns {{rows: object[], moved: ((d: number) => number) | null}} moved: metres the edge offsets are measured from went outwards at distance d
 */
export function reachTracks(rows, edges, lines) {
  const [near, far] = [false, true].map((side) => (edges[side ? 1 : 0] ? trackAlong(rows, side, lines) : undefined));
  if (!near && !far) return { rows, moved: null };
  const add = (line, r, side) => Math.max(0, (line && gap(line, r, side, REACH - EDGE)?.off - EDGE) || 0);
  const by = rows.map((r) => add(near, r, false));
  const wider = rows.map((r, i) => ({ ...r, x: r.x - r.rx * by[i], y: r.y - r.ry * by[i], w: r.w + by[i] + add(far, r, true) }));
  const step = (d) => Math.max(0, Math.min(rows.length - 1, Math.round((d - rows[0].d) / STEP)));
  return { rows: wider, moved: near ? (d) => by[step(d)] : null };
}
/**
 * The edges of a platform that trains of these lines stop at.
 * @param {{rows: object[], edges: boolean[]}} isl a platform without lines of its own
 * @param {object[]} lines the lines that call at the station
 * @returns {{line: object, far: boolean, roads: object[]}[]}
 */
export function sidesOf({ rows, edges }, lines) {
  const looks = rows.filter((_, i) => i % EVERY === 0);
  return [false, true].flatMap((far) => {
    if (!edges[far ? 1 : 0]) return [];
    const roads = lines
      .filter((l) => looks.filter((r) => gap(l, r, far)).length >= looks.length * MOST)
      .map((l) => road(l, rows, far))
      .filter(Boolean);
    return roads.length ? [{ line: roads[0].line, far, roads }] : [];
  });
}
