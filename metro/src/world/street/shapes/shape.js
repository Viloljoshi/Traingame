// A small thing on the street made of plain forms. x along the pavement, y towards the houses, z up from the paving; its middle lies at 0, 0.
import * as THREE from 'three';
import { Lofter } from '../../../kit/loft.js';
import { rng } from '../../../kit/random.js';
import { tileOf } from './sheet.js';

/** what light does with a part at night: nothing, a bulb, a lit panel, goods in the light of a bulb */
export const DARK = 0;
export const BULB = 1;
export const PANEL = 2;
export const WARM = 3;
export const TINTED = 10; // added to the above: the part takes the colour of its instance

export class Shape extends Lofter {
  /** @param {{fine?: boolean, light?: number, seed?: number}} [o] fine: with everything that is seen close by; light: of the parts until lit() says otherwise */
  constructor({ fine = true, light = DARK, seed = 7 } = {}) {
    super(0, 0);
    this.fine = fine;
    this.light = light;
    this.tint = 0;
    this.lamps = [];
    this.white = tileOf('white');
    this.R = rng(seed);
  }
  vert(x, y, z, nx, ny, nz, col, u = 0.5, v = 0.5) {
    this.lamps.push(this.light + this.tint);
    const t = this.picture;
    const w = this.white;
    const [uu, vv] = t ? [t[0] + (t[2] - t[0]) * u, t[1] + (t[3] - t[1]) * v] : [(w[0] + w[2]) / 2, (w[1] + w[3]) / 2];
    return super.vert(x, y, z, nx, ny, nz, col, uu, vv);
  }
  lit(light, f) {
    const before = this.light;
    this.light = light;
    f(this);
    this.light = before;
    return this;
  }
  /** parts in the colour of the instance */
  dyed(f) {
    this.tint = TINTED;
    f(this);
    this.tint = 0;
    return this;
  }
  /** a printed face. a, b, c, d go round from the lower left as one reads it */
  print(name, a, b, c, d, light = this.light) {
    this.picture = tileOf(name);
    this.lit(light, () => this.quad(a, b, c, d, '#ffffff'));
    this.picture = null;
  }
  /** a printed board w wide and h high whose face looks along +y (face 1) or -y (face -1) */
  board(name, x, y, z, w, h, face, light) {
    const e = (w / 2) * face;
    this.print(name, [x + e, y, z], [x - e, y, z], [x - e, y, z + h], [x + e, y, z + h], light);
  }
  /** flat round face looking up */
  disc(x, y, z, r, n, hex) {
    for (let i = 0; i < n; i += 2) {
      const at = (k) => [x + Math.cos((k / n) * 2 * Math.PI) * r, y + Math.sin((k / n) * 2 * Math.PI) * r, z];
      this.quad([x, y, z], at(i), at(i + 1), at(i + 2), hex);
    }
  }
  drum(x, y, z, r0, r1, h, n, hex, lid = hex) {
    this.column(x, y, z, z + h, r0, r1, n, hex);
    this.disc(x, y, z + h, r1, n, lid);
  }
  /** a round fruit or head; n sides, from = the latitude it starts at, in half turns: what lies on something has no underside */
  ball(x, y, z, r, hex, n = 6, flat = 1, from = -0.5) {
    const rings = Math.max(3, n >> 1);
    const at = (i, j) => {
      const [a, b] = [(i / n) * 2 * Math.PI, (from + (j / rings) * (0.5 - from)) * Math.PI];
      return [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
    };
    const col = new THREE.Color(hex).toArray();
    const base = this.p.length / 3;
    for (let j = 0; j <= rings; j++)
      for (let i = 0; i <= n; i++) {
        const [nx, ny, nz] = at(i, j);
        this.vert(x + nx * r, y + ny * r, z + nz * r * flat, nx, ny, nz, col);
      }
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i;
        this.i.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
      }
  }
  /** a pile of round things, l by w metres at its foot */
  heap(x, y, z, l, w, r, hexes) {
    const { R, fine } = this;
    if (!fine) return this.ball(x, y, z, Math.max(l, w) / 2, hexes[0], 6, (Math.min(l, w) / Math.max(l, w)) * 0.8);
    for (let k = 0; ; k++) {
      const [a, b] = [Math.floor((l - k * r * 1.8) / (r * 2)), Math.floor((w - k * r * 1.8) / (r * 2))];
      if (a < 1 || b < 1) return;
      for (let i = 0; i < a; i++)
        for (let j = 0; j < b; j++) {
          if (k && i > 0 && j > 0 && i < a - 1 && j < b - 1 && a > 3) continue; // hidden inside
          const [u, v] = [(i - (a - 1) / 2) * r * 2, (j - (b - 1) / 2) * r * 2];
          this.ball(
            x + u + (R() - 0.5) * r * 0.5,
            y + v + (R() - 0.5) * r * 0.5,
            z + r * 0.8 + k * r * 1.5,
            r * (0.9 + R() * 0.2),
            hexes[Math.floor(R() * hexes.length)],
            5,
          );
        }
    }
  }
  /** leaves round a middle, looking mostly up */
  bush(x, y, z, r, h, n, hexes, size = 0.16) {
    const { R } = this;
    for (let i = 0; i < n; i++) {
      const [a, e] = [R() * 6.283, Math.acos(R() * 1.1 - 0.1)];
      const k = 0.7 + R() * 0.35;
      const d = [Math.cos(a) * Math.sin(e), Math.sin(a) * Math.sin(e), Math.cos(e)];
      const c = [x + d[0] * r * k, y + d[1] * r * k, z + h * 0.35 + d[2] * h * 0.65 * k];
      const [t, s] = [R() * 6.283, size * (0.6 + R() * 0.8)];
      const u = [Math.cos(t) * s, Math.sin(t) * s, (R() - 0.3) * s];
      const v = [-Math.sin(t) * s * 0.6, Math.cos(t) * s * 0.6, (R() - 0.3) * s];
      const col = new THREE.Color(hexes[Math.floor(R() * hexes.length)]).multiplyScalar(0.55 + 0.45 * Math.max(0, d[2]) + R() * 0.15).toArray();
      const at = (p, q) => this.vert(c[0] + u[0] * p + v[0] * q, c[1] + u[1] * p + v[1] * q, c[2] + u[2] * p + v[2] * q, d[0] * 0.5, d[1] * 0.5, 0.75, col);
      const f = [at(-1, 0), at(0, -1), at(1, 0), at(0, 1)];
      this.i.push(f[0], f[1], f[2], f[0], f[2], f[3]);
    }
  }
  /** upright wheel in the plane of x and z; spokes = of a bicycle */
  wheel(x, y, r, wide, { spokes = 0, hub = '#8f9396', n = this.fine ? 14 : 8 } = {}) {
    const at = (i, d, q) => [x + Math.cos((i / n) * 2 * Math.PI) * q, y + d, r + Math.sin((i / n) * 2 * Math.PI) * q];
    const [e, q] = [wide / 2, spokes ? r * 0.88 : r * 0.66];
    for (let i = 0; i < n; i++) {
      this.quad(at(i, e, r), at(i + 1, e, r), at(i + 1, -e, r), at(i, -e, r), '#191a1b');
      for (const s of [1, -1]) {
        const f = [at(i, s * e, q), at(i + 1, s * e, q), at(i + 1, s * e, r), at(i, s * e, r)];
        this.quad(...(s < 0 ? f : f.reverse()), '#1d1e1f');
        if (spokes || i % 2) continue;
        const g = [[x, y + s * e * 0.7, r], at(i, s * e * 0.7, q), at(i + 1, s * e * 0.7, q), at(i + 2, s * e * 0.7, q)];
        this.quad(...(s < 0 ? g : g.reverse()), hub);
      }
    }
    for (let i = 0; i < spokes; i++) this.bar(at((i * n) / spokes, 0, q), at(((i + spokes / 2) * n) / spokes, 0, q), 0.012, hub);
  }
  /** cloth over a stall: corners a, b, c, d round the edge, hanging down a little in the middle, with a flap along the edge */
  tarp(a, b, c, d, { sag = 0.09, flap = 0.14, n = 4 } = {}) {
    const mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
    const at = (u, v) => {
      const p = mix(mix(a, b, u), mix(d, c, u), v);
      p[2] -= sag * 16 * u * (1 - u) * v * (1 - v);
      return p;
    };
    const m = this.fine ? n : 1;
    for (let i = 0; i < m; i++)
      for (let j = 0; j < m; j++) this.quad(at(i / m, j / m), at((i + 1) / m, j / m), at((i + 1) / m, (j + 1) / m), at(i / m, (j + 1) / m), '#ffffff');
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, d],
      [d, a],
    ])
      this.quad([p[0], p[1], p[2] - flap], [q[0], q[1], q[2] - flap], q, p, '#dddddd');
  }
  /** large round sunshade on a pole, in two colours by turns */
  shade(x, y, z, r, h, other = '#f1ece0', n = 8) {
    this.column(x, y, 0, z + h * 0.9, 0.022, 0.022, 5, '#c8ccce');
    const at = (i, k) => [x + Math.cos((i / n) * 6.2832) * r * k, y + Math.sin((i / n) * 6.2832) * r * k, z + h * (1 - k ** 1.7)];
    for (let i = 0; i < n; i++) {
      this.tint = i % 2 ? TINTED : 0;
      const hex = i % 2 ? '#ffffff' : other;
      for (const [p, q] of [
        [0.02, 0.55],
        [0.55, 1],
      ])
        this.quad(at(i, q), at(i + 1, q), at(i + 1, p), at(i, p), hex);
      const [e, f] = [at(i, 1), at(i + 1, 1)];
      this.quad([e[0], e[1], e[2] - 0.13], [f[0], f[1], f[2] - 0.13], f, e, hex);
    }
    this.tint = 0;
  }
  /** outline [x, z] seen from the side, half as wide as `half(z)`: tanks, seats, bodies */
  hull(outline, half, hex) {
    const area = outline.reduce((s, p, i) => s + p[0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * p[1], 0);
    const side = area > 0 ? outline : [...outline].reverse();
    const P = (p, s) => [p[0], s * half(p[1]), p[1]];
    side.forEach((p, i) => {
      const q = side[(i + 1) % side.length];
      this.quad(P(p, -1), P(p, 1), P(q, 1), P(q, -1), hex);
    });
    const tris = THREE.ShapeUtils.triangulateShape(side.map((p) => new THREE.Vector2(...p)), []); // prettier-ignore
    for (const [i, j, k] of tris) {
      this.quad(P(side[i], -1), P(side[j], -1), P(side[k], -1), P(side[k], -1), hex);
      this.quad(P(side[k], 1), P(side[j], 1), P(side[i], 1), P(side[i], 1), hex);
    }
  }
  done() {
    const g = this.geometry();
    g.setAttribute('lamp', new THREE.Float32BufferAttribute(this.lamps, 1));
    return g;
  }
}
