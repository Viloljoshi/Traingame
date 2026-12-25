// Shoots rays at triangles. Small enough to run over a whole cab in a test: a tree of boxes keeps it quick.
const LEAF = 6;

/** @param {number[]} p positions @param {number[]} ix corners of the triangles */
export class Soup {
  constructor(p, ix) {
    this.p = p;
    this.ix = ix;
    const n = ix.length / 3;
    this.order = Uint32Array.from({ length: n }, (_, i) => i);
    this.mid = new Float64Array(n * 3);
    this.lo = new Float64Array(n * 3);
    this.hi = new Float64Array(n * 3);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) {
        const v = [0, 1, 2].map((c) => p[ix[i * 3 + c] * 3 + k]);
        this.lo[i * 3 + k] = Math.min(...v);
        this.hi[i * 3 + k] = Math.max(...v);
        this.mid[i * 3 + k] = (v[0] + v[1] + v[2]) / 3;
      }
    this.root = this.branch(0, n);
  }
  branch(a, b) {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = a; i < b; i++)
      for (let k = 0; k < 3; k++) {
        box[k] = Math.min(box[k], this.lo[this.order[i] * 3 + k]);
        box[k + 3] = Math.max(box[k + 3], this.hi[this.order[i] * 3 + k]);
      }
    if (b - a <= LEAF) return { box, a, b };
    const ax = [0, 1, 2].sort((p, q) => box[q + 3] - box[q] - (box[p + 3] - box[p]))[0];
    this.order.subarray(a, b).sort((p, q) => this.mid[p * 3 + ax] - this.mid[q * 3 + ax]);
    const m = (a + b) >> 1;
    return { box, l: this.branch(a, m), r: this.branch(m, b) };
  }
  /**
   * everything a ray meets, nearest first
   * @param {number[]} o start @param {number[]} d direction @param {boolean} both also count triangles seen from behind
   * @returns {{t: number, tri: number}[]}
   */
  hits(o, d, both = false) {
    const out = [];
    const inv = d.map((v) => 1 / (v || 1e-12));
    const todo = [this.root];
    while (todo.length) {
      const q = todo.pop();
      if (!enters(q.box, o, inv)) continue;
      if (q.l) {
        todo.push(q.l, q.r);
        continue;
      }
      for (let i = q.a; i < q.b; i++) {
        const t = this.meet(this.order[i], o, d, both);
        if (t > 1e-6) out.push({ t, tri: this.order[i] });
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }
  meet(i, o, d, both) {
    const { p, ix } = this;
    const [a, b, c] = [ix[i * 3] * 3, ix[i * 3 + 1] * 3, ix[i * 3 + 2] * 3];
    const [e1x, e1y, e1z] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const [e2x, e2y, e2z] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const [hx, hy, hz] = [d[1] * e2z - d[2] * e2y, d[2] * e2x - d[0] * e2z, d[0] * e2y - d[1] * e2x];
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (both ? Math.abs(det) < 1e-14 : det < 1e-14) return -1; // seen from behind, or edge on
    const [sx, sy, sz] = [o[0] - p[a], o[1] - p[a + 1], o[2] - p[a + 2]];
    const u = (sx * hx + sy * hy + sz * hz) / det;
    if (u < -1e-9 || u > 1 + 1e-9) return -1;
    const [qx, qy, qz] = [sy * e1z - sz * e1y, sz * e1x - sx * e1z, sx * e1y - sy * e1x];
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < -1e-9 || u + v > 1 + 1e-9) return -1;
    return (e2x * qx + e2y * qy + e2z * qz) / det;
  }
}
function enters(box, o, inv) {
  let [near, far] = [0, Infinity];
  for (let k = 0; k < 3; k++) {
    const [a, b] = [(box[k] - o[k]) * inv[k], (box[k + 3] - o[k]) * inv[k]];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far + 1e-9;
}
/** n directions spread evenly over the whole sphere */
export const sphere = (n) =>
  Array.from({ length: n }, (_, i) => {
    const z = 1 - (2 * i + 1) / n;
    const a = i * 2.399963229728653;
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(a), r * Math.sin(a), z];
  });
