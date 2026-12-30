// The ways between a station and the street: where stairs, lifts, entrances and the legs of footbridges stand. The places come from public/metro/ways.json,
// which tools/city/ways.mjs works out so that nothing stands on a carriageway; without it they lie where they would on an empty field.
const SLOPE = Math.tan(Math.PI / 6);
const ONE = 9.2; // metres that one flight may fall; longer ways turn back at landings
const LANE = 3.4; // width of a stair
const HALF_LANE = 2.5; // and of each half of one that turns back
export const CANOPY = { wide: 5.2, long: 11 };

/** where the stairs start that lead straight from a low platform to the street */
export const lowLegs = (plan) => [-plan.L * 0.35, plan.L * 0.35];
/** place along the line of the door at one end of the hall */
export const doorAt = (plan, end) => end * (plan.C - 2.4);

/**
 * @typedef {{d: number, s: 1|-1, e: 1|-1, out: number}} Down a stair: where it leaves the station, its side, the way it goes along the line, metres of footbridge before it
 * @typedef {{down: Down[], lift: {d: number, s: number, out: number}[], in: {d: number, o: number, e: number}[], by: {d: number, o: number, lift: boolean}[], feet: Record<string, number[][]>}} Ways
 *   in: canopies of a station below ground, `by` its lift houses and air shafts; feet: the legs of the footbridge to a stop: metres from its start, metres to its left
 */
/** @returns {Ways} */
export function plainWays(p) {
  if (p.kind === 'bore') {
    const d = Math.min(p.L * 0.55, 52);
    const list = [[d, 14.5, -1], [-d, 14.5, 1], [d, -14.5, -1], [-d, -14.5, 1]]; // prettier-ignore
    return {
      down: [],
      lift: [],
      feet: {},
      in: list.map(([d, o, e]) => ({ d, o, e })),
      by: list.map(([d, o, e], i) => ({ d: d - e * (i % 3 ? 12.6 : 11), o, lift: i % 3 === 0 })),
    };
  }
  const none = { in: [], by: [], feet: {} };
  if (p.low) return { ...none, lift: [], down: [-1, 1].flatMap((s) => lowLegs(p).map((d) => ({ d, s, e: Math.sign(d), out: 0 }))) };
  const ends = p.grand ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 1], [-1, -1]]; // prettier-ignore
  return {
    ...none,
    down: ends.map(([e, s]) => ({ d: doorAt(p, e), s, e, out: 0 })),
    lift: [-1, 1].map((s) => ({ d: p.grand ? s * 3 : -s * (p.C - 4), s, out: 0 })), // where no stair comes down
  };
}
/** the ways of one stop as ways.json has them. @returns {Ways|null} */
export function readWays(all, id) {
  const w = all?.[id];
  if (!w) return null;
  return {
    down: (w.down || []).map(([d, s, e, out]) => ({ d, s, e, out })),
    lift: (w.lift || []).map(([d, s, out]) => ({ d, s, out })),
    in: (w.in || []).map(([d, o, e]) => ({ d, o, e })),
    by: (w.by || []).map(([d, o, lift]) => ({ d, o, lift: !!lift })),
    feet: w.feet || {},
  };
}
/** the measures of a stair: metres it falls, number of flights, width of one, metres each runs along the line */
export function stairOf(p, { d, s, e, out }) {
  const h = p.low ? 1.08 : p.hall;
  const q = p.frame.at(d + e * 14, s * (p.back + out + 2));
  const drop = h - (p.ground(q.x, q.y) - q.z);
  const n = Math.max(1, Math.ceil((Math.abs(drop) - 0.4) / ONE));
  return { h, drop, n, lane: n > 1 ? HALF_LANE : LANE, run: Math.abs(drop) / n / SLOPE + 1.4 };
}
const sorted = (a, b, c, d) => [Math.min(a, b), Math.max(a, b), Math.min(c, d), Math.max(c, d)];
/** what each of them covers on the street, in station space: [from d, to d, from o, to o] */
export const covers = {
  down(p, q) {
    const { drop, n, lane, run } = stairOf(p, q);
    const o = p.back + q.out;
    if (Math.abs(drop) < 0.5) return sorted(q.d - 2.2, q.d + 2.2, q.s * (o - 0.3), q.s * (o + 4.4));
    return sorted(q.d - q.e * 2.4, q.d + q.e * (run + 7), q.s * (o - 0.2), q.s * (o + 0.75 + lane * Math.min(n, 2)));
  },
  lift: (p, { d, s, out }) => sorted(d - 1.8, d + 1.8, s * (p.back + out - 0.2), s * (p.back + out + 2.9)),
  in: (p, { d, o, e }) => sorted(d - e * 9.4, d + e * (CANOPY.long / 2 + 0.2), o - CANOPY.wide / 2 - 0.2, o + CANOPY.wide / 2 + 1.1),
  by: (p, { d, o, lift }) => (lift ? [d - 1.8, d + 1.8, o - 1.8, o + 1.8] : [d - 3.3, d + 3.3, o - 2, o + 2]),
};
/** of a footbridge: metres before the middle of the other station at which it ends, from leg to leg, half the width of a leg */
export const BRIDGE = { clear: 13, span: 24, leg: 1.1 };
/** where its legs stand on an empty field, as in `feet`. @param {number} all metres to the middle of the other station */
export function plainFeet(all) {
  const far = all - BRIDGE.clear;
  if (far < 8) return [];
  const n = Math.max(1, Math.round(far / BRIDGE.span));
  return Array.from({ length: n }, (_, i) => [Math.min(far - 1.2, ((i + 1) * far) / n - 1), 0]);
}
