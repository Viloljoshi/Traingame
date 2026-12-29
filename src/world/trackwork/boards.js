// Boards for the motorman: what speed is allowed from here, where to whistle, and how steep the line is. A board that has no room where it belongs stands a little earlier or later.
import { platEnds } from '../../sim/network.js';
import { BODY, postOffset } from '../wayside.js';

const WARN = 260; // metres before a tunnel or a long bridge at which the driver is told to whistle
const LONG = 90; // metres of a bridge that gets a board
const BOARD = BODY + 0.36; // metres from a track centre to a post that carries a board
const LEVEL = 1 / 1200; // gentler than this counts as level
const FARTHEST = 1200; // metres a board may be moved to find room
const BESIDE = 6; // metres between a speed board and the place it speaks of, so that it is not in one line with a mast or a kilometre post
const APART = 3; // least metres between two posts of one line
const POST = '#d9d6cc';
const YELLOW = '#e8b81e';

export const right = (p, o, along = 0) => ({ ...p, x: p.x + p.ty * o + p.tx * along, y: p.y - p.tx * o + p.ty * along });
export const yawOf = (p) => Math.atan2(p.ty, p.tx);
const lifted = (q, z) => ({ ...q, z: q.z + z });
/** whether every track is at least d metres away from a place */
const clear = (ctx, q, d) => ctx.index.clearance(q.x, q.y, q.z - 4, q.z + 5.5) >= d;

/** @returns {{s: number, v: number, down: boolean}[]} where the speed allowed on a line changes between a and b, in km/h */
export function speedBoards(line, a, b) {
  const out = [];
  for (let i = 1; i < line.vlim.length; i++) {
    const s = i * line.vseg;
    const [was, v] = [line.vlim[i - 1], line.vlim[i]];
    if (s >= a && s < b && Math.abs(v - was) >= 5) out.push({ s, v: Math.round(v / 5) * 5, down: v < was });
  }
  return out;
}
/** @returns {number[]} where a whistle board belongs between a and b: before tunnels and long bridges */
export function whistles(line, a, b) {
  const out = [];
  let since = Infinity;
  for (let s = Math.max(0, a) + WARN; s < b + WARN && s < line.len; s += 20) {
    const now = line.flag(s);
    if (!now || line.flag(s - 20)) continue;
    let e = s;
    while (e < line.len && line.flag(e) === now) e += 20;
    if ((now === 2 || e - s >= LONG) && s - since !== 20) out.push(s - WARN);
    since = s;
  }
  return out.filter((s) => s >= a && s < b);
}
const atPlatform = (line, s) => line.stations.some(([c, at]) => s > at - platEnds(c, line)[0] - 15 && s < at + platEnds(c, line)[1] + 15);
/** whether a signal or a kilometre post already stands there */
const taken = (line, s) => Math.abs(s - Math.round(s / 1000) * 1000) < APART || line.sig.some((g) => Math.abs(g.s - s) < APART);

/** the place of a slim post beside the line, or null where none can stand */
function footing(ctx, line, s) {
  if (s < 0 || s > line.len || ctx.tunnels.inside(line, s, 8) || line.flag(s) === 1 || atPlatform(line, s) || taken(line, s)) return null;
  const p = line.at(s, {});
  const { o } = postOffset(ctx.index, line, s);
  const q = { ...right(p, o), side: Math.sign(o), s };
  return clear(ctx, q, BOARD) ? q : null;
}
/** the first place with room from s on, in steps of `step`, short of `end` */
function firstRoom(ctx, line, s, step, end) {
  for (let x = s; Math.abs(x - s) <= FARTHEST && (end - x) * step > 0; x += step) {
    const q = footing(ctx, line, x);
    if (q) return q;
  }
  return null;
}
/**
 * The speed boards that stand between a and b. One for less speed is never late, one for more never early; a short faster stretch whose end cannot be shown gets no board.
 * @returns {{s: number, v: number, down: boolean, q: object}[]} with the foot of the post; `s` is where the speed changes
 */
