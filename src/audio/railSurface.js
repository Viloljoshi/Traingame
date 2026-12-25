// What the rails are like, place by place. Fixed to the line itself, so a given spot sounds the same for every train that crosses it.
// Curves, bridges, stations and signals are real positions; which plain stretches are welded, jointed or worn is modelled (no public record exists).
import { platEnds } from '../sim/network.js';

/**
 * rough: how much the rail head hums under a wheel, worn: ripples that make it growl, joint: metres between fishplated joints (0 = welded),
 * knock: how hard they hit, grit: how many small burrs, chips and loose sleepers lie between them
 */
export const SURFACES = {
  smooth: { rough: 0.25, worn: 0, joint: 0, knock: 0, grit: 0.2 },
  tired: { rough: 0.62, worn: 0.1, joint: 0, knock: 0, grit: 0.42 },
  long: { rough: 0.66, worn: 0, joint: 39, knock: 0.78, grit: 0.4 },
  pair: { rough: 0.68, worn: 0, joint: 26, knock: 0.8, grit: 0.55 },
  short: { rough: 0.72, worn: 0.1, joint: 13, knock: 0.84, grit: 0.72 },
  worn: { rough: 0.76, worn: 0.45, joint: 0, knock: 0, grit: 0.95 },
  bridge: { rough: 0.7, worn: 0, joint: 26, knock: 0.72, grit: 0.55 },
};
export const OPEN = 0;
export const BRIDGE = 1;
export const TUNNEL = 2;
export const PLATFORM = 3;
const TIGHT = 1 / 460; // sharper than this and rails are not welded into long lengths
const APRON = 60; // metres of the same good track kept before and after a platform

/** a whole number that belongs to a line */
export function seedOf(line) {
  let k = 0;
  for (const c of line.id) k = (Math.imul(k, 31) + c.charCodeAt(0)) | 0;
  return k;
}
/** repeatable 0..1 from a place on a line */
export function chance(line, n) {
  const x = Math.sin((seedOf(line) % 9973) * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
// about half of the way between stations has joints to knock over, in stretches of a few hundred metres with quiet welded rail between them
const plain = (r) => (r < 0.36 ? 'smooth' : r < 0.48 ? 'tired' : r < 0.58 ? 'long' : r < 0.74 ? 'pair' : r < 0.95 ? 'short' : 'worn');
// platform lines are relaid first; only a few stations still have the old clatter
const inStation = (r) => (r < 0.88 ? 'smooth' : r < 0.96 ? 'long' : 'worn');

function stationAt(line, s) {
  for (const [c, at] of line.stations) {
    const [back, front] = platEnds(c, line);
    if (s > at - back - APRON && s < at + front + APRON) return { at, inside: s > at - back && s < at + front };
  }
  return null;
}
function kindAt(line, s, r, station) {
  if (line.flag(s) === BRIDGE) return 'bridge';
  if (station) return inStation(chance(line, station.at + 0.37));
  if (Math.abs(line.curv(s)) > TIGHT) return 'short';
  return plain(r);
}
const placeAt = (line, s, station) => line.flag(s) || (station?.inside ? PLATFORM : OPEN);

const cache = new WeakMap();
/** @returns {{a: number, b: number, kind: string, place: number, tint: number}[]} the whole line, in order; tint: 0 timber sleepers on a soft bed .. 1 concrete on a hard one */
export function sections(line) {
  if (cache.has(line)) return cache.get(line);
  const out = [];
  let left = 0;
  let r = 0;
  for (let s = 0, n = 0; s < line.len; s += 20) {
    if (left <= 0) {
      n++;
      left = 150 + 780 * chance(line, n) ** 1.7;
      r = chance(line, n + 0.5);
    }
    left -= 20;
    const station = stationAt(line, s);
    const kind = kindAt(line, s, r, station);
    const place = placeAt(line, s, station);
    const tint = station ? chance(line, station.at + 0.71) : chance(line, n + 0.23);
    const last = out.at(-1);
    if (last && last.kind === kind && last.place === place && last.tint === tint) last.b = s + 20;
    else out.push({ a: s, b: s + 20, kind, place, tint });
  }
  cache.set(line, out);
  return out;
}

/** @returns {string} the kind of rail at a place */
export function surfaceAt(line, s) {
  const list = sections(line);
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].b <= s) lo = mid + 1;
    else hi = mid;
  }
  return list[lo].kind;
}
