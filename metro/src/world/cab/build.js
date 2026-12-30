// The shapes a cab is made of, collected as plain number lists so that a cab can be built and checked without a browser.
// Car space is three's own: x forward, y up from the rail, z to the right, metres. Shapes are given in a local frame (u, v, n) that can be tilted and nested.
import * as THREE from 'three';

const tint = new THREE.Color();
const made = new Map();
/** surface patterns the shader knows, see material.js */
export const FINISH = { plain: 0, paint: 1, grp: 2, rubber: 3, leather: 4, brushed: 5, cloth: 6, floor: 7 };

/**
 * a surface: colour, roughness, metalness, pattern and the lamp that lights it from behind (0 for none)
 * @param {string} hex @param {number} [rough] @param {number} [metal] @param {number} [fin] one of FINISH @param {number} [lamp]
 */
export function stuff(hex, rough = 0.6, metal = 0, fin = 0, lamp = 0) {
  const key = `${hex}/${rough}/${metal}/${fin}/${lamp}`;
  let s = made.get(key);
  if (!s) made.set(key, (s = { c: tint.set(hex).toArray(), m: [rough, metal, fin, lamp] }));
  return s;
}
/** a + b*k */
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/** the vector at length 1 */
export const unit = (a) => scale(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** a local frame: origin o, directions u and v; the third, n, stands on both */
export function frame(o, u, v) {
  const a = unit(u);
  const n = unit(cross(a, v));
  return { o, u: a, v: cross(n, a), n };
}
const WORLD = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] };
const turned = (f, q) => [0, 1, 2].map((i) => f.u[i] * q[0] + f.v[i] * q[1] + f.n[i] * q[2]);
/** a point given in frame f, in car space */
export const placed = (f, q) => add(f.o, turned(f, q));
/** frame g, given in frame f, in car space */
export const nested = (f, g) => ({ o: placed(f, g.o), u: turned(f, g.u), v: turned(f, g.v), n: turned(f, g.n) });
/** frame f moved in its own directions */
export const moved = (f, du, dv, dn = 0) => ({ ...f, o: placed(f, [du, dv, dn]) });

