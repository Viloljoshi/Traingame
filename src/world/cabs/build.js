// Shapes the motorman's cab is made of. Everything goes into plain number lists, so a cab can be built and checked without a browser.
// Car space: x forward, y to the train's left, z up from the rail top, metres. Shapes are given in a local frame (u, v, n) that can be tilted and nested.
import * as THREE from 'three';

const tint = new THREE.Color();
const made = new Map();
/** surface patterns the shader knows, see material.js */
export const FINISH = { plain: 0, paint: 1, grp: 2, chequer: 3, lino: 4, leather: 5, brushed: 6, laminate: 7, rubber: 8, cloth: 9, crinkle: 10 };

/**
 * a surface: colour, roughness, metalness, finish and the lamp that lights it from behind (0 for none)
 * @param {string} hex @param {number} rough @param {number} metal @param {number} fin one of FINISH @param {number} lamp
 */
export function stuff(hex, rough = 0.6, metal = 0, fin = 0, lamp = 0) {
  const key = `${hex}/${rough}/${metal}/${fin}/${lamp}`;
  let s = made.get(key);
  if (!s) made.set(key, (s = { c: tint.set(hex).toArray(), m: [rough, metal, fin, lamp] }));
  return s;
}

/** a + b·k */
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** a − b */
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** scalar product */
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** vector product */
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** the vector at length 1 */
export const unit = (a) => {
  const m = Math.hypot(...a) || 1;
  return [a[0] / m, a[1] / m, a[2] / m];
};
/** the point a share t of the way from a to b */
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** a local frame: origin o, directions u and v; the third, n, stands on both */
export function frame(o, u, v) {
  const a = unit(u);
  const n = unit(cross(a, v));
  return { o, u: a, v: cross(n, a), n };
}
/** a panel facing the driver at o: u runs to the driver's right, v up; `back` leans its top forward, `turn` swings it to face the train's right */
export function facing(o, back = 0, turn = 0) {
  const [ct, st, cb, sb] = [Math.cos(turn), Math.sin(turn), Math.cos(back), Math.sin(back)];
  return frame(o, [st, -ct, 0], [ct * sb, st * sb, cb]);
}
const WORLD = { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] };
const turned = (f, q) => [f.u[0] * q[0] + f.v[0] * q[1] + f.n[0] * q[2], f.u[1] * q[0] + f.v[1] * q[1] + f.n[1] * q[2], f.u[2] * q[0] + f.v[2] * q[1] + f.n[2] * q[2]];
/** a point given in frame f, in car space */
export const placed = (f, q) => add(f.o, turned(f, q));
/** frame g, given in frame f, in car space */
export const nested = (f, g) => ({ o: placed(f, g.o), u: turned(f, g.u), v: turned(f, g.v), n: turned(f, g.n) });

