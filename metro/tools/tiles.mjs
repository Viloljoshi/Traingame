// Which 1 km squares of the city can be seen from the metro lines.
import fs from 'node:fs';
import { linesOf } from '../src/sim/line.js';
import { ROOT } from './geo.mjs';

export const TILE = 1000;
export const REACH = 420; // metres from a line up to which the city is drawn
const HALL = 260; // metres around an underground station where the street above is drawn too

export const net = JSON.parse(fs.readFileSync(`${ROOT}/public/metro/net.json`));
export const lines = Object.values(linesOf(net));
/** @returns {string[]} names `ix_iy` of the squares needed */
export function wanted() {
  const res = new Set();
  for (const l of lines)
    for (let i = 0; i < l.n; i++) {
      if (l.kinds[i] === 'bore' && !l.stops.some((s) => Math.abs(s.s - i * l.step) < HALL)) continue;
      for (const a of [-REACH, 0, REACH]) for (const b of [-REACH, 0, REACH]) res.add(`${Math.floor((l.x[i] + a) / TILE)}_${Math.floor((l.y[i] + b) / TILE)}`);
    }
  return [...res];
}
