// The city behind the mapped streets: plain blocks in the squares that lie too far from every line for their houses to be known, always the same at the same place.
import { Shell, rgb } from '../kit/shell.js';
import { WALLS } from '../kit/city.js';
import { KIND } from '../kit/towerwalls.js';
import { facade } from '../kit/facade.js';
import { TILE } from './terrain.js';

const HOP = [31, 27]; // metres between blocks, along and across the lanes
const TURN = 0.28; // of the lanes against the map
const LOW = 2.8; // metres above the sea below which there is mud and mangrove
const HIGH = 45; // and above which there is forest
const STEEP = 0.12;
const CLEAR = 34; // metres kept round a tower of the skyline
const SECOND = ['#a0613c', '#6d7f89', '#8b5a3b', '#7b6a58', '#5e6f64'];
const ROOF = ['#9c968b', '#a8a196', '#8d8880', '#b5b2a8', '#4a7ba3', '#96604a'];
const rnd = (a, b) => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const within = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2)
    if (P[i + 1] > y !== P[j + 1] > y && x < ((P[j] - P[i]) * (y - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) c = !c;
  return c;
};
/** quarters differ: here chawls and huts, there blocks of flats, some with towers */
function height(x, y, r) {
  const quarter = 0.5 + 0.5 * Math.sin(x * 0.0031 + 1.7 * Math.sin(y * 0.0023)) * Math.cos(y * 0.0027);
  return quarter < 0.3 ? 5 + r * 6 : 8 + r * 16 * quarter + (r > 0.95 ? 22 : 0);
}
/** @param {{X: number, Y: number, g: number[][], w: number[][], land: (x: number, y: number) => number, remote: (x: number, y: number) => number, towers: (x: number, y: number, r: number) => boolean}} o @returns {import('three').Mesh|null} */
export function hinterland({ X, Y, g, w, land, remote, towers }) {
  const m = new Shell(X, Y);
  const [c, s] = [Math.cos(TURN), Math.sin(TURN)];
  const wet = (x, y) => w.some((q) => { for (let i = 1; i < q.length; i += 3) if (Math.hypot(X + q[i] / 10 - x, Y + q[i + 1] / 10 - y) < q[0] / 20 + 45) return true; return false; }); // prettier-ignore
  const fits = (x, y) => {
    const z = land(x, y);
    if (z < LOW || z > HIGH || Math.hypot(land(x + 25, y) - land(x - 25, y), land(x, y + 25) - land(x, y - 25)) / 50 > STEEP) return false;
    if (remote(x, y) < 0.5 || towers(x, y, CLEAR) || wet(x, y)) return false;
    return !g.some((P) => within(P, (x - X) * 10, (y - Y) * 10));
  };
  const [u0, v0] = [X * c + Y * s, Y * c - X * s];
  for (let i = Math.floor((u0 - 10) / HOP[0]); i < (u0 + TILE * (c + s)) / HOP[0]; i++)
    for (let j = Math.floor((v0 - TILE * s) / HOP[1]); j < (v0 + TILE * c) / HOP[1]; j++) {
      const [r, q] = [rnd(i, j), rnd(j, i + 7)];
      const [u, v] = [i * HOP[0] + (r - 0.5) * 5, j * HOP[1] + (q - 0.5) * 5];
      const [x, y] = [u * c - v * s, u * s + v * c];
      if (r > 0.9 || i % 7 === 0 || j % 9 === 0 || x < X || y < Y || x >= X + TILE || y >= Y + TILE || !fits(x, y)) continue;
      block(m, x, y, land(x, y) - 1, c, s, r, q);
    }
  return m.empty ? null : m.built(facade, false);
}
function block(m, x, y, z, c, s, r, q) {
  const h = 1 + height(x, y, rnd(r, q));
  const [a, b] = [8 + r * 5, 6.5 + q * 4.5];
  const P = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([e, f]) => [x + e * c - f * s, y + e * s + f * c]); // prettier-ignore
  const n = Math.floor(q * 997);
  m.tone = rgb(SECOND[n % SECOND.length]);
  m.walls(P, z, z + h, h > 12 ? KIND.HOMES : 0, WALLS[n % WALLS.length], { base: z, seed: r });
  m.lid(P, z + h, ROOF[(n >> 2) % ROOF.length]);
  if (h > 11) m.box(x, y, z + h, 4, 3, 2.6, TURN, WALLS[n % WALLS.length]);
}
