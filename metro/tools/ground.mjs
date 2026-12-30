// Height of the ground, from the height map the suburban game brought along (150 m squares, tenths of a metre).
import fs from 'node:fs';
import { ROOT } from './geo.mjs';

const { dem } = JSON.parse(fs.readFileSync(`${ROOT}/public/data/net.json`));
const bin = fs.readFileSync(`${ROOT}/public/data/dem.bin`);
const cells = new Int16Array(bin.buffer, bin.byteOffset, bin.length / 2);
/** metres above the sea at a place on the map */
export const ground = (x, y) => {
  const [u, v] = [(x - dem.x0) / dem.d, (y - dem.y0) / dem.d];
  const [i, j] = [Math.max(0, Math.min(dem.nx - 2, Math.floor(u))), Math.max(0, Math.min(dem.ny - 2, Math.floor(v)))];
  const [a, b] = [Math.max(0, Math.min(1, u - i)), Math.max(0, Math.min(1, v - j))];
  const h = (p, q) => cells[q * dem.nx + p] / 10;
  return Math.max(0, (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b);
};
