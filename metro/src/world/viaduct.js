// Viaducts: girders of two kinds, columns on the median or astride the road, overhead line, and the walls of the ramps down to the ground.
import { BED } from './track.js';
import { PAST, STANDS } from './stations/plan.js';

const CONCRETE = '#a9a79f';
const SHADE = '#8f8d86';
const PALE = '#bdbab1';
const WIRE = '#3b3f42';
const MAST = 42; // metres between masts
export const EDGE = 2.55; // from the middle of a track to the outside of the girder
const DEPTH = 2.15; // from rail to the underside of the girder
/** lines built with two U-shaped girders, whose sides are the parapet; the others have a box girder with wings */
const TROUGHS = new Set(['2', '7', '9', '6', '12']);

export function deck(m, S, line) {
  const e = EDGE;
  if (TROUGHS.has(line.id)) troughs(m, S, e);
  else box(m, S, e);
  // the band in the line's colour that all of Mumbai's lines carry
  m.solid.loft(S, [[1, e + 0.013, 0.5], [1, e + 0.013, 0.68]].reverse(), line.colour); // prettier-ignore
  m.solid.loft(S, [[-1, -e - 0.013, 0.68], [-1, -e - 0.013, 0.5]].reverse(), line.colour); // prettier-ignore
  // cable troughs and the emergency path between the tracks
  m.solid.loft(S, [[0, -0.34, BED], [0, -0.34, BED + 0.2], [0, 0.34, BED + 0.2], [0, 0.34, BED]], SHADE); // prettier-ignore
}
function troughs(m, S, e) {
  m.solid.loft(
    S,
    [
      [1, e, 0.86],
      [1, e, -1.1],
      [1, e - 0.5, -DEPTH + 0.35],
      [-1, -e + 0.5, -DEPTH + 0.35],
      [-1, -e, -1.1],
      [-1, -e, 0.86],
    ],
    [PALE, SHADE, SHADE, SHADE, PALE],
  );
  m.solid.loft(
    S,
    [
      [1, e, 0.86],
      [1, e - 0.42, 0.86],
      [1, e - 0.3, BED],
      [-1, -e + 0.3, BED],
      [-1, -e + 0.42, 0.86],
      [-1, -e, 0.86],
    ].reverse(),
    [PALE, CONCRETE, '#918f88', CONCRETE, PALE],
  );
}
function box(m, S, e) {
  m.solid.loft(
    S,
    [
      [1, e, 0.72],
      [1, e, -0.72],
      [0.5, 1.1, -1.05],
      [0.36, 0.7, -DEPTH - 0.25],
      [-0.36, -0.7, -DEPTH - 0.25],
      [-0.5, -1.1, -1.05],
      [-1, -e, -0.72],
      [-1, -e, 0.72],
    ],
    [PALE, SHADE, CONCRETE, SHADE, CONCRETE, SHADE, PALE],
  );
  m.solid.loft(
    S,
    [
      [1, e, 0.72],
      [1, e - 0.2, 0.72],
      [1, e - 0.2, BED],
      [-1, -e + 0.2, BED],
      [-1, -e + 0.2, 0.72],
      [-1, -e, 0.72],
    ].reverse(),
    [PALE, CONCRETE, '#918f88', CONCRETE, PALE],
  );
}
const inStation = (line, s) => line.stops.some((q) => Math.abs(q.s - s) < line.platform + PAST && line.at(q.s, 1, 0).z - line.at(q.s, 1, 0).ground >= STANDS);
/** columns from the ground to the girder. legs: triples of decimetres, see tools/city/piers.mjs */
export function columns(m, line, legs, a, b, ground) {
  const o = {};
  for (let i = 0; i < legs.length; i += 3) {
    const s = legs[i] / 10;
    if (s < a || s >= b || inStation(line, s)) continue;
    const p = line.at(s, 1, 0, o);
    const [l, r] = [legs[i + 1] / 10, legs[i + 2] / 10];
    const top = p.z - DEPTH - (TROUGHS.has(line.id) ? -0.35 : 0.25);
    const yaw = Math.atan2(p.ty, p.tx);
    const half = p.gap / 2 + EDGE;
    if (!l && !r) single(m, p, top, yaw, half, ground, line);
    else portal(m, p, top, yaw, [l, r], ground);
    joint(m, p, half, yaw);
  }
}
/** the gap between two girders */
const joint = (m, p, half, yaw) => m.solid.box(p.x, p.y, p.z + BED + 0.005, 0.09, half * 2 - 0.7, 0.012, yaw, '#3a3936');
function single(m, p, top, yaw, half, ground, line) {
  const g = ground(p.x, p.y);
  const [cap, r] = [1.5, line.level > 18 ? 1.25 : 1.0];
  m.solid.column(p.x, p.y, g - 1, top - cap, r, r * 0.96, 14, CONCRETE);
  hammer(m, p, top, cap, r, half - 0.75);
  // kerb with chevrons, number
  m.solid.box(p.x, p.y, g - 0.2, 3.4, 2.5, 0.5, yaw, '#77756d');
  m.solid.column(p.x, p.y, g + 0.3, g + 1.5, r + 0.02, r + 0.02, 14, '#c9a21d');
  m.solid.column(p.x, p.y, g + 0.6, g + 0.85, r + 0.035, r + 0.035, 14, '#1d1d1b');
  m.solid.column(p.x, p.y, g + 1.1, g + 1.35, r + 0.035, r + 0.035, 14, '#1d1d1b');
}
/** head of a column, widening to carry both tracks */
function hammer(m, p, top, cap, r, half) {
  const at = (u, v, z) => [p.x + p.tx * u - p.ty * v, p.y + p.ty * u + p.tx * v, z];
  const w = r * 0.96;
  for (const side of [1, -1]) {
    const [i, e] = [0, side * half];
    const lowIn = top - cap;
    const lowOut = top - 0.55;
    const front = [at(w, i, lowIn), at(w, side * w, lowIn), at(w, e, lowOut), at(w, e, top), at(w, i, top)];
    const back = front.map((q) => [q[0] - p.tx * w * 2, q[1] - p.ty * w * 2, q[2]]);
    const flip = side < 0;
    const quad = (A, B, C, D, hex) => (flip ? m.solid.quad(D, C, B, A, hex) : m.solid.quad(A, B, C, D, hex));
    quad(front[4], front[0], front[1], front[4], CONCRETE);
    quad(front[1], front[2], front[3], front[4], CONCRETE);
    quad(back[4], back[1], back[0], back[4], CONCRETE);
    quad(back[2], back[1], back[4], back[3], CONCRETE);
    quad(front[1], back[1], back[2], front[2], SHADE);
    quad(front[2], back[2], back[3], front[3], CONCRETE);
    quad(front[3], back[3], back[4], front[4], PALE);
  }
}
function portal(m, p, top, yaw, [l, r], ground) {
  for (const off of new Set([l, r])) {
    const [x, y] = [p.x - p.ty * off, p.y + p.tx * off];
    m.solid.column(x, y, ground(x, y) - 1, top - 1.7, 0.95, 0.95, 12, CONCRETE);
    m.solid.box(x, y, ground(x, y) - 0.2, 2.6, 2.6, 0.45, yaw, '#77756d');
  }
  // a column that stands aside reaches under both webs of the girder with an arm
  const [a, b] = l === r ? [Math.max(l, 2), Math.min(r, -2)] : [l, r];
  const mid = (a + b) / 2;
  m.solid.box(p.x - p.ty * mid, p.y + p.tx * mid, top - 1.8, 2, a - b + 2.4, 1.8, yaw, PALE);
}
/** masts on the outside of the girder with contact and carrying wire over each track */
export function masts(m, line, a, b) {
  const o = {};
  const places = [];
  for (let k = Math.ceil(a / MAST); k * MAST <= b + MAST && k * MAST < line.length; k++) places.push(k * MAST);
  if (places[0] > a && places[0] - MAST >= 0) places.unshift(places[0] - MAST);
  const fits = (s) => line.kindAt(s) !== 'bore' && line.at(s, 1, 0).z - line.at(s, 1, 0).ground > -4.5;
  places.forEach((s, i) => {
    if (!fits(s)) return;
    const inPlatform = line.stops.some((q) => Math.abs(q.s - s) < line.platform + 3);
    for (const side of [1, -1]) {
      const p = { ...line.at(s, 1, side, o) };
      const yaw = Math.atan2(p.ty, p.tx);
      const out = (d) => [p.x - p.ty * d * side, p.y + p.tx * d * side];
      if (s >= a && s < b) mast(m, p, out, yaw, inPlatform);
      const next = places[i + 1];
      if (s >= a && s < b && next !== undefined && next < line.length && fits(next)) wires(m, line, s, next, side);
    }
  });
}
function mast(m, p, out, yaw, inside) {
  const d = EDGE - 0.12;
  if (!inside) m.solid.box(...out(d), p.z + 0.4, 0.2, 0.2, 6.3, yaw, '#7d8488');
  const arm = (d0, z0, d1, z1, t, hex) => m.solid.bar([...out(d0), p.z + z0], [...out(d1), p.z + z1], t, hex);
  const root = inside ? 0.9 : d;
  arm(root, 6.35, 0, 6.3, 0.055, '#8b9296');
  arm(root, 5.35, 0.25, 6.28, 0.05, '#8b9296');
  arm(root - 0.75, 5.62, 0.1, 5.18, 0.035, '#8b9296');
  arm(root - 0.12, 6.36, root - 0.5, 6.35, 0.13, '#7a3327');
  arm(root - 0.12, 5.4, root - 0.45, 5.6, 0.13, '#7a3327');
}
const CONTACT = 5.1;
function wires(m, line, s0, s1, side) {
  const n = 6;
  const at = (s, z) => {
    const p = line.at(s, 1, side);
    return [p.x, p.y, p.z + z];
  };
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n, (i + 1) / n];
    const sag = (q) => 6.3 - 4 * 0.62 * q * (1 - q);
    const [a, b] = [s0 + (s1 - s0) * u, s0 + (s1 - s0) * v];
    m.solid.bar(at(a, CONTACT), at(b, CONTACT), 0.02, WIRE);
    m.solid.bar(at(a, sag(u)), at(b, sag(v)), 0.02, WIRE);
    if (i) m.solid.bar(at(a, CONTACT), at(a, sag(u)), 0.012, WIRE);
  }
}
/** filled ramp between walls, from the viaduct down to the ground */
export function wall(m, S) {
  const e = EDGE;
  const foot = (s, h) => (h < -5 ? s.ground - s.z - 1 : h);
  m.solid.loft(S, [[1, e, 0.72], [1, e, -9]], CONCRETE, { high: foot }); // prettier-ignore
  m.solid.loft(S, [[-1, -e, -9], [-1, -e, 0.72]], CONCRETE, { high: foot }); // prettier-ignore
  m.solid.loft(
    S,
    [
      [1, e, 0.72],
      [1, e - 0.25, 0.72],
      [1, e - 0.25, BED],
      [-1, -e + 0.25, BED],
      [-1, -e + 0.25, 0.72],
      [-1, -e, 0.72],
    ].reverse(),
    [PALE, CONCRETE, '#918f88', CONCRETE, PALE],
  );
}
