// The measures of one station, worked out before anything is built. No browser and no three.js: the same numbers serve the builders, the crowd and the tests.
import { rakeOf } from '../../sim/rakes.js';
import { doorPlaces } from './doors.js';
import { Frame } from './frame.js';
import { LANDMARKS, hallOf, styleOf } from './styles.js';
import { lowLegs, plainWays, readWays } from './ways.js';

export const TOP = 1.08; // platform above the rail
export const GAP = 0.08; // between platform and car
const SLOPE = Math.tan(Math.PI / 6); // of stairs and escalators
const CLEAR = 5.6; // metres kept free over the road
export const LOW = 10.6; // metres of rail over the ground below which there is no room for a hall under the tracks
const TIGHT = 10.5; // the same over the highest ground along the hall, where a bus only just passes
export const STANDS = 7; // and from which it stands on columns; nearer to the ground its platforms have a footing
/** metres past the end of the platforms up to which a station draws the columns itself; beyond that they belong to the viaduct */
export const PAST = 1;
/** metres from the walking level of a hall to the underside of its beams: thin ones where there is a road close below */
export const beamsOf = (p) => 0.4 + (p.high + p.hall > 8.4 ? 1.3 : 0.8);
const NEAR = 450; // metres to another line's station that a footbridge can still bridge

/**
 * @typedef {Object} Flight a stair with an escalator beside it
 * @property {number} d platform end, @property {number} to other end, @property {number} o middle, @property {number} w width
 * @property {number} h0 height at d, @property {number} h1 height at `to`
 */

/** the other lines' stations one can change to here, nearest first, with their place in this station's space */
function changes(line, stop, groups, frame) {
  const group = groups?.find((g) => g.some((q) => q.line === line && q.stop.id === stop.id)) || [];
  return group
    .filter((q) => q.line !== line)
    .map((q) => {
      const p = q.line.at(q.stop.s, 1, 0);
      const at = frame.locate(p.x, p.y);
      return { ...q, x: p.x, y: p.y, z: p.z, d: at.d, o: at.o, far: Math.hypot(at.d, at.o), kind: q.line.kindAt(q.stop.s) };
    })
    .sort((a, b) => a.far - b.far);
}
/** columns that carry the station: {d, left, right}, offsets to the left of the line, 0 and 0 for one in the middle */
function legsOf(piers, stop, L) {
  const out = [];
  for (let i = 0; i < (piers?.length || 0); i += 3) {
    const d = piers[i] / 10 - stop.s;
    if (Math.abs(d) < L + PAST) out.push({ d, left: piers[i + 1] / 10, right: piers[i + 2] / 10 });
  }
  if (out.length > 2) return out;
  const n = Math.round((2 * L) / 27);
  return Array.from({ length: n }, (_, i) => ({ d: -L + ((i + 0.5) * 2 * L) / n, left: 0, right: 0 }));
}
/** stations in the open */
function openPlan(p, line, groundAt) {
  const mark = LANDMARKS[p.id] || {};
  const { L, edge, frame, rake } = p;
  const grand = !!mark.grand;
  const deep = grand ? 7.2 : p.links.length ? 6.6 : 6.2;
  const back = edge + deep;
  const C = Math.min(L - 8, grand ? 40 : 31);
  const levels = [-C, -C / 2, 0, C / 2, C].flatMap((d) => [-back, 0, back].map((o) => frame.at(d, o)).map((q) => q.z - groundAt(q.x, q.y)));
  const low = p.high < LOW || Math.min(...levels) < TIGHT;
  // over the highest ground below it, so that lorries pass everywhere
  const hall = low ? null : Math.max(-7.6, Math.min(-5.9, CLEAR + 0.5 - Math.min(...levels)));
  const flights = low ? [] : [-1, 1].flatMap((e) => [-1, 1].map((side) => stairDown(e, side, C, edge, back, hall)));
  return {
    ...p,
    ...mark,
    grand,
    style: styleOf(p.stop.l),
    gates: line.id !== '1',
    deep,
    back,
    C,
    K: back + 1,
    low,
    hall,
    flights,
    lifts: low ? [] : [-1, 1].map((side) => ({ d: 0, o: side * (back - 1.45), w: 2.2 })),
    bay: rake.carL / 4,
  };
}
function stairDown(e, side, C, edge, back, hall) {
  const run = (TOP - hall) / SLOPE + 1.4;
  const top = C - 5.5;
  const [o0, o1] = [edge + 2.85, back - 0.55];
  return { d: e * top, to: e * (top - run), o: (side * (o0 + o1)) / 2, w: o1 - o0, h0: TOP, h1: hall, side };
}
/** halls below ground */
function hallPlan(p, line) {
  const feet = p.L > 80 ? [18, 56] : [15];
  const rise = 6.4;
  const flights = [-1, 1].flatMap((e) => feet.map((f) => ({ d: e * f, to: e * (f + rise / SLOPE + 1), o: 0, w: 4.4, h0: TOP, h1: TOP + rise, side: 0 })));
  // columns stand between doors: at the couplings and the middles of the cars, or at thirds where a car has three doors
  const pitch = p.rake.carL / (p.rake.doors === 3 ? 3 : 2);
  return { ...p, theme: hallOf(p.stop, line), edge: p.half - p.car - GAP, flights, lifts: [], pitch, posts: 3.05, bay: p.rake.carL / 4, face: 10.4, roof: 4.75 };
}
/**
 * @param {import('../../sim/line.js').Line} line, @param {object} stop one of line.stops
 * @param {{groundAt?: (x: number, y: number) => number, groups?: object[], piers?: number[], ways?: object}} [o] piers: columns of the line as threes of decimetres
 *   (along the line, left column, right column; 0, 0 = one column on the median), as in public/metro/piers.json. They keep off the carriageways.
 *   ways: public/metro/ways.json, the places of stairs and entrances
 */
