// Collects everything opaque in a car into one mesh: each corner carries its colour, its surface (roughness, metal, shade) and what it is,
// so paint, steel, rubber, seats and lamps are drawn in one go by one material (materials.js). Axes as in the car frame.
import * as THREE from 'three';

/** what a surface is, for the shader */
export const KIND = {
  plain: 0,
  skin: 1, // side wall: livery bands, ribs, seams
  nose: 2, // front: livery plus the painted front
  saloon: 3, // lit by the ceiling lights
  frame: 4, // dusty underframe
  roof: 5,
  door: 6, // outside of a door leaf: slides
  wheel: 7, // turns round its axle
  tube: 8, // the ceiling lights themselves
  doorIn: 9, // inside of a door leaf: slides, lit by the ceiling lights
  panto: 10, // stretches up to the wire
  farGlass: 11, // window drawn as a plain surface, for the distant version
  doorLamp: 12, // glows while the doors of its side are open
  cab: 13, // inside of the cab, dim
  glass: 14,
  doorGlass: 15,
  screen: 16, // windscreen
};
const MOVING = new Set([KIND.door, KIND.doorIn, KIND.doorGlass]);

const probe = new THREE.Color();
const bytes = new Map();
const rgb = (hex) => {
  if (!bytes.has(hex)) {
    const n = probe.set(hex).getHex(THREE.SRGBColorSpace);
    bytes.set(hex, [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  return bytes.get(hex);
};
/** a surface to draw with: colour, roughness, metalness, kind and how much daylight reaches it (1: all) */
export const pen = (hex, rough = 0.5, metal = 0, kind = KIND.plain, ao = 1) => ({
  c: rgb(hex),
  m: [Math.round(rough * 255), Math.round(metal * 255), Math.round(ao * 255), kind],
});

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const m = Math.hypot(...a) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
const along = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k];
export const vec = { sub, cross, unit, along };

/** outline of a rectangle with rounded corners, anticlockwise; `r` = [ru, rv] */
export function roundedOutline({ u0, u1, v0, v1, ru, rv }, inU = 0, inV = 0, seg = 5) {
  const [a, b, c, d] = [u0 + inU, u1 - inU, v0 + inV, v1 - inV];
  const [p, q] = [Math.max(0.0001, ru - inU * 0.6), Math.max(0.0001, rv - inV * 0.6)];
  const corner = (x, y, from) =>
    Array.from({ length: seg + 1 }, (_, i) => {
      const t = from + ((i / seg) * Math.PI) / 2;
      return [x + p * Math.cos(t), y + q * Math.sin(t)];
    });
  return [...corner(b - p, d - q, 0), ...corner(a + p, d - q, Math.PI / 2), ...corner(a + p, c + q, Math.PI), ...corner(b - p, c + q, Math.PI * 1.5)];
}
const EPS = 1e-6;
/** a hole with corners too sharp to be worth rounding */
const square = (h) => h.ru < 0.0015;
const lines = (list) => [...list].sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > EPS);

export class Shape {
  constructor() {
    Object.assign(this, { p: [], n: [], c: [], m: [], a: [], i: [], w: [], t: { x: 0, y: 0, z: 0, sx: 1, sz: 1 }, tag: [0, 0] });
    this.use(pen('#808080'));
  }
  get triangles() {
    return this.i.length / 3;
  }
  use(q) {
    this.q = q;
    return this;
  }
  /** two extra numbers of a corner: slide direction and side of a door leaf, place across the front, axle of a wheel */
  mark(a = 0, b = 0) {
    this.tag = [a, b];
    return this;
  }
  /** draw something moved to (x, y, z) and, with sx or sz -1, mirrored front to back or left to right */
  at(x, y, z, sx, sz, draw) {
    const o = this.t;
    this.t = { x: o.x + x * o.sx, y: o.y + y, z: o.z + z * o.sz, sx: sx * o.sx, sz: sz * o.sz };
    draw(this);
    this.t = o;
  }
  /** the same thing on the right (+z) and, mirrored, on the left */
  both(draw) {
    this.at(0, 0, 0, 1, 1, draw);
    this.at(0, 0, 0, 1, -1, draw);
  }
  v(p, n, tag = this.tag, uv = null) {
    const { t, q } = this;
    if (uv) this.w.push(uv[0], uv[1]);
    this.p.push(t.x + p[0] * t.sx, t.y + p[1], t.z + p[2] * t.sz);
    this.n.push(n[0] * t.sx, n[1], n[2] * t.sz);
    this.c.push(...q.c);
    this.m.push(...q.m);
    const kind = q.m[3];
    if (kind === KIND.wheel) this.a.push(t.x + tag[0] * t.sx, tag[1]);
    else if (MOVING.has(kind)) this.a.push(tag[0] * t.sx, tag[1] * t.sz);
    else if (kind === KIND.doorLamp) this.a.push(0, tag[1] * t.sz);
    else this.a.push(tag[0], tag[1]);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    if (this.t.sx * this.t.sz < 0) this.i.push(a, c, b);
    else this.i.push(a, b, c);
  }
  /** flat convex face, corners anticlockwise seen from the front */
  poly(pts, n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])))) {
    const k = pts.map((p) => this.v(p, n));
    for (let j = 1; j + 1 < k.length; j++) this.tri(k[0], k[j], k[j + 1]);
  }
  smooth(pts, ns) {
    const k = pts.map((p, j) => this.v(p, ns[j]));
    for (let j = 1; j + 1 < k.length; j++) this.tri(k[0], k[j], k[j + 1]);
  }
  /** box between two corners; `bevel` takes off the edges, `skip` leaves out faces, such as '-y' for one that stands on something */
  box(x0, y0, z0, x1, y1, z1, bevel = 0, skip = '') {
    const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const h = [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2];
    const b = Math.min(bevel, ...h.map((q) => q * 0.9));
    const names = ['x', 'y', 'z'];
    const point = (s, e) => s.map((q, i) => c[i] + q * (h[i] - e[i]));
    const face = (n, pts) => {
      const w = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
      this.poly(w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0 ? pts.reverse() : pts, n);
    };
    const quad = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1]) {
        if (skip.includes((s < 0 ? '-' : '+') + names[k])) continue;
        const [i, j] = [(k + 1) % 3, (k + 2) % 3];
        const n = [0, 0, 0];
        n[k] = s;
        const e = [b, b, b];
        e[k] = 0;
        const at = ([p, q]) => {
          const w = [0, 0, 0];
          w[k] = s;
          w[i] = p;
          w[j] = q;
          return point(w, e);
        };
        face(n, quad.map(at));
      }
    if (b) this.edges(point, b, face);
  }
  edges(point, b, face) {
    for (let k = 0; k < 3; k++) {
      const [i, j] = [(k + 1) % 3, (k + 2) % 3];
      for (const p of [-1, 1])
        for (const q of [-1, 1]) {
          const spot = (s, first) => {
            const w = [0, 0, 0];
            w[k] = s;
            w[i] = p;
            w[j] = q;
            const e = [b, b, b];
            e[first ? i : j] = 0;
            return point(w, e);
          };
          const n = [0, 0, 0];
          n[i] = p * Math.SQRT1_2;
          n[j] = q * Math.SQRT1_2;
          face(n, [spot(-1, true), spot(1, true), spot(1, false), spot(-1, false)]);
        }
    }
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-1, 1]) {
          const w = [x, y, z];
          face(
            unit(w),
            [0, 1, 2].map((f) => {
              const e = [b, b, b];
              e[f] = 0;
              return point(w, e);
            }),
          );
        }
  }
  /** round bar through points; bends are mitred. `flat` squeezes it in the second direction */
  tube(pts, r, seg = 6, ends = true) {
    const dirs = pts.map((p, i) => unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])));
    let s = unit(cross(Math.abs(dirs[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], dirs[0]));
    const rings = pts.map((p, i) => {
      const u = unit(cross(dirs[i], s));
      s = unit(cross(u, dirs[i]));
      return Array.from({ length: seg + 1 }, (_, k) => {
        const a = (k / seg) * Math.PI * 2;
        const n = [0, 1, 2].map((q) => s[q] * Math.cos(a) + u[q] * Math.sin(a));
        return this.v(along(p, n, r), n);
      });
    });
    for (let i = 0; i + 1 < rings.length; i++)
      for (let k = 0; k < seg; k++) {
        this.tri(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1]);
        this.tri(rings[i][k], rings[i + 1][k + 1], rings[i + 1][k]);
      }
    if (!ends) return;
    const cap = (i, flip) => {
      const n = dirs[i].map((q) => q * (flip ? -1 : 1));
      const ring = rings[i].slice(0, seg).map((_, k) => {
        const a = ((flip ? -k : k) / seg) * Math.PI * 2;
        const u = unit(cross(dirs[i], s));
        return [0, 1, 2].map((q) => pts[i][q] + (s[q] * Math.cos(a) + u[q] * Math.sin(a)) * r);
      });
      this.poly(ring, n);
    };
    cap(0, true);
    cap(pts.length - 1, false);
  }
  /** turned shape round an axis along z: `prof` = [[z, radius], ...] with the outside to the left of the way it runs */
  lathe(x, y, prof, seg = 20) {
    for (let k = 0; k + 1 < prof.length; k++) {
      const [z0, r0] = prof[k];
      const [z1, r1] = prof[k + 1];
      const l = Math.hypot(z1 - z0, r1 - r0) || 1;
      const [nr, nz] = [(z1 - z0) / l, -(r1 - r0) / l];
      const row = Array.from({ length: seg + 1 }, (_, i) => {
        const a = (i / seg) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const n = [c * nr, s * nr, nz];
        return [this.v([x + c * r0, y + s * r0, z0], n), this.v([x + c * r1, y + s * r1, z1], n)];
      });
      for (let i = 0; i < seg; i++) {
        this.tri(row[i][0], row[i + 1][0], row[i + 1][1]);
        this.tri(row[i][0], row[i + 1][1], row[i][1]);
      }
    }
  }
  /**
   * Bent sheet over a grid of (u, v) with rounded holes. `map(u, v)` gives `{p, n, tag}`; u, v and the outward normal are right-handed.
   * Holes `{u0, u1, v0, v1, ru, rv}` must not share a cell.
   */
  sheet(map, us, vs, holes = [], seg = 5) {
    const U = lines([...us, ...holes.flatMap((h) => (square(h) ? [h.u0, h.u1] : [h.u0, h.u0 + h.ru, h.u1 - h.ru, h.u1]))]);
    const V = lines([...vs, ...holes.flatMap((h) => (square(h) ? [h.v0, h.v1] : [h.v0, h.v0 + h.rv, h.v1 - h.rv, h.v1]))]);
    const put = this.corners(map);
    const inside = (h, u, v) => u > h.u0 && u < h.u1 && v > h.v0 && v < h.v1;
    for (let i = 0; i + 1 < U.length; i++)
      for (let j = 0; j + 1 < V.length; j++) {
        const [mu, mv] = [(U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2];
        const h = holes.find((q) => inside(q, mu, mv));
        if (!h) {
          const k = [put(U[i], V[j]), put(U[i + 1], V[j]), put(U[i + 1], V[j + 1]), put(U[i], V[j + 1])];
          this.tri(k[0], k[1], k[2]);
          this.tri(k[0], k[2], k[3]);
        }
      }
    for (const h of holes) if (!square(h)) this.spandrels(put, h, seg);
  }
  corners(map) {
    const seen = new Map();
    return (u, v) => {
      const key = `${u.toFixed(5)}|${v.toFixed(5)}`;
      if (!seen.has(key)) {
        const { p, n, tag } = map(u, v);
        seen.set(key, this.v(p, n, tag));
      }
      return seen.get(key);
    };
  }
  /** fills between the square corners of a hole's place in the grid and its rounded outline */
  spandrels(put, h, seg) {
    for (const [cu, cv, from] of [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 2],
      [1, 0, 3],
    ]) {
      const [u, v] = [cu ? h.u1 : h.u0, cv ? h.v1 : h.v0];
      const [ou, ov] = [u + (cu ? -h.ru : h.ru), v + (cv ? -h.rv : h.rv)];
      const arc = Array.from({ length: seg + 1 }, (_, i) => {
        const a = ((from + i / seg) * Math.PI) / 2;
        return put(ou + h.ru * Math.cos(a), ov + h.rv * Math.sin(a));
      });
      for (let i = 0; i < seg; i++) this.tri(put(u, v), arc[i + 1], arc[i]);
    }
  }
  /** a pane filling a hole, `off` metres above (or below) the sheet, its edge `inU`, `inV` within the hole's */
  pane(map, h, us, vs, off = 0, inU = 0, inV = 0, seg = 5) {
    const lifted = (u, v) => {
      const q = map(u, v);
      return { ...q, p: along(q.p, q.n, off) };
    };
    const put = this.corners(lifted);
    const [ru, rv] = [Math.max(0.0001, h.ru - inU * 0.6), Math.max(0.0001, h.rv - inV * 0.6)];
    const [a, b, c, d] = [h.u0 + inU, h.u1 - inU, h.v0 + inV, h.v1 - inV];
    const plain = square(h);
    const U = lines([a, b, ...(plain ? [] : [a + ru, b - ru]), ...us.filter((u) => u > a + ru && u < b - ru)]);
    const V = lines([c, d, ...(plain ? [] : [c + rv, d - rv]), ...vs.filter((v) => v > c + rv && v < d - rv)]);
    for (let i = 0; i + 1 < U.length; i++)
      for (let j = 0; j + 1 < V.length; j++) {
        if (!plain && (i === 0 || i === U.length - 2) && (j === 0 || j === V.length - 2)) continue;
        const k = [put(U[i], V[j]), put(U[i + 1], V[j]), put(U[i + 1], V[j + 1]), put(U[i], V[j + 1])];
        this.tri(k[0], k[1], k[2]);
        this.tri(k[0], k[2], k[3]);
      }
    if (plain) return;
    for (const [ou, ov, from] of [
      [b - ru, d - rv, 0],
      [a + ru, d - rv, 1],
      [a + ru, c + rv, 2],
      [b - ru, c + rv, 3],
    ])
      for (let i = 0; i < seg; i++) {
        const at = (k) => put(ou + ru * Math.cos(((from + k / seg) * Math.PI) / 2), ov + rv * Math.sin(((from + k / seg) * Math.PI) / 2));
        this.tri(put(ou, ov), at(i), at(i + 1));
      }
  }
  /** picture laid on a sheet: `rect` = [u0, v0, u1, v1] in the texture; every corner of a shape of pictures must come from here */
  picture(map, u0, u1, v0, v1, rect, off = 0.002, nu = 1, nv = 1) {
    const row = (j) =>
      Array.from({ length: nu + 1 }, (_, i) => {
        const [a, b] = [i / nu, j / nv];
        const q = map(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b);
        return this.v(along(q.p, q.n, off), q.n, this.tag, [rect[0] + (rect[2] - rect[0]) * (this.t.sx * this.t.sz < 0 ? 1 - a : a), rect[1] + (rect[3] - rect[1]) * b]);
      });
    let low = row(0);
    for (let j = 1; j <= nv; j++) {
      const high = row(j);
      for (let i = 0; i < nu; i++) {
        this.tri(low[i], low[i + 1], high[i + 1]);
        this.tri(low[i], high[i + 1], high[i]);
      }
      low = high;
    }
  }
  /** band round a hole between two outlines: from `in0` within the hole at height `off0` to `in1` at `off1`; insets are [u, v] */
  rim(map, h, in0, off0, in1, off1, seg = 5) {
    const [a, b] = [roundedOutline(h, ...in0, seg), roundedOutline(h, ...in1, seg)];
    const lift = ([u, v], off) => {
      const q = map(u, v);
      return along(q.p, q.n, off);
    };
    const [A, B] = [a.map((q) => lift(q, off0)), b.map((q) => lift(q, off1))];
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      const n = unit(cross(sub(A[j], A[i]), sub(B[i], A[i])));
      if (!Number.isFinite(n[0]) || Math.hypot(...n) < 0.5) continue;
      this.poly([A[i], A[j], B[j], B[i]], n);
    }
  }
}

