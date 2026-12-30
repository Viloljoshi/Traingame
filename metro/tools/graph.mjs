// Shortest way over a net of mapped lines (tracks or roads), so a metro line follows what is really on the ground.
import { dist } from './geo.mjs';

const CELL = 200;
export class Graph {
  constructor() {
    this.at = new Map();
    this.pts = [];
    this.to = [];
    this.grid = new Map();
  }
  node(p) {
    const k = `${Math.round(p[0] * 5)},${Math.round(p[1] * 5)}`;
    let i = this.at.get(k);
    if (i === undefined) {
      i = this.pts.push(p) - 1;
      this.to.push([]);
      this.at.set(k, i);
      const g = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;
      if (!this.grid.has(g)) this.grid.set(g, []);
      this.grid.get(g).push(i);
    }
    return i;
  }
  /** add a mapped way; long pieces are cut so stations can be reached between corners. `cost` per metre */
  add(line, cost = 1) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]];
      const n = Math.max(1, Math.ceil(dist(a, b) / 40));
      let last = this.node(a);
      for (let k = 1; k <= n; k++) {
        const next = this.node([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
        const L = dist(this.pts[last], this.pts[next]) * cost;
        this.to[last].push([next, L]);
        this.to[next].push([last, L]);
        last = next;
      }
    }
  }
  link(a, b, cost) {
    this.to[a].push([b, cost]);
    this.to[b].push([a, cost]);
  }
  near(p, r) {
    const res = [];
    const n = Math.ceil(r / CELL);
    const [cx, cy] = [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)];
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (const k of this.grid.get(`${cx + i},${cy + j}`) || []) {
          const d = dist(this.pts[k], p);
          if (d < r) res.push([k, d]);
        }
    return res.sort((a, b) => a[1] - b[1]);
  }
  /** route from place a to place b; ends snap to anything within `reach`, at three times the price of travelling */
  route(a, b, reach = 400) {
    const goal = new Map(this.near(b, reach));
    const best = new Map();
    const heap = this.near(a, reach).map(([k, d]) => [d * 3, k, -1]);
    heap.sort((x, y) => x[0] - y[0]);
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[i] = heap[c];
          i = c;
        }
        heap[i] = last;
      }
      return top;
    };
    const push = (v) => {
      let i = heap.push(v) - 1;
      while (i && heap[(i - 1) >> 1][0] > v[0]) {
        heap[i] = heap[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      heap[i] = v;
    };
    let end = null;
    while (heap.length) {
      const [d, k, from] = pop();
      if (k === -2) {
        end = from;
        break;
      }
      if (best.has(k)) continue;
      best.set(k, from);
      if (goal.has(k)) push([d + goal.get(k) * 3, -2, k]);
      for (const [n, L] of this.to[k]) if (!best.has(n)) push([d + L, n, k]);
    }
    if (end === null) return null;
    const res = [];
    for (let k = end; k !== -1; k = best.get(k)) res.push(this.pts[k]);
    return res.reverse();
  }
}
