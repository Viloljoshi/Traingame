// Houses and side streets of the city tiles, so that no stall stands in a wall or in the mouth of a lane.
import { Clear } from './clear.js';

const TILE = 1000;
const PATIENCE = 30000; // ms
const TRUNK = 0.3; // metres from the middle of a tree
const MOUTH = 0.6; // metres kept free beside a side street

/** adds what one tile holds. @param {{b?: number[][], f?: number[], r?: number[][]}} d a file of public/metro/world, @param {number} X, @param {number} Y its corner */
export function tileInto(d, X, Y, clear) {
  const wall = (ax, ay, bx, by, half) => clear.box((ax + bx) / 2, (ay + by) / 2, Math.atan2(by - ay, bx - ax), Math.hypot(bx - ax, by - ay) / 2, half);
  for (const b of d.b || []) {
    const n = b.length;
    for (let i = 4; i + 1 < n; i += 2) {
      const j = i + 3 < n ? i + 2 : 4;
      wall(X + b[i] / 10, Y + b[i + 1] / 10, X + b[j] / 10, Y + b[j + 1] / 10, 0.4);
    }
  }
  const f = d.f || [];
  for (let i = 0; i + 8 < f.length; i += 9) clear.box(X + f[i + 1] / 10, Y + f[i + 2] / 10, f[i + 7] / 100, f[i + 4] / 20, f[i + 5] / 20);
  for (const r of d.r || []) for (let i = 2; i + 3 < r.length; i += 2) wall(X + r[i] / 10, Y + r[i + 1] / 10, X + r[i + 2] / 10, Y + r[i + 3] / 10, r[0] / 20 + MOUTH);
}
/** one wall between two places on the map */
const wallInto = (clear, a, b) => clear.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 0.4);
/** trunks of the trees: people walk round them too. @param {number[]} t five numbers a tree, the first two its place in decimetres */
export function treesInto(t, X, Y, clear) {
  for (let i = 0; i + 4 < t.length; i += 5) clear.box(X + t[i] / 10, Y + t[i + 1] / 10, 0, TRUNK, TRUNK);
}
export class Town {
  clear = new Clear();
  trees = new Clear();
  tiles = new Map();
  /** @param {string} base address of the page's files, as in data.base; without it there are no houses to mind; @param {(x: number, y: number) => number[][][]} [outlines] of the towers in the tile with this corner */
  constructor(base, outlines = () => []) {
    this.outlines = outlines;
    this.base = base;
  }
  /** is the town round a place known? Asks for what is missing */
  ready(x, y) {
    if (this.base === undefined) return true;
    let all = true;
    for (const [dx, dy] of [
      [-30, -30],
      [30, -30],
      [-30, 30],
      [30, 30],
    ]) {
      const [i, j] = [Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE)];
      const k = `${i}_${j}`;
      if (!this.tiles.has(k)) this.load(k, i * TILE, j * TILE);
      all &&= this.tiles.get(k);
    }
    return all;
  }
  async load(k, X, Y) {
    this.tiles.set(k, false);
    try {
      const r = await fetch(`${this.base}metro/world/${k}.json`, { signal: AbortSignal.timeout(PATIENCE) });
      if (r.ok) {
        const d = await r.json();
        tileInto(d, X, Y, this.clear);
        for (const P of this.outlines(X, Y)) P.forEach((p, i) => wallInto(this.clear, p, P[(i + 1) % P.length]));
        treesInto(d.t || [], X, Y, this.trees);
      }
    } catch {
      // without the tile the city itself is missing here, and City says so
    }
    this.tiles.set(k, true);
  }
  hit(x, y, r) {
    return this.clear.hit(x, y, r) || this.trees.hit(x, y, r);
  }
}
