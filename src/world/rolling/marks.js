// Lays signs from the sheet (sheet.js) on the skin of a car: on the flat of the side, or bent round the nose.
import * as THREE from 'three';
import { signSheet } from './sheet.js';
import { KIND, pen } from './shape.js';

const LIFT = 0.004;

export class Marks {
  constructor() {
    Object.assign(this, { p: [], n: [], c: [], m: [], u: [], k: [], i: [] });
  }
  get empty() {
    return !this.i.length;
  }
  /**
   * @param {(u: number, v: number) => {p: number[], n: number[]}} on place and normal for u, v in 0..1 (left to right, bottom to top)
   * @param {string} name sign, @param {object} q pen: tint, and kind 1 if it wears off
   * @param {{nu?: number, nv?: number, digit?: number, lift?: number, part?: number[]}} o steps across and up, which digit of the unit number it is
   */
  lay(on, name, q, { nu = 1, nv = 1, digit = 0, lift = LIFT, part = [0, 1] } = {}) {
    const { digit: dw, uv } = signSheet();
    const r = uv(name);
    const u1 = digit ? r.u0 + dw : r.u0 + (r.u1 - r.u0) * part[1];
    const u0 = digit ? r.u0 : r.u0 + (r.u1 - r.u0) * part[0];
    const base = this.p.length / 3;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const { p, n } = on(i / nu, j / nv);
        this.p.push(p[0] + n[0] * lift, p[2] + n[2] * lift, -(p[1] + n[1] * lift));
        this.n.push(n[0], n[2], -n[1]);
        this.c.push(...q.c, 255);
        this.m.push(...q.m);
        this.u.push(u0 + ((u1 - u0) * i) / nu, r.v0 + ((r.v1 - r.v0) * j) / nv);
        this.k.push(digit);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i;
        this.i.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
      }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const f = (list, n) => new THREE.BufferAttribute(new Float32Array(list), n);
    g.setAttribute('position', f(this.p, 3));
    g.setAttribute('normal', f(this.n, 3));
    g.setAttribute('uv', f(this.u, 2));
    g.setAttribute('slot', f(this.k, 1));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true));
    g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(this.m), 4, true));
    g.setIndex(this.i);
    return g;
  }
}
/** paint that wears off, and signs that do not */
export const ink = (hex) => pen(hex, 0.5, 0, 1);
/** dirt laid over the paint: nothing on a new train, all of it on an old one */
export const dirt = pen('#17110b', 0.9, 0, KIND.frame);
export const sign = pen('#ffffff', 0.45, 0, 0);

/** the lettering of a rake's unit number: `before`, which never changes, four digits and, on the sides, the letter of the car */
export function number(M, on, q, { digits = 4, letter = null, nv = 1, set = 'digits', before = '' } = {}) {
  const n = before.length + digits + (letter ? 1 : 0);
  [...before].forEach((d, i) => M.lay((u, v) => on((i + u) / n, v), set, q, { nv, part: [d / 10, (+d + 1) / 10] }));
  for (let i = 0; i < n - before.length; i++) {
    const cell = (u, v) => on((before.length + i + u) / n, v);
    if (i < digits) M.lay(cell, set, q, { digit: 5 - digits + i, nv });
    else M.lay(cell, `letter${letter}`, q, { nv });
  }
}

/** the same sheet of markings for something turned half round, such as the rear cab of a locomotive */
export const onTurned = (M) => ({
  lay: (on, ...rest) =>
    M.lay(
      (u, v) => {
        const { p, n } = on(u, v);
        return { p: [-p[0], -p[1], p[2]], n: [-n[0], -n[1], n[2]] };
      },
      ...rest,
    ),
});
