// Draws long shapes whose width changes along the way, as the two tracks of a line draw apart and together.
import { Mesher } from './mesher.js';
import * as THREE from 'three';

const colours = new Map();
export const rgbOf = (hex) => {
  if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex).toArray());
  return colours.get(hex);
};
export class Lofter extends Mesher {
  /**
   * Pulls an open outline along a line. Points of the outline are `[k, c, h]`: k times half the track distance plus c metres to the left, h metres over the rail.
   * Going left the shape faces up, going down it faces left.
   * @param {{x: number, y: number, z: number, tx: number, ty: number, half: number, d: number}[]} S places along the line, d metres from its start
   * @param {number[][]} shape, @param {string|string[]} hex one colour, or one for each side
   * @param {{u?: number[], v?: number, high?: (s: object, h: number) => number}} [o] u at each point, metres of the texture along the line, a height worked out for each place
   */
  loft(S, shape, hex, { u, v = 1, high } = {}) {
    for (let k = 0; k + 1 < shape.length; k++) {
      const col = rgbOf(Array.isArray(hex) ? hex[k] : hex);
      const base = this.p.length / 3;
      for (const s of S) {
        const [a, b] = [shape[k], shape[k + 1]].map(([m, c, h]) => [m * s.half + c, high ? high(s, h) : h]);
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [no, nh] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        for (const [q, uu] of [
          [a, u ? u[k] : 0],
          [b, u ? u[k + 1] : 1],
        ])
          this.vert(s.x - s.ty * q[0], s.y + s.tx * q[0], s.z + q[1], -s.ty * no, s.tx * no, nh, col, uu, s.d / v);
      }
      for (let j = 0; j + 1 < S.length; j++) {
        const a = base + j * 2;
        this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  /** upright column with n sides, r0 wide at the bottom and r1 at the top */
  column(x, y, z0, z1, r0, r1, n, hex) {
    const col = rgbOf(hex);
    const base = this.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const [c, s] = [Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI)];
      this.vert(x + c * r0, y + s * r0, z0, c, s, 0, col);
      this.vert(x + c * r1, y + s * r1, z1, c, s, 0, col);
    }
    for (let i = 0; i < n; i++) {
      const a = base + i * 2;
      this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
}
