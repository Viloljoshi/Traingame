// Collects the walls, roofs and fittings of many buildings into one mesh for the shader in kit/facade.js.
import * as THREE from 'three';
import { Mesher } from './mesher.js';

const tmp = new THREE.Color();
const seen = new Map();
export const rgb = (hex) => {
  if (!seen.has(hex)) seen.set(hex, tmp.set(hex).toArray());
  return seen.get(hex);
};
export const middle = (P) => [0, 1].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length);
/** the outline drawn in by about d metres towards its middle (negative: out) */
export function inset(P, d) {
  const [x, y] = middle(P);
  const r = P.reduce((s, p) => s + Math.hypot(p[0] - x, p[1] - y), 0) / P.length || 1;
  const k = Math.max(0.15, 1 - d / r);
  return P.map((p) => [x + (p[0] - x) * k, y + (p[1] - y) * k]);
}
/** n corners round a middle */
export const ngon = (x, y, r, n, turn = 0) =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI + turn) * r, y + Math.sin((i / n) * 2 * Math.PI + turn) * r]);
export const sidesOf = (P) =>
  P.map((p, i) => {
    const q = P[(i + 1) % P.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 0.01;
    const [tx, ty] = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    return { p, q, L, tx, ty, nx: ty, ny: -tx, yaw: Math.atan2(ty, tx) };
  });

export class Shell extends Mesher {
  constructor(x, y) {
    super(x, y);
    Object.assign(this, { w: [], t: [], tone: [0, 0, 0] });
  }
  vert(x, y, z, nx, ny, nz, col, u, v) {
    const k = super.vert(x, y, z, nx, ny, nz, col, u, v);
    this.w.push(...(this.wall || [x - this.ox + y - this.oy, z, 0, -1]));
    this.t.push(...this.tone);
    return k;
  }
  /** upright walls along a closed outline. @param {number} kind see KIND, @param {{base?: number, seed?: number, out?: number[][]}} [o] base: height of the street; out: another outline at the top */
  walls(P, z0, z1, kind, hex, { base = z0, seed = 0, out = P } = {}) {
    const col = rgb(hex);
    let run = 0;
    sidesOf(P).forEach(({ p, q, L, nx, ny }, i) => {
      const [a, b] = [out[i], out[(i + 1) % P.length]];
      const at = [[p, z0, 0], [q, z0, L], [b, z1, L], [a, z1, 0]]; // prettier-ignore
      const k = at.map(([v, z, s]) => {
        this.wall = [run + s, z - base, seed, kind];
        return this.vert(v[0], v[1], z, nx, ny, 0, col);
      });
      this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
      run += L;
    });
    this.wall = null;
    return this;
  }
  lid(P, z, hex) {
    const col = rgb(hex);
    const k = P.map((p) => this.vert(p[0], p[1], z, 0, 0, 1, col));
    for (const t of THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(...p)), [])) this.i.push(k[t[0]], k[t[1]], k[t[2]]); // prettier-ignore
    return this;
  }
  /** a ledge or parapet: a ring standing d metres proud */
  ring(P, z, h, d, hex) {
    const O = inset(P, -d);
    this.walls(O, z, z + h, -1, hex);
    return this.lid(O, z + h, hex);
  }
  /** round thing turned about its axis: [[radius, height], ...] from the bottom up */
  turned(x, y, z, prof, n, hex, turn = 0) {
    const col = rgb(hex);
    for (let j = 0; j + 1 < prof.length; j++) {
      const [[r0, h0], [r1, h1]] = [prof[j], prof[j + 1]];
      const l = Math.hypot(r1 - r0, h1 - h0) || 1;
      const base = this.p.length / 3;
      for (let i = 0; i <= n; i++) {
        const [c, s] = [Math.cos((i / n) * 2 * Math.PI + turn), Math.sin((i / n) * 2 * Math.PI + turn)];
        const [no, nz] = [(h1 - h0) / l, (r0 - r1) / l];
        this.vert(x + c * r0, y + s * r0, z + h0, c * no, s * no, nz, col);
        this.vert(x + c * r1, y + s * r1, z + h1, c * no, s * no, nz, col);
      }
      for (let i = 0; i < n; i++) {
        const a = base + i * 2;
        this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    return this;
  }
  dome(x, y, z, r, hex, { n = 14, tall = 1, tip = 0.3 } = {}) {
    const prof = Array.from({ length: 7 }, (_, i) => [r * Math.cos((i / 6) * 1.5), r * tall * Math.sin((i / 6) * 1.5)]);
    return this.turned(x, y, z, [...prof, [0.12, r * tall], [0.05, r * (tall + tip)]], n, hex);
  }
  built(mat, cast) {
    const m = this.mesh(mat, { cast });
    m.geometry.deleteAttribute('uv');
    m.geometry.setAttribute('wall', new THREE.Float32BufferAttribute(this.w, 4));
    m.geometry.setAttribute('tone', new THREE.Float32BufferAttribute(this.t, 3));
    m.geometry.computeBoundingSphere();
    return m;
  }
}
