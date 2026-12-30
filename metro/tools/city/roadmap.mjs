// The carriageways as they are drawn, to the decimetre: how deep does something round stand in one?
import { Hash } from './hash.mjs';

export const MEDIAN = 1.5; // metres that a two-way road under a viaduct leaves free on both sides of its middle; sim/traffic.js counts with the same number
const REACH = 26; // half the longest piece of road, half the widest road and the largest disc

export class RoadMap {
  /** @param {{P: number[][], w: number[]|number, one: boolean, mid?: boolean[]}[]} list roads; mid[i]: the viaduct stands in the middle of the piece from i on */
  constructor(list) {
    this.parts = new Hash(40);
    for (const c of list) c.P.forEach((p, i) => c.P[i + 1] && this.put(p, c.P[i + 1], c.w[i] ?? c.w, !!(c.mid?.[i] && c.mid[i + 1])));
  }
  put(a, b, w, mid) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) return;
    const n = Math.max(1, Math.ceil(l / 24));
    for (let k = 0; k < n; k++) {
      const p = [0, 1].map((q) => a[q] + ((b[q] - a[q]) * k) / n);
      this.parts.add(...p, { x: p[0], y: p[1], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, l: l / n, half: w / 2, mid });
    }
  }
  /** @returns {number} metres by which a disc reaches onto a carriageway; negative: how far it keeps away, at least -9 */
  deep(x, y, r = 0) {
    let most = -9;
    this.parts.near(x, y, REACH + 9, (q) => {
      const [dx, dy] = [x - q.x, y - q.y];
      const u = Math.max(0, Math.min(q.l, dx * q.tx + dy * q.ty));
      const v = Math.hypot(dx - u * q.tx, dy - u * q.ty);
      const deep = r + q.half - v;
      most = Math.max(most, q.mid ? Math.min(deep, v + r - MEDIAN) : deep);
    });
    return most;
  }
}
