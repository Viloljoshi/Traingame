// Collects shapes given in station space (d along, o to the left, h up) into one buffer for each material.
// Needs no browser, so whole stations can be built and measured in tests.
import * as THREE from 'three';

const colour = new THREE.Color();
const known = new Map();
/** a hex colour as three linear numbers from 0 to 65535 */
const paint = (hex) => {
  let c = known.get(hex);
  if (!c) {
    colour.set(hex);
    known.set(hex, (c = [colour.r, colour.g, colour.b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 65535))));
  }
  return c;
};
export const UNIT = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
/** the lamp light of a vertex is kept in one byte that stands for 0 to LAMP */
export const LAMP = 2.5;
const byte = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const grown = (old, size) => {
  const next = new old.constructor(size);
  next.set(old);
  return next;
};
const LOOK = { lit: 0.3, rough: 0.7, metal: 0, grime: 0.35, clear: 0 };
const p3 = [0, 0, 0];

export class Kit {
  /**
   * @param {import('./frame.js').Frame} frame, @param {{x: number, y: number, z: number}} origin
   * @param {{local?: boolean, metres?: boolean}} [o] local: vertices also carry their place in station space, for shaders that mirror the room;
   * metres: pictures are laid out by the place in the station, for floors;
   * slides: vertices also carry how far they move when the doors open (`slide` metres along the line, on platform `side`)
   */
  constructor(frame, origin, { local = false, metres = false, slides = false, size = 1024 } = {}) {
    Object.assign(this, LOOK, { frame, origin, local, metres, slides, slide: 0, side: 0, shade: null, cover: null, n: 0, m: 0 });
    this.room(size, size * 1.5);
  }
  room(verts, index) {
    const more = (key, Kind, size) => (this[key] = this[key] ? grown(this[key], size) : new Kind(size));
    more('pos', Float32Array, verts * 3);
    more('nor', Int8Array, verts * 4);
    more('col', Uint16Array, verts * 4);
    more('surf', Uint8Array, verts * 4);
    more('uv', Float32Array, verts * 2);
    if (!this.local) more('sky', Uint8Array, verts * 4);
    if (this.local) {
      more('place', Float32Array, verts * 3);
      more('axis', Int16Array, verts * 2);
    }
    if (this.slides) more('go', Float32Array, verts * 4);
    more('idx', Uint32Array, index);
  }
  get empty() {
    return !this.m;
  }
  /** changes how the next shapes look: lit (lamp light), rough, metal, grime (weather), clear (daylight let through, or opacity of glass) */
  look(o = {}) {
    return Object.assign(this, LOOK, o);
  }
  vert(q, nd, no, nh, c, u, v) {
    if (this.n + 1 > this.pos.length / 3) this.room((this.pos.length / 3) * 2, this.idx.length);
    const n = this.n++;
    const { frame, origin } = this;
    frame.map(q[0], q[1], q[2], p3);
    const [t, w] = [n * 3, n * 4];
    this.pos[t] = p3[0] - origin.x;
    this.pos[t + 1] = p3[2] - origin.z;
    this.pos[t + 2] = origin.y - p3[1];
    const { tx, ty } = frame;
    if (this.local) {
      this.nor[w] = nd * 127;
      this.nor[w + 1] = no * 127;
      this.nor[w + 2] = nh * 127;
      this.place.set(q, t);
      this.axis[n * 2] = tx * 32767;
      this.axis[n * 2 + 1] = ty * 32767;
    } else {
      this.nor[w] = (nd * tx - no * ty) * 127;
      this.nor[w + 1] = nh * 127;
      this.nor[w + 2] = -(nd * ty + no * tx) * 127;
    }
    if (this.sky) this.sky[w] = this.cover ? byte(this.cover(q[0], q[1], q[2], nd, no, nh)) : 255;
    if (this.slides) this.go.set([tx * this.slide, 0, -ty * this.slide, this.side], w);
    this.col[w] = c[0];
    this.col[w + 1] = c[1];
    this.col[w + 2] = c[2];
    this.col[w + 3] = this.clear * 65535;
    this.surf[w] = byte((this.lit * (this.shade ? this.shade(q[0], q[1], q[2], nd, no, nh) : 1)) / LAMP);
    this.surf[w + 1] = byte(this.rough);
    this.surf[w + 2] = byte(this.metal);
    this.surf[w + 3] = byte(this.grime);
    this.uv[n * 2] = this.metres ? q[0] : u;
    this.uv[n * 2 + 1] = this.metres ? q[1] : v;
    return n;
  }
  tri(a, b, c) {
    if (this.m + 3 > this.idx.length) this.room(this.pos.length / 3, this.idx.length * 2);
    this.idx[this.m++] = a;
    this.idx[this.m++] = b;
    this.idx[this.m++] = c;
  }
  /** a flat four-sided piece, corners in order; it faces the side from which they run anticlockwise */
  quad(a, b, c, d, hex, uv = UNIT) {
    const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [vx, vy, vz] = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const k = 1 / (Math.hypot(nx, ny, nz) || 1);
    const col = paint(hex);
    const i = this.vert(a, nx * k, ny * k, nz * k, col, uv[0][0], uv[0][1]);
    this.vert(b, nx * k, ny * k, nz * k, col, uv[1][0], uv[1][1]);
    this.vert(c, nx * k, ny * k, nz * k, col, uv[2][0], uv[2][1]);
    this.vert(d, nx * k, ny * k, nz * k, col, uv[3][0], uv[3][1]);
    this.tri(i, i + 1, i + 2);
    this.tri(i, i + 2, i + 3);
  }
  /** box centred on (d, o), standing on h; `faces` leaves out the top (t) or bottom (b) where nobody sees them; turn = angle about the upright */
  box(d, o, h, ld, lo, lh, hex, faces = 'tb', turn = 0) {
    const [c, s] = [Math.cos(turn) / 2, Math.sin(turn) / 2];
    const q = (a, b, e) => [d + a * ld * c - b * lo * s, o + a * ld * s + b * lo * c, h + e];
    const [A, B, C, D] = [q(-1, -1, 0), q(1, -1, 0), q(1, 1, 0), q(-1, 1, 0)];
    const [E, F, G, H] = [q(-1, -1, lh), q(1, -1, lh), q(1, 1, lh), q(-1, 1, lh)];
    this.quad(A, B, F, E, hex);
    this.quad(B, C, G, F, hex);
    this.quad(C, D, H, G, hex);
    this.quad(D, A, E, H, hex);
    if (faces.includes('t')) this.quad(E, F, G, H, hex);
    if (faces.includes('b')) this.quad(D, C, B, A, hex);
  }
  /** square bar from a to b; `w` is its width where that differs from its depth t */
  bar(a, b, t, hex, w = t) {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const m = Math.hypot(dx, dy, dz) || 1;
    const flat = Math.hypot(dx, dy);
    const [sx, sy] = flat > 0.02 * m ? [dy / flat, -dx / flat] : [1, 0];
    const [rx, ry, rz] = [(sy * dz) / m, (-sx * dz) / m, (sx * dy - sy * dx) / m];
    const at = (p, i, j) => [p[0] + (sx * i * w + rx * j * t) / 2, p[1] + (sy * i * w + ry * j * t) / 2, p[2] + (rz * j * t) / 2];
    const C = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [C[i], C[(i + 1) % 4]];
      this.quad(at(a, ...p), at(a, ...q), at(b, ...q), at(b, ...p), hex);
    }
  }
  /** upright round post with smooth sides; r1 is the radius at the top */
  tube(d, o, h, r, lh, hex, n = 12, r1 = r) {
    const c = paint(hex);
    const lean = (r - r1) / (Math.hypot(lh, r - r1) || 1);
    const first = this.n;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      this.vert([d + x * r, o + y * r, h], x, y, lean, c, i / n, 0);
      this.vert([d + x * r1, o + y * r1, h + lh], x, y, lean, c, i / n, 1);
    }
    for (let i = 0; i < n; i++) {
      const a = first + i * 2;
      this.tri(a, a + 2, a + 3);
      this.tri(a, a + 3, a + 1);
    }
  }
  /** round bar through a list of points */
  pipe(points, r, hex, n = 6) {
    const c = paint(hex);
    const first = this.n;
    points.forEach((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const m = Math.hypot(...v) || 1;
      const flat = Math.hypot(v[0], v[1]);
      const s = flat > 0.02 * m ? [v[1] / flat, -v[0] / flat, 0] : [1, 0, 0];
      const u = [(s[1] * v[2]) / m, (-s[0] * v[2]) / m, (s[0] * v[1] - s[1] * v[0]) / m];
      for (let k = 0; k <= n; k++) {
        const [x, y] = [Math.cos((k / n) * Math.PI * 2), Math.sin((k / n) * Math.PI * 2)];
        const w = [s[0] * x + u[0] * y, s[1] * x + u[1] * y, u[2] * y];
        this.vert([p[0] + w[0] * r, p[1] + w[1] * r, p[2] + w[2] * r], ...w, c, k / n, i);
      }
    });
    for (let i = 0; i + 1 < points.length; i++)
      for (let k = 0; k < n; k++) {
        const a = first + i * (n + 1) + k;
        this.tri(a, a + 1, a + n + 2);
        this.tri(a, a + n + 2, a + n + 1);
      }
  }
  /** upright plane at o that faces the side `face` (+1: towards greater o) */
  wall(d0, d1, o, h0, h1, face, hex, step = 6, rows = 1) {
    const n = Math.max(1, Math.ceil((d1 - d0) / step));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        const [a, b] = [d0 + ((d1 - d0) * i) / n, d0 + ((d1 - d0) * (i + 1)) / n];
        const [p, q] = [h0 + ((h1 - h0) * j) / rows, h0 + ((h1 - h0) * (j + 1)) / rows];
        if (face > 0) this.quad([b, o, p], [a, o, p], [a, o, q], [b, o, q], hex);
        else this.quad([a, o, p], [b, o, p], [b, o, q], [a, o, q], hex);
      }
  }
  /** level plane that faces up (+1) or down (-1) */
  slab(d0, d1, o0, o1, h, up, hex, step = 6, rows = 1) {
    const n = Math.max(1, Math.ceil((d1 - d0) / step));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        const [a, b] = [d0 + ((d1 - d0) * i) / n, d0 + ((d1 - d0) * (i + 1)) / n];
        const [p, q] = [o0 + ((o1 - o0) * j) / rows, o0 + ((o1 - o0) * (j + 1)) / rows];
        if (up > 0 === q > p) this.quad([a, p, h], [b, p, h], [b, q, h], [a, q, h], hex);
        else this.quad([a, q, h], [b, q, h], [b, p, h], [a, p, h], hex);
      }
  }
  /** upright plane across the line at d that faces along it */
  end(d, o0, o1, h0, h1, face, hex) {
    if (face > 0 === o1 > o0) this.quad([d, o0, h0], [d, o1, h0], [d, o1, h1], [d, o0, h1], hex);
    else this.quad([d, o1, h0], [d, o0, h0], [d, o0, h1], [d, o1, h1], hex);
  }
  /** a long box along the line, cut into pieces that follow the curve */
  beam(d0, d1, o, h, lo, lh, hex, step = 6, faces = 'tb') {
    const [a, b] = [o - lo / 2, o + lo / 2];
    this.wall(d0, d1, b, h, h + lh, 1, hex, step);
    this.wall(d0, d1, a, h, h + lh, -1, hex, step);
    if (faces.includes('t')) this.slab(d0, d1, a, b, h + lh, 1, hex, step);
    if (faces.includes('b')) this.slab(d0, d1, a, b, h, -1, hex, step);
    this.end(d0, a, b, h, h + lh, -1, hex);
    this.end(d1, a, b, h, h + lh, 1, hex);
  }
  /**
   * A curved sheet of nu by nv pieces with smooth shading. at(u, v) gives [d, o, h] for u, v from 0 to 1;
   * hex is a colour or a function of the piece (i, j) that gives a colour, or null for a hole. up = side it faces.
   */
  sheet(nu, nv, at, hex, up = 1) {
    const e = 1e-3;
    const single = typeof hex === 'string';
    const id = [];
    const place = (i, j, c) => {
      const [u, v] = [i / nu, j / nv];
      const [a, b] = [at(Math.max(0, u - e), v), at(Math.min(1, u + e), v)];
      const [p, q] = [at(u, Math.max(0, v - e)), at(u, Math.min(1, v + e))];
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const k = up / (Math.hypot(nx, ny, nz) || 1);
      return this.vert(at(u, v), nx * k, ny * k, nz * k, c, u, v);
    };
    if (single) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) id.push(place(i, j, paint(hex)));
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        let k;
        if (single) k = [id[i * (nv + 1) + j], id[(i + 1) * (nv + 1) + j], id[(i + 1) * (nv + 1) + j + 1], id[i * (nv + 1) + j + 1]];
        else {
          const c = hex(i, j);
          if (!c) continue;
          k = [place(i, j, paint(c)), place(i + 1, j, paint(c)), place(i + 1, j + 1, paint(c)), place(i, j + 1, paint(c))];
        }
        if (up > 0) (this.tri(k[0], k[1], k[2]), this.tri(k[0], k[2], k[3]));
        else (this.tri(k[0], k[2], k[1]), this.tri(k[0], k[3], k[2]));
      }
  }
  /** picture on a plane along the line: middle d, foot h, facing the side `face` */
  board(d, o, h, w, lh, face, uv, hex = '#ffffff') {
    const [l, r] = [d + (face * w) / 2, d - (face * w) / 2];
    this.quad([l, o, h], [r, o, h], [r, o, h + lh], [l, o, h + lh], hex, uv);
  }
  /** picture on a plane across the line, facing along it */
  banner(d, o, h, w, lh, face, uv, hex = '#ffffff') {
    const [l, r] = [o - (face * w) / 2, o + (face * w) / 2];
    this.quad([d, l, h], [d, r, h], [d, r, h + lh], [d, l, h + lh], hex, uv);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const { n, m } = this;
    const put = (name, from, size, norm) => g.setAttribute(name, new THREE.BufferAttribute(from.slice(0, n * size), size, norm));
    put('position', this.pos, 3, false);
    put('normal', this.nor, 4, true);
    put('color', this.col, 4, true);
    put('surf', this.surf, 4, true);
    put('uv', this.uv, 2, false);
    if (this.local) {
      put('place', this.place, 3, false);
      put('axis', this.axis, 2, true);
    }
    if (this.sky) put('sky', this.sky, 4, true);
    if (this.slides) put('slide', this.go, 4, false);
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, m)) : this.idx.slice(0, m), 1));
    return g;
  }
  /** @returns {THREE.Mesh} everything collected so far */
  mesh(material, { cast = false, order = 0 } = {}) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.position.set(this.origin.x, this.origin.z, -this.origin.y);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.renderOrder = order;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  }
}

/** the kits of one station by name; `with(o, f)` runs f with a look on all of them */
export class Kits {
  constructor(frame, origin, names, local) {
    this.names = names;
    for (const n of names)
      this[n] = new Kit(frame, origin, { local, metres: n === 'floor', slides: n === 'leaf' || n === 'pane', size: n === 'main' ? 65536 : n === 'small' ? 16384 : 1024 }); // large ones start large: growing copies everything
  }
  each(f) {
    for (const n of this.names) f(this[n], n);
  }
  /** all kits draw in this frame from now on; gives back the one before */
  into(frame) {
    const before = this[this.names[0]].frame;
    this.each((k) => (k.frame = frame));
    return before;
  }
  /**
   * How light falls on what comes next, as functions of place and normal: that of the lamps, or null for evenly,
   * and how much of the open sky is seen from there, 0 to 1, or null for all of it.
   */
  shade(lamps, sky = null) {
    this.each((k) => Object.assign(k, { shade: lamps, cover: sky }));
  }
}
