// Where the columns of the viaducts stand: on the median, moved along the line at a crossing, or as a portal astride a carriageway. Never where cars drive:
// where nothing else is possible the viaduct has a longer span instead.
import { inside, onStair } from './halls.mjs';

const SPAN = 28; // metres from column to column
const LEAST = 14; // and at least
const ALONG = 13; // metres a column may be moved along the line
const FOOT = 1.2; // half the width a column needs
const NARROW = 3; // metres from the middle of the line to the leg of a portal, at least
const VERGE = 1; // metres its kerb may reach onto the edge of a carriageway, where no wheel runs, if there is no better place
const WIDE = [18, 24]; // and at most: tried first with the shorter reach, so that the beam is not too long
const ASIDE = 6.5; // metres off the middle at which one column with an arm can still carry the line
const BEAM = 36; // metres a portal can span
const COST = { along: 0.35, pair: 5, aside: 7, off: 0.5, wide: 0.12, street: 8, house: 6, verge: 9, stair: 4 };

/**
 * @param {import('../../src/sim/line.js').Line} line
 * @param {{map: import('./roadmap.mjs').RoadMap, streets?: import('./roadmap.mjs').RoadMap, house?: (x: number, y: number) => boolean, halls?: import('./halls.mjs').Hall[]}} o
 *   map: roads with traffic, streets: small ones, both to be kept clear, the first at any price; halls: the stations on this line, whose stairs and glass sides no column may cut
 * @returns {number[]} for each column: decimetres along the line, decimetres to its left leg and to its right leg: both 0 for a single column, both the same for one that stands aside
 */
export function piers(line, { map, streets = null, house = () => false, halls = [] }) {
  const res = [];
  const o = {};
  /** what a column costs at a place; Infinity on a carriageway */
  const price = (s, off) => {
    if (off && inside(halls, s, off)) return Infinity;
    const p = line.at(s, 1, 0, o);
    const [x, y] = [p.x - p.ty * off, p.y + p.tx * off];
    const deep = map.deep(x, y, FOOT);
    if (deep > VERGE) return Infinity;
    return (deep > 0 ? COST.verge + deep : 0) + (streets && streets.deep(x, y, FOOT - 0.2) > 0 ? COST.street : 0) + (off && house(x, y) ? COST.house : 0);
  };
  const leg = (s, side, most, wide) => {
    let best = { cost: Infinity, off: 0 };
    for (let w = NARROW; w <= wide && (w - NARROW) * COST.wide < Math.min(best.cost, most); w += 0.5) {
      const cost = price(s, side * w) + w * COST.wide;
      if (cost < best.cost) best = { cost, off: side * w };
    }
    return best;
  };
  let last = -SPAN;
  for (let mid = SPAN / 2; mid < line.length; mid += SPAN) {
    let best = { cost: Infinity };
    for (let k = 0; k <= 2 * ALONG; k++) {
      const s = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      const far = Math.abs(s - mid) * COST.along;
      if (far >= best.cost) break;
      const way = far + (onStair(halls, s) ? COST.stair : 0);
      if (s < 1 || s > line.length - 1 || s - last < LEAST || line.kindAt(s) !== 'via') continue;
      const one = price(s, 0) + way;
      if (one < best.cost) best = { cost: one, s, l: 0, r: 0 };
      if (way + COST.pair >= best.cost) continue;
      for (const wide of WIDE) {
        const [l, r] = [leg(s, 1, best.cost, wide), leg(s, -1, best.cost, wide)];
        const cost = way + COST.pair + l.cost + r.cost;
        if (cost < best.cost && l.off - r.off <= BEAM) best = { cost, s, l: l.off, r: r.off };
      }
      for (let off = -ASIDE; off <= ASIDE; off += 0.5) {
        const cost = way + COST.aside + Math.abs(off) * COST.off + price(s, off);
        if (Math.abs(off) > 1 && cost < best.cost) best = { cost, s, l: off, r: off };
      }
    }
    if (best.cost === Infinity) continue;
    res.push(Math.round(best.s * 10), Math.round(best.l * 10), Math.round(best.r * 10));
    last = best.s;
  }
  return res;
}
