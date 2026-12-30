/** Things on a plane, found by place. */
export class Hash {
  constructor(size) {
    this.size = size;
    this.cells = new Map();
  }
  add(x, y, v) {
    const k = Math.floor(x / this.size) * 1e5 + Math.floor(y / this.size);
    const a = this.cells.get(k);
    if (a) a.push(v);
    else this.cells.set(k, [v]);
  }
  /** everything in the squares within r of a place, and a little more */
  near(x, y, r, f) {
    const c = this.size;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++)
      for (let j = Math.floor((y - r) / c); j <= Math.floor((y + r) / c); j++) for (const v of this.cells.get(i * 1e5 + j) || []) f(v);
  }
  /** @returns {{d: number, v: object}|null} the nearest thing that has an x and a y */
  nearest(x, y, r) {
    let [d, best] = [r * r, null];
    this.near(x, y, r, (v) => {
      const q = (v.x - x) ** 2 + (v.y - y) ** 2;
      if (q < d) [d, best] = [q, v];
    });
    return best && { d: Math.sqrt(d), v: best };
  }
}