export function planOf(line, stop, { groundAt = null, groups = [], piers = null, ways = null } = {}) {
  const mid = line.at(stop.s, 1, 0);
  const rake = rakeOf(stop.l);
  const half = mid.gap / 2;
  const L = line.platform;
  const frame = Frame.along(line, stop.s, L + 60, half);
  const ground = groundAt || ((x, y) => line.at(stop.s + frame.locate(x, y).d, 1, 0).ground);
  const car = rake.width / 2;
  const base = {
    id: stop.id,
    line,
    stop,
    legs: legsOf(piers, stop, L),
    high: mid.z - mid.ground,
    rake,
    frame,
    half,
    car,
    L,
    x: mid.x,
    y: mid.y,
    z: mid.z,
    ground,
    colour: line.colour,
    doors: doorPlaces(line.cars, line.carL, rake.doors),
    links: changes(line, stop, groups, frame).filter((q) => q.far < NEAR + 30),
    last: stop.i === 0 ? -1 : stop.i === line.stops.length - 1 ? 1 : 0,
  };
  const plan = line.kindAt(stop.s) === 'bore' ? hallPlan({ ...base, kind: 'bore' }, line) : openPlan({ ...base, kind: 'via', edge: half + car + GAP }, line, ground);
  return { ...plan, ways: readWays(ways, stop.id) || plainWays(plan) };
}

/** side of the centre line on which the platform of a direction lies, and which way its edge faces */
export function sideOf(plan, dir) {
  // trains keep left; side platforms lie outside the tracks, the island between them, so both are on the same side of the centre line as the track
  return { side: dir, face: plan.kind === 'bore' ? dir : -dir };
}
const RANKS = 4;
/**
 * Where people wait for the trains of one direction and where they leave the platform.
 * @returns {{spots: {x: number, y: number, z: number, yaw: number, door: number, rank: number}[],
 *   exits: {x: number, y: number, z: number, to: {x: number, y: number, z: number}}[], edge: number, z: number, side: number}}
 *   yaw is the way a person faces, as an angle from map east towards north; rank 0 stands first. `edge` is the distance of the platform edge from the centre line.
 */
export function platformOf(plan, dir) {
  const { frame, edge } = plan;
  const { side, face } = sideOf(plan, dir);
  const place = (d, inward, h = TOP) => frame.at(d, side * edge - face * inward, h);
  const spots = [];
  for (let rank = 0; rank < RANKS; rank++)
    plan.doors.forEach((mid, door) => {
      for (const e of [-1, 1]) {
        // two files beside each door, so that those who get out have the middle; the files bend away from the door towards their end
        const p = place(mid + e * (1.15 + rank * 0.12), 0.95 + rank * 0.52);
        spots.push({ x: p.x, y: p.y, z: p.z, yaw: p.yaw + (face * Math.PI) / 2, door, rank });
      }
    });
  const exits = plan.flights
    .filter((f) => !f.side || f.side === side)
    .map((f) => {
      const [a, b] = [frame.at(f.d - Math.sign(f.to - f.d) * 0.6, f.o, f.h0), frame.at(f.to, f.o, f.h1)];
      return { x: a.x, y: a.y, z: a.z, to: { x: b.x, y: b.y, z: b.z } };
    });
  if (plan.low) for (const d of lowLegs(plan)) exits.push((({ x, y, z }) => ({ x, y, z, to: { x, y, z: plan.ground(x, y) } }))(place(d, plan.deep - 0.5)));
  return { spots, exits, edge, z: plan.z + TOP, side };
}
/** underside of the closed box under a platform, and the ceiling of the hall below, above the rail */
export const BOX = -1.4;
export const CEIL = -3;
/** stretch of a platform that is open for a stair down: [from, to, near side, far side], the sides as distances from the centre line */
export function openingOf(f) {
  const far = f.d + Math.sign(f.to - f.d) * 8.8;
  return [Math.min(f.d, far), Math.max(f.d, far), Math.abs(f.o) - f.w / 2, Math.abs(f.o) + f.w / 2];
}
