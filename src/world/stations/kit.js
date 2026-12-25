// Collects the shapes of a station into compact buffers, one kit for each material. Needs no browser, so stations can be built and measured in tests.
// Places are in map space (x east, y north, z up); the geometry comes out in three.js space around the kit's origin.
import * as THREE from 'three';

const colour = new THREE.Color();
const known = new Map();
/** a hex colour as four linear numbers from 0 to 65535, the last one free for the lamp light */
const paint = (hex) => {
  let c = known.get(hex);
  if (!c) {
    colour.set(hex);
    known.set(hex, (c = [colour.r, colour.g, colour.b].map((v) => Math.round(Math.min(1, v) * 65535))));
  }
  return c;
};
const UNIT = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const grown = (old, size) => {
  const next = new old.constructor(size);
  next.set(old);
  return next;
};

/** Shapes of one material. `lit` (0 to 1) is how much lamp light falls on what is added next, once it is dark. */
export class Kit {
  constructor(ox = 0, oy = 0, oz = 0) {
    Object.assign(this, { ox, oy, oz, lit: 0.25, n: 0, m: 0 });
    this.room(1024, 1536);
  }
  room(verts, index) {
    this.pos = this.pos ? grown(this.pos, verts * 3) : new Float32Array(verts * 3);
    this.nor = this.nor ? grown(this.nor, verts * 4) : new Int8Array(verts * 4);
    this.col = this.col ? grown(this.col, verts * 4) : new Uint16Array(verts * 4);
    this.uv = this.uv ? grown(this.uv, verts * 2) : new Float32Array(verts * 2);
    this.idx = this.idx ? grown(this.idx, index) : new Uint32Array(index);
  }
  get empty() {
    return !this.m;
  }
  /** a flat four-sided piece, corners in order, facing the side from which they run anticlockwise */
  quad(a, b, c, d, hex, uv = UNIT) {
    if (this.n + 4 > this.pos.length / 3 || this.m + 6 > this.idx.length) this.room((this.pos.length / 3) * 2, this.idx.length * 2);
    const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const [vx, vy, vz] = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const k = 127 / (Math.hypot(nx, ny, nz) || 1);
    const [r, g, h] = paint(hex);
    const light = this.lit * 65535;
    const at = this.n;
    this.corner(a, nx * k, ny * k, nz * k, r, g, h, light, uv[0]);
    this.corner(b, nx * k, ny * k, nz * k, r, g, h, light, uv[1]);
    this.corner(c, nx * k, ny * k, nz * k, r, g, h, light, uv[2]);
    this.corner(d, nx * k, ny * k, nz * k, r, g, h, light, uv[3]);
    const { idx } = this;
    idx[this.m++] = at;
    idx[this.m++] = at + 1;
    idx[this.m++] = at + 2;
    idx[this.m++] = at;
    idx[this.m++] = at + 2;
    idx[this.m++] = at + 3;
  }
  corner(q, nx, ny, nz, r, g, b, light, uv) {
    const n = this.n++;
    const [p, c] = [n * 3, n * 4];
    this.pos[p] = q[0] - this.ox;
    this.pos[p + 1] = q[2] - this.oz;
    this.pos[p + 2] = this.oy - q[1];
    this.nor[c] = nx;
    this.nor[c + 1] = nz;
    this.nor[c + 2] = -ny;
    this.col[c] = r;
    this.col[c + 1] = g;
    this.col[c + 2] = b;
    this.col[c + 3] = light;
    this.uv[n * 2] = uv[0];
    this.uv[n * 2 + 1] = uv[1];
  }
  /** box centred on (x, y), standing on z; l along yaw, w across; `faces` leaves out the top (t) or bottom (b) where nobody can see them */
  box(x, y, z, l, w, h, yaw, hex, faces = 'tb') {
    const [c, s] = [Math.cos(yaw) / 2, Math.sin(yaw) / 2];
    const q = (a, b, e) => [x + a * l * c - b * w * s, y + a * l * s + b * w * c, z + e];
    const [A, B, C, D] = [q(-1, -1, 0), q(1, -1, 0), q(1, 1, 0), q(-1, 1, 0)];
    const [E, F, G, H] = [q(-1, -1, h), q(1, -1, h), q(1, 1, h), q(-1, 1, h)];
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
    // r stands at right angles to both the bar and its sideways direction s
    const [rx, ry, rz] = [(sy * dz) / m, (-sx * dz) / m, (sx * dy - sy * dx) / m];
    const at = (o, i, j) => [o[0] + (sx * i * w + rx * j * t) / 2, o[1] + (sy * i * w + ry * j * t) / 2, o[2] + (rz * j * t) / 2];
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
  /** upright round post, or with r1 a cone; `n` sides */
  tube(x, y, z, r0, h, hex, n = 8, r1 = r0) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      this.quad(
        [x + Math.cos(a) * r0, y + Math.sin(a) * r0, z],
        [x + Math.cos(b) * r0, y + Math.sin(b) * r0, z],
        [x + Math.cos(b) * r1, y + Math.sin(b) * r1, z + h],
        [x + Math.cos(a) * r1, y + Math.sin(a) * r1, z + h],
        hex,
      );
    }
  }
  /** dome or onion: radius r, height h, `belly` above 0 swells it out below the top */
  dome(x, y, z, r, h, hex, { n = 12, rings = 6, belly = 0, hex2 = hex } = {}) {
    const at = (i, j) => {
      const [a, e] = [(i / n) * Math.PI * 2, (j / rings) * (Math.PI / 2)];
      const out = r * (Math.cos(e) + belly * Math.sin(2 * e));
      return [x + Math.cos(a) * out, y + Math.sin(a) * out, z + h * Math.sin(e)];
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < rings; j++) this.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), i % 2 ? hex2 : hex);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const { n, m } = this;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, m)) : this.idx.slice(0, m), 1));
    return g;
  }
  /** @returns {THREE.Mesh} everything collected so far as one mesh */
  mesh(material, { cast = false } = {}) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.position.set(this.ox, this.oz, -this.oy);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  }
}

/** The kits of one station. `far` shapes are seen from a distance; `near` ones are the small things that only matter close by. */
export class Kits {
  constructor(x, y) {
    const kit = () => new Kit(x, y);
    Object.assign(this, {
      frame: kit(), // steel, concrete, masonry
      sheet: kit(), // corrugated sheets
      floor: kit(), // paving
      sign: kit(), // boards, posters, windows: pictures from the shared sheet
      name: kit(), // boards with this station's own words
      glow: kit(), // lamps
      small: kit(), // furniture
      panel: kit(), // indicators
    });
  }
  /** all kits, by name */
  *all() {
    for (const [name, kit] of Object.entries(this)) yield [name, kit];
  }
  /** how strongly lamps shine on what comes next */
  light(v) {
    for (const [, kit] of this.all()) kit.lit = v;
  }
}
