// The land beyond the detailed tiles, out to the horizon: the ghats, the Matheran range, the Parsik hills, the plains and the sea shore.
import { Mesher, dispose } from './mesher.js';
import { rangeMaterial } from './landcolour.js';
const TILE = 1000;

const REACH = 100; // squares of the height map to either side of the camera
const AGAIN = 2500; // metres moved before it is laid out anew
const LOADED = 4600; // tiles nearer than this will be there before that happens
const REACH_RAIL = 1000; // and this much further the land is still kept below the rails
const SINK = 48; // also under the tunnels, which are seen without the city above them
const SHORE = 1.2;

const hash = (i, j) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
};
/** heights on the grid of the height map, seen from (x, y): pure, so that tests can look at them */
export function rangeHeight({ dem, data, have, index, x, y }) {
  const raw = (i, j) => data[Math.max(0, Math.min(dem.ny - 1, j)) * dem.nx + Math.max(0, Math.min(dem.nx - 1, i))] / 10;
  const tiled = (px, py) => {
    const [a, b] = [Math.floor(px / TILE), Math.floor(py / TILE)];
    return have.has(`${a}_${b}`) && Math.hypot((a + 0.5) * TILE - x, (b + 0.5) * TILE - y) < LOADED;
  };
  return (i, j) => {
    const [px, py] = [dem.x0 + i * dem.d, dem.y0 + j * dem.d];
    const v = raw(i, j);
    const d = dem.d;
    const near = [tiled(px, py), tiled(px + d, py), tiled(px - d, py), tiled(px, py + d), tiled(px, py - d)];
    let h = v < SHORE ? -2 : v;
    if (near.every(Boolean)) h -= SINK;
    else if (near.some(Boolean)) h -= 1.5;
    else if (v > 40) h += hash(i, j) * Math.min(26, Math.hypot(raw(i + 1, j) - raw(i - 1, j), raw(i, j + 1) - raw(i, j - 1)) * 0.13); // spurs and gullies the map is too coarse for
    if (Math.hypot(px - x, py - y) < LOADED + REACH_RAIL) index?.near(px, py, d * 1.6, (_, rail) => (h = Math.min(h, rail - 6))); // never above the rails
    return h;
  };
}
export class Ranges {
  /** @param {() => Promise<void>} turn waits for a frame of its own */
  constructor(group, { dem, index, turn }) {
    Object.assign(this, { group, dem, index, turn });
    this.mat = rangeMaterial();
  }
  ready(data, have) {
    Object.assign(this, { data, have });
  }
  /** @param {number} x @param {number} y the camera @param {string} [gone] which tiles do not come: the land is laid out anew when that changes */
  update(x, y, gone = '') {
    if (this.busy || !this.data || (this.at && this.gone === gone && Math.hypot(this.at[0] - x, this.at[1] - y) < AGAIN)) return;
    this.busy = true;
    const first = !this.at;
    this.at = [x, y];
    this.gone = gone;
    this.build(x, y, first).finally(() => (this.busy = false));
  }
  async build(x, y, first) {
    const { dem } = this;
    const [ci, cj] = [Math.round((x - dem.x0) / dem.d), Math.round((y - dem.y0) / dem.d)];
    const z = rangeHeight({ dem, data: this.data, have: this.have, index: this.index, x, y });
    const W = REACH * 2 + 3;
    const H = new Float32Array(W * W);
    const slow = (row) => (!first && row % 12 === 0 ? this.turn() : null);
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) H[j * W + i] = z(ci - REACH - 1 + i, cj - REACH - 1 + j);
      await slow(j);
    }
    const m = new Mesher(dem.x0 + ci * dem.d, dem.y0 + cj * dem.d);
    const run = 2 * dem.d;
    const N = REACH * 2 + 1;
    for (let j = 1; j <= N; j++) {
      for (let i = 1; i <= N; i++) {
        const k = j * W + i;
        const [gx, gy] = [H[k + 1] - H[k - 1], H[k + W] - H[k - W]];
        const l = Math.hypot(gx, gy, run);
        m.vert(dem.x0 + (ci - REACH - 1 + i) * dem.d, dem.y0 + (cj - REACH - 1 + j) * dem.d, H[k], -gx / l, -gy / l, run / l, [1, 1, 1]);
        if (i === N || j === N) continue;
        const a = (j - 1) * N + i - 1;
        if ((i + j) % 2) m.i.push(a, a + 1, a + N + 1, a, a + N + 1, a + N);
        else m.i.push(a, a + 1, a + N, a + 1, a + N + 1, a + N);
      }
      await slow(j);
    }
    const old = this.mesh;
    this.mesh = m.mesh(this.mat, { receive: false });
    this.group.add(this.mesh);
    if (!old) return;
    this.group.remove(old);
    dispose(old);
  }
}