/** collects shapes as plain arrays: places, normals, colours, finish, picture coordinates, triangles */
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
  vert(q, nrm, s, uv = [0, 0]) {
    this.p.push(...placed(this.f, q));
    this.n.push(...unit(turned(this.f, nrm)));
    this.c.push(...s.c);
    this.m.push(...s.m);
    this.t.push(uv[0], uv[1]);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  /** four corners, counter-clockwise as seen from the front */
  quad(a, b, c, d, s, uv) {
    const nrm = unit(cross(sub(b, a), sub(c, a)));
    const k = [a, b, c, d].map((q, i) => this.vert(q, nrm, s, uv?.[i]));
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  /** a flat rectangle in the frame's plane, cut into cells so light can vary across it */
  sheet(u0, u1, v0, v1, z, s, cell = 0.14) {
    this.grid(
      (a, b) => ({ p: [u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, z], n: [0, 0, 1] }),
      Math.max(1, Math.ceil((u1 - u0) / cell)),
      Math.max(1, Math.ceil((v1 - v0) / cell)),
      s,
    );
  }
  /** a picture from the texture sheet: region {u0, v0, u1, v1} */
  picture(u0, u1, v0, v1, z, s, r) {
    this.quad([u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z], s, [
      [r.u0, r.v0],
      [r.u1, r.v0],
      [r.u1, r.v1],
      [r.u0, r.v1],
    ]);
  }
  /** a surface through at(a, b) for a, b from 0 to 1; each point gives p and the normal n, and the surface shows on the side n points to */
  grid(at, na, nb, s) {
    const rows = [];
    for (let j = 0; j <= nb; j++) {
      const row = [];
      for (let i = 0; i <= na; i++) {
        const q = at(i / na, j / nb);
        row.push({ ...q, k: this.vert(q.p, q.n, s) });
      }
      rows.push(row);
    }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) this.patch(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
  }
  /** two triangles over corners that are already in, turned to face their normals */
  patch(a, b, c, d) {
    this.facet(a, b, c);
    this.facet(a, c, d);
  }
  facet(a, b, c) {
    const w = cross(sub(b.p, a.p), sub(c.p, a.p));
    if (dot(w, w) < 1e-16) return;
    if (dot(w, add(add(a.n, b.n), c.n)) >= 0) this.i.push(a.k, b.k, c.k);
    else this.i.push(a.k, c.k, b.k);
  }
  /** a box with rounded edges, standing on z: l along u, w along v, h up */
  box(x, y, z, l, w, h, s, o = {}) {
    const r = Math.min(o.r ?? 0.006, l / 2, w / 2, h / 2);
    const seg = o.seg ?? 1;
    const cell = o.cell ?? 0.3;
    const half = [l / 2, w / 2, h / 2];
    const mid = [x, y, z + h / 2];
    const steps = half.map((e) => stations(e, r, seg, cell));
    for (const [ax, sign] of FACES) {
      if (o.skip?.includes((sign > 0 ? '+' : '-') + 'xyz'[ax])) continue;
      const [b, c] = [(ax + 1) % 3, (ax + 2) % 3];
      const rows = steps[c].map((qc) =>
        steps[b].map((qb) => {
          const q = [0, 0, 0];
          q[ax] = sign * half[ax];
          q[b] = qb;
          q[c] = qc;
          const core = q.map((v, i) => Math.max(-half[i] + r, Math.min(half[i] - r, v)));
          const d = r > 0 ? unit(sub(q, core)) : FACE_N[ax][sign > 0 ? 0 : 1];
          const p = add(add(core, d, r), mid);
          return { p, n: d, k: this.vert(p, d, s) };
        }),
      );
      for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < rows[j].length; i++) this.patch(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
    }
  }
  /** a solid of revolution about n: outline [[radius, height], ...] from bottom to top, seen from outside */
  turn(x, y, outline, s, o = {}) {
    const n = o.n ?? 20;
    const pick = Array.isArray(s) ? (k) => s[k] : () => s;
    for (let k = 0; k + 1 < outline.length; k++) {
      const [[r0, h0], [r1, h1]] = [outline[k], outline[k + 1]];
      if (Math.hypot(r1 - r0, h1 - h0) < 1e-6) continue;
      const m = unit([h1 - h0, r0 - r1, 0]);
      const rows = [
        [r0, h0],
        [r1, h1],
      ].map(([r, h]) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i / n) * 2 * Math.PI;
          const [c, d] = [Math.cos(a), Math.sin(a)];
          const q = { p: [x + r * c, y + r * d, h], n: [m[0] * c, m[0] * d, m[1]] };
          return { ...q, k: this.vert(q.p, q.n, pick(k)) };
        }),
      );
      for (let i = 0; i < n; i++) this.patch(rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]);
    }
  }
  /** a round bar through points, ends closed */
  tube(pts, r, s, o = {}) {
    const n = o.n ?? 8;
    const line = o.loop ? [...pts, pts[0]] : pts;
    const dirs = line.map((q, i) => {
      const a = line[i - 1] ?? (o.loop ? line.at(-2) : q);
      const b = line[i + 1] ?? (o.loop ? line[1] : q);
      return unit(sub(b, a));
    });
    let side = unit(cross(dirs[0], Math.abs(dirs[0][2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const rings = line.map((q, i) => {
      side = unit(add(side, dirs[i], -dot(side, dirs[i])));
      const up = cross(dirs[i], side);
      const rad = Array.isArray(r) ? r[i] : r;
      return Array.from({ length: n + 1 }, (_, k) => {
        const a = (k / n) * 2 * Math.PI;
        const d = add(
          side.map((v) => v * Math.cos(a)),
          up,
          Math.sin(a),
        );
        const p = add(q, d, rad);
        return { p, n: d, k: this.vert(p, d, s) };
      });
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) this.patch(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]);
    if (o.loop) return;
    for (const [i, sign] of [
      [0, -1],
      [rings.length - 1, 1],
    ]) {
      const nn = dirs[i].map((v) => v * sign);
      const c = { p: line[i], n: nn, k: this.vert(line[i], nn, s) };
      const edge = rings[i].map((q) => ({ p: q.p, n: nn, k: this.vert(q.p, nn, s) }));
      for (let k = 0; k < n; k++) this.facet(c, edge[k], edge[k + 1]);
    }
  }
  /** a flat piece cut to an outline (u, v points, counter-clockwise), from z0 to z1 with a small bevel round its top */
  plate(pts, z0, z1, s, o = {}) {
    const b = Math.min(o.r ?? 0.003, (z1 - z0) / 2);
    const inner = inset(pts, b);
    const top = inner.map(([x, y]) => this.vert([x, y, z1], [0, 0, 1], s));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(
      inner.map(([x, y]) => new THREE.Vector2(x, y)),
      [],
    ))
      this.facetFlat(top, inner, z1, i, j, k);
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      const [a, c, d, e] = [pts[i], pts[j], inner[j], inner[i]];
      this.quad([...a, z0], [...c, z0], [...c, z1 - b], [...a, z1 - b], s);
      this.quad([...a, z1 - b], [...c, z1 - b], [...d, z1], [...e, z1], s);
    }
  }
  facetFlat(ids, pts, z, i, j, k) {
    const at = (q) => ({ p: [...pts[q], z], n: [0, 0, 1], k: ids[q] });
    this.facet(at(i), at(j), at(k));
  }
  /** joins another build's shapes to this one */
  join(b) {
    const base = this.count;
    for (const k of ['p', 'n', 'c', 't', 'm']) for (const v of b[k]) this[k].push(v);
    for (const v of b.i) this.i.push(v + base);
  }
}

const FACES = [0, 1, 2].flatMap((a) => [
  [a, 1],
  [a, -1],
]);
const FACE_N = [0, 1, 2].map((a) => [1, -1].map((s) => [0, 1, 2].map((i) => (i === a ? s : 0))));
/** where a box side is cut: close together round the corners, no wider than a cell between them */
function stations(e, r, seg, cell) {
  if (r <= 0) return [-e, e];
  const bend = Array.from({ length: seg }, (_, k) => r * (1 - Math.tan((Math.PI / 4) * (1 - k / seg))));
  const flat = 2 * (e - r);
  const n = Math.max(1, Math.ceil(flat / cell));
  const out = [];
  for (const b of bend) out.push(-e + b);
  for (let i = 0; i <= n; i++) if (flat > 1e-6 || i === 0) out.push(-e + r + (flat * i) / n);
  for (const b of [...bend].reverse()) out.push(e - b);
  return out;
}
/** the outline moved inwards by d (counter-clockwise, no sharp points) */
function inset(pts, d) {
  return pts.map((q, i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const n1 = unit([-(q[1] - a[1]), q[0] - a[0], 0]);
    const n2 = unit([-(b[1] - q[1]), b[0] - q[0], 0]);
    const k = d / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k];
  });
}
/** outline of a rectangle with round corners, counter-clockwise */
export function rounded(u0, u1, v0, v1, r, n = 4) {
  const out = [];
  [
    [u1 - r, v1 - r],
    [u0 + r, v1 - r],
    [u0 + r, v0 + r],
    [u1 - r, v0 + r],
  ].forEach(([cx, cy], k) => {
    for (let i = 0; i <= n; i++) {
      const a = ((k + i / n) * Math.PI) / 2;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  });
  return out;
}
