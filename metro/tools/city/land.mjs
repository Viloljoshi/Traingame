// The ground: heights on the 25 x 25 grid of a tile, from the height map shared with the suburban game.
import { TILE } from '../tiles.mjs';

export const GRID = 25;
export const STEP = TILE / (GRID - 1);
const DRY = 1.7; // lowest ground that is built or driven on

/** @param {string[]} names tiles, @param {(x: number, y: number) => number} raw height map, @param {(x: number, y: number) => boolean} used is there a building or a road close by? */
export function land(names, raw, used) {
  const tiles = new Map(names.map((k) => [k, grid(k, raw, used)]));
  const at = (x, y) => {
    const [ix, iy] = [Math.floor(x / TILE), Math.floor(y / TILE)];
    const h = tiles.get(`${ix}_${iy}`);
    if (!h) return Math.max(raw(x, y), DRY);
    const [u, v] = [(x - ix * TILE) / STEP, (y - iy * TILE) / STEP];
    const [i, j] = [Math.min(GRID - 2, Math.floor(u)), Math.min(GRID - 2, Math.floor(v))];
    const [a, b] = [u - i, v - j];
    const H = (p, q) => h[q * GRID + p] / 10;
    return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b;
  };
  return { tiles, at };
}
function grid(k, raw, used) {
  const [ix, iy] = k.split('_').map(Number);
  const h = [];
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const [x, y] = [ix * TILE + i * STEP, iy * TILE + j * STEP];
      const z = raw(x, y);
      h.push(Math.round((used(x, y) ? Math.max(z, DRY) : z < 1 ? -1.5 : z) * 10));
    }
  return h;
}
