// The parts of a station in the open that a column must not cut: the stairs between hall and platforms, and the glass sides of the hall.
import { beamsOf, planOf, STANDS } from '../../src/world/stations/plan.js';

const LEG = 0.95; // half the width of a column that stands off the middle
const HEAD = -2.4; // columns end below this height, so the upper part of a stair is out of their way
const GLASS = [1.5, 1.5]; // metres kept inside and outside of the glass

/** @typedef {{s: number, half: number, glass: number[], stairs: number[][]}} Hall s: middle of the station, metres along the line; glass: distances from the middle of the line that stay
 *   free; stairs: [from, to, near, far], metres along the line from s and distances to the side `side` */

/** @param {import('../../src/sim/line.js').Line} line, @param {(x: number, y: number) => number} ground @returns {Hall[]} */
export function hallsOf(line, ground) {
  return line.stops
    .map((stop) => planOf(line, stop, { groundAt: ground }))
    .filter((p) => p.kind !== 'bore' && !p.low)
    .map((p) => ({
      s: p.stop.s,
      half: p.C + 1,
      glass: [p.back - GLASS[0], p.back + GLASS[1]],
      stairs: p.flights.map((f) => {
        const top = f.d + ((f.to - f.d) * (f.h0 - HEAD)) / (f.h0 - f.h1);
        const o = Math.abs(f.o);
        return [Math.min(top, f.to) - LEG, Math.max(top, f.to) + LEG, o - f.w / 2 - LEG, o + f.w / 2 + LEG, f.side];
      }),
    }));
}
/** would a column at `off` metres to the left of the line stand in a stair or in the glass? @param {Hall[]} halls, @param {number} s, @param {number} off */
export function inside(halls, s, off) {
  const w = Math.abs(off);
  return halls.some((h) => {
    const d = s - h.s;
    if (Math.abs(d) > h.half) return false;
    return (w > h.glass[0] && w < h.glass[1]) || h.stairs.some(([a, b, i, o, side]) => d > a && d < b && w > i && w < o && Math.sign(off) === side);
  });
}
/** does a cross-head here cut the headroom of a stair? @param {Hall[]} halls, @param {number} s */
export const onStair = (halls, s) => halls.some((h) => h.stairs.some(([a, b]) => s - h.s > a && s - h.s < b));

const LORRY = 4.6; // metres kept free over a road
const BEAMS = 3; // from the rail to the underside of a platform with its girders
/**
 * How high a road may lie where it passes under a station: the hall hangs far below the rail, so a flyover has to come down before it.
 * @param {import('../../src/sim/line.js').Line[]} lines, @param {(x: number, y: number) => number} ground
 * @returns {(x: number, y: number, w: number) => number} metres above the sea for the surface of a road of width w; Infinity where there is no station
 */
export function roofOf(lines, ground) {
  const all = lines.flatMap((line) => line.stops.map((stop) => planOf(line, stop, { groundAt: ground }))).filter((p) => p.kind !== 'bore' && p.high >= STANDS);
  return (x, y, w) => {
    let roof = Infinity;
    for (const p of all) {
      if (Math.abs(x - p.x) > p.L + 40 || Math.abs(y - p.y) > p.L + 40) continue;
      const { d, o } = p.frame.locate(x, y);
      if (Math.abs(d) > p.L + w / 2 || Math.abs(o) > p.back + w / 2 + 0.5) continue;
      const hall = !p.low && Math.abs(d) < p.C + w / 2 + 2;
      roof = Math.min(roof, p.z - LORRY + (hall ? p.hall - beamsOf(p) : -BEAMS));
    }
    return roof;
  };
}
