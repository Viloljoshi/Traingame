// Everything the wheels meet along one train's route: joints, points, crossings, tired welds, and what the rail is like in between.
import { nodesOf } from '../sim/nodes.js';
import { platEnds } from '../sim/network.js';
import { BRIDGE, SURFACES, chance, sections, seedOf } from './railSurface.js';

export const KNOCK = 0; // a joint or a dip
export const POINTS = 1; // switch blades and crossing noses

const THROAT = [36, 58, 91, 122, 160]; // metres beyond the platform ends of the big yards where turnouts lie
const YARDS = new Set(['CSMT', 'DR', 'CLA', 'TNA', 'DIVA', 'KYN', 'BUD', 'KJT', 'KSRA', 'CCG', 'DDR', 'BA', 'ADH', 'BVI', 'BSR', 'VR']);
const CROSSOVER = [58, 122]; // smaller places have one crossover at each end
/** share of the way through a turnout, and how hard it hits: blades, closure joint, crossing nose, wing rail, far joints */
const TURNOUT = [
  [0.03, 0.55],
  [0.2, 0.4],
  [0.47, 0.95],
  [0.55, 0.8],
  [0.8, 0.45],
  [0.96, 0.85],
];

function joints(piece, add) {
  const { line } = piece;
  for (const { a, b, kind } of sections(line)) {
    const { joint, knock } = SURFACES[kind];
    if (!joint || b < piece.s0 || a > piece.s1) continue;
    for (let i = Math.ceil(a / joint); i * joint < b; i++) {
      const wander = (chance(line, i * joint) - 0.5) * 1.2;
      add(i * joint + wander, knock * (0.35 + 0.95 * chance(line, i + 0.25) ** 1.4), KNOCK); // some are packed tight, some hang loose
    }
  }
}
/** welded rail is not perfect: a dipped weld or a chipped spot every few hundred metres, most of them barely felt */
function dips(piece, add) {
  const { line } = piece;
  for (let i = Math.floor(piece.s0 / 170); i * 170 < piece.s1; i++) {
    const r = chance(line, i + 0.61);
    if (r > 0.45) add(i * 170 + 170 * chance(line, i + 0.17), 0.1 + 0.34 * ((r - 0.45) / 0.55) ** 2.5, KNOCK);
  }
}
/** track circuits need the rail cut and insulated at every signal */
function signalJoints(piece, add) {
  for (const g of piece.line.sig) add(g.s + 1, 0.26 + 0.3 * chance(piece.line, g.s), KNOCK);
}
function throats(piece, add) {
  for (const [code, s] of piece.line.stations) {
    if (!nodesOf(piece.line.sys)[code]) continue;
    const spots = YARDS.has(code) ? THROAT : CROSSOVER;
    for (const [k, d] of spots.entries())
      for (const side of [-1, 1]) {
        const at = s + side * (platEnds(code, piece.line)[side > 0 ? 1 : 0] + d);
        if (chance(piece.line, at + k + 0.4) < 0.45) continue; // this track goes straight past that one
        const hard = (YARDS.has(code) ? 0.5 : 0.36) + 0.4 * chance(piece.line, at + k);
        add(at, hard * 0.55, POINTS); // the blades
        add(at + 16.5, hard, POINTS); // the crossing nose
      }
  }
}
function rails(path) {
  const out = [];
  for (const piece of path.pc) {
    const base = piece.s0 - piece.p0;
    for (const { a, b, kind, place, tint } of sections(piece.line))
      if (b > piece.s0 && a < piece.s1) out.push({ p: Math.max(a, piece.s0) - base, base, seed: seedOf(piece.line), place, tint, ...SURFACES[kind] });
  }
  return out;
}
const column = (rows, T, f) => T.from(rows, f);

/**
 * @typedef {object} RailMap everything by distance along the route
 * @property {Float32Array} p hits: where @property {Float32Array} g how hard @property {Uint8Array} k KNOCK or POINTS @property {Float32Array} n a fixed 0..1 "which one"
 * @property {Float32Array} at stretches of rail: where each starts @property {Float32Array} rough hum @property {Float32Array} worn ripples @property {Float32Array} grit small spots
 * @property {Uint8Array} hollow over a bridge @property {Uint8Array} place open, bridge, tunnel or platform
 * @property {Float32Array} base add this to a distance along the route to get the place on the line itself, so every train finds the same rail there
 * @property {Float32Array} tint sleepers and ballast, 0 dull and hollow .. 1 hard and bright
 * @property {Int32Array} seed which line
 */
/** @returns {RailMap} */
export function railMap(path) {
  const hits = [];
  for (const piece of path.pc) {
    const add = (s, gain, kind) => {
      if (s > piece.s0 && s < piece.s1) hits.push([piece.p0 + s - piece.s0, gain, kind, chance(piece.line, s)]);
    };
    joints(piece, add);
    dips(piece, add);
    signalJoints(piece, add);
    throats(piece, add);
  }
  for (const j of path.jn) for (const [at, gain] of TURNOUT) hits.push([j.p + (j.end - 25 - j.p) * at, gain, POINTS, (j.p * 0.37 + at * 9) % 1]);
  hits.sort((a, b) => a[0] - b[0]);
  const list = rails(path);
  return {
    p: column(hits, Float32Array, (h) => h[0]),
    g: column(hits, Float32Array, (h) => h[1]),
    k: column(hits, Uint8Array, (h) => h[2]),
    n: column(hits, Float32Array, (h) => h[3]),
    at: column(list, Float32Array, (r) => r.p),
    rough: column(list, Float32Array, (r) => r.rough),
    worn: column(list, Float32Array, (r) => r.worn),
    grit: column(list, Float32Array, (r) => r.grit),
    hollow: column(list, Uint8Array, (r) => (r.place === BRIDGE ? 1 : 0)),
    place: column(list, Uint8Array, (r) => r.place),
    base: column(list, Float32Array, (r) => r.base),
    tint: column(list, Float32Array, (r) => r.tint),
    seed: column(list, Int32Array, (r) => r.seed),
  };
}

const maps = new WeakMap();
/** the rail map of a route, worked out once */
export const mapOf = (path) => {
  if (!maps.has(path)) maps.set(path, railMap(path));
  return maps.get(path);
};
