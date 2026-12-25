// Builds one car as a single mesh: every vertex carries its colour and its surface (roughness, metal, shade, what it is),
// so a whole coach with paint, rubber, steel, lamps and saloon is drawn in one go with one material (see materials.js).
// Car space: x forward, y to the left, z up from the rail top, metres.
import * as THREE from 'three';

/** what a surface is, for the shader: plain fittings, weathered body paint, saloon lining, dusty underframe, lamps by circuit */
export const KIND = { plain: 0, paint: 1, saloon: 2, frame: 3, head: 10, marker: 11, tail: 12, flash: 13, tube: 14, panto: 20 };

const probe = new THREE.Color();
const bytes = new Map();
/** sRGB bytes of a css colour */
const rgb = (hex) => {
  let c = bytes.get(hex);
  if (!c) {
    const n = probe.set(hex).getHex(THREE.SRGBColorSpace);
    bytes.set(hex, (c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  }
  return c;
};
const pens = new Map();
/** a surface to draw with: colour, roughness, metalness, kind and how much daylight reaches it (1 all) */
export function pen(hex, rough = 0.5, metal = 0, kind = KIND.plain, ao = 1) {
  const key = `${hex}|${rough}|${metal}|${kind}|${ao}`;
  let p = pens.get(key);
  if (!p) pens.set(key, (p = { c: rgb(hex), m: [Math.round(rough * 255), Math.round(metal * 255), Math.round(ao * 255), kind] }));
  return p;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const m = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
export const vec = { sub, add, cross, unit };
/** two directions square to d and to each other */
function frame(d) {
  const s = unit(cross(Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], d));
  return [s, cross(d, s)];
}

export class Shape {
  /** round: share of the segments round bars and lamps get; less for the versions seen from further off */
  constructor(round = 1) {
    Object.assign(this, { p: [], n: [], c: [], m: [], i: [], k: [], t: null, round });
    this.use(pen('#808080'));
  }
  get triangles() {
    return this.i.length / 3;
  }
  /** choose the surface for what is drawn next */
  use(q) {
    this.q = q;
    return this;
  }
  /** draw something moved to (x, y, z) and, with sx or sy -1, mirrored front to back or left to right */
  at(x, y, z, sx, sy, draw) {
    const o = this.t;
    this.t = o ? { x: o.x + x * o.sx, y: o.y + y * o.sy, z: o.z + z, sx: sx * o.sx, sy: sy * o.sy } : { x, y, z, sx, sy };
    draw(this);
    this.t = o;
  }
  /** the same thing on both sides of the car */
  both(draw) {
    this.at(0, 0, 0, 1, 1, draw);
    this.at(0, 0, 0, 1, -1, draw);
  }
  /** `along` is the place on the unrolled skin in metres, for the weathering; fittings take a slanting measure that never stands still */
  v(p, n, along) {
    const t = this.t;
    let [x, y, z] = p;
    let [nx, ny] = n;
    if (t) {
      x = t.x + x * t.sx;
      y = t.y + y * t.sy;
      z += t.z;
      nx *= t.sx;
      ny *= t.sy;
    }
    this.p.push(x, z, -y);
    this.n.push(nx, n[2], -ny);
    const { c, m } = this.q;
    this.c.push(c[0], c[1], c[2]);
    this.m.push(m[0], m[1], m[2], m[3]);
    this.k.push(along ?? x * 0.8 + y * 0.6);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    if (this.t && this.t.sx * this.t.sy < 0) this.i.push(a, c, b);
    else this.i.push(a, b, c);
  }
  /** flat convex face, corners anticlockwise seen from outside */
  poly(pts, n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])))) {
    const k = pts.map((p) => this.v(p, n));
    for (let j = 1; j + 1 < k.length; j++) this.tri(k[0], k[j], k[j + 1]);
  }
  /** convex face whose corners have their own normals, and perhaps their own places on the unrolled skin */
  smooth(pts, ns, along) {
    const k = pts.map((p, j) => this.v(p, ns[j], along?.[j]));
    for (let j = 1; j + 1 < k.length; j++) this.tri(k[0], k[j], k[j + 1]);
  }
  /** box centred on (x, y), standing on z; `bevel` takes off the edges */
  box(x, y, z, l, w, h, bevel = 0) {
    const X = l / 2;
    const Y = w / 2;
    const b = Math.min(bevel, X * 0.9, Y * 0.9, h * 0.45);
    const P = (i, j, k, a = 0, c = 0, e = 0) => [x + i * (X - a), y + j * (Y - c), z + h / 2 + k * (h / 2 - e)];
    const face = (n, f) => {
      const c = [f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)];
      const flip = cross(sub(c[1], c[0]), sub(c[2], c[0])).reduce((s, q, i) => s + q * n[i], 0) < 0;
      this.poly(flip ? c.reverse() : c, n);
    };
    for (const s of [-1, 1]) {
      face([s, 0, 0], (a, c) => P(s, a, c, 0, b, b));
      face([0, s, 0], (a, c) => P(a, s, c, b, 0, b));
      face([0, 0, s], (a, c) => P(a, c, s, b, b, 0));
    }
    if (!b) return;
    const r = Math.SQRT1_2;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        face([i * r, j * r, 0], (a, c) => (a < 0 ? P(i, j, c, 0, b, b) : P(i, j, c, b, 0, b)));
        face([i * r, 0, j * r], (a, c) => (a < 0 ? P(i, c, j, 0, b, b) : P(i, c, j, b, b, 0)));
        face([0, i * r, j * r], (a, c) => (a < 0 ? P(c, i, j, b, 0, b) : P(c, i, j, b, b, 0)));
      }
  }
  /** round bar or cone from a to b; r is one radius or [at a, at b]; caps: 0 open, 1 far end, 2 both */
  tube(a, b, r, n = 8, caps = 2) {
    const d = unit(sub(b, a));
    const [r0, r1] = Array.isArray(r) ? r : [r, r];
    const len = Math.hypot(...sub(b, a));
    const slope = (r0 - r1) / len;
    this.turn(
      a,
      d,
      [
        ...(caps > 1 ? [[0, 0, -1, 0]] : []),
        ...(caps > 1 ? [[0, r0, -1, 0]] : []),
        null,
        [0, r0, slope, 1],
        [len, r1, slope, 1],
        null,
        ...(caps > 0 ? [[len, r1, 1, 0]] : []),
        ...(caps > 0 ? [[len, 0, 1, 0]] : []),
      ],
      n,
    );
  }
  /** body turned about an axis: rows of [along, radius, normal along, normal outwards, surface if it changes]; null starts a new surface (a sharp edge) */
  turn(a, dir, rows, sides = 16) {
    const n = Math.max(5, Math.round(sides * this.round));
    const d = unit(dir);
    const [s, t] = frame(d);
    let before = null;
    for (const row of rows) {
      if (!row) {
        before = null;
        continue;
      }
      const [x, r, na, nr, own] = row;
      if (own) this.use(own);
      const m = Math.hypot(na, nr) || 1;
      const ring = [];
      for (let i = 0; i <= n; i++) {
        const w = (i / n) * 6.283185;
        const cw = Math.cos(w);
        const sw = Math.sin(w);
        const o = [s[0] * cw + t[0] * sw, s[1] * cw + t[1] * sw, s[2] * cw + t[2] * sw];
        ring.push(
          this.v(
            [a[0] + d[0] * x + o[0] * r, a[1] + d[1] * x + o[1] * r, a[2] + d[2] * x + o[2] * r],
            [(o[0] * nr + d[0] * na) / m, (o[1] * nr + d[1] * na) / m, (o[2] * nr + d[2] * na) / m],
          ),
        );
      }
      if (before)
        for (let i = 0; i < n; i++) {
          if (before.r > 0) this.tri(before.ring[i], before.ring[i + 1], ring[i + 1]);
          if (r > 0) this.tri(before.ring[i], ring[i + 1], ring[i]);
        }
      before = { ring, r };
    }
  }
  /** like `turn`, but from plain [along, radius] points; edges sharper than about 35 degrees stay sharp */
  lathe(a, dir, pts, n = 16) {
    const seg = pts.slice(1).map((q, i) => unit([-(q[1] - pts[i][1]), q[0] - pts[i][0], 0]));
    const rows = [];
    pts.forEach((q, i) => {
      const [u, w] = [seg[i - 1], seg[i]];
      if (u && w && u[0] * w[0] + u[1] * w[1] > 0.8) rows.push([q[0], q[1], u[0] + w[0], u[1] + w[1]]);
      else {
        if (u) rows.push([q[0], q[1], u[0], u[1]]);
        if (u && w) rows.push(null);
        if (w) rows.push([q[0], q[1], w[0], w[1]]);
      }
    });
    this.turn(a, dir, rows, n);
  }
  /** round pipe bent along points; sq gives a flat oval by squeezing the second direction */
  pipe(pts, r, sides = 6, caps = true) {
    const n = Math.max(3, Math.round(sides * this.round));
    let side = null;
    let before = null;
    const last = pts.length - 1;
    pts.forEach((p, i) => {
      const d = unit(sub(pts[Math.min(last, i + 1)], pts[Math.max(0, i - 1)]));
      if (!side) [side] = frame(d);
      side = unit(add(side, d, -(side[0] * d[0] + side[1] * d[1] + side[2] * d[2])));
      const up = cross(d, side);
      const ring = [];
      const pos = [];
      for (let k = 0; k <= n; k++) {
        const w = (k / n) * 6.283185;
        const o = add([side[0] * Math.cos(w), side[1] * Math.cos(w), side[2] * Math.cos(w)], up, Math.sin(w));
        pos.push(add(p, o, r));
        ring.push(this.v(pos[k], o));
      }
      if (before)
        for (let k = 0; k < n; k++) {
          this.tri(before[k], before[k + 1], ring[k + 1]);
          this.tri(before[k], ring[k + 1], ring[k]);
        }
      if (caps && (i === 0 || i === last)) this.poly(i ? pos.slice(0, n) : pos.slice(0, n).reverse(), i ? d : [-d[0], -d[1], -d[2]]);
      before = ring;
    });
  }
  /** square bar between two points: cheap rods, w across and h the other way */
  bar(a, b, w, h = w) {
    const d = unit(sub(b, a));
    const [s, u] = frame(d);
    const at = (o, i, j) => add(add(o, s, (i * w) / 2), u, (j * h) / 2);
    const C = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [C[i], C[(i + 1) % 4]];
      this.poly([at(a, ...p), at(a, ...q), at(b, ...q), at(b, ...p)]);
    }
    this.poly(C.map((c) => at(b, ...c)));
    this.poly(C.map((c) => at(a, ...c)).reverse());
  }
  /** profile of [y, z] points drawn out along x from x0 to x1; round: neighbouring faces share their shading */
  extrude(prof, x0, x1, { round = false, closed = false, ends = false } = {}) {
    const n = prof.length;
    const seg = prof.map((p, i) => {
      const q = prof[(i + 1) % n];
      return unit([0, -(q[1] - p[1]), q[0] - p[0]]);
    });
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b] = [prof[i], prof[(i + 1) % n]];
      const own = seg[i];
      const mix = (o) => (round && o && o[1] * own[1] + o[2] * own[2] > 0.5 ? unit(add(own, o)) : own);
      const na = mix(i > 0 || closed ? seg[(i - 1 + n) % n] : null);
      const nb = mix(i < n - 2 || closed ? seg[(i + 1) % n] : null);
      this.smooth(
        [
          [x0, ...a],
          [x1, ...a],
          [x1, ...b],
          [x0, ...b],
        ],
        [na, na, nb, nb],
      );
    }
    if (!ends) return;
    this.poly(prof.map((p) => [x1, ...p]).reverse(), [1, 0, 0]);
    this.poly(
      prof.map((p) => [x0, ...p]),
      [-1, 0, 0],
    );
  }
  ball(c, r, n = 10, rows = 6) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r];
    const at = (i, j) => {
      const a = (i / n) * 6.283185;
      const b = (j / rows) * Math.PI;
      return [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), -Math.cos(b)];
    };
    const k = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= n; i++) {
        const o = at(i, j);
        k.push(this.v([c[0] + o[0] * rx, c[1] + o[1] * ry, c[2] + o[2] * rz], unit([o[0] / rx, o[1] / ry, o[2] / rz])));
      }
    const q = n + 1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const a = j * q + i;
        if (j) this.tri(k[a], k[a + 1], k[a + q + 1]);
        if (j < rows - 1) this.tri(k[a], k[a + q + 1], k[a + q]);
      }
  }
  /** coil spring standing on (x, y, z) */
  spring(x, y, z, h, R, r, turns = 4, per = 7) {
    const N = Math.round(turns * per);
    this.pipe(
      Array.from({ length: N + 1 }, (_, i) => {
        const a = (i / per) * 6.283185;
        return [x + Math.cos(a) * R, y + Math.sin(a) * R, z + (h * i) / N];
      }),
      r,
      3,
      false,
    );
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const nv = this.p.length / 3;
    const ns = new Int16Array(nv * 4);
    const cs = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) {
      for (let k = 0; k < 3; k++) {
        ns[i * 4 + k] = Math.round(this.n[i * 3 + k] * 32767);
        cs[i * 4 + k] = this.c[i * 3 + k];
      }
      cs[i * 4 + 3] = 255;
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(ns, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(cs, 4, true));
    g.setAttribute('skinAt', new THREE.BufferAttribute(new Float32Array(this.k), 1));
    g.setAttribute('surf', new THREE.BufferAttribute(new Uint8Array(this.m), 4, true));
    g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    return g;
  }
}