/** collects shapes as plain arrays: places, normals, colours, surface, picture coordinates, triangles */
export class Build {
  constructor() {
    Object.assign(this, { p: [], n: [], c: [], t: [], m: [], i: [], f: WORLD });
  }
  get count() {
    return this.p.length / 3;
  }
  /** runs fn with shapes placed in a frame given in the present one */
  in(f, fn) {
    const was = this.f;
    this.f = nested(was, f);
    fn(this);
    this.f = was;
    return this;
  }
  vert(q, nrm, s, uv) {
    this.p.push(...placed(this.f, q));
    this.n.push(...unit(turned(this.f, nrm)));
    this.c.push(...s.c);
    this.m.push(...s.m);
    this.t.push(uv?.[0] ?? 0, uv?.[1] ?? 0);
    return this.p.length / 3 - 1;
  }
  /** four corners, counter-clockwise as seen from the front */
  quad(a, b, c, d, s, uv) {
    const nrm = unit(cross(sub(b, a), sub(c, a)));
    const k = [a, b, c, d].map((q, i) => this.vert(q, nrm, s, uv?.[i]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  /** a picture of w by h metres from the print sheet, centred on (x, y) at height z of the frame */
  picture(x, y, z, w, h, s, r) {
    const [u0, u1, v0, v1] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2];
    this.quad([u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z], s, [
      [r.u0, r.v0],
      [r.u1, r.v0],
      [r.u1, r.v1],
      [r.u0, r.v1],
    ]);
  }
  /** a surface through at(a, b) for a, b from 0 to 1; each point gives p and the normal n, and the surface shows on the side n points to */
  grid(at, na, nb, s) {
    const rows = Array.from({ length: nb + 1 }, (_, j) =>
      Array.from({ length: na + 1 }, (_, i) => {
        const q = at(i / na, j / nb);
        return { ...q, k: this.vert(q.p, q.n, s, q.uv) };
      }),
    );
    this.weave(rows);
  }
  /** joins rows of points that are already in */
  weave(rows) {
    for (let j = 0; j + 1 < rows.length; j++)
      for (let i = 0; i + 1 < rows[j].length; i++) {
        this.facet(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]);
        this.facet(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]);
      }
  }
  /** a triangle turned to face its corners' normals */
  facet(a, b, c) {
    const w = cross(sub(b.p, a.p), sub(c.p, a.p));
    if (dot(w, w) < 1e-16) return;
    if (dot(w, add(add(a.n, b.n), c.n)) >= 0) this.i.push(a.k, b.k, c.k);
    else this.i.push(a.k, c.k, b.k);
  }
  /** a strip of faces between closed or open lines of points; edges between two lines are sharp, along a line the surface is smooth. `side` -1 turns it over */
  loft(lines, s, { side = 1, closed = false } = {}) {
    for (let j = 0; j + 1 < lines.length; j++) {
      const [A, B] = [lines[j], lines[j + 1]];
      const n = A.length;
      const normal = (i) => {
        const [a, b] = closed ? [(i + n - 1) % n, (i + 1) % n] : [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
        return scale(unit(cross(add(sub(A[b], A[a]), sub(B[b], B[a])), sub(B[i], A[i]))), side);
      };
      const nrm = A.map((_, i) => normal(i));
      const rows = [A, B].map((L) => L.map((p, i) => ({ p, n: nrm[i], k: this.vert(p, nrm[i], s) })));
      if (closed) rows.forEach((r) => r.push(r[0]));
      this.weave(rows);
    }
  }
  /** a box centred on c with rounded edges; size along u, v, n; o.r radius, o.seg steps round an edge, o.skip faces to leave out ('-y') */
  box(c, size, s, o = {}) {
    const half = size.map((v) => v / 2);
    const r = Math.min(o.r ?? 0.005, ...half);
    const steps = half.map((e) => stations(e, r, o.seg ?? 1, o.cell ?? 0.35));
    for (const [ax, sign] of FACES) {
      if (o.skip?.includes((sign > 0 ? '+' : '-') + 'xyz'[ax])) continue;
      const [b, d] = [(ax + 1) % 3, (ax + 2) % 3];
      const rows = steps[d].map((qd) =>
        steps[b].map((qb) => {
          const q = [0, 0, 0];
          q[ax] = sign * half[ax];
          q[b] = qb;
          q[d] = qd;
          const core = q.map((v, i) => clamp(v, r - half[i], half[i] - r));
          const n = r > 0 ? unit(sub(q, core)) : [0, 1, 2].map((i) => (i === ax ? sign : 0));
          const p = add(add(core, n, r), c);
          return { p, n, k: this.vert(p, n, s) };
        }),
      );
      this.weave(rows);
    }
  }
  /** a solid of revolution about n at (x, y): outline [[radius, height], ...] from bottom to top; s one surface or one for each step */
  turn(x, y, outline, s, n = 20) {
    for (let k = 0; k + 1 < outline.length; k++) {
      const [[r0, h0], [r1, h1]] = [outline[k], outline[k + 1]];
      const m = unit([h1 - h0, r0 - r1, 0]);
      const rows = [outline[k], outline[k + 1]].map(([r, h]) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const [c, d] = [Math.cos((i / n) * 2 * Math.PI), Math.sin((i / n) * 2 * Math.PI)];
          const q = { p: [x + r * c, y + r * d, h], n: [m[0] * c, m[0] * d, m[1]] };
          return { ...q, k: this.vert(q.p, q.n, Array.isArray(s) ? s[k] : s) };
        }),
      );
      this.weave(rows);
    }
  }
  /** a round bar through points, ends closed; r one radius or one for each point */
  tube(pts, r, s, n = 8) {
    const dirs = pts.map((q, i) => unit(sub(pts[i + 1] ?? q, pts[i - 1] ?? q)));
    let side = unit(cross(dirs[0], Math.abs(dirs[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const rings = pts.map((q, i) => {
      side = unit(add(side, dirs[i], -dot(side, dirs[i])));
      const up = cross(dirs[i], side);
      return Array.from({ length: n + 1 }, (_, k) => {
        const a = (k / n) * 2 * Math.PI;
        const d = add(scale(side, Math.cos(a)), up, Math.sin(a));
        const p = add(q, d, Array.isArray(r) ? r[i] : r);
        return { p, n: d, k: this.vert(p, d, s) };
      });
    });
    this.weave(rings);
    for (const [i, sign] of [
      [0, -1],
      [pts.length - 1, 1],
    ]) {
      const nn = scale(dirs[i], sign);
      const edge = rings[i].map((q) => ({ p: q.p, n: nn, k: this.vert(q.p, nn, s) }));
      for (let k = 1; k + 1 < n; k++) this.facet(edge[0], edge[k], edge[k + 1]);
    }
  }
  /** a flat piece cut to an outline (counter-clockwise), from z0 up to z1 with a small bevel round its top */
  plate(pts, z0, z1, s, bevel = 0.002) {
    const b = Math.min(bevel, (z1 - z0) / 2);
    const inner = inset(pts, b);
    const top = inner.map(([x, y]) => ({ p: [x, y, z1], n: [0, 0, 1], k: this.vert([x, y, z1], [0, 0, 1], s) }));
    const flat = inner.map(([x, y]) => new THREE.Vector2(x, y));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) this.facet(top[i], top[j], top[k]);
    const at = (L, z) => L.map(([x, y]) => [x, y, z]);
    this.loft([at(pts, z0), at(pts, z1 - b), at(inner, z1)], s, { closed: true });
  }
}
const FACES = [0, 1, 2].flatMap((a) => [
  [a, 1],
  [a, -1],
]);
/** where a box side is cut: close together round the corners, no wider than a cell between them */
function stations(e, r, seg, cell) {
  if (r <= 0) return [-e, e];
  const bend = Array.from({ length: seg }, (_, k) => r * (1 - Math.tan((Math.PI / 4) * (1 - k / seg))));
  const flat = 2 * (e - r);
  const n = Math.max(1, Math.ceil(flat / cell));
  const mid = flat > 1e-6 ? Array.from({ length: n + 1 }, (_, i) => -e + r + (flat * i) / n) : [0];
  return [...bend.map((b) => b - e), ...mid, ...[...bend].reverse().map((b) => e - b)];
}
/** an outline moved inwards by d (counter-clockwise, no sharp points) */
export function inset(pts, d) {
  return pts.map((q, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const n1 = unit([a[1] - q[1], q[0] - a[0], 0]);
    const n2 = unit([q[1] - b[1], b[0] - q[0], 0]);
    const k = d / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k];
  });
}
/** outline of a rectangle with round corners, counter-clockwise */
export function rounded(u0, u1, v0, v1, r, n = 4) {
  const corners = [
    [u1 - r, v1 - r],
    [u0 + r, v1 - r],
    [u0 + r, v0 + r],
    [u1 - r, v0 + r],
  ];
  return corners.flatMap(([cx, cy], k) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = ((k + i / n) * Math.PI) / 2;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }),
  );
}