export function placedSpeeds(ctx, line, a, b) {
  const list = speedBoards(line, 0, line.len);
  const footOf = (i) => {
    const c = list[i];
    if (c.down) return firstRoom(ctx, line, c.s - BESIDE, -10, (list[i - 1]?.s ?? 0) + BESIDE);
    return firstRoom(ctx, line, c.s + BESIDE, 10, (list[i + 1]?.s ?? line.len) - BESIDE);
  };
  const out = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i].s < a - FARTHEST - BESIDE || list[i].s > b + FARTHEST + BESIDE) continue;
    const q = footOf(i);
    if (!q || q.s < a || q.s >= b || (list[i + 1]?.down && !footOf(i + 1))) continue;
    out.push({ ...list[i], q });
  }
  return out;
}
/** @returns {object[]} the feet of the whistle boards between a and b, moved away from the tunnel or bridge if need be */
export function placedWhistles(ctx, line, a, b) {
  const feet = whistles(line, a, b + FARTHEST).map((s) => firstRoom(ctx, line, s, -20, -1));
  return feet.filter((q, i) => q && q.s >= a && q.s < b && q.s !== feet[i - 1]?.s);
}
const stand = (ctx, q, high) => ctx.m.box(q.x, q.y, q.z - 0.75, 0.07, 0.07, high + 0.75, yawOf(q), POST);

/** a painted board on the side of its post from which the train comes; returns where its middle is, to write on */
function board(ctx, q, z, wide, high, hex, ahead = 0.05) {
  const p = right(q, 0, -ahead);
  ctx.m.box(p.x, p.y, q.z + z - high / 2, 0.02, wide, high, yawOf(q), hex);
  return lifted(p, z);
}
/** draws the speed boards between a and b */
export function speeds(ctx, line, a, b) {
  for (const { v, q } of placedSpeeds(ctx, line, a, b)) {
    stand(ctx, q, 2.1);
    board(ctx, q, 1.85, 0.62, 0.52, '#1a1a1a');
    ctx.plates.write(board(ctx, q, 1.85, 0.56, 0.46, YELLOW, 0.07), String(v), 0.34, '#15120a');
  }
}
/** draws the whistle boards between a and b */
export function whistleBoards(ctx, line, a, b) {
  for (const q of placedWhistles(ctx, line, a, b)) {
    stand(ctx, q, 2.3);
    const p = board(ctx, q, 2, 0.6, 0.72, YELLOW);
    ctx.plates.write(lifted(p, 0.17), 'W/L', 0.32, '#15120a');
    ctx.plates.write(lifted(p, -0.17), 'सी/फा', 0.27, '#15120a');
  }
}
/** a low white post with an arm that points up or down the slope and says one in how many */
export function gradient(ctx, line, s) {
  const [was, now] = [line.grade(Math.max(0, s - 200)), line.grade(Math.min(line.len, s + 200))];
  if (Math.abs(was - now) < 1 / 700) return;
  const q = footing(ctx, line, s);
  if (!q) return;
  const slope = Math.abs(now) < LEVEL ? 0 : Math.sign(now);
  const arm = [-0.05, 0.62].map((o) => right(q, o * q.side)); // away from the track
  if (!clear(ctx, arm[1], BODY + 0.2)) return;
  stand(ctx, q, 1.05);
  ctx.m.bar([arm[0].x, arm[0].y, q.z + 0.95], [arm[1].x, arm[1].y, q.z + 0.95 + slope * 0.16], 0.15, '#f1efe6');
  const text = slope ? String(Math.round(1 / Math.abs(now) / 10) * 10) : 'L';
  ctx.plates.write(lifted(right(q, 0.32 * q.side, -0.08), 0.95 + slope * 0.08), text, 0.17, '#111');
}
