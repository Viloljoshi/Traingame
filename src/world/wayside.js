// Where masts, signals and boards may stand beside the line. A coach is 3.66 m wide, so its side is 1.83 m from the track centre.
import { alongside } from './alongside.js';

export const BODY = 1.83;
const MAST = 2.35; // least distance from a track centre to a mast
const SLIM = 2.02; // the same for a thin post between two tracks

const place = (p, o) => ({ x: p.x + p.ty * o, y: p.y - p.tx * o });
const room = (index, p, o) => {
  const q = place(p, o);
  return index.clearance(q.x, q.y, p.z - 4, p.z + 5.5);
};
/** nearest offset to `from`, moving outwards, that is clear of every track */
function foot(index, p, from, side) {
  for (let k = 0; k <= 24; k++) if (room(index, p, from + side * k * 0.4) >= MAST) return from + side * k * 0.4;
  return null;
}
/**
 * The portal carrying the overhead wire of line l at s, or null where another line's portal does it or nothing can stand.
 * @returns {{L: number, R: number} | null} offsets of the two feet from l, to the right
 */
export function portal(lines, index, l, s) {
  const al = alongside(lines, l, s, 48).filter((q) => q.line === l || Math.abs(q.z - l.at(s, {}).z) < 2.5);
  let i0 = al.findIndex((q) => q.line === l);
  let i1 = i0;
  while (i0 > 0 && al[i0].off - al[i0 - 1].off < 17) i0--;
  while (i1 < al.length - 1 && al[i1 + 1].off - al[i1].off < 17) i1++;
  const group = al.slice(i0, i1 + 1);
  if (group.some((q) => q.line.id < l.id)) return null;
  const p = l.at(s, {});
  const L = foot(index, p, group[0].off - 2.75, -1);
  const R = foot(index, p, group.at(-1).off + 2.75, 1);
  return L === null || R === null ? null : { L, R };
}
/** offset at which a slim post can stand: on the left of its own track if at all possible, else on the right */
export function postOffset(index, l, s) {
  const p = l.at(s, {});
  let best = { o: -2.4, d: 0 };
  for (const side of [-1, 1]) {
    for (let o = 2.05; o <= 3.3; o += 0.05) {
      const d = Math.min(room(index, p, side * o), 2.45);
      if (d > best.d + 0.001) best = { o: side * o, d };
    }
    if (best.d >= SLIM) break;
  }
  return best;
}