/**
 * One geometry out of several shapes, in order.
 * @param {Shape[]} shapes
 * @returns {THREE.BufferGeometry} `userData.outside` counts the index entries of the first shape: all that needs to throw a shadow
 */
export function geometryOf(shapes) {
  const g = new THREE.BufferGeometry();
  const all = (k) => {
    const n = shapes.reduce((s, q) => s + q[k].length, 0);
    const out = new Float32Array(n);
    let o = 0;
    for (const q of shapes) {
      out.set(q[k], o);
      o += q[k].length;
    }
    return out;
  };
  const position = all('p');
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      Int8Array.from(all('n'), (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)),
      3,
      true,
    ),
  );
  g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(all('c')), 3, true));
  g.setAttribute('surf', new THREE.BufferAttribute(Uint8Array.from(all('m')), 4, true));
  g.setAttribute('tag', new THREE.BufferAttribute(all('a'), 2));
  if (shapes[0].w.length) g.setAttribute('uv', new THREE.BufferAttribute(all('w'), 2));
  const index = new Uint32Array(shapes.reduce((s, q) => s + q.i.length, 0));
  let [o, base] = [0, 0];
  for (const q of shapes) {
    for (const k of q.i) index[o++] = k + base;
    base += q.p.length / 3;
  }
  g.setIndex(new THREE.BufferAttribute(base < 65536 ? Uint16Array.from(index) : index, 1));
  g.userData.outside = shapes[0].i.length;
  g.computeBoundingSphere();
  g.boundingSphere.radius += 1.5; // doors and the pantograph move beyond the resting shape
  return g;
}
